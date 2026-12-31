package app.ledger.fitness

import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import java.io.DataInputStream
import java.io.File
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.time.Duration
import java.util.Base64
import javax.net.ssl.SSLSocket
import kotlin.concurrent.thread
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.shadows.ShadowSystemClock

/** Talking to a watch over wifi, against a stand-in for the watch's side. */
@RunWith(RobolectricTestRunner::class)
class AdbTest {
    private fun key() = File.createTempFile("watch", ".key").let { it.delete(); AdbKey.of(it) }
    private val watchKey = key()

    @Test fun codeProvesItself() {
        val a = Spake("123456".toByteArray()); val b = Spake("123456".toByteArray(), false); val c = Spake("123457".toByteArray(), false)
        assertArrayEquals(a.finish(b.msg), b.finish(a.msg)); assertFalse(a.finish(c.msg).contentEquals(c.finish(a.msg))); assertEquals(64, a.finish(b.msg).size)
    }
    @Test fun keyIsKeptAndWellFormed() {
        val f = File.createTempFile("watch", ".key"); f.delete(); val one = AdbKey.of(f).line("Ledger"); assertArrayEquals(one, AdbKey.of(f).line("Ledger"))
        val b = Base64.getDecoder().decode(String(one).substringBefore(' ')); assertEquals(524, b.size); val n = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN)
        assertEquals(64, n.int); val inv = n.int; val low = n.int; assertEquals(-1, inv * low); assertEquals(65537, n.getInt(520))
        f.writeText("spoilt"); assertFalse(one.contentEquals(AdbKey.of(f).line("Ledger")))
    }
    @Test fun onlyInsideTheHome() {
        for (h in listOf("192.168.1.20", "10.1.2.3", "172.16.0.9", "169.254.1.1")) assertTrue(h, Send.near(h))
        for (h in listOf("8.8.8.8", "example.com", "127.0.0.1", "192.168.0", "192.168.0.300", "", "::1", "192.168.0.1.evil.com")) assertFalse(h, Send.near(h))
    }

    @Test fun sameNetworkOrNot() {
        assertTrue(Send.together("192.168.1.5", "192.168.1.20", 24)); assertFalse(Send.together("192.168.0.5", "192.168.1.20", 24)); assertTrue(Send.together("192.168.0.5", "192.168.1.20", 16))
        assertTrue(Send.together("10.20.4.1", "10.20.7.9", 22)); assertFalse(Send.together("10.20.4.1", "10.20.8.9", 22)); assertFalse(Send.together("10.0.0.1", "10.0.0.2", 0))
    }
    @Test fun saysWhatStoodInTheWay() {
        val c = RuntimeEnvironment.getApplication(); assertEquals("apart", Send.between(c, "169.254.253.251").getString("why"))
        val shut = ServerSocket(0).use { it.localPort }; var n = 0
        try {
            Adb.via = { if (++n < 3) throw java.net.SocketTimeoutException("asleep") }; assertEquals("port", why { Adb.pair("127.0.0.1", shut, "123456", key()) }); assertEquals("It woke on the third try", 3, n)
            n = 0; Adb.via = { n++; throw java.net.SocketTimeoutException("asleep") }; assertEquals("reach", why { Adb.pair("127.0.0.1", shut, "123456", key()) }); assertEquals(4, n)
        } finally { Adb.via = {} }
    }

    private fun msg(s: Socket, cmd: String, a: Int, b: Int, d: ByteArray = ByteArray(0)) { val c = ByteBuffer.wrap(cmd.toByteArray()).order(ByteOrder.LITTLE_ENDIAN).int
        s.getOutputStream().apply { write(ByteBuffer.allocate(24 + d.size).order(ByteOrder.LITTLE_ENDIAN).putInt(c).putInt(a).putInt(b).putInt(d.size).putInt(0).putInt(c.inv()).put(d).array()); flush() } }
    private class In(val cmd: String, val a: Int, val b: Int, val d: ByteArray)
    private fun hear(i: DataInputStream): In { val h = ByteArray(24).also { i.readFully(it) }; val n = ByteBuffer.wrap(h).order(ByteOrder.LITTLE_ENDIAN); val c = String(h, 0, 4); n.int; val a = n.int; val b = n.int; return In(c, a, b, ByteArray(n.int).also { i.readFully(it) }) }
    /** Answers as a watch would. `knows` is whether it has met this phone, `cut` when to drop the line, in bytes. */
    private fun watch(knows: Boolean = true, says: String = "Success\n", cut: Long = Long.MAX_VALUE, safe: Boolean = true, got: java.io.ByteArrayOutputStream = java.io.ByteArrayOutputStream()): Int {
        val srv = ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))
        thread(isDaemon = true) { runCatching { srv.use { srv.accept().use { tcp ->
            val i = DataInputStream(tcp.inputStream); assertEquals("CNXN", hear(i).cmd)
            if (!safe) return@use msg(tcp, "AUTH", 1, 0, ByteArray(20))
            msg(tcp, "STLS", 0x01000000, 0); assertEquals("STLS", hear(i).cmd)
            val s = watchKey.server().socketFactory.createSocket(tcp, "x", 1, true) as SSLSocket; s.useClientMode = false; s.needClientAuth = true; s.startHandshake()
            if (!knows) return@use s.close()
            val t = DataInputStream(s.inputStream); msg(s, "CNXN", 0x01000001, 1 shl 20, "device::ro.product.name=x;features=shell_v2,cmd".toByteArray())
            while (true) { val o = hear(t); if (o.cmd != "OPEN") continue; val what = String(o.d).trimEnd('\u0000'); msg(s, "OKAY", 7, o.a)
                val size = Regex("exec:cmd package install -r -S (\\d+)").matchEntire(what)?.groupValues?.get(1)?.toLong()
                if (size != null) while (got.size() < size) { val w = hear(t); assertEquals("WRTE", w.cmd); got.write(w.d); if (got.size() >= cut) return@use s.close(); msg(s, "OKAY", 7, o.a) }
                msg(s, "WRTE", 7, o.a, (if (size != null) says else "watch\n").toByteArray()); assertEquals("OKAY", hear(t).cmd); msg(s, "CLSE", 7, o.a); assertEquals("CLSE", hear(t).cmd) }
        } } } }
        return srv.localPort
    }
    private fun why(f: () -> Unit) = (runCatching(f).exceptionOrNull() as? AdbOops)?.why

    @Test fun sendsTheWholeApp() {
        val app = ByteArray(700_001) { (it * 31).toByte() }; val got = java.io.ByteArrayOutputStream(); var last = 0L
        Adb.join("127.0.0.1", watch(got = got), key()).use { l -> assertEquals("watch", l.run("getprop ro.build.characteristics").trim()); l.install(app.inputStream(), app.size.toLong()) { last = it } }
        assertArrayEquals(app, got.toByteArray()); assertEquals(app.size.toLong(), last)
    }
    @Test fun saysWhyNot() {
        val app = ByteArray(600_000); fun send(p: Int) = why { Adb.join("127.0.0.1", p, key()).use { it.install(app.inputStream(), app.size.toLong()) {} } }
        assertEquals("pair", send(watch(knows = false))); assertEquals("gone", send(watch(cut = 300_000))); assertEquals("port", send(watch(safe = false))); assertEquals("unsure", send(watch(cut = 600_000)))
        assertEquals("room", send(watch(says = "Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]"))); assertEquals("sign", send(watch(says = "Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: x]")))
        assertEquals("old", send(watch(says = "Failure [INSTALL_FAILED_VERSION_DOWNGRADE]"))); assertEquals("fail", send(watch(says = "java.lang.NullPointerException")))
        val shut = ServerSocket(0).use { it.localPort }; assertEquals("port", send(shut)); assertEquals("port", why { Adb.pair("127.0.0.1", shut, "123456", key()) })
        val mute = ServerSocket(0); thread(isDaemon = true) { mute.accept().close() }; assertEquals("port", why { Adb.pair("127.0.0.1", mute.localPort, "123456", key()) })
    }

    @Test fun oneSilentWatchDoesNotStopTheRest() {
        val asked = ArrayList<Pair<String, NsdManager.ResolveListener>>(); val f = Finder(RuntimeEnvironment.getApplication()) { s, l -> asked += s.serviceName to l }.start()
        fun s(n: String, t: String = "_adb-tls-connect._tcp") = NsdServiceInfo().apply { serviceName = n; serviceType = t }
        fun answer(k: Int, h: String, p: Int) = asked[k].second.onServiceResolved(s(asked[k].first).apply { host = InetAddress.getByName(h); port = p })
        f.heard(s("silent")); f.heard(s("watch")); f.heard(s("code", "_adb-tls-pairing._tcp")); assertEquals(listOf("silent"), asked.map { it.first })
        f.found(); assertEquals(1, asked.size); ShadowSystemClock.advanceBy(Duration.ofSeconds(7)); f.found(); assertEquals("watch", asked.last().first)
        answer(1, "192.168.0.20", 41235); assertEquals("code", asked.last().first); answer(2, "192.168.0.20", 40123)
        assertEquals("""{"pair":[{"host":"192.168.0.20","port":40123}],"join":[{"host":"192.168.0.20","port":41235}]}""", f.found().toString())
        assertEquals("silent", asked.last().first); asked.last().second.onResolveFailed(s("silent"), 0); val n = asked.size; ShadowSystemClock.advanceBy(Duration.ofSeconds(2)); f.found(); assertEquals(n + 1, asked.size)
        // An answer that comes late still counts, and does not start two look-ups at once.
        answer(0, "192.168.0.30", 5555); assertEquals(n + 1, asked.size); assertTrue("192.168.0.30" in f.found().toString()); f.stop()
    }
}
