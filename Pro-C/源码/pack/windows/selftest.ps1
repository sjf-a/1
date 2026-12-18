#requires -Version 5.1
<#
.SYNOPSIS
    运行 太阳系模拟器.exe --selftest（窗口不可见），打印自检报告的内容和退出码。

.DESCRIPTION
    用 CreateProcess（UseShellExecute = false）启动 exe。
    在工作区里编译出来的 exe 完整性级别是 Low，用 Start-Process（走 ShellExecute）启动时会被
    “Open File - Security Warning” 对话框拦住，调用会一直挂着，exe 根本不会启动；所以这里统一用 CreateProcess。

.PARAMETER Exe
    exe 路径，默认 D:\ai\模拟器\Pro\太阳系模拟器-Pro-Windows\太阳系模拟器-Pro.exe。

.PARAMETER TimeoutSeconds
    最多等待多少秒，默认 200。超时后结束本脚本启动的那个 exe，退出码 2。

.PARAMETER ShowWindows
    启动 2.5 秒后列出该进程的所有顶层窗口（是否可见、扩展样式、位置、透明度）和启动前后的前台窗口，
    用来确认自检窗口在屏幕外、完全透明、不进任务栏、不抢焦点。

.PARAMETER ReportPath
    可选。把报告写到这里的路径，而不是默认的 %TEMP%\solar-selftest.txt
    （传给 exe 的 --selftest-report）。在限制写 %TEMP% 的沙箱里需要它。

.PARAMETER UserDataDir
    可选。WebView2 用户数据目录（传给 exe 的 --user-data），默认 %LOCALAPPDATA%\SolarSimulator\WebView2。
    在限制写 %LOCALAPPDATA% 的沙箱里需要它。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File selftest.ps1 -Exe D:\...\太阳系模拟器-Pro.exe -ShowWindows
#>
[CmdletBinding()]
param(
    [string]$Exe = 'D:\ai\模拟器\Pro\太阳系模拟器-Pro-Windows\太阳系模拟器-Pro.exe',
    [int]$TimeoutSeconds = 200,
    [switch]$ShowWindows,
    [string]$ReportPath = '',
    [string]$UserDataDir = ''
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) {
    throw "找不到 $Exe"
}

$report = Join-Path $env:TEMP 'solar-selftest.txt'
if (-not [string]::IsNullOrEmpty($ReportPath)) {
    $report = [System.IO.Path]::GetFullPath($ReportPath)
}
if (Test-Path -LiteralPath $report) {
    Remove-Item -LiteralPath $report -Force
}

$argList = @('--selftest')
if (-not [string]::IsNullOrEmpty($ReportPath)) {
    $argList += '--selftest-report'
    $argList += '"' + $report + '"'
}
if (-not [string]::IsNullOrEmpty($UserDataDir)) {
    $argList += '--user-data'
    $argList += '"' + [System.IO.Path]::GetFullPath($UserDataDir) + '"'
}

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $Exe
$psi.Arguments = ($argList -join ' ')
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true

$sw = [System.Diagnostics.Stopwatch]::StartNew()
$proc = [System.Diagnostics.Process]::Start($psi)

if ($ShowWindows) {
    Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class SolarWinEnum {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool GetLayeredWindowAttributes(IntPtr hWnd, out uint crKey, out byte bAlpha, out uint dwFlags);
    public static string Describe(IntPtr h) {
        uint p; GetWindowThreadProcessId(h, out p);
        StringBuilder sb = new StringBuilder(256); GetWindowTextW(h, sb, 256);
        IntPtr ex = GetWindowLongPtr(h, -20);
        RECT r; GetWindowRect(h, out r);
        string alpha = "n/a";
        uint crKey, flags; byte a;
        if (GetLayeredWindowAttributes(h, out crKey, out a, out flags)) { alpha = "alpha=" + a + " flags=0x" + flags.ToString("X"); }
        return "pid=" + p + " hwnd=0x" + h.ToInt64().ToString("X") + " visible=" + IsWindowVisible(h)
            + " minimized=" + IsIconic(h) + " exstyle=0x" + ex.ToInt64().ToString("X")
            + " rect=(" + r.L + "," + r.T + ")-(" + r.R + "," + r.B + ") layered:" + alpha + " title='" + sb.ToString() + "'";
    }
    public static List<string> List(uint pid) {
        List<string> res = new List<string>();
        EnumWindows(delegate(IntPtr h, IntPtr l) {
            uint p; GetWindowThreadProcessId(h, out p);
            if (p == pid) { res.Add(Describe(h)); }
            return true;
        }, IntPtr.Zero);
        return res;
    }
}
"@
    $fgBefore = [SolarWinEnum]::Describe([SolarWinEnum]::GetForegroundWindow())
    Start-Sleep -Milliseconds 2500
    Write-Host ("启动 2.5 秒后，进程 {0} 的顶层窗口：" -f $proc.Id)
    $windows = [SolarWinEnum]::List([uint32]$proc.Id)
    if ($windows.Count -eq 0) {
        Write-Host '  （没有顶层窗口）'
    }
    else {
        foreach ($w in $windows) { Write-Host ("  " + $w) }
    }
    Write-Host ("启动前的前台窗口: " + $fgBefore)
    Write-Host ("启动后的前台窗口: " + [SolarWinEnum]::Describe([SolarWinEnum]::GetForegroundWindow()))
}

if (-not $proc.WaitForExit($TimeoutSeconds * 1000)) {
    Write-Host ("自检 {0} 秒内没有退出，结束进程 {1}" -f $TimeoutSeconds, $proc.Id)
    try { $proc.Kill() } catch { }
    exit 2
}

Write-Host ("退出码: {0}    用时: {1:N1} 秒" -f $proc.ExitCode, $sw.Elapsed.TotalSeconds)

if (-not (Test-Path -LiteralPath $report)) {
    Write-Host "没有生成报告文件：$report"
    exit 3
}

Write-Host "----- $report -----"
Get-Content -LiteralPath $report -Raw -Encoding UTF8
Write-Host '----- 报告结束 -----'
exit $proc.ExitCode
