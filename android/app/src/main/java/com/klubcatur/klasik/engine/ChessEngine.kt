package com.klubcatur.klasik.engine

import com.klubcatur.klasik.model.CastlingRights
import com.klubcatur.klasik.model.ChessMove
import com.klubcatur.klasik.model.ChessPiece
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.model.PieceType
import com.klubcatur.klasik.model.Square

/**
 * Pure Kotlin chess rules engine supporting castling, en passant, promotions,
 * check/checkmate/stalemate/draw detection, undo stack, FEN, PGN, and SAN parsing.
 */
class ChessEngine {

    private data class Snapshot(
        val board: Array<Array<ChessPiece?>>,
        val turn: PieceColor,
        val castling: CastlingRights,
        val enPassant: Square?,
        val halfMoveClock: Int,
        val fullMoveNumber: Int,
        val move: ChessMove
    )

    private var board: Array<Array<ChessPiece?>> = Array(8) { arrayOfNulls(8) }
    private var turn: PieceColor = PieceColor.WHITE
    private var castling: CastlingRights = CastlingRights()
    private var enPassantTarget: Square? = null
    private var halfMoveClock: Int = 0
    private var fullMoveNumber: Int = 1
    private val historyStack = ArrayDeque<Snapshot>()
    private val positionCounts = mutableMapOf<String, Int>()

    init {
        reset()
    }

    fun reset() {
        loadFen(STARTING_FEN)
    }

    fun loadFen(fen: String): Boolean {
        val parts = fen.trim().split(Regex("\\s+"))
        if (parts.size < 4) return false

        val ranks = parts[0].split("/")
        if (ranks.size != 8) return false

        val newBoard = Array(8) { arrayOfNulls<ChessPiece>(8) }
        for (r in 0..7) {
            var c = 0
            for (ch in ranks[r]) {
                if (ch.isDigit()) {
                    c += ch.digitToInt()
                } else {
                    val piece = ChessPiece.fromFenChar(ch) ?: return false
                    if (c !in 0..7) return false
                    newBoard[r][c] = piece
                    c++
                }
            }
            if (c != 8) return false
        }

        val activeColor = when (parts[1]) {
            "w" -> PieceColor.WHITE
            "b" -> PieceColor.BLACK
            else -> return false
        }

        val castlingStr = parts[2]
        val newCastling = CastlingRights(
            whiteKingSide = castlingStr.contains('K'),
            whiteQueenSide = castlingStr.contains('Q'),
            blackKingSide = castlingStr.contains('k'),
            blackQueenSide = castlingStr.contains('q')
        )

        val newEnPassant = if (parts[3] == "-") null else Square.fromAlgebraic(parts[3])
        val newHalf = parts.getOrNull(4)?.toIntOrNull() ?: 0
        val newFull = parts.getOrNull(5)?.toIntOrNull() ?: 1

        board = newBoard
        turn = activeColor
        castling = newCastling
        enPassantTarget = newEnPassant
        halfMoveClock = newHalf
        fullMoveNumber = newFull
        historyStack.clear()
        positionCounts.clear()
        recordPosition()
        return true
    }

    fun getBoardSnapshot(): List<List<ChessPiece?>> = board.map { it.toList() }

    fun currentTurn(): PieceColor = turn

    fun pieceAt(sq: Square): ChessPiece? = if (sq.isValid()) board[sq.row][sq.col] else null

    fun historyVerbose(): List<ChessMove> = historyStack.map { it.move }

    fun historySan(): List<String> = historyStack.map { it.move.san }

    fun lastMove(): ChessMove? = historyStack.lastOrNull()?.move

    fun toFen(): String {
        val sb = StringBuilder()
        for (r in 0..7) {
            var empty = 0
            for (c in 0..7) {
                val p = board[r][c]
                if (p == null) {
                    empty++
                } else {
                    if (empty > 0) {
                        sb.append(empty)
                        empty = 0
                    }
                    sb.append(p.toFenChar())
                }
            }
            if (empty > 0) sb.append(empty)
            if (r < 7) sb.append('/')
        }
        sb.append(' ').append(turn.code)
        sb.append(' ').append(castling.toFen())
        sb.append(' ').append(enPassantTarget?.algebraic ?: "-")
        sb.append(' ').append(halfMoveClock)
        sb.append(' ').append(fullMoveNumber)
        return sb.toString()
    }

    fun toPgn(): String {
        val moves = historySan()
        if (moves.isEmpty()) return "*"
        val sb = StringBuilder()
        for (i in moves.indices step 2) {
            if (i > 0) sb.append(' ')
            sb.append(i / 2 + 1).append(". ").append(moves[i])
            if (i + 1 < moves.size) {
                sb.append(' ').append(moves[i + 1])
            }
        }
        return sb.toString()
    }

    fun detectOpening(): String {
        val hist = historySan()
        for (opening in OPENINGS) {
            if (hist.size >= opening.moves.size &&
                opening.moves.indices.all { idx -> hist[idx] == opening.moves[idx] }
            ) {
                return opening.name
            }
        }
        return ""
    }

    private fun positionKey(): String {
        val fenParts = toFen().split(' ')
        return fenParts.take(4).joinToString(" ")
    }

    private fun recordPosition() {
        val key = positionKey()
        positionCounts[key] = (positionCounts[key] ?: 0) + 1
    }

    private fun removePosition() {
        val key = positionKey()
        val count = positionCounts[key] ?: return
        if (count <= 1) positionCounts.remove(key) else positionCounts[key] = count - 1
    }

    fun legalMoves(fromSquare: Square? = null): List<ChessMove> {
        val pseudo = generatePseudoMoves(turn).filter { fromSquare == null || it.from == fromSquare }
        val legal = mutableListOf<ChessMove>()

        for (candidate in pseudo) {
            if (isMoveLegal(candidate)) {
                legal.add(candidate)
            }
        }

        // Compute SAN notation using full legal move list when needed for disambiguation
        val allLegal = if (fromSquare == null) legal else {
            generatePseudoMoves(turn).filter { isMoveLegal(it) }
        }

        return legal.map { mv ->
            mv.copy(san = buildSan(mv, allLegal))
        }
    }

    fun legalSanMoves(): List<String> = legalMoves().map { it.san }

    fun makeMove(move: ChessMove): ChessMove? {
        val legal = legalMoves(move.from).find {
            it.to == move.to && it.promotion == move.promotion
        } ?: return null
        applyMoveInternal(legal)
        return legal
    }

    fun makeMove(from: Square, to: Square, promotion: PieceType? = null): ChessMove? {
        val candidates = legalMoves(from).filter { it.to == to }
        val selected = candidates.find { it.promotion == promotion }
            ?: if (promotion == null) candidates.find { it.promotion == null } else null
        selected ?: return null
        applyMoveInternal(selected)
        return selected
    }

    /**
     * Resolves SAN (e.g. e4, c6, Nf3, O-O), 0-0/0-0-0, UCI (e2e4, e2-e4, e7e8q),
     * and strips trailing !/?/+# annotations.
     */
    fun resolveSmartMove(rawToken: String): ChessMove? {
        val cleaned = rawToken.trim()
            .replace(Regex("[!?]+$"), "")
            .replace(Regex("^0-0-0$", RegexOption.IGNORE_CASE), "O-O-O")
            .replace(Regex("^0-0$", RegexOption.IGNORE_CASE), "O-O")
        if (cleaned.isEmpty()) return null

        val allLegal = legalMoves()
        val low = cleaned.lowercase().replace(Regex("[+#]"), "")

        val exact = allLegal.find { mv ->
            val sanClean = mv.san.replace(Regex("[+#]"), "")
            sanClean.equals(cleaned.replace(Regex("[+#]"), ""), ignoreCase = false)
        } ?: allLegal.find { mv ->
            val sanLow = mv.san.replace(Regex("[+#]"), "").lowercase()
            val uciLow = mv.uci.lowercase()
            val coord = "${mv.from.algebraic}${mv.to.algebraic}".lowercase()
            val coordDash = "${mv.from.algebraic}-${mv.to.algebraic}".lowercase()
            val defaultQueenPromo = mv.promotion == PieceType.QUEEN && coord == low
            sanLow == low || uciLow == low || coord == low || coordDash == low || defaultQueenPromo
        }

        if (exact != null) {
            applyMoveInternal(exact)
            return exact
        }
        return null
    }

    fun undo(): ChessMove? {
        val snap = historyStack.removeLastOrNull() ?: return null
        removePosition()
        board = snap.board
        turn = snap.turn
        castling = snap.castling
        enPassantTarget = snap.enPassant
        halfMoveClock = snap.halfMoveClock
        fullMoveNumber = snap.fullMoveNumber
        return snap.move
    }

    fun inCheck(color: PieceColor = turn): Boolean {
        val kingSq = findKing(color) ?: return false
        return isSquareAttacked(kingSq, color.opposite())
    }

    fun inCheckmate(): Boolean = inCheck(turn) && legalMoves().isEmpty()

    fun inStalemate(): Boolean = !inCheck(turn) && legalMoves().isEmpty()

    fun inThreefoldRepetition(): Boolean = (positionCounts[positionKey()] ?: 0) >= 3

    fun inInsufficientMaterial(): Boolean {
        val pieces = mutableListOf<Pair<ChessPiece, Square>>()
        for (r in 0..7) {
            for (c in 0..7) {
                val p = board[r][c]
                if (p != null && p.type != PieceType.KING) {
                    pieces.add(p to Square(r, c))
                }
            }
        }
        if (pieces.isEmpty()) return true
        if (pieces.size == 1) {
            val type = pieces[0].first.type
            return type == PieceType.BISHOP || type == PieceType.KNIGHT
        }
        if (pieces.size == 2) {
            val (p1, s1) = pieces[0]
            val (p2, s2) = pieces[1]
            if (p1.type == PieceType.BISHOP && p2.type == PieceType.BISHOP &&
                s1.isLight == s2.isLight
            ) {
                return true
            }
        }
        return false
    }

    fun inDraw(): Boolean =
        halfMoveClock >= 100 || inStalemate() || inThreefoldRepetition() || inInsufficientMaterial()

    fun isGameOver(): Boolean = inCheckmate() || inDraw()

    private fun cloneBoard(): Array<Array<ChessPiece?>> = Array(8) { r -> board[r].copyOf() }

    private fun applyMoveInternal(move: ChessMove) {
        val snapshot = Snapshot(
            board = cloneBoard(),
            turn = turn,
            castling = castling,
            enPassant = enPassantTarget,
            halfMoveClock = halfMoveClock,
            fullMoveNumber = fullMoveNumber,
            move = move
        )
        historyStack.addLast(snapshot)

        val movingPiece = board[move.from.row][move.from.col]!!
        board[move.from.row][move.from.col] = null

        if (move.isEnPassant) {
            board[move.from.row][move.to.col] = null
        }

        val placedPiece = if (move.promotion != null) {
            ChessPiece(move.promotion, movingPiece.color)
        } else {
            movingPiece
        }
        board[move.to.row][move.to.col] = placedPiece

        if (move.isKingSideCastle) {
            val r = move.from.row
            board[r][5] = board[r][7]
            board[r][7] = null
        } else if (move.isQueenSideCastle) {
            val r = move.from.row
            board[r][3] = board[r][0]
            board[r][0] = null
        }

        // Update castling rights
        var wK = castling.whiteKingSide
        var wQ = castling.whiteQueenSide
        var bK = castling.blackKingSide
        var bQ = castling.blackQueenSide

        if (move.piece == PieceType.KING) {
            if (move.color == PieceColor.WHITE) {
                wK = false; wQ = false
            } else {
                bK = false; bQ = false
            }
        }
        if (move.from == Square(7, 0) || move.to == Square(7, 0)) wQ = false
        if (move.from == Square(7, 7) || move.to == Square(7, 7)) wK = false
        if (move.from == Square(0, 0) || move.to == Square(0, 0)) bQ = false
        if (move.from == Square(0, 7) || move.to == Square(0, 7)) bK = false
        castling = CastlingRights(wK, wQ, bK, bQ)

        // Update en passant square
        enPassantTarget = if (move.piece == PieceType.PAWN && kotlin.math.abs(move.to.row - move.from.row) == 2) {
            Square((move.from.row + move.to.row) / 2, move.from.col)
        } else {
            null
        }

        halfMoveClock = if (move.piece == PieceType.PAWN || move.captured != null) 0 else halfMoveClock + 1
        if (turn == PieceColor.BLACK) fullMoveNumber++
        turn = turn.opposite()
        recordPosition()
    }

    private fun isMoveLegal(candidate: ChessMove): Boolean {
        val savedBoard = cloneBoard()
        val savedCastling = castling
        val savedEp = enPassantTarget
        val savedHalf = halfMoveClock
        val savedFull = fullMoveNumber
        val savedTurn = turn

        val moving = board[candidate.from.row][candidate.from.col] ?: return false
        board[candidate.from.row][candidate.from.col] = null
        if (candidate.isEnPassant) {
            board[candidate.from.row][candidate.to.col] = null
        }
        board[candidate.to.row][candidate.to.col] =
            if (candidate.promotion != null) ChessPiece(candidate.promotion, moving.color) else moving

        if (candidate.isKingSideCastle) {
            board[candidate.from.row][5] = board[candidate.from.row][7]
            board[candidate.from.row][7] = null
        } else if (candidate.isQueenSideCastle) {
            board[candidate.from.row][3] = board[candidate.from.row][0]
            board[candidate.from.row][0] = null
        }

        val kingStillSafe = !inCheck(savedTurn)

        board = savedBoard
        castling = savedCastling
        enPassantTarget = savedEp
        halfMoveClock = savedHalf
        fullMoveNumber = savedFull
        turn = savedTurn
        return kingStillSafe
    }

    private fun buildSan(move: ChessMove, allLegal: List<ChessMove>): String {
        val sb = StringBuilder()
        when {
            move.isKingSideCastle -> sb.append("O-O")
            move.isQueenSideCastle -> sb.append("O-O-O")
            move.piece == PieceType.PAWN -> {
                if (move.captured != null) {
                    sb.append(move.from.file).append('x')
                }
                sb.append(move.to.algebraic)
                if (move.promotion != null) {
                    sb.append('=').append(move.promotion.sanLetter)
                }
            }
            else -> {
                sb.append(move.piece.sanLetter)
                val ambiguous = allLegal.filter {
                    it.piece == move.piece && it.to == move.to && it.from != move.from
                }
                if (ambiguous.isNotEmpty()) {
                    val sameFile = ambiguous.any { it.from.col == move.from.col }
                    val sameRank = ambiguous.any { it.from.row == move.from.row }
                    if (!sameFile) {
                        sb.append(move.from.file)
                    } else if (!sameRank) {
                        sb.append(move.from.rank)
                    } else {
                        sb.append(move.from.algebraic)
                    }
                }
                if (move.captured != null) sb.append('x')
                sb.append(move.to.algebraic)
            }
        }

        // Check / checkmate suffix
        applyMoveInternal(move)
        when {
            inCheckmate() -> sb.append('#')
            inCheck() -> sb.append('+')
        }
        undo()
        return sb.toString()
    }

    private fun findKing(color: PieceColor): Square? {
        for (r in 0..7) {
            for (c in 0..7) {
                val p = board[r][c]
                if (p != null && p.type == PieceType.KING && p.color == color) {
                    return Square(r, c)
                }
            }
        }
        return null
    }

    private fun isSquareAttacked(sq: Square, byColor: PieceColor): Boolean {
        // Pawn attacks
        val pawnRow = if (byColor == PieceColor.WHITE) sq.row + 1 else sq.row - 1
        if (pawnRow in 0..7) {
            for (dc in listOf(-1, 1)) {
                val pc = sq.col + dc
                if (pc in 0..7) {
                    val p = board[pawnRow][pc]
                    if (p != null && p.color == byColor && p.type == PieceType.PAWN) return true
                }
            }
        }

        // Knight attacks
        for ((dr, dc) in KNIGHT_OFFSETS) {
            val nr = sq.row + dr
            val nc = sq.col + dc
            if (nr in 0..7 && nc in 0..7) {
                val p = board[nr][nc]
                if (p != null && p.color == byColor && p.type == PieceType.KNIGHT) return true
            }
        }

        // Diagonal sliders (Bishop / Queen)
        for ((dr, dc) in BISHOP_DIRS) {
            var r = sq.row + dr
            var c = sq.col + dc
            while (r in 0..7 && c in 0..7) {
                val p = board[r][c]
                if (p != null) {
                    if (p.color == byColor && (p.type == PieceType.BISHOP || p.type == PieceType.QUEEN)) return true
                    break
                }
                r += dr; c += dc
            }
        }

        // Orthogonal sliders (Rook / Queen)
        for ((dr, dc) in ROOK_DIRS) {
            var r = sq.row + dr
            var c = sq.col + dc
            while (r in 0..7 && c in 0..7) {
                val p = board[r][c]
                if (p != null) {
                    if (p.color == byColor && (p.type == PieceType.ROOK || p.type == PieceType.QUEEN)) return true
                    break
                }
                r += dr; c += dc
            }
        }

        // King attacks
        for (dr in -1..1) {
            for (dc in -1..1) {
                if (dr == 0 && dc == 0) continue
                val nr = sq.row + dr
                val nc = sq.col + dc
                if (nr in 0..7 && nc in 0..7) {
                    val p = board[nr][nc]
                    if (p != null && p.color == byColor && p.type == PieceType.KING) return true
                }
            }
        }
        return false
    }

    private fun generatePseudoMoves(color: PieceColor): List<ChessMove> {
        val moves = mutableListOf<ChessMove>()
        for (r in 0..7) {
            for (c in 0..7) {
                val piece = board[r][c] ?: continue
                if (piece.color != color) continue
                val from = Square(r, c)
                when (piece.type) {
                    PieceType.PAWN -> addPawnMoves(from, color, moves)
                    PieceType.KNIGHT -> addKnightMoves(from, color, moves)
                    PieceType.BISHOP -> addSlidingMoves(from, color, PieceType.BISHOP, BISHOP_DIRS, moves)
                    PieceType.ROOK -> addSlidingMoves(from, color, PieceType.ROOK, ROOK_DIRS, moves)
                    PieceType.QUEEN -> addSlidingMoves(from, color, PieceType.QUEEN, BISHOP_DIRS + ROOK_DIRS, moves)
                    PieceType.KING -> addKingMoves(from, color, moves)
                }
            }
        }
        return moves
    }

    private fun addPawnMoves(from: Square, color: PieceColor, out: MutableList<ChessMove>) {
        val dir = if (color == PieceColor.WHITE) -1 else 1
        val startRow = if (color == PieceColor.WHITE) 6 else 1
        val promoRow = if (color == PieceColor.WHITE) 0 else 7
        val promos = listOf(PieceType.QUEEN, PieceType.ROOK, PieceType.BISHOP, PieceType.KNIGHT)

        val oneRow = from.row + dir
        if (oneRow in 0..7 && board[oneRow][from.col] == null) {
            val to = Square(oneRow, from.col)
            if (oneRow == promoRow) {
                promos.forEach { out.add(ChessMove(from, to, PieceType.PAWN, color, promotion = it)) }
            } else {
                out.add(ChessMove(from, to, PieceType.PAWN, color))
                val twoRow = from.row + dir * 2
                if (from.row == startRow && board[twoRow][from.col] == null) {
                    out.add(ChessMove(from, Square(twoRow, from.col), PieceType.PAWN, color))
                }
            }
        }

        for (dc in listOf(-1, 1)) {
            val nc = from.col + dc
            if (oneRow !in 0..7 || nc !in 0..7) continue
            val to = Square(oneRow, nc)
            val target = board[oneRow][nc]
            if (target != null && target.color != color) {
                if (oneRow == promoRow) {
                    promos.forEach {
                        out.add(ChessMove(from, to, PieceType.PAWN, color, captured = target.type, promotion = it))
                    }
                } else {
                    out.add(ChessMove(from, to, PieceType.PAWN, color, captured = target.type))
                }
            } else if (enPassantTarget == to) {
                out.add(ChessMove(from, to, PieceType.PAWN, color, captured = PieceType.PAWN, isEnPassant = true))
            }
        }
    }

    private fun addKnightMoves(from: Square, color: PieceColor, out: MutableList<ChessMove>) {
        for ((dr, dc) in KNIGHT_OFFSETS) {
            val nr = from.row + dr
            val nc = from.col + dc
            if (nr !in 0..7 || nc !in 0..7) continue
            val target = board[nr][nc]
            if (target == null || target.color != color) {
                out.add(ChessMove(from, Square(nr, nc), PieceType.KNIGHT, color, captured = target?.type))
            }
        }
    }

    private fun addSlidingMoves(
        from: Square,
        color: PieceColor,
        type: PieceType,
        dirs: List<Pair<Int, Int>>,
        out: MutableList<ChessMove>
    ) {
        for ((dr, dc) in dirs) {
            var nr = from.row + dr
            var nc = from.col + dc
            while (nr in 0..7 && nc in 0..7) {
                val target = board[nr][nc]
                if (target == null) {
                    out.add(ChessMove(from, Square(nr, nc), type, color))
                } else {
                    if (target.color != color) {
                        out.add(ChessMove(from, Square(nr, nc), type, color, captured = target.type))
                    }
                    break
                }
                nr += dr; nc += dc
            }
        }
    }

    private fun addKingMoves(from: Square, color: PieceColor, out: MutableList<ChessMove>) {
        for (dr in -1..1) {
            for (dc in -1..1) {
                if (dr == 0 && dc == 0) continue
                val nr = from.row + dr
                val nc = from.col + dc
                if (nr !in 0..7 || nc !in 0..7) continue
                val target = board[nr][nc]
                if (target == null || target.color != color) {
                    out.add(ChessMove(from, Square(nr, nc), PieceType.KING, color, captured = target?.type))
                }
            }
        }

        // Castling
        val opp = color.opposite()
        val homeRow = if (color == PieceColor.WHITE) 7 else 0
        if (from == Square(homeRow, 4) && !isSquareAttacked(from, opp)) {
            val canKing = if (color == PieceColor.WHITE) castling.whiteKingSide else castling.blackKingSide
            if (canKing &&
                board[homeRow][5] == null &&
                board[homeRow][6] == null &&
                board[homeRow][7]?.let { it.type == PieceType.ROOK && it.color == color } == true &&
                !isSquareAttacked(Square(homeRow, 5), opp) &&
                !isSquareAttacked(Square(homeRow, 6), opp)
            ) {
                out.add(ChessMove(from, Square(homeRow, 6), PieceType.KING, color, isKingSideCastle = true))
            }

            val canQueen = if (color == PieceColor.WHITE) castling.whiteQueenSide else castling.blackQueenSide
            if (canQueen &&
                board[homeRow][1] == null &&
                board[homeRow][2] == null &&
                board[homeRow][3] == null &&
                board[homeRow][0]?.let { it.type == PieceType.ROOK && it.color == color } == true &&
                !isSquareAttacked(Square(homeRow, 3), opp) &&
                !isSquareAttacked(Square(homeRow, 2), opp)
            ) {
                out.add(ChessMove(from, Square(homeRow, 2), PieceType.KING, color, isQueenSideCastle = true))
            }
        }
    }

    data class Opening(val moves: List<String>, val name: String)

    companion object {
        const val STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

        private val KNIGHT_OFFSETS = listOf(
            -2 to -1, -2 to 1, -1 to -2, -1 to 2,
            1 to -2, 1 to 2, 2 to -1, 2 to 1
        )
        private val BISHOP_DIRS = listOf(-1 to -1, -1 to 1, 1 to -1, 1 to 1)
        private val ROOK_DIRS = listOf(-1 to 0, 1 to 0, 0 to -1, 0 to 1)

        val OPENINGS = listOf(
            Opening(listOf("e4", "c6", "d4", "d5"), "Caro-Kann Defense (Main Line)"),
            Opening(listOf("e4", "c6"), "Caro-Kann Defense"),
            Opening(listOf("e4", "c5", "Nf3", "d6", "d4"), "Sicilian Defense (Open)"),
            Opening(listOf("e4", "c5"), "Sicilian Defense"),
            Opening(listOf("e4", "e5", "Nf3", "Nc6", "Bb5"), "Ruy Lopez"),
            Opening(listOf("e4", "e5", "Nf3", "Nc6", "Bc4"), "Italian Game"),
            Opening(listOf("e4", "e6"), "French Defense"),
            Opening(listOf("d4", "d5", "c4"), "Queen's Gambit"),
            Opening(listOf("d4", "Nf6", "c4", "g6"), "King's Indian Defense"),
            Opening(listOf("d4", "d5", "Bf4"), "London System"),
            Opening(listOf("c4"), "English Opening")
        )
    }
}
