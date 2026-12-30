package app.ledger.fitness

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.SizeF
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.min

/** How one widget looks: what is behind it, and whether it uses the colour chosen in Ledger. Opened by the home screen, and again by holding the widget. */
class LookActivity : Activity() {
    private var id = 0; private lateinit var kind: Kind; private var back = "solid"; private var plain = false; private var tint = 0; private lateinit var show: FrameLayout
    private val d by lazy { resources.displayMetrics.density }
    private fun px(x: Float) = (x * d).toInt()

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); id = intent?.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0) ?: 0; val out = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id); setResult(RESULT_CANCELED, out)
        val at = if (id == 0) null else AppWidgetManager.getInstance(this).getAppWidgetInfo(id)?.provider?.takeIf { it.packageName == packageName }?.className
        kind = Widgets.KINDS.firstOrNull { it.at.name == at } ?: return finish()
        val now = Store.style(this, id); back = b?.getString("back") ?: now.back; plain = b?.getBoolean("plain") ?: now.plain; tint = b?.getInt("tint") ?: now.tint
        show = FrameLayout(this).apply { background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(0xFF2E5E74.toInt(), 0xFF6B7F6A.toInt(), 0xFFB07A4C.toInt())).apply { cornerRadius = 28 * d }; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS }
        fun words(t: String, size: Float, bold: Boolean = false, c: Int = getColor(R.color.ink)) = TextView(this).apply { text = t; textSize = size; setTextColor(c); if (bold) typeface = Typeface.DEFAULT_BOLD }
        fun pick(l: List<Triple<String, String, Boolean>>, then: (String) -> Unit) = RadioGroup(this).apply {
            l.forEach { (k, t, on) -> addView(RadioButton(context).apply { text = t; textSize = 16f; setTextColor(getColor(R.color.ink)); minHeight = px(48f); setPadding(px(8f), 0, 0, 0); id = View.generateViewId(); isChecked = on; setOnCheckedChangeListener { _, yes -> if (yes) { then(k); preview() } } }, ViewGroup.LayoutParams(-1, -2)) }
        }
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(px(20f), px(24f), px(20f), px(24f))
            addView(words("Widget style", 24f, true)); addView(show, LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(16f) })
            addView(words("Background", 17f, true).apply { setPadding(0, px(22f), 0, px(4f)) }); addView(pick(listOf(Triple("solid", "Solid", back == "solid"), Triple("clear", "See-through", back == "clear"), Triple("none", "None", back == "none"))) { back = it })
            addView(words("Colour", 17f, true).apply { setPadding(0, px(16f), 0, px(4f)) }); addView(pick(listOf(Triple("a", "The colour you chose in Ledger", !plain && tint == 0), Triple("p", "Plain", plain)) + TINTS.map { (t, v) -> Triple(t, t, !plain && tint == v) }) { plain = it == "p"; tint = TINTS.firstOrNull { t -> t.first == it }?.second ?: 0 })
            addView(words("Save", 17f, true, 0xFF14160F.toInt()).apply {
                gravity = Gravity.CENTER; background = GradientDrawable().apply { setColor(getColor(R.color.gold)); cornerRadius = 26 * d }; isClickable = true; isFocusable = true; accessibilityDelegate = object : View.AccessibilityDelegate() { override fun onInitializeAccessibilityNodeInfo(v: View, i: android.view.accessibility.AccessibilityNodeInfo) { super.onInitializeAccessibilityNodeInfo(v, i); i.className = "android.widget.Button" } }
                setOnClickListener { Store.style(context, this@LookActivity.id, Style(back, plain, tint)); Widgets.redraw(context, kind.id); setResult(RESULT_OK, out); finish() }
            }, LinearLayout.LayoutParams(-1, px(52f)).apply { topMargin = px(24f) })
        }
        setContentView(ScrollView(this).apply { isFillViewport = true; fitsSystemWindows = true; setBackgroundColor(getColor(R.color.bg)); addView(page) }); preview()
    }
    override fun onSaveInstanceState(b: Bundle) { super.onSaveInstanceState(b); b.putString("back", back); b.putBoolean("plain", plain); b.putInt("tint", tint) }
    private val TINTS = listOf("Blue" to Glimpse.BLUE, "Green" to Glimpse.GREEN, "Orange" to Glimpse.ORANGE, "Violet" to Glimpse.VIOLET, "Yellow" to Glimpse.GOLD)

    private fun preview() {
        val w = min(kind.w, resources.displayMetrics.widthPixels / d - 72); val h = min(kind.h, 220f)
        val v = Widgets.views(this, kind, Store.glimpse(this), listOf(SizeF(w, h)), Style(back, plain, tint)).apply(applicationContext, show); quiet(v)
        show.removeAllViews(); show.addView(v, FrameLayout.LayoutParams(px(w), px(h), Gravity.CENTER).apply { topMargin = px(16f); bottomMargin = px(16f) })
    }
    /** It is only there to look at. */
    private fun quiet(v: View) { v.setOnClickListener(null); v.isClickable = false; if (v is ViewGroup) for (i in 0 until v.childCount) quiet(v.getChildAt(i)) }
}
