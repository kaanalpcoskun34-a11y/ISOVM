package com.bloom.assistant.memory

import java.util.Locale

/** Saf metin işlemleri: belge parçalama ve anahtar kelime puanlama. */
object TextUtil {

    private val TR: Locale = Locale.forLanguageTag("tr")

    /**
     * Metni paragraf sınırlarını koruyarak en fazla [size] karakterlik parçalara böler.
     * Tek başına [size]'dan uzun paragraflar sert kesilir.
     */
    fun chunk(text: String, size: Int = 1200): List<String> {
        val pieces = text
            .split(Regex("\\n\\s*\\n"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .flatMap { p -> if (p.length <= size) listOf(p) else p.chunked(size) }

        val out = mutableListOf<String>()
        val buf = StringBuilder()
        for (piece in pieces) {
            if (buf.isNotEmpty() && buf.length + piece.length + 2 > size) {
                out += buf.toString()
                buf.clear()
            }
            if (buf.isNotEmpty()) buf.append("\n\n")
            buf.append(piece)
        }
        if (buf.isNotEmpty()) out += buf.toString()
        return out
    }

    /** Türkçe küçük harfe çevrilmiş, 2 karakterden uzun kelime kümesi. */
    fun tokenize(text: String): Set<String> =
        text.lowercase(TR)
            .split(Regex("[^\\p{L}\\p{N}]+"))
            .filter { it.length >= 2 }
            .toSet()

    /**
     * Sorgu kelimelerinin belgede kaç kez (önek eşleşmesiyle) geçtiği.
     * Önek eşleşmesi Türkçe ekli kelimeleri de yakalar: "toplantı" → "toplantıda".
     */
    fun score(query: Set<String>, doc: String): Int {
        if (query.isEmpty()) return 0
        val docTokens = tokenize(doc)
        return query.count { q -> docTokens.any { it.startsWith(q) } }
    }
}
