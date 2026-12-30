package app.ledger.fitness

import android.app.Activity
import android.content.Context
import org.json.JSONObject

/** Stands in for Samsung's kit in a copy of Ledger that was built without it. */
object Samsung {
    fun state(c: Context) = "none"
    suspend fun ask(a: Activity): JSONObject = Sam.bad("app")
    suspend fun read(c: Context, from: Long, until: Long? = null): JSONObject = Sam.bad("app")
}
