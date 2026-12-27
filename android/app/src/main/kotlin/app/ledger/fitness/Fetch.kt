package app.ledger.fitness

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.Proxy
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.URI
import java.net.URL
import java.net.UnknownHostException
import java.nio.charset.Charset
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLSocketFactory
import org.json.JSONObject

/** Something the person can be told as it is. */
class Oops(what: String) : Exception(what)

/** Whether an address is out on the internet, and not this phone, the home network or one of the special ranges. */
fun outside(a: InetAddress): Boolean {
    if (a.isAnyLocalAddress || a.isLoopbackAddress || a.isLinkLocalAddress || a.isSiteLocalAddress || a.isMulticastAddress) return false
    val b = a.address.map { it.toInt() and 255 }; fun four(i: Int) = outside(InetAddress.getByAddress(ByteArray(4) { b[i + it].toByte() }))
    if (a is Inet4Address) return !(b[0] == 0 || b[0] == 10 || b[0] == 127 || b[0] >= 224 || b[0] == 100 && b[1] in 64..127 || b[0] == 169 && b[1] == 254 || b[0] == 172 && b[1] in 16..31 || b[0] == 198 && b[1] in 18..19 ||
        b[0] == 192 && (b[1] == 168 || b[1] == 0 && b[2] in listOf(0, 2)) || b[0] == 198 && b[1] == 51 && b[2] == 100 || b[0] == 203 && b[1] == 0 && b[2] == 113)
    return when {
        // Some phone networks reach older addresses through newer ones, with the older one at the end.
        b.take(12) == listOf(0, 0x64, 0xff, 0x9b, 0, 0, 0, 0, 0, 0, 0, 0) -> four(12)
        b[0] == 0x20 && b[1] == 2 -> four(2)
        b[0] == 0x20 && b[1] == 1 && (b[2] == 0 && b[3] < 2 || b[2] == 0x0d && b[3] == 0xb8) -> false
        else -> b[0] and 0xe0 == 0x20
    }
}

/** Fetches one public web page over a safe connection. It sends no cookies, and never goes anywhere on the home network, however it is sent there. */
class Fetch(private val agent: String, private val safe: (InetAddress) -> Boolean = ::outside, private val ports: (Int) -> Boolean = { it == -1 || it == 443 }, private val keys: SSLSocketFactory = HttpsURLConnection.getDefaultSSLSocketFactory(), private val wait: Int = 15_000, private val most: Int = 4_000_000) {
    fun page(from: String): JSONObject {
        val end = System.nanoTime() + wait * 1_000_000L; var at = clean(from.trim(), null)
        try {
            repeat(6) {
                val c = at.openConnection(Proxy.NO_PROXY) as HttpsURLConnection
                try {
                    if (InetAddress.getAllByName(at.host.trim('[', ']')).let { l -> l.isEmpty() || !l.all(safe) }) throw Oops(NO)
                    c.sslSocketFactory = Checked(keys, safe); c.instanceFollowRedirects = false; c.useCaches = false; c.connectTimeout = left(end); c.readTimeout = left(end)
                    c.setRequestProperty("User-Agent", agent); c.setRequestProperty("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1"); c.setRequestProperty("Accept-Language", "en-GB,en;q=0.8")
                    val code = c.responseCode
                    if (code in listOf(301, 302, 303, 307, 308)) { at = clean(c.getHeaderField("Location") ?: throw Oops("That page could not be opened."), at); return@repeat }
                    if (code != 200) throw Oops(when (code) { 404, 410 -> "That page is not there any more."; 401, 402, 403, 429 -> "That website does not let other apps read its pages. Copy the recipe and paste it in instead."; in 500..599 -> "That website is having trouble. Try again later."; else -> "That page could not be opened." })
                    val type = c.contentType.orEmpty(); if (type.substringBefore(';').trim().lowercase() !in listOf("text/html", "application/xhtml+xml")) throw Oops("That link is not a web page.")
                    if (c.contentLength > most) throw Oops(BIG)
                    val out = ByteArrayOutputStream(); val part = ByteArray(32_768)
                    c.inputStream.use { s -> while (true) { c.readTimeout = left(end); val n = s.read(part); if (n < 0) break; out.write(part, 0, n); if (out.size() > most) throw Oops(BIG) } }
                    return JSONObject().put("url", at.toString()).put("html", words(out.toByteArray(), type))
                } finally { c.disconnect() }
            }
            throw Oops("That link goes round and round and never opens a page.")
        } catch (e: SocketTimeoutException) { throw Oops(SLOW) } catch (e: UnknownHostException) { throw Oops("That website could not be found. Check the link and your connection.") } catch (e: javax.net.ssl.SSLException) { throw if (e.cause is Oops) e.cause!! else Oops("That website has no safe connection, so Ledger did not open it.") } catch (e: IOException) { throw Oops("That website could not be reached. Check your connection and try again.") }
    }
    private fun left(end: Long): Int = ((end - System.nanoTime()) / 1_000_000).toInt().also { if (it <= 0) throw Oops(SLOW) }
    /** Makes a whole, safe address of what was given, which may only say where to go from the page before. */
    private fun clean(s: String, before: URL?): URL {
        val u = runCatching { if (before == null) URL(if (Regex("^[a-zA-Z][a-zA-Z0-9+.-]*:").containsMatchIn(s) && !Regex("^[^/:]+:\\d").containsMatchIn(s)) s else "https://$s") else URL(before, s) }.getOrNull() ?: throw Oops(LINK)
        if (u.protocol.lowercase() !in listOf("https", "http") || u.host.isNullOrEmpty() || u.userInfo != null) throw Oops(LINK)
        val port = if (u.protocol.equals("http", true) && u.port == 80) -1 else u.port; if (!ports(port)) throw Oops(LINK)
        val file = u.file.ifEmpty { "/" }.let { if (it.startsWith("?")) "/$it" else it }.replace(" ", "%20"); return runCatching { URL("https", java.net.IDN.toASCII(u.host.trim('[', ']')).let { if (':' in it) "[$it]" else it }, port, URI(file).toASCIIString()) }.getOrElse { throw Oops(LINK) }
    }
    private fun words(b: ByteArray, type: String): String {
        val mark = Regex("charset\\s*=\\s*[\"']?([\\w.:-]+)", RegexOption.IGNORE_CASE); val named = mark.find(type) ?: mark.find(String(b, 0, minOf(b.size, 4096), Charsets.ISO_8859_1))
        return String(b, named?.let { runCatching { Charset.forName(it.groupValues[1]) }.getOrNull() } ?: Charsets.UTF_8).removePrefix("\uFEFF")
    }
    /** Looks at where the connection really went before a word is sent, in case the name was made to mean something else in between. */
    private class Checked(private val by: SSLSocketFactory, private val safe: (InetAddress) -> Boolean) : SSLSocketFactory() {
        override fun getDefaultCipherSuites(): Array<String> = by.defaultCipherSuites
        override fun getSupportedCipherSuites(): Array<String> = by.supportedCipherSuites
        private fun <T : Socket> ok(s: T) = s.also { if (it.inetAddress?.let(safe) == false) { it.close(); throw javax.net.ssl.SSLException(NO, Oops(NO)) } }
        override fun createSocket(s: Socket, host: String?, port: Int, close: Boolean): Socket = by.createSocket(ok(s), host, port, close)
        override fun createSocket(h: String?, p: Int): Socket = ok(by.createSocket(h, p))
        override fun createSocket(h: String?, p: Int, a: InetAddress?, q: Int): Socket = ok(by.createSocket(h, p, a, q))
        override fun createSocket(h: InetAddress?, p: Int): Socket = ok(by.createSocket(h, p))
        override fun createSocket(h: InetAddress?, p: Int, a: InetAddress?, q: Int): Socket = ok(by.createSocket(h, p, a, q))
    }
    companion object {
        const val NO = "That address is not a public website, so Ledger did not open it."; const val LINK = "That is not a web link Ledger can open."; const val SLOW = "That website took too long to answer. Try again."; const val BIG = "That page is too big to read."
    }
}
