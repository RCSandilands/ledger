package app.ledger.fitness.watch

import android.content.Context
import app.ledger.fitness.Who

/** Stands in for Samsung's kit in a copy of Ledger that was built without it. */
object Sensors {
    const val IN = false
    fun open(c: Context, say: (Bit) -> Unit): Probe? = null
    fun sweat(c: Context, who: Who, say: (Int) -> Unit): Sweat? = null
}
