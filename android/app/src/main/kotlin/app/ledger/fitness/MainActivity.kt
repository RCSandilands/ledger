package app.ledger.fitness

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.KeyguardManager
import android.app.NotificationManager
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.os.SystemClock
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.content.IntentCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import androidx.health.connect.client.contracts.ExerciseRouteRequestContract
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Locale
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

private const val HOST = "appassets.androidplatform.net"
/** When the page last crashed. More than three times in a minute and Ledger closes instead of going round and round. */
private val crashes = mutableListOf<Long>()

/** Shows Ledger's own pages, which are inside the app, and gives them what a browser may not do. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private val health by lazy { Health(this) }
    private val diary by lazy { Diary(applicationContext) }
    private val keep by lazy { Keep(applicationContext) }
    private var askedFolder: String? = null
    private val strap by lazy { Strap(applicationContext) { js("globalThis.ledgerBeat&&ledgerBeat($it)") } }
    private var wearing = false
    private var askedCal: String? = null
    private var askedTrack: Pair<String, JSONObject>? = null
    /** Listens before the start, so the first metres are not lost. Off whenever Ledger is not on the screen. */
    private var ears: Ears? = null
    private var askedRoute: String? = null
    @Volatile private var file = ""
    private var chosen: ValueCallback<Array<Uri>>? = null
    private var photo: Uri? = null
    private var camera: ((Boolean) -> Unit)? = null
    private var asked: String? = null
    private var giving: String? = null
    private var saving: Pair<String, ByteArray>? = null
    private var voice: TextToSpeech? = null
    @Volatile private var arrived = ""
    /** What came through the Share button and has not been taken yet. */
    @Volatile private var sent = ""
    private var askedNotify: String? = null
    private var ready = false
    private var gone = false

    private val askCamera = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> camera?.invoke(ok); camera = null }
    private val askHealth = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { granted ->
        asked?.let { reply(it, true, if (giving != null) granted.containsAll(Health.gives(giving!!)).toString() else granted.any { p -> p in Health.READS }.toString()) }; asked = null; giving = null
    }
    private val askNote = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> askedNotify?.let { reply(it, true, ok.toString()) }; askedNotify = null }
    private val askRoute = registerForActivityResult(ExerciseRouteRequestContract()) { r -> askedRoute?.let { reply(it, true, (if (r == null) JSONObject().put("none", true) else health.points(r)).toString()) }; askedRoute = null }
    private val askRadio = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { got -> if (got.values.all { it }) { if (wearing) strap.start() } else { wearing = false; js("globalThis.ledgerBeat&&ledgerBeat({is:'no'})") } }
    private val askPlace = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { got -> askedTrack?.let { (id, o) -> if (Tracker.allowed(this)) track(id, o) else reply(id, true, if (got[Manifest.permission.ACCESS_COARSE_LOCATION] == true) "rough" else "no") }; askedTrack = null }
    private val askDiary = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { got -> askedCal?.let { reply(it, true, got.values.all { ok -> ok }.toString()) }; askedCal = null }
    private val pick = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val d = r.data
        val uris = when {
            r.resultCode != Activity.RESULT_OK -> null
            photo != null -> arrayOf(photo!!)
            d?.clipData != null -> Array(d.clipData!!.itemCount) { d.clipData!!.getItemAt(it).uri }
            d?.data != null -> arrayOf(d.data!!)
            else -> null
        }
        chosen?.onReceiveValue(uris); chosen = null; photo = null
    }
    private val save = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val (id, bytes) = saving ?: return@registerForActivityResult
        saving = null
        val to = r.data?.data
        if (r.resultCode != Activity.RESULT_OK || to == null) return@registerForActivityResult reply(id, true, "false")
        lifecycleScope.launch {
            val ok = withContext(Dispatchers.IO) { runCatching { contentResolver.openOutputStream(to, "wt")!!.use { it.write(bytes) } }.isSuccess }
            reply(id, ok, if (ok) "true" else "The file could not be saved there.")
        }
    }

    private val askFolder = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { tree ->
        val id = askedFolder ?: return@registerForActivityResult; askedFolder = null
        answer(id, "Ledger could not use that folder. Choose another, such as a new one inside Documents.") { if (tree != null) keep.use(tree); keep.state().toString() }
    }

    /** Set when a folder was chosen that held nothing from Samsung Health, so the page can say so. */
    @Volatile private var bare = false
    private val askFiles = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { tree ->
        val to = chosen ?: return@registerForActivityResult; chosen = null
        if (tree == null) return@registerForActivityResult to.onReceiveValue(null)
        lifecycleScope.launch {
            val l = withContext(Dispatchers.IO) { runCatching { Folder.files(contentResolver, tree) }.getOrDefault(emptyList()) }
            bare = l.isEmpty(); to.onReceiveValue(if (l.isEmpty()) null else l.toTypedArray())
        }
    }

    /** Colours the strips behind the clock and the buttons to match the page. */
    private fun wear(colour: Int, light: Boolean) {
        (web.parent as? FrameLayout)?.setBackgroundColor(colour); web.setBackgroundColor(colour)
        WindowCompat.getInsetsController(window, window.decorView).run { isAppearanceLightStatusBars = light; isAppearanceLightNavigationBars = light }
    }
    override fun onConfigurationChanged(c: Configuration) { super.onConfigurationChanged(c); if (::web.isInitialized && !gone) js("dispatchEvent(new Event('ledgernight'))") }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).run { isAppearanceLightStatusBars = false; isAppearanceLightNavigationBars = false }
        web = WebView(this)
        val frame = FrameLayout(this).apply { setBackgroundColor(getColor(R.color.bg)); addView(web, FrameLayout.LayoutParams(-1, -1)) }
        setContentView(frame)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, i ->
            val b = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom); WindowInsetsCompat.CONSUMED
        }
        val pages = WebViewAssetLoader.Builder().setDomain(HOST).addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.setBackgroundColor(getColor(R.color.bg))
        web.settings.run { javaScriptEnabled = true; domStorageEnabled = true; mediaPlaybackRequiresUserGesture = false; allowFileAccess = false; allowContentAccess = false }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, r: WebResourceRequest) = pages.shouldInterceptRequest(r.url)
            override fun shouldOverrideUrlLoading(view: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == HOST) return false
                if (r.url.scheme == "https") runCatching { startActivity(Intent(Intent.ACTION_VIEW, r.url)) }
                return true
            }
            /** Android may close the page to save memory while Ledger is in the background. Everything is already saved, so open it again. */
            override fun onRenderProcessGone(view: WebView, d: RenderProcessGoneDetail): Boolean {
                if (gone) return true
                gone = true
                val now = SystemClock.elapsedRealtime()
                if (d.didCrash()) { crashes.removeAll { it < now - 60_000 }; crashes += now }
                val at = view.url?.substringAfter("#/", "").orEmpty()
                setIntent(Intent(this@MainActivity, MainActivity::class.java).putExtra("to", at))
                frame.removeView(view); view.destroy()
                if (crashes.size > 3) finish() else if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) recreate()
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(r: PermissionRequest) {
                if (r.origin.host != HOST || PermissionRequest.RESOURCE_VIDEO_CAPTURE !in r.resources) return r.deny()
                withCamera { if (it) r.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else r.deny() }
            }
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                chosen?.onReceiveValue(null); chosen = cb
                if (Folder.KIND in p.acceptTypes) { bare = false; runCatching { askFiles.launch(Folder.START) }.onFailure { chosen?.onReceiveValue(null); chosen = null }; return true }
                val images = p.acceptTypes.isNotEmpty() && p.acceptTypes.all { it.startsWith("image/") }
                if (images && p.isCaptureEnabled) withCamera { if (it) takePhoto() else { chosen?.onReceiveValue(null); chosen = null } }
                else open(Intent(if (images) Intent.ACTION_GET_CONTENT else Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(if (images) "image/*" else "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.mode == FileChooserParams.MODE_OPEN_MULTIPLE))
                return true
            }
        }
        web.addJavascriptInterface(Bridge(), "LedgerNative")
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (face == null && !gone && web.canGoBack()) web.goBack() else moveTaskToBack(true) }
        })
        Alerts.channels(this)
        if (state == null) take(intent)
        web.loadUrl("https://$HOST/index.html" + page(intent).let { if (it.isEmpty()) "" else "#/$it" })
        ready = true; Widgets.heard = hear
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i); setIntent(i); if (!ready) return
        page(i).let { if (it.isNotEmpty()) js("location.hash='#/$it'") }
        take(i)
    }
    /** A page name from one of Ledger's own notifications or widgets. Anything else is ignored. */
    private fun page(i: Intent?) = i?.getStringExtra("to")?.takeIf { Glimpse.ROUTE.matches(it) } ?: ""
    /** A file from another app, of up to 24 MB, handed to the pages as it is. Bigger ones are chosen from inside Ledger, which reads them bit by bit. */
    private fun takeFile(from: Uri) = lifecycleScope.launch {
        val o = withContext(Dispatchers.IO) { runCatching {
            val name = contentResolver.query(from, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } ?: from.lastPathSegment ?: "file"
            val b = contentResolver.openInputStream(from)!!.use { s -> val out = ByteArrayOutputStream(); val part = ByteArray(65_536); while (out.size() <= 24_000_000) { val r = s.read(part); if (r < 0) break; out.write(part, 0, r) }; out.toByteArray() }
            if (b.size > 24_000_000) null else JSONObject().put("name", name).put("b64", Base64.encodeToString(b, Base64.NO_WRAP)).toString()
        }.getOrNull() }
        if (o == null) Toast.makeText(this@MainActivity, "Ledger could not open that file here. In Ledger, open Connections and choose it there.", Toast.LENGTH_LONG).show() else { file = o; js("globalThis.ledgerOpened&&ledgerOpened()") }
    }
    private fun shared(what: JSONObject) { sent = what.toString(); js("globalThis.ledgerShared&&ledgerShared()") }
    private fun takePicture(from: Uri) = lifecycleScope.launch {
        val o = withContext(Dispatchers.IO) { runCatching { Picture.read(contentResolver, from) }.onFailure { android.util.Log.w("Ledger", "A shared picture was not read", it) }.getOrNull() }
        if (o == null) Toast.makeText(this@MainActivity, "Ledger could not open that picture.", Toast.LENGTH_LONG).show() else shared(o)
    }
    /** Reads a file that was opened with Ledger. The pages check what is in it. */
    private fun take(i: Intent?) {
        if (i?.action == Intent.ACTION_SEND && !i.hasExtra(Intent.EXTRA_STREAM)) { i.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.trim()?.take(200_000)?.takeIf { it.isNotEmpty() }?.let { shared(JSONObject().put("kind", "text").put("text", it)) }; return }
        val from = when (i?.action) { Intent.ACTION_VIEW -> i.data; Intent.ACTION_SEND -> IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri::class.java); else -> null } ?: return
        if (from.scheme != "content" || from.authority == "$packageName.files") return
        if (i?.action == Intent.ACTION_SEND && (runCatching { contentResolver.getType(from) }.getOrNull()?.takeIf { '*' !in it } ?: i.type.orEmpty()).startsWith("image/")) { takePicture(from); return }
        if ((i?.type ?: runCatching { contentResolver.getType(from) }.getOrNull()) != "application/json") { takeFile(from); return }
        lifecycleScope.launch {
            val text = withContext(Dispatchers.IO) { runCatching { contentResolver.openInputStream(from)!!.use { s -> val b = ByteArray(2_000_001); var n = 0; while (n < b.size) { val r = s.read(b, n, b.size - n); if (r < 0) break; n += r }; if (n == b.size) "" else String(b, 0, n) } }.getOrDefault("") }
            arrived = text.ifEmpty { "x" }; js("globalThis.ledgerOpened&&ledgerOpened()")
        }
    }

    private fun track(id: String, o: JSONObject) {
        if (!getSystemService(LocationManager::class.java).isProviderEnabled(LocationManager.GPS_PROVIDER)) return reply(id, true, "off")
        cool(); val ok = runCatching { Tracker.begin(this, o) }.onFailure { android.util.Log.w("Ledger", "Recording did not start", it) }.isSuccess
        reply(id, ok, if (ok) "ok" else "Recording could not start.")
    }
    private fun cool() { ears?.stop(); ears = null }
    private fun js(code: String) { if (!gone) web.evaluateJavascript(code, null) }

    /** Still listens when it is out of sight, as the phone is often in a pocket while the watch is used. */
    private val hear: () -> Unit = { runOnUiThread { js("globalThis.ledgerTapped&&ledgerTapped()") } }
    override fun onStart() { super.onStart(); Alerts.off(this); if (gone) return recreate(); lock() }
    override fun onStop() { super.onStop(); cool(); if (!isFinishing) { Alerts.training(this); if (over) cover() } }
    /** The page is hidden as soon as the screen goes dark, before anyone can wake it again. */
    override fun onPause() { super.onPause(); if (over && !getSystemService(PowerManager::class.java).isInteractive) cover() }
    override fun onResume() { super.onResume(); lock() }

    /** The countdown that covers Ledger while the phone is locked. */
    private var face: Face? = null
    /** Whether Ledger may be seen over the lock screen at all: only in a workout or a timer, and only if they have not turned it off. */
    private var over = false
    private var awake = false
    private val locked get() = getSystemService(KeyguardManager::class.java).isKeyguardLocked
    private fun lock() {
        if (Build.VERSION.SDK_INT < 27) return
        val on = Alerts.current(this)?.optBoolean("big") == true; if (locked) cover() else uncover()
        if (on != over) { over = on; setShowWhenLocked(on) }
    }
    private fun cover() {
        if (face != null || gone || Build.VERSION.SDK_INT < 27) return; val frame = web.parent as? FrameLayout ?: return
        val f = Face(this, { Alerts.pressed(this, it, quiet = lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) }, { getSystemService(KeyguardManager::class.java).requestDismissKeyguard(this, null) }) { if (locked || !lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) true else { frame.post { uncover() }; false } }
        face = f; web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS; web.clearFocus(); web.isFocusable = false
        frame.addView(f, FrameLayout.LayoutParams(-1, -1)); stay()
    }
    private fun uncover() {
        val f = face ?: return; if (locked) return; (f.parent as? FrameLayout)?.removeView(f); face = null
        web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_AUTO; web.isFocusable = true; web.isFocusableInTouchMode = true; stay()
    }
    /** The lock screen is left to go dark by itself, however long the workout is. */
    private fun stay() { if (awake && face == null) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }

    @Volatile private var finder: Finder? = null
    override fun onDestroy() { finder?.stop(); finder = null; if (Widgets.heard === hear) Widgets.heard = null; if (wearing) strap.stop(); voice?.shutdown(); if (!gone) web.destroy(); super.onDestroy() }

    private fun withCamera(then: (Boolean) -> Unit) {
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) return then(true)
        camera = then; askCamera.launch(Manifest.permission.CAMERA)
    }
    private fun open(i: Intent) = runCatching { pick.launch(i) }.onFailure { chosen?.onReceiveValue(null); chosen = null; photo = null }
    private fun takePhoto() {
        val dir = File(cacheDir, "photos").apply { deleteRecursively(); mkdirs() }
        photo = FileProvider.getUriForFile(this, "$packageName.files", File(dir, "photo.jpg"))
        open(Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photo).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION))
    }
    private val garmin by lazy { Garmin(PhoneSafe(applicationContext)) }
    private fun reply(id: String, ok: Boolean, data: String) = runOnUiThread { js("ledgerReply(${JSONObject.quote(id)},$ok,${JSONObject.quote(data)})") }
    /** Runs something slow away from the screen, and always answers. */
    private fun answer(id: String, oops: String, work: suspend () -> String) = lifecycleScope.launch {
        try { reply(id, true, withContext(Dispatchers.IO) { work() }) } catch (e: CancellationException) { throw e } catch (e: Exception) { android.util.Log.w("Ledger", oops, e); reply(id, false, oops) }
    }

    /** What the pages can call. Only Ledger's own pages are ever loaded here. */
    private inner class Bridge {
        /** Whether the phone itself is set to dark. */
        @JavascriptInterface fun night() = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        @JavascriptInterface fun look(colour: String, light: Boolean) { val c = runCatching { Color.parseColor(colour) }.getOrNull() ?: return; runOnUiThread { if (!gone) wear(c, light) } }
        @JavascriptInterface fun health(): String = health.state()
        @JavascriptInterface fun askHealth(id: String) = askFor(id, null)
        /** Asks to add one kind: workouts, weight, water or food. */
        @JavascriptInterface fun askGive(id: String, kind: String) = askFor(id, kind)
        private fun askFor(id: String, kind: String?) = runOnUiThread { asked = id; giving = kind; runCatching { askHealth.launch(if (kind == null) health.wanted() else Health.gives(kind)) }.onFailure { asked = null; giving = null; reply(id, false, "Health Connect could not be opened.") } }
        @JavascriptInterface fun give(id: String, what: String) { answer(id, "Health Connect did not take it. Ledger will try again next time it opens.") { health.give(JSONObject(what)).toString() } }
        @JavascriptInterface fun takeBack(id: String) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.takeBack(); "true" } }
        @JavascriptInterface fun pulse(id: String, spans: String) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.pulse(JSONArray(spans)).toString() } }
        @JavascriptInterface fun hours(id: String, date: String) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.hours(date).toString() } }
        @JavascriptInterface fun beats(id: String, days: Int) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.beats(days).toString() } }
        @JavascriptInterface fun checkHealth(id: String) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.check().toString() } }
        /** Opens Health Connect, or one of the apps Ledger knows. False if it is not on this phone. */
        @JavascriptInterface fun open(what: String): Boolean = runCatching { startActivity(if (what == "hc") HealthConnectClient.getHealthConnectManageDataIntent(this@MainActivity) else packageManager.getLaunchIntentForPackage(Health.APPS.getValue(what))!!) }.isSuccess
        @JavascriptInterface fun readHealth(id: String, from: String) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.read(from.toLong()).toString() } }
        /** Part of a long history, so that many years can be read a year at a time. */
        @JavascriptInterface fun readHealthSpan(id: String, from: String, until: String) { answer(id, "Health Connect did not answer. Try again in a minute.") { health.read(from.toLong(), until.toLong()).toString() } }
        @JavascriptInterface fun samSpan(id: String, from: String, until: String) { answer(id, "Samsung Health did not answer. Try again in a minute.") { Samsung.read(applicationContext, from.toLong(), until.toLong()).toString() } }
        /** Samsung Health's own readings, straight from it: none, away (Samsung Health is not here) or ready. Both calls say {ok:false, why} in place of failing. */
        @JavascriptInterface fun samState(): String = runCatching { Samsung.state(applicationContext) }.getOrDefault("none")
        @JavascriptInterface fun samAsk(id: String) { lifecycleScope.launch { reply(id, true, try { Samsung.ask(this@MainActivity).toString() } catch (e: CancellationException) { throw e } catch (e: Throwable) { Sam.bad("busy").toString() }) } }
        @JavascriptInterface fun samRead(id: String, from: String) { answer(id, "Samsung Health did not answer. Try again in a minute.") { Samsung.read(applicationContext, from.toLong()).toString() } }
        /** Garmin Connect with the person's own key, which goes in here and never comes back out. The rest say {ok:false, why} in place of failing. */
        @JavascriptInterface fun garminState(): Boolean = runCatching { garmin.linked() }.getOrDefault(false)
        @JavascriptInterface fun garminLink(id: String, key: String) = garmin(id) { garmin.link(key); "" }
        @JavascriptInterface fun garminGet(id: String, path: String) = garmin(id) { garmin.get(path) }
        @JavascriptInterface fun garminFile(id: String, activity: String) = garmin(id) { android.util.Base64.encodeToString(garmin.file(activity), android.util.Base64.NO_WRAP) }
        @JavascriptInterface fun garminForget() { runCatching { garmin.unlink() } }
        private fun garmin(id: String, f: () -> String) { lifecycleScope.launch {
            reply(id, true, try { JSONObject().put("ok", true).put("body", withContext(Dispatchers.IO) { f() }) } catch (e: CancellationException) { throw e } catch (e: Garmin.No) { JSONObject().put("ok", false).put("why", e.why) } catch (e: Exception) { android.util.Log.w("Ledger", "Garmin: ${e.javaClass.simpleName}"); JSONObject().put("ok", false).put("why", "busy") }.toString())
        } }
        @JavascriptInterface fun awake(on: Boolean) = runOnUiThread { awake = on; stay() }
        @JavascriptInterface fun say(text: String) = runOnUiThread {
            if (voice == null) voice = TextToSpeech(this@MainActivity) { if (it == TextToSpeech.SUCCESS) { voice?.language = Locale.UK; if (text.isNotEmpty()) voice?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "l") } }
            else if (text.isEmpty()) voice?.stop() else voice?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "l")
        }
        @JavascriptInterface fun saveFile(id: String, name: String, type: String, b64: String) = runOnUiThread {
            saving = id to Base64.decode(b64, Base64.DEFAULT)
            runCatching { save.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type.substringBefore(';')).putExtra(Intent.EXTRA_TITLE, name)) }.onFailure { saving = null; reply(id, false, "This phone has nowhere to save files.") }
        }
        @JavascriptInterface fun shareFile(name: String, type: String, b64: String) = runOnUiThread {
            runCatching {
                val f = File(File(cacheDir, "shared").apply { deleteRecursively(); mkdirs() }, name.replace(Regex("[^\\w .-]"), "").ifEmpty { "shared.json" }).apply { writeBytes(Base64.decode(b64, Base64.DEFAULT)) }
                val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
                startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_SUBJECT, name).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).apply { clipData = ClipData.newRawUri(name, uri) }, null))
            }
        }
        /** Copies made automatically. The state says where they go and when each was last made. */
        @JavascriptInterface fun keepState(id: String) { answer(id, "Ledger could not check your automatic copies.") { keep.state().toString() } }
        @JavascriptInterface fun keepPhone(id: String, on: Boolean) { answer(id, "That could not be changed. Try again.") { keep.phone(on); keep.state().toString() } }
        @JavascriptInterface fun keepFolder(id: String, on: Boolean) = runOnUiThread {
            if (!on) answer(id, "That could not be changed. Try again.") { keep.use(null); keep.state().toString() }
            else { askedFolder = id; runCatching { askFolder.launch(null) }.onFailure { askedFolder = null; reply(id, false, "This phone has no way to choose a folder.") } }
        }
        @JavascriptInterface fun keepPut(id: String, base: String, day: String, b64: String) { answer(id, "The copy could not be written to that folder.") { synchronized(keep) { keep.put(base, day, Base64.decode(b64, Base64.DEFAULT)) }; keep.state().toString() } }
        /** A copy the phone's backup brought back. Only asked for before Ledger is set up. */
        @JavascriptInterface fun keepFound(id: String) { answer(id, "The copy could not be read.") { keep.found() } }
        /** True once if the folder just chosen held nothing to read. */
        @JavascriptInterface fun bareFolder(): Boolean = bare.also { bare = false }
        @JavascriptInterface fun opened(): String = arrived.also { arrived = "" }
        /** A file that is not one of Ledger's own, as {name, b64}. */
        @JavascriptInterface fun openedFile(): String = file.also { file = "" }
        /** Where a workout between these times went. With `ask`, Android may put its own question to the person first. */
        @JavascriptInterface fun route(id: String, s: Double, e: Double, ask: Boolean) { lifecycleScope.launch {
            try { val r = health.route(s.toLong(), e.toLong()); if (ask && r.has("ask")) { askedRoute = id; askRoute.launch(r.getString("id")) } else reply(id, true, r.toString()) } catch (x: Exception) { reply(id, false, "Health Connect did not answer. Try again.") }
        } }
        /** Starts or stops listening for a heart rate strap. What happens comes back through ledgerBeat. */
        @JavascriptInterface fun strap(on: Boolean) = runOnUiThread {
            if (gone) return@runOnUiThread
            wearing = on
            val need = if (Build.VERSION.SDK_INT >= 31) arrayOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT) else arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
            if (!on) strap.stop() else if (need.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }) strap.start() else askRadio.launch(need)
        }
        /** Starts recording a run or ride, once it is allowed to know where the phone is. */
        @JavascriptInterface fun trackStart(id: String, what: String) = runOnUiThread {
            val o = JSONObject(what)
            if (Tracker.allowed(this@MainActivity)) track(id, o) else { askedTrack = id to o; askPlace.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION) + if (Build.VERSION.SDK_INT >= 33) arrayOf(Manifest.permission.POST_NOTIFICATIONS) else emptyArray()) }
        }
        @JavascriptInterface fun trackPause(on: Boolean) = Tracker.pause(applicationContext, on)
        @JavascriptInterface fun trackStop() = Tracker.stop(applicationContext)
        @JavascriptInterface fun trackRead(from: Int): String = Tracker.read(applicationContext, from, ears)
        /** False if it is not allowed yet. It is only asked for when someone presses Start. */
        @JavascriptInterface fun trackWarm(on: Boolean): Boolean { val ok = Tracker.allowed(this@MainActivity); runOnUiThread { if (!on || !ok) cool() else if (ears == null) ears = Ears(this@MainActivity) { _, _ -> }.also { it.start() } }; return ok }
        @JavascriptInterface fun askCal(id: String) = runOnUiThread {
            val need = arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR)
            if (need.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }) reply(id, true, "true") else { askedCal = id; askDiary.launch(need) }
        }
        /** The sessions to show in the phone's calendar, or nothing to take the Ledger calendar away. */
        @JavascriptInterface fun calendar(id: String, list: String) { answer(id, "The calendar did not take it. Ledger will try again.") { synchronized(diary) { if (list.isEmpty()) diary.remove() else diary.put(JSONArray(list)) }; "true" } }
        @JavascriptInterface fun askNotify(id: String) = runOnUiThread {
            val on = getSystemService(NotificationManager::class.java).areNotificationsEnabled()
            if (on || Build.VERSION.SDK_INT < 33) reply(id, true, on.toString()) else { askedNotify = id; askNote.launch(Manifest.permission.POST_NOTIFICATIONS) }
        }
        @JavascriptInterface fun remind(list: String) = Alerts.remind(applicationContext, list)
        @JavascriptInterface fun glance(days: String) = Alerts.glance(applicationContext, days)
        /** What was tapped on widgets and the watch, given once. */
        @JavascriptInterface fun pending(): String = Store.take(applicationContext)
        /** Whether a watch is paired, and has Ledger on it. */
        @JavascriptInterface fun watchRuns(id: String) { answer(id, "The recording from your watch could not be opened.") { Runs.waiting(applicationContext) } }
        @JavascriptInterface fun ranTaken(id: String) = Runs.taken(applicationContext, id)
        @JavascriptInterface fun watch(id: String) { answer(id, "Ledger could not check for a watch.") { Watch.state(applicationContext).toString() } }
        @JavascriptInterface fun watchUpdate(id: String) { answer(id, "The update could not be sent.") { Watch.update(applicationContext).toString() } }
        /** Putting Ledger on the watch. Each answers {ok:false, why} in place of failing. */
        @JavascriptInterface fun sendState(): String = Send.state(applicationContext).toString()
        @JavascriptInterface fun sendLook(on: Boolean) = runOnUiThread { if (gone) return@runOnUiThread; if (on && finder == null) finder = Finder(applicationContext).start() else if (!on) { finder?.stop(); finder = null } }
        @JavascriptInterface fun sendSeen(): String = Send.seen(finder).toString()
        @JavascriptInterface fun sendPair(id: String, host: String, port: Int, code: String) { answer(id, "The watch did not answer.") { Send.pair(applicationContext, host, port, code).toString() } }
        @JavascriptInterface fun sendGo(id: String, host: String, port: Int) { answer(id, "The watch did not answer.") { Send.go(applicationContext, host, port).toString() } }
        /** Asks the home screen to add a widget. False if it does not take them this way. */
        @JavascriptInterface fun pinWidget(kind: String): Boolean = runCatching { Widgets.pin(applicationContext, kind) }.getOrDefault(false)
        /** The workout that is open, or nothing. It shows outside Ledger whenever the pages are out of sight. */
        @JavascriptInterface fun work(json: String) = runOnUiThread { if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) Alerts.work(applicationContext, json) else Alerts.heard(applicationContext, json); lock(); face?.draw() }
        /** Ledger's own page in the phone's settings, where its notifications can be let onto the lock screen. */
        @JavascriptInterface fun noteSettings() = runOnUiThread { runCatching { startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)) } }
        @JavascriptInterface fun canNote(): Boolean = getSystemService(NotificationManager::class.java).areNotificationsEnabled()
        /** Something sent with the phone's Share button, given once: {kind: 'image', type, b64} or {kind: 'text', text}. */
        @JavascriptInterface fun shared(): String = sent.also { sent = "" }
        /** One public web page, as {url, html}. Every address it is sent on to is checked first. */
        @JavascriptInterface fun page(id: String, url: String) { lifecycleScope.launch {
            try { reply(id, true, withContext(Dispatchers.IO) { Fetch(WebSettings.getDefaultUserAgent(applicationContext)).page(url).toString() }) }
            catch (e: CancellationException) { throw e } catch (e: Oops) { reply(id, false, e.message!!) } catch (e: Exception) { android.util.Log.w("Ledger", "A page was not fetched", e); reply(id, false, "That page could not be opened.") }
        } }
        @JavascriptInterface fun readText(id: String, b64: String) = words(id, b64, ::rows)
        /** The same words, a line at a time with where each one is: [{t, x, y, w, h}]. */
        @JavascriptInterface fun lines(id: String, b64: String) = words(id, b64, ::lines)
        private fun words(id: String, b64: String, how: (com.google.mlkit.vision.text.Text) -> String) {
            val f = File.createTempFile("read", ".img", cacheDir)
            runCatching { f.writeBytes(Base64.decode(b64.substringAfter(','), Base64.DEFAULT)); InputImage.fromFilePath(this@MainActivity, Uri.fromFile(f)) }.onFailure { f.delete(); reply(id, false, "That picture could not be opened.") }.onSuccess { image ->
                val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                reader.process(image).addOnSuccessListener { reply(id, true, how(it)) }.addOnFailureListener { reply(id, false, "The words in that picture could not be read.") }.addOnCompleteListener { reader.close(); f.delete() }
            }
        }
    }
}
