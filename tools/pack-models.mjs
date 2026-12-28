// ถอดพื้นผิวออกจาก GLB (เว็บโหลดพื้นผิวชุดเดียวใช้ร่วมกัน) แล้วบีบอัดเรขาคณิต
// node tools/pack-models.mjs <โฟลเดอร์ GLB จาก Blender> public/models
import { readdir, mkdir } from "node:fs/promises";
import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [from, to] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
await mkdir(to, { recursive: true });
for (const file of (await readdir(from)).filter((f) => f.endsWith(".glb"))) {
  const doc = await io.read(`${from}/${file}`);
  for (const t of doc.getRoot().listTextures()) t.dispose();
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
  const steps = [weld(), dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }), // ห้ามรวมวัสดุ เพราะเว็บเลือกพื้นผิวจากชื่อวัสดุ
    prune({ keepAttributes: true })];
  if (tris > 24000) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: 24000 / tris, error: 0.0009 }));
  await doc.transform(...steps, meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${to}/${file}`, doc);
  console.log(file, Math.round(tris));
}
