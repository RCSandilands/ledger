package app.ledger.fitness

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val RAD = PI / 180
private fun metres(la: Double, lo: Double, to: Fix) = hypot((to.lo - lo) * RAD * cos((la + to.la) / 2 * RAD), (to.la - la) * RAD) * 6371000
private fun top(kind: String) = when (kind) { "ride" -> 32.0; "walk" -> 5.0; "hike" -> 6.0; else -> 12.0 }

class Fix(val t: Long, val la: Double, val lo: Double, val al: Double?, val ac: Float, val b: Boolean)

/** Steadies raw readings before they are counted. The same as `steady` in js/lib/trip.js. v is the phone's own measure of speed, in metres a second. */
class Steady(private val kind: String) {
    private val q = when (kind) { "ride" -> 8.0; "walk", "hike" -> 1.5; else -> 3.0 }
    private var la = 0.0
    private var lo = 0.0
    private var t = 0L
    private var p = -1.0
    fun next(f: Fix, v: Float?): Fix? {
        if (f.ac > 30 || f.t <= t) return null
        val dt = (f.t - t) / 1000.0; val r = max(1.0, f.ac.toDouble()).let { it * it }
        if (p >= 0 && !f.b && dt <= 10 && metres(la, lo, f) > top(kind) * dt + 3 * f.ac) return null
        if (p < 0 || f.b || dt > 10) { la = f.la; lo = f.lo; p = r } else { p += dt * q * q; val k = p / (p + r); la += k * (f.la - la); lo += k * (f.lo - lo); p *= 1 - k }
        t = f.t
        return if (v != null && v < .4 && !f.b) null else Fix(f.t, Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6, f.al, f.ac, f.b)
    }
}

/** The same sums as js/lib/trip.js, kept here so kilometres can be counted and spoken with the screen off. Change both together. */
class Trip(kind: String) {
    private val most = top(kind)
    private val ride = kind == "ride"
    private var last: Fix? = null
    private var lap = 0.0
    var d = 0.0; private set
    var m = 0.0; private set
    val laps = mutableListOf<Double>()

    /** True if the reading counts. */
    fun take(f: Fix): Boolean {
        if (f.ac > 30) return false
        val l = last
        if (l == null || f.b) { if (l != null && f.t <= l.t) return false; last = f; return true }
        val dt = (f.t - l.t) / 1000.0
        if (dt <= 0) return false
        val s = metres(l.la, l.lo, f)
        if (s < min(10.0, max(4.0, f.ac * .5)) || s / dt > most) return false
        val moving = if (s / dt > .3 && !(dt > 30 && s / dt < .6)) dt else 0.0
        var k = (laps.size + 1) * 1000.0
        while (d + s >= k) { val at = m + moving * (k - d) / s; laps += at - lap; lap = at; k += 1000 }
        d += s; m += moving; last = f
        return true
    }

    /** What to say after a reading that took the trip on from `was` metres. The same words as `calls` in js/lib/trip.js. goal is in km. */
    fun calls(was: Double, before: Int, goal: Double): String {
        val n = laps.size; val out = mutableListOf<String>()
        if (n > before && !(ride && n % 5 != 0)) out += if (ride) "$n kilometres. Average ${(d / m * 3.6).roundToInt()} kilometres an hour." else "Kilometre $n. ${spoken(laps[n - 1])}."
        fun past(at: Double) = goal > 0 && was < at && d >= at
        if (past(goal * 1000)) out += "That is your ${count(goal, "kilometre")} done, in ${spoken(m)}." else if (goal >= 2 && past(goal * 500)) out += "Halfway."
        return out.joinToString(" ")
    }
    private fun count(n: Double, w: String): String { val r = Math.round(n * 10) / 10.0; return (if (r % 1 == 0.0) "${r.toInt()}" else "$r") + " $w" + if (r == 1.0) "" else "s" }
    private fun spoken(v: Double): String { val s = v.roundToInt(); return listOf(s / 3600 to "hour", s / 60 % 60 to "minute", s % 60 to "second").filter { it.first > 0 }.joinToString(" ") { count(it.first.toDouble(), it.second) } }
}
