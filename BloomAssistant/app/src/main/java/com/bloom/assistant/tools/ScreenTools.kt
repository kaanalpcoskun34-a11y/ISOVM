package com.bloom.assistant.tools

import android.accessibilityservice.AccessibilityService
import com.bloom.assistant.control.BloomAccessibilityService
import com.bloom.assistant.llm.BloomTool
import com.bloom.assistant.llm.SchemaField
import com.bloom.assistant.llm.ToolResult
import com.bloom.assistant.llm.schemaOf
import org.json.JSONObject

private const val NO_SERVICE =
    "Ekran kontrolü kapalı. Ayarlar > Erişilebilirlik > Bloom Assistant'ı açman gerekiyor."

/** Geri alınamayan işlem izi taşıyan ifadeler. Bunları içeren dokunuşlar onay ister. */
private val RISKY_WORDS = listOf(
    "gönder", "send", "öde", "pay", "satın al", "buy", "sil", "delete",
    "onayla", "confirm", "kaldır", "remove", "yayınla", "publish", "transfer",
    "çıkış yap", "sign out", "sıfırla", "reset",
)

fun isRiskyLabel(text: String): Boolean {
    val t = text.lowercase()
    return RISKY_WORDS.any { t.contains(it) }
}

class ReadScreenTool : BloomTool {
    override val name = "read_screen"
    override val description =
        "Ekranda şu an görünen metinleri ve düğmeleri okur. Ekranda bir şey yapmadan önce bunu kullanarak ne göründüğüne bak."
    override val inputSchema = schemaOf()

    override suspend fun run(input: JSONObject): ToolResult {
        val svc = BloomAccessibilityService.instance ?: return ToolResult(NO_SERVICE, isError = true)
        val texts = svc.visibleTexts()
        return ToolResult(if (texts.isEmpty()) "Ekranda okunabilir metin yok." else texts.joinToString("\n"))
    }
}

class TapTool : BloomTool {
    override val name = "tap"
    override val description =
        "Ekranda verilen metne sahip öğeye (düğme, bağlantı, liste öğesi) dokunur. Metin read_screen çıktısındaki gibi olmalı."
    override val inputSchema = schemaOf(SchemaField("text", "string", "Dokunulacak öğenin metni veya adı"))

    override fun requiresConfirmation(input: JSONObject): Boolean =
        isRiskyLabel(input.optString("text"))

    override suspend fun run(input: JSONObject): ToolResult {
        val svc = BloomAccessibilityService.instance ?: return ToolResult(NO_SERVICE, isError = true)
        val text = input.optString("text").trim()
        if (text.isEmpty()) return ToolResult("Dokunulacak metin boş.", isError = true)
        return if (svc.clickByText(text)) {
            ToolResult("'$text' öğesine dokundum.")
        } else {
            ToolResult("'$text' metnine sahip tıklanabilir öğe bulamadım. read_screen ile ekrana tekrar bak.", isError = true)
        }
    }
}

class TypeTextTool : BloomTool {
    override val name = "type_text"
    override val description =
        "Odaktaki metin alanının sonuna metin yazar. Önce bir metin alanına dokunmuş olmak gerekir."
    override val inputSchema = schemaOf(SchemaField("text", "string", "Yazılacak metin"))

    override suspend fun run(input: JSONObject): ToolResult {
        val svc = BloomAccessibilityService.instance ?: return ToolResult(NO_SERVICE, isError = true)
        val text = input.optString("text")
        if (text.isEmpty()) return ToolResult("Yazılacak metin boş.", isError = true)
        return if (svc.typeIntoFocused(text)) {
            ToolResult("Metin yazıldı.")
        } else {
            ToolResult("Odakta bir metin alanı bulamadım. Önce alana dokunmalısın.", isError = true)
        }
    }
}

class ScrollTool : BloomTool {
    override val name = "scroll"
    override val description = "Ekrandaki kaydırılabilir alanı yukarı veya aşağı kaydırır."
    override val inputSchema = schemaOf(
        SchemaField("direction", "string", "Yön: aşağı için down, yukarı için up", enum = listOf("down", "up")),
    )

    override suspend fun run(input: JSONObject): ToolResult {
        val svc = BloomAccessibilityService.instance ?: return ToolResult(NO_SERVICE, isError = true)
        val down = input.optString("direction", "down") != "up"
        return if (svc.scroll(forward = down)) {
            ToolResult(if (down) "Aşağı kaydırdım." else "Yukarı kaydırdım.")
        } else {
            ToolResult("Kaydırılabilir bir alan bulamadım.", isError = true)
        }
    }
}

class PressKeyTool : BloomTool {
    override val name = "press_key"
    override val description = "Sistem tuşuna basar: geri, ana ekran, son uygulamalar veya bildirimler."
    override val inputSchema = schemaOf(
        SchemaField(
            "key", "string", "Basılacak tuş",
            enum = listOf("back", "home", "recents", "notifications"),
        ),
    )

    override suspend fun run(input: JSONObject): ToolResult {
        val svc = BloomAccessibilityService.instance ?: return ToolResult(NO_SERVICE, isError = true)
        val action = when (input.optString("key")) {
            "back" -> AccessibilityService.GLOBAL_ACTION_BACK
            "home" -> AccessibilityService.GLOBAL_ACTION_HOME
            "recents" -> AccessibilityService.GLOBAL_ACTION_RECENTS
            "notifications" -> AccessibilityService.GLOBAL_ACTION_NOTIFICATIONS
            else -> return ToolResult("Bilinmeyen tuş.", isError = true)
        }
        return if (svc.globalAction(action)) ToolResult("Tuşa basıldı.")
        else ToolResult("Tuş işlemi gerçekleştirilemedi.", isError = true)
    }
}
