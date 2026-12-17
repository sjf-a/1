"""给图片叠加百分比网格，便于人工确定裁剪框。
用法：python grid.py <图片> <输出> [x0 y0 x1 y1]   （可选：只放大某个区域，百分比）
"""
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
box = [float(v) for v in sys.argv[3:7]] if len(sys.argv) >= 7 else [0, 0, 100, 100]
im = Image.open(src).convert('RGB')
w, h = im.size
x0, y0, x1, y1 = int(box[0] / 100 * w), int(box[1] / 100 * h), int(box[2] / 100 * w), int(box[3] / 100 * h)
crop = im.crop((x0, y0, x1, y1))
scale = min(1400 / crop.width, 1000 / crop.height, 3.0)
crop = crop.resize((int(crop.width * scale), int(crop.height * scale)), Image.LANCZOS)
draw = ImageDraw.Draw(crop)
step = 5 if (box[2] - box[0]) <= 60 else 10
for p in range(0, 101, step):
    gx = (p / 100 * w - x0) * scale
    gy = (p / 100 * h - y0) * scale
    if 0 <= gx < crop.width:
        draw.line([(gx, 0), (gx, crop.height)], fill=(255, 0, 0), width=1)
        draw.text((gx + 2, 2), str(p), fill=(255, 255, 0))
    if 0 <= gy < crop.height:
        draw.line([(0, gy), (crop.width, gy)], fill=(0, 255, 255), width=1)
        draw.text((2, gy + 2), str(p), fill=(255, 255, 0))
crop.save(out)
print('wrote', out, crop.size, 'source', w, h)
