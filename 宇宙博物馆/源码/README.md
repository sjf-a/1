# 宇宙博物馆 · 源码说明（含「缺哪些文件」清单）

## 目录结构

```
源码/
├─ src/                   原生 JS + WebGL 源码（index.html, app.js, astro.js, bodies.js,
│                         gl.js, galaxy.js, lab.js, tzdata.js, starmap.js）
├─ build.mjs              node build.mjs → dist/太阳系模拟器.html（约 2.44 MB 单文件）
├─ assets/                dso.json · sky.json（星表；很小）
├─ prodata/               贴图、Gaia 3D、词条图、chron.json、stars_named.json、
│                         star_spectra.json、star_xp.json、dso2.json …
├─ cdata/                 全量 895,910 编号小行星（asteroids.bin 32 MB）
├─ pack/windows/          MainForm.cs · build.ps1 · selftest.ps1 · app.manifest
│                         + cache/（WebView2 SDK 缓存 10.8 MB）
├─ pack/icon/             图标（icon.ico 等 0.6 MB）
├─ core/nbody_proto.py    N 体实验原型（Python）
└─ README.md              ← 本文件
```

## ⚠ 源码里没有的文件（GitHub 限制 → 需从 Release 补）

Release：<https://github.com/sjf-a/1/releases/tag/museum-v1> → `CosmicMuseum-Windows.zip`（或 `CosmicMuseum-Setup.exe`）

| 文件 | 大小 | 为什么没有 | 怎么补 |
|---|---:|---|---|
| `prodata/gaia3d.bin` | **160 MB** | GitHub 单文件限制 100 MB，放不进 git | 从 Release 的 `CosmicMuseum-Windows.zip` 解压 → 把 `prodata/gaia3d.bin` 复制到 `源码/prodata/` |
| `prodata/gaia_sample.bin` | 14 MB | 早期演示用的 30 万颗抽样（已不用） | 同上 zip 里有；不影响运行 |
| `assets/tex/` | 96 MB | 与 `prodata/tex/` 内容是同一套贴图（只用来列文件名） | **不用补**：`build.mjs` 找不到 `assets/tex` 会自动改用 `prodata/tex` |
| `dist/太阳系模拟器.html` | 2.4 MB | 构建产物 | `node build.mjs` 重新生成 |
| `test/` `tools/` | — | 开发用脚本 | 未上传 |

> ✅ 除了上表，`src` / `prodata`（其余数据）/ `cdata` / `pack` / `build.mjs` 都齐了；
> 补上 `gaia3d.bin` 就能从源码完整重建。

## 从源码重建

前置：Node.js（18+）· Windows + .NET Framework 4.x 的 `csc.exe`（`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`，Windows 自带）

```powershell
cd 宇宙博物馆/源码

# 1) 生成单文件网页  → dist/太阳系模拟器.html（2.44 MB）
node build.mjs

# 2) 打包 Windows 桌面版 → ..\..\宇宙博物馆-Windows\
powershell -ExecutionPolicy Bypass -File pack\windows\build.ps1 `
    -Html dist\太阳系模拟器.html -OutRoot ..\..\ -NoZip

# 3) 把运行数据放进输出目录
Copy-Item prodata ..\..\宇宙博物馆-Windows\prodata -Recurse
Copy-Item cdata   ..\..\宇宙博物馆-Windows\cdata   -Recurse

# 4) 自检（退出码 0 = 页面就绪）
..\..\宇宙博物馆-Windows\宇宙博物馆.exe --selftest
```

> 若 `prodata/gaia3d.bin` 缺：第 1 步仍可成功（build 只读 json/src）；但打开「更多天体」会加载失败 —— 先从 Release zip 补上它。

## 数据说明

| 文件 | 内容 |
|---|---|
| `prodata/gaia3d.bin` | 10,000,000 颗 Gaia DR3 抽样：float32 ×4（x,y,z kpc + 视星等），160 MB |
| `prodata/dso2.json` | OpenNGC 12,950 个编号天体 |
| `prodata/stars_named.json` | HYG 25 pc 内 105 颗有专名恒星（含中文名 / 描述） |
| `prodata/star_spectra.json` | Gaia DR3 GSP-Phot 的 Teff / log g / [M/H]（24 颗） |
| `prodata/star_xp.json` | 43 颗 Gaia DR3/SP 实测 XP 光谱（343 点，336–1020 nm）— 解析自 Gaia DR3/SP XPSD 数据库 |
| `prodata/dsoimg/` | 45 张深空 DSS2 词条图 + 22 张恒星 DSS2 图 |
| `prodata/chron.json` | 五卷 56 条史书（long + refs 资料链接） |
| `cdata/` | asteroids.bin 32 MB（895,910 颗编号小行星轨道根数） |
| `assets/sky.json` `assets/dso.json` | 8K 星图星点 / 星座 / 深空表 |

## 许可

MIT + NO CLAUDE License（MITNC-1.0）· 免费 · 离线 · 可修改 · 可自由使用与商用（Anthropic, PBC 及其关联方、Claude / Claude Code / ClaudeBot 等除外）· 使用了 AI 辅助制作
数据版权归 ESA Gaia / NASA / JPL / CDS / HYG / OpenNGC 等来源所有。
