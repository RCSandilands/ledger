package app.ledger.fitness

import java.io.Closeable
import java.io.DataInputStream
import java.io.EOFException
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.math.BigInteger
import java.net.ConnectException
import java.net.InetSocketAddress
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.Principal
import java.security.SecureRandom
import java.security.Signature
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.interfaces.RSAPrivateCrtKey
import java.security.interfaces.RSAPublicKey
import java.security.spec.PKCS8EncodedKeySpec
import java.security.spec.RSAPublicKeySpec
import java.text.SimpleDateFormat
import java.util.Base64
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLException
import javax.net.ssl.SSLSocket
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager
import org.conscrypt.Conscrypt

// Puts the watch app on a watch over wifi, the way Android's own adb tool does it, with the watch's Wireless debugging switched on.
// Written from the protocol as published in AOSP (packages/modules/adb) and BoringSSL (spake25519), both Apache 2.0.

/** Why it did not work: reach, port, code, pair, gone, unsure, watch, room, sign, old or fail. The pages turn each into words. */
class AdbOops(val why: String, val detail: String = "", cause: Throwable? = null) : IOException("$why $detail", cause)

/** This phone's own key. The watch keeps the public half when the two are paired. */
class AdbKey(private val priv: RSAPrivateCrtKey) {
    private val pub = KeyFactory.getInstance("RSA").generatePublic(RSAPublicKeySpec(priv.modulus, priv.publicExponent)) as RSAPublicKey
    private val cert: X509Certificate = CertificateFactory.getInstance("X.509").generateCertificate(selfSigned().inputStream()) as X509Certificate

    /** The public half as adb writes it: sizes and numbers the small end first, then a name. */
    fun line(name: String): ByteArray {
        val n = pub.modulus; val r32 = BigInteger.ONE.shiftLeft(32)
        val b = ByteBuffer.allocate(4 + 4 + 256 + 256 + 4).order(ByteOrder.LITTLE_ENDIAN)
        b.putInt(64).putInt(r32.subtract(n.mod(r32).modInverse(r32)).toInt()).put(small(n, 256)).put(small(BigInteger.ONE.shiftLeft(4096).mod(n), 256)).putInt(pub.publicExponent.toInt())
        return (Base64.getEncoder().encodeToString(b.array()) + " " + name).toByteArray()
    }
    // The watch has no certificate anyone could check. The code on its screen is what proves it is the right one when they pair.
    private val trusting = arrayOf(object : X509TrustManager {
        override fun checkClientTrusted(c: Array<out X509Certificate>?, t: String?) = Unit
        override fun checkServerTrusted(c: Array<out X509Certificate>?, t: String?) = Unit
        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
    })
    val tls: SSLContext by lazy {
        SSLContext.getInstance("TLSv1.3", Conscrypt.newProvider()).apply {
            init(arrayOf(object : X509ExtendedKeyManager() {
                override fun getClientAliases(t: String?, i: Array<out Principal>?) = arrayOf("k")
                override fun chooseClientAlias(t: Array<out String>?, i: Array<out Principal>?, s: Socket?) = "k"
                override fun chooseEngineClientAlias(t: Array<out String>?, i: Array<out Principal>?, e: javax.net.ssl.SSLEngine?) = "k"
                override fun getServerAliases(t: String?, i: Array<out Principal>?): Array<String>? = null
                override fun chooseServerAlias(t: String?, i: Array<out Principal>?, s: Socket?): String? = null
                override fun getCertificateChain(a: String?) = arrayOf(cert)
                override fun getPrivateKey(a: String?) = priv
            }), trusting, SecureRandom())
        }
    }
    /** The other side of the line, for the tests. */
    internal fun server(): SSLContext = SSLContext.getInstance("TLSv1.3", Conscrypt.newProvider()).apply {
        val ks = java.security.KeyStore.getInstance("PKCS12").apply { load(null); setKeyEntry("k", priv, CharArray(0), arrayOf(cert)) }
        init(javax.net.ssl.KeyManagerFactory.getInstance(javax.net.ssl.KeyManagerFactory.getDefaultAlgorithm()).apply { init(ks, CharArray(0)) }.keyManagers, trusting, SecureRandom())
    }
    private fun selfSigned(): ByteArray {
        fun der(tag: Int, vararg parts: ByteArray): ByteArray { val v = parts.fold(ByteArray(0)) { a, b -> a + b }; val n = v.size
            return byteArrayOf(tag.toByte()) + (if (n < 128) byteArrayOf(n.toByte()) else if (n < 256) byteArrayOf(0x81.toByte(), n.toByte()) else byteArrayOf(0x82.toByte(), (n shr 8).toByte(), n.toByte())) + v }
        fun hex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
        fun part(oid: String, v: String) = der(0x31, der(0x30, der(6, hex(oid)), der(0x0c, v.toByteArray())))
        val how = der(0x30, der(6, hex("2a864886f70d01010b")), der(5)); val who = der(0x30, part("55040a", "Android"), part("550403", "Adb"))
        val t = SimpleDateFormat("yyyyMMddHHmmss'Z'", Locale.ROOT).apply { timeZone = TimeZone.getTimeZone("UTC") }; val day = 86_400_000L; val now = System.currentTimeMillis()
        val body = der(0x30, der(0xa0, der(2, byteArrayOf(2))), der(2, byteArrayOf(1)), how, who, der(0x30, der(0x18, t.format(Date(now - 2 * day)).toByteArray()), der(0x18, t.format(Date(now + 3650 * day)).toByteArray())), who, pub.encoded,
            der(0xa3, der(0x30, der(0x30, der(6, hex("551d13")), der(1, byteArrayOf(-1)), der(4, der(0x30, der(1, byteArrayOf(-1))))))))
        return der(0x30, body, how, der(3, byteArrayOf(0), Signature.getInstance("SHA256withRSA").run { initSign(priv); update(body); sign() }))
    }
    companion object {
        /** Kept in Ledger's own space, out of every backup. Made again if it cannot be read, and the watch then has to be paired again. */
        @Synchronized fun of(f: File): AdbKey {
            val old = runCatching { KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(f.readBytes())) as RSAPrivateCrtKey }.getOrNull()
            if (old != null) return AdbKey(old)
            val k = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair().private as RSAPrivateCrtKey
            f.parentFile?.mkdirs(); val t = File(f.path + ".new"); t.writeBytes(k.encoded); if (!t.renameTo(f)) throw IOException("The key could not be kept.")
            return AdbKey(k)
        }
        internal fun small(v: BigInteger, size: Int): ByteArray { val b = v.toByteArray(); return ByteArray(size) { i -> if (i < b.size) b[b.size - 1 - i] else 0 } }
    }
}

/** The sum that lets two devices prove they share a short code without ever sending it: SPAKE2 on edwards25519, as BoringSSL does it. */
class Spake(password: ByteArray, private val first: Boolean = true) {
    private class P(val x: BigInteger, val y: BigInteger, val z: BigInteger, val t: BigInteger)
    private val hash = MessageDigest.getInstance("SHA-512").digest(password)
    private val secret = big(ByteArray(64).also { SecureRandom().nextBytes(it) }).mod(L).shiftLeft(3)
    private val word: BigInteger = run { var w = big(hash).mod(L); for (i in 0..2) if (w.testBit(i)) w = w.add(L.shiftLeft(i)); w }
    val msg: ByteArray = pack(add(times(G, secret), times(if (first) M else N, word)))
    /** Sixty-four bytes both sides now share, if and only if the code was the same. */
    fun finish(theirs: ByteArray): ByteArray {
        val q = unpack(theirs); val mask = times(if (first) N else M, word)
        val shared = pack(times(add(q, P(Q.subtract(mask.x).mod(Q), mask.y, mask.z, Q.subtract(mask.t).mod(Q))), secret))
        val d = MessageDigest.getInstance("SHA-512")
        for (b in listOf(HOST, WATCH, if (first) msg else theirs, if (first) theirs else msg, shared, hash)) { d.update(ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN).putLong(b.size.toLong()).array()); d.update(b) }
        return d.digest()
    }
    private companion object {
        val HOST = "adb pair client\u0000".toByteArray(); val WATCH = "adb pair server\u0000".toByteArray()
        val Q: BigInteger = BigInteger.ONE.shiftLeft(255).subtract(BigInteger.valueOf(19))
        val L: BigInteger = BigInteger.ONE.shiftLeft(252).add(BigInteger("27742317777372353535851937790883648493"))
        val D: BigInteger = BigInteger.valueOf(-121665).multiply(BigInteger.valueOf(121666).modInverse(Q)).mod(Q)
        val D2: BigInteger = D.shiftLeft(1).mod(Q)
        val ROOT: BigInteger = BigInteger.valueOf(2).modPow(Q.subtract(BigInteger.ONE).shiftRight(2), Q)
        fun big(small: ByteArray) = BigInteger(1, small.reversedArray())
        fun of(x: BigInteger, y: BigInteger) = P(x, y, BigInteger.ONE, x.multiply(y).mod(Q))
        fun hex(s: String) = ByteArray(32) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
        val G = unpack(ByteArray(32) { if (it == 0) 0x58 else 0x66 })
        val N = unpack(hex("10e3df0ae37d8e7a99b5fe74b44672103dbddcbd06af680d71329a11693bc778"))
        val M = unpack(hex("5ada7e4bf6ddd9adb6626d32131c6b5c51a1e347a3478f53cfcf441b88eed12e"))
        fun add(p: P, q: P): P {
            val a = p.y.subtract(p.x).multiply(q.y.subtract(q.x)).mod(Q); val b = p.y.add(p.x).multiply(q.y.add(q.x)).mod(Q)
            val c = p.t.multiply(D2).mod(Q).multiply(q.t).mod(Q); val d = p.z.multiply(q.z).shiftLeft(1).mod(Q)
            val e = b.subtract(a); val f = d.subtract(c); val g = d.add(c); val h = b.add(a)
            return P(e.multiply(f).mod(Q), g.multiply(h).mod(Q), f.multiply(g).mod(Q), e.multiply(h).mod(Q))
        }
        fun times(p: P, n: BigInteger): P { var r = of(BigInteger.ZERO, BigInteger.ONE); for (i in n.bitLength() - 1 downTo 0) { r = add(r, r); if (n.testBit(i)) r = add(r, p) }; return r }
        fun pack(p: P): ByteArray { val i = p.z.modInverse(Q); val x = p.x.multiply(i).mod(Q); val y = p.y.multiply(i).mod(Q); return AdbKey.small(if (x.testBit(0)) y.setBit(255) else y, 32) }
        fun unpack(b: ByteArray): P {
            if (b.size != 32) throw IOException("Not a point."); val all = big(b); val y = all.clearBit(255); val yy = y.multiply(y).mod(Q)
            val xx = yy.subtract(BigInteger.ONE).multiply(D.multiply(yy).add(BigInteger.ONE).modInverse(Q)).mod(Q)
            var x = xx.modPow(Q.add(BigInteger.valueOf(3)).shiftRight(3), Q)
            if (x.multiply(x).mod(Q) != xx) x = x.multiply(ROOT).mod(Q)
            if (x.multiply(x).mod(Q) != xx) throw IOException("Not a point.")
            return of(if (x.testBit(0) != all.testBit(255)) Q.subtract(x).mod(Q) else x, y)
        }
    }
}

object Adb {
    /** Puts a line on the right network before it is used. */
    @Volatile var via: (Socket) -> Unit = {}
    /** A watch lets its wifi doze, and the first try or two may only wake it. One that answers and says no is not asked again. */
    private fun reach(host: String, port: Int): Socket {
        var last: IOException? = null
        for (n in 1..4) {
            val s = Socket()
            try { via(s); s.connect(InetSocketAddress(host, port), 5000); s.tcpNoDelay = true; s.soTimeout = 15_000; return s }
            catch (e: IOException) { s.close(); last = e; if (e is ConnectException && e.message.orEmpty().contains("refused", true)) throw AdbOops("port", e.message.orEmpty(), e) }
            if (n < 4) Thread.sleep(700)
        }
        throw AdbOops("reach", last?.message.orEmpty(), last)
    }
    private fun safe(key: AdbKey, tcp: Socket, host: String, port: Int) = (key.tls.socketFactory.createSocket(tcp, host, port, true) as SSLSocket).apply { useClientMode = true; enabledProtocols = arrayOf("TLSv1.3"); startHandshake() }

    /** Swaps keys with a watch that is showing a pairing code. The code is good for one try. */
    fun pair(host: String, port: Int, code: String, key: AdbKey, name: String = "Ledger") {
        reach(host, port).use { tcp ->
            val s = try { safe(key, tcp, host, port) } catch (e: IOException) { throw AdbOops("port", "This is not the pairing port.", e) }
            s.use {
                val inp = DataInputStream(s.inputStream); val out = s.outputStream
                fun swap(type: Int, b: ByteArray): ByteArray {
                    out.write(ByteBuffer.allocate(6 + b.size).put(1).put(type.toByte()).putInt(b.size).put(b).array()); out.flush()
                    val v = inp.readUnsignedByte(); val t = inp.readUnsignedByte(); val n = inp.readInt()
                    if (v != 1 || t != type || n !in 1..16_384) throw IOException("An answer that makes no sense.")
                    return ByteArray(n).also { inp.readFully(it) }
                }
                try {
                    val spake = Spake(code.toByteArray() + Conscrypt.exportKeyingMaterial(s, "adb-label\u0000", null, 64))
                    val shared = spake.finish(swap(0, spake.msg)); val mac = Mac.getInstance("HmacSHA256")
                    mac.init(SecretKeySpec(ByteArray(32), "HmacSHA256")); val prk = mac.doFinal(shared)
                    mac.init(SecretKeySpec(prk, "HmacSHA256")); val aes = SecretKeySpec(mac.doFinal("adb pairing_auth aes-128-gcm key".toByteArray() + 1).copyOf(16), "AES")
                    fun crypt(mode: Int, b: ByteArray) = Cipher.getInstance("AES/GCM/NoPadding").run { init(mode, aes, GCMParameterSpec(128, ByteArray(12))); doFinal(b) }
                    val me = key.line(name).copyInto(ByteArray(8192), 1)
                    crypt(Cipher.DECRYPT_MODE, swap(1, crypt(Cipher.ENCRYPT_MODE, me)))
                } catch (e: IOException) { throw AdbOops("code", e.message.orEmpty(), e) } catch (e: java.security.GeneralSecurityException) { throw AdbOops("code", e.message.orEmpty(), e) }
            }
        }
    }
    /** An open line to a watch that has been paired. */
    fun join(host: String, port: Int, key: AdbKey) = AdbLine(reach(host, port)) { safe(key, it, host, port) }
}

class AdbLine(private val tcp: Socket, up: (Socket) -> SSLSocket) : Closeable {
    private class Msg(val cmd: Int, val a: Int, val b: Int, val data: ByteArray)
    private var inp = DataInputStream(tcp.inputStream); private var out = tcp.outputStream; private var most = 4096; private var last = 0; private var line: Socket = tcp
    init {
        try {
            put(CNXN, 0x01000001, 1 shl 20, "host::features=shell_v2,cmd\u0000".toByteArray())
            val first = try { get() } catch (e: IOException) { throw AdbOops("port", "It did not answer.", e) }
            // An old watch, or one with plain debugging over wifi, asks for a key another way. Only the safe line is used here.
            if (first.cmd != STLS) throw AdbOops("port", "It did not offer a safe line.")
            put(STLS, 0x01000000, 0, ByteArray(0))
            // A watch that does not know this phone lets the line open and then shuts it.
            try { val s = up(tcp); line = s; inp = DataInputStream(s.inputStream); out = s.outputStream; val hi = get(); if (hi.cmd != CNXN) throw IOException("No welcome."); most = hi.b.coerceIn(4096, 256 * 1024) }
            catch (e: SSLException) { throw AdbOops("pair", e.message.orEmpty(), e) } catch (e: EOFException) { throw AdbOops("pair", "", e) } catch (e: java.net.SocketException) { throw AdbOops("pair", e.message.orEmpty(), e) }
        } catch (e: Throwable) { close(); throw e }
    }
    /** Runs one command and gives back what it said. */
    fun run(command: String): String = open("exec:$command", null, 0) {}
    /** Sends an app file and installs it over the one that is there, so nothing it holds is lost. */
    fun install(apk: InputStream, size: Long, moved: (Long) -> Unit) {
        val said = open("exec:cmd package install -r -S $size", apk, size, moved).trim()
        if (!said.startsWith("Success")) throw AdbOops(when { "INSUFFICIENT_STORAGE" in said -> "room"; "UPDATE_INCOMPATIBLE" in said -> "sign"; "VERSION_DOWNGRADE" in said -> "old"; else -> "fail" }, said.take(300))
    }
    private fun open(what: String, from: InputStream?, size: Long, moved: (Long) -> Unit): String {
        // A small, busy watch can pause for a good while between pieces.
        if (from != null) line.soTimeout = 60_000
        val me = ++last; put(OPEN, me, 0, (what + "\u0000").toByteArray()); val heard = java.io.ByteArrayOutputStream(); var them = 0; var sent = 0L; val buf = ByteArray(most)
        while (true) {
            // Once it has the whole app it may well have gone on to install it, even if it never got to say so.
            val m = try { get() } catch (e: IOException) { throw AdbOops(if (from != null && sent >= size) "unsure" else "gone", e.message.orEmpty(), e) }
            if (m.b != me) continue
            when (m.cmd) {
                OKAY -> { them = m.a; moved(sent)
                    if (from != null && sent < size) { val n = from.read(buf, 0, minOf(buf.size.toLong(), size - sent).toInt()); if (n < 0) throw IOException("The file ended early.")
                        try { put(WRTE, me, them, buf, n) } catch (e: IOException) { throw AdbOops("gone", e.message.orEmpty(), e) }; sent += n
                        // The watch checks the whole app before it says anything more, which takes it a while.
                        if (sent >= size) line.soTimeout = 240_000 } }
                WRTE -> { heard.write(m.data); put(OKAY, me, m.a, ByteArray(0)) }
                CLSE -> { if (them != 0) runCatching { put(CLSE, me, them, ByteArray(0)) }; line.soTimeout = 15_000; return heard.toString("UTF-8") }
            }
        }
    }
    private fun put(cmd: Int, a: Int, b: Int, data: ByteArray, n: Int = data.size) {
        var sum = 0; for (i in 0 until n) sum += data[i].toInt() and 255
        out.write(ByteBuffer.allocate(24 + n).order(ByteOrder.LITTLE_ENDIAN).putInt(cmd).putInt(a).putInt(b).putInt(n).putInt(sum).putInt(cmd.inv()).put(data, 0, n).array()); out.flush()
    }
    private fun get(): Msg {
        val h = ByteBuffer.wrap(ByteArray(24).also { inp.readFully(it) }).order(ByteOrder.LITTLE_ENDIAN); val cmd = h.int; val a = h.int; val b = h.int; val n = h.int; h.int
        if (h.int != cmd.inv() || n !in 0..(1 shl 20)) throw IOException("An answer that makes no sense.")
        return Msg(cmd, a, b, ByteArray(n).also { inp.readFully(it) })
    }
    override fun close() { runCatching { line.close() }; runCatching { tcp.close() } }
    private companion object { const val CNXN = 0x4e584e43; const val STLS = 0x534c5453; const val OPEN = 0x4e45504f; const val OKAY = 0x59414b4f; const val WRTE = 0x45545257; const val CLSE = 0x45534c43 }
}
