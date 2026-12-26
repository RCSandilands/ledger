package app.ledger.fitness

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import java.util.UUID
import org.json.JSONObject

/** Beats a minute from a Heart Rate Measurement, or null if it holds none. The first byte says whether the figure takes one byte or two. */
fun beats(v: ByteArray): Int? {
    if (v.size < 2) return null
    val two = v[0].toInt() and 1 == 1
    if (two && v.size < 3) return null
    val n = (v[1].toInt() and 0xff) or if (two) (v[2].toInt() and 0xff) shl 8 else 0
    return n.takeIf { it in 30..240 }
}

/** Listens to a strap that uses the standard Bluetooth heart rate service. Everything here runs on the main thread. */
@SuppressLint("MissingPermission")
class Strap(private val context: Context, private val tell: (JSONObject) -> Unit) {
    private val main = Handler(Looper.getMainLooper())
    private val radio get() = context.getSystemService(BluetoothManager::class.java)?.adapter
    private var scan: ScanCallback? = null
    private var gatt: BluetoothGatt? = null
    private var on = false
    private var joined = false
    private var tries = 0

    fun start() {
        stop()
        val r = radio
        if (r == null || !r.isEnabled) return say("bt")
        val scanner = r.bluetoothLeScanner ?: return say("bt")
        on = true; tries = 0; say("looking")
        val cb = object : ScanCallback() {
            override fun onScanResult(type: Int, result: ScanResult) { main.post { if (scan === this) { endScan(); join(result.device) } } }
            override fun onScanFailed(code: Int) { main.post { if (scan === this) { scan = null; on = false; say("bad") } } }
        }
        scan = cb
        runCatching { scanner.startScan(listOf(ScanFilter.Builder().setServiceUuid(ParcelUuid(HEART)).build()), ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), cb) }.onFailure { scan = null; on = false; return say("bad") }
        main.postDelayed({ if (scan === cb) { endScan(); on = false; say("none") } }, 25_000)
    }

    fun stop() { on = false; main.removeCallbacksAndMessages(null); endScan(); drop() }

    private fun endScan() { val cb = scan ?: return; scan = null; runCatching { radio?.bluetoothLeScanner?.stopScan(cb) } }
    private fun drop() { val g = gatt ?: return; gatt = null; joined = false; runCatching { g.disconnect() }; runCatching { g.close() } }
    private fun say(state: String) = tell(JSONObject().put("is", state))

    private fun join(d: BluetoothDevice) {
        say(if (joined || tries > 0) "lost" else "joining")
        gatt = runCatching { d.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE) }.getOrNull()
        if (gatt == null) { on = false; say("bad") }
    }
    /** Straps drop out when they dry or go out of reach. Tries again for about two minutes, then says so. */
    private fun again(d: BluetoothDevice) {
        drop(); if (!on) return
        if (++tries > 12) { on = false; return say("bad") }
        say("lost"); main.postDelayed({ if (on && gatt == null) join(d) }, if (tries < 3) 1_500 else 10_000)
    }

    private val callback = object : BluetoothGattCallback() {
        private fun mine(g: BluetoothGatt, run: () -> Unit) { main.post { if (g === gatt) run() } }
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, state: Int) = mine(g) {
            if (state == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) { if (!g.discoverServices()) again(g.device) } else if (state == BluetoothProfile.STATE_DISCONNECTED || status != BluetoothGatt.GATT_SUCCESS) again(g.device)
        }
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) = mine(g) {
            val c = g.getService(HEART)?.getCharacteristic(MEASURE); val d = c?.getDescriptor(CONFIG)
            if (c == null || d == null || !g.setCharacteristicNotification(c, true)) { again(g.device); return@mine }
            if (Build.VERSION.SDK_INT >= 33) g.writeDescriptor(d, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE) else @Suppress("DEPRECATION") { d.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE; g.writeDescriptor(d) }
        }
        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) = mine(g) {
            if (status != BluetoothGatt.GATT_SUCCESS) { again(g.device); return@mine }
            joined = true; tries = 0; tell(JSONObject().put("is", "on").put("name", runCatching { g.device.name }.getOrNull() ?: "Heart rate strap"))
            // The strap does one thing at a time, so the battery is asked for only now.
            g.getService(BATTERY)?.getCharacteristic(LEVEL)?.let { g.readCharacteristic(it) }
        }
        @Deprecated("Used by Android 12 and older") override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) { @Suppress("DEPRECATION") if (Build.VERSION.SDK_INT < 33) got(g, c, c.value ?: return) }
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, v: ByteArray) = got(g, c, v)
        @Deprecated("Used by Android 12 and older") override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) { @Suppress("DEPRECATION") if (Build.VERSION.SDK_INT < 33) level(g, c, c.value ?: return) }
        override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, v: ByteArray, status: Int) = level(g, c, v)
        private fun got(g: BluetoothGatt, c: BluetoothGattCharacteristic, v: ByteArray) { if (c.uuid == MEASURE) { val n = beats(v) ?: return; mine(g) { tell(JSONObject().put("bpm", n)) } } }
        private fun level(g: BluetoothGatt, c: BluetoothGattCharacteristic, v: ByteArray) { if (c.uuid == LEVEL && v.isNotEmpty()) mine(g) { tell(JSONObject().put("bat", v[0].toInt() and 0xff)) } }
    }

    companion object {
        private fun short(n: String) = UUID.fromString("0000$n-0000-1000-8000-00805f9b34fb")
        private val HEART = short("180d"); private val MEASURE = short("2a37"); private val CONFIG = short("2902"); private val BATTERY = short("180f"); private val LEVEL = short("2a19")
    }
}
