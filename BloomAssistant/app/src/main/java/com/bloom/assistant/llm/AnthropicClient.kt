package com.bloom.assistant.llm

import com.bloom.assistant.Settings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Claude Messages API'sine ince bir istemci. */
class AnthropicClient(private val settings: Settings) {

    /**
     * [system] listesinin ilk öğesi önbelleğe alınır (sabit kişilik ve kurallar),
     * sonraki öğeler her çağrıda değişebilir (tarih, saat gibi).
     */
    suspend fun send(
        system: List<String>,
        messages: List<JSONObject>,
        tools: JSONArray,
    ): JSONObject = withContext(Dispatchers.IO) {
        val key = settings.anthropicKey
        require(key.isNotBlank()) { "Claude API anahtarı yok. Ayarlar'dan ekleyebilirsin." }

        val systemBlocks = JSONArray()
        system.forEachIndexed { i, text ->
            val block = JSONObject().put("type", "text").put("text", text)
            if (i == 0) block.put("cache_control", JSONObject().put("type", "ephemeral"))
            systemBlocks.put(block)
        }

        val body = JSONObject()
            .put("model", settings.model)
            .put("max_tokens", MAX_TOKENS)
            .put("system", systemBlocks)
            .put("messages", JSONArray(messages))
            .put("tools", tools)

        val conn = (URL(ENDPOINT).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 30_000
            readTimeout = 180_000
            doOutput = true
            setRequestProperty("content-type", "application/json")
            setRequestProperty("x-api-key", key)
            setRequestProperty("anthropic-version", "2023-06-01")
        }

        try {
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            if (code !in 200..299) {
                throw IOException("Claude API hatası ($code): ${text.take(400)}")
            }
            JSONObject(text)
        } finally {
            conn.disconnect()
        }
    }

    private companion object {
        const val ENDPOINT = "https://api.anthropic.com/v1/messages"
        const val MAX_TOKENS = 4096
    }
}
