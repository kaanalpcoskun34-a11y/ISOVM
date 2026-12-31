package com.bloom.assistant

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Ayarlar. API anahtarları şifreli depoda tutulur, diğer ayarlar sıradan tercih dosyasında.
 */
class Settings(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences("bloom_settings", Context.MODE_PRIVATE)

    private val secure: SharedPreferences = EncryptedSharedPreferences.create(
        context,
        "bloom_secure",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    /** Claude API anahtarı (zorunlu). */
    var anthropicKey: String
        get() = secure.getString(KEY_ANTHROPIC, "").orEmpty()
        set(value) = secure.edit().putString(KEY_ANTHROPIC, value.trim()).apply()

    /** Brave Search API anahtarı (opsiyonel, web araması için). */
    var braveKey: String
        get() = secure.getString(KEY_BRAVE, "").orEmpty()
        set(value) = secure.edit().putString(KEY_BRAVE, value.trim()).apply()

    /** Kullanılacak Claude modeli. */
    var model: String
        get() = prefs.getString(KEY_MODEL, DEFAULT_MODEL).orEmpty().ifBlank { DEFAULT_MODEL }
        set(value) = prefs.edit().putString(KEY_MODEL, value.trim()).apply()

    /** Bloom'un hitap edeceği isim (opsiyonel). */
    var userName: String
        get() = prefs.getString(KEY_NAME, "").orEmpty()
        set(value) = prefs.edit().putString(KEY_NAME, value.trim()).apply()

    /** Uygulama uzun süre sonra açılınca Bloom kendiliğinden hal hatır sorsun mu. */
    var checkInEnabled: Boolean
        get() = prefs.getBoolean(KEY_CHECKIN, true)
        set(value) = prefs.edit().putBoolean(KEY_CHECKIN, value).apply()

    companion object {
        const val DEFAULT_MODEL = "claude-opus-5-6"
        private const val KEY_ANTHROPIC = "anthropic_key"
        private const val KEY_BRAVE = "brave_key"
        private const val KEY_MODEL = "model"
        private const val KEY_NAME = "user_name"
        private const val KEY_CHECKIN = "checkin_enabled"
    }
}
