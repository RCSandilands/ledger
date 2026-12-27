package app.ledger.fitness

import android.content.ContentResolver
import android.net.Uri
import android.provider.DocumentsContract as D

/** Finds what Samsung Health saved. It saves a folder of many files, and Android's file chooser cannot select a folder. */
object Folder {
    /** What the page asks for, in place of a kind of file, when it wants a folder. */
    const val KIND = "application/x-ledger-folder"
    /** Where Samsung Health saves, so the chooser opens there. If it is missing, Android opens its usual place. */
    val START: Uri = D.buildDocumentUri("com.android.externalstorage.documents", "primary:Download/Samsung Health")
    private val SKIP = setOf("jsons", "files")
    private class Item(val id: String, val name: String, val dir: Boolean, val at: Long)

    private fun inside(r: ContentResolver, tree: Uri, id: String): List<Item> = r.query(D.buildChildDocumentsUriUsingTree(tree, id), arrayOf(D.Document.COLUMN_DOCUMENT_ID, D.Document.COLUMN_DISPLAY_NAME, D.Document.COLUMN_MIME_TYPE, D.Document.COLUMN_LAST_MODIFIED), null, null, null)?.use { c ->
        ArrayList<Item>().apply { while (c.moveToNext()) add(Item(c.getString(0), c.getString(1).orEmpty(), c.getString(2) == D.Document.MIME_TYPE_DIR, if (c.isNull(3)) 0 else c.getLong(3))) }
    } ?: emptyList()

    /** The spreadsheets in the newest download in this folder, which may be the download itself or a folder holding several. */
    fun files(r: ContentResolver, tree: Uri): List<Uri> {
        var best = emptyList<Item>(); var todo = listOf(D.getTreeDocumentId(tree))
        repeat(3) {
            val next = ArrayList<String>()
            for (d in todo) {
                val l = inside(r, tree, d); val csv = l.filter { !it.dir && it.name.startsWith("com.samsung", true) && it.name.endsWith(".csv", true) }
                if (csv.isNotEmpty() && (best.isEmpty() || csv.maxOf { it.at } > best.maxOf { it.at })) best = csv
                if (csv.isEmpty()) l.filter { it.dir && it.name.lowercase() !in SKIP }.mapTo(next) { it.id }
            }
            todo = next
        }
        return best.map { D.buildDocumentUriUsingTree(tree, it.id) }
    }
}
