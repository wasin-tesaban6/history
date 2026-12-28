import "@fontsource/fahkwang/thai-600.css";
import "@fontsource/fahkwang/latin-600.css";
import "@fontsource/sarabun/thai-400.css";
import "@fontsource/sarabun/latin-400.css";
import "@fontsource/sarabun/thai-600.css";
import "@fontsource/sarabun/latin-600.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";
import { MercatorCoordinate, Popup, type Map as MapLibreMap } from "maplibre-gl";
import { eras } from "./data/eras";
import { sites, type Site } from "./data/sites";
import { applyView, createMap, PROVINCE, setThree } from "./map";
import { ModelLayer } from "./models";
import { drawFrame } from "./frame";
import { Pins } from "./pins";
import { eraPanel, sitePanel } from "./panel";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px)");

const state = { era: eras.length - 1, three: false, site: null as Site | null, satellite: true };
readHash();

const content = $("#content");
const panel = $("#panel");
const notice = $("#notice");
let map: MapLibreMap;
let models: ModelLayer;
let pins: Pins;
let ready = false;
let orbiting = 0;
let shown = "";
let noticeTimer = 0;

try {
  map = createMap($("#map"), provinceCamera());
  models = new ModelLayer();
  pins = new Pins(map, (site) => select(site, true), (group) => map.flyTo({ center: group.center, zoom: state.three ? 14.6 : 14, padding: room(0), duration: reduced.matches ? 0 : 1800 }));
  start();
  Object.assign(window, { chiangrai: { map, models } });
} catch (error) {
  console.error(error);
  $("#map").innerHTML = '<p class="fail">เบราว์เซอร์นี้แสดงแผนที่ไม่ได้ ต้องใช้เบราว์เซอร์ที่รองรับ WebGL2 รายชื่อสถานที่และประวัติในแต่ละยุคยังอ่านได้ตามปกติ</p>';
}
buildEras();
render();
void document.fonts.ready.then(() => centerEra(false));
addEventListener("resize", () => centerEra(false));

// ---------- แผนที่ ----------
function start(): void {
  // ไม่รอไทล์แผนที่โหลดครบ เน็ตช้าจะได้ใช้ปุ่มต่าง ๆ ได้ทันที
  map.once("style.load", () => {
    map.addLayer(models);
    ready = true;
    setThree(map, state.three);
    sync();
    if (state.site) fly(state.site, 0);
    else home(0);
  });
  // เครดิตแผนที่แสดงเต็มตอนเปิดหน้า แล้วย่อเป็นปุ่ม i
  window.setTimeout(() => document.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show .maplibregl-ctrl-attrib-button")?.dispatchEvent(new MouseEvent("click", { bubbles: true })), 8000);
  const frame = $<HTMLCanvasElement>("#frame");
  const redraw = () => {
    drawFrame(frame, map, !state.three);
    status();
  };
  map.on("render", redraw);
  map.on("moveend", writeHash);
  const stop = () => orbit(false);
  for (const type of ["mousedown", "touchstart", "wheel"] as const) map.on(type, stop);
  map.on("error", (e) => {
    const text = String(e.error?.message ?? "");
    if (/webgl/i.test(text)) say("การ์ดจอหยุดทำงานชั่วคราว ลองโหลดหน้านี้ใหม่");
  });
  map.on("click", "registry", (e) => {
    const f = e.features?.[0];
    if (!f) return;
    const items = JSON.parse(f.properties.items as string) as { code: string; name: string; district: string; date: string }[];
    const box = document.createElement("div");
    box.innerHTML = `<h3>โบราณสถานที่ประกาศแล้ว</h3><p>ตำแหน่งในทะเบียนคลาดเคลื่อนได้ราว 1 กม.</p>`;
    const list = document.createElement("ul");
    for (const i of items) {
      const li = document.createElement("li");
      li.textContent = i.name;
      const small = document.createElement("small");
      small.textContent = `อ.${i.district} ประกาศ ${i.date}`;
      li.append(small);
      list.append(li);
    }
    box.append(list);
    new Popup({ maxWidth: "300px" }).setLngLat(e.lngLat).setDOMContent(box).addTo(map);
  });
  map.on("mouseenter", "registry", () => (map.getCanvas().style.cursor = "pointer"));
  map.on("mouseleave", "registry", () => (map.getCanvas().style.cursor = ""));
  const waiting = new Set<string>();
  models.onStatus = (id, s) => {
    if (s === "loading") waiting.add(id);
    else waiting.delete(id);
    if (s === "error") say(`โหลดโมเดล${sites.find((x) => x.id === id)?.short ?? ""}ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วเลือกสถานที่นี้อีกครั้ง`);
    else if (state.site && waiting.has(state.site.id)) say("กำลังโหลดโมเดล", 0);
    else if (notice.textContent === "กำลังโหลดโมเดล") hush();
  };
}

/** ระยะที่แผงข้อมูลบังแผนที่อยู่ นับจากขอบของแผนที่ซึ่งจบเหนือแถบเวลา */
function room(extra: number) {
  const p = panel.getBoundingClientRect();
  const height = $("#map").clientHeight;
  if (narrow.matches) return { left: extra, right: extra, top: 60 + extra, bottom: Math.max(extra, height - p.top + extra) };
  return { left: p.right + extra, right: 60 + extra, top: extra + 24, bottom: extra };
}

/** ซูมที่เห็นทั้งจังหวัดพอดีในพื้นที่ว่าง */
function provinceCamera() {
  const padding = room(24);
  const [a, b] = PROVINCE.map((c) => MercatorCoordinate.fromLngLat(c)) as [MercatorCoordinate, MercatorCoordinate];
  const box = $("#map");
  const w = Math.max(120, box.clientWidth - padding.left - padding.right);
  const h = Math.max(120, box.clientHeight - padding.top - padding.bottom);
  const zoom = Math.log2(Math.min(w / (b.x - a.x), h / (a.y - b.y)) / 512);
  return { center: new MercatorCoordinate((a.x + b.x) / 2, (a.y + b.y) / 2).toLngLat(), zoom, padding };
}

function fly(site: Site, duration = 2600): void {
  const v = site.view;
  // มือถือจอแคบกว่า จึงถอยกล้องออกเล็กน้อย
  const zoom = narrow.matches ? v.zoom - 0.7 : v.zoom;
  const camera = state.three ? { zoom, pitch: v.pitch, bearing: v.bearing } : { zoom: Math.min(15.5, v.zoom - 2), pitch: 0, bearing: 0 };
  const padding = room(0);
  // วางฐานอาคารไว้ต่ำกว่ากลางจอเพื่อให้เห็นยอดและท้องฟ้า
  if (state.three) padding.top += (innerHeight - padding.top - padding.bottom) * 0.34;
  map.flyTo({ center: [site.lon, site.lat], ...camera, padding, duration: reduced.matches ? 0 : duration, essential: true });
}

function home(duration = 2200): void {
  const camera = provinceCamera();
  const time = reduced.matches ? 0 : duration;
  if (state.three) map.flyTo({ ...camera, zoom: camera.zoom + 0.12, pitch: 55, bearing: -12, duration: time });
  else map.flyTo({ ...camera, pitch: 0, bearing: 0, duration: time });
}

function sync(): void {
  if (!ready) return;
  const year = eras[state.era]!.year;
  const present = state.era === eras.length - 1;
  applyView(map, { three: state.three, present, satellite: state.satellite, year });
  models.update(year, state.three, !(present && state.satellite));
  pins.update(year, state.three, state.site?.id ?? null);
}

// ---------- การเลือก ----------
function select(site: Site | null, move: boolean): void {
  orbit(false);
  state.site = site;
  if (site) {
    models?.preload(site);
    panel.classList.remove("folded");
  }
  render();
  sync();
  if (site && move && ready) fly(site);
  writeHash();
}

function setEra(index: number): void {
  const next = Math.max(0, Math.min(eras.length - 1, index));
  if (next === state.era) return;
  state.era = next;
  render();
  sync();
  writeHash();
}

function setMode(three: boolean): void {
  if (state.three === three) return;
  orbit(false);
  state.three = three;
  render();
  if (!ready) return;
  setThree(map, three);
  sync();
  if (state.site) fly(state.site, 2000);
  else if (three && map.getZoom() > 11) map.easeTo({ pitch: 60, duration: reduced.matches ? 0 : 1200 });
  else home(1600);
  if (three && !sessionStorage.getItem("hint")) {
    try {
      sessionStorage.setItem("hint", "1");
    } catch {
      /* ไม่จำก็ได้ */
    }
    say(matchMedia("(pointer: coarse)").matches ? "ใช้สองนิ้วบิดเพื่อหมุน และลากสองนิ้วขึ้นลงเพื่อเอียง" : "ลากเพื่อเลื่อน กดปุ่มขวาค้างแล้วลากเพื่อหมุนและเอียง", 7000);
  }
}

// ---------- หน้าจอ ----------
function buildEras(): void {
  const list = $("#eras");
  eras.forEach((era, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<b></b><span></span>`;
    b.querySelector("b")!.textContent = era.mark;
    b.querySelector("span")!.textContent = era.name;
    b.addEventListener("click", () => setEra(i));
    li.append(b);
    list.append(li);
  });
  document.querySelectorAll<HTMLButtonElement>("#time > button").forEach((b) => b.addEventListener("click", () => setEra(state.era + Number(b.dataset.step))));
}

function centerEra(smooth: boolean): void {
  const list = $("#eras");
  const b = list.querySelector<HTMLElement>("[aria-current]")!;
  list.scrollTo({ left: b.offsetLeft - list.offsetLeft - list.clientWidth / 2 + b.offsetWidth / 2, behavior: smooth && !reduced.matches ? "smooth" : "auto" });
}
function render(): void {
  const era = eras[state.era]!;
  document.body.classList.toggle("three", state.three);
  document.querySelectorAll<HTMLButtonElement>("#mode button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.mode === "3d") === state.three)));
  document.querySelectorAll<HTMLButtonElement>("#eras button").forEach((b, i) => {
    if (i === state.era) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  });
  centerEra(shown !== "");
  const [back, next] = document.querySelectorAll<HTMLButtonElement>("#time > button");
  back!.disabled = state.era === 0;
  next!.disabled = state.era === eras.length - 1;
  const ground = $<HTMLButtonElement>("#ground");
  ground.hidden = !(state.three && state.era === eras.length - 1);
  ground.setAttribute("aria-pressed", String(state.satellite));

  const key = state.site?.id ?? "era";
  content.replaceChildren(
    state.site
      ? sitePanel(state.site, era, { three: state.three, back: () => select(null, false), enter: () => (state.three ? fly(state.site!) : setMode(true)) })
      : eraPanel(era, (site) => select(site, true)),
  );
  if (key !== shown) content.scrollTop = 0;
  shown = key;
}

function status(): void {
  if (!state.three) return;
  const c = map.getCenter();
  const height = map.queryTerrainElevation(c);
  const dms = (v: number) => `${Math.floor(v)}°${String(Math.floor((v % 1) * 60)).padStart(2, "0")}′`;
  const eye = (40075016 * Math.cos((c.lat * Math.PI) / 180)) / 2 ** (map.getZoom() + 9) * (map.getCanvas().clientHeight * 1.5) * Math.cos((map.getPitch() * Math.PI) / 180);
  const far = eye > 1000 ? `${(eye / 1000).toLocaleString("th-TH", { maximumFractionDigits: 1 })} กม.` : `${Math.round(eye)} ม.`;
  $("#status").textContent = `${dms(c.lat)} เหนือ  ${dms(c.lng)} ตะวันออก${height === null ? "" : `  พื้นสูง ${Math.round(height).toLocaleString("th-TH")} ม.`}  มุมมองสูง ${far}`;
}

function say(text: string, ms = 5000): void {
  clearTimeout(noticeTimer);
  notice.textContent = text;
  notice.hidden = false;
  if (ms) noticeTimer = window.setTimeout(hush, ms);
}
function hush(): void {
  notice.hidden = true;
  notice.textContent = "";
}

function orbit(on: boolean): void {
  cancelAnimationFrame(orbiting);
  orbiting = 0;
  const b = $<HTMLButtonElement>('[data-tool="orbit"]');
  b.setAttribute("aria-pressed", String(on));
  if (!on) return;
  let last = performance.now();
  const turn = (now: number) => {
    map.setBearing(map.getBearing() + (now - last) * 0.008);
    last = now;
    orbiting = requestAnimationFrame(turn);
  };
  orbiting = requestAnimationFrame(turn);
}

document.querySelectorAll<HTMLButtonElement>("#mode button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode === "3d")));
$("#ground").addEventListener("click", () => {
  state.satellite = !state.satellite;
  render();
  sync();
});
$("#fold").addEventListener("click", () => {
  const folded = panel.classList.toggle("folded");
  $("#fold").setAttribute("aria-expanded", String(!folded));
});
document.querySelectorAll<HTMLButtonElement>("#tools button").forEach((b) =>
  b.addEventListener("click", () => {
    if (!ready) return;
    const tool = b.dataset.tool!;
    const spinning = orbiting !== 0;
    orbit(false);
    if (tool === "in") map.zoomIn();
    else if (tool === "out") map.zoomOut();
    else if (tool === "north") map.easeTo({ bearing: 0 });
    else if (tool === "up") map.easeTo({ pitch: Math.max(0, map.getPitch() - 15) });
    else if (tool === "down") map.easeTo({ pitch: Math.min(80, map.getPitch() + 15) });
    else if (tool === "orbit") orbit(!spinning);
    else if (tool === "home") {
      select(null, false);
      home();
    }
  }),
);

// ---------- ลิงก์ที่แชร์ได้ ----------
function readHash(): void {
  const h = new URLSearchParams(location.hash.slice(1));
  const era = eras.findIndex((e) => String(e.year) === h.get("y"));
  if (era >= 0) state.era = era;
  state.three = h.get("v") === "3d";
  state.site = sites.find((s) => s.id === h.get("p")) ?? null;
}
function writeHash(): void {
  const h = new URLSearchParams({ y: String(eras[state.era]!.year), v: state.three ? "3d" : "2d" });
  if (state.site) h.set("p", state.site.id);
  history.replaceState(null, "", `#${h}`);
}
