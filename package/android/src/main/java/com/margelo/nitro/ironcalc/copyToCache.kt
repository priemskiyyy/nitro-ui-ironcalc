package com.margelo.nitro.ironcalc

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File

/** The folder of the cache that exported workbooks go to, which the app's FileProvider shares. */
internal const val SHARED_FOLDER = "ironcalc"

/**
 * Copies what `uri` points to, such as a file another app opened in this one, to `folder` in the cache, under the name
 * its provider gives it, and returns the copy. A cloud provider may download the file first, so it's called off the
 * main thread.
 */
internal fun copyToCache(context: Context, uri: Uri, folder: String): File {
  val directory = File(context.cacheDir, folder).apply { mkdirs() }
  // A provider's name could say "../", so only its last part is kept.
  val name = File(displayName(context, uri) ?: "Workbook.xlsx").name
  val copy = File(directory, name)
  val input = checkNotNull(context.contentResolver.openInputStream(uri)) { "The file at $uri can't be read." }
  input.use { stream -> copy.outputStream().use(stream::copyTo) }
  return copy
}

private fun displayName(context: Context, uri: Uri): String? =
  context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
    if (cursor.moveToFirst()) cursor.getString(0) else null
  }
