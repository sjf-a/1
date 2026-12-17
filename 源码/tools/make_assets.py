"""把下载的原始数据处理成成品资源：
  assets/tex/*.jpg|png   行星/卫星纹理（等距圆柱投影）、土星环光学厚度贴图、银河辉光贴图
  assets/sky.json        打包后的星空数据（亮星、星座连线、星座名、亮星中文名）
用法：python tools/make_assets.py
"""
import base64
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
Image.MAX_IMAGE_PIXELS = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw')
OUT = os.path.join(ROOT, 'assets')
TEX = os.path.join(OUT, 'tex')
DATA = os.path.join(RAW, 'd3c', 'package', 'data')
os.makedirs(TEX, exist_ok=True)
total = 0


def load(rel):
    return Image.open(os.path.join(RAW, rel)).convert('RGB')


def crop_pct(im, x0, y0, x1, y1):
    w, h = im.size
    return im.crop((round(x0 / 100 * w), round(y0 / 100 * h), round(x1 / 100 * w), round(y1 / 100 * h)))


def save(im, name, size, quality=82):
    global total
    im = im.convert('RGB').resize(size, Image.LANCZOS)
    path = os.path.join(TEX, name)
    im.save(path, 'JPEG', quality=quality, optimize=True, progressive=True)
    total += os.path.getsize(path)
    print(f'{name:22s} {size[0]}x{size[1]}  {os.path.getsize(path) // 1024} KB')


def fill_invalid(im, thresh=16, blur=18):
    """把无数据的黑色区域用同一列最近的有效像素填上并柔化（冥王星南端、海卫一北半球等）。"""
    a = np.asarray(im).astype(np.int16)
    valid = a.max(axis=2) > thresh
    if valid.all() or not valid.any():
        return im
    h, w = valid.shape
    idx = np.arange(h)[:, None].repeat(w, 1)
    up = np.maximum.accumulate(np.where(valid, idx, -1), axis=0)
    down = np.minimum.accumulate(np.where(valid, idx, h)[::-1], axis=0)[::-1]
    use_up = (up >= 0) & ((down >= h) | (idx - up <= down - idx))
    src = np.where(use_up, up, np.clip(down, 0, h - 1))
    filled = a[src, np.arange(w)[None, :]].astype(np.uint8)
    soft = np.asarray(Image.fromarray(filled).filter(ImageFilter.GaussianBlur(blur)))
    return Image.fromarray(np.where(valid[:, :, None], a.astype(np.uint8), soft))


def mercator_to_equirect(im, lat_max, size, mercator=True):
    """只覆盖纬度 ±lat_max 的图重采样成覆盖 ±90° 的等距圆柱投影；两极未成像，用边缘纬圈的颜色平滑填充。
    mercator=True：源图是墨卡托投影；False：源图是等距圆柱投影。"""
    w, h = im.size
    W, H = size
    lat = 90 - (np.arange(H) + 0.5) / H * 180
    if mercator:
        phi = np.radians(np.clip(np.abs(lat), 0, lat_max))
        v = np.log(np.tan(np.pi / 4 + phi / 2)) / np.log(np.tan(np.pi / 4 + math.radians(lat_max) / 2))
    else:
        v = np.clip(np.abs(lat), 0, lat_max) / lat_max
    src_y = np.where(lat < 0, (1 + v) / 2 * h, (1 - v) / 2 * h)
    src_y = np.clip(src_y.astype(int), 0, h - 1)
    out = np.asarray(im)[src_y].copy()
    y0 = int(round((90 - lat_max) / 180 * H))
    y1 = int(round((90 + lat_max) / 180 * H))
    pad = W // 4

    def blur_row(row):
        ext = np.concatenate([row[-pad:], row, row[:pad]], axis=0)[None, :, :].repeat(3, axis=0)
        return np.asarray(Image.fromarray(ext).filter(ImageFilter.GaussianBlur(pad / 3)))[1, pad:-pad]

    if y0 > 0:
        out[:y0] = blur_row(out[y0])[None, :, :]
    if y1 < H:
        out[y1:] = blur_row(out[y1 - 1])[None, :, :]
    return Image.fromarray(out)


def filled(src, size, thresh=16):
    """先缩放到目标尺寸，再把无数据的黑色区域填掉并柔化。"""
    im = src if isinstance(src, Image.Image) else load(src)
    return fill_invalid(im.resize(size, Image.LANCZOS), thresh, blur=max(6, size[0] * 0.035))


# ---------- 程序化纹理用的球面噪声 ----------
def sphere_points(w, h):
    lon = (np.arange(w) + 0.5) / w * 2 * np.pi
    lat = np.pi / 2 - (np.arange(h) + 0.5) / h * np.pi
    lon, lat = np.meshgrid(lon, lat)
    return np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon), lat


def value_noise(x, y, z, seed, n=32):
    g = np.random.default_rng(seed).random((n, n, n)).astype(np.float32)
    xi, yi, zi = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
    xf, yf, zf = x - xi, y - yi, z - zi
    u, v, w_ = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf), zf * zf * (3 - 2 * zf)

    def at(dx, dy, dz):
        return g[(xi + dx) % n, (yi + dy) % n, (zi + dz) % n]

    c00 = at(0, 0, 0) * (1 - u) + at(1, 0, 0) * u
    c10 = at(0, 1, 0) * (1 - u) + at(1, 1, 0) * u
    c01 = at(0, 0, 1) * (1 - u) + at(1, 0, 1) * u
    c11 = at(0, 1, 1) * (1 - u) + at(1, 1, 1) * u
    return (c00 * (1 - v) + c10 * v) * (1 - w_) + (c01 * (1 - v) + c11 * v) * w_


def fbm(x, y, z, seed, octaves=5, lac=2.0, gain=0.5):
    total_, amp, freq, norm = 0, 1, 1, 0
    for o in range(octaves):
        total_ = total_ + amp * value_noise(x * freq + 7.3 * o, y * freq + 3.1 * o, z * freq + 5.7 * o, seed + o)
        norm += amp
        amp *= gain
        freq *= lac
    return total_ / norm


def banded(size, stops, seed, turb=4.0, streak=0.06, streak_freq=24, cirrus=0.0):
    """按纬度分带的气态行星纹理：stops 为 (纬度, 颜色) 列表。"""
    W, H = size
    x, y, z, lat = sphere_points(W, H)
    stops = sorted(stops, key=lambda s: s[0])                 # np.interp 要求自变量递增
    latd = np.degrees(lat) + turb * (fbm(x * 3, y * 3, z * 3, seed) - 0.5) * 2
    cols = np.array([c for _, c in stops], dtype=np.float32)
    lats = np.array([l for l, _ in stops], dtype=np.float32)
    out = np.zeros((H, W, 3), dtype=np.float32)
    for ch in range(3):
        out[:, :, ch] = np.interp(latd, lats, cols[:, ch])
    s = fbm(x * 1.5, y * streak_freq, z * 1.5, seed + 100, octaves=4) - 0.5
    out *= (1 + streak * 2 * s)[:, :, None]
    if cirrus > 0:   # 少量明亮的卷云条纹
        c = np.clip((fbm(x * 2, y * 46, z * 2, seed + 200, octaves=4) - 0.66) * 7, 0, 1)
        band = np.exp(-((np.degrees(lat) + 45) / 22) ** 2) + 0.6 * np.exp(-((np.degrees(lat) - 28) / 10) ** 2)
        out = out + (cirrus * c * band)[:, :, None] * np.array([0.9, 0.95, 1.0], dtype=np.float32)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))


def rocky(size, base, seed, contrast=0.16, craters=50):
    """小卫星/小天体的岩石或冰质纹理。"""
    W, H = size
    x, y, z, _ = sphere_points(W, H)
    v = 1 + contrast * 2 * (fbm(x * 2.5, y * 2.5, z * 2.5, seed) - 0.5) + 0.22 * (fbm(x * 1.1, y * 1.1, z * 1.1, seed + 50, octaves=3) - 0.5)
    rng = np.random.default_rng(seed)
    for _ in range(craters):
        c = rng.normal(size=3)
        c = c / np.linalg.norm(c)
        r = rng.uniform(0.03, 0.15)
        d = np.arccos(np.clip(x * c[0] + y * c[1] + z * c[2], -1, 1)) / r
        v += np.where(d < 1, -0.10 * (1 - d * d), 0) + 0.05 * np.exp(-((d - 1) / 0.16) ** 2)
    img = np.clip(np.array(base, dtype=np.float32)[None, None, :] * v[:, :, None], 0, 1)
    return Image.fromarray((img * 255).astype(np.uint8))


# ================= 真实影像 =================
def desaturate(im, keep, tint=(1.0, 1.0, 1.0)):
    """把增强彩色图向灰度靠拢，只保留 keep 比例的饱和度，再乘上一个色调。"""
    a = np.asarray(im).astype(np.float32)
    lum = (a @ np.array([0.299, 0.587, 0.114], dtype=np.float32))[:, :, None]
    return Image.fromarray(np.clip((lum + (a - lum) * keep) * np.array(tint, dtype=np.float32), 0, 255).astype(np.uint8))


save(desaturate(load('pia/PIA17386.jpg'), 0.28, (1.04, 1.0, 0.93)), 'mercury.jpg', (1024, 512))   # MESSENGER 增强彩色图，调淡
save(load('commons/Cylindrical_Map_of_Venus.jpg'), 'venus.jpg', (1024, 512))           # Magellan 雷达图
save(load('earth/Blue_Marble_2002.png'), 'earth_day.jpg', (2048, 1024), 84)            # Blue Marble 2002（含云）
save(load('earth/blackmarble_3600.jpg'), 'earth_night.jpg', (2048, 1024), 80)          # Black Marble 2016 夜间灯光
moon_src = 'moon_lroc_2k.tif' if os.path.exists(os.path.join(RAW, 'moon_lroc_2k.tif')) else 'moon_lroc_1k.jpg'
try:
    moon = load(moon_src)
    if moon.size != (2048, 1024):
        raise ValueError('unexpected size')
    save(moon, 'moon.jpg', (2048, 1024), 84)
except Exception as e:  # noqa: BLE001
    print('2k 月球图不可用，改用 1k：', e)
    save(load('moon_lroc_1k.jpg'), 'moon.jpg', (1024, 512), 84)
save(load('commons/Mars_Viking_MDIM21_ClrMosaic_1km.jpg'), 'mars.jpg', (2048, 1024), 84)   # Viking MDIM2.1 彩色拼接
save(filled('pia/PIA07782.jpg', (2048, 1024), 12), 'jupiter.jpg', (2048, 1024), 84)    # Cassini 木星全球图（补上拼接缝隙）
save(filled('commons/Pluto_color_mapmosaic.jpg', (2048, 1024)), 'pluto.jpg', (2048, 1024))   # New Horizons
save(mercator_to_equirect(load('pia/PIA00319.jpg'), 76.6, (1024, 512), mercator=False), 'io.jpg', (1024, 512))   # 原图只到 ±76.6°
save(load('commons/Europa_Voyager_GalileoSSI_global_mosaic.jpg'), 'europa.jpg', (1024, 512), 86)
save(mercator_to_equirect(crop_pct(load('commons/Ganymede_USGS_map.jpg'), 3.3, 48.3, 96.5, 89.4), 57, (1024, 512)), 'ganymede.jpg', (1024, 512))
save(mercator_to_equirect(crop_pct(load('commons/Callisto_USGS_map.jpg'), 3.6, 48.5, 96.4, 89.2), 57, (1024, 512)), 'callisto.jpg', (1024, 512))
save(crop_pct(load('commons/Color_map_of_Iapetus_PIA18436_Nov._2014.jpg'), 2.1, 3.1, 97.8, 77.5), 'iapetus.jpg', (1024, 512))
save(filled(crop_pct(load('commons/PIA18668_Map_of_Triton.jpg'), 2.7, 4.2, 97.3, 77.7), (1024, 512), 14), 'triton.jpg', (1024, 512))
save(filled('pia/PIA19866.jpg', (2048, 1024)), 'charon.jpg', (2048, 1024))                 # New Horizons
save(mercator_to_equirect(crop_pct(load('commons/PIA20354-Ceres-DwarfPlanet-MercatorMap-HAMO-20160322.jpg'), 0, 10.5, 100, 78.0), 51.8, (2048, 1024)), 'ceres.jpg', (2048, 1024))

# 灶神星：USGS WMS 的 Dawn HAMO 全球拼图（等距圆柱 4096×2048，clear filter 灰度，60 m/px）。
# HAMO 没拍到的北极区（顶部约 20%）用 fill_invalid 按列补；再按 DLR 真彩色拼图的平均色向暖色偏一点。
_v = fill_invalid(load('vesta/Vesta_HAMO_global_4096.jpg').resize((2048, 1024), Image.LANCZOS), 16, 40)
_va = np.asarray(_v).astype(np.float32)
_vg = _va.mean(axis=2, keepdims=True)
_vt = np.clip(_vg * np.array([1.08, 1.00, 0.92], dtype=np.float32), 0, 255)
save(Image.fromarray(_vt.astype(np.uint8)), 'vesta.jpg', (2048, 1024), 84)


def earth_clouds(size=(2048, 1024)):
    """云层：用带云的 Blue Marble 减去同一季节的无云版本，取 min(R,G,B) 的增量作为云的浓度。"""
    c = np.asarray(load('earth/Blue_Marble_2002.png').resize(size, Image.LANCZOS)).astype(np.float32) / 255
    d = np.asarray(load('earth/Land_ocean_ice_cloud_hires.jpg').resize(size, Image.LANCZOS)).astype(np.float32) / 255
    diff = d.min(axis=2) - c.min(axis=2)
    alpha = np.clip((diff - 0.11) / 0.34, 0, 1)
    save(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), 'earth_clouds.jpg', size, 80)


earth_clouds()

# 地球海陆掩膜（来自无云 Blue Marble）：着色器里用来做海洋高光
bm = np.asarray(load('earth/bluemarble_5400.jpg').resize((1024, 512), Image.LANCZOS)).astype(np.float32) / 255
r, g, b = bm[:, :, 0], bm[:, :, 1], bm[:, :, 2]
water = ((b > r + 0.02) & (b > g - 0.01) & (b < 0.72)).astype(np.uint8) * 255
Image.fromarray(water).filter(ImageFilter.GaussianBlur(0.8)).save(os.path.join(TEX, 'earth_spec.jpg'), 'JPEG', quality=80, optimize=True)
total += os.path.getsize(os.path.join(TEX, 'earth_spec.jpg'))
print('earth_spec.jpg         1024x512  %d KB' % (os.path.getsize(os.path.join(TEX, 'earth_spec.jpg')) // 1024))

# ================= 程序化纹理 =================
SATURN = [(90, (0.58, 0.60, 0.56)), (75, (0.66, 0.66, 0.58)), (60, (0.78, 0.72, 0.56)), (45, (0.86, 0.78, 0.60)), (30, (0.84, 0.74, 0.55)),
          (15, (0.90, 0.83, 0.66)), (0, (0.95, 0.90, 0.74)), (-15, (0.90, 0.83, 0.66)), (-30, (0.84, 0.74, 0.55)), (-45, (0.86, 0.78, 0.60)),
          (-60, (0.78, 0.72, 0.56)), (-75, (0.66, 0.66, 0.58)), (-90, (0.58, 0.60, 0.56))]
save(banded((1024, 512), SATURN, 11, turb=2.5, streak=0.05, streak_freq=30), 'saturn.jpg', (1024, 512), 86)
URANUS = [(90, (0.80, 0.91, 0.93)), (60, (0.73, 0.88, 0.90)), (0, (0.68, 0.86, 0.89)), (-60, (0.73, 0.88, 0.90)), (-90, (0.80, 0.91, 0.93))]
save(banded((1024, 512), URANUS, 12, turb=1.0, streak=0.012, streak_freq=14), 'uranus.jpg', (1024, 512), 88)
NEPTUNE = [(90, (0.30, 0.45, 0.85)), (60, (0.26, 0.42, 0.84)), (20, (0.22, 0.38, 0.82)), (0, (0.24, 0.40, 0.83)), (-20, (0.20, 0.35, 0.80)),
           (-60, (0.25, 0.41, 0.83)), (-90, (0.30, 0.45, 0.85))]
save(banded((1024, 512), NEPTUNE, 13, turb=3.0, streak=0.04, streak_freq=22, cirrus=0.45), 'neptune.jpg', (1024, 512), 88)
TITAN = [(90, (0.62, 0.45, 0.22)), (60, (0.70, 0.50, 0.24)), (20, (0.86, 0.63, 0.31)), (0, (0.88, 0.66, 0.33)), (-20, (0.88, 0.66, 0.34)),
         (-60, (0.90, 0.70, 0.38)), (-90, (0.92, 0.74, 0.42))]
save(banded((1024, 512), TITAN, 14, turb=2.0, streak=0.012, streak_freq=10), 'titan.jpg', (1024, 512), 88)
SMALL = {
    'phobos': ((0.50, 0.45, 0.40), 0.18, 60), 'deimos': ((0.52, 0.47, 0.42), 0.14, 40),
    'mimas': ((0.80, 0.80, 0.78), 0.12, 70), 'enceladus': ((0.95, 0.96, 0.97), 0.05, 30),
    'tethys': ((0.88, 0.88, 0.86), 0.10, 60), 'dione': ((0.82, 0.82, 0.80), 0.12, 60), 'rhea': ((0.78, 0.78, 0.76), 0.14, 80),
    'miranda': ((0.72, 0.72, 0.72), 0.16, 60), 'ariel': ((0.70, 0.70, 0.70), 0.14, 70),
    'umbriel': ((0.42, 0.42, 0.42), 0.14, 70), 'titania': ((0.60, 0.58, 0.56), 0.14, 70), 'oberon': ((0.52, 0.50, 0.48), 0.15, 70),
}
for i, (name, (base, contrast, craters)) in enumerate(SMALL.items()):
    save(rocky((512, 256), base, 30 + i, contrast, craters), f'{name}.jpg', (512, 256), 84)


# ================= 土星环：光学厚度与颜色随半径的分布 =================
def saturn_ring(w=2048):
    global total
    r = np.linspace(66900.0, 140400.0, w)            # 公里：D 环内缘到 F 环外侧
    tau = np.zeros(w)
    col = np.zeros((w, 3))

    def seg(a, b, t0, t1, c0, c1):
        m = (r >= a) & (r < b)
        f = (r[m] - a) / (b - a)
        tau[m] = t0 + (t1 - t0) * f
        col[m] = np.array(c0)[None, :] * (1 - f[:, None]) + np.array(c1)[None, :] * f[:, None]

    seg(66900, 74510, 0.002, 0.004, (0.45, 0.42, 0.38), (0.45, 0.42, 0.38))       # D 环
    seg(74510, 92000, 0.06, 0.14, (0.52, 0.48, 0.43), (0.60, 0.55, 0.48))         # C 环
    seg(92000, 117580, 1.2, 2.4, (0.86, 0.80, 0.68), (0.93, 0.88, 0.77))          # B 环
    seg(117580, 118000, 0.01, 0.01, (0.50, 0.47, 0.42), (0.50, 0.47, 0.42))       # 惠更斯环缝
    seg(118000, 122170, 0.06, 0.10, (0.55, 0.51, 0.45), (0.58, 0.54, 0.47))       # 卡西尼缝
    seg(122170, 133589, 0.45, 0.65, (0.80, 0.76, 0.68), (0.84, 0.80, 0.72))       # A 环
    seg(133589, 133914, 0.0, 0.0, (0, 0, 0), (0, 0, 0))                            # 恩克环缝
    seg(133914, 136505, 0.50, 0.55, (0.82, 0.78, 0.70), (0.82, 0.78, 0.70))
    seg(136505, 136540, 0.0, 0.0, (0, 0, 0), (0, 0, 0))                            # 基勒环缝
    seg(136540, 136775, 0.50, 0.50, (0.80, 0.76, 0.68), (0.80, 0.76, 0.68))
    seg(136775, 139800, 0.003, 0.003, (0.50, 0.47, 0.42), (0.50, 0.47, 0.42))       # 洛希缝
    seg(140120, 140240, 0.15, 0.15, (0.85, 0.82, 0.75), (0.85, 0.82, 0.75))         # F 环

    def smooth(a, k):
        return np.convolve(np.pad(a, (k, k), mode='edge'), np.ones(k) / k, mode='same')[k:-k]

    rng = np.random.default_rng(7)
    n = 0.5 * smooth(rng.random(w), 3) + 0.3 * smooth(rng.random(w), 9) + 0.2 * smooth(rng.random(w), 31)
    n = (n - n.min()) / (n.max() - n.min())
    tau = smooth(tau * (0.75 + 0.5 * n), 2)
    img = np.zeros((4, w, 4), dtype=np.uint8)
    img[:, :, :3] = (np.clip(col, 0, 1) * 255).astype(np.uint8)[None, :, :]
    img[:, :, 3] = (np.clip(tau / 3.0, 0, 1) * 255).astype(np.uint8)[None, :]      # alpha 通道存 光学厚度/3
    path = os.path.join(TEX, 'saturn_ring.png')
    Image.fromarray(img, 'RGBA').save(path, optimize=True)
    total += os.path.getsize(path)
    print('saturn_ring.png        %dx4  %d KB' % (w, os.path.getsize(path) // 1024))


saturn_ring()


# ================= 银河辉光 =================
def milkyway(size=(1024, 512)):
    global total
    W, H = size
    j = json.load(open(os.path.join(DATA, 'mw.json'), encoding='utf-8'))
    acc = np.zeros((H, W), dtype=np.float32)
    for f, wt in zip(j['features'], [0.16, 0.17, 0.19, 0.22, 0.26]):      # 由外到内 5 级亮度
        mask = Image.new('L', (W, H), 0)
        d = ImageDraw.Draw(mask)
        for poly in f['geometry']['coordinates']:
            for k, ring in enumerate(poly):
                d.polygon([((lon + 180) / 360 * W, (90 - lat) / 180 * H) for lon, lat in ring], fill=255 if k == 0 else 0)
        acc += np.asarray(mask, dtype=np.float32) / 255 * wt
    img = Image.fromarray((np.clip(acc, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))
    path = os.path.join(TEX, 'milkyway.jpg')
    img.save(path, 'JPEG', quality=86, optimize=True)
    total += os.path.getsize(path)
    print('milkyway.jpg           %dx%d  %d KB' % (W, H, os.path.getsize(path) // 1024))


milkyway()

# ================= 星空数据 =================
CONST_ZH = {
    'And': '仙女座', 'Ant': '唧筒座', 'Aps': '天燕座', 'Aqr': '宝瓶座', 'Aql': '天鹰座', 'Ara': '天坛座', 'Ari': '白羊座', 'Aur': '御夫座',
    'Boo': '牧夫座', 'Cae': '雕具座', 'Cam': '鹿豹座', 'Cnc': '巨蟹座', 'CVn': '猎犬座', 'CMa': '大犬座', 'CMi': '小犬座', 'Cap': '摩羯座',
    'Car': '船底座', 'Cas': '仙后座', 'Cen': '半人马座', 'Cep': '仙王座', 'Cet': '鲸鱼座', 'Cha': '蝘蜓座', 'Cir': '圆规座', 'Col': '天鸽座',
    'Com': '后发座', 'CrA': '南冕座', 'CrB': '北冕座', 'Crv': '乌鸦座', 'Crt': '巨爵座', 'Cru': '南十字座', 'Cyg': '天鹅座', 'Del': '海豚座',
    'Dor': '剑鱼座', 'Dra': '天龙座', 'Equ': '小马座', 'Eri': '波江座', 'For': '天炉座', 'Gem': '双子座', 'Gru': '天鹤座', 'Her': '武仙座',
    'Hor': '时钟座', 'Hya': '长蛇座', 'Hyi': '水蛇座', 'Ind': '印第安座', 'Lac': '蝎虎座', 'Leo': '狮子座', 'LMi': '小狮座', 'Lep': '天兔座',
    'Lib': '天秤座', 'Lup': '豺狼座', 'Lyn': '天猫座', 'Lyr': '天琴座', 'Men': '山案座', 'Mic': '显微镜座', 'Mon': '麒麟座', 'Mus': '苍蝇座',
    'Nor': '矩尺座', 'Oct': '南极座', 'Oph': '蛇夫座', 'Ori': '猎户座', 'Pav': '孔雀座', 'Peg': '飞马座', 'Per': '英仙座', 'Phe': '凤凰座',
    'Pic': '绘架座', 'Psc': '双鱼座', 'PsA': '南鱼座', 'Pup': '船尾座', 'Pyx': '罗盘座', 'Ret': '网罟座', 'Sge': '天箭座', 'Sgr': '人马座',
    'Sco': '天蝎座', 'Scl': '玉夫座', 'Sct': '盾牌座', 'Ser': '巨蛇座', 'Sex': '六分仪座', 'Tau': '金牛座', 'Tel': '望远镜座', 'Tri': '三角座',
    'TrA': '南三角座', 'Tuc': '杜鹃座', 'UMa': '大熊座', 'UMi': '小熊座', 'Vel': '船帆座', 'Vir': '室女座', 'Vol': '飞鱼座', 'Vul': '狐狸座',
}
# 亮星中文名：(HIP, 中文名, 预期赤经°, 预期赤纬°, 预期星等) —— 预期值只用于核对 HIP 编号有没有记错
STAR_ZH = [
    (32349, '天狼星', 101.29, -16.72, -1.46), (30438, '老人星', 95.99, -52.70, -0.74), (71683, '南门二', 219.90, -60.83, -0.27),
    (69673, '大角星', 213.92, 19.18, -0.05), (91262, '织女星', 279.23, 38.78, 0.03), (24608, '五车二', 79.17, 45.998, 0.08),
    (24436, '参宿七', 78.63, -8.20, 0.13), (37279, '南河三', 114.83, 5.22, 0.34), (7588, '水委一', 24.43, -57.24, 0.46),
    (27989, '参宿四', 88.79, 7.41, 0.50), (68702, '马腹一', 210.96, -60.37, 0.61), (97649, '河鼓二', 297.70, 8.87, 0.77),
    (60718, '十字架二', 186.65, -63.10, 0.76), (21421, '毕宿五', 68.98, 16.51, 0.85), (80763, '心宿二', 247.35, -26.43, 0.96),
    (65474, '角宿一', 201.30, -11.16, 0.97), (37826, '北河三', 116.33, 28.03, 1.14), (113368, '北落师门', 344.41, -29.62, 1.16),
    (102098, '天津四', 310.36, 45.28, 1.25), (62434, '十字架三', 191.93, -59.69, 1.25), (49669, '轩辕十四', 152.09, 11.97, 1.36),
    (33579, '弧矢七', 104.66, -28.97, 1.50), (36850, '北河二', 113.65, 31.89, 1.58), (61084, '十字架一', 187.79, -57.11, 1.64),
    (85927, '尾宿八', 263.40, -37.10, 1.62), (25336, '参宿五', 81.28, 6.35, 1.64), (25428, '五车五', 81.57, 28.61, 1.65),
    (45238, '南船五', 138.30, -69.72, 1.69), (26311, '参宿二', 84.05, -1.20, 1.69), (26727, '参宿一', 85.19, -1.94, 1.77),
    (25930, '参宿三', 83.00, -0.30, 2.23), (62956, '玉衡', 193.51, 55.96, 1.77), (54061, '天枢', 165.93, 61.75, 1.79),
    (15863, '天船三', 51.08, 49.86, 1.79), (34444, '弧矢一', 107.10, -26.39, 1.84), (86228, '尾宿五', 264.33, -43.00, 1.87),
    (90185, '箕宿三', 276.04, -34.38, 1.85), (41037, '海石一', 125.63, -59.51, 1.86), (67301, '摇光', 206.89, 49.31, 1.86),
    (28360, '五车三', 89.88, 44.95, 1.90), (82273, '三角形三', 252.17, -69.03, 1.91), (31681, '井宿三', 99.43, 16.40, 1.93),
    (100751, '孔雀十一', 306.41, -56.74, 1.94), (97199, '天社三', 177.26, -54.71, 1.96), (30324, '军市一', 95.67, -17.96, 1.98),
    (11767, '北极星', 37.95, 89.26, 1.98), (46390, '星宿一', 141.90, -8.66, 1.98), (9884, '娄宿三', 31.79, 23.46, 2.00),
    (50583, '轩辕十二', 154.99, 19.84, 2.08), (3419, '土司空', 10.90, -17.99, 2.04), (65378, '开阳', 200.98, 54.93, 2.23),
    (92855, '斗宿四', 283.82, -26.30, 2.05), (68933, '库楼三', 211.67, -36.37, 2.06), (5447, '奎宿九', 17.43, 35.62, 2.05),
    (677, '壁宿二', 2.10, 29.09, 2.06), (86032, '候', 263.73, 12.56, 2.08), (72607, '北极二', 222.68, 74.16, 2.08),
    (27366, '参宿六', 86.94, -9.67, 2.09), (57632, '五帝座一', 177.26, 14.57, 2.14), (14576, '大陵五', 47.04, 40.96, 2.12),
    (109268, '鹤一', 332.06, -46.96, 1.74), (100453, '天津一', 305.56, 40.26, 2.23), (104214, '天津九', 311.55, 33.97, 2.48),
    (95947, '辇道增七', 292.68, 27.96, 3.08), (105199, '天钩五', 319.64, 62.59, 2.45),
    (53910, '天璇', 165.46, 56.38, 2.37), (58001, '天玑', 178.46, 53.69, 2.44), (59774, '天权', 183.86, 57.03, 3.31),
    (17702, '昴宿六', 56.87, 24.11, 2.87), (17499, '昴宿一', 56.22, 24.11, 3.70), (17573, '昴宿四', 56.45, 24.37, 3.87),
    (17608, '昴宿五', 56.58, 23.95, 4.18), (17531, '昴宿二', 56.35, 24.47, 4.30), (23873, '昴宿七', 57.29, 24.05, 3.63),
    (17463, '昴宿增十六', 56.20, 24.29, 5.46), (17588, '昴宿增十二', 56.48, 24.55, 5.76), (23875, '昴宿增九', 57.30, 24.14, 5.09),
]


def angdiff(a, b):
    return abs((a - b + 180) % 360 - 180)


def pack_sky():
    stars = json.load(open(os.path.join(DATA, 'stars.6.json'), encoding='utf-8'))['features']
    by_hip = {}
    buf = bytearray()
    for s in stars:
        mag = float(s['properties']['mag'])
        try:
            bv = float(s['properties'].get('bv', 0.6))
        except (TypeError, ValueError):
            bv = 0.6
        lon, lat = s['geometry']['coordinates']
        ra = lon % 360
        buf += struct.pack('<HhhB', round(ra / 360 * 65535) % 65536, round(lat / 90 * 32767), round(mag * 100), max(0, min(255, round((bv + 0.5) * 100))))
        by_hip[str(s.get('id'))] = (ra, lat, mag)
    lines = json.load(open(os.path.join(DATA, 'constellations.lines.json'), encoding='utf-8'))['features']
    lb = bytearray()
    n_seg = 0
    for f in lines:
        for line in f['geometry']['coordinates']:
            lb += struct.pack('<H', len(line))
            for lon, lat in line:
                lb += struct.pack('<Hh', round((lon % 360) / 360 * 65535) % 65536, round(lat / 90 * 32767))
            n_seg += 1
    cons = []
    for f in json.load(open(os.path.join(DATA, 'constellations.json'), encoding='utf-8'))['features']:
        desig = f['properties'].get('desig')
        if desig in CONST_ZH:
            lon, lat = f['geometry']['coordinates']
            cons.append({'id': desig, 'zh': CONST_ZH[desig], 'ra': round(lon % 360, 2), 'dec': round(lat, 2)})
    names = []
    for hip, zh, ra0, dec0, mag0 in STAR_ZH:
        st = by_hip.get(str(hip))
        if st and angdiff(st[0], ra0) < 1.5 and abs(st[1] - dec0) < 1.5 and abs(st[2] - mag0) < 0.6:
            names.append({'ra': round(st[0], 2), 'dec': round(st[1], 2), 'mag': round(st[2], 2), 'zh': zh})
        else:
            print('  跳过（与预期不符）：', hip, zh, st)
    out = {
        'starCount': len(stars), 'stars': base64.b64encode(bytes(buf)).decode('ascii'),
        'lines': base64.b64encode(bytes(lb)).decode('ascii'), 'lineCount': n_seg,
        'constellations': cons, 'names': names,
    }
    path = os.path.join(OUT, 'sky.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('sky.json: %d 颗星, %d 段连线, %d 个星座, %d 个亮星名, %d KB' % (len(stars), n_seg, len(cons), len(names), os.path.getsize(path) // 1024))


pack_sky()
print('纹理总计 %.2f MB' % (total / 1048576))
