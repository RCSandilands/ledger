package app.ledger.fitness

import com.google.mlkit.vision.text.Text
import kotlin.math.abs

private val FIGURE = Regex("^[<~]?\\s*[\\d.,/\\s]+\\s*(kcal|kj|cal|mg|g|%|\\(.*\\))?.*$", RegexOption.IGNORE_CASE)

/** The recogniser reads a nutrition table one column at a time. This puts each figure back beside its label. */
fun rows(t: Text): String {
    val lines = t.textBlocks.flatMap { it.lines }.filter { it.boundingBox != null }
    fun figure(l: Text.Line) = l.text.length < 22 && FIGURE.matches(l.text) && l.text.count { it.isLetter() } <= 8
    val (figures, words) = lines.partition(::figure)
    val beside = HashMap<Text.Line, MutableList<Text.Line>>()
    val alone = HashSet<Text.Line>()
    for (f in figures) {
        val b = f.boundingBox!!
        val label = words.filter { val w = it.boundingBox!!; w.right <= b.left + b.height() && abs(w.exactCenterY() - b.exactCenterY()) < b.height() * .7f }.maxByOrNull { it.boundingBox!!.right }
        if (label == null) alone += f else beside.getOrPut(label) { mutableListOf() } += f
    }
    return lines.filter { it in alone || it in words }.joinToString("\n") { l -> (listOf(l) + beside[l].orEmpty().sortedBy { it.boundingBox!!.left }).joinToString("  ") { it.text } }
}

/** Every line that was read, with the box it is in, in the picture's own pixels. */
fun lines(t: Text): String = org.json.JSONArray(t.textBlocks.flatMap { it.lines }.mapNotNull { l -> l.boundingBox?.let { b -> org.json.JSONObject().put("t", l.text).put("x", b.left).put("y", b.top).put("w", b.width()).put("h", b.height()) } }).toString()
