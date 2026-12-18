# 太阳系模拟器 Pro-C — 源码构建说明

Pro-C = Pro（B 档）的全部能力 + 全量 895,910 颗编号小行星 + 全量搜索 + 资料卡 / 编年史 + 场 / 特殊点。

## 目录

- `src/` —— 页面与逻辑：index.html、app.js、gl.js、astro.js、bodies.js、tzdata.js
- `build.mjs` —— 把 src + assets/sky.json,dso.json + prodata/*.json 打进单文件 HTML（外置贴图）
- `prodata/` —— 运行时数据：tex/（8K 等贴图 38 张）、img/（111 张：天体 59 + 航天器 21 + 编年史 13 + …）、
  minor.json（5,010 + 609 编号小天体）、bodyimg.json、craft.json、chron.json
- `cdata/` —— 全量编号小行星：asteroids.bin（32,252,760 字节；每颗 8×float32：a,e,i,Ω,ω,M_ref,n,H；参考历元 2461200.5）、
  names.json（26,662 个名字 → pdes）、meta.json
- `pack/windows/` —— WebView2 外壳（MainForm.cs）、build.ps1、selftest.ps1、app.manifest
- `test/`、`tools/` —— 自检与辅助脚本

## 构建步骤

1. 需要 Node.js ≥ 18。
2. **先补 `assets/tex/`**：仓库里只保存了一份贴图（`prodata/tex/`，38 张，83 MB）。
   `build.mjs` 会读 `assets/tex/` 的目录来生成贴图名录，所以先：
   `robocopy prodata\tex assets\tex /E`（或手动复制）
3. `node build.mjs` → 生成 `dist/太阳系模拟器.html`（≈0.85 MB）。
4. 打 Windows exe（可选）：
   ```
   powershell -ExecutionPolicy Bypass -File pack\windows\build.ps1 -Html dist\太阳系模拟器.html -OutRoot D:\out -NoZip
   ```
   需要 .NET Framework 4 的 csc、NuGet 能访问（首次下 WebView2 包，缓存到 pack\windows\cache）。
5. 把 `prodata/`、`cdata/` 拷到 exe 与 html 同目录（`太阳系模拟器-Pro-C-Windows\prodata`、`...\cdata`）即可运行。
6. 安装包（可选）：`太阳系模拟器-Pro-C-安装包.exe` 是把 `太阳系模拟器-Pro-C-Windows.zip` 作资源内嵌的
   C# WinForms 小安装器（源码见 Releases 说明 / C 方案记录）：点「一键安装到桌面」→ 解压到
   `桌面\太阳系模拟器-Pro-C\` + 建桌面快捷方式。

## 关键实现点

- 全量小行星：`gl.js` 的 `SH.bigAstVS` 顶点着色器：`M = mod(M_ref + n·(jd−ref), 2π)` → 8 次牛顿迭代 → 椭圆 → 日心位置；
  `R.setBigAst / R.bigAst` 上传 VBO 并绘制。`app.js` 的 `ALLAST` / `loadAllAst()` 从 `cdata/` 载入。
- 距离淡出：`fade = clamp((5/max(orbit.dist,1.5))^0.9, 0.04, 1)`，透明度 `(0.10+0.34·kk)·fade`，点大小随 fade 缩小。
- 搜索：`initMinorUI()` 的 `render()` —— 依次收主列表、空间设备、5,010、609、全量（编号 / 名字）。
- 编年史：`CHRON`（chron.json）+ `initChronPage()` 生成独立图文页（顶栏「编年史」）。
- 场：`drawOverlay()` 中的 引力场网格 / 地球偶极场线 / 常见轨道 / 拉格朗日点；顶部提示统一 `htxt` 逐行排。

## 已验证

- pdes 1–895,910 连续唯一；C 数据算出的 433 Eros 位置与 B 档 `minorWorldPos` 一致（0.811, −1.584, −0.042）
- `--selftest` PASS（页面约 5.3 s 就绪）
- 无头 Chrome + SwiftShader：全量点云 / 搜索 / 灰球 / 编年史页 / 场 都截图验证过
