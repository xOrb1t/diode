package com.petouha.diode.catalogue

import android.content.ContentResolver
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.petouha.diode.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private fun sample(colors: DiodeColors): String {
    val accent = "#%06X".format(colors.signal.toArgb() and 0xffffff)
    return """
        {
          "version": 1, "name": "Daily", "mode": "${if (colors.isDark) "dark" else "light"}",
          "accent": "$accent", "radius": 24, "gap": 12,
          "widgets": [
            {"id":"w1", "kind":"clock", "label":"Local time", "span":2, "value":1},
            {"id":"w2", "kind":"timer", "label":"Focus", "span":1, "value":25},
            {"id":"w3", "kind":"breathe", "label":"Breathe", "span":1, "value":8},
            {"id":"w4", "kind":"level", "label":"Volume", "span":2, "value":64},
            {"id":"w5", "kind":"switch", "label":"Quiet mode", "span":1, "value":0},
            {"id":"w6", "kind":"matrix", "label":"Matrix", "span":1, "value":0}
          ]
        }
    """.trimIndent()
}

// Read at most one screen, even if the provider reports no size.
private fun readBoard(resolver: ContentResolver, uri: Uri): String {
    val bytes = ByteArray(32 * 1024 + 1)
    var count = 0
    requireNotNull(resolver.openInputStream(uri)).use { input ->
        while (count < bytes.size) {
            val read = input.read(bytes, count, bytes.size - count)
            if (read < 0) break
            count += read
        }
    }
    require(count < bytes.size)
    return bytes.decodeToString(endIndex = count, throwOnInvalidSequence = true).also(::validateDiodeBoard)
}

@Composable
fun BoardPage() {
    val colors = Diode.colors
    val resolver = LocalContext.current.contentResolver
    val scope = rememberCoroutineScope()
    var source by rememberSaveable { mutableStateOf(sample(colors)) }
    var message by rememberSaveable { mutableStateOf("Tap a widget to see its event.") }
    var loading by remember { mutableStateOf(false) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            loading = true
            try {
                source = withContext(Dispatchers.IO) { readBoard(resolver, uri) }
                message = "Loaded. Tap a widget to see its event."
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                message = "Choose a Widget Studio screen in JSON, up to 32 KB."
            } finally {
                loading = false
            }
        }
    }
    Column(Modifier.fillMaxSize().background(colors.page).safeDrawingPadding()) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = DiodeSpace.edge, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                DiodeText("Widget Studio", Diode.type.heading)
                DiodeText(message, Diode.type.support, color = colors.textMuted)
            }
            DiodeButton("Open JSON", {
                picker.launch(arrayOf("application/json", "text/plain", "application/octet-stream"))
            }, enabled = !loading)
        }
        DiodeBoard(source, Modifier.weight(1f)) { event ->
            message = "${event.id} · ${event.kind} · ${event.action} ${event.value}"
        }
    }
}
