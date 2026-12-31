package com.bloom.assistant.ui

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.bloom.assistant.Settings
import com.bloom.assistant.control.BloomAccessibilityService

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    settings: Settings,
    memorySummary: String,
    onClearChat: () -> Unit,
    onClearMemory: () -> Unit,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    var anthropicKey by remember { mutableStateOf(settings.anthropicKey) }
    var braveKey by remember { mutableStateOf(settings.braveKey) }
    var model by remember { mutableStateOf(settings.model) }
    var userName by remember { mutableStateOf(settings.userName) }
    var checkIn by remember { mutableStateOf(settings.checkInEnabled) }
    var saved by remember { mutableStateOf(false) }
    var memoryNote by remember { mutableStateOf<String?>(null) }
    val accessibilityOn = BloomAccessibilityService.instance != null

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Ayarlar") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Geri")
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            OutlinedTextField(
                value = anthropicKey,
                onValueChange = {
                    anthropicKey = it
                    saved = false
                },
                label = { Text("Claude API anahtarı") },
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = braveKey,
                onValueChange = {
                    braveKey = it
                    saved = false
                },
                label = { Text("Brave Search anahtarı (opsiyonel)") },
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = model,
                onValueChange = {
                    model = it
                    saved = false
                },
                label = { Text("Model") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = userName,
                onValueChange = {
                    userName = it
                    saved = false
                },
                label = { Text("Sana nasıl hitap edeyim? (opsiyonel)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Açılışta hal hatır sorsun")
                    Text(
                        "Uygulamayı uzun süre sonra açınca Bloom kendiliğinden yazsın.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Switch(
                    checked = checkIn,
                    onCheckedChange = {
                        checkIn = it
                        saved = false
                    },
                )
            }

            HorizontalDivider()

            Text("Ekran kontrolü", style = MaterialTheme.typography.titleSmall)
            Text(
                if (accessibilityOn) "Açık."
                else "Kapalı. Ekrana dokunup yazabilmesi için Erişilebilirlik altında Bloom Assistant'ı açmalısın.",
            )
            OutlinedButton(onClick = {
                context.startActivity(
                    Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            }) {
                Text("Erişilebilirlik ayarlarını aç")
            }

            HorizontalDivider()

            Text("Hafıza", style = MaterialTheme.typography.titleSmall)
            Text(memorySummary, style = MaterialTheme.typography.bodySmall)
            OutlinedButton(onClick = {
                onClearChat()
                memoryNote = "Sohbet temizlendi."
            }) {
                Text("Sohbeti temizle")
            }
            OutlinedButton(
                onClick = {
                    onClearMemory()
                    memoryNote = "Hafıza silindi."
                },
                colors = ButtonDefaults.outlinedButtonColors(
                    contentColor = MaterialTheme.colorScheme.error,
                ),
            ) {
                Text("Hafızayı tamamen sil")
            }
            memoryNote?.let { Text(it, style = MaterialTheme.typography.bodySmall) }

            HorizontalDivider()

            Button(
                onClick = {
                    settings.anthropicKey = anthropicKey
                    settings.braveKey = braveKey
                    settings.model = model
                    settings.userName = userName
                    settings.checkInEnabled = checkIn
                    saved = true
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Kaydet")
            }
            if (saved) Text("Kaydedildi.", style = MaterialTheme.typography.bodySmall)
        }
    }
}
