package app.ledger.fitness.watch

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationText
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.CountDownTimeReference
import androidx.wear.watchface.complications.data.TimeDifferenceComplicationText
import androidx.wear.watchface.complications.data.TimeDifferenceStyle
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
import app.ledger.fitness.mins
import app.ledger.fitness.one
import app.ledger.fitness.whole
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.abs

val COMPS = listOf(WaterComp::class.java, StepsComp::class.java, FoodComp::class.java, ProteinComp::class.java, SleepComp::class.java, NextComp::class.java, WeekComp::class.java, StreakComp::class.java, WeightComp::class.java, FatComp::class.java, NowComp::class.java, ReadyComp::class.java, MealComp::class.java, ShopComp::class.java, BudgetComp::class.java, PlanComp::class.java, CafComp::class.java, HeatComp::class.java, AddComp::class.java)

/** What a watch face shows. `short` is seven letters at most. */
class Said(val icon: Int, val name: String, val short: String?, val long: String, val goal: Goal? = null)
fun said(kind: String, g: Glimpse, mins: Int = 0): Said {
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
        "now" -> g.live?.let { Said(R.drawable.ic_train, "Workout now", if (it.over) "Next" else if (it.of > 0) "${it.set}/${it.of}" else "Set ${it.set}", if (it.done) "All sets done" else if (it.over) "Next: ${it.next}" else listOf(it.ex, it.place.lowercase(), it.what).filter { x -> x.isNotEmpty() }.joinToString(", "), ranged(Goal(it.set - 1.0, it.of.toDouble()))) } ?: said("next", g).let { Said(it.icon, it.name, it.short, it.long) }
        "ready" -> Said(R.drawable.ic_ready, "Recovery", g.ready?.word?.let { w -> if (w.length <= 7) w else w.substringBefore(' ').take(7) }, g.ready?.word ?: if (g.empty) none else "Sleep and heart rate fill this in")
        "meal" -> Said(R.drawable.ic_meal, "Next meal", g.meal?.let { m -> if (m.done) "Eaten" else m.mins?.let { "$it min" }?.takeIf { it.length <= 7 } ?: m.slot.take(7) }, g.meal?.let { if (it.done) "All eaten for today" else "${it.slot}: ${it.name}".removePrefix(": ") } ?: if (g.empty) none else "Nothing planned to eat today")
        "shop" -> Said(R.drawable.ic_shop, "Shopping", g.shop?.left?.toString(), g.shop?.let { if (it.left == 0) "Everything is in the basket" else if (it.left == 1) "1 thing to get" else "${it.left} things to get" } ?: if (g.empty) none else "Nothing on the list yet", ranged(g.shop?.let { Goal(it.got.toDouble(), it.n.toDouble()) }))
        "budget" -> Said(R.drawable.ic_money, "Food budget", g.budget?.big?.let { if (it.length <= 7) it else it.substringBefore('.').take(7) }, g.budget?.let { "${it.big} ${it.rest}" } ?: if (g.empty) none else "No budget set", ranged(g.budget?.let { Goal(it.spent, it.goal) }))
        "plan" -> Said(R.drawable.ic_plan, "Plan", g.plan?.let { if (it.weeks > 0) "${it.week}/${it.weeks}" else "Wk ${it.week}" }, g.plan?.let { "${it.name}, ${it.at.lowercase()}" } ?: if (g.empty) none else "No plan yet", ranged(g.plan?.let { Goal(it.done.toDouble(), it.total.toDouble()) }))
        "caf" -> g.caf?.on(mins.toDouble()).let { x -> Said(R.drawable.ic_caf, "Caffeine", x?.let { "${it.level.whole()} mg" }, x?.let { "${it.level.whole()} mg now, ${it.left.whole()} at ${it.bedtime}" } ?: if (g.empty) none else "No drinks added yet", x?.let { Goal(it.level, 400.0) }) }
        "add" -> Said(R.drawable.ic_add, "Quick add", "Add", "Food, a drink or a workout")
        "heat" -> Said(R.drawable.ic_heat, "Sauna", mins((g.heat.secs / 60.0).roundToInt(), true), if (g.heat.n == 0) "None yet this week" else "${g.heat.n} this week, ${mins((g.heat.secs / 60.0).roundToInt())}")
        else -> Said(R.drawable.ic_body, "Body fat", g.body?.fat?.let { "${it.one()}%" }, g.body?.fat?.let { "${it.one()}% body fat" } ?: none)
    }
}

abstract class Comp(private val kind: String) : SuspendingTimelineComplicationDataSourceService() {
    /** Today's figures until midnight, and what will be true after it, so nothing has to wake up to change them. */
    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationDataTimeline? {
        val today = LocalDate.now(); val now = data(request.complicationType, Hold.glimpse(this, today)) ?: return null; val then = data(request.complicationType, Hold.glimpse(this, today.plusDays(1))) ?: return null
        // A rest counts itself down, and the set takes its place when it ends.
        if (kind == "now") { val g = Hold.glimpse(this, today); val end = g.live?.takeIf { !it.over && it.sent == 0 }?.rest ?: 0; if (end > System.currentTimeMillis()) return ComplicationDataTimeline(now, listOf(TimelineEntry(TimeInterval(Instant.now().minusSeconds(60), Instant.ofEpochMilli(end)), data(request.complicationType, g, end) ?: now))) else if (g.live != null) return ComplicationDataTimeline(now, emptyList()) }
        // A sauna counts itself down, one part after another.
        if (kind == "heat") Going.get(this)?.let { b -> val g = Hold.glimpse(this, today); val at = System.currentTimeMillis(); return ComplicationDataTimeline(now, b.parts.filter { it.to > at }.take(12).map { x -> TimelineEntry(TimeInterval(Instant.ofEpochMilli(if (x.from <= at) at - 60_000 else x.from), Instant.ofEpochMilli(x.to)), data(request.complicationType, g, x.to) ?: now) }) }
        // What is left falls by itself, so the next half a day is worked out now, a quarter of an hour at a time.
        if (kind == "caf") { val g = Hold.glimpse(this, today); if (g.caf != null) { val t = Instant.now(); return ComplicationDataTimeline(data(request.complicationType, g, mins = 720) ?: now, List(48) { i -> TimelineEntry(TimeInterval(t.plusSeconds(if (i == 0) -60 else i * 900L), t.plusSeconds((i + 1) * 900L)), data(request.complicationType, g, mins = i * 15) ?: now) }) } }
        return ComplicationDataTimeline(then, listOf(TimelineEntry(TimeInterval(Instant.now().minusSeconds(60), today.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant()), now)))
    }
    override fun getPreviewData(type: ComplicationType): ComplicationData? = data(type, Glimpse(SAMPLE, today = LocalDate.parse("2026-12-26")))

    fun data(type: ComplicationType, g: Glimpse, rest: Long = 0, mins: Int = 0): ComplicationData? {
        val s = said(kind, g, mins)
        fun t(x: String) = PlainComplicationText.Builder(x).build()
        val say = t("${s.name}: ${s.long}"); val icon = MonochromaticImage.Builder(Icon.createWithResource(this, s.icon)).build(); val short: ComplicationText = if (rest > 0) TimeDifferenceComplicationText.Builder(TimeDifferenceStyle.STOPWATCH, CountDownTimeReference(Instant.ofEpochMilli(rest))).setMinimumTimeUnit(java.util.concurrent.TimeUnit.SECONDS).build() else t(s.short ?: "--")
        val tap = PendingIntent.getActivity(this, kind.hashCode(), way(this, kind, g), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return when (type) {
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(short, say).setMonochromaticImage(icon).setTapAction(tap).build()
            ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(t(s.long), say).setTitle(t(s.name)).setMonochromaticImage(icon).setTapAction(tap).build()
            ComplicationType.RANGED_VALUE -> { val x = s.goal; val top = x?.goal?.toFloat() ?: 1f; RangedValueComplicationData.Builder((x?.v?.toFloat() ?: 0f).coerceIn(0f, top), 0f, top, say).setText(short).setMonochromaticImage(icon).setTapAction(tap).build() }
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
class NowComp : Comp("now")
class ReadyComp : Comp("ready")
class MealComp : Comp("meal")
class ShopComp : Comp("shop")
class BudgetComp : Comp("budget")
class PlanComp : Comp("plan")
class CafComp : Comp("caf")
class HeatComp : Comp("heat")
class AddComp : Comp("add")

/** Shown when someone is choosing what to put on a watch face, never as their own. */
const val SAMPLE = """{"v":2,"accent":"#F4C02E","days":[{"date":"2026-12-26","top":"Today","big":"Lower body 1","sub":"9 exercises, about 50 minutes","kind":"train"}],"now":{"date":"2026-12-26","kcal":[645,2300],"prot":[39,150],"carb":[105,250],"fat":[11,75],"water":[1200,2000],"steps":[6000,8000],"sleep":{"h":6.5,"goal":8},"week":{"done":2,"goal":4,"days":[0,0,1,0,1,0,0],"today":5},"streak":7,"ready":{"word":"Good to go","line":""},"meals":[{"slotName":"Dinner","name":"Chilli","kcal":540,"mins":35}],"shop":{"n":18,"got":5,"items":[]},"budget":{"spent":42.5,"goal":80,"word":"£37.50 left","days":3},"plan":{"name":"Strong at home","week":3,"weeks":12,"done":7,"total":36},"caf":{"d":[[140,-900],[100,480],[75,840]],"half":5,"bed":1385},"live":{"title":"Full body A","ex":"Bench press","set":2,"of":4,"what":"60 kg for 8","next":"Row"},"weight":{"kg":70.4,"d":-0.6},"body":{"date":"2026-12-24","fat":18.2,"muscle":33.1}}}"""
