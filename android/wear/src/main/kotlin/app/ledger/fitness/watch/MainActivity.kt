package app.ledger.fitness.watch

import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import app.ledger.fitness.Draw
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Goal
import app.ledger.fitness.Look
import app.ledger.fitness.Taps
import app.ledger.fitness.hours
import app.ledger.fitness.letters
import app.ledger.fitness.mins
import app.ledger.fitness.moved
import app.ledger.fitness.named
import app.ledger.fitness.one
import app.ledger.fitness.whole
import kotlin.math.abs
import kotlin.math.ceil

/** The rest countdown. The watch wakes itself for the end of it, so the screen may go dark meanwhile. */
object Rest {
    private fun p(c: Context) = c.getSharedPreferences("rest", Context.MODE_PRIVATE)
    private fun alarm(c: Context) = PendingIntent.getBroadcast(c, 1, Intent(c, RestOver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    /** Seconds left and the length. An end that is too far off was set before a restart. */
    fun left(c: Context): Pair<Double, Int>? { val all = p(c).getInt("all", 0); val ms = p(c).getLong("end", 0) - SystemClock.elapsedRealtime(); return if (all > 0 && ms > 0 && ms <= all * 1000L) ms / 1000.0 to all else null }
    fun start(c: Context, secs: Int) {
        val end = SystemClock.elapsedRealtime() + secs * 1000L; p(c).edit().putLong("end", end).putInt("all", secs).commit(); val m = c.getSystemService(AlarmManager::class.java)
        if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, end, alarm(c)) else m.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, end, alarm(c))
    }
    fun stop(c: Context) { p(c).edit().clear().commit(); c.getSystemService(AlarmManager::class.java).cancel(alarm(c)) }
}
class RestOver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        Rest.stop(c); val v = c.getSystemService(Vibrator::class.java); val e = VibrationEffect.createWaveform(longArrayOf(0, 350, 150, 350, 150, 500), -1)
        // Counted as an alarm, or the watch would keep quiet about it when the app is not on the screen.
        if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)) else @Suppress("DEPRECATION") v.vibrate(e, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
        MainActivity.over?.invoke()
    }
}

/** Everything on one page that scrolls, by finger or by the edge of the watch, and the rest countdown on another. */
class MainActivity : Activity() {
    companion object { @Volatile var over: (() -> Unit)? = null }
    private val d by lazy { resources.displayMetrics.density }
    private val w by lazy { resources.displayMetrics.widthPixels / d }
    private val art by lazy { Draw(d) }
    private lateinit var look: Look
    private lateinit var page: FrameLayout
    private var at = 0
    private var scroll: ScrollView? = null
    private val tick = object : Runnable { override fun run() { count() } }
    private var ringView: ImageView? = null; private var num: TextView? = null

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page)
        if (b == null) begin(intent); at = b?.getInt("at") ?: 0
    }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); begin(i) }
    private fun begin(i: Intent?) { val s = i?.getIntExtra("rest", 0) ?: 0; if (s in 10..900) Rest.start(this, s) }
    override fun onStart() { super.onStart(); Hold.changed = { runOnUiThread { if (Rest.left(this) == null) show() } }; over = { runOnUiThread { done() } }; Hold.catchUp(this) }
    override fun onResume() { super.onResume(); if (Rest.left(this) != null) timer() else show() }
    override fun onPause() { super.onPause(); page.removeCallbacks(tick) }
    override fun onStop() { super.onStop(); Hold.changed = null; over = null }
    override fun onSaveInstanceState(b: Bundle) { super.onSaveInstanceState(b); b.putInt("at", scroll?.scrollY ?: at) }

    private fun px(x: Float) = (x * d).toInt()
    private fun text(t: String, size: Float, colour: Int = look.ink, bold: Boolean = false, lines: Int = 3) = TextView(this).apply { text = t; textSize = size; setTextColor(colour); if (bold) typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER; includeFontPadding = false; maxLines = lines; fontFeatureSettings = "tnum" }
    private fun pic(b: Bitmap, say: String? = null) = ImageView(this).apply { setImageBitmap(b); if (say == null) importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO else contentDescription = say }
    private fun icon(i: Int, c: Int) = ImageView(this).apply { setImageResource(i); setColorFilter(c); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO; layoutParams = LinearLayout.LayoutParams(px(18f), px(18f)) }
    private fun press(v: View, c: Int, round: Float, f: () -> Unit) { v.background = RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), GradientDrawable().apply { setColor(c); cornerRadius = round * d }, null); v.setOnClickListener { f() } }
    private fun btn(t: String, wide: Float, tall: Float, fill: Int, on: Int, say: String = t, size: Float = 16f, f: () -> Unit) = text(t, size, on, true, 1).apply { contentDescription = say; layoutParams = LinearLayout.LayoutParams(px(wide), px(tall)); press(this, fill, tall / 2, f) }
    private fun col(vararg l: View?) = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; l.filterNotNull().forEach { addView(it) } }
    private fun row(l: List<View>, gap: Float = 0f, even: Boolean = false) = LinearLayout(this).apply { gravity = Gravity.CENTER; isBaselineAligned = false; l.forEachIndexed { i, v -> addView(v, if (even) LinearLayout.LayoutParams(0, -2, 1f) else LinearLayout.LayoutParams(v.layoutParams?.width ?: -2, v.layoutParams?.height ?: -2).apply { if (i > 0) leftMargin = px(gap) }) } }
    private fun <T : View> T.top(x: Float) = apply { layoutParams = LinearLayout.LayoutParams(layoutParams?.width ?: -2, layoutParams?.height ?: -2).apply { topMargin = px(x) } }
    /** A panel with its name at the top. */
    private fun card(i: Int, c: Int, name: String, vararg l: View?) = col(row(listOf(icon(i, c), text(name, 14f, look.mut, lines = 1)), 6f), *l).apply { background = GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d }; setPadding(px(14f), px(14f), px(14f), px(16f)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) } }

    private fun show() {
        page.removeCallbacks(tick); ringView = null; num = null; val g = Hold.glimpse(this); look = Look(false, g.accent); at = scroll?.scrollY ?: at; val iw = w * 0.86f - 28; val all = col()
        if (g.empty) all.addView(col(text("Ledger", 15f, look.accent), text(Face.NONE, 18f, look.ink, false, 6).top(8f)).apply { setPadding(px(6f), px(12f), px(6f), px(16f)) })
        else {
            val l = g.rings; val size = w * 0.66f; val day = g.day
            all.addView(text(if (day?.kind == "done") "Done today" else "Today", 15f, look.accent)); all.addView(text(day?.big ?: "Nothing planned", 21f, look.ink, true).top(3f)); if (!day?.sub.isNullOrEmpty()) all.addView(text(day.sub, 14f, look.mut).top(4f))
            all.addView(pic(art.rings(size, l.map { it.colour to it.part }), "Five rings").top(12f))
            all.addView(col(*l.map { r -> LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(pic(art.pill(9f, 9f, r.colour))); addView(text(r.name, 15f, look.mut).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(8f) }); addView(text(r.text, 15f, look.ink, true).apply { setPadding(px(6f), 0, 0, 0) }); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) } } }.toTypedArray()).apply { setPadding(px(12f), px(4f), px(14f), px(10f)); layoutParams = LinearLayout.LayoutParams(-1, -2) })
            g.next?.takeIf { it.date != g.today }?.let { all.addView(card(R.drawable.ic_train, look.accent, "Next workout", text(it.big, 19f, look.ink, true).top(6f), text(named(it.date, g.today), 14f, look.mut).top(3f))) }
            val x = g.water ?: Goal(0.0, 0.0); all.addView(card(R.drawable.ic_water, Glimpse.BLUE, "Water", text("${x.v.whole()} ml", 24f, look.ink, true).top(6f), if (x.goal > 0) text(if (x.met) "Goal reached" else "of ${x.goal.whole()} ml", 14f, look.mut).top(2f) else null, if (x.goal > 0) pic(art.bar(iw, 8f, Glimpse.BLUE, look.track, x.part)).top(10f) else null, btn("+ ${g.glass} ml", iw, 48f, look.fill, look.onFill, "Add ${g.glass} millilitres of water") { Hold.tap(this, Taps.water(g.glass)) }.top(12f)))
        }
        if (g.habits.isNotEmpty()) all.addView(card(R.drawable.ic_habit, Glimpse.GREEN, "Habits, ${g.habits.count { it.done }} of ${g.habits.size}", *g.habits.map { h -> LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; minimumHeight = px(48f); setPadding(px(8f), px(4f), px(8f), px(4f)); addView(pic(art.box(24f, h.done, Glimpse.GREEN, Color.WHITE, look.mut))); addView(text(h.name, 16f, if (h.done) look.mut else look.ink, lines = 4).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(10f) }); contentDescription = "${h.name}, ${if (h.done) "done" else "not done yet"}"; press(this, look.surface, 16f) { Hold.tap(this@MainActivity, Taps.habit(h.id, !h.done)) }; layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(2f) } } }.toTypedArray()))
        val bw = (iw - 16) / 3; all.addView(card(R.drawable.ic_rest, look.accent, "Rest timer", row(listOf(60, 90, 120).map { n -> btn("$n", bw, 48f, look.raised, look.ink, "Rest for $n seconds", 18f) { Rest.start(this, n); timer() } }, 8f).top(10f), text("Seconds. Buzzes at the end.", 13f, look.mut).top(8f)))
        if (g.kcal != null || g.prot != null) g.kcal.let { k -> all.addView(card(R.drawable.ic_kcal, Glimpse.GOLD, "Food", if (k == null) null else text((if (k.goal > 0) abs(k.left) else k.v).whole(), 24f, look.ink, true).top(6f), if (k == null) null else text(if (k.goal <= 0) "kcal today" else if (k.left < 0) "kcal over" else "kcal left", 14f, look.mut).top(2f), if (k != null && k.goal > 0) pic(art.bar(iw, 8f, Glimpse.GOLD, look.track, k.part)).top(10f) else null,
            *listOf(Triple("Protein", g.prot, Glimpse.ORANGE), Triple("Carbs", g.carb, Glimpse.BLUE), Triple("Fat", g.fat, Glimpse.GREEN)).mapNotNull { (n, y, c) -> y?.let { LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(pic(art.pill(9f, 9f, c))); addView(text(n, 14f, look.mut, lines = 1).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(8f) }); addView(text(if (it.goal > 0) "${it.v.whole()}/${it.goal.whole()}" else "${it.v.whole()} g", 14f, look.ink, true)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) } } } }.toTypedArray())) }
        if (!g.empty) g.sleep.let { s -> val l = if (s == null) emptyList() else listOf(Triple("Deep", Glimpse.VIOLET, s.deep), Triple("REM", Glimpse.BLUE, s.rem), Triple("Light", Glimpse.GREEN, s.light), Triple("Awake", Glimpse.ORANGE, s.awake)).filter { it.third > 0 }
            all.addView(if (s == null) card(R.drawable.ic_sleep, Glimpse.VIOLET, "Sleep", text("No sleep for last night yet", 16f).top(6f)) else card(R.drawable.ic_sleep, Glimpse.VIOLET, "Sleep", text(hours(s.h), 24f, look.ink, true).top(6f), text(listOfNotNull(if (s.goal > 0) "of ${hours(s.goal)}" else null, s.score?.let { "score $it" }).joinToString(", ").ifEmpty { "last night" }, 14f, look.mut).top(2f), if (s.staged) pic(art.strip(iw, 14f, l.map { it.second to it.third }, look.track), "Stages of sleep").top(10f) else null,
                *(if (s.staged) l.chunked(2).map { two -> row(two.map { (n, c, m) -> col(row(listOf(pic(art.pill(8f, 8f, c)), text(n, 13f, look.mut)), 5f), text(mins(m, true), 15f, look.ink, true).top(2f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(9f) } } } else emptyList()).toTypedArray())) }
        if (g.kg != null || g.body != null) { val b = g.body; val pts = g.weight?.pts.orEmpty(); all.addView(card(R.drawable.ic_weight, look.accent, "Body", g.kg?.let { text("${it.one()} kg", 24f, look.ink, true).top(6f) }, g.weight?.d?.let { text(moved(it), 14f, look.mut).top(2f) }, if (pts.size > 1) pic(art.line(iw, 44f, pts, look.accent, 1.0), "Weight trend").top(8f) else null,
            listOfNotNull(b?.fat?.let { "Body fat" to "${it.one()}%" }, b?.muscle?.let { "Muscle" to "${it.one()} kg" }).takeIf { it.isNotEmpty() }?.let { p -> row(p.map { (n, t) -> col(text(n, 13f, look.mut), text(t, 17f, look.ink, true).top(2f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(10f) } } }, b?.date?.let { text("Scanned ${named(it, g.today)}", 13f, look.mut).top(8f) })) }
        g.week?.let { k -> val n = letters(k, g.today); val each = iw / 7; all.addView(card(R.drawable.ic_week, look.accent, "This week", text(if (k.goal > 0) "${k.done} of ${k.goal} sessions" else "${k.done} ${if (k.done == 1) "session" else "sessions"}", 18f, look.ink, true).top(6f), row(List(7) { i -> col(text(n[i], 12f, if (i == k.today) look.ink else look.mut), pic(art.tick(each - 3, k.days[i], Glimpse.GOLD, 0xFF14160F.toInt(), look.track, if (i == k.today) look.accent else null)).top(4f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(10f) } }, g.streak?.let { text(if (it == 1) "1 week in a row" else "$it weeks in a row", 14f, look.mut).top(9f) })) }
        // Long names and figures sit clear of the curve at the top and bottom.
        all.setPadding(px(w * 0.07f), px(w * 0.17f), px(w * 0.07f), px(w * 0.24f)); if (g.empty) all.setPadding(px(w * 0.07f), px(w * 0.2f), px(w * 0.07f), px(w * 0.24f))
        val s = ScrollView(this).apply { isVerticalScrollBarEnabled = true; isFocusable = true; isFocusableInTouchMode = true; addView(all, ViewGroup.LayoutParams(-1, -2)) }; scroll = s
        page.removeAllViews(); page.addView(s); s.requestFocus(); val y = at; s.post { s.scrollTo(0, y) }
    }

    /** The countdown. The turn of the watch's edge does nothing here. */
    private fun timer() {
        look = Look(false, Hold.glimpse(this).accent); at = scroll?.scrollY ?: at; scroll = null; val ring = ImageView(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }; val n = text("", 50f, look.ink, true, 1); ringView = ring; num = n
        page.removeAllViews(); page.addView(ring, FrameLayout.LayoutParams(-1, -1)); page.addView(col(text("Resting", 15f, look.mut), n.top(4f), btn("Stop", 92f, 48f, look.raised, look.ink, "Stop the rest timer") { Rest.stop(this); show() }.top(12f)), FrameLayout.LayoutParams(-2, -2, Gravity.CENTER)); count()
    }
    private fun count() {
        page.removeCallbacks(tick); val (s, all) = Rest.left(this) ?: return done(); val whole = ceil(s).toInt(); num?.text = "${whole / 60}:${"%02d".format(whole % 60)}"
        ringView?.setImageBitmap(art.ring(w - 6, 9f, look.accent, look.track, (s / all).toFloat())); page.postDelayed(tick, ((s - (whole - 1)) * 1000).toLong().coerceIn(20, 1000))
    }
    private fun done() {
        if (ringView == null) return; page.removeCallbacks(tick); ringView = null; num = null; page.removeAllViews()
        page.addView(col(icon(R.drawable.ic_train, look.accent), text("Rest is over", 22f, look.ink, true).top(8f), text("Time for your next set", 15f, look.mut).top(4f), btn("Done", 92f, 48f, look.fill, look.onFill) { show() }.top(14f)), FrameLayout.LayoutParams(-2, -2, Gravity.CENTER))
    }
}
