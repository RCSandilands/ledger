package app.ledger.fitness

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Paint
import android.graphics.Typeface
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** A piece of a widget and how tall it is. Where there is too little room, pieces with the highest `drop` go first. */
private class Bit(val v: RemoteViews, val h: Float, val drop: Int = 0, val gap: Float = 0f)

/** Draws one widget at one size, in dp. */
class Panel(private val c: Context, private val g: Glimpse, private val w: Float, private val h: Float, private val style: Style = Style(), pale: Boolean = false) {
    private val light = if (style.back == "none") pale else g.light
    private val look = Look(light, if (style.tint != 0) style.tint else g.accent, style.plain, style.back == "none")
    private val fs = c.resources.configuration.fontScale
    private val dots = c.resources.displayMetrics.density
    private val art = Draw(min(dots, 3f))
    private val edge = if (h < 84 || w < 130) 12f else 16f
    private val top = if (h < 84) 8f else edge
    private val iw = w - 2 * edge; private val ih = h - 2 * top
    private val wide = w >= 230 && w > h * 1.25f
    /** One row of the home screen. */
    private val low = h < 118
    /** The picture at the front of a widget that is one row tall. */
    private val spot = min(ih, 48f)

    private fun px(dp: Float) = (dp * dots).toInt()
    private fun v(l: Int) = RemoteViews(c.packageName, l)
    /** What the phone makes of a size once the person's own is taken into account, which is less for words that are big already. */
    private fun dp(sp: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, c.resources.displayMetrics) / dots
    private fun line(sp: Float) = dp(sp) * 1.18f
    private fun width(t: String, sp: Float, bold: Boolean = true) = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = dp(sp) * dots; typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT; fontFeatureSettings = "tnum" }.measureText(t) / dots
    /** How many lines it takes. */
    private fun rows(t: String, sp: Float, bold: Boolean, room: Float) = if (t.isEmpty()) 1 else android.text.StaticLayout.Builder.obtain(t, 0, t.length, android.text.TextPaint().apply { textSize = dp(sp) * dots; typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT }, max(1, px(room) - 1)).build().lineCount
    /** The biggest size up to this that fits on one line. */
    private fun fit(t: String, sp: Float, room: Float, least: Float = 13f, bold: Boolean = true): Float {
        var s = sp; repeat(6) { val x = width(t, s, bold) + 2; if (x <= room || s <= least) return s; s = max(least, s * min(0.985f, room / x)) }; return s
    }
    /** The biggest size up to this that fits on so many lines. */
    private fun over(t: String, sp: Float, n: Int, room: Float, least: Float, bold: Boolean = true): Float { var s = sp; while (s > least && rows(t, s, bold, room) > n) s -= 0.5f; return s }
    /** All of it if there is room, or only what comes before the first comma. */
    private fun brief(t: String, room: Float, n: Int = 1) = if (rows(t, 13f, false, room) <= n) t else t.substringBefore(',')

    fun draw(k: Kind): RemoteViews {
        val r = v(R.layout.w_root); val b = android.R.id.background
        r.removeAllViews(b); r.setInt(b, "setBackgroundResource", when (style.back) { "none" -> android.R.color.transparent; "clear" -> if (light) R.drawable.w_light_clear else R.drawable.w_dark_clear; else -> if (light) R.drawable.w_light else R.drawable.w_dark })
        val e = px(edge); r.setViewPadding(b, e, px(top), e, px(top)); r.setOnClickPendingIntent(b, Widgets.open(c, k.to))
        when (k.id) {
            "today" -> today(r, b); "rings" -> rings(r, b); "next" -> next(r, b); "water" -> water(r, b); "food" -> food(r, b); "sleep" -> sleep(r, b); "body" -> body(r, b); "steps" -> steps(r, b); "week" -> week(r, b); "muscles" -> muscles(r, b); "quick" -> quick(r, b); "habits" -> habits(r, b)
            "dash" -> dash(r, b); "shop" -> shop(r, b); "meals" -> meals(r, b); "budget" -> budget(r, b); "month" -> month(r, b); "plan" -> plan(r, b); "ready" -> ready(r, b); "caf" -> caf(r, b); "goals" -> goals(r, b); "live" -> live(r, b); "count" -> count(r, b)
        }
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

    private fun head(icon: Int, t: String, right: String = "", colour: Int = look.mut, drop: Int = 0, room: Float = iw, ink: Int = look.mut) = Bit(v(R.layout.w_head).apply {
        setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", colour)
        setTextViewText(R.id.name, t); setTextColor(R.id.name, ink); setTextViewText(R.id.side, right); setTextColor(R.id.side, look.mut); setViewVisibility(R.id.side, if (right.isEmpty() || width(t, 13f) + width(right, 13f, false) + 40 > room) View.GONE else View.VISIBLE)
    }, max(16f, line(13f)), drop)
    private fun big(t: String, unit: String = "", sp: Float = 30f, room: Float = iw, gap: Float = 4f): Bit {
        val u = if (unit.isEmpty()) 0f else width(unit, 14f, false) + 8; val keep = unit.isNotEmpty() && width(t, 20f) + u <= room; val s = fit(t, sp, room - if (keep) u else 0f)
        return Bit(v(R.layout.w_big).apply { setTextViewText(R.id.big, t); setTextColor(R.id.big, look.ink); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, s); setTextViewText(R.id.unit, if (keep) unit else ""); setTextColor(R.id.unit, look.mut) }, line(s), 0, gap)
    }
    private fun text(t: String, colour: Int = look.mut, size: Float = 13f, lines: Int = 1, drop: Int = 0, gap: Float = 4f, bold: Boolean = false, room: Float = iw): Bit {
        val sp = if (lines == 1) fit(t, size, room, max(10.5f, size * 0.82f).coerceAtMost(size), bold) else size
        val n = if (lines == 1) 1 else min(lines, rows(t, sp, bold, room))
        return Bit(v(if (bold) R.layout.w_bold else R.layout.w_text).apply { setTextViewText(R.id.text, t); setTextColor(R.id.text, colour); setTextViewTextSize(R.id.text, TypedValue.COMPLEX_UNIT_SP, sp); setInt(R.id.text, "setMaxLines", n) }, line(sp) * n, drop, gap)
    }
    /** A name on one line if it will go, a little smaller if need be, and on two if not. */
    private fun title(t: String, sp: Float, room: Float = iw, gap: Float = 5f): Bit { val s = fit(t, sp, room, if (low) 13f else 16f); val one = low || width(t, s) <= room; return text(t, look.ink, if (one) s else over(t, 18f.coerceAtMost(sp), 2, room, 13f), if (one) 1 else 2, gap = gap, bold = true, room = room) }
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
    private fun key(c: Int, n: String, t: String, drop: Int = 0, gap: Float = 7f, room: Float = iw) = Bit(v(R.layout.w_key).apply { val sp = fit("$n$t", 13f, room - 30, 9f); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, sp); setTextViewTextSize(R.id.side, TypedValue.COMPLEX_UNIT_SP, sp); setImageViewBitmap(R.id.img, art.pill(9f, 9f, c)); setTextViewText(R.id.name, n); setTextColor(R.id.name, look.mut); setTextViewText(R.id.side, t); setTextColor(R.id.side, look.ink) }, line(13f), drop, gap)
    /** A ring with a number in the middle of it. */
    private fun dial(size: Float, c: Int, part: Float, icon: Int, t: String, unit: String, say: String): RemoteViews {
        val thick = size * 0.095f; val room = size - thick * 2 - 14; val s = fit(t, size * 0.2f / max(1f, fs * 0.9f), room, 10f); val u = fit(unit, 12f, room * 0.92f, 9f); val has = size > 34 + line(s) + line(u) + thick * 2
        return v(R.layout.w_dial).apply {
            setImageViewBitmap(R.id.img, art.ring(size, thick, c, look.track, part)); setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", c); setViewVisibility(R.id.icon, if (has) View.VISIBLE else View.GONE)
            setTextViewText(R.id.big, t); setTextColor(R.id.big, look.ink); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, s); setTextViewText(R.id.unit, unit); setTextColor(R.id.unit, look.mut); setTextViewTextSize(R.id.unit, TypedValue.COMPLEX_UNIT_SP, u); setViewVisibility(R.id.unit, if (unit.isEmpty() || size < 70) View.GONE else View.VISIBLE)
            setContentDescription(R.id.big, say)
        }
    }
    /** Side by side: something at the front, words in what is left, and something at the end. */
    private fun across(r: RemoteViews, id: Int, lead: RemoteViews?, lw: Float, trail: RemoteViews? = null, tw: Float = 0f, gap: Float = 12f, tall: Float = ih, mid: (Float) -> List<Bit>) {
        val room = iw - (if (lead != null) lw + gap else 0f) - if (trail != null) tw + gap else 0f
        r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); lead?.let { addView(R.id.box, it); addView(R.id.box, side(gap)) }; addView(R.id.box, box(R.layout.w_col, tall, listOf(space) + mid(room) + space)); trail?.let { addView(R.id.box, side(gap)); addView(R.id.box, it) } })
    }
    private fun badge(icon: Int, colour: Int, size: Float = spot, back: Bitmap = art.disc(size, colour)) = v(R.layout.w_badge).apply { setImageViewBitmap(R.id.img, back); setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", colour) }
    /** The same with how far along it is round the edge. */
    private fun gauge(icon: Int, colour: Int, part: Float, size: Float = spot) = badge(icon, colour, size, art.ring(size, size * 0.1f, colour, look.track, part))
    private fun stat(name: String, t: String, each: Float, colour: Int, part: Float?) = v(R.layout.w_stat).apply {
        setTextViewText(R.id.name, name); setTextColor(R.id.name, look.mut); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, fit(name, 12f, each, 9f)); setTextViewText(R.id.big, t); setTextColor(R.id.big, look.ink); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, fit(t, 15f, each, 10f))
        setImageViewBitmap(R.id.img, if (part == null) art.pill(each, 1f, 0) else art.bar(each, 5f, colour, look.track, part))
    }
    private fun stats(l: List<RemoteViews>) = v(R.layout.w_line).apply { removeAllViews(R.id.box); l.forEachIndexed { i, x -> if (i > 0) addView(R.id.box, side(12f)); addView(R.id.box, x) } }
    /** A small round button. */
    private fun round(icon: Int, size: Float, to: android.app.PendingIntent, say: String) = v(R.layout.w_round).apply { setImageViewBitmap(R.id.img, art.pill(size, size, if (style.back == "solid") look.raised else look.track)); setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", look.ink); setOnClickPendingIntent(R.id.btn, to); setContentDescription(R.id.btn, say) }
    /** A line that says one thing and opens its own page. */
    private fun info(icon: Int, colour: Int, name: String, right: String, to: String, drop: Int, tall: Float = max(34f, line(14f) + 12)) = Bit(v(R.layout.w_info).apply {
        setImageViewResource(R.id.icon, icon); setInt(R.id.icon, "setColorFilter", colour); setTextViewText(R.id.name, name); setTextColor(R.id.name, look.ink); val gone = right.isEmpty() || width(name, 14f, false) + width(right, 13f, false) + 40 > iw
        setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, fit(name, 14f, iw - 30 - if (gone) 0f else width(right, 13f, false) + 8, 12f)); setTextViewText(R.id.side, right); setTextColor(R.id.side, look.mut); setViewVisibility(R.id.side, if (gone) View.GONE else View.VISIBLE)
        val e = px((tall - max(18f, line(14f))) / 2).coerceAtLeast(0); setViewPadding(R.id.key, 0, e, 0, e); setOnClickPendingIntent(R.id.key, Widgets.open(c, to)); setContentDescription(R.id.key, if (right.isEmpty()) name else "$right, $name")
    }, tall, drop)
    /** Something to tick, with an amount at the end if there is one. */
    private fun tick(name: String, right: String, on: Boolean, to: String, tall: Float, room: Float, say: String) = Bit(v(R.layout.w_tick).apply {
        val rw = if (right.isEmpty()) 0f else width(right, 13f, false) + 8; val show = right.isNotEmpty() && width(name, 13f, false) * 0.6f + rw + 38 <= room; val left = room - 38 - if (show) rw else 0f; val two = width(name, 15f, false) > left && line(13f) * 2 <= tall
        setImageViewBitmap(R.id.img, art.box(26f, on, Glimpse.GREEN, 0xFFFFFFFF.toInt(), look.mut)); setTextViewText(R.id.name, name); setTextColor(R.id.name, if (on) look.mut else look.ink); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, if (two) over(name, 13f, 2, left, 10.5f, false) else fit(name, 15f, left, 11.5f, false)); setInt(R.id.name, "setMaxLines", if (two) 2 else 1)
        setTextViewText(R.id.side, right); setTextColor(R.id.side, look.mut); setViewVisibility(R.id.side, if (show) View.VISIBLE else View.GONE)
        val e = px((tall - max(26f, if (two) line(13f) * 2 else line(15f))) / 2).coerceAtLeast(0); setViewPadding(R.id.tick, 0, e, 0, e); setContentDescription(R.id.tick, say); setOnClickPendingIntent(R.id.tick, Widgets.tap(c, to))
    }, tall)
    /** Rows of things to tick under a heading, as many as there is room for. */
    private fun ticks(r: RemoteViews, id: Int, icon: Int, name: String, count: String, n: Int, cols: Int, most: Int = 99, row: (Int, Float, Float) -> Bit) {
        val hh = if (low) 0f else max(16f, line(13f)) + 6; val rows = max(1, ((ih - hh) / (if (low) 28f else if (fs > 1.15f) 42f else 38f)).toInt()).coerceAtMost(most)
        val tall = ((ih - hh) / rows).coerceAtMost(if (low) ih else 48f); val on = min(n, rows * cols); val room = (iw - 14 * (cols - 1)) / cols
        val more = if (on < n) "${n - on} more in Ledger" else ""; val right = if (more.isNotEmpty() && width("$name$count, $more", 13f) + 44 <= iw) "$count, $more" else count
        if (!low) stack(r, id, ih, listOf(head(icon, name, right), Bit(v(R.layout.w_gap).apply { setViewPadding(R.id.gap, 0, px(6f), 0, 0) }, 6f)))
        val per = (on + cols - 1) / cols
        if (cols == 1) stack(r, id, ih, List(on) { row(it, tall, room) } + if (low) emptyList() else listOf(space)) else r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); for (i in 0 until cols) { if (i > 0) addView(R.id.box, side(14f)); addView(R.id.box, box(R.layout.w_col, ih, (i * per until min(on, (i + 1) * per)).map { row(it, tall, room) } + if (low) emptyList() else listOf(space))) } })
    }
    /** Rows and columns of names for a widget one row tall, with fewer of them where long ones would be cut. */
    private fun few(names: List<String>): Pair<Int, Int> { val cols = if (iw > 200 && names.size > 1) 2 else 1
        for ((c, r) in listOf(cols to 2, 1 to 2, cols to 1, 1 to 1)) { val room = (iw - 14 * (c - 1)) / c - 40; if (28 * r <= ih && names.take(c * r).all { width(it, 12f, false) <= room || r == 1 && rows(it, 13f, false, room) <= 2 }) return c to r }
        return 1 to 1 }
    private fun none(r: RemoteViews, id: Int, icon: Int, name: String, what: String = if (g.empty || !g.days.any { it.kind.isNotEmpty() }) SETUP else "Nothing logged yet") {
        if (low && iw >= 200) across(r, id, badge(icon, look.mut), spot) { room -> listOf(text(name, gap = 0f, room = room, drop = 1), text(what, look.ink, 15f, 2, gap = 3f, room = room)) }
        else if (low) stack(r, id, ih, listOf(space, head(icon, name, drop = 1), over(what, 15f, max(1, (ih / line(12f)).toInt()), iw, 11f, false).let { s -> text(what, look.ink, if (rows(what, s, false, iw) * line(s) > ih) over(what, 13f, 2, iw, 10f, false) else s, 3, gap = 4f) }, space))
        else stack(r, id, ih, listOf(Bit(badge(icon, look.mut, 44f), 44f, 1), space, text(name, drop = 2), text(what, look.ink, 17f, 4, gap = 4f)))
    }

    private fun tag() = g.day?.top?.ifEmpty { null } ?: "Today"
    /** The sessions after this one, a line each. */
    private fun coming(after: java.time.LocalDate, from: Int, n: Int = 4, skip: Boolean = false): List<Bit> = g.days.filter { it.date > after && (!skip || it.session) }.take(n).mapIndexed { i, d ->
        val day = named(d.date, g.today).let { if (it.length > 8 || iw < 150) d.date.dayOfWeek.getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.UK) else it }
        Bit(v(R.layout.w_key).apply { setImageViewBitmap(R.id.img, art.pill(9f, 9f, if (d.session) look.accent else look.track)); setTextViewText(R.id.name, day); setTextColor(R.id.name, look.mut); setTextViewText(R.id.side, d.big); setTextColor(R.id.side, if (d.session) look.ink else look.mut); setTextViewTextSize(R.id.side, TypedValue.COMPLEX_UNIT_SP, fit(d.big, 13f, iw - 32 - width(day, 13f, false), 10f)) }, line(13f), from + i, 8f)
    }
    private fun left(x: Goal) = if (x.goal > 0) abs(x.left).whole() else x.v.whole()
    private fun day(n: Int): List<RemoteViews> {
        val each = (iw - 12 * (n - 1)) / n; val l = ArrayList<Triple<String, String, Pair<Goal, Int>>>()
        g.kcal?.let { l += Triple(if (it.goal > 0 && it.left < 0) "Over" else if (it.goal > 0) "Food left" else "Food", "${left(it)} kcal".let { t -> if (width(t, 14f) > each) t.removeSuffix(" kcal") else t }, it to Glimpse.GOLD) } ?: g.prot?.let { l += Triple("Protein", "${it.v.whole()} g", it to Glimpse.ORANGE) }
        g.water?.let { l += Triple("Water", "${litres(it.v)} l", it to Glimpse.BLUE) }; g.steps?.let { l += Triple("Steps", it.v.whole(), it to Glimpse.GREEN) }; g.sleep?.let { l += Triple("Sleep", hours(it.h, true), Goal(it.h, it.goal) to Glimpse.VIOLET) }
        val on = l.take(n); val sp = on.minOfOrNull { fit(it.second, 16f, each, 10f) } ?: 16f; return on.map { (a, t, x) -> mini(a, t, each, sp, art.bar(each, 5f, x.second, look.track, x.first.part)) }
    }
    private fun days(l: List<RemoteViews>, drop: Int, gap: Float = 12f) = Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); l.forEachIndexed { i, x -> if (i > 0) addView(R.id.box, side(12f)); addView(R.id.box, x) } }, line(12f) + 2 + line(16f) + 11, drop, gap)

    private fun today(r: RemoteViews, id: Int) {
        if (g.empty) return none(r, id, R.drawable.ic_note, "Ledger", "Open Ledger to see today")
        val d = g.day; val l = g.rings; val say = l.joinToString { "${it.name} ${it.text}" }; val name = d?.big ?: "Nothing planned"
        fun pic(s: Float) = img(art.rings(s, l.map { it.colour to it.part }), s, say, gap = 0f).v
        if (low) {
            val rings = iw >= 200; val x = g.kcal ?: g.prot; val tw = if (g.kcal == null) 62f else 70f; val stat = if (iw > 300 && x != null && line(12f) + line(15f) + 13 <= ih) stat(if (g.kcal == null) "Protein" else if (x.goal > 0 && x.left < 0) "kcal over" else if (x.goal > 0) "kcal left" else "kcal", if (g.kcal == null) "${x.v.whole()} g" else left(x), tw, if (g.kcal == null) Glimpse.ORANGE else Glimpse.GOLD, x.part) else null
            return across(r, id, if (rings) pic(ih) else null, ih, stat, tw) { room -> listOf(text(short(tag(), room), look.accent, 13f, drop = 1, gap = 0f, room = room, bold = true), title(name, 20f, room, 3f)) + if (d?.sub.isNullOrEmpty() || width(d.sub, 13f, false) > room) emptyList() else listOf(text(d.sub, drop = 2, gap = 3f, room = room)) }
        }
        val n = if (iw > 270) 4 else if (iw > 190) 3 else 2; val stats = day(n); val base = if (stats.isEmpty()) 0f else line(12f) + line(16f) + 25
        val s = min(110f, ih - base).let { if (iw < 200 || it < 56) 0f else it }; val room = if (s > 0) iw - s - 14 else iw
        val words = listOf(text(short(tag(), room), look.accent, 13f, drop = 1, gap = 0f, room = room, bold = true), title(name, 24f, room, 4f)) + (if (d?.sub.isNullOrEmpty()) emptyList() else listOf(text(brief(d.sub, room, 2), lines = 2, drop = 4, gap = 5f, room = room))) + if (g.ready != null) listOf(text(g.ready.word, look.ink, drop = 5, gap = 6f, room = room)) else emptyList()
        val both = max(s, words.take(2).sumOf { (it.h + it.gap).toDouble() }.toFloat() + if (words.size > 2) words[2].h + 5 else 0f).coerceAtMost(max(s, ih - base))
        val first = if (s > 0) Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_words, max(s, ih - base - if (h > 260) 120 else 0), words)); addView(R.id.box, side(14f)); addView(R.id.box, pic(s)) }, both) else null
        val tall = h > 260; val more = if (!tall) emptyList() else coming(g.today, 20, 5)
        val rows = (if (first != null) listOf(first) else words) + (if (tall) listOf(space) else emptyList()) + more + (if (stats.isEmpty()) emptyList() else listOf(space, days(stats, 3)))
        stack(r, id, ih, rows)
    }

    private fun rings(r: RemoteViews, id: Int) {
        if (g.empty) return none(r, id, R.drawable.ic_rings, "Rings")
        val l = g.rings; val met = l.count { it.met }; val names = l.maxOf { width(it.name, 13f, false) + width(it.text, 13f) } + 28; val say = l.joinToString { "${it.name} ${it.text}" }; fun pic(s: Float) = img(art.rings(s, l.map { it.colour to it.part }), s, say, gap = 0f)
        val key = line(13f) + 7; val sum = if (met == 5) "All five goals reached" else "goals reached"
        if (low) {
            val each = (iw - ih - 14 - 4 * 8) / 5
            if (iw > 300 && l.all { width(it.name, 10.5f, false) <= each && width(it.text, 12f) <= each + 3 }) r.addView(id, v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, pic(ih).v); for (x in l) { addView(R.id.box, side(if (x === l[0]) 14f else 8f)); addView(R.id.box, mini(x.name, x.text, each, fit(x.text, 14f, each, 11f), art.bar(each, 4f, x.colour, look.track, x.part)).apply { setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, 10.5f) }) } })
            else across(r, id, pic(ih).v, ih) { room -> if (room < 150) listOf(big("$met of 5", "", 21f, room, 0f), text("goals", drop = 1, gap = 1f, room = room)) else listOf(big("$met of 5", if (width("$met of 5 goals reached", 20f) < room) sum else "goals", 24f, room, 0f), text(l.filter { !it.met }.joinToString(", ") { it.name }.let { if (it.isEmpty()) "" else "To go: ${it.lowercase()}" }.takeIf { it.isNotEmpty() && width(it, 13f, false) <= room } ?: "Training, water and more".takeIf { width(it, 13f, false) <= room }.orEmpty(), drop = 1, gap = 3f, room = room)) }
        } else if (wide) {
            val s = min(min(ih, iw * 0.46f), max(ih * 0.4f, iw - 16 - names)); val room = iw - s - 16
            val col = if (ih >= key * 5 - 7) l.mapIndexed { i, x -> key(x.colour, x.name, x.text, room = room, gap = if (i == 0) 0f else min(14f, (ih - line(13f) * 5) / 5)) } else listOf(big("$met of 5", "goals", 24f, room, 2f))
            across(r, id, box(R.layout.w_fix, ih, listOf(pic(s))), s, gap = 16f) { col }
        } else if (ih > iw + key * 5) stack(r, id, ih, listOf(space, pic(min(iw, 260f)), space) + l.map { key(it.colour, it.name, it.text) })
        else { val s = min(iw, ih - line(16f) - 8); stack(r, id, ih, listOf(space, pic(s), space, Bit(box(R.layout.w_fix, line(16f), listOf(Bit(v(R.layout.w_stat).apply { setViewVisibility(R.id.img, View.GONE); setViewVisibility(R.id.name, View.GONE); setTextViewText(R.id.big, "$met of 5 goals"); setTextColor(R.id.big, look.ink) }, line(16f)))).let { x -> v(R.layout.w_row).apply { removeAllViews(R.id.box); setInt(R.id.box, "setGravity", 17); addView(R.id.box, x) } }, line(16f), 0, 6f))) }
    }

    private fun next(r: RemoteViews, id: Int) {
        Turn.of(c)?.takeIf { !it.heat && !it.done }?.let { return timer(r, id, it) }; val live = g.live; if (live != null && !live.done) return going(r, id, live)
        val d = g.next; val now = g.day
        if (d == null) return if (now != null) none(r, id, R.drawable.ic_train, now.big, "Nothing else is planned yet") else none(r, id, R.drawable.ic_train, "Next workout", SETUP)
        val mine = d.date == g.today; val tag = if (mine) d.top.ifEmpty { "Today" } else named(d.date, g.today); val icon = if (d.kind == "run") R.drawable.ic_run else R.drawable.ic_train
        val about = d.sub.ifEmpty { if (mine) "Ready when you are" else d.top }.ifEmpty { "In your plan" }; val today = if (!mine && now?.kind == "rest") "Today is for resting" else if (!mine && now?.kind == "done") "Today’s is done" else ""
        fun words(room: Float, big: Float) = listOf(text(short(tag, room), look.accent, 13f, drop = 1, gap = 0f, room = room, bold = true), title(d.big, big, room, if (low) 3f else 4f), text(brief(about, room, if (low || h < 200) 1 else 2), lines = if (low || h < 200) 1 else 2, drop = 3, gap = if (low) 3f else 5f, room = room))
        val start = { wide: Float, tall: Float -> btn("Start", wide, Widgets.open(c, "train"), tall, "Start ${d.big}", 2) }
        if (low) return if (iw < 200) stack(r, id, ih, listOf(space) + words(iw, 20f) + space) else across(r, id, if (iw > 300) badge(icon, look.accent) else null, spot, if (mine) start(80f, min(46f, ih)).v else null, 80f) { room -> words(room, 20f).let { if (width(about, 13f, false) > room) it.dropLast(1) else it } }
        val after = coming(if (mine) d.date else g.today, 4, if (h > 260) 6 else 3).drop(if (mine) 0 else 1)
        val lead = if (iw >= 200) Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_words, ih, words(iw - 60, 24f))); addView(R.id.box, side(12f)); addView(R.id.box, badge(icon, look.accent, 48f)) }, max(48f, words(iw - 60, 24f).sumOf { (it.h + it.gap).toDouble() }.toFloat())) else null
        val say = if (today.isEmpty()) emptyList() else listOf(text(today, look.ink, 13f, 1, 8, 8f))
        stack(r, id, ih, (if (lead != null) listOf(lead) else words(iw, 23f)) + say + space + after + (if (mine) listOf(if (after.isEmpty()) Bit(v(R.layout.w_gap), 0f) else space, start(iw, 46f)) else emptyList()))
    }
    /** The clock of the workout. The phone moves it by itself, so it is right between one drawing and the next. */
    private fun chron(x: Turn, sp: Float, colour: Int = look.ink, gap: Float = 2f) = Bit(v(R.layout.w_chron).apply {
        val now = System.currentTimeMillis(); val at = android.os.SystemClock.elapsedRealtime(); setTextColor(R.id.time, colour); setTextViewTextSize(R.id.time, TypedValue.COMPLEX_UNIT_SP, sp)
        setChronometerCountDown(R.id.time, x.until > 0); setChronometer(R.id.time, at + (if (x.until > 0) x.until else x.start) - now, null, true)
    }, line(sp), 0, gap)
    /** The open workout with its countdown and buttons; or one that was stopped; or what is next. */
    private fun live(r: RemoteViews, id: Int) {
        Turn.of(c)?.let { return timer(r, id, it) }; g.live?.let { return going(r, id, it) }; val p = g.parked ?: return next(r, id)
        val go = Widgets.open(c, "resume"); r.setOnClickPendingIntent(id, go); val say = "${p.done} of ${p.all} sets done"; val part = Goal(p.done.toDouble(), p.all.toDouble()).part
        if (low) return across(r, id, if (iw >= 260) gauge(R.drawable.ic_train, look.accent, part) else null, spot, if (iw >= 170) btn("Resume", 84f, go, min(46f, ih), "Resume ${p.name}").v else null, 84f) { room -> listOf(text("Stopped", look.accent, 13f, drop = 1, gap = 0f, bold = true, room = room), title(p.name, 19f, room, 3f), text(say, drop = 2, gap = 3f, room = room)) }
        stack(r, id, ih, listOf(text("Stopped part way", look.accent, 13f, drop = 1, gap = 0f, bold = true), title(p.name, 23f, iw, 4f), text(say, drop = 2, gap = 4f), bar(part, look.accent, drop = 3), space, btn("Resume", iw, go, 46f, "Resume ${p.name}")))
    }
    private fun timer(r: RemoteViews, id: Int, x: Turn) {
        r.setOnClickPendingIntent(id, Widgets.open(c, if (x.heat) "heat" else "workout")); val tag = if (x.resting) "Rest" else if (x.holding) x.title else "Workout"; val under = if (x.holding) x.say else x.title
        fun press(wide: Float, tall: Float, n: Int = 2) = x.acts.take(n).let { l -> if (l.isEmpty()) null else if (l.size == 1) btn(l[0].second, wide, Alerts.tap(c, l[0].first), tall) else Bit(v(R.layout.w_line).apply { removeAllViews(R.id.box); val each = (wide - 8) / 2; addView(R.id.box, btn(if (each < 110) "Skip" else l[0].second, each, Alerts.tap(c, l[0].first), tall, l[0].second).v); addView(R.id.box, side(8f)); addView(R.id.box, btn(if (each < 110) "+30 s" else l[1].second, each, Alerts.tap(c, l[1].first), tall, l[1].second).v) }, tall, 0, 10f) }
        val time = { sp: Float, gap: Float -> if (x.held) big("Paused", sp = sp, gap = gap) else chron(x, sp, if (x.until > 0) look.accent else look.ink, gap) }
        if (low) { val b = if (iw >= 190) press(86f, min(46f, ih), 1) else null; return across(r, id, null, 0f, b?.v, 86f) { room -> val all = if (x.holding) "$tag, ${x.say.replaceFirstChar { it.lowercase() }}" else if (x.resting) "Rest, ${x.title}" else x.title; listOf(time(27f, 0f), text(if (width(all, 13f, false) <= room) all else x.title, look.ink, 13f, drop = 1, gap = 2f, room = room), text(if (x.resting) "Next: ${x.plain}" else if (x.holding) x.say else x.plain, drop = 2, gap = 2f, room = room)) } }
        val tall = h > 210; val more = if (x.holding) emptyList() else listOf(text(if (x.resting) "Next: ${x.plain}" else x.plain, drop = 3, gap = 4f, lines = if (tall) 2 else 1))
        stack(r, id, ih, (if (tall && x.acts.isEmpty()) listOf(space) else emptyList()) + listOf(head(if (x.heat) R.drawable.ic_steam else R.drawable.ic_timer, tag, if (x.sum.isEmpty()) "" else "${x.n} of ${x.of} sets", look.accent, 4), time(if (tall) 46f else 34f, 4f), text(under, look.ink, 16f, if (x.holding) 2 else 1, 1, 4f, bold = !x.holding)) + more + space + listOfNotNull(press(iw, 46f)))
    }
    /** Days to go until a race or any date they chose. */
    private fun count(r: RemoteViews, id: Int) {
        val x = g.count ?: return none(r, id, R.drawable.ic_flag, "Countdown", if (g.empty) SETUP else "Choose a date in Settings, Widgets"); val far = x.second.toEpochDay() - g.today.toEpochDay(); val on = x.second.dayOfMonth.toString() + " " + x.second.month.getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.UK)
        val n = if (far == 0L) "Today" else far.toString(); val unit = if (far == 0L) "" else if (far == 1L) "day to go" else "days to go"; val weeks = if (far in 14..400) "${far / 7} weeks" + (if (far % 7 > 0) " and ${far % 7} ${if (far % 7 == 1L) "day" else "days"}" else "") else ""
        if (low) return across(r, id, if (iw >= 200) badge(R.drawable.ic_flag, look.accent) else null, spot) { room -> listOf(big(n, unit, 26f, room, 0f), text(x.first, look.ink, 14f, drop = 1, gap = 2f, bold = true, room = room), text(on, drop = 2, gap = 2f, room = room)) }
        stack(r, id, ih, listOf(Bit(badge(R.drawable.ic_flag, look.accent, 40f), 40f, 4), space, big(n, "", if (h > 230) 64f else (ih * 0.36f / fs).coerceIn(24f, 50f), iw, 4f), text(unit, look.accent, 15f, drop = 0, gap = 0f, bold = true), text(x.first, look.ink, 16f, if (h > 170) 2 else 1, 2, 8f, bold = true), text(on, drop = 3, gap = 3f)) + (if (h > 260 && weeks.isNotEmpty()) listOf(text(weeks, drop = 4, gap = 3f)) else emptyList()))
    }

    /** The workout that is going on now. */
    private fun going(r: RemoteViews, id: Int, x: Live) {
        val go = { wide: Float, tall: Float -> btn("Go back to it", wide, Widgets.open(c, "workout"), tall) }; val what = if (x.over) (if (x.next.isEmpty()) "All sets done" else "Next: ${x.next}") else x.what
        fun words(room: Float) = listOf(text(if (x.over) "Exercise done" else x.place, look.accent, 13f, drop = 1, gap = 0f, room = room, bold = true), title(x.ex, 22f, room, 3f), text(what, lines = 2, drop = 2, gap = 4f, room = room))
        if (low) across(r, id, if (iw >= 200) gauge(R.drawable.ic_train, look.accent, Goal(x.set - 1.0, x.of.toDouble()).part) else null, spot) { words(it) } else stack(r, id, ih, words(iw) + space + go(iw, 46f))
    }

    /** A big glass is said in litres. */
    private val sip get() = if (g.glass >= 1000) "${litres(g.glass.toDouble())} l" else "${g.glass} ml"
    private fun water(r: RemoteViews, id: Int) {
        val x = g.water ?: Goal(0.0, 0.0); val unit = if (x.goal > 0) "of ${x.goal.whole()} ml" else "ml"; val add = Widgets.tap(c, "water/${g.glass}"); val b = "Add ${g.glass} millilitres of water"; val can = x.v >= 1
        val off = min(g.glass.toDouble(), x.v).toInt(); fun undo(s: Float) = round(R.drawable.ic_undo, s, Widgets.tap(c, "water/-$off"), "Take $off millilitres off")
        val say = if (x.goal <= 0) "" else if (x.met) "Goal reached" else "${x.left.whole()} ml to go"; val all = "Water, ${x.v.whole()} $unit"
        if (low) {
            val s = min(46f, ih); val bw = if (iw > 200) 96f else 72f; val add2 = btn(if (bw > 80) "+ $sip" else if (g.glass >= 1000) "+ $sip" else "+ ${g.glass}", bw, add, s, b).v; val both = can && iw > 300
            across(r, id, if (iw > 200) gauge(R.drawable.ic_water, Glimpse.BLUE, x.part) else null, spot, if (both) stats(listOf(undo(s), add2)) else add2, if (both) bw + 12 + s else bw) { room ->
                val two = width(x.v.whole(), 22f) + width(unit, 14f, false) + 8 > room; listOf(big(x.v.whole(), unit, if (two) 21f else 25f, room, 0f)) + if (two) listOf(text(if (width(unit, 13f, false) > room) "of ${litres(x.goal)} l" else unit, drop = 1, gap = 2f, room = room)) else if (say.isEmpty()) emptyList() else listOf(text(say, drop = 1, gap = 2f, room = room)) }
            return
        }
        fun buttons(room: Float, tall: Float): Bit { val u = if (can) tall + 8 else 0f; return Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); if (can) { addView(R.id.box, undo(tall)); addView(R.id.box, side(8f)) }; addView(R.id.box, btn("+ $sip", room - u, add, tall, b).v) }, tall, 0, 10f) }
        if (wide && iw < 270) { val s = min(72f, ih - 60); val room = iw - s - 14; val words = listOf(big(x.v.whole(), "", 32f, room, 0f), text(unit, drop = 1, gap = 1f, room = room))
            return stack(r, id, ih, listOf(space, Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); addView(R.id.box, gauge(R.drawable.ic_water, Glimpse.BLUE, x.part, s).apply { setContentDescription(R.id.img, all) }); addView(R.id.box, side(14f)); addView(R.id.box, box(R.layout.w_words, s, words)) }, s), space, buttons(iw, 48f))) }
        if (wide) { val s = min(ih, iw * 0.42f); val room = iw - s - 18
            across(r, id, dial(s, Glimpse.BLUE, x.part, R.drawable.ic_water, x.v.whole(), unit, all), s, gap = 18f) { listOf(text("Water", look.ink, 20f, bold = true, room = room), text(say, lines = 2, drop = 1, room = room), buttons(room, 48f)) }
        } else {
            val s = min(iw, ih - 48 - 10); if (s >= 104) return stack(r, id, ih, listOf(space, Bit(dial(min(s, 240f), Glimpse.BLUE, x.part, R.drawable.ic_water, x.v.whole(), unit, all), min(s, 240f)), space, buttons(iw, 48f)))
            val need = width(x.v.whole(), 22f) + width(unit, 14f, false) + 8 > iw
            stack(r, id, ih, listOf(head(R.drawable.ic_water, "Water", colour = Glimpse.BLUE, drop = 3), space, big(x.v.whole(), unit, if (need) 28f else 32f)) + (if (need) listOf(text(unit, drop = 1, gap = 1f)) else emptyList()) + listOf(bar(x.part, Glimpse.BLUE, drop = 2, say = say), space, buttons(iw, 46f)))
        }
    }

    private fun food(r: RemoteViews, id: Int) {
        // Someone who has turned calories off sees their protein in the same place.
        val off = g.kcal == null; val x = g.kcal ?: g.prot ?: return none(r, id, R.drawable.ic_kcal, "Food left"); val over = x.goal > 0 && x.left < 0; val n = (if (x.goal > 0 && !off) abs(x.left) else x.v).whole(); val tint = if (off) Glimpse.ORANGE else Glimpse.GOLD
        val unit = if (off) (if (x.goal > 0) "of ${x.goal.whole()} g protein" else "g protein") else if (x.goal <= 0) "kcal today" else if (over) "kcal over" else "kcal left"; val whole = if (off) "Protein, $n $unit" else "$n $unit, ${x.v.whole()} eaten"
        fun left(y: Goal?) = when { y == null -> "None yet"; y.goal <= 0 -> "${y.v.whole()} g"; else -> "${y.v.whole()} of ${y.goal.whole()} g" }
        val m = listOf(Triple("Protein", g.prot, Glimpse.ORANGE), Triple("Carbs", g.carb, Glimpse.BLUE), Triple("Fat", g.fat, Glimpse.GREEN)).filter { it.second != null && !(off && it.second === x) }; val p = g.prot.takeUnless { off }
        val sub = if (p == null) (if (x.met) "Goal reached" else "") else if (p.goal <= 0) "${p.v.whole()} g protein" else if (p.met) "Protein goal reached" else "${p.left.whole()} g protein to go"
        if (low) { val some = iw > 300 && m.isNotEmpty() && line(12f) + line(15f) + 13 <= ih; val each = 40f
            return across(r, id, if (iw >= 200) gauge(R.drawable.ic_kcal, tint, x.part) else null, spot, if (some) stats(m.take(if (fs > 1.15f) 1 else 2).map { (a, y, k) -> stat(a, "${y!!.v.whole()} g", each, k, y.part) }) else null, (if (fs > 1.15f) 1 else min(2, m.size)) * (each + 12) - 12) { room ->
                val two = width(n, 22f) + width(unit, 14f, false) + 8 > room; listOf(big(n, unit, if (two) 22f else 26f, room, 0f)) + if (two) listOf(text(unit, gap = 2f, room = room)) else if (sub.isEmpty() || width(sub, 13f, false) > room) emptyList() else listOf(text(sub, drop = 2, gap = 2f, room = room)) }
        }
        val rows = m.mapIndexed { i, (a, y, k) -> key(k, a, if (y!!.goal > 0) "${y.v.whole()}/${y.goal.whole()} g" else left(y), 3 + i, if (i == 0) 0f else 9f) }
        if (wide) { val s = min(ih, iw * 0.44f); return across(r, id, dial(s, tint, x.part, R.drawable.ic_kcal, n, if (off) "g protein" else unit, whole), s, gap = 18f) { room -> (if (iw - s > 150) m.flatMapIndexed { i, (a, y, k) -> listOf(key(k, a, if (width("$a ${left(y)}", 13f) + 28 <= room) left(y) else "${y!!.v.whole()}/${y.goal.whole()} g", 3 + i, if (i == 0) 0f else 10f, room), bar(y!!.part, k, room, 5f, 6)) } else m.mapIndexed { i, (a, y, k) -> key(k, a, "${y!!.v.whole()} g", 3 + i, if (i == 0) 0f else 12f, room) }).ifEmpty { listOf(text(sub, look.ink, 15f, 3, room = room)) } } }
        val below = rows.sumOf { (it.h + it.gap).toDouble() }.toFloat() + 12; val s = min(iw, ih - below)
        if (s >= 104) return stack(r, id, ih, listOf(space, Bit(dial(min(s, 240f), tint, x.part, R.drawable.ic_kcal, n, if (off) "g protein" else unit, whole), min(s, 240f)), space) + rows)
        val two = width(n, 20f) + width(unit, 14f, false) + 8 > iw
        stack(r, id, ih, listOf(head(R.drawable.ic_kcal, "Food", colour = tint, drop = 1), space, big(n, unit, 32f)) + (if (two) listOf(text(unit, gap = 1f)) else emptyList()) + bar(x.part, tint, drop = 2) + space + rows)
    }

    private val tight get() = fs > 1.1f && ih < 150
    private fun sleep(r: RemoteViews, id: Int) {
        val s = g.sleep ?: return none(r, id, R.drawable.ic_sleep, "Sleep", if (g.empty) SETUP else "No sleep for last night yet")
        val l = listOf(Triple("Deep", Glimpse.VIOLET, s.deep), Triple("REM", Glimpse.BLUE, s.rem), Triple("Light", Glimpse.GREEN, s.light), Triple("Awake", Glimpse.ORANGE, s.awake)).filter { it.third > 0 }
        val times = if (s.from.isNotEmpty() && s.to.isNotEmpty()) "${s.from} to ${s.to}" else ""; val of = if (s.goal > 0) "of ${hours(s.goal)}" else ""
        val top = listOf(head(R.drawable.ic_sleep, "Sleep", if (iw > 200) times else s.score?.let { "Score $it" }?.takeIf { width("Sleep $it", 13f) + 32 < iw }.orEmpty(), Glimpse.VIOLET, 1), space, big(hours(s.h), if (wide && s.score != null && !low) "$of, score ${s.score}".removePrefix(", ") else of, if (low) 22f else if (tight) 24f else 30f, gap = if (low) 3f else 4f))
        val strip = if (s.staged) listOf(img(art.strip(iw, if (low) 8f else if (tight) 10f else 14f, l.map { it.second to it.third }, look.track), if (low) 8f else if (tight) 10f else 14f, "Stages of sleep: " + l.joinToString { "${it.first} ${mins(it.third)}" }, 2, if (tight) 6f else 8f)) else listOf(bar(Goal(s.h, s.goal).part, Glimpse.VIOLET, drop = 2))
        val keys = if (!s.staged || low) emptyList() else if (iw >= 200) listOf(stages(l)) else l.mapIndexed { i, x -> key(x.second, x.first, mins(x.third, true), 3 + i, if (i == 0) 10f else 6f) }
        if (low && iw >= 200) return across(r, id, badge(R.drawable.ic_sleep, Glimpse.VIOLET), spot) { room -> val more = if (times.isNotEmpty() && width(hours(s.h), 23f) + width(times, 14f, false) + 12 <= room) times else of
            listOf(big(hours(s.h), more, 23f, room, 0f), if (s.staged) img(art.strip(room, 10f, l.map { it.second to it.third }, look.track), 10f, "Stages of sleep: " + l.joinToString { "${it.first} ${mins(it.third)}" }, 2, 7f) else bar(Goal(s.h, s.goal).part, Glimpse.VIOLET, room, drop = 2)) }
        if (h > 270) { val s2 = min(min(iw, 230f), ih - top[0].h - strip[0].h - keys.sumOf { (it.h + it.gap).toDouble() }.toFloat() - 40); if (s2 > 110) return stack(r, id, ih, listOf(top[0], space, Bit(dial(s2, Glimpse.VIOLET, Goal(s.h, s.goal).part, R.drawable.ic_sleep, hours(s.h, true), of, "Sleep, ${hours(s.h)} $of"), s2), space) + strip + keys) }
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
        if (low && iw >= 200) { val lw = if (iw > 300) 104f else 76f; val line = pts.size > 1
            return across(r, id, badge(R.drawable.ic_weight, look.accent), spot, if (line) box(R.layout.w_fix, ih, listOf(img(art.line(lw, ih - 16, pts, look.accent, 1.0), ih - 16, "Weight trend, $move", gap = 0f))) else null, lw) { room -> listOf(top[1].let { if (kg != null) big("${kg.one()} kg", if (m.isEmpty()) move else "", 25f, room, 0f) else it }, text(if (m.isEmpty()) "Your weight" else if (width(m.joinToString(", ") { "${it.second} ${it.first.lowercase().removePrefix("body ")}" }, 13f, false) <= room) m.joinToString(", ") { "${it.second} ${it.first.lowercase().removePrefix("body ")}" } else move.ifEmpty { m[0].let { "${it.second} ${it.first.lowercase().removePrefix("body ")}" } }, drop = 1, gap = 3f, room = room)) } }
        if (low) return stack(r, id, ih, listOf(space) + top + (if (m.isEmpty()) emptyList() else listOf(text(m.joinToString(", ") { "${it.second} ${it.first.lowercase().removePrefix("body ")}" }, drop = 2, gap = 2f))) + space)
        if (wide && pts.size > 1 && kg != null && ih - max(16f, line(13f)) - 6 - (if (b?.fat == null && b?.muscle == null) 0f else line(12f) + line(15f) + 14) >= line(24f) + 2) { // The weight has its line beside it, and the rest underneath.
            val lw = iw * 0.46f; val base = if (m.isEmpty()) 0f else line(12f) + 2 + line(15f) + 12; val least = line(26f) + line(13f) + 4
            val has = m.any { it.third != null } && ih - top[0].h - base - 28 - 6 >= least; val tall = min(80f, ih - top[0].h - base - 6 - if (has) 28f else 0f)
            val both = v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_col, tall, listOf(space, big("${kg.one()} kg", "", if (tall < line(32f) + line(13f)) 24f else 32f, iw - lw - 12, 0f), text(move, drop = 1, gap = 2f), space))); addView(R.id.box, side(12f)); if (tall > 26) addView(R.id.box, img(art.line(lw, tall, pts, look.accent, 1.0), tall, "Weight trend, $move").v) }
            return stack(r, id, ih, listOf(top[0], Bit(both, 0f)) + if (m.isEmpty()) emptyList() else listOf(minis(if (has) m else m.map { it.copy(third = null) }, iw, if (has) 22f else 0f, 0)))
        }
        val used = top.sumOf { (it.h + it.gap).toDouble() }.toFloat(); val lines = m.any { it.third != null }; val mini = if (m.isEmpty()) 0f else line(12f) + 2 + line(15f) + 12 + if (lines) 28f else 0f; val free = ih - used - mini - 10
        val big = if (pts.size > 1 && free >= 24) listOf(img(art.line(iw, min(free, if (h > 270) 180f else 90f), pts, look.accent, 1.0), min(free, if (h > 270) 180f else 90f), "Weight trend, $move", 0, 8f)) else emptyList()
        val fits = used + mini <= ih
        stack(r, id, ih, top + big + space + if (m.isEmpty()) emptyList() else listOf(minis(if (fits) m else m.map { it.copy(third = null) }, iw, if (fits && lines) 22f else 0f, 2)))
    }

    private fun steps(r: RemoteViews, id: Int) {
        val x = g.steps ?: return none(r, id, R.drawable.ic_steps, "Steps"); val of = if (x.goal > 0) "of ${x.goal.whole()}" else "today"; val say = if (x.goal <= 0) "" else if (x.met) "Goal reached" else "${x.left.whole()} to go"; val all = "Steps, ${x.v.whole()} $of"
        if (low && iw >= 200) return across(r, id, gauge(R.drawable.ic_steps, Glimpse.GREEN, x.part), spot) { room -> listOf(big(x.v.whole(), "$of steps".takeIf { x.goal > 0 && width(x.v.whole(), 26f) + width(it, 14f, false) + 8 <= room } ?: "steps", 26f, room, 0f)) + if (say.isEmpty()) emptyList() else listOf(text(say, drop = 1, gap = 2f, room = room)) }
        if (low) stack(r, id, ih, listOf(space, big(x.v.whole(), "steps", 26f, gap = 3f), bar(x.part, Glimpse.GREEN, drop = 1, tall = 8f), space))
        else if (wide) { val s = min(ih, iw * 0.42f)
            across(r, id, dial(s, Glimpse.GREEN, x.part, R.drawable.ic_steps, "${(x.part * 100).toInt()}%", "", all), s, gap = 18f) { room -> listOf(text("Steps", gap = 0f, room = room), big(x.v.whole(), "", 34f, room), text(of, room = room), text(say, look.ink, 14f, 2, drop = 1, gap = 8f, room = room)) } }
        else { val s = min(iw, ih); val more = ih - s > line(18f) + 12 && say.isNotEmpty(); stack(r, id, ih, listOf(space, Bit(dial(s, Glimpse.GREEN, x.part, R.drawable.ic_steps, x.v.whole(), of, all), s), space) + if (more) listOf(text(say, look.ink, 16f)) else emptyList()) }
    }

    private fun week(r: RemoteViews, id: Int) {
        val k = g.week ?: return none(r, id, R.drawable.ic_week, "This week"); val names = letters(k, g.today); val n = if (k.goal > 0) "${k.done} of ${k.goal}" else "${k.done}"; val what = if (k.done == 1 && k.goal == 0) "session" else "sessions"; val run = g.streak?.let { if (it == 1) "1 week in a row" else "$it weeks in a row" }.orEmpty()
        fun dots(room: Float, size: Float) = v(R.layout.w_row).apply {
            removeAllViews(R.id.box); for (i in 0..6) addView(R.id.box, v(R.layout.w_day).apply { setTextViewText(R.id.name, names[i]); setTextColor(R.id.name, if (i == k.today) look.ink else look.mut); setImageViewBitmap(R.id.img, art.tick(size, k.days[i], Glimpse.GOLD, if (look.light) look.surface else 0xFF14160F.toInt(), look.track, if (i == k.today) look.accent else null)) })
            setContentDescription(R.id.box, "Sessions this week, ${k.done}" + if (k.goal > 0) " of ${k.goal}" else "")
        }
        if (low) { val lw = if (iw >= 200) max(width(n, 24f), width(what, 13f, false)) + 2 else 0f; val room = iw - if (lw > 0) lw + 16 else 0f; val size = min(room / 7 - 4, ih - line(12f) - 8).coerceIn(14f, 34f)
            val lead = if (lw > 0) v(R.layout.w_stat).apply { setTextViewText(R.id.name, n); setTextColor(R.id.name, look.ink); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, 24f); setTextViewText(R.id.name, android.text.SpannableString(n).apply { setSpan(android.text.style.StyleSpan(Typeface.BOLD), 0, length, 0) }); setTextViewText(R.id.big, android.text.SpannableString(what).apply { setSpan(android.text.style.TypefaceSpan("sans-serif"), 0, length, 0) }); setTextColor(R.id.big, look.mut); setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, 12f); setViewVisibility(R.id.img, View.GONE); if (line(24f) + line(12f) + 4 > ih) setViewVisibility(R.id.big, View.GONE) } else null
            return across(r, id, lead, lw, gap = 16f) { listOf(Bit(dots(it, size), line(12f) + 5 + size)) } }
        val used = max(16f, line(13f)) + line(30f) + 24; val size = min(iw / 7 - 5, ih - used - line(12f) - 14).coerceIn(16f, 42f); val month = g.month?.takeIf { ih - used - line(12f) - size > 170 }
        stack(r, id, ih, listOf(head(R.drawable.ic_week, "This week", if (iw > 200) run else "", look.accent, 1), space, big(n, what, 32f), space, Bit(dots(iw, size), line(12f) + 5 + size, 0, 8f)) + if (month == null) emptyList() else (ih - used - line(12f) - size - 60).let { t -> listOf(space, head(R.drawable.ic_plan, month.title, month.said, drop = 5), img(art.month(iw, t, month, Glimpse.GOLD, look, fs), t, "${month.title}, ${month.said}", 5)) })
    }

    private fun muscles(r: RemoteViews, id: Int) {
        val pic = Store.muscles(c); val names = g.muscles.joinToString(", "); if (pic == null) return none(r, id, R.drawable.ic_body, "Muscle map", if (names.isEmpty()) "Finish a workout and the muscles show here" else names)
        val say = if (names.isEmpty()) "Muscle map, front and back" else "Muscle map: $names"; val what = names.ifEmpty { "Nothing worked this week yet" }
        fun map(w: Float, h: Float) = art.bodies(pic, w, h).let { it.width / min(dots, 3f) to img(it, it.height / min(dots, 3f), say, gap = 0f) }
        if (low || wide) { val (mw, m) = map(if (low) iw else iw * 0.62f, ih); if (iw - mw < 76) return stack(r, id, ih, listOf(space, m, space))
            across(r, id, box(R.layout.w_fix, ih, listOf(m)), mw, gap = 16f) { room -> listOf(text("Muscles", look.accent, 13f, drop = 1, gap = 0f, bold = true, room = room)) + if (low) listOf(text(what, look.ink, 14f, if (line(13f) + 3 + line(14f) * 2 <= ih) 2 else 1, gap = 3f, room = room)) else (g.muscles.take(6).ifEmpty { listOf(what) }).mapIndexed { i, x -> text(x, look.ink, fit(x, 16f, room, 13f), if (names.isEmpty()) 4 else 1, 2 + i, 6f, room = room) } }
        } else { val base = line(13f) * 2 + 10; val (_, m) = map(iw, ih - base); stack(r, id, ih, listOf(space, m, space, text(what, look.ink, 13f, 2, drop = 2, gap = 8f))) }
    }

    private fun quick(r: RemoteViews, id: Int) {
        val e = px(if (h < 84) 8f else 10f); r.setViewPadding(id, e, e, e, e); val gap = 8f; val row = w > h * 2.2f || h < 116; val iw = w - 20; val ih = h - if (h < 84) 16 else 20; val many = ((iw + gap) / (44 + gap)).toInt().coerceIn(2, 4).coerceAtMost(g.quick.size); val cw = if (row) (iw - gap * (many - 1)) / many else (iw - gap) / 2; val ch = if (row) ih else (ih - gap) / 2
        val all = QUICK.filter { it[0] in g.quick }.sortedBy { g.quick.indexOf(it[0]) }.ifEmpty { QUICK.take(4) }
        val l = all.take(if (row) many else 4); fun words(n: Int) = l.map { it[n] as String }
        /** The biggest that fits: every name in full on one line, in full on two, or in a word. */
        fun size(n: Int, lines: Int): Float { val s = words(n).flatMap { if (lines == 1) listOf(it) else it.split(' ') }.minOf { fit(it, 13f, cw - 10, 1f) }; return if (s >= 11f && ch >= 24 + 5 + line(s) * lines + 4) s else 0f }
        val pick = listOf(1 to 1, 1 to 2, 3 to 1).map { (n, k) -> n to size(n, k) }.firstOrNull { it.second > 0 }; val name = pick?.first ?: 0
        fun cell(x: List<Any>) = v(R.layout.w_act).apply {
            setInt(R.id.act, "setBackgroundResource", if (light) R.drawable.w_cell_light else R.drawable.w_cell_dark); setImageViewResource(R.id.icon, x[2] as Int); setInt(R.id.icon, "setColorFilter", look.accent); setTextViewText(R.id.name, x[max(1, name)] as String); setTextColor(R.id.name, look.ink); if (pick != null) setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, pick.second)
            setViewVisibility(R.id.name, if (name > 0) View.VISIBLE else View.GONE); setContentDescription(R.id.act, x[1] as String); setOnClickPendingIntent(R.id.act, Widgets.open(c, x[0] as String))
        }
        fun line(x: List<List<Any>>) = v(R.layout.w_rowfill).apply { removeAllViews(R.id.box); x.forEachIndexed { i, y -> if (i > 0) addView(R.id.box, side(gap)); addView(R.id.box, cell(y)) } }
        if (row || l.size < 3) r.addView(id, line(l)) else { r.addView(id, line(l.take(2))); r.addView(id, v(R.layout.w_gap).apply { setViewPadding(R.id.gap, 0, px(gap), 0, 0) }); r.addView(id, line(l.drop(2))) }
    }

    private fun habits(r: RemoteViews, id: Int) {
        val l = g.habits; if (l.isEmpty()) return none(r, id, R.drawable.ic_habit, "Habits", "Start a challenge in Ledger")
        val todo = l.sortedBy { it.done }; val (few, most) = if (low) few(todo.map { it.name }) else (if (iw >= 290) 2 else 1) to 99; val room = if (low) most else ((ih - line(13f) - 6) / 38).toInt(); val on = if (l.size <= room * few) l else todo
        ticks(r, id, R.drawable.ic_habit, "Habits", "${l.count { it.done }} of ${l.size}", l.size, few, most) { i, tall, wide -> val x = on[i]; tick(x.name, "", x.done, "habit/${if (x.done) "off" else "on"}/${android.net.Uri.encode(x.id)}", tall, wide, "${x.name}, ${if (x.done) "done. Tap to undo" else "not done yet. Tap to tick"}") }
    }

    private fun shop(r: RemoteViews, id: Int) {
        val s = g.shop ?: return none(r, id, R.drawable.ic_shop, "Shopping list", if (g.empty) SETUP else "Nothing on the list yet")
        if (s.left == 0) return none(r, id, R.drawable.ic_done, "Shopping list", "Everything is in the basket")
        val (few, most) = if (low) few(s.items.map { it.name }) else (if (iw >= 330) 2 else 1) to 99
        ticks(r, id, R.drawable.ic_shop, if (iw < 170) "Shopping" else "Shopping list", "${s.got} of ${s.n}", s.items.size, few, most) { i, tall, wide -> val x = s.items[i]; tick(x.name, x.amount, x.got, "shop/${if (x.got) "off" else "on"}/${android.net.Uri.encode(x.k)}", tall, wide, listOf(x.name, x.amount, if (x.got) "got. Tap to undo" else "to get. Tap to tick").filter { it.isNotEmpty() }.joinToString(", ")) }
    }

    private fun meals(r: RemoteViews, id: Int) {
        val l = g.meals; val m = g.meal ?: return none(r, id, R.drawable.ic_meal, "Meals today", if (g.empty) SETUP else "Nothing planned to eat today"); r.setOnClickPendingIntent(id, Widgets.open(c, m.to))
        val tag = m.slot.ifEmpty { "Next meal" } + if (m.done) ", eaten" else ""
        if (low) return across(r, id, if (iw >= 200) badge(R.drawable.ic_meal, look.accent) else null, spot) { room -> listOf(text(tag, look.accent, 13f, drop = 1, gap = 0f, bold = true, room = room), if (width(m.name, 16f) > room && ih >= line(15f) * 2) text(m.name, look.ink, 15f, 2, gap = 3f, bold = true, room = room) else title(m.name, 19f, room, 3f)) + if (m.about.isEmpty()) emptyList() else listOf(text(m.about, drop = 2, gap = 3f, room = room)) }
        val least = line(12f) + line(15f) + 12; val rows = ((ih - max(16f, line(13f))) / least).toInt()
        if (l.size == 1 || rows < 2 || iw < 170) return stack(r, id, ih, listOf(Bit(badge(R.drawable.ic_meal, look.accent, 40f), 40f, 3), space, text(tag, look.accent, 13f, gap = 6f, bold = true), title(m.name, 21f, iw, 3f), text(brief(m.about, iw), drop = 1, gap = 4f)))
        val on = if (l.size <= rows) l else l.sortedBy { it.done }.take(rows)
        val tall = ((ih - max(16f, line(13f)) - 8) / on.size - 3).coerceIn(least, 72f)
        fun row(x: Meal): Bit { val say = x.kcal?.let { "${it.toDouble().whole()} kcal" } ?: x.mins?.let { mins(it) } ?: ""; val full = iw - 36; val with = full - width(say, 13f, false) - 10; val side = if (width(x.name, 13f) <= with) say else ""; val room = if (side.isEmpty()) full else with; val sp = fit(x.name, 15f, room, 12.5f)
            return Bit(v(R.layout.w_info).apply { setImageViewResource(R.id.icon, if (x.done) R.drawable.ic_done else R.drawable.ic_meal); setInt(R.id.icon, "setColorFilter", if (x.done) Glimpse.GREEN else if (x === m) look.accent else look.mut); val e = px((tall - line(12f) - line(15f)) / 2)
                setViewPadding(R.id.key, 0, e, 0, e); setInt(R.id.name, "setMaxLines", 2); setTextViewText(R.id.name, android.text.SpannableStringBuilder().append(x.slot.ifEmpty { "Meal" }, android.text.style.RelativeSizeSpan(0.85f), 0).append("\n").append(short(x.name, sp, room), android.text.style.StyleSpan(Typeface.BOLD), 0).apply { setSpan(android.text.style.RelativeSizeSpan(dp(sp) / dp(14f)), length - short(x.name, sp, room).length, length, 0) }); setTextColor(R.id.name, if (x.done) look.mut else look.ink); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, 14f)
                setTextViewText(R.id.side, side); setTextColor(R.id.side, look.mut); setOnClickPendingIntent(R.id.key, Widgets.open(c, x.to)); setContentDescription(R.id.key, listOf(x.slot, x.name, x.about, if (x.done) "eaten" else "").filter { it.isNotEmpty() }.joinToString(", ")) }, tall) }
        val some = l.mapNotNull { it.kcal }.sum(); stack(r, id, ih, listOf(head(R.drawable.ic_meal, "Meals today", if (some > 0) "${some.toDouble().whole()} kcal" else "", look.accent, 1), if (tall > 70) Bit(v(R.layout.w_gap), 0f, 0, 8f) else space) + on.map { row(it) } + space)
    }
    /** Cut at a word where there is no room for all of it, so it never stops in the middle of one. */
    private fun short(t: String, sp: Float, room: Float): String { if (width(t, sp) <= room) return t; var s = t; while (' ' in s && width(s, sp) > room) s = s.substringBeforeLast(' '); return s.trimEnd(',', '-', '&').removeSuffix(" with").removeSuffix(" and").trim() }

    private fun budget(r: RemoteViews, id: Int) {
        val b = g.budget ?: return none(r, id, R.drawable.ic_money, "Food budget", if (g.empty) SETUP else "Set a weekly food budget in Ledger"); val tint = Glimpse.GREEN
        val used = if (b.goal > 0) "${money(b.spent)} of ${money(b.goal)} spent" else "${money(b.spent)} spent"; val days = b.days?.let { if (it == 0) "Last day" else if (it == 1) "1 day to go" else "$it days to go" }.orEmpty()
        if (low) return across(r, id, if (iw >= 200) gauge(R.drawable.ic_money, tint, b.part) else null, spot) { room -> val one = width(b.big, 25f) + width(b.rest, 14f, false) + 8 <= room; val s2 = if (line(23f) + line(13f) + 3 <= ih) 23f else 18f; listOf(big(b.big, if (one) b.rest else "", if (one) 25f else s2, room, 0f), text(if (!one) b.rest else if (width("$used, $days", 13f, false) <= room && days.isNotEmpty()) "$used, ${days.lowercase()}" else used, drop = 1, gap = 3f, room = room)) }
        if (wide) { val s = min(ih, iw * 0.4f); return across(r, id, gauge(R.drawable.ic_money, tint, b.part, s), s, gap = 18f) { room -> listOf(text("Food budget", gap = 0f, drop = 3, room = room), big(b.big, "", 32f, room), text(b.rest, look.ink, 14f, 2, room = room), text(used, drop = 1, gap = 8f, lines = 2, room = room), text(days, drop = 2, room = room)) } }
        if (h > 270) { val s = min(min(iw, 230f), ih - line(13f) * 4 - 50); if (s > 110) return stack(r, id, ih, listOf(head(R.drawable.ic_money, "Food budget", colour = tint, drop = 1), space, Bit(dial(s, tint, b.part, R.drawable.ic_money, b.big, b.rest, "Food budget, ${b.big} ${b.rest}"), s), space, text(used, look.ink, 14f, 2), text(days, drop = 2, gap = 3f))) }
        stack(r, id, ih, listOf(head(R.drawable.ic_money, "Food budget", colour = tint, drop = 1), space, big(b.big, "", 34f), text(b.rest, look.ink, 14f, 2, gap = 2f), bar(b.part, tint, tall = 9f), text(used, drop = 2, gap = 8f, lines = 2), text(days, drop = 3, gap = 3f), space))
    }

    private fun month(r: RemoteViews, id: Int) {
        val m = g.month ?: return none(r, id, R.drawable.ic_week, "Month", if (g.empty) SETUP else "Log a workout and it shows here"); val say = "${m.title}, ${m.said}"
        if (low) return across(r, id, if (iw >= 200) badge(R.drawable.ic_week, look.accent) else null, spot) { room -> listOf(text(m.title, look.accent, 13f, gap = 0f, bold = true, room = room), big("${m.on}", (if (m.on == 1) "day trained" else "days trained").let { if (width("${m.on}", 20f) + width(it, 14f, false) + 8 <= room) it else it.substringBefore(' ') }, 25f, room, 2f)) }
        if (wide && ih < 200) { val mw = min(iw * 0.64f, ih * 1.35f); return across(r, id, box(R.layout.w_fix, ih, listOf(img(art.month(mw, ih, m, Glimpse.GOLD, look, fs), ih, say, gap = 0f))), mw, gap = 16f) { room -> listOf(text(m.title, look.accent, fit(m.title, 14f, room, 10f), gap = 0f, bold = true, room = room), big("${m.on}", "", 36f, room, 2f), text(if (m.on == 1) "day trained" else "days trained", look.ink, 14f, 2, gap = 2f, room = room)) } }
        val hh = max(16f, line(13f)); val tall = min(ih - hh - 10, iw * 1.05f)
        stack(r, id, ih, listOf(head(R.drawable.ic_week, m.title, m.said, look.accent, ink = look.ink), space, img(art.month(iw, tall, m, Glimpse.GOLD, look, fs), tall, say), space))
    }

    private fun plan(r: RemoteViews, id: Int) {
        val p = g.plan ?: return none(r, id, R.drawable.ic_plan, "Your plan", if (g.empty) SETUP else "Choose a plan in Ledger"); val far = if (p.weeks > 0) p.week.toFloat() / p.weeks else p.part
        if (low) return across(r, id, if (iw >= 200) gauge(R.drawable.ic_plan, look.accent, p.part) else null, spot) { room -> listOf(text(p.at, look.accent, 13f, gap = 0f, bold = true, room = room), title(p.name, 19f, room, 3f), text(if (width(p.count, 13f, false) <= room) p.count else "${p.done} of ${p.total}", drop = 2, gap = 3f, room = room)) }
        val way = if (p.weeks in 2..30) img(art.steps(iw, 10f, p.weeks, p.week, look.accent, look.track), 10f, p.at, gap = 10f) else bar(far, look.accent, tall = 10f)
        stack(r, id, ih, listOf(head(R.drawable.ic_plan, "Your plan", colour = look.accent, drop = 2), space, title(p.name, 24f), text(p.at, look.accent, 14f, gap = 3f, bold = true), way, text(p.count, drop = 1, gap = 8f, lines = 2), space) + coming(g.today, 5, 5, true) + (g.month?.takeIf { h > 330 }?.let { m -> val s = min(iw * 0.8f, ih - 215); listOf(space, head(R.drawable.ic_week, m.title, m.said, drop = 9), img(art.month(iw, s, m, Glimpse.GOLD, look, fs), s, "${m.title}, ${m.said}", 9)) } ?: emptyList()))
    }

    private fun caf(r: RemoteViews, id: Int) {
        val x = g.caf ?: return none(r, id, R.drawable.ic_caf, "Caffeine", if (g.empty) SETUP else "Add a drink to see how long it stays"); val tint = Glimpse.ORANGE; val now = x.level.whole(); val bed = "${x.left.whole()} mg left at ${x.bedtime}"
        if (low) return across(r, id, if (iw >= 200) badge(R.drawable.ic_caf, tint) else null, spot) { room -> val all = width(now, 20f) + 8 + width("mg in you now", 14f, false) <= room; listOf(if (all) big(now, "mg in you now", 24f, room, 0f) else big("$now mg", "", 24f, room, 0f), text(bed, drop = 1, gap = 2f, room = room)) }
        val used = max(16f, line(13f)) + line(34f) + line(13f) + 20; val tall = min(ih - used, 190f)
        stack(r, id, ih, listOf(head(R.drawable.ic_caf, "Caffeine", colour = tint, drop = 2), space, big(now, if (iw >= 190) "mg in you now" else "mg now", 34f)) + (if (tall >= 30) listOf(img(art.fade(iw, tall, x, tint, Glimpse.VIOLET, look), tall, "$now milligrams now, $bed", 3)) else emptyList()) + listOf(text(bed, look.ink, 13f, 2, gap = 7f), space))
    }

    private fun mark(a: Aim) = when (a.kind) { "lift" -> R.drawable.ic_train to look.accent; "kg" -> R.drawable.ic_weight to Glimpse.GOLD; "run" -> R.drawable.ic_run to Glimpse.BLUE; "ride" -> R.drawable.ic_ride to Glimpse.BLUE; "days" -> R.drawable.ic_week to Glimpse.GREEN; "steps" -> R.drawable.ic_steps to Glimpse.BLUE; "sleep" -> R.drawable.ic_sleep to Glimpse.VIOLET; "prot" -> R.drawable.ic_protein to Glimpse.ORANGE; "water" -> R.drawable.ic_water to Glimpse.BLUE; else -> R.drawable.ic_goal to look.accent }
    private fun goals(r: RemoteViews, id: Int) {
        val l = g.aims; val a = l.firstOrNull() ?: return none(r, id, R.drawable.ic_goal, "Your goals", if (g.empty) SETUP else "Set a goal in Ledger"); fun said(x: Aim) = if (x.done || x.now.isEmpty() || x.now == x.to) x.say.ifEmpty { x.short } else if (x.say.isEmpty()) "${x.now} now" else if (x.say.startsWith("Average")) "${x.now} on average" + x.say.removePrefix("Average") else "${x.now} now, ${x.say.replaceFirstChar { it.lowercase() }}"
        if (low) { val (i, c) = mark(a); return across(r, id, if (iw >= 200) gauge(i, c, a.part) else null, spot) { room -> listOf(if (width(a.name, 13f) + 3 <= room || line(10f) * 2 > ih) title(a.name, 18f, room, 0f) else text(a.name, look.ink, over(a.name, 15f * min(1f, (ih - 1) / (line(15f) * 2)), 2, room - 2, 10f), 2, gap = 0f, bold = true, room = room), text(said(a).let { if (width(it, 13f, false) <= room) it else a.short }, drop = 1, gap = 3f, room = room)) } }
        /** Its name on one line, or on two if it is long, and how tall that is. */
        class Row(val x: Aim) { val room = iw - 26; val one = width(x.name, 11.5f) + 3 <= room; val sp = if (one) fit(x.name, 14f, room, 11.5f) else over(x.name, 13f, 2, room - 2, 9f); val lines = if (one) 1 else rows(x.name, sp, true, room - 2).coerceAtMost(2); val h = line(sp) * lines + 13 }
        val hh = max(16f, line(13f)); val all = l.map { Row(it) }; var n = 0; var used = 0f; while (n < all.size && (n == 0 || used + all[n].h + 13 <= ih - hh)) used += all[n++].h + 13; val more = ih - hh - used >= n * (line(12f) + 2); fun small(x: Aim) = said(x).let { if (width(it, 12f, false) <= iw) it else x.short }
        stack(r, id, ih, listOf(head(R.drawable.ic_goal, if (width("Your goals", 13f) + 26 > iw) "Goals" else "Your goals", if (n < l.size) "${l.size - n} more in Ledger" else "", look.accent)) + all.take(n).flatMap { y -> val x = y.x; val (i, c) = mark(x); val right = if (more) "" else x.short; val rw = if (right.isEmpty()) 0f else width(right, 13f, false) + 14; val show = right.isNotEmpty() && y.one && width(x.name, 11.5f) + rw + 3 <= y.room
            val top = Bit(v(R.layout.w_head).apply { setImageViewResource(R.id.icon, i); setInt(R.id.icon, "setColorFilter", c); setTextViewText(R.id.name, x.name); setTextColor(R.id.name, look.ink); setInt(R.id.name, "setMaxLines", y.lines); setTextViewTextSize(R.id.name, TypedValue.COMPLEX_UNIT_SP, if (show) fit(x.name, y.sp, y.room - rw, 11.5f) else y.sp); setTextViewText(R.id.side, right); setTextColor(R.id.side, look.mut); setViewVisibility(R.id.side, if (show) View.VISIBLE else View.GONE) }, y.h - 13)
            listOf(space, top, img(art.bar(iw, 7f, c, look.track, x.part), 7f, "${x.name}, ${said(x)}", gap = 6f)) + if (more) listOf(text(small(x), size = 12f, gap = 4f)) else emptyList() } + space)
    }

    private fun ready(r: RemoteViews, id: Int) {
        val x = g.ready ?: return none(r, id, R.drawable.ic_ready, "Recovery", if (g.empty) SETUP else "Sleep and heart rate fill this in"); val s = g.sleep; val tint = Glimpse.GREEN
        if (low) return across(r, id, if (iw >= 200) badge(R.drawable.ic_ready, tint) else null, spot) { room -> val sp = if (line(20f) + line(12f) * 2 + 3 <= ih) 12f else 11f; val fits = x.line.isNotEmpty() && rows(x.line, sp, false, room) <= 2 && line(20f) + 3 + line(sp) * rows(x.line, sp, false, room) <= ih + 1; listOf(title(x.word, 20f, room, 0f)) + if (fits) listOf(text(x.line, size = sp, lines = 2, drop = 1, gap = 3f, room = room)) else if (s != null) listOf(text("Slept ${hours(s.h)}", drop = 1, gap = 3f, room = room)) else emptyList() }
        val l = if (s == null) emptyList() else listOf(Glimpse.VIOLET to s.deep, Glimpse.BLUE to s.rem, Glimpse.GREEN to s.light, Glimpse.ORANGE to s.awake)
        val night = if (s == null) emptyList() else listOf(key(Glimpse.VIOLET, "Sleep", hours(s.h), 3, 10f), if (s.staged) img(art.strip(iw, 10f, l, look.track), 10f, "Stages of sleep", 4, 7f) else bar(Goal(s.h, s.goal).part, Glimpse.VIOLET, drop = 4)) + if (h > 260 && s.staged) l.zip(listOf("Deep", "REM", "Light", "Awake")).map { (x, n) -> key(x.first, n, mins(x.second, true), 6, 9f) } else emptyList()
        stack(r, id, ih, listOf(head(R.drawable.ic_ready, "Recovery", colour = tint, drop = 5), if (h > 260) Bit(v(R.layout.w_gap), 0f, 0, 8f) else space, title(x.word, 27f), text(x.line, size = 14f, lines = 4, drop = 1, gap = 5f), space) + night)
    }

    /** The whole day. What matters least is left out first when it is made smaller. */
    private fun dash(r: RemoteViews, id: Int) {
        if (low && g.live?.done == false) return going(r, id, g.live); if (g.empty || low || iw < 200) return today(r, id); val d = g.day; val live = g.live?.takeIf { !it.done }; val go = d?.session == true || live != null; val bw = 76f; val room = if (go) iw - bw - 12 else iw
        val words = listOf(text(short(if (live != null) live.place else tag(), room), look.accent, 13f, gap = 0f, bold = true, room = room), title(live?.ex ?: d?.big ?: "Nothing planned", 23f, room, 3f), text(brief(live?.what ?: d?.sub.orEmpty(), room, 2), gap = 4f, lines = 2, drop = 1, room = room)).let { if (live?.what.orEmpty().isEmpty() && d?.sub.isNullOrEmpty()) it.take(2) else it }
        val hh = max(if (go) 44f else 0f, words.sumOf { (it.h + it.gap).toDouble() }.toFloat()).coerceAtMost(ih); val head = Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); addView(R.id.box, box(R.layout.w_words, ih, words)); if (go) { addView(R.id.box, side(12f)); addView(R.id.box, btn(if (live != null) "Go back" else "Start", bw, Widgets.open(c, if (live != null) "workout" else "train"), 44f, if (live != null) "Go back to your workout" else "Start ${d?.big}").v) } }, hh)
        val l = g.rings; val kh = line(13f) * 5 + 28; val s = min(150f, max(kh, min(iw * 0.4f, ih * 0.36f))); val keys = l.mapIndexed { i, x -> key(x.colour, x.name, x.text, gap = if (i == 0) 0f else 7f, room = iw - s - 18) }
        val rings = Bit(v(R.layout.w_row).apply { removeAllViews(R.id.box); addView(R.id.box, img(art.rings(s, l.map { it.colour to it.part }), s, l.joinToString { "${it.name} ${it.text}" }).v); addView(R.id.box, side(18f)); addView(R.id.box, box(R.layout.w_words, 300f, keys)) }, s, 0, 12f)
        val more = ArrayList<Bit>()
        g.kcal?.let { more += info(R.drawable.ic_kcal, Glimpse.GOLD, "${left(it)} ${if (it.goal <= 0) "kcal eaten" else if (it.left < 0) "kcal over" else "kcal left"}", "Food", "food", 3) }
        g.meal?.let { more += info(R.drawable.ic_meal, Glimpse.ORANGE, short(it.name, 14f, iw - 100), it.slot, it.to, 4) }
        g.ready?.let { more += info(R.drawable.ic_ready, Glimpse.GREEN, it.word, "Recovery", "ready", 5) }
        g.week?.let { more += info(R.drawable.ic_week, look.accent, if (it.goal > 0) "${it.done} of ${it.goal} sessions" else if (it.done == 1) "1 session" else "${it.done} sessions", "This week", "week", 6) }
        g.shop?.takeIf { it.left > 0 }?.let { more += info(R.drawable.ic_shop, Glimpse.BLUE, if (it.left == 1) "1 thing to get" else "${it.left} things to get", "Shopping", "shopping", 7) }
        g.budget?.let { more += info(R.drawable.ic_money, Glimpse.GREEN, it.word.ifEmpty { "${it.big} ${it.rest}" }, "Food budget", "budget", 8) }
        g.kg?.let { more += info(R.drawable.ic_weight, look.accent, "${it.one()} kg", "Weight", "wellbeing", 9) }
        g.plan?.let { more += info(R.drawable.ic_plan, look.accent, it.at, short(it.name, 13f, iw * 0.45f), "train", 10) }
        if (ih < hh + s + 12) return stack(r, id, ih, listOf(head, space) + (day(if (iw > 270) 4 else 3).takeIf { it.isNotEmpty() }?.let { listOf(days(it, 1)) } ?: emptyList()))
        stack(r, id, ih, listOf(head, space, rings, Bit(v(R.layout.w_gap), 0f), space) + more)
    }
    companion object {
        const val SETUP = "Open Ledger to set this up"
        /** The page it opens, its name, its picture and its name in a word. The pages keep the same list, in js/lib/widget.js. */
        val QUICK = listOf(listOf("train", "Workout", R.drawable.ic_train, "Workout"), listOf("scan", "Scan food", R.drawable.ic_scan, "Scan"), listOf("add", "Add food", R.drawable.ic_add, "Food"), listOf("record", "Record a run", R.drawable.ic_run, "Run"),
            listOf("heat", "Sauna and steam", R.drawable.ic_steam, "Sauna"), listOf("calm", "Breathe", R.drawable.ic_calm, "Breathe"), listOf("caffeine", "Caffeine", R.drawable.ic_caf, "Caffeine"), listOf("shopping", "Shopping list", R.drawable.ic_shop, "Shopping"), listOf("wellbeing", "Water and sleep", R.drawable.ic_water, "Wellbeing"), listOf("search", "Search or log", R.drawable.ic_find, "Search"))
    }
}
