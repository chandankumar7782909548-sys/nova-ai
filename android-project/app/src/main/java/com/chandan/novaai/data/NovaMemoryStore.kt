package com.chandan.novaai.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import org.json.JSONArray
import org.json.JSONObject

private val Context.novaDataStore: DataStore<Preferences> by preferencesDataStore(name = "nova_owner_memory")

data class MemoryEntry(
    val id: String,
    val key: String,
    val value: String,
    val category: String
)

data class NovaSettingsState(
    val ownerTitle: String = "Boss Chandan",
    val geminiApiKey: String = "",
    val defaultLanguage: String = "Hinglish",
    val darkTheme: Boolean = true,
    val requireSendConfirmation: Boolean = true,
    val wakeWordEnabled: Boolean = false,
    val voiceName: String = "Aoede",
    val frequentApps: Set<String> = setOf("YouTube", "WhatsApp", "Chrome"),
    val memories: List<MemoryEntry> = emptyList()
)

class NovaMemoryStore(private val context: Context) {

    private object Keys {
        val GEMINI_API_KEY = stringPreferencesKey("gemini_api_key")
        val DEFAULT_LANGUAGE = stringPreferencesKey("default_language")
        val DARK_THEME = booleanPreferencesKey("dark_theme")
        val REQUIRE_CONFIRMATION = booleanPreferencesKey("require_send_confirmation")
        val WAKE_WORD = booleanPreferencesKey("wake_word_enabled")
        val VOICE_NAME = stringPreferencesKey("voice_name")
        val FREQUENT_APPS = stringSetPreferencesKey("frequent_apps")
        val MEMORIES_JSON = stringPreferencesKey("memories_json")
    }

    val stateFlow: Flow<NovaSettingsState> = context.novaDataStore.data.map { prefs ->
        val rawMemories = prefs[Keys.MEMORIES_JSON] ?: defaultMemoriesJson()
        NovaSettingsState(
            ownerTitle = "Boss Chandan",
            geminiApiKey = prefs[Keys.GEMINI_API_KEY] ?: "",
            defaultLanguage = prefs[Keys.DEFAULT_LANGUAGE] ?: "Hinglish",
            darkTheme = prefs[Keys.DARK_THEME] ?: true,
            requireSendConfirmation = prefs[Keys.REQUIRE_CONFIRMATION] ?: true,
            wakeWordEnabled = prefs[Keys.WAKE_WORD] ?: false,
            voiceName = prefs[Keys.VOICE_NAME] ?: "Aoede",
            frequentApps = prefs[Keys.FREQUENT_APPS] ?: setOf("YouTube", "WhatsApp", "Chrome"),
            memories = parseMemories(rawMemories)
        )
    }

    suspend fun setGeminiApiKey(apiKey: String) {
        context.novaDataStore.edit { it[Keys.GEMINI_API_KEY] = apiKey.trim() }
    }

    suspend fun setLanguage(language: String) {
        context.novaDataStore.edit { it[Keys.DEFAULT_LANGUAGE] = language }
    }

    suspend fun setDarkTheme(enabled: Boolean) {
        context.novaDataStore.edit { it[Keys.DARK_THEME] = enabled }
    }

    suspend fun setRequireConfirmation(enabled: Boolean) {
        context.novaDataStore.edit { it[Keys.REQUIRE_CONFIRMATION] = enabled }
    }

    suspend fun setWakeWordEnabled(enabled: Boolean) {
        context.novaDataStore.edit { it[Keys.WAKE_WORD] = enabled }
    }

    suspend fun setVoiceName(voice: String) {
        context.novaDataStore.edit { it[Keys.VOICE_NAME] = voice }
    }

    suspend fun recordAppUsage(appName: String) {
        context.novaDataStore.edit { prefs ->
            val current = prefs[Keys.FREQUENT_APPS]?.toMutableSet() ?: mutableSetOf()
            current.add(appName)
            prefs[Keys.FREQUENT_APPS] = current
        }
    }

    suspend fun upsertMemory(entry: MemoryEntry) {
        context.novaDataStore.edit { prefs ->
            val list = parseMemories(prefs[Keys.MEMORIES_JSON] ?: defaultMemoriesJson()).toMutableList()
            val idx = list.indexOfFirst { it.id == entry.id || it.key.equals(entry.key, ignoreCase = true) }
            if (idx >= 0) list[idx] = entry else list.add(entry)
            prefs[Keys.MEMORIES_JSON] = encodeMemories(list)
        }
    }

    suspend fun deleteMemory(id: String) {
        context.novaDataStore.edit { prefs ->
            val list = parseMemories(prefs[Keys.MEMORIES_JSON] ?: defaultMemoriesJson())
                .filterNot { it.id == id }
            prefs[Keys.MEMORIES_JSON] = encodeMemories(list)
        }
    }

    private fun parseMemories(json: String): List<MemoryEntry> {
        val arr = JSONArray(json)
        return buildList {
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                add(
                    MemoryEntry(
                        id = obj.getString("id"),
                        key = obj.getString("key"),
                        value = obj.getString("value"),
                        category = obj.optString("category", "Preference")
                    )
                )
            }
        }
    }

    private fun encodeMemories(list: List<MemoryEntry>): String {
        val arr = JSONArray()
        list.forEach { entry ->
            arr.put(JSONObject().apply {
                put("id", entry.id)
                put("key", entry.key)
                put("value", entry.value)
                put("category", entry.category)
            })
        }
        return arr.toString()
    }

    private fun defaultMemoriesJson(): String {
        return encodeMemories(
            listOf(
                MemoryEntry("m1", "Owner Greeting", "Always address as Boss Chandan", "Identity"),
                MemoryEntry("m2", "Preferred Language", "Hindi / Hinglish with English tech terms", "Language"),
                MemoryEntry("m3", "Safety Rule", "Ask confirmation before sending messages or posts", "Security")
            )
        )
    }
}
