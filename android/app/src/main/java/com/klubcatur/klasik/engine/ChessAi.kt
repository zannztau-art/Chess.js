package com.klubcatur.klasik.engine

import com.klubcatur.klasik.model.ChessMove
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.model.PieceType

data class AiResult(val move: ChessMove, val score: Int)

/**
 * Minimax chess engine with alpha-beta pruning, MVV-LVA move ordering,
 * and piece-square tables matching the original Klub Catur Klasik web app.
 */
object ChessAi {

    private val PST: Map<PieceType, Array<IntArray>> = mapOf(
        PieceType.PAWN to arrayOf(
            intArrayOf(0, 0, 0, 0, 0, 0, 0, 0),
            intArrayOf(50, 50, 50, 50, 50, 50, 50, 50),
            intArrayOf(10, 10, 20, 30, 30, 20, 10, 10),
            intArrayOf(5, 5, 10, 25, 25, 10, 5, 5),
            intArrayOf(0, 0, 0, 22, 22, 0, 0, 0),
            intArrayOf(5, -5, -10, 0, 0, -10, -5, 5),
            intArrayOf(5, 10, 10, -20, -20, 10, 10, 5),
            intArrayOf(0, 0, 0, 0, 0, 0, 0, 0)
        ),
        PieceType.KNIGHT to arrayOf(
            intArrayOf(-50, -40, -30, -30, -30, -30, -40, -50),
            intArrayOf(-40, -20, 0, 0, 0, 0, -20, -40),
            intArrayOf(-30, 0, 10, 15, 15, 10, 0, -30),
            intArrayOf(-30, 5, 15, 20, 20, 15, 5, -30),
            intArrayOf(-30, 0, 15, 20, 20, 15, 0, -30),
            intArrayOf(-30, 5, 10, 15, 15, 10, 5, -30),
            intArrayOf(-40, -20, 0, 5, 5, 0, -20, -40),
            intArrayOf(-50, -40, -30, -30, -30, -30, -40, -50)
        ),
        PieceType.BISHOP to arrayOf(
            intArrayOf(-20, -10, -10, -10, -10, -10, -10, -20),
            intArrayOf(-10, 0, 0, 0, 0, 0, 0, -10),
            intArrayOf(-10, 0, 5, 10, 10, 5, 0, -10),
            intArrayOf(-10, 5, 5, 10, 10, 5, 5, -10),
            intArrayOf(-10, 0, 10, 10, 10, 10, 0, -10),
            intArrayOf(-10, 10, 10, 10, 10, 10, 10, -10),
            intArrayOf(-10, 5, 0, 0, 0, 0, 5, -10),
            intArrayOf(-20, -10, -10, -10, -10, -10, -10, -20)
        ),
        PieceType.ROOK to arrayOf(
            intArrayOf(0, 0, 0, 0, 0, 0, 0, 0),
            intArrayOf(5, 10, 10, 10, 10, 10, 10, 5),
            intArrayOf(-5, 0, 0, 0, 0, 0, 0, -5),
            intArrayOf(-5, 0, 0, 0, 0, 0, 0, -5),
            intArrayOf(-5, 0, 0, 0, 0, 0, 0, -5),
            intArrayOf(-5, 0, 0, 0, 0, 0, 0, -5),
            intArrayOf(-5, 0, 0, 0, 0, 0, 0, -5),
            intArrayOf(0, 0, 0, 5, 5, 0, 0, 0)
        ),
        PieceType.QUEEN to arrayOf(
            intArrayOf(-20, -10, -10, -5, -5, -10, -10, -20),
            intArrayOf(-10, 0, 0, 0, 0, 0, 0, -10),
            intArrayOf(-10, 0, 5, 5, 5, 5, 0, -10),
            intArrayOf(-5, 0, 5, 5, 5, 5, 0, -5),
            intArrayOf(0, 0, 5, 5, 5, 5, 0, -5),
            intArrayOf(-10, 5, 5, 5, 5, 5, 0, -10),
            intArrayOf(-10, 0, 5, 0, 0, 0, 0, -10),
            intArrayOf(-20, -10, -10, -5, -5, -10, -10, -20)
        ),
        PieceType.KING to arrayOf(
            intArrayOf(-30, -40, -40, -50, -50, -40, -40, -30),
            intArrayOf(-30, -40, -40, -50, -50, -40, -40, -30),
            intArrayOf(-30, -40, -40, -50, -50, -40, -40, -30),
            intArrayOf(-30, -40, -40, -50, -50, -40, -40, -30),
            intArrayOf(-20, -30, -30, -40, -40, -30, -30, -20),
            intArrayOf(-10, -20, -20, -20, -20, -20, -20, -10),
            intArrayOf(20, 20, 0, 0, 0, 0, 20, 20),
            intArrayOf(20, 30, 10, 0, 0, 10, 30, 20)
        )
    )

    fun evaluateBoard(engine: ChessEngine): Int {
        if (engine.inCheckmate()) {
            return if (engine.currentTurn() == PieceColor.WHITE) -99999 else 99999
        }
        if (engine.inDraw()) return 0

        val board = engine.getBoardSnapshot()
        var total = 0
        for (r in 0..7) {
            for (c in 0..7) {
                val piece = board[r][c] ?: continue
                val table = PST[piece.type] ?: continue
                val pstValue = if (piece.color == PieceColor.WHITE) table[r][c] else table[7 - r][c]
                val score = piece.type.materialValue + pstValue
                total += if (piece.color == PieceColor.WHITE) score else -score
            }
        }
        return total
    }

    private fun orderedMoves(engine: ChessEngine): List<ChessMove> =
        engine.legalMoves().sortedByDescending { mv ->
            (mv.captured?.materialValue ?: 0) + (if (mv.promotion != null) 800 else 0)
        }

    private fun minimax(
        engine: ChessEngine,
        depth: Int,
        alphaInit: Int,
        betaInit: Int,
        isMaxWhite: Boolean
    ): Int {
        if (depth == 0 || engine.isGameOver()) return evaluateBoard(engine)
        val moves = orderedMoves(engine)
        var alpha = alphaInit
        var beta = betaInit

        if (isMaxWhite) {
            var maxEval = Int.MIN_VALUE / 2
            for (mv in moves) {
                engine.makeMove(mv)
                val ev = minimax(engine, depth - 1, alpha, beta, false)
                engine.undo()
                if (ev > maxEval) maxEval = ev
                if (ev > alpha) alpha = ev
                if (beta <= alpha) break
            }
            return maxEval
        } else {
            var minEval = Int.MAX_VALUE / 2
            for (mv in moves) {
                engine.makeMove(mv)
                val ev = minimax(engine, depth - 1, alpha, beta, true)
                engine.undo()
                if (ev < minEval) minEval = ev
                if (ev < beta) beta = ev
                if (beta <= alpha) break
            }
            return minEval
        }
    }

    fun findBestMove(fen: String, depth: Int): AiResult? {
        val sandbox = ChessEngine()
        if (!sandbox.loadFen(fen)) return null
        val moves = orderedMoves(sandbox)
        if (moves.isEmpty()) return null

        val clampedDepth = depth.coerceIn(1, 3)
        val isWhite = sandbox.currentTurn() == PieceColor.WHITE
        var bestMove = moves.first()
        var bestScore = if (isWhite) Int.MIN_VALUE / 2 else Int.MAX_VALUE / 2

        for (mv in moves) {
            sandbox.makeMove(mv)
            val score = minimax(sandbox, clampedDepth - 1, Int.MIN_VALUE / 2, Int.MAX_VALUE / 2, !isWhite)
            sandbox.undo()
            if (if (isWhite) score > bestScore else score < bestScore) {
                bestScore = score
                bestMove = mv
            }
        }
        return AiResult(bestMove, bestScore)
    }
}
