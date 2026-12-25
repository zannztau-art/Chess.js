package com.klubcatur.klasik.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.klubcatur.klasik.model.ChessUiState
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.model.PieceType
import com.klubcatur.klasik.model.Square
import com.klubcatur.klasik.ui.theme.LocalChessPalette
import kotlin.math.roundToInt

@Composable
fun EvaluationBar(
    evalLabel: String,
    evalFraction: Float,
    vertical: Boolean,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    val animatedFraction by animateFloatAsState(
        targetValue = evalFraction,
        animationSpec = tween(durationMillis = 300),
        label = "evalFraction"
    )

    if (vertical) {
        Column(
            modifier = modifier.width(42.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(palette.surface, RoundedCornerShape(4.dp))
                    .border(1.dp, palette.border, RoundedCornerShape(4.dp))
                    .padding(vertical = 4.dp, horizontal = 2.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = evalLabel,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = palette.textMain
                )
            }
            Box(
                modifier = Modifier
                    .weight(1f)
                    .width(18.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(palette.evalBlack)
                    .border(1.dp, palette.borderStrong, RoundedCornerShape(4.dp)),
                contentAlignment = Alignment.BottomCenter
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .fillMaxHeight(animatedFraction)
                        .background(palette.evalWhite)
                )
            }
        }
    } else {
        Row(
            modifier = modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .width(56.dp)
                    .background(palette.surface, RoundedCornerShape(4.dp))
                    .border(1.dp, palette.border, RoundedCornerShape(4.dp))
                    .padding(vertical = 4.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = evalLabel,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = palette.textMain
                )
            }
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(14.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(palette.evalBlack)
                    .border(1.dp, palette.borderStrong, RoundedCornerShape(4.dp)),
                contentAlignment = Alignment.CenterStart
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .fillMaxWidth(animatedFraction)
                        .background(palette.evalWhite)
                )
            }
        }
    }
}

@Composable
fun InteractiveChessBoard(
    state: ChessUiState,
    onSquareTapped: (Square) -> Unit,
    onPieceDragged: (Square, Square) -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    val board = state.board
    if (board.isEmpty()) return

    val activeAnim = state.activeAnimation
    val moveProgress = remember(activeAnim?.token) { Animatable(0f) }
    LaunchedEffect(activeAnim?.token) {
        if (activeAnim != null) {
            moveProgress.snapTo(0f)
            moveProgress.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 220, easing = FastOutSlowInEasing)
            )
        }
    }

    var dragOrigin by remember { mutableStateOf<Square?>(null) }
    var dragOffset by remember { mutableStateOf(Offset.Zero) }

    val hiddenSquares = remember(activeAnim) {
        buildSet {
            if (activeAnim != null) {
                add(activeAnim.move.to)
                if (activeAnim.move.isKingSideCastle) {
                    val r = activeAnim.move.from.row
                    add(Square(r, 5))
                } else if (activeAnim.move.isQueenSideCastle) {
                    val r = activeAnim.move.from.row
                    add(Square(r, 3))
                }
            }
        }
    }

    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(1f)
            .clip(RoundedCornerShape(6.dp))
            .border(3.dp, palette.borderStrong, RoundedCornerShape(6.dp))
    ) {
        val boardPx = with(LocalDensity.current) { maxWidth.toPx() }
        val squarePx = boardPx / 8f
        val squareDp = maxWidth / 8f

        Column(modifier = Modifier.fillMaxSize()) {
            for (visualRow in 0..7) {
                Row(modifier = Modifier.weight(1f)) {
                    for (visualCol in 0..7) {
                        val row = if (state.flipped) 7 - visualRow else visualRow
                        val col = if (state.flipped) 7 - visualCol else visualCol
                        val sq = Square(row, col)
                        val piece = board[row][col]
                        val isLight = sq.isLight
                        val isSelected = state.selectedSquare == sq
                        val isLastMove = state.lastMove?.let { it.from == sq || it.to == sq } == true
                        val isCheckSquare = state.inCheck &&
                            piece?.type == PieceType.KING &&
                            piece.color == state.turn
                        val isLegalTarget = state.legalTargets.any { it.to == sq }
                        val canDrag = piece != null &&
                            piece.color == state.turn &&
                            !state.isBusy &&
                            state.isHumanTurn

                        val label = buildString {
                            append("Petak ${sq.algebraic}, ")
                            if (piece == null) append("kosong")
                            else append("${piece.type.displayName} ${piece.color.displayName}")
                        }

                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .background(if (isLight) palette.squareLight else palette.squareDark)
                                .then(if (isLastMove) Modifier.background(palette.squareLastMove) else Modifier)
                                .then(if (isSelected) Modifier.background(palette.squareSelect) else Modifier)
                                .then(
                                    if (isCheckSquare) Modifier.border(3.5.dp, palette.statusErr)
                                    else Modifier
                                )
                                .semantics { contentDescription = label }
                                .clickable { onSquareTapped(sq) }
                                .then(
                                    if (canDrag) {
                                        Modifier.pointerInput(sq, state.flipped, state.turn) {
                                            detectDragGestures(
                                                onDragStart = {
                                                    dragOrigin = sq
                                                    dragOffset = Offset.Zero
                                                    onSquareTapped(sq)
                                                },
                                                onDrag = { change, dragAmount ->
                                                    change.consume()
                                                    dragOffset += dragAmount
                                                },
                                                onDragEnd = {
                                                    val origin = dragOrigin
                                                    if (origin != null) {
                                                        val dCol = (dragOffset.x / squarePx).roundToInt()
                                                        val dRow = (dragOffset.y / squarePx).roundToInt()
                                                        val targetVCol = (visualCol + dCol).coerceIn(0, 7)
                                                        val targetVRow = (visualRow + dRow).coerceIn(0, 7)
                                                        val tRow = if (state.flipped) 7 - targetVRow else targetVRow
                                                        val tCol = if (state.flipped) 7 - targetVCol else targetVCol
                                                        val target = Square(tRow, tCol)
                                                        if (target != origin) {
                                                            onPieceDragged(origin, target)
                                                        }
                                                    }
                                                    dragOrigin = null
                                                    dragOffset = Offset.Zero
                                                },
                                                onDragCancel = {
                                                    dragOrigin = null
                                                    dragOffset = Offset.Zero
                                                }
                                            )
                                        }
                                    } else {
                                        Modifier
                                    }
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            val coordColor = if (isLight) palette.squareLightCoord else palette.squareDarkCoord

                            if (visualCol == 0) {
                                Text(
                                    text = "${sq.rank}",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = coordColor,
                                    modifier = Modifier
                                        .align(Alignment.TopStart)
                                        .padding(start = 3.dp, top = 2.dp)
                                )
                            }
                            if (visualRow == 7) {
                                Text(
                                    text = "${sq.file}",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = coordColor,
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .padding(end = 3.dp, bottom = 2.dp)
                                )
                            }

                            if (isLegalTarget) {
                                if (piece == null) {
                                    Box(
                                        modifier = Modifier
                                            .size(squareDp * 0.28f)
                                            .clip(CircleShape)
                                            .background(Color(0x5A1A1714))
                                    )
                                } else {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize(0.86f)
                                            .border(3.dp, Color(0x6E1A1714), CircleShape)
                                    )
                                }
                            }

                            if (piece != null && sq !in hiddenSquares && dragOrigin != sq) {
                                ChessPieceIcon(
                                    type = piece.type,
                                    color = piece.color,
                                    modifier = Modifier.fillMaxSize(0.84f)
                                )
                            }
                        }
                    }
                }
            }
        }

        // Animated gliding piece & capture effect layer
        if (activeAnim != null) {
            val mv = activeAnim.move
            val progress = moveProgress.value

            fun visualCoords(sq: Square): Pair<Float, Float> {
                val c = if (state.flipped) 7 - sq.col else sq.col
                val r = if (state.flipped) 7 - sq.row else sq.row
                return c.toFloat() to r.toFloat()
            }

            if (mv.captured != null) {
                val capSq = if (mv.isEnPassant) Square(mv.from.row, mv.to.col) else mv.to
                val (cc, cr) = visualCoords(capSq)
                Box(
                    modifier = Modifier
                        .offset {
                            IntOffset((cc * squarePx).roundToInt(), (cr * squarePx).roundToInt())
                        }
                        .size(squareDp),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize(0.68f)
                            .scale(0.55f + progress * 0.7f)
                            .alpha((1f - progress).coerceIn(0f, 1f))
                            .border(3.dp, palette.accent, CircleShape)
                    )
                    ChessPieceIcon(
                        type = mv.captured,
                        color = mv.color.opposite(),
                        modifier = Modifier
                            .fillMaxSize(0.84f)
                            .scale(1f - progress * 0.5f)
                            .alpha((1f - progress).coerceIn(0f, 1f))
                    )
                }
            }

            val (sc, sr) = visualCoords(mv.from)
            val (ec, er) = visualCoords(mv.to)
            val curX = (sc + (ec - sc) * progress) * squarePx
            val curY = (sr + (er - sr) * progress) * squarePx
            Box(
                modifier = Modifier
                    .offset { IntOffset(curX.roundToInt(), curY.roundToInt()) }
                    .size(squareDp),
                contentAlignment = Alignment.Center
            ) {
                ChessPieceIcon(
                    type = mv.promotion ?: mv.piece,
                    color = mv.color,
                    modifier = Modifier.fillMaxSize(0.84f)
                )
            }

            if (mv.isKingSideCastle || mv.isQueenSideCastle) {
                val rFrom = Square(mv.from.row, if (mv.isKingSideCastle) 7 else 0)
                val rTo = Square(mv.from.row, if (mv.isKingSideCastle) 5 else 3)
                val (rsc, rsr) = visualCoords(rFrom)
                val (rec, rer) = visualCoords(rTo)
                Box(
                    modifier = Modifier
                        .offset {
                            IntOffset(
                                ((rsc + (rec - rsc) * progress) * squarePx).roundToInt(),
                                ((rsr + (rer - rsr) * progress) * squarePx).roundToInt()
                            )
                        }
                        .size(squareDp),
                    contentAlignment = Alignment.Center
                ) {
                    ChessPieceIcon(
                        type = PieceType.ROOK,
                        color = mv.color,
                        modifier = Modifier.fillMaxSize(0.84f)
                    )
                }
            }
        }

        // Drag preview overlay
        val draggingFrom = dragOrigin
        if (draggingFrom != null) {
            val draggedPiece = board[draggingFrom.row][draggingFrom.col]
            if (draggedPiece != null) {
                val vc = if (state.flipped) 7 - draggingFrom.col else draggingFrom.col
                val vr = if (state.flipped) 7 - draggingFrom.row else draggingFrom.row
                val x = vc * squarePx + dragOffset.x
                val y = vr * squarePx + dragOffset.y
                Box(
                    modifier = Modifier
                        .offset { IntOffset(x.roundToInt(), y.roundToInt()) }
                        .size(squareDp),
                    contentAlignment = Alignment.Center
                ) {
                    ChessPieceIcon(
                        type = draggedPiece.type,
                        color = draggedPiece.color,
                        modifier = Modifier.fillMaxSize(0.98f)
                    )
                }
            }
        }
    }
}

@Composable
fun PlayerStrip(
    label: String,
    isActive: Boolean,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp, horizontal = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            color = palette.textMain
        )
        Text(
            text = if (isActive) "Giliran Jalan" else "Menunggu",
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (isActive) palette.accent else palette.textMuted
        )
    }
}
