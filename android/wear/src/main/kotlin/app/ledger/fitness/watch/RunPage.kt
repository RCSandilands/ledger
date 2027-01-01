package app.ledger.fitness.watch

import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.GestureDetector
import android.view.Gravity
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.wear.ambient.AmbientLifecycleObserver
import app.ledger.fitness.EFFORT
import app.ledger.fitness.Look
import app.ledger.fitness.named
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt
import org.json.JSONObject

/** Recording: choosing what, getting ready, the figures while it is on, and how it went. Turning the bezel moves between the pages. */
class RunPage : Kit() {
    override val steps = true
    private lateinit var page: FrameLayout
    private val main = Handler(Looper.getMainLooper())
    /** pick, ready, goal, count, live or sum. */
    private var at = "pick"
    /** Kept on this page until it is answered or passed over, once for each recording. */
    private var felt = mutableMapOf<String, Int>()
    private var drawn = ""
    private var face: RunFace? = null
    private var scroll: ScrollView? = null
    private var looking = ""
    private var spin = 0f
    private var turned = 0L
    private var dim = false
    private val glimpse get() = Hold.glimpse(this)
    /** Smaller watches get slightly smaller buttons, so that nothing has to scroll. */
    private val k get() = (w / 226f).coerceAtMost(1f)
    private val live get() = Go.tally != null && Go.is_ in listOf("on", "off")

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page); look = Look(false, glimpse.accent)
        if (packageManager.hasSystemFeature(PackageManager.FEATURE_WATCH)) lifecycle.addObserver(AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
            override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) { dim = true; show(true) }
            override fun onUpdateAmbient() { face?.still(true) }
            override fun onExitAmbient() { dim = false; show(true) }
        }))
        if (Go.open(this).isNotEmpty() && Go.tally == null) Go.send(this, "ready")
        else intent?.getStringExtra("sort")?.takeIf { b == null && Go.is_ !in listOf("on", "off", "rest") }?.let { choose(Sort.of(it), intent.getBooleanExtra("plan", false)) }
    }
    override fun onNewIntent(i: android.content.Intent) { super.onNewIntent(i); setIntent(i); if (Go.is_ !in listOf("on", "off", "rest")) i.getStringExtra("sort")?.let { choose(Sort.of(it), i.getBooleanExtra("plan", false)) } }
    private val changed: () -> Unit = { runOnUiThread { show() } }
    private val beat = object : Runnable { override fun run() { if (!dim) face?.invalidate(); main.postDelayed(this, 1000 - System.currentTimeMillis() % 1000) } }
    override fun onStart() { super.onStart(); Go.changed = changed; Hold.changed = changed; show(true); main.post(beat) }
    override fun onStop() { super.onStop(); if (Go.changed === changed) Go.changed = null; if (Hold.changed === changed) Hold.changed = null; main.removeCallbacks(beat); main.removeCallbacks(tick) }
    /** Going away before pressing Start lets go of the sensors. */
    override fun onDestroy() { super.onDestroy(); if (isFinishing && Go.is_ == "ready") Go.send(this, "quit") }

    /** Draws what fits how things stand. Only the parts that changed, so that a list does not jump back to its top. */
    private fun show(all: Boolean = false) {
        if (live) at = "live" else if (Go.is_ in listOf("rest", "done") && Go.tally != null && at == "live") { at = "sum"; looking = Go.id } else if (at == "live" || at in listOf("ready", "count") && Go.is_ == "") at = "pick"
        val key = "$at/${if (at == "live") "${Go.is_}${Go.id}" else if (at == "ready") "${Go.sort}${Go.gps}${Go.beat}${Go.other}${Go.is_}${Go.aim?.text}${Go.plan != null}" else if (at == "sum") "$looking${Go.is_}${if (Go.is_ == "rest") Go.tally?.rec?.size else 0}${Kept.list(this).firstOrNull { it.optString("id") == looking }?.optBoolean("sent")}" else if (at == "pick") Go.why else ""}"
        if (key == drawn && !all) { face?.invalidate(); return }; drawn = key; look = Look(false, glimpse.accent)
        when (at) { "live" -> live(); "ready" -> ready(); "goal" -> goal(); "own" -> own(); "race" -> race(); "count" -> {} ; "coached" -> coached(); "ahead" -> ahead(); "others" -> others(); "set" -> settings(); "look" -> look(); "talk" -> talk(); "sum" -> sum(); "felt" -> rate(); else -> pick() }
    }
    private fun clear() { turn = null; face = null; val y = scroll?.scrollY ?: 0; scroll = null; page.removeAllViews(); keep = y }
    private var keep = 0
    private fun roll(all: LinearLayout, same: Boolean) {
        clear(); all.setPadding(px(w * 0.07f), px(w * 0.16f), px(w * 0.07f), px(w * 0.24f)); val y = if (same) keep else 0
        val s = ScrollView(this).apply { isVerticalScrollBarEnabled = true; isFocusable = true; isFocusableInTouchMode = true; addView(all, ViewGroup.LayoutParams(-1, -2)) }; scroll = s; page.addView(s); s.requestFocus(); s.post { s.scrollTo(0, y) }
    }
    private fun full(v: View) = v.apply { layoutParams = LinearLayout.LayoutParams(-1, -2) }
    private fun pick(s: Sort) = when { s.wheels -> R.drawable.ic_ride; s == Sort.WALK || s == Sort.HIKE -> R.drawable.ic_steps; s.feet -> R.drawable.ic_run; else -> R.drawable.ic_train }

    /* ---------- the way in ---------- */
    private fun head(t: String, sub: String = "") = col(title(t), if (sub.isEmpty()) null else snug(sub, 13f, w * .66f, 2, look.mut, false).top(2f))
    /** A planned or coached run as something to press: its name, when it is, and its shape. */
    private fun card(x: JSONObject, small: String, lead: Boolean, f: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; val on = if (lead) look.ink else look.ink; setPadding(px(16f), px(11f), px(16f), px(13f)); val name = x.optString("name").ifEmpty { "Planned run" }
        addView(snug(small, 13f, w * .86f - 34, 1, if (lead) look.accent else look.mut, lead).apply { gravity = Gravity.START }); addView(snug(name, 18f, w * .86f - 34, 2, on, true).apply { gravity = Gravity.START }.top(2f)); addView(text(Coached.sub(x), 13f, look.mut).apply { gravity = Gravity.START }.top(1f))
        val l = Seg.list(x.optJSONArray("segs")); addView(pic(Coached.shape(l, w * .86f - 34, if (l.any { it.hard }) 26f else 12f, d)).top(8f)); contentDescription = "$name, $small, ${Coached.sub(x)}"; press(this, if (lead) look.raised else look.surface, 26f, f); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(8f) }
    }
    private fun whenIs(x: JSONObject): String { val t = LocalDate.now(); val q = runCatching { LocalDate.parse(x.optString("date")) }.getOrNull() ?: return ""; return when (val n = java.time.temporal.ChronoUnit.DAYS.between(t, q).toInt()) { 0 -> "Today"; 1 -> "Tomorrow"; -1 -> "Yesterday, still to do"; else -> q.dayOfWeek.getDisplayName(java.time.format.TextStyle.FULL, Locale.UK) + if (n < 0) ", still to do" else if (n > 6) " ${q.dayOfMonth} ${q.month.getDisplayName(java.time.format.TextStyle.SHORT, Locale.UK)}" else "" } }
    private fun pick() {
        val g = glimpse; val all = col(text("Record", 21f, look.ink, true)); if (Go.why.isNotEmpty()) all.addView(full(text(if (Go.why == "short") "That was too short to keep." else Go.why, 14f, look.mut, lines = 8)).apply { setPadding(px(10f), px(6f), px(10f), px(4f)) })
        val mine = Coached.today(this, g); val l = Coached.due(this, g).filter { it !== mine && (mine == null || Coached.key(it) != Coached.key(mine)) }
        if (mine != null) all.addView(card(mine, "Today’s run".takeIf { Sort.of(mine.optString("sort", "run")) == Sort.RUN } ?: "Planned today", true) { open(mine, "pick") })
        all.addView(line(R.drawable.ic_run, "Just run", if (mine == null) "Or add a goal first" else "") { choose(Sort.RUN, false) }); all.addView(line(R.drawable.ic_plan, "Coached runs", "Repeats, tempo, easy and more") { at = "coached"; show() })
        if (l.isNotEmpty()) all.addView(line(R.drawable.ic_run, "Coming up", "${l.first().optString("name")}, ${whenIs(l.first()).lowercase().let { s -> if (s.startsWith("to") || s.startsWith("yes")) s else s.replaceFirstChar { it.uppercase() } }}") { at = "ahead"; show() })
        all.addView(line(R.drawable.ic_ride, "Something else", "Ride, walk, hike, treadmill, gym") { at = "others"; show() })
        val past = Kept.list(this).take(6); if (past.isNotEmpty()) { all.addView(name("Your last ones")); past.forEach { x -> val s = Sort.of(x.optString("kind")); val day = Instant.ofEpochMilli(x.optLong("start")).atZone(ZoneId.systemDefault()).toLocalDate(); all.addView(line(pick(s), x.optString("name").ifEmpty { named(day, LocalDate.now()) }, listOf(if (x.optString("name").isNotEmpty()) named(day, LocalDate.now()) else "", if (s.far) "${far(x.optDouble("m"))} km" else s.title, clock(x.optDouble("secs"))).filter { it.isNotEmpty() }.joinToString(", ") + if (x.optBoolean("sent")) "" else ". Waiting for your phone") { looking = x.optString("id"); at = "sum"; show() }) } }
        all.addView(line(null, "Coach and settings", listOf(COACH[Go.coach(this)], if (Go.voice(this)) "speaks" else "buzzes only").joinToString(", ")) { at = "set"; show() }.top(16f)); roll(all, drawn.startsWith("pick"))
    }
    private fun others() { val all = col(title("Something else")); for (s in Sort.entries) if (s != Sort.RUN) all.addView(line(pick(s), s.title) { choose(s, false) }); roll(all, false) }
    private fun coached() { val g = glimpse; val all = col(head("Coached runs", if (g.paces.isEmpty()) "By feel, until your phone knows your paces" else "At your own paces")); Coached.ALL.forEach { r -> val x = Coached.plan(r, g); all.addView(card(x, r.why, false) { open(x, "coached") }.apply { (getChildAt(0) as android.widget.TextView).let { removeView(it); addView(text(r.why, 13f, look.mut, lines = 4).apply { gravity = Gravity.START }.top(2f), 1) } }) }; roll(all, drawn.startsWith("coached")) }
    private fun ahead() { val g = glimpse; val all = col(title("Coming up")); val mine = Coached.today(this, g)?.let { Coached.key(it) }; val l = Coached.due(this, g).filter { Coached.key(it) != mine }; l.forEach { x -> all.addView(card(x, whenIs(x), false) { open(x, "ahead") }) }; if (l.isEmpty()) all.addView(note("Nothing else is planned.")); roll(all, drawn.startsWith("ahead")) }
    private val COACH = listOf("Quiet coach", "Key moments", "Full coach")
    private fun settings() {
        val all = col(title("Coach")); val c = Go.coach(this); listOf("Only when a part changes", "What is next, how each part went, halfway and your pace", "All of that, with tips on how to run as you go").forEachIndexed { i, t -> all.addView(line(null, COACH[i], t, if (c == i) look.fill else look.surface, if (c == i) look.onFill else look.ink) { Go.coach(this, i); show(true) }) }
        all.addView(name("How it tells you")); val voice = Go.voice(this); all.addView(line(null, "Speak", "Through the watch, or your headphones if they are paired with it", right = if (voice) "On" else "Off") { Go.voice(this, !voice); show(true) }); val guide = Go.guide(this); all.addView(line(null, "Pace buzz", "One long for too slow, three short for too fast", right = if (guide) "On" else "Off") { Go.guide(this, !guide); show(true) })
        all.addView(name("Recording")); val auto = Go.autoPause(this); all.addView(line(null, "Pause by itself", "When you stop moving", right = if (auto) "On" else "Off") { Go.autoPause(this, !auto); show(true) }); roll(all, drawn.startsWith("set"))
    }
    /** The session being looked at, and where to go back to. */
    private var seen: JSONObject? = null
    private var from = "pick"
    private fun open(x: JSONObject, back: String) { seen = x; from = back; at = "look"; show(true) }
    /** What a session is made of, before it starts. */
    private fun look() {
        val x = seen ?: run { at = "pick"; return show(true) }; val l = Seg.list(x.optJSONArray("segs")); val s = Sort.of(x.optString("sort", "run")); val iw = w * .86f
        val all = col(snug(x.optString("name").ifEmpty { "Planned session" }, 19f, w * .5f, 2, look.ink, true).narrow(w * .58f), text(Coached.sub(x), 14f, look.mut).top(3f), pic(Coached.shape(l, iw * .9f, 46f, d), "The shape of the session").top(10f), btn("Start", w * .5f, 52f * k, look.fill, look.onFill, "Get ready to start", 19f) { begin(x, s) }.top(12f))
        x.optString("why").takeIf { it.isNotEmpty() }?.let { all.addView(note(it, look.ink)) }; all.addView(name("The session")); Coached.lines(l).forEach { all.addView(full(text(it, 15f, look.ink, lines = 3)).top(6f)) }
        val by = l.filter { it.pace != null }.distinctBy { it.k }; if (by.isNotEmpty() && s == Sort.RUN) { all.addView(name("Your paces")); by.forEach { q -> all.addView(full(text("${q.name}, ${q.pace!!.text} a km", 15f, look.ink, lines = 2)).top(6f)) } }
        if (s == Sort.RUN) all.addView(btn("On a treadmill", w * .6f, 46f, look.raised, look.ink, size = 15f) { begin(x, Sort.TREAD) }.top(16f)); roll(all, false)
    }
    /** Keeps a line near the top of a round screen clear of its edge. */
    private fun View.narrow(v: Float) = apply { layoutParams = LinearLayout.LayoutParams(px(v), -2) }
    private fun begin(x: JSONObject, s: Sort) { Go.why = ""; Go.plan = x; Go.aim = null; ask(s) }
    /** Asked once, before the first run with a coach. */
    private fun talk() {
        clear(); centre(page, .84f, snug("Should your coach speak?", 17f, w * .44f, 2).narrow(w * .46f), snug("From your wrist or your headphones.", 13f, w * .76f, 3, look.mut, false).top(6f), btn("Speak and buzz", w * .7f, 50f * k, look.fill, look.onFill, size = 17f) { Go.voice(this, true); go(asked ?: Sort.RUN) }.top(11f), btn("Only buzz", w * .6f, 46f * k, look.raised, look.ink, size = 16f) { Go.voice(this, false); go(asked ?: Sort.RUN) }.top(7f))
    }
    private var asked: Sort? = null
    private fun ask(s: Sort) { if (Go.plan != null && !Go.asked(this)) { asked = s; at = "talk"; show(true) } else go(s) }
    private var chosen: Pair<Sort, Boolean>? = null
    private fun choose(s: Sort, plan: Boolean) {
        if (plan) Coached.today(this, glimpse)?.let { return open(it, "pick") }; seen = null; Go.why = ""; Go.plan = null; if (Go.sort != s) Go.aim = null; go(s)
    }
    private fun go(s: Sort) {
        val l = Go.wants(this, s); if (l.isEmpty()) return begin(s)
        chosen = s to (Go.plan != null); requestPermissions(l.toTypedArray(), 1)
    }
    @Deprecated("Still how it is asked.") override fun onRequestPermissionsResult(n: Int, p: Array<String>, r: IntArray) {
        @Suppress("DEPRECATION") super.onRequestPermissionsResult(n, p, r); val (s, _) = chosen ?: return; chosen = null
        if (Go.able(this)) begin(s) else { Go.why = "Ledger needs your heart rate or your steps to record anything. Allow them in the watch’s settings, under Apps, Ledger, Permissions."; at = "pick"; show(true) }
    }
    private fun begin(s: Sort) { at = "ready"; Go.is_ = "ready"; Go.ready(this, s); show(true) }

    private fun ready() {
        val s = Go.sort; val gps = when { !s.out -> null; Go.gps == 1 -> "GPS found"; Go.gps == -1 -> "No GPS here. Step outside"; Go.gps == -2 -> "No location, so no map"; else -> "Finding GPS" }; clear()
        if (Go.is_ == "bad") { page.addView(ScrollView(this).apply { addView(col(text(s.title, 19f, look.ink, true), text(Go.why, 15f, look.mut, lines = 8).top(8f), btn("Back", 100f, 48f, look.raised, look.ink) { Go.is_ = ""; Go.why = ""; at = "pick"; show(true) }.top(12f)).apply { setPadding(px(w * .12f), px(w * .2f), px(w * .12f), px(w * .2f)) }) }); return }
        val aim = Go.plan?.let { it.optString("name").ifEmpty { "Planned session" } } ?: Go.aim?.text
        val box = col(text(s.title, 20f * k * k, look.ink, true), if (Go.other) snug("Another app is recording.\nStarting here ends it.", 13f, w * .74f, 2, look.mut, false).top(4f) else if (Go.beat > 0) text("${Go.beat} bpm", 14f * k, look.ink).top(3f) else if (Go.heart(this)) snug("Finding your heartbeat", 14f, w * .56f, 1, look.mut, false).top(3f) else null, gps?.takeIf { !Go.other }?.let { text(it, 14f * k, if (Go.gps == 1) look.accent else look.mut).top(1f) },
            btn("Start", w * .5f, 60f * k, look.fill, look.onFill, "Start ${s.title.lowercase()}", 22f) { count() }.top(9f * k), if (Go.plan != null) snug(aim!!, 14f, w * .6f, 1, look.mut, false).top(10f) else btn(if (aim == null) "Add a goal" else if (aim.endsWith(" a km")) aim.removeSuffix(" a km") else if (Go.aim?.k == "race") aim else "Goal: $aim", w * .54f, 46f * k, look.raised, look.ink, if (aim == null) "Add a goal" else "Goal: $aim", 15f) { at = "goal"; show() }.top(8f))
        page.addView(box, FrameLayout.LayoutParams(-1, -2, Gravity.CENTER))
    }
    private fun goal() {
        val s = Go.sort; val all = col(text("Goal", 21f, look.ink, true)); fun one(a: Aim?, name: String, sub: String = "") { val on = Go.aim?.text == a?.text; all.addView(line(null, name, sub, if (on) look.fill else look.surface, if (on) look.onFill else look.ink) { Go.aim = a; at = "ready"; show(true) }) }
        one(null, "No goal"); if (s.far) (if (s.wheels) listOf(10.0, 20.0, 40.0, 60.0, 100.0) else listOf(1.0, 3.0, 5.0, 8.0, 10.0, 15.0, 21.1, 42.2)).forEach { one(Aim("km", it), if (it == 21.1) "Half marathon" else if (it == 42.2) "Marathon" else "${it.trim()} km") }
        if (s == Sort.RUN) { glimpse.paces.forEach { (n, q, z) -> one(Aim("pace", q.toDouble(), z.toDouble()), "$n pace", "${Band(q, z).text} a km. Buzzes if you drift") }
            val mine = Go.aim?.takeIf { a -> a.k == "pace" && glimpse.paces.none { it.second == a.v.roundToInt() && it.third == a.to.roundToInt() } }; all.addView(line(null, "Set a pace", mine?.text ?: "Any pace, by the bezel", if (mine != null) look.fill else look.surface, if (mine != null) look.onFill else look.ink) { at = "own"; show() }) }
        listOf(20.0, 30.0, 45.0, 60.0, 90.0).forEach { one(Aim("min", it), "${it.trim()} minutes") }; if (s == Sort.RUN) { val mine = Go.aim?.takeIf { it.k == "race" }; all.addView(line(null, "Finish in a time", mine?.text ?: "Says if you are ahead or behind", if (mine != null) look.fill else look.surface, if (mine != null) look.onFill else look.ink) { at = "race"; racing = 0.0; show() }, all.childCount.coerceAtMost(2)) }; if (glimpse.top > 0) for (z in 2..4) one(Aim("zone", z.toDouble()), "Stay in zone $z", "${ZONES[z - 1]}, ${(glimpse.top * (.4 + z * .1)).roundToInt()} to ${(glimpse.top * (.5 + z * .1)).roundToInt() - 1} bpm. Buzzes if you drift")
        roll(all, false)
    }
    private var secs = 0
    /** A pace of their own, with five seconds either way let go. */
    private fun own() {
        val p = getSharedPreferences("go", MODE_PRIVATE); if (secs == 0) secs = (Go.aim?.takeIf { it.k == "pace" }?.let { (it.v + it.to) / 2 }?.roundToInt() ?: p.getInt("own", glimpse.paces.getOrNull(1)?.let { (it.second + it.third) / 2 } ?: 360)) / 5 * 5
        clear(); val b = dial(36f, w * .8f, "pace", { clock(secs.toDouble()) }) { secs = (secs + it * 5).coerceIn(150, 900) }; val t = turn
        centre(page, .82f, text("Pace", 15f, look.accent, true), b.top(12f), text("a kilometre", 14f, look.mut).top(2f), btn("Set", w * .5f, 50f, look.fill, look.onFill, "Aim for this pace", 19f) { p.edit().putInt("own", secs).apply(); Go.aim = Aim("pace", secs - 5.0, secs + 5.0); at = "ready"; show(true) }.top(12f)); turn = t
    }
    private var racing = 0.0
    private var goalIn = 0
    /** A distance and the time to do it in, starting from what the phone thinks they could run. */
    private fun race() {
        if (racing == 0.0) { val all = col(head("Finish in a time", "How far?")); listOf(5.0, 10.0, 21.1, 42.2).forEach { km -> val t = time(km); all.addView(line(null, Aim.named(km), if (glimpse.times.isEmpty()) "" else "You could run about ${clock(t.toDouble())}") { racing = km; goalIn = Go.aim?.takeIf { it.k == "race" && it.v == km }?.to?.roundToInt() ?: t; show(true) }) }; return roll(all, false) }
        clear(); val step = if (racing > 20) 60 else if (racing > 9) 15 else 5; val each = text("", 14f, look.mut); fun say() { each.text = "${clock(goalIn / racing)} a kilometre" }; say(); val b = dial(32f, w * .86f, "time", { clock(goalIn.toDouble()) }) { goalIn = (goalIn + it * step).coerceIn((racing * 150).toInt(), (racing * 900).toInt()); say() }; val t = turn
        centre(page, .88f, text(Aim.named(racing), 15f, look.accent, true), b.top(12f), each.top(3f), btn("Set", w * .5f, 50f, look.fill, look.onFill, "Aim for this time", 19f) { Go.aim = Aim("race", racing, goalIn.toDouble()); at = "ready"; show(true) }.top(12f)); turn = t
    }
    private fun time(km: Double) = (glimpse.times.minByOrNull { abs(it.first - km) }?.takeIf { abs(it.first - km) < .5 }?.second ?: (1680 * Math.pow(km / 5, 1.06)).roundToInt()).let { (it / 5f).roundToInt() * 5 }
    private var left = 0
    private val tick = object : Runnable { override fun run() { if (at != "count") return; if (left == 0) { at = "live"; Go.send(this@RunPage, "start"); return }; clear(); page.addView(text("$left", 96f, look.accent, true), FrameLayout.LayoutParams(-1, -1)); nudge(60); left--; main.postDelayed(this, 1000) } }
    private fun count() { if (at != "ready") return; at = "count"; left = 3; main.removeCallbacks(tick); tick.run() }
    private fun nudge(ms: Long) = getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))

    private var where = "main"
    private var whose = ""
    private fun live() {
        val t = Go.tally ?: return; clear(); if (whose != Go.id) { whose = Go.id; where = if (t.segs.isNotEmpty()) "plan" else if (t.aim?.band != null) "pace" else "main" }; val l: List<String>; val f = RunFace(this).apply { this.t = t; accent = look.accent; l = pages(t); if (where !in l) where = "main"; page = where; isFocusable = true; still(dim) }; face = f
        f.contentDescription = f.said(t, System.currentTimeMillis()); page.addView(f, FrameLayout.LayoutParams(-1, -1)); if (dim) return
        if (t.paused) return page.addView(col(snug(if (Go.auto) "Auto paused" else "Paused", 16f * k, w * .4f, 1, look.accent, true), text(clock(t.secs()), 34f * k * k, look.ink, true).top(1f), if (t.sort.far) text("${far(t.dist)} km", 17f * k, look.mut) else null,
            btn("Carry on", w * .62f, 52f * k, look.fill, look.onFill, size = 18f) { Go.send(this, "resume") }.top(8f * k), btn("Finish", w * .5f, 46f * k, look.raised, look.ink) { Go.send(this, "end") }.top(7f)).apply { setBackgroundColor(Color.BLACK); gravity = Gravity.CENTER; isClickable = true }, FrameLayout.LayoutParams(-1, -1))
        fun low(v: View, wide: Float, tall: Float = 40f) = page.addView(v, FrameLayout.LayoutParams(px(wide), px(tall), Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = px(w * .022f) })
        when (where) { "main" -> low(FrameLayout(this).apply { addView(View(this@RunPage).apply { background = bars() }, FrameLayout.LayoutParams(px(16f), px(17f), Gravity.CENTER)); contentDescription = "Pause"; press(this, look.raised, 20f) { nudge(60); Go.send(this@RunPage, "pause") } }, 60f); "plan" -> if (t.seg < t.segs.size) low(btn("Next", 76f, 34f * k, look.raised, look.ink, "Go on to the next part", 15f) { nudge(60); Go.send(this, "next") }, 76f, 40f * k); "km" -> low(btn("Lap", 72f, 40f, look.raised, look.ink, "Mark a lap", 15f) { Go.send(this, "lap"); android.widget.Toast.makeText(this, "Lap ${t.laps.size + 1}", android.widget.Toast.LENGTH_SHORT).show() }, 72f) }
    }
    private fun bars() = object : android.graphics.drawable.Drawable() { val p = android.graphics.Paint(1).apply { color = look.ink }; override fun draw(c: android.graphics.Canvas) { val b = bounds; val q = b.width() * .32f; c.drawRoundRect(b.left.toFloat(), b.top.toFloat(), b.left + q, b.bottom.toFloat(), q / 3, q / 3, p); c.drawRoundRect(b.right - q, b.top.toFloat(), b.right.toFloat(), b.bottom.toFloat(), q / 3, q / 3, p) }; override fun setAlpha(a: Int) {}; override fun setColorFilter(f: android.graphics.ColorFilter?) {}; @Deprecated("") override fun getOpacity() = android.graphics.PixelFormat.TRANSLUCENT }
    private fun move(n: Int): Boolean {
        val f = face ?: return false; val t = Go.tally ?: return false; if (t.paused || dim) return false; val l = f.pages(t); val i = (l.indexOf(where) + n).coerceIn(0, l.size - 1); if (l[i] == where) return true
        where = l[i]; getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK)); live(); return true
    }
    /** The bezel, or the edge of the watch. */
    override fun onGenericMotionEvent(e: MotionEvent): Boolean {
        if (at == "live" && e.action == MotionEvent.ACTION_SCROLL && e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) { val now = System.currentTimeMillis(); if (now - turned > 600) spin = 0f; turned = now; spin -= e.getAxisValue(MotionEvent.AXIS_SCROLL); if (abs(spin) >= .9f) { val n = if (spin > 0) 1 else -1; spin = 0f; move(n) }; return true }
        return super.onGenericMotionEvent(e)
    }
    private val swipe by lazy { GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() { override fun onFling(a: MotionEvent?, b: MotionEvent, x: Float, y: Float): Boolean = abs(y) > abs(x) * 1.3f && abs(y) > 200 * d && move(if (y < 0) 1 else -1) }) }
    override fun dispatchTouchEvent(e: MotionEvent): Boolean { if (at == "live") swipe.onTouchEvent(e); return super.dispatchTouchEvent(e) }

    private fun sum() {
        val now = looking == Go.id && Go.tally != null; val t = (if (now) Go.tally else Kept.open(this, looking, glimpse.top)) ?: run { at = "pick"; return show() }; val s = t.sort; val iw = w * .86f; val x = Kept.list(this).firstOrNull { it.optString("id") == looking }
        val all = col(text(s.title, 16f, look.accent, true), text(if (s.far) "${far(t.dist)} km" else clock(t.secs()), 34f, look.ink, true).top(2f))
        t.verdict()?.let { (a, b) -> all.addView(col(snug(a, 18f, iw - 30, 1, look.ink, true), text(b, 14f, look.mut, lines = 7).top(4f)).apply { background = android.graphics.drawable.GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d }; setPadding(px(14f), px(12f), px(14f), px(13f)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(12f) } }) }
        val resting = now && Go.is_ == "rest"; fun calm() { if (now && Go.is_ == "rest" || t.rec.size > 3) { val a = t.rec.firstOrNull()?.second ?: t.hr; val b = t.rec.lastOrNull(); all.addView(col(text(if (now && Go.is_ == "rest") "Catch your breath" else "Heart rate recovery", 14f, look.mut), text(if (b == null) "Measuring" else "${b.second} bpm", 24f, look.ink, true).top(5f), text(if (b == null) "Stand still if you can" else "Down ${maxOf(0, a - b.second)} after ${clock(b.first.toDouble())}", 14f, look.mut).top(2f), if (now && Go.is_ == "rest") btn("Skip this", 110f, 44f, look.raised, look.ink) { Go.send(this, "skip") }.top(9f) else null).apply { background = android.graphics.drawable.GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d }; setPadding(px(12f), px(14f), px(12f), px(14f)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(14f) } }) } }
        val fresh = now || (x?.optLong("start") ?: 0) > System.currentTimeMillis() - 86_400_000L
        val said = felt[looking] ?: x?.optInt("felt") ?: 0; if (fresh || said > 0) all.addView(line(null, if (said > 0) EFFORT[said - 1] else "How hard was it?", if (said > 0) "How hard it was. Press to change" else "Goes in your log", if (said > 0) look.surface else look.fill, if (said > 0) look.ink else look.onFill) { at = "felt"; show() }.apply { if (said > 0) addView(pic(art.effort(34f, 22f, said, look.accent, look.track))) })
        if (resting) calm()
        val f = mutableListOf<Pair<String, String>>(); if (s.far) { f += clock(t.secs()) to "time"; f += pace(t.mean, s.wheels) to if (s.wheels) "km/h" else "a kilometre" }; if (t.hrAvg > 0) { f += "${t.hrAvg}" to "average bpm"; f += "${t.hrTop}" to "highest bpm" }; if (t.kcal >= 1) f += "${t.kcal.roundToInt()}" to "kcal"; if (s.out) f += "${t.up.roundToInt()} m" to "climbed"; if (t.cadAvg > 0) { f += "${t.cadAvg}" to "steps a minute"; f += String.format(Locale.UK, "%,d", t.steps) to "steps" }; if (t.vo2 > 0) f += t.vo2.trim() to "VO2 max"; t.mean("ct")?.let { f += "${it.roundToInt()} ms" to "on the ground" }; t.mean("vo")?.let { f += "${it.trim()} cm" to "bounce" }
        if (t.paceAll >= 60) f += "${(t.paceOk / t.paceAll * 100).roundToInt()}%" to "on pace"
        f.chunked(2).forEach { r -> all.addView(row(r.map { (v, n) -> col(text(v, 21f, look.ink, true, 1), text(n, 13f, look.mut, lines = 1).top(1f)) }, even = true).apply { layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(11f) } }) }
        if (!resting) calm()
        val judged = t.segs.indices.filter { t.segs[it].hard && it < t.parts.size }; if (judged.isNotEmpty() && t.sort.far) { all.addView(name("The hard parts")); judged.forEachIndexed { i, n -> val (a, m) = t.parts[n]; val y = t.went(n); val dist = m >= 50
            all.addView(LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(text("${i + 1}", 14f, look.mut), LinearLayout.LayoutParams(px(22f), -2)); addView(text(if (dist) "${clock(a / m * 1000)} /km" else clock(a), 16f, look.ink, true, 1).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(6f) }); if (y != null) addView(text(when (y) { 1 -> "quick"; -1 -> "slow"; else -> "on pace" }, 13f, when (y) { 1 -> 0xFFF08A5B.toInt(); -1 -> 0xFF5FA2F0.toInt(); else -> 0xFF3CC48F.toInt() }, true, 1)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(7f); leftMargin = px(10f); rightMargin = px(16f) } }) } }
        if (t.route.size > 5) all.addView(RunFace(this).apply { this.t = t; accent = look.accent; page = "small"; contentDescription = "The way you went"; layoutParams = LinearLayout.LayoutParams(-1, px(iw * .62f)).apply { topMargin = px(14f) } })
        if (t.top > 0 && t.zones.sum() > 30) { all.addView(text("Heart rate zones", 15f, look.mut).top(16f)); val most = t.zones.max(); for (i in 4 downTo 0) all.addView(LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(text(ZONES[i], 13f, look.ink, lines = 1).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f)); addView(pic(art.bar(iw * .3f, 8f, ZONE[i], look.track, (t.zones[i] / most).toFloat()))); addView(text(clock(t.zones[i]), 13f, look.mut, lines = 1).apply { gravity = Gravity.END }, LinearLayout.LayoutParams(px(46f), -2)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(7f) } }) }
        if (t.splits.size > 0) { all.addView(text("Each kilometre", 15f, look.mut).top(16f)); val best = t.splits.minOf { it.secs }; t.splits.forEachIndexed { i, q -> all.addView(LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(text("${i + 1}", 15f, look.mut), LinearLayout.LayoutParams(px(28f), -2)); addView(text(if (s.wheels) String.format(Locale.UK, "%.1f km/h", 3600 / q.secs) else clock(q.secs), 17f, if (q.secs == best && t.splits.size > 1) look.accent else look.ink, true).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = px(8f) }); if (q.hr > 0) addView(text("${q.hr} bpm", 14f, look.mut)); layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(6f) } }) } }
        if (t.laps.isNotEmpty()) { all.addView(text("Laps", 15f, look.mut).top(16f)); t.laps.forEachIndexed { i, (a, m) -> all.addView(full(text("${i + 1}   ${clock(a)}${if (m > 0) "   ${far(m)} km" else ""}", 15f)).top(4f)) } }
        all.addView(text(if (x?.optBoolean("sent") == true) "On your phone" else "Kept on your watch. It goes to your phone when it is near.", 13f, look.mut, lines = 4).top(16f))
        all.addView(btn("Done", 110f, 48f, look.fill, look.onFill) { if (Go.is_ == "rest") Go.send(this, "skip"); if (Go.is_ == "done") { Go.is_ = ""; Go.tally = null }; at = "pick"; show(true) }.top(12f))
        all.addView(btn("Delete", 110f, 44f, Color.BLACK, look.mut) { sure() }.top(4f)); roll(all, drawn.startsWith("sum") && keep > 0)
    }
    private fun rate() { clear(); scroll = list(page, hardness() { v -> felt[looking] = v; Kept.felt(this, looking, v); feel(60); at = "sum"; drawn = ""; show(true) }) }
    private fun sure() { clear(); page.addView(col(snug("Delete this one?", 18f, w * .52f, 1, look.ink, true), snug(if (Kept.list(this).firstOrNull { it.optString("id") == looking }?.optBoolean("sent") == true) "It stays on your phone." else "It is not on your phone yet.", 14f, w * .72f, 1, look.mut, false).top(5f), btn("Delete", 120f, 48f * k, look.fill, look.onFill) { if (Go.id == looking) { if (Go.is_ == "rest") Go.send(this, "skip"); Go.is_ = ""; Go.tally = null }; Kept.drop(this, looking); at = "pick"; show(true) }.top(12f), btn("Keep it", 120f, 44f, look.raised, look.ink) { show(true) }.top(6f)), FrameLayout.LayoutParams((w * .8f * d).toInt(), -2, Gravity.CENTER)) }
    @Deprecated("The watch’s back button.") override fun onBackPressed() { if (at == "goal") { at = "ready"; show(true) } else if (at in listOf("own", "race")) { at = "goal"; show(true) } else if (at in listOf("coached", "ahead", "others", "set")) { at = "pick"; show(true) } else if (at == "look") { at = from; show(true) } else if (at == "talk") { at = if (seen != null) "look" else "pick"; show(true) } else if (at == "felt") { at = "sum"; show(true) } else if (at == "sum" && Go.is_ != "rest") { if (Go.is_ == "done") { Go.is_ = ""; Go.tally = null }; at = "pick"; show(true) } else if (at == "ready") { Go.send(this, "quit"); at = "pick"; Go.is_ = ""; show(true) } else @Suppress("DEPRECATION") super.onBackPressed() }
}
