<#
.SYNOPSIS
    把单文件网页打包成安卓 APK（太阳系模拟器）。

.DESCRIPTION
    手工流程，不走 Gradle：
      javac → d8 → aapt2 compile → aapt2 link（含 assets）→ 放入 classes.dex → zipalign → apksigner
    目录约定（都相对脚本所在目录）：
      tools\jdk-17     Temurin JDK 17（必须用 17：JDK 21 的 javac 会给内部类构造器写带空名字的
                       MethodParameters，build-tools 34.0.0 的 d8 读不了，会抛 NullPointerException）
      tools\sdk        Android SDK：platforms\android-34、build-tools\34.0.0、platform-tools、
                       cmdline-tools\latest（22.0；最新 24.0 的 sdkmanager 依赖 Android CLI，
                       在带 Low 完整性标签的工作区里无法运行）
      project\         工程源码（AndroidManifest.xml、src、res）
                       assets\index.html 和 res\mipmap-* 里的图标每次构建从源文件复制
      keystore\        自签名密钥（首次构建时生成，之后复用，保证升级安装时签名一致）
      build\           中间产物，每次构建前清空
    成品输出到 -OutRoot 下的 太阳系模拟器-Android\ 和同名的 .zip，每次构建整体重建。
    网页只作为只读输入复制，不修改。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File build.ps1 -Html ..\..\dist\太阳系模拟器.html
#>
[CmdletBinding()]
param(
    # 要打包的网页。显式给出时相对路径按当前目录解析；
    # 不给时用 ..\..\dist\太阳系模拟器.html（相对脚本所在目录）。
    [string]$Html = '..\..\dist\太阳系模拟器.html',

    # 成品输出根目录，必须已存在。
    [string]$OutRoot = 'D:\天文素材\me\测试'
)

$ErrorActionPreference = 'Stop'

if (-not $PSScriptRoot) {
    throw '请用 powershell -File build.ps1 的方式运行（需要脚本所在目录）'
}
$ScriptRoot = $PSScriptRoot
$HtmlExplicit = $PSBoundParameters.ContainsKey('Html')

# ---------------------------------------------------------------- 小工具

function Write-Step([string]$Text) {
    Write-Host "==> $Text"
}

# 运行原生命令。PowerShell 5.1 会把原生命令写到 stderr 的内容当成错误记录，
# 这里临时放宽 ErrorActionPreference，只按退出码判断成败。
function Invoke-Tool {
    param(
        [Parameter(Mandatory = $true)][string]$Exe,
        [Parameter(Mandatory = $true)][string[]]$ToolArgs,
        [switch]$Capture
    )
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($Capture) {
            $out = & $Exe @ToolArgs 2>&1
        } else {
            & $Exe @ToolArgs
        }
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prev
    }
    if ($code -ne 0) {
        throw "命令失败（退出码 $code）：$Exe $($ToolArgs -join ' ')"
    }
    if ($Capture) {
        return @($out | ForEach-Object { [string]$_ })
    }
}

# 删除目录树。只删 $ExpectedParent 的直接子目录，并且用 \\?\ 前缀避开 MAX_PATH 限制。
function Remove-Tree {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$ExpectedParent
    )
    if (-not (Test-Path -LiteralPath $Path)) { return }
    $full = [System.IO.Path]::GetFullPath($Path)
    $parent = [System.IO.Path]::GetFullPath($ExpectedParent)
    if ((Split-Path -Parent $full) -ne $parent) {
        throw "拒绝删除：$full 不是 $parent 的直接子目录"
    }
    if ($full.StartsWith('\\')) {
        $long = '\\?\UNC\' + $full.Substring(2)
    } else {
        $long = '\\?\' + $full
    }
    [System.IO.Directory]::Delete($long, $true)
}

function Get-Sha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}

# ---------------------------------------------------------------- 构建

function Invoke-Build {
    $Root = $ScriptRoot
    $Tools = Join-Path $Root 'tools'
    $Project = Join-Path $Root 'project'
    $BuildDir = Join-Path $Root 'build'
    $KeystoreDir = Join-Path $Root 'keystore'

    # ---- 输入网页
    if ($HtmlExplicit) {
        $HtmlPath = (Resolve-Path -LiteralPath $Html -ErrorAction Stop).ProviderPath
    } else {
        $HtmlPath = (Resolve-Path -LiteralPath (Join-Path $Root $Html) -ErrorAction Stop).ProviderPath
    }
    if (-not (Test-Path -LiteralPath $HtmlPath -PathType Leaf)) {
        throw "找不到网页文件：$HtmlPath"
    }

    # ---- 工具链
    $jdk = Get-ChildItem -LiteralPath $Tools -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if (-not $jdk) {
        $jdk = Get-ChildItem -LiteralPath $Tools -Directory -Filter 'jdk-*' -ErrorAction SilentlyContinue |
            Sort-Object Name | Select-Object -First 1
    }
    if (-not $jdk) { throw "找不到 JDK（应在 $Tools\jdk-*）" }
    $JdkHome = $jdk.FullName
    $Javac = Join-Path $JdkHome 'bin\javac.exe'
    $Keytool = Join-Path $JdkHome 'bin\keytool.exe'

    $Sdk = Join-Path $Tools 'sdk'
    if (Test-Path -LiteralPath (Join-Path $Sdk 'platforms\android-34')) {
        $PlatformName = 'android-34'
    } elseif (Test-Path -LiteralPath (Join-Path $Sdk 'platforms\android-35')) {
        $PlatformName = 'android-35'
    } else {
        throw "找不到 $Sdk\platforms\android-34 或 android-35"
    }
    $TargetSdk = $PlatformName.Substring('android-'.Length)
    $AndroidJar = Join-Path $Sdk "platforms\$PlatformName\android.jar"

    if (Test-Path -LiteralPath (Join-Path $Sdk 'build-tools\34.0.0')) {
        $BuildToolsName = '34.0.0'
    } elseif (Test-Path -LiteralPath (Join-Path $Sdk 'build-tools\35.0.0')) {
        $BuildToolsName = '35.0.0'
    } else {
        throw "找不到 $Sdk\build-tools\34.0.0 或 35.0.0"
    }
    $BuildTools = Join-Path $Sdk "build-tools\$BuildToolsName"
    $Aapt2 = Join-Path $BuildTools 'aapt2.exe'
    $D8 = Join-Path $BuildTools 'd8.bat'
    $Zipalign = Join-Path $BuildTools 'zipalign.exe'
    $Apksigner = Join-Path $BuildTools 'apksigner.bat'
    $Dexdump = Join-Path $BuildTools 'dexdump.exe'

    foreach ($exe in @($Javac, $Keytool, $Aapt2, $D8, $Zipalign, $Apksigner, $Dexdump, $AndroidJar)) {
        if (-not (Test-Path -LiteralPath $exe)) { throw "缺少工具或文件：$exe" }
    }
    $javacVersion = @(Invoke-Tool -Capture $Javac @('-version'))
    if (-not ($javacVersion -join ' ').StartsWith('javac 17.')) {
        throw "需要 JDK 17，当前是：$($javacVersion -join ' ')（build-tools 34.0.0 的 d8 读不了 JDK 21 javac 生成的内部类）"
    }

    # ---- 中间目录
    Write-Step '清理中间目录'
    Remove-Tree $BuildDir $Root
    $ClassesDir = Join-Path $BuildDir 'classes'
    $DexDir = Join-Path $BuildDir 'dex'
    $TmpDir = Join-Path $BuildDir 'tmp'
    $null = New-Item -ItemType Directory -Path $ClassesDir, $DexDir, $TmpDir -Force

    # 只影响本进程：d8.bat / apksigner.bat 通过 JAVA_HOME 找 java。
    $env:JAVA_HOME = $JdkHome
    $env:PATH = "$JdkHome\bin;$env:PATH"
    # 工作区带 Low 完整性标签，工作区里的可执行文件以低完整性运行，写不了系统临时目录，
    # 所以把工具的临时目录指到 build\tmp。
    $env:TEMP = $TmpDir
    $env:TMP = $TmpDir

    Write-Host "    JDK        : $JdkHome"
    Write-Host "    平台       : $PlatformName（targetSdk $TargetSdk，minSdk 24）"
    Write-Host "    build-tools: $BuildToolsName"
    Write-Host "    网页       : $HtmlPath"

    # ---- 准备工程输入
    Write-Step '准备工程输入（网页、图标）'
    $AssetsDir = Join-Path $Project 'assets'
    $null = New-Item -ItemType Directory -Path $AssetsDir -Force
    Copy-Item -LiteralPath $HtmlPath -Destination (Join-Path $AssetsDir 'index.html') -Force

    $IconSrc = Join-Path (Split-Path -Parent $Root) 'icon\android'
    if (-not (Test-Path -LiteralPath $IconSrc)) { throw "找不到图标目录：$IconSrc" }
    foreach ($dir in (Get-ChildItem -LiteralPath $IconSrc -Directory -Filter 'mipmap-*')) {
        $dst = Join-Path $Project ('res\' + $dir.Name)
        $null = New-Item -ItemType Directory -Path $dst -Force
        Copy-Item -Path (Join-Path $dir.FullName '*.png') -Destination $dst -Force
    }

    # ---- javac
    Write-Step 'javac 编译'
    $sources = @(Get-ChildItem -LiteralPath (Join-Path $Project 'src') -Recurse -File -Filter '*.java' |
        ForEach-Object { $_.FullName })
    if ($sources.Count -eq 0) { throw 'project\src 下没有 .java 源文件' }
    Invoke-Tool $Javac (@('-encoding', 'UTF-8', '--release', '17', '-nowarn', '-cp', $AndroidJar, '-d', $ClassesDir) + $sources)

    # ---- d8
    Write-Step 'd8 生成 classes.dex'
    $classFiles = @(Get-ChildItem -LiteralPath $ClassesDir -Recurse -File -Filter '*.class' |
        ForEach-Object { $_.FullName })
    Invoke-Tool $D8 (@('--release', '--min-api', '24', '--lib', $AndroidJar, '--output', $DexDir) + $classFiles)

    # ---- aapt2
    Write-Step 'aapt2 编译资源'
    $ResZip = Join-Path $BuildDir 'res.zip'
    Invoke-Tool $Aapt2 @('compile', '--dir', (Join-Path $Project 'res'), '-o', $ResZip)

    Write-Step 'aapt2 链接（清单 + 资源 + assets）'
    $UnsignedApk = Join-Path $BuildDir 'app-unsigned.apk'
    Invoke-Tool $Aapt2 @(
        'link',
        '-o', $UnsignedApk,
        '-I', $AndroidJar,
        '--manifest', (Join-Path $Project 'AndroidManifest.xml'),
        '-A', $AssetsDir,
        '--min-sdk-version', '24',
        '--target-sdk-version', $TargetSdk,
        $ResZip
    )

    # ---- 把 classes.dex 放进 APK
    Write-Step '把 classes.dex 放进 APK'
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::Open($UnsignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
    try {
        $null = [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, (Join-Path $DexDir 'classes.dex'), 'classes.dex')
    } finally {
        $zip.Dispose()
    }

    # ---- zipalign
    Write-Step 'zipalign 对齐'
    $AlignedApk = Join-Path $BuildDir 'app-aligned.apk'
    Invoke-Tool $Zipalign @('-f', '-p', '4', $UnsignedApk, $AlignedApk)

    # ---- 签名
    Write-Step 'apksigner 签名（v1 + v2 + v3）'
    $Keystore = Join-Path $KeystoreDir 'solarsim.jks'
    $KeyAlias = 'solarsim'
    $KeyPass = 'solarsim2026'
    if (-not (Test-Path -LiteralPath $Keystore)) {
        Write-Host "    首次构建：生成自签名密钥 $Keystore"
        $null = New-Item -ItemType Directory -Path $KeystoreDir -Force
        Invoke-Tool $Keytool @(
            '-genkeypair',
            '-keystore', $Keystore,
            '-storetype', 'PKCS12',
            '-alias', $KeyAlias,
            '-keyalg', 'RSA',
            '-keysize', '2048',
            '-validity', '10000',
            '-dname', 'CN=SolarSim, OU=Dev, O=SolarSim, L=NA, ST=NA, C=CN',
            '-storepass', $KeyPass,
            '-keypass', $KeyPass
        )
    }
    $SignedApk = Join-Path $BuildDir 'app-signed.apk'
    Invoke-Tool $Apksigner @(
        'sign',
        '--ks', $Keystore,
        '--ks-key-alias', $KeyAlias,
        '--ks-pass', "pass:$KeyPass",
        '--key-pass', "pass:$KeyPass",
        '--v1-signing-enabled', 'true',
        '--v2-signing-enabled', 'true',
        '--v3-signing-enabled', 'true',
        '--v4-signing-enabled', 'false',
        '--out', $SignedApk,
        $AlignedApk
    )

    # ---- 验证
    Write-Step '验证签名'
    Invoke-Tool $Apksigner @('verify', '--verbose', '--print-certs', $SignedApk)
    # APK 的 minSdk 是 24，apksigner 默认不检查 v1（JAR 签名；API 24 起有 v2 就够）。
    # 按 minSdk 23 再验一次，确认 v1 签名本身也有效。
    Write-Host '    （按 minSdk 23 再验一次，检查 v1 签名）'
    Invoke-Tool $Apksigner @('verify', '--min-sdk-version', '23', '--verbose', $SignedApk)

    Write-Step 'aapt2 dump badging'
    # aapt2 按 UTF-8 输出应用名；临时把控制台输出编码切成 UTF-8 再读，结束后恢复。
    $prevEnc = $null
    try {
        $prevEnc = [Console]::OutputEncoding
        [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    } catch {
        $prevEnc = $null
    }
    try {
        $badging = @(Invoke-Tool -Capture $Aapt2 @('dump', 'badging', $SignedApk))
    } finally {
        if ($prevEnc) { try { [Console]::OutputEncoding = $prevEnc } catch { } }
    }
    $badging | Where-Object {
        $_ -match '^(package:|sdkVersion:|targetSdkVersion:|application-label:|application:|application-icon|launchable-activity:|uses-permission:)'
    } | ForEach-Object { Write-Host "    $_" }

    Write-Step '检查 APK 内容'
    $zip = [System.IO.Compression.ZipFile]::OpenRead($SignedApk)
    try {
        $entries = @($zip.Entries | ForEach-Object {
            [PSCustomObject]@{ Name = $_.FullName; Size = $_.Length; Packed = $_.CompressedLength }
        })
        $assetEntry = $zip.GetEntry('assets/index.html')
        $dexEntry = $zip.GetEntry('classes.dex')
        if (-not $assetEntry) { throw 'APK 里没有 assets/index.html' }
        if (-not $dexEntry) { throw 'APK 里没有 classes.dex' }
        $assetLen = $assetEntry.Length
        $CheckHtml = Join-Path $BuildDir 'check-index.html'
        $CheckDex = Join-Path $BuildDir 'check-classes.dex'
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($assetEntry, $CheckHtml, $true)
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($dexEntry, $CheckDex, $true)
    } finally {
        $zip.Dispose()
    }
    $entries | ForEach-Object {
        Write-Host ("    {0,-48} {1,10} {2,10}" -f $_.Name, $_.Size, $_.Packed)
    }

    $srcLen = (Get-Item -LiteralPath $HtmlPath).Length
    $srcHash = Get-Sha256 $HtmlPath
    $apkHash = Get-Sha256 $CheckHtml
    if ($assetLen -ne $srcLen -or $apkHash -ne $srcHash) {
        throw "assets/index.html 与源文件不一致（APK 内 $assetLen 字节，源文件 $srcLen 字节）"
    }
    Write-Host "    assets/index.html：$assetLen 字节，SHA-256 与源文件一致（$apkHash）"

    $dexInfo = @(Invoke-Tool -Capture $Dexdump @('-f', $CheckDex))
    $dexClass = @($dexInfo | Where-Object { $_ -match "^\s*Class descriptor\s*:\s*'Lcom/solarsim/app/MainActivity;'" })
    if ($dexClass.Count -eq 0) { throw 'classes.dex 里没有 com.solarsim.app.MainActivity' }
    # 列出 dex 里的类和它们的方法名
    $dexInfo | Where-Object {
        $_ -match "Class descriptor\s*:\s*'" -or $_ -match "^\s+name\s+:\s+'"
    } | ForEach-Object { Write-Host "    dex: $($_.Trim())" }

    # ---- 成品
    Write-Step '生成成品'
    $OutRootFull = (Resolve-Path -LiteralPath $OutRoot -ErrorAction Stop).ProviderPath
    $OutDirName = '太阳系模拟器-Android'
    $OutDir = Join-Path $OutRootFull $OutDirName
    Remove-Tree $OutDir $OutRootFull
    $null = New-Item -ItemType Directory -Path $OutDir
    Copy-Item -LiteralPath $SignedApk -Destination (Join-Path $OutDir '太阳系模拟器.apk')
    Copy-Item -LiteralPath $Project -Destination (Join-Path $OutDir '源码') -Recurse

    $Readme = @'
太阳系模拟器（安卓版）使用说明

一、安装
1. 把“太阳系模拟器.apk”传到手机或平板上（数据线、微信文件传输助手、网盘等都可以）。
2. 用系统自带的文件管理器点开它。
3. 系统提示“未知来源应用”或“外部来源应用”时，点“设置”，打开“允许来自此来源的应用”，再返回继续安装。
4. 需要安卓 7.0 及以上。

二、定位权限
- 应用申请了位置权限，只在页面请求系统定位时使用。
- 页面请求系统定位时会弹出系统的位置权限询问：允许后使用系统定位；拒绝后页面会提示定位失败，可在页面里改用 IP 定位或手动输入地点。
- IP 定位需要联网，会向第三方服务查询（城市级精度）。
- 之后可在“系统设置 → 应用 → 太阳系模拟器 → 权限”里修改。

三、其他
- 手机版固定横屏（sensorLandscape）：竖着拿也会横过来显示，界面和电脑版一样是宽屏布局（面板上下滚动）。
- 本安装包用自签名密钥签名，不是应用商店版本；安装时的“未知来源”“未经安全检测”等提示属于正常现象。
- 以后升级需要用同一个密钥重新打包（build.ps1 会继续使用 solar\pack\android\keystore 里的密钥），否则要先卸载旧版。
- 模拟器内容全部离线可用，只有 IP 定位需要网络。
'@
    [System.IO.File]::WriteAllText((Join-Path $OutDir '使用说明.txt'), $Readme, (New-Object System.Text.UTF8Encoding($true)))

    # 压缩包：条目名用正斜杠和 UTF-8，Windows 以外的解压工具也能正确识别。
    $ZipPath = Join-Path $OutRootFull ($OutDirName + '.zip')
    if (Test-Path -LiteralPath $ZipPath) { Remove-Item -LiteralPath $ZipPath -Force }
    $fs = [System.IO.File]::Open($ZipPath, [System.IO.FileMode]::Create)
    try {
        $za = New-Object System.IO.Compression.ZipArchive(
            $fs, [System.IO.Compression.ZipArchiveMode]::Create, $false, [System.Text.Encoding]::UTF8)
        try {
            foreach ($f in (Get-ChildItem -LiteralPath $OutDir -Recurse -File)) {
                $rel = $f.FullName.Substring($OutDir.Length + 1).Replace('\', '/')
                $null = [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                    $za, $f.FullName, "$OutDirName/$rel", [System.IO.Compression.CompressionLevel]::Optimal)
            }
        } finally {
            $za.Dispose()
        }
    } finally {
        $fs.Dispose()
    }

    $ApkOut = Join-Path $OutDir '太阳系模拟器.apk'
    Write-Host ''
    Write-Host '完成：'
    Write-Host ("  APK   : {0}（{1:N0} 字节）" -f $ApkOut, (Get-Item -LiteralPath $ApkOut).Length)
    Write-Host ("  压缩包: {0}（{1:N0} 字节）" -f $ZipPath, (Get-Item -LiteralPath $ZipPath).Length)
}

# ---------------------------------------------------------------- 入口
# 记录并恢复本进程的环境变量，避免脚本被 & 调用时影响调用方会话。
$envBackup = @{}
foreach ($name in @('JAVA_HOME', 'PATH', 'TEMP', 'TMP')) {
    $envBackup[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}
try {
    Invoke-Build
} finally {
    foreach ($name in $envBackup.Keys) {
        [Environment]::SetEnvironmentVariable($name, $envBackup[$name], 'Process')
    }
}
