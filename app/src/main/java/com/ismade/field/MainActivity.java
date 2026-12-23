package com.ismade.field;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.content.ContentValues;
import android.os.Build;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * 아이에스메이드 현장 입력 앱.
 * 화면은 앱 안의 assets/index.html, 기록은 지훈님 구글 시트(Apps Script 웹 앱)에 저장한다.
 * 로그인 없이 쓴다.
 */
public class MainActivity extends Activity {

    /** 빌드할 때 넣는 기본 저장 주소. 앱 설정에서 바꿀 수 있다. */
    static final String DEFAULT_URL = BuildConfig.SCRIPT_URL;

    WebView web;
    volatile int insetT = 0, insetB = 0;
    Updater updater;
    SharedPreferences prefs;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs = getSharedPreferences("field", MODE_PRIVATE);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#E9EAEC"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        bridge = new Bridge();
        web.addJavascriptInterface(bridge, "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("file".equals(u.getScheme()) || "about".equals(u.getScheme())) return false;
                if ("https".equals(u.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                openChooser();
                return true;
            }
        });
        // 26판: 화면을 위아래 끝까지 꽉 채우고(상태바·아래 버튼 줄 뒤까지 배경), 글자·버튼은 그 높이만큼 비켜 놓게 화면에 알려 준다
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#E9EAEC"));
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        android.view.Window win = getWindow();
        if (Build.VERSION.SDK_INT >= 30) win.setDecorFitsSystemWindows(false);
        else win.getDecorView().setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        win.setStatusBarColor(Color.TRANSPARENT);
        win.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) { win.setNavigationBarContrastEnforced(false); win.setStatusBarContrastEnforced(false); }
        if (Build.VERSION.SDK_INT >= 30 && win.getInsetsController() != null) {
            int light = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            win.getInsetsController().setSystemBarsAppearance(light, light); // 밝은 화면 위에 시계·배터리를 진한 색으로
        }
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int t, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                t = i.top; b = i.bottom;
            } else { t = in.getSystemWindowInsetTop(); b = in.getSystemWindowInsetBottom(); }
            float d = getResources().getDisplayMetrics().density;
            insetT = Math.round(t / d); insetB = Math.round(b / d);
            if (web != null) web.evaluateJavascript("window.__insets&&window.__insets(" + insetT + "," + insetB + ")", null);
            return in;
        });
        setContentView(root);
        updater = new Updater(this, web);
        loadUi();
        // 21판: 알림 권한은 처음부터 묻고(안드로이드 13+), 켜 둔 알림은 앱을 닫아도 1분마다 확인
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED
                && !prefs.getBoolean("askedNotif", false)) {
            prefs.edit().putBoolean("askedNotif", true).apply();
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, PERM + 1);
        }
        AlertService.start(this);
    }

    static final int PICK = 41, PERM = 42;
    ValueCallback<Uri[]> fileCb;
    Uri cameraUri;

    /** 카메라로 찍기 + 갤러리에서 고르기. 찍은 사진은 사진첩(MediaStore)에 저장된다. */
    void openChooser() {
        if (Build.VERSION.SDK_INT < 29 && checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.WRITE_EXTERNAL_STORAGE}, PERM);
            return;
        }
        Intent gallery = new Intent(Intent.ACTION_GET_CONTENT);
        gallery.addCategory(Intent.CATEGORY_OPENABLE);
        gallery.setType("image/*");
        Intent chooser = Intent.createChooser(gallery, "사진 올리기");
        cameraUri = null;
        try {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.Images.Media.DISPLAY_NAME, "현장_" + System.currentTimeMillis() + ".jpg");
            cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
            if (cameraUri != null) {
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (cam.resolveActivity(getPackageManager()) != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
            }
        } catch (Exception ignored) { cameraUri = null; }
        try { startActivityForResult(chooser, PICK); } catch (Exception e) { finishPick(null); }
    }

    void finishPick(Uri[] result) {
        if (fileCb != null) fileCb.onReceiveValue(result);
        fileCb = null;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (updater != null) updater.resume();
        // 32판: 화면 새 판도 앱이 열릴 때마다 직접 확인한다 (화면 쪽 코드가 옛 판이어도)
        try { if (bridge != null) bridge.checkUi(); } catch (Exception ignored) { }
        // 29판: 앱을 열 때마다 알림 확인을 한 번 바로 (서비스가 안 돌아도)
        new Thread(() -> { try { AlertJob.check(getApplicationContext()); } catch (Exception e) { prefs.edit().putString("alertErr", String.valueOf(e)).apply(); } }).start();
        try { AlertService.start(this); } catch (Exception e) { prefs.edit().putString("alertErr", "알림 서비스 실패: " + e).apply(); }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == PERM) {
            if (res.length > 0 && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) openChooser();
            else {
                Intent gallery = new Intent(Intent.ACTION_GET_CONTENT);
                gallery.addCategory(Intent.CATEGORY_OPENABLE);
                gallery.setType("image/*");
                cameraUri = null;
                try { startActivityForResult(Intent.createChooser(gallery, "사진 올리기"), PICK); } catch (Exception e) { finishPick(null); }
            }
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != PICK) { super.onActivityResult(code, result, data); return; }
        if (result != RESULT_OK) {
            if (cameraUri != null) try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
            finishPick(null);
            return;
        }
        Uri picked = data != null ? data.getData() : null;
        if (picked != null) {
            if (cameraUri != null) try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
            finishPick(new Uri[]{picked});
        } else if (cameraUri != null) {
            finishPick(new Uri[]{cameraUri});
        } else finishPick(null);
    }

    static final String BASE = "file:///android_asset/index.html";
    static final Pattern VER = Pattern.compile("<meta name=\"ui-version\" content=\"(\\d+)\">");

    static int versionOf(String html) {
        if (html == null) return 0;
        Matcher m = VER.matcher(html);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    String readAsset() {
        try (InputStream in = getAssets().open("index.html")) { return readAll(in); } catch (Exception e) { return ""; }
    }

    File cacheFile() { return new File(getFilesDir(), "ui.html"); }

    String readCache() {
        File f = cacheFile();
        if (!f.exists()) return null;
        try (InputStream in = new java.io.FileInputStream(f)) { return readAll(in); } catch (Exception e) { return null; }
    }

    /** 앱에 든 화면과 시트에서 받아 둔 화면 중 더 새 것을 띄운다. */
    String bestUi() {
        String asset = readAsset(), cached = readCache();
        return cached != null && versionOf(cached) > versionOf(asset) ? cached : asset;
    }

    void loadUi() { web.loadDataWithBaseURL(BASE, bestUi(), "text/html", "utf-8", null); }

    static String readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }

    String scriptUrl() { return urlFrom(this); }
    /** 저장 주소: 저장해 둔 것 → 빌드에 넣은 것 → 설치파일 안 url.txt (처음 한 번 저장) */
    static String urlFrom(Context c) {
        SharedPreferences p = c.getSharedPreferences("field", Context.MODE_PRIVATE);
        String u = p.getString("url", "");
        if (!u.isEmpty()) return u;
        if (!DEFAULT_URL.isEmpty()) return DEFAULT_URL;
        try (InputStream in = c.getAssets().open("url.txt")) {
            String a = readAll(in).trim();
            if (a.startsWith("https://script.google.com/")) { p.edit().putString("url", a).apply(); return a; }
        } catch (Exception ignored) { }
        return "";
    }


    Bridge bridge;
    class Bridge {
        @JavascriptInterface
        public String getUrl() { return scriptUrl(); }

        @JavascriptInterface
        public void setUrl(String u) {
            if (u == null) u = "";
            u = u.trim();
            if (!u.isEmpty() && !u.startsWith("https://script.google.com/")) return;
            prefs.edit().putString("url", u).apply();
        }

        @JavascriptInterface
        public void request(final String id, final String method, final String body) {
            new Thread(() -> {
                boolean ok = false;
                String text;
                try {
                    String u = scriptUrl();
                    if (u.isEmpty()) throw new Exception("nourl");
                    text = "POST".equals(method) ? http(u, body) : http(u + (u.contains("?") ? "&" : "?") + "data=1", null);
                    ok = true;
                } catch (Exception e) {
                    text = e.getMessage() == null ? "net" : e.getMessage();
                }
                final String js = "window.__resp(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(text) + ")";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            }).start();
        }

        @JavascriptInterface
        public int uiVersion() { return versionOf(bestUi()); }

        /** 시트에 더 새 화면이 있으면 받아 두고 화면에 알린다. 적용은 사용자가 누를 때. */
        @JavascriptInterface
        public void checkUi() {
            new Thread(() -> {
                try {
                    String u = scriptUrl();
                    if (u.isEmpty()) return;
                    prefs.edit().putLong("uiTryAt", System.currentTimeMillis()).apply();
                    JSONObject j = new JSONObject(http(u + (u.contains("?") ? "&" : "?") + "ui=1", null));
                    String html = j.optString("html", "");
                    int v = versionOf(html), have = versionOf(bestUi());
                    if (v <= have || html.length() > 3_000_000 || !html.contains("</html>")) { prefs.edit().putString("uiCheck", "server " + v + " / phone " + have).apply(); return; }
                    try (FileOutputStream o = new FileOutputStream(cacheFile())) { o.write(html.getBytes(StandardCharsets.UTF_8)); }
                    prefs.edit().putString("uiCheck", "got " + v + " (was " + have + ")").apply();
                    runOnUiThread(() -> web.evaluateJavascript("window.__uiReady&&window.__uiReady(" + v + ")", null));
                } catch (Throwable e) { prefs.edit().putString("uiCheck", "error " + e).apply(); }
            }).start();
        }

        /** 이 폰에서 받을 알림 종류 (mail,due,stock). 비우면 알림을 끈다. */
        @JavascriptInterface
        public void setAlerts(String json) {
            String kinds = "";
            try {
                org.json.JSONArray a = new JSONObject(json).optJSONArray("kinds");
                StringBuilder b = new StringBuilder();
                for (int i = 0; a != null && i < a.length(); i++) {
                    String k = a.optString(i);
                    if (!k.matches("mail|due|stock")) continue;
                    if (b.length() > 0) b.append(',');
                    b.append(k);
                }
                kinds = b.toString();
            } catch (Exception ignored) { }
            String pin = "";
            try { pin = new JSONObject(json).optString("pin", ""); } catch (Exception ignored) { }
            if (!pin.matches("\\d{4,8}")) pin = "";
            prefs.edit().putString("pin", pin).apply();
            String before = prefs.getString("alertKinds", "");
            prefs.edit().putString("alertKinds", kinds).apply();
            final boolean on = !kinds.isEmpty();
            if (kinds.contains("mail") && !before.contains("mail")) prefs.edit().putBoolean("seeded", false).apply();
            prefs.edit().putLong("setAlertsAt", System.currentTimeMillis()).apply();
            try { AlertJob.schedule(MainActivity.this, on); } catch (Exception e) { prefs.edit().putString("alertErr", "15분 예약 실패: " + e).apply(); }
            try { if (on) AlertService.start(MainActivity.this); else AlertService.stop(MainActivity.this); } catch (Exception e) { prefs.edit().putString("alertErr", "알림 서비스 실패: " + e).apply(); }
            if (on && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, PERM + 1));
            }
            if (on) new Thread(() -> { try { AlertJob.check(MainActivity.this); } catch (Exception e) { prefs.edit().putString("alertErr", String.valueOf(e)).apply(); } }).start();
        }

        /** 21판: 이 폰 알림 상태 (권한·마지막 확인·오류) */
        @JavascriptInterface
        public String alertState() {
            try {
                JSONObject o = new JSONObject();
                boolean perm = Build.VERSION.SDK_INT < 33 || checkSelfPermission("android.permission.POST_NOTIFICATIONS") == android.content.pm.PackageManager.PERMISSION_GRANTED;
                android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                o.put("perm", perm && (nm == null || nm.areNotificationsEnabled()));
                o.put("kinds", prefs.getString("alertKinds", ""));
                o.put("pollAt", prefs.getLong("alertPollAt", 0));
                o.put("err", prefs.getString("alertErr", ""));
                o.put("hasPin", !prefs.getString("pin", "").isEmpty());
                o.put("hasUrl", !urlFrom(MainActivity.this).isEmpty());
                o.put("tryAt", prefs.getLong("alertTryAt", 0));
                o.put("svcAt", prefs.getLong("svcAt", 0));
                o.put("setAt", prefs.getLong("setAlertsAt", 0));
                o.put("uiCheck", prefs.getString("uiCheck", ""));
                o.put("uiTryAt", prefs.getLong("uiTryAt", 0));
                o.put("uiHave", versionOf(bestUi()));
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
                o.put("battery", pm == null || pm.isIgnoringBatteryOptimizations(getPackageName()));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        /** 21판: 이 폰에 바로 시험 알림 한 개 (권한이 없으면 먼저 묻는다) */
        @JavascriptInterface
        public void testNotify() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, PERM + 1));
                return;
            }
            AlertJob.notify(MainActivity.this, "local-test-" + System.currentTimeMillis(), "ismade 시험 알림", "이 알림이 보이면 폰 알림이 잘 와요");
        }
        /** 21판: 알림 설정 화면 열기 (권한을 거절했을 때) */
        @JavascriptInterface
        public void openNotifSettings() {
            runOnUiThread(() -> { try {
                Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                startActivity(i);
            } catch (Exception ignored) { } });
        }
        /** 21판: 배터리 절약이 알림 확인을 멈추지 않게 예외 요청 */
        @JavascriptInterface
        public void askBattery() {
            runOnUiThread(() -> { try {
                startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
            } catch (Exception ignored) { } });
        }
        /** 23판부터: 설치된 앱 판 번호 (화면이 새 설치파일 안내를 띄울지 정한다) */
        /** 23판: 새 설치파일을 앱 안에서 받아 설치 화면까지 (진행은 window.__apkProg) */
        @JavascriptInterface
        public void installApk(String url) { if (updater != null) updater.start(url); }
        @JavascriptInterface
        public int appVersion() { return BuildConfig.VERSION_CODE; }
        @JavascriptInterface
        public boolean insetsOk() { return true; } // 화면이 상태바 여백을 따로 안 넣게 알려 준다
        /** 26판: 상태바·아래 버튼 줄 높이(화면 px) "위,아래". 이게 있으면 화면이 그만큼 비켜 놓는다 */
        @JavascriptInterface
        public String insets() { return insetT + "," + insetB; }
        @JavascriptInterface
        public void reloadUi() { runOnUiThread(MainActivity.this::loadUi); }

        @JavascriptInterface
        public void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("현장 입력", text));
        }

        @JavascriptInterface
        public void share(String name, String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_SUBJECT, name);
                i.putExtra(Intent.EXTRA_TEXT, text);
                try { startActivity(Intent.createChooser(i, name)); } catch (Exception ignored) { }
            });
        }
    }

    /** Apps Script 웹 앱 호출. POST 뒤 주소 이동(302)은 GET으로 따라간다. */
    static String http(String url, String postBody) throws Exception {
        String method = postBody != null ? "POST" : "GET";
        for (int hop = 0; hop < 6; hop++) {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestMethod(method);
            if ("POST".equals(method)) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "text/plain; charset=utf-8");
                try (OutputStream o = c.getOutputStream()) {
                    o.write(postBody.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null || !loc.startsWith("https://")) throw new Exception("redirect");
                url = loc;
                method = "GET";
                continue;
            }
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            if (in != null) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                in.close();
            }
            c.disconnect();
            if (code >= 400) throw new Exception("http " + code);
            return b.toString("UTF-8");
        }
        throw new Exception("redirect");
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
