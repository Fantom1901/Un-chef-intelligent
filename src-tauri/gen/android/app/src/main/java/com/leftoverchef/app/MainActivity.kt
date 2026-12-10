package com.leftoverchef.app

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat
import java.lang.ref.WeakReference

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Edge-to-edge: контент рисуется под статус-баром и панелью навигации.
    // На API 24–34 (где это не делает сама система) отключаем вписывание
    // системных панелей в контент; на API 35+ вызов становится no-op.
    WindowCompat.setDecorFitsSystemWindows(window, false)
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    activityRef = WeakReference(this)
    pendingLightTheme?.let { applyLightStatusBar(this, it) }
    pendingLightTheme = null
  }

  override fun onDestroy() {
    if (activityRef?.get() === this) {
      activityRef = null
    }
    super.onDestroy()
  }

  companion object {
    /** Ссылка на текущую Activity — JNI-вызов идёт из нативного потока. */
    private var activityRef: WeakReference<MainActivity>? = null

    /**
     * Тема, запрошенная фронтендом ДО создания активити: кэшируем и
     * применяем сразу после регистрации активити в [onCreate].
     */
    private var pendingLightTheme: Boolean? = null

    /**
     * Точка входа для Rust-команды `set_system_theme` (см.
     * `src-tauri/src/commands/system_ui.rs`). Дёргается по JNI из нативного
     * потока: `MainActivity.setSystemTheme(Z)V`.
     *
     * @param light true — светлая тема (тёмные иконки), false — тёмная (светлые иконки).
     */
    @JvmStatic
    fun setSystemTheme(light: Boolean) {
      val activity = activityRef?.get()
      if (activity == null) {
        pendingLightTheme = light
        return
      }
      activity.runOnUiThread { applyLightStatusBar(activity, light) }
    }

    private fun applyLightStatusBar(activity: Activity, light: Boolean) {
      val controller = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
      // Светлый фон → тёмные иконки: "light bars".
      controller.isAppearanceLightStatusBars = light
      controller.isAppearanceLightNavigationBars = light

      // Android < 11: у WindowInsetsControllerCompat нет «тёмных»
      // навигационных иконок, поэтому опускаемся до legacy-флагов.
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
        @Suppress("DEPRECATION")
        val flags = activity.window.decorView.systemUiVisibility
        @Suppress("DEPRECATION")
        val next = if (light) {
          flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        } else {
          flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
        }
        @Suppress("DEPRECATION")
        activity.window.decorView.systemUiVisibility = next
      }
    }
  }
}
