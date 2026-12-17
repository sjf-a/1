#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 assets/dso.json —— 星图里的“较亮深空天体”：
Messier 110 个全部收录，另加几十个明亮的 NGC / IC / 星团。
数据来自 d3-celestial 的 messier.json、dsos.bright.json、dsos.14.json。

输出：每项 [编号, 中文名(可空), 赤经(度), 赤纬(度), 星等, 类别]
类别：gc 球状星团 / oc 疏散星团 / pn 行星状星云 / gal 星系 / neb 星云 / other 其他
"""
import json
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'raw', 'd3c', 'package', 'data')
OUT = os.path.join(ROOT, 'assets', 'dso.json')

KIND = {
    'oc': 'oc', 'gc': 'gc', 'pn': 'pn',
    's': 'gal', 'e': 'gal', 'i': 'gal', 'sd': 'gal', 's0': 'gal',
    'bn': 'neb', 'sfr': 'neb', 'snr': 'neb', 'rn': 'neb', 'dn': 'neb', 'en': 'neb',
    'pos': 'other',
}

# 常见中文名（不常见的只显示编号）
MESSIER_ZH = {
    'M1': '蟹状星云', 'M6': '蝴蝶星团', 'M7': '托勒密星团', 'M8': '礁湖星云',
    'M11': '野鸭星团', 'M13': '武仙座球状星团', 'M16': '鹰状星云', 'M17': '欧米伽星云',
    'M20': '三叶星云', 'M24': '人马座恒星云', 'M27': '哑铃星云', 'M31': '仙女座星系',
    'M33': '三角座星系', 'M42': '猎户座大星云', 'M43': '德梅兰星云', 'M44': '鬼宿星团',
    'M45': '昴星团', 'M51': '涡状星系', 'M57': '环状星云', 'M63': '向日葵星系',
    'M64': '黑眼星系', 'M76': '小哑铃星云', 'M81': '波德星系', 'M82': '雪茄星系',
    'M83': '南风车星系', 'M87': '室女座A星系', 'M94': '猫眼星系', 'M97': '猫头鹰星云',
    'M101': '风车星系', 'M104': '草帽星系',
}

# 明亮但不在 Messier 表里的（来自 dsos.bright.json）
BRIGHT_ZH = {
    'Cr 399': '衣架星团', 'IC 2602': '南昴星团', 'PGC 17223': '大麦哲伦云',
    'NGC 104': '杜鹃座47', 'NGC 869': '双星团', 'NGC 884': '双星团',
    'NGC 2244': '玫瑰星团', 'NGC 2264': '圣诞树星团', 'NGC 2362': '大犬座τ星团',
    'NGC 3372': '船底座大星云', 'NGC 3532': '许愿井星团', 'NGC 5139': '半人马座ω星团',
    'NGC 292': '小麦哲伦云', 'IC 2391': '船帆座ο星团',
}
BRIGHT_SKIP = {'GC'}          # 银心，不算深空天体

# 额外挑的著名 NGC / IC（来自 dsos.14.json）
EXTRA_ZH = {
    'NGC 7000': '北美洲星云', 'IC 434': '马头星云', 'NGC 6960': '面纱星云（西）',
    'NGC 6992': '面纱星云（东）', 'NGC 1499': '加利福尼亚星云', 'NGC 5128': '半人马座A',
    'NGC 253': '玉夫座星系', 'NGC 2070': '蜘蛛星云', 'NGC 6822': '巴纳德星系',
    'NGC 6543': '猫眼星云', 'NGC 7293': '螺旋星云', 'NGC 7635': '气泡星云',
    'NGC 6888': '新月星云', 'NGC 7023': '鸢尾花星云', 'IC 1805': '心脏星云',
    'IC 1848': '魂星云', 'NGC 6946': '烟花星系', 'NGC 4631': '鲸鱼星系',
    'NGC 281': '吃豆人星云',
}
EXTRA = ['NGC 7000', 'IC 434', 'NGC 6960', 'NGC 6992', 'NGC 1499', 'NGC 5128', 'NGC 253',
         'NGC 2070', 'NGC 6822', 'NGC 6543', 'NGC 7293', 'NGC 891', 'NGC 7635', 'NGC 6888',
         'NGC 7023', 'IC 1805', 'IC 1848', 'NGC 7331', 'NGC 6946', 'NGC 2403', 'NGC 2903',
         'NGC 4631', 'NGC 55', 'NGC 300', 'NGC 281']


def load(name):
    with open(os.path.join(DATA, name), encoding='utf-8') as f:
        return json.load(f)['features']


def radec(feat):
    lon, lat = feat['geometry']['coordinates']
    return round(lon % 360, 2), round(lat, 2)


def kind_of(t):
    return KIND.get(t, 'other')


def mag_of(feat):
    try:
        m = float(feat['properties'].get('mag'))
        return round(m, 1) if m < 90 else None
    except (TypeError, ValueError):
        return None


def main():
    rows = []
    taken = []

    def add(feat, name, zh):
        ra, dec = radec(feat)
        m = mag_of(feat)
        rows.append([name, zh or '', ra, dec, (m if m is not None else 99), kind_of(feat['properties'].get('type'))])
        taken.append((ra, dec))

    messier = load('messier.json')
    for f in messier:
        mid = f['id'].replace(' ', '')
        add(f, mid, MESSIER_ZH.get(mid, ''))

    # 亮天体里排除和 Messier 几乎重合的重复项
    def near(ra, dec, tol):
        for r0, d0 in taken:
            dr = ((ra - r0 + 180) % 360 - 180) * math.cos(math.radians(dec))
            if math.hypot(dr, dec - d0) < tol:
                return True
        return False

    for f in load('dsos.bright.json'):
        fid = f['id']
        if fid in BRIGHT_SKIP:
            continue
        ra, dec = radec(f)
        if near(ra, dec, 1.2):
            continue
        add(f, fid, BRIGHT_ZH.get(fid, ''))

    by_id = {f['id']: f for f in load('dsos.14.json')}
    for fid in EXTRA:
        f = by_id.get(fid)
        if f is None:
            print('  找不到：', fid)
            continue
        ra, dec = radec(f)
        if near(ra, dec, 0.3):
            continue
        add(f, fid, EXTRA_ZH.get(fid, ''))

    rows.sort(key=lambda r: (r[4], r[0]))
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, separators=(',', ':'))
    n_zh = sum(1 for r in rows if r[1])
    print('dso.json: %d 个深空天体（%d 个带中文名），%d KB' % (len(rows), n_zh, os.path.getsize(OUT) // 1024))
    from collections import Counter
    print('  类别:', dict(Counter(r[5] for r in rows)))
    print('  星等 <=8:', sum(1 for r in rows if r[4] <= 8), ' 未知星等:', sum(1 for r in rows if r[4] >= 90))


if __name__ == '__main__':
    main()
