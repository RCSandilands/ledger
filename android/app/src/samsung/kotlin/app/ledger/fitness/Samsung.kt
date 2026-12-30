package app.ledger.fitness

import android.app.Activity
import android.content.Context
import android.os.Build
import com.samsung.android.sdk.health.data.HealthDataService
import com.samsung.android.sdk.health.data.HealthDataStore
import com.samsung.android.sdk.health.data.data.AggregateOperation
import com.samsung.android.sdk.health.data.data.HealthDataPoint
import com.samsung.android.sdk.health.data.error.HealthDataException
import com.samsung.android.sdk.health.data.error.ResolvablePlatformException
import com.samsung.android.sdk.health.data.permission.AccessType
import com.samsung.android.sdk.health.data.permission.Permission
import com.samsung.android.sdk.health.data.request.AggregateRequest
import com.samsung.android.sdk.health.data.request.DataType
import com.samsung.android.sdk.health.data.request.DataTypes
import com.samsung.android.sdk.health.data.request.LocalDateFilter
import com.samsung.android.sdk.health.data.request.LocalTimeFilter
import com.samsung.android.sdk.health.data.request.LocalTimeGroup
import com.samsung.android.sdk.health.data.request.LocalTimeGroupUnit
import com.samsung.android.sdk.health.data.request.ReadDataRequest
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.CancellationException
import org.json.JSONArray
import org.json.JSONObject

/**
 * Reads, and never writes, what Samsung Health holds and does not pass to Health Connect. Samsung only lets an app do
 * this if it has registered it, or while its developer mode is on for testing, so everything else in Ledger works without.
 */
object Samsung {
    private const val APP = "com.sec.android.app.shealth"
    fun state(c: Context) = when { Build.VERSION.SDK_INT < 29 -> "none"; runCatching { c.packageManager.getPackageInfo(APP, 0) }.isFailure -> "away"; else -> "ready" }

    private fun may(t: DataType) = Permission.of(t, AccessType.READ)
    private val first by lazy { setOf(DataTypes.BODY_COMPOSITION, DataTypes.SKIN_TEMPERATURE, DataTypes.BLOOD_PRESSURE, DataTypes.BLOOD_OXYGEN, DataTypes.SLEEP, DataTypes.ENERGY_SCORE, DataTypes.STEPS, DataTypes.HEART_RATE, DataTypes.EXERCISE, DataTypes.FLOORS_CLIMBED, DataTypes.ACTIVITY_SUMMARY, DataTypes.NUTRITION).map(::may).toSet() }
    /** Added to the kit later, so an older Samsung Health may not know them. */
    private val later by lazy { setOf(DataTypes.SLEEP_APNEA, DataTypes.IRREGULAR_HEART_RHYTHM_NOTIFICATION).map(::may).toSet() }

    private fun bad(e: Exception) = Sam.bad(if (e is SecurityException) "closed" else Sam.why((e as? HealthDataException)?.errorCode)).put("code", (e as? HealthDataException)?.errorCode ?: 0).also { android.util.Log.w("Ledger", "Samsung Health", e) }

    /** Shows Samsung's own permission page. */
    suspend fun ask(a: Activity): JSONObject = try {
        val store = HealthDataService.getStore(a.applicationContext)
        val got = try { store.requestPermissions(first + later, a) } catch (e: HealthDataException) { if (e.errorCode in listOf(1001, 2001)) store.requestPermissions(first, a) else throw e }
        if (got.isEmpty()) Sam.bad("no") else JSONObject().put("ok", true).put("n", got.size)
    } catch (e: CancellationException) { throw e } catch (e: Exception) {
        // Samsung Health can put this right itself: get the app, update it, or finish setting it up.
        if (e is ResolvablePlatformException && e.hasResolution) runCatching { e.resolve(a) }
        bad(e)
    }

    private suspend fun <T : ReadDataRequest<HealthDataPoint>> pages(store: HealthDataStore, req: (String?) -> T): List<HealthDataPoint> {
        val out = ArrayList<HealthDataPoint>(); var page: String? = null; var n = 0
        do { val r = store.readData(req(page)); out += r.dataList; page = r.pageToken } while (!page.isNullOrEmpty() && ++n < 2000)
        return out
    }
    /** One total for each day, added up by Samsung Health so that a phone and a watch are not counted twice. */
    private suspend fun <T : Any> daily(store: HealthDataStore, op: AggregateOperation<T, AggregateRequest.LocalTimeBuilder<T>>, time: LocalTimeFilter, n: (T) -> Double): List<Pair<LocalDate, Double>> {
        val out = ArrayList<Pair<LocalDate, Double>>(); var page: String? = null; var i = 0
        do { val r = store.aggregateData(op.requestBuilder.setLocalTimeFilterWithGroup(time, LocalTimeGroup.of(LocalTimeGroupUnit.DAILY, 1)).also { b -> page?.let(b::setPageToken) }.build()); r.dataList.forEach { d -> d.value?.let { v -> out += d.getStartLocalDateTime().toLocalDate() to n(v) } }; page = r.pageToken } while (!page.isNullOrEmpty() && ++i < 200)
        return out
    }
    private fun stage(s: DataType.SleepType.StageType) = when (s) { DataType.SleepType.StageType.AWAKE -> 0; DataType.SleepType.StageType.REM -> 1; DataType.SleepType.StageType.LIGHT -> 2; DataType.SleepType.StageType.DEEP -> 3; else -> null }

    /** `until` is a moment to stop before. Long histories are read a year at a time. */
    suspend fun read(c: Context, from: Long, until: Long? = null): JSONObject = try {
        val store = HealthDataService.getStore(c.applicationContext)
        val got = try { store.getGrantedPermissions(first + later) } catch (e: HealthDataException) { if (e.errorCode in listOf(1001, 2001)) store.getGrantedPermissions(first) else throw e }
        if (got.isEmpty()) Sam.bad("no") else {
            val a = Instant.ofEpochMilli(from).atZone(ZoneId.systemDefault()).toLocalDate(); val b = minOf(until?.let { Instant.ofEpochMilli(it).atZone(ZoneId.systemDefault()).toLocalDate() } ?: LocalDate.MAX, LocalDate.now().plusDays(1)); val totals = LinkedHashMap<String, List<Pair<LocalDate, Double>>>(); val time = LocalTimeFilter.of(a.atStartOfDay(), b.atStartOfDay()); val l = ArrayList<Held>(); val scores = ArrayList<Pair<LocalDate, Double>>()
            var ok = 0; var oops: Exception? = null; val names = JSONArray()
            /** Each kind on its own, so that one Samsung Health will not give does not lose the rest. */
            suspend fun one(t: DataType, name: String, work: suspend () -> Unit) { if (may(t) !in got) return; try { work(); ok++; names.put(name) } catch (e: CancellationException) { throw e } catch (e: Exception) { oops = oops ?: e; android.util.Log.w("Ledger", "Samsung Health, $name", e) } }
            fun hold(k: String, p: HealthDataPoint, vararg v: Pair<String, Number?>) { l += Held(k, p.startTime, p.endTime ?: p.startTime, p.zoneOffset, v.mapNotNull { (n, x) -> x?.let { n to it.toDouble() } }.toMap()) }

            one(DataTypes.BODY_COMPOSITION, "body") { val T = DataType.BodyCompositionType; pages(store) { DataTypes.BODY_COMPOSITION.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> hold("body", p, "kg" to p.getValue(T.WEIGHT), "fat" to p.getValue(T.BODY_FAT), "lean" to p.getValue(T.FAT_FREE_MASS), "muscle" to p.getValue(T.SKELETAL_MUSCLE_MASS), "muscleShare" to p.getValue(T.SKELETAL_MUSCLE), "water" to p.getValue(T.TOTAL_BODY_WATER), "bmr" to p.getValue(T.BASAL_METABOLIC_RATE)) } }
            one(DataTypes.SKIN_TEMPERATURE, "skin") { pages(store) { DataTypes.SKIN_TEMPERATURE.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> hold("skin", p, "c" to p.getValue(DataType.SkinTemperatureType.SKIN_TEMPERATURE)) } }
            one(DataTypes.BLOOD_PRESSURE, "bp") { val T = DataType.BloodPressureType; pages(store) { DataTypes.BLOOD_PRESSURE.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> hold("bp", p, "sys" to p.getValue(T.SYSTOLIC), "dia" to p.getValue(T.DIASTOLIC)) } }
            one(DataTypes.BLOOD_OXYGEN, "ox") { pages(store) { DataTypes.BLOOD_OXYGEN.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> hold("ox", p, "v" to p.getValue(DataType.BloodOxygenType.OXYGEN_SATURATION)) } }
            one(DataTypes.SLEEP, "night") { val T = DataType.SleepType; pages(store) { DataTypes.SLEEP.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p ->
                val score = p.getValue(T.SLEEP_SCORE); hold("night", p, "score" to score); val parts = p.getValue(T.SESSIONS).orEmpty()
                // A night with nothing inside it still has a start and an end.
                if (parts.isEmpty()) hold("sleep", p, "score" to score)
                for (s in parts) l += Held("sleep", s.startTime, s.endTime, p.zoneOffset, score?.let { mapOf("score" to it.toDouble()) }.orEmpty()).apply { st = s.stages.orEmpty().mapNotNull { x -> stage(x.stage)?.let { Triple(it, x.startTime, x.endTime) } } }
            } }
            one(DataTypes.STEPS, "steps") { totals["steps"] = daily(store, DataType.StepsType.TOTAL, time) { it.toDouble() } }
            one(DataTypes.FLOORS_CLIMBED, "floors") { totals["floors"] = daily(store, DataType.FloorsClimbedType.TOTAL, time) { it.toDouble() } }
            one(DataTypes.ACTIVITY_SUMMARY, "active") { totals["act"] = daily(store, DataType.ActivitySummaryType.TOTAL_ACTIVE_CALORIES_BURNED, time) { it.toDouble() } }
            one(DataTypes.EXERCISE, "ex") { pages(store) { DataTypes.EXERCISE.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> p.getValue(DataType.ExerciseType.SESSIONS).orEmpty().forEachIndexed { i, s ->
                l += Held("ex", s.startTime, s.endTime, p.zoneOffset, listOf("secs" to s.duration.seconds, "m" to s.distance, "kcal" to s.calories, "hr" to s.meanHeartRate, "vo2" to s.vo2Max).mapNotNull { (n, v) -> v?.let { n to it.toDouble() } }.toMap()).apply { id = p.uid + (if (i > 0) "-$i" else ""); type = s.exerciseType.name.lowercase() }
            } } }
            one(DataTypes.NUTRITION, "food") { val T = DataType.NutritionType; pages(store) { DataTypes.NUTRITION.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p ->
                l += Held("food", p.startTime, p.endTime ?: p.startTime, p.zoneOffset, listOf("kcal" to p.getValue(T.CALORIES), "fat" to p.getValue(T.TOTAL_FAT), "sat" to p.getValue(T.SATURATED_FAT), "carb" to p.getValue(T.CARBOHYDRATE), "sug" to p.getValue(T.SUGAR), "fib" to p.getValue(T.DIETARY_FIBER), "prot" to p.getValue(T.PROTEIN), "na" to p.getValue(T.SODIUM)).mapNotNull { (n, v) -> v?.let { n to it.toDouble() } }.toMap()).apply { id = p.uid; name = p.getValue(T.TITLE).orEmpty(); type = p.getValue(T.MEAL_TYPE)?.name?.lowercase().orEmpty() }
            } }
            // Heart rate is by far the most there is to read: a month at a time, newest first, and only what falls in a night is kept.
            one(DataTypes.HEART_RATE, "beat") { val asleep = l.filter { it.k == "sleep" }.map { it.from to it.to }.sortedBy { it.first }; val began = System.nanoTime(); var to = b
                while (to > a && asleep.isNotEmpty() && System.nanoTime() - began < 25_000_000_000L) { val s = maxOf(a, to.minusMonths(1)); val span = LocalTimeFilter.of(s.atStartOfDay(), to.atStartOfDay())
                    pages(store) { DataTypes.HEART_RATE.readDataRequestBuilder.setLocalTimeFilter(span).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> val at = p.startTime; val i = asleep.binarySearchBy(at) { it.first }.let { if (it < 0) -it - 2 else it }; if (i >= 0 && !at.isAfter(asleep[i].second)) hold("beat", p, "v" to p.getValue(DataType.HeartRateType.HEART_RATE)) }
                    to = s } }
            one(DataTypes.SLEEP_APNEA, "apnea") { pages(store) { DataTypes.SLEEP_APNEA.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> hold("apnea", p, "is" to when (p.getValue(DataType.SleepApneaType.DETECTED_SIGN)) { DataType.SleepApneaType.DetectedSign.DETECTED -> 2; DataType.SleepApneaType.DetectedSign.NOT_DETECTED -> 1; else -> null }) } }
            one(DataTypes.IRREGULAR_HEART_RHYTHM_NOTIFICATION, "irr") { val T = DataType.IrregularHeartRhythmNotificationType; pages(store) { DataTypes.IRREGULAR_HEART_RHYTHM_NOTIFICATION.readDataRequestBuilder.setLocalTimeFilter(time).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> hold("irr", p, "is" to if (p.getValue(T.STATUS) == DataType.IrregularHeartRhythmNotificationType.IrregularHeartRhythmStatus.DETECTED) 1 else null) } }
            one(DataTypes.ENERGY_SCORE, "sen") { pages(store) { DataTypes.ENERGY_SCORE.readDataRequestBuilder.setLocalDateFilter(LocalDateFilter.of(a, b)).also { b -> it?.let(b::setPageToken) }.build() }.forEach { p -> p.getValue(DataType.EnergyScoreType.ENERGY_SCORE)?.let { v -> scores += p.getStartLocalDateTime().toLocalDate() to v.toDouble() } } }
            val e = oops; if (ok == 0 && e != null) bad(e) else Sam.days(l, scores, totals).put("ok", true).put("kinds", names)
        }
    } catch (e: CancellationException) { throw e } catch (e: Exception) { bad(e) }
}
