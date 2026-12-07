package com.chandan.novaai.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.graphics.Rect
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withTimeoutOrNull
import java.util.concurrent.atomic.AtomicBoolean

data class AccessibleUiNode(
    val text: String,
    val contentDescription: String,
    val className: String,
    val viewId: String,
    val bounds: Rect,
    val clickable: Boolean,
    val editable: Boolean,
    val isSensitiveRedacted: Boolean
)

class NovaAccessibilityService : AccessibilityService() {

    private val automationHalted = AtomicBoolean(false)

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        _isConnected.value = true
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString().orEmpty()
        if (pkg.isNotBlank()) {
            _currentPackage.value = pkg
        }
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED ||
            event.eventType == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
        ) {
            _lastUiChangeTimestamp.value = System.currentTimeMillis()
        }
    }

    override fun onInterrupt() {
        haltAutomation()
    }

    override fun onDestroy() {
        super.onDestroy()
        instance = null
        _isConnected.value = false
    }

    fun haltAutomation() {
        automationHalted.set(true)
    }

    fun resumeAutomation() {
        automationHalted.set(false)
    }

    fun isHalted(): Boolean = automationHalted.get()

    fun isSensitiveScreen(packageName: String, nodes: List<AccessibleUiNode>): Boolean {
        val sensitivePackages = listOf(
            "com.phonepe.app",
            "net.one97.paytm",
            "com.google.android.apps.nbu.paisa.user",
            "com.android.settings.password"
        )
        if (sensitivePackages.any { packageName.contains(it, ignoreCase = true) }) {
            return true
        }
        return nodes.any { it.isSensitiveRedacted }
    }

    fun readAccessibleScreen(): List<AccessibleUiNode> {
        val root = rootInActiveWindow ?: return emptyList()
        val result = mutableListOf<AccessibleUiNode>()
        traverseNode(root, result)
        return result
    }

    private fun traverseNode(node: AccessibilityNodeInfo?, out: MutableList<AccessibleUiNode>) {
        if (node == null) return
        val bounds = Rect()
        node.getBoundsInScreen(bounds)

        val rawText = node.text?.toString().orEmpty()
        val rawDesc = node.contentDescription?.toString().orEmpty()
        val isPassword = node.isPassword
        val looksLikeOtp = (rawText + " " + rawDesc).contains("otp", ignoreCase = true) ||
            (rawText + " " + rawDesc).contains("password", ignoreCase = true) ||
            (rawText + " " + rawDesc).contains("pin", ignoreCase = true)

        val redact = isPassword || looksLikeOtp
        if (rawText.isNotBlank() || rawDesc.isNotBlank() || node.isClickable || node.isEditable) {
            out.add(
                AccessibleUiNode(
                    text = if (redact) "[REDACTED_SECURITY_FIELD]" else rawText,
                    contentDescription = if (redact) "[REDACTED]" else rawDesc,
                    className = node.className?.toString().orEmpty(),
                    viewId = node.viewIdResourceName.orEmpty(),
                    bounds = bounds,
                    clickable = node.isClickable,
                    editable = node.isEditable,
                    isSensitiveRedacted = redact
                )
            )
        }

        for (i in 0 until node.childCount) {
            traverseNode(node.getChild(i), out)
        }
    }

    suspend fun tapAt(x: Float, y: Float): Boolean {
        if (automationHalted.get()) return false
        val path = Path().apply { moveTo(x, y) }
        val stroke = GestureDescription.StrokeDescription(path, 0L, 80L)
        return dispatchAndAwait(GestureDescription.Builder().addStroke(stroke).build())
    }

    suspend fun tapByLabel(label: String): Boolean {
        if (automationHalted.get()) return false
        val root = rootInActiveWindow ?: return false
        val matches = root.findAccessibilityNodeInfosByText(label)
        val clickable = matches.firstOrNull { it.isClickable } ?: matches.firstOrNull()
        if (clickable != null) {
            if (clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                return true
            }
            val rect = Rect()
            clickable.getBoundsInScreen(rect)
            return tapAt(rect.centerX().toFloat(), rect.centerY().toFloat())
        }
        return false
    }

    suspend fun swipe(startX: Float, startY: Float, endX: Float, endY: Float, durationMs: Long = 320L): Boolean {
        if (automationHalted.get()) return false
        val path = Path().apply {
            moveTo(startX, startY)
            lineTo(endX, endY)
        }
        val stroke = GestureDescription.StrokeDescription(path, 0L, durationMs)
        return dispatchAndAwait(GestureDescription.Builder().addStroke(stroke).build())
    }

    suspend fun scrollDown(): Boolean {
        val metrics = resources.displayMetrics
        val cx = metrics.widthPixels * 0.5f
        return swipe(cx, metrics.heightPixels * 0.72f, cx, metrics.heightPixels * 0.28f)
    }

    suspend fun scrollUp(): Boolean {
        val metrics = resources.displayMetrics
        val cx = metrics.widthPixels * 0.5f
        return swipe(cx, metrics.heightPixels * 0.28f, cx, metrics.heightPixels * 0.72f)
    }

    fun typeIntoFocusedOrFirstEditable(text: String): Boolean {
        if (automationHalted.get()) return false
        val root = rootInActiveWindow ?: return false
        val target = findEditableNode(root) ?: return false
        if (target.isPassword) return false // Security rule: never auto-fill password fields

        target.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun pressBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)
    fun pressHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)

    private fun findEditableNode(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        if (node == null) return null
        if (node.isEditable && !node.isPassword) return node
        for (i in 0 until node.childCount) {
            val found = findEditableNode(node.getChild(i))
            if (found != null) return found
        }
        return null
    }

    private suspend fun dispatchAndAwait(gesture: GestureDescription): Boolean {
        val deferred = CompletableDeferred<Boolean>()
        val dispatched = dispatchGesture(gesture, object : GestureResultCallback() {
            override fun onCompleted(gestureDescription: GestureDescription?) {
                deferred.complete(true)
            }

            override fun onCancelled(gestureDescription: GestureDescription?) {
                deferred.complete(false)
            }
        }, null)
        if (!dispatched) return false
        return withTimeoutOrNull(2500L) { deferred.await() } ?: false
    }

    companion object {
        @Volatile
        var instance: NovaAccessibilityService? = null
            private set

        private val _isConnected = MutableStateFlow(false)
        val isConnected: StateFlow<Boolean> = _isConnected

        private val _currentPackage = MutableStateFlow("")
        val currentPackage: StateFlow<String> = _currentPackage

        private val _lastUiChangeTimestamp = MutableStateFlow(0L)
        val lastUiChangeTimestamp: StateFlow<Long> = _lastUiChangeTimestamp
    }
}
