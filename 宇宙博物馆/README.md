# 宇宙博物馆 · Cosmic Museum

**离线宇宙模拟 / 科普软件（Windows 桌面版）** · 版本 1.0 · 2026-12-19

> 从太阳系出发，看到 1000 万颗 Gaia 恒星、银河系与太阳绕银心，还能自己动手搭一个 N 体天体系统做物理模拟。

---

## 下载

见本仓库 **Releases** → `museum-v1`：

| 文件 | 说明 |
|---|---|
| `宇宙博物馆-安装包.exe` | **一键安装包**：双击 → 「一键安装到桌面」→ 装到 `桌面\宇宙博物馆` 并创建快捷方式（无需管理员权限，不写注册表） |
| `宇宙博物馆-Windows.zip` | 免安装版：解压后运行 `宇宙博物馆.exe`（完整数据，约 288 MB） |
| `宇宙博物馆-宣传视频.mp4` | 44.4 s · 1920×1080 · 30 fps 宣传片 |

## 三个模块

### 1. 太阳系（主界面）
- 39 个主天体（太阳 + 8 行星 + 21 卫星 + 5 矮行星 + 2 小行星 + 2 彗星）
- **5,010** 颗编号小行星 + **609** 颗编号彗星；**全量 895,910** 颗编号小行星（GPU 顶点着色器 Kepler 求解）
- 8K 贴图 38 张、59 张主列表影像、46 张空间设备资料卡
- 星图：NASA Deep Star Maps 2020 8K 底图 + 星座线 / 星点 / 深空天体
- 拉格朗日点、引力场、磁场、常见轨道、奥尔特云、日地关系示意 …
- 顶栏：环绕 / 俯视 / 侧视 / 从地球看 / 星图 / 取消聚焦 / 编年史 / 回位

### 2. 更多天体（顶栏「更多天体」→ 两个视图二选一）
**① Gaia 3D 星图**
- **10,000,000 颗** Gaia DR3 均匀抽样（全表约 18.1 亿源），float32 全精度 3D 坐标（x,y,z kpc + 视星等，160 MB）
- 拖拽旋转 · 滚轮缩放（上限 **×1,000,000**）· ＋放大 / －缩小 / 取消聚焦 / **回位**
- 缩放 ≥20× 时逐颗画星点 → 可分辨单颗恒星
- **搜索**：NGC / IC / M 编号、英文名、中文名、星座、类型；105 颗有专名近邻恒星（天狼星、织女星…）
- **词条**：45 个研究多的梅西耶 / 著名星系有 DSS2 高清图（640×640）+ 中文描述 + Wikipedia / SIMBAD 链接；没有词条的显示「暂无词条 · 编号 xxx」；点任意 Gaia 星显示「Gaia 抽样 #N」+ 距离 / 星等 / 银道坐标
- **恒星词条 + 光谱词条**：距离、星等、光谱型、色指数、有效温度 / log g / [M/H]（24 颗来自 Gaia DR3 GSP-Phot，其余由 B−V 估算）；**43 颗有 Gaia DR3/SP 实测 XP 平均光谱（336–1020 nm · 343 点，来自本地 Gaia DR3/SP XPSD 数据库）**，其余按有效温度画黑体谱；可见光色带、峰值波长、O/B/A/F/G/K/M 分类说明 + 资料链接
- **默认聚焦太阳**；Esc / Backspace 取消聚焦

**② 银河系 · 太阳轨道**
- 3D 银河系示意（约 24,000 点：4 主旋臂 + 2 副臂 + 核球 + 盘面星场）
- 太阳沿 R₀ = 8.2 kpc 轨道绕银心，动态轨迹（最近 0.22 圈）
- 播放 / 暂停 / 重置 / 回位 / 速度；t、圈数、周期 229 Myr；v ≈ 220 km/s
- 12,950 个编号天体（OpenNGC 全表）

### 3. N 体实验
- 预设：太阳+地球 / 太阳+木星+土星 / 双星+行星 / 图-8 三体 / 黑洞+恒星 / 中子星+类地行星 / 太阳系·八大行星 / **自定义（空白 · 完全自由：没有太阳，从 0 个天体开始）**
- 3D 四阶 Yoshida 辛积分；3D / 2D 切换；能量相对漂移 ~1e-15
- 轨道参数 a · e · i · T · 近/远点；洛希极限（流体 2.44 / 刚体 1.26）；碰撞合并；潮汐解体
- 可改每个天体的质量（M☉ / M⊕ / kg）/ 坐标 / 速度；自动跟踪（天体 / 系统质心）；双击跟踪
- **拖速度把手**：选中天体 → 金色速度箭头圆点可拖 → 自由改方向 + 大小；**实时虚线预测轨道**（1 / 3 / 10 年）
- 「把 a / e / i 应用到选中的天体」按钮；自定义预设第一颗默认在原点 (0,0,0)、初始速度 0
- **回退**：回到模拟开始（t = 0）但保留全部天体数据；重置 = 按预设重建
- 太阳系预设可开「绕银河 220 km/s」；速度 1–300 步/帧；回位 / 适应视图 / 重置

### 4. 天文探索史书
- 五卷 56 条：从 1054 年客星到 2024 欧罗巴快船
- 每条含详细记述 + Wikipedia 资料链接（不跳转模拟时间）

## 数据来源

| 数据 | 来源 |
|---|---|
| 行星 / 卫星轨道与物理参数 | JPL / NASA 公开数据（近似星历） |
| 5,010 小行星 + 609 彗星 | JPL SBDB 轨道根数（近似） |
| 全量 895,910 编号小行星 | 编号小行星表 |
| Gaia 3D 星图 | ESA Gaia DR3（TAP，random_index 均匀抽样 1000 万；视差→距离） |
| 星云 / 星团 / 星系 | OpenNGC（12,950 个） |
| 恒星词条 | HYG Database v4.1（25 pc 内 105 颗有专名） |
| 恒星光谱参数 | Gaia DR3 GSP-Phot（Teff / log g / [M/H]）+ B−V 估算 |
| 图像 | CDS hips2fits · DSS2 color（640×640）；NASA Deep Star Maps 2020（8K） |

数据用于科普与演示，为近似值，不可用于导航或科研精密计算。

## 目录

```
宇宙博物馆/
├─ README.md                ← 本文件
├─ 宇宙博物馆-说明.md        完整说明书
├─ 宇宙博物馆-介绍.docx       图文介绍（9 图）
├─ 预览/                    9 张 1920×1080 截图
└─ 源码/
   ├─ src/                  纯原生 JS + WebGL 源码（index.html, app.js, astro.js, bodies.js, gl.js,
   │                        galaxy.js, lab.js, tzdata.js, starmap.js）
   ├─ build.mjs             node build.mjs → dist/太阳系模拟器.html（单文件）
   ├─ pack/windows/         WebView2 外壳（MainForm.cs / build.ps1 / selftest.ps1 / app.manifest）
   ├─ prodata/              贴图、Gaia 3D、词条图、chron.json、stars_named.json、star_spectra.json、star_xp.json …
   │                        （不含 gaia3d.bin 160 MB / gaia_sample.bin —— 在 Release 的 zip / 安装包里）
   ├─ assets/               dso.json · sky.json
   └─ cdata/                全量 895,910 编号小行星数据（32 MB）
```

> ⚠ **源码里缺哪些文件、怎么补齐 → 见 [`源码/README.md`](源码/README.md)**（gaia3d.bin 160 MB 没进 git；`assets/tex` 用 prodata/tex 代替）

## 重新构建

```powershell
cd 源码
node build.mjs                      # 生成 dist/太阳系模拟器.html
powershell -ExecutionPolicy Bypass -File pack\windows\build.ps1 -Html dist\太阳系模拟器.html -OutRoot ..\ -NoZip
```
把 `prodata\` 和 `cdata\` 复制到输出的 `宇宙博物馆-Windows\` 旁边即可运行。
（`prodata\gaia3d.bin` 160 MB 太大没有进 git；从 Release 的 zip 里取。）

## 许可
- 免费 · 离线 · 可修改 · 禁止商业售卖（CC BY-NC-SA 4.0）
- 使用了 AI 辅助制作
- 数据版权归各来源（ESA Gaia / NASA / JPL / CDS / HYG / OpenNGC）所有
