package com.bloom.assistant.memory

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Bloom'un kalıcı hafızası. Üç şey tutar:
 *  - Kullanıcının kaydettirdiği kısa bilgiler (facts)
 *  - Yüklenen belgelerin parçaları (chunks)
 *  - Sohbet geçmişi (API mesajları ve ekranda görünen döküm)
 *
 * Veri uygulamanın özel klasöründe JSON olarak saklanır; cihazdan çıkmaz.
 */
class MemoryStore(context: Context) {

    data class Chunk(val source: String, val text: String)
    data class Line(val role: String, val text: String)

    private val memFile = File(context.filesDir, "bloom_memory.json")
    private val chatFile = File(context.filesDir, "bloom_chat.json")
    private val lock = Any()

    private val factList = mutableListOf<String>()
    private val chunkList = mutableListOf<Chunk>()
    private val historyList = mutableListOf<JSONObject>()
    private val transcriptList = mutableListOf<Line>()
    private var lastActive = 0L

    init {
        loadMemory()
        loadChat()
    }

    // ---------- Kalıcı bilgiler ve belgeler ----------

    fun addFact(fact: String) = synchronized(lock) {
        factList += fact.trim()
        saveMemory()
    }

    /** Belgeyi parçalara ayırıp kaydeder. Eklenen parça sayısını döner. */
    fun importDocument(source: String, text: String): Int = synchronized(lock) {
        val parts = TextUtil.chunk(text).map { Chunk(source, it) }
        chunkList += parts
        saveMemory()
        parts.size
    }

    /** Sorguyla en alakalı kayıtları (not ve belge parçaları) döner. */
    fun search(query: String, limit: Int = 6): List<String> = synchronized(lock) {
        val q = TextUtil.tokenize(query)
        if (q.isEmpty()) return@synchronized emptyList()
        val candidates = factList.map { "Not: $it" } + chunkList.map { "[${it.source}] ${it.text}" }
        candidates
            .map { it to TextUtil.score(q, it) }
            .filter { it.second > 0 }
            .sortedByDescending { it.second }
            .take(limit)
            .map { it.first }
    }

    fun facts(): List<String> = synchronized(lock) { factList.toList() }

    fun summary(): String = synchronized(lock) {
        "${factList.size} not, ${chunkList.map { it.source }.distinct().size} belge (${chunkList.size} parça)"
    }

    fun clearMemory() = synchronized(lock) {
        factList.clear()
        chunkList.clear()
        saveMemory()
    }

    // ---------- Sohbet ----------

    fun loadHistory(): MutableList<JSONObject> = synchronized(lock) { historyList.toMutableList() }

    fun loadTranscript(): List<Line> = synchronized(lock) { transcriptList.toList() }

    /** Son konuşmanın zamanı (epoch ms). Hiç konuşma yoksa 0. */
    fun lastActiveAt(): Long = synchronized(lock) { lastActive }

    fun saveChat(history: List<JSONObject>, transcript: List<Line>) = synchronized(lock) {
        historyList.clear()
        historyList += history
        transcriptList.clear()
        transcriptList += transcript.takeLast(MAX_TRANSCRIPT)
        lastActive = System.currentTimeMillis()
        writeChat()
    }

    fun clearChat() = synchronized(lock) {
        historyList.clear()
        transcriptList.clear()
        lastActive = 0L
        writeChat()
    }

    // ---------- Dosya işlemleri ----------

    private fun loadMemory() {
        if (!memFile.exists()) return
        runCatching {
            val root = JSONObject(memFile.readText())
            root.optJSONArray("facts")?.let { arr ->
                for (i in 0 until arr.length()) factList += arr.getString(i)
            }
            root.optJSONArray("chunks")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    chunkList += Chunk(o.getString("source"), o.getString("text"))
                }
            }
        }
    }

    private fun saveMemory() {
        val root = JSONObject()
            .put("facts", JSONArray(factList))
            .put(
                "chunks",
                JSONArray().apply {
                    chunkList.forEach { put(JSONObject().put("source", it.source).put("text", it.text)) }
                },
            )
        memFile.writeText(root.toString())
    }

    private fun loadChat() {
        if (!chatFile.exists()) return
        runCatching {
            val root = JSONObject(chatFile.readText())
            lastActive = root.optLong("lastActiveAt", 0L)
            root.optJSONArray("history")?.let { arr ->
                for (i in 0 until arr.length()) historyList += arr.getJSONObject(i)
            }
            root.optJSONArray("transcript")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    transcriptList += Line(o.getString("role"), o.getString("text"))
                }
            }
        }
    }

    private fun writeChat() {
        val root = JSONObject()
            .put("lastActiveAt", lastActive)
            .put("history", JSONArray(historyList))
            .put(
                "transcript",
                JSONArray().apply {
                    transcriptList.forEach { put(JSONObject().put("role", it.role).put("text", it.text)) }
                },
            )
        chatFile.writeText(root.toString())
    }

    private companion object {
        const val MAX_TRANSCRIPT = 300
    }
}
