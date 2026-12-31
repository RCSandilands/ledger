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

private val KINDS = listOf("run", "now", "ready", "meals", "shop", "month", "today", "next", "water", "food", "sleep", "caf", "body", "week", "rest", "heat", "add")
/** In the middle of a workout: `rest` seconds of rest left, or none. */
fun live(rest: Int = 0, set: Int = 2, ex: String = "Barbell bench press", what: String = "60 kg for 8", done: Boolean = false) = """{"title":"Lower body 1","ex":"$ex","set":$set,"of":4,"what":"$what","next":"Romanian deadlift","rest":${if (rest > 0) System.currentTimeMillis() + rest * 1000L else 0},"done":$done}"""
fun whole(d: LocalDate = LocalDate.now(), live: String = "null") = """{"v":2,"accent":"#F4C02E","days":[{"date":"$d","top":"Today, week 3 of 12","big":"Lower body 1","sub":"9 exercises, about 50 minutes","kind":"train"},{"date":"${d.plusDays(1)}","top":"","big":"Rest day","sub":"","kind":"rest"},{"date":"${d.plusDays(2)}","top":"","big":"Upper body 2","sub":"8 exercises, about 45 minutes","kind":"train"}],"now":{"date":"$d","kcal":[645,2300],"prot":[39,150],"carb":[105,250],"fat":[11,75],"water":[1200,2000],"steps":[6000,8000],"sleep":{"h":6.5,"goal":8,"deep":62,"rem":95,"light":210,"awake":23,"score":78,"from":"23:20","to":"06:40"},"train":[0,1],"week":{"done":2,"goal":4,"days":[0,0,1,0,1,0,0],"today":5},"streak":7,"caf":{"d":[[140,-960],[140,480],[75,${java.time.LocalTime.now().toSecondOfDay() / 60 - 70}]],"half":5,"bed":1390},"weight":{"kg":70,"d":-0.6,"pts":[71.9,71.5,71.6,71.0,70.7,70.9,70.4,70.2,70]},"body":{"date":"${d.minusDays(2)}","kg":70,"fat":18.2,"muscle":33.1,"pts":{"fat":[19,18.2],"muscle":[32,33.1]}},"habits":[{"id":"x","name":"Stretch","done":false},{"id":"y","name":"Read for ten minutes","done":true},{"id":"z","name":"No screens after ten","done":false}],"ready":{"v":1,"word":"Go by feel","line":"One thing is off your usual. Warm up, then decide."},"meals":[{"slot":"b","slotName":"Breakfast","name":"Porridge with berries","kcal":380,"mins":10,"link":"recipe/porridge-berries","done":true},{"slot":"l","slotName":"Lunch","name":"Chicken and avocado wrap","i":"e:l:wrap","v":[520,38,44,19],"kcal":520,"mins":15,"link":"recipe/wrap","done":false},{"slot":"d","slotName":"Dinner","name":"Chilli with rice","i":"e:d:chilli","v":[540,34,66,14],"kcal":540,"mins":35,"link":"recipe/chilli","done":false}],"shop":{"n":18,"got":5,"items":[{"k":"onion","name":"Onions","amount":"3","got":false},{"k":"+Oat milk","name":"Oat milk","amount":"","got":false},{"k":"toms","name":"Chopped tomatoes in juice","amount":"2 tins","got":false},{"k":"rice","name":"Rice","amount":"300 g","got":true}]},"budget":{"spent":42.5,"goal":80,"left":37.5,"word":"£37.50 left","days":3},"plan":{"name":"Strong at home","week":3,"weeks":12,"done":7,"total":36},"month":{"title":"${d.month.getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.UK)}","first":${d.withDayOfMonth(1).dayOfWeek.value - 1},"days":[${(1..d.lengthOfMonth()).joinToString(",") { if (it < d.dayOfMonth && it % 3 == 0) "2" else if (it < d.dayOfMonth && it % 4 == 0) "1" else "0" }}],"today":${d.dayOfMonth}},"live":$live,"muscles":["Chest"],"foods":[{"i":"d:2026-12-25:b","n":"Breakfast again","a":"Porridge, Banana, Latte with oat milk","v":[495,21,72,13],"m":"b"},{"i":"m:mm","n":"Post-gym shake","a":"Saved meal, 3 foods","v":[340,38,30,8],"m":"blds"},{"i":"f:g1","n":"Porridge, cooked with milk and water","a":"1 bowl, 220 g","v":[185,10,27,5],"m":"b"},{"i":"f:g2","n":"Banana","a":"1 banana, 100 g","v":[81,1,20,0],"m":"bs"},{"i":"f:g3","n":"Greek-style yoghurt with honey and granola","a":"150 g","v":[210,9,24,8],"m":"bs"},{"i":"f:g4","n":"Chicken wrap","a":"1 wrap","v":[430,33,45,12],"m":"l"},{"i":"f:g5","n":"Tomato soup","a":"half a tin, 200 g","v":[118,2,14,6],"m":"l"},{"i":"f:g6","n":"Chilli with rice","a":"1 portion","v":[540,34,66,14],"m":"d"},{"i":"f:g7","n":"Salted peanuts","a":"30 g","v":[180,8,4,15],"m":"s"},{"i":"f:g8","n":"Apple","a":"1 apple","v":[52,0,12,0],"m":"s"}],"acts":[{"i":"running (outdoor)","n":"Run","s":32,"d":5.2},{"i":"walking","n":"Walk","s":40,"d":3},{"i":"swimming","n":"Swim","s":30,"d":0},{"i":"padel","n":"Padel","s":90},{"i":"gym session","n":"Gym","s":60}],"lately":{"from":"${d.minusDays(13)}","steps":[7200,9100,4300,11000,8200,6400,5100,8800,9400,3900,12100,7700,8300,5600],"sleep":[7.2,6.8,7.5,8.1,6.2,7,7.4,6.9,7.7,8.2,6.1,7.3,7.9,6.5],"kcal":[2100,2250,1980,2500,2310,0,2050,2190,2400,2010,2290,1890,2330,645],"prot":[130,142,120,155,149,0,133,140,151,128,144,119,150,39],"train":[0,55,0,62,0,38,0,51,0,0,58,34,0,0]},"vit":[{"k":"rhr","n":"Resting heart rate","u":"bpm","v":54,"d":"$d","p":[55,56,54,0,57,55,54,53,55,56,58,55,54,54],"lo":53,"hi":57},{"k":"hrv","n":"Heart rate variability","u":"ms","v":41,"d":"$d","p":[52,55,49,0,51,54,50,57,53,48,50,52,47,41],"lo":46,"hi":56},{"k":"spo2","n":"Blood oxygen","u":"%","v":97,"d":"${d.minusDays(1)}","p":[97,96,97,0,98,97,97,96,97,97,98,97,97,0],"lo":96,"hi":98},{"k":"vo2","n":"VO2 max","u":"","v":46.5,"d":"${d.minusDays(6)}","p":[0,0,0,0,0,0,0,46.5,0,0,0,0,0,0]}],"recent":[{"n":"Upper body 1","d":"${d.minusDays(2)}","s":58,"a":"22 sets"},{"n":"Easy run","d":"${d.minusDays(3)}","s":34,"a":"5.4 km"},{"n":"Lower body 2","d":"${d.minusDays(6)}","s":51,"a":"19 sets"}],"drinks":[["coffee","Coffee",95],["espresso","Espresso",63],["tea","Tea",47],["energy","Energy drink, large can",160]],"heat":{"k":"sauna","n":2,"g":5,"last":{"sauna":15,"plunge":2},"week":[2,2700]},"gym":$GYM,"lifts":$LIFTS}}"""
/** Sessions the watch can run by itself: one planned today with a warm-up and a pair, and a routine. */
const val GYM = """[{"id":"p0","name":"Lower body 1","sub":"Planned today","plan":{"id":"home","w":3,"d":1},"items":[{"x":"squat","n":"Barbell back squat","r":120,"st":2.5,"s":[[20,8,0,0,1],[80,5],[80,5],[80,5]]},{"x":"rdl","n":"Romanian deadlift","r":90,"st":2.5,"p":1,"s":[[60,8],[60,8],[60,8]]},{"x":"split","n":"Bulgarian split squat with dumbbells","r":90,"st":2,"ea":1,"s":[[17.5,10],[17.5,10],[17.5,10]]},{"x":"plank","n":"Plank","r":60,"st":2.5,"t":1,"s":[[0,0,45],[0,0,45]]},{"x":"sled","n":"Sled push","r":60,"st":5,"s":[[100,0,0,0.025],[100,0,0,0.025]]},{"x":"press-up","n":"Press-up","r":60,"st":2.5,"s":[[0,15],[0,15]]}]},{"id":"r1","name":"Push day","sub":"Your routine","items":[{"x":"bench","n":"Barbell bench press","r":120,"st":2.5,"s":[[60,8],[60,8],[60,8]]}]}]"""
const val LIFTS = """[{"x":"bench","n":"Barbell bench press","r":120,"st":2.5,"s":[[60,8]]},{"x":"row","n":"Seated cable row","r":90,"st":2.5,"s":[[45,10]]},{"x":"press-up","n":"Press-up","r":60,"st":2.5,"s":[[0,15]]}]"""

/** Draws the tiles with the same code the watch uses, and the app, at the sizes Galaxy watches have. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w226dp-h226dp-round-watch-340dpi")
class FaceTest {
    private val c get() = ApplicationProvider.getApplicationContext<android.app.Application>()
    private val to = System.getProperty("shots")?.let { File(it).apply { mkdirs() } }
    private fun keep(n: String, b: Bitmap) = to?.let { File(it, "$n.png").outputStream().use { o -> b.compress(Bitmap.CompressFormat.PNG, 100, o) } }
    private fun say(json: String?) = Hold.said(c, Post.pack(json, Taps(null)))
    private fun settle() = repeat(20) { shadowOf(Looper.getMainLooper()).idleFor(50, TimeUnit.MILLISECONDS); Thread.sleep(5) }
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
    private fun tile(kind: String, resting: Boolean = false): Pair<Bitmap, List<String>> {
        val m = c.resources.displayMetrics; val dp = (m.widthPixels / m.density).toInt(); val dev = DeviceParameters.Builder().setScreenWidthDp(dp).setScreenHeightDp(dp).setScreenDensity(m.density).setFontScale(c.resources.configuration.fontScale).setScreenShape(DeviceParametersBuilders.SCREEN_SHAPE_ROUND).build()
        val face = Face(c, Hold.glimpse(c), dev, Hold.late(c)); val l = LayoutElementBuilders.Layout.Builder().setRoot(face.draw(kind, resting)).build(); val box = FrameLayout(c).apply { setBackgroundColor(0xFF000000.toInt()) }
        val r = TileRenderer(android.view.ContextThemeWrapper(c, android.R.style.Theme_DeviceDefault), { it.run() }, {}); val f = r.inflateAsync(l, face.pictures("1"), box); settle(); val v = f.get(5, TimeUnit.SECONDS); if (v.parent == null) box.addView(v)
        val n = m.widthPixels; box.measure(View.MeasureSpec.makeMeasureSpec(n, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(n, View.MeasureSpec.EXACTLY)); box.layout(0, 0, n, n); settle()
        val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); box.draw(Canvas(b)); return round(b) to bad(box, kind)
    }
    private fun sheet(name: String): List<String> { val l = KINDS.map { tile(it) }; val s = l[0].first.width; val b = Bitmap.createBitmap(s * 5 + 120, (s + 20) * ((l.size + 4) / 5) + 20, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(0xFF3A4A5A.toInt()); l.forEachIndexed { i, (p, _) -> v.drawBitmap(p, 20f + i % 5 * (s + 20), 20f + i / 5 * (s + 20), null) }; keep(name, b); return l.flatMap { it.second }.map { "$name $it" } }
    private fun check(l: List<String>) { println(l.joinToString("\n")); assertTrue(l.joinToString("\n"), l.isEmpty()) }

    @Test fun tiles() { say(whole()); check(sheet("tiles-44")) }
    @Test @Config(qualifiers = "w203dp-h203dp-round-watch-340dpi") fun tilesSmall() { say(whole()); check(sheet("tiles-40")) }
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun tilesSmallest() { say(whole()); check(sheet("tiles-192")) }
    @Test @Config(qualifiers = "w203dp-h203dp-round-watch-340dpi") fun tilesBigWords() { RuntimeEnvironment.setFontScale(1.24f); say(whole()); check(sheet("tiles-words")) }
    @Test fun tilesEmpty() { check(sheet("tiles-none")); say("""{"v":2,"days":[],"now":{"date":"${LocalDate.now()}"}}"""); check(sheet("tiles-bare")); say(whole(LocalDate.now().minusDays(1))); check(sheet("tiles-stale")) }
    /** What the pages really send (made by js/lib/widget.js), if there is one beside the pictures. */
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun real() { val f = java.io.File(System.getProperty("shots") ?: return, "../real.json"); if (!f.exists()) return; RuntimeEnvironment.setFontScale(1.24f); say(f.readText()); check(sheet("tiles-real")); check(app("app-real")) }
    @Test @Config(qualifiers = "w200dp-h200dp-round-watch-xhdpi") fun previews() { say(whole()); for (k in KINDS.filter { it != "now" }) keep("t_$k", tile(k).first); say(whole(live = live())); keep("t_now", tile("now").first) }

    private fun app(name: String, page: Class<out Page> = MainActivity::class.java): List<String> {
        val a = Robolectric.buildActivity(page).setup().get(); val v = a.window.decorView; settle(); val n = c.resources.displayMetrics.widthPixels; val s = (a.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup).getChildAt(0) as ScrollView
        val all = s.getChildAt(0); val shots = ArrayList<Bitmap>(); val out = ArrayList<String>(); var y = 0
        while (true) { s.scrollTo(0, y); val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); v.draw(Canvas(b)); shots += round(b); if (y == 0 || y >= all.height - n) out += bad(v, "$name at $y", true); if (y >= all.height - n) break; y = (y + (n * 0.72).toInt()).coerceAtMost(all.height - n) }
        val b = Bitmap.createBitmap((n + 20) * 5 + 20, (n + 20) * ((shots.size + 4) / 5) + 20, Bitmap.Config.ARGB_8888); val cv = Canvas(b); cv.drawColor(0xFF3A4A5A.toInt()); shots.forEachIndexed { i, p -> cv.drawBitmap(p, 20f + i % 5 * (n + 20), 20f + i / 5 * (n + 20), null) }; keep(name, b); return out.filter { "cut" in it || " at 0" in it }
    }
    @Test fun rest() {
        val a = Robolectric.buildActivity(PartPage::class.java, android.content.Intent().putExtra("part", "timers").putExtra("rest", 90)).setup().get(); settle(); val left = Rest.left(a)!!; assertEquals(90, left.second); val n = c.resources.displayMetrics.widthPixels
        fun shot(x: String) { val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); a.window.decorView.draw(Canvas(b)); keep(x, round(b)) }; shot("app-rest"); check(bad(a.window.decorView, "rest"))
        val next = shadowOf(c.getSystemService(android.app.AlarmManager::class.java)).nextScheduledAlarm; assertNotNull(next); RestOver().onReceive(a, android.content.Intent()); settle(); assertEquals(null, Rest.left(a)); assertTrue(shadowOf(c.getSystemService(android.os.Vibrator::class.java)).isVibrating); shot("app-over"); check(bad(a.window.decorView, "over"))
    }
    @Test fun water() {
        say(whole()); val at = System.currentTimeMillis(); assertTrue(Hold.once(c, at, at)); assertTrue("two quick presses", Hold.once(c, at, at + 400)); assertFalse("the same press again later", Hold.once(c, at, at + 60_000)); assertTrue(Hold.once(c, at + 5000, at + 6000))
        Hold.tap(c, Taps.water(250)); assertEquals(1450.0, Hold.glimpse(c).water!!.v, 0.0)
        val u = org.json.JSONArray(c.getSharedPreferences("ledger", 0).getString("own", "[]")).getJSONObject(0); val phone = Taps(null); phone.add(JSONObject(u.toString())); Hold.said(c, Post.pack(whole(), phone)); assertEquals("counted once", 1450.0, Hold.glimpse(c).water!!.v, 0.0); assertEquals("[]", c.getSharedPreferences("ledger", 0).getString("own", ""))
    }
    /** One page that does not scroll, and what is cut or over the edge on it. */
    private fun still(page: Class<out Page>, n: String): Pair<Bitmap, List<String>> { val o = Robolectric.buildActivity(page).setup(); settle(); val w = c.resources.displayMetrics.widthPixels; val b = Bitmap.createBitmap(w, w, Bitmap.Config.ARGB_8888); val v = o.get().window.decorView; v.draw(Canvas(b)); val l = bad(v, n); o.pause().stop().destroy(); return round(b) to l }
    private fun workout(name: String) {
        val l = ArrayList<Pair<Bitmap, List<String>>>(); fun clean() { Rest.stop(c); c.getSharedPreferences("ledger", 0).edit().clear().commit() }
        fun state(json: String, after: () -> Unit = {}) { clean(); say(whole(live = json)); after(); val rests = Hold.glimpse(c).live!!.let { it.rest > System.currentTimeMillis() && !it.over && it.sent == 0 }; l += tile("now", rests); l += still(LivePage::class.java, "live") }
        state(live()); state(live(75)); state(live(set = 4)) { Hold.tap(c, Taps.set()) }; state(live(ex = "Bulgarian split squat with dumbbells", what = "2 x 17.5 kg for 10 each side")); state(live(done = true))
        state(live()) { Hold.tap(c, Taps.set()); val p = c.getSharedPreferences("ledger", 0); p.edit().putString("own", org.json.JSONArray(p.getString("own", "[]")).apply { getJSONObject(0).put("at", System.currentTimeMillis() - 60_000) }.toString()).commit(); assertEquals(1, Hold.late(c)) }
        clean(); say(whole()); l += still(LivePage::class.java, "none"); clean(); l += still(ShopPage::class.java, "none")
        val s = l[0].first.width; val b = Bitmap.createBitmap((s + 20) * 7 + 20, (s + 20) * 2 + 20, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(0xFF3A4A5A.toInt()); l.forEachIndexed { i, (p, _) -> v.drawBitmap(p, 20f + i / 2 * (s + 20), 20f + i % 2 * (s + 20), null) }; keep(name, b); check(l.flatMap { it.second })
    }
    @Test fun going() = workout("live-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun liveSmall() { RuntimeEnvironment.setFontScale(1.24f); workout("live-192") }
    @Test fun shopping() { say(whole()); check(app("shop-44", ShopPage::class.java)) }
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun shoppingSmall() { RuntimeEnvironment.setFontScale(1.24f); say(whole()); check(app("shop-192", ShopPage::class.java)) }
    /** A tap stays on the watch, and counts, until the phone says it has it. */
    @Test fun kept() {
        say(whole(live = live())); Hold.tap(c, Taps.set()); Hold.tap(c, Taps.shop("onion", true)); Hold.tap(c, Taps.water(-250)); Hold.glimpse(c).let { assertEquals(3, it.live!!.set); assertEquals(6, it.shop!!.got); assertEquals(950.0, it.water!!.v, 0.0) }
        val late = System.currentTimeMillis() + 20_000; assertEquals("not said at once", 0, Hold.late(c)); assertEquals(3, Hold.late(c, late)); say(whole(live = live())); assertEquals("an older glance does not lose them", 3, Hold.late(c, late))
        val own = org.json.JSONArray(c.getSharedPreferences("ledger", 0).getString("own", "[]")); val phone = Taps(null); for (i in 0 until own.length()) phone.add(JSONObject(own.getJSONObject(i).toString())); Hold.said(c, Post.pack(whole(live = live()), phone)); assertEquals(0, Hold.late(c, late)); assertEquals("counted once", 3, Hold.glimpse(c).live!!.set)
    }
    /** The phone's rest is only counted here once this watch is being used for the workout, and stops when it is skipped there. */
    @Test fun follows() {
        say(whole(live = live(80))); assertEquals(null, Rest.left(c)); Hold.join(c); assertTrue(Rest.live(c)); assertTrue(Rest.left(c)!!.second in 78..81); say(whole(live = live())); assertEquals(null, Rest.left(c)); Rest.start(c, 60); say(whole(live = live())); assertNotNull("one started here is left alone", Rest.left(c))
    }
    @Test fun pressedOnce() { val at = System.currentTimeMillis(); assertTrue(Hold.once(c, at, at, false)); assertFalse("a set is never counted twice", Hold.once(c, at, at + 300, false)) }
    @Test fun faces() {
        val day = LocalDate.now()
        for ((k, cls) in listOf("water", "steps", "food", "protein", "sleep", "next", "week", "streak", "weight", "fat", "now", "ready", "meal", "shop", "budget", "plan", "caf", "heat", "add").zip(COMPS)) {
            val full = said(k, Glimpse(whole())); println("$k: ${full.short} | ${full.long}"); assertTrue(k, full.short!!.length <= 7); for (g in listOf(Glimpse(null), Glimpse("""{"now":{"date":"$day"}}"""), Glimpse(whole(day.minusDays(1))))) assertFalse("null" in said(k, g).long)
            val s = Robolectric.buildService(cls).create().get(); for (t in listOf(ComplicationType.SHORT_TEXT, ComplicationType.LONG_TEXT, ComplicationType.RANGED_VALUE)) { assertNotNull(s.getPreviewData(t)); assertNotNull(s.data(t, Glimpse(null))) }
        }
    }
}
