package app.ledger.fitness

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** The colours, in the dark or the light. */
class Look(val light: Boolean, accent: Int) {
    val surface = if (light) 0xFFFFFFFF.toInt() else 0xFF121A17.toInt()
    val raised = if (light) 0xFFEDF0E9.toInt() else 0xFF1F2B27.toInt()
    val ink = if (light) 0xFF14201C.toInt() else 0xFFF2F1EA.toInt()
    val mut = if (light) 0xFF53625B.toInt() else 0xFFA3B5AD.toInt()
    val track = if (light) 0xFFDDE3DA.toInt() else 0xFF2A3833.toInt()
    /** As it was chosen, for something to press. */
    val fill = accent
    val onFill = if (contrast(accent, 0xFF14160F.toInt()) >= contrast(accent, Color.WHITE)) 0xFF14160F.toInt() else Color.WHITE
    /** Darkened on white until words in it can be read. */
    val accent = generateSequence(accent) { shade(it, if (light) 0.92f else 1.08f) }.take(24).firstOrNull { contrast(it, surface) >= 4.5 } ?: ink

    companion object {
        private fun shade(c: Int, k: Float) = Color.rgb(min(255, (Color.red(c) * k).toInt() + if (k > 1) 4 else 0), min(255, (Color.green(c) * k).toInt() + if (k > 1) 4 else 0), min(255, (Color.blue(c) * k).toInt() + if (k > 1) 4 else 0))
        private fun lum(c: Int): Double { fun f(v: Int) = (v / 255.0).let { if (it <= 0.04045) it / 12.92 else ((it + 0.055) / 1.055).pow(2.4) }
            return 0.2126 * f(Color.red(c)) + 0.7152 * f(Color.green(c)) + 0.0722 * f(Color.blue(c)) }
        fun contrast(a: Int, b: Int): Double { val x = lum(a); val y = lum(b); return (max(x, y) + 0.05) / (min(x, y) + 0.05) }
    }
}

/** Rings, bars and lines, drawn at the size they will be shown. Sizes are in dp and `k` is how many dots there are to one. */
class Draw(private val k: Float) {
    private fun make(w: Float, h: Float, f: Canvas.() -> Unit): Bitmap = Bitmap.createBitmap(max(1, (w * k).toInt()), max(1, (h * k).toInt()), Bitmap.Config.ARGB_8888).apply { density = (160 * k).toInt(); Canvas(this).run { scale(k, k); f() } }
    private fun pen(c: Int, wide: Float = 0f) = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = c; if (wide > 0) { style = Paint.Style.STROKE; strokeWidth = wide; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND } }
    private fun faint(c: Int) = Color.argb(56, Color.red(c), Color.green(c), Color.blue(c))

    /** One inside another, from the outside in. */
    fun rings(size: Float, l: List<Pair<Int, Float>>, wide: Float = size / (l.size * 3f + 2.2f), gap: Float = wide * 0.3f) = make(size, size) {
        l.forEachIndexed { i, (c, part) -> val r = size / 2 - wide / 2 - i * (wide + gap); if (r > wide / 2) arc(size, r, wide, c, faint(c), part) }
    }
    fun ring(size: Float, wide: Float, c: Int, track: Int, part: Float) = make(size, size) { arc(size, size / 2 - wide / 2, wide, c, track, part) }
    private fun Canvas.arc(size: Float, r: Float, wide: Float, c: Int, track: Int, part: Float) {
        val m = size / 2; drawCircle(m, m, r, pen(track, wide)); if (part <= 0f) return
        if (part >= 0.995f) drawCircle(m, m, r, pen(c, wide)) else drawArc(RectF(m - r, m - r, m + r, m + r), -90f, 360f * part, false, pen(c, wide))
    }
    fun bar(w: Float, h: Float, c: Int, track: Int, part: Float) = make(w, h) {
        drawRoundRect(0f, 0f, w, h, h / 2, h / 2, pen(track)); if (part > 0f) drawRoundRect(0f, 0f, max(h, w * part.coerceAtMost(1f)), h, h / 2, h / 2, pen(c))
    }
    /** Parts of a whole side by side, with a hair between them. */
    fun strip(w: Float, h: Float, l: List<Pair<Int, Int>>, track: Int) = make(w, h) {
        val on = l.filter { it.second > 0 }; val sum = on.sumOf { it.second }.toFloat(); val round = min(h / 2, 8f)
        clipPath(Path().apply { addRoundRect(0f, 0f, w, h, round, round, Path.Direction.CW) })
        if (sum <= 0) { drawRect(0f, 0f, w, h, pen(track)); return@make }
        var x = 0f; val room = w - 2f * (on.size - 1); for ((c, n) in on) { val s = room * n / sum; drawRect(x, 0f, x + s, h, pen(c)); x += s + 2f }
    }
    /** A trend. It never makes a wobble of a few grams look like a cliff: `least` is the smallest range shown. */
    fun line(w: Float, h: Float, pts: List<Double>, c: Int, least: Double, wide: Float = 2.5f) = make(w, h) {
        if (pts.size < 2) return@make
        val lo = pts.min(); val hi = pts.max(); val range = max(least, hi - lo); val mid = (lo + hi) / 2; val edge = wide * 1.6f
        fun x(i: Int) = edge + (w - 2 * edge) * i / (pts.size - 1)
        fun y(v: Double) = (h / 2 - (v - mid) / range * (h - 2 * edge)).toFloat()
        val p = Path().apply { pts.forEachIndexed { i, v -> if (i == 0) moveTo(x(0), y(v)) else { val a = x(i - 1); val b = x(i); cubicTo((a + b) / 2, y(pts[i - 1]), (a + b) / 2, y(v), b, y(v)) } } }
        drawPath(Path(p).apply { lineTo(x(pts.size - 1), h); lineTo(x(0), h); close() }, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = LinearGradient(0f, 0f, 0f, h, Color.argb(70, Color.red(c), Color.green(c), Color.blue(c)), Color.argb(0, Color.red(c), Color.green(c), Color.blue(c)), Shader.TileMode.CLAMP) })
        drawPath(p, pen(c, wide)); drawCircle(x(pts.size - 1), y(pts.last()), wide * 1.5f, pen(c))
    }
    fun pill(w: Float, h: Float, c: Int, round: Float = h / 2) = make(w, h) { drawRoundRect(0f, 0f, w, h, round, round, pen(c)) }
    /** Filled with a tick, or an empty circle. `now` puts a line round it. */
    fun tick(size: Float, on: Boolean, c: Int, mark: Int, track: Int, now: Int? = null) = make(size, size) {
        val m = size / 2; val r = m - if (now != null) size * 0.12f else size * 0.04f
        if (now != null) drawCircle(m, m, m - size * 0.03f, pen(now, size * 0.055f))
        if (on) { drawCircle(m, m, r, pen(c)); val s = r * 0.42f; drawPath(Path().apply { moveTo(m - s, m + s * 0.05f); lineTo(m - s * 0.25f, m + s * 0.75f); lineTo(m + s, m - s * 0.7f) }, pen(mark, size * 0.09f)) } else drawCircle(m, m, r, pen(track))
    }
    /** An empty box or a ticked one, for something to tick. */
    fun box(size: Float, on: Boolean, c: Int, mark: Int, line: Int) = if (on) tick(size, true, c, mark, line) else make(size, size) { drawCircle(size / 2, size / 2, size * 0.42f, pen(line, size * 0.09f)) }
}
