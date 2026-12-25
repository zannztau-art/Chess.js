package com.klubcatur.klasik.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.klubcatur.klasik.engine.ChessAi
import com.klubcatur.klasik.engine.ChessEngine
import com.klubcatur.klasik.model.ApiConfig
import com.klubcatur.klasik.model.ApiProvider
import com.klubcatur.klasik.model.AppTab
import com.klubcatur.klasik.model.ChatMessage
import com.klubcatur.klasik.model.ChatRole
import com.klubcatur.klasik.model.ChessMove
import com.klubcatur.klasik.model.ChessUiState
import com.klubcatur.klasik.model.ConsoleEntry
import com.klubcatur.klasik.model.ConsoleTone
import com.klubcatur.klasik.model.GameMode
import com.klubcatur.klasik.model.MoveAnimationState
import com.klubcatur.klasik.model.PendingPromotion
import com.klubcatur.klasik.model.PieceType
import com.klubcatur.klasik.model.Square
import com.klubcatur.klasik.network.ApiChatTurn
import com.klubcatur.klasik.network.ChatbotApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import kotlin.math.abs

class ChessViewModel(
    private val apiClient: ChatbotApiClient = ChatbotApiClient()
) : ViewModel() {

    private val engine = ChessEngine()
    private val _uiState = MutableStateFlow(ChessUiState())
    val uiState: StateFlow<ChessUiState> = _uiState.asStateFlow()

    private val apiHistory = mutableListOf<ApiChatTurn>()
    private var nextId = 1L
    private var aiJob: Job? = null
    private var chatJob: Job? = null
    private var sequenceJob: Job? = null

    init {
        appendConsole(
            "Konsol lokal siap. Ketik kode seperti e4 lalu c6, atau pakai Chatbot API di tab Chat AI.",
            ConsoleTone.INFO
        )
        syncState()
    }

    fun selectTab(tab: AppTab) {
        _uiState.update { it.copy(selectedTab = tab) }
    }

    fun toggleTheme() {
        _uiState.update { it.copy(isDarkTheme = !it.isDarkTheme) }
    }

    fun flipBoard() {
        if (_uiState.value.isAnimating) return
        _uiState.update { it.copy(flipped = !it.flipped) }
    }

    fun setGameMode(mode: GameMode) {
        _uiState.update { it.copy(gameMode = mode) }
        syncState()
        maybeTriggerAiTurn()
    }

    fun setAiDepth(depth: Int) {
        _uiState.update { it.copy(aiDepth = depth.coerceIn(1, 3)) }
    }

    fun toggleApiConfigExpanded() {
        _uiState.update { it.copy(apiConfigExpanded = !it.apiConfigExpanded) }
    }

    fun updateApiProvider(provider: ApiProvider) {
        _uiState.update {
            it.copy(
                apiConfig = it.apiConfig.copy(
                    provider = provider,
                    model = provider.defaultModel
                )
            )
        }
    }

    fun updateApiModel(model: String) {
        _uiState.update { it.copy(apiConfig = it.apiConfig.copy(model = model)) }
    }

    fun updateApiKey(key: String) {
        _uiState.update { it.copy(apiConfig = it.apiConfig.copy(apiKey = key)) }
    }

    fun updateCustomUrl(url: String) {
        _uiState.update { it.copy(apiConfig = it.apiConfig.copy(customUrl = url)) }
    }

    fun updateAutoChatReply(enabled: Boolean) {
        _uiState.update { it.copy(apiConfig = it.apiConfig.copy(autoChatReply = enabled)) }
    }

    fun updateRememberKey(enabled: Boolean) {
        _uiState.update { it.copy(apiConfig = it.apiConfig.copy(rememberKey = enabled)) }
    }

    fun clearSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    fun showCopiedFeedback(label: String) {
        appendConsole("$label berhasil disalin ke papan klip.", ConsoleTone.OK)
        _uiState.update { it.copy(snackbarMessage = "$label disalin.") }
    }

    fun onSquareTapped(square: Square) {
        val state = _uiState.value
        if (state.isBusy || engine.isGameOver() || !state.isHumanTurn) return

        val selected = state.selectedSquare
        if (selected == square) {
            clearSelection()
            return
        }

        val matchingMove = state.legalTargets.find { it.to == square }
        if (selected != null && matchingMove != null) {
            attemptBoardMove(selected, square)
            return
        }

        val piece = engine.pieceAt(square)
        if (piece != null && piece.color == engine.currentTurn()) {
            val targets = engine.legalMoves(square)
            _uiState.update {
                it.copy(selectedSquare = square, legalTargets = targets)
            }
        } else {
            clearSelection()
        }
    }

    fun onPieceDragged(from: Square, to: Square) {
        val state = _uiState.value
        if (state.isBusy || engine.isGameOver() || !state.isHumanTurn || from == to) return
        attemptBoardMove(from, to)
    }

    private fun attemptBoardMove(from: Square, to: Square) {
        val candidates = engine.legalMoves(from).filter { it.to == to }
        if (candidates.isEmpty()) {
            clearSelection()
            return
        }
        if (candidates.any { it.promotion != null }) {
            _uiState.update {
                it.copy(pendingPromotion = PendingPromotion(from, to, engine.currentTurn()))
            }
            return
        }
        val moved = engine.makeMove(from, to) ?: return
        executeAnimatedMove(moved, silent = false, source = "human")
    }

    fun confirmPromotion(pieceType: PieceType) {
        val pending = _uiState.value.pendingPromotion ?: return
        _uiState.update { it.copy(pendingPromotion = null) }
        val moved = engine.makeMove(pending.from, pending.to, pieceType) ?: return
        executeAnimatedMove(moved, silent = false, source = "human")
    }

    fun cancelPromotion() {
        _uiState.update { it.copy(pendingPromotion = null) }
        clearSelection()
    }

    fun undoMove() {
        val state = _uiState.value
        if (state.isBusy || engine.historySan().isEmpty()) return
        engine.undo()
        if (state.gameMode != GameMode.SANDBOX && !isHumanTurnForCurrentState() && engine.historySan().isNotEmpty()) {
            engine.undo()
        }
        clearSelection()
        appendConsole("Langkah terakhir dibatalkan (Undo).", ConsoleTone.INFO)
        syncState()
        maybeTriggerAiTurn()
    }

    fun resetGame() {
        abortChat()
        aiJob?.cancel()
        sequenceJob?.cancel()
        engine.reset()
        _uiState.update {
            it.copy(
                selectedSquare = null,
                legalTargets = emptyList(),
                pendingPromotion = null,
                activeAnimation = null,
                isAnimating = false,
                isAiThinking = false
            )
        }
        appendConsole("Papan dikembalikan ke posisi awal.", ConsoleTone.INFO)
        syncState()
        maybeTriggerAiTurn()
    }

    fun processCodeInput(rawInput: String) {
        if (_uiState.value.isBusy) return
        val text = rawInput.trim()
        if (text.isEmpty()) return
        val lower = text.lowercase()

        when {
            lower in listOf("saran", "hint", "rekomendasi", "best") -> requestAiHint()
            lower in listOf("ai", "ai jalan", "auto", "bot") -> runLocalAiMove()
            lower in listOf("undo", "batal", "mundur") -> undoMove()
            lower in listOf("reset", "ulang", "baru") -> resetGame()
            lower.contains("caro") -> runDemoCaroKann()
            lower.contains("sicilian") -> {
                resetGame()
                playSequence(listOf("e4", "c5", "Nf3", "d6", "d4"), source = "human")
            }
            lower.contains("italian") -> {
                resetGame()
                playSequence(listOf("e4", "e5", "Nf3", "Nc6", "Bc4"), source = "human")
            }
            else -> {
                val cleaned = text.replace(Regex("\\d+\\.+"), " ").trim()
                val tokens = cleaned.split(Regex("[\\s,]+")).filter { it.isNotBlank() }
                if (tokens.size == 1) {
                    val mv = engine.resolveSmartMove(tokens[0])
                    if (mv != null) {
                        executeAnimatedMove(mv, silent = false, source = "human")
                    } else {
                        explainInvalidCode(tokens[0])
                    }
                } else if (tokens.size > 1) {
                    playSequence(tokens, source = "human")
                }
            }
        }
    }

    fun runDemoCaroKann() {
        resetGame()
        appendConsole("Memuat simulasi Pertahanan Caro-Kann: 1. e4 c6 2. d4 d5.", ConsoleTone.AI)
        playSequence(listOf("e4", "c6", "d4", "d5"), source = "human")
    }

    fun requestAiHint() {
        if (engine.isGameOver()) {
            appendConsole("Permainan sudah selesai, tidak ada saran langkah.", ConsoleTone.ERROR)
            return
        }
        val fen = engine.toFen()
        val depth = _uiState.value.aiDepth
        val sideName = engine.currentTurn().displayName
        viewModelScope.launch {
            _uiState.update { it.copy(isAiThinking = true) }
            syncState()
            val result = withContext(Dispatchers.Default) { ChessAi.findBestMove(fen, depth) }
            _uiState.update { it.copy(isAiThinking = false) }
            if (result != null) {
                appendConsole(
                    "Saran mesin lokal untuk $sideName: coba kode ${result.move.san} (${result.move.from.algebraic} ke ${result.move.to.algebraic}).",
                    ConsoleTone.AI
                )
            }
            syncState()
        }
    }

    fun runLocalAiMove() {
        if (engine.isGameOver() || _uiState.value.isBusy) return
        val fen = engine.toFen()
        val depth = _uiState.value.aiDepth
        aiJob?.cancel()
        aiJob = viewModelScope.launch {
            _uiState.update { it.copy(isAiThinking = true) }
            syncState()
            delay(180)
            val result = withContext(Dispatchers.Default) { ChessAi.findBestMove(fen, depth) }
            _uiState.update { it.copy(isAiThinking = false) }
            if (result != null) {
                val moved = engine.makeMove(result.move)
                if (moved != null) {
                    val capNote = moved.captured?.let { " dan memakan ${it.displayName}" }.orEmpty()
                    appendConsole(
                        "Mesin lokal (${moved.color.displayName}) memilih kode: ${moved.san}$capNote.",
                        ConsoleTone.AI
                    )
                    executeAnimatedMove(moved, silent = true, source = "local-ai")
                    return@launch
                }
            }
            syncState()
        }
    }

    fun clearChat() {
        apiHistory.clear()
        _uiState.update { it.copy(chatMessages = emptyList()) }
    }

    fun abortChat() {
        chatJob?.cancel()
        chatJob = null
    }

    fun sendChatMessage(userMessage: String, isAutoTurn: Boolean = false) {
        val state = _uiState.value
        val trimmed = userMessage.trim()
        if (trimmed.isEmpty() || state.isChatLoading || state.isAnimating || state.isAiThinking) return

        val config: ApiConfig = state.apiConfig
        if (config.model.isBlank()) {
            appendChat(ChatRole.ERROR, "Konfigurasi Belum Lengkap", "Isi nama model terlebih dahulu pada Pengaturan Koneksi API.")
            return
        }
        if (config.apiKey.isBlank() && config.provider != ApiProvider.CUSTOM) {
            appendChat(ChatRole.ERROR, "API Key Kosong", "Masukkan API Key untuk penyedia yang dipilih sebelum mengirim pesan.")
            _uiState.update { it.copy(apiConfigExpanded = true) }
            return
        }

        if (!isAutoTurn) {
            appendChat(ChatRole.USER, "Anda", trimmed)
        }
        apiHistory.add(ApiChatTurn("user", trimmed))
        if (apiHistory.size > 12) {
            apiHistory.removeAt(0)
        }

        chatJob?.cancel()
        chatJob = viewModelScope.launch {
            _uiState.update { it.copy(isChatLoading = true) }
            syncState()

            try {
                val statusDesc = when {
                    engine.inCheckmate() -> "Skakmat (permainan selesai)"
                    engine.inDraw() -> "Seri / Remis (permainan selesai)"
                    engine.inCheck() -> "Berjalan (${engine.currentTurn().displayName} sedang Skak)"
                    else -> "Berjalan normal"
                }
                val systemPrompt = ChatbotApiClient.buildSystemPrompt(
                    turnName = engine.currentTurn().displayName,
                    statusDesc = statusDesc,
                    fen = engine.toFen(),
                    pgn = engine.toPgn(),
                    legalSanMoves = engine.legalSanMoves()
                )
                val rawReply = apiClient.sendMessage(config, systemPrompt, apiHistory.toList())
                val parsed = ChatbotApiClient.parseBotJson(rawReply)
                apiHistory.add(ApiChatTurn("assistant", parsed.reply))

                if (parsed.action == "reset") {
                    engine.reset()
                    appendConsole("Chatbot mereset papan ke posisi awal.", ConsoleTone.INFO)
                    syncState()
                } else if (parsed.action == "undo" && engine.historySan().isNotEmpty()) {
                    engine.undo()
                    appendConsole("Chatbot membatalkan langkah terakhir.", ConsoleTone.INFO)
                    syncState()
                }

                val cleanMoves = parsed.moves
                    .map { it.replace(Regex("^\\d+\\.+\\s*"), "").trim() }
                    .filter { it.isNotEmpty() }

                val label = "Chatbot ${config.provider.name} (${config.model})"
                appendChat(ChatRole.ASSISTANT, label, parsed.reply, cleanMoves)

                _uiState.update { it.copy(isChatLoading = false) }
                if (cleanMoves.isNotEmpty()) {
                    playSequence(cleanMoves, source = "chatbot")
                } else {
                    syncState()
                }
            } catch (ce: CancellationException) {
                if (apiHistory.isNotEmpty() && apiHistory.last().role == "user") {
                    apiHistory.removeAt(apiHistory.lastIndex)
                }
                appendChat(ChatRole.ERROR, "Dibatalkan", "Permintaan ke Chatbot API dibatalkan oleh pengguna.")
                _uiState.update { it.copy(isChatLoading = false) }
                syncState()
                throw ce
            } catch (ex: Exception) {
                if (apiHistory.isNotEmpty() && apiHistory.last().role == "user") {
                    apiHistory.removeAt(apiHistory.lastIndex)
                }
                appendChat(
                    ChatRole.ERROR,
                    "Gagal Menghubungi API",
                    ex.message ?: "Terjadi kesalahan jaringan."
                )
                _uiState.update { it.copy(isChatLoading = false) }
                syncState()
            } finally {
                chatJob = null
            }
        }
    }

    private fun playSequence(tokens: List<String>, source: String) {
        sequenceJob?.cancel()
        sequenceJob = viewModelScope.launch {
            var lastExecuted: ChessMove? = null
            for (tok in tokens) {
                if (engine.isGameOver()) break
                val mv = engine.resolveSmartMove(tok)
                if (mv == null) {
                    if (source == "chatbot") {
                        appendChat(
                            ChatRole.ERROR,
                            "Peringatan Validasi Langkah",
                            "Langkah \"$tok\" dari AI tidak legal di posisi ini dan dilewati."
                        )
                    } else {
                        explainInvalidCode(tok)
                    }
                    syncState()
                    break
                }
                lastExecuted = mv
                runMoveAnimationAndWait(mv, silent = false)
                delay(60)
            }
            if (lastExecuted != null) {
                afterMoveSettled(lastExecuted, source)
            }
        }
    }

    private fun executeAnimatedMove(move: ChessMove, silent: Boolean, source: String) {
        viewModelScope.launch {
            runMoveAnimationAndWait(move, silent)
            afterMoveSettled(move, source)
        }
    }

    private suspend fun runMoveAnimationAndWait(move: ChessMove, silent: Boolean) {
        val token = nextId++
        if (!silent) {
            val op = engine.detectOpening()
            val capNote = move.captured?.let { " (memakan ${it.displayName})" }.orEmpty()
            val opNote = if (op.isNotEmpty()) ", Pembukaan: $op" else ""
            appendConsole(
                "${move.color.displayName} melangkah ${move.san} (${move.from.algebraic} ke ${move.to.algebraic})$capNote$opNote.",
                ConsoleTone.OK
            )
        }
        _uiState.update {
            it.copy(
                selectedSquare = null,
                legalTargets = emptyList(),
                isAnimating = true,
                activeAnimation = MoveAnimationState(move, token)
            )
        }
        syncState()
        delay(250)
        _uiState.update {
            it.copy(
                isAnimating = false,
                activeAnimation = null
            )
        }
        syncState()
    }

    private fun afterMoveSettled(lastMove: ChessMove, source: String) {
        if (engine.isGameOver()) return
        val state = _uiState.value
        val cfg = state.apiConfig
        if (source == "human" && state.gameMode == GameMode.SANDBOX && cfg.autoChatReply) {
            if (cfg.apiKey.isNotBlank() || cfg.provider == ApiProvider.CUSTOM) {
                sendChatMessage(
                    "Saya baru menjalankan langkah ${lastMove.san}. Sekarang giliranmu: pilih 1 langkah legal di papan dan jelaskan singkat alasanmu!",
                    isAutoTurn = true
                )
                return
            }
        }
        maybeTriggerAiTurn()
    }

    private fun maybeTriggerAiTurn() {
        if (engine.isGameOver() || _uiState.value.isBusy) return
        if (!isHumanTurnForCurrentState()) {
            runLocalAiMove()
        }
    }

    private fun isHumanTurnForCurrentState(): Boolean = when (_uiState.value.gameMode) {
        GameMode.SANDBOX -> true
        GameMode.AI_BLACK -> engine.currentTurn() == com.klubcatur.klasik.model.PieceColor.WHITE
        GameMode.AI_WHITE -> engine.currentTurn() == com.klubcatur.klasik.model.PieceColor.BLACK
    }

    private fun explainInvalidCode(token: String) {
        val turnName = engine.currentTurn().displayName
        val sample = engine.legalSanMoves().take(6).joinToString(", ")
        if (token.equals("c6", ignoreCase = true) &&
            engine.currentTurn() == com.klubcatur.klasik.model.PieceColor.WHITE &&
            engine.historySan().isEmpty()
        ) {
            appendConsole(
                "Kode \"c6\" tidak legal untuk Putih di langkah pertama (c6 adalah balasan khas Hitam pada Pertahanan Caro-Kann setelah 1. e4). Pilihan valid Putih saat ini: $sample.",
                ConsoleTone.ERROR
            )
            return
        }
        appendConsole(
            "Kode \"$token\" tidak valid untuk giliran $turnName. Contoh langkah legal: ${sample.ifBlank { "tidak ada" }}.",
            ConsoleTone.ERROR
        )
    }

    private fun clearSelection() {
        _uiState.update { it.copy(selectedSquare = null, legalTargets = emptyList()) }
    }

    private fun appendConsole(message: String, tone: ConsoleTone) {
        val entry = ConsoleEntry(id = nextId++, message = message, tone = tone)
        _uiState.update { it.copy(consoleEntries = (it.consoleEntries + entry).takeLast(40)) }
    }

    private fun appendChat(
        role: ChatRole,
        sender: String,
        text: String,
        executedMoves: List<String> = emptyList()
    ) {
        val msg = ChatMessage(
            id = nextId++,
            role = role,
            senderLabel = sender,
            text = text,
            executedMoves = executedMoves
        )
        _uiState.update { it.copy(chatMessages = it.chatMessages + msg) }
    }

    private fun syncState() {
        val turn = engine.currentTurn()
        val inCheck = engine.inCheck()
        val inMate = engine.inCheckmate()
        val inStale = engine.inStalemate()
        val inDraw = engine.inDraw()
        val gameOver = inMate || inDraw
        val evalRaw = ChessAi.evaluateBoard(engine)
        val pawns = evalRaw / 100.0
        val fraction = (0.5f + (pawns * 0.06).toFloat()).coerceIn(0.05f, 0.95f)
        val evalLabel = if (abs(evalRaw) > 90000) {
            if (evalRaw > 0) "+M" else "-M"
        } else {
            val formatted = String.format(Locale.US, "%.1f", pawns)
            if (pawns >= 0) "+$formatted" else formatted
        }

        val current = _uiState.value
        val statusText = when {
            current.isChatLoading -> "Menghubungi Chatbot API..."
            current.isAiThinking -> "Mesin lokal sedang menganalisis langkah terbaik..."
            inMate -> "SKAKMAT: ${turn.opposite().displayName} menang."
            inStale -> "Permainan berakhir seri (Stalemate)."
            inDraw -> "Permainan berakhir seri (Remis)."
            else -> "Giliran ${turn.displayName} melangkah${if (inCheck) " (Skak)" else "."}"
        }

        val humanTurnNow = when (current.gameMode) {
            GameMode.SANDBOX -> true
            GameMode.AI_BLACK -> turn == com.klubcatur.klasik.model.PieceColor.WHITE
            GameMode.AI_WHITE -> turn == com.klubcatur.klasik.model.PieceColor.BLACK
        }

        _uiState.update {
            it.copy(
                board = engine.getBoardSnapshot(),
                turn = turn,
                lastMove = engine.lastMove(),
                inCheck = inCheck,
                inCheckmate = inMate,
                inStalemate = inStale,
                inDraw = inDraw,
                isGameOver = gameOver,
                statusText = statusText,
                openingName = engine.detectOpening(),
                evaluationScore = evalRaw,
                evalLabel = evalLabel,
                evalFraction = fraction,
                moveHistory = engine.historySan(),
                legalSanSamples = if (!gameOver && humanTurnNow) engine.legalSanMoves().take(8) else emptyList(),
                pgn = engine.toPgn(),
                fen = engine.toFen()
            )
        }
    }
}
