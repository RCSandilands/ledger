package app.ledger.fitness.watch

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Bundle
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import app.ledger.fitness.Draw
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Goal
import app.ledger.fitness.Look
import app.ledger.fitness.Taps
import app.ledger.fitness.hours
import app.ledger.fitness.letters
import app.ledger.fitness.litres
import app.ledger.fitness.mins
import app.ledger.fitness.moved
import app.ledger.fitness.named
import app.ledger.fitness.one
import app.ledger.fitness.whole
import kotlin.math.abs
import kotlin.math.ceil

/** Where it opens: anything that is going on, today's session, and the way to everything else. */
class MainActivity : Page() { override val what get() = "home" }
/** The workout that is going on on the phone: one set at a time, and the rest after it. */
class LivePage : Page() { override val what get() = "live" }
/** What is still to buy. */
class ShopPage : Page() { override val what get() = "shop" }
/** One part of the day, or one tool, named when it is opened. */
class PartPage : Page() { override val what get() = intent?.getStringExtra("part") ?: "today" }

/** Any of the pages. Those with a countdown can turn into it. */
abstract class Page : Kit() {
    protected abstract val what: String
    protected lateinit var page: FrameLayout
    private var at = 0
    private var scroll: ScrollView? = null
    private val tick = object : Runnable { override fun run() { if (what == "home") left() else if (what == "stop") watch() else count() } }
    private var ringView: ImageView? = null; private var num: TextView? = null
    private val counts get() = what == "live" || what == "timers"

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page)
        if (!onWatch()) return
        if (b == null) { begin(intent); if (what == "home" && intent?.action == Intent.ACTION_MAIN && Hold.glimpse(this).live?.done == false) go(LivePage::class.java) }; at = b?.getInt("at") ?: 0
    }
    /** This file opens on a phone too, where it stands in Ledger's place. */
    private fun onWatch() = packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_WATCH) || resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_TYPE_MASK == android.content.res.Configuration.UI_MODE_TYPE_WATCH
    private fun wrong() { page.removeAllViews(); page.addView(col(text("This is the watch app", 24f, Color.WHITE, true), text("It only works on a Galaxy Watch. On this phone it has taken the place of Ledger.", 17f, Color.LTGRAY, lines = 9).top(16f), text("To put that right, open the file called Ledger-Phone.apk and choose Update. Do not uninstall this first, because that would delete what you have logged.", 17f, Color.WHITE, lines = 12).top(16f)), FrameLayout.LayoutParams(px(minOf(w - 48, 420f)), -2, android.view.Gravity.CENTER)) }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); begin(i) }
    private fun begin(i: Intent?) { val s = i?.getIntExtra("rest", 0) ?: 0; if (s in 10..5400) { Rest.start(this, s); i?.removeExtra("rest"); if (what == "home") part("timers") } }
    protected fun go(to: Class<*>) = startActivity(Intent(this, to))
    protected fun part(x: String) = startActivity(Intent(this, PartPage::class.java).putExtra("part", x))
    private val changed: () -> Unit = { runOnUiThread { draw() } }
    private val ended: () -> Unit = { runOnUiThread { if (counts) done() else draw() } }
    /** The countdown while there is one, or the page itself. */
    protected fun draw() { if (!onWatch()) wrong() else if (Rest.left(this) == null || !counts) show() else if (ringView == null || !Rest.live(this)) timer() }
    override fun onStart() { super.onStart(); Hold.changed = changed; Going.changed = changed; Rest.over = ended; if (what == "live") Hold.join(this); Hold.catchUp(this) }
    override fun onResume() { super.onResume(); ringView = null; draw() }
    override fun onPause() { super.onPause(); page.removeCallbacks(tick) }
    override fun onStop() { super.onStop(); if (Hold.changed === changed) Hold.changed = null; if (Going.changed === changed) Going.changed = null; if (Rest.over === ended) Rest.over = null }
    override fun onSaveInstanceState(b: Bundle) { super.onSaveInstanceState(b); b.putInt("at", scroll?.scrollY ?: at) }

    private fun waiting(top: Float = 8f) = Hold.late(this).let { n -> if (n == 0) null else text("Kept on your watch. It goes to your phone when it is near.", 13f, look.mut, lines = 4).apply { layoutParams = LinearLayout.LayoutParams(-1, -2) }.top(top) }
    private fun ticks(name: String, right: String, on: Boolean, say: String, f: () -> Unit) = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL; minimumHeight = px(48f); setPadding(px(8f), px(4f), px(8f), px(4f)); addView(pic(art.box(24f, on, Glimpse.GREEN, Color.WHITE, look.mut)))
        addView(col(text(name, 16f, if (on) look.mut else look.ink, lines = 4).apply { gravity = Gravity.START }, if (right.isEmpty()) null else text(right, 13f, look.mut, lines = 2).top(1f)).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(10f) })
        contentDescription = say; press(this, if (what == "shop") Color.BLACK else look.surface, 16f, f); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(2f) }
    }
    private fun show() { val g = Hold.glimpse(this); look = Look(false, g.accent); page.removeCallbacks(tick); when (what) {
        "live" -> live(); "shop" -> shop(); "home" -> home(g); "water" -> water(g); "caf" -> caf(g); "timers" -> timers(); "rest" -> own(); "stop" -> stopwatch(); "weigh" -> weigh(g); "food" -> food(g); "sleep" -> sleep(g); "body" -> body(g); "week" -> week(g); "habits" -> habits(g); "steps" -> walked(g); "health" -> health(g); "about" -> about(g); else -> today(g) } }
    /** Puts a page up that fits on the screen, a little smaller where the words are large. */
    private fun still(ring: Bitmap?, vararg l: View?) { page.removeCallbacks(tick); turn = null; ringView = null; num = null; scroll = null; page.removeAllViews(); ring?.let { page.addView(pic(it), FrameLayout.LayoutParams(-1, -1)) }; centre(page, .78f, *l) }
    /** Like that, for a page whose figure is set with the bezel, which `dial` has just taken. */
    private fun dialled(ring: Bitmap?, vararg l: View?) { val t = turn; still(ring, *l); turn = t }
    private var pressed = 0L
    private fun live() {
        val g = Hold.glimpse(this); look = Look(false, g.accent); val x = g.live
        if (x == null) { val n = g.next; return still(null, icon(R.drawable.ic_train, look.accent), text("No workout on", 19f, look.ink, true).top(8f), text("Start one on your phone and it shows here.", 15f, look.mut, lines = 4).top(5f), n?.let { text("${named(it.date, g.today)}: ${it.big}", 14f, look.ink).top(10f) }) }
        val part = if (x.of > 0) ((x.set - 1f) / x.of).coerceIn(0f, 1f) else 0f; val ring = art.ring(w - 6, 9f, look.accent, look.track, if (x.over) 1f else part)
        if (x.over) return still(ring, icon(R.drawable.ic_done, look.accent), snug(if (x.done) "All sets done" else x.ex, 21f, w * 0.74f, 2).top(6f), text(if (x.done) "Finish the workout on your phone" else if (x.next.isEmpty()) "That is every set" else "Next: ${x.next}", 15f, look.mut).top(5f), if (Hold.late(this) > 0) waiting() else if (x.sent > 0) snug("Telling your phone", 13f, w * 0.48f, 1, look.mut, false).top(7f) else null)
        still(ring, text(x.place, 15f, look.accent, true), snug(x.ex, 21f, w * 0.74f, 2).top(3f), if (x.what.isEmpty()) null else snug(x.what, 17f, w * 0.72f, if (resources.configuration.fontScale > 1.1f) 2 else 1, bold = false).top(3f), btn("Set done", w * 0.62f, 56f, look.fill, look.onFill, "Mark ${x.place.lowercase()} done", 18f) {
            val now = SystemClock.elapsedRealtime(); if (now - pressed < 1200) return@btn; pressed = now
            getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createOneShot(70, VibrationEffect.DEFAULT_AMPLITUDE)); Hold.tap(this, Taps.set())
        }.top(9f), if (Hold.late(this) > 0) snug("Kept for your phone", 13f, w * 0.52f, 1, look.mut, false).top(5f) else if (x.next.isNotEmpty()) snug("Then ${x.next}", 13f, w * 0.48f, 1, look.mut, false).top(5f) else null)
    }
    private fun shop() {
        val g = Hold.glimpse(this); look = Look(false, g.accent); val s = g.shop ?: return still(null, icon(R.drawable.ic_shop, look.accent), text("Nothing on the list yet", 19f, look.ink, true).top(8f), text("Add to it on your phone and it shows here.", 15f, look.mut, lines = 4).top(5f))
        val all = col(text("Shopping", 15f, look.accent, true), text(if (s.left == 0) "All in the basket" else "${s.left} to get", 21f, look.ink, true).top(2f), waiting(), *s.items.map { x -> ticks(x.name, x.amount, x.got, listOf(x.name, x.amount, if (x.got) "got" else "to get").filter { it.isNotEmpty() }.joinToString(", ")) { Hold.tap(this, Taps.shop(x.k, !x.got)) } }.toTypedArray(), if (s.n > s.items.size) text("${s.n - s.items.size} more on your phone", 14f, look.mut).top(8f) else null)
        roll(all)
    }
    private fun roll(all: LinearLayout) { page.removeCallbacks(tick); ringView = null; num = null; at = scroll?.scrollY ?: at; page.removeAllViews(); scroll = list(page, all, at) }

    /* ---------- home ---------- */
    private var rows: List<Pair<TextView, () -> String?>> = emptyList()
    private fun home(g: Glimpse) {
        val all = col(android.widget.TextClock(this).apply { format12Hour = "HH:mm"; format24Hour = "HH:mm"; textSize = 15f; setTextColor(look.mut); includeFontPadding = false; gravity = Gravity.CENTER; layoutParams = LinearLayout.LayoutParams(-1, -2) }); val ticking = ArrayList<Pair<TextView, () -> String?>>(); val now = System.currentTimeMillis()
        /** Something that is going on, with the time it has left. */
        fun on(i: Int, name: String, sub: String, time: (() -> String?)?, f: () -> Unit) { val v = line(i, name, sub, look.fill, look.onFill, time?.invoke().orEmpty(), f = f); all.addView(v); if (time != null) (v.getChildAt(v.childCount - 1) as? TextView)?.let { ticking += it to time } }
        fun clock(s: Double) = ceil(s).toInt().let { "${it / 60}:${"%02d".format(it % 60)}" }
        val gym = Lift.get(this); val bout = Going.get(this); val rest = { Rest.left(this)?.let { clock(it.first) } }
        if (gym != null) on(R.drawable.ic_train, gym.name.ifEmpty { "Workout" }, gym.next?.name ?: "All sets done", if (rest() != null) rest else null) { go(GymPage::class.java) }
        else g.live?.takeIf { !it.done }?.let { x -> on(R.drawable.ic_train, x.ex, listOf(x.place, x.what).filter { it.isNotEmpty() }.joinToString(", "), if (Rest.live(this) && rest() != null) rest else null) { go(LivePage::class.java) } }
        if (bout != null) on(bout.heat?.icon ?: R.drawable.ic_timer, bout.heat?.title ?: "Intervals", bout.part(now)?.let { if (!it.on) "On a break" else if (bout.rounds > 1) "Round ${it.i} of ${bout.rounds}" else "" }.orEmpty(), { Going.get(this)?.part(System.currentTimeMillis())?.let { clock((it.to - System.currentTimeMillis()) / 1000.0) } }) { go(HeatPage::class.java) }
        if (Go.tally != null && Go.is_ in listOf("on", "off") && gym == null) on(R.drawable.ic_run, "Recording", Go.sort.title, null) { go(RunPage::class.java) }
        if (rest() != null && gym == null && !Rest.live(this)) on(R.drawable.ic_rest, "Timer", "", rest) { part("timers") }
        val busy = all.childCount > 1
        if (g.empty) all.addView(note(Face.NONE, look.ink)) else {
            val day = g.day; val run = Coached.today(this, g); val plan = g.gym.firstOrNull { it.optString("sub") == "Planned today" && !Lift.did(this, it) }
            val said = if (day?.kind == "done") "Done today" else if (day?.sub.isNullOrEmpty()) "Today" else day.sub
            val hero = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(pic(art.rings(w * .25f, g.rings.map { it.colour to it.part }, w * .019f, w * .006f))); addView(col(text(day?.big ?: "Nothing planned", 17f, look.ink, true, 2).apply { gravity = Gravity.START }, text(said, 13f, look.mut, lines = 3).apply { gravity = Gravity.START }.top(2f)).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(9f) })
                setPadding(px(9f), px(8f), px(2f), px(8f)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(6f) }; contentDescription = "Today. ${day?.big ?: "Nothing planned"}. $said. " + g.rings.joinToString { "${it.name} ${it.text}" }; press(this, Color.BLACK, 26f) { part("today") } }
            all.addView(hero); if (!busy && day?.kind != "done") { val start: (() -> Unit)? = if (plan != null) ({ startActivity(Intent(this, GymPage::class.java).putExtra("id", plan.optString("id"))) }) else if (run != null) ({ startActivity(Intent(this, RunPage::class.java).putExtra("sort", run.optString("sort", "run")).putExtra("plan", true)) }) else null; val add = btn("Add", if (start != null) w * .33f else w * .5f, 48f, if (start != null) look.raised else look.fill, if (start != null) look.ink else look.onFill, "Add food, a drink or a workout", 18f) { go(AddPage::class.java) }
                all.addView((if (start != null) row(listOf(btn("Start", w * .38f, 48f, look.fill, look.onFill, "Start ${day?.big ?: "today’s session"}", 18f, start), add), 8f) else add).top(4f)) } else all.addView(btn("Add", w * .5f, 48f, if (busy) look.raised else look.fill, if (busy) look.ink else look.onFill, "Add food, a drink or a workout", 18f) { go(AddPage::class.java) }.top(4f))
        }
        waiting()?.let { all.addView(it.apply { setPadding(px(14f), 0, px(14f), 0) }) }
        val each = w * .86f / 3; fun tool(i: Int, name: String, tint: Int = look.accent, f: () -> Unit) = tool(i, name, tint, each, f)
        val tools = listOf(tool(R.drawable.ic_train, "Workout") { go(GymPage::class.java) }, tool(R.drawable.ic_run, "Record") { go(RunPage::class.java) }, tool(R.drawable.ic_heat, "Sauna", Glimpse.ORANGE) { go(HeatPage::class.java) }, tool(R.drawable.ic_timer, "Timers") { part("timers") }, tool(R.drawable.ic_water, "Water", Glimpse.BLUE) { part("water") }, tool(R.drawable.ic_caf, "Caffeine", Glimpse.ORANGE) { part("caf") }, tool(R.drawable.ic_ready, "Health", Glimpse.GREEN) { part("health") }, tool(R.drawable.ic_weight, "Weight") { part("weigh") }, if (Sensors.IN) tool(R.drawable.ic_scan, "Measure", Glimpse.VIOLET) { go(MeasurePage::class.java) } else tool(R.drawable.ic_shop, "Shopping") { go(ShopPage::class.java) })
        (if (g.empty) tools else tools.take(6)).chunked(3).forEachIndexed { i, r -> all.addView(row(r, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(if (i == 0) 12f else 2f) } }) }
        if (!g.empty) {
            all.addView(name("Your day").top(12f)); val cw = w * .3f; val ch = 34f
            fun bars(k: String, c: Int, goal: Double = 0.0) = g.lately(k)?.let { art.bars(cw, ch, it, c, look.track, goal) }
            g.steps?.let { x -> all.addView(stat(R.drawable.ic_steps, "Steps", x.v.whole(), if (x.goal > 0) if (x.met) "Goal reached" else "of ${x.goal.whole()}" else "", Glimpse.GREEN, bars("steps", Glimpse.GREEN, x.goal)) { part("steps") }) }
            val k = g.kcal; if (k != null) all.addView(stat(R.drawable.ic_kcal, "Food", "${(if (k.goal > 0) abs(k.left) else k.v).whole()} kcal", if (k.goal <= 0) "today" else if (k.left < 0) "over" else "left", Glimpse.GOLD, bars("kcal", Glimpse.GOLD, k.goal)) { part("food") }) else if (g.prot != null) all.addView(stat(R.drawable.ic_protein, "Protein", "${g.prot!!.v.whole()} g", if (g.prot!!.goal > 0) "of ${g.prot!!.goal.whole()} g" else "", Glimpse.ORANGE, bars("prot", Glimpse.ORANGE, g.prot!!.goal)) { part("food") }) else if (g.meals.isNotEmpty()) all.addView(line(R.drawable.ic_kcal, "Food", g.meal?.name.orEmpty(), tint = Glimpse.GOLD) { part("food") })
            all.addView(stat(R.drawable.ic_sleep, "Sleep", g.sleep?.let { hours(it.h) } ?: "Not in yet", g.sleep?.score?.let { "Score $it" } ?: if (g.sleep == null) "Last night" else "", Glimpse.VIOLET, bars("sleep", Glimpse.VIOLET, g.sleep?.goal ?: 0.0)) { part("sleep") })
            g.vitals.firstOrNull()?.let { v -> all.addView(stat(R.drawable.ic_ready, v.name, v.said, usual(v), Glimpse.GREEN, art.range(cw, ch + 4, v.pts, Glimpse.GREEN, v.lo, v.hi, least(v))) { part("health") }) }
            g.week?.let { x -> all.addView(stat(R.drawable.ic_week, "Training", if (x.goal > 0) "${x.done} of ${x.goal}" else "${x.done}", if (x.goal > 0) "sessions this week" else if (x.done == 1) "session this week" else "sessions this week", look.accent, bars("train", look.accent)) { part("week") }) }
            if (g.kg != null || g.body != null) all.addView(stat(R.drawable.ic_body, "Body", g.kg?.let { "${it.one()} kg" } ?: "Scan", g.weight?.d?.let { moved(it) }.orEmpty().replaceFirstChar { it.uppercase() }, look.accent, g.weight?.pts?.takeIf { it.size > 1 }?.let { art.line(cw, ch, it, look.accent, 1.0) }) { part("body") })
            if (g.habits.isNotEmpty()) all.addView(line(R.drawable.ic_habit, "Habits", "${g.habits.count { it.done }} of ${g.habits.size} done", tint = Glimpse.GREEN) { part("habits") })
            g.shop?.let { all.addView(line(R.drawable.ic_shop, "Shopping", if (it.left == 0) "All in the basket" else "${it.left} to get") { go(ShopPage::class.java) }) }
        }
        all.addView(line(R.drawable.ic_watch, "About Ledger", "Version and phone") { part("about") }); rows = ticking; roll(all); if (ticking.isNotEmpty()) page.postDelayed(tick, 1000)
    }
    /** The time left on whatever is going on, once a second. */
    private fun left() { page.removeCallbacks(tick); for ((v, f) in rows) { val t = f() ?: return draw(); v.text = t }; if (rows.isNotEmpty()) page.postDelayed(tick, 1000 - System.currentTimeMillis() % 1000) }

    /* ---------- parts of the day ---------- */
    private val iw get() = w * 0.86f - 28
    private fun dot(name: String, what: String, c: Int) = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(pic(art.pill(9f, 9f, c))); addView(text(name, if (w < 200) 13f else 15f, look.mut, lines = 1).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(8f) }); addView(text(what, if (w < 200) 13f else 15f, look.ink, true).apply { setPadding(px(6f), 0, 0, 0) }); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) } }
    private fun today(g: Glimpse) {
        val day = g.day; val l = g.rings; val all = col(text(if (day?.kind == "done") "Done today" else "Today", 15f, look.accent, true), text(day?.big ?: "Nothing planned", 21f, look.ink, true).top(3f), day?.sub?.takeIf { it.isNotEmpty() }?.let { text(it, 14f, look.mut).top(4f) }, pic(art.rings(w * .62f, l.map { it.colour to it.part }), "Five rings").top(12f),
            col(*l.map { dot(it.name, it.text, it.colour) }.toTypedArray()).apply { setPadding(px(12f), px(4f), px(14f), px(10f)); layoutParams = LinearLayout.LayoutParams(-1, -2) })
        g.ready?.let { all.addView(card(R.drawable.ic_ready, Glimpse.GREEN, "Recovery", text(it.word, 21f, look.ink, true).top(6f), if (it.line.isEmpty()) null else text(it.line, 14f, look.mut, lines = 5).top(4f))) }
        g.next?.takeIf { it.date != g.today }?.let { all.addView(card(R.drawable.ic_train, look.accent, "Next workout", text(it.big, 19f, look.ink, true).top(6f), text(named(it.date, g.today), 14f, look.mut).top(3f))) }
        g.aims.take(4).takeIf { it.isNotEmpty() }?.let { a -> all.addView(card(R.drawable.ic_goal, look.accent, "Your goals", *a.map { x -> col(text(x.name, 15f, look.ink, true, 2), pic(art.bar(iw, 7f, Glimpse.GOLD, look.track, x.part)).top(5f), text(if (x.done) "Reached" else x.now + if (x.to.isEmpty()) "" else " of ${x.to}", 13f, look.mut, lines = 2).top(4f)).top(11f) }.toTypedArray())) }
        roll(all)
    }
    /** Seven days of one thing: a bar each, the days under them, and the average of the days that have something. */
    private fun week7(name: String, i: Int, c: Int, l: List<Double>?, goal: Double, g: Glimpse, say: (Double) -> String): View? {
        val x = l?.takeIf { it.count { v -> v > 0 } > 1 } ?: return null; val full = x.dropLast(1).filter { it > 0 }; val mean = full.average()
        return card(i, c, name, text(say(mean), 21f, look.ink, true).top(6f), text("on average", 13f, look.mut).top(1f), pic(art.bars(iw, 58f, x, c, look.track, goal), "The last seven days, ${x.joinToString { if (it > 0) say(it) else "nothing" }}").top(10f),
            row(List(7) { k -> text(app.ledger.fitness.DAYS[g.today.minusDays((6 - k).toLong()).dayOfWeek.value - 1], 12f, if (k == 6) look.ink else look.mut) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(px(iw), -2).apply { topMargin = px(4f) } }, if (goal > 0) text("Goal ${say(goal)}" + if (c == Glimpse.GOLD) "" else ", met on ${x.count { it >= goal }} of 7", 13f, look.mut, lines = 2).top(6f) else null)
    }
    private fun walked(g: Glimpse) {
        val x = g.steps ?: Goal(0.0, 0.0); val ring = FrameLayout(this).apply { val s = w * .56f; layoutParams = LinearLayout.LayoutParams(px(s), px(s)); addView(pic(art.ring(s, 9f, Glimpse.GREEN, look.track, x.part))); addView(col(icon(R.drawable.ic_steps, Glimpse.GREEN), text(x.v.whole(), 25f, look.ink, true, 1).top(2f), if (x.goal > 0) text("of ${x.goal.whole()}", 13f, look.mut, lines = 1) else null), FrameLayout.LayoutParams(-2, -2, Gravity.CENTER)) }
        val all = col(title("Steps"), ring.top(8f), if (x.goal > 0) note(if (x.met) "Goal reached" else "${(x.goal - x.v).whole()} to go, about ${mins(ceil((x.goal - x.v) / 110).toInt())} of walking") else null, week7("Last seven days", R.drawable.ic_steps, Glimpse.GREEN, g.lately("steps"), x.goal, g) { it.whole() })
        if (Walk.get(this) == 0 && !Walk.may(this)) all.addView(line(R.drawable.ic_watch, "Count on the watch", "So this keeps up without your phone") { requestPermissions(arrayOf(android.Manifest.permission.ACTIVITY_RECOGNITION), 9) })
        all.addView(line(R.drawable.ic_run, "Record a walk", tint = Glimpse.GREEN) { startActivity(Intent(this, RunPage::class.java).putExtra("sort", "walk")) }); roll(all)
    }
    @Deprecated("Still how it is asked.") override fun onRequestPermissionsResult(n: Int, p: Array<String>, r: IntArray) { @Suppress("DEPRECATION") super.onRequestPermissionsResult(n, p, r); if (n == 9) { Walk.on(this); draw() } }
    private fun usual(v: app.ledger.fitness.Vital) = if (v.lo == null) "" else if (v.side > 0) "Above your usual" else if (v.side < 0) "Below your usual" else "Usual for you"
    /** The least a chart of this spans, so a steady reading looks steady. */
    private fun least(v: app.ledger.fitness.Vital) = when (v.k) { "spo2" -> 6.0; "skin" -> 2.0; "br" -> 5.0; "vo2" -> 5.0; "bb", "str" -> 40.0; "hrv" -> 24.0; else -> 12.0 }
    private fun health(g: Glimpse) {
        val all = col(title("Health")); g.ready?.let { all.addView(card(R.drawable.ic_calm, Glimpse.GREEN, "Recovery", text(it.word, 21f, look.ink, true).top(6f), if (it.line.isEmpty()) null else text(it.line, 14f, look.mut, lines = 5).top(4f))) }
        for (v in g.vitals) { val c = if (v.side == 0) Glimpse.GREEN else Glimpse.ORANGE; val lo = v.lo; val hi = v.hi; all.addView(card(R.drawable.ic_ready, c, v.name, text(v.said, 24f, look.ink, true).top(6f), text(listOf(usual(v), if (v.date == g.today) "" else named(v.date, g.today).let { if (it == "Yesterday") "yesterday" else it }).filter { it.isNotEmpty() }.joinToString(", "), 14f, if (v.side == 0) look.mut else c, lines = 2).top(2f), if (v.pts.count { it > 0 } > 1) pic(art.range(iw, 52f, v.pts, c, lo, hi, least(v)), "The last two weeks").top(9f) else null, if (lo != null && hi != null) text("Your usual range is ${lo.one()} to ${hi.one()}", 13f, look.mut, lines = 2).top(6f) else null)) }
        if (g.vitals.isEmpty()) all.addView(note("Resting heart rate, heart rate variability, blood oxygen and more appear here once Ledger on your phone has them."))
        all.addView(line(R.drawable.ic_mood, g.mood?.let { "Feeling ${app.ledger.fitness.MOODS[it - 1].let { m -> if (m == "OK") m else m.lowercase() }}" } ?: "How are you?", if (g.mood == null) "Log your mood" else "Press to change it", tint = Glimpse.VIOLET) { startActivity(Intent(this, AddPage::class.java).putExtra("k", "mood")) })
        all.addView(line(R.drawable.ic_ready, "Heart rate now", "And slow breathing", tint = Glimpse.GREEN) { go(HeartPage::class.java) }); if (Sensors.IN) all.addView(line(R.drawable.ic_scan, "Measure", "Body composition, ECG and more", tint = Glimpse.VIOLET) { go(MeasurePage::class.java) }); roll(all)
    }
    private fun food(g: Glimpse) {
        val all = col(title("Food")); val k = g.kcal
        if (k != null || g.prot != null) all.addView(card(R.drawable.ic_kcal, Glimpse.GOLD, "So far today", if (k == null) null else text((if (k.goal > 0) abs(k.left) else k.v).whole(), 26f, look.ink, true).top(6f), if (k == null) null else text(if (k.goal <= 0) "kcal today" else if (k.left < 0) "kcal over" else "kcal left", 14f, look.mut).top(2f), if (k != null && k.goal > 0) pic(art.bar(iw, 8f, Glimpse.GOLD, look.track, k.part)).top(10f) else null,
            *listOf(Triple("Protein", g.prot, Glimpse.ORANGE), Triple("Carbs", g.carb, Glimpse.BLUE), Triple("Fat", g.fat, Glimpse.GREEN)).mapNotNull { (n, y, c) -> y?.let { dot(n, if (it.goal > 0) "${it.v.whole()}/${it.goal.whole()}" else "${it.v.whole()} g", c) } }.toTypedArray()))
        if (g.meals.isNotEmpty()) all.addView(card(R.drawable.ic_meal, look.accent, "Meals today", *g.meals.map { m -> col(text((if (m.done) "${m.slot}, eaten" else m.slot).ifEmpty { "Meal" }, 13f, if (m === g.meal && !m.done) look.accent else look.mut), text(m.name, 17f, if (m.done) look.mut else look.ink, true).top(2f), if (m.done || m.about.isEmpty()) null else text(m.about, 13f, look.mut).top(2f)).top(9f) }.toTypedArray()))
        g.budget?.let { b -> all.addView(card(R.drawable.ic_money, Glimpse.GREEN, "Food budget", text(b.big, 24f, look.ink, true).top(6f), text(b.rest, 14f, look.mut).top(2f), if (b.goal > 0) pic(art.bar(iw, 8f, Glimpse.GREEN, look.track, b.part)).top(10f) else null)) }
        if (all.childCount == 1) all.addView(note("Nothing logged yet today."))
        all.addView(btn("Add food", w * .56f, 48f, look.fill, look.onFill, size = 17f) { startActivity(Intent(this, AddPage::class.java).putExtra("k", "food")) }.top(8f), 1)
        (if (k != null) week7("Last seven days", R.drawable.ic_kcal, Glimpse.GOLD, g.lately("kcal"), k.goal, g) { "${it.whole()} kcal" } else week7("Protein", R.drawable.ic_protein, Glimpse.ORANGE, g.lately("prot"), g.prot?.goal ?: 0.0, g) { "${it.whole()} g" })?.let { all.addView(it) }; roll(all)
    }
    private fun sleep(g: Glimpse) {
        val all = col(title("Sleep"))
        g.sleep.let { s -> val l = if (s == null) emptyList() else listOf(Triple("Deep", Glimpse.VIOLET, s.deep), Triple("REM", Glimpse.BLUE, s.rem), Triple("Light", Glimpse.GREEN, s.light), Triple("Awake", Glimpse.ORANGE, s.awake)).filter { it.third > 0 }
            all.addView(if (s == null) card(R.drawable.ic_sleep, Glimpse.VIOLET, "Sleep", text("No sleep for last night yet", 16f).top(6f)) else card(R.drawable.ic_sleep, Glimpse.VIOLET, "Sleep", text(hours(s.h), 24f, look.ink, true).top(6f), text(listOfNotNull(if (s.goal > 0) "of ${hours(s.goal)}" else null, s.score?.let { "score $it" }).joinToString(", ").ifEmpty { "last night" }, 14f, look.mut).top(2f), if (s.staged) pic(art.strip(iw, 14f, l.map { it.second to it.third }, look.track), "Stages of sleep").top(10f) else null,
                *(if (s.staged) l.chunked(2).map { two -> row(two.map { (n, c, m) -> col(row(listOf(pic(art.pill(8f, 8f, c)), text(n, 13f, look.mut)), 5f), text(mins(m, true), 15f, look.ink, true).top(2f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(9f) } } } else emptyList()).toTypedArray())) }
        g.sleep?.takeIf { it.from.isNotEmpty() && it.to.isNotEmpty() }?.let { all.addView(note("Asleep ${it.from}, up ${it.to}")) }
        week7("Last seven nights", R.drawable.ic_sleep, Glimpse.VIOLET, g.lately("sleep"), g.sleep?.goal ?: 0.0, g) { hours(it) }?.let { all.addView(it) }
        g.ready?.let { all.addView(card(R.drawable.ic_ready, Glimpse.GREEN, "Recovery", text(it.word, 21f, look.ink, true).top(6f), if (it.line.isEmpty()) null else text(it.line, 14f, look.mut, lines = 5).top(4f))) }; roll(all)
    }
    private fun body(g: Glimpse) {
        val all = col(title("Body"))
        if (g.kg != null || g.body != null) { val b = g.body; val pts = g.weight?.pts.orEmpty(); all.addView(card(R.drawable.ic_weight, look.accent, "Body", g.kg?.let { text("${it.one()} kg", 24f, look.ink, true).top(6f) }, g.weight?.d?.let { text(moved(it), 14f, look.mut).top(2f) }, if (pts.size > 1) pic(art.line(iw, 44f, pts, look.accent, 1.0), "Weight trend").top(8f) else null,
            listOfNotNull(b?.fat?.let { "Body fat" to "${it.one()}%" }, b?.muscle?.let { "Muscle" to "${it.one()} kg" }).takeIf { it.isNotEmpty() }?.let { p -> row(p.map { (n, t) -> col(text(n, 13f, look.mut), text(t, 17f, look.ink, true).top(2f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(10f) } } }, b?.date?.let { text("Scanned ${named(it, g.today)}", 13f, look.mut).top(8f) })) }
        all.addView(line(R.drawable.ic_weight, "Log your weight") { part("weigh") }); if (Sensors.IN) all.addView(line(R.drawable.ic_scan, "Measure", "Body composition, ECG and more") { go(MeasurePage::class.java) }); roll(all)
    }
    private fun week(g: Glimpse) {
        val all = col(title("Your training"))
        g.week?.let { k -> val n = letters(k, g.today); val each = iw / 7; all.addView(card(R.drawable.ic_week, look.accent, "This week", text(if (k.goal > 0) "${k.done} of ${k.goal} sessions" else "${k.done} ${if (k.done == 1) "session" else "sessions"}", 18f, look.ink, true).top(6f), row(List(7) { i -> col(text(n[i], 12f, if (i == k.today) look.ink else look.mut), pic(art.tick(each - 3, k.days[i], Glimpse.GOLD, 0xFF14160F.toInt(), look.track, if (i == k.today) look.accent else null)).top(4f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(10f) } }, g.streak?.let { text(if (it == 1) "1 week in a row" else "$it weeks in a row", 14f, look.mut).top(9f) })) }
        week7("Minutes a day", R.drawable.ic_timer, look.accent, g.lately("train"), 0.0, g) { mins(it.toInt()) }?.let { all.addView(it) }
        (g.did + g.past).take(5).takeIf { it.isNotEmpty() }?.let { l -> all.addView(card(R.drawable.ic_done, look.accent, "Lately", *l.map { x -> col(text(x.name, 16f, look.ink, true, 2), text(listOf(named(x.date, g.today), if (x.mins > 0) mins(x.mins) else "", x.about).filter { it.isNotEmpty() }.joinToString(", "), 13f, look.mut, lines = 2).top(1f)).top(9f) }.toTypedArray())) }
        all.addView(line(R.drawable.ic_add, "Log a workout", "One you have already done") { startActivity(Intent(this, AddPage::class.java).putExtra("k", "did")) })
        g.month?.let { m -> all.addView(card(R.drawable.ic_plan, look.accent, m.title, pic(art.month(iw, iw * 0.8f, m, Glimpse.GOLD, look, 0.8f), "${m.title}, ${m.said}").top(8f), text(m.said, 15f, look.ink, true).top(6f), g.plan?.let { text("${it.name}, ${it.at.lowercase()}", 13f, look.mut).top(5f) })) }
        roll(all)
    }
    private fun habits(g: Glimpse) = roll(col(title("Habits"), note("${g.habits.count { it.done }} of ${g.habits.size} done today"), waiting(), *g.habits.map { h -> ticks(h.name, "", h.done, "${h.name}, ${if (h.done) "done" else "not done yet"}") { Hold.tap(this, Taps.habit(h.id, !h.done)) } }.toTypedArray()))
    private fun about(g: Glimpse) = roll(col(title("Ledger"), note("Version ${packageManager.getPackageInfo(packageName, 0).versionName}", look.ink), note(if (g.empty) "Nothing from your phone yet. Open Ledger there with your watch close by." else "Your plan, food and figures come from Ledger on your phone, and what you do here goes back to it by itself."), waiting(), note("To put a tile beside your watch face, hold the last tile and press the plus. To put a figure on it, hold the watch face and choose Customise.")))

    /* ---------- water, caffeine and weight ---------- */
    private var ml = 0
    private fun water(g: Glimpse) {
        val x = g.water ?: Goal(0.0, 0.0); if (ml == 0) ml = g.glass; val off = minOf(ml.toDouble(), x.v).toInt(); val b = dial(30f, w * .78f, "amount", { if (ml >= 1000) "${litres(ml.toDouble())} l" else "$ml ml" }) { ml = (ml + it * 50).coerceIn(50, 1500) }
        dialled(art.ring(w - 6, 9f, Glimpse.BLUE, look.track, x.part), text("${x.v.whole()} ml", 21f, look.ink, true, 1), text(if (x.met) "Goal reached" else if (x.goal > 0) "of ${x.goal.whole()} ml" else "so far today", 13f, look.mut).top(1f), b.top(8f), btn("Add", w * .5f, 48f, look.fill, look.onFill, "Add this much water", 19f) { feel(60); Hold.tap(this, Taps.water(ml)) }.top(8f), if (off > 0) btn("Take off", w * .38f, 38f, look.raised, look.ink, "Take this much off again", 14f) { feel(60); Hold.tap(this, Taps.water(-minOf(ml.toDouble(), Hold.glimpse(this).water?.v ?: 0.0).toInt())) }.top(6f) else null)
    }
    private var drunk: Pair<app.ledger.fitness.Drink, Long>? = null
    private fun caf(g: Glimpse) {
        val x = g.caf; val all = col(text("Caffeine", 15f, Glimpse.ORANGE, true), if (x != null) text("${x.level.whole()} mg", 28f, look.ink, true).top(2f) else null, text(if (x == null) "None in you now" else "in you now, ${x.left.whole()} mg left at ${x.bedtime}", 13f, look.mut).apply { layoutParams = LinearLayout.LayoutParams(px(w * .66f), -2) }.top(2f))
        drunk?.let { (d, at) -> all.addView(line(R.drawable.ic_undo, "Take it back", "${d.name} added", look.raised) { feel(60); drunk = null; Hold.tap(this, Taps.caf(d.id, d.mg, true, at, java.time.Instant.ofEpochMilli(at).atZone(java.time.ZoneId.systemDefault()).toLocalDate())) }) }
        x?.let { all.addView(pic(art.fade(w * .74f, w * .2f, it, Glimpse.ORANGE, Glimpse.VIOLET, look), "How it falls until bedtime").top(8f)) }
        if (g.drinks.isEmpty()) all.addView(note("Your usual drinks appear here once Ledger on your phone is up to date.")) else g.drinks.forEach { q -> all.addView(line(R.drawable.ic_caf, q.name, "${q.mg} mg", tint = Glimpse.ORANGE, say = "Add ${q.name.lowercase()}") { feel(60); val at = System.currentTimeMillis(); drunk = q to at; this.at = 0; scroll = null; Hold.tap(this, Taps.caf(q.id, q.mg, at = at)) }) }
        roll(all)
    }
    private var kilo = 0.0; private var kept = false
    private fun weigh(g: Glimpse) {
        if (kept) return still(null, icon(R.drawable.ic_done, look.accent), text("${kilo.one()} kg", 28f, look.ink, true).top(4f), text("Saved for today", 15f, look.mut).top(2f), btn("Done", 110f, 48f, look.fill, look.onFill) { finish() }.top(12f)); if (kilo == 0.0) kilo = g.kg ?: 70.0
        val b = dial(32f, w * .77f, "weight", { "${kilo.one()} kg" }) { kilo = (Math.round(kilo * 10) + it).coerceIn(250, 4000) / 10.0 }
        dialled(null, text("Weight today", 15f, look.accent, true), b.top(12f), g.kg?.let { text("Last ${it.one()} kg", 13f, look.mut).top(4f) }, btn("Save", w * .5f, 50f, look.fill, look.onFill, "Save this weight", 19f) { feel(70); kept = true; Hold.tap(this, Taps.kg(kilo)); show() }.top(12f))
    }

    /* ---------- timers ---------- */
    private fun timers() {
        val bw = (w * .86f - 12) / 3; fun some(vararg l: Int) = row(l.map { n -> btn(if (n < 120) "$n s" else "${n / 60} min", bw, 48f, look.raised, look.ink, "Count down ${spell(n)}", 16f) { Rest.start(this, n); timer() } }, 6f)
        roll(col(title("Timers"), some(30, 60, 90).top(10f), some(120, 180, 300).top(6f), line(R.drawable.ic_rest, "Set a time", "Any length, by the bezel") { part("rest") }.apply { (layoutParams as LinearLayout.LayoutParams).topMargin = px(12f) }, line(R.drawable.ic_timer, "Intervals", "Work, rest and rounds") { startActivity(Intent(this, HeatPage::class.java).putExtra("k", "hiit")) }, line(R.drawable.ic_timer, "Stopwatch", "With laps") { part("stop") }, line(R.drawable.ic_heat, "Sauna and cold", "Rounds, breaks and heart rate", tint = Glimpse.ORANGE) { go(HeatPage::class.java) }))
    }
    private var secs = 0
    private fun own() {
        val p = getSharedPreferences("timers", MODE_PRIVATE); if (secs == 0) secs = p.getInt("own", 300); val b = dial(34f, w * .77f, "time", { spell(secs) }) { n -> val s = if (secs < 120 || secs == 120 && n < 0) 5 else if (secs < 600 || secs == 600 && n < 0) 30 else 60; secs = (secs + n * s).coerceIn(10, 5400) }
        dialled(null, text("Count down", 15f, look.accent, true), b.top(14f), btn("Start", w * .5f, 52f, look.fill, look.onFill, "Start the countdown", 20f) { p.edit().putInt("own", secs).apply(); Rest.start(this, secs); part("timers"); finish() }.top(16f))
    }
    private val sw get() = getSharedPreferences("stopw", MODE_PRIVATE)
    /** Milliseconds run so far. One left running before the watch restarted is stopped where it was. */
    private fun ran(): Long { val from = sw.getLong("from", 0); val now = SystemClock.elapsedRealtime(); return sw.getLong("had", 0) + if (from in 1..now) now - from else 0 }
    private fun tenths(ms: Long) = "${ms / 60_000}:${"%02d".format(ms / 1000 % 60)}.${ms / 100 % 10}"
    private fun stopwatch() {
        val on = sw.getLong("from", 0) in 1..SystemClock.elapsedRealtime(); val had = ran(); val laps = sw.getString("laps", "").orEmpty().split(' ').mapNotNull { it.toLongOrNull() }; val n = text(tenths(had), 38f, look.ink, true, 1)
        still(null, text("Stopwatch", 15f, look.accent, true), n.top(4f), laps.takeIf { it.isNotEmpty() }?.let { l -> snug("Lap ${l.size}, ${tenths(l.last() - (l.getOrNull(l.size - 2) ?: 0))}", 15f, w * .7f, 1, look.mut, false).top(2f) },
            btn(if (on) "Stop" else if (had > 0) "Carry on" else "Start", w * .56f, 52f, look.fill, look.onFill, size = 19f) { feel(60); val now = SystemClock.elapsedRealtime(); if (on) sw.edit().putLong("had", ran()).putLong("from", 0).commit() else sw.edit().putLong("from", now).commit(); show() }.top(12f),
            if (on || had > 0) btn(if (on) "Lap" else "Reset", w * .4f, 44f, look.raised, look.ink) { feel(60); if (on) sw.edit().putString("laps", (laps + ran()).takeLast(99).joinToString(" ")).commit() else sw.edit().clear().commit(); show() }.top(7f) else null)
        num = n; if (on) watch()
    }
    private fun watch() { page.removeCallbacks(tick); num?.text = tenths(ran()); page.postDelayed(tick, 100) }

    /** The countdown. A click of the bezel is five seconds more or less. */
    private fun timer() {
        val g = Hold.glimpse(this); val x = g.live.takeIf { Rest.live(this) }; look = Look(false, g.accent); at = scroll?.scrollY ?: at; scroll = null; val ring = ImageView(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }; val n = text("0:00", 50f, look.ink, true, 1); ringView = ring; num = n
        page.removeAllViews(); page.addView(ring, FrameLayout.LayoutParams(-1, -1)); val stop = { Rest.stop(this); show() }
        centre(page, .78f, text(if (x == null) "Timer" else "Rest", 15f, look.accent, true), n.top(2f), x?.let { snug(if (it.over) "Next: ${it.next}" else it.ex, 16f, w * 0.72f, 1).top(2f) }, x?.takeIf { !it.over }?.let { snug("${it.place}, ${it.what}".removeSuffix(", "), 13f, w * 0.7f, 1, look.mut, false).top(2f) },
            if (x == null) row(listOf(btn("+30 s", w * .33f, 48f, look.raised, look.ink, "30 seconds more") { Rest.add(this, 30); count() }, btn("Stop", w * .33f, 48f, look.fill, look.onFill, "Stop the timer") { stop() }), 8f).top(12f) else btn("Skip", 92f, 48f, look.raised, look.ink, "Skip the rest") { stop() }.top(7f))
        turn = if (x == null) ({ by -> Rest.add(this, by * 5); feel(); if (Rest.left(this) == null) show() else count() }) else null; count()
    }
    private fun count() {
        page.removeCallbacks(tick); val (s, all) = Rest.left(this) ?: return done(); val whole = ceil(s).toInt(); num?.text = "${whole / 60}:${"%02d".format(whole % 60)}"
        ringView?.setImageBitmap(art.ring(w - 6, 9f, look.accent, look.track, (s / all).toFloat())); page.postDelayed(tick, ((s - (whole - 1)) * 1000).toLong().coerceIn(20, 1000))
    }
    private fun done() {
        if (ringView == null) return; if (what == "live") return show(); page.removeCallbacks(tick); ringView = null; num = null; page.removeAllViews()
        page.addView(col(icon(R.drawable.ic_done, look.accent), text(if (Rest.live(this)) "Rest is over" else "Time is up", 22f, look.ink, true).top(8f), btn("Done", 92f, 48f, look.fill, look.onFill) { show() }.top(14f)), FrameLayout.LayoutParams(-2, -2, Gravity.CENTER))
    }
}
