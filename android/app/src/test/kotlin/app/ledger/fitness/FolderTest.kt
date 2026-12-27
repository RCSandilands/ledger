package app.ledger.fitness

import android.content.ContentProvider
import android.content.ContentValues
import android.database.MatrixCursor
import android.net.Uri
import android.provider.DocumentsContract
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class FolderTest {
    /** A pretend phone: folder to [name, is a folder, when]. A document's id is its path. */
    class Docs : ContentProvider() {
        override fun onCreate() = true
        override fun query(u: Uri, p: Array<String>?, s: String?, a: Array<String>?, o: String?) = MatrixCursor(p!!).apply {
            val at = DocumentsContract.getDocumentId(u); for ((n, dir, t) in TREE[at].orEmpty()) addRow(arrayOf<Any>("$at/$n", n, if (dir) DocumentsContract.Document.MIME_TYPE_DIR else "text/csv", t))
        }
        override fun getType(u: Uri) = null
        override fun insert(u: Uri, v: ContentValues?) = null
        override fun delete(u: Uri, s: String?, a: Array<String>?) = 0
        override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<String>?) = 0
    }
    private fun found(id: String): List<String> {
        Robolectric.buildContentProvider(Docs::class.java).create("test.docs")
        return Folder.files(ApplicationProvider.getApplicationContext<android.app.Application>().contentResolver, DocumentsContract.buildTreeDocumentUri("test.docs", id)).map { DocumentsContract.getDocumentId(it) }
    }
    @Test fun `the download itself can be chosen`() = assertEquals(listOf("sh/old/com.samsung.shealth.sleep.1.csv"), found("sh/old"))
    @Test fun `the folder around it can be chosen and the newest download is used`() = assertEquals(listOf("sh/new/com.samsung.shealth.sleep.2.csv", "sh/new/com.samsung.health.weight.2.csv"), found("sh"))
    @Test fun `a folder with nothing from Samsung gives nothing`() = assertEquals(emptyList<String>(), found("pics"))
    companion object {
        val TREE = mapOf("sh" to listOf(Triple("old", true, 1L), Triple("new", true, 1L)), "sh/old" to listOf(Triple("com.samsung.shealth.sleep.1.csv", false, 5L)),
            "sh/new" to listOf(Triple("jsons", true, 9L), Triple("com.samsung.shealth.sleep.2.csv", false, 9L), Triple("com.samsung.health.weight.2.csv", false, 9L)),
            "sh/new/jsons" to listOf(Triple("com.samsung.shealth.sleep.csv", false, 99L)), "pics" to listOf(Triple("holiday.csv", false, 3L)))
    }
}
