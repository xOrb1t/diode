package com.petouha.diode

import android.os.SystemClock
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.key.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

/** Replace these captions when localizing a board. Widget labels come from the file. */
@Immutable
data class BoardLabels(
    val start: String = "Start",
    val pause: String = "Pause",
    val reset: String = "Reset",
    val changeFormat: String = "Change time format",
    val nextPattern: String = "Next pattern",
    val inhale: String = "Inhale",
    val exhale: String = "Exhale",
    val on: String = "On",
    val off: String = "Off",
    val ready: String = "Ready",
    val paused: String = "Paused",
    val flower: String = "Flower",
    val heart: String = "Heart",
    val bolt: String = "Bolt",
    val star: String = "Star",
)

/**
 * Displays a Widget Studio JSON screen. State belongs to this instance and resets on a new [source].
 * Use [validateDiodeBoard] before replacing a board with data from a file picker.
 * [onAction] receives format, start, pause, reset, finish and change events. No device settings are changed.
 */
@Composable
fun DiodeBoard(
    source: String,
    modifier: Modifier = Modifier,
    labels: BoardLabels = BoardLabels(),
    onAction: (BoardAction) -> Unit = {},
) {
    val board = remember(source) { parseBoard(source) }
    val accent = Color(board.accent or (-1 shl 24))
    val gap = board.gap.dp
    key(source) {
        DiodeTheme(dark = board.dark) {
            BoxWithConstraints(modifier.fillMaxWidth().background(Diode.colors.page), contentAlignment = Alignment.TopCenter) {
                val scroll = if (constraints.hasBoundedHeight) Modifier.verticalScroll(rememberScrollState()) else Modifier
                Column(
                    Modifier.widthIn(max = 460.dp).fillMaxWidth().then(scroll).padding(DiodeSpace.edge),
                    verticalArrangement = Arrangement.spacedBy(gap),
                ) {
                    DiodeText(board.name, Diode.type.title)
                    BoxWithConstraints(Modifier.fillMaxWidth()) {
                        val side = ((maxWidth - gap) / 2).coerceIn(158.dp, 190.dp)
                        Column(verticalArrangement = Arrangement.spacedBy(gap)) {
                            for (row in board.rows) {
                                Row(Modifier.fillMaxWidth().height(side), horizontalArrangement = Arrangement.spacedBy(gap)) {
                                    for (widget in row) key(widget.id) {
                                        Box(
                                            Modifier.weight(1f).fillMaxHeight()
                                                .clip(RoundedCornerShape(board.radius.dp)).background(Diode.colors.card),
                                        ) {
                                            BoardTile(widget, accent, labels) { action, value ->
                                                onAction(BoardAction(widget.id, widget.kind.name.lowercase(), action, value))
                                            }
                                        }
                                    }
                                    if (row.singleOrNull()?.span == 1) Spacer(Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Render a single widget object using the enclosing [DiodeTheme]. Override its size via [modifier]. */
@Composable
fun DiodeWidget(
    source: String,
    modifier: Modifier = Modifier,
    labels: BoardLabels = BoardLabels(),
    onAction: (BoardAction) -> Unit = {},
) {
    val widget = remember(source) { parseWidget(source) }
    key(source) {
        Box(modifier.fillMaxWidth().height(170.dp).clip(DiodeShapes.card).background(Diode.colors.card)) {
            BoardTile(widget, Diode.colors.signal, labels) { action, value ->
                onAction(BoardAction(widget.id, widget.kind.name.lowercase(), action, value))
            }
        }
    }
}

private typealias Emit = (action: String, value: Int) -> Unit

@Composable
private fun BoardTile(widget: BoardWidget, accent: Color, labels: BoardLabels, emit: Emit) {
    var value by rememberSaveable { mutableIntStateOf(widget.value) }
    fun change(next: Int) {
        if (value == next) return
        value = next
        emit("change", next)
    }
    when (widget.kind) {
        BoardKind.Clock -> ClockTile(widget, value, accent, labels) {
            value = 1 - value
            emit("format", value)
        }
        BoardKind.Timer -> TimerTile(widget, accent, labels, emit)
        BoardKind.Breathe -> BreathingTile(widget, accent, labels, emit)
        BoardKind.Level -> LevelTile(widget, value, accent, ::change)
        BoardKind.Switch -> SwitchTile(widget, value == 1, accent, labels) { change(if (it) 1 else 0) }
        BoardKind.Matrix -> MatrixTile(widget, value, accent, labels) { change((value + 1) % 4) }
    }
}

@Composable
internal fun WidgetTitle(label: String, modifier: Modifier = Modifier) {
    DiodeText(label, Diode.type.heading, modifier, maxLines = 1, shrinks = true)
}

private val time24 = DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT)
private val time12 = DateTimeFormatter.ofPattern("hh:mm", Locale.ROOT)

@Composable
private fun ClockTile(widget: BoardWidget, format: Int, accent: Color, labels: BoardLabels, toggle: () -> Unit) {
    var now by remember { mutableStateOf(LocalDateTime.now()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = LocalDateTime.now()
            delay((1000L - now.nano / 1_000_000L).coerceAtLeast(50L))
        }
    }
    Row(
        Modifier.fillMaxSize().clickable(onClickLabel = labels.changeFormat, role = Role.Button, onClick = toggle),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f).padding(start = 16.dp, end = if (widget.span == 1) 16.dp else 0.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)) {
            WidgetTitle(widget.label)
            DotText(now.format(if (format == 1) time24 else time12), maxPitch = 8.dp)
            val date = remember(format) { DateTimeFormatter.ofPattern(if (format == 0) "EEE, d MMM a" else "EEE, d MMM") }
            DiodeText(now.format(date), Diode.type.support, color = Diode.colors.textMuted, maxLines = 1)
            if (widget.span == 1) {
                val track = Diode.colors.outline
                Canvas(Modifier.fillMaxWidth().height(8.dp)) {
                    val width = size.width - size.height
                    repeat(30) { i -> drawCircle(track, 1.dp.toPx(), Offset(center.y + i * width / 29, center.y)) }
                    drawCircle(accent, center.y, Offset(center.y + now.second * width / 59, center.y))
                }
            }
        }
        if (widget.span == 2) Planet(accent, now.second, Modifier.weight(1f).fillMaxHeight())
    }
}

// Compare contrast against the two ends of the luminance range.
private fun onAccent(accent: Color): Color {
    val channel = if (accent.luminance() > 0.17913f) 0f else 1f
    return Color(channel, channel, channel)
}

internal fun secondsLeft(millis: Long): Int = ((millis.coerceAtLeast(0) + 999) / 1000).toInt()

@Composable
private fun TimerTile(widget: BoardWidget, accent: Color, labels: BoardLabels, emit: Emit) {
    val full = widget.value * 60_000L
    var remaining by rememberSaveable { mutableLongStateOf(full) }
    var deadline by rememberSaveable { mutableLongStateOf(0L) }
    val notify by rememberUpdatedState(emit)
    val running = deadline > 0
    val left = secondsLeft(remaining)
    val clock = "%02d:%02d".format(Locale.ROOT, left / 60, left % 60)

    // Reconcile against a monotonic deadline after suspension instead of counting missed ticks.
    LaunchedEffect(deadline) {
        while (deadline > 0) {
            remaining = (deadline - SystemClock.elapsedRealtime()).coerceAtLeast(0)
            if (remaining == 0L) {
                deadline = 0
                notify("finish", 0)
                break
            }
            delay((remaining - 1) % 1000 + 1)
        }
    }
    fun toggle() {
        val now = SystemClock.elapsedRealtime()
        if (running) {
            remaining = (deadline - now).coerceAtLeast(0)
            deadline = 0
            emit(if (remaining == 0L) "finish" else "pause", secondsLeft(remaining))
        } else {
            if (remaining == 0L) remaining = full
            deadline = now + remaining
            emit("start", secondsLeft(remaining))
        }
    }

    Column(Modifier.fillMaxSize().padding(bottom = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            WidgetTitle(widget.label, Modifier.weight(1f))
            DiodeIconButton(DiodeGlyph.Restart, labels.reset + " " + widget.label, {
                deadline = 0
                remaining = full
                emit("reset", widget.value * 60)
            }, quiet = true)
        }
        Box(Modifier.weight(1f).aspectRatio(1f), contentAlignment = Alignment.Center) {
            val colors = Diode.colors
            Canvas(Modifier.fillMaxSize()) {
                val radius = size.minDimension / 2f - 2.dp.toPx()
                repeat(60) { index ->
                    val theta = index * PI / 30
                    val unit = Offset(sin(theta).toFloat(), -cos(theta).toFloat())
                    val major = index % 5 == 0
                    val color = when {
                        index >= left / widget.value.toFloat() -> colors.control
                        index == 0 -> accent
                        major -> colors.text
                        else -> colors.outline
                    }
                    drawLine(color, center + unit * radius, center + unit * radius * (if (major) .86f else .93f),
                        (if (major) 2.dp else 1.dp).toPx(), StrokeCap.Round)
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                DiodeText(clock, Diode.type.heading, Modifier.fillMaxWidth(.72f), maxLines = 1,
                    align = androidx.compose.ui.text.style.TextAlign.Center, shrinks = true)
                Box(
                    Modifier.size(DiodeSpace.touch).clip(CircleShape).clickable(role = Role.Button, onClick = ::toggle)
                        .semantics { contentDescription = (if (running) labels.pause else labels.start) + " " + widget.label },
                    contentAlignment = Alignment.Center,
                ) {
                    Box(Modifier.size(36.dp).background(accent, CircleShape), contentAlignment = Alignment.Center) {
                        DiodeIcon(if (running) DiodeGlyph.Pause else DiodeGlyph.Play, color = onAccent(accent))
                    }
                }
            }
        }
    }
}

/** Wide widgets put their graphic alongside the reading. Compact widgets stack the two. */
@Composable
internal fun WidgetFace(
    widget: BoardWidget,
    modifier: Modifier,
    value: String,
    compactValue: Boolean = true,
    hint: String? = null,
    glyph: DiodeGlyph? = null,
    graphic: @Composable () -> Unit,
) {
    val wide = widget.span == 2
    @Composable fun Reading() {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            WidgetTitle(widget.label, Modifier.weight(1f))
            if (glyph != null) DiodeIcon(glyph, size = 18.dp)
        }
        if (wide || compactValue) {
            DiodeText(value, Diode.type.title, maxLines = 1, shrinks = true)
        }
    }
    val body = modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 12.dp)
    if (wide) {
        Row(body, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(.85f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)) {
                Reading()
                if (hint != null) DiodeText(hint, Diode.type.support, color = Diode.colors.textMuted)
            }
            Box(Modifier.weight(1f).fillMaxHeight(), Alignment.Center) { graphic() }
        }
    } else {
        Column(body, horizontalAlignment = Alignment.CenterHorizontally) {
            Reading()
            Box(Modifier.weight(1f).fillMaxWidth(), Alignment.Center) { graphic() }
            if (hint != null) DiodeText(hint, Diode.type.support, color = Diode.colors.textMuted)
        }
    }
}

@Composable
private fun SwitchTile(widget: BoardWidget, on: Boolean, accent: Color, labels: BoardLabels, change: (Boolean) -> Unit) {
    val position by animateFloatAsState(if (on) 1f else 0f, tween(DiodeMotion.STEP), label = "switch")
    val colors = Diode.colors
    val glyph = if (on) onAccent(accent) else colors.onFilled
    WidgetFace(widget, Modifier.toggleable(on, role = Role.Switch, onValueChange = change),
        if (on) labels.on else labels.off) {
        Canvas(Modifier.widthIn(max = 158.dp).aspectRatio(2.08f)) {
            val r = size.height / 2
            drawRoundRect(colors.control, cornerRadius = androidx.compose.ui.geometry.CornerRadius(r))
            for (side in 0..1) for (cell in 0..11) {
                val x = r + side * (size.width - 2 * r) + (cell % 4 - 1.5f) * r / 5
                drawCircle(colors.outline, .06f * r, Offset(x, r + (cell / 4 - 1) * r / 5))
            }
            val knob = Offset(r + position * (size.width - 2 * r), r)
            drawCircle(if (on) accent else colors.filled, r * .84f, knob)
            val arc = r * .32f
            val stroke = Stroke(width = r * .08f, cap = StrokeCap.Round)
            drawArc(glyph, -55f, 290f, false, knob - Offset(arc, arc),
                androidx.compose.ui.geometry.Size(arc * 2, arc * 2), style = stroke)
            drawLine(glyph, knob - Offset(0f, r * .44f), knob, stroke.width, StrokeCap.Round)
        }
    }
}

@Composable
private fun LevelTile(widget: BoardWidget, value: Int, accent: Color, change: (Int) -> Unit) {
    val latest by rememberUpdatedState(change)
    val colors = Diode.colors
    fun adjust(x: Float, width: Int) = latest((x * 100 / width.coerceAtLeast(1)).roundToInt().coerceIn(0, 100))
    WidgetFace(
        widget,
        Modifier.semantics(mergeDescendants = true) {
            progressBarRangeInfo = ProgressBarRangeInfo(value.toFloat(), 0f..100f, 99)
            setProgress { change(it.roundToInt().coerceIn(0, 100)); true }
        }.onKeyEvent {
            if (it.type != KeyEventType.KeyDown) return@onKeyEvent false
            when (it.key) {
                Key.DirectionLeft, Key.DirectionDown -> change((value - 1).coerceAtLeast(0))
                Key.DirectionRight, Key.DirectionUp -> change((value + 1).coerceAtMost(100))
                else -> return@onKeyEvent false
            }
            true
        }.focusable(),
        "$value%",
    ) {
        Canvas(Modifier.fillMaxSize()
            .pointerInput(Unit) { detectTapGestures { adjust(it.x, size.width) } }
            .pointerInput(Unit) { detectHorizontalDragGestures { point, _ -> adjust(point.position.x, size.width) } }) {
            val count = if (widget.span == 2) 43 else 29
            val step = size.width / count
            val cursor = ((count - 1) * value / 100f).roundToInt()
            repeat(count) { i ->
                val x = (i + .5f) * step
                val offset = (i - cursor).toDouble() / count
                val wave = .14 + .53 * cos(offset * 13).let { it * it } + .25 * cos(offset * 31).let { it * it }
                val envelope = sin(i * PI / (count - 1))
                val amplitude = if (i == cursor) 1.0 else .08 + envelope * wave * (.4 + value / 180.0)
                val half = size.height * .42f * amplitude.toFloat()
                val color = if (i == cursor) accent else if (i < cursor) colors.text else colors.outline
                drawLine(color, Offset(x, center.y - half), Offset(x, center.y + half), .67f * step, StrokeCap.Round)
            }
        }
    }
}
