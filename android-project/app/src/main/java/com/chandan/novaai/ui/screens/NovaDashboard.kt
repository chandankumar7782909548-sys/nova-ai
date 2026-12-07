package com.chandan.novaai.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.StopCircle
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.chandan.novaai.ai.LiveConnectionState
import com.chandan.novaai.automation.PendingConfirmation
import com.chandan.novaai.automation.TaskStepStatus
import com.chandan.novaai.data.MemoryEntry
import com.chandan.novaai.data.NovaSettingsState
import com.chandan.novaai.ui.components.NovaOrb3D
import com.chandan.novaai.ui.components.VoiceWaveformBar

data class ChatBubble(
    val id: String,
    val speaker: String,
    val text: String
)

@Composable
fun NovaMainScaffold(
    settings: NovaSettingsState,
    liveState: LiveConnectionState,
    amplitude: Float,
    messages: List<ChatBubble>,
    taskSteps: List<TaskStepStatus>,
    pendingConfirmation: PendingConfirmation?,
    accessibilityEnabled: Boolean,
    micGranted: Boolean,
    mediaProjectionActive: Boolean,
    onToggleVoice: () -> Unit,
    onStopAutomation: () -> Unit,
    onConfirmAction: (Boolean) -> Unit,
    onOpenAccessibilitySettings: () -> Unit,
    onRequestMicPermission: () -> Unit,
    onRequestScreenCapture: () -> Unit,
    onSetLanguage: (String) -> Unit,
    onSetDarkTheme: (Boolean) -> Unit,
    onSetRequireConfirm: (Boolean) -> Unit,
    onSetWakeWord: (Boolean) -> Unit,
    onAddMemory: (String, String) -> Unit,
    onDeleteMemory: (String) -> Unit
) {
    var selectedTab by remember { mutableIntStateOf(0) }

    pendingConfirmation?.let { pending ->
        AlertDialog(
            onDismissRequest = { onConfirmAction(false) },
            title = { Text("Boss Chandan — Confirm Action") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("App: ${pending.appName}", fontWeight = FontWeight.SemiBold)
                    Text(pending.actionSummary)
                    if (pending.payloadPreview.isNotBlank()) {
                        Text("Preview: ${pending.payloadPreview}")
                    }
                }
            },
            confirmButton = {
                Button(onClick = { onConfirmAction(true) }) { Text("Confirm") }
            },
            dismissButton = {
                OutlinedButton(onClick = { onConfirmAction(false) }) { Text("Cancel") }
            }
        )
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                listOf("NOVA", "Permissions", "Memory", "Settings").forEachIndexed { index, title ->
                    NavigationBarItem(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        icon = {},
                        label = { Text(title) }
                    )
                }
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        "NOVA AI",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        "Personal Intelligence · Boss Chandan · ${settings.defaultLanguage}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Button(
                    onClick = onStopAutomation,
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) {
                    Icon(Icons.Default.StopCircle, contentDescription = "Stop")
                    Spacer(Modifier.size(6.dp))
                    Text("Stop")
                }
            }

            Spacer(Modifier.height(12.dp))

            when (selectedTab) {
                0 -> HomeTab(
                    liveState = liveState,
                    amplitude = amplitude,
                    messages = messages,
                    taskSteps = taskSteps,
                    onToggleVoice = onToggleVoice
                )
                1 -> PermissionsTab(
                    accessibilityEnabled = accessibilityEnabled,
                    micGranted = micGranted,
                    mediaProjectionActive = mediaProjectionActive,
                    onOpenAccessibilitySettings = onOpenAccessibilitySettings,
                    onRequestMicPermission = onRequestMicPermission,
                    onRequestScreenCapture = onRequestScreenCapture
                )
                2 -> MemoryTab(
                    memories = settings.memories,
                    frequentApps = settings.frequentApps,
                    onAddMemory = onAddMemory,
                    onDeleteMemory = onDeleteMemory
                )
                3 -> SettingsTab(
                    settings = settings,
                    onSetLanguage = onSetLanguage,
                    onSetDarkTheme = onSetDarkTheme,
                    onSetRequireConfirm = onSetRequireConfirm,
                    onSetWakeWord = onSetWakeWord
                )
            }
        }
    }
}

@Composable
private fun HomeTab(
    liveState: LiveConnectionState,
    amplitude: Float,
    messages: List<ChatBubble>,
    taskSteps: List<TaskStepStatus>,
    onToggleVoice: () -> Unit
) {
    val isLive = liveState == LiveConnectionState.LISTENING || liveState == LiveConnectionState.SPEAKING
    Column(
        modifier = Modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        NovaOrb3D(connectionState = liveState, amplitude = amplitude)
        VoiceWaveformBar(amplitude = amplitude, isActive = isLive)
        Spacer(Modifier.height(8.dp))
        Button(onClick = onToggleVoice) {
            Icon(if (isLive) Icons.Default.MicOff else Icons.Default.Mic, contentDescription = null)
            Spacer(Modifier.size(8.dp))
            Text(if (isLive) "End Live Voice" else "Talk to NOVA (Hindi / English)")
        }

        if (taskSteps.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
            ) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Live Task Verification", fontWeight = FontWeight.SemiBold)
                    taskSteps.takeLast(4).forEach { step ->
                        val status = if (step.verified) "Verified" else step.error ?: "Pending"
                        Text("• ${step.label} — $status", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        LazyColumn(
            modifier = Modifier.fillMaxWidth().weight(1f),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(messages, key = { it.id }) { msg ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Text(
                            msg.speaker,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(msg.text, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}

@Composable
private fun PermissionsTab(
    accessibilityEnabled: Boolean,
    micGranted: Boolean,
    mediaProjectionActive: Boolean,
    onOpenAccessibilitySettings: () -> Unit,
    onRequestMicPermission: () -> Unit,
    onRequestScreenCapture: () -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        PermissionRow(
            title = "Accessibility Control",
            subtitle = "Required for tap, swipe, scroll, typing, and reading non-sensitive UI.",
            granted = accessibilityEnabled,
            actionLabel = "Open Settings",
            onAction = onOpenAccessibilitySettings
        )
        PermissionRow(
            title = "Microphone (Gemini Live)",
            subtitle = "Real-time Hindi, Hinglish, and English voice conversation.",
            granted = micGranted,
            actionLabel = "Grant Mic",
            onAction = onRequestMicPermission
        )
        PermissionRow(
            title = "Screen Understanding (MediaProjection)",
            subtitle = "Explicit user-consented capture only. Never records secretly.",
            granted = mediaProjectionActive,
            actionLabel = "Start Consent",
            onAction = onRequestScreenCapture
        )
    }
}

@Composable
private fun PermissionRow(
    title: String,
    subtitle: String,
    granted: Boolean,
    actionLabel: String,
    onAction: () -> Unit
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                Text("$title · ${if (granted) "Granted" else "Needs Consent"}", fontWeight = FontWeight.SemiBold)
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            OutlinedButton(onClick = onAction) { Text(actionLabel) }
        }
    }
}

@Composable
private fun MemoryTab(
    memories: List<MemoryEntry>,
    frequentApps: Set<String>,
    onAddMemory: (String, String) -> Unit,
    onDeleteMemory: (String) -> Unit
) {
    var keyInput by remember { mutableStateOf("") }
    var valInput by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Frequent Apps: ${frequentApps.joinToString(", ")}", style = MaterialTheme.typography.bodySmall)
        OutlinedTextField(
            value = keyInput,
            onValueChange = { keyInput = it },
            label = { Text("Preference Title") },
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = valInput,
            onValueChange = { valInput = it },
            label = { Text("Details for NOVA") },
            modifier = Modifier.fillMaxWidth()
        )
        Button(
            onClick = {
                if (keyInput.isNotBlank() && valInput.isNotBlank()) {
                    onAddMemory(keyInput.trim(), valInput.trim())
                    keyInput = ""
                    valInput = ""
                }
            }
        ) { Text("Save Preference") }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(memories, key = { it.id }) { mem ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(mem.key, fontWeight = FontWeight.SemiBold)
                            Text(mem.value, style = MaterialTheme.typography.bodySmall)
                        }
                        IconButton(onClick = { onDeleteMemory(mem.id) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsTab(
    settings: NovaSettingsState,
    onSetLanguage: (String) -> Unit,
    onSetDarkTheme: (Boolean) -> Unit,
    onSetRequireConfirm: (Boolean) -> Unit,
    onSetWakeWord: (Boolean) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Text("Default Assistant Language", fontWeight = FontWeight.SemiBold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("Hinglish", "Hindi", "English").forEach { lang ->
                if (settings.defaultLanguage == lang) {
                    Button(onClick = { onSetLanguage(lang) }) { Text(lang) }
                } else {
                    TextButton(onClick = { onSetLanguage(lang) }) { Text(lang) }
                }
            }
        }

        SettingSwitch("Dark Theme", settings.darkTheme, onSetDarkTheme)
        SettingSwitch("Confirm Before Sending / Posting", settings.requireSendConfirmation, onSetRequireConfirm)
        SettingSwitch("Foreground Wake-Word Listener", settings.wakeWordEnabled, onSetWakeWord)
    }
}

@Composable
private fun SettingSwitch(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label)
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
