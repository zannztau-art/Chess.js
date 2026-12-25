package com.klubcatur.klasik.model

enum class PieceColor(val code: Char, val displayName: String) {
    WHITE('w', "Putih"),
    BLACK('b', "Hitam");

    fun opposite(): PieceColor = if (this == WHITE) BLACK else WHITE

    companion object {
        fun fromCode(code: Char): PieceColor = if (code == 'w') WHITE else BLACK
    }
}

enum class PieceType(
    val code: Char,
    val sanLetter: String,
    val displayName: String,
    val materialValue: Int
) {
    PAWN('p', "", "Pion", 100),
    KNIGHT('n', "N", "Kuda", 320),
    BISHOP('b', "B", "Gajah", 330),
    ROOK('r', "R", "Benteng", 500),
    QUEEN('q', "Q", "Menteri", 900),
    KING('k', "K", "Raja", 20000);

    companion object {
        fun fromCode(code: Char): PieceType? = entries.find { it.code == code.lowercaseChar() }
    }
}

data class ChessPiece(
    val type: PieceType,
    val color: PieceColor
) {
    fun toFenChar(): Char = if (color == PieceColor.WHITE) type.code.uppercaseChar() else type.code

    companion object {
        fun fromFenChar(ch: Char): ChessPiece? {
            val color = if (ch.isUpperCase()) PieceColor.WHITE else PieceColor.BLACK
            val type = PieceType.fromCode(ch.lowercaseChar()) ?: return null
            return ChessPiece(type, color)
        }
    }
}

/**
 * Board square indexed as row 0 (rank 8) .. row 7 (rank 1), col 0 (file a) .. col 7 (file h).
 */
data class Square(val row: Int, val col: Int) {
    val file: Char get() = ('a' + col)
    val rank: Int get() = 8 - row
    val algebraic: String get() = "$file$rank"
    val isLight: Boolean get() = (row + col) % 2 == 0

    fun isValid(): Boolean = row in 0..7 && col in 0..7

    companion object {
        fun fromAlgebraic(notation: String): Square? {
            if (notation.length != 2) return null
            val col = notation[0].lowercaseChar() - 'a'
            val rank = notation[1].digitToIntOrNull() ?: return null
            val row = 8 - rank
            val sq = Square(row, col)
            return if (sq.isValid()) sq else null
        }
    }
}

data class ChessMove(
    val from: Square,
    val to: Square,
    val piece: PieceType,
    val color: PieceColor,
    val captured: PieceType? = null,
    val promotion: PieceType? = null,
    val isEnPassant: Boolean = false,
    val isKingSideCastle: Boolean = false,
    val isQueenSideCastle: Boolean = false,
    val san: String = ""
) {
    val uci: String
        get() = buildString {
            append(from.algebraic)
            append(to.algebraic)
            if (promotion != null) append(promotion.code)
        }
}

data class CastlingRights(
    val whiteKingSide: Boolean = true,
    val whiteQueenSide: Boolean = true,
    val blackKingSide: Boolean = true,
    val blackQueenSide: Boolean = true
) {
    fun toFen(): String {
        val sb = StringBuilder()
        if (whiteKingSide) sb.append('K')
        if (whiteQueenSide) sb.append('Q')
        if (blackKingSide) sb.append('k')
        if (blackQueenSide) sb.append('q')
        return if (sb.isEmpty()) "-" else sb.toString()
    }
}

enum class GameMode(val id: String, val label: String) {
    SANDBOX("sandbox", "Simulasi Bebas (2 Sisi)"),
    AI_BLACK("ai-black", "Lawan Mesin Lokal (Anda Putih)"),
    AI_WHITE("ai-white", "Lawan Mesin Lokal (Anda Hitam)")
}

enum class ApiProvider(val id: String, val label: String, val defaultModel: String) {
    OPENAI("openai", "OpenAI (GPT)", "gpt-4.1-mini"),
    GEMINI("gemini", "Google Gemini", "gemini-2.5-flash"),
    CLAUDE("claude", "Anthropic Claude", "claude-haiku-4-5"),
    CUSTOM("custom", "OpenAI-Compatible (Groq, DeepSeek, Ollama)", "llama-3.3-70b-versatile")
}

enum class ConsoleTone { OK, ERROR, AI, INFO }

data class ConsoleEntry(
    val id: Long,
    val message: String,
    val tone: ConsoleTone
)

enum class ChatRole { USER, ASSISTANT, ERROR }

data class ChatMessage(
    val id: Long,
    val role: ChatRole,
    val senderLabel: String,
    val text: String,
    val executedMoves: List<String> = emptyList()
)

data class BotParsedResponse(
    val action: String,
    val moves: List<String>,
    val reply: String
)

data class PendingPromotion(
    val from: Square,
    val to: Square,
    val color: PieceColor
)

data class MoveAnimationState(
    val move: ChessMove,
    val token: Long
)

data class ApiConfig(
    val provider: ApiProvider = ApiProvider.GEMINI,
    val model: String = ApiProvider.GEMINI.defaultModel,
    val apiKey: String = "",
    val customUrl: String = "https://api.groq.com/openai/v1/chat/completions",
    val autoChatReply: Boolean = false,
    val rememberKey: Boolean = false
)

enum class AppTab(val label: String) {
    BOARD("Papan"),
    CHAT("Chat AI"),
    CODE("Kode"),
    SCORESHEET("Skor")
}

data class ChessUiState(
    val board: List<List<ChessPiece?>> = emptyList(),
    val turn: PieceColor = PieceColor.WHITE,
    val flipped: Boolean = false,
    val isDarkTheme: Boolean = false,
    val gameMode: GameMode = GameMode.SANDBOX,
    val aiDepth: Int = 2,
    val selectedSquare: Square? = null,
    val legalTargets: List<ChessMove> = emptyList(),
    val lastMove: ChessMove? = null,
    val inCheck: Boolean = false,
    val inCheckmate: Boolean = false,
    val inStalemate: Boolean = false,
    val inDraw: Boolean = false,
    val isGameOver: Boolean = false,
    val statusText: String = "Giliran Putih melangkah.",
    val openingName: String = "",
    val evaluationScore: Int = 0,
    val evalLabel: String = "+0.0",
    val evalFraction: Float = 0.5f,
    val moveHistory: List<String> = emptyList(),
    val legalSanSamples: List<String> = emptyList(),
    val pgn: String = "*",
    val fen: String = "",
    val consoleEntries: List<ConsoleEntry> = emptyList(),
    val chatMessages: List<ChatMessage> = emptyList(),
    val apiConfig: ApiConfig = ApiConfig(),
    val isAiThinking: Boolean = false,
    val isChatLoading: Boolean = false,
    val isAnimating: Boolean = false,
    val pendingPromotion: PendingPromotion? = null,
    val activeAnimation: MoveAnimationState? = null,
    val selectedTab: AppTab = AppTab.BOARD,
    val apiConfigExpanded: Boolean = true,
    val snackbarMessage: String? = null
) {
    val isHumanTurn: Boolean
        get() = when (gameMode) {
            GameMode.SANDBOX -> true
            GameMode.AI_BLACK -> turn == PieceColor.WHITE
            GameMode.AI_WHITE -> turn == PieceColor.BLACK
        }

    val isBusy: Boolean
        get() = isAiThinking || isChatLoading || isAnimating
}
