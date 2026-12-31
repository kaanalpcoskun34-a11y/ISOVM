package com.bloom.assistant.control

import android.accessibilityservice.AccessibilityService
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Ekran kontrolü. Kullanıcı bunu Ayarlar > Erişilebilirlik altında kendisi açmalıdır.
 * Diğer araçlar [instance] üzerinden bu servise erişir; servis kapalıysa null'dır.
 */
class BloomAccessibilityService : AccessibilityService() {

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Olayları izlemiyoruz; ekran içeriği istek anında okunur.
    }

    override fun onInterrupt() {}

    override fun onUnbind(intent: android.content.Intent?): Boolean {
        instance = null
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    /** Ekranda görünen metinler ve düğme adları. */
    fun visibleTexts(limit: Int = 200): List<String> {
        val root = rootInActiveWindow ?: return emptyList()
        val out = LinkedHashSet<String>()

        fun walk(node: AccessibilityNodeInfo?) {
            if (node == null || out.size >= limit) return
            val label = listOf(node.text, node.contentDescription)
                .firstOrNull { !it.isNullOrBlank() }
                ?.toString()
                ?.trim()
            if (label != null) {
                out += if (node.isClickable) "[düğme] $label" else label
            }
            for (i in 0 until node.childCount) walk(node.getChild(i))
        }

        walk(root)
        return out.toList()
    }

    /** Verilen metne sahip öğeye (ya da tıklanabilir atasına) dokunur. */
    fun clickByText(text: String): Boolean {
        val root = rootInActiveWindow ?: return false
        for (node in root.findAccessibilityNodeInfosByText(text.trim())) {
            var current: AccessibilityNodeInfo? = node
            while (current != null) {
                if (current.isClickable) return current.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                current = current.parent
            }
        }
        return false
    }

    /** Odaktaki metin alanının sonuna metin ekler. */
    fun typeIntoFocused(text: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val field = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return false
        val merged = field.text?.toString().orEmpty() + text
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, merged)
        }
        return field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    /** İlk kaydırılabilir öğeyi ileri ya da geri kaydırır. */
    fun scroll(forward: Boolean): Boolean {
        val root = rootInActiveWindow ?: return false
        val target = findScrollable(root) ?: return false
        val action = if (forward) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
        else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
        return target.performAction(action)
    }

    fun globalAction(action: Int): Boolean = performGlobalAction(action)

    private fun findScrollable(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        if (node == null) return null
        if (node.isScrollable) return node
        for (i in 0 until node.childCount) {
            findScrollable(node.getChild(i))?.let { return it }
        }
        return null
    }

    companion object {
        @Volatile
        var instance: BloomAccessibilityService? = null
            private set
    }
}
