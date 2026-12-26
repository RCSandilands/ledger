package app.ledger.fitness.watch

import android.content.Context
import android.graphics.Bitmap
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

val TILES = listOf(TodayTile::class.java, NextTile::class.java, WaterTile::class.java, FoodTile::class.java, SleepTile::class.java, BodyTile::class.java, WeekTile::class.java, RestTile::class.java)

abstract class LedgerTile(private val kind: String) : TileService() {
    override fun onTileRequest(r: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> {
        val press = r.currentState.lastClickableId; if (press.startsWith("water-") && Hold.once(this, press.split("-")[1].toLongOrNull() ?: 0)) Hold.tap(this, Taps.water(press.substringAfterLast("-").toIntOrNull()?.takeIf { it in 50..2000 } ?: 250))
        val g = Hold.glimpse(this); if (g.empty) Hold.catchUp(this)
        val face = Face(this, g, r.deviceConfiguration)
        // Asked for again just after midnight, when the day's totals start from nought, and otherwise only when something changes.
        return Futures.immediateFuture(TileBuilders.Tile.Builder().setResourcesVersion(Hold.mark(this)).setFreshnessIntervalMillis(untilMidnight()).setTileTimeline(Timeline.fromLayoutElement(face.draw(kind))).build())
    }
    override fun onTileResourcesRequest(r: RequestBuilders.ResourcesRequest): ListenableFuture<Pic.Resources> = Futures.immediateFuture(Face(this, Hold.glimpse(this), r.deviceConfiguration).apply { draw(kind) }.pictures(r.version))
}
class TodayTile : LedgerTile("today")
class NextTile : LedgerTile("next")
class WaterTile : LedgerTile("water")
class FoodTile : LedgerTile("food")
class SleepTile : LedgerTile("sleep")
class BodyTile : LedgerTile("body")
class WeekTile : LedgerTile("week")
class RestTile : LedgerTile("rest")

/** One tile, on black, for a round screen this many dp across. */
class Face(private val c: Context, private val g: Glimpse, d: DeviceParameters) {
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

    private fun text(t: String, size: Float, colour: Int = look.ink, bold: Boolean = false, lines: Int = 1) = L.Text.Builder().setText(t).setMaxLines(lines).setOverflow(L.TEXT_OVERFLOW_ELLIPSIZE).setMultilineAlignment(L.TEXT_ALIGN_CENTER)
        .setFontStyle(L.FontStyle.Builder().setSize(sp(size * k)).setColor(argb(colour)).setWeight(if (bold) L.FONT_WEIGHT_BOLD else L.FONT_WEIGHT_NORMAL).build()).build()
    private fun pic(name: String, b: Bitmap, wide: Float, tall: Float, say: String = ""): L.LayoutElement { pics[name] = b; return L.Image.Builder().setResourceId(name).setWidth(dp(wide)).setHeight(dp(tall)).apply { if (say.isNotEmpty()) setModifiers(M.Modifiers.Builder().setSemantics(M.Semantics.Builder().setContentDescription(say).build()).build()) }.build() }
    private fun icon(id: Int, colour: Int, size: Float = 20f): L.LayoutElement { val n = "i$id"; icons[n] = id; return L.Image.Builder().setResourceId(n).setWidth(dp(size)).setHeight(dp(size)).setColorFilter(L.ColorFilter.Builder().setTint(argb(colour)).build()).build() }
    private fun gap(h: Float) = L.Spacer.Builder().setHeight(dp(h)).build()
    private fun side(x: Float) = L.Spacer.Builder().setWidth(dp(x)).build()
    private fun col(vararg l: L.LayoutElement?, wide: Float? = null) = L.Column.Builder().setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setWidth(if (wide == null) wrap() else dp(wide)).apply { l.filterNotNull().forEach { addContent(it) } }.build()
    private fun row(l: List<L.LayoutElement>) = L.Row.Builder().setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).apply { l.forEach { addContent(it) } }.build()
    private fun box(vararg l: L.LayoutElement) = L.Box.Builder().setWidth(expand()).setHeight(expand()).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).apply { l.forEach { addContent(it) } }.build()
    private fun open(rest: Int = 0): ActionBuilders.Action = ActionBuilders.LaunchAction.Builder().setAndroidActivity(ActionBuilders.AndroidActivity.Builder().setPackageName(c.packageName).setClassName(MainActivity::class.java.name).apply { if (rest > 0) addKeyToExtraMapping("rest", ActionBuilders.intExtra(rest)) }.build()).build()
    private fun btn(t: String, id: String, act: ActionBuilders.Action, say: String, wide: Float, tall: Float, fill: Int, on: Int, size: Float = 15f) = L.Box.Builder().setWidth(dp(wide)).setHeight(dp(tall)).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER)
        .setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId(id).setOnClick(act).build()).setSemantics(M.Semantics.Builder().setContentDescription(say).setRole(M.SEMANTICS_ROLE_BUTTON).build()).build()).addContent(pic("p${wide.toInt()}", art.pill(wide, tall, fill), wide, tall)).addContent(text(t, size, on, true)).build()

    fun draw(kind: String): L.LayoutElement {
        val inside = when (kind) { "rest" -> rest(); else -> if (g.empty) quiet(R.drawable.ic_rings, "Ledger", NONE) else when (kind) { "today" -> today(); "next" -> next(); "water" -> water(); "food" -> food(); "sleep" -> sleep(); "body" -> body(); else -> week() } }
        return L.Box.Builder().setWidth(expand()).setHeight(expand()).setHorizontalAlignment(L.HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(L.VERTICAL_ALIGN_CENTER).setModifiers(M.Modifiers.Builder().setClickable(M.Clickable.Builder().setId("open").setOnClick(open()).build()).build()).addContent(inside).build()
    }
    private fun quiet(i: Int, name: String, what: String) = col(icon(i, look.mut), gap(6f), text(name, 14f, look.mut), gap(4f), text(what, 16f, look.ink, false, 4), wide = w * 0.76f)
    private fun ring(c: Int, part: Float, say: String) = pic("ring", art.ring(w - 6, 9f, c, look.track, part), w - 6, w - 6, say)

    private fun today(): L.LayoutElement {
        val l = g.rings; val size = w - 6; val wide = 7.5f * w / 225f; val d = g.day; val in5 = size - 2 * (5 * wide + 4 * 2.2f); val name = d?.big ?: "Open Ledger on your phone"
        return box(pic("rings", art.rings(size, l.map { it.colour to it.part }, wide, 2.2f), size, size, l.joinToString { "${it.name} ${it.text}" }), col(text(if (d?.kind == "done") "Done today" else "Today", 13f, look.accent), gap(3f), text(name, if (name.length > 16) 15f else if (name.length > 11) 16.5f else 18f, look.ink, true, 3), gap(3f), text("${l.count { it.met }} of 5 goals", 13f, look.mut), wide = in5 * 0.9f))
    }
    private fun next(): L.LayoutElement {
        val d = g.next ?: return quiet(R.drawable.ic_train, "Next workout", if (g.day != null) "Nothing else is planned yet" else "Open Ledger on your phone to set this up")
        val after = g.days.firstOrNull { it.date > d.date && it.session }
        return col(icon(if (d.kind == "run") R.drawable.ic_run else R.drawable.ic_train, look.accent, 24f * k), gap(6f), text(named(d.date, g.today), 14f, look.accent), gap(3f), text(d.big, if (d.big.length > 18) 19f else 23f, look.ink, true, 2), gap(4f), text(d.sub.ifEmpty { "Ready when you are" }, 14f, look.mut, false, 2), if (after != null) gap(8f) else null, after?.let { text("${named(it.date, g.today)}: ${it.big}", 13f, look.mut, false, 1) }, wide = w * 0.76f)
    }
    private fun water(): L.LayoutElement {
        val x = g.water ?: Goal(0.0, 0.0); val of = if (x.goal > 0) "of ${x.goal.whole()} ml" else "ml today"
        val load = ActionBuilders.LoadAction.Builder().build()
        return box(ring(Glimpse.BLUE, x.part, "Water, ${x.v.whole()} $of"), col(icon(R.drawable.ic_water, Glimpse.BLUE, 22f * k), gap(2f), text(x.v.whole(), 38f, look.ink, true), text(if (x.met) "Goal reached" else of, 14f, look.mut), gap(10f * k), btn("+ ${g.glass} ml", "water-${System.currentTimeMillis()}-${g.glass}", load, "Add ${g.glass} millilitres of water", w * 0.52f, 48f, look.fill, look.onFill)))
    }
    private fun food(): L.LayoutElement {
        val off = g.kcal == null; val x = g.kcal ?: g.prot ?: return quiet(R.drawable.ic_kcal, "Food left", "Nothing logged yet"); val tint = if (off) Glimpse.ORANGE else Glimpse.GOLD; val n = if (x.goal > 0 && !off) abs(x.left) else x.v
        fun line(name: String, y: Goal?, c: Int, id: String) = y?.let { col(text(name, 12f, look.mut), gap(1f), text(if (it.goal > 0) "${it.v.whole()}/${it.goal.whole()}" else "${it.v.whole()} g", 14f, look.ink, true), gap(4f), pic(id, art.bar(w * 0.2f, 4f, c, look.track, it.part), w * 0.2f, 4f), wide = w * 0.265f) }
        return col(icon(R.drawable.ic_kcal, tint, 22f * k), gap(3f), text(n.whole(), 38f, look.ink, true), text(if (off) (if (x.goal > 0) "of ${x.goal.whole()} g protein" else "g protein") else if (x.goal <= 0) "kcal today" else if (x.left < 0) "kcal over" else "kcal left", 14f, look.mut), gap(9f * k), if (x.goal > 0) pic("bar", art.bar(w * 0.74f, 9f, tint, look.track, x.part), w * 0.74f, 9f, "${x.v.whole()} of ${x.goal.whole()} ${if (off) "g protein" else "kcal"}") else null, gap(11f * k), row(listOfNotNull(if (off) null else line("Protein", g.prot, Glimpse.ORANGE, "b1"), line("Carbs", g.carb, Glimpse.BLUE, "b2"), line("Fat", g.fat, Glimpse.GREEN, "b3"))), gap(8f))
    }
    private fun sleep(): L.LayoutElement {
        val s = g.sleep ?: return quiet(R.drawable.ic_sleep, "Sleep", "No sleep for last night yet"); val l = listOf(Triple("Deep", Glimpse.VIOLET, s.deep), Triple("REM", Glimpse.BLUE, s.rem), Triple("Light", Glimpse.GREEN, s.light), Triple("Awake", Glimpse.ORANGE, s.awake)).filter { it.third > 0 }; val wide = w * 0.74f; val each = w * 0.84f / l.size.coerceAtLeast(1)
        return col(icon(R.drawable.ic_sleep, Glimpse.VIOLET, 22f * k), gap(4f), text(hours(s.h), 29f, look.ink, true), gap(2f), text(listOfNotNull(if (s.goal > 0) "of ${hours(s.goal)}" else null, s.score?.let { "score $it" }).joinToString(", ").ifEmpty { "last night" }, 14f, look.mut), gap(12f * k),
            if (s.staged) pic("strip", art.strip(wide, 14f, l.map { it.second to it.third }, look.track), wide, 14f, "Stages of sleep") else pic("strip", art.bar(wide, 10f, Glimpse.VIOLET, look.track, Goal(s.h, s.goal).part), wide, 10f),
            if (s.staged) gap(8f * k) else null, if (s.staged) row(l.mapIndexed { i, (n, c, m) -> col(row(listOf(pic("d$i", art.pill(6f, 6f, c), 6f, 6f), side(3f), text(n, 10.5f, look.mut))), gap(1f), text(mins(m, true), 13f, look.ink, true), wide = each) }) else null, if (s.from.isNotEmpty() && s.to.isNotEmpty()) gap(8f * k) else null, if (s.from.isNotEmpty() && s.to.isNotEmpty()) text("${s.from} to ${s.to}", 13f, look.mut) else null)
    }
    private fun body(): L.LayoutElement {
        val b = g.body; val kg = g.kg; if (kg == null && b == null) return quiet(R.drawable.ic_weight, "Body", "Nothing logged yet"); val pts = g.weight?.pts.orEmpty(); val wide = w * 0.62f
        val parts = listOfNotNull(b?.fat?.let { "Body fat" to "${it.one()}%" }, b?.muscle?.let { "Muscle" to "${it.one()} kg" })
        return col(icon(R.drawable.ic_weight, look.accent, 22f * k), gap(3f), if (kg != null) text("${kg.one()} kg", 31f, look.ink, true) else null, g.weight?.d?.let { text(moved(it), 14f, look.mut) }, if (pts.size > 1) gap(6f * k) else null, if (pts.size > 1) pic("line", art.line(wide, 38f * k, pts, look.accent, 1.0), wide, 38f * k, "Weight trend, ${moved(g.weight?.d)}") else null,
            if (parts.isNotEmpty()) gap(8f * k) else null, if (parts.isNotEmpty()) row(parts.map { (n, t) -> col(text(n, 13f, look.mut), gap(1f), text(t, 17f, look.ink, true), wide = w * 0.35f) }) else null)
    }
    private fun week(): L.LayoutElement {
        val x = g.week ?: return quiet(R.drawable.ic_week, "This week", "Nothing logged yet"); val each = w * 0.86f / 7; val size = min(each - 4, 24f); val n = letters(x, g.today)
        return col(icon(R.drawable.ic_week, look.accent, 22f * k), gap(4f), text(if (x.goal > 0) "${x.done} of ${x.goal}" else "${x.done}", 34f, look.ink, true), text(if (x.goal <= 0 && x.done == 1) "session this week" else "sessions this week", 14f, look.mut), gap(14f * k),
            row(List(7) { i -> col(text(n[i], 12f, if (i == x.today) look.ink else look.mut), gap(4f), pic("t$i", art.tick(size, x.days[i], Glimpse.GOLD, 0xFF14160F.toInt(), look.track, if (i == x.today) look.accent else null), size, size), wide = each) }), g.streak?.let { gap(12f * k) }, g.streak?.let { text(if (it == 1) "1 week in a row" else "$it weeks in a row", 14f, look.mut) })
    }
    private fun rest(): L.LayoutElement {
        val s = min(56f, w * 0.245f); fun b(n: Int) = btn("$n", "rest-$n", open(n), "Rest for $n seconds", s, s, look.raised, look.ink, 19f)
        return col(icon(R.drawable.ic_rest, look.accent, 24f * k), gap(5f), text("Rest timer", 19f, look.ink, true), gap(12f * k), row(listOf(b(60), side(8f), b(90), side(8f), b(120))), gap(12f * k), text("Seconds, then a buzz", 13f, look.mut, false, 2), wide = w * 0.86f)
    }
    companion object { const val NONE = "Open Ledger on your phone once and this fills in." }
}
