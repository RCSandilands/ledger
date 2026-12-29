package app.ledger.fitness

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import org.json.JSONArray
import org.json.JSONObject

/** One thing Samsung Health holds, away from Samsung's own classes so that the sums can be tested without them. */
class Held(val k: String, val from: Instant, val to: Instant, val off: ZoneOffset?, val v: Map<String, Double>) {
    fun day(at: Instant): String = at.atOffset(off ?: ZoneId.systemDefault().rules.getOffset(at)).toLocalDate().toString()
}

/** Samsung Health's readings by the day, in the shape the pages take from Health Connect. */
object Sam {
    fun days(l: List<Held>, scores: List<Pair<LocalDate, Double>> = emptyList()): JSONObject {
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
        return out
    }
    /** What stands in the way, in one word the pages have a sentence for. The numbers are Samsung's. */
    fun why(code: Int?): String = when (code) { 1000, 1002, 2003, 2004 -> "closed"; 2000 -> "no"; 2005 -> "child"; 3000 -> "app"; 3001 -> "old"; 3002, 3003 -> "start"; else -> "busy" }
    fun bad(why: String) = JSONObject().put("ok", false).put("why", why)
}
