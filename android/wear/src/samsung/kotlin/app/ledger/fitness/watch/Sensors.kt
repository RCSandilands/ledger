package app.ledger.fitness.watch

import android.content.Context
import android.os.Handler
import android.os.Looper
import app.ledger.fitness.Who
import com.samsung.android.service.health.tracking.ConnectionListener
import com.samsung.android.service.health.tracking.HealthTracker
import com.samsung.android.service.health.tracking.HealthTrackerException
import com.samsung.android.service.health.tracking.HealthTrackingService
import com.samsung.android.service.health.tracking.data.DataPoint
import com.samsung.android.service.health.tracking.data.DataType
import com.samsung.android.service.health.tracking.data.ExerciseState
import com.samsung.android.service.health.tracking.data.ExerciseType
import com.samsung.android.service.health.tracking.data.HealthTrackerType
import com.samsung.android.service.health.tracking.data.TrackerUserProfile
import com.samsung.android.service.health.tracking.data.ValueKey

/** The watch's sensors through Samsung's own kit. Everything is said on the main thread, whichever one it was heard on. */
object Sensors {
    const val IN = true
    fun open(c: Context, say: (Bit) -> Unit): Probe? = Real(c.applicationContext, say)
    fun sweat(c: Context, who: Who, say: (Int) -> Unit): Sweat? = Wet(c.applicationContext, who, say)

    private val main = Handler(Looper.getMainLooper())
    private fun <T> DataPoint.of(k: ValueKey<T>): T? = runCatching { getValue(k) }.getOrNull()
    private fun profile(w: Who) = TrackerUserProfile.Builder().setHeight(w.cm.toFloat()).setWeight(w.kg.toFloat()).setGender(if (w.male) 1 else 0).setAge(w.age).build()
    private fun type(w: What) = when (w) { What.BODY -> HealthTrackerType.BIA_ON_DEMAND; What.OX -> HealthTrackerType.SPO2_ON_DEMAND; What.SKIN -> HealthTrackerType.SKIN_TEMPERATURE_ON_DEMAND; What.ECG -> HealthTrackerType.ECG_ON_DEMAND }

    private class Real(c: Context, private val say: (Bit) -> Unit) : Probe {
        private var tracker: HealthTracker? = null
        private var shut = false
        private fun tell(b: Bit) { main.post { if (!shut) say(b) } }
        private val service = HealthTrackingService(object : ConnectionListener {
            override fun onConnectionSuccess() { val has = runCatching { found() }.getOrDefault(emptySet()); tell(Bit.Can(What.entries.filter { type(it) in has }.toSet())) }
            override fun onConnectionEnded() = tell(Bit.Bad("lost"))
            override fun onConnectionFailed(e: HealthTrackerException) = tell(Bit.Bad(when (e.errorCode) { HealthTrackerException.OLD_PLATFORM_VERSION -> "old"; HealthTrackerException.PACKAGE_NOT_INSTALLED -> "app"; else -> "lost" }))
        }, c)
        private fun found(): Set<HealthTrackerType> = service.trackingCapability.supportHealthTrackerTypes.toSet()
        init { runCatching { service.connectService() }.onFailure { tell(Bit.Bad("app")) } }

        override fun start(w: What, who: Who?) {
            stop()
            runCatching {
                val t = if (w == What.BODY) service.getHealthTracker(type(w), profile(who!!)) else service.getHealthTracker(type(w)); tracker = t
                t.setEventListener(object : HealthTracker.TrackerEventListener {
                    override fun onDataReceived(l: List<DataPoint>) { if (tracker === t && l.isNotEmpty()) read(w, l) }
                    override fun onFlushCompleted() {}
                    override fun onError(e: HealthTracker.TrackerError) { if (tracker === t) tell(Bit.Bad(if (e == HealthTracker.TrackerError.SDK_POLICY_ERROR) "closed" else "perm")) }
                })
            }.onFailure { android.util.Log.w("Ledger", "Measure ${w.id}", it); tell(Bit.Bad(if (it is SecurityException) "perm" else "lost")) }
        }
        private fun read(w: What, l: List<DataPoint>) {
            when (w) {
                What.BODY -> l.forEach { p -> fun v(k: ValueKey<Float>) = p.of(k)?.toDouble() ?: 0.0
                    tell(Bit.Body(p.of(ValueKey.BiaSet.STATUS) ?: 0, v(ValueKey.BiaSet.PROGRESS), mapOf("fat" to v(ValueKey.BiaSet.BODY_FAT_RATIO), "smm" to v(ValueKey.BiaSet.SKELETAL_MUSCLE_MASS), "bw" to v(ValueKey.BiaSet.TOTAL_BODY_WATER), "bmr" to v(ValueKey.BiaSet.BASAL_METABOLIC_RATE), "lean" to v(ValueKey.BiaSet.FAT_FREE_MASS)))) }
                What.OX -> l.forEach { p -> tell(Bit.Ox(p.of(ValueKey.SpO2Set.STATUS) ?: 0, p.of(ValueKey.SpO2Set.SPO2) ?: 0)) }
                What.SKIN -> l.forEach { p -> tell(Bit.Skin((p.of(ValueKey.SkinTemperatureSet.STATUS) ?: 0) == 0, p.of(ValueKey.SkinTemperatureSet.OBJECT_TEMPERATURE)?.toDouble() ?: 0.0)) }
                // Whether a finger is on the button, and the limits, are only said once for each batch.
                What.ECG -> { val mv = l.mapNotNull { it.of(ValueKey.EcgSet.ECG_MV) }.toFloatArray(); tell(Bit.Ecg(l.firstNotNullOfOrNull { it.of(ValueKey.EcgSet.LEAD_OFF) } ?: 0, mv, l.firstNotNullOfOrNull { it.of(ValueKey.EcgSet.MIN_THRESHOLD_MV) }, l.firstNotNullOfOrNull { it.of(ValueKey.EcgSet.MAX_THRESHOLD_MV) })) }
            }
        }
        override fun stop() { tracker?.let { t -> tracker = null; runCatching { t.unsetEventListener() } } }
        override fun close() { stop(); shut = true; runCatching { service.disconnectService() } }
    }

    private class Wet(c: Context, private val who: Who, private val say: (Int) -> Unit) : Sweat {
        private var tracker: HealthTracker? = null
        private var from = 0L; private var last = 0L; private var due = false; private var on = false
        private val service: HealthTrackingService = HealthTrackingService(object : ConnectionListener {
            override fun onConnectionSuccess() { main.post { ready() } }
            override fun onConnectionEnded() { main.post { tracker = null; on = false } }
            override fun onConnectionFailed(e: HealthTrackerException) {}
        }, c)
        init { service.connectService() }
        private fun ready() { runCatching {
            if (HealthTrackerType.SWEAT_LOSS !in service.trackingCapability.supportHealthTrackerTypes) return
            tracker = service.getHealthTracker(HealthTrackerType.SWEAT_LOSS, profile(who), ExerciseType.RUNNING).also { t -> t.setEventListener(object : HealthTracker.TrackerEventListener {
                // Anything but nought means the run was too short or a reading was missing, and there is no figure.
                override fun onDataReceived(l: List<DataPoint>) { l.lastOrNull { (it.of(ValueKey.SweatLossSet.STATUS) ?: -1) == 0 }?.of(ValueKey.SweatLossSet.SWEAT_LOSS)?.let { if (it > 0) say(it.toInt()) } }
                override fun onFlushCompleted() {}
                override fun onError(e: HealthTracker.TrackerError) { main.post { tracker = null; on = false } }
            }) }
            if (due) start()
        } }
        override fun start() { due = true; val t = tracker ?: return; if (on) return; t.setExerciseState(ExerciseState.START); on = true; from = System.currentTimeMillis(); last = from }
        override fun pause(now: Boolean) { if (on) tracker?.setExerciseState(if (now) ExerciseState.PAUSE else ExerciseState.RESUME) }
        override fun steps(l: List<Pair<Long, Float>>) { if (!on) return; val x = l.filter { it.first > last && it.second >= 0 }.sortedBy { it.first }.distinctBy { it.first }; for (part in x.chunked(150)) { tracker?.setExerciseData(DataType.STEP_PER_MINUTE, FloatArray(part.size) { part[it].second }, LongArray(part.size) { part[it].first }); last = part.last().first } }
        override fun stop() { if (on) tracker?.setExerciseState(ExerciseState.STOP); on = false; due = false }
        override fun close() { val t = tracker; tracker = null; runCatching { if (on) t?.setExerciseState(ExerciseState.STOP) }; on = false; runCatching { t?.unsetEventListener() }; runCatching { service.disconnectService() } }
    }
}
