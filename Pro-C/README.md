# 太阳系模拟器 Pro-C（全量版）

在标准版与 Pro（B 档）之上，Pro-C 是 Windows 单机全量版：
**8K 贴图 + 全量 895,910 颗编号小行星（GPU 轨道计算）+ 全量搜索 + 46 张空间设备资料卡 + 56 条图文编年史独立页 + 拉格朗日点 / 引力场 / 磁场 / 常见轨道 + 一键安装包**。

- 声明：[声明.md](声明.md)（数据来源、精度、许可、免责）
- 图文介绍：`太阳系模拟器-Pro-C-介绍.docx` / `.md`
- 成品（安装包 / zip）在 **Releases**（`pro-c-v1`）
- 源码在本目录 `源码/` 下

## 有什么

- **8K 贴图**：太阳、地球（昼 / 夜 / 云 / 镜面）、月球、火星、水星、金星真 8K；木星、土星 4K→8K；球面细分 192×96。
- **全量编号小行星 895,910 颗**：`cdata/asteroids.bin`（32 MB，8×float32/颗）→ VBO；顶点着色器里 `M = M_ref + n·(jd − ref)` → 8 次牛顿迭代解开普勒方程 → 日心位置；按半长轴分色、按 H 加权亮度；远看距离淡出（防止小视图糊成实心圈）。
- **全量可搜**：895,910 颗按编号或名字（`cdata/names.json`，26,662 个名字）都能搜到 → 数据卡 → 选中 / 轨道 / 聚焦 / 灰球。
- **5,010 颗带介绍 / 影像的编号小行星 + 609 编号彗星 + 主列表 39 天体**（太阳、8 行星、21 卫星、5 矮行星、灶神星 / 智神星、哈雷 / 海尔-波普）。
- **439 颗天然卫星**：21 颗主要 + 418 颗小卫星（JPL 平均轨道根数 → 近似圆轨道；搜索框可查，如 Amalthea / Phoebe / S/2011 J4；小卫星平时不显示标签/轨道，选中或聚焦才画）。
- **影像**：59 张主列表天体影像（39 主列表 + 20 编号小天体）+ 46 张空间设备资料卡（38 张 NASA 图）。
- **天文探索编年史**（独立页，顶栏「编年史」）：56 条 / 54 图，1054–2024，点卡片把时间跳到那一年。
- **场与特殊点**（都可开关）：日地 L1–L5 拉格朗日点、引力场（太阳势阱示意）、磁场（地球偶极场线）、常见轨道（LEO / MEO / GEO / GTO / Molniya / Tundra / SSO）。
- **交互**：查询 = 只选中、相机不动；双击聚焦只居中不放大；「放大到它」是唯一推近入口；「关闭」冻结当前视角不回位；滚轮自适应变速。

## 源码结构（`源码/`）

```
源码/
├─ build.mjs          # src + 内嵌数据 → 单文件 HTML
├─ src/               # index.html / app.js / gl.js / astro.js / bodies.js / tzdata.js
├─ assets/            # sky.json / dso.json
├─ prodata/           # tex/ 38 张（8K 等贴图）、img/ 111 张（天体 / 航天器 / 编年史图）、
│                     # minor.json / bodyimg.json / craft.json / chron.json
├─ cdata/             # asteroids.bin（32 MB）+ names.json + meta.json
├─ pack/windows/      # MainForm.cs / build.ps1 / selftest.ps1 / app.manifest（WebView2 外壳与打包）
├─ test/  tools/
└─ README.md          # 构建说明
```

> 说明：仓库为省体积只放了一份贴图（`prodata/tex/`）。`build.mjs` 需要 `assets/tex/` 来列贴图名录 ——
> 构建前把 `prodata/tex/` 复制一份到 `assets/tex/` 即可（内容完全相同）。

## 构建

1. 装 Node.js（≥ 18）。
2. 在 `源码/` 下：把 `prodata/tex` 复制到 `assets/tex`。
3. `node build.mjs` → `dist/太阳系模拟器.html`（约 0.85 MB）。
4. 打 exe（可选）：
   `powershell -File pack\windows\build.ps1 -Html dist\太阳系模拟器.html -OutRoot <输出目录> -NoZip`
   （需要 .NET Framework 4 的 csc + WebView2 Runtime；首次会从 NuGet 取 WebView2 包，需联网）
5. 把 `prodata/`、`cdata/` 拷到 exe / html 同目录即可运行（`-NoZip` 后自行压缩）。

## 数据来源

JPL 近似星历（1800–2050）、Meeus 月球算法、IAU WGCCRE、JPL 卫星平均根数、**JPL Small-Body Database Query API**（5,010 + 全量 895,910 编号小行星、26,662 个名字）、
NASA science.nasa.gov 任务页、NASA 影像库、Solar System Scope（CC BY 4.0，8K 贴图）、d3-celestial（Hipparcos 星表等）。
详见 `太阳系模拟器-Pro-C-介绍.docx` 的「数据与实现」。

## 许可

同本仓库：CC BY-NC-SA 4.0（署名 · 非商业性使用 · 相同方式共享）。
