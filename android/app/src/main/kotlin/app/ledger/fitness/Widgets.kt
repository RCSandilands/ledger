package app.ledger.fitness

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Paint
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.util.SizeF
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import androidx.core.os.BundleCompat
import java.io.File
import java.time.LocalDate
import kotlin.math.max
import kotlin.math.min
import org.json.JSONObject

/** What the pages last said, and what has been tapped since. */
object Store {
    private fun p(c: Context) = c.getSharedPreferences("glance", Context.MODE_PRIVATE)
    private fun map(c: Context) = File(c.filesDir, "map.png")
    /** Before version 2.1 the list of days was kept with the reminders. */
    private fun raw(c: Context) = p(c).getString("now", null) ?: c.getSharedPreferences("alerts", Context.MODE_PRIVATE).getString("glance", null)
    private fun taps(c: Context) = Taps(p(c).getString("taps", null))
    @Synchronized fun glimpse(c: Context) = Glimpse(raw(c), taps(c).shown)
    @Synchronized fun pack(c: Context) = Post.pack(raw(c), taps(c))
    @Synchronized fun said(c: Context, json: String) {
        Glimpse.map(json)?.let { b64 -> runCatching { if (b64.isEmpty()) map(c).delete() else { val part = File(c.filesDir, "map.part"); part.writeBytes(Base64.decode(b64.substringAfter(','), Base64.DEFAULT)); part.renameTo(map(c)) } } }
        p(c).edit().putString("now", Glimpse.plain(json)).putString("taps", taps(c).apply { settle() }.toString()).commit()
    }
    @Synchronized fun tap(c: Context, t: JSONObject): Boolean { val l = taps(c); val new = l.add(t); p(c).edit().putString("taps", l.toString()).commit(); return new }
    @Synchronized fun take(c: Context): String { val l = taps(c); val out = l.take(); return if (out == "[]" || p(c).edit().putString("taps", l.toString()).commit()) out else "[]" }
    fun muscles(c: Context) = map(c).takeIf { it.exists() }?.let { BitmapFactory.decodeFile(it.path) }
}

/** One of the widgets: the name the pages know it by, its class and the size it is to begin with. */
class Kind(val id: String, val at: Class<out Board>, val w: Float, val h: Float, val to: String)

object Widgets {
    val KINDS = listOf(
        Kind("today", Glance::class.java, 340f, 80f, "today"), Kind("rings", RingsWidget::class.java, 160f, 180f, "today"), Kind("next", NextWidget::class.java, 250f, 180f, "train"), Kind("water", WaterWidget::class.java, 160f, 180f, "today"),
        Kind("food", FoodWidget::class.java, 160f, 180f, "food"), Kind("sleep", SleepWidget::class.java, 250f, 180f, "sleep"), Kind("body", BodyWidget::class.java, 250f, 180f, "wellbeing"), Kind("steps", StepsWidget::class.java, 160f, 180f, "wellbeing"),
        Kind("week", WeekWidget::class.java, 340f, 180f, "week"), Kind("muscles", MusclesWidget::class.java, 250f, 180f, "progress"), Kind("quick", QuickWidget::class.java, 340f, 90f, "today"), Kind("habits", HabitsWidget::class.java, 250f, 180f, "today"),
    )
    /** Called when Ledger is open and something is tapped on the watch, so the pages can take it at once. */
    @Volatile var heard: (() -> Unit)? = null

    fun redraw(c: Context, only: String? = null) {
        val m = AppWidgetManager.getInstance(c) ?: return; val g = Store.glimpse(c); var any = false
        for (k in KINDS) { val ids = m.getAppWidgetIds(ComponentName(c, k.at)); if (ids.isEmpty()) continue; any = true; if (only == null || only == k.id) ids.forEach { show(c, m, k, it, g) } }
        midnight(c, any)
    }
    fun show(c: Context, m: AppWidgetManager, k: Kind, id: Int, g: Glimpse) {
        runCatching { m.updateAppWidget(id, views(c, k, g, sizes(m.getAppWidgetOptions(id), k))) }.onFailure { android.util.Log.w("Ledger", "The ${k.id} widget was not drawn", it) }
    }
    /** The sizes the home screen says it will use, upright and on its side. */
    private fun sizes(o: Bundle, k: Kind): List<SizeF> {
        if (Build.VERSION.SDK_INT >= 31) BundleCompat.getParcelableArrayList(o, AppWidgetManager.OPTION_APPWIDGET_SIZES, SizeF::class.java)?.filter { it.width > 40 && it.height > 30 }?.distinct()?.takeIf { it.isNotEmpty() }?.let { return it.take(4) }
        fun v(n: String) = o.getInt(n, 0).toFloat()
        val up = SizeF(v(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), v(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)); val side = SizeF(v(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), v(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT))
        return listOf(up, side).filter { it.width > 40 && it.height > 30 }.distinct().ifEmpty { listOf(SizeF(k.w, k.h)) }
    }
    fun views(c: Context, k: Kind, g: Glimpse, sizes: List<SizeF>): RemoteViews =
        if (Build.VERSION.SDK_INT >= 31) RemoteViews(sizes.associateWith { Panel(c, g, it.width, it.height).draw(k) }) else sizes.first().let { Panel(c, g, it.width, it.height).draw(k) }

    /** Wakes nothing: the phone sends this when it is next in use after midnight. */
    private fun midnight(c: Context, any: Boolean) {
        val a = c.getSystemService(AlarmManager::class.java); val p = PendingIntent.getBroadcast(c, 3, Intent(c, WidgetReceiver::class.java).setAction("day"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        if (!any) a.cancel(p) else a.setWindow(AlarmManager.RTC, System.currentTimeMillis() + untilMidnight(), 600_000, p)
    }
    fun pin(c: Context, kind: String): Boolean {
        val k = KINDS.firstOrNull { it.id == kind } ?: return false; val m = AppWidgetManager.getInstance(c) ?: return false
        return m.isRequestPinAppWidgetSupported && m.requestPinAppWidget(ComponentName(c, k.at), Bundle().apply { putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, Panel(c, Store.glimpse(c), k.w, k.h).draw(k)) }, null)
    }
    fun open(c: Context, to: String): PendingIntent = PendingIntent.getActivity(c, 9, Intent(c, MainActivity::class.java).setAction("open.$to").putExtra("to", to).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    fun tap(c: Context, what: String): PendingIntent = PendingIntent.getBroadcast(c, 4, Intent(c, WidgetReceiver::class.java).setAction("tap").setData(Uri.parse("ledger:$what")), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
}

class WidgetReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val what = i.data?.schemeSpecificPart.orEmpty().split('/', limit = 3)
        if (i.action == "tap") when (what[0]) { "water" -> Store.tap(c, Taps.water(what[1].toInt())); "habit" -> Store.tap(c, Taps.habit(what[2], what[1] == "on")) }
        Widgets.redraw(c)
        if (i.action == "tap") { val p = goAsync(); Watch.send(c) { p.finish() } }
    }
}

abstract class Board(private val id: String) : AppWidgetProvider() {
    private val kind get() = Widgets.KINDS.first { it.id == id }
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Widgets.redraw(c, id)
    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, n: Int, o: Bundle) = Widgets.show(c, m, kind, n, Store.glimpse(c))
}
class Glance : Board("today")
class RingsWidget : Board("rings")
class NextWidget : Board("next")
class WaterWidget : Board("water")
class FoodWidget : Board("food")
class SleepWidget : Board("sleep")
class BodyWidget : Board("body")
class StepsWidget : Board("steps")
class WeekWidget : Board("week")
class MusclesWidget : Board("muscles")
class QuickWidget : Board("quick")
class HabitsWidget : Board("habits")

/** A piece of a widget and how tall it is. Where there is too little room, pieces with the highest `drop` go first. */
private class Bit(val v: RemoteViews, val h: Float, val drop: Int = 0, val gap: Float = 0f)

/** Draws one widget at one size, in dp. */
class Panel(private val c: Context, private val g: Glimpse, private val w: Float, private val h: Float) {
    private val look = Look(g.light, g.accent)
    private val fs = c.resources.configuration.fontScale
    private val dots = c.resources.displayMetrics.density
    private val art = Draw(min(dots, 3f))
    private val edge = if (h < 84 || w < 130) 12f else 16f
    private val top = if (h < 84) 8f else edge
    private val iw = w - 2 * edge; private val ih = h - 2 * top
    private val wide = w >= 230 && w > h * 1.25f
    private val low = h < 118
    private var bg = look.surface

    private fun px(dp: Float) = (dp * dots).toInt()
    private fun v(l: Int) = RemoteViews(c.packageName, l)
    private fun line(sp: Float) = sp * fs * 1.18f
    private fun width(t: String, sp: Float, bold: Boolean = true) = Paint().apply { textSize = sp * fs; typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT }.measureText(t)
    /** The biggest size up to this that fits on one line. */
    private fun fit(t: String, sp: Float, room: Float, least: Float = 13f) = max(least, min(sp, sp * room / max(1f, width(t, sp) + 2)))

    fun draw(k: Kind): RemoteViews {
        val r = v(R.layout.w_root); val b = android.R.id.background
        r.removeAllViews(b); r.setInt(b, "setBackgroundResource", if (g.light) R.drawable.w_light else R.drawable.w_dark)
        val e = px(edge); r.setViewPadding(b, e, px(top), e, px(top)); r.setOnClickPendingIntent(b, Widgets.open(c, k.to))
        when (k.id) { "today" -> today(r, b); "rings" -> rings(r, b); "next" -> next(r, b); "water" -> water(r, b); "food" -> food(r, b); "sleep" -> sleep(r, b); "body" -> body(r, b); "steps" -> steps(r, b); "week" -> week(r, b); "muscles" -> muscles(r, b); "quick" -> quick(r, b); "habits" -> habits(r, b) }
        return r
    }

    /** Puts pieces one under another, leaving out what does not fit. A piece of no height takes up what is left. */
    private fun stack(r: RemoteViews, id: Int, room: Float, l: List<Bit>) {
        val on = l.toMutableList(); while (on.sumOf { (it.h + it.gap).toDouble() } > room + 1 && on.any { it.drop > 0 }) on.remove(on.maxBy { it.drop })
        for ((i, x) in on.withIndex()) { if (x.gap > 0 && i > 0) r.addView(id, v(R.layout.w_gap).apply { setViewPadding(R.id.gap, 0, px(x.gap), 0, 0) }); r.addView(id, x.v) }
    }
    private fun box(l: Int, room: Float, bits: List<Bit>) = v(l).apply { removeAllViews(R.id.box); stack(this, R.id.box, room, bits) }
    private fun side(gap: Float) = v(R.layout.w_gap).apply { setViewPadding(R.id.gap, px(gap), 0, 0, 0) }
    private val space get() = Bit(v(R.layout.w_space), 0f)

    private fun head(icon: Int, t: String, right: String = "", colour: Int = look.mut, drop: Int = 0) = Bit(v(R.layout.w_head).apply {
        setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", colour)
        setTextViewText(R.id.name, t); setTextColor(R.id.name, look.mut); setTextViewText(R.id.side, right); setTextColor(R.id.side, look.mut); setViewVisibility(R.id.side, if (right.isEmpty() || width(t, 13f) + width(right, 13f, false) + 40 > iw) View.GONE else View.VISIBLE)
    }, max(16f, line(13f)), drop)
    private fun big(t: String, unit: String = "", sp: Float = 30f, room: Float = iw, gap: Float = 4f): Bit {
        val u = if (unit.isEmpty()) 0f else width(unit, 14f, false) + 8; val keep = unit.isNotEmpty() && width(t, 20f) + u <= room; val s = fit(t, sp, room - if (keep) u else 0f)
        return Bit(v(R.layout.w_big).apply { setTextViewText(R.id.big, t); setTextColor(R.id.big, look.ink); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, s); setTextViewText(R.id.unit, if (keep) unit else ""); setTextColor(R.id.unit, look.mut) }, line(s), 0, gap)
    }
    private fun text(t: String, colour: Int = look.mut, sp: Float = 13f, lines: Int = 1, drop: Int = 0, gap: Float = 4f, bold: Boolean = false, room: Float = iw): Bit {
        val n = if (lines == 1) 1 else min(lines, kotlin.math.ceil(width(t, sp, bold) * 1.08f / room).toInt().coerceAtLeast(1))
        return Bit(v(if (bold) R.layout.w_bold else R.layout.w_text).apply { setTextViewText(R.id.text, t); setTextColor(R.id.text, colour); setTextViewTextSize(R.id.text, TypedValue.COMPLEX_UNIT_SP, sp); setInt(R.id.text, "setMaxLines", n) }, line(sp) * n, drop, gap)
    }
    /** A name on one line if it will go, a little smaller if need be, and on two if not. */
    private fun title(t: String, sp: Float, room: Float = iw, gap: Float = 5f): Bit { val s = fit(t, sp, room, 16f); return text(t, look.ink, if (width(t, s) <= room) s else 18f.coerceAtMost(sp), if (low || width(t, s) <= room) 1 else 2, gap = gap, bold = true, room = room) }
    /** The first part of "Today, week 3 of 12" where all of it will not fit. */
    private fun short(t: String, room: Float = iw) = if (width(t, 13f) + 24 > room) t.substringBefore(',') else t
    private fun img(b: android.graphics.Bitmap, h: Float, say: String? = null, drop: Int = 0, gap: Float = 8f) = Bit(v(R.layout.w_img).apply { setImageViewBitmap(R.id.img, b); setContentDescription(R.id.img, say ?: "") }, h, drop, gap)
    private fun bar(part: Float, c: Int, room: Float = iw, tall: Float = 8f, drop: Int = 0, say: String? = null) = img(art.bar(room, tall, c, look.track, part), tall, say, drop)
    private fun btn(t: String, wide: Float, to: android.app.PendingIntent, tall: Float = 44f, say: String = t, drop: Int = 0) = Bit(v(R.layout.w_btn).apply {
        setImageViewBitmap(R.id.img, art.pill(wide, tall, look.fill)); setTextViewText(R.id.name, t); setTextColor(R.id.name, look.onFill); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, fit(t, 14f, wide - 20, 11f)); setContentDescription(R.id.btn, say); setOnClickPendingIntent(R.id.btn, to)
    }, tall, drop, 10f)
    private fun mini(name: String, t: String, room: Float, sp: Float, b: android.graphics.Bitmap? = null) = v(R.layout.w_mini).apply {
        setTextViewText(R.id.name, name); setTextColor(R.id.name, look.mut); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, fit(name, 12f, room - 2, 9f)); setTextViewText(R.id.big, t); setTextColor(R.id.big, look.ink); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, sp)
        if (b == null) setViewVisibility(R.id.img, View.GONE) else setImageViewBitmap(R.id.img, b)
    }
    private fun minis(l: List<Triple<String, String, android.graphics.Bitmap?>>, room: Float, tall: Float, drop: Int = 0, gap: Float = 12f): Bit {
        val r = v(R.layout.w_row); r.removeAllViews(R.id.box); val each = (room - 12 * (l.size - 1)) / l.size; val said = l.map { (n, t, b) -> Triple(n, if (width(t, 13f) > each) t.removeSuffix(" kcal").replace(" of ", "/") else t, b) }; val sp = said.minOf { fit(it.second, 15f, each, 11f) }
        said.forEachIndexed { i, (n, t, b) -> if (i > 0) r.addView(R.id.box, side(12f)); r.addView(R.id.box, mini(n, t, each, sp, b)) }
        return Bit(r, line(12f) + 2 + line(15f) + if (tall > 0) tall + 6 else 0f, drop, gap)
    }
    private fun key(c: Int, n: String, t: String, drop: Int = 0, gap: Float = 7f) = Bit(v(R.layout.w_key).apply { setImageViewBitmap(R.id.img, art.pill(9f, 9f, c)); setTextViewText(R.id.name, n); setTextColor(R.id.name, look.mut); setTextViewText(R.id.side, t); setTextColor(R.id.side, look.ink) }, line(13f), drop, gap)
    /** A ring with a number in the middle of it. */
    private fun dial(size: Float, c: Int, part: Float, icon: Int, t: String, unit: String, say: String): RemoteViews {
        val thick = size * 0.095f; val room = size - thick * 2 - 14; val s = fit(t, size * 0.2f / max(1f, fs * 0.9f), room, 10f); val u = fit(unit, 12f, room * 0.92f, 9f); val has = size > 34 + line(s) + line(u) + thick * 2
        return v(R.layout.w_dial).apply {
            setImageViewBitmap(R.id.img, art.ring(size, thick, c, look.track, part)); setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", c); setViewVisibility(R.id.icon, if (has) View.VISIBLE else View.GONE)
            setTextViewText(R.id.big, t); setTextColor(R.id.big, look.ink); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, s); setTextViewText(R.id.unit, unit); setTextColor(R.id.unit, look.mut); setTextViewTextSize(R.id.unit, TypedValue.COMPLEX_UNIT_SP, u); setViewVisibility(R.id.unit, if (unit.isEmpty() || size < 70) View.GONE else View.VISIBLE)
            setContentDescription(R.id.big, say)
        }
    }
    private fun none(r: RemoteViews, id: Int, icon: Int, name: String, what: String = if (g.empty || !g.days.any { it.kind.isNotEmpty() }) SETUP else "Nothing logged yet") = stack(r, id, ih, listOf(space, head(icon, name, drop = 1), text(what, look.ink, if (low) 14f else 16f, 3, gap = 6f), space))

    private fun today(r: RemoteViews, id: Int) {
        val d = g.day; val say = short(d?.top?.ifEmpty { null } ?: "Ledger"); val ready = g.ready?.takeIf { w > 260 && !low }?.second.orEmpty()
        val l = mutableListOf(Bit(v(R.layout.w_head).apply { setImageViewResource(R.id.icon, R.drawable.ic_note); setInt(R.id.icon, "setColorFilter", look.accent); setTextViewText(R.id.name, say); setTextColor(R.id.name, look.accent); setTextViewText(R.id.side, ready); setTextColor(R.id.side, look.mut); setViewVisibility(R.id.side, if (ready.isEmpty()) View.GONE else View.VISIBLE) }, max(16f, line(13f)), 1))
        l += title(d?.big ?: if (low && iw < 200) "Open Ledger" else "Open Ledger to see today", if (low) 19f else 22f, gap = if (low) 3f else 6f); if (!d?.sub.isNullOrEmpty()) l += text(d.sub, lines = if (low) 1 else 2, drop = 4, gap = if (low) 2f else 5f)
        val m = ArrayList<Triple<String, String, android.graphics.Bitmap?>>(); val n = if (iw > 270) 4 else if (iw > 190) 3 else 2; val each = (iw - 12 * (n - 1)) / n
        fun add(name: String, t: String, x: Goal, c: Int) { m += Triple(name, t, art.bar(each, 5f, c, look.track, x.part)) }
        g.kcal?.let { add(if (it.goal > 0 && it.left < 0) "Over" else if (it.goal > 0) "Food left" else "Food", (if (it.goal > 0) kotlin.math.abs(it.left) else it.v).whole() + " kcal", it, Glimpse.GOLD) }
        g.water?.let { add("Water", "${litres(it.v)} l", it, Glimpse.BLUE) }; g.steps?.let { add("Steps", it.v.whole(), it, Glimpse.GREEN) }; g.sleep?.let { add("Sleep", hours(it.h, true), Goal(it.h, it.goal), Glimpse.VIOLET) }
        stack(r, id, ih, if (low || m.isEmpty()) listOf(space) + l + space else l + Bit(v(R.layout.w_space), 0f) + minis(m.take(n), iw, 5f, 3))
    }

    private fun rings(r: RemoteViews, id: Int) {
        if (g.empty) return none(r, id, R.drawable.ic_rings, "Rings")
        val l = g.rings; val met = l.count { it.met }; val names = l.maxOf { width(it.name, 13f, false) + width(it.text, 13f) } + 28; val say = l.joinToString { "${it.name} ${it.text}" }; fun pic(s: Float) = img(art.rings(s, l.map { it.colour to it.part }), s, say, gap = 0f)
        val key = line(13f) + 7
        if (wide) {
            val s = min(min(ih, iw * 0.46f), max(ih * 0.4f, iw - 16 - if (low) 0f else names)); val room = iw - s - 16
            val col = if (ih >= key * 5 - 7) listOf(space) + l.mapIndexed { i, x -> key(x.colour, x.name, x.text, gap = if (i == 0) 0f else min(14f, (ih - line(13f) * 5) / 5)) } + space else listOf(space, head(R.drawable.ic_rings, "Rings", drop = 1), big("$met of 5", "goals reached", 22f, room, 2f), space)
            r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_fix, ih, listOf(pic(s)))); addView(R.id.box, side(16f)); addView(R.id.box, box(R.layout.w_col, ih, col)) })
        } else if (low && iw - ih > 60) r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_fix, ih, listOf(pic(ih)))); addView(R.id.box, side(12f)); addView(R.id.box, box(R.layout.w_col, ih, listOf(space, big("$met of 5", "", 20f, iw - ih - 12, 0f), text("goals", drop = 1, gap = 1f), space))) })
        else if (ih > iw + key * 5) stack(r, id, ih, listOf(space, pic(min(iw, 260f)), space) + l.map { key(it.colour, it.name, it.text) }) else stack(r, id, ih, listOf(space, pic(min(iw, ih)), space))
    }

    private fun next(r: RemoteViews, id: Int) {
        val d = g.next; val now = g.day
        if (d == null) return if (now != null) stack(r, id, ih, listOf(space, head(R.drawable.ic_train, if (width("Next workout", 13f) + 40 > iw) "Next" else "Next workout", drop = 1), text(now.big, look.ink, 20f, 2, bold = true), text("Nothing else is planned yet", lines = 2, drop = 2), space)) else none(r, id, R.drawable.ic_train, "Next workout", SETUP)
        val mine = d.date == g.today; val rest = !mine && now?.kind == "rest"; val done = !mine && now?.kind == "done"; val tag = if (mine) d.top.ifEmpty { "Today" } else named(d.date, g.today)
        val icon = if (d.kind == "run") R.drawable.ic_run else R.drawable.ic_train; val go = mine && d.big != "Rest day"; val side = low && wide && go; val room = if (side) iw - 92 else iw
        val bits = listOf(head(icon, short(tag, room), colour = look.accent, drop = 1), title(d.big, if (low) 18f else 22f, room, if (low) 3f else 6f), text(if (rest) "Today is for resting" else if (done) "Today’s is done" else d.sub.ifEmpty { "Ready when you are" }, lines = if (low) 1 else 2, drop = 3, gap = if (low) 2f else 5f, room = room))
        if (side) r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_col, ih, bits)); addView(R.id.box, side(12f)); addView(R.id.box, btn("Start", 80f, Widgets.open(c, "train"), min(44f, ih), "Start ${d.big}").v) })
        else if (go) stack(r, id, ih, bits + space + btn("Start", min(iw, 170f), Widgets.open(c, "train"), say = "Start ${d.big}", drop = 2)) else stack(r, id, ih, listOf(space) + bits + space)
    }

    private fun water(r: RemoteViews, id: Int) {
        val x = g.water ?: Goal(0.0, 0.0); val unit = if (x.goal > 0) "of ${x.goal.whole()} ml" else "ml"; val add = Widgets.tap(c, "water/${g.glass}"); val b = "Add ${g.glass} millilitres of water"
        val say = if (x.goal <= 0) "" else if (x.met) "Goal reached" else "${x.left.whole()} ml to go"
        if (low) {
            val bw = if (iw > 200) 96f else 72f; val room = iw - bw - 12; val two = width(x.v.whole(), 20f) + width(unit, 14f, false) + 8 > room
            r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_col, ih, (if (room < 90) emptyList() else listOf(head(R.drawable.ic_water, "Water", colour = Glimpse.BLUE, drop = 2))) + listOf(big(x.v.whole(), unit, if (two) 20f else 24f, room, 2f), if (two) text(if (width(unit, 13f, false) > room) "of ${litres(x.goal)} l" else unit, drop = 1, gap = 1f) else bar(x.part, Glimpse.BLUE, room, 6f, 1)))); addView(R.id.box, side(12f)); addView(R.id.box, btn(if (bw > 80) "+ ${g.glass} ml" else "+ ${g.glass}", bw, add, min(44f, ih), b).v) })
        } else if (wide) {
            val s = min(ih, iw * 0.42f); val room = iw - s - 18
            r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, dial(s, Glimpse.BLUE, x.part, R.drawable.ic_water, x.v.whole(), unit, "Water, ${x.v.whole()} $unit")); addView(R.id.box, side(18f)); addView(R.id.box, box(R.layout.w_col, ih, listOf(space, text("Water", look.ink, 18f, bold = true, room = room), text(say, lines = 2, drop = 1, room = room), btn("+ ${g.glass} ml", min(room, 170f), add, 48f, b), space))) })
        } else {
            val need = width(x.v.whole(), 20f) + width(unit, 14f, false) + 8 > iw
            stack(r, id, ih, listOf(head(R.drawable.ic_water, "Water", colour = Glimpse.BLUE, drop = 3), space, big(x.v.whole(), unit, if (need) 27f else 32f)) + (if (need) listOf(text(unit, drop = 2, gap = 1f)) else emptyList()) + listOf(bar(x.part, Glimpse.BLUE, drop = 1, say = say), space, btn("+ ${g.glass} ml", iw, add, 46f, b)))
        }
    }

    private fun food(r: RemoteViews, id: Int) {
        // Someone who has turned calories off sees their protein in the same place.
        val off = g.kcal == null; val x = g.kcal ?: g.prot ?: return none(r, id, R.drawable.ic_kcal, "Food left"); val over = x.goal > 0 && x.left < 0; val n = (if (x.goal > 0 && !off) kotlin.math.abs(x.left) else x.v).whole(); val tint = if (off) Glimpse.ORANGE else Glimpse.GOLD
        val unit = if (off) (if (x.goal > 0) "of ${x.goal.whole()} g protein" else "g protein") else if (x.goal <= 0) "kcal today" else if (over) "kcal over" else "kcal left"
        fun left(y: Goal?) = when { y == null -> "None yet"; y.goal <= 0 -> "${y.v.whole()} g"; else -> "${y.v.whole()} of ${y.goal.whole()} g" }
        val m = listOf(Triple("Protein", g.prot, Glimpse.ORANGE), Triple("Carbs", g.carb, Glimpse.BLUE), Triple("Fat", g.fat, Glimpse.GREEN)).filter { it.second != null && !(off && it.second === x) }; val p = g.prot.takeUnless { off }
        val sub = if (p == null) "" else if (p.goal <= 0) "${p.v.whole()} g protein" else if (p.met) "Protein goal reached" else "${p.left.whole()} g protein to go"
        val two = width(n, 20f) + width(unit, 14f, false) + 8 > iw
        val top = listOf(head(R.drawable.ic_kcal, "Food", if (wide && x.goal > 0 && !off) "${x.v.whole()} of ${x.goal.whole()} kcal" else "", tint, 1), space, big(n, unit, if (low) if (two) 20f else 24f else 32f, gap = if (low) 2f else 4f)) + (if (two) listOf(text(unit, gap = 1f)) else emptyList())
        if (low || m.isEmpty()) stack(r, id, ih, listOf(space) + top.filter { it.h > 0 } + (if (sub.isEmpty()) emptyList() else listOf(text(sub, drop = 2, gap = 2f))) + space)
        else if (iw >= 250) stack(r, id, ih, top + bar(x.part, tint, drop = 2) + minis(m.map { (a, y, k) -> Triple(a, left(y), art.bar((iw - 12 * (m.size - 1)) / m.size, 5f, k, look.track, y!!.part)) }, iw, 5f, 3, 14f))
        else stack(r, id, ih, top + bar(x.part, tint, drop = 2) + m.mapIndexed { i, (a, y, k) -> key(k, a, if (y!!.goal > 0) "${y.v.whole()}/${y.goal.whole()} g" else left(y), 3 + i, if (i == 0) 12f else 6f) })
    }

    private val tight get() = fs > 1.1f && ih < 150
    private fun sleep(r: RemoteViews, id: Int) {
        val s = g.sleep ?: return none(r, id, R.drawable.ic_sleep, "Sleep", if (g.empty) SETUP else "No sleep for last night yet")
        val l = listOf(Triple("Deep", Glimpse.VIOLET, s.deep), Triple("REM", Glimpse.BLUE, s.rem), Triple("Light", Glimpse.GREEN, s.light), Triple("Awake", Glimpse.ORANGE, s.awake)).filter { it.third > 0 }
        val times = if (s.from.isNotEmpty() && s.to.isNotEmpty()) "${s.from} to ${s.to}" else ""; val of = if (s.goal > 0) "of ${hours(s.goal)}" else ""
        val top = listOf(head(R.drawable.ic_sleep, "Sleep", if (iw > 200) times else s.score?.let { "Score $it" }?.takeIf { width("Sleep $it", 13f) + 32 < iw }.orEmpty(), Glimpse.VIOLET, 1), space, big(hours(s.h), if (wide && s.score != null && !low) "$of, score ${s.score}".removePrefix(", ") else of, if (low) 22f else if (tight) 24f else 30f, gap = if (low) 3f else 4f))
        val strip = if (s.staged) listOf(img(art.strip(iw, if (low) 8f else if (tight) 10f else 14f, l.map { it.second to it.third }, look.track), if (low) 8f else if (tight) 10f else 14f, "Stages of sleep: " + l.joinToString { "${it.first} ${mins(it.third)}" }, 2, if (tight) 6f else 8f)) else listOf(bar(Goal(s.h, s.goal).part, Glimpse.VIOLET, drop = 2))
        val keys = if (!s.staged || low) emptyList() else if (iw >= 200) listOf(stages(l)) else l.mapIndexed { i, x -> key(x.second, x.first, mins(x.third, true), 3 + i, if (i == 0) 10f else 6f) }
        stack(r, id, ih, if (low) listOf(space) + top.filter { it.h > 0 } + strip + space else top + strip + keys)
    }
    private fun stages(l: List<Triple<String, Int, Int>>): Bit {
        val r = v(R.layout.w_row); r.removeAllViews(R.id.box); val each = (iw - 8 * (l.size - 1)) / l.size; val sp = l.minOf { fit(mins(it.third, true), 15f, each, 11f) }
        l.forEachIndexed { i, (n, k, m) -> if (i > 0) r.addView(R.id.box, side(8f)); r.addView(R.id.box, mini(n, mins(m, true), each, sp, art.bar(min(each, 26f), 4f, k, k, 1f))) }
        return Bit(r, line(12f) + 2 + line(15f) + 10, 3, if (tight) 8f else 12f)
    }

    private fun body(r: RemoteViews, id: Int) {
        val b = g.body; val kg = g.kg; if (kg == null && b == null) return none(r, id, R.drawable.ic_weight, "Body"); val move = g.weight?.d?.let { moved(it) }.orEmpty(); val pts = g.weight?.pts.orEmpty()
        val on = b?.date?.let { if (it == g.today) "Scanned today" else "Scanned ${named(it, g.today).replaceFirstChar { x -> if (it.toEpochDay() == g.today.toEpochDay() - 1) x.lowercaseChar() else x }}" }.orEmpty()
        val top = listOf(head(R.drawable.ic_weight, "Body", if (iw > 200 && !low) on else "", drop = 1), if (kg != null) big("${kg.one()} kg", move, if (low) 24f else 30f, gap = if (low) 2f else 6f) else big("${(b?.fat ?: b?.muscle)!!.one()}${if (b?.fat != null) "% body fat" else " kg muscle"}", "", 24f))
        val m = ArrayList<Triple<String, String, android.graphics.Bitmap?>>(); val each = (iw - 12) / 2
        b?.fat?.let { m += Triple("Body fat", "${it.one()}%", if (b.fats.size > 1) art.line(each, 22f, b.fats, Glimpse.ORANGE, 1.0, 2f) else null) }; b?.muscle?.let { m += Triple("Muscle", "${it.one()} kg", if (b.muscles.size > 1) art.line(each, 22f, b.muscles, Glimpse.GREEN, 0.8, 2f) else null) }
        if (low) return stack(r, id, ih, listOf(space) + top + (if (m.isEmpty()) emptyList() else listOf(text(m.joinToString(", ") { "${it.second} ${it.first.lowercase().removePrefix("body ")}" }, drop = 2, gap = 2f))) + space)
        if (wide && pts.size > 1 && kg != null) { // The weight has its line beside it, and the rest underneath.
            val lw = iw * 0.46f; val base = if (m.isEmpty()) 0f else line(12f) + 2 + line(15f) + 12; val least = line(26f) + line(13f) + 4
            val has = m.any { it.third != null } && ih - top[0].h - base - 28 - 6 >= least; val tall = min(80f, ih - top[0].h - base - 6 - if (has) 28f else 0f)
            val both = v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_col, tall, listOf(space, big("${kg.one()} kg", "", if (tall < line(32f) + line(13f)) 24f else 32f, iw - lw - 12, 0f), text(move, drop = 1, gap = 2f), space))); addView(R.id.box, side(12f)); if (tall > 26) addView(R.id.box, img(art.line(lw, tall, pts, look.accent, 1.0), tall, "Weight trend, $move").v) }
            return stack(r, id, ih, listOf(top[0], Bit(both, 0f)) + if (m.isEmpty()) emptyList() else listOf(minis(if (has) m else m.map { it.copy(third = null) }, iw, if (has) 22f else 0f, 0)))
        }
        val used = top.sumOf { (it.h + it.gap).toDouble() }.toFloat(); val lines = m.any { it.third != null }; val mini = if (m.isEmpty()) 0f else line(12f) + 2 + line(15f) + 12 + if (lines) 28f else 0f; val free = ih - used - mini - 10
        val big = if (pts.size > 1 && free >= 24) listOf(img(art.line(iw, min(free, 90f), pts, look.accent, 1.0), min(free, 90f), "Weight trend, $move", 0, 8f)) else emptyList()
        val fits = used + mini <= ih
        stack(r, id, ih, top + big + space + if (m.isEmpty()) emptyList() else listOf(minis(if (fits) m else m.map { it.copy(third = null) }, iw, if (fits && lines) 22f else 0f, 2)))
    }

    private fun steps(r: RemoteViews, id: Int) {
        val x = g.steps ?: return none(r, id, R.drawable.ic_steps, "Steps"); val of = if (x.goal > 0) "of ${x.goal.whole()}" else "today"; val say = if (x.goal <= 0) "" else if (x.met) "Goal reached" else "${x.left.whole()} to go"; val all = "Steps, ${x.v.whole()} $of"
        if (low) stack(r, id, ih, listOf(space, head(R.drawable.ic_steps, "Steps", if (iw > 200) say else "", Glimpse.GREEN, 2), big(x.v.whole(), "$of steps".takeIf { x.goal > 0 && width(x.v.whole(), 20f) + width(it, 14f, false) + 8 <= iw } ?: "steps", 26f, gap = 3f), bar(x.part, Glimpse.GREEN, drop = 1, tall = 7f), space))
        else if (wide) { val s = min(ih, iw * 0.42f); val room = iw - s - 18
            r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, dial(s, Glimpse.GREEN, x.part, R.drawable.ic_steps, "${(x.part * 100).toInt()}%", "", all)); addView(R.id.box, side(18f)); addView(R.id.box, box(R.layout.w_col, ih, listOf(space, text("Steps", gap = 0f), big(x.v.whole(), "", 32f, room), text(of), text(say, look.ink, 14f, 2, drop = 1, gap = 8f, room = room), space))) }) }
        else { val s = min(iw, ih); stack(r, id, ih, listOf(space, Bit(dial(s, Glimpse.GREEN, x.part, R.drawable.ic_steps, x.v.whole(), of, all), s), space)) }
    }

    private fun week(r: RemoteViews, id: Int) {
        val k = g.week ?: return none(r, id, R.drawable.ic_week, "This week"); val each = iw / 7; val days = v(R.layout.w_row); days.removeAllViews(R.id.box); val names = letters(k, g.today)
        val used = max(16f, line(13f)) + (if (low) 0f else line(28f) + 24); val size = min(each - 5, ih - used - line(12f) - 14).coerceIn(16f, 40f)
        for (i in 0..6) days.addView(R.id.box, v(R.layout.w_day).apply { setTextViewText(R.id.name, names[i]); setTextColor(R.id.name, if (i == k.today) look.ink else look.mut); setImageViewBitmap(R.id.img, art.tick(size, k.days[i], Glimpse.GOLD, if (look.light) look.surface else 0xFF14160F.toInt(), look.track, if (i == k.today) look.accent else null)) })
        days.setContentDescription(R.id.box, "Sessions this week, ${k.done}" + if (k.goal > 0) " of ${k.goal}" else "")
        val run = g.streak?.let { if (it == 1) "1 week in a row" else "$it weeks in a row" }.orEmpty(); val n = if (k.goal > 0) "${k.done} of ${k.goal}" else "${k.done}"; val what = if (k.done == 1 && k.goal == 0) "session" else "sessions"
        if (low) stack(r, id, ih, listOf(space, head(R.drawable.ic_week, "$n $what", if (iw > 240) run else "", drop = 1), Bit(days, line(12f) + 5 + size, 0, 6f), space))
        else stack(r, id, ih, listOf(head(R.drawable.ic_week, "This week", if (iw > 200) run else "", drop = 1), space, big(n, what, 28f), space, Bit(days, line(12f) + 5 + size, 0, 8f)))
    }

    private fun muscles(r: RemoteViews, id: Int) {
        val pic = Store.muscles(c); val names = g.muscles.joinToString(", "); if (pic == null) return none(r, id, R.drawable.ic_body, "Muscle map", if (names.isEmpty()) SETUP else names)
        val say = if (names.isEmpty()) "Muscle map, front and back" else "Muscle map: $names"; val map = v(R.layout.w_pic).apply { setImageViewBitmap(R.id.img, pic); setContentDescription(R.id.img, say) }
        if (low && wide) r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_fix, ih, listOf(img(pic.at(ih * pic.width / pic.height), ih, say)))); addView(R.id.box, side(14f)); addView(R.id.box, box(R.layout.w_col, ih, listOf(head(R.drawable.ic_body, "Muscles", drop = 1), text(names.ifEmpty { "Nothing worked yet" }, look.ink, 14f, 2, gap = 4f, room = iw * 0.5f)))) })
        else stack(r, id, ih, listOf(head(R.drawable.ic_body, "Muscles", drop = 1), Bit(map, 70f, 0, 6f)) + if (names.isEmpty()) emptyList() else listOf(text(names, look.ink, 13f, drop = 2, gap = 6f)))
    }
    private fun android.graphics.Bitmap.at(wide: Float) = android.graphics.Bitmap.createScaledBitmap(this, max(1, (wide * min(dots, 3f)).toInt()), max(1, (wide * min(dots, 3f) * height / width).toInt()), true).apply { density = (160 * min(dots, 3f)).toInt() }

    private fun quick(r: RemoteViews, id: Int) {
        val e = px(if (h < 84) 8f else 10f); r.setViewPadding(id, e, e, e, e); val gap = 8f; val row = w > h * 2.2f || h < 116; val iw = w - 20; val ih = h - if (h < 84) 16 else 20; val many = ((iw + gap) / (44 + gap)).toInt().coerceIn(2, 4); val cw = if (row) (iw - gap * (many - 1)) / many else (iw - gap) / 2; val ch = if (row) ih else (ih - gap) / 2
        val all = listOf(listOf("train", "Workout", R.drawable.ic_train, "Workout"), listOf("scan", "Scan food", R.drawable.ic_scan, "Scan"), listOf("add", "Add food", R.drawable.ic_add, "Food"), listOf("record", "Record a run", R.drawable.ic_run, "Run"))
        val l = all.take(if (row) many else 4); fun words(n: Int) = l.map { it[n] as String }
        /** The biggest that fits: every name in full on one line, in full on two, or in a word. */
        fun size(n: Int, lines: Int): Float { val s = words(n).flatMap { if (lines == 1) listOf(it) else it.split(' ') }.minOf { fit(it, 13f, cw - 10, 1f) }; return if (s >= 11f && ch >= 24 + 5 + line(s) * lines + 4) s else 0f }
        val pick = listOf(1 to 1, 1 to 2, 3 to 1).map { (n, k) -> n to size(n, k) }.firstOrNull { it.second > 0 }; val name = pick?.first ?: 0
        fun cell(x: List<Any>) = v(R.layout.w_act).apply {
            setInt(R.id.act, "setBackgroundResource", if (g.light) R.drawable.w_cell_light else R.drawable.w_cell_dark); setImageViewResource(R.id.icon, x[2] as Int); setInt(R.id.icon, "setColorFilter", look.accent); setTextViewText(R.id.name, x[max(1, name)] as String); setTextColor(R.id.name, look.ink); if (pick != null) setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, pick.second)
            setViewVisibility(R.id.name, if (name > 0) View.VISIBLE else View.GONE); setContentDescription(R.id.act, x[1] as String); setOnClickPendingIntent(R.id.act, Widgets.open(c, x[0] as String))
        }
        fun line(x: List<List<Any>>) = v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); x.forEachIndexed { i, y -> if (i > 0) addView(R.id.box, side(gap)); addView(R.id.box, cell(y)) } }
        if (row) r.addView(id, line(l)) else { r.addView(id, line(l.take(2))); r.addView(id, v(R.layout.w_gap).apply { setViewPadding(R.id.gap, 0, px(gap), 0, 0) }); r.addView(id, line(l.drop(2))) }
    }

    private fun habits(r: RemoteViews, id: Int) {
        val l = g.habits; if (l.isEmpty()) return none(r, id, R.drawable.ic_habit, "Habits", SETUP)
        val top = !low; val hh = if (top) max(16f, line(13f)) + 4 else 0f; val cols = if (iw >= 290) 2 else 1; val rows = max(1, ((ih - hh) / 39).toInt()); val tall = ((ih - hh) / rows).coerceAtMost(46f); val room = rows * cols; val on = if (l.size <= room) l else (l.sortedBy { it.done }).take(room)
        fun row(x: Habit) = Bit(v(R.layout.w_tick).apply {
            setImageViewBitmap(R.id.img, art.box(26f, x.done, Glimpse.GREEN, 0xFFFFFFFF.toInt(), look.mut)); setTextViewText(R.id.name, x.name); setTextColor(R.id.name, if (x.done) look.mut else look.ink); val two = width(x.name, 15f, false) > iw / cols - 48 && line(13f) * 2 <= tall; setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, if (two) 13f else 15f); setInt(R.id.name, "setMaxLines", if (two) 2 else 1)
            val e = px((tall - max(26f, if (two) line(13f) * 2 else line(15f))) / 2).coerceAtLeast(0); setViewPadding(R.id.tick, 0, e, 0, e)
            setContentDescription(R.id.tick, "${x.name}, ${if (x.done) "done. Tap to undo" else "not done yet. Tap to tick"}"); setOnClickPendingIntent(R.id.tick, Widgets.tap(c, "habit/${if (x.done) "off" else "on"}/${x.id}"))
        }, tall)
        if (top) stack(r, id, ih, listOf(head(R.drawable.ic_habit, "Habits", "${l.count { it.done }} of ${l.size}" + if (on.size < l.size) ", ${l.size - on.size} more in Ledger".takeIf { iw > 230 }.orEmpty() else ""), Bit(v(R.layout.w_gap).apply { setViewPadding(R.id.gap, 0, px(4f), 0, 0) }, 4f)))
        if (cols == 1) stack(r, id, ih, on.map { row(it) } + space) else r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); on.chunked((on.size + 1) / 2).forEachIndexed { i, x -> if (i > 0) addView(R.id.box, side(12f)); addView(R.id.box, box(R.layout.w_col, ih, x.map { row(it) } + space)) } })
    }
    companion object { const val SETUP = "Open Ledger to set this up" }
}
