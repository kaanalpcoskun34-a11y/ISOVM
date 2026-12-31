package com.bloom.assistant

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.viewmodel.compose.viewModel
import com.bloom.assistant.ui.ChatScreen
import com.bloom.assistant.ui.ChatViewModel
import com.bloom.assistant.ui.SettingsScreen

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF8BE9C1),
                    onPrimary = Color(0xFF00382A),
                    primaryContainer = Color(0xFF1B4D3E),
                ),
            ) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    val app = application as BloomApp
                    val vm: ChatViewModel = viewModel()
                    var showSettings by rememberSaveable { mutableStateOf(false) }

                    if (showSettings) {
                        SettingsScreen(
                            settings = app.settings,
                            memorySummary = remember(showSettings) { app.memory.summary() },
                            onClearChat = vm::clearChat,
                            onClearMemory = { app.memory.clearMemory() },
                            onBack = { showSettings = false },
                        )
                    } else {
                        ChatScreen(vm = vm, onOpenSettings = { showSettings = true })
                    }
                }
            }
        }
    }
}
