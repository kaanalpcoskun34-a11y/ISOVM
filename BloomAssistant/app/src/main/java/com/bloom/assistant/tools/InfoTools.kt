package com.bloom.assistant.tools

import com.bloom.assistant.Settings
import com.bloom.assistant.llm.BloomTool
import com.bloom.assistant.llm.SchemaField
import com.bloom.assistant.llm.ToolResult
import com.bloom.assistant.llm.schemaOf
import com.bloom.assistant.memory.MemoryStore
import com.bloom.assistant.util.Http
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

class WeatherTool : BloomTool {
    override val name = "weather"
    override val description = "Bir şehrin güncel hava durumunu ve bugünkü sıcaklık aralığını verir."
    override val inputSchema = schemaOf(SchemaField("city", "string", "Şehir adı, örn. İstanbul"))

    override suspend fun run(input: JSONObject): ToolResult = withContext(Dispatchers.IO) {
        val city = input.optString("city").trim()
        if (city.isEmpty()) return@withContext ToolResult("Şehir adı boş.", isError = true)

        val geo = JSONObject(
            Http.get("https://geocoding-api.open-meteo.com/v1/search?name=${Http.encode(city)}&count=1&language=tr&format=json")
        )
        val place = geo.optJSONArray("results")?.optJSONObject(0)
            ?: return@withContext ToolResult("'$city' şehrini bulamadım.", isError = true)

        val url = "https://api.open-meteo.com/v1/forecast" +
            "?latitude=${place.getDouble("latitude")}&longitude=${place.getDouble("longitude")}" +
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m" +
            "&daily=temperature_2m_max,temperature_2m_min&timezone=auto"
        val w = JSONObject(Http.get(url))
        val cur = w.getJSONObject("current")
        val daily = w.getJSONObject("daily")

        val text = "${place.getString("name")}: ${describeWeather(cur.getInt("weather_code"))}, " +
            "${cur.getDouble("temperature_2m")}°C (hissedilen ${cur.getDouble("apparent_temperature")}°C), " +
            "nem %${cur.getInt("relative_humidity_2m")}, rüzgar ${cur.getDouble("wind_speed_10m")} km/sa. " +
            "Bugün ${daily.getJSONArray("temperature_2m_min").getDouble(0)}°C ile " +
            "${daily.getJSONArray("temperature_2m_max").getDouble(0)}°C arası."
        ToolResult(text)
    }

    private fun describeWeather(code: Int): String = when (code) {
        0 -> "açık"
        1 -> "çoğunlukla açık"
        2 -> "parçalı bulutlu"
        3 -> "bulutlu"
        45, 48 -> "sisli"
        51, 53, 55, 56, 57 -> "çiseleyen yağmur"
        61, 63, 65, 66, 67 -> "yağmurlu"
        71, 73, 75, 77 -> "karlı"
        80, 81, 82 -> "sağanak yağışlı"
        85, 86 -> "kar sağanaklı"
        95, 96, 99 -> "fırtınalı"
        else -> "değişken"
    }
}

class WebSearchTool(private val settings: Settings) : BloomTool {
    override val name = "web_search"
    override val description =
        "İnternette arama yapar, en alakalı sonuçların başlık, bağlantı ve özetini verir. " +
            "Güncel bilgi gerektiğinde kullan. Sonuçlardan birini ayrıntılı okumak için web_fetch kullan."
    override val inputSchema = schemaOf(SchemaField("query", "string", "Arama sorgusu"))

    override suspend fun run(input: JSONObject): ToolResult = withContext(Dispatchers.IO) {
        val key = settings.braveKey
        if (key.isBlank()) {
            return@withContext ToolResult(
                "Web araması için Brave Search API anahtarı gerekli. Ayarlar'dan ekleyebilirsin.",
                isError = true,
            )
        }
        val q = input.optString("query").trim()
        if (q.isEmpty()) return@withContext ToolResult("Arama sorgusu boş.", isError = true)

        val json = JSONObject(
            Http.get(
                "https://api.search.brave.com/res/v1/web/search?q=${Http.encode(q)}&count=6",
                headers = mapOf("X-Subscription-Token" to key, "Accept" to "application/json"),
            )
        )
        val results = json.optJSONObject("web")?.optJSONArray("results")
            ?: return@withContext ToolResult("Sonuç bulunamadı.")

        val out = buildString {
            for (i in 0 until minOf(results.length(), 6)) {
                val r = results.getJSONObject(i)
                append("${i + 1}. ${r.optString("title")}\n")
                append("${r.optString("url")}\n")
                append(Http.htmlToText(r.optString("description")))
                append("\n\n")
            }
        }
        ToolResult(out.trim().ifEmpty { "Sonuç bulunamadı." })
    }
}

class WebFetchTool : BloomTool {
    override val name = "web_fetch"
    override val description = "Bir web sayfasını açıp içindeki metni okur. Sonuçlardan birini ayrıntılı incelemek için kullan."
    override val inputSchema = schemaOf(SchemaField("url", "string", "http veya https ile başlayan bağlantı"))

    override suspend fun run(input: JSONObject): ToolResult = withContext(Dispatchers.IO) {
        val url = input.optString("url").trim()
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            return@withContext ToolResult("Yalnızca http veya https bağlantıları açılabilir.", isError = true)
        }
        val text = Http.htmlToText(Http.get(url)).take(MAX_CHARS)
        ToolResult(text.ifBlank { "Sayfada okunabilir metin yok." })
    }

    private companion object {
        const val MAX_CHARS = 8000
    }
}

class RememberTool(private val memory: MemoryStore) : BloomTool {
    override val name = "remember"
    override val description =
        "Kullanıcının söylediği kalıcı bir bilgiyi (tercih, kişi, plan, alışkanlık, önemli tarih) hafızaya kaydeder. " +
            "Sadece kalıcı olması gereken bilgiler için kullan."
    override val inputSchema = schemaOf(SchemaField("fact", "string", "Kaydedilecek kısa ve net bilgi"))

    override suspend fun run(input: JSONObject): ToolResult {
        val fact = input.optString("fact").trim()
        if (fact.isEmpty()) return ToolResult("Kaydedilecek bilgi boş.", isError = true)
        memory.addFact(fact)
        return ToolResult("Hafızaya kaydedildi: $fact")
    }
}

class RecallTool(private val memory: MemoryStore) : BloomTool {
    override val name = "recall"
    override val description =
        "Hafızada (kaydedilen notlar) ve kullanıcının yüklediği belgelerde anahtar kelimelerle arama yapar."
    override val inputSchema = schemaOf(SchemaField("query", "string", "Aranacak kelimeler"))

    override suspend fun run(input: JSONObject): ToolResult {
        val query = input.optString("query").trim()
        if (query.isEmpty()) return ToolResult("Arama sorgusu boş.", isError = true)
        val hits = memory.search(query)
        return ToolResult(
            if (hits.isEmpty()) "Hafızada bu konuyla ilgili bir şey bulamadım."
            else hits.joinToString("\n---\n")
        )
    }
}
