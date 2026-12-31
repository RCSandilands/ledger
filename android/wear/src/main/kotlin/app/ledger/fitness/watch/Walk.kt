package app.ledger.fitness.watch

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.SystemClock
import androidx.health.services.client.HealthServices
import androidx.health.services.client.PassiveListenerService
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.PassiveListenerConfig
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** Today's steps as the watch itself counts them, so they are right without the phone. */
object Walk {
    private fun p(c: Context) = c.getSharedPreferences("walk", Context.MODE_PRIVATE)
    private var asked = false
    fun may(c: Context) = c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED
    fun get(c: Context, day: LocalDate = LocalDate.now()) = if (p(c).getString("day", "") == day.toString()) p(c).getInt("n", 0) else 0
    /** Asks to be told, once each time the app wakes, as a restart of the watch forgets it. */
    fun on(c: Context) {
        if (asked || !may(c) || !c.packageManager.hasSystemFeature(PackageManager.FEATURE_WATCH)) return; asked = true
        runCatching { HealthServices.getClient(c.applicationContext).passiveMonitoringClient.setPassiveListenerServiceAsync(Walked::class.java, PassiveListenerConfig.builder().setDataTypes(setOf(DataType.STEPS_DAILY)).build()) }.onFailure { asked = false }
    }
    /** Keeps the most for the day. The tiles and watch faces follow every so often, not at every step. */
    @Synchronized fun had(c: Context, n: Int, day: LocalDate, now: Long = System.currentTimeMillis()) {
        val was = get(c, day); if (n <= was || day.isBefore(LocalDate.now())) return; p(c).edit().putString("day", day.toString()).putInt("n", n).commit()
        val from = p(c).getInt("told", 0); if (was == 0 || n < from || n - from >= 250 && now - p(c).getLong("toldAt", 0) > 300_000) { p(c).edit().putInt("told", n).putLong("toldAt", now).commit(); Hold.redraw(c) } else Hold.changed?.invoke()
    }
}
class Walked : PassiveListenerService() {
    override fun onNewDataPointsReceived(d: DataPointContainer) {
        val boot = Instant.ofEpochMilli(System.currentTimeMillis() - SystemClock.elapsedRealtime()); for (x in d.getData(DataType.STEPS_DAILY)) Walk.had(this, x.value.toInt(), x.getEndInstant(boot).minusMillis(1).atZone(ZoneId.systemDefault()).toLocalDate())
    }
}
