package com.solarsim.app;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * 太阳系模拟器的唯一 Activity。
 *
 * <p>全屏沉浸式 WebView，加载内置的 {@code file:///android_asset/index.html}。
 * 网页本身不改动；这里只负责 WebView 的开关、定位权限、拦截外部跳转和返回键。</p>
 */
public class MainActivity extends Activity {

    /** 内置网页的地址。 */
    private static final String PAGE_URL = "file:///android_asset/index.html";

    /** 只允许加载应用内置资源，其余地址一律拦截。 */
    private static final String ASSET_PREFIX = "file:///android_asset/";

    /** 定位权限的请求码。 */
    private static final int REQ_LOCATION = 1001;

    private WebView webView;

    /** 正在等待运行时权限结果的地理解析请求。 */
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyImmersiveFullscreen();

        webView = new WebView(this);
        // 与网页背景同色，加载完成前不闪白
        webView.setBackgroundColor(0xFF03050C);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // 返回 true 表示由应用接管、不让 WebView 加载。页面没有外链，
                // 所以除内置资源外的地址全部拦下，也不交给系统浏览器。
                String url = request.getUrl() == null ? "" : request.getUrl().toString();
                return !url.startsWith(ASSET_PREFIX);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                handleGeolocationPrompt(origin, callback);
            }
        });

        webView.loadUrl(PAGE_URL);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            // 重新获得焦点时（包括用户滑动露出系统栏之后）再次隐藏状态栏和导航栏
            applyImmersiveFullscreen();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_LOCATION) {
            // 用户选了“大致位置”时只有 ACCESS_COARSE_LOCATION 被授予，同样算同意定位
            boolean granted = false;
            for (int result : grantResults) {
                if (result == PackageManager.PERMISSION_GRANTED) {
                    granted = true;
                    break;
                }
            }
            if (geoCallback != null) {
                geoCallback.invoke(geoOrigin, granted, false);
                geoCallback = null;
                geoOrigin = null;
            }
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    /** 页面请求定位：已有权限直接放行，否则先向用户申请运行时权限。 */
    private void handleGeolocationPrompt(String origin, GeolocationPermissions.Callback callback) {
        if (hasLocationPermission()) {
            callback.invoke(origin, true, false);
            return;
        }
        // 同一时间只保留一个待处理的请求，前一个按拒绝处理
        if (geoCallback != null) {
            geoCallback.invoke(geoOrigin, false, false);
        }
        geoCallback = callback;
        geoOrigin = origin;
        // 安卓 12 及以上要求精确位置和粗略位置一起申请
        requestPermissions(new String[]{
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
        }, REQ_LOCATION);
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /** 隐藏状态栏和导航栏（粘性沉浸式，滑动可临时唤出）。 */
    @SuppressWarnings("deprecation")
    private void applyImmersiveFullscreen() {
        Window window = getWindow();
        View decor = window.getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
}
