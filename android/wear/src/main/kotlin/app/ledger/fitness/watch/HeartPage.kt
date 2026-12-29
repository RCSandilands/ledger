package app.ledger.fitness.watch

import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import androidx.core.content.ContextCompat
import androidx.health.services.client.HealthServices
import androidx.health.services.client.MeasureCallback
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.DataTypeAvailability
import androidx.health.services.client.data.DeltaDataType
import app.ledger.fitness.Look
import kotlin.math.roundToInt

/** Heart rate this minute, and a minute or two of slow breathing that the watch leads by touch. */
class HeartPage : Kit() {
    private lateinit var page: FrameLayout
    private val main = Handler(Looper.getMainLooper())
    var bpm = 0
    private var worn = true
    private var asked = false
    private var first = 0
    private var low = 0
    private var on = false
    /** "", breathe or done. */
    var at = ""
    private var began = 0L
    private var ball: View? = null
    private var note: android.widget.TextView? = null
    private val client by lazy { HealthServices.getClient(this).measureClient }
    private val got = object : MeasureCallback {
        override fun onAvailabilityChanged(dataType: DeltaDataType<*, *>, availability: Availability) { runOnUiThread { worn = availability != DataTypeAvailability.UNAVAILABLE_DEVICE_OFF_BODY; if (at != "breathe") show() } }
        override fun onDataReceived(data: DataPointContainer) { val b = data.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value ?: return; if (b > 0) runOnUiThread { bpm = b.roundToInt(); if (at == "breathe" && (low == 0 || bpm < low)) low = bpm; if (at != "breathe") show() } }
    }
    override fun onCreate(b: Bundle?) { super.onCreate(b); page = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }; setContentView(page); look = Look(false, Hold.glimpse(this).accent); if (!Go.heart(this) && b == null) { asked = true; requestPermissions(arrayOf(Go.HEART), 2) } }
    @Deprecated("Still how it is asked.") override fun onRequestPermissionsResult(n: Int, p: Array<String>, r: IntArray) { @Suppress("DEPRECATION") super.onRequestPermissionsResult(n, p, r); listen(); show() }
    private fun listen() { if (on || !Go.heart(this)) return; on = runCatching { client.registerMeasureCallback(DataType.HEART_RATE_BPM, ContextCompat.getMainExecutor(this), got) }.isSuccess }
    override fun onStart() { super.onStart(); listen(); show() }
    override fun onStop() { super.onStop(); if (on) { on = false; runCatching { client.unregisterMeasureCallbackAsync(DataType.HEART_RATE_BPM, got) } }; main.removeCallbacksAndMessages(null); window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); if (at == "breathe") at = "" }
    fun show() {
        val top = Hold.glimpse(this).top; page.removeAllViews(); if (at == "breathe") return breathe()
        val z = if (top > 0 && bpm > 0) Tally(Sort.GYM, top).zone(bpm) else -1
        val l = if (at == "done") col(icon(R.drawable.ic_ready, look.accent), text("Well done", 21f, look.ink, true).top(6f), text(if (first > 0 && low in 1 until first) "Your heart rate went from $first to $low" else "Two slow minutes, done", 15f, look.mut).top(4f), btn("Again", 110f, 48f, look.fill, look.onFill) { start() }.top(12f), btn("Close", 110f, 44f, Color.BLACK, look.mut) { at = ""; show() }.top(4f))
        else col(icon(R.drawable.ic_ready, look.accent), text(if (bpm > 0) "$bpm" else "–", 54f, look.ink, true).top(2f), text(if (!Go.heart(this)) "Allow heart rate in the watch’s settings, under Apps, Ledger" else if (!worn) "Put the watch on snugly" else if (bpm == 0) "Finding your heartbeat" else if (z >= 0) "bpm, ${ZONES[z].lowercase()} zone" else "bpm", 14f, look.mut).top(1f), btn("Breathe", w * .52f, 48f, look.fill, look.onFill, "Two minutes of slow breathing") { start() }.top(12f))
        page.addView(l, FrameLayout.LayoutParams((w * .8f * d).toInt(), -2, Gravity.CENTER))
    }
    private fun start() { at = "breathe"; first = bpm; low = 0; began = System.currentTimeMillis(); window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); show(); step() }
    private fun breathe() {
        ball = View(this).apply { background = android.graphics.drawable.GradientDrawable().apply { shape = android.graphics.drawable.GradientDrawable.OVAL; setColor((look.accent and 0xFFFFFF) or 0x66000000) }; scaleX = .56f; scaleY = .56f }; note = text("Breathe in", 20f, look.ink, true)
        page.addView(ball, FrameLayout.LayoutParams(px(w * .86f), px(w * .86f), Gravity.CENTER)); page.addView(note, FrameLayout.LayoutParams(-2, -2, Gravity.CENTER)); page.setOnClickListener(null)
    }
    /** In for four seconds and out for six, twelve times. One buzz to breathe in and two to breathe out, so eyes can be shut. */
    private fun step() {
        val v = ball ?: return; if (at != "breathe") return; if (System.currentTimeMillis() - began >= 119_000) { at = "done"; window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); tap(longArrayOf(0, 200, 100, 200)); return show() }
        note?.text = "Breathe in"; tap(longArrayOf(0, 70)); v.animate().scaleX(1f).scaleY(1f).setDuration(4000).start()
        main.postDelayed({ if (at == "breathe") { note?.text = "And out"; tap(longArrayOf(0, 45, 90, 45)); v.animate().scaleX(.56f).scaleY(.56f).setDuration(6000).start(); main.postDelayed({ step() }, 6000) } }, 4000)
    }
    private fun tap(l: LongArray) = getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createWaveform(l, -1))
}
