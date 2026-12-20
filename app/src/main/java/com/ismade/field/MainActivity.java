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
import android.webkit.JavascriptInterface;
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
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "Native");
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
        setContentView(web);
        loadUi();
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

    String scriptUrl() {
        String u = prefs.getString("url", "");
        return u.isEmpty() ? DEFAULT_URL : u;
    }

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
                    text = http(u, "POST".equals(method) ? body : null);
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
                    JSONObject j = new JSONObject(http(u + (u.contains("?") ? "&" : "?") + "ui=1", null));
                    String html = j.optString("html", "");
                    int v = versionOf(html);
                    if (v <= versionOf(bestUi()) || html.length() > 3_000_000 || !html.contains("</html>")) return;
                    try (FileOutputStream o = new FileOutputStream(cacheFile())) { o.write(html.getBytes(StandardCharsets.UTF_8)); }
                    runOnUiThread(() -> web.evaluateJavascript("window.__uiReady&&window.__uiReady(" + v + ")", null));
                } catch (Exception ignored) { }
            }).start();
        }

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
