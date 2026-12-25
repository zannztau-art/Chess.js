package com.klubcatur.klasik.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.model.PieceType

/**
 * Crisp Staunton-style chess piece glyphs drawn directly onto a Compose Canvas
 * using a 45x45 logical coordinate box (no external PNG or WebView dependency).
 */
@Composable
fun ChessPieceIcon(
    type: PieceType,
    color: PieceColor,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier.fillMaxSize()) {
        val sx = size.width / 45f
        val sy = size.height / 45f
        scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero) {
            drawPiece45(type, color)
        }
    }
}

fun DrawScope.drawPiece45(type: PieceType, color: PieceColor) {
    val isWhite = color == PieceColor.WHITE
    val fill = if (isWhite) Color(0xFFFCFAF5) else Color(0xFF231C16)
    val stroke = if (isWhite) Color(0xFF231C16) else Color(0xFFF2EDE4)
    val inner = if (isWhite) Color(0xFF231C16) else Color(0xFFE6DDD0)
    val strokeStyle = Stroke(width = 1.75f, cap = StrokeCap.Round, join = StrokeJoin.Round)

    when (type) {
        PieceType.PAWN -> {
            drawCircle(color = fill, radius = 4.2f, center = Offset(22.5f, 12.6f))
            drawCircle(color = stroke, radius = 4.2f, center = Offset(22.5f, 12.6f), style = strokeStyle)
            val body = Path().apply {
                moveTo(16f, 21f)
                cubicTo(16f, 17.6f, 18.8f, 15.8f, 22.5f, 15.8f)
                cubicTo(26.2f, 15.8f, 29f, 17.6f, 29f, 21f)
                cubicTo(29f, 23f, 28f, 24.8f, 26.5f, 26f)
                cubicTo(29.8f, 27.5f, 34f, 31.5f, 34f, 39.2f)
                lineTo(11f, 39.2f)
                cubicTo(11f, 31.5f, 15.2f, 27.5f, 18.5f, 26f)
                cubicTo(17f, 24.8f, 16f, 23f, 16f, 21f)
                close()
            }
            drawPath(body, fill, style = Fill)
            drawPath(body, stroke, style = strokeStyle)
            drawLine(inner, Offset(14.5f, 35.8f), Offset(30.5f, 35.8f), strokeWidth = 1.3f, cap = StrokeCap.Round)
        }

        PieceType.ROOK -> {
            val crown = Path().apply {
                moveTo(11f, 14f); lineTo(11f, 9f); lineTo(15f, 9f); lineTo(15f, 11f)
                lineTo(20f, 11f); lineTo(20f, 9f); lineTo(25f, 9f); lineTo(25f, 11f)
                lineTo(30f, 11f); lineTo(30f, 9f); lineTo(34f, 9f); lineTo(34f, 14f)
                lineTo(31f, 17f); lineTo(31f, 29.5f); lineTo(32.5f, 32f); lineTo(32.5f, 36f)
                lineTo(36f, 36f); lineTo(36f, 39f); lineTo(9f, 39f); lineTo(9f, 36f)
                lineTo(12.5f, 36f); lineTo(12.5f, 32f); lineTo(14f, 29.5f); lineTo(14f, 17f)
                close()
            }
            drawPath(crown, fill, style = Fill)
            drawPath(crown, stroke, style = strokeStyle)
            drawLine(inner, Offset(12f, 14.5f), Offset(33f, 14.5f), strokeWidth = 1.3f)
            drawLine(inner, Offset(14f, 17.5f), Offset(31f, 17.5f), strokeWidth = 1.3f)
            drawLine(inner, Offset(14f, 29.5f), Offset(31f, 29.5f), strokeWidth = 1.3f)
            drawLine(inner, Offset(12f, 35.8f), Offset(33f, 35.8f), strokeWidth = 1.3f)
        }

        PieceType.KNIGHT -> {
            val horse = Path().apply {
                moveTo(15f, 39f)
                lineTo(38f, 39f)
                cubicTo(38.5f, 20f, 33f, 11.5f, 22f, 10f)
                lineTo(20.5f, 7.2f)
                lineTo(18f, 9.8f)
                lineTo(15.5f, 7.5f)
                lineTo(14.5f, 11f)
                cubicTo(11f, 14.5f, 7.5f, 20f, 7f, 24.5f)
                cubicTo(6.8f, 27.5f, 9f, 29f, 11.5f, 28.5f)
                cubicTo(14f, 28f, 16.5f, 24.5f, 20.5f, 22f)
                cubicTo(20.5f, 28f, 15.5f, 32f, 15f, 39f)
                close()
            }
            drawPath(horse, fill, style = Fill)
            drawPath(horse, stroke, style = strokeStyle)
            drawCircle(color = inner, radius = 1.35f, center = Offset(14.8f, 15.6f))
            drawLine(inner, Offset(15.5f, 36f), Offset(37.2f, 36f), strokeWidth = 1.25f)
        }

        PieceType.BISHOP -> {
            val body = Path().apply {
                moveTo(15f, 32f)
                cubicTo(11f, 26f, 13f, 16f, 22.5f, 11f)
                cubicTo(32f, 16f, 34f, 26f, 30f, 32f)
                close()
            }
            drawPath(body, fill, style = Fill)
            drawPath(body, stroke, style = strokeStyle)
            drawCircle(color = fill, radius = 2.6f, center = Offset(22.5f, 8.2f))
            drawCircle(color = stroke, radius = 2.6f, center = Offset(22.5f, 8.2f), style = strokeStyle)
            drawLine(inner, Offset(22.5f, 15.8f), Offset(22.5f, 21.8f), strokeWidth = 1.5f, cap = StrokeCap.Round)
            drawLine(inner, Offset(19.5f, 18.8f), Offset(25.5f, 18.8f), strokeWidth = 1.5f, cap = StrokeCap.Round)
            val base = Path().apply {
                moveTo(9f, 38f)
                cubicTo(14f, 34.5f, 19.5f, 35.5f, 22.5f, 37f)
                cubicTo(25.5f, 35.5f, 31f, 34.5f, 36f, 38f)
                lineTo(35f, 39.5f)
                cubicTo(30.5f, 37f, 26f, 37.5f, 22.5f, 39f)
                cubicTo(19f, 37.5f, 14.5f, 37f, 10f, 39.5f)
                close()
            }
            drawPath(base, fill, style = Fill)
            drawPath(base, stroke, style = strokeStyle)
            drawRect(fill, topLeft = Offset(14.5f, 31.5f), size = Size(16f, 3.2f))
            drawRect(stroke, topLeft = Offset(14.5f, 31.5f), size = Size(16f, 3.2f), style = strokeStyle)
        }

        PieceType.QUEEN -> {
            val crown = Path().apply {
                moveTo(9.5f, 28f)
                lineTo(6.5f, 14f)
                lineTo(14.5f, 23f)
                lineTo(14.5f, 11.5f)
                lineTo(20f, 22f)
                lineTo(22.5f, 10.5f)
                lineTo(25f, 22f)
                lineTo(30.5f, 11.5f)
                lineTo(30.5f, 23f)
                lineTo(38.5f, 14f)
                lineTo(35.5f, 28f)
                lineTo(33.5f, 38f)
                lineTo(11.5f, 38f)
                close()
            }
            drawPath(crown, fill, style = Fill)
            drawPath(crown, stroke, style = strokeStyle)
            listOf(
                Offset(6.2f, 12.2f),
                Offset(14.2f, 9.5f),
                Offset(22.5f, 8.2f),
                Offset(30.8f, 9.5f),
                Offset(38.8f, 12.2f)
            ).forEach { center ->
                drawCircle(color = fill, radius = 2.3f, center = center)
                drawCircle(color = stroke, radius = 2.3f, center = center, style = strokeStyle)
            }
            drawLine(inner, Offset(11.5f, 30.5f), Offset(33.5f, 30.5f), strokeWidth = 1.4f)
            drawLine(inner, Offset(11.5f, 34.5f), Offset(33.5f, 34.5f), strokeWidth = 1.4f)
        }

        PieceType.KING -> {
            drawLine(stroke, Offset(22.5f, 12f), Offset(22.5f, 5.8f), strokeWidth = 2.0f, cap = StrokeCap.Round)
            drawLine(stroke, Offset(19.6f, 8.2f), Offset(25.4f, 8.2f), strokeWidth = 2.0f, cap = StrokeCap.Round)
            val lobes = Path().apply {
                moveTo(11.5f, 38f)
                lineTo(11.5f, 31f)
                cubicTo(5.5f, 24.5f, 9.5f, 15f, 18f, 18f)
                cubicTo(19.5f, 12.5f, 25.5f, 12.5f, 27f, 18f)
                cubicTo(35.5f, 15f, 39.5f, 24.5f, 33.5f, 31f)
                lineTo(33.5f, 38f)
                close()
            }
            drawPath(lobes, fill, style = Fill)
            drawPath(lobes, stroke, style = strokeStyle)
            drawLine(inner, Offset(12.2f, 31.2f), Offset(32.8f, 31.2f), strokeWidth = 1.4f)
            drawLine(inner, Offset(12.2f, 34.8f), Offset(32.8f, 34.8f), strokeWidth = 1.4f)
        }
    }
}
