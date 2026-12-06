package com.margelo.nitro.ironcalc

import android.content.ClipData
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import androidx.core.content.FileProvider
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridTextInputSpec
import com.margelo.nitro.renderer.HybridViewSpec
import com.margelo.nitro.renderer.NativeView
import java.io.File
import java.util.TimeZone

/** The MIME type of an xlsx file. */
internal const val XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

/** Workbooks, and what an app needs to open and share them. NitroUI calls it on the main thread, where views live. */
class HybridIronCalc : HybridIronCalcSpec() {
  companion object : HybridIronCalcSpec.Companion {
    private const val BUNDLED_FOLDER = "ironcalc-bundled"

    /** What a keyboard would do to a formula as it's typed. */
    private const val CHANGES_TO_TYPING =
      InputType.TYPE_TEXT_FLAG_AUTO_CORRECT or
        InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or
        InputType.TYPE_TEXT_FLAG_CAP_WORDS or
        InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS

    private val main = Handler(Looper.getMainLooper())

    override fun openWorkbook(path: String): Promise<OpenedWorkbook> {
      checkMainThread()
      val timezone = TimeZone.getDefault().id
      val thread = workbookThread()
      val promise = Promise<OpenedWorkbook>()
      thread.execute {
        val opened = runCatching {
          check(File(path).isFile) { "There's no file at $path to open." }
          val xlsx = File(path).readBytes()
          val (engine, milliseconds) = measure { IronCalcEngine(xlsx, timezone) }
          Triple(engine, engine.state(milliseconds), xlsx.size)
        }
        main.post {
          promise.settle(
            opened.map { (engine, state, byteCount) ->
              OpenedWorkbook(HybridWorkbook(engine, thread, byteCount), state, byteCount.toDouble())
            }
          )
        }
      }
      return promise
    }

    override fun pickWorkbook(): Promise<String?> {
      checkMainThread()
      return DocumentPicker.show(AndroidHost.activity)
    }

    override fun bundledFile(path: String): String {
      checkMainThread()
      val context = AndroidHost.context
      // Assets live inside the APK, so each is copied out once a launch, which also picks up a newer one an update
      // brought.
      val copy = File(File(context.cacheDir, BUNDLED_FOLDER).apply { mkdirs() }, File(path).name)
      context.assets.open(path).use { asset -> copy.outputStream().use(asset::copyTo) }
      return copy.path
    }

    override fun onReceivedFile(listener: Callback<(path: String) -> Unit>) {
      checkMainThread()
      ReceivedFiles.listen(AndroidHost.activity, listener)
    }

    override fun setUpFormulaInput(input: HybridTextInputSpec) {
      checkMainThread()
      val field = (input as NativeView).nativeState.view
      require(input.multiline && field is EditText) { "Only a multiline TextInput can be set up for typing formulas." }
      field.inputType = (field.inputType or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS) and CHANGES_TO_TYPING.inv()
    }

    override fun share(path: String): Promise<Unit> {
      checkMainThread()
      val file = File(path)
      require(file.isFile) { "There's no file at $path to share." }
      val activity = AndroidHost.activity
      // Another app reads the file through the app's FileProvider, which shares only the folder exports go to.
      val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.ironcalc", file)
      val intent =
        Intent(Intent.ACTION_SEND)
          .setType(XLSX_TYPE)
          .putExtra(Intent.EXTRA_STREAM, uri)
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      // The chooser shows a preview of the file only when the clip data has it too.
      intent.clipData = ClipData.newRawUri(file.name, uri)
      activity.startActivity(Intent.createChooser(intent, null))
      return Promise.resolved(Unit)
    }

    override fun pinToLeadingEdge(view: HybridViewSpec) {
      checkMainThread()
      val pinned = (view as NativeView).nativeState.view
      // A list binds a row before it adds the row's view to itself, so the list is looked for once it has.
      pinned.post {
        val list = horizontalList(above = pinned) ?: return@post
        LeadingEdgeFollower.of(list).pin(pinned)
      }
    }

    /** The nearest list above `view` that scrolls sideways, as NitroUI's horizontal `List` does. */
    private fun horizontalList(above: View): RecyclerView? {
      val parent = above.parent as? ViewGroup ?: return null
      if (parent is RecyclerView && parent.layoutManager?.canScrollHorizontally() == true) {
        return parent
      }
      return horizontalList(above = parent)
    }
  }
}
