package app.ledger.fitness

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.location.OnNmeaMessageListener
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.io.File
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** Listens to the phone's GPS. Heights come out above the sea, as on a map, or not at all. */
class Ears(private val c: Context, private val got: (Fix, Float?) -> Unit) : LocationListener {
    private val m = c.getSystemService(LocationManager::class.java)
    private var geoid: Double? = null
    var is_ = ""; private set
    var last: Fix? = null; private set
    private val nmea = OnNmeaMessageListener { s, _ -> if (s.length > 6 && s.startsWith("GGA", 3)) s.split(',').getOrNull(11)?.toDoubleOrNull()?.let { geoid = it } }

    @SuppressLint("MissingPermission")
    fun start() {
        if (LocationManager.GPS_PROVIDER !in m.allProviders) { is_ = "none"; return }
        is_ = if (m.isProviderEnabled(LocationManager.GPS_PROVIDER)) "wait" else "off"
        m.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, this, Looper.getMainLooper())
        runCatching { m.addNmeaListener(nmea, Handler(Looper.getMainLooper())) }
    }
    fun stop() { m.removeUpdates(this); runCatching { m.removeNmeaListener(nmea) }; is_ = "" }
    override fun onLocationChanged(l: Location) {
        val high = when { Build.VERSION.SDK_INT >= 34 && l.hasMslAltitude() -> l.mslAltitudeMeters; l.hasAltitude() && geoid != null && !(l.hasVerticalAccuracy() && l.verticalAccuracyMeters > 20) -> l.altitude - geoid!!; else -> null }
        // The time a satellite gives can differ from the phone's clock, which everything else here is timed by.
        val now = System.currentTimeMillis(); val f = Fix(if (abs(l.time - now) < 5000) l.time else now, l.latitude, l.longitude, high, if (l.hasAccuracy()) l.accuracy else 99f, false)
        last = f; is_ = if (f.ac <= 30) "on" else "weak"; got(f, if (l.hasSpeed()) l.speed else null)
    }
    override fun onProviderDisabled(p: String) { is_ = "off" }
    override fun onProviderEnabled(p: String) { is_ = "wait" }
    @Deprecated("Phones before Android 10 still call it.") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
    /** What the pages show: how good the signal is, and where the phone is. */
    fun put(o: JSONObject) { val f = last; val old = f != null && System.currentTimeMillis() - f.t > 15_000; o.put("sig", if (old && is_ == "on") "weak" else is_); if (f != null && !old) o.put("ac", f.ac.roundToInt()).put("la", f.la).put("lo", f.lo) }
}

/**
 * Records a run or ride, with the screen on or off, and shows that it is doing so for as long as it does.
 * Every point goes straight into a file inside the app, so nothing is lost if the phone closes Ledger.
 */
class Tracker : Service() {
    private lateinit var ears: Ears
    private var trip = Trip("run")
    private var calm = Steady("run")
    private var broken = false
    private var mine = ""
    private var lock: PowerManager.WakeLock? = null
    private var voice: TextToSpeech? = null
    private var focus: AudioFocusRequest? = null
    private var drawn = 0L

    override fun onBind(i: Intent?): IBinder? = null
    override fun onCreate() {
        super.onCreate()
        ears = Ears(this) { f, v ->
            val p = if (at(this) > 0 && f.t >= at(this) - 1000) calm.next(Fix(f.t, f.la, f.lo, f.al, f.ac, broken), v) else null
            if (p != null) { val n = trip.laps.size; if (trip.take(p)) { broken = false; keep(this, p); if (trip.laps.size > n) lap(trip.laps.size, trip.laps.last()) } }
            if (System.currentTimeMillis() - drawn > 4000) show()
        }
    }
    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (!prefs(this).getBoolean("on", false)) { stopSelf(); return START_NOT_STICKY }
        // Android may refuse this if it is starting Ledger again by itself. The pages start it again when they are next opened.
        if (runCatching { ServiceCompat.startForeground(this, NOTE, note(), if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0) }.isFailure) { stopSelf(); return START_NOT_STICKY }
        prefs(this).getString("id", "")!!.let { if (it != mine) { mine = it; broken = false; calm = Steady(prefs(this).getString("kind", "run")!!); trip = Trip(prefs(this).getString("kind", "run")!!); points(this).forEach { p -> trip.take(p) } } }
        if (live == null) {
            live = this
            lock = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ledger:track").apply { acquire(16 * 3_600_000L) }
            ears.start()
            if (speaks()) voice = TextToSpeech(this) { if (it == TextToSpeech.SUCCESS) voice?.language = Locale.UK }.apply { setOnUtteranceProgressListener(object : UtteranceProgressListener() { override fun onStart(u: String?) {} ; override fun onDone(u: String?) = quiet(); @Deprecated("Still called by older voices.") override fun onError(u: String?) = quiet() }) }
        }
        when (i?.action) { "pause" -> set(true); "go" -> set(false) }
        show(); return START_STICKY
    }
    override fun onDestroy() { if (live === this) live = null; ears.stop(); if (lock?.isHeld == true) lock?.release(); quiet(); voice?.shutdown(); super.onDestroy() }

    private fun speaks() = prefs(this).getBoolean("voice", true)
    private fun quiet() { focus?.let { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(it) }; focus = null }
    /** Says each kilometre, turning music down while it does. */
    private fun lap(n: Int, secs: Double) {
        if (!speaks() || voice == null) return
        val ride = prefs(this).getString("kind", "") == "ride"; if (ride && n % 5 != 0) return
        val s = secs.roundToInt(); fun many(k: Int, w: String) = "$k $w${if (k == 1) "" else "s"}"
        val said = if (ride) "$n kilometres. Average ${(trip.d / trip.m * 3.6).roundToInt()} kilometres an hour." else "Kilometre $n. " + listOfNotNull(if (s >= 60) many(s / 60, "minute") else null, if (s % 60 > 0) many(s % 60, "second") else null).joinToString(" ") + "."
        val how = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
        quiet(); focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(how).build().also { getSystemService(AudioManager::class.java).requestAudioFocus(it) }
        voice?.setAudioAttributes(how); if (voice?.speak(said, TextToSpeech.QUEUE_FLUSH, null, "km") != TextToSpeech.SUCCESS) quiet()
    }
    private fun set(paused: Boolean) {
        val p = prefs(this); val was = p.getLong("at", 0); val now = System.currentTimeMillis()
        if (paused && was > 0) p.edit().putLong("at", 0).putFloat("base", p.getFloat("base", 0f) + (now - was) / 1000f).commit() else if (!paused && was == 0L) { broken = true; p.edit().putLong("at", now).commit() }
    }
    private fun show() { drawn = System.currentTimeMillis(); getSystemService(android.app.NotificationManager::class.java).notify(NOTE, note()) }
    private fun note(): Notification {
        val p = prefs(this); val at = p.getLong("at", 0); val base = (p.getFloat("base", 0f) * 1000).toLong(); val guide = p.getBoolean("guide", false)
        val km = String.format(Locale.UK, "%.2f km", trip.d / 1000); val what = when (p.getString("kind", "")) { "ride" -> "ride"; "walk" -> "walk"; "hike" -> "hike"; else -> "run" }
        val b = NotificationCompat.Builder(this, "track").setSmallIcon(R.drawable.ic_note).setColor(getColor(R.color.gold)).setOngoing(true).setSilent(true).setOnlyAlertOnce(true).setCategory(NotificationCompat.CATEGORY_WORKOUT).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentTitle(if (at > 0) km else "$km, paused").setContentText(when (ears.is_) { "off" -> "Location is switched off, so your $what is not being measured"; "wait" -> "Finding where you are"; else -> "Recording your $what" })
            .setContentIntent(PendingIntent.getActivity(this, 31, Intent(this, MainActivity::class.java).putExtra("to", if (guide) "running" else "record").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        if (at > 0) b.setWhen(at - base).setShowWhen(true).setUsesChronometer(true) else b.setShowWhen(false)
        if (!guide) b.addAction(0, if (at > 0) "Pause" else "Resume", PendingIntent.getService(this, 32, Intent(this, Tracker::class.java).setAction(if (at > 0) "pause" else "go"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        return b.build()
    }

    companion object {
        private const val NOTE = 7
        @Volatile private var live: Tracker? = null
        private var list: MutableList<String>? = null
        private fun prefs(c: Context) = c.getSharedPreferences("track", Context.MODE_PRIVATE)
        private fun at(c: Context) = prefs(c).getLong("at", 0)
        private fun file(c: Context) = File(c.filesDir, "track.txt")
        /** One point to a line, as JSON. A last line cut short by a crash is dropped. */
        private fun lines(c: Context): MutableList<String> = list ?: (if (file(c).exists()) file(c).readLines().filter { it.startsWith("[") && it.endsWith("]") }.toMutableList() else mutableListOf()).also { list = it }
        private fun keep(c: Context, f: Fix) = synchronized(this) { val s = "[${f.t},${String.format(Locale.US, "%.6f,%.6f", f.la, f.lo)},${f.al?.let { String.format(Locale.US, "%.1f", it) }},${f.ac.roundToInt()},${if (f.b) 1 else 0}]"; lines(c).add(s); file(c).appendText(s + "\n") }
        private fun points(c: Context) = synchronized(this) { lines(c).map { JSONArray(it) }.map { Fix(it.getLong(0), it.getDouble(1), it.getDouble(2), if (it.isNull(3)) null else it.getDouble(3), it.getInt(4).toFloat(), it.getInt(5) == 1) } }

        fun allowed(c: Context) = c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        fun begin(c: Context, o: JSONObject) {
            val e = prefs(c).edit().putBoolean("on", true).putString("id", o.getString("id")).putString("kind", o.getString("kind")).putBoolean("guide", o.optBoolean("guide"))
            if (o.has("voice")) e.putBoolean("voice", o.getBoolean("voice"))
            if (!o.optBoolean("keep")) { synchronized(this) { file(c).delete(); list = null }; e.putLong("at", System.currentTimeMillis()).putFloat("base", 0f) }
            e.commit(); ContextCompat.startForegroundService(c, Intent(c, Tracker::class.java))
        }
        fun pause(c: Context, on: Boolean) { live?.let { it.set(on); it.show() } }
        fun stop(c: Context) { prefs(c).edit().clear().commit(); c.stopService(Intent(c, Tracker::class.java)); synchronized(this) { file(c).delete(); list = null } }
        /** Everything the pages need, with the points from number `from` on. */
        fun read(c: Context, from: Int, warm: Ears?): String {
            val p = prefs(c); val o = JSONObject().put("on", live != null).put("id", p.getString("id", "")).put("at", p.getLong("at", 0)).put("base", p.getFloat("base", 0f).toDouble())
            (live?.ears ?: warm)?.put(o)
            val l = synchronized(this) { lines(c).let { if (from < it.size) it.subList(maxOf(0, from), it.size).joinToString(",") else "" } }
            return o.toString().dropLast(1) + ",\"l\":[$l]}"
        }
    }
}
