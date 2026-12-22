package com.ismade.field;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;

/**
 * 15분마다 저장 스크립트에 알림 거리를 묻고, 처음 보는 것만 폰 알림으로 띄운다.
 * (새 발주 메일, 납기 전날·당일, 생산·자재 부족) — 따로 서버 준비 없이 동작한다.
 */
public class AlertJob extends JobService {
    static final int JOB_ID = 7001;
    static final String CHANNEL = "field-alerts";

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try { check(getApplicationContext()); } catch (Exception e) { getSharedPreferences("field", MODE_PRIVATE).edit().putString("alertErr", String.valueOf(e)).apply(); }
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return true; }

    static void schedule(Context c, boolean on) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        if (!on) { js.cancel(JOB_ID); return; }
        JobInfo info = new JobInfo.Builder(JOB_ID, new ComponentName(c, AlertJob.class))
                .setPeriodic(15 * 60 * 1000L)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build();
        js.schedule(info);
    }

    /** 알림 확인 한 번. 앱을 열 때도 부른다. */
    static void check(Context c) throws Exception {
        SharedPreferences p = c.getSharedPreferences("field", Context.MODE_PRIVATE);
        p.edit().putLong("alertTryAt", System.currentTimeMillis()).apply();
        String kinds = p.getString("alertKinds", "");
        if (kinds.isEmpty()) { p.edit().putString("alertErr", "켜 둔 알림이 없어요").apply(); return; }
        String url = MainActivity.urlFrom(c);
        if (url.isEmpty()) { p.edit().putString("alertErr", "저장 주소가 없어요").apply(); return; }
        String pin = p.getString("pin", "");
        if (pin.isEmpty()) { p.edit().putString("alertErr", "앱에 번호가 아직 안 들어갔어요").apply(); return; }
        String q = url + (url.contains("?") ? "&" : "?") + "alerts=1&kinds=" + URLEncoder.encode(kinds, "UTF-8") + "&pin=" + URLEncoder.encode(pin, "UTF-8");
        JSONObject j;
        try { j = new JSONObject(MainActivity.http(q, null)); }
        catch (Exception e) { p.edit().putString("alertErr", "확인 실패: " + e.getMessage()).apply(); throw e; }
        if (!j.optBoolean("ok", true)) { p.edit().putString("alertErr", "서버: " + j.optString("error")).apply(); return; }
        p.edit().putLong("alertPollAt", System.currentTimeMillis()).remove("alertErr").apply();
        JSONArray a = j.optJSONArray("alerts");
        if (a == null) return;
        LinkedHashSet<String> seen = new LinkedHashSet<>(Arrays.asList(p.getString("seen", "").split("\n")));
        boolean seeded = p.getBoolean("seeded", false);
        List<JSONObject> fresh = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            String id = o.optString("id");
            if (id.isEmpty() || seen.contains(id) || o.optBoolean("silent")) continue;
            seen.add(id);
            // 처음 켰을 때 이미 와 있던 발주 메일은 한꺼번에 울리지 않는다
            if (!seeded && "mail".equals(o.optString("kind"))) continue;
            fresh.add(o);
        }
        List<String> keep = new ArrayList<>(seen);
        if (keep.size() > 400) keep = keep.subList(keep.size() - 400, keep.size());
        p.edit().putString("seen", android.text.TextUtils.join("\n", keep)).putBoolean("seeded", true).apply();
        for (JSONObject o : fresh) notify(c, o.optString("id"), o.optString("title"), o.optString("body"));
    }

    static void notify(Context c, String id, String title, String body) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "현장 알림", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("발주 메일, 납기, 생산·자재 부족");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notify)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        try { nm.notify(id.hashCode(), b.build()); } catch (SecurityException ignored) { }
    }
}
