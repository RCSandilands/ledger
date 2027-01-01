package app.ledger.fitness.watch

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.view.View
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin

val ZONE = intArrayOf(0xFF6B58B8.toInt(), 0xFF8472D6.toInt(), 0xFF9D92F0.toInt(), 0xFFBDB5F6.toInt(), 0xFFE4DFFD.toInt())
val ZONES = listOf("Very light", "Light", "Moderate", "Hard", "Very hard")
private const val INK = 0xFFF2F1EA.toInt()
private const val MUT = 0xFFA3B5AD.toInt()
private const val TRACK = 0xFF2A3833.toInt()

/** The figures while something is being recorded, one page at a time. Drawn by hand, as it changes every second for hours. */
class RunFace(c: Context) : View(c) {
    var t: Tally? = null
    var accent = 0xFFF4C02E.toInt()
    var page = "main"
    /** Dim, thin and still, for when the wrist is down. */
    var dim = false
    private var shift = 0f
    fun still(on: Boolean) { dim = on; shift = if (on) ((System.currentTimeMillis() / 60_000) % 4 - 1.5f) * 1.5f else 0f; invalidate() }

    private val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { fontFeatureSettings = "tnum" }
    private var u = 1f
    private val big = resources.configuration.fontScale.coerceIn(1f, 1.15f)
    private fun Canvas.say(s: String, x: Float, y: Float, size: Float, c: Int = INK, bold: Boolean = false, room: Float = 210f, at: Paint.Align = Paint.Align.CENTER) {
        p.reset(); p.isAntiAlias = true; p.fontFeatureSettings = "tnum"; p.color = if (dim && c != INK) MUT else c; p.textAlign = at; p.typeface = if (bold && !dim) Typeface.DEFAULT_BOLD else Typeface.DEFAULT; p.textSize = size * u * (if (size < 22) big else 1f)
        val wide = p.measureText(s); if (wide > room * u) p.textSize *= room * u / wide; drawText(s, x * u, y * u, p)
    }
    private fun pen(c: Int, wide: Float = 0f) = p.apply { reset(); isAntiAlias = true; color = c; if (wide > 0) { style = Paint.Style.STROKE; strokeWidth = wide * u; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND } }
    private fun Canvas.arc(from: Float, sweep: Float, c: Int, wide: Float, r: Float = 107f) = drawArc(RectF((113 - r) * u, (113 - r) * u, (113 + r) * u, (113 + r) * u), from, sweep, false, pen(c, wide))
    private fun Canvas.two(l: List<Pair<String, String>>, y: Float, size: Float = 25f) { val x = if (l.size == 1) listOf(113f) else if (l.size == 2) listOf(68f, 158f) else listOf(48f, 113f, 178f); l.forEachIndexed { i, (v, n) -> say(v, x[i], y, size, INK, true, if (l.size == 3) 60f else 84f); say(n, x[i], y + 16f, 13f, MUT, room = if (l.size == 3) 62f else 84f) } }

    /** The pages worth showing for what is being done. */
    fun pages(t: Tally): List<String> = listOfNotNull("main", if (t.segs.isNotEmpty()) "plan" else null, if (t.sort.far) "pace" else null, "heart", if (t.sort.far) "km" else null, if (t.sort.out) "route" else null, "more")
    /** What a page says, for someone who has it read out. */
    fun said(t: Tally, now: Long): String = when (page) {
        "pace" -> "${if (t.sort.wheels) "Speed" else "Pace"} ${pace(t.speed(now), t.sort.wheels)}, average ${pace(t.mean, t.sort.wheels)}" + (t.target?.let { ", aim for ${it.text}" } ?: "") + (t.side(now)?.let { ", ${SIDE[it]!!.second}" } ?: "")
        "heart" -> "Heart rate ${t.beat(now)}, average ${t.hrAvg}, highest ${t.hrTop}"
        "km" -> t.splits.mapIndexed { i, s -> "Kilometre ${i + 1}, ${clock(s.secs)}" }.takeLast(5).joinToString(". ").ifEmpty { "No kilometres yet" }
        "plan" -> t.segs.getOrNull(t.seg)?.let { x -> "${x.name}${t.rep()?.let { " ${it.first} of ${it.second}" }.orEmpty()}, ${t.left(now)?.let { (l, m) -> if (m) "${l.roundToInt()} metres" else clock(l) }.orEmpty()} left" + (t.target?.let { ", aim for ${it.text}" } ?: "") } ?: "Session done"
        "more" -> "Climbed ${t.up.roundToInt()} metres, ${t.kcal.roundToInt()} kilocalories, ${t.steps} steps"
        else -> "${clock(t.secs(now))}, ${if (t.sort.far) "${far(t.dist)} kilometres, " else ""}heart rate ${t.beat(now)}"
    }

    override fun onDraw(c: Canvas) {
        val t = t ?: return; u = if (page == "small") resources.displayMetrics.density else width / 226f; c.save(); c.translate(shift * u, shift * u); val now = System.currentTimeMillis()
        if (dim) quiet(c, t, now) else { when (page) { "pace" -> pacing(c, t, now); "heart" -> heart(c, t, now); "km" -> kms(c, t, now); "route" -> trail(c, t); "more" -> more(c, t, now); "small" -> return small(c, t); "plan" -> plan(c, t, now); else -> main(c, t, now) }; dots(c, t); word(c, now) }
        c.restore()
    }
    /** Which page this is, down the right edge. */
    private fun dots(c: Canvas, t: Tally) { val l = pages(t); val at = l.indexOf(page); val r = if (page in listOf("km", "route", "more")) 107 else 95; l.forEachIndexed { i, _ -> val a = ((i - (l.size - 1) / 2f) * 6.2f) * PI / 180; c.drawCircle((113 + r * cos(a).toFloat()) * u, (113 + r * sin(a).toFloat()) * u, (if (i == at) 3.4f else 2.2f) * u, pen(if (i == at) INK else 0xFF66756E.toInt())) } }
    /** What just happened, over the top for a few seconds. */
    private fun word(c: Canvas, now: Long) {
        val s = Go.said ?: return; if (now - Go.saidAt > 6000) return; c.drawColor(Color.BLACK); c.arc(0f, 360f, accent, 6f)
        val t = t!!; if (s.k == "km" && t.splits.isNotEmpty()) { c.say("Kilometre ${t.splits.size}", 113f, 80f, 19f, MUT); c.say(clock(t.splits.last().secs), 113f, 128f, 50f, INK, true); c.say(if (s.see != s.say && s.see.isNotEmpty()) s.see else if (t.splits.size > 1 && t.splits.last().secs <= t.splits.minOf { it.secs }) "Your fastest so far" else if (t.splits.last().hr > 0) "${t.splits.last().hr} bpm on average" else "", 113f, 156f, 16f, accent) }
        else { val words = s.see.removeSuffix(".").split(' '); val rows = mutableListOf(""); words.forEach { if ((rows.last() + " " + it).length > 19 && rows.last().isNotEmpty()) rows += it else rows[rows.size - 1] = (rows.last() + " " + it).trim() }; rows.forEachIndexed { i, r -> c.say(r, 113f, 119f + (i - (rows.size - 1) / 2f) * 25f, 20f, INK, i == 0, 190f) } }
    }
    /** Five parts round the top, one for each heart rate zone, with where the heart is now. */
    private fun gauge(c: Canvas, t: Tally, now: Long) {
        if (t.top <= 0) { c.arc(140f, 260f, TRACK, 7f); return }; val b = t.beat(now); val z = t.zone(b)
        for (i in 0..4) c.arc(143f + i * 52f, 46f, if (i == z) ZONE[i] else Color.argb(if (z < 0) 90 else 105, Color.red(ZONE[i]), Color.green(ZONE[i]), Color.blue(ZONE[i])), if (i == z) 11f else 6f, if (i == z) 105f else 107f)
        if (b > 0) { val f = ((b.toFloat() / t.top - .5f) / .5f).coerceIn(0f, 1f); val a = (143 + f * 254) * PI / 180; val x = (113 + 105 * cos(a).toFloat()) * u; val y = (113 + 105 * sin(a).toFloat()) * u; c.drawCircle(x, y, 7.5f * u, pen(Color.BLACK)); c.drawCircle(x, y, 5f * u, pen(INK)) }
    }
    /** Too slow, on pace and too fast, in a colour and a word each. */
    private val SIDE = mapOf(-1 to (0xFF5FA2F0.toInt() to "too slow"), 0 to (0xFF3CC48F.toInt() to "on pace"), 1 to (0xFFF08A5B.toInt() to "too fast"))
    /** Slower to the left, quicker to the right, with the pace to keep in the middle and where they are now. */
    private fun keep(c: Canvas, t: Tally, b: Band, now: Long) {
        val s = t.side(now); val parts = listOf(-1 to (143f to 74f), 0 to (225f to 90f), 1 to (323f to 74f)); for ((k, a) in parts) { val col = SIDE[k]!!.first; c.arc(a.first, a.second, if (k == s) col else Color.argb(if (k == 0) 130 else 80, Color.red(col), Color.green(col), Color.blue(col)), if (k == s) 11f else 6f, if (k == s) 105f else 107f) }
        val v = t.speed(now); if (v > .6) { val mid = (b.quick + b.slow) / 2f; val half = max(8f, (b.slow - b.quick) / 2f); val x = ((mid - 1000 / v.toFloat()) / half).coerceIn(-2.6f, 2.6f); val a = (270 + x * 45) * PI / 180; val px = (113 + 105 * cos(a).toFloat()) * u; val py = (113 + 105 * sin(a).toFloat()) * u; c.drawCircle(px, py, 7.5f * u, pen(Color.BLACK)); c.drawCircle(px, py, 5f * u, pen(INK)) }
    }
    private fun main(c: Canvas, t: Tally, now: Long) {
        gauge(c, t, now); val b = t.beat(now); val hb = if (b > 0) "$b" else "–"
        if (!t.sort.far) { c.say(t.sort.title, 113f, 52f, 15f, MUT); c.say(clock(t.secs(now)), 113f, 108f, 50f, INK, true, 176f); c.two(listOf(hb to "bpm", "${t.kcal.roundToInt()}" to "kcal"), 142f); return }
        c.say(clock(t.secs(now)), 113f, 53f, 23f, INK, false, 130f); c.say(far(t.dist), 113f, 104f, 54f, INK, true, 168f); c.say(toGo(t, now) ?: "km", 113f, 121f, 14f, if (t.aim != null && t.aim.k != "zone") accent else MUT, room = 150f)
        c.two(listOf(pace(t.speed(now), t.sort.wheels) to (t.side(now)?.let { SIDE[it]!!.second } ?: if (t.sort.wheels) "km/h" else "/km"), hb to "bpm"), 149f)
    }
    private fun toGo(t: Tally, now: Long): String? { val a = t.aim ?: return null; return when (a.k) { "race" -> if (t.dist >= a.v * 1000) "${Aim.named(a.v)} done" else t.gain(t.secs(now)).let { if (t.dist < 200) "km" else if (it >= 3) "km, ${clock(it)} ahead" else if (it <= -3) "km, ${clock(-it)} behind" else "km, right on time" }; "km" -> (a.v * 1000 - t.dist).let { if (it <= 0) "${a.v.trim()} km done" else if (it < 1000) "${(it / 10).roundToInt() * 10} m to go" else "${far(it)} km to go" }; "min" -> (a.v * 60 - t.secs(now)).let { if (it <= 0) "km, time is up" else "km, ${clock(it)} to go" }; else -> null } }
    private fun pacing(c: Canvas, t: Tally, now: Long) {
        t.target?.let { b -> keep(c, t, b, now); val s = t.side(now); c.say("Aim ${b.text}", 113f, 52f, 15f, MUT, room = 150f); c.say(pace(t.speed(now), false), 113f, 99f, 50f, INK, true, 160f); c.say(if (s == null) "/km" else SIDE[s]!!.second.replaceFirstChar { it.uppercase() }, 113f, 120f, 17f, if (s == null) MUT else SIDE[s]!!.first, s != null)
            c.two(listOf(pace(t.mean, false) to "average", (if (t.paceAll >= 60) "${(t.paceOk / t.paceAll * 100).roundToInt()}%" else "–") to "on pace"), 151f, 23f); return }
        val (s, m) = t.thisKm; c.arc(0f, 360f, TRACK, 7f); if (m > 0) c.arc(-90f, (m / 1000 * 360).toFloat().coerceAtMost(360f), accent, 7f); val wh = t.sort.wheels
        c.say(if (wh) "Speed now" else "Pace now", 113f, 52f, 15f, MUT); c.say(pace(t.speed(now), wh), 113f, 98f, 48f, INK, true, 160f); c.say(if (wh) "km/h" else "/km", 113f, 115f, 14f, MUT)
        c.two(listOf(pace(t.mean, wh) to "average", (if (m > 60) pace(m / max(1.0, s), wh) else "–") to "this km"), 146f, 23f); t.splits.lastOrNull()?.let { c.say("Last km ${clock(it.secs)}", 113f, 187f, 14f, MUT, room = 130f) }
    }
    private fun heart(c: Canvas, t: Tally, now: Long) {
        gauge(c, t, now); val b = t.beat(now); val z = t.zone(b); c.say(if (b > 0) "$b" else "–", 113f, 76f, 46f, INK, true); c.say(if (b == 0) "Finding your heartbeat" else if (t.top <= 0) "bpm" else if (z < 0) "Below the zones" else ZONES[z], 113f, 94f, 15f, if (z >= 0) ZONE[max(z, 2)] else MUT, room = 160f)
        if (t.top <= 0) { c.two(listOf((if (t.hrAvg > 0) "${t.hrAvg}" else "–") to "average", (if (t.hrTop > 0) "${t.hrTop}" else "–") to "highest"), 130f); c.say("Set your age on your phone", 113f, 172f, 13f, MUT, room = 160f); c.say("to see zones", 113f, 187f, 13f, MUT); return }
        val most = max(1.0, t.zones.max()); for (i in 4 downTo 0) { val y = 109f + (4 - i) * 14.5f; c.say("${i + 1}", 47f, y + 4.5f, 12f, if (i == z) INK else MUT, i == z); c.drawRoundRect(56 * u, (y - 4) * u, 146 * u, (y + 4) * u, 4 * u, 4 * u, pen(TRACK)); val f = (t.zones[i] / most).toFloat(); if (t.zones[i] >= 1) c.drawRoundRect(56 * u, (y - 4) * u, (56 + max(8f, 90 * f)) * u, (y + 4) * u, 4 * u, 4 * u, pen(ZONE[i])); c.say(clock(t.zones[i]), 181f, y + 4.5f, 12f, if (i == z) INK else MUT, at = Paint.Align.RIGHT) }
        c.say("average ${t.hrAvg}", 113f, 190f, 13f, MUT); c.say("highest ${t.hrTop}", 113f, 204f, 13f, MUT)
    }
    private fun kms(c: Canvas, t: Tally, now: Long) {
        c.say("Each kilometre", 113f, 36f, 15f, MUT); val l = t.splits.withIndex().toList().takeLast(3).reversed(); val fast = t.splits.minOfOrNull { it.secs } ?: 0.0; val slow = t.splits.maxOfOrNull { it.secs } ?: 1.0
        val (s, m) = t.thisKm; c.say("${t.splits.size + 1}", 42f, 65f, 16f, accent, true); c.say(clock(s), 113f, 65f, 20f, INK, true); c.say("${(m / 10).toInt() * 10} m", 184f, 65f, 14f, MUT, room = 44f)
        l.forEachIndexed { i, (n, x) -> val y = 95f + i * 28f; val f = if (slow > fast) (1 - (x.secs - fast) / (slow - fast)).toFloat() else 1f; c.drawRoundRect(56 * u, (y - 17) * u, (56 + 62 + 52 * f) * u, (y + 6) * u, 6 * u, 6 * u, pen(if (x.secs == fast && t.splits.size > 1) 0xFF5C4A12.toInt() else TRACK)); c.say("${n + 1}", 42f, y, 15f, MUT); c.say(if (t.sort.wheels) "${String.format(Locale.UK, "%.1f", 3600 / x.secs)}" else clock(x.secs), 63f, y, 18f, INK, true, 60f, Paint.Align.LEFT); if (x.hr > 0) c.say("${x.hr}", 192f, y, 14f, MUT) }
        if (l.isEmpty()) { c.say("Your first one shows here", 113f, 112f, 15f, MUT, room = 180f); c.say("as soon as it is done", 113f, 131f, 15f, MUT) }
    }
    /** The way that was come, north up. */
    private fun trail(c: Canvas, t: Tally) {
        val r = t.route; if (r.size < 2) { c.say(if (Go.gps < 0) "No GPS" else "Finding where you are", 113f, 108f, 17f, INK, true, 180f); c.say("Your route draws here", 113f, 130f, 14f, MUT); return }
        val x0 = r.minOf { it[0] }; val x1 = r.maxOf { it[0] }; val y0 = r.minOf { it[1] }; val y1 = r.maxOf { it[1] }; val k = 118f / max(40f, max(x1 - x0, y1 - y0));
        fun X(a: FloatArray) = (113 + (a[0] - (x0 + x1) / 2) * k) * u
        fun Y(a: FloatArray) = (98 - (a[1] - (y0 + y1) / 2) * k) * u
        val path = Path(); val step = max(1, r.size / 500); r.forEachIndexed { i, a -> if (i == 0 || a[2] > 0) path.moveTo(X(a), Y(a)) else if (i % step == 0 || i == r.size - 1) path.lineTo(X(a), Y(a)) }; c.drawPath(path, pen(accent, 4.5f))
        c.drawCircle(X(r[0]), Y(r[0]), 5.5f * u, pen(Color.BLACK)); c.drawCircle(X(r[0]), Y(r[0]), 4f * u, pen(MUT)); c.drawCircle(X(r.last()), Y(r.last()), 7.5f * u, pen(Color.BLACK)); c.drawCircle(X(r.last()), Y(r.last()), 5.5f * u, pen(INK))
        c.say("N", 113f, 21f, 12f, MUT); t.home?.let { c.say(if (it < 1000) "${(it / 10).roundToInt() * 10} m" else "${far(it)} km", 113f, 186f, 19f, INK, true); c.say("back to the start", 113f, 202f, 13f, MUT) }
    }
    /** Only the line itself, for the page about how it went. */
    private fun small(c: Canvas, t: Tally) {
        val r = t.route; val x0 = r.minOf { it[0] }; val x1 = r.maxOf { it[0] }; val y0 = r.minOf { it[1] }; val y1 = r.maxOf { it[1] }; val k = minOf((width - 16 * u) / max(40f, x1 - x0), (height - 16 * u) / max(40f, y1 - y0))
        val path = Path(); r.forEachIndexed { i, a -> val x = width / 2f + (a[0] - (x0 + x1) / 2) * k; val y = height / 2f - (a[1] - (y0 + y1) / 2) * k; if (i == 0 || a[2] > 0) path.moveTo(x, y) else path.lineTo(x, y); if (i == 0) c.drawCircle(x, y, 5f * u, pen(MUT)) }; c.drawPath(path, pen(accent, 3.5f)); c.restore()
    }
    private fun more(c: Canvas, t: Tally, now: Long) {
        val l = mutableListOf<Pair<String, String>>(); if (t.sort.feet) { l += (t.step(now).let { if (it > 0) "$it" else "–" }) to "steps a min"; l += "${t.steps}" to "steps" }; if (t.sort.out) { l += "${t.up.roundToInt()} m" to "climbed"; t.high?.let { l += "${it.roundToInt()} m" to "height" } }
        l += "${t.kcal.roundToInt()}" to "kcal"; t.mean("ct")?.let { l += "${it.roundToInt()} ms" to "on the ground" }; t.mean("vo")?.let { l += "${it.trim()} cm" to "bounce" }; if (t.sort.feet && t.step(now) > 0 && t.speed(now) > .5) l += String.format(Locale.UK, "%.2f m", t.speed(now) * 60 / t.step(now)) to "stride"; if (t.floors >= 1) l += "${t.floors.roundToInt()}" to "floors"
        if (l.size < 3) { l += clock(t.secs(now)) to "time"; l += (if (t.hrAvg > 0) "${t.hrAvg}" else "–") to "average bpm" }; val rows = l.take(6).chunked(2); rows.forEachIndexed { i, r -> c.two(r, 113f + (i - (rows.size - 1) / 2f) * 48f, 24f) }
    }
    private fun plan(c: Canvas, t: Tally, now: Long) {
        val x = t.segs.getOrNull(t.seg); if (x == null) { c.arc(0f, 360f, accent, 8f); c.say("Session done", 113f, 108f, 24f, INK, true); c.say("Carry on, or finish", 113f, 132f, 15f, MUT); return }
        val (left, metres) = t.left(now) ?: return; val all = if (metres) x.m else x.s; c.arc(0f, 360f, TRACK, 8f); val f = (1 - left / max(1, all)).toFloat(); if (f > 0.004f) c.arc(-90f, 360 * f, accent, 8f)
        Coached.draw(c, t.segs, 68 * u, 20 * u, 90 * u, 15 * u, u, t.seg); c.say(x.name + (t.rep()?.let { " ${it.first} of ${it.second}" } ?: ""), 113f, 65f, 20f, accent, true, 172f); c.say(if (metres) (if (left >= 1000) far(left) else "${(left / 10).toInt() * 10}") else clock(left + .999), 113f, 109f, 46f, INK, true, 160f); c.say(if (metres) (if (left >= 1000) "km left" else "metres left") else "left", 113f, 123f, 13f, MUT)
        val y = t.segs.getOrNull(t.seg + 1); c.say(if (y == null) "Last one" else "Then ${y.name.lowercase()}, ${if (y.m > 0 && t.sort.far) (if (y.m >= 1000) "${(y.m / 1000.0).trim()} km" else "${y.m} m") else clock(y.s.toDouble())}", 113f, 140f, 14f, MUT, room = 172f); val b = t.target; val s = t.side(now)
        if (b == null) c.say("${pace(t.speed(now), t.sort.wheels)} ${if (t.sort.wheels) "km/h" else "/km"}", 113f, 162f, 17f, INK, room = 150f) else { c.say(if (s == null) pace(t.speed(now), false) else "${pace(t.speed(now), false)}, ${SIDE[s]!!.second}", 113f, 159f, 16f, if (s == null) INK else SIDE[s]!!.first, true, 150f); c.say("aim ${b.text}", 113f, 174f, 12.5f, MUT, room = 120f) }
    }
    private fun quiet(c: Canvas, t: Tally, now: Long) {
        val m = (t.secs(now) / 60).toInt(); val time = if (m >= 60) "${m / 60} h ${m % 60} min" else "$m min"
        if (!t.sort.far) { c.say(time, 113f, 110f, 34f); c.say(if (t.paused) "Paused" else t.sort.title, 113f, 140f, 16f, MUT); return }
        c.say(time, 113f, 60f, 20f); c.say(far(t.dist), 113f, 116f, 52f); c.say(if (t.paused) "km, paused" else "km", 113f, 134f, 14f, MUT); c.say("${pace(t.mean, t.sort.wheels)} ${if (t.sort.wheels) "km/h" else "/km"}  ${t.beat(now).let { if (it > 0) "$it bpm" else "" }}".trim(), 113f, 166f, 18f, room = 170f)
    }
}
