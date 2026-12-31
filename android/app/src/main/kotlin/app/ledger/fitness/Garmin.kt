package app.ledger.fitness

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

/** Where the key is kept. The app uses the phone's own safe; tests use a plain map. */
interface Safe { fun get(): String?; fun put(v: String?) }

/** A key someone made for themselves on Garmin's website, locked with a second key that never leaves the phone's secure hardware. It is in no backup, no log and no page of Ledger. */
class PhoneSafe(c: Context) : Safe {
    private val p = c.applicationContext.getSharedPreferences("garmin", Context.MODE_PRIVATE)
    private fun lock(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }; (ks.getKey("garmin", null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder("garmin", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
    override fun get(): String? = p.getString("k", null)?.let { s ->
        // A phone that was wiped or restored has lost the lock, so the key has to be typed in again.
        runCatching { val b = Base64.decode(s, Base64.NO_WRAP); Cipher.getInstance("AES/GCM/NoPadding").run { init(Cipher.DECRYPT_MODE, lock(), GCMParameterSpec(128, b, 0, 12)); String(doFinal(b, 12, b.size - 12), Charsets.UTF_8) } }.getOrNull()
    }
    override fun put(v: String?) {
        if (v == null) { p.edit().clear().apply(); return }
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, lock()) }
        p.edit().putString("k", Base64.encodeToString(c.iv + c.doFinal(v.toByteArray()), Base64.NO_WRAP)).apply()
    }
}

/**
 * Garmin Connect, asked directly with the person's own key. Garmin calls this its Personal API. It only reads.
 * One address, one way of asking, and only for the kinds of thing listed here, so nothing in a page could turn it to another use.
 * What goes wrong is said in one word: key (Garmin refused the key), no (not shared with this key), wait (asked too often), net, busy.
 */
class Garmin(private val safe: Safe, private val base: String = "https://personal.connectapi.garmin.com", private val now: () -> Long = System::currentTimeMillis) {
    class No(val why: String) : Exception(why)
    @Volatile private var pass = ""; @Volatile private var until = 0L
    fun linked() = safe.get() != null
    /** Keeps the key once Garmin has accepted it. */
    fun link(typed: String) { val k = typed.trim(); if (!KEY.matches(k)) throw No("key"); swap(k); safe.put(k) }
    fun unlink() { pass = ""; until = 0; safe.put(null) }
    /** What Garmin answered, or an empty text when it has nothing for those days. */
    fun get(path: String): String { if (!ASK.matches(path) || ".." in path) throw No("busy"); return String(ask(path, "application/json", 24_000_000) ?: ByteArray(0), Charsets.UTF_8) }
    /** The file the watch made for one activity, in a zip. */
    fun file(id: String): ByteArray { if (!Regex("\\d{1,20}").matches(id)) throw No("busy"); return ask("/download-service/files/activity/$id", "application/x-zip-compressed, */*", 24_000_000) ?: ByteArray(0) }

    private fun ask(path: String, kind: String, most: Int): ByteArray? {
        repeat(2) { n ->
            // The pass lasts a day. A fresh one is asked for in its last hour, or when Garmin stops taking it early.
            synchronized(this) { if (n > 0 || pass.isEmpty() || until - now() < 3_600_000) swap(safe.get() ?: throw No("key")) }
            val (code, body) = send("GET", path, "Bearer $pass", kind, most)
            when { code == 204 -> return null; code in 200..299 -> return body; code == 401 && n == 0 -> Unit; else -> throw No(word(code)) }
        }
        throw No("key")
    }
    private fun swap(key: String) {
        val (code, body) = send("POST", "/personalapitoken-service/personal-api/personal-api-key/token", "ApiKey $key", "*/*", 100_000); if (code !in 200..299) throw No(if (code == 403 || code == 400 || code == 404) "key" else word(code))
        val t = String(body, Charsets.UTF_8).trim().trim('"'); if (!PASS.matches(t)) throw No("busy")
        until = runCatching { JSONObject(String(java.util.Base64.getUrlDecoder().decode(t.split('.')[1]), Charsets.UTF_8)).getLong("exp") * 1000 }.getOrDefault(now() + 7_200_000); pass = t
    }
    private fun word(code: Int) = when (code) { 401 -> "key"; 403, 404 -> "no"; 429 -> "wait"; else -> "busy" }
    private fun send(how: String, path: String, auth: String, kind: String, most: Int): Pair<Int, ByteArray> {
        val c = try { URL(base + path).openConnection() as HttpURLConnection } catch (e: IOException) { throw No("net") }
        try {
            // Followed on to another address, the key would go with it.
            c.instanceFollowRedirects = false; c.useCaches = false; c.connectTimeout = 20_000; c.readTimeout = 40_000; c.requestMethod = how
            c.setRequestProperty("Authorization", auth); c.setRequestProperty("Accept", kind); c.setRequestProperty("User-Agent", "Ledger")
            if (how == "POST") { c.doOutput = true; c.setFixedLengthStreamingMode(0); c.outputStream.close() }
            val code = c.responseCode; if (code !in 200..299 || code == 204) return code to ByteArray(0)
            val out = ByteArrayOutputStream(); val part = ByteArray(32_768); c.inputStream.use { s -> while (true) { val n = s.read(part); if (n < 0) break; out.write(part, 0, n); if (out.size() > most) throw No("busy") } }
            return code to out.toByteArray()
        } catch (e: SocketTimeoutException) { throw No("busy") } catch (e: IOException) { throw No("net") } finally { c.disconnect() }
    }
    companion object {
        private val KEY = Regex("[\\x21-\\x7E]{8,4000}"); private val PASS = Regex("[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*")
        private val ASK = Regex("/(usersummary|weight|sleep|wellness|hrv|metrics|activitylist)-service/[A-Za-z0-9/_-]{1,160}(\\?[A-Za-z0-9=&_-]{0,200})?")
    }
}
