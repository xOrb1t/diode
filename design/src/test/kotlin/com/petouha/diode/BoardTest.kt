package com.petouha.diode

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class BoardTest {
    private fun tile(kind: String, value: Int, span: Int = 1, id: String = kind) =
        """{"id":"$id","kind":"$kind","label":"A widget","span":$span,"value":$value}"""

    private fun screen(vararg widgets: String) = """
        {"version":1,"name":"Daily","mode":"dark","accent":"#D71921","radius":26,"gap":12,
         "widgets":[${widgets.joinToString()}]}
    """.trimIndent()

    private fun reject(source: String) {
        assertThrows(IllegalArgumentException::class.java) { validateDiodeBoard(source) }
    }

    @Test
    fun `a wide tile starts a fresh row and later tiles keep their order`() {
        val board = parseBoard(screen(
            tile("switch", 0), tile("clock", 1, 2), tile("timer", 25), tile("breathe", 8),
            tile("level", 64, 2), tile("matrix", 3),
        ))
        assertEquals("Daily", board.name)
        assertEquals(true, board.dark)
        assertEquals(0xD71921, board.accent)
        assertEquals(26, board.radius)
        assertEquals(12, board.gap)
        assertEquals(
            listOf(listOf("switch"), listOf("clock"), listOf("timer", "breathe"), listOf("level"), listOf("matrix")),
            board.rows.map { row -> row.map { it.id } },
        )
    }

    @Test
    fun `individual and embedded widgets accept both widths and the same value limits`() {
        val ranges = mapOf("clock" to 0..1, "timer" to 1..60, "breathe" to 4..12,
            "level" to 0..100, "switch" to 0..1, "matrix" to 0..3)
        for ((kind, range) in ranges) {
            for (value in listOf(range.first, range.last)) for (span in 1..2) {
                val source = tile(kind, value, span)
                val widget = parseWidget(source)
                assertEquals(widget, parseBoard(screen(source)).rows.single().single())
                assertEquals(value, widget.value)
                assertEquals(span, widget.span)
            }
            reject(screen(tile(kind, range.first - 1)))
            reject(screen(tile(kind, range.last + 1)))
        }
    }

    @Test
    fun `ids must be unique and screen size is bounded`() {
        validateDiodeBoard(screen())
        val tiles = Array(13) { tile("matrix", 0, id = "w-$it") }
        validateDiodeBoard(screen(*tiles.copyOfRange(0, 12)))
        reject(screen(*tiles))
        reject(screen(tiles[0], tiles[0]))
        reject(screen(tile("clock", 1, id = "a b")))
        reject(screen(tile("clock", 1, id = "x".repeat(33))))
        reject(screen().padEnd(32 * 1024 + 1))
    }

    @Test
    fun `labels count unicode code points and cannot contain control characters`() {
        val source = screen(tile("clock", 0))
        validateDiodeBoard(source.replace("Daily", "🌙".repeat(24)).replace("A widget", "Местное время"))
        reject(source.replace("Daily", "🌙".repeat(25)))
        reject(source.replace("A widget", "a\\nb"))
        reject(source.replace("A widget", "\\ud800"))
        reject(source.replace("Daily", " "))
    }

    @Test
    fun `malformed files and wrongly typed fields are rejected before display`() {
        val source = screen(tile("timer", 25))
        for (bad in listOf("", "null", "[]", "{}", "{'version':1}", source + "[]", source.dropLast(1))) reject(bad)
        reject(source.replace("25", "\"25\""))
        reject(source.replace("25", "2.5"))
        reject(source.replace("25", "true"))
        reject(source.replace("version\":1", "version\":2"))
        reject(source.replace("dark", "auto"))
        reject(source.replace("#D71921", "#FFF"))
        reject(source.replace("26", "-1"))
        reject(source.replace("12", "21"))
        reject(screen(tile("other", 0)))
        reject(screen(tile("switch", 1, 3)))
    }

    @Test
    fun `remaining seconds round up until the deadline`() {
        assertEquals(60, secondsLeft(60_000))
        assertEquals(60, secondsLeft(59_001))
        assertEquals(59, secondsLeft(59_000))
        assertEquals(1, secondsLeft(1))
        assertEquals(0, secondsLeft(0))
        assertEquals(0, secondsLeft(-123))
    }
}
