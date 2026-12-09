package com.chandan.novaai

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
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
import com.chandan.novaai.automation.TaskExecutor
import com.chandan.novaai.data.MemoryEntry
import com.chandan.novaai.data.NovaMemoryStore
import com.chandan.novaai.data.NovaSettingsState
import com.chandan.novaai.projection.ScreenCaptureService
import com.chandan.novaai.ui.screens.ChatBubble
import com.chandan.novaai.ui.screens.NovaMainScaffold
import com.chandan.novaai.ui.theme.NovaTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.Locale
import java.util.UUID

class MainActivity : ComponentActivity() {

    private lateinit var memoryStore: NovaMemoryStore
    private lateinit var taskExecutor: TaskExecutor
    private lateinit var liveClient: GeminiLiveClient
    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private val offlineState = MutableStateFlow(LiveConnectionState.DISCONNECTED)
    private var keepOfflineListening = false

    private val messages = mutableStateListOf(
        ChatBubble(
            id = "welcome",
            speaker = "NOVA",
            text = "Namaste Boss Chandan! Main NOVA hoon. Main hamesha sun rahi hoon, boliye kya kaam karna hai?"
        )
    )

    private val micLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) startAlwaysOnVoice()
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

        tts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.language = Locale("hi", "IN")
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        offlineState.value = LiveConnectionState.SPEAKING
                    }
                    override fun onDone(utteranceId: String?) {
                        runOnUiThread {
                            if (keepOfflineListening) startOfflineListenOnce()
                            else offlineState.value = LiveConnectionState.DISCONNECTED
                        }
                    }
                    override fun onError(utteranceId: String?) {
                        runOnUiThread {
                            if (keepOfflineListening) startOfflineListenOnce()
                        }
                    }
                })
            }
        }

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

        if (hasMicPermission()) {
            startAlwaysOnVoice()
        }

        setContent {
            val settings by memoryStore.stateFlow.collectAsState(initial = NovaSettingsState())
            val liveState by liveClient.state.collectAsState()
            val offState by offlineState.collectAsState()
            val activeState = if (settings.geminiApiKey.isNotBlank()) liveState else offState
            val amplitude by liveClient.amplitude.collectAsState()
            val taskSteps by taskExecutor.activeSteps.collectAsState()
            val pendingConfirm by taskExecutor.pendingConfirmation.collectAsState()
            val accessibilityEnabled by NovaAccessibilityService.isConnected.collectAsState()
            val mediaProjectionActive by ScreenCaptureService.isCapturing.collectAsState()

            NovaTheme(darkTheme = settings.darkTheme) {
                NovaMainScaffold(
                    settings = settings,
                    liveState = activeState,
                    amplitude = amplitude,
                    messages = messages,
                    taskSteps = taskSteps,
                    pendingConfirmation = pendingConfirm,
                    accessibilityEnabled = accessibilityEnabled,
                    micGranted = hasMicPermission(),
                    mediaProjectionActive = mediaProjectionActive,
                    onToggleVoice = { toggleVoice() },
                    onStopAutomation = {
                        keepOfflineListening = false
                        liveClient.disconnect()
                        speechRecognizer?.stopListening()
                        offlineState.value = LiveConnectionState.DISCONNECTED
                        taskExecutor.stopAllAutomation()
                    },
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
                    onSaveApiKey = { key ->
                        lifecycleScope.launch {
                            memoryStore.setGeminiApiKey(key)
                            liveClient.disconnect()
                            keepOfflineListening = false
                            delay(300)
                            startAlwaysOnVoice()
                        }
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

    private fun toggleVoice() {
        if (!hasMicPermission()) {
            micLauncher.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        lifecycleScope.launch {
            val settings = memoryStore.stateFlow.first()
            if (settings.geminiApiKey.isNotBlank()) {
                val current = liveClient.state.value
                if (current == LiveConnectionState.LISTENING || current == LiveConnectionState.SPEAKING || current == LiveConnectionState.CONNECTING) {
                    liveClient.disconnect()
                } else {
                    liveClient.connect(settings.geminiApiKey, settings.defaultLanguage, settings.voiceName)
                }
            } else {
                if (keepOfflineListening) {
                    keepOfflineListening = false
                    speechRecognizer?.stopListening()
                    offlineState.value = LiveConnectionState.DISCONNECTED
                } else {
                    keepOfflineListening = true
                    startOfflineListenOnce()
                }
            }
        }
    }

    private fun startAlwaysOnVoice() {
        if (!hasMicPermission()) return
        lifecycleScope.launch {
            val settings = memoryStore.stateFlow.first()
            if (settings.geminiApiKey.isNotBlank()) {
                liveClient.connect(settings.geminiApiKey, settings.defaultLanguage, settings.voiceName)
            } else {
                keepOfflineListening = true
                startOfflineListenOnce()
            }
        }
    }

    private fun startOfflineListenOnce() {
        if (!keepOfflineListening) return
        try {
            speechRecognizer?.destroy()
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {
                        offlineState.value = LiveConnectionState.LISTENING
                    }
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {}
                    override fun onError(error: Int) {
                        if (keepOfflineListening) {
                            lifecycleScope.launch {
                                delay(600)
                                if (keepOfflineListening) startOfflineListenOnce()
                            }
                        } else {
                            offlineState.value = LiveConnectionState.DISCONNECTED
                        }
                    }
                    override fun onResults(results: Bundle?) {
                        val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                        if (!spoken.isNullOrBlank()) {
                            messages.add(ChatBubble(UUID.randomUUID().toString(), "Boss Chandan", spoken))
                            processOfflineCommand(spoken)
                        } else if (keepOfflineListening) {
                            startOfflineListenOnce()
                        }
                    }
                    override fun onPartialResults(partialResults: Bundle?) {}
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
            }
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
            }
            speechRecognizer?.startListening(intent)
        } catch (_: Exception) {
            offlineState.value = LiveConnectionState.DISCONNECTED
        }
    }

    private fun processOfflineCommand(command: String) {
        val cmd = command.lowercase()
        lifecycleScope.launch {
            val reply = when {
                cmd.contains("youtube") -> {
                    val q = cmd.replace("youtube", "").replace("kholo", "").replace("open", "").trim()
                    taskExecutor.openAndVerifyApp("YouTube", q.ifBlank { null })
                    "Ji Boss Chandan, YouTube khol diya hai."
                }
                cmd.contains("whatsapp") -> {
                    taskExecutor.openAndVerifyApp("WhatsApp", null)
                    "Ji Boss Chandan, WhatsApp khol rahi hoon."
                }
                cmd.contains("chrome") || cmd.contains("google") -> {
                    val q = cmd.replace("chrome", "").replace("google", "").replace("search", "").trim()
                    taskExecutor.openAndVerifyApp("Chrome", q.ifBlank { null })
                    "Ji Boss Chandan, Chrome khol diya hai."
                }
                cmd.contains("setting") -> {
                    taskExecutor.openAndVerifyApp("Settings", null)
                    "Ji Boss Chandan, Phone Settings khol di hai."
                }
                cmd.contains("camera") -> {
                    taskExecutor.openAndVerifyApp("Camera", null)
                    "Ji Boss Chandan, Camera chalu kar diya hai."
                }
                cmd.contains("call") || cmd.contains("phone") -> {
                    taskExecutor.openAndVerifyApp("Phone", null)
                    "Ji Boss Chandan, Phone dialer khol diya hai."
                }
                else -> "Ji Boss Chandan, aapne kaha: $command."
            }
            messages.add(ChatBubble(UUID.randomUUID().toString(), "NOVA", reply))
            speakOut(reply)
        }
    }

    private fun speakOut(text: String) {
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, UUID.randomUUID().toString())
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
            else -> "Executed $name"
        }
        return JSONObject().put("result", resultText)
    }

    override fun onDestroy() {
        keepOfflineListening = false
        speechRecognizer?.destroy()
        tts?.shutdown()
        super.onDestroy()
    }
}
