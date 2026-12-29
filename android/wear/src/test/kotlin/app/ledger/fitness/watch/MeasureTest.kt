package app.ledger.fitness.watch

import android.content.Context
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
import app.ledger.fitness.Who
import java.io.File
import java.util.Base64
import java.util.concurrent.TimeUnit
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.sin
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A made-up heartbeat at 60 a minute, with mains hum and a slow drift on top. */
fun beat(i: Int, hum: Double = .08): Float {
    val t = i / 500.0; val p = t % 1.0
    fun g(at: Double, w: Double, a: Double) = a * exp(-(p - at) * (p - at) / (2 * w * w))
    return (g(.2, .025, .12) - g(.345, .01, .12) + g(.37, .011, 1.1) - g(.4, .011, .22) + g(.6, .045, .28) + hum * sin(2 * PI * 50 * t) + .4 * sin(2 * PI * .15 * t)).toFloat()
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w226dp-h226dp-round-watch-340dpi")
class MeasureTest {
    private val c get() = ApplicationProvider.getApplicationContext<android.app.Application>()
    private val to = System.getProperty("shots")?.let { File(it).apply { mkdirs() } }
    private class Fake(val say: (Bit) -> Unit) : Probe { val began = ArrayList<Pair<What, Who?>>(); var stops = 0; var shut = false; override fun start(w: What, who: Who?) { began += w to who }; override fun stop() { stops++ }; override fun close() { shut = true } }
    private lateinit var fake: Fake
    private val real = MeasurePage.open
    @After fun clean() { MeasurePage.open = real; Go.is_ = "" }
    private fun idle(ms: Long = 300) = shadowOf(Looper.getMainLooper()).idleFor(ms, TimeUnit.MILLISECONDS)
    private fun page(me: Boolean = true, kg: Boolean = true): MeasurePage {
        Hold.said(c, Post.pack(JSONObject(whole()).apply { if (me) getJSONObject("now").put("me", JSONObject().put("cm", 175).put("sex", "male").put("age", 34).apply { if (kg) put("kg", 80.0) }) }.toString(), Taps(null)))
        shadowOf(c).grantPermissions(What.BODY.need); MeasurePage.open = { _: Context, say: (Bit) -> Unit -> Fake(say).also { fake = it } }
        return Robolectric.buildActivity(MeasurePage::class.java).setup().get().also { idle(); fake.say(Bit.Can(What.entries.toSet())); idle() }
    }
    private fun all(v: View): List<View> = listOf(v) + if (v is ViewGroup) (0 until v.childCount).flatMap { all(v.getChildAt(it)) } else emptyList()
    private fun MeasurePage.words() = all(window.decorView).filterIsInstance<TextView>().joinToString(" | ") { it.text }
    private fun MeasurePage.tap(t: String) { val v = all(window.decorView).firstOrNull { it.isClickable && (it.contentDescription?.startsWith(t) == true || it is TextView && it.text == t || all(it).any { x -> x is TextView && x.text == t }) } ?: error("no $t in ${words()}"); v.performClick(); idle() }
    private fun sent() = org.json.JSONArray(c.getSharedPreferences("ledger", 0).getString("own", "[]")).let { l -> (0 until l.length()).map(l::getJSONObject) }.filter { it.optString("k") in listOf("read", "ecg") }
    private val scan = mapOf("fat" to 21.234, "smm" to 34.56, "bw" to 44.1, "bmr" to 1688.0, "lean" to 63.02)

    @Test fun body() {
        val a = page(); assertEquals("list", a.at); a.tap("Body composition"); assertEquals("safe", a.at); assertTrue(a.words().contains("pacemaker")); a.tap("That is fine for me"); assertEquals("kg", a.at); a.tap("Half a kilo more"); assertTrue(a.words().contains("80.5 kg")); a.tap("Start")
        assertEquals("run", a.at); assertEquals(80.5, fake.began.last().second!!.kg, .001)
        fake.say(Bit.Body(7, 0.0, emptyMap())); assertTrue(a.words().contains("top button")); idle(2500); assertEquals("set going again", 2, fake.began.size)
        fake.say(Bit.Body(0, 40.0, mapOf("fat" to 0.0))); assertTrue(a.words().contains("Hold it there")); assertTrue(sent().isEmpty()); fake.say(Bit.Body(0, 100.0, scan)); idle(); assertEquals("done", a.at)
        val v = sent().single().getJSONObject("v"); assertEquals(21.2, v.getDouble("fat"), 0.0); assertEquals(34.6, v.getDouble("smm"), 0.0); assertEquals("a weight they changed goes too", 80.5, v.getDouble("kg"), 0.0); assertTrue(a.words().contains("34.6 kg")); assertEquals(1, fake.stops)
        a.tap("Done"); a.tap("Body composition"); assertEquals("the warning is read once", "kg", a.at); a.tap("Start"); fake.say(Bit.Body(18, 0.0, emptyMap())); assertEquals("bad", a.at); a.tap("Back"); assertEquals("list", a.at)
    }
    @Test fun slow() { val a = page(); a.getSharedPreferences("measure", 0).edit().putBoolean("safe", true).commit(); a.tap("Body composition"); a.tap("Start"); fake.say(Bit.Body(0, 40.0, scan)); fake.say(Bit.Body(0, 60.0, scan)); idle(1000); assertEquals("run", a.at); idle(3000); assertEquals("a result with no last word still counts", "done", a.at); assertTrue("a weight left as it was is not sent", !sent().single().getJSONObject("v").has("kg")) }
    @Test fun late() { val a = page(); a.tap("Blood oxygen"); idle(46_000); assertEquals("bad", a.at); assertTrue(sent().isEmpty()); a.tap("Try again"); fake.say(Bit.Ox(-4, 0)); assertTrue(a.words().contains("You moved")); a.tap("Try again"); fake.say(Bit.Ox(0, 0)); fake.say(Bit.Ox(2, 97)); assertEquals("done", a.at); assertEquals(97.0, sent().single().getJSONObject("v").getDouble("spo2"), 0.0) }
    @Test fun skin() { val a = page(); a.tap("Skin temperature"); fake.say(Bit.Skin(false, 0.0)); assertEquals("run", a.at); fake.say(Bit.Skin(true, 33.26)); assertEquals(33.3, sent().single().getJSONObject("v").getDouble("skint"), 0.0) }
    @Test fun nobody() { val a = page(me = false); a.tap("Body composition"); assertEquals("who", a.at); assertTrue(a.words().contains("height")); val b = page(kg = false); b.getSharedPreferences("measure", 0).edit().putBoolean("safe", true).commit(); b.tap("Body composition"); b.tap("Start"); fake.say(Bit.Body(0, 100.0, scan)); assertEquals("a weight never given before is sent", 70.0, sent().single().getJSONObject("v").getDouble("kg"), 0.0) }
    @Test fun ecg() {
        val a = page(); a.tap("ECG trace"); var i = 0; fun feed(secs: Int, off: Int = 0) { repeat(secs * 50) { fake.say(Bit.Ecg(off, FloatArray(10) { beat(i++) }, -5f, 5f)) } }
        feed(1, 5); assertTrue(a.words().contains("Touch the top button")); feed(12); assertTrue(a.words().contains("Keep still")); feed(1, 5); feed(29); assertEquals("a finger lifted starts it again", "run", a.at); feed(3); assertEquals("done", a.at)
        val t = sent().single(); assertEquals(125, t.getInt("hz")); val b = Base64.getDecoder().decode(t.getString("v")); assertTrue("${b.size}", b.size in 3700..3760); val v = b.map { it * t.getDouble("uv") / 1000 }; val tops = v.indices.filter { k -> v[k] > .6 && k > 0 && k < v.size - 1 && v[k] >= v[k - 1] && v[k] > v[k + 1] }; assertTrue("a peak a second, ${tops.size}", tops.size in 29..31); assertTrue("the drift is gone", abs(v.average()) < .05); assertTrue(t.toString().length < 6000)
        assertTrue(a.words().contains("Samsung Health Monitor"))
    }
    @Test fun hum() { val on = Trace.smooth(FloatArray(5000) { (.5 * sin(2 * PI * 50 * it / 500)).toFloat() }); assertTrue(on.all { abs(it) < .001 }); assertEquals(0, Trace.smooth(FloatArray(3)).size); assertEquals(0, Trace.ready(FloatArray(0)).size) }
    @Test fun heavy() { val a = page(); a.tap("ECG trace"); repeat(200) { fake.say(Bit.Ecg(0, FloatArray(10) { 6f }, -5f, 5f)) }; assertTrue(a.words().contains("Press more lightly")) }
    @Test fun shut() {
        val a = page(); a.tap("Blood oxygen"); fake.say(Bit.Bad("closed")); assertEquals("bad", a.at); assertTrue(a.words().contains("approved")); a.tap("Back"); val f = fake; a.tap("ECG trace"); shadowOf(c).denyPermissions(What.BODY.need); a.tap("Stop"); a.finish(); Robolectric.flushForegroundThreadScheduler()
        fake.say(Bit.Can(emptySet())); assertTrue(a.words().contains("none of the sensors")); assertEquals(f, fake)
    }
    @Test fun recording() { Go.is_ = "on"; Hold.said(c, Post.pack(whole(), Taps(null))); var n = 0; MeasurePage.open = { _, say -> n++; Fake(say).also { fake = it } }; val a = Robolectric.buildActivity(MeasurePage::class.java).setup().get(); idle(); assertEquals("a run keeps the sensors", 0, n); assertTrue(a.words().contains("Finish your recording")) }
    @Test fun sweat() { val l = lines() + "z 1790001900000 640"; assertEquals(640.0, Tally.of(Sort.RUN, 186, null, emptyList(), l).sweat, 0.0); assertEquals(0.0, Tally.of(Sort.RUN, 186, null, emptyList(), lines() + "z 1 9").sweat, 0.0); assertEquals(640, Tally.pack(Tally.of(Sort.RUN, 186, null, emptyList(), l), "w1790000000000", l, null).getInt("sweat")) }

    /** Words that would fall off the round edge once scrolled to, and buttons too small to press. */
    private fun bad(v: View, n: String): List<String> { val r = v.width / 2f; val roll = all(v).any { it is ScrollView }; return all(v).filter { it.isShown && it.width > 0 }.flatMap { x -> val p = IntArray(2).also(x::getLocationInWindow); val o = ArrayList<String>()
        if (x is TextView && x.text.isNotEmpty()) { val y = x.layout; if (y != null && (0 until y.lineCount).any { y.getEllipsisCount(it) > 0 }) o += "$n: cut short ${x.text}"; if (!roll && y != null) { for (i in 0 until y.lineCount) for (dx in listOf(y.getLineLeft(i), y.getLineRight(i))) for (dy in listOf(y.getLineTop(i) - y.getLineAscent(i) * .15f, y.getLineBaseline(i).toFloat())) if (hypot(p[0] + x.totalPaddingLeft + dx - r, p[1] + x.totalPaddingTop + dy - r) > r - 2) o += "$n: off the edge ${x.text}" } else if (p[0] < 0 || p[0] + x.width > v.width) o += "$n: too wide ${x.text}" }
        if (!roll && x.isClickable && x.hasOnClickListeners() && p[1] + x.height > v.height - 4) o += "$n: past the bottom ${x.contentDescription}"
        if (x.isClickable && x !is ScrollView && (x.height < 43 * c.resources.displayMetrics.density)) o += "$n: small ${x.contentDescription}"; o }.distinct() }
    private fun round(b: Bitmap) = b.also { val r = it.width / 2f; for (y in 0 until it.height) for (x in 0 until it.width) if (hypot(x - r + .5f, y - r + .5f) > r) it.setPixel(x, y, 0xFF3A4A5A.toInt()) }
    private fun shot(v: View): Bitmap { val n = c.resources.displayMetrics.widthPixels; val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); v.draw(Canvas(b)); return round(b) }
    private fun look(name: String) {
        val l = ArrayList<Bitmap>(); val out = ArrayList<String>(); val a = page(); fun s(n: String, down: Boolean = false) { idle(); l += shot(a.window.decorView); out += bad(a.window.decorView, n); if (down) all(a.window.decorView).filterIsInstance<ScrollView>().firstOrNull()?.let { it.scrollTo(0, 9999); idle(); l += shot(a.window.decorView) } }
        s("list", true); a.tap("Body composition"); s("safe", true); a.tap("That is fine for me"); s("kg"); a.tap("Start"); s("start"); fake.say(Bit.Body(0, 62.0, emptyMap())); s("hold"); fake.say(Bit.Body(4, 0.0, emptyMap())); s("hint"); fake.say(Bit.Body(0, 100.0, scan)); s("scan", true); a.tap("Done")
        a.tap("ECG trace"); var i = 0; repeat(9 * 50) { fake.say(Bit.Ecg(0, FloatArray(10) { beat(i++) }, -5f, 5f)) }; s("ecg"); repeat(24 * 50) { fake.say(Bit.Ecg(0, FloatArray(10) { beat(i++) }, -5f, 5f)) }; s("ecg done", true); a.tap("Done"); a.tap("Blood oxygen"); fake.say(Bit.Ox(2, 97)); s("ox", true); a.tap("Done"); a.tap("Skin temperature"); fake.say(Bit.Bad("closed")); s("closed", true)
        val sz = l[0].width; val across = 5; val b = Bitmap.createBitmap((sz + 20) * across + 20, (sz + 20) * ((l.size + across - 1) / across) + 20, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(0xFF3A4A5A.toInt()); l.forEachIndexed { k, p -> v.drawBitmap(p, 20f + k % across * (sz + 20), 20f + k / across * (sz + 20), null) }; to?.let { File(it, "$name.png").outputStream().use { o -> b.compress(Bitmap.CompressFormat.PNG, 100, o) } }
        assertTrue(out.joinToString("\n"), out.isEmpty())
    }
    @Test fun big() = look("measure-44")
    @Test @Config(qualifiers = "w192dp-h192dp-round-watch-xhdpi") fun small() { RuntimeEnvironment.setFontScale(1.24f); look("measure-192") }
}

/** The watch file opened on a phone, by mistake. */
@RunWith(RobolectricTestRunner::class)
@org.robolectric.annotation.GraphicsMode(org.robolectric.annotation.GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w384dp-h854dp-xhdpi")
class PhoneTest {
    @Test fun says() {
        org.robolectric.Shadows.shadowOf(RuntimeEnvironment.getApplication().packageManager).setSystemFeature("android.hardware.type.watch", false)
        val a = org.robolectric.Robolectric.buildActivity(MainActivity::class.java).setup().get(); val l = ArrayList<String>()
        fun walk(v: android.view.View) { if (v is android.widget.TextView) { l += v.text.toString(); assertTrue("cut off: ${v.text}", (0 until v.lineCount).all { v.layout.getEllipsisCount(it) == 0 }) }; if (v is android.view.ViewGroup) for (i in 0 until v.childCount) walk(v.getChildAt(i)) }
        val v = a.window.decorView; walk(v); assertTrue(l.toString(), l.any { it.contains("watch app") } && l.any { it.contains("Do not uninstall") })
        System.getProperty("shots")?.let { val b = android.graphics.Bitmap.createBitmap(v.width, v.height, android.graphics.Bitmap.Config.ARGB_8888); v.draw(android.graphics.Canvas(b)); java.io.File(it, "phone.png").outputStream().use { o -> b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, o) } }
    }
}
