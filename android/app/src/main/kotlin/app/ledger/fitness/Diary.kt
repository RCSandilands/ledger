package app.ledger.fitness

import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.CalendarContract
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import android.provider.CalendarContract.Reminders
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONArray

/** A calendar called Ledger on this phone. It belongs to no account, so nothing in it is sent anywhere, and no other calendar is touched. */
class Diary(private val context: Context) {
    private val box = context.contentResolver
    private fun own(u: Uri) = u.buildUpon().appendQueryParameter(CalendarContract.CALLER_IS_SYNCADAPTER, "true").appendQueryParameter(Calendars.ACCOUNT_NAME, NAME).appendQueryParameter(Calendars.ACCOUNT_TYPE, CalendarContract.ACCOUNT_TYPE_LOCAL).build()

    private fun find(): Long? = box.query(Calendars.CONTENT_URI, arrayOf(Calendars._ID), "${Calendars.ACCOUNT_NAME}=? AND ${Calendars.ACCOUNT_TYPE}=?", arrayOf(NAME, CalendarContract.ACCOUNT_TYPE_LOCAL), null)?.use { if (it.moveToFirst()) it.getLong(0) else null }
    private fun make(): Long = ContentUris.parseId(box.insert(own(Calendars.CONTENT_URI), ContentValues().apply {
        put(Calendars.ACCOUNT_NAME, NAME); put(Calendars.ACCOUNT_TYPE, CalendarContract.ACCOUNT_TYPE_LOCAL); put(Calendars.NAME, NAME); put(Calendars.CALENDAR_DISPLAY_NAME, NAME); put(Calendars.CALENDAR_COLOR, 0xFFF4C02E.toInt())
        put(Calendars.CALENDAR_ACCESS_LEVEL, Calendars.CAL_ACCESS_OWNER); put(Calendars.OWNER_ACCOUNT, NAME); put(Calendars.CALENDAR_TIME_ZONE, ZoneId.systemDefault().id); put(Calendars.SYNC_EVENTS, 1); put(Calendars.VISIBLE, 1)
    })!!)

    /** Puts these in place of everything from today on. Earlier days are left as a record. */
    fun put(list: JSONArray) {
        val cal = find() ?: make(); val zone = ZoneId.systemDefault().id; val now = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        val ops = ArrayList<ContentProviderOperation>()
        ops += ContentProviderOperation.newDelete(own(Events.CONTENT_URI)).withSelection("${Events.CALENDAR_ID}=? AND ${Events.DTSTART}>=?", arrayOf(cal.toString(), minOf(now, LocalDate.now().toEpochDay() * 86_400_000L).toString())).build()
        for (i in 0 until list.length()) {
            val o = list.getJSONObject(i); val day = o.optBoolean("day"); val at = ops.size; val before = o.optInt("remind")
            ops += ContentProviderOperation.newInsert(own(Events.CONTENT_URI)).withValue(Events.CALENDAR_ID, cal).withValue(Events.TITLE, o.getString("name")).withValue(Events.DESCRIPTION, o.optString("note"))
                .withValue(Events.DTSTART, o.getLong("s")).withValue(Events.DTEND, o.getLong("e")).withValue(Events.EVENT_TIMEZONE, if (day) "UTC" else zone).withValue(Events.ALL_DAY, if (day) 1 else 0).withValue(Events.HAS_ALARM, if (before > 0) 1 else 0).build()
            if (before > 0) ops += ContentProviderOperation.newInsert(own(Reminders.CONTENT_URI)).withValueBackReference(Reminders.EVENT_ID, at).withValue(Reminders.MINUTES, before).withValue(Reminders.METHOD, Reminders.METHOD_ALERT).build()
        }
        box.applyBatch(CalendarContract.AUTHORITY, ops)
    }

    fun remove() { find()?.let { box.delete(ContentUris.withAppendedId(own(Calendars.CONTENT_URI), it), null, null) } }

    private companion object { const val NAME = "Ledger" }
}
