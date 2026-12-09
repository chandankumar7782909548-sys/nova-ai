package com.chandan.novaai.ai

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.util.Base64
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import kotlin.math.sqrt

enum class LiveConnectionState {
    DISCONNECTED,
    CONNECTING,
    LISTENING,
    SPEAKING,
    RECONNECTING,
    ERROR
}

class GeminiLiveClient(
    private val scope: CoroutineScope,
    private val onTranscript: (speaker: String, text: String) -> Unit,
    private val onToolCall: suspend (id: String, name: String, args: JSONObject) -> JSONObject
) {
    private val client = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .pingInterval(20, TimeUnit.SECONDS)
        .build()

    private var webSocket: WebSocket? = null
    private var audioRecord: AudioRecord? = null
    private var audioTrack: AudioTrack? = null
    private var captureJob: Job? = null
    private var reconnectAttempts = 0
    private var shouldStayConnected = false
    private var currentLanguage = "Hinglish"
    private var currentVoice = "Aoede"
    private var currentApiKey = ""

    private val _state = MutableStateFlow(LiveConnectionState.DISCONNECTED)
    val state: StateFlow<LiveConnectionState> = _state

    private val _amplitude = MutableStateFlow(0f)
    val amplitude: StateFlow<Float> = _amplitude

    fun connect(apiKey: String, language: String, voiceName: String) {
        if (apiKey.isBlank()) {
            _state.value = LiveConnectionState.ERROR
            return
        }
        currentApiKey = apiKey.trim()
        currentLanguage = language
        currentVoice = voiceName
        shouldStayConnected = true
        openSocket()
    }

    private fun openSocket() {
        _state.value = if (reconnectAttempts > 0) LiveConnectionState.RECONNECTING else LiveConnectionState.CONNECTING
        val url = "wss://https://googleapis.com"
        val request = Request.Builder().url(url).build()

        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                reconnectAttempts = 0
                sendSetupMessage(ws)
                initAudioPlayback()
                startMicStreaming(ws)
                _state.value = LiveConnectionState.LISTENING
            }

            override fun onMessage(ws: WebSocket, text: String) {
                handleServerMessage(ws, text)
            }

            override fun onMessage(ws: WebSocket, bytes: ByteString) {
                handleServerMessage(ws, bytes.utf8())
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                stopAudioCaptureOnly()
                if (shouldStayConnected && reconnectAttempts < 5) {
                    reconnectAttempts++
                    scope.launch {
                        delay(1500L * reconnectAttempts)
                        if (shouldStayConnected) openSocket()
                    }
                } else {
                    _state.value = LiveConnectionState.ERROR
                }
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                stopAudioCaptureOnly()
                if (!shouldStayConnected) {
                    _state.value = LiveConnectionState.DISCONNECTED
                }
            }
        })
    }

    private fun sendSetupMessage(ws: WebSocket) {
        val setup = JSONObject().apply {
            put("setup", JSONObject().apply {
                put("model", "models/gemini-2.5-flash-native-audio-preview-12-2025")
                put("generationConfig", JSONObject().apply {
                    put("responseModalities", JSONArray().put("AUDIO"))
                    put("speechConfig", JSONObject().apply {
                        put("voiceConfig", JSONObject().apply {
                            put("prebuiltVoiceConfig", JSONObject().apply {
                                put("voiceName", currentVoice)
                            })
                        })
                    })
                })
                put("systemInstruction", JSONObject().apply {
                    put("parts", JSONArray().put(JSONObject().apply {
                        put("text", "You are NOVA, Chandan's sweet, caring personal AI companion. Speak naturally in warm Hindi/Hinglish. Do not repeat 'Boss Chandan' in every line.")
                    }))
                })
            })
        }
        ws.send(setup.toString())
    }

    private fun handleServerMessage(ws: WebSocket, raw: String) {
        try {
            val json = JSONObject(raw)
            val serverContent = json.optJSONObject("serverContent") ?: return
            if (serverContent.optBoolean("interrupted", false)) {
                audioTrack?.pause()
                audioTrack?.flush()
                audioTrack?.play()
                _state.value = LiveConnectionState.LISTENING
            }
            val modelTurn = serverContent.optJSONObject("modelTurn")
            val parts = modelTurn?.optJSONArray("parts")
            if (parts != null) {
                for (i in 0 until parts.length()) {
                    val part = parts.getJSONObject(i)
                    val inlineData = part.optJSONObject("inlineData")
                    val audioB64 = inlineData?.optString("data")
                    if (!audioB64.isNullOrBlank()) {
                        _state.value = LiveConnectionState.SPEAKING
                        val pcmBytes = Base64.decode(audioB64, Base64.DEFAULT)
                        audioTrack?.write(pcmBytes, 0, pcmBytes.size)
                    }
                }
            }
            if (serverContent.optBoolean("turnComplete", false)) {
                _state.value = LiveConnectionState.LISTENING
            }
        } catch (_: Exception) {
        }
    }

    @SuppressLint("MissingPermission")
    private fun startMicStreaming(ws: WebSocket) {
        val sampleRate = 16000
        val minBuf = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        audioRecord = AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, minBuf * 2)
        audioRecord?.startRecording()
        captureJob = scope.launch(Dispatchers.IO) {
            val buffer = ByteArray(2048)
            while (isActive && shouldStayConnected) {
                val read = audioRecord?.read(buffer, 0, buffer.size) ?: 0
                if (read > 0) {
                    _amplitude.value = calculateRms(buffer, read)
                    val b64 = Base64.encodeToString(buffer.copyOf(read), Base64.NO_WRAP)
                    val mediaChunk = JSONObject().apply {
                        put("mimeType", "audio/pcm;rate=16000")
                        put("data", b64)
                    }
                    val chunk = JSONObject().apply {
                        put("realtimeInput", JSONObject().apply {
                            put("mediaChunks", JSONArray().put(mediaChunk))
                        })
                    }
                    ws.send(chunk.toString())
                }
            }
        }
    }

    private fun initAudioPlayback() {
        val minBuf = AudioTrack.getMinBufferSize(24000, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        audioTrack = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(24000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setBufferSizeInBytes(minBuf * 2)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        audioTrack?.play()
    }

    private fun calculateRms(bytes: ByteArray, length: Int): Float {
        var sum = 0.0
        var i = 0
        while (i + 1 < length) {
            val sample = (bytes[i].toInt() and 0xFF) or (bytes[i + 1].toInt() shl 8)
            val normalized = sample / 32768.0
            sum += normalized * normalized
            i += 2
        }
        val count = (length / 2).coerceAtLeast(1)
        return sqrt(sum / count).toFloat().coerceIn(0f, 1f)
    }

    private fun stopAudioCaptureOnly() {
        captureJob?.cancel()
        captureJob = null
        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: Exception) {}
        audioRecord = null
    }

    fun disconnect() {
        shouldStayConnected = false
        stopAudioCaptureOnly()
        try {
            audioTrack?.stop()
            audioTrack?.release()
        } catch (_: Exception) {}
        audioTrack = null
        webSocket?.close(1000, "Ended")
        webSocket = null
        _amplitude.value = 0f
        _state.value = LiveConnectionState.DISCONNECTED
    }
}
