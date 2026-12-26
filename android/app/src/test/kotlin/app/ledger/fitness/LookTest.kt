package app.ledger.fitness

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.util.Base64
import android.util.SizeF
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import java.io.ByteArrayOutputStream
import java.io.File
import java.time.LocalDate
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Draws every widget at the sizes a home screen gives it, checks no words are cut off where they should not be, and keeps the pictures if -Dshots says where. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], qualifiers = "w411dp-h891dp-420dpi")
class LookTest {
    private val c: Context get() = ApplicationProvider.getApplicationContext()
    private val to = System.getProperty("shots")?.let { File(it).apply { mkdirs() } }
    private fun fake(): String { // Something the shape of the muscle map, unless a real one is given.
        File(to ?: File("."), "../map.png").takeIf { it.exists() }?.let { return Base64.encodeToString(it.readBytes(), Base64.NO_WRAP) }
        val b = Bitmap.createBitmap(640, 400, Bitmap.Config.ARGB_8888); val v = Canvas(b); val p = Paint(1)
        for (x in listOf(200f, 440f)) { p.color = 0xFF354A43.toInt(); v.drawCircle(x, 50f, 34f, p); v.drawRoundRect(x - 60, 92f, x + 60, 230f, 30f, 30f, p); v.drawRoundRect(x - 95, 96f, x - 66, 230f, 14f, 14f, p); v.drawRoundRect(x + 66, 96f, x + 95, 230f, 14f, 14f, p); v.drawRoundRect(x - 56, 236f, x - 6, 390f, 20f, 20f, p); v.drawRoundRect(x + 6, 236f, x + 56, 390f, 20f, 20f, p); p.color = 0xFFF4C02E.toInt(); v.drawRoundRect(x - 50, 100f, x + 50, 145f, 18f, 18f, p) }
        return Base64.encodeToString(ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray(), Base64.NO_WRAP)
    }
    private fun say(json: String) = Store.said(c, JSONObject(json).put("pics", JSONObject().put("map", fake())).toString())
    private val now get() = LocalDate.now().let { sample(it.toString(), first = it.toString()) }

    private fun shot(k: Kind, w: Float, h: Float): Pair<Bitmap, List<String>> {
        val d = c.resources.displayMetrics.density; val v = Widgets.views(c, k, Store.glimpse(c), listOf(SizeF(w, h))).apply(c, FrameLayout(c)); val pw = (w * d).toInt(); val ph = (h * d).toInt()
        v.measure(View.MeasureSpec.makeMeasureSpec(pw, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(ph, View.MeasureSpec.EXACTLY)); v.layout(0, 0, pw, ph)
        val b = Bitmap.createBitmap(pw, ph, Bitmap.Config.ARGB_8888); val cv = Canvas(b); cv.clipPath(Path().apply { addRoundRect(0f, 0f, pw.toFloat(), ph.toFloat(), 24 * d, 24 * d, Path.Direction.CW) }); v.draw(cv)
        val bad = ArrayList<String>(); val at = IntArray(2)
        fun look(x: View, l: Int, t: Int) { if (x.visibility != View.VISIBLE) return; val a = l + x.left; val y = t + x.top; if (x.width > 0 && (a < 0 || y < 0 || a + x.width > pw + 1 || y + x.height > ph + 1)) bad += "${x.javaClass.simpleName} outside"
            if (x is TextView && x.text.isNotEmpty()) { val lay = x.layout; if (x.height < lay.height - 1) bad += "'${x.text}' squashed"; if ((0 until lay.lineCount).any { lay.getEllipsisCount(it) > 0 }) bad += "'${x.text}' cut" }
            if (x is ViewGroup) for (i in 0 until x.childCount) look(x.getChildAt(i), a, y) }
        look(v, 0, 0); return b to bad
    }
    private fun keep(name: String, b: Bitmap) = to?.let { File(it, "$name.png").outputStream().use { o -> b.compress(Bitmap.CompressFormat.PNG, 100, o) } }
    private fun sheet(name: String, back: Int, sizes: List<SizeF>, kinds: List<Kind> = Widgets.KINDS): List<String> {
        val bad = ArrayList<String>(); val all = kinds.map { k -> k to sizes.map { s -> shot(k, s.width, s.height).also { (_, l) -> l.forEach { bad += "$name ${k.id} ${s.width.toInt()}x${s.height.toInt()}: $it" } }.first } }
        val gap = 30; val w = sizes.indices.sumOf { i -> all[0].second[i].width + gap } + gap; val h = all.sumOf { it.second.maxOf { b -> b.height } + gap } + gap; val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); val v = Canvas(b); v.drawColor(back); var y = gap
        for ((_, l) in all) { var x = gap; for (i in l) { v.drawBitmap(i, x.toFloat(), y.toFloat(), null); x += i.width + gap }; y += l.maxOf { it.height } + gap }
        keep(name, Bitmap.createScaledBitmap(b, w / 2, h / 2, true)); return bad
    }
    private val small = listOf(SizeF(155f, 72f), SizeF(155f, 170f), SizeF(250f, 72f)); private val large = listOf(SizeF(250f, 170f), SizeF(355f, 80f), SizeF(355f, 190f)); private val tall = listOf(SizeF(355f, 390f), SizeF(170f, 390f))

    @Test fun dark() { say(now); val bad = sheet("dark-small", 0xFF3A4A5A.toInt(), small) + sheet("dark-large", 0xFF3A4A5A.toInt(), large) + sheet("dark-tall", 0xFF3A4A5A.toInt(), tall); println(bad.joinToString("\n")); assertTrue(bad.joinToString("\n"), bad.none { "outside" in it || "squashed" in it }) }
    @Test fun light() { say(LocalDate.now().toString().let { sample(it, true, it) }); sheet("light-small", 0xFFB9C7D6.toInt(), small); sheet("light-large", 0xFFB9C7D6.toInt(), large) }
    @Test fun bigWords() { RuntimeEnvironment.setFontScale(1.3f); say(now); val bad = sheet("words-small", 0xFF3A4A5A.toInt(), small) + sheet("words-large", 0xFF3A4A5A.toInt(), large); println(bad.joinToString("\n")); assertTrue(bad.joinToString("\n"), bad.none { "outside" in it || "squashed" in it }) }
    @Test fun nothing() { for ((n, s) in listOf("new" to null, "bare" to """{"v":2,"days":[],"now":{"date":"${LocalDate.now()}"}}""", "stale" to LocalDate.now().minusDays(1).toString().let { sample(it, first = it) })) { if (s != null) Store.said(c, s) ; val bad = sheet("none-$n", 0xFF3A4A5A.toInt(), listOf(SizeF(155f, 72f), SizeF(155f, 170f), SizeF(250f, 170f))); println(bad.joinToString("\n")); assertTrue(bad.joinToString("\n"), bad.none { "outside" in it || "squashed" in it || "null" in it }) } }
    /** The oldest phones Ledger runs on only take one size, and know fewer of the calls. */
    @Test @Config(sdk = [26, 30]) fun oldPhones() { say(now); val bad = sheet("old-${android.os.Build.VERSION.SDK_INT}", 0xFF3A4A5A.toInt(), listOf(SizeF(155f, 72f), SizeF(250f, 170f))); assertTrue(bad.joinToString("\n"), bad.none { "outside" in it || "squashed" in it }) }
    /** What the pages really send (made by js/lib/widget.js), if there is one beside the pictures. */
    @Test @Config(fontScale = 1.3f) fun real() { val f = java.io.File(System.getProperty("shots") ?: return, "../real.json"); if (!f.exists()) return; say(f.readText()); val bad = sheet("real", 0xFF3A4A5A.toInt(), small + large); assertTrue(bad.joinToString("\n"), bad.isEmpty()) }
    /** The pictures the widget picker shows. */
    @Test @Config(qualifiers = "w411dp-h891dp-xhdpi") fun picker() { say(now); for (k in Widgets.KINDS) keep("p_${k.id}", shot(k, k.w, k.h).first) }
    @Test fun opens() { say(now); val got = Widgets.KINDS.associate { k ->
        val v = Widgets.views(c, k, Store.glimpse(c), listOf(SizeF(340f, 180f))).apply(c, FrameLayout(c)); val app = org.robolectric.Shadows.shadowOf(c.applicationContext as android.app.Application); val to = LinkedHashSet<String>()
        fun press(x: View) { if (x.hasOnClickListeners()) { x.performClick(); while (true) to += (app.nextStartedActivity ?: break).getStringExtra("to") ?: "none" }; if (x is ViewGroup) for (i in 0 until x.childCount) press(x.getChildAt(i)) }
        press(v); k.id to to.joinToString() }
        assertTrue("$got", got == mapOf("today" to "today", "rings" to "today", "next" to "train", "water" to "today", "food" to "food", "sleep" to "sleep", "body" to "wellbeing", "steps" to "wellbeing", "week" to "week", "muscles" to "progress", "quick" to "today, train, scan, add, record", "habits" to "today")) }
    @Test fun tapped() { say(now); WidgetReceiver().onReceive(c, android.content.Intent("tap").setData(android.net.Uri.parse("ledger:water/250"))); WidgetReceiver().onReceive(c, android.content.Intent("tap").setData(android.net.Uri.parse("ledger:habit/on/x"))); val g = Store.glimpse(c); assertTrue(g.water!!.v == 1450.0 && g.habits.first().done); assertTrue(Store.take(c).startsWith("[{\"k\":\"water\",\"ml\":250")); assertTrue(Store.take(c) == "[]") }
}
