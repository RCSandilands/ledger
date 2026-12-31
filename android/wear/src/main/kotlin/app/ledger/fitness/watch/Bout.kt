package app.ledger.fitness.watch

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.os.BatteryManager
import android.os.Build
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Taps
import kotlin.math.max
import kotlin.math.roundToInt
import org.json.JSONObject

/** Kinds of heat and cold, the same ones the phone keeps: usual minutes in it and the most that can be set. */
enum class Heat(val id: String, val title: String, val hot: Boolean, val usual: Double, val most: Double) {
    SAUNA("sauna", "Sauna", true, 12.0, 30.0), STEAM("steam", "Steam room", true, 10.0, 30.0), INFRA("infra", "Infrared sauna", true, 20.0, 45.0), TUB("tub", "Hot tub", true, 15.0, 45.0),
    PLUNGE("plunge", "Cold plunge", false, 2.0, 15.0), SHOWER("shower", "Cold shower", false, 2.0, 10.0);
    val step get() = if (hot) 1.0 else .5
    val colour get() = if (hot) Glimpse.ORANGE else Glimpse.BLUE
    val icon get() = if (!hot) R.drawable.ic_cold else if (this == STEAM || this == TUB) R.drawable.ic_steam else R.drawable.ic_heat
    companion object { fun of(id: String?) = entries.firstOrNull { it.id == id } }
}

/**
 * Rounds of something with a break between them: a sauna, a cold plunge, or intervals (`k` is "hiit"). It is worked out
 * from when it began, so it is right however long the watch has slept. The sums are the ones in js/lib/heat.js.
 */
class Bout(val k: String, val at: Long, val secs: Int, val rounds: Int, val gap: Int, val less: Long = 0, val hr: Int = 0, val began: Long = at) {
    class Part(val i: Int, val on: Boolean, val from: Long, val to: Long) { val all get() = to - from }
    val heat = Heat.of(k)
    val parts: List<Part> = buildList { var t = at; for (i in 1..rounds) { add(Part(i, true, t, t + secs * 1000L)); t += secs * 1000L; if (i < rounds && gap > 0) { add(Part(i, false, t, t + gap * 1000L)); t += gap * 1000L } } }
    val end = parts.last().to
    fun part(now: Long) = parts.firstOrNull { now < it.to }
    /** On to the next part. What was left of this one is taken off. */
    fun skip(now: Long): Bout { val p = part(now) ?: return this; val by = p.to - now; return Bout(k, at - by, secs, rounds, gap, if (p.on) less + by else less, hr, began) }
    /** Seconds in it so far, and rounds begun. */
    fun done(now: Long): Pair<Int, Int> { val l = parts.filter { it.on && it.from < now }; return max(0, ((l.sumOf { minOf(now, it.to) - it.from } - less) / 1000.0).roundToInt()) to l.size }
    fun beat(b: Int) = if (b > hr) Bout(k, at, secs, rounds, gap, less, b, began) else this
    override fun toString(): String = JSONObject().put("k", k).put("at", at).put("secs", secs).put("rounds", rounds).put("gap", gap).put("less", less).put("hr", hr).put("began", began).toString()
    companion object { fun of(s: String?): Bout? = runCatching { val j = JSONObject(s!!); Bout(j.getString("k"), j.getLong("at"), j.getInt("secs").coerceAtLeast(1), j.getInt("rounds").coerceIn(1, 99), j.getInt("gap"), j.optLong("less"), j.optInt("hr"), j.optLong("began")) }.getOrNull() }
}

/** The one that is going on. The watch wakes itself at each change, so the screen may go dark meanwhile. */
object Going {
    private const val NOTE = 14
    /** Above this the watch is too hot to go on wearing. */
    const val HOT = 45f
    private fun p(c: Context) = c.getSharedPreferences("bout", Context.MODE_PRIVATE)
    @Volatile var changed: (() -> Unit)? = null
    fun get(c: Context) = Bout.of(p(c).getString("on", null))
    /** The last one to finish: what it was, seconds, rounds and highest heart rate. */
    fun last(c: Context) = Bout.of(p(c).getString("last", null))
    fun lastDone(c: Context) = p(c).getInt("lastS", 0) to p(c).getInt("lastN", 0)
    fun hot(c: Context) = p(c).getBoolean("hot", false)
    /** What was chosen last time for this kind: minutes or seconds, rounds and break. */
    fun usual(c: Context, k: String): Triple<Float, Int, Int>? = p(c).getString("u-$k", null)?.split(' ')?.let { l -> runCatching { Triple(l[0].toFloat(), l[1].toInt(), l[2].toInt()) }.getOrNull() }
    fun usual(c: Context, k: String, m: Float, n: Int, g: Int) = p(c).edit().putString("u-$k", "$m $n $g").apply()
    fun told(c: Context) = p(c).getBoolean("told", false)
    fun told(c: Context, on: Boolean) = p(c).edit().putBoolean("told", on).apply()
    private fun key(x: Bout.Part?) = x?.let { "${it.i}${it.on}" } ?: "end"
    private fun put(c: Context, b: Bout) { p(c).edit().putString("on", b.toString()).putString("was", key(b.part(System.currentTimeMillis()))).commit(); plan(c, b); show(c, b); Hold.redraw(c); changed?.invoke() }
    fun start(c: Context, b: Bout) { p(c).edit().remove("hot").remove("soon").commit(); buzz(c, longArrayOf(0, 200)); put(c, b) }
    fun skip(c: Context) { val b = get(c) ?: return; val now = System.currentTimeMillis(); val n = b.skip(now); if (n.part(now) == null) finish(c) else { p(c).edit().remove("soon").commit(); buzz(c, longArrayOf(0, 120)); put(c, n) } }
    fun beat(c: Context, bpm: Int) { val b = get(c) ?: return; val n = b.beat(bpm); if (n !== b) p(c).edit().putString("on", n.toString()).apply() }
    /** Ends it. Anything under twenty seconds is not kept, and neither are intervals. */
    fun finish(c: Context, keep: Boolean = true, now: Long = System.currentTimeMillis()) {
        val b = get(c) ?: return; val (s, n) = b.done(now); c.getSystemService(AlarmManager::class.java).cancel(alarm(c)); c.getSystemService(NotificationManager::class.java).cancel(NOTE)
        val e = p(c).edit().remove("on").remove("was").remove("soon").remove("hot"); if (keep) e.putString("last", b.toString()).putInt("lastS", s).putInt("lastN", n) else e.remove("last"); e.commit()
        if (keep && b.heat != null && s >= 20) Hold.tap(c, Taps.heat(b.k, s.coerceAtMost(10_800), n, b.hr, b.began)); Hold.redraw(c); changed?.invoke()
    }
    fun seen(c: Context) = p(c).edit().remove("last").apply()

    // In the quick queue, as another app can hold up the ordinary one for a minute.
    private fun alarm(c: Context) = PendingIntent.getBroadcast(c, 2, Intent(c, BoutTurn::class.java).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    /** Wakes for the end of this part, for the last minute of a long one, and every two minutes in the heat to see how hot the watch is. */
    private fun plan(c: Context, b: Bout) {
        val now = System.currentTimeMillis(); val x = b.part(now) ?: return; val m = c.getSystemService(AlarmManager::class.java)
        val next = listOfNotNull(x.to, if (x.on && b.heat != null && x.all >= 180_000 && x.to - 60_000 > now + 500) x.to - 60_000 else null, if (b.heat?.hot == true) now + 120_000 else null).min(); val at = SystemClock.elapsedRealtime() + next - now
        if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, alarm(c)) else m.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, alarm(c))
    }
    /** Called by the alarm, and by the page while it is in front. Buzzes once for each change. */
    @Synchronized fun turn(c: Context, now: Long = System.currentTimeMillis()) {
        val b = get(c) ?: return; val x = b.part(now); val k = key(x); val was = p(c).getString("was", "")
        if (x == null) { buzz(c, longArrayOf(0, 500, 200, 500, 200, 700)); return finish(c, now = b.end) }
        if (k != was) { p(c).edit().putString("was", k).remove("soon").commit(); buzz(c, if (x.on) longArrayOf(0, 600) else longArrayOf(0, 250, 150, 250, 150, 250)); show(c, b); Hold.redraw(c); changed?.invoke() }
        else if (x.on && b.heat != null && x.all >= 180_000 && x.to - now <= 61_000 && p(c).getString("soon", "") != k) { p(c).edit().putString("soon", k).commit(); buzz(c, longArrayOf(0, 90, 90, 90)) }
        if (b.heat?.hot == true) { val t = warmth(c); val hot = t >= HOT; if (hot) buzz(c, longArrayOf(0, 150, 100, 150, 100, 150, 100, 600)); if (hot != hot(c)) { p(c).edit().putBoolean("hot", hot).commit(); changed?.invoke() } }
        plan(c, b)
    }
    /** How warm the watch itself is, in °C. */
    fun warmth(c: Context) = (c.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10f
    fun buzz(c: Context, l: LongArray) { val v = c.getSystemService(Vibrator::class.java); val e = VibrationEffect.createWaveform(l, -1); if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)) else @Suppress("DEPRECATION") v.vibrate(e, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()) }
    private fun show(c: Context, b: Bout) { val x = b.part(System.currentTimeMillis()) ?: return; val t = b.heat?.title ?: "Intervals"; ongoing(c, NOTE, b.heat?.icon ?: R.drawable.ic_timer, if (x.on) t else "Break", x.to, Intent(c, HeatPage::class.java)) }
}
class BoutTurn : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) = Going.turn(c) }

/** Puts what is going on at the bottom of the watch face and at the top of the list of apps, with the time left. Nothing happens where notifications are not allowed. */
@SuppressLint("MissingPermission")
fun ongoing(c: Context, id: Int, icon: Int, title: String, end: Long, to: Intent) {
    val m = c.getSystemService(NotificationManager::class.java); m.createNotificationChannel(NotificationChannel("timers", "Timers", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
    val open = PendingIntent.getActivity(c, id, to.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val b = NotificationCompat.Builder(c, "timers").setSmallIcon(icon).setContentTitle(title).setOngoing(true).setSilent(true).setCategory(NotificationCompat.CATEGORY_STOPWATCH).setContentIntent(open)
    runCatching { OngoingActivity.Builder(c.applicationContext, id, b).setStaticIcon(icon).setTouchIntent(open).setCategory(NotificationCompat.CATEGORY_STOPWATCH).setStatus(if (end > 0) Status.Builder().addTemplate("#t#").addPart("t", Status.TimerPart(SystemClock.elapsedRealtime() + end - System.currentTimeMillis())).build() else Status.Builder().addTemplate(title).build()).build().apply(c.applicationContext); m.notify(id, b.build()) }
}
