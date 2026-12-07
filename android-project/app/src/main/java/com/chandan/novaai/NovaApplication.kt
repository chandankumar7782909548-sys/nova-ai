package com.chandan.novaai

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build

class NovaApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java)
            val voiceChannel = NotificationChannel(
                CHANNEL_VOICE,
                "NOVA Live Voice",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Active real-time Gemini Live voice session for Boss Chandan"
            }
            val projectionChannel = NotificationChannel(
                CHANNEL_PROJECTION,
                "NOVA Screen Understanding",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Visible indicator whenever user-consented MediaProjection is active"
            }
            manager.createNotificationChannel(voiceChannel)
            manager.createNotificationChannel(projectionChannel)
        }
    }

    companion object {
        const val CHANNEL_VOICE = "nova_voice_channel"
        const val CHANNEL_PROJECTION = "nova_projection_channel"
    }
}
