package com.klubcatur.klasik.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.klubcatur.klasik.model.ApiProvider
import com.klubcatur.klasik.model.ChatMessage
import com.klubcatur.klasik.model.ChatRole
import com.klubcatur.klasik.model.ChessUiState
import com.klubcatur.klasik.model.ConsoleTone
import com.klubcatur.klasik.model.PieceColor
import com.klubcatur.klasik.model.PieceType
import com.klubcatur.klasik.ui.theme.LocalChessPalette

@Composable
fun StatusBanner(
    statusText: String,
    openingName: String,
    isCheckmate: Boolean,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(
                if (isCheckmate) palette.statusErrSoft else palette.surface,
                RoundedCornerShape(8.dp)
            )
            .border(
                1.dp,
                if (isCheckmate) palette.statusErr else palette.border,
                RoundedCornerShape(8.dp)
            )
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = statusText,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (isCheckmate) palette.statusErr else palette.textMain,
            modifier = Modifier.weight(1f)
        )
        if (openingName.isNotEmpty()) {
            Spacer(Modifier.width(8.dp))
            Text(
                text = openingName,
                fontSize = 12.sp,
                fontStyle = FontStyle.Italic,
                color = palette.textMuted
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatbotPanel(
    state: ChessUiState,
    onToggleConfig: () -> Unit,
    onProviderChange: (ApiProvider) -> Unit,
    onModelChange: (String) -> Unit,
    onKeyChange: (String) -> Unit,
    onCustomUrlChange: (String) -> Unit,
    onAutoReplyChange: (Boolean) -> Unit,
    onSendMessage: (String) -> Unit,
    onAbort: () -> Unit,
    onClearChat: () -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    val cfg = state.apiConfig
    var chatInput by remember { mutableStateOf("") }
    var showKey by remember { mutableStateOf(false) }
    var providerMenuOpen by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()

    LaunchedEffect(state.chatMessages.size) {
        if (state.chatMessages.isNotEmpty()) {
            listState.animateScrollToItem(state.chatMessages.lastIndex)
        }
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(palette.surface, RoundedCornerShape(10.dp))
            .border(1.dp, palette.border, RoundedCornerShape(10.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Chatbot Catur via API",
                style = MaterialTheme.typography.titleMedium,
                color = palette.textMain
            )
            OutlinedButton(
                onClick = onClearChat,
                enabled = !state.isBusy
            ) {
                Text("Bersihkan", maxLines = 1)
            }
        }

        // Collapsible BYOK configuration
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(palette.insetSurface, RoundedCornerShape(8.dp))
                .border(1.dp, palette.border, RoundedCornerShape(8.dp))
                .padding(12.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onToggleConfig),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Pengaturan Koneksi API (BYOK)",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textMain
                )
                Icon(
                    imageVector = if (state.apiConfigExpanded) Icons.Outlined.ExpandLess else Icons.Outlined.ExpandMore,
                    contentDescription = if (state.apiConfigExpanded) "Tutup pengaturan" else "Buka pengaturan",
                    tint = palette.textMuted
                )
            }

            AnimatedVisibility(visible = state.apiConfigExpanded) {
                Column(
                    modifier = Modifier.padding(top = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ExposedDropdownMenuBox(
                        expanded = providerMenuOpen,
                        onExpandedChange = { providerMenuOpen = it }
                    ) {
                        OutlinedTextField(
                            value = cfg.provider.label,
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Penyedia API") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = providerMenuOpen) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .menuAnchor()
                        )
                        ExposedDropdownMenu(
                            expanded = providerMenuOpen,
                            onDismissRequest = { providerMenuOpen = false }
                        ) {
                            ApiProvider.entries.forEach { provider ->
                                DropdownMenuItem(
                                    text = { Text(provider.label) },
                                    onClick = {
                                        onProviderChange(provider)
                                        providerMenuOpen = false
                                    }
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = cfg.model,
                        onValueChange = onModelChange,
                        label = { Text("Nama Model") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (cfg.provider == ApiProvider.CUSTOM) {
                        OutlinedTextField(
                            value = cfg.customUrl,
                            onValueChange = onCustomUrlChange,
                            label = { Text("URL Endpoint Chat Completions") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    OutlinedTextField(
                        value = cfg.apiKey,
                        onValueChange = onKeyChange,
                        label = { Text("API Key") },
                        singleLine = true,
                        visualTransformation = if (showKey) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(onClick = { showKey = !showKey }) {
                                Icon(
                                    imageVector = if (showKey) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                    contentDescription = if (showKey) "Sembunyikan kunci" else "Lihat kunci"
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onAutoReplyChange(!cfg.autoChatReply) }
                    ) {
                        Checkbox(
                            checked = cfg.autoChatReply,
                            onCheckedChange = onAutoReplyChange
                        )
                        Text(
                            text = "Auto-balas langkah saya di papan via Chatbot API",
                            fontSize = 13.sp,
                            color = palette.textMain
                        )
                    }
                }
            }
        }

        // Chat log
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 160.dp, max = 280.dp)
                .background(palette.pageBackground, RoundedCornerShape(8.dp))
                .border(1.dp, palette.border, RoundedCornerShape(8.dp))
                .padding(12.dp)
        ) {
            if (state.chatMessages.isEmpty()) {
                Text(
                    text = "Masukkan API Key di atas, lalu kirim pesan seperti \"Jalan dengan e4\", \"Balas dengan c6 dan jelaskan Caro-Kann\", atau \"Analisa posisi sekarang\".",
                    fontSize = 13.sp,
                    color = palette.textMuted,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.align(Alignment.Center)
                )
            } else {
                LazyColumn(
                    state = listState,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(state.chatMessages, key = { it.id }) { msg ->
                        ChatBubble(message = msg)
                    }
                }
            }
        }

        // Input row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = chatInput,
                onValueChange = { chatInput = it },
                placeholder = { Text("Contoh: Jalankan c6 lalu jelaskan...") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                keyboardActions = KeyboardActions(onSend = {
                    if (chatInput.isNotBlank()) {
                        onSendMessage(chatInput)
                        chatInput = ""
                    }
                }),
                modifier = Modifier.weight(1f)
            )
            if (state.isChatLoading) {
                OutlinedButton(onClick = onAbort) {
                    Text("Batalkan", color = palette.statusErr)
                }
            } else {
                Button(
                    onClick = {
                        if (chatInput.isNotBlank()) {
                            onSendMessage(chatInput)
                            chatInput = ""
                        }
                    },
                    enabled = !state.isBusy,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.accent)
                ) {
                    Text("Kirim")
                }
            }
        }

        // Shortcut prompts
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(
                onClick = { onSendMessage("Jalan 1 langkah terbaik untuk giliran sekarang dan jelaskan alasan singkatnya.") },
                enabled = !state.isBusy
            ) {
                Text("Suruh AI Jalan", fontSize = 12.sp)
            }
            OutlinedButton(
                onClick = { onSendMessage("Analisa posisi papan saat ini: siapa lebih unggul dan apa ancaman utamanya?") },
                enabled = !state.isBusy
            ) {
                Text("Analisa Posisi", fontSize = 12.sp)
            }
            OutlinedButton(
                onClick = { onSendMessage("Reset papan lalu mainkan pembukaan Caro-Kann 1. e4 c6 2. d4 d5 dan jelaskan ide utamanya.") },
                enabled = !state.isBusy
            ) {
                Text("Demo Caro-Kann", fontSize = 12.sp)
            }
        }
    }
}

@Composable
private fun ChatBubble(message: ChatMessage) {
    val palette = LocalChessPalette.current
    val bg = when (message.role) {
        ChatRole.USER -> palette.insetSurface
        ChatRole.ASSISTANT -> palette.surface
        ChatRole.ERROR -> palette.statusErrSoft
    }
    val borderColor = when (message.role) {
        ChatRole.USER -> palette.borderStrong
        ChatRole.ASSISTANT -> palette.border
        ChatRole.ERROR -> palette.statusErr
    }
    val textColor = if (message.role == ChatRole.ERROR) palette.statusErr else palette.textMain

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(bg, RoundedCornerShape(8.dp))
            .border(1.dp, borderColor, RoundedCornerShape(8.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(
            text = message.senderLabel,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = palette.textMuted
        )
        Text(
            text = message.text,
            fontSize = 13.sp,
            color = textColor
        )
        if (message.executedMoves.isNotEmpty()) {
            Text(
                text = "Dijalankan di papan: ${message.executedMoves.joinToString(" ")}",
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = palette.statusOk
            )
        }
    }
}

@Composable
fun CodeConsolePanel(
    state: ChessUiState,
    onExecuteCode: (String) -> Unit,
    onRequestHint: () -> Unit,
    onRunLocalAi: () -> Unit,
    onDemoCaroKann: () -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    var codeText by remember { mutableStateOf("") }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(palette.surface, RoundedCornerShape(10.dp))
            .border(1.dp, palette.border, RoundedCornerShape(10.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Input Kode Cepat & Mesin Lokal",
            style = MaterialTheme.typography.titleMedium,
            color = palette.textMain
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = codeText,
                onValueChange = { codeText = it },
                placeholder = { Text("c6, e4, Nf3, O-O, atau saran") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = {
                    if (codeText.isNotBlank()) {
                        onExecuteCode(codeText)
                        codeText = ""
                    }
                }),
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = {
                    if (codeText.isNotBlank()) {
                        onExecuteCode(codeText)
                        codeText = ""
                    }
                },
                enabled = !state.isBusy,
                colors = ButtonDefaults.buttonColors(containerColor = palette.accent)
            ) {
                Text("Jalankan")
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(onClick = onRequestHint, enabled = !state.isBusy) {
                Text("Saran Mesin")
            }
            OutlinedButton(onClick = onRunLocalAi, enabled = !state.isBusy) {
                Text("1 Langkah Mesin")
            }
            OutlinedButton(onClick = onDemoCaroKann, enabled = !state.isBusy) {
                Text("Demo Caro-Kann")
            }
        }

        if (state.legalSanSamples.isNotEmpty()) {
            Text(
                text = "Contoh kode langkah legal giliran ini:",
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = palette.textMuted
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                state.legalSanSamples.forEach { san ->
                    OutlinedButton(
                        onClick = { onExecuteCode(san) },
                        enabled = !state.isBusy
                    ) {
                        Text(
                            text = san,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp
                        )
                    }
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 80.dp, max = 180.dp)
                .background(palette.insetSurface, RoundedCornerShape(8.dp))
                .border(1.dp, palette.border, RoundedCornerShape(8.dp))
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            state.consoleEntries.takeLast(6).forEachIndexed { idx, entry ->
                if (idx > 0) HorizontalDivider(color = palette.border)
                val toneColor = when (entry.tone) {
                    ConsoleTone.OK -> palette.statusOk
                    ConsoleTone.ERROR -> palette.statusErr
                    ConsoleTone.AI -> palette.textMain
                    ConsoleTone.INFO -> palette.textMuted
                }
                Text(
                    text = entry.message,
                    fontSize = 12.sp,
                    color = toneColor
                )
            }
        }
    }
}

@Composable
fun ScoresheetPanel(
    state: ChessUiState,
    onCopyPgn: () -> Unit,
    onCopyFen: () -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = LocalChessPalette.current
    val history = state.moveHistory

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(palette.surface, RoundedCornerShape(10.dp))
            .border(1.dp, palette.border, RoundedCornerShape(10.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Buku Skor (PGN)",
                style = MaterialTheme.typography.titleMedium,
                color = palette.textMain
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = onCopyPgn) { Text("Salin PGN", fontSize = 12.sp) }
                OutlinedButton(onClick = onCopyFen) { Text("Salin FEN", fontSize = 12.sp) }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 110.dp, max = 260.dp)
                .background(palette.pageBackground, RoundedCornerShape(8.dp))
                .border(1.dp, palette.border, RoundedCornerShape(8.dp))
                .padding(8.dp)
        ) {
            if (history.isEmpty()) {
                Text(
                    text = "Belum ada langkah. Sentuh bidak di papan, ketik kode, atau perintahkan chatbot.",
                    fontSize = 13.sp,
                    color = palette.textMuted,
                    modifier = Modifier.padding(8.dp)
                )
            } else {
                for (i in history.indices step 2) {
                    val rowBg = if ((i / 2) % 2 == 0) palette.insetSurface else palette.pageBackground
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(4.dp))
                            .background(rowBg)
                            .padding(horizontal = 8.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = "${i / 2 + 1}.",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp,
                            color = palette.textMuted,
                            modifier = Modifier.width(40.dp)
                        )
                        Text(
                            text = history[i],
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textMain,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = history.getOrNull(i + 1).orEmpty(),
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textMain,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun PromotionDialog(
    color: PieceColor,
    onSelect: (PieceType) -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalChessPalette.current
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(palette.surface, RoundedCornerShape(12.dp))
                .border(1.dp, palette.borderStrong, RoundedCornerShape(12.dp))
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Pilih Bidak Promosi",
                style = MaterialTheme.typography.titleMedium,
                color = palette.textMain
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf(PieceType.QUEEN, PieceType.ROOK, PieceType.BISHOP, PieceType.KNIGHT).forEach { type ->
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(60.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(palette.insetSurface)
                            .border(1.dp, palette.border, RoundedCornerShape(8.dp))
                            .clickable { onSelect(type) }
                            .padding(8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        ChessPieceIcon(type = type, color = color)
                    }
                }
            }
            TextButton(onClick = onDismiss) {
                Text("Batal", color = palette.textMuted)
            }
        }
    }
}
