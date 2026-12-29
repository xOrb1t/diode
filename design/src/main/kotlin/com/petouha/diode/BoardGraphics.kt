package com.petouha.diode

import android.animation.ValueAnimator
import android.os.SystemClock
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.withInfiniteAnimationFrameNanos
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import kotlinx.coroutines.delay
import kotlin.math.*

@Composable
internal fun Planet(accent: Color, second: Int, modifier: Modifier) {
    val colors = Diode.colors
    Canvas(modifier) {
        val radius = size.minDimension * .34f
        val step = radius / 14
        rotate(-29f) {
            val orbit = Size(radius * 3.06f, radius * .9f)
            val origin = center - Offset(orbit.width / 2, orbit.height / 2)
            val line = Stroke(radius * .018f)
            drawArc(colors.outline, 180f, 180f, false, origin, orbit, style = line)
            drawCircle(colors.card, radius)
            for (row in -14..14) for (col in -14..14) {
                val x = col / 14f
                val y = row / 14f
                val depth = 1 - x * x - y * y
                if (depth < 0) continue
                val light = (-.32f * x - .75f * y + .58f * sqrt(depth)).coerceIn(0f, 1f)
                drawCircle(colors.text, step * (.086f + .373f * light), center + Offset(col * step, row * step))
            }
            drawArc(colors.card, 0f, 180f, false, origin, orbit, style = Stroke(radius * .074f))
            drawArc(colors.text, 0f, 180f, false, origin, orbit, style = line)
            val angle = if (ValueAnimator.areAnimatorsEnabled()) second * PI / 30 else .63
            val satellite = Offset(orbit.width * cos(angle).toFloat(), orbit.height * sin(angle).toFloat())
            drawCircle(accent, radius * .14f, center + satellite * .5f)
        }
    }
}

@Composable
internal fun BreathingTile(widget: BoardWidget, accent: Color, labels: BoardLabels, emit: (String, Int) -> Unit) {
    val period = widget.value * 1000L
    var started by rememberSaveable { mutableLongStateOf(0L) }
    var pausedAt by rememberSaveable { mutableLongStateOf(0L) }
    val running = started != 0L
    val animate = ValueAnimator.areAnimatorsEnabled()
    var progress by remember { mutableFloatStateOf(pausedAt.toFloat() / period) }
    LaunchedEffect(started, animate) {
        while (started != 0L) {
            val position = (SystemClock.elapsedRealtime() - started) % period
            progress = position.toFloat() / period
            // Without motion, change the instruction only at the two phase boundaries.
            if (animate) withInfiniteAnimationFrameNanos {} else delay(period / 2 - position % (period / 2))
        }
    }
    fun toggle() {
        val now = SystemClock.elapsedRealtime()
        if (running) {
            pausedAt = (now - started) % period
            started = 0
            emit("pause", widget.value)
        } else {
            started = now - pausedAt
            emit("start", widget.value)
        }
    }
    val ink = Diode.colors.text
    val inhale by remember { derivedStateOf { progress < .5f } }
    val phase = when {
        running -> if (inhale) labels.inhale else labels.exhale
        pausedAt > 0L -> labels.paused
        else -> labels.ready
    }
    WidgetFace(
        widget,
        Modifier.clickable(onClickLabel = if (running) labels.pause else labels.start,
            role = Role.Button, onClick = ::toggle),
        phase,
        compactValue = false,
        hint = if (widget.span == 2 || (!running && pausedAt == 0L)) "${widget.value} s" else phase,
        glyph = if (running) DiodeGlyph.Pause else DiodeGlyph.Play,
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val wave = if (animate) (1 - cos(2 * PI * progress)).toFloat() / 2 else .45f
            val unit = size.minDimension / 200
            val rx = (24 - 8 * wave) * unit
            val ry = (49 - 2 * wave) * unit
            val cy = (30 + 18 * wave) * unit
            repeat(20) { i ->
                rotate(i * 18f + wave * 27f) {
                    drawOval(ink, center - Offset(rx, cy + ry), Size(2 * rx, 2 * ry), style = Stroke(1.25f * unit))
                }
            }
            drawCircle(accent, (9 + 4 * wave) * unit)
        }
    }
}

// One character per dot. The center and the highlights use the board's accent.
private val motifs = listOf(
    listOf(
        "......ooo......",
        "..oo..ooo..oo..",
        ".oooo.ooo.oooo.",
        ".oooo.ooo.oooo.",
        "..oooo...oooo..",
        "....o.xxx.o....",
        "oooo.xxxxx.oooo",
        "oooo.xxxxx.oooo",
        "oooo.xxxxx.oooo",
        "....o.xxx.o....",
        "..oooo...oooo..",
        ".oooo.ooo.oooo.",
        ".oooo.ooo.oooo.",
        "..oo..ooo..oo..",
        "......ooo......",
    ),
    listOf(
        "...............",
        "..ooo.....ooo..",
        ".oooooo.oooooo.",
        "ooooooooooooooo",
        "oooo..ooo..oooo",
        "ooo.........ooo",
        "ooo..xx.xx..ooo",
        ".ooo.xxxxx.ooo.",
        ".oooo.xxx.oooo.",
        "..oooo.x.oooo..",
        "...oooo.oooo...",
        "....ooooooo....",
        ".....ooooo.....",
        "......ooo......",
        ".......o.......",
    ),
    listOf(
        ".....ooo.......",
        "...ooooo..x....",
        "..ooo....xx.o..",
        ".ooo....xx..oo.",
        ".oo....xxx..oo.",
        "oo....xxx....oo",
        "oo...xxxxxx..oo",
        "oo..xxxxxxx..oo",
        "oo..xxxxxx...oo",
        "oo....xxx....oo",
        ".oo..xxx....oo.",
        ".oo..xx....ooo.",
        "..o.xx....ooo..",
        "....x..ooooo...",
        ".......ooo.....",
    ),
    listOf(
        "......o........",
        "......o.....x..",
        ".....ooo...xxx.",
        ".....ooo..xxxxx",
        "....ooooo..xxx.",
        "..ooooooooo.x..",
        "ooooooooooooo..",
        "..ooooooooo....",
        "....ooooo......",
        ".....ooo....o..",
        "..x..ooo...ooo.",
        ".xxx..o...ooooo",
        "xxxxx.o....ooo.",
        ".xxx........o..",
        "..x............",
    ),
)

@Composable
internal fun MatrixTile(widget: BoardWidget, value: Int, accent: Color, labels: BoardLabels, next: () -> Unit) {
    val ink = Diode.colors.text
    val motif = listOf(labels.flower, labels.heart, labels.bolt, labels.star)[value]
    WidgetFace(
        widget,
        Modifier.clickable(role = Role.Button, onClickLabel = labels.nextPattern, onClick = next)
            .semantics { stateDescription = motif },
        motif,
        compactValue = false,
        glyph = DiodeGlyph.Repeat,
    ) {
        Crossfade(value, animationSpec = tween(DiodeMotion.STEP), label = "pattern") { selected ->
            Canvas(Modifier.fillMaxSize()) {
                val pattern = motifs[selected]
                val step = size.minDimension / pattern.size
                pattern.forEachIndexed { y, row ->
                    row.forEachIndexed { x, ch ->
                        if (ch != '.') drawCircle(if (ch == 'x') accent else ink, step * .42f,
                            center + Offset(x - 7f, y - 7f) * step)
                    }
                }
            }
        }
    }
}
