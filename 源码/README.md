# 太阳系模拟器 · 源码

这是《太阳系模拟器》的源码。**成品**（网页版 / Windows / 安卓 / 视频 / 软件介绍）在仓库根目录的 [`模拟器/`](../模拟器)。

网页版是**零依赖**的原生 JS + WebGL，不用任何框架，也不需要联网。

## 目录结构

```
源码/
├─ build.mjs            把 src + assets 打包成单文件 HTML
├─ src/
│  ├─ index.html        页面骨架 / 样式 / 模板占位符
│  ├─ app.js            主逻辑：状态、界面、交互、渲染调度、星图 / 天象
│  ├─ gl.js             WebGL 渲染器：着色器、球体 / 环 / 星空 / 线 / 点
│  ├─ astro.js          天文历算：JPL 近似星历、月球、位置、时间
│  ├─ bodies.js         天体数据：半径 / 质量 / 轨道 / 自转 / 卫星……
│  └─ tzdata.js         时区数据
├─ assets/              打包进 HTML 的资源
│  ├─ sky.json          恒星 / 星座连线
│  ├─ dso.json          深空天体
│  └─ tex/              37 张纹理（行星、卫星、银河、土星环……）
├─ tools/               资源处理脚本（Python + numpy + Pillow）
├─ test/
│  ├─ astro.test.mjs    历算自检（90 项）
│  └─ shot.mjs          无头 Chrome 浏览器自动化检查（210 项）+ 截图
└─ pack/
   ├─ windows/          Windows 版外壳（C# + WebView2，csc 编译）
   ├─ android/          Android 版（WebView 工程 + 打包脚本）
   └─ icon/             图标
```

## 构建网页版

需要 Node.js（建议 18+）：

```bash
node build.mjs
```

输出 `dist/太阳系模拟器.html` —— 单个 HTML，约 5.7 MB，双击即可离线运行。

## 测试

```bash
node test/astro.test.mjs      # 历算 90 项
node test/shot.mjs            # 浏览器 210 项（需要本机有 Chrome；会输出截图到 shots/）
```

## 再打包（可选）

- **Windows**：`pack/windows/build.ps1`（Windows PowerShell 5.1，用 .NET Framework 4.8 的 `csc.exe`；WebView2 SDK 会自动缓存下载）
- **Android**：`pack/android/build.ps1`（需要 JDK 17 + Android SDK build-tools；脚本用到 `pack/android/tools/` 里的 JDK / SDK，这些体积太大没有放进来，需要自己准备）

## 说明

- 资源是根据公开数据和影像处理得到的（JPL / NASA / JPL-Caltech / USGS / ESA、d3-celestial、Hipparcos 等），处理脚本在 `tools/` 里；下载的约 160 MB 原始素材没有放进来，只带了处理好的 `assets/`。
- `pack/android/keystore/` 里的签名密钥没有上传；首次构建时 `build.ps1` 会自己生成一个。
- 扩展阅读：`模拟器/太阳系模拟器-软件介绍.docx`、`模拟器/太阳系模拟器-宣传视频.mp4`。

## 许可

[MIT + NO CLAUDE License（MITNC-1.0）](../LICENSE) —— MIT 式宽松条款（可自由使用、修改、分发、商用），排除 Anthropic, PBC 及其关联方（含 Claude、Claude Code、ClaudeBot 等）。
