package app.ledger.fitness.watch

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.Gravity
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Look
import app.ledger.fitness.Taps
import app.ledger.fitness.Who
import app.ledger.fitness.one
import app.ledger.fitness.whole
import java.util.Base64
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val MORE = "com.samsung.android.hardware.sensormanager.permission.READ_ADDITIONAL_HEALTH_DATA"
/** What the watch can measure when it is asked to, with the time it is given in seconds and the permission it needs on Android 16. */
enum class What(val id: String, val title: String, val sub: String, val secs: Int, private val new: String) {
    BODY("body", "Body composition", "Fat, muscle and water", 45, MORE),
    OX("ox", "Blood oxygen", "About 30 seconds", 45, "android.permission.health.READ_OXYGEN_SATURATION"),
    SKIN("skin", "Skin temperature", "At your wrist, now", 25, "android.permission.health.READ_SKIN_TEMPERATURE"),
    ECG("ecg", "ECG trace", "30 seconds, to look at", 90, MORE);
    val need get() = if (Build.VERSION.SDK_INT >= 36) new else Manifest.permission.BODY_SENSORS
    fun may(c: Context) = c.checkSelfPermission(need) == PackageManager.PERMISSION_GRANTED
}
/** One thing heard from the sensors. */
sealed class Bit {
    class Can(val l: Set<What>) : Bit()
    /** app, old, closed, perm or lost. */
    class Bad(val why: String) : Bit()
    class Body(val status: Int, val part: Double, val v: Map<String, Double>) : Bit()
    class Ox(val status: Int, val v: Int) : Bit()
    class Skin(val ok: Boolean, val c: Double) : Bit()
    class Ecg(val off: Int, val mv: FloatArray, val lo: Float?, val hi: Float?) : Bit()
}
/** The sensors, or something that stands in for them in a test. */
interface Probe { fun start(w: What, who: Who?); fun stop(); fun close() }
interface Sweat { fun start(); fun pause(now: Boolean); fun steps(l: List<Pair<Long, Float>>); fun stop(); fun close() }

/** What to do about each of Samsung's numbers. */
fun bodyHint(s: Int) = when (s) {
    4, 10 -> "Wear the watch tighter, a little up your arm"
    7 -> "Keep a finger on the top button"
    8 -> "Keep a finger on the bottom button"
    9 -> "Rest a finger on each side button"
    11 -> "Your fingers are dry. Dampen them a little"
    14 -> "Keep your hands from touching"
    15 -> "Touch only the buttons"
    18 -> "These do not fit your height, weight and age. Check them on your phone"
    else -> "Hold still, arms away from your body"
}
fun oxHint(s: Int) = when (s) { -4 -> "You moved. Rest your arm on a table and keep still"; -5 -> "The signal was weak. Warm your hands and wear the watch tighter"; else -> "It took too long. Wear the watch tighter and try again" }
fun badly(why: String) = when (why) {
    "app" -> "This watch does not have Samsung’s sensor service, so it cannot measure here."
    "old" -> "Samsung’s Health Sensor Service needs an update from the watch’s app store."
    "closed" -> "Samsung has not opened these sensors to Ledger. It opens them to apps it has approved, or to someone testing their own."
    "perm" -> "Allow this in the watch’s settings, under Apps, Ledger, Permissions."
    else -> "The sensors stopped answering. Try again."
}

/** Half a minute of electrical signal, made ready to look at. It smooths out the hum of the mains and the slow drift of breathing, and works nothing out. */
object Trace {
    const val IN = 500; const val OUT = 125
    /** Averages of a fiftieth of a second, which is one turn of the mains, four times over in each of those. */
    fun smooth(mv: FloatArray): FloatArray { val w = IN / 50; if (mv.size < w) return FloatArray(0); val step = IN / OUT; val out = FloatArray((mv.size - w) / step + 1); for (i in out.indices) { var a = 0f; for (j in 0 until w) a += mv[i * step + j]; out[i] = a / w }; return out }
    /** Takes away the average of the second or so around each point. */
    fun level(x: FloatArray): FloatArray { val h = OUT * 3 / 5; val sum = DoubleArray(x.size + 1); for (i in x.indices) sum[i + 1] = sum[i] + x[i]; return FloatArray(x.size) { i -> val a = max(0, i - h); val b = min(x.size, i + h + 1); (x[i] - (sum[b] - sum[a]) / (b - a)).toFloat() } }
    fun ready(mv: FloatArray) = level(smooth(mv))
    /** One byte a point, and how many microvolts each step of it is worth. */
    fun pack(x: FloatArray): Pair<String, Double> { val top = max(0.1f, x.maxOfOrNull { abs(it) } ?: 0f); val b = ByteArray(x.size) { (x[it] / top * 127).roundToInt().toByte() }; return Base64.getEncoder().encodeToString(b) to Math.round(top * 1000 / 127 * 100) / 100.0 }
}

/** The last few seconds of the trace as it comes in. */
class Wave(c: Context, private val colour: Int) : View(c) {
    private val pen = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeJoin = Paint.Join.ROUND; strokeWidth = 2 * c.resources.displayMetrics.density; color = colour }
    private val path = Path()
    var x = FloatArray(0); set(v) { field = v; invalidate() }
    override fun onDraw(c: Canvas) {
        if (x.size < 2) return; val n = Trace.OUT * 3; val a = max(0, x.size - n); val top = max(0.4f, (a until x.size).maxOf { abs(x[it]) } * 1.1f); path.rewind()
        for (i in a until x.size) { val px = (i - a) * width / (n - 1f); val py = height / 2f - x[i] / top * height / 2; if (i == a) path.moveTo(px, py) else path.lineTo(px, py) }
        c.drawPath(path, pen)
    }
}

/** Measures one thing at a time with the sensors in the watch, and leaves it for the phone. */
class MeasurePage : Kit() {
    companion object { /** Swapped for a stand-in by the tests. */ var open: (Context, (Bit) -> Unit) -> Probe? = Sensors::open }
    private lateinit var page: FrameLayout
    private val main = Handler(Looper.getMainLooper())
    private var probe: Probe? = null
    private var can: Set<What>? = null
    private var why = ""
    /** list, who (nothing to go on), safe, kg, run, done or bad. */
    var at = "list"; private set
    var what = What.BODY; private set
    private var kg = 0.0; private var was = 0.0
    private var hint = ""; private var part = 0f
    private var ring: ImageView? = null; private var note: TextView? = null; private var wave: Wave? = null
    private var got: Map<String, Double> = emptyMap()
    private var raw = FloatArray(0); private var n = 0; private var skip = 0; private var over = 0
    private val glimpse get() = Hold.glimpse(this)
    private fun p() = getSharedPreferences("measure", Context.MODE_PRIVATE)

    override fun onCreate(b: Bundle?) { super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page); look = Look(false, glimpse.accent) }
    override fun onStart() { super.onStart(); why = ""; can = null; if (at == "run") at = "list"; if (!busy) probe = open(this) { hear(it) }.also { if (it == null) why = "app" }; show() }
    override fun onStop() { super.onStop(); main.removeCallbacksAndMessages(null); probe?.close(); probe = null; window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    @Deprecated("Still how back is heard here.") override fun onBackPressed() { if (at == "list") @Suppress("DEPRECATION") super.onBackPressed() else { halt(); at = "list"; show() } }
    /** A recording has the sensors to itself. */
    private val busy get() = Go.is_ in listOf("on", "off", "rest")

    private fun show() { ring = null; note = null; wave = null; page.removeAllViews(); when (at) { "who" -> who(); "safe" -> safe(); "kg" -> weigh(); "run" -> running(); "done" -> done(); "bad" -> bad(); else -> list() } }
    private fun roll(all: LinearLayout) {
        all.setPadding(px(w * .07f), px(w * .16f), px(w * .07f), px(w * .24f)); val s = ScrollView(this).apply { isVerticalScrollBarEnabled = true; isFocusable = true; isFocusableInTouchMode = true; isFillViewport = true; addView(all, ViewGroup.LayoutParams(-1, -2)) }; page.addView(s); s.requestFocus()
    }
    private fun say(t: String, size: Float = 14f, c: Int = look.mut) = text(t, size, c, lines = 12).apply { layoutParams = LinearLayout.LayoutParams(-1, -2); setPadding(px(8f), 0, px(8f), 0) }
    private fun line(x: What) = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL; minimumHeight = px(56f); setPadding(px(16f), px(8f), px(16f), px(8f)); addView(icon(when (x) { What.BODY -> R.drawable.ic_body; What.OX -> R.drawable.ic_water; What.SKIN -> R.drawable.ic_kcal; What.ECG -> R.drawable.ic_ready }, look.accent))
        addView(col(text(x.title, 16f, look.ink, true, 2).apply { gravity = Gravity.START }, text(x.sub, 13f, look.mut).apply { gravity = Gravity.START }.top(1f)).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(12f) })
        contentDescription = "${x.title}, ${x.sub}"; press(this, look.surface, 26f) { pick(x) }; layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(6f) }
    }
    private fun list() {
        val l = can; val all = col(text("Measure", 21f, look.ink, true)); if (busy) all.addView(say("Finish your recording first. It needs the sensors to itself.").top(8f)) else if (why.isNotEmpty()) { all.addView(say(badly(why)).top(8f)); if (why == "lost") all.addView(btn("Try again", w * .56f, 48f, look.fill, look.onFill) { again() }.top(12f)) }
        else if (l == null) all.addView(say("Looking for the sensors").top(8f)) else if (l.isEmpty()) all.addView(say("This watch has none of the sensors Ledger can use here.").top(8f))
        else { What.entries.filter { it in l }.forEach { all.addView(line(it)) }; all.addView(say("For fitness and interest. None of this can diagnose anything. If you feel unwell, call 111, or 999 in an emergency.", 13f).top(12f)) }
        roll(all)
    }
    private fun again() { probe?.close(); why = ""; can = null; probe = open(this) { hear(it) }; show() }

    fun pick(x: What) {
        what = x; if (!x.may(this)) return requestPermissions(arrayOf(x.need), 7)
        val who = glimpse.who; if (x != What.BODY) return go(); if (who == null) at = "who" else { was = who.kg.takeIf { it > 0 } ?: 70.0; kg = was; at = if (p().getBoolean("safe", false)) "kg" else "safe" }; show()
    }
    @Deprecated("Still how it is asked.") override fun onRequestPermissionsResult(n: Int, p: Array<String>, r: IntArray) { @Suppress("DEPRECATION") super.onRequestPermissionsResult(n, p, r); if (n != 7 || r.isEmpty()) return; if (what.may(this)) pick(what) else fail(badly("perm")) }
    private fun who() = roll(col(icon(R.drawable.ic_phone, look.accent), text("One thing first", 19f, look.ink, true).top(6f), say("A body scan needs your height, age and sex. Add them in Ledger on your phone, in your food targets, then come back.").top(6f), btn("Back", w * .5f, 48f, look.raised, look.ink) { at = "list"; show() }.top(12f)))
    private fun safe() = roll(col(text("Before you start", 19f, look.ink, true), say("This sends a very small current through your body.").top(6f), say("Do not use it if you have a pacemaker or anything else electrical implanted, or if you are pregnant.", 15f, look.ink).top(8f), say("It is less accurate if you are under 20.", 13f).top(8f), btn("That is fine for me", w * .72f, 48f, look.fill, look.onFill) { p().edit().putBoolean("safe", true).apply(); at = "kg"; show() }.top(12f), btn("Not for me", w * .5f, 44f, Color.BLACK, look.mut) { at = "list"; show() }.top(4f)))
    /** A small watch, or large text: only what is needed fits. */
    private val tight get() = w / resources.configuration.fontScale < 190
    private var big: TextView? = null
    private fun shift(d: Double) { kg = (Math.round((kg + d) * 10) / 10.0).coerceIn(30.0, 250.0); big?.text = "${kg.one()} kg" }
    private fun weigh() {
        big = text("${kg.one()} kg", if (tight) 28f else 34f, look.ink, true, 1); val b = if (tight) 44f else 48f; val near = if (tight) 2f else 8f
        page.addView(col(text("Your weight now", if (tight) 13f else 15f, look.mut), row(listOf(btn("−", b, b, look.raised, look.ink, "Half a kilo less", 22f) { shift(-.5) }, btn("+", b, b, look.raised, look.ink, "Half a kilo more", 22f) { shift(.5) }), 14f).top(near), big!!.top(near), if (tight) null else text("Turn the edge for tenths", 13f, look.mut).top(2f), btn("Start", w * .46f, b, look.fill, look.onFill) { go() }.top(near)), FrameLayout.LayoutParams(px(w * .8f), -2, Gravity.CENTER))
    }
    override fun onGenericMotionEvent(e: MotionEvent): Boolean { if (at == "kg" && e.action == MotionEvent.ACTION_SCROLL && e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) { shift(if (e.getAxisValue(MotionEvent.AXIS_SCROLL) < 0) .1 else -.1); return true }; return super.onGenericMotionEvent(e) }

    private val late = Runnable { fail(if (what == What.BODY && hint.isNotEmpty() || what == What.ECG) hint.ifEmpty { "Touch the top button and keep still" } else "It took too long. Wear the watch tighter and try again") }
    private fun go() {
        val x = probe ?: return fail(badly("lost")); at = "run"; got = emptyMap(); part = 0f; n = 0; skip = Trace.IN; over = 0; hard = false; raw = FloatArray(Trace.IN * 30)
        hint = when (what) { What.BODY -> "Middle and ring finger on the two side buttons"; What.OX -> "Rest your arm on a table, by your heart, and keep still"; What.SKIN -> "Keep the watch snug"; What.ECG -> "Rest your arm. Touch the top button lightly with your other hand" }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); began = System.currentTimeMillis(); main.removeCallbacksAndMessages(null); main.postDelayed(late, what.secs * 1000L); show(); x.start(what, glimpse.who?.let { Who(it.cm, kg.takeIf { k -> k > 0 } ?: it.kg, it.male, it.age) }); if (what == What.OX || what == What.SKIN) main.post(tick)
    }
    private var began = 0L
    /** Blood oxygen gives no progress of its own, so the ring follows the half minute it usually takes. */
    private val tick = object : Runnable { override fun run() { if (at != "run") return; val s = (System.currentTimeMillis() - began) / 1000f; move((s / if (what == What.OX) 32 else 6).coerceAtMost(.97f)); main.postDelayed(this, 250) } }
    private fun move(x: Float) { part = x; ring?.setImageBitmap(art.ring(w - 6, 8f, look.accent, look.track, x)) }
    private fun running() {
        ring = ImageView(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }; page.addView(ring, FrameLayout.LayoutParams(-1, -1)); move(part); note = text(hint, 16f, look.ink, true, 5).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE; layoutParams = LinearLayout.LayoutParams(-1, -2) }
        if (what == What.ECG) wave = Wave(this, look.accent).apply { layoutParams = LinearLayout.LayoutParams(-1, px(w * .26f)); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
        page.addView(col(if (tight) null else text(what.title, 14f, look.accent, true), wave?.top(6f), note!!.top(if (tight) 4f else 8f), btn("Stop", 84f, 44f, look.raised, look.ink, "Stop measuring") { halt(); at = "list"; show() }.top(if (tight) 6f else 12f)), FrameLayout.LayoutParams(px(w * .72f), -2, Gravity.CENTER))
    }
    private fun tell(t: String) { if (t != hint) { hint = t; note?.text = t } }
    private fun halt() { main.removeCallbacksAndMessages(null); probe?.stop(); window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    private fun fail(t: String) { halt(); hint = t; at = "bad"; buzz(longArrayOf(0, 90, 90, 90)); show() }
    private fun bad() = roll(col(text("Not this time", 19f, look.ink, true), say(hint).top(6f), btn("Try again", w * .56f, 48f, look.fill, look.onFill) { pick(what) }.top(12f), btn("Back", w * .5f, 44f, Color.BLACK, look.mut) { at = "list"; show() }.top(4f)))
    private fun buzz(l: LongArray) = getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createWaveform(l, -1))
    private fun keep(v: Map<String, Double>) { halt(); got = v; at = "done"; if (what != What.ECG) Hold.tap(this, Taps.read(v)); buzz(longArrayOf(0, 200, 100, 200)); show() }

    private val afresh = Runnable { if (at == "run" && what == What.BODY) probe?.start(what, glimpse.who?.let { Who(it.cm, kg, it.male, it.age) }) }
    private var full: Bit.Body? = null
    private val enough = Runnable { full?.let { if (at == "run") body(it) } }
    fun hear(b: Bit) {
        if (b is Bit.Can) { can = b.l; if (at == "list") show(); return }
        if (b is Bit.Bad) { if (at == "run") fail(badly(b.why)) else { why = b.why; if (at == "list") show() }; if (b.why == "lost") can = null; return }
        if (at != "run") return
        when (b) {
            is Bit.Body -> if (what == What.BODY) {
                // Samsung stops at the first slip, so it is set going again once there has been time to read what to do.
                if (b.status != 0) { full = null; tell(bodyHint(b.status)); move(0f); main.removeCallbacks(enough); main.removeCallbacks(afresh); if (b.status == 18) return fail(bodyHint(18)); main.postDelayed(afresh, 1800) }
                else { main.removeCallbacks(afresh); tell("Hold it there"); move((b.part / 100).toFloat().coerceIn(part, 1f)); if ((b.v["fat"] ?: 0.0) > 0) { full = b; main.removeCallbacks(enough); if (b.part >= 99.5 || b.part <= 0) body(b) else main.postDelayed(enough, 3000) } }
            }
            is Bit.Ox -> if (what == What.OX) { if (b.status == 2 && b.v in 60..100) keep(mapOf("spo2" to b.v.toDouble())) else if (b.status < 0) fail(oxHint(b.status)) }
            is Bit.Skin -> if (what == What.SKIN && b.ok && b.c in 15.0..42.0) keep(mapOf("skint" to Math.round(b.c * 10) / 10.0))
            is Bit.Ecg -> if (what == What.ECG) ecg(b)
            else -> {}
        }
    }
    private fun body(b: Bit.Body) { full = null; val v = b.v.filter { it.value > 0 }.mapValues { Math.round(it.value * 10) / 10.0 }.toMutableMap(); if (abs(kg - was) >= .05 || (glimpse.who?.kg ?: 0.0) <= 0) v["kg"] = kg; keep(v) }
    /** Counts only while a finger is on the button. Lifting it starts the half minute again, as a trace with a gap in it is no use. */
    private fun ecg(b: Bit.Ecg) {
        if (b.off != 0) { if (n > 0 || skip < Trace.IN) { n = 0; skip = Trace.IN; over = 0; move(0f); wave?.x = FloatArray(0) }; tell("Touch the top button lightly with your other hand"); return }
        for (v in b.mv) { if (skip > 0) { skip--; continue }; if (n < raw.size) { raw[n++] = v; if (b.hi != null && v >= b.hi || b.lo != null && v <= b.lo) over++ } }
        if (over > Trace.IN) { n = 0; skip = Trace.IN * 2; over = 0; hard = true; move(0f) }; if (hard && n < Trace.IN) return tell("Press more lightly and keep still"); hard = false
        tell("Keep still, ${(raw.size - n + Trace.IN - 1) / Trace.IN} seconds"); move(n / raw.size.toFloat()); wave?.x = Trace.ready(raw.copyOfRange(max(0, n - Trace.IN * 5), n))
        if (n == raw.size) { val x = Trace.ready(raw); val (t, uv) = Trace.pack(x); shape = x; Hold.tap(this, Taps.ecg(t, uv, Trace.OUT)); keep(emptyMap()) }
    }
    /** Said until a clean second has gone by, so that there is time to read it. */
    private var hard = false
    private var shape = FloatArray(0)
    private fun done() {
        val rows = listOf(Triple("fat", "Body fat", "%"), Triple("smm", "Muscle", " kg"), Triple("bw", "Body water", " kg"), Triple("lean", "Lean mass", " kg"), Triple("bmr", "Energy at rest", " kcal"))
        val all = col(text(what.title, 14f, look.accent, true)); when (what) {
            What.BODY -> rows.forEach { (k, name, u) -> got[k]?.let { v -> all.addView(LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; setPadding(px(10f), 0, px(12f), 0); addView(text(name, 15f, look.mut).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f)); addView(text((if (k == "bmr") v.whole() else v.one()) + u, 17f, look.ink, true)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(9f) } }) } }
            What.OX -> { all.addView(text("${got["spo2"]!!.whole()}%", 48f, look.ink, true).top(4f)); all.addView(say("Usually 95 to 100% at rest. A loose strap or cold hands can read low.").top(4f)) }
            What.SKIN -> { all.addView(text("${got["skint"]!!.one()} °C", 40f, look.ink, true).top(4f)); all.addView(say("Skin at the wrist, which is cooler than your body and follows the room. It is not a fever check.").top(4f)) }
            What.ECG -> { all.addView(Wave(this, look.accent).apply { x = shape.copyOfRange(0, min(shape.size, Trace.OUT * 3)); layoutParams = LinearLayout.LayoutParams(-1, px(w * .28f)); contentDescription = "The first three seconds of your trace" }.top(8f)); all.addView(say("Ledger only draws this. For a reading that looks for an irregular rhythm, use Samsung Health Monitor.").top(8f)) }
        }
        all.addView(say("All of it goes to Ledger on your phone.", 13f).top(10f)); all.addView(btn("Done", w * .5f, 48f, look.fill, look.onFill) { at = "list"; show() }.top(12f)); roll(all)
    }
}
