# NOVA AI — Chandan's Personal Mobile Intelligence (Native Android Project)

Complete **Kotlin + Jetpack Compose + Material 3** Android Studio project targeting **Android 8.0+ (API 26–35)** for Boss Chandan.

## Included Architecture
- **Gemini Live API (`GeminiLiveClient.kt`)**: Real-time `BidiGenerateContent` WebSocket streaming (`gemini-4-live`) at 16 kHz PCM mic capture / 24 kHz PCM playback with Hindi, Hinglish, and English auto-detection, interruption support, automatic reconnection, and non-blocking function calling.
- **Accessibility Automation (`NovaAccessibilityService.kt`)**: Human-like tap, swipe, scroll up/down, text input, UI node tree inspection, window change detection, action verification, and automatic redaction of password / OTP / UPI banking screens.
- **Official App Intents (`AppIntentRouter.kt`)**: Supports YouTube, WhatsApp, Chrome, Google Maps, Gmail, Phone, Contacts, Messages, Camera, Gallery, Facebook, Instagram, Settings, and installed launcher apps.
- **Consent-Gated Screen Understanding (`ScreenCaptureService.kt`)**: Foreground `MediaProjection` service with persistent visible notification and explicit user approval dialog.
- **Personal Memory (`NovaMemoryStore.kt`)**: Jetpack DataStore Preferences storing Boss Chandan's preferences, language, frequent apps, and editable memory entries.
- **Safety & Kill Switch (`TaskExecutor.kt`)**: Immediate Stop Automation button, mandatory confirmation dialog before sending messages or publishing posts, and hard block on passwords/OTPs.

## Build & Verify APK Locally
This cloud sandbox does not include the Android SDK or JDK, so compile the installable APK on your workstation with Android Studio or Gradle:

1. Copy `local.properties.example` to `local.properties` and set:
   - `sdk.dir=/path/to/Android/sdk`
   - `GEMINI_API_KEY=your_key`
2. Build the debug APK:
   ```bash
   ./gradlew assembleDebug
   ```
3. Verify output at:
   ```
   app/build/outputs/apk/debug/app-debug.apk
   ```
4. For a signed release APK, configure `RELEASE_STORE_FILE`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`, and `RELEASE_KEY_PASSWORD` in `local.properties` and run:
   ```bash
   ./gradlew assembleRelease
   ```

## Android OS Restrictions & Legitimate Alternatives
- **Background Wake-Word**: Android 10+ restricts background microphone access. NOVA uses a foreground microphone service (`NovaVoiceForegroundService`) with a visible notification and supports the system `android.intent.action.ASSIST` trigger so Boss Chandan can invoke NOVA via power/corner gesture.
- **WhatsApp / Instagram / Banking**: Official third-party APIs do not allow silent background sending/posting; NOVA prepares drafts via official Intents/Accessibility and requires explicit owner confirmation before final tap. Banking/OTP/password screens are blocked by security policy.
