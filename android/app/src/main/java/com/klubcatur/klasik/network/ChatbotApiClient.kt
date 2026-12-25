package com.klubcatur.klasik.network

import com.klubcatur.klasik.model.ApiConfig
import com.klubcatur.klasik.model.ApiProvider
import com.klubcatur.klasik.model.BotParsedResponse
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class ApiChatTurn(val role: String, val content: String)

/**
 * Direct BYOK HTTP client supporting OpenAI, Google Gemini, Anthropic Claude,
 * and OpenAI-compatible endpoints (Groq, DeepSeek, OpenRouter, Ollama).
 */
class ChatbotApiClient(
    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()
) {
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    suspend fun sendMessage(
        config: ApiConfig,
        systemPrompt: String,
        history: List<ApiChatTurn>
    ): String = withContext(Dispatchers.IO) {
        when (config.provider) {
            ApiProvider.OPENAI, ApiProvider.CUSTOM -> callOpenAiCompatible(config, systemPrompt, history)
            ApiProvider.GEMINI -> callGemini(config, systemPrompt, history)
            ApiProvider.CLAUDE -> callClaude(config, systemPrompt, history)
        }
    }

    private fun callOpenAiCompatible(
        config: ApiConfig,
        systemPrompt: String,
        history: List<ApiChatTurn>
    ): String {
        val url = if (config.provider == ApiProvider.OPENAI) {
            "https://api.openai.com/v1/chat/completions"
        } else {
            config.customUrl.trim()
        }
        require(url.isNotEmpty()) { "URL endpoint OpenAI-Compatible belum diisi." }

        val messagesArray = JSONArray().apply {
            put(JSONObject().put("role", "system").put("content", systemPrompt))
            history.forEach { turn ->
                put(JSONObject().put("role", turn.role).put("content", turn.content))
            }
        }

        val payload = JSONObject()
            .put("model", config.model.trim())
            .put("messages", messagesArray)
            .put("temperature", 0.4)

        val requestBuilder = Request.Builder()
            .url(url)
            .post(payload.toString().toRequestBody(jsonMediaType))
            .header("Content-Type", "application/json")

        if (config.apiKey.isNotBlank()) {
            requestBuilder.header("Authorization", "Bearer ${config.apiKey.trim()}")
        }

        client.newCall(requestBuilder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrNull()
            if (!response.isSuccessful) {
                val errMsg = json?.optJSONObject("error")?.optString("message").orEmpty()
                throw IllegalStateException(errMsg.ifBlank { "HTTP ${response.code} dari API" })
            }
            val content = json
                ?.optJSONArray("choices")
                ?.optJSONObject(0)
                ?.optJSONObject("message")
                ?.optString("content")
                .orEmpty()
            if (content.isBlank()) throw IllegalStateException("Respons API kosong atau format tidak dikenali.")
            return content
        }
    }

    private fun callGemini(
        config: ApiConfig,
        systemPrompt: String,
        history: List<ApiChatTurn>
    ): String {
        val encodedModel = URLEncoder.encode(config.model.trim(), Charsets.UTF_8.name())
        val encodedKey = URLEncoder.encode(config.apiKey.trim(), Charsets.UTF_8.name())
        val url = "https://generativelanguage.googleapis.com/v1beta/models/$encodedModel:generateContent?key=$encodedKey"

        val contents = JSONArray().apply {
            history.forEach { turn ->
                val geminiRole = if (turn.role == "assistant") "model" else "user"
                put(
                    JSONObject()
                        .put("role", geminiRole)
                        .put("parts", JSONArray().put(JSONObject().put("text", turn.content)))
                )
            }
        }

        val payload = JSONObject()
            .put(
                "systemInstruction",
                JSONObject().put("parts", JSONArray().put(JSONObject().put("text", systemPrompt)))
            )
            .put("contents", contents)
            .put("generationConfig", JSONObject().put("temperature", 0.4))

        val request = Request.Builder()
            .url(url)
            .post(payload.toString().toRequestBody(jsonMediaType))
            .header("Content-Type", "application/json")
            .build()

        client.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrNull()
            if (!response.isSuccessful) {
                val errMsg = json?.optJSONObject("error")?.optString("message").orEmpty()
                throw IllegalStateException(errMsg.ifBlank { "HTTP ${response.code} dari Gemini API" })
            }
            val parts = json
                ?.optJSONArray("candidates")
                ?.optJSONObject(0)
                ?.optJSONObject("content")
                ?.optJSONArray("parts")
            val text = buildString {
                if (parts != null) {
                    for (i in 0 until parts.length()) {
                        append(parts.optJSONObject(i)?.optString("text").orEmpty())
                    }
                }
            }.trim()
            if (text.isBlank()) throw IllegalStateException("Gemini tidak mengembalikan teks jawaban.")
            return text
        }
    }

    private fun callClaude(
        config: ApiConfig,
        systemPrompt: String,
        history: List<ApiChatTurn>
    ): String {
        val messages = JSONArray().apply {
            history.forEach { turn ->
                put(JSONObject().put("role", turn.role).put("content", turn.content))
            }
        }

        val payload = JSONObject()
            .put("model", config.model.trim())
            .put("max_tokens", 800)
            .put("system", systemPrompt)
            .put("messages", messages)

        val request = Request.Builder()
            .url("https://api.anthropic.com/v1/messages")
            .post(payload.toString().toRequestBody(jsonMediaType))
            .header("Content-Type", "application/json")
            .header("x-api-key", config.apiKey.trim())
            .header("anthropic-version", "2023-06-01")
            .build()

        client.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrNull()
            if (!response.isSuccessful) {
                val errMsg = json?.optJSONObject("error")?.optString("message").orEmpty()
                throw IllegalStateException(errMsg.ifBlank { "HTTP ${response.code} dari Claude API" })
            }
            val blocks = json?.optJSONArray("content")
            val text = buildString {
                if (blocks != null) {
                    for (i in 0 until blocks.length()) {
                        val b = blocks.optJSONObject(i) ?: continue
                        if (b.optString("type") == "text") {
                            if (isNotEmpty()) append('\n')
                            append(b.optString("text"))
                        }
                    }
                }
            }.trim()
            if (text.isBlank()) throw IllegalStateException("Claude tidak mengembalikan teks jawaban.")
            return text
        }
    }

    companion object {
        fun buildSystemPrompt(
            turnName: String,
            statusDesc: String,
            fen: String,
            pgn: String,
            legalSanMoves: List<String>
        ): String = """
            Kamu adalah asisten pelatih dan lawan catur interaktif di aplikasi Klub Catur Klasik.
            Gunakan Bahasa Indonesia yang jelas, ramah, ringkas, dan JANGAN gunakan karakter em dash.

            KONDISI PAPAN SAAT INI:
            - Giliran melangkah: $turnName
            - Status permainan: $statusDesc
            - Posisi FEN: $fen
            - Riwayat PGN: ${pgn.ifBlank { "(belum ada langkah)" }}
            - Daftar langkah LEGAL saat ini (SAN): ${if (legalSanMoves.isNotEmpty()) legalSanMoves.joinToString(", ") else "(tidak ada)"}

            ATURAN OUTPUT WAJIB (FORMAT JSON VALID SAJA, TANPA TEKS DI LUAR JSON):
            {"action":"none","moves":[],"reply":"Jawaban kamu untuk pengguna"}
            - "action": isi "reset" jika pengguna meminta mengulang papan atau mendemokan pembukaan dari awal, "undo" untuk membatalkan langkah terakhir, atau "none".
            - "moves": array string notasi SAN (misal ["c6"] atau ["e4","c6","d4","d5"]) HANYA jika pengguna meminta kamu menjalankan bidak, bermain, atau mendemokan langkah di papan. Jika pengguna hanya bertanya, isi [].
            - "reply": penjelasan singkat, komentar strategi, atau jawaban percakapan untuk pengguna.
        """.trimIndent()

        fun parseBotJson(rawText: String): BotParsedResponse {
            val trimmed = rawText.trim()
            val fenceRegex = Regex("```(?:json)?\\s*([\\s\\S]*?)```", RegexOption.IGNORE_CASE)
            val candidate = fenceRegex.find(trimmed)?.groupValues?.get(1)?.trim() ?: trimmed

            fun decode(jsonStr: String): BotParsedResponse? = runCatching {
                val obj = JSONObject(jsonStr)
                val action = obj.optString("action", "none").lowercase()
                val movesArr = obj.optJSONArray("moves")
                val moves = mutableListOf<String>()
                if (movesArr != null) {
                    for (i in 0 until movesArr.length()) {
                        val m = movesArr.optString(i).trim()
                        if (m.isNotEmpty()) moves.add(m)
                    }
                }
                val reply = obj.optString("reply", rawText)
                BotParsedResponse(action, moves, reply)
            }.getOrNull()

            decode(candidate)?.let { return it }

            val braceMatch = Regex("\\{[\\s\\S]*\\}").find(candidate)?.value
            if (braceMatch != null) {
                decode(braceMatch)?.let { return it }
            }

            return BotParsedResponse(action = "none", moves = emptyList(), reply = rawText)
        }
    }
}
