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
class Look(val light: Boolean, colour: Int, plain: Boolean = false, bare: Boolean = false) {
    val surface = if (light) 0xFFFFFFFF.toInt() else 0xFF121A17.toInt()
    val raised = if (light) 0xFFEDF0E9.toInt() else 0xFF1F2B27.toInt()
    val ink = if (light) 0xFF14201C.toInt() else 0xFFF2F1EA.toInt()
    val mut = if (light) (if (bare) 0xFF2B3A33 else 0xFF53625B).toInt() else (if (bare) 0xFFDDE5DF else 0xFFA3B5AD).toInt()
    val track = if (bare) (if (light) 0x33000000 else 0x66000000) else if (light) 0xFFDDE3DA.toInt() else 0xFF2A3833.toInt()
    /** Plain uses the colour of the words where the chosen colour would be. */
    private val accentOf = if (plain) ink else colour
    /** As it was chosen, for something to press. */
    val fill = accentOf
    val onFill = if (contrast(accentOf, 0xFF14160F.toInt()) >= contrast(accentOf, Color.WHITE)) 0xFF14160F.toInt() else Color.WHITE
    /** Darkened on white until words in it can be read. */
    val accent = generateSequence(accentOf) { shade(it, if (light) 0.92f else 1.08f) }.take(24).firstOrNull { contrast(it, surface) >= 4.5 } ?: ink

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
    /** A bar for each day, the last one in full colour, with a faint line at the goal. A day with nothing has a dot on the ground. */
    fun bars(w: Float, h: Float, l: List<Double>, c: Int, track: Int, goal: Double = 0.0, least: Double = 0.0, soft: Int = 120) = make(w, h) {
        val top = max(max(l.maxOrNull() ?: 0.0, goal * 1.05), max(least, 1e-6)); val each = w / l.size; val bw = min(each * .62f, 16f); val round = min(bw / 2, 4f)
        l.forEachIndexed { i, v -> val x = each * i + (each - bw) / 2; val p = pen(if (i == l.size - 1) c else Color.argb(soft, Color.red(c), Color.green(c), Color.blue(c)))
            if (v <= 0) drawCircle(x + bw / 2, h - 1.5f, 1.5f, pen(track)) else { val y = (h - (v / top * (h - 1)).toFloat()).coerceAtMost(h - 3f); drawPath(Path().apply { addRoundRect(x, y, x + bw, h, floatArrayOf(round, round, round, round, 1f, 1f, 1f, 1f), Path.Direction.CW) }, p) } }
        if (goal > 0) { val y = (h - (goal / top * (h - 1)).toFloat()); var x = 0f
            while (x < w) { drawLine(x, y, min(w, x + 3f), y, pen(Color.argb(130, 255, 255, 255), 1f)); x += 6f } }
    }
    /** Days of one reading over the range that is usual, which is a band behind it. Days without one are passed over, and the last is marked. */
    fun range(w: Float, h: Float, pts: List<Double>, c: Int, lo: Double?, hi: Double?, least: Double) = make(w, h) {
        val on = pts.withIndex().filter { it.value > 0 }; if (on.isEmpty()) return@make; val a = min(on.minOf { it.value }, lo ?: 1e9); val b = max(on.maxOf { it.value }, hi ?: -1e9); val span = max(least, b - a); val mid = (a + b) / 2; val edge = 5f
        fun x(i: Int) = edge + (w - 2 * edge) * i / max(1, pts.size - 1)
        fun y(v: Double) = (h / 2 - (v - mid) / span * (h - 2 * edge)).toFloat()
        if (lo != null && hi != null) drawRoundRect(0f, y(hi), w, y(lo), 4f, 4f, pen(Color.argb(42, Color.red(c), Color.green(c), Color.blue(c))))
        for ((p, q) in on.zipWithNext()) drawLine(x(p.index), y(p.value), x(q.index), y(q.value), pen(c, 2f)); for (p in on.dropLast(1)) drawCircle(x(p.index), y(p.value), 2f, pen(c)); val z = on.last(); drawCircle(x(z.index), y(z.value), 5f, pen(Color.BLACK)); drawCircle(x(z.index), y(z.value), 3.8f, pen(c))
    }
    /** Caffeine from a few hours ago until after bed. What has been is filled in, what is to come is faint, and a line marks bed. */
    fun fade(w: Float, h: Float, x: Caf, c: Int, bed: Int, look: Look) = make(w, h) {
        val from = x.now - 300; val to = max(x.sleep + 90, x.now + 360); val dot = min(5f, h * 0.09f); val top = dot + 2; val base = h - 1.5f; val n = max(24, (w / 2).toInt())
        val v = List(n + 1) { x.at(from + (to - from) * it / n) }; val most = max(60.0, max(v.max(), x.level))
        fun px(m: Double) = ((m - from) / (to - from) * w).toFloat()
        fun py(mg: Double) = (base - mg / most * (base - top)).toFloat()
        val at = px(x.now).coerceIn(dot, w - dot)
        val line = Path().apply { v.forEachIndexed { i, mg -> val a = w * i / n; if (i == 0) moveTo(a, py(mg)) else lineTo(a, py(mg)) } }
        val under = Path(line).apply { lineTo(w, base); lineTo(0f, base); close() }
        val night = px(x.sleep); drawRect(night, 0f, w, base, pen(Color.argb(36, Color.red(bed), Color.green(bed), Color.blue(bed))))
        save(); clipRect(0f, 0f, at, h); drawPath(under, pen(Color.argb(90, Color.red(c), Color.green(c), Color.blue(c)))); restore(); save(); clipRect(at, 0f, w, h); drawPath(under, pen(Color.argb(34, Color.red(c), Color.green(c), Color.blue(c)))); restore()
        drawLine(0f, base, w, base, pen(look.track, 1.5f)); drawLine(night, 0f, night, base, pen(bed, 1.8f)); drawPath(line, pen(c, 2.4f)); drawCircle(at, py(x.level), dot + 1.5f, pen(look.surface)); drawCircle(at, py(x.level), dot, pen(look.ink))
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
    /** A soft circle for an icon to sit on. */
    fun face(size: Float, mood: Int, c: Int) = make(size, size) {
        val p = pen(c, size * .085f); val r = size / 2; drawCircle(r, r, r - p.strokeWidth / 2 - size * .02f, p); val eye = pen(c); drawCircle(size * .35f, size * .4f, size * .058f, eye); drawCircle(size * .65f, size * .4f, size * .058f, eye)
        val bend = (mood - 3) * size * .1f; val y = size * .66f - bend * .5f; drawPath(android.graphics.Path().apply { moveTo(size * .31f, y); quadTo(r, y + bend * 2, size * .69f, y) }, p)
    }
    /** Five bars that rise, with as many filled as it was hard. */
    fun effort(w: Float, h: Float, n: Int, c: Int, track: Int) = make(w, h) { val gap = w * .07f; val b = (w - gap * 4) / 5; for (i in 0..4) { val top = h * (.68f - i * .17f); drawRoundRect(i * (b + gap), top, i * (b + gap) + b, h, b * .35f, b * .35f, pen(if (i < n) c else track)) } }
    fun disc(size: Float, c: Int) = make(size, size) { drawCircle(size / 2, size / 2, size / 2, pen(Color.argb(44, Color.red(c), Color.green(c), Color.blue(c)))) }
    /** One piece for each step of the way, with the ones that are done filled in. */
    fun steps(w: Float, h: Float, n: Int, on: Int, c: Int, track: Int) = make(w, h) {
        val gap = if (n > 16) 2f else 3f; val each = (w - gap * (n - 1)) / n; val round = min(h, each) / 2
        for (i in 0 until n) drawRoundRect(i * (each + gap), 0f, i * (each + gap) + each, h, round, round, pen(if (i < on) c else track))
    }
    /** A month, starting on Monday. Soft for a day that was trained, full for a hard one, and a line round today. `words` is how much bigger the person has text. */
    fun month(w: Float, h: Float, m: Month, c: Int, look: Look, words: Float, dots: Boolean = false) = make(w, h) {
        val rows = (m.first + m.days.size + 6) / 7; val cw = w / 7; val rh = h / (rows + 0.75f); val r = min(cw, rh) * 0.46f; val size = min(13f * words, r * 1.15f); val top = rh * 0.75f
        fun say(t: String, x: Float, y: Float, k: Int, bold: Boolean, s: Float = size) { val p = pen(k).apply { textSize = s; textAlign = Paint.Align.CENTER; typeface = if (bold) android.graphics.Typeface.DEFAULT_BOLD else android.graphics.Typeface.DEFAULT }; drawText(t, x, y - (p.ascent() + p.descent()) / 2, p) }
        for (i in 0..6) say(DAYS[i], cw * (i + 0.5f), top * 0.45f, look.mut, false, min(12f * words, top * 0.8f))
        m.days.forEachIndexed { i, v ->
            val at = m.first + i; val x = cw * (at % 7 + 0.5f); val y = top + rh * (at / 7 + 0.5f); val now = i + 1 == m.today
            if (v > 0) drawCircle(x, y, r * 0.92f, pen(if (v > 1) c else Color.argb(85, Color.red(c), Color.green(c), Color.blue(c)))); if (now) drawCircle(x, y, r * 0.95f, pen(look.accent, 1.8f))
            if (r > 6.5f && !dots) say("${i + 1}", x, y, if (v > 1) (if (Look.contrast(c, 0xFF14160F.toInt()) > Look.contrast(c, Color.WHITE)) 0xFF14160F.toInt() else Color.WHITE) else if (v > 0 || now) look.ink else look.mut, v > 0 || now) else if (v == 0) drawCircle(x, y, r * 0.35f, pen(look.track))
        }
    }
    /** The front and back of the body, taken out of the wide picture the pages send and put as close and as large as there is room for. */
    fun bodies(b: Bitmap, w: Float, h: Float): Bitmap {
        val n = b.width; val all = IntArray(n * b.height); b.getPixels(all, 0, n, 0, 0, n, b.height)
        fun seen(x: Int, y: Int) = all[y * n + x] ushr 24 > 16
        val cols = BooleanArray(n) { x -> (0 until b.height step 2).any { seen(x, it) } }; val rows = (0 until b.height).filter { y -> (0 until n step 2).any { seen(it, y) } }
        val left = cols.indexOf(true); val right = cols.lastIndexOf(true); if (left < 0 || rows.isEmpty()) return b
        // The widest empty stretch is between the two of them.
        var from = -1; var to = -1; var at = -1; for (x in left..right) if (cols[x]) { if (at >= 0 && x - at > to - from) { from = at; to = x }; at = -1 } else if (at < 0) at = x
        val parts = if (to - from < 6) listOf(left to right + 1) else listOf(left to from, to to right + 1); val tall = rows.last() + 1 - rows.first(); val wide = parts.sumOf { it.second - it.first }
        val gap = if (parts.size > 1) max(8f, w * 0.05f) else 0f; val s = min(h / tall, (w - gap) / wide)
        return make(wide * s + gap, tall * s) { var x = 0f; val p = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG); for ((a, z) in parts) { drawBitmap(b, android.graphics.Rect(a, rows.first(), z, rows.last() + 1), RectF(x, 0f, x + (z - a) * s, tall * s), p); x += (z - a) * s + gap } }
    }
}
