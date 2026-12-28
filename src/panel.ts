import type { Era } from "./data/eras";
import { sites, stateAt, type Evidence, type Photo, type Site } from "./data/sites";
import { sources, type SourceId } from "./data/sources";

export const EVIDENCE: Record<Evidence, string> = {
  seen: "ยังมีให้เห็นหรือมีภาพถ่าย",
  part: "มีเอกสารบางส่วน ที่เหลือสันนิษฐาน",
  guess: "สันนิษฐานทั้งหลัง แสดงเป็นหุ่นขาว",
  none: "ยังไม่พบหลักฐานรูปทรง",
};

type Child = Node | string | null | false | undefined;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string | (() => void)> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) typeof v === "function" ? node.addEventListener(k, v) : node.setAttribute(k, v);
  node.append(...children.filter((c): c is Node | string => !!c));
  return node;
}

const thumb = (p: Photo, w: number) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${p.hash}/${encodeURIComponent(p.file)}/${w}px-${encodeURIComponent(p.file)}`;
const page = (p: Photo) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file)}`;

function cites(ids: readonly SourceId[]): HTMLElement {
  return el("p", { class: "cites" }, "อ้างอิง: ", ...ids.flatMap((id, i) => [i ? ", " : "", el("a", { href: sources[id].url, target: "_blank", rel: "noopener" }, short(id))]));
}
const short = (id: SourceId) => {
  const s = sources[id];
  return s.kind === "วารสารวิชาการ" ? (s.by.split(",")[0] ?? s.title) : s.kind === "สารานุกรม" ? `วิกิพีเดียเรื่อง ${s.title.split(" (")[0]}` : s.by.replace("ฐานข้อมูลท้องถิ่นจังหวัดเชียงราย ", "").replace("ฐานข้อมูลแหล่งศิลปกรรม ", "").replace("ฐานข้อมูลศิลปกรรมในเอเชียตะวันออกเฉียงใต้ ", "");
};

export function eraPanel(era: Era, pick: (site: Site) => void): DocumentFragment {
  const out = document.createDocumentFragment();
  const now = era.mark === "ปัจจุบัน";
  out.append(
    el("section", { class: "era" }, el("p", { class: "year" }, now ? "ปัจจุบัน" : era.mark), el("h2", {}, era.name), el("p", {}, era.text), era.sources.length > 0 && cites(era.sources)),
  );
  const groups = new Map<string, Site[]>();
  for (const s of sites) groups.set(s.district, [...(groups.get(s.district) ?? []), s]);
  const list = el("section", { class: "places", "aria-label": "สถานที่ในยุคนี้" });
  for (const [district, items] of groups) {
    list.append(
      el("h3", {}, `อ.${district}`),
      el(
        "ul",
        {},
        ...items.map((s) => {
          const st = stateAt(s, era.year);
          return el("li", {}, el("button", { type: "button", click: () => pick(s) }, el("i", { class: `mark ${st.evidence}`, title: EVIDENCE[st.evidence] }), el("span", {}, el("b", {}, s.name), st.label)));
        }),
      ),
    );
  }
  out.append(list, legend());
  return out;
}

export function legend(): HTMLElement {
  return el("dl", { class: "legend" }, ...(Object.keys(EVIDENCE) as Evidence[]).flatMap((k) => [el("dt", {}, el("i", { class: `mark ${k}` })), el("dd", {}, EVIDENCE[k])]), el("dt", {}, el("i", { class: "mark reg" })), el("dd", {}, "โบราณสถานอื่นที่กรมศิลปากรประกาศถึงปีนั้น"));
}

export function sitePanel(site: Site, era: Era, act: { three: boolean; back: () => void; enter: () => void }): DocumentFragment {
  const out = document.createDocumentFragment();
  const st = stateAt(site, era.year);
  const modelled = site.states.some((s) => s.model);
  const p = site.photo;
  out.append(
    el("button", { type: "button", class: "back", click: act.back }, "กลับไปรายชื่อสถานที่"),
    el("h2", { class: "name" }, site.name),
    el("p", { class: "lead" }, site.summary),
    el(
      "section",
      { class: "now", "aria-live": "polite" },
      el("p", { class: "year" }, era.mark === "ปัจจุบัน" ? "ปัจจุบัน" : `ยุค ${era.mark}`),
      el("h3", {}, st.label),
      el("p", {}, st.text),
      el("p", { class: "evidence" }, el("i", { class: `mark ${st.evidence}` }), EVIDENCE[st.evidence]),
      cites(st.sources),
      el("button", { type: "button", class: "go", click: act.enter }, act.three ? "กลับไปมุมมองเริ่มต้น" : modelled ? "เข้าไปดูแบบ 3D" : "ดูพื้นที่แบบ 3D"),
    ),
  );
  if (p)
    out.append(
      el(
        "figure",
        {},
        el("img", { src: thumb(p, 500), srcset: `${thumb(p, 500)} 500w, ${thumb(p, 960)} 960w`, sizes: "380px", alt: p.alt, loading: "lazy", decoding: "async" }),
        el("figcaption", {}, "ภาพถ่ายปัจจุบัน: ", el("a", { href: page(p), target: "_blank", rel: "noopener" }, p.author), ` (${p.license})`),
      ),
    );
  if (site.events.length)
    out.append(
      el("section", { class: "events" }, el("h3", {}, "ลำดับเหตุการณ์ (พ.ศ.)"), el("ol", {}, ...site.events.map((e) => el("li", {}, el("b", {}, e.date), el("span", {}, e.text, cites(e.sources)))))),
    );
  out.append(el("p", { class: "coord" }, `${site.lat.toFixed(4)}, ${site.lon.toFixed(4)} (${site.place})`));
  return out;
}
