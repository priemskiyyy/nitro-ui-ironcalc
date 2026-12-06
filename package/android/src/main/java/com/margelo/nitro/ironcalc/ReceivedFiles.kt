package com.margelo.nitro.ironcalc

import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.core.content.IntentCompat
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget
import java.lang.ref.WeakReference
import kotlin.concurrent.thread

/**
 * The xlsx files other apps open in this one, with "Open with" or "Share", as the intents the activity is started or
 * brought back with. Each file is copied to the cache, and handed to the listener JavaScript set.
 */
internal object ReceivedFiles {
  private const val RECEIVED_FOLDER = "ironcalc-received"

  private val main = Handler(Looper.getMainLooper())
  private var listener: Callback<(path: String) -> Unit>? = null
  private var listenedTo = WeakReference<ComponentActivity>(null)

  fun listen(activity: ComponentActivity, listener: Callback<(path: String) -> Unit>) {
    this.listener = listener
    if (listenedTo.get() !== activity) {
      listenedTo = WeakReference(activity)
      activity.addOnNewIntentListener { intent -> deliver(activity, intent) }
    }
    // An intent that started the app came before JavaScript could listen.
    deliver(activity, activity.intent)
  }

  private fun deliver(activity: ComponentActivity, intent: Intent?) {
    val uri = intent?.let(::fileIn) ?: return
    // The activity keeps the intent it started with, which would open the file again with the next listener.
    intent.setAction(null).setData(null).removeExtra(Intent.EXTRA_STREAM)
    thread(name = "IronCalc received file") {
      val copy = runCatching { copyToCache(activity, uri, RECEIVED_FOLDER).path }
      main.post {
        copy
          .onSuccess { path -> listener?.callAndForget(path) }
          .onFailure { error -> Log.w("IronCalc", "A file another app opened couldn't be copied.", error) }
      }
    }
  }

  private fun fileIn(intent: Intent): Uri? {
    if (intent.action == Intent.ACTION_VIEW) {
      return intent.data
    }
    if (intent.action == Intent.ACTION_SEND) {
      return IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
    }
    return null
  }
}
