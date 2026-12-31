package app.ledger.fitness

import android.content.Context
import android.net.Uri
import android.os.ParcelFileDescriptor
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.Asset
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService
import com.google.android.gms.wearable.DataMapItem
import java.io.File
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
    /** Leaves the newest watch app where the watch will find it, squeezed, as it goes over Bluetooth. The watch puts it on by itself. */
    fun update(c: Context): JSONObject {
        val f = File(c.cacheDir, "watch.gz"); val d = java.security.MessageDigest.getInstance("SHA-256")
        try {
            c.assets.open(Send.APK).use { i -> java.util.zip.GZIPOutputStream(f.outputStream()).use { o -> val b = ByteArray(65_536); while (true) { val n = i.read(b); if (n < 0) break; d.update(b, 0, n); o.write(b, 0, n) } } }
            val r = PutDataMapRequest.create(Post.APP).apply { dataMap.putAsset("apk", Asset.createFromFd(ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY))); dataMap.putLong("v", c.packageManager.getPackageInfo(c.packageName, 0).longVersionCode - 1000); dataMap.putString("sum", d.digest().joinToString("") { "%02x".format(it) }); dataMap.putLong("t", System.currentTimeMillis()) }
            Tasks.await(Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent()), 60, TimeUnit.SECONDS); return JSONObject().put("ok", true)
        } finally { f.delete() }
    }
    fun state(c: Context): JSONObject {
        // A phone that once had the watch file on it by mistake can count itself as a watch.
        val me = runCatching { Tasks.await(Wearable.getNodeClient(c).localNode, 5, TimeUnit.SECONDS).id }.getOrNull()
        val near = runCatching { Tasks.await(Wearable.getNodeClient(c).connectedNodes, 5, TimeUnit.SECONDS) }.getOrNull().orEmpty()
        val have = runCatching { Tasks.await(Wearable.getCapabilityClient(c).getCapability(Post.CAN, CapabilityClient.FILTER_ALL), 5, TimeUnit.SECONDS).nodes }.getOrNull().orEmpty().filter { it.id != me }
        val on = have.firstOrNull { it.isNearby } ?: have.firstOrNull() ?: near.firstOrNull()
        val fits = runCatching { Tasks.await(Wearable.getDataClient(c).getDataItems(Uri.parse("wear://*${Post.FITS}")), 5, TimeUnit.SECONDS).let { b -> b.mapNotNull { it.data }.map { JSONObject(String(it)) }.firstOrNull().also { b.release() } } }.getOrNull()
        return JSONObject().put("fits", fits ?: JSONObject()).put("new", if (Send.has(c)) c.packageManager.getPackageInfo(c.packageName, 0).longVersionCode - 1000 else 0).put("node", on != null).put("app", have.isNotEmpty()).put("name", on?.displayName ?: "")
    }
}

/** Recordings from the watch, kept as files until the pages have them in the log. */
object Runs {
    private fun dir(c: Context) = File(c.filesDir, "runs").apply { mkdirs() }
    private fun p(c: Context) = c.getSharedPreferences("runs", Context.MODE_PRIVATE)
    private val name = Regex("w\\d{10,16}")
    @Synchronized fun keep(c: Context, id: String, text: String) {
        if (!name.matches(id)) return; JSONObject(text); val f = File(dir(c), "$id.new"); f.writeText(text); f.renameTo(File(dir(c), "$id.json"))
        p(c).edit().putString("had", (had(c).filter { it != id } + id).takeLast(60).joinToString(",")).commit()
    }
    /** The ones that have arrived, whether or not the pages have taken them, so the watch can stop offering them. */
    fun had(c: Context): List<String> = p(c).getString("had", "").orEmpty().split(',').filter { it.isNotEmpty() }
    @Synchronized fun waiting(c: Context): String = dir(c).listFiles { f -> f.name.endsWith(".json") }.orEmpty().sortedBy { it.name }.take(5).joinToString(",", "[", "]") { it.readText() }
    /** The pages have it in the log now. */
    @Synchronized fun taken(c: Context, id: String) { if (name.matches(id)) File(dir(c), "$id.json").delete() }
}

/** Takes what was tapped on the watch. The watch leaves each tap where it can be found later, so one made out of reach still arrives, and it is only cleared once it is kept here. */
class WatchPost : WearableListenerService() {
    override fun onDataChanged(l: DataEventBuffer) {
        var any = false; var ran = false
        for (e in l) if (e.type == DataEvent.TYPE_CHANGED && e.dataItem.uri.path.orEmpty().startsWith(Post.RUN + "/")) runCatching {
            val uri = e.dataItem.uri; val a = DataMapItem.fromDataItem(e.dataItem).dataMap.getAsset("run") ?: return@runCatching
            val b = Tasks.await(Wearable.getDataClient(this).getFdForAsset(a), 40, TimeUnit.SECONDS).inputStream.use { it.readBytes() }; Runs.keep(this, uri.lastPathSegment!!, String(Post.loosen(b))); ran = true; Wearable.getDataClient(this).deleteDataItems(uri)
        }
        if (ran) { runCatching { Tasks.await(Wearable.getDataClient(this).putDataItem(PutDataRequest.create(Post.GLANCE).setData(Store.pack(this).toByteArray()).setUrgent()), 5, TimeUnit.SECONDS) }; Widgets.heard?.invoke() }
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
