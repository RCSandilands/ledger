package app.ledger.fitness

import java.time.LocalDate
import java.time.LocalTime
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** So far and the goal. A goal of nought means there is none. */
class Goal(val v: Double, val goal: Double) {
    val part get() = if (goal > 0) (v / goal).coerceIn(0.0, 1.0).toFloat() else 0f
    val met get() = goal > 0 && v >= goal
    val left get() = goal - v
}
class Day(val date: LocalDate, val top: String, val big: String, val sub: String, val kind: String) { val session get() = kind == "train" || kind == "run" || kind == "class" }
class Night(val h: Double, val goal: Double, val deep: Int, val rem: Int, val light: Int, val awake: Int, val score: Int?, val from: String, val to: String) { val staged get() = deep + rem + light > 0 }
class Week(val done: Int, val goal: Int, val days: List<Boolean>, val today: Int)
class Weigh(val kg: Double, val d: Double?, val pts: List<Double>)
class Scan(val date: LocalDate?, val kg: Double?, val fat: Double?, val muscle: Double?, val water: Double?, val bmr: Double?, val fats: List<Double>, val muscles: List<Double>)
class Habit(val id: String, val name: String, val done: Boolean)

/**
 * What the pages last said about the day, as it stands now: yesterday's totals are put back to nought, and anything
 * tapped on a widget or the watch since then is added on. Any part may be missing. No Android in here, so it can be tested.
 */
class Glimpse(raw: String?, taps: List<JSONObject> = emptyList(), val today: LocalDate = LocalDate.now()) {
    private val j = read(raw)
    private val now = j.optJSONObject("now")
    private val then = now?.day("date")
    private val fresh = then == today
    private val mine = taps.filter { it.optString("date") == today.toString() }.sortedBy { it.optLong("at") }

    val empty = now == null && j.optJSONArray("days") == null
    val light = j.optBoolean("light", false)
    val accent = colour(j.word("accent"))
    val days: List<Day> = j.optJSONArray("days").objects().mapNotNull { d -> d.day("date")?.let { Day(it, d.word("top"), d.word("big"), d.word("sub"), d.word("kind")) } }.filter { it.big.isNotEmpty() }.sortedBy { it.date }
    val day = days.firstOrNull { it.date == today }
    /** Today's session, or the next one there is. */
    val next = days.firstOrNull { it.date >= today && (it.session || it.kind.isEmpty() && it.date == today) }

    val kcal = goal("kcal"); val prot = goal("prot"); val carb = goal("carb"); val fat = goal("fat"); val steps = goal("steps"); val train = goal("train")
    val water: Goal? = goal("water").let { g -> val more = mine.filter { it.optString("k") == "water" }.sumOf { it.optInt("ml").coerceIn(0, 5000) }; if (g == null && more == 0) null else Goal((g?.v ?: 0.0) + more, g?.goal ?: 0.0) }
    /** The size of their own glass, which is what one press of the button adds. */
    val glass = now?.num("glass")?.roundToInt()?.takeIf { it in 50..2000 } ?: 250
    val sleep = now?.takeIf { fresh }?.optJSONObject("sleep")?.let { s -> s.num("h")?.takeIf { it > 0 }?.let { Night(it, s.num("goal") ?: 0.0, s.int("deep"), s.int("rem"), s.int("light"), s.int("awake"), s.num("score")?.roundToInt(), s.word("from"), s.word("to")) } }
    /** Once a new week has begun, nothing has been done in it yet. */
    val week = now?.optJSONObject("week")?.let { w ->
        val at = w.int("today").coerceIn(0, 6); val first = (then ?: today).minusDays(at.toLong()); val gone = (today.toEpochDay() - first.toEpochDay()).coerceAtLeast(0)
        val l = w.optJSONArray("days"); val old = gone > 6
        Week(if (old) 0 else w.int("done"), w.int("goal"), List(7) { !old && (l?.optDouble(it, 0.0) ?: 0.0) > 0 }, (gone % 7).toInt())
    }
    val streak = now?.num("streak")?.roundToInt()?.takeIf { it > 0 }
    val weight = now?.optJSONObject("weight")?.let { w -> w.num("kg")?.let { Weigh(it, w.num("d"), w.optJSONArray("pts").nums()) } }
    val body = now?.optJSONObject("body")?.let { b -> val p = b.optJSONObject("pts"); Scan(b.day("date"), b.num("kg"), b.num("fat"), b.num("muscle"), b.num("water"), b.num("bmr"), p?.optJSONArray("fat").nums(), p?.optJSONArray("muscle").nums()).takeIf { it.kg != null || it.fat != null || it.muscle != null } }
    val kg = weight?.kg ?: body?.kg
    val habits = now?.optJSONArray("habits").objects().mapNotNull { h -> val id = h.word("id"); if (id.isEmpty() || h.word("name").isEmpty()) null else Habit(id, h.word("name"), mine.lastOrNull { it.optString("k") == "habit" && it.optString("id") == id }?.optBoolean("on") ?: (fresh && h.optBoolean("done"))) }
    val ready = now?.takeIf { fresh }?.optJSONObject("ready")?.let { r -> r.num("v")?.let { it.roundToInt() to r.word("word") } }
    val muscles = now?.optJSONArray("muscles").words()

    /** The five rings, in the order they are drawn from the outside in. A ring with no goal is left empty. */
    val rings get() = listOf(
        Ring("Training", GOLD, train?.part ?: 0f, train?.let { if (it.goal > 0) "${it.v.whole()} of ${it.goal.whole()}" else if (it.v > 0) "Done" else "Rest" } ?: "None yet", train?.met == true),
        Ring("Water", BLUE, water?.part ?: 0f, water?.let { "${litres(it.v)} l" } ?: "None yet", water?.met == true),
        Ring("Steps", GREEN, steps?.part ?: 0f, steps?.v?.whole() ?: "None yet", steps?.met == true),
        Ring("Protein", ORANGE, prot?.part ?: 0f, prot?.let { "${it.v.whole()} g" } ?: "None yet", prot?.met == true),
        Ring("Sleep", VIOLET, sleep?.let { Goal(it.h, it.goal).part } ?: 0f, sleep?.let { hours(it.h, true) } ?: "None yet", sleep?.let { it.goal > 0 && it.h >= it.goal } == true),
    )

    private fun goal(k: String): Goal? { val a = now?.optJSONArray(k) ?: return null; val v = a.num(0); val g = a.num(1); return if (v == null && g == null) null else Goal(if (fresh) v ?: 0.0 else 0.0, g ?: 0.0) }

    companion object {
        const val GOLD = 0xFFBF9310.toInt(); const val BLUE = 0xFF3987E5.toInt(); const val ORANGE = 0xFFD95926.toInt(); const val GREEN = 0xFF199E70.toInt(); const val VIOLET = 0xFF9085E9.toInt()
        /** The app used to send only the list of days. */
        private fun read(raw: String?): JSONObject = runCatching { if (raw.isNullOrBlank()) JSONObject() else if (raw.trimStart().startsWith("[")) JSONObject().put("days", JSONArray(raw)) else JSONObject(raw) }.getOrDefault(JSONObject())
        /** The same without the pictures, which are too big to keep beside it or send to a watch. */
        fun plain(raw: String): String = read(raw).apply { remove("pics") }.toString()
        /** Null if nothing was said about the map, empty if there is none now. */
        fun map(raw: String): String? = read(raw).run { if (!has("pics")) null else optJSONObject("pics")?.word("map") ?: "" }
        private fun colour(s: String): Int = Regex("#([0-9a-fA-F]{6})").matchEntire(s)?.let { it.groupValues[1].toLong(16).toInt() or 0xFF000000.toInt() } ?: 0xFFF4C02E.toInt()
    }
}
class Ring(val name: String, val colour: Int, val part: Float, val text: String, val met: Boolean)

/**
 * Taps on widgets and the watch that the pages have not taken yet. Once taken they are still shown until the pages next
 * say how the day stands, so nothing drops back for a moment or is counted twice.
 */
class Taps(raw: String?) {
    private val j = runCatching { JSONObject(raw ?: "{}") }.getOrDefault(JSONObject())
    private val wait = j.optJSONArray("wait").objects().toMutableList()
    private val taken = j.optJSONArray("taken").objects().toMutableList()
    /** Names of taps from the watch that have arrived, so one sent twice is only kept once. */
    val seen = j.optJSONArray("seen").words().toMutableList()
    val shown: List<JSONObject> get() = taken + wait

    fun add(t: JSONObject): Boolean {
        val k = t.optString("k"); val u = t.optString("u"); if (u.isNotEmpty() && u in seen) return false
        if (u.isNotEmpty()) { seen += u; while (seen.size > 60) seen.removeAt(0) }
        if (!(k == "water" && t.optInt("ml") in 1..5000 || k == "habit" && t.optString("id").isNotEmpty()) || t.optString("date").isEmpty()) return false
        wait += t; while (wait.size > 500) wait.removeAt(0)
        return true
    }
    /** Hands over everything that is waiting. */
    fun take(): String { val out = JSONArray(); wait.forEach { t -> out.put(JSONObject(t.toString()).apply { remove("u") }) }; taken += wait; wait.clear(); return out.toString() }
    /** The pages have said how things stand, with everything they took counted in. */
    fun settle() = taken.clear()
    override fun toString(): String = JSONObject().put("wait", JSONArray(wait)).put("taken", JSONArray(taken)).put("seen", JSONArray(seen)).toString()

    companion object {
        fun water(ml: Int, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "water").put("ml", ml).put("at", at).put("date", date.toString())
        fun habit(id: String, on: Boolean, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "habit").put("id", id).put("on", on).put("at", at).put("date", date.toString())
    }
}

/** What goes to the watch, and what the watch makes of it with its own taps that have not arrived yet. */
object Post {
    const val GLANCE = "/glance"; const val TAP = "/tap"; const val CAN = "ledger_watch"
    fun pack(plain: String?, taps: Taps): String = JSONObject().put("g", plain ?: "").put("taps", JSONArray(taps.shown)).put("seen", JSONArray(taps.seen)).toString()
    fun open(pack: String?, own: List<JSONObject>, today: LocalDate = LocalDate.now()): Glimpse {
        val j = runCatching { JSONObject(pack ?: "{}") }.getOrDefault(JSONObject()); return Glimpse(j.word("g").ifEmpty { null }, j.optJSONArray("taps").objects() + unseen(pack, own), today)
    }
    /** The watch's own taps the phone has not said it has. */
    fun unseen(pack: String?, own: List<JSONObject>): List<JSONObject> { val got = runCatching { JSONObject(pack ?: "{}").optJSONArray("seen").words() }.getOrDefault(emptyList()).toSet(); return own.filter { it.optString("u") !in got } }
}

fun JSONArray?.objects(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
fun JSONArray?.words(): List<String> = if (this == null) emptyList() else (0 until length()).filter { !isNull(it) }.map { optString(it) }.filter { it.isNotBlank() }
fun JSONArray?.nums(): List<Double> = if (this == null) emptyList() else (0 until length()).mapNotNull { num(it) }
fun JSONArray.num(i: Int): Double? = if (isNull(i)) null else optDouble(i).takeIf { it.isFinite() }
fun JSONObject.num(k: String): Double? = if (isNull(k)) null else optDouble(k).takeIf { it.isFinite() }
fun JSONObject.int(k: String): Int = num(k)?.roundToInt() ?: 0
fun JSONObject.word(k: String): String = if (isNull(k)) "" else optString(k)
fun JSONObject.day(k: String): LocalDate? = runCatching { LocalDate.parse(word(k)) }.getOrNull()

fun Double.whole(): String = String.format(Locale.UK, "%,d", Math.round(this))
/** One decimal place, and none if it is nought. */
fun Double.one(): String = String.format(Locale.UK, "%.1f", this).removeSuffix(".0")
fun litres(ml: Double) = String.format(Locale.UK, "%.2f", ml / 1000).trimEnd('0').trimEnd('.')
fun hours(h: Double, short: Boolean = false): String = mins((h * 60).roundToInt(), short)
fun mins(m: Int, short: Boolean = false): String = when { m < 60 -> "$m min"; m % 60 == 0 -> "${m / 60} h"; short -> "${m / 60}h ${"%02d".format(m % 60)}"; else -> "${m / 60} h ${m % 60} min" }
fun moved(d: Double?): String = when { d == null -> ""; abs(d) < 0.05 -> "no change"; d < 0 -> "down ${abs(d).one()} kg"; else -> "up ${d.one()} kg" }
fun named(d: LocalDate, today: LocalDate): String = when (d.toEpochDay() - today.toEpochDay()) { 0L -> "Today"; 1L -> "Tomorrow"; -1L -> "Yesterday"; in 2L..6L -> d.dayOfWeek.getDisplayName(TextStyle.FULL, Locale.UK); else -> "${d.dayOfMonth} ${d.month.getDisplayName(TextStyle.FULL, Locale.UK)}" }
val DAYS = listOf("M", "T", "W", "T", "F", "S", "S")
/** The letters under the week, which starts on whichever day the pages said. */
fun letters(w: Week, today: LocalDate): List<String> { val first = today.minusDays(w.today.toLong()).dayOfWeek.value - 1; return List(7) { DAYS[(first + it) % 7] } }
fun untilMidnight(now: LocalTime = LocalTime.now()): Long = (86_400L - now.toSecondOfDay()) * 1000 + 5000
