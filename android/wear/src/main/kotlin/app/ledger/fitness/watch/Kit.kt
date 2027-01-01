package app.ledger.fitness.watch

import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.GestureDetector
import android.view.Gravity
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import app.ledger.fitness.Draw
import app.ledger.fitness.Look
import kotlin.math.abs

/** What every page is built from. */
abstract class Kit : ComponentActivity() {
    protected val d by lazy { resources.displayMetrics.density }
    protected val w by lazy { resources.displayMetrics.widthPixels / d }
    protected val art by lazy { Draw(d) }
    protected lateinit var look: Look

    protected fun px(x: Float) = (x * d).toInt()
    protected fun text(t: String, size: Float, colour: Int = look.ink, bold: Boolean = false, lines: Int = 3) = TextView(this).apply { text = t; textSize = size; setTextColor(colour); if (bold) typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER; includeFontPadding = false; maxLines = lines; fontFeatureSettings = "tnum" }
    /** Smaller, as far as it needs to be, for all of it to fit in this much width and this many lines. */
    protected fun snug(t: String, size: Float, room: Float, lines: Int, colour: Int = look.ink, bold: Boolean = true) = text(t, size, colour, bold, lines).apply {
        var s = size; while (s > 9.5f && (android.text.StaticLayout.Builder.obtain(t, 0, t.length, paint, px(room)).build().lineCount > lines || t.split(' ').any { paint.measureText(it) > px(room) })) { s -= 0.5f; textSize = s }
    }
    protected fun pic(b: Bitmap, say: String? = null) = ImageView(this).apply { setImageBitmap(b); if (say == null) importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO else contentDescription = say }
    protected fun icon(i: Int, c: Int) = ImageView(this).apply { setImageResource(i); setColorFilter(c); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO; layoutParams = LinearLayout.LayoutParams(px(18f), px(18f)) }
    protected fun press(v: View, c: Int, round: Float, f: () -> Unit) { v.background = RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), GradientDrawable().apply { setColor(c); cornerRadius = round * d }, null); v.setOnClickListener { f() } }
    protected fun btn(t: String, wide: Float, tall: Float, fill: Int, on: Int, say: String = t, size: Float = 16f, f: () -> Unit) = snug(t, size, wide - 16, 1, on).apply { contentDescription = say; layoutParams = LinearLayout.LayoutParams(px(wide), px(tall)); press(this, fill, tall / 2, f) }
    protected fun col(vararg l: View?) = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; l.filterNotNull().forEach { addView(it) } }
    protected fun row(l: List<View>, gap: Float = 0f, even: Boolean = false) = LinearLayout(this).apply { gravity = Gravity.CENTER; isBaselineAligned = false; l.forEachIndexed { i, v -> addView(v, if (even) LinearLayout.LayoutParams(0, -2, 1f) else LinearLayout.LayoutParams(v.layoutParams?.width ?: -2, v.layoutParams?.height ?: -2).apply { if (i > 0) leftMargin = px(gap) }) } }
    protected fun <T : View> T.top(x: Float) = apply { layoutParams = LinearLayout.LayoutParams(layoutParams?.width ?: -2, layoutParams?.height ?: -2).apply { topMargin = px(x) } }
    /** A panel with its name at the top. */
    protected fun card(i: Int, c: Int, name: String, vararg l: View?) = col(row(listOf(icon(i, c), snug(name, 14f, w * .86f - 54, 1, look.mut, false)), 6f), *l).apply { background = GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d }; setPadding(px(14f), px(14f), px(14f), px(16f)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) } }

    /** A wide row to press: a picture, a name and a line under it, and what it stands at on the right. */
    protected fun line(i: Int?, name: String, sub: String = "", fill: Int = look.surface, on: Int = look.ink, right: String = "", say: String = name, tint: Int = look.accent, f: () -> Unit) = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL; minimumHeight = px(52f); setPadding(px(16f), px(8f), px(16f), px(8f)); if (i != null) addView(icon(i, if (fill == look.surface) tint else on))
        addView(col(text(name, 16f, on, true, 5).apply { gravity = Gravity.START }, if (sub.isEmpty()) null else text(sub, 13f, if (fill == look.surface) look.mut else on, lines = 5).apply { gravity = Gravity.START }.top(1f)).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(if (i != null) 12f else 2f); rightMargin = px(if (right.isEmpty()) 0f else 6f) })
        if (right.isNotEmpty()) addView(text(right, 14f, if (fill == look.surface) look.accent else on, true, 1)); contentDescription = listOf(say, sub, right).filter { it.isNotEmpty() }.joinToString(", "); press(this, fill, 26f, f); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(6f) }
    }
    /** A round button with a picture on it. */
    protected fun spot(i: Int, say: String, size: Float = 48f, fill: Int = look.raised, on: Int = look.ink, f: () -> Unit) = FrameLayout(this).apply { layoutParams = LinearLayout.LayoutParams(px(size), px(size)); addView(icon(i, on), FrameLayout.LayoutParams(px(size * .46f), px(size * .46f), Gravity.CENTER)); contentDescription = say; press(this, fill, size / 2, f) }
    /** A round button with its name under it, for a grid of them. */
    protected fun tool(i: Int, name: String, tint: Int, each: Float, f: () -> Unit) = col(FrameLayout(this).apply { layoutParams = LinearLayout.LayoutParams(px(52f), px(52f)); addView(icon(i, tint), FrameLayout.LayoutParams(px(25f), px(25f), Gravity.CENTER)); background = GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d } }, snug(name, 12.5f, each - 2, 1, look.ink, false).top(4f)).apply { setPadding(0, px(5f), 0, px(5f)); contentDescription = name; press(this, Color.BLACK, 16f, f) }
    /** One figure with its name over it, what it is out of, and a small chart beside it. */
    protected fun stat(i: Int, name: String, big: String, small: String, tint: Int, chart: Bitmap?, f: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; setPadding(px(16f), px(10f), px(14f), px(11f)); val wide = w * .86f - 30; val room = wide - if (chart != null) w * .3f + 8 else 0f
        addView(row(listOf(icon(i, tint).apply { layoutParams = LinearLayout.LayoutParams(px(15f), px(15f)) }, snug(name, 13f, wide - 22, 1, look.mut, false)), 6f).apply { gravity = Gravity.START or Gravity.CENTER_VERTICAL })
        addView(LinearLayout(this@Kit).apply { gravity = Gravity.CENTER_VERTICAL; isBaselineAligned = false
            addView(col(snug(big, 20f, room, 1).apply { gravity = Gravity.START }, if (small.isEmpty()) null else snug(small, 13f, room, 2, look.mut, false).apply { gravity = Gravity.START }.top(1f)).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f)); if (chart != null) addView(pic(chart), LinearLayout.LayoutParams(-2, -2).apply { leftMargin = px(8f) }) }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(3f) })
        contentDescription = listOf(name, big, small).filter { it.isNotEmpty() }.joinToString(", "); press(this, look.surface, 26f, f); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(6f) }
    }
    /** Five answers to how hard a workout was, a press each. */
    protected fun hardness(f: (Int) -> Unit) = col(title("How hard was it?"), *(5 downTo 1).map { n -> line(null, app.ledger.fitness.EFFORT[n - 1], listOf("You could have gone all day", "You could chat all the way", "You could say a few words", "Talking was a struggle", "You had nothing left")[n - 1]) { f(n) }.apply { addView(pic(art.effort(34f, 22f, n, look.accent, look.track)), 0, LinearLayout.LayoutParams(-2, -2).apply { rightMargin = px(10f) }) } }.toTypedArray())
    /** The name of a page that scrolls, small enough for the narrow top of the screen. */
    protected fun title(t: String) = snug(t, 21f, w * .62f, 1)
    protected fun name(t: String) = text(t, 15f, look.mut, lines = 2).apply { layoutParams = LinearLayout.LayoutParams(-1, -2) }.top(16f)
    protected fun note(t: String, colour: Int = look.mut) = text(t, 13f, colour, lines = 9).apply { layoutParams = LinearLayout.LayoutParams(-1, -2); setPadding(px(10f), px(8f), px(10f), 0) }

    /** For a page with steps of its own: a swipe to the right goes back one step, where it would otherwise close the page. Its theme has the watch's own swipe turned off. */
    protected open val steps = false
    private val swipes by lazy { GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() { override fun onFling(a: MotionEvent?, b: MotionEvent, x: Float, y: Float): Boolean { if (a == null || x < 350 * d || abs(y) > x * .7f || b.x - a.x < w * .22f * d) return false; @Suppress("DEPRECATION") onBackPressed(); return true } }) }
    override fun dispatchTouchEvent(e: MotionEvent): Boolean { if (steps && swipes.onTouchEvent(e)) { val c = MotionEvent.obtain(e).apply { action = MotionEvent.ACTION_CANCEL }; super.dispatchTouchEvent(c); c.recycle(); return true }; return super.dispatchTouchEvent(e) }

    /* ---------- a figure that is set with + and -, or by turning the bezel ---------- */
    /** What one click of the bezel does on a page that does not scroll: 1 or -1. */
    var turn: ((Int) -> Unit)? = null
    private var turned = 0f; private var turnedAt = 0L
    protected fun feel(ms: Long = 0) = getSystemService(Vibrator::class.java).vibrate(if (ms > 0) VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE) else VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK))
    override fun onGenericMotionEvent(e: MotionEvent): Boolean {
        val f = turn; if (f != null && e.action == MotionEvent.ACTION_SCROLL && e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) { val now = System.currentTimeMillis(); if (now - turnedAt > 600) turned = 0f; turnedAt = now; turned -= e.getAxisValue(MotionEvent.AXIS_SCROLL); if (abs(turned) >= .9f) { val n = if (turned > 0) 1 else -1; turned = 0f; f(n) }; return true }
        return super.onGenericMotionEvent(e)
    }
    /** `move` changes the figure by so many steps and `say` gives it in words. Holding a button keeps it going. */
    protected fun dial(size: Float, wide: Float, what: String, say: () -> String, button: Float = 48f, move: (Int) -> Unit): View {
        val n = text(say(), size, look.ink, true, 1); fun fit() { val t = say(); n.text = t; var s = size; n.textSize = s; while (s > 10f && n.paint.measureText(t) > px(wide - 2 * button - 6)) { s -= 1f; n.textSize = s }; n.contentDescription = "$what, $t" }
        fun go(by: Int) { val was = say(); move(by); if (say() != was) { feel(); fit() } }; turn = { go(it) }; fit()
        fun end(t: String, by: Int, s: String) = text(t, 26f, look.ink, true).apply { layoutParams = LinearLayout.LayoutParams(px(button), px(button)); contentDescription = s; press(this, look.raised, button / 2) { go(by) }; setOnLongClickListener { v -> var k = 0; v.post(object : Runnable { override fun run() { if (v.isPressed && v.isAttachedToWindow) { go(by); v.postDelayed(this, if (k++ > 12) 45 else 110) } } }); true } }
        return LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(end("\u2212", -1, "Less $what")); addView(n, LinearLayout.LayoutParams(0, -2, 1f)); addView(end("+", 1, "More $what")); layoutParams = LinearLayout.LayoutParams(px(wide), -2) }
    }
    /** Puts things in the middle of a round screen, a little smaller where they would not fit. */
    protected fun centre(page: FrameLayout, wide: Float, vararg l: View?) {
        val box = col(*l); val across = px(w * wide); box.measure(View.MeasureSpec.makeMeasureSpec(across, View.MeasureSpec.EXACTLY), 0); val s = (w * .8f * d / box.measuredHeight).coerceAtMost(1f); box.scaleX = s; box.scaleY = s
        page.addView(box, FrameLayout.LayoutParams(across, box.measuredHeight, Gravity.CENTER).apply { val off = minOf(0, (px(w) - box.measuredHeight) / 2); topMargin = off; bottomMargin = off })
    }
    /** A list that scrolls by finger or bezel, clear of the curve at both ends. */
    protected fun list(page: FrameLayout, all: LinearLayout, at: Int = 0): ScrollView {
        turn = null; all.setPadding(px(w * 0.07f), px(w * 0.16f), px(w * 0.07f), px(w * 0.24f))
        val s = ScrollView(this).apply { isVerticalScrollBarEnabled = true; isFocusable = true; isFocusableInTouchMode = true; addView(all, ViewGroup.LayoutParams(-1, -2)) }; page.addView(s); s.requestFocus(); s.post { s.scrollTo(0, at) }; return s
    }
}
