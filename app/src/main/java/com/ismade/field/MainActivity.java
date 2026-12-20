package com.ismade.field;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/**
 * 아이에스메이드 현장 입력 앱.
 * Claude에 만든 현장 입력 페이지를 앱 화면 안에 띄운다.
 * 기록은 그 페이지의 저장소에 그대로 쌓인다.
 */
public class MainActivity extends Activity {

    static final String HOME = "https://claude.ai/artifact/H5P3EaDKGnwihDPAmD2HWi";

    WebView web;
    ProgressBar bar;
    LinearLayout errorBox;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#E9EAEC"));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (inApp(u)) return false;
                openOutside(u);
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String url, Bitmap icon) {
                bar.setVisibility(View.VISIBLE);
                errorBox.setVisibility(View.GONE);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                bar.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    bar.setVisibility(View.GONE);
                    errorBox.setVisibility(View.VISIBLE);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView v, int p) {
                bar.setProgress(p);
            }
        });
        web.setDownloadListener((url, ua, cd, mime, len) -> {
            if (url != null && url.startsWith("https://")) openOutside(Uri.parse(url));
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.getProgressDrawable().setTint(Color.parseColor("#FF4F00"));
        root.addView(bar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(4), Gravity.TOP));

        errorBox = new LinearLayout(this);
        errorBox.setOrientation(LinearLayout.VERTICAL);
        errorBox.setGravity(Gravity.CENTER);
        errorBox.setBackgroundColor(Color.parseColor("#E9EAEC"));
        errorBox.setPadding(dp(32), dp(32), dp(32), dp(32));
        TextView msg = new TextView(this);
        msg.setText("인터넷에 연결되지 않았어요.\n연결을 확인하고 다시 눌러 주세요.");
        msg.setTextSize(18);
        msg.setTextColor(Color.parseColor("#111214"));
        msg.setGravity(Gravity.CENTER);
        errorBox.addView(msg);
        Button retry = new Button(this);
        retry.setText("다시 불러오기");
        retry.setTextSize(18);
        retry.setOnClickListener(v -> web.reload());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(56));
        lp.topMargin = dp(20);
        errorBox.addView(retry, lp);
        errorBox.setVisibility(View.GONE);
        root.addView(errorBox, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);

        Uri link = linkFrom(getIntent());
        if (link != null) web.loadUrl(link.toString());
        else if (saved != null) web.restoreState(saved);
        else web.loadUrl(HOME);
    }

    /** 메일의 Claude 로그인 링크를 이 앱으로 열었을 때 그 주소. */
    static Uri linkFrom(Intent i) {
        if (i == null || !Intent.ACTION_VIEW.equals(i.getAction())) return null;
        Uri u = i.getData();
        return u != null && inApp(u) ? u : null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        Uri link = linkFrom(i);
        if (link != null) web.loadUrl(link.toString());
    }

    /** claude.ai와 그 페이지가 쓰는 주소는 앱 안에서, 나머지는 브라우저로 연다. */
    static boolean inApp(Uri u) {
        if (!"https".equals(u.getScheme())) return false;
        String h = u.getHost();
        if (h == null) return false;
        return h.equals("claude.ai") || h.endsWith(".claude.ai")
                || h.endsWith(".anthropic.com") || h.equals("anthropic.com")
                || h.endsWith(".claudeusercontent.com") || h.endsWith(".claude.site");
    }

    void openOutside(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception ignored) {
        }
    }

    int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
