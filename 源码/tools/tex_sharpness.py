"""贴图清晰度诊断：按经度分区统计纹理的高频能量，用来判断“半边高清、半边低清”是数据本身如此，还是处理/渲染造成的。
用法：python tools/tex_sharpness.py
"""
import os
import sys

import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, 'assets', 'tex')
RAW = os.path.join(ROOT, 'raw')
N = 8


def profile(im):
    """返回 N 个经度分区的相对清晰度（与全图平均之比）。"""
    a = np.asarray(im.convert('L').resize((2048, 1024), Image.LANCZOS)).astype(np.float32)
    h, w = a.shape
    band = a[int(h * 0.15):int(h * 0.85)]                       # 去掉两极（那里受投影拉伸影响）
    hp = np.abs(band[:, 2:] - band[:, :-2])                     # 水平方向的高频能量
    col = hp.mean(axis=0)
    col = np.convolve(col, np.ones(33) / 33, mode='same')
    sec = np.array([col[int(i * len(col) / N):int((i + 1) * len(col) / N)].mean() for i in range(N)])
    return sec / sec.mean()


def show(name, im):
    p = profile(im)
    print(f'{name:22s} ' + ' '.join(f'{v:5.2f}' for v in p) + f'   最清晰/最模糊 = {p.max() / p.min():.2f}')


print('经度分区（0% → 100%，每区 45°）的相对清晰度，1.00 为全图平均')
for n in ['earth_day', 'moon', 'mars', 'jupiter', 'mercury', 'venus', 'pluto', 'charon', 'triton', 'iapetus', 'io', 'europa', 'ganymede', 'callisto', 'ceres']:
    show(n, Image.open(os.path.join(TEX, n + '.jpg')))
print('\n原始文件（处理前）')
for n in ['pia/PIA07782.jpg', 'pia/PIA19866.jpg', 'commons/Pluto_color_mapmosaic.jpg', 'commons/PIA18668_Map_of_Triton.jpg',
          'commons/Color_map_of_Iapetus_PIA18436_Nov._2014.jpg', 'commons/Ganymede_USGS_map.jpg', 'commons/Callisto_USGS_map.jpg',
          'commons/Europa_Voyager_GalileoSSI_global_mosaic.jpg', 'moon_lroc_1k.jpg']:
    show(os.path.basename(n), Image.open(os.path.join(RAW, n)))
p = os.path.join(RAW, 'moon_lroc_2k.tif')
with open(p, 'rb') as f:
    head = f.read(16)
print('\nmoon_lroc_2k.tif 头 16 字节：', head)
