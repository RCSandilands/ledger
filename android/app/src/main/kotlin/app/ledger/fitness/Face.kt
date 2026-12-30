package app.ledger.fitness

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.os.Handler
import android.os.Looper
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Date
import org.json.JSONObject
import kotlin.math.min

/** What is going on in the open workout or sauna timer at this moment. The notification, the widget and the locked screen all say the same. */
class Turn(w: JSONObject, now: Long = System.currentTimeMillis()) {
    val heat = w.optString("kind") == "heat"
    private val hold = w.optLong("hold"); private val rest = w.optLong("rest")
    val holding = hold > now + 1000; val resting = !holding && rest > now + 1000; val held = !holding && !resting && w.optLong("held") > 0; val done = w.optBoolean("done")
    val until = if (holding) hold else if (resting) rest else 0L
    val start = w.optLong("start"); val n = w.optInt("n"); val of = w.optInt("of")
    private val set = w.optString("s")
    val title: String = if (holding) w.optString("what") else w.optString("t")
    val say = when { holding -> w.optString("say").ifEmpty { "Hold until the time is up" }; resting -> "Rest, then ${set.replaceFirstChar { it.lowercase() }}"; held -> "Paused. $set"; else -> set }
    /** For where the word Rest or Paused already stands above it. */
    val plain = if (resting || held) set else say
    val sum = if (heat || of < 1) "" else "$n of $of sets done"
    val part = w.optLong("total").let { t -> if (until == 0L || t <= 0) 1f else ((until - now) / 1000f / t).coerceIn(0f, 1f) }
    /** What can be pressed: what to do, and the words on it. */
    val acts: List<Pair<String, String>> = when { holding || held -> emptyList(); resting -> listOf("skip" to "Skip rest", "more" to "+30 seconds"); !done -> listOf("set" to "Set done"); else -> emptyList() }
    companion object { fun of(c: Context) = Alerts.current(c)?.let { Turn(it) } }
}

/** A countdown that covers Ledger while the phone is locked. It says nothing that the notification does not, and nothing behind it can be reached. */
class Face(c: Context, private val press: (String) -> Unit, private val open: () -> Unit, private val still: () -> Boolean) : FrameLayout(c) {
    private val d = resources.displayMetrics.density; private val ticks = Handler(Looper.getMainLooper()); private var last = ""
    private val accent = Store.glimpse(c).accent
    private fun px(v: Float) = (v * d).toInt()
    private fun words(size: Float, colour: Int, bold: Boolean = false) = TextView(context).apply { textSize = size; setTextColor(colour); gravity = Gravity.CENTER; if (bold) typeface = Typeface.DEFAULT_BOLD; fontFeatureSettings = "tnum"; includeFontPadding = false }
    private val clock = words(20f, MUT, true); private val big = words(70f, INK, true); private val over = words(17f, MUT, true)
    private val name = words(26f, INK, true).apply { maxLines = 2 }; private val say = words(18f, MUT).apply { maxLines = 3; setPadding(0, px(8f), 0, 0) }; private val sum = words(16f, MUT).apply { setPadding(0, px(8f), 0, 0) }
    private val acts = LinearLayout(c).apply { gravity = Gravity.CENTER }
    private val ring = object : View(c) {
        var part = 1f; var on = false; private val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
        override fun onDraw(v: Canvas) { val t = 10 * d; p.strokeWidth = t; p.color = TRACK; val r = min(width, height) / 2f - t; val x = width / 2f; val y = height / 2f; v.drawCircle(x, y, r, p); if (on && part > 0.002f) { p.color = accent; v.drawArc(x - r, y - r, x + r, y + r, -90f, 360 * part, false, p) } }
    }
    private val tick = object : Runnable { override fun run() { draw(); if (!still()) return; ticks.postDelayed(this, 250) } }

    init {
        setBackgroundColor(Color.BLACK); isClickable = true; isFocusable = true
        val size = min(px(270f), (resources.displayMetrics.widthPixels * 0.72f).toInt()).let { min(it, (resources.displayMetrics.heightPixels * 0.42f).toInt()) }
        big.setAutoSizeTextTypeUniformWithConfiguration(24, 84, 2, TypedValue.COMPLEX_UNIT_SP); big.maxLines = 1
        val mid = FrameLayout(c).apply {
            addView(ring, LayoutParams(-1, -1))
            addView(LinearLayout(c).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; setPadding(px(30f), 0, px(30f), 0); addView(over); addView(big, LinearLayout.LayoutParams(-1, (size * 0.34f).toInt())) }, LayoutParams(-1, -1))
        }
        fun gap(k: Float) = View(c).also { it.layoutParams = LinearLayout.LayoutParams(1, 0, k) }
        addView(LinearLayout(c).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; setPadding(px(24f), px(28f), px(24f), px(20f))
            addView(clock); addView(gap(1f)); addView(mid, LinearLayout.LayoutParams(size, size)); addView(gap(0.5f)); addView(name, LinearLayout.LayoutParams(-1, -2)); addView(say, LinearLayout.LayoutParams(-1, -2)); addView(sum); addView(gap(1f))
            addView(acts, LinearLayout.LayoutParams(-1, -2)); addView(button("Open Ledger", 0, INK) { open() }, LinearLayout.LayoutParams(-1, px(56f)).apply { topMargin = px(8f) })
        }, LayoutParams(-1, -1))
    }
    private fun button(t: String, back: Int, ink: Int, then: () -> Unit) = words(17f, ink, true).apply {
        text = t; minHeight = px(56f); setPadding(px(10f), px(6f), px(10f), px(6f)); isClickable = true; isFocusable = true
        val shape = GradientDrawable().apply { cornerRadius = 28 * d; setColor(back) }; val mask = GradientDrawable().apply { cornerRadius = 28 * d; setColor(Color.WHITE) }
        background = RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), shape, mask); setOnClickListener { then() }
        accessibilityDelegate = object : AccessibilityDelegate() { override fun onInitializeAccessibilityNodeInfo(v: View, i: AccessibilityNodeInfo) { super.onInitializeAccessibilityNodeInfo(v, i); i.className = "android.widget.Button" } }
    }
    /** Says how things stand now. Only what has changed is touched, so a screen reader is left in peace. */
    fun draw() {
        val now = System.currentTimeMillis(); val x = Turn.of(context); clock.text = DateFormat.getTimeFormat(context).format(Date(now))
        val s = if (x == null) 0 else if (x.until > 0) (x.until - now + 999) / 1000 else (now - x.start) / 1000
        big.text = if (x == null) "Done" else if (x.held) "Paused" else span(s); ring.part = x?.part ?: 0f; ring.on = x != null && x.until > 0; ring.invalidate()
        val k = if (x == null) "" else "${x.title}|${x.say}|${x.sum}|${x.acts}"; if (k == last && x != null) return; last = k
        over.text = when { x == null || x.held -> ""; x.resting -> "Rest"; x.holding -> "Left"; else -> "Workout" }; over.visibility = if (over.text.isEmpty()) GONE else VISIBLE
        name.text = x?.title ?: "Nothing is running"; say.text = x?.plain ?: ""; sum.text = x?.sum ?: ""; sum.visibility = if (sum.text.isEmpty()) GONE else VISIBLE
        val look = Look(false, accent); acts.removeAllViews()
        x?.acts?.forEachIndexed { i, (what, t) -> acts.addView(button(t, if (i == 0) look.fill else TRACK, if (i == 0) look.onFill else INK) { press(what); draw() }, LinearLayout.LayoutParams(0, -2, 1f).apply { if (i > 0) marginStart = px(12f) }) }
    }
    override fun onAttachedToWindow() { super.onAttachedToWindow(); tick.run() }
    override fun onDetachedFromWindow() { ticks.removeCallbacks(tick); super.onDetachedFromWindow() }
    /** Nothing goes through to the pages behind. */
    override fun onTouchEvent(e: MotionEvent) = true
    companion object {
        private const val INK = 0xFFF2F1EA.toInt(); private const val MUT = 0xFFA3B5AD.toInt(); private const val TRACK = 0xFF24302C.toInt()
        fun span(s: Long): String { val v = s.coerceAtLeast(0); return if (v >= 3600) "%d:%02d:%02d".format(v / 3600, v / 60 % 60, v % 60) else "%d:%02d".format(v / 60, v % 60) }
    }
}
