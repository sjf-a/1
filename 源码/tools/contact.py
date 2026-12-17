"""把一个目录里的图片拼成带编号的联系表，方便人工辨认哪张是全球柱面图。
用法：python contact.py <图片目录> <输出前缀> [列数] [每页行数]
"""
import os
import sys

from PIL import Image, ImageDraw

src, prefix = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
rows = int(sys.argv[4]) if len(sys.argv) > 4 else 4
cell_w, cell_h, label_h = 300, 170, 22
files = sorted(f for f in os.listdir(src) if f.lower().endswith(('.jpg', '.jpeg', '.png')))
for page in range(0, len(files), cols * rows):
    chunk = files[page:page + cols * rows]
    sheet = Image.new('RGB', (cols * cell_w, rows * (cell_h + label_h)), (20, 20, 24))
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(chunk):
        x = (i % cols) * cell_w
        y = (i // cols) * (cell_h + label_h)
        try:
            im = Image.open(os.path.join(src, name)).convert('RGB')
            w, h = im.size
            im.thumbnail((cell_w - 6, cell_h - 6))
            sheet.paste(im, (x + (cell_w - im.width) // 2, y + label_h + (cell_h - im.height) // 2))
            label = f'{name}  {w}x{h}  {w / h:.2f}'
        except Exception as e:  # noqa: BLE001
            label = f'{name}  ERROR {e}'
        draw.text((x + 4, y + 4), label, fill=(255, 230, 120))
    out = f'{prefix}{page // (cols * rows) + 1}.png'
    sheet.save(out)
    print('wrote', out, len(chunk))
