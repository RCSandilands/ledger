package app.ledger.fitness.watch

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Post
import app.ledger.fitness.objects
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService
import java.util.concurrent.TimeUnit
import java.time.LocalDate
import java.util.UUID
import java.util.concurrent.Executors
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** What the phone last sent, and what has been tapped here that it has not said it has. */
object Hold {
    private fun p(c: Context) = c.getSharedPreferences("ledger", Context.MODE_PRIVATE)
    private fun pack(c: Context) = p(c).getString("pack", null)
    private fun own(c: Context) = runCatching { JSONArray(p(c).getString("own", "[]")) }.getOrNull().objects()
    /** Taps the phone has had time to answer and has not, most likely because it is out of reach. */
    @Synchronized fun late(c: Context, now: Long = System.currentTimeMillis()) = Post.unseen(pack(c), own(c)).count { now - it.optLong("at") > 5000 }
    private val soon = android.os.Handler(android.os.Looper.getMainLooper())
    @Volatile var changed: (() -> Unit)? = null

    @Synchronized fun glimpse(c: Context, day: LocalDate = LocalDate.now()) = Post.open(pack(c), own(c), day, Walk.get(c, day))
    /** Changes whenever anything shown would. */
    @Synchronized fun mark(c: Context) = "${pack(c)}${own(c)}${LocalDate.now()}".hashCode().toString(36)

    fun said(c: Context, text: String) {
        synchronized(this) { if (text == pack(c)) return; val late = LocalDate.now().minusDays(7).toString(); p(c).edit().putString("pack", text).putString("own", JSONArray(Post.unseen(text, own(c)).filter { it.optString("date") > late || it.optString("k") in listOf("gym", "heat") && it.optString("date") > LocalDate.now().minusDays(60).toString() }).toString()).commit() }
        Kept.had(c, Post.runs(text)); Walk.on(c); follow(c); refresh(c)
    }
    /** Remembers that this watch is being used for the workout, so it should count the rests too. */
    fun join(c: Context) { p(c).edit().putLong("join", System.currentTimeMillis()).commit(); follow(c) }
    /** Counts down the same rest as the phone. A rest that was skipped here is not started again. */
    private fun follow(c: Context) {
        val x = glimpse(c).live; val now = System.currentTimeMillis(); val end = x?.rest ?: 0
        if (x != null && !x.done && end > now + 1500 && end < now + 900_000) { if (now - p(c).getLong("join", 0) < 3_600_000 && p(c).getLong("rest", 0) != end) { p(c).edit().putLong("rest", end).commit(); Rest.start(c, ((end - now) / 1000.0).roundToInt(), true) } }
        else if (Rest.live(c)) Rest.stop(c)
    }
    /** Kept here first, then left where the phone will find it, however long that takes. */
    fun tap(c: Context, t: JSONObject) {
        t.put("u", UUID.randomUUID().toString()); synchronized(this) { p(c).edit().putString("own", JSONArray(own(c) + t).toString()).commit() }
        if (t.optString("k") == "set") p(c).edit().putLong("join", System.currentTimeMillis()).commit()
        leave(c, t); refresh(c); val app = c.applicationContext; soon.postDelayed({ if (late(app) > 0) refresh(app) }, 6000)
    }
    private fun leave(c: Context, t: JSONObject) { runCatching { Wearable.getDataClient(c).putDataItem(PutDataRequest.create("${Post.TAP}/${t.getString("u")}").setData(t.toString().toByteArray()).setUrgent()) } }
    /** Looks for anything that was missed, when the app is opened. Leaving a tap twice changes nothing, as each has its own name. */
    fun catchUp(c: Context) {
        own(c).forEach { leave(c, it) }; Kept.late(c); Fit.look(c); Walk.on(c)
        runCatching { Wearable.getDataClient(c).getDataItems(Uri.parse("wear://*${Post.GLANCE}")).addOnSuccessListener { b -> val t = b.mapNotNull { it.data }.map { String(it) }.firstOrNull(); b.release(); if (t != null) said(c, t) } }
    }
    /** A tile may be asked for again with the same press. Two quick presses are two; the same one a while later is not another. */
    @Synchronized fun once(c: Context, made: Long, now: Long = System.currentTimeMillis(), twice: Boolean = true): Boolean {
        val last = p(c).getLong("press", 0); val at = p(c).getLong("pressAt", 0); if (made < last || made == last && (now - at > 2500 || !twice)) return false
        p(c).edit().putLong("press", made).putLong("pressAt", now).commit(); return true
    }
    /** For something that changed on the watch alone. */
    fun redraw(c: Context) = refresh(c)
    private val asks = Executors.newSingleThreadExecutor()
    /** The page in front changes first. The tiles and watch faces are asked to follow away from the main thread, as that is a lot of asking. */
    private fun refresh(c: Context) {
        val app = c.applicationContext; changed?.invoke()
        asks.execute {
            runCatching { TILES.forEach { TileService.getUpdater(app).requestUpdate(it) } }
            runCatching { COMPS.forEach { ComplicationDataSourceUpdateRequester.create(app, ComponentName(app, it)).requestUpdateAll() } }
        }
    }
}

/** Hears from the phone, whether or not the app is open. */
class Ear : WearableListenerService() {
    override fun onDataChanged(l: DataEventBuffer) { for (e in l) if (e.type == DataEvent.TYPE_CHANGED && e.dataItem.uri.path == Post.GLANCE) e.dataItem.data?.let { Hold.said(this, String(it)) } else if (e.type == DataEvent.TYPE_CHANGED && e.dataItem.uri.path == Post.APP) runCatching { Fit.look(this).get(5, TimeUnit.MINUTES) } }
}
