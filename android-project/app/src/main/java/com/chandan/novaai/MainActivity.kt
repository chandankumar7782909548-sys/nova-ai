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
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit

class MainActivity : ComponentActivity() {

    private lateinit var memoryStore: NovaMemoryStore
    private lateinit var taskExecutor: TaskExecutor
    private lateinit var liveClient: GeminiLiveClient
    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private val voiceState = MutableStateFlow(LiveConnectionState.DISCONNECTED)
    private var keepListening = false
    private var lastContextNote = "Abhi koi pichhla task nahi hai."

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .build()

    private val messages = mutableStateListOf(
        ChatBubble(
            id = "welcome",
            speaker = "NOVA",
            text = "Hii Chandan! Main NOVA hoon, tumhari personal AI. Bolo, aaj kya karna hai?"
        )
    )

    private val micLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) startContinuousAssistant()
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
                tts?.setSpeechRate(1.05f)
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        voiceState.value = LiveConnectionState.SPEAKING
                        runOnUiThread { if (keepListening) startListenCycle() }
                    }
                    override fun onDone(utteranceId: String?) {
                        runOnUiThread {
                            if (keepListening) {
                                voiceState.value = LiveConnectionState.LISTENING
                                startListenCycle()
                            } else {
                                voiceState.value = LiveConnectionState.DISCONNECTED
                            }
                        }
                    }
                    override fun onError(utteranceId: String?) {
                        runOnUiThread { if (keepListening) startListenCycle() }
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
            startContinuousAssistant()
        }

        setContent {
            val settings by memoryStore.stateFlow.collectAsState(initial = NovaSettingsState())
            val currentVoiceState by voiceState.collectAsState()
            val amplitude by liveClient.amplitude.collectAsState()
            val taskSteps by taskExecutor.activeSteps.collectAsState()
            val pendingConfirm by taskExecutor.pendingConfirmation.collectAsState()
            val accessibilityEnabled by NovaAccessibilityService.isConnected.collectAsState()
            val mediaProjectionActive by ScreenCaptureService.isCapturing.collectAsState()

            NovaTheme(darkTheme = settings.darkTheme) {
                NovaMainScaffold(
                    settings = settings,
                    liveState = currentVoiceState,
                    amplitude = amplitude,
                    messages = messages,
                    taskSteps = taskSteps,
                    pendingConfirmation = pendingConfirm,
                    accessibilityEnabled = accessibilityEnabled,
                    micGranted = hasMicPermission(),
                    mediaProjectionActive = mediaProjectionActive,
                    onToggleVoice = { toggleAssistant() },
                    onStopAutomation = {
                        keepListening = false
                        tts?.stop()
                        speechRecognizer?.stopListening()
                        voiceState.value = LiveConnectionState.DISCONNECTED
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
                            speakOut("API key save ho gayi hai Chandan, ab main aur smart tareeke se kaam karungi.")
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

    private fun toggleAssistant() {
        if (!hasMicPermission()) {
            micLauncher.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (keepListening) {
            keepListening = false
            tts?.stop()
            speechRecognizer?.stopListening()
            voiceState.value = LiveConnectionState.DISCONNECTED
        } else {
            startContinuousAssistant()
        }
    }

    private fun startContinuousAssistant() {
