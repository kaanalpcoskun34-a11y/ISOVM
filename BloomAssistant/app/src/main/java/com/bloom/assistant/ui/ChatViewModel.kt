package com.bloom.assistant.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.bloom.assistant.BloomApp
import com.bloom.assistant.llm.BloomAgent
import com.bloom.assistant.memory.MemoryStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException

data class UiMessage(val fromUser: Boolean, val text: String, val isError: Boolean = false)

data class ChatUiState(
    val messages: List<UiMessage> = emptyList(),
    val busy: Boolean = false,
    val status: String = "",
    val confirmText: String? = null,
)

class ChatViewModel(application: Application) : AndroidViewModel(application) {

    private val bloom = application as BloomApp
    private val memory: MemoryStore = bloom.memory
    private val agent: BloomAgent = bloom.agent
    private val settings = bloom.settings

    /** Claude'a giden mesajlar (araç çağrıları dahil). */
    private var history: MutableList<JSONObject> = memory.loadHistory()
    private var pendingConfirm: CompletableDeferred<Boolean>? = null

    private val _state = MutableStateFlow(
        ChatUiState(
            messages = memory.loadTranscript().map { line ->
                UiMessage(
                    fromUser = line.role == "user",
                    text = line.text,
                    isError = line.role == "error",
                )
            },
        ),
    )
    val state: StateFlow<ChatUiState> = _state.asStateFlow()

    init {
        if (shouldCheckIn()) checkIn()
    }

    fun send(raw: String) {
        val text = raw.trim()
        if (text.isEmpty() || _state.value.busy) return
        appendUi(UiMessage(fromUser = true, text = text))
        history.add(userText(text))
        runTurn()
    }

    fun answerConfirm(approved: Boolean) {
        pendingConfirm?.complete(approved)
        pendingConfirm = null
    }

    fun importDocument(uri: Uri) {
        viewModelScope.launch {
            val note = withContext(Dispatchers.IO) { readAndStore(uri) }
            appendUi(UiMessage(fromUser = false, text = note))
            save()
        }
    }

    fun clearChat() {
        if (_state.value.busy) return
        history = mutableListOf()
        _state.update { ChatUiState() }
        viewModelScope.launch(Dispatchers.IO) { memory.clearChat() }
    }

    // ---------- Tur yönetimi ----------

    private fun runTurn() {
        _state.update { it.copy(busy = true, status = "Düşünüyorum…") }
        viewModelScope.launch {
            history = BloomAgent.trimHistory(history)
            try {
                val reply = agent.run(
                    history = history,
                    onStatus = { s -> _state.update { it.copy(status = s) } },
                    confirm = { tool, input -> askConfirm(tool, input) },
                )
                appendUi(UiMessage(fromUser = false, text = reply))
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                dropDanglingTurn()
                appendUi(
                    UiMessage(
                        fromUser = false,
                        text = e.message ?: "Bir hata oluştu.",
                        isError = true,
                    ),
                )
            } finally {
                _state.update { it.copy(busy = false, status = "", confirmText = null) }
                save()
            }
        }
    }

    private suspend fun askConfirm(tool: String, input: JSONObject): Boolean {
        val deferred = CompletableDeferred<Boolean>()
        pendingConfirm = deferred
        _state.update { it.copy(confirmText = describeAction(tool, input)) }
        return try {
            deferred.await()
        } finally {
            _state.update { it.copy(confirmText = null) }
            pendingConfirm = null
        }
    }

    private fun describeAction(tool: String, input: JSONObject): String = when (tool) {
        "tap" -> "Ekrandaki “${input.optString("text")}” öğesine dokunayım mı?"
        else -> "Bloom “$tool” işlemini yapmak istiyor. Onaylıyor musun?"
    }

    /** Hata olduğunda, yanıtsız kalan araç çağrılarını geçmişten temizler. */
    private fun dropDanglingTurn() {
        val idx = history.indexOfLast { BloomAgent.isUserText(it) }
        if (idx >= 0) {
            while (history.size > idx + 1) history.removeAt(history.size - 1)
        }
    }

    // ---------- Hal hatır ----------

    private fun shouldCheckIn(): Boolean {
        if (!settings.checkInEnabled || settings.anthropicKey.isBlank()) return false
        val last = memory.lastActiveAt()
        return last > 0 && System.currentTimeMillis() - last > CHECK_IN_AFTER_MS
    }

    private fun checkIn() {
        val hours = (System.currentTimeMillis() - memory.lastActiveAt()) / 3_600_000L
        history.add(
            userText(
                "[Sistem notu: Kullanıcı uygulamayı yeniden açtı. Son konuşmadan bu yana yaklaşık $hours saat geçti. " +
                    "Samimi ve kısa bir hal hatır sor. Önceki konuşmalardan bir şeyi hatırlatmak uygunsa doğal şekilde bağla. " +
                    "Bu notu kullanıcıya aktarma.]",
            ),
        )
        runTurn()
    }

    // ---------- Belge içe aktarma ----------

    private fun readAndStore(uri: Uri): String {
        val resolver = getApplication<Application>().contentResolver
        val size = resolver.openFileDescriptor(uri, "r")?.use { it.statSize } ?: -1L
        if (size > MAX_IMPORT_BYTES) return "Belge çok büyük. En fazla 20 MB içe aktarabilirim."

        val text: String? = try {
            resolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
        } catch (e: IOException) {
            return "Belge okunamadı: ${e.message}"
        }
        if (text == null) return "Belge açılamadı."

        val name = uri.lastPathSegment?.substringAfterLast('/')?.ifBlank { null } ?: "belge"
        val count = memory.importDocument(name, text)
        return if (count == 0) {
            "“$name” içinde okunabilir metin bulamadım."
        } else {
            "“$name” hafızaya eklendi ($count parça). Artık bu belge hakkında soru sorabilirsin."
        }
    }

    // ---------- Yardımcılar ----------

    private fun appendUi(msg: UiMessage) {
        _state.update { it.copy(messages = (it.messages + msg).takeLast(MAX_UI_MESSAGES)) }
    }

    private fun save() {
        val snapshot = history.toList()
        val lines = _state.value.messages.map { m ->
            MemoryStore.Line(
                role = when {
                    m.isError -> "error"
                    m.fromUser -> "user"
                    else -> "assistant"
                },
                text = m.text,
            )
        }
        viewModelScope.launch(Dispatchers.IO) { memory.saveChat(snapshot, lines) }
    }

    private fun userText(text: String): JSONObject =
        JSONObject().put("role", "user").put("content", text)

    private companion object {
        const val CHECK_IN_AFTER_MS = 4L * 60 * 60 * 1000
        const val MAX_IMPORT_BYTES = 20L * 1024 * 1024
        const val MAX_UI_MESSAGES = 300
    }
}
