#requires -Version 5.1
<#
.SYNOPSIS
    把单文件网页“太阳系模拟器.html”打包成 Windows 桌面程序（自己的 exe，WebView2 外壳）。

.DESCRIPTION
    1. 取 Microsoft.Web.WebView2 的 nupkg（缓存到 .\cache\），抽出 net462 的两个托管 DLL 和 win-x64 的 WebView2Loader.dll。
    2. 用 Framework64\v4.0.30319\csc.exe 编译 MainForm.cs（x64，.NET Framework 4.8），
       把 ..\icon\icon.ico 作为 Win32 图标资源嵌进 exe（/win32icon:），同时作为托管资源供窗体 Icon 使用。
    3. 生成 <OutRoot>\太阳系模拟器-Windows\：exe、三个 DLL、太阳系模拟器.html（从 -Html 复制）、太阳系模拟器.ico、使用说明.txt。
    4. 打成 <OutRoot>\太阳系模拟器-Windows.zip。

    网页只读：只复制 -Html 指向的文件，不碰 solar\src、solar\dist 等目录。
    不安装任何东西到系统目录，不需要管理员权限。

.PARAMETER Html
    网页成品路径。默认 ..\..\dist\太阳系模拟器.html（相对本脚本所在目录）。
    显式给出的相对路径先按当前目录解析，找不到再按脚本目录解析。

.PARAMETER OutRoot
    成品输出根目录，默认 D:\天文素材\me\测试。

.PARAMETER WebView2Version
    WebView2 SDK 版本（nuget.org 上的 Microsoft.Web.WebView2）。默认 1.0.4402.50。

.PARAMETER NoZip
    只生成输出目录，不打 zip。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File build.ps1
    powershell -ExecutionPolicy Bypass -File build.ps1 -Html ..\..\dist\太阳系模拟器.html
#>
[CmdletBinding()]
param(
    [string]$Html = '..\..\dist\太阳系模拟器.html',
    [string]$OutRoot = 'D:\天文素材\me\测试',
    [string]$WebView2Version = '1.0.4402.50',
    [switch]$NoZip
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

# ----------------------------------------------------------------------
# 路径
# ----------------------------------------------------------------------
$ScriptDir = $PSScriptRoot
if ([string]::IsNullOrEmpty($ScriptDir)) {
    $ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
}

$AppName    = '太阳系模拟器'
$MainCs     = Join-Path $ScriptDir 'MainForm.cs'
$Manifest   = Join-Path $ScriptDir 'app.manifest'
$IconPath   = [System.IO.Path]::GetFullPath((Join-Path $ScriptDir '..\icon\icon.ico'))
$CacheDir   = Join-Path $ScriptDir 'cache'
$CscPath    = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'

$OutRootFull = [System.IO.Path]::GetFullPath($OutRoot)
$OutDirName  = "$AppName-Windows"
$OutDir      = [System.IO.Path]::GetFullPath((Join-Path $OutRootFull $OutDirName))
$ZipPath     = Join-Path $OutRootFull "$OutDirName.zip"

function Write-Step {
    param([string]$Text)
    Write-Host ''
    Write-Host "== $Text =="
}

function Resolve-InputFile {
    param([string]$Path, [string]$BaseDir, [string]$What)
    $candidates = @()
    if ([System.IO.Path]::IsPathRooted($Path)) {
        $candidates += $Path
    }
    else {
        $candidates += (Join-Path (Get-Location).ProviderPath $Path)
        $candidates += (Join-Path $BaseDir $Path)
    }
    foreach ($c in $candidates) {
        $full = [System.IO.Path]::GetFullPath($c)
        if (Test-Path -LiteralPath $full -PathType Leaf) {
            return $full
        }
    }
    throw "找不到$What：$Path（已尝试：$($candidates -join '；')）"
}

# ----------------------------------------------------------------------
# WebView2 SDK：从 nuget.org 取 nupkg，只抽需要的三个 DLL
# ----------------------------------------------------------------------
function Get-WebView2Sdk {
    param([string]$Version, [string]$CacheDir)

    $pkg    = Join-Path $CacheDir "microsoft.web.webview2.$Version.nupkg"
    $sdkDir = Join-Path $CacheDir "webview2-$Version"
    $wanted = [ordered]@{
        'lib/net462/Microsoft.Web.WebView2.Core.dll'     = 'Microsoft.Web.WebView2.Core.dll'
        'lib/net462/Microsoft.Web.WebView2.WinForms.dll' = 'Microsoft.Web.WebView2.WinForms.dll'
        'runtimes/win-x64/native/WebView2Loader.dll'     = 'WebView2Loader.dll'
    }

    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem

    $allThere = $true
    foreach ($key in $wanted.Keys) {
        if (-not (Test-Path -LiteralPath (Join-Path $sdkDir $wanted[$key]))) { $allThere = $false }
    }

    if (-not $allThere) {
        $ok = $false
        for ($attempt = 1; $attempt -le 2 -and -not $ok; $attempt++) {
            if (-not (Test-Path -LiteralPath $pkg)) {
                $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$Version/microsoft.web.webview2.$Version.nupkg"
                Write-Host "下载 $url"
                [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
                $tmp = "$pkg.part"
                $wc = New-Object System.Net.WebClient
                try { $wc.DownloadFile($url, $tmp) } finally { $wc.Dispose() }
                Move-Item -LiteralPath $tmp -Destination $pkg -Force
            }
            try {
                New-Item -ItemType Directory -Force -Path $sdkDir | Out-Null
                $zip = [System.IO.Compression.ZipFile]::OpenRead($pkg)
                try {
                    foreach ($key in $wanted.Keys) {
                        $entry = $zip.GetEntry($key)
                        if ($null -eq $entry) { throw "nupkg 里没有 $key" }
                        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $sdkDir $wanted[$key]), $true)
                    }
                }
                finally { $zip.Dispose() }
                $ok = $true
            }
            catch {
                # 缓存的 nupkg 可能损坏：删掉后重下一次
                if (Test-Path -LiteralPath $pkg) { Remove-Item -LiteralPath $pkg -Force }
                if ($attempt -eq 2) { throw "WebView2 SDK $Version 解包失败：$($_.Exception.Message)" }
                Write-Host "解包失败，删除缓存后重试：$($_.Exception.Message)"
            }
        }
    }

    return [pscustomobject]@{
        Version = $Version
        Nupkg   = $pkg
        Core    = Join-Path $sdkDir $wanted['lib/net462/Microsoft.Web.WebView2.Core.dll']
        WinForms = Join-Path $sdkDir $wanted['lib/net462/Microsoft.Web.WebView2.WinForms.dll']
        Loader  = Join-Path $sdkDir $wanted['runtimes/win-x64/native/WebView2Loader.dll']
    }
}

# ----------------------------------------------------------------------
# 使用说明.txt
# ----------------------------------------------------------------------
function Get-ReadmeText {
    return @"
太阳系模拟器（Windows 桌面版）使用说明
======================================

1. 单文件绿色版：只要「太阳系模拟器.exe」这一个文件，放哪都能双击运行（放桌面也可以）。
   首次启动会把内嵌的网页与 WebView2 组件解压到 %LOCALAPPDATA%\SolarSimulator\app（约 7 MB），
   之后启动直接复用；不再要求旁边有 html / DLL。

2. 运行环境：Windows 10 / 11（64 位），需要系统自带的 Microsoft Edge WebView2 运行时。
   Windows 10/11 通常已经自带；如果启动后窗口里提示找不到 WebView2 运行时，
   请先安装微软的“Evergreen WebView2 Runtime”。

3. 自动定位：程序已经允许网页使用定位。能否成功取决于 Windows 的位置设置：
   设置 > 隐私和安全性 > 位置（需要开启定位服务，并允许桌面应用访问你的位置）。
   如果系统定位不可用，页面会自动改用 IP 粗略定位（需要联网）。

4. 网页保存的设置等用户数据存放在：
   %LOCALAPPDATA%\SolarSimulator\WebView2

5. 卸载：删除 exe 即可；想清干净可以再删掉 %LOCALAPPDATA%\SolarSimulator 文件夹。
"@
}

# ----------------------------------------------------------------------
# 1. 检查输入
# ----------------------------------------------------------------------
Write-Step '检查输入'
$HtmlFull = Resolve-InputFile -Path $Html -BaseDir $ScriptDir -What '网页文件'
foreach ($f in @($MainCs, $Manifest, $IconPath, $CscPath)) {
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { throw "缺少文件：$f" }
}
New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
Write-Host "网页:   $HtmlFull"
Write-Host "图标:   $IconPath"
Write-Host "编译器: $CscPath"

# ----------------------------------------------------------------------
# 2. WebView2 SDK
# ----------------------------------------------------------------------
Write-Step "WebView2 SDK $WebView2Version"
$sdk = Get-WebView2Sdk -Version $WebView2Version -CacheDir $CacheDir
foreach ($dll in @($sdk.Core, $sdk.WinForms, $sdk.Loader)) {
    Write-Host ("  {0}  {1:N0} 字节" -f (Split-Path $dll -Leaf), (Get-Item -LiteralPath $dll).Length)
}

# ----------------------------------------------------------------------
# 3. 输出目录
# ----------------------------------------------------------------------
Write-Step '输出目录'
if (-not (Test-Path -LiteralPath $OutRootFull)) {
    New-Item -ItemType Directory -Force -Path $OutRootFull | Out-Null
}
if (Test-Path -LiteralPath $OutDir) {
    # 只重建本次的成品目录
    $prefix = $OutRootFull.TrimEnd('\') + '\'
    if (-not $OutDir.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "输出目录不在输出根目录之下，拒绝删除：$OutDir"
    }
    Remove-Item -LiteralPath $OutDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Write-Host $OutDir

# ----------------------------------------------------------------------
# 4. 编译
# ----------------------------------------------------------------------
Write-Step '编译 MainForm.cs'
$exePath = Join-Path $OutDir "$AppName.exe"
$cscArgs = @(
    '/nologo',
    '/target:winexe',
    '/platform:x64',
    '/optimize+',
    '/codepage:65001',
    "/out:$exePath",
    "/win32icon:$IconPath",
    "/win32manifest:$Manifest",
    "/resource:$IconPath,SolarSimulator.icon.ico",
    "/resource:$($sdk.Core),SolarSimulator.R.Core.dll",
    "/resource:$($sdk.WinForms),SolarSimulator.R.WinForms.dll",
    "/resource:$($sdk.Loader),SolarSimulator.R.Loader.dll",
    "/resource:$HtmlFull,SolarSimulator.R.page.html"
)
foreach ($ref in @('System.dll', 'System.Core.dll', 'System.Drawing.dll', 'System.Windows.Forms.dll', 'System.Web.Extensions.dll')) {
    $cscArgs += "/reference:$ref"
}
$cscArgs += "/reference:$($sdk.Core)"
$cscArgs += "/reference:$($sdk.WinForms)"
$cscArgs += $MainCs

Write-Host ("$CscPath " + ($cscArgs -join ' '))
& $CscPath @cscArgs
if ($LASTEXITCODE -ne 0) {
    throw "csc 编译失败，退出码 $LASTEXITCODE"
}
if (-not (Test-Path -LiteralPath $exePath)) {
    throw "编译后没有生成 $exePath"
}

# ----------------------------------------------------------------------
# 5. 复制文件
# ----------------------------------------------------------------------
Write-Step '复制文件'
Copy-Item -LiteralPath $sdk.Core     -Destination (Join-Path $OutDir 'Microsoft.Web.WebView2.Core.dll') -Force
Copy-Item -LiteralPath $sdk.WinForms -Destination (Join-Path $OutDir 'Microsoft.Web.WebView2.WinForms.dll') -Force
Copy-Item -LiteralPath $sdk.Loader   -Destination (Join-Path $OutDir 'WebView2Loader.dll') -Force
Copy-Item -LiteralPath $HtmlFull     -Destination (Join-Path $OutDir "$AppName.html") -Force
Copy-Item -LiteralPath $IconPath     -Destination (Join-Path $OutDir "$AppName.ico") -Force
$readmePath = Join-Path $OutDir '使用说明.txt'
[System.IO.File]::WriteAllText($readmePath, (Get-ReadmeText), (New-Object System.Text.UTF8Encoding($true)))

# ----------------------------------------------------------------------
# 6. 校验
# ----------------------------------------------------------------------
Write-Step '校验'
$srcHash = (Get-FileHash -LiteralPath $HtmlFull -Algorithm SHA256).Hash
$dstHash = (Get-FileHash -LiteralPath (Join-Path $OutDir "$AppName.html") -Algorithm SHA256).Hash
if ($srcHash -ne $dstHash) {
    throw "html 哈希不一致：源 $srcHash，目标 $dstHash"
}
Write-Host "html SHA256 一致: $srcHash"

# exe 里的图标资源：从 exe 提取一个图标，存成 PNG 放到 cache
Add-Type -AssemblyName System.Drawing
$extracted = [System.Drawing.Icon]::ExtractAssociatedIcon($exePath)
if ($null -eq $extracted) {
    throw "exe 里没有图标资源：$exePath"
}
$iconPng = Join-Path $CacheDir 'exe-icon-extracted.png'
$extracted.ToBitmap().Save($iconPng, [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host ("exe 图标资源: {0}x{1}（已导出 $iconPng）" -f $extracted.Width, $extracted.Height)
$extracted.Dispose()

# ----------------------------------------------------------------------
# 7. 压缩包
# ----------------------------------------------------------------------
if (-not $NoZip) {
    Write-Step '压缩包'
    if (Test-Path -LiteralPath $ZipPath) {
        Remove-Item -LiteralPath $ZipPath -Force
    }
    # 用 .NET ZipArchive 直接写：条目名统一用正斜杠，根目录是 太阳系模拟器-Windows/
    $fs = [System.IO.File]::Open($ZipPath, [System.IO.FileMode]::Create)
    try {
        $zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create, $false)
        try {
            foreach ($f in (Get-ChildItem -LiteralPath $OutDir -File | Sort-Object Name)) {
                $entryName = $OutDirName + '/' + $f.Name
                [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                    $zip, $f.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
            }
        }
        finally { $zip.Dispose() }
    }
    finally { $fs.Dispose() }

    $check = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        Write-Host ("{0}  {1:N0} 字节，{2} 个条目" -f $ZipPath, (Get-Item -LiteralPath $ZipPath).Length, $check.Entries.Count)
    }
    finally { $check.Dispose() }
}

# ----------------------------------------------------------------------
# 8. 清单
# ----------------------------------------------------------------------
Write-Step '文件清单'
$total = 0
foreach ($f in (Get-ChildItem -LiteralPath $OutDir -File | Sort-Object Name)) {
    Write-Host ("  {0,-34} {1,12:N0} 字节" -f $f.Name, $f.Length)
    $total += $f.Length
}
Write-Host ("  合计 {0:N0} 字节" -f $total)

Write-Host ''
Write-Host '构建完成。'
Write-Host "  输出目录: $OutDir"
if (-not $NoZip) {
    Write-Host "  压缩包:   $ZipPath"
}
Write-Host '  自检命令: 太阳系模拟器.exe --selftest'
Write-Host '            （窗口不可见、不弹对话框；报告写到 %TEMP%\solar-selftest.txt；退出码 0=页面就绪，1=未就绪）'
Write-Host '  在 PowerShell 里运行自检并打印报告: powershell -ExecutionPolicy Bypass -File selftest.ps1 [-Exe <exe路径>] [-ShowWindows]'
