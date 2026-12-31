package com.bloom.assistant.llm

import org.json.JSONArray
import org.json.JSONObject

/**
 * Ajan döngüsü: Claude yanıt verene ya da araç çağırmayı bırakana kadar
 * araç sonuçlarını geri besler.
 */
class BloomAgent(
    private val client: AnthropicClient,
    private val tools: ToolRegistry,
    private val systemProvider: () -> List<String>,
) {

    /**
     * [history] içindeki mesajları kullanır ve yeni mesajları da ekleyerek günceller.
     * Son asistan metnini döner.
     */
    suspend fun run(
        history: MutableList<JSONObject>,
        onStatus: (String) -> Unit,
        confirm: suspend (String, JSONObject) -> Boolean,
    ): String {
        repeat(MAX_STEPS) {
            val response = client.send(
                system = systemProvider(),
                messages = history,
                tools = tools.toJson(),
            )
            val content = response.getJSONArray("content")
            history += JSONObject().put("role", "assistant").put("content", content)

            if (response.optString("stop_reason") != "tool_use") {
                return textOf(content).ifBlank { "(boş yanıt)" }
            }

            val results = JSONArray()
            for (i in 0 until content.length()) {
                val block = content.getJSONObject(i)
                if (block.optString("type") != "tool_use") continue

                val name = block.getString("name")
                onStatus("$name çalışıyor…")
                val result = tools.execute(name, block.getJSONObject("input"), confirm)

                results.put(
                    JSONObject()
                        .put("type", "tool_result")
                        .put("tool_use_id", block.getString("id"))
                        .put("content", result.text)
                        .put("is_error", result.isError),
                )
            }
            history += JSONObject().put("role", "user").put("content", results)
        }
        return "Bu konu çok uzun sürdü, burada durdum. Daha küçük parçalara bölüp tekrar sorar mısın?"
    }

    private fun textOf(content: JSONArray): String = buildString {
        for (i in 0 until content.length()) {
            val block = content.getJSONObject(i)
            if (block.optString("type") == "text") {
                if (isNotEmpty()) append("\n")
                append(block.getString("text"))
            }
        }
    }.trim()

    companion object {
        private const val MAX_STEPS = 12

        /**
         * Geçmişi son [keep] mesaja indirir. Kesim, kullanıcının düz metin mesajında
         * yapılır; böylece araç çağrısı ile sonucu arasından bölünmez.
         */
        fun trimHistory(history: List<JSONObject>, keep: Int = 60): MutableList<JSONObject> {
            if (history.size <= keep) return history.toMutableList()
            var start = history.size - keep
            while (start < history.size && !isUserText(history[start])) start++
            return history.subList(start, history.size).toMutableList()
        }

        fun isUserText(message: JSONObject): Boolean =
            message.optString("role") == "user" && message.opt("content") is String
    }
}
