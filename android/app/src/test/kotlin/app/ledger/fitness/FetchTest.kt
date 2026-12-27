package app.ledger.fitness

import java.io.File
import java.net.InetAddress
import java.security.KeyStore
import javax.net.ssl.KeyManagerFactory
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Fetching a recipe page: where it may go, and what it says when it may not. */
@RunWith(RobolectricTestRunner::class)
@org.robolectric.annotation.GraphicsMode(org.robolectric.annotation.GraphicsMode.Mode.NATIVE)
class FetchTest {
    private fun at(s: String) = InetAddress.getByName(s)
    @Test fun publicOnly() {
        for (s in listOf("8.8.8.8", "93.184.216.34", "172.15.0.1", "172.32.0.1", "100.63.0.1", "100.128.0.1", "192.167.1.1", "192.0.66.1", "2606:4700::1111", "2a00:1450:4009::200e", "64:ff9b::8.8.8.8")) assertTrue(s, outside(at(s)))
        for (s in listOf("127.0.0.1", "127.9.9.9", "0.0.0.0", "0.1.2.3", "10.0.0.1", "172.16.0.1", "172.31.255.255", "192.168.0.1", "169.254.169.254", "100.64.0.1", "192.0.0.8", "192.0.2.1", "198.18.0.1", "198.51.100.1", "203.0.113.5", "224.0.0.1", "239.255.255.250", "240.0.0.1", "255.255.255.255",
            "::1", "::", "fe80::1", "fec0::1", "fc00::1", "fd12:3456::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:192.168.1.1", "::7f00:1", "64:ff9b::10.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "2002:c0a8:101::1", "2001::1", "2001:db8::1")) assertFalse(s, outside(at(s)))
    }
    private fun no(url: String, f: Fetch = Fetch("test")) = runCatching { f.page(url) }.exceptionOrNull().also { assertTrue("$url gave $it", it is Oops) }!!.message
    @Test fun refuses() {
        for (u in listOf("https://127.0.0.1/", "http://localhost/", "https://192.168.1.1/admin", "https://[::1]/", "https://169.254.169.254/latest/meta-data/", "https://2130706433/", "https://0/", "https://[::ffff:10.0.0.1]/", "10.0.0.1")) assertEquals(u, Fetch.NO, no(u))
        for (u in listOf("file:///data/data/x", "ftp://example.com/", "javascript:alert(1)", "content://x/y", "https://me:pass@example.com/", "https://example.com:8443/", "https://", "", "data:text/html,hi")) assertEquals(u, Fetch.LINK, no(u))
    }

    /** A small website on this computer, which only the test is allowed to reach. */
    private fun site(on: (Ask) -> Unit, then: (String, (((InetAddress) -> Boolean), Int, Int) -> Fetch) -> Unit) {
        val f = File.createTempFile("keys", ".p12").apply { delete() }; val home = System.getProperty("java.home")
        assertEquals(0, ProcessBuilder("$home/bin/keytool", "-genkeypair", "-alias", "a", "-keyalg", "RSA", "-storetype", "PKCS12", "-keystore", f.path, "-storepass", "testtest", "-dname", "CN=localhost", "-ext", "san=dns:localhost,ip:127.0.0.1").redirectErrorStream(true).start().also { it.inputStream.readBytes() }.waitFor())
        val k = KeyStore.getInstance("PKCS12").apply { f.inputStream().use { load(it, "testtest".toCharArray()) } }; f.delete(); val trust = KeyStore.getInstance(KeyStore.getDefaultType()).apply { load(null, null); setCertificateEntry("a", k.getCertificate("a")) }
        val ssl = SSLContext.getInstance("TLS").apply { init(KeyManagerFactory.getInstance("PKIX").apply { init(k, "testtest".toCharArray()) }.keyManagers, TrustManagerFactory.getInstance("PKIX").apply { init(trust) }.trustManagers, null) }
        val s = ssl.serverSocketFactory.createServerSocket(0, 50, at("127.0.0.1")); val port = s.localPort
        Thread { while (!s.isClosed) { val one = runCatching { s.accept() }.getOrNull() ?: break; Thread { runCatching { one.use { val r = it.getInputStream().bufferedReader(); val p = r.readLine()!!.split(' ')[1]; val h = generateSequence { r.readLine()?.ifEmpty { null } }.associate { l -> l.substringBefore(':').lowercase() to l.substringAfter(": ") }; on(Ask(p, h, it.getOutputStream())) } } }.start() } }.start()
        try { then("https://localhost:$port") { safe, wait, most -> Fetch("Agent/1", safe, { true }, ssl.socketFactory, wait, most) } } finally { s.close() }
    }
    private class Ask(val path: String, val head: Map<String, String>, private val out: java.io.OutputStream) {
        fun say(code: Int, type: String?, body: ByteArray, to: String? = null) { out.write("HTTP/1.1 $code X\r\nSet-Cookie: a=b\r\nConnection: close\r\nContent-Length: ${body.size}\r\n${type?.let { "Content-Type: $it\r\n" } ?: ""}${to?.let { "Location: $it\r\n" } ?: ""}\r\n".toByteArray()); out.write(body); out.flush() }
    }
    @Test fun fetches() {
        val asked = ArrayList<Pair<String, String?>>(); val none = ByteArray(0)
        site({ x -> val p = x.path; synchronized(asked) { asked += p to x.head["cookie"] }; assertEquals("Agent/1", x.head["user-agent"]); when {
            p == "/ok" -> x.say(200, "text/html", "<meta charset=\"iso-8859-1\">crème brûlée".toByteArray(Charsets.ISO_8859_1)); p == "/utf" -> x.say(200, "text/html; charset=utf-8", "crème £2".toByteArray())
            p.startsWith("/hop") -> x.say(302, null, none, if (p == "/hop1") "/ok" else "/hop${p.last() - 1}"); p == "/round" -> x.say(302, null, none, "/round"); p == "/home" -> x.say(302, null, none, "https://127.0.0.2/router"); p == "/file" -> x.say(302, null, none, "file:///etc/passwd")
            p == "/pdf" -> x.say(200, "application/pdf", "x".toByteArray()); p == "/big" -> x.say(200, "text/html", ByteArray(60_000) { 65 }); p == "/slow" -> { Thread.sleep(2500); x.say(200, "text/html", "x".toByteArray()) }; p == "/no" -> x.say(403, "text/html", "x".toByteArray()); else -> x.say(404, "text/html", "x".toByteArray()) } }) { base, make ->
            val f = make({ it == at("127.0.0.1") }, 10_000, 50_000)
            assertEquals("<meta charset=\"iso-8859-1\">crème brûlée", f.page("$base/ok").getString("html")); assertEquals("crème £2", f.page("$base/utf").getString("html")); assertEquals("$base/ok", f.page("$base/hop5").getString("url")); assertEquals("http becomes https", "$base/ok", f.page("$base/ok".replace("https", "http")).getString("url"))
            assertTrue(no("$base/hop6", f)!!.contains("round and round")); assertTrue(no("$base/round", f)!!.contains("round and round")); assertEquals(Fetch.NO, no("$base/home", f)); assertEquals(Fetch.LINK, no("$base/file", f)); assertEquals("That link is not a web page.", no("$base/pdf", f)); assertEquals(Fetch.BIG, no("$base/big", f)); assertTrue(no("$base/no", f)!!.contains("paste")); assertTrue(no("$base/gone", f)!!.contains("not there"))
            assertEquals(Fetch.SLOW, no("$base/slow", make({ it == at("127.0.0.1") }, 900, 50_000))); assertTrue("no cookies", asked.all { it.second == null })
            // The name looks safe when it is asked about, and leads home when it is used.
            var n = 0; asked.clear(); assertEquals(Fetch.NO, no("$base/ok", make({ n++ == 0 }, 10_000, 50_000))); assertTrue("nothing was sent", asked.isEmpty())
        }
    }
    @Test fun pictures() {
        assertEquals(1f, Picture.scale(1080, 2340)); assertEquals(1f, Picture.scale(2400, 1080)); assertEquals(0.6f, Picture.scale(4000, 3000), 0.001f); val long = Picture.scale(1440, 6000); assertEquals("a long screenshot stays readable", 1080f, 1440 * long, 1f); val huge = Picture.scale(1440, 20000); assertTrue(huge * huge * 1440 * 20000 <= 9_100_000)
        val b = android.graphics.Bitmap.createBitmap(3000, 1500, android.graphics.Bitmap.Config.ARGB_8888); val f = File.createTempFile("pic", ".png"); f.outputStream().use { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it) }
        val o = Picture.read(androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>().contentResolver, android.net.Uri.fromFile(f)); assertEquals("image", o.getString("kind")); assertEquals("image/png", o.getString("type")); assertNotNull(o.getString("b64"))
    }
}
