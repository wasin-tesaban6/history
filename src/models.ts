import { MercatorCoordinate, type CustomLayerInterface, type CustomRenderMethodInput, type Map as MapLibreMap } from "maplibre-gl";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sites, stateAt, type Site, type State } from "./data/sites";

/** วัสดุ → [ไฟล์พื้นผิว, สีย้อม, ความหยาบ, ความเป็นโลหะ] */
const MATERIALS: Record<string, [string | null, string, number, number]> = {
  ruin_brick: ["ruin_brick", "#ffffff", 0.93, 0],
  stucco: ["stucco", "#ffffff", 0.85, 0],
  gold: ["gold", "#ffdf9a", 0.42, 0.35],
  roof_tile: ["roof_tile", "#ffffff", 0.82, 0],
  paving: ["paving", "#ffffff", 0.94, 0],
  grass: ["grass", "#ffffff", 0.97, 0],
  earth: ["grass", "#ffffff", 0.97, 0],
  red_wood: ["red_wood", "#ffffff", 0.65, 0],
  laterite: ["laterite", "#ffffff", 0.95, 0],
  clay: ["laterite", "#ffd2b0", 0.95, 0],
  water: ["water", "#9fc3c4", 0.2, 0],
  ochre: ["stucco", "#edcf98", 0.85, 0],
  slate: ["roof_tile", "#85817a", 0.85, 0],
  shutter: [null, "#c9cfcc", 0.7, 0],
  bark: [null, "#4d4032", 0.95, 0],
  leaves: ["leaves", "#ffffff", 0.85, 0],
};

const EARTH = 40075016.686;
const REVEAL_MS = 1500;
/** เริ่มแสดงโมเดลตั้งแต่ระดับซูมนี้ และภายในระยะนี้จากจุดกลางแผนที่ */
const MIN_ZOOM = 13;
const RANGE = 4500;
/** ยกพื้นอาคารเหนือภูมิประเทศเล็กน้อย กันผิวซ้อนกันจนกะพริบ */
const LIFT = 0.45;

interface Built {
  group: THREE.Group;
  materials: THREE.Material[];
  height: number;
  /** กรอบของพื้นรองอาคาร ใช้หาความสูงของภูมิประเทศ */
  foot: THREE.Box3;
}

interface Slot {
  site: Site;
  scene: THREE.Scene;
  origin: MercatorCoordinate;
  meter: number;
  elevation: number | null;
  key: string;
  current: Built | null;
  previous: Built | null;
  started: number;
  trees: THREE.InstancedMesh[];
  treesFor: string;
  planted: number;
  sun: THREE.DirectionalLight;
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export class ModelLayer implements CustomLayerInterface {
  readonly id = "models";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;
  /** แจ้งหน้าเว็บเมื่อกำลังโหลดหรือโหลดไม่สำเร็จ */
  onStatus: (site: string, status: "loading" | "ready" | "error") => void = () => {};

  private map!: MapLibreMap;
  private renderer!: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly textures = new Map<string, THREE.Texture>();
  private readonly files = new Map<string, Promise<THREE.Group>>();
  private readonly slots: Slot[];
  private year = 0;
  private enabled = false;
  private wooded = false;

  constructor() {
    this.slots = sites
      .filter((s) => s.states.some((x) => x.model))
      .map((site) => {
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight("#dfeaf5", "#8a8468", 1.9));
        const sun = new THREE.DirectionalLight("#fff1d8", 3.1);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.bias = -0.0006;
        sun.shadow.normalBias = 0.12;
        sun.shadow.autoUpdate = false;
        scene.add(sun, sun.target);
        const origin = MercatorCoordinate.fromLngLat([site.lon, site.lat]);
        return { site, scene, sun, origin, meter: 1 / (EARTH * Math.cos((site.lat * Math.PI) / 180)), elevation: null, key: "", current: null, previous: null, started: 0, trees: [], treesFor: "", planted: 0 };
      });
  }

  onAdd(map: MapLibreMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
  }

  onRemove(): void {
    this.renderer.dispose();
  }

  update(year: number, enabled: boolean, wooded: boolean): void {
    this.year = year;
    this.enabled = enabled;
    this.wooded = wooded;
    this.map?.triggerRepaint();
  }

  /** โหลดล่วงหน้าเมื่อผู้ใช้เลือกสถานที่ */
  preload(site: Site): void {
    const state = stateAt(site, this.year);
    if (state.model) void this.file(`${site.id}-${state.model}`).catch(() => {});
  }

  // ---------- โหลดไฟล์ ----------
  private texture(name: string, kind: "color" | "normal"): THREE.Texture {
    const key = `${name}_${kind}`;
    let t = this.textures.get(key);
    if (!t) {
      t = new THREE.TextureLoader().load(`/models/tex/${key}.webp`, () => this.map.triggerRepaint());
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.flipY = false;
      t.anisotropy = 8;
      if (kind === "color") t.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(key, t);
    }
    return t;
  }

  private file(name: string): Promise<THREE.Group> {
    let p = this.files.get(name);
    if (!p) {
      p = this.loader.loadAsync(`/models/${name}.glb`).then((g) => g.scene);
      p.catch(() => this.files.delete(name));
      this.files.set(name, p);
    }
    return p;
  }

  private material(name: string, guess: boolean): THREE.MeshStandardMaterial {
    const [file, tint, roughness, metalness] = MATERIALS[name] ?? [null, "#cccccc", 0.9, 0];
    const ground = name === "earth" || name === "grass" || name === "water";
    if (guess && !ground) return new THREE.MeshStandardMaterial({ color: "#eef1ec", roughness: 1, vertexColors: name !== "bark" });
    const m = new THREE.MeshStandardMaterial({ color: tint, roughness, metalness, vertexColors: !["bark", "leaves"].includes(name) });
    if (file && name !== "slate") m.map = this.texture(file, "color");
    if (file && file !== "leaves") m.normalMap = this.texture(file, "normal");
    if (name === "leaves") Object.assign(m, { alphaTest: 0.5, side: THREE.DoubleSide });
    return m;
  }

  private build(source: THREE.Group, site: Site, state: State): Built {
    const group = source.clone(true);
    const guess = state.evidence === "guess";
    const cache = new Map<string, THREE.Material>();
    group.rotation.y = ((site.turn ?? 0) * Math.PI) / 180;
    group.updateMatrixWorld(true);
    const foot = new THREE.Box3();
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const name = (o.material as THREE.Material).name;
      if (!cache.has(name)) cache.set(name, this.material(name, guess));
      o.material = cache.get(name)!;
      o.castShadow = name !== "earth" && name !== "paving" && name !== "water";
      o.receiveShadow = true;
      if (name === "paving" || name === "earth") foot.expandByObject(o);
    });
    const box = new THREE.Box3().setFromObject(group);
    return { group, materials: [...cache.values()], height: box.max.y, foot: foot.isEmpty() ? box : foot };
  }

  private async load(slot: Slot, state: State, key: string): Promise<void> {
    const name = `${slot.site.id}-${state.model}`;
    this.onStatus(slot.site.id, "loading");
    try {
      const source = await this.file(name);
      if (slot.key !== key) return;
      this.swap(slot, this.build(source, slot.site, state));
      this.onStatus(slot.site.id, "ready");
    } catch {
      if (slot.key === key) this.onStatus(slot.site.id, "error");
    }
  }

  private swap(slot: Slot, next: Built | null): void {
    if (slot.previous) this.drop(slot, slot.previous);
    slot.previous = slot.current;
    slot.current = next;
    if (next) {
      slot.scene.add(next.group);
      const r = Math.max(next.foot.max.x - next.foot.min.x, next.foot.max.z - next.foot.min.z, next.height) * 0.62;
      const c = next.foot.getCenter(new THREE.Vector3()).setY(0);
      const cam = slot.sun.shadow.camera;
      Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 6 });
      cam.updateProjectionMatrix();
      slot.sun.target.position.copy(c);
      slot.sun.position.copy(c).add(new THREE.Vector3(-1.5, 1.75, 1.15).multiplyScalar(r * 1.3));
      slot.sun.target.updateMatrixWorld();
    }
    slot.started = performance.now();
    slot.elevation = null;
    this.map.triggerRepaint();
  }

  private drop(slot: Slot, built: Built): void {
    slot.scene.remove(built.group);
    built.materials.forEach((m) => m.dispose());
  }

  // ---------- ภูมิประเทศและต้นไม้ ----------
  /** พื้นอาคารอยู่ที่จุดสูงสุดของภูมิประเทศใต้กรอบอาคาร จึงไม่จมดิน */
  private ground(slot: Slot): number | null {
    const box = (slot.current ?? slot.previous)?.foot;
    if (!box) return slot.elevation;
    let [top, low] = [-Infinity, Infinity];
    for (const i of [0.12, 0.37, 0.63, 0.88])
      for (const k of [0.12, 0.37, 0.63, 0.88]) {
        const h = this.map.queryTerrainElevation(this.lngLat(slot, box.min.x + (box.max.x - box.min.x) * i, box.min.z + (box.max.z - box.min.z) * k));
        if (h !== null) [top, low] = [Math.max(top, h), Math.min(low, h)];
      }
    // พื้นที่ลาดชันเผื่อความสูงเพิ่ม เพราะผิวภูมิประเทศที่วาดหยาบกว่าค่าความสูงที่ถามได้
    return top === -Infinity ? null : top + LIFT + Math.min(1.6, (top - low) * 0.15);
  }

  private lngLat(slot: Slot, x: number, z: number) {
    return new MercatorCoordinate(slot.origin.x + x * slot.meter, slot.origin.y + z * slot.meter).toLngLat();
  }

  private async plant(slot: Slot): Promise<void> {
    const range = slot.site.trees;
    if (!range || !this.wooded || this.map.getZoom() < MIN_ZOOM + 0.5) return;
    if (!slot.trees.length) {
      const sources = await Promise.all([0, 1, 2].map((i) => this.file(`tree-${i}`)));
      if (slot.trees.length) return;
      const count = Math.min(110, Math.round(((range[1] ** 2 - range[0] ** 2) / 260) * (slot.site.district === "เมืองเชียงราย" ? 0.4 : 1)));
      for (let i = 0; i < 3; i++) {
        const source = sources[i]!;
        source.updateMatrixWorld(true);
        source.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const geometry = floats(o.geometry).applyMatrix4(o.matrixWorld);
          const mesh = new THREE.InstancedMesh(geometry, this.material((o.material as THREE.Material).name, false), count);
          mesh.userData = { kind: i };
          mesh.frustumCulled = false;
          slot.trees.push(mesh);
          slot.scene.add(mesh);
        });
      }
    }
    const base = slot.elevation ?? 0;
    slot.treesFor = base.toFixed(1);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (const mesh of slot.trees) {
      const random = seeded(slot.site.id.length * 97 + (mesh.userData.kind as number) * 13 + 5);
      for (let i = 0; i < mesh.count; i++) {
        let r = Math.sqrt(range[0] ** 2 + random() * (range[1] ** 2 - range[0] ** 2));
        const a = random() * Math.PI * 2;
        // เว้นช่องหน้ากล้องเริ่มต้นไม่ให้ต้นไม้บังอาคาร
        const front = Math.cos(a - ((90 - slot.site.view.bearing - 180) * -Math.PI) / 180);
        if (front > 0.55 && r < 130) r = 130 + r * 0.5;
        const [x, z, size] = [Math.cos(a) * r, Math.sin(a) * r, 0.75 + random() * 0.5];
        const h = this.map.queryTerrainElevation(this.lngLat(slot, x, z)) ?? base;
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, h - base, z), q.setFromAxisAngle(up, random() * 6.28), new THREE.Vector3(size, size, size)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.map.triggerRepaint();
  }

  private near(slot: Slot): boolean {
    const c = MercatorCoordinate.fromLngLat(this.map.getCenter());
    return Math.hypot(c.x - slot.origin.x, c.y - slot.origin.y) / slot.meter < RANGE;
  }

  // ---------- วาด ----------
  render(_gl: WebGL2RenderingContext, input: CustomRenderMethodInput): void {
    if (!this.enabled || this.map.getZoom() < MIN_ZOOM) return;
    const now = performance.now();
    const main = new THREE.Matrix4().fromArray(input.defaultProjectionData.mainMatrix as unknown as number[]);
    let moving = false;
    let drawn = false;
    for (const slot of this.slots) {
      if (!this.near(slot)) continue;
      const state = stateAt(slot.site, this.year);
      const key = `${state.model ?? "-"}|${state.evidence}`;
      if (slot.key !== key) {
        slot.key = key;
        if (state.model) void this.load(slot, state, key);
        else if (slot.current) this.swap(slot, null);
      }
      if (!slot.current && !slot.previous && !(slot.trees.length && this.wooded)) {
        if (state.model || !this.wooded) continue;
      }
      // ความสูงเปลี่ยนตามความละเอียดของภูมิประเทศที่โหลดมา
      const target = this.ground(slot) ?? this.map.queryTerrainElevation([slot.site.lon, slot.site.lat]);
      if (target === null) continue;
      slot.elevation = target;

      const t = reduced.matches ? 1 : Math.min(1, (now - slot.started) / REVEAL_MS);
      const top = Math.max(slot.current?.height ?? 0, slot.previous?.height ?? 0) + 1;
      const wave = -1 + (top + 1) * (t * t * (3 - 2 * t));
      if (t < 1) {
        moving = true;
        slot.current?.materials.forEach((m) => (m.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), wave)]));
        slot.previous?.materials.forEach((m) => (m.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -wave)]));
      } else if (slot.previous || slot.current?.materials[0]?.clippingPlanes?.length) {
        if (slot.previous) this.drop(slot, slot.previous);
        slot.previous = null;
        slot.current?.materials.forEach((m) => (m.clippingPlanes = []));
        slot.sun.shadow.needsUpdate = true;
      }
      if (t < 1) slot.sun.shadow.needsUpdate = true;
      if (this.wooded && slot.treesFor !== target.toFixed(1) && now - slot.planted > 500) {
        slot.planted = now;
        void this.plant(slot);
      }
      slot.trees.forEach((mesh) => (mesh.visible = this.wooded));

      const s = slot.meter;
      const place = new THREE.Matrix4().set(s, 0, 0, slot.origin.x, 0, 0, s, slot.origin.y, 0, s, 0, target * s, 0, 0, 0, 1);
      const projection = main.clone().multiply(place);
      // หาตำแหน่งตาจริงเพื่อให้แสงสะท้อนถูกทิศ
      const eye = new THREE.Vector4(0, 0, 1, 0).applyMatrix4(projection.clone().invert());
      const position = new THREE.Vector3(eye.x, eye.y, eye.z).divideScalar(eye.w);
      const shift = new THREE.Matrix4().makeTranslation(position);
      this.camera.matrixAutoUpdate = false;
      this.camera.matrixWorldAutoUpdate = false;
      this.camera.matrixWorld.copy(shift);
      this.camera.matrixWorldInverse.copy(shift).invert();
      this.camera.projectionMatrix.copy(projection).multiply(shift);
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
      this.renderer.resetState();
      this.renderer.render(slot.scene, this.camera);
      drawn = true;
    }
    if (drawn) this.renderer.resetState();
    if (moving) this.map.triggerRepaint();
  }
}

/** ไฟล์ที่บีบอัดเก็บพิกัดเป็นจำนวนเต็ม ต้องแปลงเป็นทศนิยมก่อนย่อขยาย */
function floats(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(source.attributes)) {
    const size = a.itemSize;
    const data = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) data[i * size + k] = a.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.setIndex(source.index);
  return out;
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
