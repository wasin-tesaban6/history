import "@fontsource/fahkwang/thai-600.css";
import "@fontsource/fahkwang/latin-600.css";
import "@fontsource/sarabun/thai-400.css";
import "@fontsource/sarabun/latin-400.css";
import "@fontsource/sarabun/thai-600.css";
import "@fontsource/sarabun/latin-600.css";
import "./style.css";
import { sites } from "./data/sites";
import { sources, type Source, type SourceKind } from "./data/sources";
import { el, legend } from "./panel";

const order: [SourceKind, string][] = [
  ["วารสารวิชาการ", "ใช้เป็นหลักเมื่อมีข้อมูลเรื่องเดียวกันหลายแห่ง"],
  ["สถาบันการศึกษา", ""],
  ["หน่วยงานรัฐ", ""],
  ["องค์กรวิชาชีพ", ""],
  ["สื่อ", "ใช้เฉพาะข้อเท็จจริงที่ยังไม่พบในเอกสารวิชาการ"],
  ["สารานุกรม", "ใช้ประกอบเรื่องปี ความยาวกำแพง ทะเบียน และพิกัด ควรตรวจกับต้นฉบับของกรมศิลปากรก่อนนำไปอ้างในงานวิชาการ"],
  ["บันทึกอิสระ", "ใช้ประกอบเท่านั้น"],
];
const item = (s: Source) => el("li", {}, el("a", { href: s.url, target: "_blank", rel: "noopener" }, s.title), el("small", {}, s.by), el("small", {}, `ใช้เรื่อง ${s.use}`));
const link = (href: string, text: string) => el("a", { href, target: "_blank", rel: "noopener" }, text);
const photos = sites.filter((s) => s.photo);

document.querySelector("#doc")!.append(
  el("a", { href: "/" }, "กลับไปที่แผนที่"),
  el("h1", {}, "แหล่งอ้างอิง"),
  el("p", {}, "ทุกปีและทุกโมเดลในเว็บนี้ผูกกับแหล่งข้อมูลด้านล่าง ปีทั้งหมดเป็นพุทธศักราช เมื่อแหล่งข้อมูลให้ปีไม่ตรงกัน เว็บนี้บอกไว้ทั้งสองปี"),
  el("h2", {}, "อ่านระดับหลักฐาน"),
  legend(),
  el("p", {}, "โมเดล 3 มิติปั้นจากขนาดในเอกสารและภาพถ่าย ไม่ใช่การรังวัดหรือสแกนสถานที่จริง พระพุทธรูป ลายปูนปั้น และงานแกะสลักไม่ได้ปั้นไว้ เพราะแบบอย่างง่ายจะทำให้เข้าใจรูปแบบศิลปะผิด"),
  el("p", {}, "ป่าและพื้นดินในอดีตเป็นภาพประกอบ ไม่มีหลักฐานว่าต้นไม้อยู่ตรงไหน ส่วนแม่น้ำใช้แนวปัจจุบัน ทั้งที่แม่น้ำกกและแม่น้ำโขงเคยเปลี่ยนทาง"),
  el("h2", {}, "เอกสารที่ใช้"),
  ...order.flatMap(([kind, note]) => {
    const items = Object.values<Source>(sources).filter((s) => s.kind === kind);
    return items.length ? [el("h3", {}, kind), note ? el("p", {}, note) : "", el("ul", {}, ...items.map(item))] : [];
  }),
  el("h2", {}, "แผนที่และภูมิประเทศ"),
  el(
    "ul",
    {},
    el("li", {}, "ถนน แม่น้ำ และอาคาร: ", link("https://www.openstreetmap.org/copyright", "ผู้ร่วมสร้าง OpenStreetMap"), " (ODbL) ผ่าน ", link("https://openfreemap.org/", "OpenFreeMap")),
    el("li", {}, "ความสูงภูมิประเทศ: ", link("https://registry.opendata.aws/terrain-tiles/", "Terrain Tiles"), " รวมข้อมูล SRTM และแหล่งเปิดอื่น"),
    el("li", {}, "ภาพดาวเทียม: ", link("https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9", "Esri World Imagery")),
    el("li", {}, "เขตอำเภอ: ", link("https://github.com/chingchai/OpenGISData-Thailand", "OpenGISData-Thailand"), " (CC BY 4.0) ลดจำนวนจุดลง"),
  ),
  el("h2", {}, "ภาพถ่าย"),
  el("ul", {}, ...photos.map((s) => el("li", {}, link(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(s.photo!.file)}`, s.name), el("small", {}, `${s.photo!.author}, ${s.photo!.license}, Wikimedia Commons`)))),
);
