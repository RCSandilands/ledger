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
}
