package app.ledger.fitness.watch

import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.wear.ambient.AmbientLifecycleObserver
import app.ledger.fitness.Look
import app.ledger.fitness.mins
import app.ledger.fitness.whole
import kotlin.math.ceil
import kotlin.math.roundToInt
import org.json.JSONObject

/** A gym session from start to finish on the watch: which one, each set, the rests, and how it went. The phone can stay in the locker. */
class GymPage : Kit() {
    override val steps = true
    private lateinit var page: FrameLayout
    private val main = Handler(Looper.getMainLooper())
    /** pick, look, set, edit, list, add, sure, or sum. A rest takes the place of `set` while it lasts. */
    var at = "pick"; private set
    private var chosen: JSONObject? = null
    private var over: Session? = null; private var ended = 0L
    private var ring: ImageView? = null; private var num: TextView? = null
    private var dim = false; private var pressed = 0L
    /** When a timed set is up, while one is being held. */
    private var hold = 0L

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page); look = Look(false, Hold.glimpse(this).accent)
        if (packageManager.hasSystemFeature(PackageManager.FEATURE_WATCH)) lifecycle.addObserver(AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
            override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) { dim = true; show() }
            override fun onUpdateAmbient() { if (Rest.left(this@GymPage) != null) count() else show() }
            override fun onExitAmbient() { dim = false; show() }
        }))
        if (Lift.on(this)) at = "set" else if (b == null) intent?.getStringExtra("id")?.let { id -> sessions().firstOrNull { it.optString("id") == id } }?.let { chosen = it; at = "look" }
    }
    private val rested: () -> Unit = { runOnUiThread { if (at == "set") show() } }
    private val tick = object : Runnable { override fun run() { count() } }
    override fun onStart() { super.onStart(); Rest.over = rested; if (Lift.on(this) && at in listOf("pick", "look")) at = "set"; show() }
    override fun onStop() { super.onStop(); if (Rest.over === rested) Rest.over = null; main.removeCallbacks(tick) }
    private fun sessions() = Hold.glimpse(this).gym.filter { !Lift.did(this, it) }
    private fun step(x: String) { at = x; show() }

    private fun show() {
        turn = null; ring = null; num = null; page.removeAllViews(); main.removeCallbacks(tick); val s = Lift.get(this)
        if (s == null && at !in listOf("look", "sum", "felt")) return pick(); if (at == "hold") window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); if (dim) return quiet(s)
        when (at) { "look" -> look(); "sum" -> sum(); "felt" -> felt(); "list" -> all(s!!); "add" -> more(s!!); "edit" -> edit(s!!); "hold" -> held(s!!); "sure" -> sure(s!!); else -> if (s!!.moves.isEmpty()) more(s) else if (Rest.left(this) != null) rest(s) else if (s.done) finished(s) else set(s) }
    }

    private fun pick() {
        at = "pick"; val g = Hold.glimpse(this); val l = sessions(); val live = g.live?.takeIf { !it.done }; val all = col(title("Workout")); var first = true
        live?.let { x -> first = false; all.addView(line(R.drawable.ic_phone, x.title.ifEmpty { "Workout" }, "Going on now on your phone", look.fill, look.onFill) { startActivity(android.content.Intent(this, LivePage::class.java)) }) }
        for (x in l) { val n = x.optJSONArray("items")?.length() ?: 0; val top = first && x.has("plan"); first = false; all.addView(line(if (x.has("plan")) R.drawable.ic_plan else R.drawable.ic_train, x.optString("name").ifEmpty { "Workout" }, "${x.optString("sub").ifEmpty { "Ready to go" }}, $n ${if (n == 1) "exercise" else "exercises"}", if (top) look.fill else look.surface, if (top) look.onFill else look.ink) { chosen = x; step("look") }) }
        all.addView(line(R.drawable.ic_add, "Empty workout", "Add exercises as you go") { begin(null) })
        if (l.isEmpty()) all.addView(note(if (g.empty) "Open Ledger on your phone once and your plan and routines appear here." else "Your plan and routines appear here once Ledger on your phone is up to date."))
        list(page, all)
    }
    private fun look() {
        val g = chosen ?: return pick(); val s = Session(JSONObject(g.toString())); list(page, col(title(s.name), note(g.optString("sub")), btn("Start", w * .56f, 54f, look.fill, look.onFill, "Start ${s.name}", 20f) { begin(g) }.top(10f), btn("Already done", w * .56f, 44f, look.raised, look.ink, "Log all of it as done") { val x = Lift.whole(this, g); if (x != null) { over = x; ended = System.currentTimeMillis(); feel(120); step("sum") } }.top(7f), text("${s.moves.size} exercises, ${s.all} sets", 14f, look.mut).top(14f), *s.moves.map { row(it, null) }.toTypedArray()))
    }
    private fun row(m: Move, press: (() -> Unit)?): View { val x = m.plan.firstOrNull { !it.warm } ?: m.now; val n = m.plan.count { !it.warm }; val v = line(if (m.left == 0 && m.did.isNotEmpty()) R.drawable.ic_done else null, m.name, if (m.did.isNotEmpty()) "${m.did.size} of ${maxOf(m.plan.size, m.did.size)} sets done" else "$n ${if (n == 1) "set" else "sets"}, ${m.say(x)}", tint = app.ledger.fitness.Glimpse.GREEN) { press?.invoke() }; if (press == null) { v.setOnClickListener(null); v.isClickable = false }; return v }

    private var waiting: JSONObject? = null; private var asked = false
    /** Heart rate is recorded alongside, if it is allowed. The session does not wait for it. */
    private fun begin(g: JSONObject?) {
        val want = Go.wants(this, Sort.GYM); if (want.isNotEmpty() && !asked) { asked = true; waiting = g ?: JSONObject(); return requestPermissions(want.toTypedArray(), 4) }
        Rest.stop(this); Lift.start(this, g); Go.beside(this); feel(120); step(if (g == null) "add" else "set")
    }
    @Deprecated("Still how it is asked.") override fun onRequestPermissionsResult(n: Int, p: Array<String>, r: IntArray) { @Suppress("DEPRECATION") super.onRequestPermissionsResult(n, p, r); val g = waiting ?: return; waiting = null; begin(g.takeIf { it.has("items") }) }

    private fun set(s: Session) {
        val m = s.move ?: return more(s); val x = m.now; val of = m.plan.size; val warm = m.plan.count { it.warm }; val ring = art.ring(w - 6, 9f, look.accent, look.track, s.part); page.addView(pic(ring), FrameLayout.LayoutParams(-1, -1))
        val place = if (x.warm) "Warm-up set" else "Set ${m.did.count { !it.warm } + 1} of ${maxOf(of - warm, m.did.count { !it.warm } + 1)}"
        fun box(big: String, small: String, wide: Float, say: String) = col(text(big, 25f, look.ink, true, 1), text(small, 12f, look.mut, lines = 1)).apply { gravity = android.view.Gravity.CENTER; contentDescription = "$say. Press to change"; press(this, look.surface, 16f) { step("edit") }; layoutParams = LinearLayout.LayoutParams(px(wide), px(50f)) }
        val load = if (x.w > 0 || !m.timed && x.far == 0.0) box(if (x.w > 0) kilos(x.w) else "–", if (m.each) "kg each" else "kg", w * .32f, if (x.w > 0) "${kilos(x.w)} kilos" else "No weight") else null
        val much = if (x.far > 0) box(if (x.far < 1) "${(x.far * 1000).roundToInt()}" else kilos(x.far), if (x.far < 1) "metres" else "km", w * .32f, "Distance") else if (m.timed) box(if (x.t < 60) "${x.t}" else spell(x.t).removeSuffix(" min"), if (x.t < 60 || x.t % 60 != 0) "seconds".takeIf { x.t < 60 } ?: "minutes" else if (x.t == 60) "minute" else "minutes", w * .32f, spell(x.t)) else box("${x.r}", if (x.r == 1) "rep" else "reps", w * .32f, "${x.r} reps")
        centre(page, .8f, text(place, 14f, look.accent, true, 1), snug(m.name, 19f, w * .72f, 2).top(2f), row(listOfNotNull(load, much), 8f).top(6f), if (m.timed && x.t in 5..3600) row(listOf(btn("Start", w * .33f, 50f, look.fill, look.onFill, "Time it for ${spell(x.t)}", 17f) { hold = android.os.SystemClock.elapsedRealtime() + x.t * 1000L; feel(120); step("hold") }, btn("Done", w * .33f, 50f, look.raised, look.ink, "$place done", 17f) { done(s) }), 8f).top(7f) else btn("Set done", w * .56f, 50f, look.fill, look.onFill, "$place done", 18f) { done(s) }.top(7f), spot(R.drawable.ic_list, "All exercises, and finish", 38f) { step("list") }.top(5f))
        // The bezel goes from one exercise to the next.
        turn = { n -> val i = (s.at + n).coerceIn(0, s.moves.size - 1); if (i != s.at) { s.at = i; Lift.keep(this, s); feel(); show() } }
    }
    /** Counts a timed set down with the screen on, then marks it done. */
    private fun held(s: Session) {
        val m = s.move ?: return step("set"); ring = ImageView(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }; page.addView(ring, FrameLayout.LayoutParams(-1, -1)); num = text("0:00", 50f, look.ink, true, 1)
        centre(page, .78f, text("Hold", 15f, look.accent, true), num, snug(m.name, 16f, w * .72f, 1).top(1f), btn("Stop here", w * .5f, 46f, look.raised, look.ink, "Stop and keep the time so far", 16f) { val so = m.now.t - ((hold - android.os.SystemClock.elapsedRealtime()) / 1000).toInt(); if (so < 3) step("set") else { m.change(m.now.let { Put(it.w, it.r, so, it.far, it.warm) }); at = "set"; done(s) } }.top(9f)); count()
    }
    private fun done(s: Session) {
        val now = android.os.SystemClock.elapsedRealtime(); if (now - pressed < 900) return; pressed = now; feel(70); val secs = s.add(); Lift.keep(this, s); if (secs > 0) Rest.start(this, secs, title = s.move?.name.orEmpty()); show()
    }
    private fun rest(s: Session) {
        ring = ImageView(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }; page.addView(ring, FrameLayout.LayoutParams(-1, -1)); num = text("0:00", 46f, look.ink, true, 1); val m = s.next; val x = m?.now
        centre(page, .78f, text("Rest", 15f, look.accent, true), num, m?.let { snug(it.name, 16f, w * .74f, 1).top(1f) }, if (m == null || x == null) null else snug("Set ${m.did.size + 1}, ${m.say(x)}", 13f, w * .72f, 1, look.mut, false).top(1f),
            row(listOf(btn("+30 s", w * .33f, 46f, look.raised, look.ink, "Rest for 30 seconds more", 16f) { Rest.add(this, 30); count() }, btn("Skip", w * .33f, 46f, look.fill, look.onFill, "Skip the rest", 16f) { Rest.stop(this); show() }), 8f).top(8f), spot(R.drawable.ic_list, "All exercises, and finish", 36f) { step("list") }.top(5f))
        turn = { n -> Rest.add(this, n * 5); feel(); if (Rest.left(this) == null) show() else count() }; count()
    }
    private fun count() {
        main.removeCallbacks(tick)
        if (at == "hold") { val s = Lift.get(this); val m = s?.move ?: return step("set"); val ms = hold - android.os.SystemClock.elapsedRealtime(); if (ms <= 0) { Going.buzz(this, longArrayOf(0, 350, 150, 350)); at = "set"; return done(s) }; val n = ceil(ms / 1000.0).toInt(); num?.text = "${n / 60}:${"%02d".format(n % 60)}"; ring?.setImageBitmap(art.ring(w - 6, 9f, look.accent, look.track, ms / (m.now.t * 1000f))); main.postDelayed(tick, (ms - (n - 1) * 1000L).coerceIn(20, 1000)); return }
        if (at != "set") return; val (s, all) = Rest.left(this) ?: return show(); if (num == null) return show(); val n = ceil(s).toInt(); num?.text = if (dim) "${ceil(n / 60.0).toInt()} min" else "${n / 60}:${"%02d".format(n % 60)}"
        ring?.setImageBitmap(art.ring(w - 6, 9f, look.accent, look.track, (s / all).toFloat())); if (!dim) main.postDelayed(tick, ((s - (n - 1)) * 1000).toLong().coerceIn(20, 1000))
    }
    /** With the screen resting there is only what is wanted at a glance. */
    private fun quiet(s: Session?) { val m = s?.next; if (Rest.left(this) != null && at == "set") num = text("", 40f, look.mut, false, 1); centre(page, .7f, num, text(m?.name ?: "Workout", 18f, look.mut, lines = 2), m?.let { text(it.say(it.now), 15f, look.mut).top(3f) }); if (num != null) count() }

    private fun edit(s: Session) {
        val m = s.move ?: return step("set"); val wide = w * .8f; fun put(x: Put) { m.change(x); Lift.keep(this, s) }
        val load = if (m.now.w > 0 || !m.timed && m.now.far == 0.0) dial(28f, wide, "weight", { m.now.let { if (it.w > 0) "${kilos(it.w)} kg" else "No kg" } }) { n -> val x = m.now; val v = if (n > 0) Math.floor(x.w / m.step + 1e-6) * m.step + m.step else Math.ceil(x.w / m.step - 1e-6) * m.step - m.step; put(Put(v.coerceIn(0.0, 600.0), x.r, x.t, x.far, x.warm)) } else null
        val byLoad = turn; val far = m.now.far > 0; val much = dial(28f, wide, if (far) "distance" else if (m.timed) "time" else "reps", { m.now.let { if (far) (if (it.far < 1) "${(it.far * 1000).roundToInt()} m" else "${kilos(it.far)} km") else if (m.timed) spell(it.t) else if (it.r == 1) "1 rep" else "${it.r} reps" } }) { n -> val x = m.now; put(if (far) Put(x.w, x.r, x.t, (x.far + n * if (x.far < 1) .05 else .25).coerceIn(.05, 100.0), x.warm) else if (m.timed) Put(x.w, x.r, (x.t + n * 5).coerceIn(5, 7200), x.far, x.warm) else Put(x.w, (x.r + n).coerceIn(1, 200), x.t, x.far, x.warm)) }
        val byMuch = turn; turn = byLoad ?: byMuch; val marks = listOfNotNull(load, much); 
        fun shade(on: View?) { for (v in marks) v.background = if (v === on && marks.size > 1) android.graphics.drawable.GradientDrawable().apply { setColor(look.surface); cornerRadius = 26 * d } else null }
        shade(load ?: much)
        load?.setOnClickListener { turn = byLoad; shade(load) }; much.setOnClickListener { turn = byMuch; shade(much) }
        centre(page, .84f, snug(m.name, 14f, w * .62f, 1, look.mut, false), load?.top(6f), much.top(8f), if (marks.size > 1) text("Tap one, then turn the bezel", 12f, look.mut).top(6f) else null, btn("OK", w * .4f, 46f, look.fill, look.onFill, "Use this", 18f) { step("set") }.top(8f))
    }
    private fun all(s: Session) {
        val all = col(title(s.name.ifEmpty { "Workout" }), note("${s.moves.sumOf { it.did.size }} of ${s.all} sets, ${mins(((System.currentTimeMillis() - s.start) / 60_000).toInt().coerceAtLeast(1))}"))
        s.moves.forEachIndexed { i, m -> all.addView(row(m) { s.at = i; if (m.left == 0) m.plan += m.now; Lift.keep(this, s); Rest.stop(this); step("set") }.apply { if (i == s.at) (background as? android.graphics.drawable.RippleDrawable)?.let { press(this, look.raised, 26f) { Rest.stop(this@GymPage); if (m.left == 0) m.plan += m.now; Lift.keep(this@GymPage, s); step("set") } } }) }
        all.addView(line(R.drawable.ic_add, "Add an exercise") { step("add") }); if (s.move != null) { all.addView(line(R.drawable.ic_add, "One more set", s.move!!.name) { val m = s.move!!; m.plan += m.plan.lastOrNull() ?: m.now; Lift.keep(this, s); Rest.stop(this); step("set") }); if (s.move!!.did.isNotEmpty()) all.addView(line(R.drawable.ic_undo, "Undo the last set", s.move!!.name) { s.undo(); Lift.keep(this, s); Rest.stop(this); step("set") }) }
        all.addView(btn("Finish workout", w * .7f, 52f, look.fill, look.onFill) { if (s.moves.any { it.did.isNotEmpty() }) close() else step("sure") }.top(14f)); all.addView(btn("Discard", 110f, 44f, Color.BLACK, look.mut, "Throw this workout away") { step("sure") }.top(4f)); list(page, all)
    }
    private fun more(s: Session) {
        val l = Hold.glimpse(this).lifts.filter { x -> s.moves.none { it.id == x.optString("x") } }; val all = col(title("Add an exercise"), note(if (l.isEmpty()) "The exercises you do most appear here once you have logged some on your phone." else "The ones you do most, with what you last did."))
        l.forEach { x -> val m = Move(JSONObject(x.toString())); all.addView(line(null, m.name, m.say(m.now)) { s.bring(x); Lift.keep(this, s); step("set") }) }
        if (s.moves.isEmpty()) all.addView(btn("Discard", 110f, 44f, Color.BLACK, look.mut, "Throw this workout away") { Lift.end(this, false); step("pick") }.top(8f)); list(page, all)
    }
    private fun sure(s: Session) { val n = s.moves.sumOf { it.did.size }; centre(page, .76f, text("Discard it?", 20f, look.ink, true), text(if (n == 0) "No sets are done yet." else if (n == 1) "1 set will be lost." else "$n sets will be lost.", 15f, look.mut).top(4f), btn("Keep going", w * .56f, 48f, look.fill, look.onFill) { step("set") }.top(12f), btn("Discard", w * .5f, 46f, look.raised, look.ink) { Lift.end(this, false); step("pick") }.top(7f)) }
    private fun finished(s: Session) = centre(page, .78f, icon(R.drawable.ic_done, look.accent), text("All sets done", 21f, look.ink, true).top(4f), text("${s.sets} sets, ${mins(((System.currentTimeMillis() - s.start) / 60_000).toInt().coerceAtLeast(1))}", 15f, look.mut).top(2f), btn("Finish", w * .5f, 52f, look.fill, look.onFill, "Finish and save", 19f) { close() }.top(11f), btn("Do more", w * .44f, 44f, look.raised, look.ink) { step("list") }.top(7f))
    private fun close() { ended = System.currentTimeMillis(); over = Lift.end(this, true); feel(200); step(if (over == null) "sum" else "felt") }
    private fun felt() { val s = over ?: return pick(); list(page, hardness { v -> hard = v; feel(60); Hold.tap(this, app.ledger.fitness.Taps.felt(s.id, v, date = java.time.Instant.ofEpochMilli(s.start).atZone(java.time.ZoneId.systemDefault()).toLocalDate())); step("sum") }.apply { addView(btn("Skip", 110f, 44f, Color.BLACK, look.mut) { step("sum") }.top(6f)) }) }
    private var hard = 0
    private fun sum() {
        val s = over ?: return pick(); val t = s.lifted; val g = Hold.glimpse(this)
        centre(page, .8f, icon(R.drawable.ic_done, look.accent), text(mins(((ended - s.start) / 60_000).toInt().coerceAtLeast(1)), 28f, look.ink, true).top(2f), text(listOfNotNull("${s.sets} ${if (s.sets == 1) "set" else "sets"}", if (t > 0) "${t.whole()} kg lifted" else null, if (hard > 0) app.ledger.fitness.EFFORT[hard - 1].lowercase() else null).joinToString(", "), 15f, look.ink).top(2f), snug("Goes to your phone by itself", 13f, w * .76f, 1, look.mut, false).top(4f),
            btn("+ ${g.glass} ml water", w * .62f, 44f, look.raised, look.ink, "Add ${g.glass} millilitres of water", 15f) { Hold.tap(this, app.ledger.fitness.Taps.water(g.glass)); finish() }.top(9f), btn("Done", w * .5f, 48f, look.fill, look.onFill, size = 18f) { finish() }.top(7f))
    }
    @Deprecated("The watch’s back button.") override fun onBackPressed() { if (at in listOf("list", "edit", "add", "sure", "hold") && Lift.get(this)?.moves?.isNotEmpty() == true) step("set") else if (at == "look") step("pick") else if (at == "felt") step("sum") else @Suppress("DEPRECATION") super.onBackPressed() }
}
