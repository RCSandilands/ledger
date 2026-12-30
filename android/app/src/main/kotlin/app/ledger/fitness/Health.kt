package app.ledger.fitness

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.aggregate.AggregationResult
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BasalMetabolicRateRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.BodyWaterMassRecord
import androidx.health.connect.client.records.BoneMassRecord
import androidx.health.connect.client.records.FloorsClimbedRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.LeanBodyMassRecord
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.RespiratoryRateRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.Vo2MaxRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseRoute
import androidx.health.connect.client.records.ExerciseRouteResult
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByDurationRequest
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Volume
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.reflect.KClass
import org.json.JSONArray
import org.json.JSONObject

/** Resting energy is often worked out from height and weight, so it only counts beside a measurement. Weight by itself is not a scan. */
fun scans(days: Map<String, JSONObject>) = JSONArray().apply { for ((d, o) in days) { if (!o.has("fat") && !o.has("lean")) o.remove("bmr"); if (o.keys().asSequence().any { it != "kg" }) put(JSONArray().put(d).put(o)) } }

/** Reads what other apps have put in Health Connect and, for the kinds someone switches on, adds what Ledger holds. */
class Health(private val context: Context) {
    companion object {
        private val TYPES: List<KClass<out Record>> = listOf(SleepSessionRecord::class, StepsRecord::class, HeartRateRecord::class, RestingHeartRateRecord::class, HeartRateVariabilityRmssdRecord::class, WeightRecord::class, ExerciseSessionRecord::class, DistanceRecord::class,
            ActiveCaloriesBurnedRecord::class, TotalCaloriesBurnedRecord::class, FloorsClimbedRecord::class, OxygenSaturationRecord::class, RespiratoryRateRecord::class, Vo2MaxRecord::class, BodyFatRecord::class,
            LeanBodyMassRecord::class, BodyWaterMassRecord::class, BoneMassRecord::class, BasalMetabolicRateRecord::class, NutritionRecord::class)
        val READS = TYPES.map { HealthPermission.getReadPermission(it) }.toSet()
        /** What each switch on the page may add. */
        private val GIVES: Map<String, List<KClass<out Record>>> = mapOf("workouts" to listOf(ExerciseSessionRecord::class, DistanceRecord::class), "weight" to listOf(WeightRecord::class), "water" to listOf(HydrationRecord::class), "food" to listOf(NutritionRecord::class))
        fun gives(kind: String) = GIVES[kind].orEmpty().map { HealthPermission.getWritePermission(it) }.toSet()
        /** What the sources list names each kind. Heart rate is read a page at a time, newest first. */
        private val NAMES: Map<String, KClass<out Record>> = mapOf("Sleep" to SleepSessionRecord::class, "Steps" to StepsRecord::class, "Heart rate" to HeartRateRecord::class, "Resting heart rate" to RestingHeartRateRecord::class, "Heart rate variability" to HeartRateVariabilityRmssdRecord::class, "Workouts" to ExerciseSessionRecord::class, "Weight" to WeightRecord::class, "Body fat" to BodyFatRecord::class, "Lean mass" to LeanBodyMassRecord::class, "Body water" to BodyWaterMassRecord::class, "Bone mass" to BoneMassRecord::class, "Resting energy" to BasalMetabolicRateRecord::class, "Energy burned" to TotalCaloriesBurnedRecord::class, "Active energy" to ActiveCaloriesBurnedRecord::class, "Floors" to FloorsClimbedRecord::class, "Blood oxygen" to OxygenSaturationRecord::class, "Breathing rate" to RespiratoryRateRecord::class, "VO2 max" to Vo2MaxRecord::class, "Food" to NutritionRecord::class)
        /** Apps the page can open, by the name it uses for them. */
        val APPS = mapOf("samsung" to "com.sec.android.app.shealth", "garmin" to "com.garmin.android.apps.connectmobile", "google" to "com.fitbit.FitbitMobile", "oura" to "com.ouraring.oura", "fit" to "com.google.android.apps.fitness", "strava" to "com.strava", "polar" to "fi.polar.polarflow")
    }
    private val client by lazy { HealthConnectClient.getOrCreate(context) }

    fun state() = when (HealthConnectClient.getSdkStatus(context)) {
        HealthConnectClient.SDK_AVAILABLE -> "ready"
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update"
        else -> "none"
    }
    /** Without the history permission only the last 30 days can be read. Older phones do not have it. */
    fun wanted(): Set<String> = if (client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE) READS + HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY else READS

    private suspend fun <T : Record> all(type: KClass<T>, may: Set<String>, a: Instant, b: Instant): List<T> {
        if (HealthPermission.getReadPermission(type) !in may) return emptyList()
        val out = ArrayList<T>(); var page: String? = null
        do { val r = client.readRecords(ReadRecordsRequest(type, TimeRangeFilter.between(a, b), pageToken = page)); out += r.records; page = r.pageToken } while (!page.isNullOrEmpty())
        return out
    }
    /** Health Connect only gives records that begin inside the time asked for, so this looks back for ones already under way. */
    private suspend fun <T : Record> during(type: KClass<T>, may: Set<String>, a: Instant, b: Instant) = all(type, may, a.minusSeconds(6 * 3600L), b)
    private val Record.ours get() = metadata.dataOrigin.packageName == context.packageName
    private infix fun KClass<out Record>.ok(may: Set<String>) = HealthPermission.getReadPermission(this) in may
    private fun mins(o: ZoneOffset?, at: Instant) = (o ?: ZoneId.systemDefault().rules.getOffset(at)).totalSeconds / 60
    private fun day(at: Instant, o: ZoneOffset?): String = at.atOffset(o ?: ZoneId.systemDefault().rules.getOffset(at)).toLocalDate().toString()
    private fun arr(vararg v: Any) = JSONArray().apply { v.forEach { put(it) } }
    private fun <T> list(l: List<T>, f: (T) -> Any?) = JSONArray().apply { l.forEach { x -> f(x)?.let { put(it) } } }

    /** Heart rate takes one question for each night, and Health Connect limits how many an app may ask, so nights from more than about a year ago come without it. */
    suspend fun read(fromMs: Long, untilMs: Long? = null): JSONObject {
        val a = Instant.ofEpochMilli(fromMs); val b = minOf(Instant.now(), untilMs?.let(Instant::ofEpochMilli) ?: Instant.MAX); val may = client.permissionController.getGrantedPermissions()
        val canBeat = HealthPermission.getReadPermission(HeartRateRecord::class) in may; val lately = Instant.now().minusSeconds(380 * 86_400L)
        val out = JSONObject()

        val sleep = JSONArray()
        for (s in all(SleepSessionRecord::class, may, a, b)) sleep.put(JSONObject().apply {
            put("s", s.startTime.toEpochMilli()); put("e", s.endTime.toEpochMilli()); put("off", mins(s.endZoneOffset ?: s.startZoneOffset, s.endTime))
            // Plain "sleeping" says nothing about depth, so a night of it is sent without stages.
            put("st", list(s.stages) { t -> stage(t.stage)?.let { arr(it, t.startTime.toEpochMilli(), t.endTime.toEpochMilli()) } })
            if (canBeat && s.startTime.isAfter(lately)) average(s.startTime, s.endTime)?.let { put("hr", it) }
        })
        out.put("sleep", sleep)

        // Totals are added up by Health Connect, which does not count a phone and a watch twice.
        val sums = listOfNotNull(StepsRecord.COUNT_TOTAL.takeIf { StepsRecord::class ok may }, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL.takeIf { ActiveCaloriesBurnedRecord::class ok may }, TotalCaloriesBurnedRecord.ENERGY_TOTAL.takeIf { TotalCaloriesBurnedRecord::class ok may }, FloorsClimbedRecord.FLOORS_CLIMBED_TOTAL.takeIf { FloorsClimbedRecord::class ok may }).toSet()
        if (sums.isNotEmpty()) {
            val zone = ZoneId.systemDefault(); val first = a.atZone(zone).toLocalDate().atStartOfDay()
            val last = minOf(LocalDate.now(), b.atZone(zone).toLocalDate()).plusDays(1).atStartOfDay()
            val days = client.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(sums, TimeRangeFilter.between(first, last), Period.ofDays(1)))
            fun put(k: String, f: (AggregationResult) -> Number?) = out.put(k, list(days) { d -> f(d.result)?.let { arr(d.startTime.toLocalDate().toString(), it) } })
            put("steps") { it[StepsRecord.COUNT_TOTAL] }
            put("act") { it[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories }
            // Health Connect fills this in from height and weight on days with no watch, so it is only kept beside active energy.
            put("burn") { r -> r[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.inKilocalories?.takeIf { r[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL] != null } }
            put("floors") { it[FloorsClimbedRecord.FLOORS_CLIMBED_TOTAL] }
        }
        fun daily(k: String, l: List<Pair<String, Double>>) = out.put(k, list(l.groupBy({ it.first }, { it.second }).entries.toList()) { (d, v) -> arr(d, v.average()) })
        daily("spo2", all(OxygenSaturationRecord::class, may, a, b).map { day(it.time, it.zoneOffset) to it.percentage.value })
        daily("br", all(RespiratoryRateRecord::class, may, a, b).map { day(it.time, it.zoneOffset) to it.rate })
        daily("vo2", all(Vo2MaxRecord::class, may, a, b).map { day(it.time, it.zoneOffset) to it.vo2MillilitersPerMinuteKilogram })
        daily("fat", all(BodyFatRecord::class, may, a, b).map { day(it.time, it.zoneOffset) to it.percentage.value })
        out.put("rhr", list(all(RestingHeartRateRecord::class, may, a, b)) { arr(day(it.time, it.zoneOffset), it.beatsPerMinute) })
        val hrv = all(HeartRateVariabilityRmssdRecord::class, may, a, b).groupBy { day(it.time, it.zoneOffset) }
        out.put("hrv", list(hrv.entries.toList()) { (d, l) -> arr(d, l.map { it.heartRateVariabilityMillis }.average()) })
        out.put("weight", list(all(WeightRecord::class, may, a, b).filter { !it.ours }) { arr(day(it.time, it.zoneOffset), it.weight.inKilograms) })
        out.put("comp", comp(may, a, b))

        out.put("food", list(all(NutritionRecord::class, may, a, b).filter { !it.ours && it.energy != null }) { n -> JSONObject().apply {
            put("id", n.metadata.id); put("s", n.startTime.toEpochMilli()); put("off", mins(n.startZoneOffset, n.startTime)); put("name", n.name.orEmpty()); put("app", app(n.metadata.dataOrigin.packageName)); put("kcal", n.energy!!.inKilocalories)
            put("meal", when (n.mealType) { MealType.MEAL_TYPE_BREAKFAST -> "breakfast"; MealType.MEAL_TYPE_LUNCH -> "lunch"; MealType.MEAL_TYPE_DINNER -> "dinner"; MealType.MEAL_TYPE_SNACK -> "snack"; else -> "" })
            for ((k, v) in listOf("fat" to n.totalFat, "sat" to n.saturatedFat, "carb" to n.totalCarbohydrate, "sug" to n.sugar, "fib" to n.dietaryFiber, "prot" to n.protein)) v?.let { put(k, it.inGrams) }
            n.sodium?.let { put("na", it.inMilligrams) }
        } })
        val ex = JSONArray()
        for (x in all(ExerciseSessionRecord::class, may, a, b)) if (!x.ours) ex.put(JSONObject().apply {
            put("id", x.metadata.id); put("type", kind(x.exerciseType)); put("s", x.startTime.toEpochMilli()); put("e", x.endTime.toEpochMilli()); put("off", mins(x.startZoneOffset, x.startTime))
            put("secs", (x.endTime.epochSecond - x.startTime.epochSecond)); put("app", app(x.metadata.dataOrigin.packageName))
            if (HealthPermission.getReadPermission(DistanceRecord::class) in may) client.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL), TimeRangeFilter.between(x.startTime, x.endTime)))[DistanceRecord.DISTANCE_TOTAL]?.let { put("km", it.inKilometers) }
            if (canBeat) average(x.startTime, x.endTime)?.let { put("hr", it) }
        })
        return out.put("ex", ex)
    }
    /** A body scan for each day there was one, from a watch or scales: the last reading that day of each part. */
    private suspend fun comp(may: Set<String>, a: Instant, b: Instant): JSONArray {
        val days = java.util.TreeMap<String, JSONObject>()
        suspend fun <T : Record> part(k: String, type: KClass<T>, time: (T) -> Instant, zone: (T) -> ZoneOffset?, v: (T) -> Double) = all(type, may, a, b).filter { !it.ours }.sortedBy(time).forEach { days.getOrPut(day(time(it), zone(it))) { JSONObject() }.put(k, v(it)) }
        part("fat", BodyFatRecord::class, { it.time }, { it.zoneOffset }) { it.percentage.value }
        part("lean", LeanBodyMassRecord::class, { it.time }, { it.zoneOffset }) { it.mass.inKilograms }
        part("water", BodyWaterMassRecord::class, { it.time }, { it.zoneOffset }) { it.mass.inKilograms }
        part("bone", BoneMassRecord::class, { it.time }, { it.zoneOffset }) { it.mass.inKilograms }
        part("bmr", BasalMetabolicRateRecord::class, { it.time }, { it.zoneOffset }) { it.basalMetabolicRate.inKilocaloriesPerDay }
        part("kg", WeightRecord::class, { it.time }, { it.zoneOffset }) { it.weight.inKilograms }
        return scans(days)
    }
    /** Heart rate during each workout, thinned to at most 120 even steps. spans: [{id, s, e}] */
    suspend fun pulse(spans: JSONArray): JSONArray {
        val may = client.permissionController.getGrantedPermissions(); val out = JSONArray()
        if (!(HeartRateRecord::class ok may)) return out
        for (i in 0 until spans.length()) {
            val o = spans.getJSONObject(i); val s = o.getLong("s"); val e = o.getLong("e"); if (e <= s) continue
            val step = maxOf(15_000L, (e - s + 119) / 120); val n = ((e - s + step - 1) / step).toInt(); val sum = LongArray(n); val c = IntArray(n); var top = 0L; var from = ""
            for (r in during(HeartRateRecord::class, may, Instant.ofEpochMilli(s), Instant.ofEpochMilli(e))) for (x in r.samples) {
                val k = ((x.time.toEpochMilli() - s).toDouble() / step).let { Math.floor(it).toInt() }; if (k !in 0 until n) continue
                sum[k] += x.beatsPerMinute; c[k]++; if (x.beatsPerMinute > top) top = x.beatsPerMinute; from = r.metadata.dataOrigin.packageName
            }
            if (c.sum() < 3) continue
            val kcal = if (ActiveCaloriesBurnedRecord::class ok may) client.aggregate(AggregateRequest(setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL), TimeRangeFilter.between(Instant.ofEpochMilli(s), Instant.ofEpochMilli(e))))[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories else null
            out.put(JSONObject().put("id", o.getString("id")).put("src", app(from)).put("top", top).put("step", step / 1000.0).put("c", JSONArray().apply { for (k in 0 until n) put(if (c[k] == 0) 0 else Math.round(sum[k].toDouble() / c[k])) }).apply { kcal?.let { put("kcal", Math.round(it)) } })
        }
        return out
    }
    /** Steps and average heart rate for each half hour of a day. Nulls where nothing was recorded. */
    suspend fun hours(date: String): JSONObject {
        val may = client.permissionController.getGrantedPermissions(); val out = JSONObject(); val zone = ZoneId.systemDefault(); val day = LocalDate.parse(date)
        val steps = StepsRecord::class ok may; val beats = HeartRateRecord::class ok may; if (!steps && !beats) return out
        val st = arrayOfNulls<Long>(48); val hr = arrayOfNulls<Long>(48); val lo = arrayOfNulls<Long>(48); val hi = arrayOfNulls<Long>(48)
        val sums = setOfNotNull(StepsRecord.COUNT_TOTAL.takeIf { steps }, HeartRateRecord.BPM_AVG.takeIf { beats }, HeartRateRecord.BPM_MIN.takeIf { beats }, HeartRateRecord.BPM_MAX.takeIf { beats })
        for (g in client.aggregateGroupByDuration(AggregateGroupByDurationRequest(sums, TimeRangeFilter.between(day.atStartOfDay(zone).toInstant(), day.plusDays(1).atStartOfDay(zone).toInstant()), Duration.ofMinutes(30)))) {
            val t = g.startTime.atZone(zone); val i = t.hour * 2 + t.minute / 30
            if (steps) g.result[StepsRecord.COUNT_TOTAL]?.let { st[i] = (st[i] ?: 0) + it }; if (beats) { g.result[HeartRateRecord.BPM_AVG]?.let { hr[i] = it }; g.result[HeartRateRecord.BPM_MIN]?.let { lo[i] = it }; g.result[HeartRateRecord.BPM_MAX]?.let { hi[i] = it } }
        }
        fun row(l: Array<Long?>) = JSONArray().apply { l.forEach { put(it ?: JSONObject.NULL) } }
        if (steps) out.put("st", row(st)); if (beats) out.put("hr", row(hr)).put("lo", row(lo)).put("hi", row(hi)); return out
    }
    /** The lowest, highest and average heart rate of each day up to today: [[date, lowest, highest, average]]. */
    suspend fun beats(days: Int): JSONArray {
        val out = JSONArray(); if (!(HeartRateRecord::class ok client.permissionController.getGrantedPermissions())) return out
        val first = LocalDate.now().minusDays(days.coerceIn(1, 400) - 1L).atStartOfDay(); val sums = setOf(HeartRateRecord.BPM_MIN, HeartRateRecord.BPM_MAX, HeartRateRecord.BPM_AVG)
        for (g in client.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(sums, TimeRangeFilter.between(first, LocalDate.now().plusDays(1).atStartOfDay()), Period.ofDays(1)))) {
            val a = g.result[HeartRateRecord.BPM_MIN] ?: continue; out.put(JSONArray().put(g.startTime.toLocalDate().toString()).put(a).put(g.result[HeartRateRecord.BPM_MAX]).put(g.result[HeartRateRecord.BPM_AVG]))
        }
        return out
    }
    /** Which apps have put what in Health Connect over the last two weeks, what Ledger may do, and which of the apps are here. */
    suspend fun check(): JSONObject {
        val may = client.permissionController.getGrantedPermissions(); val b = Instant.now(); val a = b.minusSeconds(14 * 86_400L)
        val from = JSONArray(); val no = JSONArray()
        for ((name, type) in NAMES) {
            if (!(type ok may)) { no.put(name); continue }
            val last = HashMap<String, Long>()
            var page: String? = null; var pages = 0
            do {
                val r = client.readRecords(ReadRecordsRequest(type, TimeRangeFilter.between(a, b), ascendingOrder = false, pageSize = 1000, pageToken = page))
                for (x in r.records) last.merge(x.metadata.dataOrigin.packageName, x.metadata.lastModifiedTime.toEpochMilli(), ::maxOf)
                page = r.pageToken
            } while (!page.isNullOrEmpty() && ++pages < 4)
            for ((p, t) in last) if (p != context.packageName) from.put(JSONObject().put("k", name).put("app", app(p)).put("t", t))
        }
        val here = JSONArray(); for ((k, p) in APPS) if (context.packageManager.getLaunchIntentForPackage(p) != null) here.put(k)
        val gives = JSONArray(); for (k in GIVES.keys) if (may.containsAll(gives(k))) gives.put(k)
        return JSONObject().put("from", from).put("no", no).put("here", here).put("gives", gives).put("old", HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY in may)
    }

    /** Adds or updates what Ledger holds, and takes out what was deleted there. Everything has an id of its own, so sending twice changes nothing. */
    suspend fun give(j: JSONObject): JSONObject {
        val may = client.permissionController.getGrantedPermissions(); val put = j.getJSONArray("put"); val gone = j.getJSONArray("gone"); val v = j.getLong("v")
        val out = ArrayList<Record>(); val done = JSONArray(); val twin = JSONArray()
        for (i in 0 until put.length()) {
            val o = put.getJSONObject(i); val id = o.getString("id"); val k = o.getString("k"); if (!may.containsAll(gives(k))) continue
            val s = Instant.ofEpochMilli(o.getLong("s")); val e = Instant.ofEpochMilli(o.getLong("e")); val z = ZoneOffset.ofTotalSeconds(o.getInt("off") * 60)
            fun meta(x: String = id) = Metadata.manualEntry(x, v)
            fun grams(n: String) = if (o.has(n)) Mass.grams(o.getDouble(n)) else null
            when (k) {
                "workouts" -> {
                    // A watch that recorded the same session has already told Health Connect about it.
                    if (recorded(may, s, e)) { twin.put(id); continue }
                    out += ExerciseSessionRecord(startTime = s, startZoneOffset = z, endTime = e, endZoneOffset = z, exerciseType = type(o.getString("type")), title = o.getString("name"), metadata = meta())
                    if (o.has("km")) out += DistanceRecord(startTime = s, startZoneOffset = z, endTime = e, endZoneOffset = z, distance = Length.kilometers(o.getDouble("km")), metadata = meta("$id-km"))
                }
                "weight" -> out += WeightRecord(time = s, zoneOffset = z, weight = Mass.kilograms(o.getDouble("kg")), metadata = meta())
                "water" -> out += HydrationRecord(startTime = s, startZoneOffset = z, endTime = e, endZoneOffset = z, volume = Volume.milliliters(o.getDouble("ml")), metadata = meta())
                "food" -> out += NutritionRecord(startTime = s, startZoneOffset = z, endTime = e, endZoneOffset = z, metadata = meta(), name = o.getString("name"), energy = Energy.kilocalories(o.getDouble("kcal")), protein = grams("prot"), totalCarbohydrate = grams("carb"), sugar = grams("sug"), totalFat = grams("fat"), saturatedFat = grams("sat"), dietaryFiber = grams("fib"), sodium = grams("sodium"),
                    mealType = when (o.getString("meal")) { "b" -> MealType.MEAL_TYPE_BREAKFAST; "l" -> MealType.MEAL_TYPE_LUNCH; "d" -> MealType.MEAL_TYPE_DINNER; else -> MealType.MEAL_TYPE_SNACK })
            }
            done.put(id)
        }
        // A watch often syncs after the workout was sent, so the last few are looked at again and Ledger's copy gives way.
        val again = j.optJSONArray("again") ?: JSONArray(); val late = ArrayList<String>()
        if (may.containsAll(gives("workouts"))) for (i in 0 until again.length()) again.getJSONObject(i).let { if (recorded(may, Instant.ofEpochMilli(it.getLong("s")), Instant.ofEpochMilli(it.getLong("e")))) late += it.getString("id") }
        if (late.isNotEmpty()) { client.deleteRecords(ExerciseSessionRecord::class, emptyList(), late); client.deleteRecords(DistanceRecord::class, emptyList(), late.map { "$it-km" }) }
        for (l in out.chunked(300)) client.insertRecords(l)
        val out2 = HashMap<String, MutableList<String>>(); for (i in 0 until gone.length()) gone.getJSONArray(i).let { out2.getOrPut(it.getString(0)) { ArrayList() } += it.getString(1) }
        for ((k, ids) in out2) if (may.containsAll(gives(k))) for (t in GIVES[k].orEmpty()) client.deleteRecords(t, emptyList(), if (t == DistanceRecord::class) ids.map { "$it-km" } else ids)
        return JSONObject().put("done", done).put("twin", twin)
    }
    /** The route of a workout at this time, from the app that recorded it. Android may want to ask about each one, and then `id` says which. */
    suspend fun route(s: Long, e: Long): JSONObject {
        val may = client.permissionController.getGrantedPermissions(); if (!(ExerciseSessionRecord::class ok may)) return JSONObject().put("none", true)
        val a = Instant.ofEpochMilli(s); val b = Instant.ofEpochMilli(e); var ask: String? = null
        for (x in during(ExerciseSessionRecord::class, may, a, b)) { if (x.ours || minOf(x.endTime, b).epochSecond - maxOf(x.startTime, a).epochSecond < (e - s) / 2000) continue
            // A list leaves the routes out, so each session is read by itself.
            when (val r = client.readRecord(ExerciseSessionRecord::class, x.metadata.id).record.exerciseRouteResult) { is ExerciseRouteResult.Data -> if (r.exerciseRoute.route.size > 9) return points(r.exerciseRoute); is ExerciseRouteResult.ConsentRequired -> ask = x.metadata.id; else -> {} } }
        return if (ask != null) JSONObject().put("ask", true).put("id", ask) else JSONObject().put("none", true)
    }
    fun points(r: ExerciseRoute) = JSONObject().put("points", JSONArray().apply { for (p in r.route) put(JSONArray().put(p.time.toEpochMilli()).put(p.latitude).put(p.longitude).apply { p.altitude?.let { put(it.inMeters) } }) })
    private suspend fun recorded(may: Set<String>, s: Instant, e: Instant) = ExerciseSessionRecord::class ok may && during(ExerciseSessionRecord::class, may, s, e).any { x -> !x.ours && minOf(x.endTime, e).epochSecond - maxOf(x.startTime, s).epochSecond > (e.epochSecond - s.epochSecond) / 2 }
    /** Takes out everything Ledger ever added. Health Connect only lets an app delete its own records. */
    suspend fun takeBack() {
        val may = client.permissionController.getGrantedPermissions()
        for ((k, types) in GIVES) if (may.containsAll(gives(k))) for (t in types) client.deleteRecords(t, TimeRangeFilter.before(Instant.now().plusSeconds(86_400)))
    }
    private fun type(s: String) = when (s) {
        "run" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
        "tread" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL
        "walk" -> ExerciseSessionRecord.EXERCISE_TYPE_WALKING
        "hike" -> ExerciseSessionRecord.EXERCISE_TYPE_HIKING
        "bike" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING
        "spin" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY
        "ell" -> ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL
        "row" -> ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE
        "stair" -> ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE
        "swim" -> ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL
        "hiit" -> ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING
        "yoga" -> ExerciseSessionRecord.EXERCISE_TYPE_YOGA
        "pilates" -> ExerciseSessionRecord.EXERCISE_TYPE_PILATES
        "stretch" -> ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING
        "strength" -> ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING
        else -> ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT
    }
    private suspend fun average(a: Instant, b: Instant): Long? = if (!b.isAfter(a)) null else client.aggregate(AggregateRequest(setOf(HeartRateRecord.BPM_AVG), TimeRangeFilter.between(a, b)))[HeartRateRecord.BPM_AVG]
    private fun stage(s: Int) = when (s) {
        SleepSessionRecord.STAGE_TYPE_AWAKE, SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED, SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> 0
        SleepSessionRecord.STAGE_TYPE_REM -> 1
        SleepSessionRecord.STAGE_TYPE_LIGHT -> 2
        SleepSessionRecord.STAGE_TYPE_DEEP -> 3
        else -> null
    }
    private fun app(p: String) = when { "shealth" in p -> "Samsung Health"; "garmin" in p -> "Garmin"; "fitbit" in p -> "Google Health"; "ouraring" in p -> "Oura"; p == APPS["strava"] -> "Strava"; "polarflow" in p -> "Polar Flow"; p == APPS["fit"] -> "Google Fit"; p == context.packageName -> "Ledger"; else -> runCatching { context.packageManager.run { getApplicationLabel(getApplicationInfo(p, 0)).toString() } }.getOrDefault("Health Connect") }
    /** Names that js/lib/watch.js knows. Anything else, such as weights, is left for Ledger's own log. */
    private fun kind(t: Int) = when (t) {
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING -> "running"
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL -> "treadmill_running"
        ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "walking"
        ExerciseSessionRecord.EXERCISE_TYPE_HIKING -> "hiking"
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING -> "cycling"
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY -> "indoor_cycling"
        ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL -> "elliptical"
        ExerciseSessionRecord.EXERCISE_TYPE_ROWING, ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE -> "rowing"
        ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING, ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE -> "stairs"
        ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER, ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL -> "swimming"
        else -> "other"
    }
}
