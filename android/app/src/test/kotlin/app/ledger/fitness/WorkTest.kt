package app.ledger.fitness

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import androidx.test.core.app.ApplicationProvider
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The workout on the lock screen: what it says, its countdown and its buttons. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class WorkTest {
    private val c: Context get() = ApplicationProvider.getApplicationContext()
    private val m get() = c.getSystemService(NotificationManager::class.java)
    private fun said(rest: Long = 0, held: Long = 0, done: Boolean = false, hold: Long = 0) = JSONObject().put("to", "workout").put("start", System.currentTimeMillis() - 600_000).put("held", held).put("n", 4).put("of", 11).put("t", "Pec Deck").put("s", "Set 2 of 3, 50 kg × 8").put("done", done).put("rest", rest).put("hold", hold).put("what", "Plank").toString()
    private fun note(id: Int = 4): Notification? = m.activeNotifications.firstOrNull { it.id == id }?.notification
    private fun buttons(n: Notification) = n.actions.orEmpty().map { it.title.toString() }
    private fun words(n: Notification) = listOf(Notification.EXTRA_TITLE, Notification.EXTRA_TEXT).map { n.extras.getCharSequence(it).toString() }
    private fun alarms() = shadowOf(c.getSystemService(AlarmManager::class.java)).scheduledAlarms.size

    @Before fun start() { Alerts.channels(c) }
    @After fun end() { Widgets.heard = null }

    @Test fun `the clock counts up between sets and anyone can see it on the lock screen`() {
        Alerts.work(c, said()); Alerts.training(c); val n = note()!!
        assertEquals(listOf("Pec Deck", "Set 2 of 3, 50 kg × 8"), words(n)); assertEquals(listOf("Set done"), buttons(n)); assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility)
        assertTrue(n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER)); assertFalse(n.extras.getBoolean(Notification.EXTRA_CHRONOMETER_COUNT_DOWN)); assertTrue(n.extras.getBoolean("android.requestPromotedOngoing")); assertTrue(n.flags and Notification.FLAG_ONGOING_EVENT != 0)
        assertTrue(n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT).toString().endsWith("4 of 11 sets done")); assertEquals(NotificationManager.IMPORTANCE_DEFAULT, m.getNotificationChannel("workout").importance); assertNull(m.getNotificationChannel("workout").sound); assertEquals(0, alarms())
    }
    @Test fun `a rest counts down, can be made longer or skipped, and says when it is over`() {
        val end = System.currentTimeMillis() + 90_000; Alerts.work(c, said(rest = end)); Alerts.training(c); var n = note()!!
        assertEquals(listOf("Pec Deck", "Rest, then set 2 of 3, 50 kg × 8"), words(n)); assertEquals(end, n.`when`); assertTrue(n.extras.getBoolean(Notification.EXTRA_CHRONOMETER_COUNT_DOWN)); assertEquals(listOf("Skip rest", "+30 seconds"), buttons(n)); assertEquals(1, alarms())
        Alerts.pressed(c, "more"); assertEquals(end + 30_000, note()!!.`when`); Alerts.pressed(c, "skip"); n = note()!!; assertEquals("Set 2 of 3, 50 kg × 8", words(n)[1]); assertEquals(0, alarms())
        val t = JSONArray(Store.take(c)); assertEquals(listOf(30, 0), (0 until t.length()).map { t.getJSONObject(it).getInt("add") })
        Alerts.work(c, said(rest = System.currentTimeMillis() + 5000)); Alerts.restOver(c); assertEquals("Rest is over", words(note(1)!!)[0]); assertEquals(listOf("Set done"), buttons(note()!!))
    }
    @Test fun `the end of a rest is announced once, whichever notices first`() {
        Alerts.work(c, said(rest = System.currentTimeMillis() - 40)); Alerts.heard(c, said()); assertEquals("Rest is over", words(note(1)!!)[0])
        m.cancel(1); Alerts.heard(c, said()); assertNull(note(1))
    }
    @Test fun `set done goes to the pages, and is kept if they have gone`() {
        Alerts.work(c, said()); var asked = 0; Widgets.heard = { asked++ }; Alerts.pressed(c, "set"); assertEquals(1, asked); assertEquals("set", JSONArray(Store.take(c)).getJSONObject(0).getString("k")); assertEquals("Set 2 of 3, 50 kg × 8", words(note()!!)[1])
        Widgets.heard = null; Alerts.pressed(c, "set"); assertTrue(words(note()!!)[1].startsWith("Set noted")); assertTrue(buttons(note()!!).isEmpty()); assertEquals(1, JSONArray(Store.take(c)).length())
        AlertReceiver().let { c.sendBroadcast(Intent(c, it::class.java).setAction("work.set")) }
    }
    @Test fun `paused, finished and nothing open`() {
        Alerts.work(c, said(held = System.currentTimeMillis())); Alerts.training(c); assertTrue(words(note()!!)[1].startsWith("Paused")); assertTrue(buttons(note()!!).isEmpty())
        Alerts.work(c, said(done = true)); Alerts.training(c); assertTrue(buttons(note()!!).isEmpty())
        Alerts.heard(c, ""); assertNull(note()); Alerts.training(c); assertNull(note())
    }
    private fun heat(first: Long, then: String = "[]") = JSONObject().put("to", "heat").put("kind", "heat").put("start", System.currentTimeMillis() - 5000).put("n", 0).put("of", 2).put("t", "Sauna").put("s", "Finished").put("done", true).put("rest", 0).put("hold", first).put("total", 600).put("what", "Sauna").put("say", "Round 1 of 2").put("then", JSONArray(then)).toString()
    @Test fun `a sauna timer goes on to each part by itself, and says when it is over`() {
        val now = System.currentTimeMillis(); Alerts.work(c, heat(now + 60_000, """[{"hold":${now + 180_000},"total":120,"what":"Time out","say":"Round 2 of 2 is next"},{"hold":${now + 780_000},"total":600,"what":"Sauna","say":"Round 2 of 2"}]""")); Alerts.training(c)
        assertEquals(listOf("Sauna", "Round 1 of 2"), words(note()!!)); assertTrue(buttons(note()!!).isEmpty()); Alerts.restOver(c); assertEquals(listOf("Time out", "Round 2 of 2 is next"), words(note()!!)); assertEquals(now + 180_000, note()!!.`when`); assertEquals("Round done", words(note(1)!!)[0]); assertEquals(1, alarms())
        Alerts.restOver(c); assertEquals("Back in", words(note(1)!!)[0]); assertEquals("Sauna", words(note()!!)[0]); Alerts.restOver(c); assertNull(note()); assertEquals(listOf("Time", "Sauna is done"), words(note(1)!!)); assertEquals(0, alarms())
    }
    @Test fun `a sauna that ran out is announced even if the pages noticed first`() { Alerts.work(c, heat(System.currentTimeMillis() - 50)); Alerts.heard(c, ""); assertEquals("Time", words(note(1)!!)[0]); assertNull(note()) }

    private fun day(lock: String) = JSONObject(full(java.time.LocalDate.now().toString(), first = java.time.LocalDate.now().toString())).apply { getJSONObject("now").put("lock", JSONArray(lock)).put("count", JSONObject().put("name", "Hyrox").put("date", java.time.LocalDate.now().plusDays(12).toString())) }.toString()
    @Test fun `today is on the lock screen only when asked for, and makes way for a workout`() {
        Alerts.work(c, ""); Alerts.glance(c, day("[]")); assertNull(note(8)); Alerts.glance(c, day("""["next","water","steps","count"]""")); val n = note(8)!!; println(words(n)); println(n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT))
        assertTrue(words(n)[1].contains("steps") && words(n)[1].contains("12 days to go")); assertEquals(1, buttons(n).size); assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility)
        Alerts.work(c, said()); Alerts.training(c); assertNull(note(8)); Alerts.heard(c, ""); assertTrue(note(8) != null); m.cancel(8); Alerts.gone(c); Alerts.today(c); assertNull(note(8))
    }
    @Test fun `the locked screen says the same as the notification and its buttons work`() {
        fun all(v: android.view.View): List<android.widget.TextView> = if (v is android.view.ViewGroup) (0 until v.childCount).flatMap { all(v.getChildAt(it)) } else listOfNotNull((v as? android.widget.TextView)?.takeIf { it.visibility == 0 })
        var opened = 0; val f = Face(c, { Alerts.pressed(c, it, true) }, { opened++ }) { true }; fun seen() = all(f).map { it.text.toString() }
        Alerts.work(c, said(rest = System.currentTimeMillis() + 90_000)); f.draw(); println(seen()); assertTrue(seen().containsAll(listOf("1:30", "Rest", "Pec Deck", "Set 2 of 3, 50 kg × 8", "4 of 11 sets done", "Skip rest", "+30 seconds")))
        all(f).first { it.text == "Skip rest" }.performClick(); assertTrue(seen().containsAll(listOf("Workout", "10:00", "Set done"))); assertNull("no notification over the top of it", note()); all(f).first { it.text == "Open Ledger" }.performClick(); assertEquals(1, opened)
        Alerts.work(c, ""); f.draw(); assertTrue("Nothing is running" in seen())
    }
    /** Nothing of Ledger but the countdown may be seen or pressed while the phone is locked. */
    @Test fun `only the countdown shows while locked`() {
        val k = shadowOf(c.getSystemService(android.app.KeyguardManager::class.java)); val a = org.robolectric.Robolectric.buildActivity(MainActivity::class.java).setup(); val act = a.get(); val frame = (act.findViewById<android.view.ViewGroup>(android.R.id.content)).getChildAt(0) as android.view.ViewGroup; fun faces() = (0 until frame.childCount).count { frame.getChildAt(it) is Face }
        k.setKeyguardLocked(true); a.pause().stop().restart().start().resume(); assertEquals("nothing open, so it stays behind the lock", false, shadowOf(act).showWhenLocked)
        k.setKeyguardLocked(false); a.pause().resume(); assertEquals(0, faces()); Alerts.work(c, JSONObject(said()).put("big", true).toString()); a.pause().stop(); a.restart().start().resume(); assertEquals(true, shadowOf(act).showWhenLocked); assertEquals(0, faces())
        k.setKeyguardLocked(true); a.pause().stop(); assertEquals("covered before it can be woken", 1, faces()); a.restart().start().resume(); assertEquals(1, faces()); assertEquals(android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS, frame.getChildAt(0).importantForAccessibility)
        k.setKeyguardLocked(false); a.pause().resume(); assertEquals(0, faces()); Alerts.work(c, said()); a.pause().resume(); assertEquals("turned off", false, shadowOf(act).showWhenLocked)
    }
}
