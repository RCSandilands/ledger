package app.ledger.fitness.watch

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Paint
import android.graphics.Typeface
import android.text.StaticLayout
import android.text.TextPaint
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.TimelineBuilders.TimelineEntry
import androidx.wear.protolayout.TypeBuilders
import androidx.wear.protolayout.expression.DynamicBuilders.DynamicInstant
import androidx.wear.protolayout.expression.DynamicBuilders.DynamicInt32
import androidx.wear.protolayout.expression.DynamicBuilders.DynamicString
import java.time.Instant
import java.time.LocalTime
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DeviceParametersBuilders.DeviceParameters
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.DimensionBuilders.wrap
import androidx.wear.protolayout.LayoutElementBuilders as L
import androidx.wear.protolayout.ModifiersBuilders as M
import androidx.wear.protolayout.ResourceBuilders as Pic
import androidx.wear.protolayout.TimelineBuilders.Timeline
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import app.ledger.fitness.Draw
import app.ledger.fitness.Glimpse
import app.ledger.fitness.Goal
import app.ledger.fitness.Look
import app.ledger.fitness.Taps
import app.ledger.fitness.hours
import app.ledger.fitness.letters
import app.ledger.fitness.litres
import app.ledger.fitness.mins
import app.ledger.fitness.moved
import app.ledger.fitness.named
import app.ledger.fitness.one
import app.ledger.fitness.untilMidnight
import app.ledger.fitness.whole
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.io.ByteArrayOutputStream
import kotlin.math.abs
import kotlin.math.min

private const val QUARTER = 900_000L
val TILES = listOf(RunTile::class.java, NowTile::class.java, ReadyTile::class.java, MealsTile::class.java, ShopTile::class.java, MonthTile::class.java, TodayTile::class.java, NextTile::class.java, WaterTile::class.java, FoodTile::class.java, SleepTile::class.java, CafTile::class.java, BodyTile::class.java, WeekTile::class.java, RestTile::class.java, HeatTile::class.java, AddTile::class.java)

abstract class LedgerTile(private val kind: String) : TileService() {
    override fun onTileRequest(r: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> {
        press(r.currentState.lastClickableId.split(':')); val g = Hold.glimpse(this); if (g.empty) Hold.catchUp(this); val face = Face(this, g, r.deviceConfiguration, Hold.late(this))
        // Asked for again just after midnight, when the day's totals start from nought, and otherwise only when something changes.
        return Futures.immediateFuture(TileBuilders.Tile.Builder().setResourcesVersion(if (kind == "caf") "${Hold.mark(this)}-${System.currentTimeMillis() / QUARTER}" else Hold.mark(this)).setFreshnessIntervalMillis(if (kind == "caf") min(QUARTER, untilMidnight()) else untilMidnight()).setTileTimeline(face.timeline(kind)).build())
    }
    private fun press(l: List<String>) {
        val made = l.getOrNull(1)?.toLongOrNull() ?: return; if (l[0] !in listOf("water", "shop", "set", "caf", "eat") || !Hold.once(this, made, twice = l[0] != "set")) return
        when (l[0]) { "water" -> l.getOrNull(2)?.toIntOrNull()?.takeIf { it != 0 && it in -2000..2000 }?.let { Hold.tap(this, Taps.water(it)) }; "set" -> Hold.tap(this, Taps.set())
            "caf" -> l.drop(2).joinToString(":").let { id -> Hold.glimpse(this).drinks.firstOrNull { it.id == id } }?.let { Quick.drink(this, it) }; "eat" -> l.drop(2).joinToString(":").let { id -> Hold.glimpse(this).foods.firstOrNull { it.id == id } }?.let { Quick.eat(this, it, 1.0, app.ledger.fitness.mealAt(LocalTime.now().hour)) }
            "shop" -> if (l.size > 3) Hold.tap(this, Taps.shop(l.drop(3).joinToString(":"), l[2] == "on")) }
    }
    override fun onTileResourcesRequest(r: RequestBuilders.ResourcesRequest): ListenableFuture<Pic.Resources> = Futures.immediateFuture(Face(this, Hold.glimpse(this), r.deviceConfiguration).apply { timeline(kind) }.pictures(r.version))
}
/** Buttons that start recording, so it needs nothing from the phone. */
class RunTile : LedgerTile("run")
class NowTile : LedgerTile("now")
class ReadyTile : LedgerTile("ready")
class MealsTile : LedgerTile("meals")
class ShopTile : LedgerTile("shop")
class MonthTile : LedgerTile("month")
class TodayTile : LedgerTile("today")
class NextTile : LedgerTile("next")
class WaterTile : LedgerTile("water")
class FoodTile : LedgerTile("food")
class SleepTile : LedgerTile("sleep")
/** Asked for again every quarter of an hour, as what is left falls by itself. */
class CafTile : LedgerTile("caf")
class BodyTile : LedgerTile("body")
class WeekTile : LedgerTile("week")
class RestTile : LedgerTile("rest")
/** The usual water, drink and food, one press each. */
class AddTile : LedgerTile("add")
/** Starts a sauna or a cold plunge, and counts it down. */
class HeatTile : LedgerTile("heat")

/** One tile, on black, for a round screen this many dp across. `late` is how many taps the phone has not had yet. */
class Face(private val c: Context, private val g: Glimpse, d: DeviceParameters, private val late: Int = 0, private val now: Long = System.currentTimeMillis()) {
    private val w = d.screenWidthDp.toFloat().coerceAtLeast(160f)
    private val fs = d.fontScale.takeIf { it > 0 } ?: 1f
    private val look = Look(false, g.accent)
    private val art = Draw(d.screenDensity.takeIf { it > 0 } ?: 2f)
    private val pics = LinkedHashMap<String, Bitmap>(); private val icons = LinkedHashMap<String, Int>()
    /** Bigger screens get bigger figures, and bigger words do not push them off the edge. */
    private val k = w / 225f / (1 + (fs - 1) * 0.8f)

    fun pictures(version: String): Pic.Resources = Pic.Resources.Builder().setVersion(version).apply {
        for ((n, b) in pics) { val o = ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.PNG, 100, o); addIdToImageMapping(n, Pic.ImageResource.Builder().setInlineResource(Pic.InlineImageResource.Builder().setData(o.toByteArray()).setWidthPx(b.width).setHeightPx(b.height).setFormat(Pic.IMAGE_FORMAT_UNDEFINED).build()).build()) }
        for ((n, i) in icons) addIdToImageMapping(n, Pic.ImageResource.Builder().setAndroidResourceByResId(Pic.AndroidImageResourceByResId.Builder().setResourceId(i).build()).build())
    }.build()

    private fun text(t: String, size: Float, colour: Int = look.ink, bold: Boolean = false, lines: Int = 1, left: Boolean = false) = L.Text.Builder().setText(t).setMaxLines(lines).setOverflow(L.TEXT_OVERFLOW_ELLIPSIZE).setMultilineAlignment(if (left) L.TEXT_ALIGN_START else L.TEXT_ALIGN_CENTER)
        .setFontStyle(L.FontStyle.Builder().setSize(sp(size * k)).setColor(argb(colour)).setWeight(if (bold) L.FONT_WEIGHT_BOLD else L.FONT_WEIGHT_NORMAL).build()).build()
    /** A little smaller where all of it would not fit across. */
    private fun fits(t: String, size: Float, room: Float, colour: Int = look.ink, bold: Boolean = true, lines: Int = 1, least: Float = 12f, left: Boolean = false): L.LayoutElement {
        fun over(s: Float): Boolean { val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = s * k * fs * 4; typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT }; return if (lines == 1) p.measureText(t) / 4 > room - 3 else StaticLayout.Builder.obtain(t, 0, t.length, p, ((room - 3) * 4).toInt()).build().lineCount > lines }
        var s = size; while (s > least && over(s)) s -= 0.5f; return text(t, s, colour, bold, lines, left)
    }
    /** Seconds that count down by themselves. */
    private fun left(end: Long, size: Float): L.LayoutElement {
        val d = DynamicInstant.platformTimeWithSecondsPrecision().durationUntil(DynamicInstant.withSecondsPrecision(Instant.ofEpochMilli(end))); val two = DynamicInt32.IntFormatter.Builder().setMinIntegerDigits(2).build(); val s = ((end - now + 999) / 1000).coerceAtLeast(0)
        val t = d.toIntMinutes().format().concat(DynamicString.constant(":")).concat(d.secondsPart.format(two))
        return L.Text.Builder().setText(TypeBuilders.StringProp.Builder("${s / 60}:${"%02d".format(s % 60)}").setDynamicValue(t).build()).setLayoutConstraintsForDynamicText(TypeBuilders.StringLayoutConstraint.Builder("00:00").build()).setMaxLines(1).setFontStyle(L.FontStyle.Builder().setSize(sp(size * k)).setColor(argb(look.ink)).setWeight(L.FONT_WEIGHT_BOLD).build()).build()
    }
    private fun pic(name: String, b: Bitmap, wide: Float, tall: Float, say: String = ""): L.LayoutElement { pics[name] = b; return L.Image.Builder().setResourceId(name).setWidth(dp(wide)).setHeight(dp(tall)).apply { if (say.isNotEmpty()) setModifiers(M.Modifiers.Builder().setSemantics(M.Semantics.Builder().setContentDescription(say).build()).build()) }.build() }
    private fun icon(id: Int, colour: Int, size: Float = 20f): L.LayoutElement { val n = "i$id"; icons[n] = id; return L.Image.Builder().setResourceId(n).setWidth(dp(size)).setHeight(dp(size)).setColorFilter(L.ColorFilter.Builder().setTint(argb(colour)).build()).build() }
    private fun gap(h: Float) = L.Spacer.Builder().setHeight(dp(h)).build()
    private fun side(x: Float) = L.Spacer.Builder().setWidth(dp(x)).build()
    private fun col(vararg l: L.LayoutElement?, wide: Float? = null) = L.Column.Builder().setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setWidth(if (wide == null) wrap() else dp(wide)).apply { l.filterNotNull().forEach { addContent(it) } }.build()
    private fun row(l: List<L.LayoutElement>) = L.Row.Builder().setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).apply { l.forEach { addContent(it) } }.build()
    private fun box(vararg l: L.LayoutElement) = L.Box.Builder().setWidth(expand()).setHeight(expand()).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).apply { l.forEach { addContent(it) } }.build()
    private fun open(i: android.content.Intent): ActionBuilders.Action = ActionBuilders.LaunchAction.Builder().setAndroidActivity(ActionBuilders.AndroidActivity.Builder().setPackageName(c.packageName).setClassName(i.component!!.className).apply { i.extras?.let { x -> for (k in x.keySet()) { x.getString(k)?.let { addKeyToExtraMapping(k, ActionBuilders.stringExtra(it)) }; x.getInt(k, 0).takeIf { it != 0 }?.let { addKeyToExtraMapping(k, ActionBuilders.intExtra(it)) } } } }.build()).build()
    private fun btn(t: String, id: String, act: ActionBuilders.Action, say: String, wide: Float, tall: Float, fill: Int, on: Int, size: Float = 15f) = L.Box.Builder().setWidth(dp(wide)).setHeight(dp(tall)).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER)
        .setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId(id).setOnClick(act).build()).setSemantics(M.Semantics.Builder().setContentDescription(say).setRole(M.SEMANTICS_ROLE_BUTTON).build()).build()).addContent(pic("p${wide.toInt()}x$fill", art.pill(wide, tall, fill), wide, tall)).addContent(text(t, size, on, true)).build()

    /** What is shown now and, where a rest is being counted, what takes its place when it ends. */
    fun timeline(kind: String): Timeline {
        val b = if (kind == "heat") Going.get(c) else null
        if (b != null) return Timeline.Builder().apply { for (x in b.parts.filter { it.to > now }.take(8)) addTimelineEntry(TimelineEntry.Builder().setLayout(L.Layout.fromLayoutElement(whole("heat", heat(x)))).setValidity(TimelineBuilders.TimeInterval.Builder().setStartMillis(if (x.from <= now) 0 else x.from).setEndMillis(x.to).build()).build()); addTimelineEntry(TimelineEntry.fromLayoutElement(draw(kind))) }.build()
        val end = g.live?.takeIf { !it.over && it.sent == 0 && kind == "now" }?.rest ?: 0; val after = TimelineEntry.fromLayoutElement(draw(kind)); if (end <= now) return Timeline.Builder().addTimelineEntry(after).build()
        val first = TimelineEntry.Builder().setLayout(L.Layout.fromLayoutElement(draw(kind, true))).setValidity(TimelineBuilders.TimeInterval.Builder().setStartMillis(0).setEndMillis(end).build()).build()
        return Timeline.Builder().addTimelineEntry(first).addTimelineEntry(after).build()
    }
    fun draw(kind: String, resting: Boolean = false): L.LayoutElement {
        val inside = when (kind) { "rest" -> rest(); "run" -> run(); "heat" -> heat(null); else -> if (g.empty) quiet(R.drawable.ic_rings, "Ledger", NONE) else when (kind) { "now" -> live(resting); "ready" -> ready(); "meals" -> meals(); "shop" -> shop(); "month" -> month(); "today" -> today(); "next" -> next(); "water" -> water(); "food" -> food(); "sleep" -> sleep(); "caf" -> caf(); "body" -> body(); "add" -> add(); else -> week() } }
        return whole(kind, inside)
    }
    private fun whole(kind: String, inside: L.LayoutElement): L.LayoutElement = L.Box.Builder().setWidth(expand()).setHeight(expand()).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId("open").setOnClick(open(way(c, kind, g))).build()).build()).addContent(inside).build()
    private val load: ActionBuilders.Action get() = ActionBuilders.LoadAction.Builder().build()
    /** Said in place of the usual small print while the phone is out of reach. */
    private fun note(usual: String) = if (late > 0) "Kept for your phone" else usual
    /** A small round button with a picture on it. */
    private fun spot(i: Int, id: String, say: String, s: Float) = L.Box.Builder().setWidth(dp(s)).setHeight(dp(s)).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId(id).setOnClick(load).build()).setSemantics(M.Semantics.Builder().setContentDescription(say).setRole(M.SEMANTICS_ROLE_BUTTON).build()).build())
        .addContent(pic("spot", art.pill(s, s, look.raised), s, s)).addContent(icon(i, look.ink, s * 0.45f)).build()

    private fun live(resting: Boolean): L.LayoutElement {
        val x = g.live ?: return next(); val wide = w * 0.74f; val part = Goal((x.set - 1).toDouble(), x.of.toDouble()).part
        if (x.over) return box(ring(look.accent, 1f, ""), col(icon(R.drawable.ic_done, look.accent, 26f * k), gap(5f), fits(if (x.done) "All sets done" else x.ex, 21f, wide, lines = 2), gap(4f), text(if (x.done) "Finish it on your phone" else if (x.next.isEmpty()) "That is every set" else "Next: ${x.next}", 15f, look.mut, false, 2), if (x.sent > 0) gap(6f) else null, if (x.sent > 0) text(if (late > 0) "Kept for your phone" else "Telling your phone", 13f, look.mut) else null, wide = wide))
        if (resting) return box(ring(look.accent, part, ""), col(text("Rest", 15f, look.accent, true), left(x.rest, 48f), gap(2f), fits(x.ex, 17f, wide), gap(2f), fits(listOf(x.place, x.what).filter { it.isNotEmpty() }.joinToString(", "), 14f, wide, look.mut, false, 2), wide = wide))
        return box(ring(look.accent, part, x.place), col(text(x.place, 14f, look.accent, true), gap(2f), fits(x.ex, 21f, wide, lines = 2, least = 15f), if (x.what.isEmpty()) null else gap(2f), if (x.what.isEmpty()) null else fits(x.what, 16f, wide, look.ink, false), gap(8f * k), btn("Set done", "set:$now", load, "Mark ${x.place} done", w * 0.56f, 50f, look.fill, look.onFill, 17f), if (late > 0) gap(4f) else null, if (late > 0) fits("Kept for your phone", 12f, w * 0.44f, look.mut, false, least = 9f) else null, wide = wide))
    }
    private fun ready(): L.LayoutElement {
        val x = g.ready ?: return quiet(R.drawable.ic_ready, "Recovery", "Sleep and heart rate on your phone fill this in"); val wide = w * 0.8f
        return col(icon(R.drawable.ic_ready, Glimpse.GREEN, 28f * k), gap(6f), fits(x.word, 28f, wide), if (x.line.isEmpty()) null else gap(5f), if (x.line.isEmpty()) null else text(x.line, 15f, look.mut, false, 3), g.sleep?.let { gap(9f * k) }, g.sleep?.let { row(listOf(icon(R.drawable.ic_sleep, Glimpse.VIOLET, 15f), side(5f), text(hours(it.h), 16f, look.ink, true))) }, wide = wide)
    }
    private fun meals(): L.LayoutElement {
        val m = g.meal ?: return quiet(R.drawable.ic_meal, "Meals", "Nothing planned to eat today"); val then = g.meals.dropWhile { it !== m }.drop(1).firstOrNull { !it.done }; val wide = w * 0.76f
        return col(icon(if (m.done) R.drawable.ic_done else R.drawable.ic_meal, look.accent, 24f * k), gap(5f), text(if (m.done) "All eaten" else m.slot.ifEmpty { "Next meal" }, 15f, look.accent, true), gap(3f), fits(m.name, 22f, wide, lines = 2, least = 15f), if (m.about.isEmpty()) null else gap(4f), if (m.about.isEmpty()) null else text(m.about, 15f, look.mut), then?.let { gap(9f * k) }, then?.let { fits("${it.slot}: ${it.name}".removePrefix(": "), 13f, w * 0.68f, look.mut, false, least = 11f) }, wide = wide)
    }
    private fun shop(): L.LayoutElement {
        val s = g.shop ?: return quiet(R.drawable.ic_shop, "Shopping", "Nothing on the list yet"); if (s.left == 0) return quiet(R.drawable.ic_done, "Shopping", "Everything is in the basket"); val wide = w * 0.78f; val tall = min(48f, (w - 74) / 3)
        return col(row(listOf(icon(R.drawable.ic_shop, look.accent, 17f), side(6f), text("${s.left} to get", 15f, look.ink, true))), gap(3f), *s.items.take(3).mapIndexed { i, x ->
            L.Box.Builder().setWidth(dp(if (i == 2) wide * 0.86f else wide)).setHeight(dp(tall)).setHorizontalAlignment(L.HORIZONTAL_ALIGN_START).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId("shop:$now:${if (x.got) "off" else "on"}:${x.k}").setOnClick(load).build()).setSemantics(M.Semantics.Builder().setContentDescription("${x.name}, ${if (x.got) "got" else "to get"}").setRole(M.SEMANTICS_ROLE_CHECKBOX).build()).build())
                .addContent(row(listOf(pic("box${x.got}", art.box(24f, x.got, Glimpse.GREEN, 0xFFFFFFFF.toInt(), look.mut), 24f, 24f), side(8f), fits(x.name, 16f, (if (i == 2) wide * 0.86f else wide) - 34, if (x.got) look.mut else look.ink, false, 2, left = true)))).build() }.toTypedArray(), if (late > 0) text("Kept for your phone", 12f, look.mut) else gap(8f))
    }
    private fun month(): L.LayoutElement {
        val m = g.month ?: return quiet(R.drawable.ic_week, "Month", "Log a workout and it shows here"); val wide = w * 0.66f; val tall = w * 0.47f
        return col(text(m.title, 15f, look.accent, true), gap(4f), pic("month", art.month(wide, tall, m, Glimpse.GOLD, look, 0.95f, true), wide, tall, "${m.title}, ${m.said}"), gap(2f), text(m.said, 16f, look.ink, true), g.plan?.let { gap(2f) }, g.plan?.let { text(it.at, 13f, look.mut) })
    }
    private fun caf(): L.LayoutElement {
        val x = g.caf ?: return quiet(R.drawable.ic_caf, "Caffeine", "Add a drink in Ledger to see how long it stays"); val wide = w * 0.74f; val tall = w * 0.24f; val bed = "${x.left.whole()} mg left at ${x.bedtime}"
        return col(icon(R.drawable.ic_caf, Glimpse.ORANGE, 22f * k), gap(2f), text(x.level.whole(), 38f, look.ink, true), text("mg in you now", 14f, look.mut), gap(5f), pic("fade", art.fade(wide, tall, x, Glimpse.ORANGE, Glimpse.VIOLET, look), wide, tall, "${x.level.whole()} milligrams now, $bed"), gap(6f), fits(bed, 15f, w * 0.66f, look.ink, true, least = 11f), wide = wide)
    }
    private fun quiet(i: Int, name: String, what: String) = col(icon(i, look.mut), gap(6f), text(name, 14f, look.mut), gap(4f), text(what, 16f, look.ink, false, 4), wide = w * 0.76f)
    private fun ring(c: Int, part: Float, say: String) = pic("ring", art.ring(w - 6, 9f, c, look.track, part), w - 6, w - 6, say)

    private fun today(): L.LayoutElement {
        val l = g.rings; val size = w - 6; val wide = 7.5f * w / 225f; val d = g.day; val in5 = size - 2 * (5 * wide + 4 * 2.2f); val name = d?.big ?: "Open Ledger on your phone"
        return box(pic("rings", art.rings(size, l.map { it.colour to it.part }, wide, 2.2f), size, size, l.joinToString { "${it.name} ${it.text}" }), col(text(if (d?.kind == "done") "Done today" else "Today", 13f, look.accent), gap(3f), text(name, if (name.length > 16) 15f else if (name.length > 11) 16.5f else 18f, look.ink, true, 3), gap(3f), text("${l.count { it.met }} of 5 goals", 13f, look.mut), wide = in5 * 0.9f))
    }
    private fun next(): L.LayoutElement {
        val d = g.next ?: return quiet(R.drawable.ic_train, "Next workout", if (g.day != null) "Nothing else is planned yet" else "Open Ledger on your phone to set this up")
        val after = g.days.firstOrNull { it.date > d.date && it.session }; val wide = w * 0.78f
        return col(L.Box.Builder().setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).addContent(pic("disc", art.disc(42f * k, look.accent), 42f * k, 42f * k)).addContent(icon(if (d.kind == "run") R.drawable.ic_run else R.drawable.ic_train, look.accent, 24f * k)).build(), gap(5f), text(named(d.date, g.today), 15f, look.accent, true), gap(2f), fits(d.big, 25f, wide, lines = 2, least = 16f), gap(4f), text(d.sub.ifEmpty { "Ready when you are" }, 14f, look.mut, false, 2), if (after != null) gap(7f * k) else null, after?.let { fits("${named(it.date, g.today)}: ${it.big}", 13f, w * 0.66f, look.mut, false, least = 11f) }, wide = wide)
    }
    private fun water(): L.LayoutElement {
        val x = g.water ?: Goal(0.0, 0.0); val of = if (x.goal > 0) "of ${x.goal.whole()} ml" else "ml today"
        val s = min(50f, w * 0.23f); val off = min(g.glass.toDouble(), x.v).toInt(); val add = btn("+ ${if (g.glass >= 1000) "${litres(g.glass.toDouble())} l" else "${g.glass}${if (off > 0) "" else " ml"}"}", "water:$now:${g.glass}", load, "Add ${g.glass} millilitres of water", if (off > 0) w * 0.4f else w * 0.52f, s, look.fill, look.onFill, 17f)
        return box(ring(Glimpse.BLUE, x.part, "Water, ${x.v.whole()} $of"), col(icon(R.drawable.ic_water, Glimpse.BLUE, 22f * k), gap(1f), text(x.v.whole(), 40f, look.ink, true), text(note(if (x.met) "Goal reached" else of), 14f, look.mut), gap(9f * k), if (off > 0) row(listOf(spot(R.drawable.ic_undo, "water:$now:-$off", "Take $off millilitres off", s), side(7f), add)) else add))
    }
    /** What is most likely wanted at this time of day. The words under the name change as it is pressed, so it can be seen to have worked. */
    private fun add(): L.LayoutElement {
        val meal = app.ledger.fitness.mealAt(Instant.ofEpochMilli(now).atZone(java.time.ZoneId.systemDefault()).hour); val b = g.bites(meal).firstOrNull(); val q = g.drinks.firstOrNull(); val wide = w * .76f; val tall = min(42f, w * .185f)
        fun one(i: Int, c: Int, name: String, what: String, id: String, say: String) = L.Box.Builder().setWidth(dp(wide)).setHeight(dp(tall)).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId(id).setOnClick(load).build()).setSemantics(M.Semantics.Builder().setContentDescription(say).setRole(M.SEMANTICS_ROLE_BUTTON).build()).build())
            .addContent(pic("long", art.pill(wide, tall, look.raised), wide, tall)).addContent(row(listOf(icon(i, c, 18f), side(8f), col(fits(name, 14f, wide - 62f, look.ink, true, least = 11f, left = true), text(what, 11.5f, look.mut), wide = wide - 60f)))).build()
        val said = listOfNotNull(g.water?.let { "${litres(it.v)} l" }, g.kcal?.let { "${it.v.whole()} kcal" } ?: g.prot?.let { "${it.v.whole()} g protein" }).joinToString(", ").ifEmpty { "Nothing yet today" }
        return col(text("Add", 15f, look.accent, true), gap(1f), fits(note(said), 13f, w * .56f, look.mut, false), gap(5f * k), one(R.drawable.ic_water, Glimpse.BLUE, "${g.glass} ml water", "One glass", "water:$now:${g.glass}", "Add ${g.glass} millilitres of water"), gap(5f), q?.let { one(R.drawable.ic_caf, Glimpse.ORANGE, it.name, "${it.mg} mg", "caf:$now:${it.id}", "Add ${it.name.lowercase()}") }, if (q != null) gap(5f) else null,
            b?.let { one(R.drawable.ic_meal, Glimpse.GOLD, it.name, it.said(1.0, g.kcal != null).orEmpty(), "eat:$now:${it.id}", "Add ${it.name}") }, gap(5f), text("More", 13f, look.accent, true))
    }
    private fun food(): L.LayoutElement {
        val off = g.kcal == null; val x = g.kcal ?: g.prot ?: return quiet(R.drawable.ic_kcal, "Food left", "Nothing logged yet"); val tint = if (off) Glimpse.ORANGE else Glimpse.GOLD; val n = if (x.goal > 0 && !off) abs(x.left) else x.v
        fun line(name: String, y: Goal?, c: Int, id: String) = y?.let { col(text(name, 12f, look.mut), gap(1f), text("${it.v.whole()} g", 15f, look.ink, true), gap(4f), pic(id, art.bar(w * 0.16f, 4f, c, look.track, it.part), w * 0.16f, 4f), wide = w * 0.225f) }
        return box(ring(tint, x.part, if (x.goal > 0) "${x.v.whole()} of ${x.goal.whole()} ${if (off) "g protein" else "kcal"}" else ""), col(icon(R.drawable.ic_kcal, tint, 24f * k), gap(2f), text(n.whole(), 42f, look.ink, true), text(if (off) (if (x.goal > 0) "of ${x.goal.whole()} g protein" else "g protein") else if (x.goal <= 0) "kcal today" else if (x.left < 0) "kcal over" else "kcal left", 14f, look.mut), gap(11f * k), row(listOfNotNull(if (off) null else line("Protein", g.prot, Glimpse.ORANGE, "b1"), line("Carbs", g.carb, Glimpse.BLUE, "b2"), line("Fat", g.fat, Glimpse.GREEN, "b3")))))
    }
    private fun sleep(): L.LayoutElement {
        val s = g.sleep ?: return quiet(R.drawable.ic_sleep, "Sleep", "No sleep for last night yet"); val l = listOf(Triple("Deep", Glimpse.VIOLET, s.deep), Triple("REM", Glimpse.BLUE, s.rem), Triple("Light", Glimpse.GREEN, s.light), Triple("Awake", Glimpse.ORANGE, s.awake)).filter { it.third > 0 }; val wide = w * 0.74f; val each = w * 0.84f / l.size.coerceAtLeast(1)
        return col(icon(R.drawable.ic_sleep, Glimpse.VIOLET, 22f * k), gap(4f), fits(hours(s.h), 32f, w * 0.72f), gap(2f), text(listOfNotNull(if (s.goal > 0) "of ${hours(s.goal)}" else null, s.score?.let { "score $it" }).joinToString(", ").ifEmpty { "last night" }, 14f, look.mut), gap(12f * k),
            if (s.staged) pic("strip", art.strip(wide, 14f, l.map { it.second to it.third }, look.track), wide, 14f, "Stages of sleep") else pic("strip", art.bar(wide, 10f, Glimpse.VIOLET, look.track, Goal(s.h, s.goal).part), wide, 10f),
            if (s.staged) gap(8f * k) else null, if (s.staged) row(l.mapIndexed { i, (n, c, m) -> col(row(listOf(pic("d$i", art.pill(6f, 6f, c), 6f, 6f), side(3f), text(n, 10.5f, look.mut))), gap(1f), text(mins(m, true), 13f, look.ink, true), wide = each) }) else null, if (s.from.isNotEmpty() && s.to.isNotEmpty()) gap(8f * k) else null, if (s.from.isNotEmpty() && s.to.isNotEmpty()) text("${s.from} to ${s.to}", 13f, look.mut) else null)
    }
    private fun body(): L.LayoutElement {
        val b = g.body; val kg = g.kg; if (kg == null && b == null) return quiet(R.drawable.ic_weight, "Body", "Nothing logged yet"); val pts = g.weight?.pts.orEmpty(); val wide = w * 0.62f
        val parts = listOfNotNull(b?.fat?.let { "Body fat" to "${it.one()}%" }, b?.muscle?.let { "Muscle" to "${it.one()} kg" })
        return col(icon(R.drawable.ic_weight, look.accent, 22f * k), gap(3f), if (kg != null) text("${kg.one()} kg", 34f, look.ink, true) else null, g.weight?.d?.let { text(moved(it), 14f, look.mut) }, if (pts.size > 1) gap(6f * k) else null, if (pts.size > 1) pic("line", art.line(wide, 38f * k, pts, look.accent, 1.0), wide, 38f * k, "Weight trend, ${moved(g.weight?.d)}") else null,
            if (parts.isNotEmpty()) gap(8f * k) else null, if (parts.isNotEmpty()) row(parts.map { (n, t) -> col(text(n, 13f, look.mut), gap(1f), text(t, 17f, look.ink, true), wide = w * 0.35f) }) else null)
    }
    private fun week(): L.LayoutElement {
        val x = g.week ?: return quiet(R.drawable.ic_week, "This week", "Nothing logged yet"); val each = w * 0.77f / 7; val size = min(each - 4, 24f); val n = letters(x, g.today)
        return box(ring(Glimpse.GOLD, Goal(x.done.toDouble(), x.goal.toDouble()).part, ""), col(icon(R.drawable.ic_week, look.accent, 22f * k), gap(3f), text(if (x.goal > 0) "${x.done} of ${x.goal}" else "${x.done}", 34f, look.ink, true), text(if (x.goal <= 0 && x.done == 1) "session this week" else "sessions this week", 14f, look.mut), gap(14f * k),
            row(List(7) { i -> col(text(n[i], 12f, if (i == x.today) look.ink else look.mut), gap(4f), pic("t$i", art.tick(size, x.days[i], Glimpse.GOLD, 0xFF14160F.toInt(), look.track, if (i == x.today) look.accent else null), size, size), wide = each) }), g.streak?.let { gap(12f * k) }, g.streak?.let { text(if (it == 1) "1 week in a row" else "$it weeks in a row", 14f, look.mut) }))
    }
    private fun rest(): L.LayoutElement {
        val s = min(56f, w * 0.245f); fun b(n: Int) = btn("$n", "rest-$n", open(way(c, "rest", g).putExtra("rest", n)), "Rest for $n seconds", s, s, look.raised, look.ink, 19f)
        return col(icon(R.drawable.ic_rest, look.accent, 24f * k), gap(5f), text("Rest timer", 19f, look.ink, true), gap(12f * k), row(listOf(b(60), side(8f), b(90), side(8f), b(120))), gap(12f * k), text("Seconds, then a buzz", 14f, look.mut, false, 2), wide = w * 0.86f)
    }
    /** Which part of a sauna is on now, with the time left in it, or how to begin one. */
    fun heat(x: Bout.Part?): L.LayoutElement {
        val b = Going.get(c)
        if (x != null && b != null) { val h = b.heat; return box(pic("heat${x.on}", art.ring(w - 6, 8f, if (x.on) h?.colour ?: look.accent else look.mut, look.track, 1f), w - 6, w - 6), col(text(if (x.on) h?.title ?: "Work" else "Break", 17f, if (x.on) h?.colour ?: look.accent else look.ink, true), gap(2f), left(x.to, 46f), gap(2f), text(if (b.rounds > 1) "Round ${x.i} of ${b.rounds}" else "Press to open", 14f, look.mut), wide = w * .8f)) }
        val k = Heat.of(g.heat.kind) ?: Heat.SAUNA; val n = g.heat.n; val s = way(c, "heat", g)
        return col(icon(k.icon, k.colour, 26f * this.k), gap(4f), text(k.title, 21f, look.ink, true), gap(2f), text(if (n > 0) "$n this week, ${mins((g.heat.secs / 60).coerceAtLeast(1))}" else "None yet this week", 14f, look.mut), gap(11f * this.k), btn("Start", "heat-go", open(android.content.Intent(s).putExtra("k", k.id)), "Set up a ${k.title.lowercase()}", w * .5f, 46f, look.fill, look.onFill, 17f), gap(6f * this.k), btn("Others", "heat-all", open(s), "Other kinds of sauna and cold", w * .4f, 38f, look.raised, look.ink, 14f), wide = w * .86f)
    }
    private fun go(id: String, plan: Boolean = false): ActionBuilders.Action = ActionBuilders.LaunchAction.Builder().setAndroidActivity(ActionBuilders.AndroidActivity.Builder().setPackageName(c.packageName).setClassName(RunPage::class.java.name).apply { if (id.isNotEmpty()) addKeyToExtraMapping("sort", ActionBuilders.stringExtra(id)); if (plan) addKeyToExtraMapping("plan", ActionBuilders.booleanExtra(true)) }.build()).build()
    private fun run(): L.LayoutElement {
        val s = min(54f, w * 0.238f); fun b(i: Int, id: String, name: String) = L.Box.Builder().setWidth(dp(s)).setHeight(dp(s)).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER)
            .setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId("go-$id").setOnClick(go(id)).build()).setSemantics(M.Semantics.Builder().setContentDescription("Record a $name").setRole(M.SEMANTICS_ROLE_BUTTON).build()).build()).addContent(pic("go", art.pill(s, s, look.raised), s, s)).addContent(icon(i, look.accent, s * 0.48f)).build()
        val x = Coached.today(c, g); return col(text("Record", 19f, look.ink, true), gap(9f * k), row(listOf(b(R.drawable.ic_run, "run", "run"), side(8f), b(R.drawable.ic_ride, "bike", "ride"), side(8f), b(R.drawable.ic_steps, "walk", "walk"))), gap(9f * k),
            if (x != null) btn("Today’s session", "go-plan", go(x.optString("sort", "run"), true), "Start today’s planned session", w * 0.66f, 44f, look.fill, look.onFill) else btn("More", "go-more", go(""), "More to record", w * 0.42f, 44f, look.fill, look.onFill), wide = w * 0.86f)
    }
    companion object { const val NONE = "Open Ledger on your phone once and this fills in." }
}
