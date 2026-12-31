package app.ledger.fitness.watch

import android.content.Context
import android.content.Intent
import app.ledger.fitness.Glimpse

/** Where a press on a tile or a figure on the watch face leads: the page about the same thing. */
fun way(c: Context, kind: String, g: Glimpse): Intent {
    fun part(x: String) = Intent(c, PartPage::class.java).putExtra("part", x)
    return when (kind) {
        "now", "next" -> if (Lift.on(c)) Intent(c, GymPage::class.java) else if (g.live != null) Intent(c, LivePage::class.java) else if (kind == "next" && g.next?.kind == "run") Intent(c, RunPage::class.java) else Intent(c, GymPage::class.java)
        "shop" -> Intent(c, ShopPage::class.java); "heat" -> Intent(c, HeatPage::class.java)
        "water", "caf", "food", "sleep", "body", "week", "steps", "health" -> part(kind); "add" -> Intent(c, AddPage::class.java)
        "meals", "meal", "protein", "budget" -> part("food"); "month", "streak", "plan" -> part("week"); "weight" -> part("weigh"); "fat" -> part("body"); "rest" -> part("timers"); "ready" -> part("health"); "today" -> part("today")
        else -> Intent(c, MainActivity::class.java)
    }
}
