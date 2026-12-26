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

private val KINDS = listOf("today", "next", "water", "food", "sleep", "body", "week", "rest")
fun whole(d: LocalDate = LocalDate.now()) = """{"v":2,"accent":"#F4C02E","days":[{"date":"$d","top":"Today, week 3 of 12","big":"Lower body 1","sub":"9 exercises, about 50 minutes","kind":"train"},{"date":"${d.plusDays(1)}","top":"","big":"Rest day","sub":"","kind":"rest"},{"date":"${d.plusDays(2)}","top":"","big":"Upper body 2","sub":"8 exercises, about 45 minutes","kind":"train"}],"now":{"date":"$d","kcal":[645,2300],"prot":[39,150],"carb":[105,250],"fat":[11,75],"water":[1200,2000],"steps":[6000,8000],"sleep":{"h":6.5,"goal":8,"deep":62,"rem":95,"light":210,"awake":23,"score":78,"from":"23:20","to":"06:40"},"train":[0,1],"week":{"done":2,"goal":4,"days":[0,0,1,0,1,0,0],"today":5},"streak":7,"weight":{"kg":70,"d":-0.6,"pts":[71.9,71.5,71.6,71.0,70.7,70.9,70.4,70.2,70]},"body":{"date":"${d.minusDays(2)}","kg":70,"fat":18.2,"muscle":33.1,"pts":{"fat":[19,18.2],"muscle":[32,33.1]}},"habits":[{"id":"x","name":"Stretch","done":false},{"id":"y","name":"Read for ten minutes","done":true},{"id":"z","name":"No screens after ten","done":false}],"ready":{"v":82,"word":"Good to go"},"muscles":["Chest"]}}"""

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
        fun look(x: View, l: Int, t: Int) { if (x.visibility != View.VISIBLE) return; val a = l + x.left; val y = t + x.top
            if (x is TextView && x.text.isNotEmpty() && x.layout != null) { val m = x.layout; if ((0 until m.lineCount).any { m.getEllipsisCount(it) > 0 }) out += "$n '${x.text}' cut"
                for (i in 0 until m.lineCount) for (px in listOf(m.getLineLeft(i), m.getLineRight(i))) for (py in listOf(m.getLineTop(i) + m.getLineAscent(i) * -0.15f, m.getLineBaseline(i).toFloat())) if ((!top || y + x.height < r) && hypot(a + x.paddingLeft + px - r, y + x.paddingTop + py - r) > r - 2) out += "$n '${x.text}' over the edge" }
            if (x is ViewGroup) for (i in 0 until x.childCount) look(x.getChildAt(i), a - x.scrollX, y - x.scrollY) }
        look(v, 0, 0); return out.distinct()
    }
    private fun tile(kind: String): Pair<Bitmap, List<String>> {
        val m = c.resources.displayMetrics; val dp = (m.widthPixels / m.density).toInt(); val dev = DeviceParameters.Builder().setScreenWidthDp(dp).setScreenHeightDp(dp).setScreenDensity(m.density).setFontScale(c.resources.configuration.fontScale).setScreenShape(DeviceParametersBuilders.SCREEN_SHAPE_ROUND).build()
        val face = Face(c, Hold.glimpse(c), dev); val l = LayoutElementBuilders.Layout.Builder().setRoot(face.draw(kind)).build(); val box = FrameLayout(c).apply { setBackgroundColor(0xFF000000.toInt()) }
        val r = TileRenderer(android.view.ContextThemeWrapper(c, android.R.style.Theme_DeviceDefault), { it.run() }, {}); val f = r.inflateAsync(l, face.pictures("1"), box); settle(); val v = f.get(5, TimeUnit.SECONDS); if (v.parent == null) box.addView(v)
        val n = m.widthPixels; box.measure(View.MeasureSpec.makeMeasureSpec(n, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(n, View.MeasureSpec.EXACTLY)); box.layout(0, 0, n, n); settle()
        val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); box.draw(Canvas(b)); return round(b) to bad(box, kind)
    }
    private fun sheet(name: String): List<String> { val l = KINDS.map { tile(it) }; val s = l[0].first.width; val b = Bitmap.createBitmap(s * 4 + 100, s * 2 + 60, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(0xFF3A4A5A.toInt()); l.forEachIndexed { i, (p, _) -> v.drawBitmap(p, 20f + i % 4 * (s + 20), 20f + i / 4 * (s + 20), null) }; keep(name, b); return l.flatMap { it.second }.map { "$name $it" } }
    private fun check(l: List<String>) { println(l.joinToString("\n")); assertTrue(l.joinToString("\n"), l.isEmpty()) }

    @Test fun tiles() { say(whole()); check(sheet("tiles-44")) }
    @Test @Config(qualifiers = "w203dp-h203dp-round-watch-340dpi") fun tilesSmall() { say(whole()); check(sheet("tiles-40")) }
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun tilesSmallest() { say(whole()); check(sheet("tiles-192")) }
    @Test @Config(qualifiers = "w203dp-h203dp-round-watch-340dpi") fun tilesBigWords() { RuntimeEnvironment.setFontScale(1.24f); say(whole()); check(sheet("tiles-words")) }
    @Test fun tilesEmpty() { check(sheet("tiles-none")); say("""{"v":2,"days":[],"now":{"date":"${LocalDate.now()}"}}"""); check(sheet("tiles-bare")); say(whole(LocalDate.now().minusDays(1))); check(sheet("tiles-stale")) }
    /** What the pages really send (made by js/lib/widget.js), if there is one beside the pictures. */
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun real() { val f = java.io.File(System.getProperty("shots") ?: return, "../real.json"); if (!f.exists()) return; RuntimeEnvironment.setFontScale(1.24f); say(f.readText()); check(sheet("tiles-real")); check(app("app-real")) }
    @Test @Config(qualifiers = "w200dp-h200dp-round-watch-xhdpi") fun previews() { say(whole()); for (k in KINDS) keep("t_$k", tile(k).first) }

    private fun app(name: String): List<String> {
        val a = Robolectric.buildActivity(MainActivity::class.java).setup().get(); val v = a.window.decorView; settle(); val n = c.resources.displayMetrics.widthPixels; val s = (a.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup).getChildAt(0) as ScrollView
        val all = s.getChildAt(0); val shots = ArrayList<Bitmap>(); val out = ArrayList<String>(); var y = 0
        while (true) { s.scrollTo(0, y); val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); v.draw(Canvas(b)); shots += round(b); if (y == 0 || y >= all.height - n) out += bad(v, "$name at $y", true); if (y >= all.height - n) break; y = (y + (n * 0.72).toInt()).coerceAtMost(all.height - n) }
        val b = Bitmap.createBitmap((n + 20) * 5 + 20, (n + 20) * ((shots.size + 4) / 5) + 20, Bitmap.Config.ARGB_8888); val cv = Canvas(b); cv.drawColor(0xFF3A4A5A.toInt()); shots.forEachIndexed { i, p -> cv.drawBitmap(p, 20f + i % 5 * (n + 20), 20f + i / 5 * (n + 20), null) }; keep(name, b); return out.filter { "cut" in it || " at 0" in it }
    }
    @Test fun page() { say(whole()); check(app("app-44")) }
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun pageSmall() { RuntimeEnvironment.setFontScale(1.24f); say(whole()); check(app("app-192")) }
    @Test fun pageEmpty() { check(app("app-none")) }
    @Test fun rest() {
        val a = Robolectric.buildActivity(MainActivity::class.java, android.content.Intent().putExtra("rest", 90)).setup().get(); settle(); val left = Rest.left(a)!!; assertEquals(90, left.second); val n = c.resources.displayMetrics.widthPixels
        fun shot(x: String) { val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); a.window.decorView.draw(Canvas(b)); keep(x, round(b)) }; shot("app-rest"); check(bad(a.window.decorView, "rest"))
        val next = shadowOf(c.getSystemService(android.app.AlarmManager::class.java)).nextScheduledAlarm; assertNotNull(next); RestOver().onReceive(a, android.content.Intent()); settle(); assertEquals(null, Rest.left(a)); assertTrue(shadowOf(c.getSystemService(android.os.Vibrator::class.java)).isVibrating); shot("app-over"); check(bad(a.window.decorView, "over"))
    }
    @Test fun water() {
        say(whole()); val at = System.currentTimeMillis(); assertTrue(Hold.once(c, at, at)); assertTrue("two quick presses", Hold.once(c, at, at + 400)); assertFalse("the same press again later", Hold.once(c, at, at + 60_000)); assertTrue(Hold.once(c, at + 5000, at + 6000))
        Hold.tap(c, Taps.water(250)); assertEquals(1450.0, Hold.glimpse(c).water!!.v, 0.0)
        val u = org.json.JSONArray(c.getSharedPreferences("ledger", 0).getString("own", "[]")).getJSONObject(0); val phone = Taps(null); phone.add(JSONObject(u.toString())); Hold.said(c, Post.pack(whole(), phone)); assertEquals("counted once", 1450.0, Hold.glimpse(c).water!!.v, 0.0); assertEquals("[]", c.getSharedPreferences("ledger", 0).getString("own", ""))
    }
    @Test fun faces() {
        val day = LocalDate.now()
        for ((k, cls) in listOf("water", "steps", "food", "protein", "sleep", "next", "week", "streak", "weight", "fat").zip(COMPS)) {
            val full = said(k, Glimpse(whole())); println("$k: ${full.short} | ${full.long}"); assertTrue(k, full.short!!.length <= 7); for (g in listOf(Glimpse(null), Glimpse("""{"now":{"date":"$day"}}"""), Glimpse(whole(day.minusDays(1))))) assertFalse("null" in said(k, g).long)
            val s = Robolectric.buildService(cls).create().get(); for (t in listOf(ComplicationType.SHORT_TEXT, ComplicationType.LONG_TEXT, ComplicationType.RANGED_VALUE)) { assertNotNull(s.getPreviewData(t)); assertNotNull(s.data(t, Glimpse(null))) }
        }
    }
}
