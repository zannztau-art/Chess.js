package com.klubcatur.klasik

import com.klubcatur.klasik.engine.ChessAi
import com.klubcatur.klasik.engine.ChessEngine
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.model.PieceType
import com.klubcatur.klasik.model.Square
import com.klubcatur.klasik.network.ChatbotApiClient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ChessEngineTest {

    @Test
    fun initialPositionHasTwentyLegalMoves() {
        val engine = ChessEngine()
        assertEquals(20, engine.legalMoves().size)
        assertEquals(PieceColor.WHITE, engine.currentTurn())
        assertEquals(ChessEngine.STARTING_FEN, engine.toFen())
    }

    @Test
    fun c6IsInvalidFirstMoveForWhiteAndValidForBlackCaroKann() {
        val engine = ChessEngine()
        assertNull(engine.resolveSmartMove("c6"))
        assertNotNull(engine.resolveSmartMove("e4"))
        assertNotNull(engine.resolveSmartMove("c6"))
        assertEquals("Caro-Kann Defense", engine.detectOpening())
        assertNotNull(engine.resolveSmartMove("d4"))
        assertNotNull(engine.resolveSmartMove("d5"))
        assertEquals("Caro-Kann Defense (Main Line)", engine.detectOpening())
        assertEquals("1. e4 c6 2. d4 d5", engine.toPgn())
    }

    @Test
    fun foolsMateTriggersCheckmate() {
        val engine = ChessEngine()
        listOf("f3", "e5", "g4", "Qh4").forEach { assertNotNull(engine.resolveSmartMove(it)) }
        assertTrue(engine.inCheckmate())
        assertTrue(engine.isGameOver())
    }

    @Test
    fun castlingAndUndoRestoreState() {
        val engine = ChessEngine()
        val fenLoaded = engine.loadFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")
        assertTrue(fenLoaded)
        val before = engine.toFen()
        val castle = engine.resolveSmartMove("0-0")
        assertNotNull(castle)
        assertEquals(PieceType.KING, engine.pieceAt(Square.fromAlgebraic("g1")!!)?.type)
        assertEquals(PieceType.ROOK, engine.pieceAt(Square.fromAlgebraic("f1")!!)?.type)
        engine.undo()
        assertEquals(before, engine.toFen())
    }

    @Test
    fun enPassantCaptureWorks() {
        val engine = ChessEngine()
        engine.loadFen("rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2")
        val epMove = engine.resolveSmartMove("exd6")
        assertNotNull(epMove)
        assertTrue(epMove!!.isEnPassant)
        assertNull(engine.pieceAt(Square.fromAlgebraic("d5")!!))
    }

    @Test
    fun localAiReturnsLegalMove() {
        val result = ChessAi.findBestMove(ChessEngine.STARTING_FEN, depth = 1)
        assertNotNull(result)
        assertTrue(result!!.move.san.isNotBlank())
    }

    @Test
    fun botJsonParserHandlesCodeFences() {
        val raw = """
            ```json
            {"action":"none","moves":["c6"],"reply":"Caro-Kann adalah pertahanan solid."}
            ```
        """.trimIndent()
        val parsed = ChatbotApiClient.parseBotJson(raw)
        assertEquals("none", parsed.action)
        assertEquals(listOf("c6"), parsed.moves)
        assertEquals("Caro-Kann adalah pertahanan solid.", parsed.reply)
    }
}
