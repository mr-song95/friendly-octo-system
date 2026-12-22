package com.ismade.field;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 23판: 앱 안에서 새 설치파일 받기 → 설치 화면까지 한 번에.
 * 진행 상황은 화면의 window.__apkProg({step, pct, eta, msg})로 알려 준다.
 * '출처를 알 수 없는 앱' 허용이 필요하면 그 설정 화면을 바로 열고, 돌아오면 이어서 한다.
 */
class Updater {
    static final String ACT = "com.ismade.field.INSTALL_DONE";
    final Activity a; final WebView web;
    String pendingUrl = null; boolean busy = false; boolean registered = false;

    Updater(Activity a, WebView web) { this.a = a; this.web = web; }

    void say(String step, int pct, int eta, String msg) {
        try {
            JSONObject o = new JSONObject();
            o.put("step", step); o.put("pct", pct); o.put("eta", eta); o.put("msg", msg == null ? "" : msg);
            final String js = "window.__apkProg&&window.__apkProg(" + o + ")";
            a.runOnUiThread(() -> web.evaluateJavascript(js, null));
        } catch (Exception ignored) { }
    }

    boolean canInstall() { return Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls(); }

    void start(String url) {
        if (url == null || !url.startsWith("https://")) { say("fail", 0, 0, "설치파일 주소가 이상해요"); return; }
        if (busy) return;
        if (!canInstall()) {
            pendingUrl = url;
            say("perm", 0, 0, "설치 허용 화면에서 '이 출처 허용'을 켜고 뒤로 돌아오면 이어서 해요");
            try { a.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()))); }
            catch (Exception e) { say("fail", 0, 0, "설치 허용 화면을 못 열었어요: " + e.getMessage()); }
            return;
        }
        busy = true;
        new Thread(() -> { try { run(url); } catch (Exception e) { say("fail", 0, 0, "받기 실패: " + e.getMessage()); } finally { busy = false; } }).start();
    }

    /** 앱으로 돌아왔을 때: 허용을 켰으면 이어서 */
    void resume() {
        if (pendingUrl == null) return;
        if (canInstall()) { String u = pendingUrl; pendingUrl = null; start(u); }
        else say("perm", 0, 0, "아직 설치 허용이 꺼져 있어요. 업데이트를 다시 누르면 허용 화면이 다시 열려요");
    }

    void run(String url) throws Exception {
        say("down", 0, 0, "설치파일 받는 중");
        HttpURLConnection c = null;
        for (int hop = 0; hop < 8; hop++) {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(false); c.setConnectTimeout(15000); c.setReadTimeout(30000);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) { String loc = c.getHeaderField("Location"); c.disconnect(); if (loc == null || !loc.startsWith("https://")) throw new Exception("이상한 주소로 넘어감"); url = loc; continue; }
            if (code != 200) throw new Exception("서버 응답 " + code);
            break;
        }
        long total = c.getContentLengthLong();
        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(a.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int sid = pi.createSession(sp);
        PackageInstaller.Session s = pi.openSession(sid);
        long t0 = System.currentTimeMillis(), done = 0, last = 0;
        try (InputStream in = c.getInputStream(); OutputStream out = s.openWrite("app.apk", 0, total > 0 ? total : -1)) {
            byte[] buf = new byte[32768]; int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n); done += n;
                long now = System.currentTimeMillis();
                if (now - last > 250) {
                    last = now; int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    double sec = (now - t0) / 1000.0; int eta = total > 0 && done > 0 ? (int) Math.ceil(sec * (total - done) / done) : 0;
                    say("down", pct, eta, "설치파일 받는 중");
                }
            }
            s.fsync(out);
        }
        say("install", 100, 0, "설치 화면을 여는 중");
        if (!registered) {
            IntentFilter f = new IntentFilter(ACT);
            BroadcastReceiver r = new BroadcastReceiver() {
                @Override public void onReceive(Context ctx, Intent i) {
                    int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
                    if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                        Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                        if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); try { a.startActivity(confirm); } catch (Exception ignored) { } }
                        say("confirm", 100, 0, "뜬 창에서 '업데이트'를 눌러 주세요");
                    } else if (st == PackageInstaller.STATUS_SUCCESS) {
                        say("ok", 100, 0, "설치 끝. 앱이 새로 열려요");
                    } else {
                        say("fail", 0, 0, "설치 안 됨: " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                    }
                }
            };
            if (Build.VERSION.SDK_INT >= 33) a.getApplicationContext().registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED);
            else a.getApplicationContext().registerReceiver(r, f);
            registered = true;
        }
        Intent cb = new Intent(ACT).setPackage(a.getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        PendingIntent p = PendingIntent.getBroadcast(a, sid, cb, flags);
        s.commit(p.getIntentSender());
        s.close();
    }
}
