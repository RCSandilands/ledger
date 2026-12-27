package app.ledger.fitness

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.min
import org.json.JSONObject

/** A picture shared with Ledger, made small enough to hand over and turned the right way up. */
object Picture {
    private const val LONG = 2400
    /** How much smaller it has to be. A long screenshot keeps enough width for its words to be read. */
    fun scale(w: Int, h: Int): Float { val long = max(w, h).toFloat(); val short = min(w, h).toFloat(); return if (long <= LONG) 1f else min(1f, max(LONG / long, min(1080f / short, kotlin.math.sqrt(9_000_000f / (long * short))))) }
    fun read(from: ContentResolver, uri: Uri): JSONObject {
        val b = from.openInputStream(uri)!!.use { s -> val out = ByteArrayOutputStream(); val part = ByteArray(65_536); while (true) { val n = s.read(part); if (n < 0) break; out.write(part, 0, n); if (out.size() > 60_000_000) error("Too big") }; out.toByteArray() }
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(b, 0, b.size, o); val png = o.outMimeType == "image/png"
        if (png && scale(o.outWidth, o.outHeight) == 1f && b.size < 8_000_000) return say("image/png", b)
        val small = decode(b); val out = ByteArrayOutputStream(); small.compress(if (png) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG, 92, out); return say(if (png) "image/png" else "image/jpeg", out.toByteArray())
    }
    private fun decode(b: ByteArray): Bitmap {
        if (Build.VERSION.SDK_INT >= 28) return ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(b))) { d, i, _ -> val s = scale(i.size.width, i.size.height); d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE; if (s < 1f) d.setTargetSize(max(1, (i.size.width * s).toInt()), max(1, (i.size.height * s).toInt())) }
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(b, 0, b.size, o); val s = scale(o.outWidth, o.outHeight); o.inJustDecodeBounds = false; o.inSampleSize = max(1, (1 / s).toInt())
        val a = BitmapFactory.decodeByteArray(b, 0, b.size, o) ?: error("Not a picture"); val more = min(1f, scale(a.width, a.height)); val turn = when (runCatching { ExifInterface(b.inputStream()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1) }.getOrDefault(1)) { 3 -> 180f; 6 -> 90f; 8 -> 270f; else -> 0f }
        return if (more == 1f && turn == 0f) a else Bitmap.createBitmap(a, 0, 0, a.width, a.height, Matrix().apply { postScale(more, more); postRotate(turn) }, true)
    }
    private fun say(type: String, b: ByteArray) = JSONObject().put("kind", "image").put("type", type).put("b64", Base64.encodeToString(b, Base64.NO_WRAP))
}
