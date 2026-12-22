package com.ismade.field;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;

/**
 * 앱을 닫아도 1분마다 저장 스크립트에 새 알림을 묻는다 (안드로이드 '포그라운드 서비스').
 * 안드로이드 규칙상 알림창에 '알림 기다리는 중' 한 줄이 조용히 떠 있어야 한다.
 */
public class AlertService extends Service {
    static final String CH_WAIT = "field-wait";
    static final int NOTE_ID = 7002;
    static final long EVERY = 60 * 1000L;
    HandlerThread th; Handler h; Notification note;

    static void start(Context c) {
        SharedPreferences p = c.getSharedPreferences("field", Context.MODE_PRIVATE);
        if (p.getString("alertKinds", "").isEmpty()) { stop(c); return; }
        Intent i = new Intent(c, AlertService.class);
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); } catch (Exception e) {
            p.edit().putString("alertErr", "서비스 시작 실패: " + e).apply();
        }
    }
    static void stop(Context c) { try { c.stopService(new Intent(c, AlertService.class)); } catch (Exception ignored) { } }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CH_WAIT) == null) {
            NotificationChannel ch = new NotificationChannel(CH_WAIT, "알림 기다리는 중", NotificationManager.IMPORTANCE_MIN);
            ch.setDescription("앱을 닫아도 새 알림을 받으려고 켜 두는 조용한 표시");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH_WAIT) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_notify).setContentTitle("ismade 알림 켜짐").setContentText("새 기록·확인 필요를 1분 안에 알려 드려요").setOngoing(true).setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_MIN);
        note = b.build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(NOTE_ID, note);
        } catch (Exception e) {
            getSharedPreferences("field", MODE_PRIVATE).edit().putString("alertErr", "알림 서비스 못 켬: " + e).apply();
            stopSelf(); return;
        }
        getSharedPreferences("field", MODE_PRIVATE).edit().putLong("svcAt", System.currentTimeMillis()).apply();
        th = new HandlerThread("alerts"); th.start(); h = new Handler(th.getLooper());
        h.post(tick);
    }

    final Runnable tick = new Runnable() {
        @Override public void run() {
            SharedPreferences p = getSharedPreferences("field", MODE_PRIVATE);
            if (p.getString("alertKinds", "").isEmpty()) { stopSelf(); return; }
            try { AlertJob.check(getApplicationContext()); } catch (Exception e) { p.edit().putString("alertErr", String.valueOf(e)).apply(); }
            if (h != null) h.postDelayed(this, EVERY);
        }
    };

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        // 이미 켜져 있을 때 또 불려도 앞쪽 표시를 다시 걸어 둔다 (안드로이드가 5초 안에 요구)
        try { if (note != null) { if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(NOTE_ID, note); } } catch (Exception ignored) { }
        return START_STICKY;
    }
    @Override public void onDestroy() { if (h != null) h.removeCallbacksAndMessages(null); if (th != null) th.quitSafely(); h = null; super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
