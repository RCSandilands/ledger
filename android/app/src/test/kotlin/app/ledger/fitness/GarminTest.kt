package app.ledger.fitness

import java.net.InetAddress
import java.net.ServerSocket
import java.util.Base64
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Asking Garmin with someone's own key: the key is swapped for a day's pass, only known places are asked, and nothing leaks when it goes wrong. */
@RunWith(RobolectricTestRunner::class)
class GarminTest {
    private class Box : Safe { var v: String? = null; override fun get() = v; override fun put(v: String?) { this.v = v } }
    private val seen = mutableListOf<String>(); private var code = 200; private var body = "{\"data\":[]}"; private var keyCode = 200; private var life = 86_400L; private var stale = 0; private var passes = 0
    private fun pass() = "h." + Base64.getUrlEncoder().withoutPadding().encodeToString("{\"exp\":${System.currentTimeMillis() / 1000 + life}}".toByteArray()) + ".s${++passes}"
    private fun with(f: (Garmin, Box) -> Unit) {
        val s = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1")); val home = "http://127.0.0.1:${s.localPort}"
        Thread { while (!s.isClosed) { val one = runCatching { s.accept() }.getOrNull() ?: break; runCatching { one.use {
            val r = it.getInputStream().bufferedReader(); val (how, at) = r.readLine()!!.split(' '); val h = generateSequence { r.readLine()?.ifEmpty { null } }.toList(); seen += "$how $at ${h.first { l -> l.startsWith("Authorization:", true) }.substringAfter(':').trim()}"
            val (c, b) = when { at.endsWith("personal-api-key/token") -> keyCode to pass(); stale > 0 -> { stale--; 401 to "" }; else -> code to body }
            it.getOutputStream().apply { write(("HTTP/1.1 $c X\r\nConnection: close\r\n" + (if (c == 302) "Location: $home/elsewhere\r\n" else "") + (if (c == 204) "\r\n" else "Content-Length: ${b.length}\r\n\r\n$b")).toByteArray()); flush() }
        } } } }.apply { isDaemon = true; start() }
        try { val b = Box(); f(Garmin(b, home), b) } finally { s.close() }
    }
    private fun why(f: () -> Unit) = (runCatching(f).exceptionOrNull() as? Garmin.No)?.why
    private val days = "/usersummary-service/v2/dailysummaries?startDate=2026-07-01&endDate=2026-07-02"

    @Test fun linksThenAsks() = with { g, b ->
        assertFalse(g.linked()); g.link("  my-key-12345  \n"); assertTrue(g.linked()); assertEquals("my-key-12345", b.v)
        assertEquals(body, g.get(days)); assertEquals(body, g.get(days)); assertEquals("one pass does for both", 1, passes)
        assertTrue(seen[0].startsWith("POST ") && seen[0].endsWith(" ApiKey my-key-12345")); assertTrue(seen.drop(1).all { it.startsWith("GET $days Bearer h.") }); code = 204; assertEquals("", g.get(days)); g.unlink(); assertFalse(g.linked()); assertEquals("key", why { g.get(days) })
    }
    @Test fun aRefusedKeyIsNotKept() = with { g, b -> keyCode = 401; assertEquals("key", why { g.link("my-key-12345") }); assertEquals(null, b.v); for (k in listOf("", "short", "has space in it", "line\nbreak-in-it", "é".repeat(12))) assertEquals(k, "key", why { g.link(k) }); assertEquals(1, seen.size) }
    @Test fun aPassThatStoppedWorkingIsReplacedOnce() = with { g, _ -> g.link("my-key-12345"); stale = 1; assertEquals(body, g.get(days)); assertEquals(2, passes); stale = 9; assertEquals("key", why { g.get(days) }); assertEquals(3, passes); stale = 0; life = 600; g.link("my-key-12345"); g.get(days); assertEquals("a pass with ten minutes left is renewed", 5, passes) }
    @Test fun saysWhatWentWrong() { with { g, _ -> g.link("my-key-12345"); for ((c, w) in listOf(403 to "no", 404 to "no", 429 to "wait", 500 to "busy", 302 to "busy")) { code = c; assertEquals("$c", w, why { g.get(days) }) }; assertFalse("never follows on, as the key would go too", seen.any { "elsewhere" in it }) }; assertEquals("net", why { Garmin(Box().apply { v = "my-key-12345" }, "http://127.0.0.1:1").get(days) }) }
    @Test fun asksOnlyForWhatIsListed() = with { g, _ -> g.link("my-key-12345"); val n = seen.size
        for (p in listOf("https://example.com/", "//example.com/x", "@example.com/", "/usersummary-service/../x", "/userprofile-service/userprofile/settings", "/sleep-service/sleep?u=http://x", "/sleep-service/a b", "/sleep-service/x\r\nHost: y", "", "/weight-service/x#y")) assertEquals(p, "busy", why { g.get(p) })
        for (p in listOf("", "1/../2", "x", "1?y", "123456789012345678901")) assertEquals(p, "busy", why { g.file(p) }); assertEquals(n, seen.size); assertEquals(body, String(g.file("123"))); assertTrue(seen.last().startsWith("GET /download-service/files/activity/123 "))
    }
}
