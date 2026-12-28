"""
สร้างแบบจำลองสถานที่ในเชียงรายทุกช่วงเวลา

  pip install bpy numpy pillow
  python blender/build_chiangrai.py <โฟลเดอร์ปลายทาง> [ชื่อสถานที่ ...] [--preview]

หน่วยเป็นเมตร ทิศตะวันออกคือ +X ทิศเหนือคือ +Y
ค่าใดมาจากเอกสารและค่าใดเป็นข้อสันนิษฐาน ดู docs/models.md
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pa_sak
import scene
from geometry import Mesh, box, circle, loft, lotus_base, plan, prism
from lanna import arch_frame, arch_wall, around, ringed_spire
from scene import bake_occlusion, export, materials, preview, to_object, tree
from sites_base import (OCTAGON, SQUARE, _scaled, bell, chatra, chedi_luang, chedi_luang_now, chedi_luang_past, chom_kitti, chom_kitti_now, chom_thong, city_now, city_past,
                        columns, doi_tung_1927, doi_tung_1973, doi_tung_now, moulded, phra_kaew_now, phra_kaew_past, ring_tiers, rubble, viharn, worn_block)

scene.TILE.update({"ochre": 6.0, "slate": 3.4, "shutter": 3.0, "clay": 3.6, "earth": 9.0})


# ---------- พื้นรองอาคาร: ผิวบนปูอิฐ ด้านข้างเป็นดินลึกลงไปเพื่อฝังในภูมิประเทศ ----------
def ground(mesh, *rects, top="paving", depth=11.0):
    for x0, y0, x1, y1 in rects:
        q = np.array([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], float)
        mesh.add(top, q, [(0, 1, 2, 3)], q[:, :2])
        cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        poly = np.array([(hx, -hy), (hx, hy), (-hx, hy), (-hx, -hy)], float)
        loft(mesh, "earth", poly / 1.0, [(-depth, 1 + depth * 0.5 / max(hx, hy)), (0, 1.0)], cap=False, center=(cx, cy))


# ---------- กู่พญามังราย: ทรงปราสาทยอดเดี่ยว ฐานปัทม์ย่อมุม จระนำสี่ด้าน ----------
def ku(mesh, worn):
    mat = "ruin_brick" if worn else "stucco"
    w = {"erode": {"amount": 0.12}, "max_edge": 0.4, "dz": 0.3} if worn else {}
    p = plan(2, 0.10)
    loft(mesh, mat, SQUARE, [(0, 3.6), (0.4, 3.6), (0.4, 3.35), (0.8, 3.3)], **w)
    loft(mesh, mat, p, lotus_base(0.8, 1.7, 2.9), **w)
    loft(mesh, mat, SQUARE, [(2.5, 1.55), (5.2, 1.55)], cap=False)

    def side(m):
        arch_wall(m, mat, 1.95, 0.40, 2.5, 5.2, [(0, 0.95, 2.05)])
        arch_frame(m, mat, 1.95, 0, 2.5, 0.95, 2.05, 0.17, 0.16)
        for y in (-1.72, 1.72):
            box(m, mat, (1.93, y - 0.18, 2.5), (2.08, y + 0.18, 5.2))

    around(mesh, side)
    loft(mesh, mat, p, [(5.2, 2.1), (5.35, 2.2), (5.4, 2.0), (5.6, 2.2), (5.75, 2.25), (5.8, 1.75)], **w)
    if worn:  # องค์ระฆังแปดเหลี่ยมพังลงแล้ว
        worn_block(mesh, mat, OCTAGON, moulded(5.8, 1.7, 1.55, 1.15, 2), 7.0, amount=0.16, max_edge=0.4, dz=0.25, rough=0.35)
    else:
        loft(mesh, mat, OCTAGON, moulded(5.8, 1.7, 1.55, 1.2, 2))
        bell(mesh, mat, OCTAGON, 7.5, 1.35, 1.0)
        ringed_spire(mesh, mat, 8.85, 2.6, 0.48, 9)


def ku_now(mesh):
    ground(mesh, (-6, -6, 11, 6))
    ku(mesh, True)
    rubble(mesh, "ruin_brick", 10, 0, 0, 4.2, 5.4)


def ku_past(mesh):
    ground(mesh, (-6, -6, 11, 6))
    ku(mesh, False)


# ---------- ศาลากลางหลังเดิม พ.ศ. 2443: ด้านหน้าหันไปทาง +X ----------
def hip(mesh, mat, x0, x1, y0, y1, z, h, over, ridge=0.0):
    """หลังคาปั้นหยา ridge = ความยาวสันตามแกน Y"""
    x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    a, b = (cx, cy - ridge / 2, z + h), (cx, cy + ridge / 2, z + h)
    c = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
    for quad in ([c[1], c[2], b, a], [c[3], c[0], a, b]):
        v = np.array(quad, float)
        d = math.hypot(x1 - cx, h)
        mesh.add(mat, v, [(0, 1, 2, 3)], [(v[0][1], 0), (v[1][1], 0), (v[2][1], d), (v[3][1], d)])
    for tri in ([c[0], c[1], a], [c[2], c[3], b]):
        v = np.array(tri, float)
        d = math.hypot(abs(tri[0][1] - tri[2][1]), h)
        mesh.add(mat, v, [(0, 1, 2)], [(v[0][0], 0), (v[1][0], 0), (v[2][0], d)])
    box(mesh, "red_wood", (x0, y0, z - 0.22), (x1, y1, z - 0.01))


def window(m, x, y, z, w, h, arch=False, mat="shutter"):
    box(m, mat, (x - 0.05, y - w / 2, z), (x + 0.07, y + w / 2, z + h * (0.68 if arch else 1)))
    if arch:
        pts = [(y - w / 2, z + h * 0.68)] + [(y - w / 2 * math.cos(t), z + h * 0.68 + w / 2 * math.sin(t) * 0.95) for t in np.linspace(0, math.pi, 9)] + [(y + w / 2, z + h * 0.68)]
        prism(m, "red_wood", pts, x - 0.05, x + 0.05)
    box(m, "ochre", (x, y - w / 2 - 0.2, z - 0.24), (x + 0.2, y + w / 2 + 0.2, z - 0.06))


def hall(mesh):
    ground(mesh, (-17, -22, 26, 22), top="earth")
    D, C, T, W = 6.5, 11.0, 7.0, 18.2  # ครึ่งความลึก ครึ่งช่วงกลาง ความกว้างมุข ครึ่งความยาว
    box(mesh, "ochre", (-D, -C, 0), (D, C, 9.2))
    hip(mesh, "slate", -D, D, -C - 1.4, C + 1.4, 9.3, 3.2, 0.7, ridge=2 * C)
    for s in (-1, 1):
        y0, y1 = sorted((s * C, s * W))
        box(mesh, "ochre", (-D - 1.2, y0, 0), (D + 1.2, y1, 12.0))
        hip(mesh, "slate", -D - 1.2, D + 1.2, y0, y1, 12.1, 2.4, 1.3, ridge=0.6)
    for z, d in ((0.0, 0.18), (4.3, 0.14), (8.8, 0.16)):  # คิ้วบัวรอบอาคาร
        box(mesh, "ochre", (-D - d, -C, z), (D + d, C, z + (0.5 if z == 0 else 0.22)))
        for s in (-1, 1):
            y0, y1 = sorted((s * C, s * W))
            box(mesh, "ochre", (-D - 1.2 - d, y0 - d, z), (D + 1.2 + d, y1 + d, z + (0.5 if z == 0 else 0.22)))
    for face in (0, 1):
        m = Mesh()
        for y in (-7.1, 0, 7.1):
            window(m, D, y, 0.55, 1.9, 2.9, True, "red_wood")
            window(m, D, y, 4.95, 1.75, 2.6, True)
            for k in (-2.15, 2.15):
                window(m, D, y + k, 1.4, 1.2, 2.0, True, "red_wood")
                window(m, D, y + k, 4.95, 1.0, 1.6)
                box(m, "red_wood", (D - 0.05, y + k - 0.6, 7.5), (D + 0.06, y + k + 0.6, 7.95))
            # ช่องแสงบนหลังคา
            box(m, "ochre", (D - 1.7, y - 0.75, 10.0), (D - 0.6, y + 0.75, 11.0))
            pts = [(y - 0.8 * math.cos(t), 11.0 + 0.75 * math.sin(t)) for t in np.linspace(0, math.pi, 11)]
            prism(m, "ochre", pts, D - 2.6, D - 0.55)
            window(m, D - 0.6, y, 10.15, 0.95, 1.3, True)
        for y in (-3.6, 3.6):
            box(m, "ochre", (D - 0.02, y - 0.35, 0), (D + 0.24, y + 0.35, 9.0))
        for s in (-1, 1):
            c, x = s * (C + T / 2), D + 1.2
            window(m, x, c, 1.0, 1.45, 2.1, True)
            for k in (-0.85, 0.85):
                window(m, x, c + k, 4.9, 1.0, 1.6)
            for k in (-1.45, 0, 1.45):
                window(m, x, c + k, 9.6, 1.05, 1.3)
        mesh.merge(m, turn=face * math.pi)
    for s in (-1, 1):  # ด้านข้าง
        m = Mesh()
        for y in (-4.4, 0, 4.4):
            window(m, W, y, 1.0, 1.3, 2.1, True)
            window(m, W, y, 4.9, 1.0, 1.6)
            window(m, W, y, 9.6, 1.0, 1.3)
        mesh.merge(m, turn=s * math.pi / 2)


# ---------- เตาเวียงกาหลง: ห้องเดียวหลังคาโค้ง ยาว 3.5-4.8 ม. กว้าง 1.5-2 ม. ----------
def kiln(L=4.6, W=1.9, H=1.45, ruined=False, seed=0):
    m = Mesh()
    n, k = 18, 13
    g = np.random.default_rng(seed)
    t = np.linspace(0, 1, n)
    half = W / 2 * np.clip(np.sin(np.pi * (0.16 + 0.72 * t)) ** 0.55, 0, 1) + 0.22
    top = H * (0.80 + 0.35 * np.sin(np.pi * np.clip(t * 1.05, 0, 1)))
    a = np.linspace(0, np.pi, k)
    v, uv = [], []
    for i in range(n):
        h = np.full(k, top[i])
        if ruined:
            h = np.minimum(np.sin(a) * top[i], 0.35 + 0.35 * g.random() + 0.25 * np.abs(np.cos(a)))
        else:
            h = np.sin(a) ** 0.8 * top[i]
        v.append(np.c_[np.full(k, (t[i] - 0.5) * L), np.cos(a) * half[i], h - 0.08])
        uv.append(np.c_[np.full(k, t[i] * L), a * W])
    v, uv = np.vstack(v), np.vstack(uv)
    m.add("clay", v, [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n - 1) for j in range(k - 1)], uv)
    for e in (0, n - 1):
        r = v[e * k:(e + 1) * k]
        m.add("clay", r, [tuple(range(k))], r[:, 1:])
    if not ruined:
        box(m, "bark", (L / 2 - 0.05, -0.36, 0.0), (L / 2 + 0.06, 0.36, 0.72))  # ช่องใส่ไฟ
        for s in (-1, 1):
            loft(m, "clay", circle(9), [(-0.1, 0.24), (0.7, 0.2), (0.95, 0.12)], center=(L / 2 + 0.1, s * 0.52))
        loft(m, "clay", circle(14), [(-0.1, 0.62), (0.9, 0.50), (2.1, 0.40), (2.2, 0.44), (2.3, 0.40)], center=(-L / 2 + 0.05, 0))
    return m


KILNS = [(0, 0, 0.0, 1.0), (1.5, 5.6, 0.25, 0.94), (-1.0, -5.4, -0.18, 0.9)]


def kilns_past(mesh):
    ground(mesh, (-9, -11, 14, 12), top="earth", depth=6)
    for i, (x, y, a, k) in enumerate(KILNS):
        mesh.merge(_scaled(kiln(seed=i), k), turn=a, move=(x, y, 0))
    for sx, sy in ((7.6, -3.4), (7.6, 3.2), (12.2, -3.4), (12.2, 3.2)):  # โรงไม้สำหรับตากของ เป็นข้อสันนิษฐาน
        box(mesh, "red_wood", (sx - 0.09, sy - 0.09, 0), (sx + 0.09, sy + 0.09, 2.3))
    v = np.array([(6.9, -4.2, 2.2), (9.9, -4.2, 3.6), (12.9, -4.2, 2.2), (6.9, 4, 2.2), (9.9, 4, 3.6), (12.9, 4, 2.2)], float)
    mesh.add("bark", v, [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 1, 0), (4, 5, 2, 1)], v[:, :2])


def kilns_now(mesh):
    ground(mesh, (-9, -11, 14, 12), top="earth", depth=6)
    for i, (x, y, a, k) in enumerate(KILNS):
        mesh.merge(_scaled(kiln(ruined=True, seed=i + 5), k), turn=a, move=(x, y, 0))
        rubble(mesh, "clay", 14, x, y, 1.0, 3.2, seed=i + 2)


# ---------- ฉากที่ต่อยอดจากชุดเดิม ----------
def with_ground(build, *rects):
    def run(mesh):
        ground(mesh, *rects)
        build(mesh)

    return run


def chedi_luang_ruin(mesh):
    chedi_luang(mesh, True)
    rect = np.array([(15.5, -8.4), (15.5, 8.4), (-15.5, 8.4), (-15.5, -8.4)]) / 8.4
    worn_block(mesh, "ruin_brick", rect, [(0, 8.4), (0.5, 8.3), (0.6, 8.1), (1.4, 8.1)], 1.0, (34.5, 0), 0.2, 0.9, 0.3, 0.15)
    columns(mesh, "ruin_brick", np.arange(23, 48, 4.4), (-6.6, -3.4, 3.4, 6.6), 0.42, 4.6, True, 0.9, 5)
    rubble(mesh, "ruin_brick", 34, 0, 0, 14.4, 16.4)


def chom_kitti_ruin(mesh):
    m = Mesh()
    chom_kitti(m, True)
    m.parts["ruin_brick2"] = m.parts.pop("gold")  # เอกสารไม่บอกว่าหุ้มโลหะเมื่อใด จึงไม่ใส่สีทองก่อนยุคปัจจุบัน
    for mat, p in m.parts.items():
        mesh.add(mat.rstrip("2"), np.vstack(p["v"]), p["f"], np.vstack(p["uv"]))


def small_chedi(mat):
    m = Mesh()
    loft(m, "stucco", SQUARE, lotus_base(0, 1.4, 3.6))
    loft(m, mat, plan(2, 0.10), lotus_base(1.4, 1.8, 3.0))
    loft(m, mat, OCTAGON, moulded(3.2, 1.6, 2.3, 1.8, 2))
    ring_tiers(m, mat, circle(20), 4.8, 1.6, 1.7, 1.35, 3)
    bell(m, mat, circle(24), 6.4, 1.7, 1.15)
    ringed_spire(m, mat, 8.1, 3.4, 0.55, 9)
    return m


SING = (-32, -18, 24, 17)


def sing_1928(mesh):
    ground(mesh, SING)
    viharn(mesh, -14, 6, 5.2, 9.6, 3.2, closed=False, move=(0, -8.5, 0))
    mesh.merge(small_chedi("stucco"), move=(-24, -8.5, 0))


def sing_2433(mesh):
    ground(mesh, SING)
    viharn(mesh, -18, 12, 7.0, 13.0, 5.2, floor=1.4, move=(0, -8.5, 0))
    mesh.merge(small_chedi("stucco"), move=(-25, -8.5, 0))


def sing_now(mesh):
    ground(mesh, SING)
    viharn(mesh, -18, 12, 7.0, 13.0, 5.2, floor=1.4, move=(0, -8.5, 0))
    viharn(mesh, -7, 12, 4.7, 10.2, 3.9, floor=1.3, tiers=3, move=(3, 8.5, 0))
    mesh.merge(small_chedi("gold"), move=(-25, -8.5, 0))


def chom_thong_now(mesh):  # สูงราว 20 ม. ตามฐานข้อมูล ม.แม่ฟ้าหลวง
    ground(mesh, (-34, -11, 13, 11))
    m = Mesh()
    chom_thong(m, True)
    mesh.merge(_scaled(m, 20 / 14.2))
    viharn(mesh, -32, -13, 5.0, 9.2, 3.7)


def chom_thong_past(mesh):
    ground(mesh, (-9, -9, 9, 9))
    m = Mesh()
    chom_thong(m, False)
    mesh.merge(m)


def moat(mesh, build):
    x0, x1 = -62, 62
    ground(mesh, (x0, -8, x1, 7.3), top="earth", depth=8)
    ground(mesh, (x0, 22.7, x1, 30), top="earth", depth=8)
    q = np.array([(x0, 7.0, -0.9), (x1, 7.0, -0.9), (x1, 23.0, -0.9), (x0, 23.0, -0.9)], float)
    mesh.add("water", q, [(0, 1, 2, 3)], q[:, :2])
    build(mesh)


def sak_past(mesh):
    ground(mesh, *SAK)
    pa_sak.chedi_pa_sak(mesh, "stucco", "stucco", worn=False)
    pa_sak.hall_past(mesh)


def sak_now(mesh):
    ground(mesh, *SAK)
    pa_sak.chedi_pa_sak(mesh, "ruin_brick", "ruin_brick", worn=True)
    pa_sak.hall_present(mesh)


SAK = [(-11, -11, 12, 11), (12, -10.5, 52, 10.5)]
KAEW, LUANG = [(-9, -9, 11, 9), (11, -8, 36, 8)], [(-17, -17, 19, 17), (19, -11, 53, 11)]
KITTI, TUNG = [(-9, -9, 21, 9)], [(-28, -10, 11, 10)]
SITES = {
    "phra-kaew": {"before-1977": with_ground(phra_kaew_past, *KAEW), "current": with_ground(phra_kaew_now, *KAEW)},
    "phra-sing": {"1928": sing_1928, "2433": sing_2433, "current": sing_now},
    "chom-thong": {"1805": chom_thong_past, "current": chom_thong_now},
    "ku-mangrai": {"past": ku_past, "current": ku_now},
    "old-hall": {"current": hall},
    "pa-sak": {"lanna": sak_past, "current": sak_now},
    "chedi-luang": {"2058": with_ground(chedi_luang_past, *LUANG), "ruin": with_ground(chedi_luang_ruin, *LUANG), "current": with_ground(chedi_luang_now, *LUANG)},
    "city-wall": {"walled": lambda m: moat(m, city_past), "current": lambda m: moat(m, city_now)},
    "chom-kitti": {"2228": with_ground(lambda m: chom_kitti(m, False), (-9, -9, 9, 9)), "ruin": with_ground(chom_kitti_ruin, (-9, -9, 9, 9)), "current": with_ground(chom_kitti_now, *KITTI)},
    "doi-tung": {"2470": with_ground(doi_tung_1927, (-10, -10, 11, 10)), "2516": with_ground(doi_tung_1973, *TUNG), "current": with_ground(doi_tung_now, *TUNG)},
    "kalong": {"kilns": kilns_past, "current": kilns_now},
}


def extra_materials(mats):
    for name, src in (("ochre", "stucco"), ("slate", "roof_tile"), ("shutter", "red_wood"), ("clay", "laterite"), ("earth", "grass")):
        m = mats[src].copy()
        m.name = name
        mats[name] = m


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    out, names = args[0], args[1:] or list(SITES)
    os.makedirs(out, exist_ok=True)
    if "--trees" in sys.argv:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        mats = materials()
        for i, h in enumerate((15, 11, 19)):
            export(os.path.join(out, f"tree-{i}.glb"), to_object(f"tree{i}", tree(i + 3, h), mats))
        return
    for name in names:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        mats = materials()
        extra_materials(mats)
        groups = {}
        for state, build in SITES[name].items():
            m = Mesh()
            build(m)
            groups[state] = to_object(state, m, mats)
        for state, objs in groups.items():
            for other, items in groups.items():
                for o in items:
                    o.hide_render = other != state
            bark = [o for o in objs if o.data.materials[0].name == "bark"]
            bake_occlusion([o for o in objs if o not in bark])
            print(name, state, sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons), flush=True)
        if "--preview" in sys.argv:
            for state, objs in groups.items():
                pts = np.array([o.matrix_world @ v.co for o in objs for v in o.data.vertices])
                lo, hi = pts.min(0), pts.max(0)
                c, r = (lo + hi) / 2, max(hi[0] - lo[0], hi[1] - lo[1], 2 * hi[2])
                preview(os.path.join(out, f"{name}-{state}.png"), objs, (c[0] + r * 0.62, c[1] - r * 0.72, r * 0.42), (c[0], c[1], hi[2] * 0.36))
        for state, objs in groups.items():
            export(os.path.join(out, f"{name}-{state}.glb"), objs)


if __name__ == "__main__":
    main()
