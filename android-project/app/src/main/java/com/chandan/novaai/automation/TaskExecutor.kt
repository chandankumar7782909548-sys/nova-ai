package com.chandan.novaai.automation

import android.content.Context
import com.chandan.novaai.accessibility.NovaAccessibilityService
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

data class PendingConfirmation(
    val id: String,
    val appName: String,
    val actionSummary: String,
    val recipientOrTarget: String,
    val payloadPreview: String
)

data class TaskStepStatus(
    val label: String,
    val completed: Boolean,
    val verified: Boolean,
    val error: String? = null
)

class TaskExecutor(private val context: Context) {

    private val _activeSteps = MutableStateFlow<List<TaskStepStatus>>(emptyList())
    val activeSteps: StateFlow<List<TaskStepStatus>> = _activeSteps

    private val _pendingConfirmation = MutableStateFlow<PendingConfirmation?>(null)
    val pendingConfirmation: StateFlow<PendingConfirmation?> = _pendingConfirmation

    private var confirmationDecision: ((Boolean) -> Unit)? = null

    fun stopAllAutomation() {
        NovaAccessibilityService.instance?.haltAutomation()
        confirmationDecision?.invoke(false)
        confirmationDecision = null
        _pendingConfirmation.value = null
        _activeSteps.value = _activeSteps.value + TaskStepStatus(
            label = "Automation stopped immediately",
            completed = false,
            verified = true
        )
    }

    fun confirmSensitiveAction(approved: Boolean) {
        confirmationDecision?.invoke(approved)
        confirmationDecision = null
        _pendingConfirmation.value = null
    }

    suspend fun openAndVerifyApp(appName: String, query: String? = null): String {
        val service = NovaAccessibilityService.instance
        service?.resumeAutomation()

        // Direct check for WhatsApp Business
        if (appName.contains("business", ignoreCase = true) && appName.contains("whatsapp", ignoreCase = true)) {
            val launchIntent = context.packageManager.getLaunchIntentForPackage("com.whatsapp.w4b")
            if (launchIntent != null) {
                launchIntent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(launchIntent)
                delay(900L)
                recordStep("Opened WhatsApp Business", completed = true, verified = true)
                return "Opened WhatsApp Business"
            } else {
                return "WhatsApp Business phone mein install nahi hai."
            }
        }

        val result = AppIntentRouter.openApp(context, appName, query)
        if (result.isFailure) {
            val err = result.exceptionOrNull()?.message ?: "Failed to launch $appName"
            recordStep("Open $appName", completed = false, verified = false, error = err)
            return err
        }

        delay(900L)
        val observedPkg = NovaAccessibilityService.currentPackage.value
        val verified = service == null || observedPkg.isNotBlank()
        recordStep("Opened $appName", completed = true, verified = verified)
        return "Opened $appName"
    }

    suspend fun performAccessibilityAction(
        action: String,
        targetLabel: String? = null,
        textInput: String? = null
    ): String {
        val service = NovaAccessibilityService.instance
            ?: return "AccessibilityService is not enabled."

        if (service.isHalted()) return "Automation is stopped."

        val nodes = service.readAccessibleScreen()
        if (service.isSensitiveScreen(NovaAccessibilityService.currentPackage.value, nodes)) {
            return "Blocked by NOVA Security: password, OTP, or banking screen detected."
        }

        val ok = when (action.lowercase()) {
            "tap" -> if (!targetLabel.isNullOrBlank()) service.tapByLabel(targetLabel) else false
            "scroll_down" -> service.scrollDown()
            "scroll_up" -> service.scrollUp()
            "type_text" -> if (!textInput.isNullOrBlank()) service.typeIntoFocusedOrFirstEditable(textInput) else false
            "back" -> service.pressBack()
            "home" -> service.pressHome()
            else -> false
        }

        delay(350L)
        recordStep("$action ${targetLabel ?: textInput ?: ""}".trim(), completed = ok, verified = ok)
        return if (ok) "Action '$action' verified on screen." else "Could not perform '$action'."
    }

    suspend fun checkMessagesOnCurrentScreen(): String {
        val service = NovaAccessibilityService.instance
            ?: return "Accessibility permission on nahi hai, isliye screen nahi padh pa rahi."
        val pkg = NovaAccessibilityService.currentPackage.value
        // If inside Instagram home feed, try tapping Messages / Direct icon first
        if (pkg.contains("instagram", ignoreCase = true)) {
            val tapped = service.tapByLabel("Message") || service.tapByLabel("Messages") || service.tapByLabel("Direct")
            if (tapped) delay(1200L)
        }
        val nodes = service.readAccessibleScreen()
        if (service.isSensitiveScreen(pkg, nodes)) {
            return "Screen par password ya sensitive info hai, main nahi padhungi."
        }
        val labels = nodes.mapNotNull {
            it.text.ifBlank { it.contentDescription }.takeIf { s -> s.length in 2..60 }
        }.distinct().take(15)
        return if (labels.isEmpty()) {
            "Screen par abhi koi naya message dikhayi nahi de raha."
        } else {
            "Screen par yeh dikh raha hai: ${labels.joinToString(", ")}"
        }
    }

    fun readScreenSummary(): String {
        val service = NovaAccessibilityService.instance
            ?: return "AccessibilityService disabled."
        val nodes = service.readAccessibleScreen()
        val pkg = NovaAccessibilityService.currentPackage.value
        if (service.isSensitiveScreen(pkg, nodes)) {
            return "Sensitive screen redacted."
        }
        val labels = nodes.mapNotNull {
            it.text.ifBlank { it.contentDescription }.takeIf { s -> s.isNotBlank() }
        }.distinct().take(18)
        return "Active package: $pkg | Visible elements: ${labels.joinToString(", ")}"
    }

    fun queueConfirmation(confirmation: PendingConfirmation, onDecision: (Boolean) -> Unit) {
        _pendingConfirmation.value = confirmation
        confirmationDecision = onDecision
    }

    private fun recordStep(label: String, completed: Boolean, verified: Boolean, error: String? = null) {
        _activeSteps.value = (_activeSteps.value + TaskStepStatus(label, completed, verified, error)).takeLast(12)
    }
}
