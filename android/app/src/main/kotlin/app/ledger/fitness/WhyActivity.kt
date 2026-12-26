package app.ledger.fitness

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

/** Why Ledger asks for health data. */
class WhyActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val pad = (24 * resources.displayMetrics.density).toInt()
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(TextView(context).apply {
                setPadding(pad, pad, pad, pad); textSize = 17f; setLineSpacing(0f, 1.3f); setTextColor(0xFFF2F1EA.toInt())
                text = "What Ledger does with your health data\n\nReading. Ledger reads your sleep, steps, floors, heart rate, energy burned, breathing rate, blood oxygen, VO2 max, weight, body fat and workouts from Health Connect, so it can show them beside your training and food. What it reads is kept in Ledger on this phone. It is not sent anywhere.\n\nAdding. If you switch it on, Ledger adds your workouts, weight, water or food to Health Connect, so your other health apps can show them. Each has its own switch and all of them start off. Apps you have allowed to read Health Connect can then see what was added.\n\nYou can stop either at any time in Health Connect, under App permissions. In Ledger, Watches and health data has buttons that remove everything it read and take back everything it added."
            })
        })
    }
}
