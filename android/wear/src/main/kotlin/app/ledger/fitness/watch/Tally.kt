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
    /** One of the parts the session is there for, rather than the way in, the way out or a rest. */
    val hard get() = k == "S" || k == "F" || k == "R"
    /** How it should feel, for when there is no pace to go by. */
    val feel get() = when (k) { "W" -> "A brisk walk"; "E" -> "Slow enough to talk"; "R" -> "As slowly as you like"; "S" -> "Strong, but not a race"; "F" -> "Quick, but in control"; else -> "" }
    val pace get() = if (quick in 120..1200 && slow in quick..1500) Band(quick, slow) else null
    val name get() = when (k) { "W" -> "Walk"; "E" -> "Easy"; "R" -> "Run"; "S" -> "Steady"; "F" -> "Fast"; else -> "Go" }
    companion object { fun list(a: JSONArray?): List<Seg> = if (a == null) emptyList() else (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { Seg(it.optString("k"), it.optDouble("s", 0.0).toInt(), it.optDouble("m", 0.0).toInt(), it.optJSONArray("p")?.optInt(0) ?: 0, it.optJSONArray("p")?.optInt(1) ?: 0) }.filter { it.s > 0 || it.m > 0 } }
}
/** A pace to keep between, in seconds a kilometre. */
class Band(val quick: Int, val slow: Int) { val text get() = if (slow - quick < 3) clock(quick.toDouble()) else "${clock(quick.toDouble())} to ${clock(slow.toDouble())}" }
/** Something to aim for: km, min, zone (1 to 5), pace, which is kept between v and `to` seconds a kilometre, or race, which is v km in `to` seconds. */
class Aim(val k: String, val v: Double, val to: Double = v) {
    val band get() = if (k == "pace" && v >= 120 && to >= v) Band(v.roundToInt(), to.roundToInt()) else if (k == "race" && v > 0 && to / v in 130.0..1100.0) Band((to / v * .985).roundToInt(), (to / v * 1.015).roundToInt()) else null
    /** The distance it is over, or 0. */
    val km get() = if (k == "km" || k == "race") v else 0.0
    val text get() = when (k) { "race" -> "${named(v)} in ${clock(to)}"; "pace" -> "${band?.text} a km"; "km" -> "${v.trim()} km"; "min" -> "${v.trim()} min"; "zone" -> "Zone ${v.toInt()}"; else -> "None" }
    companion object { fun named(km: Double) = when (km) { 21.1 -> "Half marathon"; 42.2 -> "Marathon"; else -> "${km.trim()} km" } }
}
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
 * f running form (contact ms, bounce cm, bounce as a share of the stride, stride m), j on to the next part of the plan.
 *
 * `coach` is how much is said on the way: 0 for only what a plan cannot do without, 1 for the moments that matter, 2 for everything.
 */
class Tally(val sort: Sort, val top: Int = 0, val aim: Aim? = null, val segs: List<Seg> = emptyList(), var coach: Int = 0) {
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
            "j" -> if (on) segs.getOrNull(seg)?.let { next(t, it, false, true, out) }
            "l" -> if (start > 0) { val s = secs(t); laps += (s - lapAt) to (dist - lapFrom); lapAt = s; lapFrom = dist }
            "y" -> n(2)?.toInt()?.takeIf { it in 30..240 && end > 0 }?.let { rec += ((t - end) / 1000).toInt() to it }
            "f" -> listOf("ct", "vo", "vr", "sl").forEachIndexed { i, k -> n(i + 2)?.takeIf { it > 0 && on }?.let { form.getOrPut(k) { mutableListOf() } += it } }
        }
        if (on) { parts(t, out); clocks(t, out); if (p[0] == "d") steady(t, out); talk(t, out) }
        return out
    }
    /** Called every second, so that a goal in time is met on time even when nothing else comes in. */
    fun tick(at: Long): List<Cue> { val out = mutableListOf<Cue>(); if (on) { if (at > now) now = at; parts(at, out); clocks(at, out); steady(at, out); talk(at, out) }; return out }
    private var kick = false

    private fun beat(t: Long, b: Int, out: MutableList<Cue>) {
        val dt = if (hrAt > 0) ((t - hrAt) / 1000.0).coerceIn(0.0, 10.0) else 1.0; hr = b; hrAt = t; if (!on) return
        hrSum += b * dt; hrSecs += dt; kmHr += b * dt; kmHrS += dt; if (b > hrTop) hrTop = b
        val z = zone(b); if (z >= 0) zones[z] += dt
        if (aim?.k == "zone" && secs(t) > 180) { val d = z - (aim.v.toInt() - 1); if (d == 0) wrong = 0 else { if (wrong == 0L) wrong = t; if (t - wrong > 15_000 && t - told > 60_000) { told = t; out += if (d > 0) Cue("slow", "Ease off. Your heart rate is above zone ${aim.v.toInt()}.") else Cue("quick", "Pick it up. Your heart rate is below zone ${aim.v.toInt()}.") } } }
        // An easy run is often not too fast by the clock and still too hard: up a hill, in the heat, or after a bad night.
        val x = segs.getOrNull(seg); if (coach > 0 && guide && sort.feet && x?.k == "E" && x.s >= 420 && secs(t) - segS > 150) { if (z < 3) warm = 0 else { if (warm == 0L) warm = t; if (t - warm > 25_000 && t - told > 60_000 && t - eased > easeGap * 1000L) { told = t; eased = t; easeGap = (easeGap * 2).coerceAtMost(1200); out += Cue("slow", "Ease off. Your heart is working hard for an easy run. You should be able to talk.", "Ease off. This one is easy") } } } else warm = 0
    }
    private fun far(t: Long, d: Double, out: MutableList<Cue>) {
        if (d < dist || !on) return; val s1 = secs(t); val was = dist; val s0 = tail.lastOrNull()?.let { secs(it.first) } ?: s1; dist = d
        while (d >= (splits.size + 1) * 1000.0) {
            val k = (splits.size + 1) * 1000.0; val at = if (d > was) s0 + (s1 - s0) * (k - was) / (d - was) else s1
            splits += Split(at - kmAt, if (kmHrS > 0) (kmHr / kmHrS).roundToInt() else 0, if (kmCadN > 0) (kmCad / kmCadN).roundToInt() else 0); kmAt = at; kmHr = 0.0; kmHrS = 0.0; kmCad = 0.0; kmCadN = 0
            if (!sort.wheels || splits.size % 5 == 0) out += Cue("km", if (sort.wheels) "${splits.size} kilometres. Average ${(mean * 3.6).roundToInt()} kilometres an hour." else "Kilometre ${splits.size}. ${said(splits.last().secs)}.${if (coach > 0) onCourse(s1) else ""}", if (coach > 0) course(s1).first else "")
        }
        tail.addLast(t to d); while (tail.size > 2 && t - tail[1].first > 18_000) tail.removeFirst()
        if ((aim?.km ?: 0.0) > 0) { val m = aim!!.v * 1000; if (!met && d >= m) { met = true; val late = s1 - aim.to; out += if (aim.k == "race") Cue("done", "That is it. ${Aim.named(aim.v).replace(" km", " kilometres")} in ${said(s1)}. ${if (late <= 0) "You did it." else "${said(late)} outside the time you wanted, and a good run all the same."}", "${Aim.named(aim.v)} in ${clock(s1)}") else Cue("done", "That is your ${aim.v.trim()} kilometres, in ${said(s1)}.") }
            else if (coach > 0 && !lastKm && !met && aim.v >= 3 && d >= m - 1000) { lastKm = true; out += Cue("half", "One kilometre to go.${if (aim.k == "race") gain(s1).let { if (it >= 3) " You are ${said(it)} ahead." else if (it <= -3) " You are ${said(-it)} behind, so use what you have left." else " You are right on time." } else " Finish well."}", "1 km to go") } else if (!half && !met && aim.v >= 2 && d >= m / 2) { half = true; out += Cue("half", "Halfway.") } }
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
        val x = segs.getOrNull(seg) ?: return; val l = left(t) ?: return; if (l.first > 0) { if (coach > 0) ahead(t, x, l, out); return }; next(t, x, l.second, false, out)
    }
    /** Which go this is at the parts the session is there for: 2 to 5 is the second of five. */
    fun rep(i: Int = seg): Pair<Int, Int>? { if (segs.getOrNull(i)?.hard != true) return null; val l = segs.indices.filter { segs[it].hard }; return if (l.size < 2) null else l.indexOf(i) + 1 to l.size }
    /** How a part that is over went against its pace: 1 for quicker, -1 for slower, 0 for right. Null where there was none, or it was too short to say. */
    fun went(i: Int): Int? { val b = segs.getOrNull(i)?.takeIf { sort == Sort.RUN }?.pace ?: return null; val (s, m) = parts.getOrNull(i) ?: return null; if (s < 25 || m < 80) return null; val p = s / (m / 1000); val slack = if (s < 120) .05 else .03; return if (p < b.quick * (1 - slack)) 1 else if (p > b.slow * (1 + slack)) -1 else 0 }
    /** Of the parts that count, how many were on pace and how many there were to go by. */
    val hits: Pair<Int, Int> get() = segs.indices.filter { segs[it].hard }.mapNotNull { went(it) }.let { l -> l.count { it == 0 } to l.size }
    /** Ends the part that is on and goes on to the next. `metres` when it was a distance that was covered, `cut` when they chose to move on. */
    private fun next(t: Long, x: Seg, metres: Boolean, cut: Boolean, out: MutableList<Cue>) {
        val s = if (metres || cut) secs(t) else segS + x.s; parts += (s - segS) to (dist - segM); segS = s; segM = if (metres && !cut) segM + x.m else dist; seg++; since = 0; side = 0; off = false; told = 0; near = 999; warm = 0
        val y = segs.getOrNull(seg); val (ok, all) = hits
        if (y == null) { out += Cue("done", if (coach > 0 && all > 1) "That is the whole session. $ok of $all on pace. Walk for a few minutes before you stop." else "That is the whole session. Carry on if you like.", if (coach > 0 && all > 1) "Session done. $ok of $all on pace" else "That is the whole session. Carry on if you like."); return }
        val long = if (y.m > 0 && sort.far) if (y.m >= 1000) "${(y.m / 1000.0).trim()} ${if (y.m == 1000) "kilometre" else "kilometres"}" else "${y.m} metres" else said(y.s.toDouble()); val w = "${y.name}, $long${if (coach > 0 && y.k == x.k && seg == segs.size - 1) " to finish" else ""}"; val b = target
        if (coach == 0) { out += Cue("part", "$w.", if (b == null) w else "$w at ${b.text}"); return }
        val was = went(seg - 1)?.takeIf { x.hard && !cut }?.let { v -> "${short(parts.last().let { it.first / it.second * 1000 })} a kilometre. ${when (v) { 1 -> if (rep(seg - 1)?.let { it.first < it.second } == true) "A little quick, so hold back on the next one." else "Quicker than planned."; -1 -> "A little slow. Keep the next one even."; else -> "Right on pace." }} " }.orEmpty().let { if (rep(seg - 1)?.let { r -> r.first == r.second } == true) it.replace(" Keep the next one even.", "") else it }
        val r = rep(); val go = r?.let { (i, n) -> if (i == n) " Last one." else " Number $i of $n." }.orEmpty(); val how = if (b != null && y.hard) " Aim for ${short(((b.quick + b.slow) / 10.0).roundToInt() * 5.0)} a kilometre." else if (b == null && segs.indexOfFirst { it.k == y.k } == seg) " ${y.feel}." else ""
        out += Cue("part", "$was$w.$go$how", "${y.name}${r?.let { " ${it.first} of ${it.second}" }.orEmpty()}, $long${b?.let { " at ${it.text}" }.orEmpty()}")
    }
    /** What is coming, a little before it does: ten seconds, then three short ticks. */
    private fun ahead(t: Long, x: Seg, l: Pair<Double, Boolean>, out: MutableList<Cue>) {
        val y = segs.getOrNull(seg + 1); val to = y?.name?.lowercase(); if (y?.k == x.k) return
        if (l.second) { val gate = if (x.m >= 1000) 100 else 50; if (x.m >= 300 && l.first <= gate && near > gate) { near = gate; out += Cue("soon", "$gate metres left.", "$gate metres left") }; return }
        val n = kotlin.math.ceil(l.first).toInt(); if (n in 4..10 && x.s >= 45 && near > 10) { near = 10; out += Cue("soon", if (y == null) "10 seconds left." else "In 10 seconds, $to.", if (y == null) "10 seconds left" else "${y.name} in 10 seconds") } else if (n in 1..3 && x.s >= 20 && near > n) { near = n; out += Cue("tick", "", "") }
    }
    /** The last warning given about the end of this part: seconds or metres. */
    private var near = 999
    private var warm = 0L
    private var eased = 0L
    private var easeGap = 120
    private var lastKm = false
    private var mid = false
    private var heard = 0L
    private var tip = 0
    private var fed = 0
    /** How long the whole session should take, and how much of it is behind them, in seconds. */
    val whole: Int by lazy { segs.sumOf { it.s } }
    fun through(at: Long = now): Double = segs.take(seg).sumOf { it.s } + (segs.getOrNull(seg)?.let { x -> left(at)?.let { (l, m) -> x.s * (1 - l / maxOf(1, if (m) x.m else x.s)) } } ?: 0.0)
    /** Seconds ahead of the time they are after, or behind it when it is below nought. */
    fun gain(s: Double = secs()) = if (aim?.k == "race") dist / (aim.v * 1000) * aim.to - s else 0.0
    /** Where a kilometre leaves them: for the screen, and out loud. */
    private fun course(s: Double): Pair<String, String> {
        val a = aim; if (a?.k == "race") { val g = gain(s); return if (g >= 3) "${clock(g)} ahead" to " You are ${said(g)} ahead." else if (g <= -3) "${clock(-g)} behind" to " You are ${said(-g)} behind." else "Right on time" to " Right on time." }
        if (a?.k == "km" && a.v >= 3 && splits.size >= 2 && splits.size < a.v) { val all = s / dist * a.v * 1000; return "On course for ${clock(all)}" to if (splits.size % 2 == 0 || coach > 1) " On course for ${said(all)}." else "" }
        if (a?.k == "pace" || segs.size == 1) target?.let { b -> val p = splits.last().secs; return if (p < b.quick * .98) "Quicker than planned" to " A little quick." else if (p > b.slow * 1.02) "Slower than planned" to "" else "On pace" to " Right on pace." }
        return "" to ""
    }
    private fun onCourse(s: Double) = course(s).second
    /** What a coach running beside them would say when nothing else needs saying. */
    private fun talk(t: Long, out: MutableList<Cue>) {
        if (out.isNotEmpty()) { heard = t; return }; if (coach == 0 || !sort.feet) return; val s = secs(t); val x = segs.getOrNull(seg); val l = left(t)
        val calm = t - heard > 20_000 && (l == null || l.second && l.first > 150 || !l.second && l.first > 25)
        if (!calm) return
        if (!mid && whole >= 1200 && x != null && through(t) >= whole / 2.0) { mid = true; heard = t; val n = (whole / 2 / 60.0).roundToInt(); if (through(t) < whole * .6) out += Cue("half", "Halfway. $n minutes done, $n to go.", "Halfway"); return }
        val long = maxOf(whole / 60.0, if (aim?.k == "min") aim.v else 0.0, (aim?.km ?: 0.0) * 6) >= 75; if (long && s >= (fed + 1) * 1800) { fed = (s / 1800).toInt(); heard = t; out += Cue("fuel", "${fed * 30} minutes done. Have a drink, and something to eat if you brought it.", "Time for a drink"); return }
        if (coach < 2 || sort != Sort.RUN && sort != Sort.TREAD || x?.k == "F" || x?.k == "W" || t - heard < 300_000 || s < 240) return
        heard = t; val c = step(t); out += if (c in 120..157 && speed(t) > 2.0) Cue("tip", "You are taking $c steps a minute. Try shorter, quicker ones.", "Shorter, quicker steps") else TIPS[tip++ % TIPS.size].let { Cue("tip", it, it.removeSuffix(".")) }
    }
    /** How it went in a few words, and a line to go with it. Null where there was nothing to go by. */
    fun verdict(): Pair<String, String>? {
        if (!sort.feet || secs() < 300) return null; val (ok, all) = hits
        if (aim?.k == "race" && dist >= aim.v * 995) { val g = aim.to - (if (splits.size >= aim.v.toInt()) secs() * aim.v * 1000 / dist else secs()); return if (g >= 0) "Goal beaten" to "${Aim.named(aim.v)}, ${clock(g)} inside the time you wanted." else "So close" to "${clock(-g)} outside the time you wanted. A little slower at the start often makes the difference." }
        if (all > 0) { val fast = segs.indices.count { segs[it].hard && went(it) == 1 }; val part = if (all == 1) "the hard part" else if (ok == 0) "None of the $all parts" else "$ok of the $all parts"
            return if (ok == all) "Well judged" to (if (all == 1) "You held the pace all the way through the hard part." else "All $all parts were on pace.") else if (fast > all / 2) "Quicker than planned" to (if (all == 1) "The hard part was quicker than planned. If it felt easy, your paces may be due a change." else "${if (fast == all) "All" else "$fast of the"} $all parts were quicker than planned. If that felt easy, your paces may be due a change.") else if (ok * 2 >= all) "Good work" to (if (all == 1) "The work is done, even if the pace moved about." else "$part were on pace.") else "Good effort" to (if (all == 1) "The hard part was slower than planned. That happens on hills, in wind and on tired legs." else "$part were on pace. Hills, wind and tired legs slow everyone, and the work still counts.") }
        val easy = segs.isNotEmpty() && segs.none { it.hard }; val z = zones.sum(); if (easy && top > 0 && z > 300) { val p = ((zones[0] + zones[1] + zones[2]) / z * 100).roundToInt(); return if (p >= 80) "Nicely easy" to "Your heart rate stayed low for $p% of it. That is how easy runs work." else "A bit hard for an easy run" to "Your heart rate was high for ${100 - p}% of it. Go slower next time and it will do you more good." }
        if (paceAll >= 120) { val p = (paceOk / paceAll * 100).roundToInt(); return (if (p >= 75) "Well judged" else "Good work") to "On pace for $p% of it." }
        if (splits.size >= 4) { val h = splits.size / 2; val a = splits.take(h).sumOf { it.secs } / h; val b = splits.takeLast(h).sumOf { it.secs } / h; if (b < a * .985) return "Strong finish" to "The second half was ${clock(a - b)} a kilometre quicker than the first."; if (b < a * 1.015) return "Even all the way" to "Both halves were run at the same pace."; if (b > a * 1.05) return "A quick start" to "You slowed by ${clock(b - a)} a kilometre. Start a little gentler next time." }
        return null
    }
    private fun spot(la: Double, lo: Double) {
        val o = first ?: doubleArrayOf(la, lo).also { first = it }; val x = ((lo - o[1]) * PI / 180 * cos(o[0] * PI / 180) * 6371000).toFloat(); val y = ((la - o[0]) * PI / 180 * 6371000).toFloat()
        val l = route.lastOrNull(); if (l == null || hypot(x - l[0], y - l[1]) > 6) { route += floatArrayOf(x, y, if (kick) 1f else 0f); kick = false }
    }
    /** Long enough to be worth keeping. */
    val worth get() = secs() >= 60 || dist >= 200

    companion object {
        /** A pace as someone would say it. */
        fun short(v: Double): String { val s = v.roundToInt(); return "${s / 60}${if (s % 60 == 0) " minutes" else " ${if (s % 60 < 10) "oh " else ""}${s % 60}"}" }
        fun said(v: Double): String { val s = v.roundToInt(); return listOf(s / 3600 to "hour", s / 60 % 60 to "minute", s % 60 to "second").filter { it.first > 0 }.joinToString(" ") { "${it.first} ${it.second}${if (it.first == 1) "" else "s"}" } }
        private val TIPS = listOf("Shoulders down, hands loose.", "Run tall.", "Look ahead, not at your feet.", "Light, quick steps.", "Breathe all the way out. The breath in looks after itself.", "Let your feet land under you, not out in front.")
        fun of(sort: Sort, top: Int, aim: Aim?, segs: List<Seg>, lines: List<String>, coach: Int = 0) = Tally(sort, top, aim, segs, coach).apply { lines.forEach { add(it) } }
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
            return JSONObject().put("v", 1).put("id", id).put("kind", t.sort.id).put("start", t.start).put("end", t.end).put("secs", Math.round(t.secs())).put("m", Math.round(t.dist)).put("kcal", Math.round(t.kcal)).put("steps", t.steps).put("up", Math.round(t.up)).put("down", Math.round(t.down)).put("floors", Math.round(t.floors)).put("vo2", Math.round(t.vo2 * 10) / 10.0).apply { if (t.sweat > 0) put("sweat", Math.round(t.sweat)); if (t.paceAll >= 60) put("pace", JSONObject().put("ok", Math.round(t.paceOk)).put("all", Math.round(t.paceAll)).apply { t.aim?.band?.let { if (t.segs.isEmpty()) put("p", JSONArray().put(it.quick).put(it.slow)) } }); if (t.aim?.k == "race") put("race", JSONArray().put(t.aim.v).put(t.aim.to.roundToInt())) }
                .put("hr", pairs("h")).put("d", pairs("d")).put("c", pairs("c")).put("e", pairs("e")).put("gps", g).put("f", f).put("stops", stops).put("laps", two(t.laps)).put("parts", two(t.parts)).put("rec", JSONArray().apply { t.rec.forEach { put(it.first).put(it.second) } }).apply { if (plan != null) put("plan", plan) }
        }
    }
}
