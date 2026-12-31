package app.ledger.fitness.watch

import android.content.Context
import app.ledger.fitness.Taps
import app.ledger.fitness.objects
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** One set: weight in kg, reps, seconds, km, and whether it is a warm-up. */
class Put(val w: Double, val r: Int, val t: Int = 0, val far: Double = 0.0, val warm: Boolean = false) {
    fun json(): JSONArray = JSONArray().put(w).put(r).put(t).put(far).put(if (warm) 1 else 0)
    companion object { fun of(a: JSONArray?) = Put(a?.optDouble(0, 0.0) ?: 0.0, a?.optInt(1) ?: 0, a?.optInt(2) ?: 0, a?.optDouble(3, 0.0) ?: 0.0, a?.optInt(4) == 1) }
}
/** One exercise: what is planned and what has been done. */
class Move(val j: JSONObject) {
    val id: String = j.optString("x"); val name: String = j.optString("n").ifEmpty { id }; val rest = j.optInt("r", 90).coerceIn(0, 900); val step = j.optDouble("st", 2.5).takeIf { it > 0 } ?: 2.5; val pair = j.optInt("p") == 1; val each = j.optInt("ea") == 1
    val plan: MutableList<Put> = list("s"); val did: MutableList<Put> = list("d")
    private fun list(k: String) = j.optJSONArray(k).let { l -> if (l == null) mutableListOf() else (0 until l.length()).map { Put.of(l.optJSONArray(it)) }.toMutableList() }
    val left get() = (plan.size - did.size).coerceAtLeast(0)
    /** The set to do now, or a copy of the last one if more are being done than were planned. */
    val now get() = plan.getOrNull(did.size) ?: did.lastOrNull() ?: Put(0.0, 10)
    val timed get() = j.optInt("t") == 1 || now.t > 0 && now.r == 0
    fun keep(): JSONObject = j.put("s", JSONArray(plan.map { it.json() })).put("d", JSONArray(did.map { it.json() }))
    /** Another weight or number of reps for this set, and for the ones after it that were to be the same. */
    fun change(to: Put) {
        val k = did.size; val was = now; if (k >= plan.size) plan += to
        for (i in k until plan.size) { val x = plan[i]; if (i == k) plan[i] = to else if (x.warm == was.warm && x.w == was.w) plan[i] = Put(to.w, if (x.r == was.r) to.r else x.r, if (x.t == was.t) to.t else x.t, x.far, x.warm) }
    }
}

/** A gym session followed on the watch alone. Every change is kept at once, so nothing is lost if the watch restarts. */
class Session(private val j: JSONObject) {
    val id: String = j.optString("id"); val name: String = j.optString("name"); val start = j.optLong("start")
    val moves = j.optJSONArray("items").objects().map { Move(it) }.toMutableList()
    var at = j.optInt("at").coerceIn(0, (moves.size - 1).coerceAtLeast(0))
    val move get() = moves.getOrNull(at)
    val done get() = moves.isNotEmpty() && moves.all { it.left == 0 }
    val sets get() = moves.sumOf { m -> m.did.count { !it.warm } }
    val all get() = moves.sumOf { m -> maxOf(m.plan.size, m.did.size) }
    val part get() = if (all == 0) 0f else moves.sumOf { it.did.size } / all.toFloat()
    val lifted get() = moves.sumOf { m -> m.did.filter { !it.warm }.sumOf { it.w * it.r * if (m.each) 2 else 1 } }
    /** The set that follows this one, once `add` has been called. */
    val next: Move? get() = move?.takeIf { it.left > 0 } ?: moves.firstOrNull { it.left > 0 }
    /** Marks the set done and moves on. Gives the seconds to rest, or 0 where the next one follows straight away. */
    fun add(): Int {
        val m = move ?: return 0; val s = m.now; m.did += s; if (m.did.size > m.plan.size) m.plan += s; if (done) return 0; if (s.warm && m.left > 0) return 0
        // Exercises that are paired take turns, with the rest after the last of them.
        var a = at; while (a > 0 && moves[a - 1].pair) a--; var b = at; while (b < moves.size - 1 && moves[b].pair) b++
        if (b > a) { for (i in at + 1..b) if (moves[i].left > 0 && moves[i].did.count { !it.warm } < m.did.count { !it.warm }) { at = i; return 0 }; (a..b).filter { moves[it].left > 0 }.minByOrNull { i -> moves[i].did.count { !it.warm } }?.let { at = it; return (a..b).maxOf { i -> moves[i].rest } } }
        if (m.left == 0) at = ((at + 1 until moves.size) + (0 until at)).firstOrNull { moves[it].left > 0 } ?: at
        return m.rest
    }
    fun undo(): Boolean { val m = move ?: return false; if (m.did.isEmpty()) return false; m.did.removeAt(m.did.size - 1); return true }
    /** Adds an exercise, after the one being done, and goes to it if that one is finished. */
    fun bring(x: JSONObject) { val y = JSONObject(x.toString()); val s = y.optJSONArray("s")?.optJSONArray(0); if ((y.optJSONArray("s")?.length() ?: 0) < 2) y.put("s", JSONArray().put(s).put(s).put(s)); val i = if (moves.isEmpty()) 0 else at + 1; val was = move; moves.add(i.coerceAtMost(moves.size), Move(y)); if (was == null || was.left == 0) at = i.coerceAtMost(moves.size - 1) }
    override fun toString(): String = j.put("items", JSONArray(moves.map { it.keep() })).put("at", at).toString()
    /** What goes to the phone: only what was done. */
    fun send(end: Long): JSONObject = JSONObject().put("id", id).put("name", name).put("start", start).put("end", end).apply { j.optJSONObject("plan")?.let { put("plan", it) } }
        .put("items", JSONArray(moves.filter { it.did.isNotEmpty() }.map { m -> JSONObject().put("x", m.id).put("s", JSONArray(m.did.map { it.json() })).apply { if (m.pair) put("p", 1) } }))
}

object Lift {
    private fun p(c: Context) = c.getSharedPreferences("lift", Context.MODE_PRIVATE)
    fun get(c: Context): Session? = p(c).getString("on", null)?.let { s -> runCatching { Session(JSONObject(s)) }.getOrNull() }
    fun on(c: Context) = p(c).contains("on")
    fun keep(c: Context, s: Session) { p(c).edit().putString("on", s.toString()).commit() }
    fun start(c: Context, g: JSONObject?, now: Long = System.currentTimeMillis()): Session {
        val j = JSONObject((g ?: JSONObject().put("name", "Workout").put("items", JSONArray())).toString()); j.put("from", j.optString("id")).put("id", "g$now").put("start", now).put("at", 0); return Session(j).also { keep(c, it); Hold.redraw(c) }
    }
    /** Planned sessions done here that the phone may still be offering. */
    fun did(c: Context, g: JSONObject): Boolean = g.optJSONObject("plan")?.let { key(it) in (p(c).getStringSet("did", emptySet()) ?: emptySet()) } == true
    private fun key(p: JSONObject) = "${p.optString("id")} ${p.optInt("w")} ${p.optInt("d")}"
    /** The whole of a session marked as done just as it was planned, for one done without the watch. It is taken to have ended now, after three quarters of a minute a set and the rests. */
    fun whole(c: Context, g: JSONObject, now: Long = System.currentTimeMillis()): Session? {
        if (on(c)) return null; val s = Session(JSONObject(g.toString())); val secs = s.moves.sumOf { m -> m.plan.sumOf { 45 + it.t + m.rest } }.coerceIn(300, 10_800); val x = start(c, g, now - secs * 1000L)
        for (m in x.moves) while (m.left > 0) m.did += m.now; keep(c, x); return end(c, true, now)
    }
    fun end(c: Context, keep: Boolean, now: Long = System.currentTimeMillis()): Session? {
        val s = get(c) ?: return null; Rest.stop(c); val out = s.send(now); val any = (out.optJSONArray("items")?.length() ?: 0) > 0
        p(c).edit().remove("on").apply { if (keep && any) out.optJSONObject("plan")?.let { putStringSet("did", ((p(c).getStringSet("did", emptySet()) ?: emptySet()).toList().takeLast(20) + key(it)).toSet()) } }.commit()
        if (keep && any) Hold.tap(c, Taps.gym(out, s.start)); if (Go.sort == Sort.GYM && Go.is_ in listOf("on", "off")) Go.send(c, "end"); Hold.redraw(c); return if (any) s else null
    }
}
fun kilos(v: Double): String = if (v == Math.rint(v)) "${v.roundToInt()}" else "%.2f".format(java.util.Locale.US, v).trimEnd('0').trimEnd('.')
/** A set in words: "60 kg for 8". */
fun Move.say(s: Put): String = when { s.far > 0 -> (if (s.far < 1) "${(s.far * 1000).roundToInt()} m" else "${kilos(s.far)} km") + if (s.w > 0) " with ${kilos(s.w)} kg" else ""; s.t > 0 && s.r == 0 -> spell(s.t) + if (s.w > 0) " with ${kilos(s.w)} kg" else ""; s.w > 0 -> "${kilos(s.w)} kg${if (each) " each" else ""} for ${s.r}"; else -> if (s.r == 1) "1 rep" else "${s.r} reps" }
