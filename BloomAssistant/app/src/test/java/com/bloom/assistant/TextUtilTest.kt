package com.bloom.assistant

import com.bloom.assistant.memory.TextUtil
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class TextUtilTest {

    @Test
    fun chunkKeepsAllParagraphsAndRespectsSize() {
        val text = (1..20).joinToString("\n\n") { "Paragraf $it " + "x".repeat(150) }
        val chunks = TextUtil.chunk(text, size = 1000)

        assertTrue(chunks.size > 1)
        assertTrue(chunks.all { it.length <= 1000 })
        val joined = chunks.joinToString("\n\n")
        for (i in 1..20) assertTrue("Paragraf $i kayboldu", joined.contains("Paragraf $i "))
    }

    @Test
    fun longParagraphIsHardSplit() {
        val chunks = TextUtil.chunk("a".repeat(2500), size = 1000)
        assertEquals(3, chunks.size)
        assertTrue(chunks.all { it.length <= 1000 })
    }

    @Test
    fun emptyTextGivesNoChunks() {
        assertTrue(TextUtil.chunk("   \n\n  ").isEmpty())
    }

    @Test
    fun turkishTokensAreLowercasedWithDottedI() {
        val tokens = TextUtil.tokenize("İstanbul TOPLANTI yarın")
        assertTrue(tokens.contains("istanbul"))
        assertTrue(tokens.contains("toplantı"))
        assertTrue(tokens.contains("yarın"))
    }

    @Test
    fun prefixMatchingFindsInflectedTurkishWords() {
        val query = TextUtil.tokenize("toplantı")
        assertTrue(TextUtil.score(query, "Yarın saat 10'da toplantıda") > 0)
        assertEquals(0, TextUtil.score(query, "Hava bugün güzel"))
    }
}
