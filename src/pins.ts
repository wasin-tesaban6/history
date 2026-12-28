import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { sites, stateAt, type Site } from "./data/sites";

interface Pin {
  site: Site;
  marker: Marker;
  node: HTMLButtonElement;
  label: HTMLSpanElement;
}

export interface Group {
  name: string;
  ids: string[];
  center: [number, number];
  /** วางชื่อไว้ทางซ้ายเพื่อหลบป้ายข้างเคียง */
  left?: boolean;
}

/** สถานที่ที่อยู่ชิดกันมาก รวมเป็นป้ายเดียวเมื่อดูจากไกล */
const GROUPS: Group[] = [
  { name: "เมืองเชียงราย", ids: ["phra-kaew", "phra-sing", "chom-thong", "ku-mangrai", "old-hall"], center: [99.8277, 19.9125], left: true },
  { name: "เชียงแสน", ids: ["pa-sak", "chedi-luang", "city-wall", "chom-kitti", "pha-ngao"], center: [100.081, 20.278] },
];
const GROUP_ZOOM = 12.2;

/** ป้ายสถานที่บนแผนที่ ซ่อนชื่อที่ทับกันแต่ยังเห็นจุด */
export class Pins {
  private readonly pins: Pin[];
  private readonly groups: { ids: string[]; node: HTMLButtonElement; label: HTMLSpanElement }[];
  private selected: string | null = null;
  private three = false;
  private queued = false;

  constructor(
    private readonly map: MapLibreMap,
    pick: (site: Site) => void,
    open: (group: Group) => void,
  ) {
    this.groups = GROUPS.map((g) => {
      const node = document.createElement("button");
      node.type = "button";
      node.className = g.left ? "pin group left" : "pin group";
      const label = document.createElement("span");
      label.textContent = `${g.name} ${g.ids.length} แห่ง`;
      node.append(document.createElement("i"), label);
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        open(g);
      });
      new Marker({ element: node, anchor: "center", opacityWhenCovered: "0" }).setLngLat(g.center).addTo(map);
      return { ids: g.ids, node, label };
    });
    this.pins = sites.map((site) => {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "pin";
      const label = document.createElement("span");
      label.textContent = site.short;
      node.append(document.createElement("i"), label);
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        pick(site);
      });
      const marker = new Marker({ element: node, anchor: "center", opacityWhenCovered: "0" }).setLngLat([site.lon, site.lat]).addTo(map);
      return { site, marker, node, label };
    });
    map.on("move", this.queue);
    map.on("resize", this.queue);
    map.on("idle", this.queue);
  }

  update(year: number, three: boolean, selected: string | null): void {
    this.three = three;
    this.selected = selected;
    for (const p of this.pins) {
      const s = stateAt(p.site, year);
      p.node.dataset.evidence = s.evidence;
      p.node.setAttribute("aria-label", `${p.site.name} ${s.label}`);
      p.node.classList.toggle("on", p.site.id === selected);
    }
    for (const g of this.groups) {
      const some = sites.some((s) => g.ids.includes(s.id) && stateAt(s, year).evidence !== "none");
      g.node.dataset.evidence = some ? "seen" : "none";
    }
    this.queue();
  }

  private readonly queue = (): void => {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.layout();
    });
  };

  private layout(): void {
    const near = this.three && this.map.getZoom() > 15.6;
    const kept: DOMRect[] = [];
    const far = this.map.getZoom() < GROUP_ZOOM;
    for (const g of this.groups) {
      g.node.hidden = !far;
      if (far) kept.push(g.label.getBoundingClientRect());
    }
    const order = [...this.pins].sort((a, b) => Number(b.site.id === this.selected) - Number(a.site.id === this.selected));
    for (const p of order) {
      // เมื่อเข้าใกล้โมเดลแล้วไม่ให้ป้ายบังตัวอาคาร
      p.node.classList.toggle("near", near);
      p.node.hidden = far && this.groups.some((g) => g.ids.includes(p.site.id));
      if (p.node.hidden) continue;
      p.label.hidden = false;
      const r = p.label.getBoundingClientRect();
      const hit = kept.some((k) => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom && r.bottom > k.top);
      p.label.hidden = hit;
      if (!hit) kept.push(r);
    }
  }
}
