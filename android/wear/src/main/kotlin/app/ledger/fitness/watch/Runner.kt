package app.ledger.fitness.watch

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.health.services.client.ExerciseClient
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.MeasureCallback
import androidx.health.services.client.data.AggregateDataType
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.BatchingMode
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.DataTypeAvailability
import androidx.health.services.client.data.DeltaDataType
import androidx.health.services.client.data.ExerciseConfig
import androidx.health.services.client.data.ExerciseLapSummary
import androidx.health.services.client.data.ExerciseState
import androidx.health.services.client.data.ExerciseTrackedStatus
import androidx.health.services.client.data.ExerciseType
import androidx.health.services.client.data.ExerciseTypeCapabilities
import androidx.health.services.client.data.ExerciseUpdate
import androidx.health.services.client.data.LocationAccuracy
import androidx.health.services.client.data.LocationAvailability
import androidx.health.services.client.data.WarmUpConfig
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import app.ledger.fitness.Post
import app.ledger.fitness.Taps
import app.ledger.fitness.objects
import com.google.android.gms.wearable.Asset
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import com.google.common.util.concurrent.FutureCallback
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.io.File
import java.time.Instant
import java.util.Locale
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** Recordings kept on the watch, and whether the phone has each one yet. */
object Kept {
    private fun dir(c: Context) = File(c.filesDir, "runs").apply { mkdirs() }
    fun lines(c: Context, id: String) = File(dir(c), "$id.txt")
    fun whole(c: Context, id: String) = File(dir(c), "$id.json")
    private fun p(c: Context) = c.getSharedPreferences("runs", Context.MODE_PRIVATE)
    @Synchronized fun list(c: Context): List<JSONObject> = runCatching { JSONArray(p(c).getString("l", "[]")) }.getOrNull().objects()
    @Synchronized private fun save(c: Context, l: List<JSONObject>) { p(c).edit().putString("l", JSONArray(l).toString()).commit() }
    /** Puts a finished recording in the list. The last 30 stay, and one the phone has not taken is never dropped. */
    fun keep(c: Context, t: Tally, id: String, lines: List<String>, plan: JSONObject?) {
        whole(c, id).writeText(Tally.pack(t, id, lines, plan).toString())
        val x = JSONObject().put("id", id).put("kind", t.sort.id).put("start", t.start).put("secs", t.secs().roundToInt()).put("m", t.dist.roundToInt()).put("sent", false).apply { plan?.let { q -> Coached.key(q).takeIf { it.isNotEmpty() }?.let { put("plan", it) }; put("name", q.optString("name")) }; list(c).firstOrNull { it.optString("id") == id }?.optInt("felt")?.takeIf { it > 0 }?.let { put("felt", it) } }
        val l = (list(c).filter { it.optString("id") != id } + x).sortedByDescending { it.optLong("start") }; val out = l.drop(30).filter { it.optBoolean("sent") }.map { it.optString("id") }.toSet()
        save(c, l.filter { it.optString("id") !in out }); out.forEach { lines(c, it).delete(); whole(c, it).delete() }
    }
    /** How hard it was, kept beside it here and sent to the phone by itself, as the recording may already be there. */
    fun felt(c: Context, id: String, v: Int) { val l = list(c); val x = l.firstOrNull { it.optString("id") == id }; if (x != null) { x.put("felt", v); save(c, l) }; Hold.tap(c, Taps.felt(id, v, date = Instant.ofEpochMilli(x?.optLong("start") ?: id.drop(1).toLongOrNull() ?: System.currentTimeMillis()).atZone(java.time.ZoneId.systemDefault()).toLocalDate())) }
    fun drop(c: Context, id: String) { save(c, list(c).filter { it.optString("id") != id }); lines(c, id).delete(); whole(c, id).delete(); runCatching { Wearable.getDataClient(c).deleteDataItems(android.net.Uri.parse("wear://*${Post.RUN}/$id")) } }
    /** Leaves it where the phone will find it, however long that takes. Doing it twice changes nothing. */
    fun send(c: Context, id: String) {
        val f = whole(c, id); if (!f.exists()) return
        runCatching { Wearable.getDataClient(c).putDataItem(PutDataMapRequest.create("${Post.RUN}/$id").apply { dataMap.putAsset("run", Asset.createFromBytes(Post.squeeze(f.readBytes()))); dataMap.putLong("size", f.length()) }.asPutDataRequest().setUrgent()) }
    }
    fun late(c: Context) = list(c).filter { !it.optBoolean("sent") }.forEach { send(c, it.optString("id")) }
    /** The phone says which ones it has. */
    fun had(c: Context, ids: Set<String>): Boolean { val l = list(c); val new = l.filter { !it.optBoolean("sent") && it.optString("id") in ids }; if (new.isEmpty()) return false; new.forEach { it.put("sent", true) }; save(c, l); return true }
    /** Put back together from its lines, for looking at. */
    fun open(c: Context, id: String, top: Int): Tally? { val x = list(c).firstOrNull { it.optString("id") == id } ?: return null; val f = lines(c, id); if (!f.exists()) return null; val l = f.readLines(); val h = head(l.firstOrNull()); return Tally.of(Sort.of(x.optString("kind")), top, aim(h), Seg.list(h?.optJSONObject("plan")?.optJSONArray("segs")), l.drop(1)) }
    /** The first line of a recording says what it was meant to be. */
    fun head(l: String?): JSONObject? = runCatching { JSONObject(l!!) }.getOrNull()
    fun aim(h: JSONObject?) = h?.optJSONObject("aim")?.let { Aim(it.optString("k"), it.optDouble("v"), it.optDouble("to", it.optDouble("v"))) }
}

/** Where things stand, for whatever is on the screen. */
object Go {
    /** "", ready (finding GPS), on, off (another way of saying paused), rest (counting how fast the heart slows) or bad. */
    @Volatile var is_ = ""
    @Volatile var tally: Tally? = null
    @Volatile var sort = Sort.RUN
    @Volatile var id = ""
    /** 0 looking, 1 found, -1 none here, -2 not allowed. */
    @Volatile var gps = 0
    @Volatile var beat = 0
    @Volatile var auto = false
    @Volatile var other = false
    @Volatile var why = ""
    /** The last thing worth a buzz, shown for a few seconds. */
    @Volatile var said: Cue? = null
    @Volatile var saidAt = 0L
    /** Start as soon as the sensors answer, for the heart rate of a gym session that is followed on its own page. */
    @Volatile var along = false
    var aim: Aim? = null
    var plan: JSONObject? = null
    @Volatile var changed: (() -> Unit)? = null
    fun tell() { changed?.invoke() }

    private fun p(c: Context) = c.getSharedPreferences("go", Context.MODE_PRIVATE)
    fun autoPause(c: Context) = p(c).getBoolean("autop", true)
    fun autoPause(c: Context, on: Boolean) = p(c).edit().putBoolean("autop", on).apply()
    fun voice(c: Context) = p(c).getBoolean("voice", false)
    /** Whether they have been asked if the coach may speak. */
    fun asked(c: Context) = p(c).contains("voice")
    /** How much the coach says: 0 only when a part changes, 1 the moments that matter, 2 tips as well. */
    fun coach(c: Context) = p(c).getInt("coach", 1).coerceIn(0, 2)
    fun coach(c: Context, v: Int) = p(c).edit().putInt("coach", v).apply()
    fun guide(c: Context) = p(c).getBoolean("guide", true)
    fun guide(c: Context, on: Boolean) = p(c).edit().putBoolean("guide", on).apply()
    fun voice(c: Context, on: Boolean) = p(c).edit().putBoolean("voice", on).apply()
    /** The recording that was under way when Ledger was last alive, if there is one. */
    fun open(c: Context) = p(c).getString("open", "").orEmpty()
    fun open(c: Context, id: String) { p(c).edit().putString("open", id).commit() }
    private fun has(c: Context, p: String) = c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
    val HEART = if (Build.VERSION.SDK_INT >= 36) "android.permission.health.READ_HEART_RATE" else Manifest.permission.BODY_SENSORS
    fun heart(c: Context) = has(c, HEART)
    fun moves(c: Context) = has(c, Manifest.permission.ACTIVITY_RECOGNITION)
    fun place(c: Context) = has(c, Manifest.permission.ACCESS_FINE_LOCATION)
    /** What has to be asked for before this kind can be recorded. */
    fun wants(c: Context, s: Sort) = listOfNotNull(HEART, Manifest.permission.ACTIVITY_RECOGNITION, if (s.out) Manifest.permission.ACCESS_FINE_LOCATION else null, if (Build.VERSION.SDK_INT >= 33) Manifest.permission.POST_NOTIFICATIONS else null).filter { !has(c, it) }.let { l -> if (Manifest.permission.ACCESS_FINE_LOCATION in l) l + Manifest.permission.ACCESS_COARSE_LOCATION else l }
    fun able(c: Context) = heart(c) || moves(c)

    fun beside(c: Context) { if (is_ !in listOf("on", "off", "ready") && able(c)) { along = true; aim = null; plan = null; ready(c, Sort.GYM) } }
    fun ready(c: Context, s: Sort) { sort = s; send(c, "ready") }
    fun send(c: Context, what: String) { val i = Intent(c, Runner::class.java).setAction(what); if (what == "ready") runCatching { ContextCompat.startForegroundService(c, i) }.onFailure { why = "Your watch would not start recording. Open Ledger and try again."; is_ = "bad"; tell() } else runCatching { c.startService(i) } }
}

/** Records with the watch's own sensors, screen on or off, through the health service that comes with the watch. */
class Runner : Service() {
    private val client: ExerciseClient by lazy { HealthServices.getClient(this).exerciseClient }
    private val main = Handler(Looper.getMainLooper())
    private var can: ExerciseTypeCapabilities? = null
    private var out: java.io.Writer? = null
    private var lock: PowerManager.WakeLock? = null
    private var talk: TextToSpeech? = null
    private var ending = false
    /** Readings every few seconds with the screen off, where the watch can, so that a buzz comes on time. */
    private var quick = emptySet<BatchingMode>()
    private var noted = 0L
    private val last = HashMap<String, Long>()
    /** Samsung's own estimate of sweat, for a run, on a watch where its sensors are open to Ledger. The run never waits for it. */
    private var sweat: Sweat? = null

    override fun onBind(i: Intent?): IBinder? = null
    private fun <T> ListenableFuture<T>.then(bad: (Throwable) -> Unit = {}, ok: (T) -> Unit) = whenDone(this, ContextCompat.getMainExecutor(this@Runner), bad) { if (it != null) ok(it) }
    /** For the ones that only say it is done. */
    private fun ListenableFuture<Void>.done(bad: (Throwable) -> Unit = {}, ok: () -> Unit = {}) = whenDone(this, ContextCompat.getMainExecutor(this@Runner), bad) { ok() }

    override fun onStartCommand(i: Intent?, flags: Int, n: Int): Int {
        val what = i?.action ?: "back"; val open = Go.open(this)
        if (what in listOf("ready", "back")) {
            if (what == "back" && open.isEmpty() || !Go.able(this)) { stopSelf(); return START_NOT_STICKY }
            if (!front()) { Go.why = "Your watch would not start recording. Open Ledger and try again."; Go.is_ = "bad"; Go.tell(); stopSelf(); return START_NOT_STICKY }
        }
        when (what) {
            "ready" -> if (open.isNotEmpty()) again(open) else ready()
            "back" -> again(open)
            "start" -> start()
            "pause" -> client.pauseExerciseAsync().done({ put("p"); state("off") })
            "resume" -> client.resumeExerciseAsync().done({ put("r"); state("on") })
            "next" -> put("j")
            "lap" -> { put("l"); buzz(longArrayOf(0, 60)) }
            "end" -> finish()
            "skip" -> close()
            "quit" -> quit()
        }
        return if (Go.open(this).isNotEmpty()) START_STICKY else START_NOT_STICKY
    }
    /** Says it is recording for as long as it is. The watch insists on that. */
    private fun front(): Boolean {
        val m = getSystemService(NotificationManager::class.java); m.createNotificationChannel(NotificationChannel("go", "Recording", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        val kinds = (if (Go.place(this) && Go.sort.out) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0) or (if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else 0)
        return runCatching { ServiceCompat.startForeground(this, NOTE, note(), kinds) }.isSuccess
    }
    private fun note(): Notification {
        val to = PendingIntent.getActivity(this, 5, Intent(this, if (Lift.on(this) && Go.sort == Sort.GYM) GymPage::class.java else RunPage::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val t = Go.tally; val s = Go.sort; val icon = if (s.wheels) R.drawable.ic_ride else if (s.feet) R.drawable.ic_run else R.drawable.ic_train; val far = t != null && s.far
        val b = NotificationCompat.Builder(this, "go").setSmallIcon(icon).setContentTitle(s.title).setContentText(if (far) "${far(t!!.dist)} km" else "Recording").setOngoing(true).setSilent(true).setCategory(NotificationCompat.CATEGORY_WORKOUT).setContentIntent(to)
        runCatching {
            val st = Status.Builder().addTemplate(if (far) "#d# km  #t#" else "#t#").apply { if (far) addPart("d", Status.TextPart(far(t!!.dist))); val run = SystemClock.elapsedRealtime() - ((t?.secs(System.currentTimeMillis()) ?: 0.0) * 1000).toLong(); addPart("t", if (t?.paused == true) Status.StopwatchPart(run, SystemClock.elapsedRealtime()) else Status.StopwatchPart(run)) }.build()
            OngoingActivity.Builder(applicationContext, NOTE, b).setStaticIcon(icon).setTouchIntent(to).setCategory(NotificationCompat.CATEGORY_WORKOUT).apply { if (t != null) setStatus(st) }.build().apply(applicationContext)
        }
        return b.build()
    }
    private fun renote() { noted = System.currentTimeMillis(); getSystemService(NotificationManager::class.java).notify(NOTE, note()) }
    private fun state(s: String) { if (Go.is_ != s) { Go.is_ = s; if (Go.tally != null) renote() }; Go.tell() }
    private fun bad(why: String) { Go.why = why; state("bad"); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }

    private fun type() = when (Go.sort) { Sort.RUN -> ExerciseType.RUNNING; Sort.RIDE -> ExerciseType.BIKING; Sort.WALK -> ExerciseType.WALKING; Sort.HIKE -> ExerciseType.HIKING; Sort.TREAD -> ExerciseType.RUNNING_TREADMILL; Sort.SPIN -> ExerciseType.BIKING_STATIONARY; Sort.ROW -> ExerciseType.ROWING_MACHINE; Sort.ELL -> ExerciseType.ELLIPTICAL; Sort.GYM -> ExerciseType.STRENGTH_TRAINING }
    /** Finds the satellites and the heartbeat before the start, so that the first metres count. */
    private fun ready() {
        // The one before may still be counting how fast the heart settles, and would take this one with it when it stopped.
        if (calming) settle(); if (Go.voice(this)) voice(); Go.tally = null; Go.beat = 0; Go.gps = if (!Go.sort.out) 1 else if (Go.place(this)) 0 else -2; Go.why = ""; Go.other = false; state("ready")
        sweat?.close(); sweat = if (Go.sort == Sort.RUN && Sensors.IN && Go.moves(this) && What.BODY.may(this)) Hold.glimpse(this).who?.let { w -> runCatching { Sensors.sweat(this, w) { ml -> main.post { if (calming) { put("z", "$ml"); Go.tell() } } } }.getOrNull() } else null
        client.getCurrentExerciseInfoAsync().then { x -> Go.other = x.exerciseTrackedStatus == ExerciseTrackedStatus.OTHER_APP_IN_PROGRESS; Go.tell() }
        client.getCapabilitiesAsync().then({ bad("Your watch’s health service did not answer. Restart the watch and try again.") }) { all ->
            val x = runCatching { all.getExerciseTypeCapabilities(type()) }.getOrNull() ?: return@then bad("This watch cannot record that."); can = x; quick = all.supportedBatchingModeOverrides.filter { it == BatchingMode.HEART_RATE_5_SECONDS }.toSet(); client.setUpdateCallback(back)
            if (Go.along) { Go.along = false; client.getCurrentExerciseInfoAsync().then({ quit() }) { i -> if (Go.is_ == "ready") { if (i.exerciseTrackedStatus == ExerciseTrackedStatus.OTHER_APP_IN_PROGRESS) quit() else start() } }; return@then }
            val warm = listOfNotNull(if (Go.heart(this)) DataType.HEART_RATE_BPM else null, if (Go.sort.out && Go.place(this)) DataType.LOCATION else null).filter { it in x.supportedDataTypes }.toSet()
            if (Go.is_ == "ready" && warm.isNotEmpty() && !Go.other) client.prepareExerciseAsync(WarmUpConfig(type(), warm)).done()
        }
    }
    private val HEARTS = setOf<DataType<*, *>>(DataType.HEART_RATE_BPM, DataType.HEART_RATE_BPM_STATS, DataType.VO2_MAX)
    private fun start() {
        val x = can ?: return bad("Your watch’s health service did not answer. Restart the watch and try again."); if (Go.is_ != "ready") return
        val want = listOf<DataType<*, *>>(DataType.HEART_RATE_BPM, DataType.LOCATION, DataType.DISTANCE_TOTAL, DataType.STEPS_TOTAL, DataType.STEPS_PER_MINUTE, DataType.CALORIES_TOTAL, DataType.ABSOLUTE_ELEVATION, DataType.ELEVATION_GAIN_TOTAL, DataType.ELEVATION_LOSS_TOTAL, DataType.FLOORS_TOTAL, DataType.VO2_MAX, DataType.GROUND_CONTACT_TIME, DataType.VERTICAL_OSCILLATION, DataType.VERTICAL_RATIO, DataType.STRIDE_LENGTH)
            .filter { it in x.supportedDataTypes && (it !in HEARTS || Go.heart(this)) && (it != DataType.LOCATION || Go.sort.out && Go.place(this)) && (it in HEARTS || it == DataType.LOCATION || Go.moves(this)) }.toSet()
        val g = Hold.glimpse(this); val now = System.currentTimeMillis(); val id = "w$now"; val segs = Seg.list(Go.plan?.optJSONArray("segs")); Go.id = id
        val head = JSONObject().put("kind", Go.sort.id).put("top", g.top).apply { Go.aim?.let { put("aim", JSONObject().put("k", it.k).put("v", it.v).put("to", it.to)) }; Go.plan?.let { put("plan", it) } }
        Kept.lines(this, id).writeText("$head\n"); Go.tally = Tally(Go.sort, g.top, Go.aim, segs, Go.coach(this)).apply { guide = Go.guide(this@Runner) }; ending = false; last.clear(); out = Kept.lines(this, id).bufferedWriter(append = true)
        Go.open(this, id); keepAwake(); put("s"); state("on"); buzz(longArrayOf(0, 120, 80, 250)); hello(segs)
        client.startExerciseAsync(ExerciseConfig(type(), want, Go.autoPause(this) && x.supportsAutoPauseAndResume, Go.sort.out && Go.place(this), batchingModeOverrides = quick)).done({ e -> drop(); bad(if (e is SecurityException) "Ledger is not allowed to use the sensors. Allow it in the watch’s settings, under Apps, Ledger, Permissions." else "Your watch would not start. Close any other workout on it and try again.") }) { runCatching { sweat?.start() } }
        main.removeCallbacks(beat); main.post(beat)
    }
    private fun File.bufferedWriter(append: Boolean) = java.io.FileOutputStream(this, append).bufferedWriter()
    private fun drop() { runCatching { out?.close() }; out = null; Kept.lines(this, Go.id).delete(); Go.open(this, ""); Go.tally = null }
    private fun keepAwake() { if (lock == null) lock = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ledger:go").apply { acquire(14 * 3_600_000L) }; if (Go.voice(this)) voice() }
    private val aloud = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    /** Turns music down for as long as the coach is speaking. */
    private val hush by lazy { AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(aloud).build() }
    @Volatile private var words = 0
    @Volatile private var ready = false
    /** What was to be said before the voice was there to say it. */
    private var early = ""
    private fun voice() {
        if (talk != null) return; talk = TextToSpeech(this) { ok -> main.post { val v = talk; if (ok == TextToSpeech.SUCCESS && v != null) {
            v.setAudioAttributes(aloud); if (v.isLanguageAvailable(Locale.UK) >= TextToSpeech.LANG_AVAILABLE) v.language = Locale.UK; ready = true
            v.setOnUtteranceProgressListener(object : UtteranceProgressListener() { private fun over() { main.post { words--; if (words <= 0) { words = 0; runCatching { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(hush) } } } }; override fun onStart(id: String?) {}; override fun onDone(id: String?) = over(); @Deprecated("") override fun onError(id: String?) = over(); override fun onStop(id: String?, cut: Boolean) = over() })
            if (early.isNotEmpty()) { say(early); early = "" } } } }
    }
    /** What lies ahead, as they set off. */
    private fun hello(l: List<Seg>) {
        val p = Go.plan; if (p == null || l.isEmpty()) { if (Go.coach(this) > 0) Go.aim?.takeIf { it.k == "race" }?.let { say("${Aim.named(it.v).replace(" km", " kilometres")}. Aim for ${Tally.short(it.to / it.v)} a kilometre, and start no faster.") }; return }
        val n = l.count { it.hard }; say(if (Go.coach(this) == 0) "${l[0].name}." else "${p.optString("name").ifEmpty { "Your session" }}. ${(l.sumOf { it.s } / 60.0).roundToInt()} minutes${if (n > 1) ", with $n hard parts" else ""}. ${when (l[0].k) { "E" -> "Start easy, slow enough to talk."; "W" -> "Start with a walk."; else -> "Start with ${l[0].name.lowercase()}." }}")
    }
    /** Joins a recording again after the watch closed Ledger. What was kept is read back first. */
    private fun again(id: String) {
        if (Go.tally != null && Go.id == id) return Go.tell(); val f = Kept.lines(this, id); val l = runCatching { f.readLines() }.getOrDefault(emptyList()); val h = runCatching { JSONObject(l.first()) }.getOrNull()
        if (h == null || l.size < 2) { Go.open(this, ""); return if (Go.is_ == "") ready() else Go.tell() }
        Go.id = id; Go.sort = Sort.of(h.optString("kind")); Go.plan = h.optJSONObject("plan"); Go.aim = Kept.aim(h)
        Go.tally = Tally.of(Go.sort, h.optInt("top"), Go.aim, Seg.list(Go.plan?.optJSONArray("segs")), l.drop(1), Go.coach(this)).apply { guide = Go.guide(this@Runner) }; out = f.bufferedWriter(append = true); keepAwake()
        client.getCurrentExerciseInfoAsync().then({ finish() }) { x -> if (x.exerciseTrackedStatus == ExerciseTrackedStatus.OWNED_EXERCISE_IN_PROGRESS) { client.setUpdateCallback(back); state(if (Go.tally?.paused == true) "off" else "on"); main.post(beat) } else finish() }
    }
    /** One reading in: kept first, then counted. */
    private fun put(k: String, v: String = "", t: Long = System.currentTimeMillis()) {
        val y = Go.tally ?: return; val line = if (v.isEmpty()) "$k $t" else "$k $t $v"; runCatching { out?.write(line + "\n") }; if (k in "sprlx") runCatching { out?.flush() }; when (k) { "p" -> runCatching { sweat?.pause(true) }; "r" -> runCatching { sweat?.pause(false) }; "x" -> runCatching { sweat?.stop() } }; cues(y.add(line))
    }
    /** The slower figures do not need keeping every second. */
    private fun some(k: String, v: String, t: Long, every: Long = 3000) { if (t - (last[k] ?: 0) >= every) { last[k] = t; put(k, v, t) } }
    /** Several things can come at once, such as the end of a part on the stroke of a kilometre. The one that matters most is felt and shown, and all are said. */
    private fun cues(l: List<Cue>) {
        if (l.isEmpty()) return; val c = l.minBy { RANK.indexOf(it.k).let { i -> if (i < 0) 99 else i } }
        buzz(when (c.k) { "km" -> longArrayOf(0, 250, 120, 250); "part" -> longArrayOf(0, 400, 120, 400); "done" -> longArrayOf(0, 200, 100, 200, 100, 600); "slow" -> longArrayOf(0, 120, 80, 120, 80, 120); "right" -> longArrayOf(0, 80); "quick" -> longArrayOf(0, 700); "tick" -> longArrayOf(0, 50); "tip", "fuel" -> longArrayOf(0, 90, 90, 90); "soon" -> longArrayOf(0, 150); else -> longArrayOf(0, 300) })
        if (c.k == "tick") return; Go.said = c; Go.saidAt = System.currentTimeMillis(); say(l.sortedBy { it.k != "km" }.joinToString(" ") { it.say }.trim(), c.k in listOf("part", "done"))
    }
    private fun buzz(l: LongArray) { val v = getSystemService(Vibrator::class.java); val e = VibrationEffect.createWaveform(l, -1); if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)) else @Suppress("DEPRECATION") v.vibrate(e, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()) }
    /** Out loud, over music. `now` cuts short whatever was being said, for the ones that have to be on time. */
    private fun say(t: String, now: Boolean = false) {
        if (!Go.voice(this) || t.isEmpty()) return; if (!ready) { early = t; return }; runCatching { getSystemService(AudioManager::class.java).requestAudioFocus(hush) }; words++
        if (talk?.speak(t, if (now) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, "go${System.nanoTime()}") != TextToSpeech.SUCCESS) words--
    }
    private val beat = object : Runnable { override fun run() { val t = Go.tally ?: return; if (t.end > 0) return; val now = System.currentTimeMillis(); cues(t.tick(now)); if (now - flushed > 5000) { flushed = now; runCatching { out?.flush() } }; if (now - noted > 20_000) renote(); Go.tell(); main.postDelayed(this, 1000) } }
    private var flushed = 0L

    private val back = object : ExerciseUpdateCallback {
        override fun onRegistered() {}
        override fun onRegistrationFailed(t: Throwable) { if (Go.is_ == "ready") bad("Your watch’s health service did not answer. Restart the watch and try again.") }
        override fun onLapSummaryReceived(s: ExerciseLapSummary) {}
        override fun onAvailabilityChanged(d: DataType<*, *>, a: Availability) { if (a is LocationAvailability) { Go.gps = when (a) { LocationAvailability.ACQUIRED_TETHERED, LocationAvailability.ACQUIRED_UNTETHERED -> 1; LocationAvailability.NO_GNSS, LocationAvailability.UNAVAILABLE -> -1; else -> 0 } } else if (d == DataType.HEART_RATE_BPM && a == DataTypeAvailability.UNAVAILABLE_DEVICE_OFF_BODY) Go.beat = 0; Go.tell() }
        override fun onExerciseUpdateReceived(u: ExerciseUpdate) {
            val m = u.latestMetrics; val boot = Instant.ofEpochMilli(System.currentTimeMillis() - SystemClock.elapsedRealtime())
            val y = Go.tally
            if (y == null) { m.getData(DataType.HEART_RATE_BPM).lastOrNull()?.let { Go.beat = it.value.roundToInt() }; if (m.getData(DataType.LOCATION).isNotEmpty()) Go.gps = 1; Go.tell(); return }
            if (y.end > 0) return; val st = u.exerciseStateInfo.state
            if (st.isPaused || st == ExerciseState.USER_PAUSING || st == ExerciseState.AUTO_PAUSING) { Go.auto = st == ExerciseState.AUTO_PAUSED || st == ExerciseState.AUTO_PAUSING; if (y.on) { read(m, boot); put("p") }; state("off"); return }
            if (st == ExerciseState.ACTIVE && y.paused) put("r"); if (st == ExerciseState.ACTIVE) { Go.auto = false; if (!ending) state("on") }
            read(m, boot)
            // It ends by itself if another app takes the sensors. What was recorded until then is kept.
            if ((st.isEnded || st.isEnding) && !ending) finish(); Go.tell()
        }
    }
    private fun read(m: DataPointContainer, boot: Instant) {
        val now = System.currentTimeMillis(); fun f(v: Double, n: Int) = String.format(Locale.US, "%.${n}f", v)
        fun one(k: String, d: DeltaDataType<Double, androidx.health.services.client.data.SampleDataPoint<Double>>, n: Int = 1) { m.getData(d).lastOrNull()?.let { some(k, f(it.value, n), it.getTimeInstant(boot).toEpochMilli()) } }
        for (x in m.getData(DataType.LOCATION)) { val l = x.value; val ac = (x.accuracy as? LocationAccuracy)?.horizontalPositionErrorMeters ?: 10.0; val high = l.altitude.takeIf { it.isFinite() && it in -500.0..9000.0 }; put("g", "${f(l.latitude, 6)} ${f(l.longitude, 6)} ${high?.let { f(it, 1) } ?: "-"} ${ac.roundToInt()}", x.getTimeInstant(boot).toEpochMilli()) }
        m.getData(DataType.HEART_RATE_BPM).filter { it.value > 0 }.forEach { some("h", "${it.value.roundToInt()}", it.getTimeInstant(boot).toEpochMilli(), 950) }
        m.getData(DataType.DISTANCE_TOTAL)?.let { some("d", f(it.total, 1), it.end.toEpochMilli().coerceAtMost(now), 950) }
        sweat?.let { w -> runCatching { w.steps(m.getData(DataType.STEPS_PER_MINUTE).map { it.getTimeInstant(boot).toEpochMilli() to it.value.toFloat() }) } }
        m.getData(DataType.STEPS_PER_MINUTE).lastOrNull()?.let { some("c", "${it.value}", it.getTimeInstant(boot).toEpochMilli()) }
        one("e", DataType.ABSOLUTE_ELEVATION); one("o", DataType.VO2_MAX)
        fun sum(k: String, d: AggregateDataType<Double, androidx.health.services.client.data.CumulativeDataPoint<Double>>) { m.getData(d)?.let { some(k, f(it.total, 1), now, 10_000) } }
        sum("k", DataType.CALORIES_TOTAL); sum("u", DataType.ELEVATION_GAIN_TOTAL); sum("w", DataType.ELEVATION_LOSS_TOTAL); sum("t", DataType.FLOORS_TOTAL); m.getData(DataType.STEPS_TOTAL)?.let { some("n", "${it.total}", now, 10_000) }
        val ct = m.getData(DataType.GROUND_CONTACT_TIME).lastOrNull()?.value; val vo = m.getData(DataType.VERTICAL_OSCILLATION).lastOrNull()?.value; val vr = m.getData(DataType.VERTICAL_RATIO).lastOrNull()?.value; val sl = m.getData(DataType.STRIDE_LENGTH).lastOrNull()?.value
        if (ct != null || vo != null || vr != null || sl != null) some("f", listOf(ct?.toString(), vo?.let { f(it, 2) }, vr?.let { f(it, 2) }, sl?.let { f(it, 3) }).joinToString(" ") { it ?: "-" }, now, 5000)
    }
    /** Ends it, keeps it, then goes on listening for two minutes to see how fast the heart slows down. */
    private fun finish() {
        val t = Go.tally ?: return quit(); if (ending) return; ending = true
        client.flushAsync().done({ over(t) }) { main.postDelayed({ over(t) }, 300) }
    }
    private fun over(t: Tally) {
        if (t.end > 0) return; put("x"); runCatching { out?.flush() }; client.endExerciseAsync().done(); main.removeCallbacks(beat); Go.open(this, "")
        if (!t.worth) { drop(); Go.why = "short"; state(""); return leave() }
        planned = Go.plan; write(t); buzz(longArrayOf(0, 200, 100, 400)); if (Go.coach(this) > 0) say("Finished. ${if (t.sort.far) "${(Math.round(t.dist / 100) / 10.0).trim()} kilometres in " else ""}${Tally.said(Math.round(t.secs() / 60) * 60.0)}. ${t.verdict()?.let { "${it.first}. ${it.second}" }.orEmpty()}", true); if (t.hrAvg == 0 || !Go.heart(this)) { Kept.send(this, Go.id); state("done"); return leave() }
        // Sent now as well, in case the watch comes off before the two minutes are up.
        Kept.send(this, Go.id); state("rest"); calming = true; runCatching { HealthServices.getClient(this).measureClient.registerMeasureCallback(DataType.HEART_RATE_BPM, slow) }; main.postDelayed(shut, 125_000)
    }
    private fun write(t: Tally) { val l = runCatching { Kept.lines(this, Go.id).readLines().drop(1) }.getOrDefault(emptyList()); Kept.keep(this, t, Go.id, l, planned) }
    private var calming = false
    /** The plan of the one being recorded, as the next one may already be chosen when it is written for the last time. */
    private var planned: JSONObject? = null
    private val shut = Runnable { close() }
    private val slow = object : MeasureCallback {
        override fun onAvailabilityChanged(d: DeltaDataType<*, *>, a: Availability) {}
        override fun onDataReceived(d: DataPointContainer) { val b = d.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value ?: return; if (b > 0) main.post { if (calming) { some("y", "${b.roundToInt()}", System.currentTimeMillis(), 1900); Go.beat = b.roundToInt(); Go.tell() } } }
    }
    private fun close() { if (!calming) return; settle(); state("done"); leave() }
    /** Ends the two minutes after a recording, and writes it for the last time. */
    private fun settle() {
        calming = false; main.removeCallbacks(shut); runCatching { HealthServices.getClient(this).measureClient.unregisterMeasureCallbackAsync(DataType.HEART_RATE_BPM, slow) }; runCatching { out?.flush() }
        Go.tally?.let { write(it); Kept.send(this, Go.id) }; runCatching { out?.close() }; out = null
    }
    /** Leaves before anything was started, or throws it away. */
    private fun quit() { main.removeCallbacks(beat); runCatching { client.clearUpdateCallbackAsync(back); client.endExerciseAsync().done() }; if (Go.tally?.end == 0L) drop(); state(""); leave() }
    private fun leave() { runCatching { sweat?.close() }; sweat = null; runCatching { out?.close() }; out = null; stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
    override fun onDestroy() { main.removeCallbacks(beat); if (calming) close(); runCatching { sweat?.close() }; sweat = null; if (lock?.isHeld == true) lock?.release(); lock = null; runCatching { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(hush) }; talk?.shutdown(); talk = null; ready = false; runCatching { client.clearUpdateCallbackAsync(back) }; if (Go.is_ == "ready") { runCatching { client.endExerciseAsync() }; Go.is_ = "" }; super.onDestroy() }

    companion object { private const val NOTE = 12; private val RANK = listOf("done", "part", "km", "half", "fuel", "slow", "quick", "right", "soon", "tip", "tick") }
}

/** Tells what became of something the health service was asked to do. Several of its answers are empty when all is well, and Kotlin would stop the app over one it did not expect. */
internal fun <T> whenDone(f: ListenableFuture<T>, on: java.util.concurrent.Executor, bad: (Throwable) -> Unit, ok: (T?) -> Unit) = Futures.addCallback(f, object : FutureCallback<T> { override fun onSuccess(r: T) = ok(r); override fun onFailure(t: Throwable) = bad(t) }, on)
