package com.margelo.nitro.ironcalc

import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import com.margelo.nitro.core.Promise
import kotlin.concurrent.thread

/** The system's document picker for xlsx files, which copies the file picked to the cache. */
internal object DocumentPicker {
  private val main = Handler(Looper.getMainLooper())
  private var shownCount = 0

  /**
   * Shows the picker above `activity`, and resolves with the path of the copy, or with null when it's cancelled.
   *
   * The result goes to the activity that showed the picker, so one recreated while the picker is up never settles the
   * promise. The demo's portrait-only activity isn't recreated; an app that rotates needs a lifecycle-bound launcher.
   */
  fun show(activity: ComponentActivity): Promise<String?> {
    val promise = Promise<String?>()
    shownCount += 1
    lateinit var launcher: ActivityResultLauncher<Array<String>>
    launcher =
      activity.activityResultRegistry.register("ironcalc-picker-$shownCount", ActivityResultContracts.OpenDocument()) {
        uri ->
        launcher.unregister()
        if (uri == null) {
          promise.resolve(null)
          return@register
        }
        thread(name = "IronCalc picker") {
          val copy = runCatching { copyToCache(activity, uri, PICKED_FOLDER).path }
          main.post { promise.settle(copy) }
        }
      }
    launcher.launch(arrayOf(XLSX_TYPE))
    return promise
  }

  private const val PICKED_FOLDER = "ironcalc-picked"
}
