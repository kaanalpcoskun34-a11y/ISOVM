package com.bloom.assistant.tools

import android.content.Context
import android.content.Intent
import android.os.BatteryManager
import com.bloom.assistant.llm.BloomTool
import com.bloom.assistant.llm.SchemaField
import com.bloom.assistant.llm.ToolResult
import com.bloom.assistant.llm.schemaOf
import org.json.JSONObject
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

private val TR: Locale = Locale.forLanguageTag("tr")

data class AppEntry(val label: String, val pkg: String)

/** Başlatıcıda görünen (launcher) uygulamaların listesi. */
object AppIndex {
    fun load(context: Context): List<AppEntry> {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return pm.queryIntentActivities(intent, 0)
            .map { AppEntry(it.loadLabel(pm).toString(), it.activityInfo.packageName) }
            .distinctBy { it.pkg }
            .sortedBy { it.label.lowercase(TR) }
    }
}

class OpenAppTool(private val context: Context) : BloomTool {
    override val name = "open_app"
    override val description =
        "Tablette yüklü bir uygulamayı adına göre bulup açar. Örnek: 'YouTube', 'Ayarlar', 'Chrome'. " +
            "Tam ad bilinmiyorsa list_apps ile bak."
    override val inputSchema = schemaOf(SchemaField("app", "string", "Açılacak uygulamanın adı"))

    override suspend fun run(input: JSONObject): ToolResult {
        val query = input.optString("app").trim()
        if (query.isEmpty()) return ToolResult("Uygulama adı boş.", isError = true)

        val apps = AppIndex.load(context)
        val q = query.lowercase(TR)
        val match = apps.firstOrNull { it.label.lowercase(TR) == q }
            ?: apps.firstOrNull { it.label.lowercase(TR).contains(q) }
            ?: return ToolResult("'$query' adında bir uygulama bulamadım. list_apps ile yüklü uygulamalara bakabilirsin.", isError = true)

        val intent = context.packageManager.getLaunchIntentForPackage(match.pkg)
            ?: return ToolResult("${match.label} başlatılamadı.", isError = true)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return ToolResult("${match.label} açıldı.")
    }
}

class ListAppsTool(private val context: Context) : BloomTool {
    override val name = "list_apps"
    override val description = "Tablette yüklü, başlatılabilir uygulamaların adlarını listeler."
    override val inputSchema = schemaOf()

    override suspend fun run(input: JSONObject): ToolResult {
        val labels = AppIndex.load(context).map { it.label }
        return ToolResult(labels.take(200).joinToString(", ").ifEmpty { "Uygulama bulunamadı." })
    }
}

class DeviceInfoTool(private val context: Context) : BloomTool {
    override val name = "device_info"
    override val description = "Şu anki tarih, saat ve tablet pil durumunu verir."
    override val inputSchema = schemaOf()

    override suspend fun run(input: JSONObject): ToolResult {
        val fmt = DateTimeFormatter.ofPattern("d MMMM yyyy EEEE HH:mm", TR)
        val bm = context.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val level = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        val charging = if (bm.isCharging) " (şarjda)" else ""
        return ToolResult("Şu an: ${LocalDateTime.now().format(fmt)}. Pil: %$level$charging.")
    }
}
