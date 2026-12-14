package app.kynthai.health;

import static org.junit.Assert.*;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Offline emulator only. No Activity, signed-in account or remote delivery. */
@RunWith(AndroidJUnit4.class)
public class ReminderChannelTest {
  @Test public void followUpAndDoseHaveSeparateChannels() {
    Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
    NotificationManager manager = ctx.getSystemService(NotificationManager.class);
    assertTrue(Build.VERSION.SDK_INT >= 26);
    assertNotNull(manager);
    assertTrue(manager.areNotificationsEnabled());
    MainActivity.ensureFcmNotificationChannel(ctx);
    MainActivity.ensureFcmNotificationChannel(ctx);
    NotificationChannel dose = manager.getNotificationChannel("kynthai_dose_alarm");
    NotificationChannel follow = manager.getNotificationChannel("kynthai_pending_review");
    assertNotNull(dose);
    assertNotNull(follow);
    assertEquals(NotificationManager.IMPORTANCE_HIGH, dose.getImportance());
    assertEquals(NotificationManager.IMPORTANCE_DEFAULT, follow.getImportance());
    assertNotNull(dose.getSound());
    assertTrue(dose.shouldVibrate());
    int id = 801;
    try {
      Notification note = new Notification.Builder(ctx, follow.getId())
          .setContentTitle("Offline notification check")
          .setSmallIcon(android.R.drawable.ic_dialog_info)
          .setContentText("Synthetic test only").build();
      manager.notify(id, note);
      for (int i = 0; i < 50; i++) {
        for (StatusBarNotification active : manager.getActiveNotifications()) {
          if (active.getId() != id) continue;
          assertEquals(follow.getId(), active.getNotification().getChannelId());
          assertNull(active.getNotification().fullScreenIntent);
          assertTrue(active.getNotification().actions == null || active.getNotification().actions.length == 0);
          return;
        }
        android.os.SystemClock.sleep(100);
      }
      fail("Android did not post the offline fixture");
    } finally {
      manager.cancel(id);
    }
  }
}
