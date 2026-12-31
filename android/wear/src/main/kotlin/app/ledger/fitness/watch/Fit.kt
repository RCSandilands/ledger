package app.ledger.fitness.watch

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import app.ledger.fitness.Post
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import java.io.File
import java.io.InputStream
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit
import java.util.zip.GZIPInputStream
import org.json.JSONObject

/**
 * Puts a newer Ledger on the watch when the phone sends one over Bluetooth. Android itself checks that it carries the
 * same key as the one that is here, and that it is not older, before anything is changed.
 */
object Fit {
    private const val NOTE = 15
    private val work = Executors.newSingleThreadExecutor()
    private fun p(c: Context) = c.getSharedPreferences("fit", Context.MODE_PRIVATE)
    fun mine(c: Context): Long = c.packageManager.getPackageInfo(c.packageName, 0).longVersionCode
    /** Whether Android lets it install apps. Nothing waits on this: without it, Android says so on the watch, with a button to the setting. */
    fun able(c: Context) = c.packageManager.canRequestPackageInstalls()
    /** Not in the middle of anything, as putting it on closes Ledger for a moment. */
    fun busy(c: Context) = Go.is_ in listOf("on", "off", "rest") || Go.open(c).isNotEmpty() || Lift.on(c) || Going.get(c) != null || Rest.left(c) != null

    /** Tells the phone which version this is and how an update is going: "", got, busy, tap, or a reason it did not work. */
    fun say(c: Context, s: String = p(c).getString("s", "").orEmpty()) {
        p(c).edit().putString("s", s).commit(); val o = JSONObject().put("v", mine(c)).put("s", s).put("can", able(c))
        runCatching { Wearable.getDataClient(c).putDataItem(PutDataRequest.create(Post.FITS).setData(o.toString().toByteArray()).setUrgent()) }
    }
    /** Looks for one that the phone has left, away from the main thread. */
    fun look(c: Context): Future<*> { val app = c.applicationContext; return work.submit { runCatching { find(app) }.onFailure { android.util.Log.w("Ledger", "The update", it); if (p(app).getString("s", "") == "got") say(app, "fail") } } }
    private fun find(c: Context) {
        val d = Wearable.getDataClient(c); val b = Tasks.await(d.getDataItems(Uri.parse("wear://*${Post.APP}")), 20, TimeUnit.SECONDS); val x = b.map { it.freeze() }.firstOrNull(); b.release(); if (x == null) return say(c, if (p(c).getString("s", "") == "tap") "tap" else "")
        val m = DataMapItem.fromDataItem(x).dataMap; val v = m.getLong("v"); val at = m.getLong("t")
        if (v <= mine(c)) { d.deleteDataItems(x.uri); return say(c, "") }
        if (p(c).getLong("tried", 0) == at) return if (p(c).getString("s", "") == "got" && c.packageManager.packageInstaller.mySessions.isEmpty()) say(c, "fail") else say(c); if (busy(c)) return say(c, "busy");
        val f = File(c.cacheDir, "new.apk")
        try {
            val a = m.getAsset("apk") ?: return say(c, "fail"); Tasks.await(d.getFdForAsset(a), 4, TimeUnit.MINUTES).inputStream.use { i -> GZIPInputStream(i).use { g -> f.outputStream().use { g.copyTo(it) } } }
            if (sum(f) != m.getString("sum")) return say(c, "fail"); if (busy(c)) return say(c, "busy"); say(c, "got")
            p(c).edit().putLong("tried", at).commit(); f.inputStream().use { install(c, it, f.length()) }
        } finally { f.delete() }
    }
    fun sum(f: File): String = MessageDigest.getInstance("SHA-256").let { d -> f.inputStream().use { i -> val b = ByteArray(65_536); while (true) { val n = i.read(b); if (n < 0) break; d.update(b, 0, n) } }; d.digest().joinToString("") { "%02x".format(it) } }

    /** Asks Android to put it on. From Wear OS 3.5 an app may update itself without a question; if there is one, `Fitted` shows it. */
    fun install(c: Context, i: InputStream, size: Long) {
        val m = c.packageManager.packageInstaller; m.mySessions.forEach { runCatching { m.abandonSession(it.sessionId) } }
        val o = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setAppPackageName(c.packageName); setSize(size); if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) }
        m.openSession(m.createSession(o)).use { s -> s.openWrite("ledger", 0, size).use { w -> i.copyTo(w); s.fsync(w) }; s.commit(PendingIntent.getBroadcast(c, 15, Intent(c, Fitted::class.java), PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0).intentSender) }
    }
    @SuppressLint("MissingPermission")
    internal fun ask(c: Context, i: Intent) {
        val n = c.getSystemService(NotificationManager::class.java); n.createNotificationChannel(NotificationChannel("update", "Updates", NotificationManager.IMPORTANCE_HIGH)); val open = PendingIntent.getActivity(c, 15, i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        runCatching { n.notify(NOTE, NotificationCompat.Builder(c, "update").setSmallIcon(R.drawable.ic_watch).setContentTitle("Ledger update").setContentText("Tap to put it on your watch").setContentIntent(open).setAutoCancel(true).build()) }; runCatching { c.startActivity(i) }
    }
    internal fun done(c: Context) { c.getSystemService(NotificationManager::class.java).cancel(NOTE) }
}
/** What came of it. A good one never gets here, as Ledger is replaced before it could be told. */
class Fitted : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE); android.util.Log.i("Ledger", "The update: $s ${i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}")
        if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) { @Suppress("DEPRECATION") val x = i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return Fit.say(c, "fail"); Fit.ask(c, x); return Fit.say(c, "tap") }
        if (s != PackageInstaller.STATUS_SUCCESS) { Fit.done(c); Fit.say(c, when (s) { PackageInstaller.STATUS_FAILURE_STORAGE -> "room"; PackageInstaller.STATUS_FAILURE_CONFLICT -> "sign"; PackageInstaller.STATUS_FAILURE_ABORTED -> "no"; else -> "fail" }) }
    }
}
/** The first thing the new one does: tell the phone, and draw the tiles again. */
class Renewed : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { if (i.action != Intent.ACTION_MY_PACKAGE_REPLACED) return; Fit.done(c); Fit.say(c, ""); Fit.look(c); Hold.redraw(c) } }
