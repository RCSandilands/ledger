package app.ledger.fitness

import java.time.LocalDate
import java.time.LocalTime
import java.time.format.TextStyle
import java.util.Locale
import java.time.Instant
import java.time.ZoneId
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.exp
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
class Drink(val id: String, val name: String, val mg: Int)
/** How they last did a sauna: which, rounds, minutes out between them and minutes in. `n` sessions and `secs` so far this week. */
class Warm(j: JSONObject?, own: List<JSONObject>, today: LocalDate) {
    val kind = j?.word("k").orEmpty(); val rounds = (j?.num("n") ?: 1.0).roundToInt().coerceIn(1, 8); val gap = (j?.num("g") ?: 5.0).roundToInt().coerceIn(0, 30)
    private val mins = j?.optJSONObject("last"); fun mins(k: String) = mins?.num(k)?.takeIf { it in 0.5..60.0 }
    private val from = today.minusDays(today.dayOfWeek.value - 1L).toString(); private val new = own.filter { it.optString("date") >= from }
    val n = (j?.optJSONArray("week")?.optInt(0) ?: 0) + new.size; val secs = (j?.optJSONArray("week")?.optInt(1) ?: 0) + new.sumOf { it.optInt("s") }
}
/** Something to eat again with one press. `v` is its kcal, protein, carbs and fat, and `meals` the letters of the meals it is mostly eaten at. */
class Bite(val id: String, val name: String, val amount: String, val v: List<Int>, val meals: String)
/** A workout that can be logged as done. `km` is null where distance means nothing. */
class Act(val id: String, val name: String, val mins: Int, val km: Double?)
class Past(val name: String, val date: LocalDate, val mins: Int, val about: String)
/** A health sign: the last reading, the days before it, and the range that is usual for this person if that is known. */
class Vital(val k: String, val name: String, val unit: String, val v: Double, val date: LocalDate, val pts: List<Double>, val lo: Double?, val hi: Double?) {
    /** -1 below what is usual, 1 above it, 0 within it. */
    val side get() = if (lo == null || hi == null) 0 else if (v < lo - 1e-6) -1 else if (v > hi + 1e-6) 1 else 0
    val said get() = v.one() + if (unit.isEmpty()) "" else if (unit == "%") "%" else " $unit"
}
/** The meal it is likely to be at this hour, the same as on the phone. */
fun mealAt(h: Int) = if (h < 11) "b" else if (h < 15) "l" else if (h < 17) "s" else if (h < 22) "d" else "s"
/** How someone can feel, and how hard a workout can be, from 1 to 5. The same words as on the phone. */
val MOODS = listOf("Rough", "Low", "OK", "Good", "Great")
val EFFORT = listOf("Very easy", "Easy", "Moderate", "Hard", "All out")
val MEALS = linkedMapOf("b" to "Breakfast", "l" to "Lunch", "d" to "Dinner", "s" to "Snack")
/** What Samsung's body scan has to be told before it can work anything out. */
class Who(val cm: Double, val kg: Double, val male: Boolean, val age: Int)
/** How recovered they are, in words. */
class Ready(val word: String, val line: String)
class Meal(val slot: String, val name: String, val kcal: Int?, val mins: Int?, val to: String, val done: Boolean, val id: String = "", val meal: String = "", val v: List<Int> = emptyList()) { val about get() = listOfNotNull(kcal?.let { "${it.toDouble().whole()} kcal" }, mins?.let { mins(it) }).joinToString(", ") }
class Buy(val k: String, val name: String, val amount: String, val got: Boolean)
class Shop(val n: Int, val got: Int, val items: List<Buy>) { val left get() = (n - got).coerceAtLeast(0) }
/** `word` says it all; `big` is the sum at the front of it and `rest` what follows. */
class Budget(val spent: Double, val goal: Double, val word: String, val days: Int?) {
    val part get() = Goal(spent, goal).part
    private val sum = Regex("£[\\d,]+(\\.\\d+)?").matchAt(word, 0)?.value
    val big get() = sum ?: money(spent); val rest get() = if (sum != null) word.removePrefix(sum).trim().let { if (it == "left" || it == "over") "$it this week" else it } else if (word.isNotEmpty()) word else if (goal > 0) "spent of ${money(goal)}" else "spent this week"
}
class Plan(val name: String, val week: Int, val weeks: Int, val done: Int, val total: Int, private val say: String = "") { val part get() = Goal(done.toDouble(), total.toDouble()).part; val at get() = if (say.isNotEmpty()) say else if (weeks > 0) "Week $week of $weeks" else "Week $week"; val count get() = if (total > 0) "$done of $total sessions done" else if (done == 1) "1 session done" else "$done sessions done" }
/** Something they are aiming at: how far along, and in words. */
class Aim(val name: String, val kind: String, val part: Float, val now: String, val to: String, val done: Boolean, val say: String) { val short get() = if (done) "Reached" else now }
/**
 * What is left of the caffeine they have had. Times are minutes from the midnight the pages counted from, and `now` is on
 * the same clock, so it carries on through the night without the pages saying anything. The sum is the one in js/lib/caffeine.js.
 */
class Caf(private val had: List<Pair<Double, Double>>, private val half: Double, private val bed: Double, val now: Double) {
    fun at(m: Double) = had.sumOf { (mg, t) -> val h = (m - t) / 60; val out = LN2 / half; if (h <= 0) 0.0 else mg * IN / (IN - out) * (exp(-out * h) - exp(-IN * h)) }
    /** The same, some minutes from now. */
    fun on(mins: Double) = Caf(had, half, bed, now + mins)
    val level get() = at(now)
    /** The next time they are likely to go to bed. */
    val sleep = bed + ceil((now - bed) / 1440) * 1440
    val left get() = at(sleep)
    val bedtime = sleep.roundToInt().mod(1440).let { "%02d:%02d".format(it / 60, it % 60) }
    companion object { private const val LN2 = 0.6931471805599453; /** Most of a drink is taken up within the hour. */ private const val IN = 5.0 }
}
/** A month of days. `first` is the weekday of the 1st, from Monday, and each day is 0, 1 for trained or 2 for trained hard. */
class Month(val title: String, val first: Int, val days: List<Int>, val today: Int) { val on get() = days.count { it > 0 }; val said get() = if (on == 1) "1 day trained" else "$on days trained" }
/** A workout that was stopped part way. */
class Parked(val name: String, val done: Int, val all: Int)
/** A workout that is going on. `sent` is how many sets were marked on the watch that the phone has not answered yet. */
class Live(val title: String, val ex: String, val set: Int, val of: Int, val what: String, val next: String, val rest: Long, val done: Boolean, val sent: Int) {
    /** Every set of this exercise has been marked, so the phone has to say what follows. */
    val over get() = done || of > 0 && set > of
    val place get() = if (of > 0) "Set ${set.coerceAtMost(of)} of $of" else "Set $set"
}

/**
 * What the pages last said about the day, as it stands now: yesterday's totals are put back to nought, and anything
 * tapped on a widget or the watch since then is added on. Any part may be missing. No Android in here, so it can be tested.
 */
class Glimpse(raw: String?, taps: List<JSONObject> = emptyList(), val today: LocalDate = LocalDate.now(), private val clock: Long = System.currentTimeMillis(), walked: Int = 0) {
    private val j = read(raw)
    private val now = j.optJSONObject("now")
    private val then = now?.day("date")
    private val fresh = then == today
    private val mine = taps.filter { it.optString("date") == today.toString() }.sortedBy { it.optLong("at") }

    val empty = now == null && j.optJSONArray("days") == null
    val light = j.optBoolean("light", false)
    val accent = colour(j.word("accent"))
    /** For recording on the watch: the highest heart rate the zones use, and a planned session with parts to follow if there is one today. */
    val top = now?.optJSONObject("run")?.int("top") ?: 0
    /** The paces to train at, worked out on the phone from recent runs: name, quick end and slow end, in seconds a kilometre. */
    val paces: List<Triple<String, Int, Int>> = now?.optJSONObject("run")?.optJSONArray("paces").objects().mapNotNull { x -> Triple(x.word("n"), x.int("q"), x.int("s")).takeIf { it.first.isNotEmpty() && it.second in 120..1200 && it.third >= it.second } }
    val who: Who? = now?.optJSONObject("me")?.let { m -> Who(m.num("cm") ?: 0.0, m.num("kg") ?: 0.0, m.word("sex") == "male", m.int("age")) }?.takeIf { it.cm in 100.0..250.0 && it.age in 10..120 }
    val runPlan: JSONObject? = if (fresh) now?.optJSONObject("run")?.optJSONObject("plan")?.takeIf { (it.optJSONArray("segs")?.length() ?: 0) > 0 } else now?.optJSONObject("run")?.optJSONArray("next").objects().firstOrNull { it.day("date") == today }
    /** Planned runs for the days ahead, each with its date, so that one can be followed on a day the phone stayed at home. */
    val runs: List<JSONObject> = now?.optJSONObject("run")?.optJSONArray("next").objects().filter { it.day("date") != null && (it.optJSONArray("segs")?.length() ?: 0) > 0 }
    /** Times it thinks they could run: km and seconds. */
    val times: List<Pair<Double, Int>> = now?.optJSONObject("run")?.optJSONArray("times")?.let { a -> (0 until a.length()).mapNotNull { i -> a.optJSONArray(i)?.let { it.optDouble(0) to it.optInt(1) } } }.orEmpty().filter { it.first > 0 && it.second > 0 }
    val days: List<Day> = j.optJSONArray("days").objects().mapNotNull { d -> d.day("date")?.let { Day(it, d.word("top"), d.word("big"), d.word("sub"), d.word("kind")) } }.filter { it.big.isNotEmpty() }.sortedBy { it.date }
    val day = days.firstOrNull { it.date == today }
    /** Today's session, or the next one there is. */
    val next = days.firstOrNull { it.date >= today && (it.session || it.kind.isEmpty() && it.date == today) }

    /** How they said they feel today, 1 to 5. Nothing tapped yet, or taken back, is null. */
    val mood: Int? = (mine.lastOrNull { it.optString("k") == "mood" }?.optInt("v") ?: if (fresh) now?.int("mood") ?: 0 else 0).takeIf { it in 1..5 }

    /** Food added on the watch today that the pages have not counted yet, less any taken back. */
    private val ate = kept("eat")
    private fun kept(k: String): List<JSONObject> { val l = mine.filter { it.optString("k") == k }; val off = l.filter { it.optBoolean("off") }.map { it.optString("id") to it.optLong("at") }.toSet(); return l.filter { !it.optBoolean("off") && it.optString("id") to it.optLong("at") !in off } }
    private fun fed(k: String, i: Int): Goal? { val g = goal(k); val more = ate.sumOf { (it.optJSONArray("v")?.optDouble(i, 0.0) ?: 0.0) * it.optDouble("x", 1.0) }; return if (more <= 0 || g == null) g else Goal(g.v + more, g.goal) }
    val kcal = fed("kcal", 0); val prot = fed("prot", 1); val carb = fed("carb", 2); val fat = fed("fat", 3); val steps = goal("steps").let { g -> if (walked > (g?.v ?: 0.0)) Goal(walked.toDouble(), g?.goal ?: 0.0) else g }; val train = goal("train")
    val water: Goal? = goal("water").let { g -> val more = mine.filter { it.optString("k") == "water" }.sumOf { it.optInt("ml").coerceIn(-5000, 5000) }; if (g == null && more == 0) null else Goal(((g?.v ?: 0.0) + more).coerceAtLeast(0.0), g?.goal ?: 0.0) }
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
    val kg = taps.filter { it.optString("k") == "kg" }.maxByOrNull { it.optLong("at") }?.optDouble("v")?.takeIf { it > 0 } ?: weight?.kg ?: body?.kg
    val habits = now?.optJSONArray("habits").objects().mapNotNull { h -> val id = h.word("id"); if (id.isEmpty() || h.word("name").isEmpty()) null else Habit(id, h.word("name"), mine.lastOrNull { it.optString("k") == "habit" && it.optString("id") == id }?.optBoolean("on") ?: (fresh && h.optBoolean("done"))) }
    /** The newer parts are looked for beside `now` as well as in it. */
    private fun part(k: String): JSONObject? = now?.optJSONObject(k) ?: j.optJSONObject(k)
    val ready = part("ready")?.takeIf { fresh && it.word("word").isNotEmpty() }?.let { Ready(it.word("word"), it.word("line")) }
    val meals: List<Meal> = if (!fresh) emptyList() else (now?.optJSONArray("meals") ?: j.optJSONArray("meals")).objects().filter { it.word("name").isNotEmpty() }.map { m -> Meal(m.word("slotName"), m.word("name"), m.num("kcal")?.roundToInt(), m.num("mins")?.roundToInt()?.takeIf { it > 0 }, m.word("link").removePrefix("#").removePrefix("/").takeIf { ROUTE.matches(it) } ?: "food", m.optBoolean("done") || m.word("i").let { i -> i.isNotEmpty() && ate.any { it.optString("id") == i } }, m.word("i"), m.word("slot"), m.optJSONArray("v").nums().map { it.roundToInt() }) }
    /** The next one to eat, or the last if all are done. */
    val meal get() = meals.firstOrNull { !it.done } ?: meals.lastOrNull()
    val shop = part("shop")?.let { s ->
        val said = taps.filter { it.optString("k") == "shop" }.sortedBy { it.optLong("at") }; val last = said.lastOrNull()?.optString("id"); var more = 0
        val l = s.optJSONArray("items").objects().filter { it.word("k").isNotEmpty() && it.word("name").isNotEmpty() }.map { x -> val was = x.optBoolean("got"); val on = said.lastOrNull { it.optString("id") == x.word("k") }?.optBoolean("on") ?: was; if (on != was) more += if (on) 1 else -1; Buy(x.word("k"), x.word("name"), x.word("amount"), on) }
        val n = maxOf(s.int("n"), l.size)
        // What is still to get comes first. The one just ticked stays where it was, so the list does not jump under a finger.
        Shop(n, (s.int("got") + more).coerceIn(0, n), l.filter { !it.got || it.k == last } + l.filter { it.got && it.k != last }).takeIf { n > 0 }
    }
    val budget = part("budget")?.takeIf { b -> val left = b.num("days")?.toLong() ?: 6; then != null && today.toEpochDay() - then.toEpochDay() <= left }?.let { b -> val on = today.toEpochDay() - then!!.toEpochDay(); val s = b.num("spent"); val left = b.num("left"); if (s == null && left == null && b.word("word").isEmpty()) null else Budget(s ?: 0.0, b.num("goal") ?: 0.0, b.word("word"), b.num("days")?.roundToInt()?.let { (it - on).toInt().coerceAtLeast(0) }) }
    val plan = part("plan")?.takeIf { it.word("name").isNotEmpty() }?.let { Plan(it.word("name"), it.int("week"), it.int("weeks"), it.int("done"), it.int("total"), it.word("say")) }
    /** Once a new month has begun it is an empty one. */
    val month = part("month")?.let { m ->
        if (then == null || then.year == today.year && then.month == today.month) Month(m.word("title"), m.int("first").coerceIn(0, 6), m.optJSONArray("days").nums().map { it.roundToInt().coerceIn(0, 2) }.take(31), today.dayOfMonth).takeIf { it.days.isNotEmpty() }
        else Month(today.month.getDisplayName(TextStyle.FULL, Locale.UK), today.withDayOfMonth(1).dayOfWeek.value - 1, List(today.lengthOfMonth()) { 0 }, today.dayOfMonth)
    }
    /** Forgotten after three hours without a word, as nobody is still on the same set. */
    val live = part("live")?.takeIf { it.word("ex").isNotEmpty() || it.word("title").isNotEmpty() }?.let { l ->
        val at = j.optLong("heard", 0); val sets = taps.count { it.optString("k") == "set" && clock - it.optLong("at") < 3 * 3_600_000L }
        if (at > 0 && clock - at > 3 * 3_600_000L || at == 0L && !fresh) null else Live(l.word("title"), l.word("ex").ifEmpty { l.word("title") }, l.int("set").coerceAtLeast(1) + sets, l.int("of"), l.word("what"), l.word("next"), l.optLong("rest", 0), l.optBoolean("done"), sets)
    }
    val muscles = now?.optJSONArray("muscles").words()
    /** The date being counted down to, until it has passed. */
    val count: Pair<String, LocalDate>? = part("count")?.let { x -> x.day("date")?.takeIf { it >= today }?.let { x.word("name").ifEmpty { "The big day" } to it } }
    val parked = part("parked")?.takeIf { it.word("name").isNotEmpty() }?.let { Parked(it.word("name"), it.int("done"), it.int("all")) }
    /** The buttons they chose, by name. */
    val quick = (now?.optJSONArray("quick") ?: j.optJSONArray("quick")).words().distinct().take(4).ifEmpty { listOf("train", "scan", "add", "record") }
    /** What they want to read on the lock screen. Nothing unless they turned it on. */
    val lock = (now?.optJSONArray("lock") ?: j.optJSONArray("lock")).words()
    /** Each of those that has something to say, as a name and the words. The session has no name, as it goes first. */
    val lines: List<Pair<String, String>> get() = lock.mapNotNull { k -> when (k) {
        "next" -> day?.let { "" to (if (it.kind == "done") "${it.big}, done" else it.big) }
        "water" -> water?.let { "Water" to if (it.goal > 0) "${litres(it.v)} of ${litres(it.goal)} l" else "${litres(it.v)} l" }
        "food" -> kcal?.takeIf { it.goal > 0 }?.let { "Food" to if (it.v > it.goal) "${(it.v - it.goal).whole()} kcal over" else "${it.left.whole()} kcal left" }
        "protein" -> prot?.let { "Protein" to if (it.goal > 0) "${it.v.whole()} of ${it.goal.whole()} g" else "${it.v.whole()} g" }
        "steps" -> steps?.takeIf { it.v > 0 }?.let { "Steps" to "${it.v.whole()} steps" }
        "sleep" -> sleep?.let { "Sleep" to "${(it.h * 60).roundToInt() / 60} h ${(it.h * 60).roundToInt() % 60} min asleep" }
        "count" -> count?.let { (n, d) -> val x = d.toEpochDay() - today.toEpochDay(); n to if (x == 0L) "today" else "$x ${if (x == 1L) "day" else "days"} to go" }
        "streak" -> streak?.let { "Streak" to "$it ${if (it == 1) "week" else "weeks"} in a row" }
        else -> null } }
    /** Drinks added on the watch that the pages have not counted yet, less any taken back. */
    private val drunk = taps.filter { it.optString("k") == "caf" }.let { l -> val off = l.filter { it.optBoolean("off") }.map { it.optString("id") to it.optLong("at") }.toSet(); l.filter { !it.optBoolean("off") && it.optString("id") to it.optLong("at") !in off } }
    /** Their usual drinks: which, its name and its caffeine. */
    val drinks: List<Drink> = (now?.optJSONArray("drinks") ?: j.optJSONArray("drinks"))?.let { l -> (0 until l.length()).mapNotNull { i -> l.optJSONArray(i)?.takeIf { it.length() == 3 && it.optString(1).isNotEmpty() }?.let { Drink(it.optString(0), it.optString(1), it.optInt(2)) } } } ?: emptyList()
    val heat = Warm(part("heat"), taps.filter { it.optString("k") == "heat" }, today)
    val foods: List<Bite> = (now?.optJSONArray("foods") ?: j.optJSONArray("foods")).objects().filter { it.word("i").isNotEmpty() && it.word("n").isNotEmpty() }.map { x -> Bite(x.word("i"), x.word("n"), x.word("a"), x.optJSONArray("v").nums().map { it.roundToInt() }, x.word("m")) }
    /** Those for this meal first, in the order they were sent. "Breakfast again" is only offered at breakfast. */
    fun bites(meal: String) = foods.filter { !it.id.startsWith("d:") || it.meals == meal }.sortedBy { if (it.id.startsWith("d:")) 0 else if (meal in it.meals && it.id.startsWith("f:")) 1 else 2 }
    val acts: List<Act> = (now?.optJSONArray("acts") ?: j.optJSONArray("acts")).objects().filter { it.word("i").isNotEmpty() && it.word("n").isNotEmpty() }.map { Act(it.word("i"), it.word("n"), it.int("s").coerceIn(1, 720), it.num("d")) }
    val past: List<Past> = (now?.optJSONArray("recent") ?: j.optJSONArray("recent")).objects().mapNotNull { x -> x.day("d")?.let { Past(x.word("n").ifEmpty { "Workout" }, it, x.int("s"), x.word("a")) } }
    /** Workouts logged as done on the watch that the pages have not taken yet. */
    val did: List<Past> = kept("did").map { Past(it.optString("n"), today, it.optInt("s") / 60, if (it.optDouble("d", 0.0) > 0) "${it.optDouble("d").one()} km" else "") }
    private val late = part("lately"); private val lateFrom = late?.day("from")
    /** A figure for each of the last days, ending today and nought where there is none. Null if there is nothing at all to show. */
    fun lately(k: String, n: Int = 7): List<Double>? {
        val l = late?.optJSONArray(k); val from = lateFrom; if (l == null || from == null) return null
        val out = MutableList(n) { i -> val at = (today.minusDays((n - 1 - i).toLong()).toEpochDay() - from.toEpochDay()).toInt(); if (at in 0 until l.length()) l.optDouble(at, 0.0).takeIf { it.isFinite() } ?: 0.0 else 0.0 }
        when (k) { "steps" -> steps; "water" -> water; "kcal" -> kcal; "prot" -> prot; else -> null }?.let { out[n - 1] = maxOf(out[n - 1], it.v) }; if (k == "train") out[n - 1] += did.sumOf { it.mins }
        return out.takeIf { x -> x.any { it > 0 } }
    }
    val vitals: List<Vital> = (now?.optJSONArray("vit") ?: j.optJSONArray("vit")).objects().mapNotNull { x -> val v = x.num("v"); val d = x.day("d"); if (v == null || d == null || today.toEpochDay() - d.toEpochDay() > (if (x.word("k") == "vo2") 70 else 9)) null else Vital(x.word("k"), x.word("n"), x.word("u"), v, d, x.optJSONArray("p").nums(), x.num("lo"), x.num("hi")) }
    /** Sessions the watch can run by itself, and lifts that can be added to one. */
    val gym: List<JSONObject> = (now?.optJSONArray("gym") ?: j.optJSONArray("gym")).objects().filter { (it.optJSONArray("items")?.length() ?: 0) > 0 }
    val lifts: List<JSONObject> = (now?.optJSONArray("lifts") ?: j.optJSONArray("lifts")).objects()
    /** Kept for two days after the pages last spoke, by when there is none left to show. */
    val caf = (part("caf") ?: JSONObject().takeIf { drunk.isNotEmpty() })?.takeIf { then != null && today.toEpochDay() - then.toEpochDay() in 0..2 }?.let { x ->
        val zero = then!!.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli(); val had = drunk.map { it.optDouble("mg", 0.0) to (it.optLong("at") - zero) / 60_000.0 }.filter { it.first > 0 } + x.optJSONArray("d").let { l -> if (l == null) emptyList() else (0 until l.length()).mapNotNull { i -> l.optJSONArray(i)?.nums()?.takeIf { it.size == 2 && it[0] > 0 }?.let { it[0] to it[1] } } }
        val on = Instant.ofEpochMilli(clock).atZone(ZoneId.systemDefault()).toLocalTime()
        if (had.isEmpty()) null else Caf(had, (x.num("half") ?: 5.0).coerceIn(1.0, 15.0), x.num("bed") ?: 1380.0, (today.toEpochDay() - then!!.toEpochDay()) * 1440 + on.toSecondOfDay() / 60.0)
    }
    /** The words about how long is left are only true on the day they were said. */
    val aims = (now?.optJSONArray("goals") ?: j.optJSONArray("goals")).objects().filter { it.word("name").isNotEmpty() }.map { Aim(it.word("name"), it.word("k"), (it.num("f") ?: 0.0).coerceIn(0.0, 1.0).toFloat(), it.word("now"), it.word("to"), it.optBoolean("done"), if (fresh || it.optBoolean("done")) it.word("say") else "") }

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
        fun plain(raw: String, at: Long = System.currentTimeMillis()): String = read(raw).apply { remove("pics"); if (optJSONObject("live") != null || optJSONObject("now")?.optJSONObject("live") != null) put("heard", at) }.toString()
        /** A page of Ledger's own: a name and up to two more parts. */
        val ROUTE = Regex("[a-z]{1,20}(/[a-z0-9-]{1,40}){0,2}")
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
        if (!(k == "water" && t.optInt("ml").let { it != 0 && it in -5000..5000 } || (k == "habit" || k == "shop") && t.optString("id").isNotEmpty() || k == "set" || k == "rest" && t.optInt("add") in 0..120 || k == "caf" && t.optString("id").isNotEmpty() && t.optLong("at") > 0 || k == "kg" && t.optDouble("v").let { it in 25.0..400.0 } || k == "heat" && t.optString("id").isNotEmpty() && t.optInt("s") in 20..10_800 || k == "gym" && t.optJSONObject("v")?.optJSONArray("items").let { it != null && it.length() in 1..60 } || k == "read" && t.optJSONObject("v")?.length().let { it != null && it in 1..12 } || k == "ecg" && t.optString("v").length in 400..12_000 || k == "eat" && t.optString("id").isNotEmpty() && t.optLong("at") > 0 || k == "did" && t.optString("id").isNotEmpty() && t.optLong("at") > 0 && t.optInt("s") in 60..43_200 || k == "mood" && t.optInt("v", -1) in 0..5 || k == "felt" && t.optString("id").length in 5..24 && t.optInt("v") in 0..5 || k == "say" && t.optString("t").trim().length in 2..300) || t.optString("date").isEmpty()) return false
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
        fun shop(id: String, on: Boolean, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = habit(id, on, at, date).put("k", "shop")
        /** Readings taken on the watch: fat, smm, bw, bmr, lean, kg, spo2 or skint. */
        fun read(v: Map<String, Double>, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "read").put("v", JSONObject().apply { v.forEach { (k, x) -> put(k, x) } }).put("at", at).put("date", date.toString())
        /** An ECG trace: one byte a point, each worth `uv` microvolts. */
        fun ecg(v: String, uv: Double, hz: Int, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "ecg").put("v", v).put("uv", uv).put("hz", hz).put("at", at).put("date", date.toString())
        /** A drink from their usual ones. The same one again with `off` takes it back. */
        fun caf(id: String, mg: Int, off: Boolean = false, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "caf").put("id", id).put("mg", mg).put("at", at).put("date", date.toString()).apply { if (off) put("off", true) }
        /** Something eaten: which, its name, its figures for one helping, how many helpings and the meal. The same one again with `off` takes it back. */
        fun eat(b: Bite, x: Double, meal: String, off: Boolean = false, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "eat").put("id", b.id).put("n", b.name).put("v", JSONArray(b.v)).put("x", x).put("m", meal).put("at", at).put("date", date.toString()).apply { if (off) put("off", true) }
        /** A workout that is over: which, seconds, kilometres if there were any, and how many seconds ago it ended. */
        fun did(a: Act, secs: Int, km: Double, ago: Int = 0, off: Boolean = false, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "did").put("id", a.id).put("n", a.name).put("s", secs).put("at", at).put("date", date.toString()).apply { if (km > 0) put("d", km); if (ago > 0) put("ago", ago); if (off) put("off", true) }
        /** How they feel, 1 to 5, or 0 to take it back. */
        fun mood(v: Int, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "mood").put("v", v).put("at", at).put("date", date.toString())
        /** How hard a workout was, 1 to 5. `id` is the name the watch gave it. */
        fun felt(id: String, v: Int, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "felt").put("id", id).put("v", v).put("at", at).put("date", date.toString())
        /** What someone said they ate, for the phone to read. */
        fun say(t: String, meal: String, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "say").put("t", t.trim().take(300)).put("m", meal).put("at", at).put("date", date.toString())
        fun kg(v: Double, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "kg").put("v", v).put("at", at).put("date", date.toString())
        /** A sauna or a cold plunge: which, seconds in it, rounds, and the highest heart rate if there was one. */
        fun heat(id: String, secs: Int, rounds: Int, hr: Int, at: Long): JSONObject = JSONObject().put("k", "heat").put("id", id).put("s", secs).put("n", rounds).put("at", at).put("date", Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate().toString()).apply { if (hr > 0) put("hr", hr) }
        /** A whole gym session. */
        fun gym(v: JSONObject, at: Long): JSONObject = JSONObject().put("k", "gym").put("v", v).put("at", at).put("date", Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate().toString())
        /** The rest is over early, or lasts this many seconds longer. */
        fun rest(add: Int, at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "rest").put("add", add).put("at", at).put("date", date.toString())
        /** The set that is being done now is finished. */
        fun set(at: Long = System.currentTimeMillis(), date: LocalDate = LocalDate.now()): JSONObject = JSONObject().put("k", "set").put("at", at).put("date", date.toString())
    }
}

/** What goes to the watch, and what the watch makes of it with its own taps that have not arrived yet. */
object Post {
    const val GLANCE = "/glance"; const val TAP = "/tap"; const val RUN = "/run"; const val CAN = "ledger_watch"
    /** The watch app itself on its way to the watch, and what the watch says about it. */
    const val APP = "/app"; const val FITS = "/fits"
    /** Readings change nothing the watch shows, and a trace is long, so they are not sent back to it. */
    private val BIG = setOf("read", "ecg", "gym")
    /** `runs` are the watch recordings the phone has, so the watch can stop offering them. */
    fun pack(plain: String?, taps: Taps, runs: List<String> = emptyList()): String = JSONObject().put("g", plain ?: "").put("taps", JSONArray(taps.shown.filter { it.optString("k") !in BIG })).put("seen", JSONArray(taps.seen)).apply { if (runs.isNotEmpty()) put("runs", JSONArray(runs)) }.toString()
    fun runs(pack: String?): Set<String> = runCatching { JSONObject(pack ?: "{}").optJSONArray("runs").words() }.getOrDefault(emptyList()).toSet()
    fun squeeze(b: ByteArray): ByteArray = java.io.ByteArrayOutputStream().also { o -> java.util.zip.GZIPOutputStream(o).use { it.write(b) } }.toByteArray()
    fun loosen(b: ByteArray): ByteArray = java.util.zip.GZIPInputStream(b.inputStream()).use { it.readBytes() }
    fun open(pack: String?, own: List<JSONObject>, today: LocalDate = LocalDate.now(), walked: Int = 0): Glimpse {
        val j = runCatching { JSONObject(pack ?: "{}") }.getOrDefault(JSONObject()); return Glimpse(j.word("g").ifEmpty { null }, j.optJSONArray("taps").objects() + unseen(pack, own), today, walked = walked)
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
fun money(v: Double): String = if (Math.round(v * 100) % 100 == 0L) "£${v.whole()}" else String.format(Locale.UK, "£%,.2f", v)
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
