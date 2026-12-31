package com.bloom.assistant

import android.app.Application
import com.bloom.assistant.llm.AnthropicClient
import com.bloom.assistant.llm.BloomAgent
import com.bloom.assistant.llm.BloomPrompt
import com.bloom.assistant.llm.ToolRegistry
import com.bloom.assistant.memory.MemoryStore
import com.bloom.assistant.tools.DeviceInfoTool
import com.bloom.assistant.tools.ListAppsTool
import com.bloom.assistant.tools.OpenAppTool
import com.bloom.assistant.tools.PressKeyTool
import com.bloom.assistant.tools.ReadScreenTool
import com.bloom.assistant.tools.RecallTool
import com.bloom.assistant.tools.RememberTool
import com.bloom.assistant.tools.ScrollTool
import com.bloom.assistant.tools.TapTool
import com.bloom.assistant.tools.TypeTextTool
import com.bloom.assistant.tools.WeatherTool
import com.bloom.assistant.tools.WebFetchTool
import com.bloom.assistant.tools.WebSearchTool
import java.time.LocalDateTime

/** Uygulama boyunca paylaşılan bağımlılıklar. */
class BloomApp : Application() {

    val settings: Settings by lazy { Settings(this) }

    val memory: MemoryStore by lazy { MemoryStore(this) }

    private val client: AnthropicClient by lazy { AnthropicClient(settings) }

    val agent: BloomAgent by lazy {
        val tools = ToolRegistry(
            listOf(
                OpenAppTool(this),
                ListAppsTool(this),
                DeviceInfoTool(this),
                WeatherTool(),
                WebSearchTool(settings),
                WebFetchTool(),
                RememberTool(memory),
                RecallTool(memory),
                ReadScreenTool(),
                TapTool(),
                TypeTextTool(),
                ScrollTool(),
                PressKeyTool(),
            )
        )
        BloomAgent(client, tools) {
            BloomPrompt.blocks(settings.userName, LocalDateTime.now())
        }
    }
}
