package com.chandan.novaai

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.chandan.novaai.accessibility.NovaAccessibilityService
import com.chandan.novaai.ai.GeminiLiveClient
import com.chandan.novaai.ai.LiveConnectionState
import com.chandan.novaai.ai.NovaVoiceForegroundService
import com.chandan.novaai.automation.PendingConfirmation
import com.chandan.novaai.automation.TaskExecutor
import com.chandan.novaai.data.MemoryEntry
import com.chandan.novaai.data.NovaMemoryStore
import com.chandan.novaai.data.NovaSettingsState
import com.chandan.novaai.projection.ScreenCaptureService
import com.chandan.novaai.ui.screens.ChatBubble
import com.chandan.novaai.ui.screens.NovaMainScaffold
import com.chandan.novaai.ui.theme.NovaTheme
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

class MainActivity : ComponentActivity() {

    private lateinit var memoryStore: NovaMemoryStore
    private lateinit var taskExecutor: TaskExecutor
    private lateinit var liveClient: GeminiLiveClient

    private val messages = mutableStateListOf(
        ChatBubble(
            id = "welcome",
            speaker = "NOVA",
            text = "Namaste Boss Chandan! Main NOVA hoon. Aaj aapke phone par kya kaam karna hai?"
        )
    )

    private val micLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) startOrStopLiveVoice()
    }

    private val screenCaptureLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val data = result.data
        if (result.resultCode == RESULT_OK && data != null) {
            val svcIntent = Intent(this, ScreenCaptureService::class.java).apply {
                putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(ScreenCaptureService.EXTRA_RESULT_DATA, data)
            }
            ContextCompat.startForegroundService(this, svcIntent)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        memoryStore = NovaMemoryStore(applicationContext)
        taskExecutor = TaskExecutor(applicationContext)

        liveClient = GeminiLiveClient(
            scope = lifecycleScope,
            onTranscript = { speaker, text ->
                runOnUiThread {
                    messages.add(ChatBubble(UUID.randomUUID().toString(), speaker, text))
                }
            },
            onToolCall = { id, name, args ->
                handleToolCall(id, name, args)
            }
        )

        setContent {
            val settings by memoryStore.stateFlow.collectAsState(initial = NovaSettingsState())
            val liveState by liveClient.state.collectAsState()
            val amplitude by liveClient.amplitude.collectAsState()
            val taskSteps by taskExecutor.activeSteps.collectAsState()
            val pendingConfirm by taskExecutor.pendingConfirmation.collectAsState()
            val accessibilityEnabled by NovaAccessibilityService.isConnected.collectAsState()
            val mediaProjectionActive by ScreenCaptureService.isCapturing.collectAsState()

            NovaTheme(darkTheme = settings.darkTheme) {
                NovaMainScaffold(
                    settings = settings,
                    liveState = liveState,
                    amplitude = amplitude,
                    messages = messages,
                    taskSteps = taskSteps,
                    pendingConfirmation = pendingConfirm,
                    accessibilityEnabled = accessibilityEnabled,
                    micGranted = hasMicPermission(),
                    mediaProjectionActive = mediaProjectionActive,
                    onToggleVoice = { startOrStopLiveVoice() },
                    onStopAutomation = { taskExecutor.stopAllAutomation() },
                    onConfirmAction = { approved -> taskExecutor.confirmSensitiveAction(approved) },
                    onOpenAccessibilitySettings = {
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    },
                    onRequestMicPermission = {
                        micLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    },
                    onRequestScreenCapture = {
                        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                        screenCaptureLauncher.launch(mgr.createScreenCaptureIntent())
                    },
                    onSetLanguage = { lang -> lifecycleScope.launch { memoryStore.setLanguage(lang) } },
                    onSetDarkTheme = { dark -> lifecycleScope.launch { memoryStore.setDarkTheme(dark) } },
                    onSetRequireConfirm = { req -> lifecycleScope.launch { memoryStore.setRequireConfirmation(req) } },
                    onSetWakeWord = { enabled ->
                        lifecycleScope.launch { memoryStore.setWakeWordEnabled(enabled) }
                        val svcIntent = Intent(this, NovaVoiceForegroundService::class.java)
                        if (enabled) ContextCompat.startForegroundService(this, svcIntent)
                        else stopService(svcIntent)
                    },
                    onAddMemory = { key, value ->
                        lifecycleScope.launch {
                            memoryStore.upsertMemory(
                                MemoryEntry(UUID.randomUUID().toString(), key, value, "Owner")
                            )
                        }
                    },
                    onDeleteMemory = { id ->
                        lifecycleScope.launch { memoryStore.deleteMemory(id) }
                    }
                )
            }
        }
    }

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun startOrStopLiveVoice() {
        val current = liveClient.state.value
        if (current == LiveConnectionState.LISTENING || current == LiveConnectionState.SPEAKING) {
            liveClient.disconnect()
            return
        }
        if (!hasMicPermission()) {
            micLauncher.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 101)
        }
        liveClient.connect(language = "Hinglish", voiceName = "Aoede")
    }

    private suspend fun handleToolCall(id: String, name: String, args: JSONObject): JSONObject {
        val resultText = when (name) {
            "open_app" -> {
                val app = args.optString("appName")
                val query = args.optString("queryOrTarget").takeIf { it.isNotBlank() }
                memoryStore.recordAppUsage(app)
                taskExecutor.openAndVerifyApp(app, query)
            }
            "perform_accessibility_action" -> {
                taskExecutor.performAccessibilityAction(
                    action = args.optString("action"),
                    targetLabel = args.optString("targetLabel").takeIf { it.isNotBlank() },
                    textInput = args.optString("textInput").takeIf { it.isNotBlank() }
                )
            }
            "read_accessible_screen" -> taskExecutor.readScreenSummary()
            "request_action_confirmation" -> {
                val decision = CompletableDeferred<Boolean>()
                taskExecutor.queueConfirmation(
                    PendingConfirmation(
                        id = id,
                        appName = args.optString("appName"),
                        actionSummary = args.optString("actionSummary"),
                        recipientOrTarget = args.optString("recipientOrTarget"),
                        payloadPreview = args.optString("payloadPreview")
                    )
                ) { approved -> decision.complete(approved) }
                if (decision.await()) "Boss Chandan approved the action." else "Boss Chandan cancelled the action."
            }
            else -> "Unsupported tool: $name"
        }
        return JSONObject().put("result", resultText)
    }

    override fun onDestroy() {
        liveClient.disconnect()
        super.onDestroy()
    }
}
