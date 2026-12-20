/*
 * MainForm.cs —— “太阳系模拟器” Windows 桌面外壳（WebView2）
 *
 * 只做外壳：把 exe 同目录下的 太阳系模拟器.html 通过虚拟主机映射加载进 WebView2，
 * 不改动网页本身。编译方式见同目录 build.ps1（csc.exe，.NET Framework 4.8，x64）。
 *
 * 语法限制：Framework64\v4.0.30319\csc.exe 只支持 C# 5，
 * 不要用字符串插值、?.、nameof、表达式体成员、out var 等 C# 6+ 语法。
 *
 * 命令行：
 *   太阳系模拟器.exe                                   正常启动
 *   太阳系模拟器.exe --selftest                        自检（窗口不可见，不弹对话框，退出码 0=页面就绪 1=未就绪）
 *   可选：--selftest-report <路径>   自检报告写到这里（默认 %TEMP%\solar-selftest.txt）
 *         --user-data <目录>         WebView2 用户数据目录（默认 %LOCALAPPDATA%\SolarSimulator\WebView2）
 */

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SolarSimulator
{
    internal static class Program
    {
        private static string _selfTestReportOverride;
        private static string _userDataOverride;

        internal static string SelfTestReportOverride
        {
            get { return _selfTestReportOverride; }
        }

        internal static string UserDataOverride
        {
            get { return _userDataOverride; }
        }

        [STAThread]
        private static int Main(string[] args)
        {
            Boot.Init();        // 先解包内嵌资源、挂好 AssemblyResolve —— 之后才能碰 WebView2 类型
            return Run(args);
        }

        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        private static int Run(string[] args)
        {
            bool selfTest = false;
            if (args != null)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    if (string.Equals(args[i], "--selftest", StringComparison.OrdinalIgnoreCase))
                    {
                        selfTest = true;
                    }
                    else if (TryOption(args, ref i, "--selftest-report", ref _selfTestReportOverride))
                    {
                    }
                    else if (TryOption(args, ref i, "--user-data", ref _userDataOverride))
                    {
                    }
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            // 任何模式都不弹对话框：WinForms 的未处理异常只写日志，不弹“遇到问题”窗口
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += delegate(object sender, System.Threading.ThreadExceptionEventArgs e)
            {
                LogError(e.Exception);
            };

            MainForm form = new MainForm(selfTest);
            Application.Run(form);
            return form.ExitCode;
        }

        // 解析 --name value 或 --name=value
        private static bool TryOption(string[] args, ref int i, string name, ref string value)
        {
            string a = args[i];
            if (a.StartsWith(name + "=", StringComparison.OrdinalIgnoreCase))
            {
                value = a.Substring(name.Length + 1);
                return true;
            }
            if (string.Equals(a, name, StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
            {
                value = args[++i];
                return true;
            }
            return false;
        }

        internal static string LocalAppFolder()
        {
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SolarSimulatorPro");
        }

        internal static void LogError(Exception ex)
        {
            try
            {
                string dir = LocalAppFolder();
                Directory.CreateDirectory(dir);
                string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)
                    + " " + ex + Environment.NewLine;
                File.AppendAllText(Path.Combine(dir, "error.log"), line, new UTF8Encoding(false));
            }
            catch
            {
                // 日志写不进去也不能弹窗
            }
        }
    }

    /// <summary>
    /// 单文件启动：exe 里内嵌了 WebView2 的托管 DLL、原生 WebView2Loader.dll 和网页本体。
    /// 启动时把它们解到 %LOCALAPPDATA%\SolarSimulator\app，再用 AssemblyResolve 从那里加载托管 DLL。
    /// 所以 exe 单独放哪（比如桌面）都能跑，不再要求旁边有 DLL / html。
    /// </summary>
    internal static class Boot
    {
        private const string ResCore = "SolarSimulator.R.Core.dll";
        private const string ResWinForms = "SolarSimulator.R.WinForms.dll";
        private const string ResLoader = "SolarSimulator.R.Loader.dll";
        private const string ResPage = "SolarSimulator.R.page.html";

        internal static string AssetDir;
        internal static string PagePath;

        private static bool _done;
        private static bool _resolverHooked;

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr LoadLibrary(string lpFileName);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool SetDllDirectory(string lpPathName);

        internal static void Init()
        {
            if (_done) return;
            _done = true;
            try
            {
                // Pro：exe 同目录带 prodata（外置 8K 贴图 + 编号小天体数据）时，直接用 exe 同目录的页面与数据，
                // 不走 %LOCALAPPDATA% 的内嵌副本（副本里没有 prodata）。
                string exeDir = AppDomain.CurrentDomain.BaseDirectory;
                if (Directory.Exists(Path.Combine(exeDir, "prodata")))
                {
                    AssetDir = exeDir;
                    PagePath = Path.Combine(exeDir, "宇宙博物馆.html");
                    try { SetDllDirectory(exeDir); } catch { }
                    try { LoadLibrary(Path.Combine(exeDir, "WebView2Loader.dll")); } catch { }
                    if (!_resolverHooked) { AppDomain.CurrentDomain.AssemblyResolve += OnResolve; _resolverHooked = true; }
                    return;
                }
                string dir = Path.Combine(Program.LocalAppFolder(), "app");
                Directory.CreateDirectory(dir);
                Extract(ResCore, Path.Combine(dir, "Microsoft.Web.WebView2.Core.dll"));
                Extract(ResWinForms, Path.Combine(dir, "Microsoft.Web.WebView2.WinForms.dll"));
                string loader = Path.Combine(dir, "WebView2Loader.dll");
                Extract(ResLoader, loader);
                string page = Path.Combine(dir, "太阳系模拟器.html");
                Extract(ResPage, page);
                AssetDir = dir;
                PagePath = page;

                try { SetDllDirectory(dir); } catch { }
                try { LoadLibrary(loader); } catch { }

                if (!_resolverHooked)
                {
                    AppDomain.CurrentDomain.AssemblyResolve += OnResolve;
                    _resolverHooked = true;
                }
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }
        }

        private static void Extract(string resName, string path)
        {
            using (Stream s = typeof(Boot).Assembly.GetManifestResourceStream(resName))
            {
                if (s == null)
                {
                    throw new InvalidOperationException("缺少内嵌资源：" + resName);
                }
                FileInfo fi = new FileInfo(path);
                if (fi.Exists && fi.Length == s.Length)
                {
                    return;     // 已经解过（大小一致）→ 不重写
                }
                string tmp = path + ".tmp" + Process.GetCurrentProcess().Id.ToString(CultureInfo.InvariantCulture);
                using (FileStream fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    s.CopyTo(fs);
                }
                try
                {
                    File.Copy(tmp, path, true);
                }
                finally
                {
                    try { File.Delete(tmp); } catch { }
                }
            }
        }

        private static Assembly OnResolve(object sender, ResolveEventArgs e)
        {
            try
            {
                string simple = new AssemblyName(e.Name).Name;
                if (simple == "Microsoft.Web.WebView2.Core" || simple == "Microsoft.Web.WebView2.WinForms")
                {
                    string p = Path.Combine(AssetDir, simple + ".dll");
                    if (File.Exists(p))
                    {
                        return Assembly.LoadFrom(p);
                    }
                }
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }
            return null;
        }
    }

    internal sealed class MainForm : Form
    {
        private const string AppTitle = "宇宙博物馆";
        private const string PageFileName = "宇宙博物馆.html";
        private const string VirtualHost = "solar.local";
        private const string IconResourceName = "SolarSimulator.icon.ico";
        private const string SelfTestFileName = "solar-selftest.txt";

        // 自检：页面就绪最多等 90 秒；整个自检 180 秒还没结束就强制收尾（保证一定退出）
        private const int ReadyTimeoutMs = 90000;
        private const int PollIntervalMs = 250;
        private const int HardTimeoutMs = 180000;
        private const int GeoTimeoutMs = 8000;
        private const int IpTimeoutMs = 26000;   // locateIP 最多试 3 个接口，每个 7 秒超时
        private const int SkyWaitMs = 2000;      // setView("sky") 后等 2 秒，看有没有脚本报错

        private readonly bool _selfTest;
        private readonly WebView2 _webView;
        private readonly StringBuilder _report = new StringBuilder();

        private CoreWebView2Environment _environment;
        private System.Windows.Forms.Timer _watchdog;
        private TextBox _errorBox;
        private Stream _iconStream;
        private bool _started;
        private bool _finished;
        private bool _reportWritten;
        private bool _pageReady;
        private int _exitCode;
        private int _geoPermissionRequests;
        private string _lastEvalError;

        internal int ExitCode
        {
            get { return _exitCode; }
        }

        public MainForm(bool selfTest)
        {
            _selfTest = selfTest;
            _exitCode = selfTest ? 1 : 0;

            Text = AppTitle;
            AutoScaleMode = AutoScaleMode.None;   // 尺寸按像素算：默认 1280×800，最小 800×560
            Size = new Size(1280, 800);
            MinimumSize = new Size(800, 560);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.Sizable;
            MaximizeBox = true;
            MinimizeBox = true;
            ShowInTaskbar = !selfTest;

            // 小屏 / 高缩放下，默认 1280×800 的窗口可能超出「工作区」（屏幕高 - 任务栏），
            // 底部会被任务栏遮挡；启动时按工作区夹一下尺寸并居中。
            try
            {
                Rectangle wa = Screen.PrimaryScreen.WorkingArea;
                int w = Math.Min(Width, Math.Max(640, wa.Width - 24));
                int h = Math.Min(Height, Math.Max(480, wa.Height - 24));
                if (w != Width || h != Height)
                {
                    StartPosition = FormStartPosition.Manual;
                    Size = new Size(w, h);
                    Location = new Point(wa.Left + Math.Max(0, (wa.Width - w) / 2), wa.Top + Math.Max(0, (wa.Height - h) / 2));
                }
            }
            catch { }

            try
            {
                Icon appIcon = LoadAppIcon();
                if (appIcon != null)
                {
                    Icon = appIcon;
                }
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }

            _webView = new WebView2();
            _webView.Dock = DockStyle.Fill;   // WebView2 铺满窗口
            Controls.Add(_webView);

            if (_selfTest)
            {
                // 自检窗口：完全透明 + 放在屏幕外 + 工具窗口 + 不激活。
                // 用户看不到、不进任务栏、不抢焦点；但 WebView2 认为页面是“可见”的，
                // 地理定位等行为才和正常使用时一致（实测窗口完全隐藏时定位请求不会被处理）。
                Opacity = 0.0;
                StartPosition = FormStartPosition.Manual;
                Location = new Point(-32000, -32000);

                _watchdog = new System.Windows.Forms.Timer();
                _watchdog.Interval = HardTimeoutMs;
                _watchdog.Tick += delegate(object sender, EventArgs e) { OnWatchdogTick(); };
                _watchdog.Start();
            }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                if (_selfTest)
                {
                    cp.ExStyle |= 0x00000080;   // WS_EX_TOOLWINDOW：不进任务栏、Alt+Tab
                    cp.ExStyle |= 0x08000000;  // WS_EX_NOACTIVATE：不抢焦点
                }
                return cp;
            }
        }

        // ------------------------------------------------------------------
        // 窗口生命周期
        // ------------------------------------------------------------------

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            if (_started)
            {
                return;
            }
            _started = true;
            try
            {
                BeginInvoke(new MethodInvoker(StartAsync));
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
                if (_selfTest)
                {
                    _report.AppendLine("启动自检失败: " + ex.Message);
                    FinishSelfTest();
                }
            }
        }

        private async void StartAsync()
        {
            try
            {
                if (_selfTest)
                {
                    await RunSelfTestAsync();
                }
                else
                {
                    await StartNormalAsync();
                }
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
                if (_selfTest)
                {
                    _report.AppendLine("自检异常: " + ex.GetType().FullName + ": " + ex.Message);
                    FinishSelfTest();
                }
                else
                {
                    ShowError("启动失败：\r\n" + ex.Message);
                }
            }
        }

        // ------------------------------------------------------------------
        // 公共部分
        // ------------------------------------------------------------------

        private static string AppDirectory()
        {
            return Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory);
        }

        // 单文件模式：网页来自 exe 内嵌资源，已解到 %LOCALAPPDATA%\SolarSimulator\app；
        // 若旁边没有内嵌资源（Boot 失败），退回 exe 同目录。
        private static string PageDir()
        {
            return (Boot.AssetDir != null && Boot.AssetDir.Length > 0) ? Boot.AssetDir : AppDirectory();
        }

        private static string PagePath()
        {
            return (Boot.PagePath != null && Boot.PagePath.Length > 0) ? Boot.PagePath : Path.Combine(AppDirectory(), PageFileName);
        }

        private static string UserDataFolder()
        {
            // 默认 %LOCALAPPDATA%\SolarSimulator\WebView2；--user-data <目录> 可覆盖
            string over = Program.UserDataOverride;
            if (!string.IsNullOrEmpty(over))
            {
                return Path.GetFullPath(over);
            }
            return Path.Combine(Program.LocalAppFolder(), "WebView2");
        }

        private static string PageUrl()
        {
            string u = "https://" + VirtualHost + "/" + Uri.EscapeDataString(PageFileName);
            try
            {
                string f = PagePath();
                if (File.Exists(f)) u += "?v=" + File.GetLastWriteTimeUtc(f).Ticks.ToString();
            }
            catch { }
            return u;
        }

        private Icon LoadAppIcon()
        {
            // 1) 托管资源：build.ps1 用 /resource: 嵌进来的多尺寸 icon.ico
            Assembly asm = typeof(MainForm).Assembly;
            Stream res = asm.GetManifestResourceStream(IconResourceName);
            if (res != null)
            {
                try
                {
                    MemoryStream ms = new MemoryStream();
                    res.CopyTo(ms);
                    ms.Position = 0;
                    _iconStream = ms;   // Icon 依赖流保持打开
                    return new Icon(ms);
                }
                finally
                {
                    res.Dispose();
                }
            }

            // 2) 退回到 exe 的 Win32 图标资源（/win32icon:）
            string exe = Application.ExecutablePath;
            if (!string.IsNullOrEmpty(exe) && File.Exists(exe))
            {
                return Icon.ExtractAssociatedIcon(exe);
            }
            return null;
        }

        private async Task<CoreWebView2> InitWebViewAsync()
        {
            string userData = UserDataFolder();
            Directory.CreateDirectory(userData);
            _environment = await CoreWebView2Environment.CreateAsync(null, userData, null);
            await _webView.EnsureCoreWebView2Async(_environment);
            CoreWebView2 core = _webView.CoreWebView2;
            if (core == null)
            {
                throw new InvalidOperationException("WebView2 控件没有创建出 CoreWebView2。");
            }

            // 关掉浏览器行为
            CoreWebView2Settings settings = core.Settings;
            settings.AreDefaultContextMenusEnabled = false;     // 右键菜单
            settings.AreDevToolsEnabled = false;               // 开发者工具
            settings.IsZoomControlEnabled = false;             // Ctrl +/- 缩放
            settings.AreBrowserAcceleratorKeysEnabled = false; // F5、Ctrl+R、Ctrl+P 等浏览器快捷键
            settings.IsStatusBarEnabled = false;               // 状态栏

            core.PermissionRequested += OnPermissionRequested;
            core.ScriptDialogOpening += OnScriptDialogOpening;
            core.ProcessFailed += OnProcessFailed;

            // 虚拟主机映射：https://solar.local/ → exe 所在目录（HTML 有近 4 MB，不能用 NavigateToString）
            core.SetVirtualHostNameToFolderMapping(
                VirtualHost, PageDir(), CoreWebView2HostResourceAccessKind.Allow);

            return core;
        }

        private void OnPermissionRequested(object sender, CoreWebView2PermissionRequestedEventArgs e)
        {
            // 地理定位权限直接允许；其它权限保持默认（WebView2 默认拒绝，不弹窗）
            if (e.PermissionKind == CoreWebView2PermissionKind.Geolocation)
            {
                _geoPermissionRequests++;
                e.State = CoreWebView2PermissionState.Allow;
            }
        }

        private void OnScriptDialogOpening(object sender, CoreWebView2ScriptDialogOpeningEventArgs e)
        {
            // 任何模式都不弹对话框：alert / confirm / prompt / beforeunload 一律自动应答
            // （confirm 返回 true，prompt 返回默认值）。当前网页没有调用这些函数。
            try
            {
                e.Accept();
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }
        }

        private void OnProcessFailed(object sender, CoreWebView2ProcessFailedEventArgs e)
        {
            if (e.ProcessFailedKind != CoreWebView2ProcessFailedKind.BrowserProcessExited)
            {
                return;
            }
            string message = "WebView2 浏览器进程已退出（退出码 " + e.ExitCode + "）。\r\n请关闭本窗口后重新启动程序。";
            try
            {
                if (IsHandleCreated && !IsDisposed)
                {
                    BeginInvoke(new MethodInvoker(delegate { ShowError(message); }));
                }
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }
        }

        private void ShowError(string message)
        {
            if (IsDisposed)
            {
                return;
            }
            _webView.Visible = false;
            if (_errorBox == null)
            {
                _errorBox = new TextBox();
                _errorBox.Multiline = true;
                _errorBox.ReadOnly = true;
                _errorBox.Dock = DockStyle.Fill;
                _errorBox.BackColor = SystemColors.Window;
                _errorBox.ForeColor = SystemColors.WindowText;
                _errorBox.Font = new Font("Microsoft YaHei UI", 10F);
                _errorBox.Margin = new Padding(12);
                Controls.Add(_errorBox);
            }
            _errorBox.Text = message;
            _errorBox.BringToFront();
            _errorBox.SelectionStart = 0;
            _errorBox.SelectionLength = 0;
        }

        // ------------------------------------------------------------------
        // 正常模式
        // ------------------------------------------------------------------

        private async Task StartNormalAsync()
        {
            string pagePath = PagePath();
            if (!File.Exists(pagePath))
            {
                ShowError("找不到页面文件：\r\n" + pagePath
                    + "\r\n\r\n程序的内嵌资源似乎没有解出来。请确认 %LOCALAPPDATA%\\SolarSimulator 可写，或重新下载 exe。");
                return;
            }

            CoreWebView2 core = await InitWebViewAsync();
            _webView.Source = new Uri(PageUrl());
        }

        // ------------------------------------------------------------------
        // 自检模式（--selftest）
        // ------------------------------------------------------------------

        private static string SelfTestReportPath()
        {
            // 默认 %TEMP%\solar-selftest.txt；--selftest-report <路径> 可覆盖
            string over = Program.SelfTestReportOverride;
            if (!string.IsNullOrEmpty(over))
            {
                return Path.GetFullPath(over);
            }
            return Path.Combine(Path.GetTempPath(), SelfTestFileName);
        }

        private async Task RunSelfTestAsync()
        {
            // 先删掉旧报告，避免进程中途异常时留下过期结果
            try
            {
                string old = SelfTestReportPath();
                if (File.Exists(old))
                {
                    File.Delete(old);
                }
            }
            catch
            {
            }

            _report.AppendLine("=== 太阳系模拟器 自检报告（--selftest） ===");
            _report.AppendLine("时间: " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss zzz", CultureInfo.InvariantCulture));
            _report.AppendLine("模式: --selftest（窗口完全透明且位于屏幕外，不进任务栏、不抢焦点、不弹对话框）");
            _report.AppendLine("exe: " + Application.ExecutablePath);
            string pagePath = PagePath();
            _report.AppendLine("页面文件: " + pagePath + (File.Exists(pagePath) ? "（存在）" : "（不存在）"));
            _report.AppendLine("报告路径: " + SelfTestReportPath()
                + (string.IsNullOrEmpty(Program.SelfTestReportOverride) ? "（默认 %TEMP%\\solar-selftest.txt）" : "（命令行 --selftest-report 覆盖）"));
            _report.AppendLine("用户数据目录: " + UserDataFolder()
                + (string.IsNullOrEmpty(Program.UserDataOverride) ? "（默认 %LOCALAPPDATA%\\SolarSimulator\\WebView2）" : "（命令行 --user-data 覆盖）"));

            bool ready = false;
            CoreWebView2 core = null;
            try
            {
                try
                {
                    core = await InitWebViewAsync();
                }
                catch (Exception ex)
                {
                    _report.AppendLine("WebView2 初始化: 失败");
                    _report.AppendLine("初始化错误: " + ex.GetType().Name + ": " + ex.Message);
                }

                if (core == null)
                {
                    _report.AppendLine("页面就绪: false");
                    return;
                }

                _report.AppendLine("WebView2 运行时版本: " + core.Environment.BrowserVersionString);
                _report.AppendLine("WebView2 SDK 版本: " + typeof(CoreWebView2Environment).Assembly.GetName().Version);
                _report.AppendLine("页面地址: " + PageUrl());

                _webView.Source = new Uri(PageUrl());

                // 轮询页面就绪
                Stopwatch sw = Stopwatch.StartNew();
                string lastError = null;
                while (sw.ElapsedMilliseconds < ReadyTimeoutMs)
                {
                    string r = await EvalSafeAsync(core,
                        "(function(){ try { return !!(window.__sim && window.__sim.ready && window.__sim.ready() === true); } catch (e) { return false; } })()");
                    if (r == "true")
                    {
                        ready = true;
                        break;
                    }
                    if (_lastEvalError != null)
                    {
                        lastError = _lastEvalError;
                    }
                    await Task.Delay(PollIntervalMs);
                }
                _pageReady = ready;
                _report.AppendLine("页面就绪: " + (ready ? "true" : "false")
                    + "（轮询 " + sw.ElapsedMilliseconds + " ms）");
                if (!ready && lastError != null)
                {
                    _report.AppendLine("轮询期间的脚本错误: " + lastError);
                }

                string hasGL = await EvalSafeAsync(core, "!!(window.__sim && window.__sim.hasGL)");
                _report.AppendLine("__sim.hasGL: " + (hasGL ?? "(无法读取)"));

                string ua = UnquoteJsonString(await EvalSafeAsync(core, "navigator.userAgent"));
                _report.AppendLine("navigator.userAgent: " + (ua ?? "(无法读取)"));

                string href = UnquoteJsonString(await EvalSafeAsync(core, "location.href"));
                _report.AppendLine("location.href: " + (href ?? "(无法读取)"));

                string visibility = UnquoteJsonString(await EvalSafeAsync(core, "document.visibilityState"));
                _report.AppendLine("document.visibilityState: " + (visibility ?? "(无法读取)"));

                // 一次真实的地理定位尝试
                string geoJson = await RunGeolocationAttemptAsync(core);
                if (geoJson != null)
                {
                    AppendGeoResult(geoJson);
                }

                // 两项记录，不影响 PASS/FAIL
                await RunLocateIpProbeAsync(core);
                await RunSkyViewProbeAsync(core);
            }
            catch (Exception ex)
            {
                _report.AppendLine("自检异常: " + ex.GetType().FullName + ": " + ex.Message);
            }
            finally
            {
                _report.AppendLine("结论: " + (ready ? "PASS" : "FAIL"));
                _exitCode = ready ? 0 : 1;
                _report.AppendLine("退出码: " + _exitCode);
                FinishSelfTest();
            }
        }

        private static string GeoStartScript()
        {
            // 脚本里用 Promise（外层 8 秒总超时；浏览器自己的超时 7 秒，让它先返回带错误码的结果）。
            // 这个 SDK 的 ExecuteScriptAsync(string) 没有 awaitPromise 参数，实测也不会等待 Promise，
            // 所以把 Promise 的结果写到 window.__solarGeo，由 C# 这边轮询读取。
            return @"(function(){
  var box = window.__solarGeo = { done: false, value: null };
  new Promise(function(resolve){
    var timer = setTimeout(function(){ resolve({ok:false, timeout:true, code:null, message:'no callback within 8000 ms'}); }, " + GeoTimeoutMs + @");
    function settle(o){ clearTimeout(timer); resolve(o); }
    try {
      if (!navigator.geolocation) { settle({ok:false, code:-1, message:'navigator.geolocation is undefined'}); return; }
      navigator.geolocation.getCurrentPosition(
        function(p){ settle({ok:true, code:0, lat:p.coords.latitude, lon:p.coords.longitude, accuracy:p.coords.accuracy}); },
        function(e){ settle({ok:false, code:(e && e.code), message:String(e && e.message)}); },
        {timeout:7000, maximumAge:0, enableHighAccuracy:false});
    } catch (ex) { settle({ok:false, code:-1, message:String(ex)}); }
  }).then(function(v){ box.value = v; box.done = true; });
  return 'started';
})()";
        }

        private async Task<string> RunGeolocationAttemptAsync(CoreWebView2 core)
        {
            string started;
            try
            {
                started = await core.ExecuteScriptAsync(GeoStartScript());
            }
            catch (Exception ex)
            {
                _report.AppendLine("地理定位尝试: 脚本执行失败: " + ex.Message);
                return null;
            }
            if (started != "\"started\"")
            {
                _report.AppendLine("地理定位尝试: 脚本没有正常启动: " + started);
                return null;
            }

            Stopwatch sw = Stopwatch.StartNew();
            int limit = GeoTimeoutMs + 1000;
            while (sw.ElapsedMilliseconds < limit)
            {
                // done 时直接返回结果对象（ExecuteScriptAsync 会把它序列化成 JSON）；未完成时是 null
                string state = await EvalSafeAsync(core,
                    "window.__solarGeo ? (window.__solarGeo.done ? window.__solarGeo.value : null) : 'missing'");
                if (state == null)
                {
                    await Task.Delay(100);
                    continue;   // 脚本执行出错（多半是页面正在跳转），重试
                }
                if (state == "\"missing\"")
                {
                    return "{\"ok\":false,\"code\":-1,\"message\":\"window.__solarGeo is missing (page navigated?)\"}";
                }
                if (state != "null")
                {
                    return state;
                }
                await Task.Delay(100);
            }
            return "{\"ok\":false,\"timeout\":true,\"code\":null,\"message\":\"no callback within 8000 ms\"}";
        }

        private void AppendGeoResult(string json)
        {
            _report.AppendLine("地理定位权限请求: 已自动允许 " + _geoPermissionRequests + " 次");

            Dictionary<string, object> d = ParseJsonObject(json);
            if (d == null)
            {
                _report.AppendLine("地理定位尝试: 结果无法解析");
                return;
            }

            // 只写成功/失败和精度，不写经纬度
            bool ok = IsTrue(d, "ok");
            if (ok)
            {
                _report.AppendLine("地理定位尝试: 成功");
                _report.AppendLine("  精度(米): " + Fmt(d, "accuracy"));
            }
            else
            {
                bool timeout = IsTrue(d, "timeout");
                _report.AppendLine("地理定位尝试: " + (timeout ? "超时（8 秒内没有回调）" : "失败"));
                _report.AppendLine("  错误码: " + Fmt(d, "code") + GeoCodeName(d));
                _report.AppendLine("  错误消息: " + Fmt(d, "message"));
            }
        }

        // ------------------------------------------------------------------
        // 自检里的两项记录（不影响 PASS/FAIL）
        // ------------------------------------------------------------------

        // 把文本里的经纬度、IP 定位城市名换成占位符（格式和页面 fmtLatLon() 一致）
        private static string MaskScript()
        {
            return @"window.__solarMask = function (t) {
  try {
    var L = window.__sim.S.loc;
    var ll = Math.abs(L.lat).toFixed(2) + '°' + (L.lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(L.lon).toFixed(2) + '°' + (L.lon >= 0 ? 'E' : 'W');
    t = String(t).split(ll).join('[经纬度已隐去]');
    var n = L.name || '';
    if (n.indexOf('（IP 定位）') >= 0) t = t.split(n).join('[IP 定位城市名]');
  } catch (e) {}
  return t;
};";
        }

        private async Task<string> ReadLocStatusAsync(CoreWebView2 core)
        {
            string s = await EvalSafeAsync(core,
                "(function(){ var el = document.getElementById('loc-status'); return el ? window.__solarMask(el.textContent) : null; })()");
            return UnquoteJsonString(s);
        }

        // 记录 a：https://solar.local/ 这个源下 __sim.locateIP() 能否成功
        private async Task RunLocateIpProbeAsync(CoreWebView2 core)
        {
            _report.AppendLine("[记录] IP 粗略定位（__sim.locateIP，不影响结论）:");

            string before;
            try
            {
                before = await core.ExecuteScriptAsync(
                    "(function(){ var s = window.__sim; " + MaskScript() + @"
  if (!s || !s.S || !s.S.loc || typeof s.locateIP !== 'function') return null;
  window.__solarLocBefore = s.S.loc;
  window.__solarLocStorage = null;
  try { window.__solarLocStorage = localStorage.getItem('solar_loc'); } catch (e) {}
  return String(s.S.loc.source); })()");
            }
            catch (Exception ex)
            {
                _report.AppendLine("  无法读取页面状态: " + ex.Message);
                return;
            }
            if (before == null || before == "null")
            {
                _report.AppendLine("  页面没有 __sim.locateIP 或 S.loc，跳过");
                return;
            }
            _report.AppendLine("  调用前 __sim.S.loc.source: " + UnquoteJsonString(before));

            string started;
            try
            {
                started = await core.ExecuteScriptAsync(
                    "(function(){ try { window.__sim.locateIP(); return 'started'; } catch (e) { return 'threw: ' + String(e); } })()");
            }
            catch (Exception ex)
            {
                _report.AppendLine("  调用失败: " + ex.Message);
                return;
            }
            if (started != "\"started\"")
            {
                _report.AppendLine("  调用结果: " + UnquoteJsonString(started));
                return;
            }

            // 不能 await Promise：轮询 S.loc 是否被换成 source==='ip' 的新对象，或页面是否提示失败
            Stopwatch sw = Stopwatch.StartNew();
            string outcome = "timeout";
            string failText = null;
            while (sw.ElapsedMilliseconds < IpTimeoutMs)
            {
                string state = await EvalSafeAsync(core,
                    "(function(){ var s = window.__sim; if (s.S.loc !== window.__solarLocBefore && s.S.loc.source === 'ip') return 'ok'; var el = document.getElementById('loc-status'); var t = el ? el.textContent : ''; if (t.indexOf('IP 定位失败') === 0) return 'fail:' + window.__solarMask(t); return 'pending'; })()");
                string v = UnquoteJsonString(state);
                if (v == "ok")
                {
                    outcome = "ok";
                    break;
                }
                if (v != null && v.StartsWith("fail:", StringComparison.Ordinal))
                {
                    outcome = "fail";
                    failText = v.Substring(5);
                    break;
                }
                await Task.Delay(PollIntervalMs);
            }

            string after = UnquoteJsonString(await EvalSafeAsync(core, "String(window.__sim.S.loc.source)"));
            if (outcome == "ok")
            {
                _report.AppendLine("  结果: 成功（S.loc.source 变成 ip，用时 " + sw.ElapsedMilliseconds + " ms）");
            }
            else if (outcome == "fail")
            {
                _report.AppendLine("  结果: 失败（用时 " + sw.ElapsedMilliseconds + " ms）");
                _report.AppendLine("  页面提示: " + failText);
            }
            else
            {
                _report.AppendLine("  结果: 超时（" + (IpTimeoutMs / 1000) + " 秒内既没有成功也没有报错）");
            }
            _report.AppendLine("  调用后 __sim.S.loc.source: " + (after ?? "(无法读取)"));
            string status = await ReadLocStatusAsync(core);
            _report.AppendLine("  loc-status: " + (status ?? "(没有这个元素)"));

            // 测完把地点和 localStorage['solar_loc'] 恢复成调用前的值，不给用户留下副作用
            string restored = UnquoteJsonString(await EvalSafeAsync(core,
                "(function(){ try { var s = window.__sim; s.S.loc = window.__solarLocBefore; var old = window.__solarLocStorage; if (old === null || old === undefined) localStorage.removeItem('solar_loc'); else localStorage.setItem('solar_loc', old); return 'ok'; } catch (e) { return 'failed: ' + String(e); } })()"));
            if (restored != "ok")
            {
                _report.AppendLine("  恢复调用前的地点: " + (restored ?? "(无法执行)"));
            }
        }

        // 记录 b：__sim.setView("sky") 后页面有没有脚本报错
        private async Task RunSkyViewProbeAsync(CoreWebView2 core)
        {
            _report.AppendLine("[记录] 星图视图（__sim.setView(\"sky\")，不影响结论）:");

            string called;
            try
            {
                called = await core.ExecuteScriptAsync(
                    "(function(){ var s = window.__sim; " + MaskScript() + @"
  if (!s || typeof s.setView !== 'function') return 'no-api';
  window.__solarErrs = [];
  window.__solarOnErr = function (e) { if (window.__solarErrs.length < 20) window.__solarErrs.push('error: ' + String((e && e.message) || e)); };
  window.__solarOnRej = function (e) { if (window.__solarErrs.length < 20) window.__solarErrs.push('unhandledrejection: ' + String(e && e.reason)); };
  window.addEventListener('error', window.__solarOnErr);
  window.addEventListener('unhandledrejection', window.__solarOnRej);
  window.__solarConsoleErr = console.error;
  console.error = function () {
    try { if (window.__solarErrs.length < 20) window.__solarErrs.push('console.error: ' + Array.prototype.map.call(arguments, String).join(' ')); } catch (e) {}
    if (window.__solarConsoleErr) window.__solarConsoleErr.apply(console, arguments);
  };
  try { s.setView('sky'); return 'called'; } catch (e) { return 'threw: ' + String((e && e.stack) || e); } })()");
            }
            catch (Exception ex)
            {
                _report.AppendLine("  调用失败: " + ex.Message);
                return;
            }
            string c = UnquoteJsonString(called);
            if (c == "no-api")
            {
                _report.AppendLine("  页面没有 __sim.setView，跳过");
                return;
            }
            _report.AppendLine("  调用: " + (c == "called" ? "正常返回" : c));

            await Task.Delay(SkyWaitMs);

            string view = UnquoteJsonString(await EvalSafeAsync(core, "String(window.__sim.S.view)"));
            _report.AppendLine("  调用后 __sim.S.view: " + (view ?? "(无法读取)"));

            string errsJson = await EvalSafeAsync(core,
                "JSON.stringify(window.__solarErrs.map(function (x) { return window.__solarMask(x); }))");
            List<string> errs = ParseJsonStringArray(errsJson);
            if (errs == null)
            {
                _report.AppendLine("  " + (SkyWaitMs / 1000) + " 秒内捕获的页面错误: (无法读取)");
            }
            else if (errs.Count == 0)
            {
                _report.AppendLine("  " + (SkyWaitMs / 1000) + " 秒内捕获的页面错误: 无");
            }
            else
            {
                _report.AppendLine("  " + (SkyWaitMs / 1000) + " 秒内捕获的页面错误: " + errs.Count + " 条");
                for (int i = 0; i < errs.Count; i++)
                {
                    _report.AppendLine("    [" + (i + 1) + "] " + errs[i]);
                }
            }

            string status = await ReadLocStatusAsync(core);
            _report.AppendLine("  loc-status: " + (status ?? "(没有这个元素)"));

            await EvalSafeAsync(core,
                "(function(){ try { console.error = window.__solarConsoleErr; window.removeEventListener('error', window.__solarOnErr); window.removeEventListener('unhandledrejection', window.__solarOnRej); } catch (e) {} })()");
        }

        private static List<string> ParseJsonStringArray(string json)
        {
            if (string.IsNullOrEmpty(json))
            {
                return null;
            }
            try
            {
                JavaScriptSerializer js = new JavaScriptSerializer();
                object o = js.DeserializeObject(json);
                System.Collections.ArrayList list = o as System.Collections.ArrayList;
                if (list == null)
                {
                    return null;
                }
                List<string> res = new List<string>();
                foreach (object item in list)
                {
                    res.Add(Convert.ToString(item, CultureInfo.InvariantCulture));
                }
                return res;
            }
            catch
            {
                return null;
            }
        }

        private static string GeoCodeName(Dictionary<string, object> d)
        {
            if (!d.ContainsKey("code") || d["code"] == null)
            {
                return string.Empty;
            }
            try
            {
                int code = Convert.ToInt32(d["code"], CultureInfo.InvariantCulture);
                if (code == 1) return " (PERMISSION_DENIED)";
                if (code == 2) return " (POSITION_UNAVAILABLE)";
                if (code == 3) return " (TIMEOUT)";
                return string.Empty;
            }
            catch
            {
                return string.Empty;
            }
        }

        private static bool IsTrue(Dictionary<string, object> d, string key)
        {
            return d.ContainsKey(key) && (d[key] is bool) && (bool)d[key];
        }

        private static string Fmt(Dictionary<string, object> d, string key)
        {
            if (!d.ContainsKey(key) || d[key] == null)
            {
                return "null";
            }
            return Convert.ToString(d[key], CultureInfo.InvariantCulture);
        }

        private static Dictionary<string, object> ParseJsonObject(string json)
        {
            if (string.IsNullOrEmpty(json))
            {
                return null;
            }
            try
            {
                JavaScriptSerializer js = new JavaScriptSerializer();
                return js.Deserialize<Dictionary<string, object>>(json);
            }
            catch
            {
                return null;
            }
        }

        private static string UnquoteJsonString(string json)
        {
            if (string.IsNullOrEmpty(json))
            {
                return null;
            }
            try
            {
                JavaScriptSerializer js = new JavaScriptSerializer();
                return js.Deserialize<string>(json);
            }
            catch
            {
                return json;
            }
        }

        private async Task<string> EvalSafeAsync(CoreWebView2 core, string js)
        {
            _lastEvalError = null;
            try
            {
                return await core.ExecuteScriptAsync(js);
            }
            catch (Exception ex)
            {
                _lastEvalError = ex.Message;
                return null;
            }
        }

        private void OnWatchdogTick()
        {
            if (_finished)
            {
                return;
            }
            _report.AppendLine("看门狗: 自检 " + (HardTimeoutMs / 1000) + " 秒内没有结束，强制收尾");
            _report.AppendLine("页面就绪: " + (_pageReady ? "true" : "false"));
            _report.AppendLine("结论: FAIL");
            _exitCode = 1;
            _report.AppendLine("退出码: 1");
            FinishSelfTest();
        }

        private void FinishSelfTest()
        {
            if (_finished)
            {
                return;
            }
            _finished = true;

            if (_watchdog != null)
            {
                _watchdog.Stop();
                _watchdog.Dispose();
                _watchdog = null;
            }

            // 报告：UTF-8（无 BOM）。写不进去就只靠退出码 1 表示失败
            if (!_reportWritten)
            {
                _reportWritten = true;
                try
                {
                    File.WriteAllText(SelfTestReportPath(), _report.ToString(), new UTF8Encoding(false));
                }
                catch (Exception ex)
                {
                    _exitCode = 1;
                    Program.LogError(ex);
                }
            }

            // 释放 WebView2 控制器，让它启动的浏览器进程退出，再关窗口
            try
            {
                _webView.Dispose();
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }

            try
            {
                Close();
            }
            catch (Exception ex)
            {
                Program.LogError(ex);
            }
            try
            {
                Application.ExitThread();
            }
            catch
            {
            }
        }
    }
}
