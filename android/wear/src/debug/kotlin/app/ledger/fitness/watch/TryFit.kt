package app.ledger.fitness.watch

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.io.File

class TryFit : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { val f = File(c.filesDir, "try.apk"); android.util.Log.i("Ledger", "trying ${f.length()} from ${Fit.mine(c)}, able ${Fit.able(c)}"); Thread { runCatching { f.inputStream().use { Fit.install(c, it, f.length()) } }.onFailure { android.util.Log.w("Ledger", "trying", it) } }.start() }
}
