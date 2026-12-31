package app.ledger.fitness

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.Build
import android.os.SystemClock
import java.io.File
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import java.util.ArrayDeque
import org.json.JSONArray
import org.json.JSONObject

/** Sends the watch app, which is packed inside this one, to a watch on the same wifi. */
object Send {
    private const val APK = "watch/Ledger-Watch.apk"
    /** How much has gone, from 0 to 1. */
    @Volatile private var gone = 0f
    private fun p(c: Context) = c.getSharedPreferences("send", Context.MODE_PRIVATE)
    private fun key(c: Context) = AdbKey.of(File(c.noBackupFilesDir, "watch.key"))
    /** False in a copy of Ledger that was built without the watch app. */
    fun has(c: Context) = runCatching { c.assets.open(APK).close() }.isSuccess
    fun state(c: Context): JSONObject = JSONObject().put("has", has(c)).put("knows", p(c).getString("host", "").orEmpty())
    fun seen(f: Finder?): JSONObject = (f?.found() ?: JSONObject()).put("sent", gone.toDouble())

    /** Only an address inside this home, written as numbers. */
    fun near(host: String): Boolean = Regex("\\d{1,3}(\\.\\d{1,3}){3}").matches(host) && runCatching { InetAddress.getByName(host).let { it.isSiteLocalAddress || it.isLinkLocalAddress } }.getOrDefault(false)
    fun bad(why: String) = JSONObject().put("ok", false).put("why", why)
    private fun told(what: () -> JSONObject): JSONObject = try { what() } catch (e: AdbOops) { android.util.Log.w("Ledger", "The watch: ${e.message}", e); bad(e.why) } catch (e: Exception) { android.util.Log.w("Ledger", "The watch", e); bad("fail") }

    fun pair(c: Context, host: String, port: Int, code: String): JSONObject {
        if (!near(host) || port !in 1..65535) return bad("where"); if (!Regex("\\d{6}").matches(code)) return bad("code")
        return told { Adb.pair(host, port, code, key(c)); p(c).edit().putString("host", host).apply(); JSONObject().put("ok", true) }
    }
    /** Checks that it is a watch, then sends the app and opens it there. */
    @Synchronized fun go(c: Context, host: String, port: Int): JSONObject {
        if (!near(host) || port !in 1..65535) return bad("where"); gone = 0f
        return told {
            Adb.join(host, port, key(c)).use { l ->
                if ("watch" !in l.run("getprop ro.build.characteristics")) return@told bad("watch")
                val name = l.run("getprop ro.product.model").trim().take(40)
                val f = File(c.cacheDir, "watch.apk")
                try {
                    c.assets.open(APK).use { i -> f.outputStream().use { i.copyTo(it) } }; val all = f.length()
                    f.inputStream().use { l.install(it, all) { n -> gone = n.toFloat() / all } }
                } finally { f.delete() }
                runCatching { l.run("am start -n app.ledger.fitness/app.ledger.fitness.watch.MainActivity") }
                p(c).edit().putString("host", host).apply(); JSONObject().put("ok", true).put("name", name)
            }
        }
    }
}

/** Listens for watches with Wireless debugging on. They say where they are on the wifi, so nobody has to copy numbers. */
class Finder(c: Context, private val ask: ((NsdServiceInfo, NsdManager.ResolveListener) -> Unit)? = null) {
    private val nsd = c.getSystemService(NsdManager::class.java)
    private val here = HashMap<String, Triple<String, String, Int>>()
    private val queue = ArrayDeque<NsdServiceInfo>(); private var asked: NsdServiceInfo? = null; private var turn = 0; private var since = 0L; private var busy = false; private var on = false
    private val ears = listOf("_adb-tls-pairing._tcp", "_adb-tls-connect._tcp").associateWith { type -> object : NsdManager.DiscoveryListener {
        override fun onServiceFound(s: NsdServiceInfo) = heard(s)
        override fun onServiceLost(s: NsdServiceInfo) { synchronized(queue) { queue.removeAll { it.serviceName == s.serviceName }; if (asked?.serviceName == s.serviceName) asked = null }; synchronized(here) { here.remove(id(type, s.serviceName)) } }
        override fun onStartDiscoveryFailed(t: String?, e: Int) {}
        override fun onStopDiscoveryFailed(t: String?, e: Int) {}
        override fun onDiscoveryStarted(t: String?) {}
        override fun onDiscoveryStopped(t: String?) {}
    } }
    private fun id(type: String, name: String) = (if ("pairing" in type) "p " else "j ") + name
    internal fun heard(s: NsdServiceInfo) { synchronized(queue) { queue.add(s) }; next() }
    /** Android looks up one at a time, so the rest wait their turn. */
    private fun next() {
        val my: Int
        val s = synchronized(queue) { if (busy || !on) return; val s = queue.poll() ?: return; busy = true; since = SystemClock.elapsedRealtime(); asked = s; my = ++turn; s }
        fun done() { if (synchronized(queue) { (turn == my && busy).also { if (it) busy = false } }) next() }
        val told = object : NsdManager.ResolveListener {
            // Tried again in a second, after any others.
            override fun onResolveFailed(i: NsdServiceInfo, e: Int) { synchronized(queue) { if (turn == my) since -= 5000 } }
            override fun onServiceResolved(i: NsdServiceInfo) {
                val a = (if (Build.VERSION.SDK_INT >= 34) i.hostAddresses.firstOrNull { it is Inet4Address } else null) ?: i.host
                if (a is Inet4Address && !mine(a)) synchronized(here) { here[id(s.serviceType, i.serviceName)] = Triple(if ("pairing" in s.serviceType) "pair" else "join", a.hostAddress!!, i.port) }
                done()
            }
        }
        @Suppress("DEPRECATION") runCatching { if (ask != null) ask.invoke(s, told) else nsd.resolveService(s, told) }.onFailure { synchronized(queue) { if (turn == my) since -= 5000 } }
    }
    private fun mine(a: InetAddress) = runCatching { NetworkInterface.getByInetAddress(a) != null }.getOrDefault(false)
    fun start(): Finder { on = true; ears.forEach { (t, l) -> runCatching { nsd.discoverServices(t, NsdManager.PROTOCOL_DNS_SD, l) } }; return this }
    fun stop() { on = false; ears.values.forEach { runCatching { nsd.stopServiceDiscovery(it) } } }
    /** Android can leave a look-up without any answer, such as when the watch has just gone to sleep. After a few seconds it is put to the back and the next one has its turn. */
    private fun unstick() { if (synchronized(queue) { (busy && SystemClock.elapsedRealtime() - since > 6000).also { if (it) { busy = false; asked?.let(queue::add) } } }) next() }
    fun found(): JSONObject { unstick(); return all() }
    private fun all(): JSONObject = synchronized(here) { val o = JSONObject().put("pair", JSONArray()).put("join", JSONArray()); here.values.distinct().forEach { (k, h, p) -> o.getJSONArray(k).put(JSONObject().put("host", h).put("port", p)) }; o }
}
