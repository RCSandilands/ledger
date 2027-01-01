package app.ledger.fitness.watch

import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.ScrollView
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import app.ledger.fitness.Post
import app.ledger.fitness.Taps
import java.io.File
import java.util.concurrent.TimeUnit
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A made-up run round a lake: 5.4 km at a steady 3 m/s, with a stop of a minute after two kilometres. */
fun lines(secs: Int = 1800, from: Long = 1_790_000_000_000, over: Boolean = true, fast: Double = 3.0): List<String> {
    val l = mutableListOf("s $from"); var d = 0.0; var gone = 0; val stop = (2000 / fast).toInt(); var s = 0
    while (s < secs) { if (gone == stop) { l += "p ${from + (s + (l.count { it.startsWith("p") }) * 60) * 1000L}"; l += "r ${from + (s + 60) * 1000L}" }
        val t = from + (s + if (gone >= stop) 60 else 0) * 1000L; gone++; d += fast * (1 + .12 * sin(s / 200.0)); val a = d / 420
        l += "h $t ${(128 + s / 40 + 9 * sin(s / 90.0)).toInt()}"; l += "d $t ${"%.1f".format(d)}"
        l += "g $t ${"%.6f".format(51.5 + .0052 * sin(a) + .0012 * sin(a * 3))} ${"%.6f".format(-.1 + .0085 * cos(a) + .0011 * cos(2.5 * a))} ${"%.1f".format(30 + 9 * sin(a * 2))} 5"
        if (s % 3 == 0) l += "c $t ${164 + s % 7}"; if (s % 10 == 0) { l += "k $t ${"%.1f".format(s * .19)}"; l += "n $t ${(s * 2.77).toInt()}"; l += "u $t ${s / 40}"; l += "w $t ${s / 45}"; l += "e $t ${"%.1f".format(30 + 9 * sin(a * 2))}" }
        if (s % 5 == 0) l += "f $t ${248 + s % 9} ${"%.2f".format(8.4 + .1 * (s % 4))} 8.10 1.080"; s++ }
    if (over) { val e = from + (secs + 60) * 1000L; l += "o $e 44.6"; l += "x $e"; for (i in 0..60) l += "y ${e + i * 2000} ${(158 - 42 * (1 - Math.exp(-i / 22.0))).toInt()}" }
    return l
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w226dp-h226dp-round-watch-340dpi")
class RunTest {
    private val c get() = ApplicationProvider.getApplicationContext<android.app.Application>()
    private val to = System.getProperty("shots")?.let { File(it).apply { mkdirs() } }
    private val segs = """[{"k":"W","s":300},{"k":"F","s":170,"m":800},{"k":"E","s":90},{"k":"F","s":170,"m":800},{"k":"E","s":300}]"""
    private fun plan() = JSONObject().put("name", "4 x 800 m").put("sort", "run").put("segs", JSONArray(segs))
    private val paces = """[{"n":"Easy","q":330,"s":370},{"n":"Steady","q":280,"s":296},{"n":"Fast","q":255,"s":266}]"""
    private fun glance(plan: Boolean = false, next: JSONArray? = null) = Hold.said(c, Post.pack(JSONObject(whole()).apply { getJSONObject("now").put("run", JSONObject().put("top", 186).put("paces", JSONArray(paces)).put("times", JSONArray("[[5,1330],[10,2765],[21.1,6100],[42.2,12700]]")).apply { if (plan) put("plan", plan()); if (next != null) put("next", next) }) }.toString(), Taps(null)))
    private fun ahead(vararg days: Int) = JSONArray().apply { days.forEachIndexed { i, n -> put(JSONObject().put("date", java.time.LocalDate.now().plusDays(n.toLong()).toString()).put("pid", "p1").put("w", 2).put("d", i).put("sort", "run").put("name", listOf("Three-minute repeats", "Easy run", "Long run")[i % 3]).put("why", "Builds the top end, which makes your race pace feel easier.").put("segs", Coached.segs(Coached.ALL.first { it.id == listOf("two", "easy45", "tempo")[i % 3] }, Hold.glimpse(c).paces))) } }
    @After fun clean() { Go.is_ = ""; Go.tally = null; Go.said = null; Go.aim = null; Go.plan = null; Go.why = ""; Go.beat = 0; Go.other = false; Go.id = "" }
    /** Feeds a run that keeps whatever speeds it is given, in m/s for each part of the plan, with the heart to go with it. */
    private fun go(t: Tally, secs: Int, hr: (Int) -> Int = { 140 }, v: (Int) -> Double): List<Pair<Int, Cue>> { val from = 1_790_000_000_000; val out = ArrayList<Pair<Int, Cue>>(); var d = 0.0; t.add("s $from"); for (i in 1..secs) { val at = from + i * 1000L; d += v(t.seg); out += (t.add("d $at ${"%.1f".format(d)}") + t.add("h $at ${hr(i)}") + t.add("c $at 168") + t.tick(at)).map { i to it } }; return out }
    @Test fun coached() {
        glance(); val g = Hold.glimpse(c); assertEquals(12, Coached.ALL.size); for (x in Coached.ALL) { val l = Seg.list(Coached.segs(x, g.paces)); assertTrue(x.id, l.sumOf { it.s } in 1500..3600 && l.first().k != "F"); assertTrue(x.id, Coached.lines(l).size in 1..11); assertTrue(Seg.list(Coached.segs(x, emptyList())).all { it.pace == null }) }
        val s = Seg.list(Coached.segs(Coached.ALL.first { it.id == "two" }, g.paces)); assertEquals(listOf("8 min easy", "6 times: 2 min fast, 2 min easy", "5 min easy").map { it.replaceFirstChar { a -> a.uppercase() } }, Coached.lines(s)); assertEquals("37 minutes, 6 hard parts", Coached.sub(Coached.plan(Coached.ALL.first { it.id == "two" }, g)))
        val t = Tally(Sort.RUN, 186, null, s, 1); val l = go(t, 2230) { i -> if (s.getOrNull(i)?.k == "F") (if (i == 3) 4.4 else 3.84) else 2.85 }; val say = l.map { it.second }
        println(l.joinToString("\n") { "${it.first} ${it.second.k}: ${it.second.say} | ${it.second.see}" })
        assertEquals("Fast, 2 minutes. Number 1 of 6. Aim for 4 20 a kilometre.", say.first { it.k == "part" }.say); assertEquals("Fast 1 of 6, 2 minutes at 4:15 to 4:26", say.first { it.k == "part" }.see); assertTrue(say.any { "Last one." in it.say }); assertTrue(say.any { "hold back on the next one" in it.say }); assertEquals(5 to 6, t.hits); assertEquals("Good work", t.verdict()!!.first)
        assertTrue("told before every change", say.count { it.k == "soon" } == 13); assertEquals("three ticks each", 39, say.count { it.k == "tick" }); assertEquals(1, say.count { it.k == "half" }); assertEquals("That is the whole session. 5 of 6 on pace. Walk for a few minutes before you stop.", say.last { it.k == "done" }.say); assertTrue("no tips unless asked", say.none { it.k == "tip" })
        // Quiet says only what it has to, and full adds tips, but never on a hard part.
        val q = go(Tally(Sort.RUN, 186, null, s, 0), 2230) { i -> if (s.getOrNull(i)?.k == "F") 3.84 else 2.85 }.map { it.second.k }.toSet(); assertEquals(setOf("km", "part", "done"), q)
        val e = Seg.list(JSONArray("""[{"k":"E","s":5400,"p":[330,370]}]""")); val u = Tally(Sort.RUN, 186, null, e, 2); val m = go(u, 5405, { if (it in 1500..1800) 165 else 132 }) { 2.85 }; assertTrue(m.count { it.second.k == "tip" } in 8..18); assertEquals("a drink every half hour, but not at the finish", 2, m.count { it.second.k == "fuel" }); assertTrue(m.filter { it.second.see == "Ease off. This one is easy" }.let { it.size in 1..2 && it.first().first in 1520..1560 }); assertEquals("Nicely easy", u.verdict()!!.first)
        m.zipWithNext().forEach { (a, b) -> if (b.second.k == "tip") assertTrue("talks over itself at ${b.first}", b.first - a.first >= 20) }
    }
    @Test fun races() {
        val t = Tally(Sort.RUN, 186, Aim("race", 5.0, 1500.0), emptyList(), 1); val l = go(t, 1700) { 3.45 }; val k = l.filter { it.second.k == "km" }; assertEquals("10 seconds ahead at the first", "Kilometre 1. 4 minutes 50 seconds. You are 10 seconds ahead.", k[0].second.say); assertEquals("0:10 ahead", k[0].second.see); assertEquals(1, l.count { it.second.say.startsWith("One kilometre to go. You are") }); assertTrue(l.first { it.second.k == "done" }.second.say, l.first { it.second.k == "done" }.second.say.startsWith("That is it. 5 kilometres in 24 minutes 1")); assertEquals("5 km in 25:00", Aim("race", 5.0, 1500.0).text); assertEquals("4:56 to 5:04", Aim("race", 5.0, 1500.0).band!!.text)
        val u = Tally(Sort.RUN, 186, Aim("race", 5.0, 1500.0), emptyList(), 1); go(u, 1570) { 3.2 }; assertEquals("So close", u.verdict()!!.first); assertTrue(u.gain() < 0); val p = Tally.pack(u, "w1", emptyList(), null); assertEquals("[5,1500]", p.getJSONArray("race").toString())
    }
    /** Pressing Next ends a part early, and reading the lines back gives the same place. */
    @Test fun moves_on() { val s = Seg.list(JSONArray(segs)); val t = Tally(Sort.RUN, 186, null, s, 1); go(t, 100) { 2.0 }; val at = 1_790_000_101_000; val x = t.add("j $at"); assertEquals(1, t.seg); assertEquals("part", x.single().k); assertEquals(101.0, t.parts[0].first, .1); repeat(4) { t.add("j ${at + 1000 * it}") }; assertEquals(5, t.seg); assertTrue(t.add("j ${at + 9000}").isEmpty()) }
    /** The phone is at home: runs for the days ahead are on the watch, and one that was run is not offered again. */
    @Test fun ahead_of_time() {
        glance(next = ahead(-1, 0, 3)); val g = Hold.glimpse(c); assertEquals(3, g.runs.size); assertEquals(listOf(1, 2, 0), Coached.due(c, g).map { it.getInt("d") }); assertEquals(1, Coached.today(c, g)!!.getInt("d"))
        val later = Hold.glimpse(c, java.time.LocalDate.now().plusDays(3)); assertEquals("three days on, with nothing heard since", 2, Coached.today(c, later)!!.getInt("d")); assertEquals(2, later.runPlan!!.getInt("d"))
        val now = System.currentTimeMillis(); val l = lines(120, now); Kept.lines(c, "w$now").writeText(JSONObject().put("kind", "run").put("plan", Coached.today(c, g)).toString() + "\n" + l.joinToString("\n")); Kept.keep(c, Tally.of(Sort.RUN, 186, null, emptyList(), l), "w$now", l, Coached.today(c, g)); assertEquals(null, Coached.today(c, g)); assertEquals(2, Coached.due(c, g).size); assertEquals("its plan is read back with it", 1, Kept.open(c, "w$now", 186)!!.segs.size)
    }

    @Test fun sums() {
        val t = Tally.of(Sort.RUN, 186, null, emptyList(), lines()); assertEquals("the stop does not count", 1800.0, t.secs(), 1.0); assertEquals(5537.5, t.dist, 1.0); assertEquals(5, t.splits.size); assertEquals(t.secs(), t.splits.sumOf { it.secs } + t.thisKm.first, .01)
        assertTrue(t.splits.all { it.secs in 280.0..390.0 && it.hr in 125..185 && it.cad in 160..172 }); assertEquals("every second is in a zone", 1800.0, t.zones.sum(), 15.0); assertTrue(t.hrTop >= t.hrAvg); assertEquals(5537.5, t.mean * 1800, 1.0); assertEquals(44.6, t.vo2, 0.0); assertEquals(8.55, t.mean("vo")!!, .1); assertTrue("slowed down", t.rec.first().second - t.rec.last().second > 30); assertTrue(t.route.count { it[2] > 0 } == 1)
        assertEquals("5:33", pace(3.0, false)); assertEquals("10.8", pace(3.0, true)); assertEquals("–", pace(0.0, false)); assertEquals("1:02:05", clock(3725.0)); assertEquals("5.39", far(5399.0))
    }
    /** Cut off anywhere and read back, it comes out the same as if it had never stopped. */
    @Test fun again() { val l = lines(); val a = Tally.of(Sort.RUN, 186, null, emptyList(), l); val b = Tally.of(Sort.RUN, 186, null, emptyList(), l.take(4000)); l.drop(4000).forEach { b.add(it) }; assertEquals(a.secs(), b.secs(), 0.0); assertEquals(a.zones.toList(), b.zones.toList()); assertEquals(a.splits.map { it.secs }, b.splits.map { it.secs }); Tally.of(Sort.RUN, 0, null, emptyList(), listOf("", "h", "h x y", "d 5 -", "s 1000", "h 2000 9999", "zz 3 4", "d 3000 nope")).let { assertEquals(0.0, it.dist, 0.0); assertEquals(0, it.hr) } }
    @Test fun buzzes() {
        fun cues(sort: Sort, aim: Aim?, l: List<String>, segs: List<Seg> = emptyList()): List<Cue> { val t = Tally(sort, 186, aim, segs); return l.flatMap { t.add(it) } }
        val km = cues(Sort.RUN, Aim("km", 5.0), lines()); assertEquals(5, km.count { it.k == "km" }); assertEquals(1, km.count { it.k == "half" }); assertEquals(1, km.count { it.k == "done" }); assertTrue(km.first { it.k == "km" }.say, km.first { it.k == "km" }.say.startsWith("Kilometre 1. 5 minutes"))
        val min = cues(Sort.RUN, Aim("min", 20.0), lines()); assertEquals(1, min.count { it.k == "done" }); assertEquals("a ride says every fifth", 1, cues(Sort.RIDE, null, lines(1200, fast = 6.0)).count { it.k == "km" })
        val z = cues(Sort.RUN, Aim("zone", 2.0), lines()).filter { it.k == "slow" || it.k == "quick" }; assertTrue(z.isNotEmpty()); assertTrue("not all the time", z.size <= 28)
        val t = Tally(Sort.RUN, 186, null, Seg.list(JSONArray(segs))); val p = lines(1500).flatMap { t.add(it) }; assertEquals(4, p.count { it.k == "part" }); assertEquals("Fast, 800 metres.", p.first { it.k == "part" }.say); assertEquals("done", p.last { it.k != "km" }.k); assertEquals(5, t.parts.size); assertEquals(300.0, t.parts[0].first, 1.0); assertEquals(800.0, t.parts[1].second, 5.0)
    }
    @Test fun paces() {
        fun run(aim: Aim?, l: List<String>, s: List<Seg> = emptyList(), on: Boolean = true, sort: Sort = Sort.RUN): Pair<Tally, List<Pair<Double, Cue>>> { val t = Tally(sort, 186, aim, s).apply { guide = on }; return t to l.flatMap { x -> t.add(x).map { t.secs() to it } }.filter { it.second.k in listOf("slow", "quick", "right") } }
        // It drifts between 4:57 and 6:19 a kilometre, so a pace in the middle is left and found again.
        val (t, l) = run(Aim("pace", 325.0, 340.0), lines()); assertTrue(l.any { it.second.k == "slow" }); assertTrue(l.any { it.second.k == "quick" }); assertTrue(l.any { it.second.k == "right" }); assertTrue("the start is left alone", l.first().first >= 74); assertTrue(l.first().second.say, l.first().second.say.startsWith("Ease off. You are at 5 minute")); assertEquals("Too fast. Aim for 5:25 to 5:40", l.first().second.see)
        l.filter { it.second.k != "right" }.zipWithNext().forEach { (a, b) -> assertTrue("nags every ${b.first - a.first} s", b.first - a.first >= 44) }; assertTrue(t.paceOk > 200 && t.paceOk < t.paceAll && t.paceAll > 1600)
        val (q, none) = run(Aim("pace", 325.0, 340.0), lines(), on = false); assertTrue(none.isEmpty()); assertEquals(t.paceOk, q.paceOk, .01); assertEquals("325 to 340 in the log", "[325,340]", Tally.pack(q, "w1", emptyList(), null).getJSONObject("pace").getJSONArray("p").toString())
        assertTrue("wide enough to hold", run(Aim("pace", 290.0, 390.0), lines()).second.isEmpty()); assertEquals(null, run(Aim("pace", 325.0, 340.0), lines(600, fast = 7.0), sort = Sort.RIDE).first.target); assertTrue(Tally.of(Sort.RUN, 186, null, emptyList(), lines()).target == null)
        // By the plan: gently is never too slow by much, and the fast parts are.
        val s = Seg.list(JSONArray("""[{"k":"E","s":600,"p":[300,330]},{"k":"F","s":300,"p":[200,215]},{"k":"W","s":600}]""")); val (p, m) = run(null, lines(1500, fast = 2.85), s); assertTrue(m.filter { it.first < 600 }.none { it.second.k == "quick" }); assertTrue(m.any { it.first in 600.0..900.0 && it.second.k == "quick" }); assertTrue("left to settle in", m.first { it.first > 600 }.first >= 644); assertTrue(m.none { it.first > 901 }); assertEquals(null, p.target); assertEquals("3:20 to 3:35", s[1].pace!!.text); assertEquals(null, Seg.list(JSONArray("""[{"k":"F","s":60,"p":[20,2]}]"""))[0].pace)
    }
    @Test fun hard() {
        glance(); val now = System.currentTimeMillis(); val id = "w$now"; val l = lines(120, now); Kept.lines(c, id).writeText("{}\n" + l.joinToString("\n")); Kept.keep(c, Tally.of(Sort.RUN, 186, null, emptyList(), l), id, l, null); Kept.felt(c, id, 4); assertEquals(4, Kept.list(c)[0].getInt("felt")); Kept.keep(c, Tally.of(Sort.RUN, 186, null, emptyList(), l), id, l, null); assertEquals("kept when it is written again", 4, Kept.list(c)[0].getInt("felt"))
        val t = JSONArray(c.getSharedPreferences("ledger", 0).getString("own", "[]")).let { a -> (0 until a.length()).map { a.getJSONObject(it) } }.last { it.optString("k") == "felt" }; assertEquals(id, t.getString("id")); assertEquals(4, t.getInt("v"))
    }
    @Test fun sent() {
        val l = lines(); val j = Tally.pack(Tally.of(Sort.RUN, 186, null, emptyList(), l), "w1", l, plan()); assertEquals("run", j.getString("kind")); assertEquals(1800, j.getInt("secs")); assertEquals(0, j.getJSONArray("gps").length() % 6); assertEquals(1, j.getJSONArray("stops").length()); assertEquals(60.0, j.getJSONArray("stops").getJSONArray(0).let { it.getDouble(1) - it.getDouble(0) }, 1.5); assertEquals(3, j.getJSONObject("f").length().coerceAtMost(3))
        val b = j.toString().toByteArray(); val s = Post.squeeze(b); println("half an hour is ${b.size / 1024} kB, ${s.size / 1024} kB sent"); assertEquals(j.toString(), String(Post.loosen(s))); to?.let { File(it, "watch-run.json").writeBytes(b) }
    }
    @Test fun keeps() {
        glance(); val now = System.currentTimeMillis(); for (i in 1..32) { val id = "w${now - i * 100000}"; val l = lines(120, now - i * 100000L); Kept.lines(c, id).writeText("{}\n" + l.joinToString("\n")); Kept.keep(c, Tally.of(Sort.RUN, 186, null, emptyList(), l), id, l, null) }
        assertEquals("none is dropped before the phone has it", 32, Kept.list(c).size); val ids = Kept.list(c).map { it.getString("id") }.toSet(); Hold.said(c, Post.pack(whole(), Taps(null), ids.toList())); assertTrue(Kept.list(c).all { it.getBoolean("sent") })
        val l = lines(120, now); Kept.lines(c, "w$now").writeText("{}\n" + l.joinToString("\n")); Kept.keep(c, Tally.of(Sort.RUN, 186, null, emptyList(), l), "w$now", l, null); assertEquals(30, Kept.list(c).size); assertNotNull(Kept.open(c, "w$now", 186)); Kept.drop(c, "w$now"); assertEquals(null, Kept.open(c, "w$now", 186)); assertFalse(Kept.whole(c, "w$now").exists())
    }

    private fun settle() = repeat(12) { shadowOf(Looper.getMainLooper()).idleFor(50, TimeUnit.MILLISECONDS) }
    private fun round(b: Bitmap) = b.also { val r = it.width / 2f; for (y in 0 until it.height) for (x in 0 until it.width) if (hypot(x - r + .5f, y - r + .5f) > r) it.setPixel(x, y, 0xFF3A4A5A.toInt()) }
    private fun sheet(name: String, l: List<Bitmap>, across: Int = 5) { if (l.isEmpty()) return; val s = l[0].width; val b = Bitmap.createBitmap((s + 20) * across + 20, (s + 20) * ((l.size + across - 1) / across) + 20, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(0xFF3A4A5A.toInt()); l.forEachIndexed { i, p -> v.drawBitmap(p, 20f + i % across * (s + 20), 20f + i / across * (s + 20), null) }; to?.let { File(it, "$name.png").outputStream().use { o -> b.compress(Bitmap.CompressFormat.PNG, 100, o) } } }
    private fun bad(v: View, n: String, top: Boolean = false): List<String> { val out = ArrayList<String>(); val r = v.width / 2f
        fun look(x: View, l: Int, t: Int) { if (x.visibility != View.VISIBLE) return; val a = l + x.left; val y = t + x.top
            if (x is TextView && x.text.isNotEmpty() && x.layout != null) { val m = x.layout; if ((0 until m.lineCount).any { m.getEllipsisCount(it) > 0 }) out += "$n '${x.text}' cut"; for (i in 0 until m.lineCount) for (px in listOf(m.getLineLeft(i), m.getLineRight(i))) for (py in listOf(m.getLineTop(i) + m.getLineAscent(i) * -.15f, m.getLineBaseline(i).toFloat())) if ((!top || y + x.height < r) && hypot(a + x.paddingLeft + px - r, y + x.paddingTop + py - r) > r - 2) out += "$n '${x.text}' over the edge" }
            if (x is ViewGroup) for (i in 0 until x.childCount) look(x.getChildAt(i), a - x.scrollX, y - x.scrollY) }
        look(v, 0, 0); return out.distinct() }
    private fun shot(v: View): Bitmap { val n = c.resources.displayMetrics.widthPixels; val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); v.draw(Canvas(b)); return round(b) }
    private fun names(v: View): List<String> = listOfNotNull(if (v.isClickable) v.contentDescription?.toString() ?: (v as? TextView)?.text?.toString() else null) + if (v is ViewGroup) (0 until v.childCount).flatMap { names(v.getChildAt(it)) } else emptyList()
    private fun find(v: View, say: String): View? { if ((v.contentDescription?.toString() ?: (v as? TextView)?.text?.toString()) == say && v.isClickable) return v; if (v is ViewGroup) for (i in 0 until v.childCount) find(v.getChildAt(i), say)?.let { return it }; return null }
    private val out = ArrayList<String>()
    /** What a page shows, all the way down if it scrolls. */
    private fun see(a: RunPage, n: String): List<Bitmap> { settle(); val v = a.window.decorView; val s = (a.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup).getChildAt(0) as? ScrollView; if (s == null) { out += bad(v, n); return listOf(shot(v)) }
        val h = s.getChildAt(0).height; val w = v.width; val l = ArrayList<Bitmap>(); var y = 0; while (true) { s.scrollTo(0, y); l += shot(v); if (y == 0) out += bad(v, n, true) else out += bad(v, n).filter { "cut" in it }; if (y >= h - w) break; y = (y + (w * .72).toInt()).coerceAtMost(h - w) }; return l }
    private fun live(l: List<String>, sort: Sort = Sort.RUN, aim: Aim? = null, plan: JSONObject? = null) { Go.sort = sort; Go.aim = aim; Go.plan = plan; Go.tally = Tally.of(sort, 186, aim, Seg.list(plan?.optJSONArray("segs")), l); Go.is_ = "on"; Go.gps = 1; Go.id = "w${++n}" }
    private var n = 0

    private fun walk(name: String) {
        glance(next = ahead(0, 1, 4)); val now = System.currentTimeMillis(); val id = "w${now - 86_400_000}"; val old = lines(1500, now - 86_400_000); Kept.lines(c, id).writeText("{}\n" + old.joinToString("\n")); Kept.keep(c, Tally.of(Sort.RUN, 186, null, emptyList(), old), id, old, null)
        shadowOf(c).grantPermissions(*Go.wants(c, Sort.RUN).toTypedArray()); val o = Robolectric.buildActivity(RunPage::class.java).setup(); val a = o.get(); val l = ArrayList<Bitmap>(); l += see(a, "pick"); fun press(s: String) { find(a.window.decorView, s)!!.performClick(); settle() }
        press("Coached runs, Repeats, tempo, easy and more"); l += see(a, "coached").take(3); a.onBackPressed(); press(names(a.window.decorView).first { it.startsWith("Coming up") }); l += see(a, "ahead").take(2); a.onBackPressed(); press(names(a.window.decorView).first { it.startsWith("Something else") }); l += see(a, "others").take(1); a.onBackPressed(); press(names(a.window.decorView).first { it.startsWith("Coach and settings") }); l += see(a, "settings"); a.onBackPressed()
        press(names(a.window.decorView).first { it.startsWith("Three-minute repeats") }); l += see(a, "look"); press("Get ready to start"); l += see(a, "talk"); press("Only buzz"); l += see(a, "ready, planned"); a.onBackPressed(); sheet("$name-pick", l, 6); l.clear()
        press("Just run"); l += see(a, "ready, looking"); Go.gps = 1; Go.beat = 88; Go.tell(); l += see(a, "ready"); Go.other = true; Go.tell(); l += see(a, "ready, other"); Go.other = false; press("Add a goal"); l += see(a, "goal").take(2); press("Set a pace, Any pace, by the bezel"); l += see(a, "own pace"); press("Aim for this pace"); l += see(a, "ready with a pace"); press(names(a.window.decorView).first { it.startsWith("Goal: ") }); press("Finish in a time, Says if you are ahead or behind"); l += see(a, "how far"); press(names(a.window.decorView).first { it.startsWith("10 km") }); l += see(a, "race"); press("Aim for this time"); l += see(a, "ready to race"); press(names(a.window.decorView).first { it.startsWith("Goal: ") }); press("10 km"); l += see(a, "ready with a goal"); press("Start run"); l += see(a, "three"); sheet("$name-start", l); l.clear()
        // Going, on every page.
        val at = System.currentTimeMillis(); live(lines(1790, at - 1850_000, false), aim = Aim("km", 10.0)); Go.tell(); settle()
        fun pages() { for (p in RunFace(a).pages(Go.tally!!)) { while (true) { val was = shot(a.window.decorView); l += was; a.onGenericMotionEvent(turn(-1f)); settle(); break } } }
        l.clear(); pages(); live(lines(660, at - 660_000, false), plan = plan()); Go.tell(); settle(); l += shot(a.window.decorView); a.onGenericMotionEvent(turn(-1f)); settle(); l += shot(a.window.decorView)
        Go.said = Cue("part", "Fast, 800 metres."); Go.saidAt = System.currentTimeMillis(); a.window.decorView.invalidate(); l += shot(a.window.decorView); Go.said = Cue("km", ""); l += shot(a.window.decorView); Go.said = null
        live(lines(660, at - 660_000, false), aim = Aim("pace", 325.0, 340.0)); Go.tell(); settle(); l += shot(a.window.decorView); a.onGenericMotionEvent(turn(-1f)); settle(); l += shot(a.window.decorView); live(lines(700, at - 700_000, false), plan = JSONObject().put("name", "Easy").put("segs", JSONArray("""[{"k":"E","s":300,"p":[330,370]},{"k":"F","s":1000,"m":1000,"p":[250,262]},{"k":"E","s":300,"p":[330,370]}]"""))); Go.tell(); settle(); while (RunFace(a).pages(Go.tally!!).size > 0) { l += shot(a.window.decorView); break }; a.onGenericMotionEvent(turn(-1f)); settle(); l += shot(a.window.decorView); Go.said = Cue("quick", "", "Too slow. Aim for 4:10 to 4:22"); Go.saidAt = System.currentTimeMillis(); a.window.decorView.invalidate(); l += shot(a.window.decorView); Go.said = null
        live(lines(660, at - 660_000, false)); Go.tally!!.add("p $at"); Go.is_ = "off"; Go.auto = true; Go.tell(); l += see(a, "paused"); live(lines(1790, at - 1790_000, false), Sort.GYM); Go.tell(); settle(); l += shot(a.window.decorView); live(lines(1790, at - 1850_000, false, 7.5), Sort.RIDE); Go.tell(); settle(); l += shot(a.window.decorView)
        val f = RunFace(a).apply { t = Go.tally; still(true); val n = c.resources.displayMetrics.widthPixels; measure(View.MeasureSpec.makeMeasureSpec(n, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(n, View.MeasureSpec.EXACTLY)); layout(0, 0, n, n) }; l += shot(f); sheet("$name-live", l); l.clear()
        // Then how it went.
        live(lines(2230), plan = Coached.plan(Coached.ALL.first { it.id == "two" }, Hold.glimpse(c))); Go.is_ = "rest"; Go.tell(); l += see(a, "how it went"); press("How hard was it?, Goes in your log"); l += see(a, "how hard"); press("Hard, Talking was a struggle"); l += see(a, "hard").take(1); Go.is_ = "done"; Go.tell(); settle(); press("Delete"); l += see(a, "sure"); sheet("$name-sum", l); println(out.joinToString("\n")); assertTrue(out.joinToString("\n"), out.isEmpty()); o.pause().stop().destroy()
    }
    private fun turn(v: Float): android.view.MotionEvent { val p = arrayOf(android.view.MotionEvent.PointerProperties().apply { id = 0 }); val x = arrayOf(android.view.MotionEvent.PointerCoords().apply { setAxisValue(android.view.MotionEvent.AXIS_SCROLL, v) }); return android.view.MotionEvent.obtain(0, 0, android.view.MotionEvent.ACTION_SCROLL, 1, p, x, 0, 0, 1f, 1f, 0, 0, android.view.InputDevice.SOURCE_ROTARY_ENCODER, 0) }
    @Test fun big() = walk("run-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun small() { RuntimeEnvironment.setFontScale(1.24f); walk("run-192") }
    @Test fun heart() { glance(); shadowOf(c).grantPermissions(Go.HEART); val a = Robolectric.buildActivity(HeartPage::class.java).setup().get(); a.bpm = 74; a.show(); settle(); val l = mutableListOf(shot(a.window.decorView)); out += bad(a.window.decorView, "heart"); a.at = "breathe"; a.show(); settle(); l += shot(a.window.decorView); a.at = "done"; a.show(); settle(); l += shot(a.window.decorView); out += bad(a.window.decorView, "done"); sheet("run-heart", l, 3); assertTrue(out.joinToString("\n"), out.isEmpty()) }
}
