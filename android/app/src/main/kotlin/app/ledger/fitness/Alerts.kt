package app.ledger.fitness

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import java.time.LocalDate
import org.json.JSONArray

/**
 * Reminders, the rest countdown and the widget. The pages work out what to say and when, and leave it here.
 * Only the next reminder is ever set with the phone, and each one sets the one after it.
 */
object Alerts {
    private const val REST = 1
    private const val NOTE = 2
    private fun store(c: Context) = c.getSharedPreferences("alerts", Context.MODE_PRIVATE)
    private fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)

    fun channels(c: Context) = manager(c).createNotificationChannels(listOf(
        NotificationChannel("remind", "Reminders", NotificationManager.IMPORTANCE_DEFAULT),
        NotificationChannel("track", "Recording a run or ride", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
        NotificationChannel("rest", "Rest countdown", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
        NotificationChannel("restend", "Rest is over", NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(true); vibrationPattern = longArrayOf(0, 300, 150, 300); setShowBadge(false) },
    ))

    private fun open(c: Context, to: String, code: Int) = PendingIntent.getActivity(c, code, Intent(c, MainActivity::class.java).putExtra("to", to).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    private fun alarm(c: Context, what: String, code: Int) = PendingIntent.getBroadcast(c, code, Intent(c, AlertReceiver::class.java).setAction(what), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    private fun set(c: Context, at: Long, p: PendingIntent) {
        val m = c.getSystemService(AlarmManager::class.java)
        if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p) else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
    }
    private fun show(c: Context, id: Int, tag: String?, b: NotificationCompat.Builder) {
        if (manager(c).areNotificationsEnabled()) manager(c).notify(tag, id, b.setSmallIcon(R.drawable.ic_note).setColor(c.getColor(R.color.gold)).build())
    }

    /** Keeps the list and sets the first one that is still to come. */
    fun remind(c: Context, list: String) { store(c).edit().putString("list", list).apply(); next(c) }
    fun next(c: Context) {
        val l = runCatching { JSONArray(store(c).getString("list", "[]")) }.getOrDefault(JSONArray()); val now = System.currentTimeMillis()
        val at = (0 until l.length()).map { l.getJSONObject(it).getLong("at") }.filter { it > now }.minOrNull()
        val p = alarm(c, "remind", NOTE)
        if (at == null) c.getSystemService(AlarmManager::class.java).cancel(p) else set(c, at, p)
    }
    /** Shows whatever came due in the last half hour. Anything older, after the phone was off, is let go. */
    fun due(c: Context) {
        val l = runCatching { JSONArray(store(c).getString("list", "[]")) }.getOrDefault(JSONArray()); val now = System.currentTimeMillis(); val last = store(c).getLong("shown", 0)
        for (i in 0 until l.length()) { val r = l.getJSONObject(i); val at = r.getLong("at"); if (at > now || at <= last || at < now - 30 * 60_000) continue
            show(c, NOTE, r.getString("id"), NotificationCompat.Builder(c, "remind").setContentTitle(r.getString("title")).setContentText(r.getString("body")).setStyle(NotificationCompat.BigTextStyle().bigText(r.getString("body"))).setAutoCancel(true).setContentIntent(open(c, r.getString("to"), r.getString("id").hashCode()))) }
        store(c).edit().putLong("shown", now).apply(); next(c)
    }

    /** The countdown while Ledger is in the background. The phone draws the seconds itself. */
    fun rest(c: Context, end: Long) {
        if (end <= System.currentTimeMillis() + 1000) return
        show(c, REST, null, NotificationCompat.Builder(c, "rest").setContentTitle("Resting").setContentText("Next set when this reaches zero").setWhen(end).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true).setOngoing(true).setSilent(true).setContentIntent(open(c, "workout", REST)))
        set(c, end, alarm(c, "rest", REST))
    }
    fun restOver(c: Context) { manager(c).cancel(REST); show(c, REST, null, NotificationCompat.Builder(c, "restend").setContentTitle("Rest is over").setContentText("Time for your next set").setCategory(NotificationCompat.CATEGORY_ALARM).setAutoCancel(true).setTimeoutAfter(120_000).setContentIntent(open(c, "workout", REST))) }
    fun restOff(c: Context) { c.getSystemService(AlarmManager::class.java).cancel(alarm(c, "rest", REST)); manager(c).cancel(REST) }

    fun glance(c: Context, days: String) { store(c).edit().putString("glance", days).apply(); val m = AppWidgetManager.getInstance(c); draw(c, m, m.getAppWidgetIds(ComponentName(c, Glance::class.java))) }
    fun draw(c: Context, m: AppWidgetManager, ids: IntArray) {
        if (ids.isEmpty()) return
        val l = runCatching { JSONArray(store(c).getString("glance", "[]")) }.getOrDefault(JSONArray()); val today = LocalDate.now().toString()
        val d = (0 until l.length()).map { l.getJSONObject(it) }.firstOrNull { it.getString("date") == today }
        val v = RemoteViews(c.packageName, R.layout.glance)
        v.setTextViewText(R.id.top, d?.getString("top") ?: "Ledger"); v.setTextViewText(R.id.big, d?.getString("big") ?: "Open to see today"); v.setTextViewText(R.id.sub, d?.getString("sub") ?: "")
        v.setOnClickPendingIntent(R.id.all, open(c, "today", 9)); ids.forEach { m.updateAppWidget(it, v) }
    }
}

class AlertReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        Alerts.channels(c)
        when (i.action) { "remind" -> Alerts.due(c); "rest" -> Alerts.restOver(c); Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> Alerts.next(c) }
    }
}

class Glance : AppWidgetProvider() { override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Alerts.draw(c, m, ids) }
