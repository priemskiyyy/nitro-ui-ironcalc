package com.margelo.nitro.ironcalc

import java.util.concurrent.ExecutorService
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

/** How long a workbook's thread waits for another call before it ends. */
private const val IDLE_SECONDS = 30L

/**
 * A thread for one workbook, which runs its calls one at a time, in the order they come. It ends once it's idle, so a
 * workbook JavaScript lets go of leaves no thread behind, and starts again with the next call.
 */
internal fun workbookThread(): ExecutorService =
  ThreadPoolExecutor(1, 1, IDLE_SECONDS, TimeUnit.SECONDS, LinkedBlockingQueue()) { job -> Thread(job, "IronCalc") }
    .apply { allowCoreThreadTimeOut(true) }
