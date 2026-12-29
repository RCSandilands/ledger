package app.ledger.fitness.watch

import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.view.Gravity
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import app.ledger.fitness.Draw
import app.ledger.fitness.Look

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
        var s = size; while (s > 11f && (android.text.StaticLayout.Builder.obtain(t, 0, t.length, paint, px(room)).build().lineCount > lines || t.split(' ').any { paint.measureText(it) > px(room) })) { s -= 0.5f; textSize = s }
    }
    protected fun pic(b: Bitmap, say: String? = null) = ImageView(this).apply { setImageBitmap(b); if (say == null) importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO else contentDescription = say }
    protected fun icon(i: Int, c: Int) = ImageView(this).apply { setImageResource(i); setColorFilter(c); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO; layoutParams = LinearLayout.LayoutParams(px(18f), px(18f)) }
    protected fun press(v: View, c: Int, round: Float, f: () -> Unit) { v.background = RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), GradientDrawable().apply { setColor(c); cornerRadius = round * d }, null); v.setOnClickListener { f() } }
    protected fun btn(t: String, wide: Float, tall: Float, fill: Int, on: Int, say: String = t, size: Float = 16f, f: () -> Unit) = snug(t, size, wide - 16, 1, on).apply { contentDescription = say; layoutParams = LinearLayout.LayoutParams(px(wide), px(tall)); press(this, fill, tall / 2, f) }
    protected fun col(vararg l: View?) = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; l.filterNotNull().forEach { addView(it) } }
    protected fun row(l: List<View>, gap: Float = 0f, even: Boolean = false) = LinearLayout(this).apply { gravity = Gravity.CENTER; isBaselineAligned = false; l.forEachIndexed { i, v -> addView(v, if (even) LinearLayout.LayoutParams(0, -2, 1f) else LinearLayout.LayoutParams(v.layoutParams?.width ?: -2, v.layoutParams?.height ?: -2).apply { if (i > 0) leftMargin = px(gap) }) } }
    protected fun <T : View> T.top(x: Float) = apply { layoutParams = LinearLayout.LayoutParams(layoutParams?.width ?: -2, layoutParams?.height ?: -2).apply { topMargin = px(x) } }
    /** A panel with its name at the top. */
    protected fun card(i: Int, c: Int, name: String, vararg l: View?) = col(row(listOf(icon(i, c), text(name, 14f, look.mut, lines = 1)), 6f), *l).apply { background = GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d }; setPadding(px(14f), px(14f), px(14f), px(16f)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) } }
}
