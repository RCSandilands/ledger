package app.ledger.fitness

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import org.json.JSONArray
import org.json.JSONObject

/** One thing Samsung Health holds, away from Samsung's own classes so that the sums can be tested without them. */
class Held(val k: String, val from: Instant, val to: Instant, val off: ZoneOffset?, val v: Map<String, Double>) {
    /** Stages of sleep, as the pages number them: 0 awake, 1 REM, 2 light, 3 deep. */
    var st: List<Triple<Int, Instant, Instant>> = emptyList()
    var id = ""; var type = ""; var name = ""
    fun mins(at: Instant) = (off ?: ZoneId.systemDefault().rules.getOffset(at)).totalSeconds / 60
    fun day(at: Instant): String = at.atOffset(off ?: ZoneId.systemDefault().rules.getOffset(at)).toLocalDate().toString()
}

/** Samsung Health's readings by the day, in the shape the pages take from Health Connect. */
object Sam {
    fun days(l: List<Held>, scores: List<Pair<LocalDate, Double>> = emptyList(), totals: Map<String, List<Pair<LocalDate, Double>>> = emptyMap()): JSONObject {
        val out = JSONObject(); fun row(d: String, v: Any) = JSONArray().put(d).put(v)
        fun of(k: String) = l.filter { it.k == k }.sortedBy { it.from }
        /** The mean of a day. Something measured overnight belongs to the morning it ended on. */
        fun mean(k: String, x: String, name: String) { val by = of(k).mapNotNull { h -> h.v[x]?.takeIf { it > 0 }?.let { h.day(h.to) to it } }.groupBy({ it.first }, { it.second }); if (by.isNotEmpty()) out.put(name, JSONArray().apply { by.forEach { (d, v) -> put(row(d, v.average())) } }) }
        val comp = LinkedHashMap<String, JSONObject>()
        // The last weigh-in of a day stands, but one with only a weight does not wipe out the scan before it.
        for (h in of("body")) comp.getOrPut(h.day(h.from)) { JSONObject() }.apply {
            val kg = h.v["kg"]?.takeIf { it > 0 }; fun put(k: String, v: Double?) { if (v != null && v > 0) put(k, v as Any) }
            put("kg", kg); put("fat", h.v["fat"]); put("lean", h.v["lean"]); put("muscle", h.v["muscle"]?.takeIf { it > 0 } ?: h.v["muscleShare"]?.let { s -> kg?.let { it * s / 100 } }); put("water", h.v["water"]); if (h.v["fat"] ?: 0.0 > 0) put("bmr", h.v["bmr"])
        }
        if (comp.isNotEmpty()) out.put("comp", JSONArray().apply { comp.forEach { (d, o) -> put(row(d, o)) } })
        mean("skin", "c", "skin"); mean("ox", "v", "spo2"); mean("bp", "sys", "sys"); mean("bp", "dia", "dia"); mean("night", "score", "score")
        fun worst(k: String) { val by = of(k).mapNotNull { h -> h.v["is"]?.let { h.day(h.to) to it } }.groupBy({ it.first }, { it.second }); if (by.isNotEmpty()) out.put(k, JSONArray().apply { by.forEach { (d, v) -> put(row(d, v.max())) } }) }
        worst("apnea"); worst("irr")
        if (scores.isNotEmpty()) out.put("sen", JSONArray().apply { scores.filter { it.second > 0 }.forEach { (d, v) -> put(row(d.toString(), v)) } })
        for ((k, v) in totals) { val some = v.filter { it.second > 0 }; if (some.isNotEmpty()) out.put(k, JSONArray().apply { some.forEach { (d, n) -> put(row(d.toString(), n)) } }) }
        val nights = sleep(l); if (nights.length() > 0) out.put("sleep", nights)
        val ex = of("ex"); if (ex.isNotEmpty()) out.put("ex", JSONArray().apply { ex.forEach { h -> put(JSONObject().put("id", h.id).put("type", h.type).put("s", h.from.toEpochMilli()).put("e", h.to.toEpochMilli()).put("off", h.mins(h.from)).put("app", "Samsung Health").apply { h.v["secs"]?.let { put("secs", it) }; h.v["m"]?.let { put("km", it / 1000) }; h.v["kcal"]?.let { put("kcal", it) }; h.v["hr"]?.let { put("hr", it) } }) } })
        val food = of("food"); if (food.isNotEmpty()) out.put("food", JSONArray().apply { food.forEach { h -> put(JSONObject().put("id", h.id).put("s", h.from.toEpochMilli()).put("off", h.mins(h.from)).put("meal", h.type).put("name", h.name).apply { h.v.forEach { (k, v) -> put(k, v) } }) } })
        val vo2 = ex.mapNotNull { h -> h.v["vo2"]?.takeIf { it > 0 }?.let { h.day(h.from) to it } }.toMap(); if (vo2.isNotEmpty()) out.put("vo2", JSONArray().apply { vo2.forEach { (d, v) -> put(row(d, v)) } })
        return out
    }
    /** Every stretch of sleep with its stages, and its heart rate where there were at least three readings in it. */
    private fun sleep(l: List<Held>): JSONArray {
        val beats = l.filter { it.k == "beat" && (it.v["v"] ?: 0.0) > 25 }.sortedBy { it.from }; val at = beats.map { it.from }
        return JSONArray().apply {
            for (h in l.filter { it.k == "sleep" && it.to.isAfter(it.from) }.sortedBy { it.from }) put(JSONObject().put("s", h.from.toEpochMilli()).put("e", h.to.toEpochMilli()).put("off", h.mins(h.to)).apply {
                put("st", JSONArray().apply { h.st.forEach { (k, a, b) -> if (b.isAfter(a)) put(JSONArray().put(k).put(a.toEpochMilli()).put(b.toEpochMilli())) } })
                h.v["score"]?.takeIf { it > 0 }?.let { put("score", it) }
                var i = at.binarySearch(h.from).let { if (it < 0) -it - 1 else it }; var n = 0; var sum = 0.0; while (i < beats.size && !at[i].isAfter(h.to)) { sum += beats[i].v["v"]!!; n++; i++ }; if (n >= 3) put("hr", sum / n)
            })
        }
    }
    /** What stands in the way, in one word the pages have a sentence for. The numbers are Samsung's. */
    fun why(code: Int?): String = when (code) { 1000, 1002, 2003, 2004 -> "closed"; 2000 -> "no"; 2005 -> "child"; 3000 -> "app"; 3001 -> "old"; 3002, 3003 -> "start"; else -> "busy" }
    fun bad(why: String) = JSONObject().put("ok", false).put("why", why)
}
