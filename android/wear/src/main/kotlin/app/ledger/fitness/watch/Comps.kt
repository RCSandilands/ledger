package app.ledger.fitness.watch

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationDataTimeline
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingTimelineComplicationDataSourceService
import androidx.wear.watchface.complications.datasource.TimeInterval
import androidx.wear.watchface.complications.datasource.TimelineEntry
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Goal
import app.ledger.fitness.hours
import app.ledger.fitness.litres
import app.ledger.fitness.moved
import app.ledger.fitness.named
import app.ledger.fitness.one
import app.ledger.fitness.whole
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.abs

val COMPS = listOf(WaterComp::class.java, StepsComp::class.java, FoodComp::class.java, ProteinComp::class.java, SleepComp::class.java, NextComp::class.java, WeekComp::class.java, StreakComp::class.java, WeightComp::class.java, FatComp::class.java)

/** What a watch face shows. `short` is seven letters at most. */
class Said(val icon: Int, val name: String, val short: String?, val long: String, val goal: Goal? = null)
fun said(kind: String, g: Glimpse): Said {
    fun of(x: Goal, unit: String) = if (x.goal > 0) "${x.v.whole()} of ${x.goal.whole()} $unit" else "${x.v.whole()} $unit"
    fun ranged(x: Goal?) = x?.takeIf { it.goal > 0 }
    val none = if (g.empty) "Open Ledger on your phone" else "Nothing logged yet"
    return when (kind) {
        "water" -> Said(R.drawable.ic_water, "Water", g.water?.let { "${litres(it.v)} l" }, g.water?.let { of(it, "ml") } ?: none, ranged(g.water))
        "steps" -> Said(R.drawable.ic_steps, "Steps", g.steps?.v?.whole(), g.steps?.let { of(it, "steps") } ?: none, ranged(g.steps))
        "food" -> Said(R.drawable.ic_kcal, "Calories left", g.kcal?.let { if (it.goal > 0) (if (it.left < 0) "+" else "") + abs(it.left).whole() else it.v.whole() }, g.kcal?.let { if (it.goal <= 0) "${it.v.whole()} kcal today" else if (it.left < 0) "${(-it.left).whole()} kcal over" else "${it.left.whole()} kcal left" } ?: none, ranged(g.kcal))
        "protein" -> Said(R.drawable.ic_protein, "Protein", g.prot?.let { "${it.v.whole()} g" }, g.prot?.let { of(it, "g") } ?: none, ranged(g.prot))
        "sleep" -> Said(R.drawable.ic_sleep, "Sleep", g.sleep?.let { hours(it.h, true) }, g.sleep?.let { hours(it.h) + if (it.goal > 0) " of ${hours(it.goal)}" else "" } ?: if (g.empty) none else "No sleep for last night yet", ranged(g.sleep?.let { Goal(it.h, it.goal) }))
        "next" -> Said(R.drawable.ic_train, "Next session", g.next?.let { if (it.date == g.today) "Today" else it.date.dayOfWeek.getDisplayName(TextStyle.SHORT, Locale.UK) }, g.next?.let { "${named(it.date, g.today)}: ${it.big}" } ?: if (g.empty) none else "Nothing planned yet")
        "week" -> Said(R.drawable.ic_week, "This week", g.week?.let { if (it.goal > 0) "${it.done}/${it.goal}" else "${it.done}" }, g.week?.let { if (it.goal > 0) "${it.done} of ${it.goal} sessions" else if (it.done == 1) "1 session" else "${it.done} sessions" } ?: none, ranged(g.week?.let { Goal(it.done.toDouble(), it.goal.toDouble()) }))
        "streak" -> Said(R.drawable.ic_streak, "Streak", g.streak?.let { "$it wk" }, g.streak?.let { if (it == 1) "1 week in a row" else "$it weeks in a row" } ?: none)
        "weight" -> Said(R.drawable.ic_weight, "Weight", g.kg?.let { "${it.one()} kg" }, g.kg?.let { k -> "${k.one()} kg" + (g.weight?.d?.let { ", ${moved(it)}" } ?: "") } ?: none)
        else -> Said(R.drawable.ic_body, "Body fat", g.body?.fat?.let { "${it.one()}%" }, g.body?.fat?.let { "${it.one()}% body fat" } ?: none)
    }
}

abstract class Comp(private val kind: String) : SuspendingTimelineComplicationDataSourceService() {
    /** Today's figures until midnight, and what will be true after it, so nothing has to wake up to change them. */
    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationDataTimeline? {
        val today = LocalDate.now(); val now = data(request.complicationType, Hold.glimpse(this, today)) ?: return null; val then = data(request.complicationType, Hold.glimpse(this, today.plusDays(1))) ?: return null
        return ComplicationDataTimeline(then, listOf(TimelineEntry(TimeInterval(Instant.now().minusSeconds(60), today.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant()), now)))
    }
    override fun getPreviewData(type: ComplicationType): ComplicationData? = data(type, Glimpse(SAMPLE, today = LocalDate.parse("2026-12-26")))

    fun data(type: ComplicationType, g: Glimpse): ComplicationData? {
        val s = said(kind, g)
        fun t(x: String) = PlainComplicationText.Builder(x).build()
        val say = t("${s.name}: ${s.long}"); val icon = MonochromaticImage.Builder(Icon.createWithResource(this, s.icon)).build(); val short = s.short ?: "--"
        val tap = PendingIntent.getActivity(this, 1, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return when (type) {
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(t(short), say).setMonochromaticImage(icon).setTapAction(tap).build()
            ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(t(s.long), say).setTitle(t(s.name)).setMonochromaticImage(icon).setTapAction(tap).build()
            ComplicationType.RANGED_VALUE -> { val x = s.goal; val top = x?.goal?.toFloat() ?: 1f; RangedValueComplicationData.Builder((x?.v?.toFloat() ?: 0f).coerceIn(0f, top), 0f, top, say).setText(t(short)).setMonochromaticImage(icon).setTapAction(tap).build() }
            else -> null
        }
    }
}
class WaterComp : Comp("water")
class StepsComp : Comp("steps")
class FoodComp : Comp("food")
class ProteinComp : Comp("protein")
class SleepComp : Comp("sleep")
class NextComp : Comp("next")
class WeekComp : Comp("week")
class StreakComp : Comp("streak")
class WeightComp : Comp("weight")
class FatComp : Comp("fat")

/** Shown when someone is choosing what to put on a watch face, never as their own. */
const val SAMPLE = """{"v":2,"accent":"#F4C02E","days":[{"date":"2026-12-26","top":"Today","big":"Lower body 1","sub":"9 exercises, about 50 minutes","kind":"train"}],"now":{"date":"2026-12-26","kcal":[645,2300],"prot":[39,150],"carb":[105,250],"fat":[11,75],"water":[1200,2000],"steps":[6000,8000],"sleep":{"h":6.5,"goal":8},"week":{"done":2,"goal":4,"days":[0,0,1,0,1,0,0],"today":5},"streak":7,"weight":{"kg":70.4,"d":-0.6},"body":{"date":"2026-12-24","fat":18.2,"muscle":33.1}}}"""
