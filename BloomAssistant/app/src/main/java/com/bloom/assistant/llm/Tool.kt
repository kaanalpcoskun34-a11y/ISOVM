package com.bloom.assistant.llm

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

data class ToolResult(val text: String, val isError: Boolean = false)

/** Araç girdisindeki tek bir alanın tanımı (JSON Schema parçası). */
data class SchemaField(
    val name: String,
    val type: String,
    val description: String,
    val required: Boolean = true,
    val enum: List<String>? = null,
)

fun schemaOf(vararg fields: SchemaField): JSONObject {
    val props = JSONObject()
    val required = JSONArray()
    fields.forEach { f ->
        val p = JSONObject().put("type", f.type).put("description", f.description)
        f.enum?.let { p.put("enum", JSONArray(it)) }
        props.put(f.name, p)
        if (f.required) required.put(f.name)
    }
    return JSONObject()
        .put("type", "object")
        .put("properties", props)
        .put("required", required)
}

/** Claude'un çağırabileceği bir araç. */
interface BloomTool {
    val name: String
    val description: String
    val inputSchema: JSONObject

    /** Bu girdi için kullanıcının onayı gerekir mi? Varsayılan: hayır. */
    fun requiresConfirmation(input: JSONObject): Boolean = false

    suspend fun run(input: JSONObject): ToolResult
}

class ToolRegistry(private val tools: List<BloomTool>) {

    fun toJson(): JSONArray = JSONArray().apply {
        tools.forEach {
            put(
                JSONObject()
                    .put("name", it.name)
                    .put("description", it.description)
                    .put("input_schema", it.inputSchema),
            )
        }
    }

    suspend fun execute(
        name: String,
        input: JSONObject,
        confirm: suspend (String, JSONObject) -> Boolean,
    ): ToolResult {
        val tool = tools.firstOrNull { it.name == name }
            ?: return ToolResult("Bilinmeyen araç: $name", isError = true)

        if (tool.requiresConfirmation(input) && !confirm(tool.name, input)) {
            return ToolResult("Kullanıcı bu işlemi onaylamadı. Bu işlemi yapma, nedenini sorup alternatif öner.", isError = true)
        }

        return try {
            withContext(Dispatchers.IO) { tool.run(input) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            ToolResult("Araç hatası: ${e.message ?: e.javaClass.simpleName}", isError = true)
        }
    }
}
