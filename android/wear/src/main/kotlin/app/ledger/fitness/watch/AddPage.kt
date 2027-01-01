package app.ledger.fitness.watch

import android.app.RemoteInput
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import app.ledger.fitness.Act
import app.ledger.fitness.Bite
import app.ledger.fitness.Drink
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Look
import app.ledger.fitness.MEALS
import app.ledger.fitness.MOODS
import app.ledger.fitness.Taps
import app.ledger.fitness.litres
import app.ledger.fitness.mealAt
import app.ledger.fitness.mins
import app.ledger.fitness.one
import app.ledger.fitness.whole
import java.time.LocalTime
import org.json.JSONObject

/** Things added with one press, and the way to take the last one back. */
object Quick {
    class Last(val t: JSONObject, val name: String, val about: String)
    private fun p(c: Context) = c.getSharedPreferences("quick", Context.MODE_PRIVATE)
    fun add(c: Context, t: JSONObject, name: String, about: String) { p(c).edit().putString("t", t.toString()).putString("name", name).putString("about", about).putLong("at", System.currentTimeMillis()).commit(); Hold.tap(c, t) }
    /** The last thing added, for a quarter of an hour. */
    fun last(c: Context): Last? { val x = p(c); if (System.currentTimeMillis() - x.getLong("at", 0) > 900_000) return null; return runCatching { Last(JSONObject(x.getString("t", null)!!), x.getString("name", "")!!, x.getString("about", "")!!) }.getOrNull() }
    fun undo(c: Context) {
        val t = last(c)?.t ?: return; p(c).edit().clear().commit()
        Hold.tap(c, if (t.optString("k") == "water") Taps.water(-t.optInt("ml")) else if (t.optString("k") == "mood") Taps.mood(t.optInt("was")) else JSONObject(t.toString()).apply { remove("u"); put("off", true) })
    }
    fun water(c: Context, ml: Int) = add(c, Taps.water(ml), if (ml >= 1000) "${litres(ml.toDouble())} l water" else "$ml ml water", "")
    fun drink(c: Context, q: Drink) = add(c, Taps.caf(q.id, q.mg), q.name, "${q.mg} mg caffeine")
    fun eat(c: Context, b: Bite, x: Double, meal: String) = add(c, Taps.eat(b, x, meal), b.name, listOfNotNull(b.said(x, Hold.glimpse(c).kcal != null), MEALS[meal]?.lowercase()).joinToString(", "))
}
/** "220 kcal", or the protein where calories are hidden. */
fun Bite.said(x: Double, energy: Boolean): String? = if (energy) v.getOrNull(0)?.let { "${(it * x).whole()} kcal" } else v.getOrNull(1)?.let { "${(it * x).whole()} g protein" }

/** Adding things: food, drinks, a workout that is already done, and the rest, with what is usual at this time of day one press away. */
class AddPage : Kit() {
    override val steps = true
    private lateinit var page: FrameLayout
    /** menu, food, kcal, did, set, mood, hard or ok. */
    var at = "menu"; private set
    private var first = "menu"; private var meal = "s"; private var all = false
    private var doneAt = 0L; private var doneOn = java.time.LocalDate.now(); private var asked = true
    private var bite: Bite? = null; private var part = 1.0; private var sent = 1.0
    private var kcal = 300
    private var act: Act? = null; private var long = 30; private var km = 0.0; private var ago = 0; private var field = "t"
    private var head = ""; private var small = ""
    private var scroll: ScrollView? = null

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page); meal = b?.getString("meal") ?: mealAt(LocalTime.now().hour)
        first = intent?.getStringExtra("k")?.takeIf { it in listOf("food", "did", "kcal", "mood") } ?: "menu"; at = b?.getString("at")?.takeIf { it in listOf("menu", "food", "kcal", "did", "mood") } ?: first; show()
    }
    override fun onSaveInstanceState(b: Bundle) { super.onSaveInstanceState(b); b.putString("at", at); b.putString("meal", meal) }
    /** New figures from the phone are shown, but not under a finger that has begun to scroll. */
    private val changed: () -> Unit = { runOnUiThread { if (at in listOf("menu", "food", "did") && (scroll?.scrollY ?: 0) == 0) show() } }
    override fun onStart() { super.onStart(); Hold.changed = changed; Hold.catchUp(this) }
    override fun onStop() { super.onStop(); if (Hold.changed === changed) Hold.changed = null; settle() }

    private fun step(x: String) { at = x; show() }
    private fun show() {
        val g = Hold.glimpse(this); look = Look(false, g.accent); turn = null; scroll = null; page.removeAllViews()
        when (at) { "food" -> food(g); "kcal" -> only(); "did" -> did(g); "set" -> set(); "ok" -> ok(); "mood" -> mood(g); "hard" -> list(hardness { v -> val a = doneAt; Hold.tap(this, Taps.felt("d$a", v, date = doneOn)); small = "$small. ${app.ledger.fitness.EFFORT[v - 1]}"; asked = true; feel(60); step("ok") }); else -> menu(g) }
    }
    private fun back(g: Glimpse, only: List<String>? = null) = Quick.last(this)?.takeIf { only == null || it.t.optString("k") in only }?.let { x -> line(R.drawable.ic_undo, "Take it back", "${x.name} added", look.raised) { feel(60); Quick.undo(this); show() } }
    /** Shows what was added, straight after it was. */
    private fun added(name: String, about: String) { head = name; small = about; feel(60); step("ok") }

    /* ---------- the menu ---------- */
    private fun menu(g: Glimpse) {
        val l = col(title("Add")); val each = w * .86f / 3
        listOf(tool(R.drawable.ic_meal, "Food", Glimpse.GOLD, each) { all = false; step("food") }, tool(R.drawable.ic_water, "Water", Glimpse.BLUE, each) { part("water") }, tool(R.drawable.ic_caf, "Caffeine", Glimpse.ORANGE, each) { part("caf") }, tool(R.drawable.ic_train, "Workout", look.accent, each) { step("did") }, tool(R.drawable.ic_weight, "Weight", look.accent, each) { part("weigh") }, tool(R.drawable.ic_heat, "Sauna", Glimpse.ORANGE, each) { startActivity(Intent(this, HeatPage::class.java)) }, tool(R.drawable.ic_mood, "Mood", Glimpse.VIOLET, each) { step("mood") }, tool(R.drawable.ic_habit, "Habits", Glimpse.GREEN, each) { part("habits") }.takeIf { g.habits.isNotEmpty() }).filterNotNull()
            .chunked(3).forEachIndexed { i, r -> l.addView(row(r, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(if (i == 0) 8f else 2f) } }) }
        back(g)?.let { l.addView(it.top(10f).apply { layoutParams.width = -1 }) }
        l.addView(name("One press").top(12f)); val energy = g.kcal != null
        l.addView(line(R.drawable.ic_water, "${g.glass} ml water", g.water?.let { "${it.v.whole()} ml so far" }.orEmpty(), tint = Glimpse.BLUE, say = "Add ${g.glass} ml of water") { Quick.water(this, g.glass); bite = null; added("${g.glass} ml water", Hold.glimpse(this).water?.let { if (it.goal > 0) "${it.v.whole()} of ${it.goal.whole()} ml today" else "${it.v.whole()} ml today" }.orEmpty()) })
        g.drinks.take(2).forEach { q -> l.addView(line(R.drawable.ic_caf, q.name, "${q.mg} mg", tint = Glimpse.ORANGE, say = "Add ${q.name.lowercase()}") { bite = null; Quick.drink(this, q); added(q.name, "${q.mg} mg of caffeine") }) }
        g.bites(meal).take(3).forEach { l.addView(bited(it, energy)) }
        list(l)
    }
    private fun part(x: String) = startActivity(Intent(this, PartPage::class.java).putExtra("part", x))
    private fun list(l: LinearLayout) { scroll = list(page, l) }

    /* ---------- food ---------- */
    private fun bited(b: Bite, energy: Boolean) = line(R.drawable.ic_meal, b.name, listOfNotNull(b.amount.ifEmpty { null }, b.said(1.0, energy)).joinToString(", "), tint = Glimpse.GOLD, say = "Add ${b.name}") { eat(b) }
    private fun eat(b: Bite) { bite = b; part = 1.0; sent = 1.0; Quick.eat(this, b, 1.0, meal); added(b.name, "") }
    private fun food(g: Glimpse) {
        val energy = g.kcal != null; val l = col(title("Add food")); val names = MEALS.keys.toList()
        l.addView(btn("${MEALS[meal]}", w * .52f, 40f, look.raised, look.ink, "For ${MEALS[meal]?.lowercase()}. Press for the next meal", 16f) { meal = names[(names.indexOf(meal) + 1) % names.size]; all = false; show() }.top(8f))
        back(g, listOf("eat"))?.let { l.addView(it) }
        for (m in g.meals.filter { it.id.isNotEmpty() && it.meal == meal && !it.done }) l.addView(line(R.drawable.ic_plan, m.name, listOfNotNull("Planned", m.v.getOrNull(0)?.takeIf { energy }?.let { "$it kcal" }).joinToString(", "), look.fill, look.onFill, say = "Eaten: ${m.name}") { eat(Bite(m.id, m.name, "", m.v, m.meal)) })
        l.addView(line(R.drawable.ic_say, "Say or type it", "Two eggs on toast", say = "Say or type what you ate") { ask() })
        val some = g.bites(meal); (if (all) some else some.take(6)).forEach { l.addView(bited(it, energy)) }
        if (!all && some.size > 6) l.addView(btn("More foods", w * .56f, 44f, look.raised, look.ink) { all = true; val y = scroll?.scrollY ?: 0; show(); scroll?.let { s -> s.post { s.scrollTo(0, y) } } }.top(10f))
        if (some.isEmpty()) l.addView(note("What you log on your phone appears here, ready to add again."))
        if (energy) l.addView(line(R.drawable.ic_kcal, "Calories only", "When you know the number", tint = Glimpse.GOLD) { step("kcal") }); list(l)
    }
    private fun only() {
        val b = dial(34f, w * .78f, "calories", { "$kcal" }) { kcal = (kcal + it * 10).coerceIn(10, 3000) }; val t = turn
        centre(page, .8f, text("${MEALS[meal]}", 15f, look.accent, true), b.top(10f), text("kcal", 14f, look.mut).top(2f), btn("Add", w * .5f, 50f, look.fill, look.onFill, "Add $kcal calories", 19f) { eat(Bite("q", "Quick add", "", listOf(kcal), meal)) }.top(12f)); turn = t
    }
    private fun ask() {
        val key = "said"; val i = Intent("android.support.wearable.input.action.REMOTE_INPUT").putExtra("android.support.wearable.input.extra.REMOTE_INPUTS", arrayOf(RemoteInput.Builder(key).setLabel("What did you eat?").build())).putExtra("android.support.wearable.input.extra.TITLE", "What did you eat?").putExtra("android.support.wearable.input.extra.CONFIRM_LABEL", "Add")
        @Suppress("DEPRECATION") try { startActivityForResult(i, 7) } catch (e: ActivityNotFoundException) { try { startActivityForResult(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_PROMPT, "What did you eat?"), 8) } catch (e: ActivityNotFoundException) { head = "No voice or keyboard"; small = "This watch has neither set up"; bite = null; step("ok") } }
    }
    @Deprecated("Still how it answers.") override fun onActivityResult(n: Int, r: Int, d: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(n, r, d); if (r != RESULT_OK || d == null) return
        heard(if (n == 7) RemoteInput.getResultsFromIntent(d)?.getCharSequence("said")?.toString() else if (n == 8) d.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() else null)
    }
    /** The phone works out what the words mean, and asks for a look before anything is added. */
    fun heard(t: String?) { if ((t?.trim()?.length ?: 0) < 2) return; Hold.tap(this, Taps.say(t!!, meal)); bite = null; act = null; added("“${t.trim().take(90)}”", "On your phone’s Food page, ready to check and add") }

    /* ---------- how they feel ---------- */
    private fun mood(g: Glimpse) { val l = col(title("How are you?"), g.mood?.let { note("You said ${MOODS[it - 1].let { m -> if (m == "OK") m else m.lowercase() }} today") })
        for (n in 5 downTo 1) { val on = g.mood == n; l.addView(line(null, MOODS[n - 1], fill = if (on) look.fill else look.surface, on = if (on) look.onFill else look.ink) { bite = null; Quick.add(this, Taps.mood(n).put("was", g.mood ?: 0), MOODS[n - 1], "How you feel"); asked = true; added(MOODS[n - 1], "Saved for today") }.apply { addView(pic(art.face(30f, n, if (on) look.onFill else HUES[n - 1])), 0, LinearLayout.LayoutParams(-2, -2).apply { rightMargin = px(10f) }) }) }
        list(l)
    }
    private val HUES = listOf(Glimpse.BLUE, Glimpse.VIOLET, 0xFFB9C4BE.toInt(), Glimpse.GREEN, Glimpse.GOLD)

    /* ---------- a workout that is over ---------- */
    private fun did(g: Glimpse) {
        val l = col(title("Log a workout")); back(g, listOf("did"))?.let { l.addView(it) }
        for (x in g.gym.filter { it.optString("sub") == "Planned today" && !Lift.did(this, it) }) l.addView(line(R.drawable.ic_plan, x.optString("name"), "Planned today", look.fill, look.onFill) { startActivity(Intent(this, GymPage::class.java).putExtra("id", x.optString("id"))) })
        val a = g.acts.ifEmpty { listOf(Act("running (outdoor)", "Run", 30, 0.0), Act("walking", "Walk", 30, 0.0), Act("cycling (outdoor)", "Ride", 45, 0.0), Act("swimming", "Swim", 30, 0.0), Act("gym session", "Gym", 60, null)) }
        l.addView(note("Already done? Pick it and set how long.")); for (x in a) l.addView(line(iconOf(x.id), x.name, "${mins(x.mins)}${x.km?.takeIf { it > 0 }?.let { ", ${it.one()} km" }.orEmpty()}") { act = x; long = x.mins; km = x.km ?: 0.0; ago = 0; field = "t"; step("set") })
        l.addView(line(R.drawable.ic_timer, "Start one now", "Gym, run, ride or walk", look.raised) { startActivity(Intent(this, if (g.runPlan != null) RunPage::class.java else GymPage::class.java)) }); list(l)
    }
    private fun iconOf(id: String) = when { "run" in id || "walk" in id || "hik" in id -> R.drawable.ic_run; "cycl" in id || "bike" in id -> R.drawable.ic_ride; "swim" in id -> R.drawable.ic_water; else -> R.drawable.ic_train }
    private fun set() {
        val a = act ?: return step("did"); val wide = w * .8f
        fun of(f: String) = when (f) { "t" -> mins(long); "d" -> if (km > 0) "${km.one()} km" else "No distance"; else -> if (ago == 0) "Just finished" else "${mins(ago)} ago" }
        val what = when (field) { "t" -> "How long"; "d" -> "Distance"; else -> "Finished" }
        val big = dial(30f, wide, what.lowercase(), { if (field == "a" && ago == 0) "Just now" else of(field) }) { n -> when (field) { "t" -> long = (long + n * (if (long < 20 || long == 20 && n < 0) 1 else 5)).coerceIn(1, 720); "d" -> km = (Math.round(km * 10) + n * (if (km >= 30) 10 else 1)).coerceIn(0, 5000) / 10.0; else -> ago = (ago + n * 15).coerceIn(0, 1440) } }; val t = turn
        val others = listOf("t", "d", "a").filter { it != field && (it != "d" || a.km != null) }
        centre(page, .84f, text(a.name, 15f, look.accent, true, 1), text(what, 13f, look.mut, lines = 1).top(5f), big, row(others.map { f -> btn(of(f), if (others.size > 1) wide / 2 - 4 else wide * .6f, 40f, look.surface, look.ink, "Change: ${of(f)}", 14f) { field = f; show() } }, 8f).top(7f), btn("Save", w * .5f, 50f, look.fill, look.onFill, "Save this workout", 19f) {
            bite = null; val about = listOfNotNull(mins(long), if (km > 0) "${km.one()} km" else null).joinToString(", "); val t = Taps.did(a, long * 60, km, ago * 60); doneAt = t.optLong("at"); doneOn = java.time.LocalDate.parse(t.optString("date")); asked = false; Quick.add(this, t, a.name, about); added(a.name, "$about. In your log")
        }.top(8f)); turn = t
    }

    /* ---------- what was added ---------- */
    private fun ok() {
        val b = bite; if (b == null) return centre(page, .78f, icon(R.drawable.ic_done, look.accent), snug(head, 21f, w * .74f, 3).top(6f), if (small.isEmpty()) null else text(small, 14f, look.mut, lines = 4).top(4f), if (!asked && Quick.last(this)?.t?.optString("k") == "did") btn("How hard was it?", w * .68f, 44f, look.raised, look.ink, size = 15f) { step("hard") }.top(9f) else null, row(listOfNotNull(if (Quick.last(this)?.name == head) btn("Undo", w * .33f, 48f, look.raised, look.ink, "Take it back") { feel(60); Quick.undo(this); step(first) } else null, btn("Done", w * .33f, 48f, look.fill, look.onFill) { finish() }), 8f).top(12f))
        val energy = Hold.glimpse(this).kcal != null; fun say() = (if (part == part.toInt().toDouble()) "${part.toInt()}" else if (part < 1) "½" else "${part.toInt()}½") + " ×"
        val about = text("", 15f, look.mut, lines = 1); fun tell() { about.text = listOfNotNull(b.said(part, energy), MEALS[meal]).joinToString(", ") }; tell()
        val d = dial(28f, w * .72f, "helpings", { say() }) { part = (part + it * .5).coerceIn(.5, 8.0); tell() }; val t = turn
        centre(page, .82f, row(listOf(icon(R.drawable.ic_done, look.accent), text("Added", 15f, look.accent, true)), 6f), snug(b.name, 18f, w * .72f, 2).top(4f), d.top(6f), about.top(4f), row(listOf(btn("Undo", w * .33f, 46f, look.raised, look.ink, "Take it back") { feel(60); part = sent; Quick.undo(this); bite = null; step(if (first == "kcal") "food" else first) }, btn("Done", w * .33f, 46f, look.fill, look.onFill) { settle(); finish() }), 8f).top(9f)); turn = t
    }
    /** A different amount takes the place of the one that was sent. */
    private fun settle() { val b = bite ?: return; if (part == sent) return; Quick.undo(this); Quick.eat(this, b, part, meal); sent = part }
    @Deprecated("The watch’s back button.") override fun onBackPressed() {
        settle(); when (at) { "ok" -> step(first.let { if (it == "kcal") "food" else it }); "set" -> step("did"); "kcal" -> if (first == "kcal") finish() else step("food"); "hard" -> step("ok"); "food", "did", "mood" -> if (first == at) finish() else step("menu"); else -> @Suppress("DEPRECATION") super.onBackPressed() }
    }
}
