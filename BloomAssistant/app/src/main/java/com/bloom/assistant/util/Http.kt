package com.bloom.assistant.util

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Küçük HTTP yardımcıları. Ek bağımlılık kullanmamak için HttpURLConnection. */
object Http {

    fun get(url: String, headers: Map<String, String> = emptyMap(), timeoutMs: Int = 15_000): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            setRequestProperty("User-Agent", "BloomAssistant/0.1 (Android)")
            headers.forEach { (k, v) -> setRequestProperty(k, v) }
        }
        try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            if (code !in 200..299) throw IOException("HTTP $code: ${body.take(300)}")
            return body
        } finally {
            conn.disconnect()
        }
    }

    /** HTML'i kabaca düz metne çevirir. */
    fun htmlToText(html: String): String = html
        .replace(Regex("(?is)<(script|style|noscript)[^>]*>.*?</\\1>"), " ")
        .replace(Regex("(?s)<[^>]+>"), " ")
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace(Regex("\\s+"), " ")
        .trim()

    fun encode(value: String): String = java.net.URLEncoder.encode(value, "UTF-8")
}
