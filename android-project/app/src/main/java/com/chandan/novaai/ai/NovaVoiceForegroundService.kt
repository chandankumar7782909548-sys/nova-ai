package com.chandan.novaai.ai

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.chandan.novaai.MainActivity
import com.chandan.novaai.NovaApplication

/**
 * Foreground microphone service enabling wake-word ("Hey NOVA") or continuous voice
 * listening within Android 10+ background microphone restrictions.
 */
class NovaVoiceForegroundService : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        startForeground(NOTIFICATION_ID, buildNotification())
        return START_STICKY
    }

    private fun buildNotification(): Notification {
        val openIntent = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, NovaApplication.CHANNEL_VOICE)
            .setContentTitle("NOVA AI Listening for Boss Chandan")
            .setContentText("Foreground voice service active (Android-compliant mic indicator)")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentIntent(openIntent)
            .setOngoing(true)
            .build()
    }

    companion object {
        const val ACTION_STOP = "com.chandan.novaai.STOP_VOICE_SERVICE"
        private const val NOTIFICATION_ID = 2041
    }
}
