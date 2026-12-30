package app.ledger.fitness

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Reminders, the workout outside Ledger, and what the pages say for the widgets. The pages work out what to say and when, and leave it here.
 * Only the next reminder is ever set with the phone, and each one sets the one after it.
 */
object Alerts {
    private const val REST = 1
    private const val WORK = 4
    private const val NOTE = 2
    private const val DAY = 8
    private fun store(c: Context) = c.getSharedPreferences("alerts", Context.MODE_PRIVATE)
    private fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)

    fun channels(c: Context) = manager(c).createNotificationChannels(listOf(
        NotificationChannel("remind", "Reminders", NotificationManager.IMPORTANCE_DEFAULT),
        NotificationChannel("track", "Recording a run or ride", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
        // Silent, but not marked as low, as many phones leave those off the lock screen.
        NotificationChannel("workout", "Workout timer", NotificationManager.IMPORTANCE_DEFAULT).apply { setSound(null, null); enableVibration(false); setShowBadge(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC },
        NotificationChannel("day", "Today on your lock screen", NotificationManager.IMPORTANCE_DEFAULT).apply { setSound(null, null); enableVibration(false); setShowBadge(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC },
        NotificationChannel("restend", "Rest is over", NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(true); vibrationPattern = longArrayOf(0, 300, 150, 300); setShowBadge(false) },
    )).also { manager(c).deleteNotificationChannel("rest") }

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

    /** The workout or timer that is open, as the pages last described it. Kept, so the alarm at the end of a rest can say what is next even if they have gone. */
    fun work(c: Context, json: String) { store(c).edit().run { if (json.isEmpty()) remove("work") else putString("work", json) }.apply(); Widgets.redraw(c, "live"); Widgets.redraw(c, "next") }
    /** The pages have something new to say while they are out of sight. If a countdown has just reached nought they may notice before the alarm does, and it should still be announced. */
    fun heard(c: Context, json: String) {
        val was = current(c); val now = System.currentTimeMillis(); val end = maxOf(was?.optLong("rest") ?: 0, was?.optLong("hold") ?: 0); work(c, json); training(c)
        // A workout that is closed has nothing left to announce, but a timer is closed because it ran out.
        if (end in 1..now && (json.isNotEmpty() || was!!.optString("kind") == "heat")) over(c, was!!.optLong("hold") > 0, was, current(c))
    }
    fun current(c: Context): JSONObject? = store(c).getString("work", null)?.let { runCatching { JSONObject(it) }.getOrNull() }?.takeIf { System.currentTimeMillis() - it.optLong("start") < 8 * 3_600_000L }

    /** The workout outside Ledger: the clock or the rest countdown, the set that is next, and buttons for both. The phone moves the seconds by itself. */
    fun training(c: Context, note: String = "") {
        val w = current(c) ?: return off(c); val x = Turn(w)
        // Folded up there is room for two short lines, so they are the exercise and the set. How far along it is shows when opened.
        val say = note.ifEmpty { x.say }
        val b = NotificationCompat.Builder(c, "workout").setContentTitle(x.title).setContentText(say).setStyle(NotificationCompat.BigTextStyle().bigText(if (x.sum.isEmpty()) say else "$say\n${x.sum}"))
            .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setCategory(NotificationCompat.CATEGORY_WORKOUT).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setPriority(NotificationCompat.PRIORITY_DEFAULT).setTimeoutAfter(4 * 3_600_000L)
            .setContentIntent(open(c, page(w), WORK)).addExtras(Bundle().apply { putBoolean("android.requestPromotedOngoing", true) })
        when { x.until > 0 -> b.setWhen(x.until).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true); x.held -> b.setShowWhen(false); else -> b.setWhen(x.start).setShowWhen(true).setUsesChronometer(true) }
        if (note.isEmpty()) x.acts.forEach { (what, t) -> b.addAction(0, t, tap(c, what)) }
        show(c, WORK, null, b); manager(c).cancel(DAY)
        if (x.until > 0) set(c, x.until, alarm(c, "rest", REST)) else c.getSystemService(AlarmManager::class.java).cancel(alarm(c, "rest", REST))
    }
    private fun page(w: JSONObject) = w.optString("to").takeIf { Glimpse.ROUTE.matches(it) } ?: "workout"
    fun tap(c: Context, what: String): PendingIntent = PendingIntent.getBroadcast(c, 5, Intent(c, AlertReceiver::class.java).setAction("work.$what").addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    /** The rest, or one part of a timer, has run out while Ledger was out of sight. A timer goes on to its next part. */
    fun restOver(c: Context) {
        val w = current(c) ?: return; val was = JSONObject(w.toString()); val then = w.optJSONArray("then"); val more = then?.optJSONObject(0)
        if (more != null) { for (k in more.keys()) w.put(k, more.get(k)); w.put("then", JSONArray((1 until then.length()).map { then.get(it) })); work(c, w.toString()) }
        else if (w.optString("kind") == "heat") work(c, "") else work(c, w.put("rest", 0).put("hold", 0).toString())
        training(c); over(c, was.optLong("hold") > 0, was, current(c))
    }
    private fun over(c: Context, held: Boolean, was: JSONObject, w: JSONObject?) {
        val what = was.optString("what"); val name = if (!held) "Rest is over" else if (w?.optString("kind") == "heat") w.optString("what").let { if (it == "Time out") "Round done" else "Back in" } else "Time"
        val say = if (!held) "${w?.optString("t")}. ${w?.optString("s")}" else if (w?.optString("kind") == "heat") w.optString("say") else "$what is done"
        show(c, REST, null, NotificationCompat.Builder(c, "restend").setContentTitle(name).setContentText(say).setCategory(NotificationCompat.CATEGORY_ALARM).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setAutoCancel(true).setTimeoutAfter(20_000).setContentIntent(open(c, page(was), REST)))
    }
    /** Ledger is on the screen again, or the workout has ended. */
    fun off(c: Context) { c.getSystemService(AlarmManager::class.java).cancel(alarm(c, "rest", REST)); manager(c).cancel(REST); manager(c).cancel(WORK); today(c) }

    /** A button on the workout notification, its widget or the locked screen. The pages do the logging, so they are asked first; the rest itself can be changed here and now. `quiet` is for when Ledger is on the screen, where a notification would be one too many. */
    fun pressed(c: Context, what: String, quiet: Boolean = false) {
        val w = current(c) ?: return off(c)
        when (what) { "skip" -> { Store.tap(c, Taps.rest(0)); work(c, w.put("rest", 0).toString()) }; "more" -> { Store.tap(c, Taps.rest(30)); work(c, w.put("rest", w.optLong("rest") + 30_000).put("total", w.optLong("total") + 30).toString()) }; "set" -> Store.tap(c, Taps.set()); else -> return }
        manager(c).cancel(REST); val pages = Widgets.heard
        if (!quiet) training(c, if (what == "set" && pages == null) "Set noted. Open Ledger for the next one" else ""); pages?.invoke()
    }

    /** The day in a line or two on the lock screen, for those who asked for it. It makes room for a workout, and stays away for the day once it is swiped off. */
    fun today(c: Context) {
        val g = Store.glimpse(c); val day = g.today.toString()
        if (g.lock.isEmpty() || current(c) != null || store(c).getString("dayGone", "") == day) return manager(c).cancel(DAY)
        val l = g.lines; val head = l.firstOrNull { it.first.isEmpty() }?.second ?: "Today"; val rest = l.filter { it.first.isNotEmpty() }
        val b = NotificationCompat.Builder(c, "day").setContentTitle(head).setContentText(rest.joinToString(", ") { it.second }.ifEmpty { "Nothing logged yet" }).setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setShowWhen(false)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setPriority(NotificationCompat.PRIORITY_DEFAULT).setContentIntent(open(c, "today", DAY)).setDeleteIntent(alarm(c, "day.gone", DAY))
        if (rest.size > 1) b.setStyle(NotificationCompat.BigTextStyle().bigText(rest.joinToString("\n") { "${it.first}: ${it.second}" }))
        if ("water" in g.lock) b.addAction(0, "+ ${g.glass} ml water", Widgets.tap(c, "water/${g.glass}"))
        show(c, DAY, null, b)
    }
    fun gone(c: Context) = store(c).edit().putString("dayGone", Store.glimpse(c).today.toString()).apply()

    fun glance(c: Context, json: String) { Store.said(c, json); Widgets.redraw(c); Watch.send(c) }
}

class AlertReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        Alerts.channels(c)
        val a = i.action.orEmpty()
        // The pages answer in a moment, so stay up until they have.
        if (a.startsWith("work.")) { Alerts.pressed(c, a.removePrefix("work.")); val p = goAsync(); Handler(Looper.getMainLooper()).postDelayed({ p.finish() }, 3000); return }
        when (i.action) { "remind" -> Alerts.due(c); "rest" -> Alerts.restOver(c); "day.gone" -> Alerts.gone(c); Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> { Alerts.next(c); Widgets.redraw(c) } }
    }
}
