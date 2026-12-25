package com.klubcatur.klasik.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.FormatListNumbered
import androidx.compose.material.icons.outlined.GridOn
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.SwapVert
import androidx.compose.material.icons.outlined.Terminal
import androidx.compose.material.icons.outlined.Undo
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.klubcatur.klasik.model.AppTab
import com.klubcatur.klasik.model.GameMode
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.ui.components.ChatbotPanel
import com.klubcatur.klasik.ui.components.CodeConsolePanel
import com.klubcatur.klasik.ui.components.EvaluationBar
import com.klubcatur.klasik.ui.components.InteractiveChessBoard
import com.klubcatur.klasik.ui.components.PlayerStrip
import com.klubcatur.klasik.ui.components.PromotionDialog
import com.klubcatur.klasik.ui.components.ScoresheetPanel
import com.klubcatur.klasik.ui.components.StatusBanner
import com.klubcatur.klasik.ui.theme.KlubCaturTheme
import com.klubcatur.klasik.ui.theme.LocalChessPalette
import com.klubcatur.klasik.viewmodel.ChessViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KlubCaturApp(viewModel: ChessViewModel = viewModel()) {
    val state by viewModel.uiState.collectAsState()
    val clipboard = LocalClipboardManager.current
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.snackbarMessage) {
        val msg = state.snackbarMessage
        if (msg != null) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearSnackbar()
        }
    }

    KlubCaturTheme(darkTheme = state.isDarkTheme) {
        val palette = LocalChessPalette.current

        Scaffold(
            containerColor = palette.pageBackground,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = palette.surface,
                        titleContentColor = palette.textMain
                    ),
                    title = {
                        Text(
                            text = "Klub Catur Klasik",
                            style = MaterialTheme.typography.headlineSmall,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    actions = {
                        IconButton(onClick = { viewModel.toggleTheme() }) {
                            Icon(
                                imageVector = if (state.isDarkTheme) Icons.Outlined.LightMode else Icons.Outlined.DarkMode,
                                contentDescription = "Ganti tema",
                                tint = palette.textMain
                            )
                        }
                        IconButton(onClick = { viewModel.flipBoard() }, enabled = !state.isAnimating) {
                            Icon(
                                imageVector = Icons.Outlined.SwapVert,
                                contentDescription = "Putar papan",
                                tint = palette.textMain
                            )
                        }
                        IconButton(onClick = { viewModel.undoMove() }, enabled = !state.isBusy && state.moveHistory.isNotEmpty()) {
                            Icon(
                                imageVector = Icons.Outlined.Undo,
                                contentDescription = "Undo",
                                tint = palette.textMain
                            )
                        }
                        IconButton(onClick = { viewModel.resetGame() }) {
                            Icon(
                                imageVector = Icons.Outlined.Refresh,
                                contentDescription = "Reset papan",
                                tint = palette.statusErr
                            )
                        }
                    }
                )
            },
            bottomBar = {
                BoxWithConstraints {
                    if (maxWidth < 760.dp) {
                        NavigationBar(containerColor = palette.surface) {
                            AppTab.entries.forEach { tab ->
                                val icon = when (tab) {
                                    AppTab.BOARD -> Icons.Outlined.GridOn
                                    AppTab.CHAT -> Icons.Outlined.AutoAwesome
                                    AppTab.CODE -> Icons.Outlined.Terminal
                                    AppTab.SCORESHEET -> Icons.Outlined.FormatListNumbered
                                }
                                NavigationBarItem(
                                    selected = state.selectedTab == tab,
                                    onClick = { viewModel.selectTab(tab) },
                                    icon = { Icon(icon, contentDescription = tab.label) },
                                    label = { Text(tab.label, maxLines = 1) }
                                )
                            }
                        }
                    }
                }
            }
        ) { innerPadding ->
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                val isWide = maxWidth >= 760.dp
                val copyPgn = {
                    clipboard.setText(AnnotatedString(state.pgn))
                    viewModel.showCopiedFeedback("Notasi PGN")
                }
                val copyFen = {
                    clipboard.setText(AnnotatedString(state.fen))
                    viewModel.showCopiedFeedback("Posisi FEN")
                }

                if (isWide) {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(20.dp),
                        horizontalArrangement = Arrangement.spacedBy(24.dp)
                    ) {
                        // Left board column
                        Row(
                            modifier = Modifier
                                .weight(0.95f)
                                .height(IntrinsicSize.Min),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            EvaluationBar(
                                evalLabel = state.evalLabel,
                                evalFraction = state.evalFraction,
                                vertical = true,
                                modifier = Modifier.fillMaxHeight()
                            )
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .background(palette.surface, RoundedCornerShape(10.dp))
                                    .border(1.dp, palette.border, RoundedCornerShape(10.dp))
                                    .padding(12.dp)
                            ) {
                                val topIsBlack = !state.flipped
                                val topTurn = if (topIsBlack) PieceColor.BLACK else PieceColor.WHITE
                                PlayerStrip(
                                    label = if (topIsBlack) "Hitam" else "Putih",
                                    isActive = state.turn == topTurn && !state.isGameOver
                                )
                                InteractiveChessBoard(
                                    state = state,
                                    onSquareTapped = viewModel::onSquareTapped,
                                    onPieceDragged = viewModel::onPieceDragged
                                )
                                PlayerStrip(
                                    label = if (topIsBlack) "Putih" else "Hitam",
                                    isActive = state.turn != topTurn && !state.isGameOver
                                )
                            }
                        }

                        // Right scrollable tools column
                        Column(
                            modifier = Modifier
                                .weight(1.05f)
                                .verticalScroll(rememberScrollState()),
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            ModeControlsRow(
                                gameMode = state.gameMode,
                                aiDepth = state.aiDepth,
                                enabled = !state.isBusy,
                                onModeChange = viewModel::setGameMode,
                                onDepthChange = viewModel::setAiDepth
                            )
                            StatusBanner(
                                statusText = state.statusText,
                                openingName = state.openingName,
                                isCheckmate = state.inCheckmate
                            )
                            ChatbotPanel(
                                state = state,
                                onToggleConfig = viewModel::toggleApiConfigExpanded,
                                onProviderChange = viewModel::updateApiProvider,
                                onModelChange = viewModel::updateApiModel,
                                onKeyChange = viewModel::updateApiKey,
                                onCustomUrlChange = viewModel::updateCustomUrl,
                                onAutoReplyChange = viewModel::updateAutoChatReply,
                                onSendMessage = { viewModel.sendChatMessage(it) },
                                onAbort = viewModel::abortChat,
                                onClearChat = viewModel::clearChat
                            )
                            CodeConsolePanel(
                                state = state,
                                onExecuteCode = viewModel::processCodeInput,
                                onRequestHint = viewModel::requestAiHint,
                                onRunLocalAi = viewModel::runLocalAiMove,
                                onDemoCaroKann = viewModel::runDemoCaroKann
                            )
                            ScoresheetPanel(
                                state = state,
                                onCopyPgn = copyPgn,
                                onCopyFen = copyFen
                            )
                        }
                    }
                } else {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        StatusBanner(
                            statusText = state.statusText,
                            openingName = state.openingName,
                            isCheckmate = state.inCheckmate
                        )

                        when (state.selectedTab) {
                            AppTab.BOARD -> {
                                EvaluationBar(
                                    evalLabel = state.evalLabel,
                                    evalFraction = state.evalFraction,
                                    vertical = false
                                )
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(palette.surface, RoundedCornerShape(10.dp))
                                        .border(1.dp, palette.border, RoundedCornerShape(10.dp))
                                        .padding(10.dp)
                                ) {
                                    val topIsBlack = !state.flipped
                                    val topTurn = if (topIsBlack) PieceColor.BLACK else PieceColor.WHITE
                                    PlayerStrip(
                                        label = if (topIsBlack) "Hitam" else "Putih",
                                        isActive = state.turn == topTurn && !state.isGameOver
                                    )
                                    InteractiveChessBoard(
                                        state = state,
                                        onSquareTapped = viewModel::onSquareTapped,
                                        onPieceDragged = viewModel::onPieceDragged
                                    )
                                    PlayerStrip(
                                        label = if (topIsBlack) "Putih" else "Hitam",
                                        isActive = state.turn != topTurn && !state.isGameOver
                                    )
                                }
                                ModeControlsRow(
                                    gameMode = state.gameMode,
                                    aiDepth = state.aiDepth,
                                    enabled = !state.isBusy,
                                    onModeChange = viewModel::setGameMode,
                                    onDepthChange = viewModel::setAiDepth
                                )
                            }

                            AppTab.CHAT -> ChatbotPanel(
                                state = state,
                                onToggleConfig = viewModel::toggleApiConfigExpanded,
                                onProviderChange = viewModel::updateApiProvider,
                                onModelChange = viewModel::updateApiModel,
                                onKeyChange = viewModel::updateApiKey,
                                onCustomUrlChange = viewModel::updateCustomUrl,
                                onAutoReplyChange = viewModel::updateAutoChatReply,
                                onSendMessage = { viewModel.sendChatMessage(it) },
                                onAbort = viewModel::abortChat,
                                onClearChat = viewModel::clearChat
                            )

                            AppTab.CODE -> CodeConsolePanel(
                                state = state,
                                onExecuteCode = viewModel::processCodeInput,
                                onRequestHint = viewModel::requestAiHint,
                                onRunLocalAi = viewModel::runLocalAiMove,
                                onDemoCaroKann = viewModel::runDemoCaroKann
                            )

                            AppTab.SCORESHEET -> ScoresheetPanel(
                                state = state,
                                onCopyPgn = copyPgn,
                                onCopyFen = copyFen
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }

        state.pendingPromotion?.let { pending ->
            PromotionDialog(
                color = pending.color,
                onSelect = viewModel::confirmPromotion,
                onDismiss = viewModel::cancelPromotion
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ModeControlsRow(
    gameMode: GameMode,
    aiDepth: Int,
    enabled: Boolean,
    onModeChange: (GameMode) -> Unit,
    onDepthChange: (Int) -> Unit
) {
    var modeExpanded by remember { mutableStateOf(false) }
    var depthExpanded by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        ExposedDropdownMenuBox(
            expanded = modeExpanded,
            onExpandedChange = { if (enabled) modeExpanded = it },
            modifier = Modifier.weight(1.4f)
        ) {
            OutlinedTextField(
                value = gameMode.label,
                onValueChange = {},
                readOnly = true,
                enabled = enabled,
                singleLine = true,
                label = { Text("Mode Permainan") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = modeExpanded) },
                modifier = Modifier
                    .fillMaxWidth()
                    .menuAnchor()
            )
            ExposedDropdownMenu(
                expanded = modeExpanded,
                onDismissRequest = { modeExpanded = false }
            ) {
                GameMode.entries.forEach { mode ->
                    DropdownMenuItem(
                        text = { Text(mode.label) },
                        onClick = {
                            onModeChange(mode)
                            modeExpanded = false
                        }
                    )
                }
            }
        }

        ExposedDropdownMenuBox(
            expanded = depthExpanded,
            onExpandedChange = { if (enabled) depthExpanded = it },
            modifier = Modifier.weight(1f)
        ) {
            OutlinedTextField(
                value = "Depth $aiDepth",
                onValueChange = {},
                readOnly = true,
                enabled = enabled,
                singleLine = true,
                label = { Text("Mesin Lokal") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = depthExpanded) },
                modifier = Modifier
                    .fillMaxWidth()
                    .menuAnchor()
            )
            ExposedDropdownMenu(
                expanded = depthExpanded,
                onDismissRequest = { depthExpanded = false }
            ) {
                listOf(1 to "Dasar (Depth 1)", 2 to "Menengah (Depth 2)", 3 to "Taktis (Depth 3)").forEach { (d, label) ->
                    DropdownMenuItem(
                        text = { Text(label) },
                        onClick = {
                            onDepthChange(d)
                            depthExpanded = false
                        }
                    )
                }
            }
        }
    }
}
