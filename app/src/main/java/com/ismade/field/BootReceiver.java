package com.ismade.field;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 폰을 껐다 켜도 알림 확인이 다시 돌게 한다 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? "" : String.valueOf(i.getAction());
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            AlertService.start(c);
            AlertJob.schedule(c, !c.getSharedPreferences("field", Context.MODE_PRIVATE).getString("alertKinds", "").isEmpty());
        }
    }
}
