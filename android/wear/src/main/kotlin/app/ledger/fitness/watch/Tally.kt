package app.ledger.fitness.watch

import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** What can be recorded. `far` has a distance and `out` has a route. */
enum class Sort(val id: String, val title: String, val far: Boolean, val out: Boolean, val feet: Boolean) {
    RUN("run", "Run", true, true, true), RIDE("bike", "Ride", true, true, false), WALK("walk", "Walk", true, true, true), HIKE("hike", "Hike", true, true, true),
    TREAD("tread", "Treadmill", true, false, true), SPIN("spin", "Indoor bike", false, false, false), ROW("row", "Rowing machine", false, false, false), ELL("ell", "Cross trainer", false, false, false), GYM("gym", "Gym session", false, false, false);
    val wheels get() = this == RIDE || this == SPIN
    companion object { fun of(id: String?) = entries.firstOrNull { it.id == id } ?: RUN }
}
/** One part of a planned session. m is metres to cover, or 0 when it goes by time. `quick` and `slow` are the pace to keep between, in seconds a kilometre, or 0 where any will do. */
class Seg(val k: String, val s: Int, val m: Int, val quick: Int = 0, val slow: Int = 0) {
    val pace get() = if (quick in 120..1200 && slow in quick..1500) Band(quick, slow) else null
    val name get() = when (k) { "W" -> "Walk"; "E" -> "Easy"; "R" -> "Run"; "S" -> "Steady"; "F" -> "Fast"; else -> "Go" }
    companion object { fun list(a: JSONArray?): List<Seg> = if (a == null) emptyList() else (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { Seg(it.optString("k"), it.optDouble("s", 0.0).toInt(), it.optDouble("m", 0.0).toInt(), it.optJSONArray("p")?.optInt(0) ?: 0, it.optJSONArray("p")?.optInt(1) ?: 0) }.filter { it.s > 0 || it.m > 0 } }
}
/** A pace to keep between, in seconds a kilometre. */
class Band(val quick: Int, val slow: Int) { val text get() = if (slow - quick < 3) clock(quick.toDouble()) else "${clock(quick.toDouble())} to ${clock(slow.toDouble())}" }
/** Something to aim for: km, min, zone (1 to 5) or pace, which is kept between v and `to` seconds a kilometre. */
class Aim(val k: String, val v: Double, val to: Double = v) { val band get() = if (k == "pace" && v >= 120 && to >= v) Band(v.roundToInt(), to.roundToInt()) else null; val text get() = when (k) { "pace" -> "${band?.text} a km"; "km" -> "${v.trim()} km"; "min" -> "${v.trim()} min"; "zone" -> "Zone ${v.toInt()}"; else -> "None" } }
class Split(val secs: Double, val hr: Int, val cad: Int)
/** Something worth a buzz: said out loud, and the same in fewer words for the screen. */
class Cue(val k: String, val say: String, val see: String = say)

fun Double.trim(): String = if (this % 1.0 == 0.0) "${toInt()}" else String.format(Locale.UK, "%.1f", this)
fun clock(s: Double): String { val n = s.toInt(); return if (n >= 3600) "%d:%02d:%02d".format(n / 3600, n / 60 % 60, n % 60) else "%d:%02d".format(n / 60, n % 60) }
/** Minutes and seconds a kilometre, or km/h on wheels. m/s in. */
fun pace(v: Double, wheels: Boolean): String = if (wheels) (if (v < 0.3) "0" else String.format(Locale.UK, "%.1f", v * 3.6)) else if (v < 0.45) "–" else clock(1000 / v)
fun far(m: Double): String = String.format(Locale.UK, "%.2f", (m / 10).toInt() / 100.0)

/**
 * One activity, added up as its readings come in. Every reading is a short line of text, which is also what is kept on the watch,
 * so a recording that was cut off is put back together by reading its lines again.
 *
 * s start, p pause, r go on, x end, h heart rate, d metres so far, g position (latitude, longitude, height or -, metres it may be out by),
 * c steps a minute, e height, k calories so far, n steps so far, u climbed, w come down, t floors, o VO2 max, l a lap, y heart rate after the end,
 * f running form (contact ms, bounce cm, bounce as a share of the stride, stride m).
 */
class Tally(val sort: Sort, val top: Int = 0, val aim: Aim? = null, val segs: List<Seg> = emptyList()) {
    var start = 0L; private set
    var end = 0L; private set
    /** When it was paused, or 0. */
    private var held = 0L
    private var lost = 0L
    private var now = 0L
    val on get() = start > 0 && held == 0L && end == 0L
    val paused get() = held > 0 && end == 0L
    var dist = 0.0; private set
    var hr = 0; private set
    private var hrAt = 0L
    private var hrSum = 0.0
    private var hrSecs = 0.0
    var hrTop = 0; private set
    val hrAvg get() = if (hrSecs > 0) (hrSum / hrSecs).roundToInt() else 0
    val zones = DoubleArray(5)
    var cad = 0; private set
    private var cadAt = 0L
    private var cadSum = 0.0
    private var cadN = 0
    var cadTop = 0; private set
    val cadAvg get() = if (cadN > 0) (cadSum / cadN).roundToInt() else 0
    var kcal = 0.0; private set
    var steps = 0; private set
    var up = 0.0; private set
    var down = 0.0; private set
    var floors = 0.0; private set
    var vo2 = 0.0; var sweat = 0.0; private set
    var high: Double? = null; private set
    val splits = mutableListOf<Split>()
    val laps = mutableListOf<Pair<Double, Double>>()
    private var kmAt = 0.0
    private var kmHr = 0.0
    private var kmHrS = 0.0
    private var kmCad = 0.0
    private var kmCadN = 0
    private var lapAt = 0.0
    private var lapFrom = 0.0
    private val tail = ArrayDeque<Pair<Long, Double>>()
    /** Metres east and north of the first position. */
    val route = mutableListOf<FloatArray>()
    private var first: DoubleArray? = null
    val rec = mutableListOf<Pair<Int, Int>>()
    val form = linkedMapOf<String, MutableList<Double>>()
    /** Which part of a planned session is on, and where it began. */
    var seg = 0; private set
    private var segS = 0.0
    private var segM = 0.0
    val parts = mutableListOf<Pair<Double, Double>>()
    private var half = false
    private var met = false
    private var wrong = 0L
    private var told = 0L
    /** Whether to buzz when the pace is off. Where it stands is shown either way. */
    var guide = true
    private var side = 0
    private var since = 0L
    private var off = false
    /** Seconds before it says so again. Longer each time, as someone who has not changed by then has chosen not to. */
    private var gap = 45
    private var paceAt = 0L
    /** Seconds run at the pace aimed for, and seconds there was one to run at. */
    var paceOk = 0.0; private set
    var paceAll = 0.0; private set
    /** The pace to keep now: the one for this part of the plan, or the one they chose. Only a run has one. */
    val target: Band? get() = if (sort != Sort.RUN) null else if (segs.isNotEmpty()) segs.getOrNull(seg)?.pace else aim?.band
    /** 1 for too fast, -1 for too slow, 0 for on pace, null where there is nothing to go by yet. A little either side is let go, and going gently on an easy part is never wrong by much. */
    fun side(at: Long = now): Int? { val b = target ?: return null; val v = speed(at); if (v < .6) return null; val p = 1000 / v; return if (p < b.quick * .97) 1 else if (p > b.slow * (if (segs.getOrNull(seg)?.k == "E") 1.12 else 1.03)) -1 else 0 }

    /** Moving time in seconds, at `at` or as of the last reading. */
    fun secs(at: Long = now): Double = if (start == 0L) 0.0 else ((if (end > 0) end else if (held > 0) held else maxOf(at, start)) - start - lost) / 1000.0
    fun zone(b: Int = hr): Int = if (top <= 0 || b <= 0) -1 else { val f = b.toDouble() / top; if (f < .5) -1 else if (f < .6) 0 else if (f < .7) 1 else if (f < .8) 2 else if (f < .9) 3 else 4 }
    /** Metres a second over about the last 20 seconds. */
    fun speed(at: Long = now): Double { val a = tail.firstOrNull() ?: return 0.0; val b = tail.last(); return if (!on || b.first - a.first < 4000 || at - b.first > 15_000) 0.0 else (b.second - a.second) * 1000 / (b.first - a.first) }
    val mean get() = secs().let { if (it > 0) dist / it else 0.0 }
    /** A reading that stopped coming is not shown as if it were now. */
    fun beat(at: Long = now) = if (at - hrAt < 12_000) hr else 0
    fun step(at: Long = now) = if (at - cadAt < 12_000 && on) cad else 0
    /** The kilometre under way: seconds and metres so far. */
    val thisKm get() = (secs() - kmAt) to (dist - splits.size * 1000)
    /** How far it is in a straight line back to where this began. */
    val home get() = route.lastOrNull()?.let { hypot(it[0], it[1]).toDouble() }
    fun mean(k: String) = form[k]?.takeIf { it.isNotEmpty() }?.average()
    /** Seconds or metres still to go in this part of the plan, with whether it is metres. */
    fun left(at: Long = now): Pair<Double, Boolean>? { val x = segs.getOrNull(seg) ?: return null; return if (x.m > 0 && sort.far) maxOf(0.0, x.m - (dist - segM)) to true else maxOf(0.0, x.s - (secs(at) - segS)) to false }

    /** Takes a line, and says what it brought about. */
    fun add(line: String): List<Cue> {
        val p = line.split(' '); val t = p.getOrNull(1)?.toLongOrNull() ?: return emptyList(); fun n(i: Int) = p.getOrNull(i)?.toDoubleOrNull()
        val out = mutableListOf<Cue>(); if (t > now) now = t
        when (p[0]) {
            "s" -> if (start == 0L) { start = t; now = t }
            "p" -> if (on) { held = t; tail.clear(); since = 0; paceAt = 0 }
            "r" -> if (held > 0) { lost += t - held; held = 0; tail.clear(); hrAt = 0; kick = true }
            "x" -> if (end == 0L && start > 0) { if (held > 0) { lost += t - held; held = 0 }; end = t }
            "h" -> n(2)?.toInt()?.takeIf { it in 30..240 }?.let { b -> beat(t, b, out) }
            "d" -> n(2)?.let { far(t, it, out) }
            "c" -> n(2)?.toInt()?.takeIf { it in 0..300 }?.let { cad = it; cadAt = t; if (on && it > 0) { cadSum += it; cadN++; kmCad += it; kmCadN++; if (it > cadTop) cadTop = it } }
            "g" -> { val la = n(2); val lo = n(3); val ac = n(5) ?: 99.0; if (la != null && lo != null && ac <= 35 && on) spot(la, lo) }
            "e" -> high = n(2)
            "k" -> n(2)?.let { kcal = it }
            "n" -> n(2)?.let { steps = it.toInt() }
            "u" -> n(2)?.let { up = it }
            "w" -> n(2)?.let { down = abs(it) }
            "t" -> n(2)?.let { floors = it }
            "z" -> n(2)?.takeIf { it in 50.0..6000.0 }?.let { sweat = it }
            "o" -> n(2)?.takeIf { it > 10 }?.let { vo2 = it }
            "l" -> if (start > 0) { val s = secs(t); laps += (s - lapAt) to (dist - lapFrom); lapAt = s; lapFrom = dist }
            "y" -> n(2)?.toInt()?.takeIf { it in 30..240 && end > 0 }?.let { rec += ((t - end) / 1000).toInt() to it }
            "f" -> listOf("ct", "vo", "vr", "sl").forEachIndexed { i, k -> n(i + 2)?.takeIf { it > 0 && on }?.let { form.getOrPut(k) { mutableListOf() } += it } }
        }
        if (on) { parts(t, out); clocks(t, out); if (p[0] == "d") steady(t, out) }
        return out
    }
    /** Called every second, so that a goal in time is met on time even when nothing else comes in. */
    fun tick(at: Long): List<Cue> { val out = mutableListOf<Cue>(); if (on) { if (at > now) now = at; parts(at, out); clocks(at, out); steady(at, out) }; return out }
    private var kick = false

    private fun beat(t: Long, b: Int, out: MutableList<Cue>) {
        val dt = if (hrAt > 0) ((t - hrAt) / 1000.0).coerceIn(0.0, 10.0) else 1.0; hr = b; hrAt = t; if (!on) return
        hrSum += b * dt; hrSecs += dt; kmHr += b * dt; kmHrS += dt; if (b > hrTop) hrTop = b
        val z = zone(b); if (z >= 0) zones[z] += dt
        if (aim?.k == "zone" && secs(t) > 180) { val d = z - (aim.v.toInt() - 1); if (d == 0) wrong = 0 else { if (wrong == 0L) wrong = t; if (t - wrong > 15_000 && t - told > 60_000) { told = t; out += if (d > 0) Cue("slow", "Ease off. Your heart rate is above zone ${aim.v.toInt()}.") else Cue("quick", "Pick it up. Your heart rate is below zone ${aim.v.toInt()}.") } } }
    }
    private fun far(t: Long, d: Double, out: MutableList<Cue>) {
        if (d < dist || !on) return; val s1 = secs(t); val was = dist; val s0 = tail.lastOrNull()?.let { secs(it.first) } ?: s1; dist = d
        while (d >= (splits.size + 1) * 1000.0) {
            val k = (splits.size + 1) * 1000.0; val at = if (d > was) s0 + (s1 - s0) * (k - was) / (d - was) else s1
            splits += Split(at - kmAt, if (kmHrS > 0) (kmHr / kmHrS).roundToInt() else 0, if (kmCadN > 0) (kmCad / kmCadN).roundToInt() else 0); kmAt = at; kmHr = 0.0; kmHrS = 0.0; kmCad = 0.0; kmCadN = 0
            if (!sort.wheels || splits.size % 5 == 0) out += Cue("km", if (sort.wheels) "${splits.size} kilometres. Average ${(mean * 3.6).roundToInt()} kilometres an hour." else "Kilometre ${splits.size}. ${said(splits.last().secs)}.")
        }
        tail.addLast(t to d); while (tail.size > 2 && t - tail[1].first > 18_000) tail.removeFirst()
        if (aim?.k == "km") { val m = aim.v * 1000; if (!met && d >= m) { met = true; out += Cue("done", "That is your ${aim.v.trim()} kilometres, in ${said(s1)}.") } else if (!half && !met && aim.v >= 2 && d >= m / 2) { half = true; out += Cue("half", "Halfway.") } }
    }
    /**
     * Says when the pace has been off for a quarter of a minute, and once more when it is right again. The first minute, and the
     * first half minute of each part, are left alone, as the speed is still settling and so is the runner.
     */
    private fun steady(t: Long, out: MutableList<Cue>) {
        val b = target; val s = side(t); val dt = if (paceAt > 0) ((t - paceAt) / 1000.0).coerceIn(0.0, 5.0) else 0.0; paceAt = t
        if (b == null || s == null || secs(t) < 60 || secs(t) - segS < 30) { since = 0; side = 0; if (b == null) off = false; return }
        paceAll += dt; if (s == 0) paceOk += dt; if (s != side || since == 0L) { side = s; since = t }; if (!guide) return
        val p = said(1000 / speed(t))
        if (s != 0) { if (t - since >= 15_000 && (t - told) / 1000 >= (if (off) gap else 45)) { gap = if (off) (gap * 2).coerceAtMost(360) else 90; told = t; off = true; out += if (s > 0) Cue("slow", "Ease off. You are at $p a kilometre.", "Too fast. Aim for ${b.text}") else Cue("quick", "Pick it up. You are at $p a kilometre.", "Too slow. Aim for ${b.text}") } }
        else if (off && t - since >= 10_000) { off = false; out += Cue("right", "That is the pace.", "On pace") }
    }
    private fun clocks(t: Long, out: MutableList<Cue>) {
        if (aim?.k != "min") return; val s = secs(t); val all = aim.v * 60
        if (!met && s >= all) { met = true; out += Cue("done", "That is your ${aim.v.trim()} minutes.") } else if (!half && !met && aim.v >= 10 && s >= all / 2) { half = true; out += Cue("half", "Halfway.") }
    }
    private fun parts(t: Long, out: MutableList<Cue>) {
        val x = segs.getOrNull(seg) ?: return; val l = left(t) ?: return; if (l.first > 0) return
        val s = if (l.second) secs(t) else segS + x.s; parts += (s - segS) to (dist - segM); segS = s; segM = if (l.second) segM + x.m else dist; seg++; since = 0; side = 0; off = false; told = 0
        val y = segs.getOrNull(seg); out += if (y == null) Cue("done", "That is the whole session. Carry on if you like.") else { val w = "${y.name}, ${if (y.m > 0 && sort.far) if (y.m >= 1000) "${(y.m / 1000.0).trim()} kilometres" else "${y.m} metres" else said(y.s.toDouble())}"; Cue("part", "$w.", if (target == null) w else "$w at ${target!!.text}") }
    }
    private fun spot(la: Double, lo: Double) {
        val o = first ?: doubleArrayOf(la, lo).also { first = it }; val x = ((lo - o[1]) * PI / 180 * cos(o[0] * PI / 180) * 6371000).toFloat(); val y = ((la - o[0]) * PI / 180 * 6371000).toFloat()
        val l = route.lastOrNull(); if (l == null || hypot(x - l[0], y - l[1]) > 6) { route += floatArrayOf(x, y, if (kick) 1f else 0f); kick = false }
    }
    private fun said(v: Double): String { val s = v.roundToInt(); return listOf(s / 3600 to "hour", s / 60 % 60 to "minute", s % 60 to "second").filter { it.first > 0 }.joinToString(" ") { "${it.first} ${it.second}${if (it.first == 1) "" else "s"}" } }
    /** Long enough to be worth keeping. */
    val worth get() = secs() >= 60 || dist >= 200

    companion object {
        fun of(sort: Sort, top: Int, aim: Aim?, segs: List<Seg>, lines: List<String>) = Tally(sort, top, aim, segs).apply { lines.forEach { add(it) } }
        /** What the phone is sent. Lists run time, value, time, value, with seconds counted from the start. */
        fun pack(t: Tally, id: String, lines: List<String>, plan: JSONObject?): JSONObject {
            fun at(p: List<String>) = Math.round((p[1].toLong() - t.start) / 100.0) / 10.0
            fun num(s: String?) = s?.toDoubleOrNull()?.let { if (it % 1.0 == 0.0 && abs(it) < 1e9) it.toLong() else it } ?: JSONObject.NULL
            val l = lines.map { it.split(' ') }.filter { it.size > 1 && it[1].toLongOrNull() != null }
            fun pairs(k: String) = JSONArray().apply { l.forEach { if (it[0] == k && it.size > 2 && it[2] != "-") { put(at(it)); put(num(it[2])) } } }
            val g = JSONArray(); val stops = JSONArray(); var br = false; var from: Double? = null
            for (p in l) when (p[0]) { "p" -> if (from == null) from = at(p); "r" -> { br = true; from?.let { stops.put(JSONArray().put(it).put(at(p))) }; from = null }; "g" -> if (p.size > 5) { g.put(at(p)).put(num(p[2])).put(num(p[3])).put(num(p[4])).put(num(p[5])).put(if (br) 1 else 0); br = false } }
            val f = JSONObject(); listOf("ct", "vo", "vr", "sl").forEachIndexed { i, k -> val a = JSONArray(); l.forEach { if (it[0] == "f") it.getOrNull(i + 2)?.toDoubleOrNull()?.let { v -> a.put(at(it)).put(v) } }; if (a.length() > 0) f.put(k, a) }
            fun two(x: List<Pair<Double, Double>>) = JSONArray().apply { x.forEach { put(JSONArray().put(it.first.roundToInt()).put(it.second.roundToInt())) } }
            return JSONObject().put("v", 1).put("id", id).put("kind", t.sort.id).put("start", t.start).put("end", t.end).put("secs", Math.round(t.secs())).put("m", Math.round(t.dist)).put("kcal", Math.round(t.kcal)).put("steps", t.steps).put("up", Math.round(t.up)).put("down", Math.round(t.down)).put("floors", Math.round(t.floors)).put("vo2", Math.round(t.vo2 * 10) / 10.0).apply { if (t.sweat > 0) put("sweat", Math.round(t.sweat)); if (t.paceAll >= 60) put("pace", JSONObject().put("ok", Math.round(t.paceOk)).put("all", Math.round(t.paceAll)).apply { t.aim?.band?.let { if (t.segs.isEmpty()) put("p", JSONArray().put(it.quick).put(it.slow)) } }) }
                .put("hr", pairs("h")).put("d", pairs("d")).put("c", pairs("c")).put("e", pairs("e")).put("gps", g).put("f", f).put("stops", stops).put("laps", two(t.laps)).put("parts", two(t.parts)).put("rec", JSONArray().apply { t.rec.forEach { put(it.first).put(it.second) } }).apply { if (plan != null) put("plan", plan) }
        }
    }
}
