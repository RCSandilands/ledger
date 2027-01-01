package app.ledger.fitness.watch

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import app.ledger.fitness.Glimpse
import app.ledger.fitness.objects
import java.time.LocalDate
import kotlin.math.max
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/**
 * Runs with a coach that need no plan and no phone. Each is a line of parts: E easy, S steady, F fast, R run, W walk, with minutes after
 * it, or metres when there is an m. Anything in brackets is done as many times as the x says. The phone has the same list, in coached.js.
 */
object Coached {
    class Run(val id: String, val name: String, val why: String, val shape: String, val free: Boolean = false)
    val ALL = listOf(
        Run("easy30", "Easy run", "Slow enough to talk. This is what most running should feel like.", "E30"),
        Run("easy45", "Longer easy run", "Time on your feet, without tiring you out.", "E45"),
        Run("walkrun", "Walk and run", "A minute of running, then a walk. The way in, or the way back.", "W3 (R1 W1.5)x8 W3"),
        Run("short", "One-minute repeats", "Quick legs and smooth running, with plenty of rest.", "E8 (F1 E1.5)x8 E5"),
        Run("two", "Two-minute repeats", "Builds the top end, which makes every other pace feel easier.", "E8 (F2 E2)x6 E5"),
        Run("k400", "400 metre repeats", "Once round a track, or as far anywhere. Keep them all the same.", "E8 (F400m E1.5)x8 E5"),
        Run("ladder", "Up and down ladder", "One, two, three minutes and back down.", "E8 F1 E1 F2 E2 F3 E2 F2 E2 F1 E5"),
        Run("blocks", "Steady blocks", "Raises the pace you can hold for a long time.", "E8 (S6 E2)x3 E5"),
        Run("tempo", "Tempo run", "One long effort that teaches you to stay comfortable when it is hard.", "E8 S20 E5"),
        Run("build", "Quicker and quicker", "Start easy and finish fast, so you learn to hold back.", "E15 S10 F4 E3"),
        Run("hills", "Hill repeats", "Run up, walk down. Find a hill that takes about 45 seconds.", "E10 (F0.75 W1.5)x8 E5", true),
        Run("test", "5 km test", "Warm up, then see what you can do. It sets your paces on the phone.", "E10 F5000m E5", true),
    )
    private val PACE = mapOf("E" to "Easy", "S" to "Steady", "F" to "Fast")
    /** The parts, at the paces the phone last worked out. Without those it goes by feel. */
    fun segs(r: Run, paces: List<Triple<String, Int, Int>>): JSONArray {
        val out = JSONArray(); val by = PACE.mapNotNull { (k, n) -> paces.firstOrNull { it.first == n }?.let { k to it } }.toMap()
        fun part(t: String) { val k = t.take(1); val metres = t.endsWith("m"); val v = t.drop(1).removeSuffix("m").toDoubleOrNull() ?: return; val p = by[k]; val mid = p?.let { (it.second + it.third) / 2.0 } ?: if (k == "F") 320.0 else 400.0
            out.put(JSONObject().put("k", k).put("s", if (metres) (v / 1000 * mid).roundToInt() else (v * 60).roundToInt()).apply { if (metres) put("m", v.roundToInt()); if (p != null && !(r.free && k == "F")) put("p", JSONArray().put(p.second).put(p.third)) }) }
        for (m in Regex("""\(([^)]*)\)x(\d+)|(\S+)""").findAll(r.shape)) if (m.groupValues[1].isNotEmpty()) repeat(m.groupValues[2].toInt()) { m.groupValues[1].split(' ').forEach(::part) } else part(m.groupValues[3])
        return out
    }
    fun plan(r: Run, g: Glimpse): JSONObject = JSONObject().put("name", r.name).put("sort", "run").put("coached", r.id).put("why", r.why).put("segs", segs(r, g.paces))

    /** Planned runs the phone sent ahead that are still to do, soonest first. One from the last two days can still be done. */
    fun due(c: Context, g: Glimpse): List<JSONObject> { val did = done(c); return g.runs.filter { key(it) !in did && it.day()?.let { d -> d >= g.today.minusDays(2) } == true }.sortedBy { if (it.day()!! < g.today) "9" + it.optString("date") else it.optString("date") } }
    /** Today's, if there is one and it has not been run with this watch. */
    fun today(c: Context, g: Glimpse): JSONObject? = (g.runs.filter { it.day() == g.today } + listOfNotNull(g.runPlan.takeIf { g.runs.isEmpty() })).firstOrNull { key(it) !in done(c) }
    fun key(x: JSONObject) = if (x.has("pid")) "${x.optString("pid")}:${x.optInt("w")}-${x.optInt("d")}" else ""
    private fun done(c: Context) = Kept.list(c).map { it.optString("plan") }.filter { it.isNotEmpty() }.toSet()
    fun JSONObject.day(): LocalDate? = runCatching { LocalDate.parse(optString("date")) }.getOrNull()

    /** A session in a few words: how long, and how many parts are quick. */
    fun sub(x: JSONObject): String { val l = Seg.list(x.optJSONArray("segs")); val n = l.count { it.k == "F" || it.k == "S" }; val m = (l.sumOf { it.s } / 60.0).roundToInt(); return "$m minutes" + if (n > 1) ", $n hard parts" else "" }
    /** The parts as someone would write them down, with ones that repeat said once. */
    fun lines(l: List<Seg>): List<String> {
        fun size(x: Seg) = when { x.m >= 1000 -> (x.m / 1000.0).trim() + " km"; x.m > 0 -> "${x.m} m"; x.s % 60 == 0 -> "${x.s / 60} min"; else -> clock(x.s.toDouble()) }
        fun one(x: Seg) = size(x) + " " + x.name.lowercase()
        val t = l.map(::one); val out = mutableListOf<String>(); var i = 0
        while (i < t.size) { var n = 1; if (i + 3 < t.size && t[i] != t[i + 1]) while (i + 2 * n + 1 < t.size && t[i + 2 * n] == t[i] && t[i + 2 * n + 1] == t[i + 1]) n++; if (n > 1) { out += "$n times: ${t[i]}, ${t[i + 1]}"; i += 2 * n } else { out += t[i].replaceFirstChar { it.uppercase() }; i++ } }
        return out
    }
    val TINT = mapOf("W" to 0xFF66756E.toInt(), "E" to 0xFF9C8126.toInt(), "R" to 0xFFD6AC2B.toInt(), "S" to 0xFFF08A5B.toInt(), "F" to 0xFFE5603A.toInt())
    private val TALL = mapOf("W" to .28f, "E" to .46f, "R" to .68f, "S" to .78f, "F" to 1f)
    /** The whole session as bars: as wide as they are long, and as tall as they are hard. `at` is the one under way, with those before it faded. */
    fun shape(l: List<Seg>, w: Float, h: Float, d: Float, at: Int = -1): Bitmap {
        val b = Bitmap.createBitmap(max(1, (w * d).toInt()), max(1, (h * d).toInt()), Bitmap.Config.ARGB_8888).apply { density = (160 * d).toInt() }; draw(Canvas(b), l, 0f, 0f, w * d, h * d, d, at); return b
    }
    private val pen = Paint(Paint.ANTI_ALIAS_FLAG)
    fun draw(c: Canvas, l: List<Seg>, x0: Float, y0: Float, w: Float, h: Float, d: Float, at: Int = -1) {
        if (l.isEmpty()) return; val gap = (if (l.size > 14) 1f else 2f) * d; val each = (w - gap * (l.size - 1)) / l.sumOf { max(20, it.s) }; var x = x0
        l.forEachIndexed { i, s -> val a = max(20, s.s) * each; val t = h * (TALL[s.k] ?: .5f); val q = TINT[s.k] ?: Color.GRAY; pen.color = if (i < at) Color.argb(95, Color.red(q), Color.green(q), Color.blue(q)) else q; val r = minOf(3 * d, a / 2); c.drawRoundRect(x, y0 + h - t, x + a, y0 + h, r, r, pen); if (i == at) { pen.color = Color.WHITE; c.drawRoundRect(x, y0 + h + 2 * d, x + max(a, 3 * d), y0 + h + 4.5f * d, d, d, pen) }; x += a + gap }
    }
}
