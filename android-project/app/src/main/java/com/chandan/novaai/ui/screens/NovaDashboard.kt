package com.chandan.novaai.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.chandan.novaai.R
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
    onSaveApiKey: (String) -> Unit,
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
                val tabs = listOf(
                    "NOVA" to Icons.Default.AutoAwesome,
                    "Access" to Icons.Default.Security,
                    "Memory" to Icons.Default.Psychology,
                    "Settings" to Icons.Default.Settings,
                    "About" to Icons.Default.Info
                )
                tabs.forEachIndexed { index, (title, icon) ->
                    NavigationBarItem(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        icon = { Icon(icon, contentDescription = title) },
                        label = { Text(title, fontSize = 11.sp) }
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
                        "Boss Chandan · ${if (settings.geminiApiKey.isBlank()) "Offline Voice Mode" else "Gemini Live Ready"}",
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
                0 -> HomeTab(liveState, amplitude, messages, taskSteps, onToggleVoice)
                1 -> PermissionsTab(
                    accessibilityEnabled, micGranted, mediaProjectionActive,
                    onOpenAccessibilitySettings, onRequestMicPermission, onRequestScreenCapture
                )
                2 -> MemoryTab(settings.memories, settings.frequentApps, onAddMemory, onDeleteMemory)
                3 -> SettingsTab(settings, onSaveApiKey, onSetLanguage, onSetDarkTheme, onSetRequireConfirm, onSetWakeWord)
                4 -> AboutNovaTab()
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
        Button(
            onClick = onToggleVoice,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(
                containerColor = if (isLive) Color(0xFFE53935) else Color(0xFF7C4DFF)
            )
        ) {
            Icon(if (isLive) Icons.Default.MicOff else Icons.Default.Mic, contentDescription = null)
            Spacer(Modifier.size(8.dp))
            Text(if (isLive) "Stop Listening" else "Talk to NOVA (Hindi / English)")
        }
        Spacer(Modifier.height(12.dp))
        LazyColumn(modifier = Modifier.weight(1f).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(messages) { msg ->
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = if (msg.speaker == "NOVA") Color(0xFF1E1938) else MaterialTheme.colorScheme.surfaceVariant
                    )
                ) {
                    Column(Modifier.padding(12.dp)) {
                        Text(msg.speaker, fontWeight = FontWeight.Bold, color = Color(0xFFB388FF), fontSize = 12.sp)
                        Text(msg.text, color = Color.White)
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
        Text("Permissions Dashboard", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Accessibility Control", fontWeight = FontWeight.Bold)
                    Text(if (accessibilityEnabled) "Active (Phone Control Ready)" else "Disabled", fontSize = 12.sp)
                }
                Button(onClick = onOpenAccessibilitySettings) { Text(if (accessibilityEnabled) "Manage" else "Enable") }
            }
        }
        Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Microphone Voice", fontWeight = FontWeight.Bold)
                    Text(if (micGranted) "Granted" else "Required for Voice", fontSize = 12.sp)
                }
                Button(onClick = onRequestMicPermission) { Text(if (micGranted) "Granted" else "Allow") }
            }
        }
        Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Screen Vision (MediaProjection)", fontWeight = FontWeight.Bold)
                    Text(if (mediaProjectionActive) "Active" else "Optional Screen Capture", fontSize = 12.sp)
                }
                Button(onClick = onRequestScreenCapture) { Text("Start") }
            }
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
    var keyText by remember { mutableStateOf("") }
    var valText by remember { mutableStateOf("") }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Boss Chandan's Memory", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        OutlinedTextField(value = keyText, onValueChange = { keyText = it }, label = { Text("Title (e.g. Favorite Song)") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = valText, onValueChange = { valText = it }, label = { Text("Detail") }, modifier = Modifier.fillMaxWidth())
        Button(onClick = {
            if (keyText.isNotBlank() && valText.isNotBlank()) {
                onAddMemory(keyText, valText)
                keyText = ""; valText = ""
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Save to NOVA Memory") }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(memories) { item ->
                Card(Modifier.fillMaxWidth()) {
                    Row(Modifier.padding(12.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(item.key, fontWeight = FontWeight.Bold)
                            Text(item.value, fontSize = 13.sp)
                        }
                        IconButton(onClick = { onDeleteMemory(item.id) }) {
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
    onSaveApiKey: (String) -> Unit,
    onSetLanguage: (String) -> Unit,
    onSetDarkTheme: (Boolean) -> Unit,
    onSetRequireConfirm: (Boolean) -> Unit,
    onSetWakeWord: (Boolean) -> Unit
) {
    var apiKeyInput by remember(settings.geminiApiKey) { mutableStateOf(settings.geminiApiKey) }
    var savedToast by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("API Configuration & Settings", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF1A1633)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Google Gemini API Key", fontWeight = FontWeight.Bold, color = Color(0xFFB388FF))
                Text(
                    "Live Voice AI ke liye Google AI Studio ki API Key daalein. Bina key ke Offline Voice chalega.",
                    fontSize = 12.sp,
                    color = Color.LightGray
                )
                OutlinedTextField(
                    value = apiKeyInput,
                    onValueChange = { apiKeyInput = it; savedToast = false },
                    label = { Text("Paste AIzaSy... API Key") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { onSaveApiKey(apiKeyInput); savedToast = true },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF7C4DFF))
                ) {
                    Text(if (savedToast) "API Key Saved ✓" else "Save API Key")
                }
            }
        }

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Dark Futuristic Theme")
                    Switch(checked = settings.darkTheme, onCheckedChange = onSetDarkTheme)
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Confirm Before Sending/Calling")
                    Switch(checked = settings.requireSendConfirmation, onCheckedChange = onSetRequireConfirm)
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Background Wake-Word Service")
                    Switch(checked = settings.wakeWordEnabled, onCheckedChange = onSetWakeWord)
                }
            }
        }
    }
}

@Composable
fun SafeDrawableImage(
    resId: Int,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop
) {
    androidx.compose.ui.viewinterop.AndroidView(
        modifier = modifier,
        factory = { ctx ->
            android.widget.ImageView(ctx).apply {
                layoutParams = android.view.ViewGroup.LayoutParams(
                    android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                    android.view.ViewGroup.LayoutParams.MATCH_PARENT
                )
                scaleType = android.widget.ImageView.ScaleType.FIT_XY
                val opts = android.graphics.BitmapFactory.Options().apply {
                    inJustDecodeBounds = true
                }
                android.graphics.BitmapFactory.decodeResource(ctx.resources, resId, opts)
                var sample = 1
                while (opts.outWidth / sample > 800 || opts.outHeight / sample > 800) {
                    sample *= 2
                }
                val loadOpts = android.graphics.BitmapFactory.Options().apply {
                    inSampleSize = sample
                }
                val bmp = android.graphics.BitmapFactory.decodeResource(ctx.resources, resId, loadOpts)
                setImageBitmap(bmp)
            }
        }
    )
}




@Composable
fun AboutNovaTab() {
    val context = LocalContext.current
    val cardBg = Color(0xFF16122B)
    val borderColor = Color(0xFF3E2F7A)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Card(
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, borderColor, RoundedCornerShape(18.dp))
        ) {
            SafeDrawableImage(
                resId = R.drawable.nova_banner,
                contentDescription = "About NOVA AI Banner",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxWidth().height(180.dp)
            )
        }

        Card(
            colors = CardDefaults.cardColors(containerColor = cardBg),
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, borderColor, RoundedCornerShape(18.dp))
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    SafeDrawableImage(
                        resId = R.drawable.nova_app_icon,
                        contentDescription = "NOVA Logo",
                        modifier = Modifier.size(48.dp).clip(RoundedCornerShape(12.dp))
                    )
                    Spacer(Modifier.size(12.dp))
                    Column {
                        Text("NOVA AI", fontWeight = FontWeight.Bold, fontSize = 20.sp, color = Color.White)
                        Text("Personal Mobile Intelligence · Made in India 🇮🇳", fontSize = 12.sp, color = Color(0xFFB388FF))
                    }
                }
                Text(
                    "NOVA AI is an advanced, human-like personal Android assistant built to understand natural Hindi, Hinglish, and English voice commands and automate daily tasks seamlessly.",
                    fontSize = 13.sp,
                    color = Color(0xFFD1C4E9)
                )
                Surface(
                    color = Color(0xFF2A2152),
                    shape = RoundedCornerShape(20.dp)
                ) {
                    Text(
                        "  ⚡ Version 1.2 · Powered by Gemini & Offline AI  ",
                        fontSize = 11.sp,
                        color = Color(0xFF00E5FF),
                        modifier = Modifier.padding(vertical = 4.dp, horizontal = 8.dp)
                    )
                }
            }
        }

        Card(
            colors = CardDefaults.cardColors(containerColor = cardBg),
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, borderColor, RoundedCornerShape(18.dp))
        ) {
            Column(
                modifier = Modifier.padding(18.dp).fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("FOUNDER & DEVELOPER", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color(0xFFB388FF))
                SafeDrawableImage(
                    resId = R.drawable.chandan_ceo,
                    contentDescription = "Chandan Kumar CEO",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(120.dp)
                        .clip(CircleShape)
                        .border(2.dp, Brush.linearGradient(listOf(Color(0xFFAA00FF), Color(0xFF00E5FF))), CircleShape)
                )
                Text("Chandan Kumar", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Color.White)
                Text("CEO, Founder & Creator of NOVA AI", fontSize = 13.sp, color = Color(0xFF00E5FF))
                Text("📍 Bihar, India", fontSize = 12.sp, color = Color.LightGray)
                Text(
                    "\"Building intelligent, accessible AI tools in Hindi & English to make smartphones truly smart for everyone.\"",
                    fontSize = 12.sp,
                    color = Color(0xFFD1C4E9),
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
        }

        Text("CONNECT WITH ME", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFFB388FF))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Button(
                onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.instagram.com/smart_chandan8521"))
                    context.startActivity(intent)
                },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFC13584))
            ) {
                Text("Instagram", color = Color.White, fontWeight = FontWeight.Bold)
            }
            Button(
                onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://facebook.com"))
                    context.startActivity(intent)
                },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1877F2))
            ) {
                Text("Facebook", color = Color.White, fontWeight = FontWeight.Bold)
            }
        }
    }
}
