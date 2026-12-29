package com.petouha.diode

import com.google.gson.GsonBuilder
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParseException
import com.google.gson.Strictness

/** A gesture or timer completion. [id] is the widget ID from the source.
 * A timer reports seconds left, breathing reports its period in seconds, other widgets report their new value.
 */
data class BoardAction(val id: String, val kind: String, val action: String, val value: Int)

internal enum class BoardKind(val range: IntRange) {
    Clock(0..1), Timer(1..60), Breathe(4..12), Level(0..100), Switch(0..1), Matrix(0..3),
}

internal data class BoardWidget(val id: String, val kind: BoardKind, val label: String, val span: Int, val value: Int)
internal data class Board(
    val name: String,
    val dark: Boolean,
    val accent: Int,
    val radius: Int,
    val gap: Int,
    val rows: List<List<BoardWidget>>,
)

private val json = GsonBuilder().setStrictness(Strictness.STRICT).create()
private val widgetId = Regex("[a-zA-Z0-9_-]{1,32}")
private val hex = Regex("#[a-fA-F0-9]{6}")

private fun invalid(field: String): Nothing = throw IllegalArgumentException("Invalid board field: $field")

private fun JsonObject.string(key: String): String {
    val part = get(key)?.takeIf { it.isJsonPrimitive }?.asJsonPrimitive
    if (part?.isString != true) invalid(key)
    return part.asString
}

private fun JsonObject.label(key: String): String = string(key).also {
    if (it.isBlank() || it.codePointCount(0, it.length) > 24 ||
        it.codePoints().anyMatch { ch -> ch < 32 || ch == 127 || ch in 0xD800..0xDFFF }) invalid(key)
}

private fun JsonObject.integer(key: String, range: IntRange): Int {
    val part = get(key)?.takeIf { it.isJsonPrimitive }?.asJsonPrimitive
    if (part?.isNumber != true) invalid(key)
    val n = part.asDouble
    return n.toInt().takeIf { it.toDouble() == n && it in range } ?: invalid(key)
}

/** A file picker can validate a candidate before replacing the current board.
 * Throws [IllegalArgumentException] for malformed or unsupported Widget Studio JSON.
 */
fun validateDiodeBoard(source: String) {
    parseBoard(source)
}

private fun readObject(source: String): JsonObject {
    require(source.length <= 32 * 1024) { "Board is too large" }
    return try {
        json.fromJson(source, JsonElement::class.java)?.takeIf { it.isJsonObject }?.asJsonObject ?: invalid("root")
    } catch (e: JsonParseException) {
        throw IllegalArgumentException("Invalid board JSON", e)
    }
}

private fun readWidget(obj: JsonObject): BoardWidget {
    val id = obj.string("id")
    if (!widgetId.matches(id)) invalid("id")
    val name = obj.string("kind")
    val kind = BoardKind.entries.find { it.name.lowercase() == name } ?: invalid("kind")
    return BoardWidget(id, kind, obj.label("label"), obj.integer("span", 1..2), obj.integer("value", kind.range))
}

internal fun parseWidget(source: String) = readWidget(readObject(source))

internal fun parseBoard(source: String): Board {
    val root = readObject(source)
    root.integer("version", 1..1)
    val mode = root.string("mode")
    if (mode != "dark" && mode != "light") invalid("mode")
    val accent = root.string("accent")
    if (!hex.matches(accent)) invalid("accent")
    val items = root.get("widgets")?.takeIf { it.isJsonArray }?.asJsonArray ?: invalid("widgets")
    if (items.size() > 12) invalid("widgets")

    // A wide widget starts a new row. Never move a later item into an earlier gap.
    val ids = mutableSetOf<String>()
    val rows = mutableListOf<MutableList<BoardWidget>>()
    for (item in items) {
        if (!item.isJsonObject) invalid("widget")
        val widget = readWidget(item.asJsonObject)
        if (!ids.add(widget.id)) invalid("id")
        val row = rows.lastOrNull()
        if (widget.span == 1 && row?.singleOrNull()?.span == 1) row.add(widget) else rows.add(mutableListOf(widget))
    }
    return Board(
        root.label("name"), mode == "dark", accent.drop(1).toInt(16),
        root.integer("radius", 0..40), root.integer("gap", 4..20), rows,
    )
}
