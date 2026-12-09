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
        if (!hasMicPermission()) return
        keepListening = true
        startListenCycle()
    }

    private fun startListenCycle() {
        if (!keepListening) return
        try {
            speechRecognizer?.destroy()
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {
                        if (tts?.isSpeaking != true) {
                            voiceState.value = LiveConnectionState.LISTENING
                        }
                    }
                    override fun onBeginningOfSpeech() {
                        if (tts?.isSpeaking == true) tts?.stop()
                        voiceState.value = LiveConnectionState.LISTENING
                    }
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {}
                    override fun onError(error: Int) {
                        if (keepListening) {
                            lifecycleScope.launch {
                                delay(450)
                                if (keepListening) startListenCycle()
                            }
                        } else {
                            voiceState.value = LiveConnectionState.DISCONNECTED
                        }
                    }
                    override fun onResults(results: Bundle?) {
                        val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                        if (!spoken.isNullOrBlank()) {
                            tts?.stop()
                            messages.add(ChatBubble(UUID.randomUUID().toString(), "Chandan", spoken))
                            handleSmartCommand(spoken)
                        } else if (keepListening) {
                            startListenCycle()
                        }
                    }
                    override fun onPartialResults(partialResults: Bundle?) {
                        val partial = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                        if (!partial.isNullOrBlank() && tts?.isSpeaking == true) {
                            tts?.stop()
                        }
                    }
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
            }
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            }
            speechRecognizer?.startListening(intent)
        } catch (_: Exception) {
            voiceState.value = LiveConnectionState.DISCONNECTED
        }
    }

    private fun handleSmartCommand(command: String) {
        val cmd = command.lowercase()
        lifecycleScope.launch {
            val settings = memoryStore.stateFlow.first()
            var actionResult = ""

            when {
                cmd.contains("whatsapp") && cmd.contains("business") -> {
                    actionResult = taskExecutor.openAndVerifyApp("WhatsApp Business", null)
                    lastContextNote = "WhatsApp Business khola gaya"
                }
                cmd.contains("whatsapp") -> {
                    actionResult = taskExecutor.openAndVerifyApp("WhatsApp", null)
                    lastContextNote = "WhatsApp khola gaya"
                }
                cmd.contains("instagram") && (cmd.contains("message") || cmd.contains("dekho") || cmd.contains("padho") || cmd.contains("kon")) -> {
                    taskExecutor.openAndVerifyApp("Instagram", null)
                    delay(1500)
                    actionResult = taskExecutor.checkMessagesOnCurrentScreen()
                    lastContextNote = "Instagram messages check kiye"
                }
                cmd.contains("instagram") -> {
                    actionResult = taskExecutor.openAndVerifyApp("Instagram", null)
                    lastContextNote = "Instagram khola gaya"
                }
                cmd.contains("message") && (cmd.contains("dekho") || cmd.contains("padho") || cmd.contains("kiska") || cmd.contains("kon")) -> {
                    actionResult = taskExecutor.checkMessagesOnCurrentScreen()
                    lastContextNote = "Screen ke messages check kiye"
                }
                cmd.contains("youtube") -> {
                    val q = cmd.replace("youtube", "").replace("kholo", "").replace("open", "").replace("par", "").trim()
                    actionResult = taskExecutor.openAndVerifyApp("YouTube", q.ifBlank { null })
                    lastContextNote = "YouTube khola gaya ($q)"
                }
                cmd.contains("chrome") || cmd.contains("google") -> {
                    val q = cmd.replace("chrome", "").replace("google", "").replace("search", "").trim()
                    actionResult = taskExecutor.openAndVerifyApp("Chrome", q.ifBlank { null })
                    lastContextNote = "Chrome khola gaya"
                }
                cmd.contains("setting") -> {
                    actionResult = taskExecutor.openAndVerifyApp("Settings", null)
                    lastContextNote = "Settings kholi gayi"
                }
                cmd.contains("camera") -> {
                    actionResult = taskExecutor.openAndVerifyApp("Camera", null)
                    lastContextNote = "Camera khola gaya"
                }
                cmd.contains("call") || cmd.contains("phone") -> {
                    actionResult = taskExecutor.openAndVerifyApp("Phone", null)
                    lastContextNote = "Phone dialer khola gaya"
                }
            }

            val reply = if (settings.geminiApiKey.isNotBlank()) {
                fetchGeminiCompanionReply(settings.geminiApiKey, command, actionResult)
            } else {
                buildLocalCompanionReply(command, actionResult)
            }

            messages.add(ChatBubble(UUID.randomUUID().toString(), "NOVA", reply))
            speakOut(reply)
        }
    }

    private fun buildLocalCompanionReply(command: String, actionResult: String): String {
        return when {
            actionResult.contains("Screen par yeh dikh raha hai") -> actionResult
            actionResult.contains("WhatsApp Business") -> "Lo jaan, WhatsApp Business khol diya hai."
            actionResult.contains("WhatsApp") -> "Haan ji, WhatsApp khol diya hai."
            actionResult.contains("Instagram") -> "Instagram khol diya hai. Agar messages dekhne hon toh batana!"
            actionResult.contains("YouTube") -> "YouTube khol diya hai, enjoy karo!"
            actionResult.isNotBlank() -> "Ho gaya, $actionResult."
            else -> "Haan Chandan, main sun rahi hoon—tumne kaha '$command'. Bolo aage kya karna hai?"
        }
    }

    private suspend fun fetchGeminiCompanionReply(apiKey: String, userText: String, actionResult: String): String {
        return withContext(Dispatchers.IO) {
            try {
                val recentChat = messages.takeLast(8).joinToString("\n") { "${it.speaker}: ${it.text}" }
                val prompt = """
                    Tum NOVA ho, Chandan ki caring, smart aur pyaari personal AI companion (bilkul ek supportive girlfriend aur intelligent assistant ki tarah).
                    Rules:
                    1. Natural Hindi/Hinglish mein chhota aur pyaara jawab do (1-2 line mein).
                    2. Har line mein 'Boss Chandan' mat bolo—kabhi 'Chandan', kabhi 'jaan', kabhi 'ji' bolo.
                    3. Pichhli baatein yaad rakho. Pichhla context: $lastContextNote
                    4. Agar koi action nahi manga gaya hai toh khud se messages ya screen mat padho.
                    5. Phone par abhi yeh action hua hai: ${actionResult.ifBlank { "Koi app action nahi, sirf baat-cheet" }}

                    Recent conversation:
                    $recentChat
                    Chandan abhi bola: $userText
                """.trimIndent()

                val bodyJson = JSONObject().apply {
                    put("contents", JSONArray().put(JSONObject().apply {
                        put("parts", JSONArray().put(JSONObject().put("text", prompt)))
                    }))
                }
                val req = Request.Builder()
                    .url("https://googleapis.com{apiKey.trim()}")
                    .post(bodyJson.toString().toRequestBody("application/json".toMediaType()))
                    .build()

                httpClient.newCall(req).execute().use { resp ->
                    if (resp.isSuccessful) {
                        val resObj = JSONObject(resp.body?.string() ?: "{}")
                        val text = resObj.optJSONArray("candidates")
                            ?.optJSONObject(0)
                            ?.optJSONObject("content")
                            ?.optJSONArray("parts")
                            ?.optJSONObject(0)
                            ?.optString("text")
                        if (!text.isNullOrBlank()) return@withContext text.trim()
                    }
                }
                buildLocalCompanionReply(userText, actionResult)
            } catch (_: Exception) {
                buildLocalCompanionReply(userText, actionResult)
            }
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
        keepListening = false
        speechRecognizer?.destroy()
        tts?.shutdown()
        super.onDestroy()
    }
}

