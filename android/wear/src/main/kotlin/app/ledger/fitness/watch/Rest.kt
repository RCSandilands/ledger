package app.ledger.fitness.watch

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock

/** The rest countdown. The watch wakes itself for the end of it, so the screen may go dark meanwhile. */
object Rest {
    private const val NOTE = 13
    private fun p(c: Context) = c.getSharedPreferences("rest", Context.MODE_PRIVATE)
    private fun alarm(c: Context) = PendingIntent.getBroadcast(c, 1, Intent(c, RestOver::class.java).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    /** What to do on the screen when it is over. */
    @Volatile var over: (() -> Unit)? = null
    /** Seconds left and the length. An end that is too far off was set before a restart. */
    fun left(c: Context): Pair<Double, Int>? { val all = p(c).getInt("all", 0); val ms = p(c).getLong("end", 0) - SystemClock.elapsedRealtime(); return if (all > 0 && ms > 0 && ms <= all * 1000L) ms / 1000.0 to all else null }
    /** Whether it is the phone's rest that is being counted, not one started here. */
    fun live(c: Context) = p(c).getBoolean("live", false)
    /** What comes after it, if anything does. */
    fun title(c: Context) = p(c).getString("title", "").orEmpty()
    fun start(c: Context, secs: Int, live: Boolean = false, title: String = "") = set(c, SystemClock.elapsedRealtime() + secs * 1000L, secs, live, title)
    /** Longer, or shorter with a number below nought. It ends if nothing is left. */
    fun add(c: Context, by: Int) { val (s, all) = left(c) ?: return; if (s + by < 1) return stop(c); val end = p(c).getLong("end", 0) + by * 1000L; set(c, end, maxOf(all + by, kotlin.math.ceil(s + by).toInt()), live(c), title(c)) }
    private fun set(c: Context, end: Long, all: Int, live: Boolean, title: String) {
        p(c).edit().putLong("end", end).putInt("all", all).putBoolean("live", live).putString("title", title).commit(); val m = c.getSystemService(AlarmManager::class.java)
        if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, end, alarm(c)) else m.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, end, alarm(c))
        // The recording of a session has its own place on the watch face already.
        if (Go.tally == null) ongoing(c, NOTE, R.drawable.ic_rest, if (title.isEmpty()) "Timer" else "Rest", System.currentTimeMillis() + end - SystemClock.elapsedRealtime(), page(c))
    }
    fun page(c: Context) = if (live(c)) Intent(c, LivePage::class.java) else if (Lift.on(c)) Intent(c, GymPage::class.java) else Intent(c, PartPage::class.java).putExtra("part", "timers")
    fun stop(c: Context) { p(c).edit().clear().commit(); c.getSystemService(AlarmManager::class.java).cancel(alarm(c)); c.getSystemService(NotificationManager::class.java).cancel(NOTE) }
}
class RestOver : BroadcastReceiver() {
    // Counted as an alarm, or the watch would keep quiet about it when the app is not on the screen.
    override fun onReceive(c: Context, i: Intent) { Rest.stop(c); Going.buzz(c, longArrayOf(0, 350, 150, 350, 150, 500)); Rest.over?.invoke() }
}
