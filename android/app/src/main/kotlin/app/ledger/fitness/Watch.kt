package app.ledger.fitness

import android.content.Context
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService
import java.util.concurrent.TimeUnit
import org.json.JSONObject

/** Keeps the watch app up to date. Phones without a watch, or without Google's services, are left alone. */
object Watch {
    /** Play services keeps this and passes it on when the watch is next in reach. The same thing twice is not sent again. */
    fun send(c: Context, then: () -> Unit = {}) {
        runCatching {
            val b = Store.pack(c).toByteArray(); if (b.size > 95_000) return then()
            Wearable.getDataClient(c).putDataItem(PutDataRequest.create(Post.GLANCE).setData(b).setUrgent()).addOnCompleteListener { then() }
        }.onFailure { then() }
    }
    fun state(c: Context): JSONObject {
        val near = runCatching { Tasks.await(Wearable.getNodeClient(c).connectedNodes, 5, TimeUnit.SECONDS) }.getOrNull().orEmpty()
        val have = runCatching { Tasks.await(Wearable.getCapabilityClient(c).getCapability(Post.CAN, CapabilityClient.FILTER_ALL), 5, TimeUnit.SECONDS).nodes }.getOrNull().orEmpty()
        val on = have.firstOrNull { it.isNearby } ?: have.firstOrNull() ?: near.firstOrNull()
        return JSONObject().put("node", on != null).put("app", have.isNotEmpty()).put("name", on?.displayName ?: "")
    }
}

/** Takes what was tapped on the watch. The watch leaves each tap where it can be found later, so one made out of reach still arrives, and it is only cleared once it is kept here. */
class WatchPost : WearableListenerService() {
    override fun onDataChanged(l: DataEventBuffer) {
        var any = false
        for (e in l) if (e.type == DataEvent.TYPE_CHANGED && e.dataItem.uri.path.orEmpty().startsWith(Post.TAP + "/")) {
            val uri = e.dataItem.uri; val t = runCatching { JSONObject(String(e.dataItem.data!!)) }.getOrNull()
            if (t != null && Store.tap(this, t.put("u", uri.lastPathSegment))) any = true
            // Tell the watch it is counted before taking its copy away.
            runCatching { Tasks.await(Wearable.getDataClient(this).putDataItem(PutDataRequest.create(Post.GLANCE).setData(Store.pack(this).toByteArray()).setUrgent()), 5, TimeUnit.SECONDS) }
            Wearable.getDataClient(this).deleteDataItems(uri)
        }
        if (!any) return
        Widgets.redraw(this); val pages = Widgets.heard ?: return; val before = Store.heard.get(); pages()
        // Stays up until the pages have answered, so the watch hears about the next set even with the phone in a pocket.
        for (i in 1..40) { if (Store.heard.get() != before) return; Thread.sleep(100) }
    }
}
