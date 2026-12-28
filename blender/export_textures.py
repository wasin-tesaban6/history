"""บันทึกพื้นผิวที่ใช้ร่วมกันทุกโมเดลเป็น webp: python blender/export_textures.py public/models/tex"""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import textures

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for name, (albedo, normal, _) in textures.make().items():
    for kind, data in (("color", albedo), ("normal", normal)):
        Image.fromarray((np.clip(data, 0, 1) * 255).astype(np.uint8)).resize((768, 768), Image.LANCZOS).save(f"{out}/{name}_{kind}.webp", quality=80 if kind == "color" else 86)
Image.fromarray((textures.leaves() * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(f"{out}/leaves_color.webp", quality=82)
