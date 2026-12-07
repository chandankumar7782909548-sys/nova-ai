package com.chandan.novaai.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.dp
import com.chandan.novaai.ai.LiveConnectionState
import kotlinx.coroutines.delay
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun NovaOrb3D(
    connectionState: LiveConnectionState,
    amplitude: Float,
    modifier: Modifier = Modifier
) {
    NovaGirlAvatar3D(
        connectionState = connectionState,
        amplitude = amplitude,
        modifier = modifier
    )
}

@Composable
fun NovaGirlAvatar3D(
    connectionState: LiveConnectionState,
    amplitude: Float,
    modifier: Modifier = Modifier
) {
    val transition = rememberInfiniteTransition(label = "nova_avatar")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (Math.PI * 2).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4800, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "phase"
    )

    var isBlinking by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(3200L)
            isBlinking = true
            delay(140L)
            isBlinking = false
        }
    }

    val primary = MaterialTheme.colorScheme.primary
    val secondary = MaterialTheme.colorScheme.secondary
    val holoTint = when (connectionState) {
        LiveConnectionState.SPEAKING -> Color(0xFF38BDF8)
        LiveConnectionState.CONNECTING, LiveConnectionState.RECONNECTING -> Color(0xFFF59E0B)
        LiveConnectionState.ERROR -> Color(0xFFEF4444)
        else -> primary
    }

    Box(modifier = modifier.size(240.dp), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.size(240.dp)) {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val breathY = sin(phase * 1.5f) * 4.5f
            val headTiltDeg = when (connectionState) {
                LiveConnectionState.LISTENING -> 4f
                LiveConnectionState.CONNECTING, LiveConnectionState.RECONNECTING -> -5f
                LiveConnectionState.SPEAKING -> sin(phase * 3f) * 3f
                else -> sin(phase) * 1.5f
            }

            // Holographic projection aura
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        holoTint.copy(alpha = 0.28f + amplitude * 0.22f),
                        secondary.copy(alpha = 0.08f),
                        Color.Transparent
                    ),
                    center = Offset(cx, cy),
                    radius = size.minDimension * 0.48f
                ),
                radius = size.minDimension * 0.48f,
                center = Offset(cx, cy)
            )

            // Rotating holographic neon rings around NOVA avatar
            for (ring in 0 until 2) {
                val tilt = phase + ring * 1.1f
                val path = Path()
                val steps = 48
                val r = size.minDimension * (0.41f + ring * 0.05f)
                for (s in 0..steps) {
                    val theta = (s.toFloat() / steps) * (Math.PI * 2).toFloat()
                    val x = cx + cos(theta) * r
                    val y = cy + 10f + sin(theta) * r * 0.34f * cos(tilt)
                    if (s == 0) path.moveTo(x, y) else path.lineTo(x, y)
                }
                drawPath(
                    path = path,
                    color = holoTint.copy(alpha = if (ring == 0) 0.78f else 0.45f),
                    style = Stroke(width = 2.6f)
                )
            }

            // Shoulders & futuristic collar
            val shoulderTop = cy + 36f + breathY
            val suitPath = Path().apply {
                moveTo(cx - 56f, cy + 92f + breathY)
                quadraticBezierTo(cx - 46f, shoulderTop, cx - 16f, shoulderTop - 6f)
                lineTo(cx + 16f, shoulderTop - 6f)
                quadraticBezierTo(cx + 46f, shoulderTop, cx + 56f, cy + 92f + breathY)
                close()
            }
            drawPath(suitPath, color = Color(0xFF0F172A))
            drawPath(suitPath, color = holoTint.copy(alpha = 0.75f), style = Stroke(width = 2.2f))

            rotate(degrees = headTiltDeg, pivot = Offset(cx, cy - 12f + breathY)) {
                val headCy = cy - 16f + breathY

                // Back hair silhouette
                drawRoundRect(
                    color = Color(0xFF111827),
                    topLeft = Offset(cx - 42f, headCy - 44f),
                    size = Size(84f, 96f),
                    cornerRadius = CornerRadius(42f, 42f)
                )

                // Cyber headset ear nodes
                drawCircle(color = holoTint, radius = 9f, center = Offset(cx - 40f, headCy - 2f))
                drawCircle(color = holoTint, radius = 9f, center = Offset(cx + 40f, headCy - 2f))

                // Stylized face contour
                drawOval(
                    color = Color(0xFFF6D5C3),
                    topLeft = Offset(cx - 33f, headCy - 38f),
                    size = Size(66f, 78f)
                )

                // Hair bangs
                val bangsPath = Path().apply {
                    moveTo(cx - 34f, headCy - 14f)
                    quadraticBezierTo(cx, headCy - 48f, cx + 34f, headCy - 14f)
                    quadraticBezierTo(cx + 10f, headCy - 30f, cx, headCy - 22f)
                    quadraticBezierTo(cx - 10f, headCy - 30f, cx - 34f, headCy - 14f)
                    close()
                }
                drawPath(bangsPath, color = Color(0xFF111827))

                // Eyes with natural blinking
                val eyeY = headCy - 4f
                val eyeHeight = if (isBlinking) 2.5f else 11f
                listOf(-14f, 14f).forEach { dx ->
                    if (isBlinking) {
                        drawLine(
                            color = Color(0xFF0F172A),
                            start = Offset(cx + dx - 7f, eyeY),
                            end = Offset(cx + dx + 7f, eyeY),
                            strokeWidth = 3f,
                            cap = StrokeCap.Round
                        )
                    } else {
                        drawOval(
                            color = Color.White,
                            topLeft = Offset(cx + dx - 8f, eyeY - eyeHeight / 2f),
                            size = Size(16f, eyeHeight)
                        )
                        drawCircle(color = holoTint, radius = 4.6f, center = Offset(cx + dx, eyeY))
                        drawCircle(color = Color(0xFF0F172A), radius = 2.2f, center = Offset(cx + dx, eyeY))
                    }
                }

                // Lip-sync mouth
                val isSpeaking = connectionState == LiveConnectionState.SPEAKING
                val mouthOpen = if (isSpeaking) 4f + amplitude * 11f * abs(sin(phase * 5f)) else 2.2f
                drawOval(
                    color = Color(0xFFD97383),
                    topLeft = Offset(cx - 10f, headCy + 19f - mouthOpen / 2f),
                    size = Size(20f, mouthOpen)
                )
            }
        }
    }
}

@Composable
fun VoiceWaveformBar(
    amplitude: Float,
    isActive: Boolean,
    modifier: Modifier = Modifier
) {
    val transition = rememberInfiniteTransition(label = "waveform")
    val tick by transition.animateFloat(
        initialValue = 0f,
        targetValue = (Math.PI * 2).toFloat(),
        animationSpec = infiniteRepeatable(tween(1400, easing = LinearEasing)),
        label = "wave_tick"
    )
    val accent = MaterialTheme.colorScheme.primary

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(44.dp)
    ) {
        val barCount = 32
        val gap = size.width / barCount
        for (i in 0 until barCount) {
            val wave = if (isActive) {
                (0.25f + 0.75f * amplitude) * (0.4f + 0.6f * abs(sin(tick + i * 0.35f)))
            } else {
                0.08f
            }
            val barH = size.height * wave.coerceIn(0.08f, 0.95f)
            val x = i * gap + gap * 0.5f
            drawLine(
                color = accent.copy(alpha = if (isActive) 0.9f else 0.3f),
                start = Offset(x, (size.height - barH) / 2f),
                end = Offset(x, (size.height + barH) / 2f),
                strokeWidth = 5f,
                cap = StrokeCap.Round
            )
        }
    }
}
