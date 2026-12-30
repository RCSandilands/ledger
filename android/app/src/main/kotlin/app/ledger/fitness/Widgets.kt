package app.ledger.fitness

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.app.WallpaperColors
import android.app.WallpaperManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.util.SizeF
import android.widget.RemoteViews
import androidx.core.os.BundleCompat
import java.io.File
import org.json.JSONObject

/** What the pages last said, and what has been tapped since. */
object Store {
    private fun p(c: Context) = c.getSharedPreferences("glance", Context.MODE_PRIVATE)
    private fun map(c: Context) = File(c.filesDir, "map.png")
    /** Before version 2.1 the list of days was kept with the reminders. */
    private fun raw(c: Context) = p(c).getString("now", null) ?: c.getSharedPreferences("alerts", Context.MODE_PRIVATE).getString("glance", null)
    private fun taps(c: Context) = Taps(p(c).getString("taps", null))
    @Synchronized fun glimpse(c: Context) = Glimpse(raw(c), taps(c).shown)
    @Synchronized fun pack(c: Context) = Post.pack(raw(c), taps(c), Runs.had(c))
    @Synchronized fun said(c: Context, json: String) {
        Glimpse.map(json)?.let { b64 -> runCatching { if (b64.isEmpty()) map(c).delete() else { val part = File(c.filesDir, "map.part"); part.writeBytes(Base64.decode(b64.substringAfter(','), Base64.DEFAULT)); part.renameTo(map(c)) } } }
        p(c).edit().putString("now", Glimpse.plain(json)).putString("taps", taps(c).apply { settle() }.toString()).commit()
        heard.incrementAndGet()
    }
    @Synchronized fun tap(c: Context, t: JSONObject): Boolean { val l = taps(c); val new = l.add(t); p(c).edit().putString("taps", l.toString()).commit(); return new }
    @Synchronized fun take(c: Context): String { val l = taps(c); val out = l.take(); return if (out == "[]" || p(c).edit().putString("taps", l.toString()).commit()) out else "[]" }
    /** Counts up each time the pages say how things stand, so a tap from the watch can wait for its answer. */
    val heard = java.util.concurrent.atomic.AtomicInteger()
    /** How one widget was chosen to look. */
    fun style(c: Context, id: Int): Style { val p = c.getSharedPreferences("looks", Context.MODE_PRIVATE); return Style(p.getString("bg$id", null) ?: "solid", p.getBoolean("plain$id", false), p.getInt("tint$id", 0)) }
    fun style(c: Context, id: Int, s: Style?) { c.getSharedPreferences("looks", Context.MODE_PRIVATE).edit().run { if (s == null) remove("bg$id").remove("plain$id").remove("tint$id") else putString("bg$id", s.back).putBoolean("plain$id", s.plain).putInt("tint$id", s.tint) }.commit() }
    fun muscles(c: Context): Bitmap? = map(c).takeIf { it.exists() }?.let { BitmapFactory.decodeFile(it.path) }
}

/** The background is solid, clear or none. Plain leaves out the chosen colour, and a tint takes its place on this widget alone. */
class Style(val back: String = "solid", val plain: Boolean = false, val tint: Int = 0)

/** One of the widgets: the name the pages know it by, its class and the size it is to begin with. */
class Kind(val id: String, val at: Class<out Board>, val w: Float, val h: Float, val to: String)

object Widgets {
    val KINDS = listOf(
        Kind("today", Glance::class.java, 340f, 80f, "today"), Kind("rings", RingsWidget::class.java, 160f, 180f, "today"), Kind("next", NextWidget::class.java, 250f, 180f, "train"), Kind("water", WaterWidget::class.java, 160f, 180f, "today"),
        Kind("food", FoodWidget::class.java, 160f, 180f, "food"), Kind("sleep", SleepWidget::class.java, 250f, 180f, "sleep"), Kind("body", BodyWidget::class.java, 250f, 180f, "wellbeing"), Kind("steps", StepsWidget::class.java, 160f, 180f, "wellbeing"),
        Kind("week", WeekWidget::class.java, 340f, 180f, "week"), Kind("muscles", MusclesWidget::class.java, 250f, 180f, "progress"), Kind("quick", QuickWidget::class.java, 340f, 90f, "today"), Kind("habits", HabitsWidget::class.java, 250f, 180f, "challenges"),
        Kind("dash", DashWidget::class.java, 340f, 380f, "today"), Kind("shop", ShopWidget::class.java, 250f, 280f, "shopping"), Kind("meals", MealsWidget::class.java, 250f, 180f, "food"), Kind("budget", BudgetWidget::class.java, 160f, 180f, "budget"),
        Kind("month", MonthWidget::class.java, 250f, 280f, "progress"), Kind("plan", PlanWidget::class.java, 250f, 180f, "train"), Kind("ready", ReadyWidget::class.java, 250f, 180f, "ready"),
        Kind("caf", CafWidget::class.java, 250f, 180f, "caffeine"), Kind("goals", GoalsWidget::class.java, 250f, 180f, "goals"),
        Kind("live", LiveWidget::class.java, 250f, 180f, "workout"), Kind("count", CountWidget::class.java, 160f, 180f, "train"),
    )
    /** Called when Ledger is open and something is tapped on the watch, so the pages can take it at once. */
    @Volatile var heard: (() -> Unit)? = null

    /** `first` is the one that was tapped, which is drawn before the others so that it answers at once. */
    fun redraw(c: Context, only: String? = null, first: String? = null) {
        val m = AppWidgetManager.getInstance(c) ?: return; val g = Store.glimpse(c); var any = false
        for (k in KINDS.sortedBy { it.id != first }) { val ids = m.getAppWidgetIds(ComponentName(c, k.at)); if (ids.isEmpty()) continue; any = true; if (only == null || only == k.id) ids.forEach { show(c, m, k, it, g) } }
        if (only != null) return; midnight(c, any || g.lock.isNotEmpty()); Alerts.channels(c); Alerts.today(c)
    }
    fun show(c: Context, m: AppWidgetManager, k: Kind, id: Int, g: Glimpse) {
        runCatching { m.updateAppWidget(id, views(c, k, g, sizes(m.getAppWidgetOptions(id), k), Store.style(c, id))) }.onFailure { android.util.Log.w("Ledger", "The ${k.id} widget was not drawn", it) }
    }
    /** The sizes the home screen says it will use, upright and on its side. */
    private fun sizes(o: Bundle, k: Kind): List<SizeF> {
        if (Build.VERSION.SDK_INT >= 31) BundleCompat.getParcelableArrayList(o, AppWidgetManager.OPTION_APPWIDGET_SIZES, SizeF::class.java)?.filter { it.width > 40 && it.height > 30 }?.distinct()?.takeIf { it.isNotEmpty() }?.let { return it.take(6) }
        fun v(n: String) = o.getInt(n, 0).toFloat()
        val up = SizeF(v(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), v(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)); val side = SizeF(v(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), v(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT))
        return listOf(up, side).filter { it.width > 40 && it.height > 30 }.distinct().ifEmpty { listOf(SizeF(k.w, k.h)) }
    }
    fun views(c: Context, k: Kind, g: Glimpse, sizes: List<SizeF>, s: Style = Style()): RemoteViews {
        val pale = s.back == "none" && pale(c); fun one(z: SizeF) = Panel(c, g, z.width, z.height, s, pale).draw(k)
        return if (Build.VERSION.SDK_INT >= 31) RemoteViews(sizes.associateWith(::one)) else if (sizes.size > 1) RemoteViews(one(sizes[1]), one(sizes[0])) else one(sizes[0])
    }
    /** Whether the wallpaper is light enough to need dark words. */
    private fun pale(c: Context) = Build.VERSION.SDK_INT >= 31 && runCatching { WallpaperManager.getInstance(c).getWallpaperColors(WallpaperManager.FLAG_SYSTEM)?.let { it.colorHints and WallpaperColors.HINT_SUPPORTS_DARK_TEXT != 0 } }.getOrNull() == true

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
    fun tap(c: Context, what: String): PendingIntent = PendingIntent.getBroadcast(c, 4, Intent(c, WidgetReceiver::class.java).setAction("tap").setData(Uri.parse("ledger:$what")).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
}

class WidgetReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val what = i.data?.schemeSpecificPart.orEmpty().split('/', limit = 3); val tap = i.action == "tap"
        if (tap) when (what[0]) { "water" -> what[1].toIntOrNull()?.let { Store.tap(c, Taps.water(it)) }; "habit" -> Store.tap(c, Taps.habit(what[2], what[1] == "on")); "shop" -> Store.tap(c, Taps.shop(what[2], what[1] == "on")) }
        Widgets.redraw(c, first = when (what[0]) { "habit" -> "habits"; else -> what[0] })
        if (tap) { val p = goAsync(); Widgets.heard?.invoke(); Watch.send(c) { p.finish() } }
    }
}

abstract class Board(private val id: String) : AppWidgetProvider() {
    private val kind get() = Widgets.KINDS.first { it.id == id }
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Widgets.redraw(c, id)
    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, n: Int, o: Bundle) = Widgets.show(c, m, kind, n, Store.glimpse(c))
    override fun onDeleted(c: Context, ids: IntArray) = ids.forEach { Store.style(c, it, null) }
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
class DashWidget : Board("dash")
class ShopWidget : Board("shop")
class MealsWidget : Board("meals")
class BudgetWidget : Board("budget")
class MonthWidget : Board("month")
class PlanWidget : Board("plan")
class ReadyWidget : Board("ready")
/** Drawn again every half hour, as what is left falls by itself. */
class CafWidget : Board("caf")
class GoalsWidget : Board("goals")
class LiveWidget : Board("live")
class CountWidget : Board("count")
