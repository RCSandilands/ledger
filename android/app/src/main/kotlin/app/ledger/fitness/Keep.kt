package app.ledger.fitness

import android.app.KeyguardManager
import android.app.backup.BackupAgent
import android.app.backup.BackupDataInput
import android.app.backup.BackupDataOutput
import android.app.backup.BackupManager
import android.app.backup.FullBackupDataOutput
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import java.io.File
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream
import org.json.JSONObject

private const val STORE = "keep"
/** The one file the phone's own backup may take. It is only there while someone has that switched on. */
private fun copy(c: Context) = File(File(c.filesDir, "keep").apply { mkdirs() }, "ledger.json.gz")

/** Copies made without being asked for each time: one for the phone's own backup, and one a day in a folder someone chose. */
class Keep(private val context: Context) {
    private val prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
    private val box = context.contentResolver
    private fun folder() = prefs.getString("folder", null)?.let(Uri::parse)
    private fun root(tree: Uri) = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
    private fun nameOf(tree: Uri) = runCatching { box.query(root(tree), arrayOf(Document.COLUMN_DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } }.getOrNull()

    fun state(): JSONObject {
        val tree = folder(); val name = tree?.let(::nameOf)
        return JSONObject().put("phone", prefs.getBoolean("phone", false)).put("taken", prefs.getLong("taken", 0)).put("locked", context.getSystemService(KeyguardManager::class.java).isDeviceSecure)
            .put("folder", name ?: JSONObject.NULL).put("lost", tree != null && name == null).put("put", prefs.getLong("put", 0))
    }
    fun phone(on: Boolean) { prefs.edit().putBoolean("phone", on).apply(); if (!on) copy(context).delete(); BackupManager(context).dataChanged() }
    /** Remembers the folder, or lets go of it. Files already in it are left alone. */
    fun use(tree: Uri?) {
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        if (tree != null) box.takePersistableUriPermission(tree, flags)
        folder()?.takeIf { it != tree }?.let { runCatching { box.releasePersistableUriPermission(it, flags) } }
        prefs.edit().putString("folder", tree?.toString()).remove("put").apply()
    }
    /** `base` and `day` make the file's name. The newest seven with that base stay, and nothing else in the folder is touched. */
    fun put(base: String, day: String, bytes: ByteArray) {
        if (prefs.getBoolean("phone", false)) {
            val to = copy(context); val part = File(to.parentFile, "part")
            GZIPOutputStream(part.outputStream()).use { it.write(bytes) }
            check(part.renameTo(to)); BackupManager(context).dataChanged()
        }
        val tree = folder() ?: return
        val mine = Regex(Regex.escape(base) + "-\\d{4}-\\d\\d-\\d\\d\\.json"); val have = sortedMapOf<String, Uri>()
        box.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree)), arrayOf(Document.COLUMN_DISPLAY_NAME, Document.COLUMN_DOCUMENT_ID), null, null, null)!!.use { while (it.moveToNext()) if (mine.matches(it.getString(0) ?: "")) have[it.getString(0)] = DocumentsContract.buildDocumentUriUsingTree(tree, it.getString(1)) }
        val name = "$base-$day.json"
        val to = have[name] ?: DocumentsContract.createDocument(box, root(tree), "application/json", name)!!.also { have[name] = it }
        box.openOutputStream(to, "wt")!!.use { it.write(bytes) }
        have.keys.toList().dropLast(7).forEach { runCatching { DocumentsContract.deleteDocument(box, have.getValue(it)) } }
        prefs.edit().putLong("put", System.currentTimeMillis()).apply()
    }
    /** What the phone's backup brought back, or nothing. */
    fun found(): String = copy(context).takeIf { it.exists() }?.let { f -> runCatching { GZIPInputStream(f.inputStream()).use { String(it.readBytes()) } }.getOrNull() } ?: ""
}

/** Notes when the phone last took the copy, so Ledger can say so. What may be taken is set in res/xml. */
class KeepAgent : BackupAgent() {
    override fun onBackup(old: ParcelFileDescriptor?, data: BackupDataOutput?, new: ParcelFileDescriptor?) {}
    override fun onRestore(data: BackupDataInput?, version: Int, new: ParcelFileDescriptor?) {}
    override fun onFullBackup(data: FullBackupDataOutput) {
        super.onFullBackup(data)
        val safe = Build.VERSION.SDK_INT >= 28 && data.transportFlags and FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED != 0
        if (safe && copy(this).exists()) getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putLong("taken", System.currentTimeMillis()).commit()
    }
}
