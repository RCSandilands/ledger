package app.ledger.fitness

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class SamTest {
    private val z = ZoneOffset.ofHours(1)
    private fun h(k: String, from: String, to: String = from, vararg v: Pair<String, Double>) = Held(k, Instant.parse(from), Instant.parse(to), z, v.toMap())
    private fun JSONArray.of(d: String) = (0 until length()).map { getJSONArray(it) }.firstOrNull { it.getString(0) == d }

    @Test fun scans() {
        val j = Sam.days(listOf(
            h("body", "2026-06-01T07:00:00Z", v = arrayOf("kg" to 80.0, "fat" to 20.0, "muscleShare" to 44.0, "bmr" to 1700.0, "water" to 43.0)), h("body", "2026-06-01T18:00:00Z", v = arrayOf("kg" to 81.0, "fat" to 0.0, "bmr" to 1500.0)),
            h("body", "2026-06-02T23:30:00Z", v = arrayOf("kg" to 80.5, "muscle" to 35.5, "muscleShare" to 44.0))))
        val a = j.getJSONArray("comp").of("2026-06-01")!!.getJSONObject(1); assertEquals("the last weight", 81.0, a.getDouble("kg"), 0.0); assertEquals("a plain weigh-in keeps the scan", 20.0, a.getDouble("fat"), 0.0); assertEquals(1700.0, a.getDouble("bmr"), 0.0); assertEquals("a share of the weight it was measured with", 35.2, a.getDouble("muscle"), .001); assertFalse(a.has("lean"))
        assertEquals("its own time zone", 35.5, j.getJSONArray("comp").of("2026-06-03")!!.getJSONObject(1).getDouble("muscle"), 0.0)
    }
    @Test fun nights() {
        val j = Sam.days(listOf(h("skin", "2026-06-01T21:00:00Z", "2026-06-02T05:00:00Z", "c" to 34.0), h("skin", "2026-06-02T05:10:00Z", "2026-06-02T06:00:00Z", "c" to 35.0), h("bp", "2026-06-02T09:00:00Z", v = arrayOf("sys" to 120.0, "dia" to 80.0)), h("bp", "2026-06-02T19:00:00Z", v = arrayOf("sys" to 130.0, "dia" to 82.0)),
            h("night", "2026-06-01T21:00:00Z", "2026-06-02T05:00:00Z", "score" to 82.0), h("apnea", "2026-06-01T21:00:00Z", "2026-06-02T05:00:00Z", "is" to 2.0), h("apnea", "2026-06-02T05:00:00Z", "2026-06-02T06:00:00Z", "is" to 1.0), h("irr", "2026-06-02T12:00:00Z")), listOf(LocalDate.parse("2026-06-02") to 77.0, LocalDate.parse("2026-06-03") to 0.0))
        assertEquals("the morning it ended on", 34.5, j.getJSONArray("skin").of("2026-06-02")!!.getDouble(1), 0.0); assertEquals(125.0, j.getJSONArray("sys").of("2026-06-02")!!.getDouble(1), 0.0); assertEquals(81.0, j.getJSONArray("dia").of("2026-06-02")!!.getDouble(1), 0.0); assertEquals(82.0, j.getJSONArray("score").of("2026-06-02")!!.getDouble(1), 0.0); assertEquals(2.0, j.getJSONArray("apnea").of("2026-06-02")!!.getDouble(1), 0.0); assertFalse(j.has("irr")); assertEquals(1, j.getJSONArray("sen").length())
        assertEquals(0, Sam.days(emptyList()).length())
    }
    @Test fun reasons() { assertEquals(listOf("closed", "closed", "no", "child", "app", "old", "start", "busy", "busy"), listOf(2003, 1002, 2000, 2005, 3000, 3001, 3003, 9000, null).map(Sam::why)) }
    @Test fun who() {
        fun g(me: String?) = Glimpse(JSONObject(sample()).apply { if (me != null) getJSONObject("now").put("me", JSONObject(me)) }.toString(), today = DAY.plusDays(3)).who
        val w = g("""{"cm":168,"sex":"female","age":36,"kg":61.3}""")!!; assertEquals(168.0, w.cm, 0.0); assertFalse(w.male); assertEquals(36, w.age); assertEquals(61.3, w.kg, 0.0); assertEquals("no weight yet", 0.0, g("""{"cm":180,"sex":"male","age":30}""")!!.kg, 0.0); assertNull(g("""{"cm":0,"sex":"male","age":30}""")); assertNull(g(null))
    }
    @Test fun readings() {
        val t = Taps(null); assertTrue(t.add(Taps.read(mapOf("spo2" to 97.0), 5, DAY))); assertTrue(t.add(Taps.ecg("A".repeat(5000), 9.4, 125, 6, DAY))); assertFalse(t.add(Taps.read(emptyMap(), 7, DAY))); assertFalse(t.add(Taps.ecg("A".repeat(20_000), 9.4, 125, 8, DAY))); assertTrue(t.add(Taps.water(250, 9, DAY)))
        assertEquals("they wait for the pages", 3, Taps(t.toString()).shown.size); val back = JSONObject(Post.pack(sample(), t)); assertEquals("and are not sent back to the watch", 1, back.getJSONArray("taps").length()); assertEquals(1450.0, Glimpse(sample(), t.shown, DAY).water!!.v, 0.0)
    }
}
