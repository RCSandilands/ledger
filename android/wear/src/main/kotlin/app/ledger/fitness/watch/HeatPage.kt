package app.ledger.fitness.watch

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.health.services.client.HealthServices
import androidx.health.services.client.MeasureCallback
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.DeltaDataType
import androidx.wear.ambient.AmbientLifecycleObserver
import app.ledger.fitness.Look
import app.ledger.fitness.Taps
import app.ledger.fitness.mins
import kotlin.math.ceil
import kotlin.math.roundToInt

/** "2 min", "2:30" or "45 sec". */
fun spell(secs: Int) = if (secs < 60) "$secs sec" else if (secs % 60 == 0) "${secs / 60} min" else "${secs / 60}:${"%02d".format(secs % 60)}"

/** Saunas, steam rooms and cold water, and intervals: choosing one, setting it, the rounds, and how it went. */
class HeatPage : Kit() {
    override val steps = true
    private lateinit var page: FrameLayout
    private val main = Handler(Looper.getMainLooper())
    /** pick, warn, set, go or end. */
    var at = "pick"; private set
    private var drawn = ""
    private var kind = "sauna"
    private var mins = 12.0; private var rounds = 1; private var gap = 5
    /** Which of the three the bezel and the two buttons change. */
    private var field = "m"
    private var ring: ImageView? = null; private var num: TextView? = null; private var pulse: TextView? = null
    private var bpm = 0; private var on = false; private var dim = false; private var asked = false
    private var scroll: ScrollView? = null
    private val hiit get() = kind == "hiit"
    private val heat get() = Heat.of(kind)
    private val client by lazy { HealthServices.getClient(this).measureClient }
    private val got = object : MeasureCallback {
        override fun onAvailabilityChanged(dataType: DeltaDataType<*, *>, availability: Availability) {}
        override fun onDataReceived(data: DataPointContainer) { val b = data.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value ?: return; if (b > 0) runOnUiThread { bpm = b.roundToInt(); if (Going.get(this@HeatPage)?.let { it.heat != null && it.part(System.currentTimeMillis())?.on == true } == true) Going.beat(this@HeatPage, bpm); beat() } }
    }
    private fun beat() { pulse?.text = if (bpm > 0 && !dim) "$bpm bpm" else "" }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page); look = Look(false, Hold.glimpse(this).accent)
        if (packageManager.hasSystemFeature(PackageManager.FEATURE_WATCH)) lifecycle.addObserver(AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
            override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) { dim = true; show(true) }
            override fun onUpdateAmbient() { count() }
            override fun onExitAmbient() { dim = false; show(true) }
        }))
        if (b == null) { begin(intent); if (at == "pick" && Going.get(this) == null && Going.last(this) != null) at = "end" }
    }
    override fun onDestroy() { super.onDestroy(); if (isFinishing && at == "end") Going.seen(this) }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); begin(i); show(true) }
    /** Opened at one kind, from a tile or the timers page. */
    private fun begin(i: Intent?) { if (Going.get(this) != null) return; val k = i?.getStringExtra("k") ?: return; if (k == "hiit" || Heat.of(k) != null) choose(k) }
    private val changed: () -> Unit = { runOnUiThread { show() } }
    private val tick = object : Runnable { override fun run() { count(); if (at == "go" && !dim) main.postDelayed(this, 1000 - System.currentTimeMillis() % 1000) } }
    override fun onStart() { super.onStart(); Going.changed = changed; listen(); show(true) }
    override fun onStop() { super.onStop(); if (Going.changed === changed) Going.changed = null; if (on) { on = false; runCatching { client.unregisterMeasureCallbackAsync(DataType.HEART_RATE_BPM, got) } }; main.removeCallbacks(tick) }
    private fun listen() { if (on || !Go.heart(this) || Going.get(this) == null) return; on = runCatching { client.registerMeasureCallback(DataType.HEART_RATE_BPM, ContextCompat.getMainExecutor(this), got) }.isSuccess }

    private fun show(all: Boolean = false) {
        val b = Going.get(this); if (b != null) at = "go" else if (at == "go") at = if (Going.last(this) != null) "end" else "pick"
        val key = "$at/$kind/${b?.part(System.currentTimeMillis())?.let { "${it.i}${it.on}" }}/${Going.hot(this)}"; if (key == drawn && !all) return; drawn = key
        turn = null; ring = null; num = null; pulse = null; page.removeAllViews(); main.removeCallbacks(tick)
        if (at == "go" && b?.heat == null) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        when (at) { "go" -> go(b!!); "set" -> set(); "warn" -> warn(); "end" -> end(); else -> pick() }
    }
    private fun step(x: String) { at = x; show(true) }

    private fun pick() {
        val g = Hold.glimpse(this).heat; val all = col(title("Sauna and cold"), if (g.n > 0) note("${g.n} this week, ${mins((g.secs / 60.0).roundToInt().coerceAtLeast(1))}") else null)
        val first = Heat.of(g.kind); for (h in listOfNotNull(first) + Heat.entries.filter { it != first }) all.addView(line(h.icon, h.title, "${spell((last(h) * 60).roundToInt())}${if (h == first) " last time" else ""}", tint = h.colour) { choose(h.id); show(true) })
        list(page, all)
    }
    private fun last(h: Heat) = Going.usual(this, h.id)?.first?.toDouble() ?: Hold.glimpse(this).heat.mins(h.id)?.coerceAtMost(h.most) ?: h.usual
    private fun choose(k: String) {
        kind = k; field = "m"; val u = Going.usual(this, k); val g = Hold.glimpse(this).heat
        if (k == "hiit") { mins = (u?.first ?: 40f).toDouble(); rounds = u?.second ?: 8; gap = u?.third ?: 20 } else { mins = last(Heat.of(k)!!); rounds = u?.second ?: if (g.kind == k) g.rounds else 1; gap = u?.third ?: if (g.kind == k) g.gap else 5 }
        at = if (heat?.hot == true && !Going.told(this)) "warn" else "set"
    }
    private fun warn() {
        list(page, col(icon(R.drawable.ic_watch, look.accent).apply { layoutParams = android.widget.LinearLayout.LayoutParams(px(28f), px(28f)) }, text("Before you wear it in", 19f, look.ink, true).top(6f), note("Samsung warns that saunas, steam rooms and hot tubs can damage the watch’s water seals. It is safest left outside.", look.ink), note("If you do wear it, Ledger watches how hot it gets and buzzes when it should come off. Take it off sooner if the metal feels hot on your skin."),
            btn("I understand", w * .6f, 50f, look.fill, look.onFill) { Going.told(this, true); step("set") }.top(14f), btn("Back", 100f, 44f, Color.BLACK, look.mut) { step("pick") }.top(4f)))
    }

    private fun set() {
        val h = heat; val t = h?.title ?: "Intervals"; val c = h?.colour ?: look.accent; val wide = w * .8f
        fun of(f: String) = when (f) { "m" -> if (hiit) spell(mins.roundToInt()) else spell((mins * 60).roundToInt()); "n" -> if (rounds == 1) "1 round" else "$rounds rounds"; else -> if (hiit) (if (gap == 0) "No rest" else "${spell(gap)} rest") else if (gap == 0) "No break" else "$gap min break" }
        val what = when (field) { "m" -> if (hiit) "Work" else if (rounds > 1) "Each round" else "How long"; "n" -> "Rounds"; else -> if (hiit) "Rest between" else "Break between" }
        val big = dial(34f, wide, what, { if (field == "n") "$rounds" else if (field == "m") of("m") else if (gap == 0) "None" else if (hiit) spell(gap) else "$gap min" }) { n -> when (field) { "m" -> mins = if (hiit) (mins + n * 5).coerceIn(5.0, 600.0) else (mins + n * h!!.step).coerceIn(h.step, h.most); "n" -> rounds = (rounds + n).coerceIn(1, if (hiit) 40 else 8); else -> gap = if (hiit) (gap + n * 5).coerceIn(0, 300) else (gap + n).coerceIn(0, 30) } }
        val others = listOf("m", "n", "g").filter { it != field && (it != "g" || rounds > 1) }
        centre(page, .84f, text(t, 15f, c, true, 1), text(what, 13f, look.mut, lines = 1).top(5f), big, row(others.map { f -> btn(of(f), if (others.size > 1) wide / 2 - 4 else wide * .56f, 40f, look.surface, look.ink, "Change: ${of(f)}", 14f) { field = f; show(true) } }, 8f).top(7f), btn("Start", w * .5f, 50f, look.fill, look.onFill, "Start the timer", 19f) { start() }.top(8f))
    }
    private fun start() {
        // The heartbeat is wanted for a sauna, and leave to show the time left on the watch face. Neither is needed.
        val want = listOfNotNull(if (hiit || Go.heart(this)) null else Go.HEART, if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) Manifest.permission.POST_NOTIFICATIONS else null)
        if (want.isNotEmpty() && !asked) { asked = true; return requestPermissions(want.toTypedArray(), 3) }
        val now = System.currentTimeMillis(); val secs = if (hiit) mins.roundToInt() else (mins * 60).roundToInt(); Going.usual(this, kind, mins.toFloat(), rounds, gap); bpm = 0
        Going.start(this, Bout(kind, now, secs, rounds, if (rounds > 1) (if (hiit) gap else gap * 60) else 0)); listen(); show(true)
    }
    @Deprecated("Still how it is asked.") override fun onRequestPermissionsResult(n: Int, p: Array<String>, r: IntArray) { @Suppress("DEPRECATION") super.onRequestPermissionsResult(n, p, r); if (at == "set") start() }

    private fun go(b: Bout) {
        val now = System.currentTimeMillis(); val x = b.part(now) ?: return Going.turn(this); val h = b.heat; val c = if (!x.on) look.mut else h?.colour ?: look.accent; val hot = Going.hot(this) && !dim
        ring = ImageView(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }; page.addView(ring, FrameLayout.LayoutParams(-1, -1)); num = text("0:00", if (dim) 40f else 48f, if (dim) look.mut else look.ink, !dim, 1); pulse = text("", 14f, look.mut, lines = 1)
        val name = if (x.on) h?.title ?: "Work" else if (h == null) "Rest" else "Break"; val place = if (b.rounds > 1) if (x.on) "Round ${x.i} of ${b.rounds}" else "Then round ${x.i + 1} of ${b.rounds}" else if (h?.hot == true) "Come out if you feel unwell" else if (h != null) "Get out if you feel unwell" else ""
        if (dim) return run { centre(page, .7f, text(name, 15f, look.mut, lines = 1), num, text(place.takeIf { b.rounds > 1 }.orEmpty(), 13f, look.mut, lines = 1)); count() }
        val more = x.i < b.rounds || !x.on
        centre(page, .78f, if (hot) snug("Watch is hot.\nTake it off", 15f, w * .6f, 2, Look(false, 0xFFFFB199.toInt()).accent) else text(name, 16f, c.takeIf { x.on } ?: look.ink, true, 1), num!!.top(1f), if (hot || place.isEmpty()) null else snug(place, 13f, w * .74f, 1, look.mut, false), if (h != null) pulse!!.top(1f) else null,
            if (more) btn(if (!x.on) (if (h == null) "Skip the rest" else "I’m back in") else if (h == null) "Skip" else if (b.gap > 0) "I’m out" else "Next round", w * .56f, 48f, look.fill, look.onFill, size = 17f) { Going.skip(this) }.top(6f) else null,
            btn(if (h != null) "Finish" else "Stop", if (more) w * .4f else w * .5f, if (more) 38f else 50f, if (more) look.raised else look.fill, if (more) look.ink else look.onFill, if (h != null) "Finish and save" else "Stop the intervals", if (more) 14f else 18f) { Going.finish(this); show() }.top(6f))
        beat(); tick.run()
    }
    private fun count() {
        val b = Going.get(this) ?: return show(); val now = System.currentTimeMillis(); val x = b.part(now); if (x == null || "${x.i}${x.on}" !in drawn) { Going.turn(this, now); return show() }
        val left = ceil((x.to - now) / 1000.0).toInt(); num?.text = if (dim) "${ceil(left / 60.0).toInt()} min" else "${left / 60}:${"%02d".format(left % 60)}"; num?.contentDescription = "${spell(left)} left"
        ring?.setImageBitmap(art.ring(w - 6, if (dim) 3f else 10f, if (dim || !x.on) look.mut else b.heat?.colour ?: look.accent, if (dim) Color.BLACK else look.track, (x.to - now) / x.all.toFloat()))
    }

    private fun end() {
        val b = Going.last(this) ?: return step("pick"); val (s, n) = Going.lastDone(this); val h = b.heat; val glass = Hold.glimpse(this).glass
        if (h == null || s < 20) return centre(page, .76f, icon(R.drawable.ic_done, look.accent), text(if (h == null) "Intervals done" else "Stopped", 21f, look.ink, true).top(5f), text(if (h != null) "Too short to save" else if (n == 1) "1 round" else "$n rounds", 15f, look.mut).top(3f), btn("Done", 110f, 48f, look.fill, look.onFill) { finish() }.top(12f))
        centre(page, .8f, icon(h.icon, h.colour), text(if (s < 60) "$s sec" else mins((s / 60.0).roundToInt()), 28f, look.ink, true).top(3f), snug(listOfNotNull(h.title, if (n > 1) "$n rounds" else null).joinToString(", "), 15f, w * .74f, 1, look.mut, false).top(1f), if (b.hr > 0) text("Heart rate up to ${b.hr}", 14f, look.mut).top(2f) else null,
            if (h.hot) btn("+ $glass ml water", w * .64f, 46f, look.fill, look.onFill, "Add $glass millilitres of water", 16f) { Hold.tap(this, Taps.water(glass)); finish() }.top(9f) else null, btn("Done", 110f, if (h.hot) 40f else 48f, if (h.hot) look.raised else look.fill, if (h.hot) look.ink else look.onFill) { finish() }.top(7f))
    }
    @Deprecated("The watch’s back button.") override fun onBackPressed() { if (at == "set" || at == "warn") { if (intent?.hasExtra("k") == true) finish() else step("pick") } else @Suppress("DEPRECATION") super.onBackPressed() }
}
