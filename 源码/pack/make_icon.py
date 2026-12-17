"""生成太阳系模拟器的应用图标：Windows 的 .ico 与 Android 的 mipmap 资源。
用法：python make_icon.py      （输出到本脚本所在目录下的 icon/）
"""
import math
import os
import random

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'icon')
AND = os.path.join(OUT, 'android')
os.makedirs(AND, exist_ok=True)
SS = 4                                    # 超采样倍数


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def radial_mask(size, power=1.0, strength=1.0):
    """中心亮、边缘暗的圆形蒙版。"""
    g = Image.radial_gradient('L').resize((size, size), Image.LANCZOS)
    return g.point(lambda v: int(255 * strength * (1 - v / 255) ** power))


def draw_art(size, stars=True, glow=True):
    """绘制图标主体（太阳、三条倾斜轨道、两颗行星），透明底。"""
    S = size * SS
    c = S / 2
    art = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    tilt = -24.0
    orbits = [(0.250, 0.094), (0.350, 0.132), (0.455, 0.172)]      # 椭圆半轴（占边长比例）

    def orbit_layer(rx, ry, front):
        layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        box = [c - rx * S, c - ry * S, c + rx * S, c + ry * S]
        w = max(2, int(S * 0.0085))
        d.arc(box, 0 if front else 180, 180 if front else 360, fill=(150, 205, 255, 150 if front else 95), width=w)
        return layer.rotate(tilt, resample=Image.BICUBIC, center=(c, c))

    def on_orbit(rx, ry, t):
        x, y = rx * S * math.cos(t), ry * S * math.sin(t)
        a = math.radians(-tilt)                      # PIL 旋转方向与数学方向相反
        return c + x * math.cos(a) - y * math.sin(a), c + x * math.sin(a) + y * math.cos(a)

    if stars:
        rnd = random.Random(7)
        d = ImageDraw.Draw(art)
        for _ in range(46):
            x, y = rnd.uniform(0.04, 0.96) * S, rnd.uniform(0.04, 0.96) * S
            if math.hypot(x - c, y - c) < 0.30 * S:
                continue
            r = rnd.uniform(0.0025, 0.006) * S
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, rnd.randint(90, 230)))
    if glow:
        gl = Image.new('RGBA', (S, S), (255, 176, 72, 255))
        art.alpha_composite(Image.composite(gl, Image.new('RGBA', (S, S), (0, 0, 0, 0)), radial_mask(S, 2.2, 0.62)))

    # 轨道后半圈 → 太阳 → 行星与前半圈（形成前后遮挡）
    for rx, ry in orbits:
        art.alpha_composite(orbit_layer(rx, ry, False))
    sr = 0.135 * S
    sun = Image.new('RGBA', (S, S), (255, 150, 40, 255))
    sun.paste(Image.new('RGBA', (S, S), (255, 240, 180, 255)), (0, 0), radial_mask(S, 1.25, 1.0))
    cm = Image.new('L', (S, S), 0)
    ImageDraw.Draw(cm).ellipse([c - sr, c - sr, c + sr, c + sr], fill=255)
    art.paste(sun, (0, 0), cm)

    # 内圈：蓝色行星 + 小卫星
    ex, ey = on_orbit(*orbits[1], math.radians(40))
    er = 0.047 * S
    d = ImageDraw.Draw(art)
    d.ellipse([ex - er, ey - er, ex + er, ey + er], fill=(52, 132, 255, 255))
    d.ellipse([ex - er * 0.95, ey - er * 0.95, ex + er * 0.25, ey + er * 0.15], fill=(120, 196, 255, 255))
    d.ellipse([ex - er * 0.35, ey - er * 0.55, ex + er * 0.55, ey + er * 0.35], fill=(96, 214, 140, 255))
    mx, my = ex + er * 1.75, ey - er * 1.25
    d.ellipse([mx - er * 0.28, my - er * 0.28, mx + er * 0.28, my + er * 0.28], fill=(220, 224, 232, 255))
    art.alpha_composite(orbit_layer(*orbits[1], True))

    # 外圈：带环的行星
    px, py = on_orbit(*orbits[2], math.radians(148))
    pr = 0.062 * S
    ring = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    box = [px - pr * 1.9, py - pr * 0.55, px + pr * 1.9, py + pr * 0.55]
    rd.arc(box, 180, 360, fill=(236, 214, 170, 255), width=max(2, int(S * 0.011)))
    art.alpha_composite(ring.rotate(-18, resample=Image.BICUBIC, center=(px, py)))
    d = ImageDraw.Draw(art)
    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(232, 200, 140, 255))
    d.ellipse([px - pr * 0.9, py - pr * 0.9, px + pr * 0.1, py + pr * 0.1], fill=(250, 228, 180, 255))
    front = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(front).arc(box, 0, 180, fill=(236, 214, 170, 255), width=max(2, int(S * 0.011)))
    art.alpha_composite(front.rotate(-18, resample=Image.BICUBIC, center=(px, py)))
    art.alpha_composite(orbit_layer(*orbits[2], True))

    return art.resize((size, size), Image.LANCZOS)


def background(size, rounded):
    """深蓝渐变底：rounded=True 为圆角方形，False 为整幅铺满（自适应图标的背景层）。"""
    S = size * SS
    grad = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        gd.line([(0, y), (S, y)], fill=lerp((18, 38, 88), (5, 9, 24), y / S) + (255,))
    mask = Image.new('L', (S, S), 0)
    if rounded == 'circle':
        ImageDraw.Draw(mask).ellipse([0, 0, S - 1, S - 1], fill=255)
    elif rounded:
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
    else:
        mask = Image.new('L', (S, S), 255)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.paste(grad, (0, 0), mask)
    return out.resize((size, size), Image.LANCZOS)


def main():
    base = 512
    icon = background(base, True)
    icon.alpha_composite(draw_art(base))
    icon.save(os.path.join(OUT, 'icon_512.png'))

    # Windows：多尺寸 .ico
    ico = background(256, True)
    ico.alpha_composite(draw_art(256))
    ico.save(os.path.join(OUT, 'icon.ico'), format='ICO', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

    # Android：传统图标（圆角方形 / 圆形）与自适应图标（前景 + 背景，108dp 画布）
    art = draw_art(base, stars=False, glow=True)
    fg = Image.new('RGBA', (base, base), (0, 0, 0, 0))
    inner = int(base * 0.74)                               # 主体收进安全区
    fg.alpha_composite(art.resize((inner, inner), Image.LANCZOS), ((base - inner) // 2, (base - inner) // 2))
    bg = background(base, False)
    for name, px in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        d = os.path.join(AND, 'mipmap-' + name)
        os.makedirs(d, exist_ok=True)
        s = int(round(48 * px))
        sq = background(s, True); sq.alpha_composite(draw_art(s))
        sq.save(os.path.join(d, 'ic_launcher.png'))
        ci = background(s, 'circle'); ci.alpha_composite(draw_art(s, stars=False))
        ci.save(os.path.join(d, 'ic_launcher_round.png'))
        s2 = int(round(108 * px))
        fg.resize((s2, s2), Image.LANCZOS).save(os.path.join(d, 'ic_launcher_foreground.png'))
        bg.resize((s2, s2), Image.LANCZOS).save(os.path.join(d, 'ic_launcher_background.png'))
    fg.save(os.path.join(OUT, 'foreground_512.png'))
    print('图标已生成：', OUT)
    for root, _, files in os.walk(OUT):
        for f in sorted(files):
            print('  ', os.path.relpath(os.path.join(root, f), OUT), os.path.getsize(os.path.join(root, f)))


main()
