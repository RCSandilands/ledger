package app.ledger.fitness.watch

import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import androidx.wear.protolayout.DeviceParametersBuilders.DeviceParameters
import androidx.wear.protolayout.DeviceParametersBuilders
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.tiles.renderer.TileRenderer
import androidx.wear.watchface.complications.data.ComplicationType
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Post
import app.ledger.fitness.Taps
import java.io.File
import java.time.LocalDate
import java.util.concurrent.TimeUnit
import kotlin.math.hypot
import org.json.JSONObject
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

/** The pages of the watch app that are used with a finger: pictures of each step, and whether they do what they say. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w226dp-h226dp-round-watch-340dpi")
class PagesTest {
    private val c get() = ApplicationProvider.getApplicationContext<android.app.Application>()
    private val to = System.getProperty("shots")?.let { File(it).apply { mkdirs() } }
    private fun keep(n: String, b: Bitmap) = to?.let { File(it, "$n.png").outputStream().use { o -> b.compress(Bitmap.CompressFormat.PNG, 100, o) } }
    private fun say(json: String?) = Hold.said(c, Post.pack(json, Taps(null)))
    private fun settle() = repeat(4) { shadowOf(Looper.getMainLooper()).idleFor(20, TimeUnit.MILLISECONDS); Thread.sleep(2) }
    private fun round(b: Bitmap) = Bitmap.createBitmap(b.width, b.height, Bitmap.Config.ARGB_8888).also { Canvas(it).drawCircle(b.width / 2f, b.height / 2f, b.width / 2f, Paint(1).apply { shader = BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }) }
    /** Words that are cut short, or stick out past the round edge of the screen. */
    private fun bad(v: View, n: String, top: Boolean = false): List<String> {
        val out = ArrayList<String>(); val r = v.width / 2f
        fun look(x: View, l: Int, t: Int, s: Float = 1f, cx: Float = 0f, cy: Float = 0f) { if (x.visibility != View.VISIBLE) return; val a = l + x.left; val y = t + x.top
            if (x is TextView && x.text.isNotEmpty() && x.layout != null) { val m = x.layout; if ((0 until m.lineCount).any { m.getEllipsisCount(it) > 0 } || x.lineCount > x.maxLines || m.getLineEnd(minOf(m.lineCount, x.maxLines) - 1) < x.text.trimEnd().length) out += "$n '${x.text}' cut"
                for (i in 0 until m.lineCount) for (px in listOf(m.getLineLeft(i), m.getLineRight(i))) for (py in listOf(m.getLineTop(i) + m.getLineAscent(i) * -0.15f, m.getLineBaseline(i).toFloat())) if ((!top || y + x.height < r) && hypot(cx + (a + x.paddingLeft + px - cx) * s - r, cy + (y + x.paddingTop + py - cy) * s - r) > r - 2) out += "$n '${x.text}' over the edge" }
            if (x is ViewGroup) for (i in 0 until x.childCount) { val own = x.scaleX != 1f; look(x.getChildAt(i), a - x.scrollX, y - x.scrollY, if (own) x.scaleX else s, if (own) a + x.width / 2f else cx, if (own) y + x.height / 2f else cy) } }
        look(v, 0, 0); return out.distinct()
    }

    private val pics = ArrayList<Bitmap>(); private val wrong = ArrayList<String>()
    private fun own() = org.json.JSONArray(c.getSharedPreferences("ledger", 0).getString("own", "[]")).let { l -> (0 until l.length()).map { l.getJSONObject(it) } }
    private fun find(v: View, t: String): View? { if (v.visibility != View.VISIBLE) return null; if (v is ViewGroup) for (i in 0 until v.childCount) find(v.getChildAt(i), t)?.let { return it }; return v.takeIf { it.hasOnClickListeners() && (it.contentDescription?.toString() == t || words(it).any { w -> w == t }) } }
    private fun words(v: View): List<String> = if (v is TextView) listOf(v.text.toString()) else if (v is ViewGroup) (0 until v.childCount).flatMap { words(v.getChildAt(it)) } else emptyList()
    private inner class Run(cls: Class<out android.app.Activity>, vararg x: Pair<String, String>) {
        val o = Robolectric.buildActivity(cls, android.content.Intent().apply { x.forEach { putExtra(it.first, it.second) } }).setup(); val a get() = o.get(); val v get() = a.window.decorView
        init { settle() }
        fun see(n: String, top: Boolean = false) { settle(); val w = c.resources.displayMetrics.widthPixels; val b = Bitmap.createBitmap(w, w, Bitmap.Config.ARGB_8888); v.draw(Canvas(b)); pics += round(b); wrong += bad(v, n, top).filter { !top || "cut" in it || it.isNotEmpty() } }
        /** Everything on a page that scrolls, a screen at a time. */
        fun roll(n: String) { val w = c.resources.displayMetrics.widthPixels; fun sc(x: View): ScrollView? = x as? ScrollView ?: (x as? ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { sc(g.getChildAt(it)) } }
            val s = sc(v)!!; val all = s.getChildAt(0).height; var y = 0
            while (true) { s.scrollTo(0, y); settle(); val b = Bitmap.createBitmap(w, w, Bitmap.Config.ARGB_8888); v.draw(Canvas(b)); pics += round(b); if (y == 0) wrong += bad(v, n, true); wrong += bad(v, n, true).filter { "cut" in it }; if (y >= all - w) break; y = (y + (w * .72).toInt()).coerceAtMost(all - w) } }
        fun press(t: String) { val x = find(v, t); assertNotNull("no button '$t' among ${words(v)}", x); x!!.performClick(); settle() }
        fun has(t: String) = assertTrue("'$t' not in ${words(v)}", words(v).any { t in it })
        fun turn(n: Int) { (a as Kit).turn!!.invoke(n); settle() }
        fun close() { o.pause().stop().destroy() }
    }
    private fun clean() { for (n in listOf("ledger", "rest", "bout", "lift", "stopw", "timers", "go", "quick", "walk")) c.getSharedPreferences(n, 0).edit().clear().commit(); shadowOf(c).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS, android.Manifest.permission.BODY_SENSORS, android.Manifest.permission.ACTIVITY_RECOGNITION) }
    private fun sheet(name: String) { val s = pics[0].width; val b = Bitmap.createBitmap((s + 20) * 6 + 20, (s + 20) * ((pics.size + 5) / 6) + 20, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(0xFF3A4A5A.toInt()); pics.forEachIndexed { i, p -> v.drawBitmap(p, 20f + i % 6 * (s + 20), 20f + i / 6 * (s + 20), null) }; keep(name, b); println(wrong.distinct().joinToString("\n")); assertTrue(wrong.distinct().joinToString("\n"), wrong.isEmpty()) }
    private fun small(big: Boolean = true) { if (big) RuntimeEnvironment.setFontScale(1.24f) }

    private fun homes(n: String) {
        clean(); say(whole()); Run(MainActivity::class.java).apply { roll("home"); close() }
        val g = Hold.glimpse(c).gym[0]; Lift.start(c, g); Rest.start(c, 80); Going.start(c, Bout("sauna", System.currentTimeMillis(), 600, 3, 300)); Run(MainActivity::class.java).apply { see("busy", true); close() }; clean(); Run(MainActivity::class.java).apply { roll("none"); close() }; sheet(n)
    }
    /** The health service says "done" with an empty answer, which once closed the app as a recording began. */
    @Test fun emptyAnswers() {
        val f = com.google.common.util.concurrent.Futures.immediateVoidFuture(); var n = 0
        whenDone(f, { it.run() }, { throw it }) { n++ }; assertEquals(1, n)
    }
    @Test fun home() = homes("home-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun homeSmall() { small(); homes("home-192") }

    private fun parts(n: String) {
        clean(); say(whole()); for (p in listOf("today", "food", "sleep", "body", "week", "steps", "health", "habits", "about")) Run(PartPage::class.java, "part" to p).apply { roll(p); close() }; sheet(n)
    }
    @Test fun parts() = parts("parts-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun partsSmall() { small(); parts("parts-192") }

    private fun logs(n: String) {
        clean(); say(whole())
        Run(PartPage::class.java, "part" to "water").apply { see("water"); turn(3); see("water more"); press("Add this much water"); see("water added"); close() }
        assertEquals("water", own().last().getString("k")); assertEquals(Hold.glimpse(c).glass + 150, own().last().getInt("ml"))
        Run(PartPage::class.java, "part" to "caf").apply { roll("caf"); press("Coffee"); see("caf added", true); press("Take it back"); close() }
        assertEquals(listOf("caf", "caf"), own().takeLast(2).map { it.getString("k") }); assertEquals(own()[1].getLong("at"), own()[2].getLong("at"))
        Run(PartPage::class.java, "part" to "weigh").apply { see("weigh"); turn(-4); press("Save this weight"); see("weighed"); close() }; assertEquals(69.6, own().last().getDouble("v"), 1e-9); assertEquals(69.6, Hold.glimpse(c).kg!!, 1e-9)
        Run(PartPage::class.java, "part" to "timers").apply { roll("timers"); press("Count down 90 sec".replace("90 sec", spell(90))); see("counting"); turn(2); assertEquals(100.0, Rest.left(c)!!.first, 1.5); press("Stop the timer"); assertEquals(null, Rest.left(c)); close() }
        Run(PartPage::class.java, "part" to "rest").apply { see("own"); turn(2); press("Start the countdown"); assertEquals(360, Rest.left(c)!!.second); Rest.stop(c); close() }
        Run(PartPage::class.java, "part" to "stop").apply { see("stopwatch"); press("Start"); see("stopwatch on"); press("Lap"); press("Stop"); see("stopwatch lap"); press("Reset"); close() }
        sheet(n)
    }
    @Test fun logging() = logs("logs-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun loggingSmall() { small(); logs("logs-192") }

    private fun quick(n: String) {
        clean(); say(whole()); val meal = app.ledger.fitness.mealAt(java.time.LocalTime.now().hour); val g = Hold.glimpse(c)
        Run(AddPage::class.java).apply {
            roll("menu"); press("250 ml water"); see("water in"); assertEquals(1450.0, Hold.glimpse(c).water!!.v, 0.0); press("Take it back"); assertEquals(1200.0, Hold.glimpse(c).water!!.v, 0.0)
            press("Coffee"); see("coffee in"); assertEquals("caf", own().last().getString("k")); press("Done"); assertTrue(a.isFinishing); close()
        }
        Run(AddPage::class.java, "k" to "food").apply {
            roll("food"); val b = g.bites(meal).first { it.id == "f:g2" || it.id == "f:g5" || it.id == "f:g6" || it.id == "f:g8" }; if (find(v, b.name) == null) press("More foods"); press(b.name); see("food in"); assertEquals(645.0 + b.v[0], Hold.glimpse(c).kcal!!.v, 0.0); turn(1); see("one and a half"); press("Done")
            assertEquals("the new amount takes the place of the old", 645 + b.v[0] * 1.5, Hold.glimpse(c).kcal!!.v, .01); assertEquals(listOf(1.0, 1.0, 1.5), own().filter { it.getString("k") == "eat" }.map { it.getDouble("x") }); close()
        }
        Run(AddPage::class.java, "k" to "food").apply {
            press("Take it back"); assertEquals(645.0, Hold.glimpse(c).kcal!!.v, .01); press("Calories only"); see("kcal"); turn(5); press("Add"); see("kcal in"); assertEquals(995.0, Hold.glimpse(c).kcal!!.v, .01); press("Take it back"); has("Add food")
            (a as AddPage).heard("two eggs on toast and a latte with oat milk"); see("said"); assertEquals("two eggs on toast and a latte with oat milk", own().last().getString("t")); close()
        }
        Run(AddPage::class.java, "k" to "mood").apply { roll("mood"); press("Good"); see("mood in"); assertEquals(4, Hold.glimpse(c).mood); press("Undo".let { "Take it back" }); assertEquals(null, Hold.glimpse(c).mood); press("Great"); assertEquals(5, Hold.glimpse(c).mood); press("Done"); close() }
        Run(AddPage::class.java, "k" to "did").apply {
            roll("did"); press("Run"); see("set"); turn(2); press("Change: 5.2 km"); see("km"); turn(3); press("Change: Just finished"); turn(4); see("ago"); has("1 h ago"); press("Save this workout"); see("did in"); press("How hard was it?"); roll("did felt"); press("Moderate, You could say a few words"); see("did, rated"); has("Moderate"); close()
        }
        assertEquals("felt", own().last().getString("k")); assertEquals("d" + own().last { it.getString("k") == "did" }.getLong("at"), own().last().getString("id"))
        own().last { it.getString("k") == "did" }.let { assertEquals("did", it.getString("k")); assertEquals("running (outdoor)", it.getString("id")); assertEquals(42 * 60, it.getInt("s")); assertEquals(5.5, it.getDouble("d"), 1e-9); assertEquals(3600, it.getInt("ago")) }; assertEquals("Run", Hold.glimpse(c).did[0].name)
        Run(GymPage::class.java).apply { press("Lower body 1"); press("Log all of it as done"); see("whole"); close() }
        own().last().getJSONObject("v").let { x -> assertEquals("every planned set", Hold.glimpse(c).gym[0].getJSONArray("items").let { l -> (0 until l.length()).sumOf { l.getJSONObject(it).getJSONArray("s").length() } }, x.getJSONArray("items").let { l -> (0 until l.length()).sumOf { l.getJSONObject(it).getJSONArray("s").length() } }) }; assertFalse(Lift.on(c)); assertTrue(Lift.did(c, g.gym[0]))
        clean(); Run(AddPage::class.java).apply { see("bare", true); press("Food"); see("no foods", true); close() }; sheet(n)
    }
    @Test fun quickly() = quick("quick-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun quicklySmall() { small(); quick("quick-192") }
    /** The watch's own count of steps stands in where the phone's is behind, for today alone. */
    @Test fun walked() {
        clean(); say(whole()); assertEquals(6000.0, Hold.glimpse(c).steps!!.v, 0.0); Walk.had(c, 7100, LocalDate.now()); assertEquals(7100.0, Hold.glimpse(c).steps!!.v, 0.0); assertEquals(8000.0, Hold.glimpse(c).steps!!.goal, 0.0); Walk.had(c, 6500, LocalDate.now()); assertEquals(7100, Walk.get(c)); assertEquals(7100.0, Hold.glimpse(c).lately("steps")!!.last(), 0.0)
        Walk.had(c, 15000, LocalDate.now().minusDays(1)); assertEquals("yesterday's come late", 7100, Walk.get(c)); assertEquals(0, Walk.get(c, LocalDate.now().plusDays(1)))
    }

    private fun heats(n: String) {
        clean(); say(whole()); Run(HeatPage::class.java).apply {
            roll("pick"); press("Sauna, 15 min last time".let { t -> if (find(v, t) != null) t else "Sauna" }); roll("warn"); press("I understand"); see("set"); has("15 min"); turn(-5); has("10 min"); press("Change: 2 rounds"); see("rounds"); turn(1); press("Change: 5 min break"); see("gap"); press("Start the timer"); see("in it")
            Going.beat(c, 131); press("I’m out"); see("out"); press("I’m back in"); see("round 2"); assertEquals(2, Going.get(c)!!.part(System.currentTimeMillis())!!.i)
            // As if the rounds had been sat through.
            val b = Going.get(c)!!; val t = System.currentTimeMillis() - 1_900_000; c.getSharedPreferences("bout", 0).edit().putString("on", Bout("sauna", t, 600, 3, 300, 0, 131, t).toString()).commit(); assertEquals(131, b.hr)
            press("Finish and save"); see("end"); close()
        }
        own().last().let { assertEquals("heat", it.getString("k")); assertEquals("sauna", it.getString("id")); assertEquals(1300, it.getInt("s")); assertEquals(3, it.getInt("n")); assertEquals(131, it.getInt("hr")) }; assertEquals(3, Hold.glimpse(c).heat.n)
        clean(); say(whole()); Run(HeatPage::class.java, "k" to "plunge").apply { see("cold"); press("Start the timer"); see("cold on"); press("Finish and save"); see("short"); close() }; assertTrue("too short to keep", own().isEmpty())
        Run(HeatPage::class.java, "k" to "hiit").apply { see("hiit"); press("Start the timer"); see("work"); press("Skip"); see("rest"); press("Stop the intervals"); see("hiit done"); close() }; assertTrue(own().isEmpty())
        clean(); say(whole()); Going.told(c, true); Going.start(c, Bout("steam", System.currentTimeMillis(), 600, 1, 0)); c.getSharedPreferences("bout", 0).edit().putBoolean("hot", true).commit(); Run(HeatPage::class.java).apply { see("hot"); close() }; sheet(n)
    }
    @Test fun heat() = heats("heat-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun heatSmall() { small(); heats("heat-192") }

    private fun lifts(n: String) {
        clean(); say(whole()); Run(GymPage::class.java).apply {
            roll("pick"); press("Lower body 1"); roll("look"); press("Start Lower body 1"); see("warm-up"); has("Warm-up set"); press("Warm-up set done"); see("set 1"); has("Set 1 of 3"); assertEquals("no rest after a warm-up", null, Rest.left(c)); press("80 kilos. Press to change"); see("edit"); turn(1); press("Use this"); has("82.5")
            org.robolectric.shadows.ShadowSystemClock.advanceBy(2, TimeUnit.SECONDS); press("Set 1 of 3 done"); see("resting"); assertEquals(120, Rest.left(c)!!.second); press("Rest for 30 seconds more"); assertEquals(150.0, Rest.left(c)!!.first, 2.0); press("Skip the rest"); has("Set 2 of 3")
            press("All exercises, and finish"); roll("list"); press("Bulgarian split squat with dumbbells"); see("long name"); press("All exercises, and finish"); press("Plank"); see("timed"); press("Time it for 45 sec"); see("holding"); press("Stop and keep the time so far"); has("Set 1 of 2"); press("All exercises, and finish"); press("Sled push"); see("far"); press("All exercises, and finish"); press("Press-up"); see("no load"); press("15 reps. Press to change"); see("edit reps"); press("Use this")
            press("All exercises, and finish"); press("Add an exercise"); roll("add"); press("Seated cable row"); press("All exercises, and finish"); assertNotNull(find(v, "Seated cable row")); press("Throw this workout away"); see("sure"); press("Keep going"); press("All exercises, and finish"); press("Finish workout"); roll("felt"); press("Hard, Talking was a struggle"); see("sum"); has("hard"); close()
        }
        own().last().let { f -> assertEquals("felt", f.getString("k")); assertEquals(4, f.getInt("v")); assertEquals(own().last { it.getString("k") == "gym" }.getJSONObject("v").getString("id"), f.getString("id")) }
        val g = own().last { it.getString("k") == "gym" }; assertEquals("gym", g.getString("k")); val x = g.getJSONObject("v"); assertTrue(Regex("^g\\d{10,16}$").matches(x.getString("id"))); assertEquals(1, x.getJSONArray("items").length()); assertEquals("""[[20,8,0,0,1],[82.5,5,0,0,0]]""", x.getJSONArray("items").getJSONObject(0).getJSONArray("s").toString()); assertEquals("home", x.getJSONObject("plan").getString("id"))
        Run(GymPage::class.java).apply { assertEquals("done here, so no longer offered", null, find(v, "Lower body 1")); press("Empty workout"); see("empty", true); press("Barbell bench press"); see("bench"); press("Set 1 of 3 done"); press("Skip the rest"); org.robolectric.shadows.ShadowSystemClock.advanceBy(2, TimeUnit.SECONDS); press("Set 2 of 3 done"); press("Skip the rest"); org.robolectric.shadows.ShadowSystemClock.advanceBy(2, TimeUnit.SECONDS); press("Set 3 of 3 done"); see("all done"); close() }; sheet(n)
    }
    @Test fun gym() = lifts("gym-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun gymSmall() { small(); lifts("gym-192") }

    /** Every tile and figure leads to a page that is there, and the sauna tile counts each part down in turn. */
    @Test fun ways() {
        clean(); say(whole()); val g = Hold.glimpse(c); val kinds = listOf("now", "next", "shop", "heat", "water", "caf", "food", "sleep", "body", "week", "meals", "meal", "protein", "budget", "month", "streak", "plan", "weight", "fat", "rest", "today", "ready", "steps", "run", "health", "add")
        for (k in kinds) { val i = way(c, k, g); assertNotNull(k, c.packageManager.getActivityInfo(i.component!!, 0)); assertTrue(k, c.packageManager.getActivityInfo(i.component!!, 0).exported); Robolectric.buildActivity(Class.forName(i.component!!.className).asSubclass(android.app.Activity::class.java), i).setup().also { settle() }.pause().stop().destroy() }
        val dev = DeviceParameters.Builder().setScreenWidthDp(225).setScreenHeightDp(225).setScreenDensity(2f).setFontScale(1f).setScreenShape(DeviceParametersBuilders.SCREEN_SHAPE_ROUND).build(); assertEquals(1, Face(c, g, dev).timeline("heat").timelineEntries.size); Going.start(c, Bout("sauna", System.currentTimeMillis(), 600, 3, 300)); assertEquals(6, Face(c, g, dev).timeline("heat").timelineEntries.size)
    }
    /** The same figures as in test/phase48.test.js and js/lib/heat.js. */
    @Test fun sums() {
        val t = 1_800_000_000_000L; val b = Bout("sauna", t, 600, 3, 300); assertEquals(t + 2_400_000, b.end); assertEquals(5, b.parts.size); assertEquals(1200 to 2, b.done(t + 1_500_000)); val k = b.skip(t + 400_000); assertFalse(k.part(t + 400_000)!!.on); assertEquals(400 to 1, k.done(t + 400_000)); assertEquals(1600 to 3, k.done(k.end))
        assertEquals("$k", "${Bout.of(k.toString())}"); assertEquals(t, k.began); val g = b.skip(t + 700_000); assertEquals(600 to 1, g.done(t + 700_000)); assertTrue(g.part(t + 700_001)!!.on)
    }
    /** Buzzes at every change with the screen dark, and saves itself at the end. */
    @Test fun alarms() {
        clean(); say(whole()); val at = System.currentTimeMillis(); Going.start(c, Bout("plunge", at, 120, 2, 60)); val m = shadowOf(c.getSystemService(android.app.AlarmManager::class.java)); assertNotNull(m.nextScheduledAlarm); val b = Going.get(c)!!
        Going.turn(c, at + 120_001); assertEquals("1false", c.getSharedPreferences("bout", 0).getString("was", "")); assertTrue(shadowOf(c.getSystemService(android.os.Vibrator::class.java)).isVibrating); Going.turn(c, at + 180_001); assertEquals("2true", c.getSharedPreferences("bout", 0).getString("was", "")); Going.turn(c, b.end + 5); assertEquals(null, Going.get(c)); own().last().let { assertEquals(240, it.getInt("s")); assertEquals(2, it.getInt("n")) }
    }
    /** Two exercises done in turn, with the rest after the second. */
    @Test fun pairs() {
        clean(); say(whole()); val s = Lift.start(c, Hold.glimpse(c).gym[0]); s.at = 1; assertEquals("straight to its pair", 0, s.add()); assertEquals("split", s.move!!.id); assertEquals(90, s.add()); assertEquals("rdl", s.move!!.id); repeat(3) { s.add() }; assertEquals(1, s.moves[2].left); s.add(); assertEquals(0, s.moves[1].left + s.moves[2].left); assertEquals("plank", s.move!!.id)
        Lift.keep(c, s); assertEquals("${Lift.get(c)}", "$s"); s.undo(); assertFalse(s.done); Lift.end(c, false); assertTrue(own().isEmpty()); assertFalse(Lift.on(c))
    }
}
