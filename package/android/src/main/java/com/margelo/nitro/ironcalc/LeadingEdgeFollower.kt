package com.margelo.nitro.ironcalc

import android.view.View
import androidx.recyclerview.widget.RecyclerView
import java.util.Collections
import java.util.WeakHashMap

/**
 * Follows one horizontally scrolling list, and moves the views pinned in it by as far as it has scrolled, so they stay
 * where they'd be with the list at its start. Views and lists are held weakly: a pinned view that's gone is let go,
 * and so is the follower of a list that's gone.
 */
internal class LeadingEdgeFollower private constructor(list: RecyclerView) : RecyclerView.OnScrollListener() {
  private val pinned = Collections.newSetFromMap(WeakHashMap<View, Boolean>())
  private var offset = offsetOf(list)

  fun pin(view: View) {
    pinned.add(view)
    view.translationX = offset
  }

  override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) {
    offset = offsetOf(recyclerView)
    for (view in pinned) {
      view.translationX = offset
    }
  }

  companion object {
    private val followers = WeakHashMap<RecyclerView, LeadingEdgeFollower>()

    /** The follower of `list`, made the first time a view is pinned in it. */
    fun of(list: RecyclerView): LeadingEdgeFollower =
      followers.getOrPut(list) { LeadingEdgeFollower(list).also(list::addOnScrollListener) }

    /**
     * How far `list` has scrolled past its start, from its one item, the sheet: RecyclerView only estimates its own
     * scroll offset. Scrolling back past the start takes the pinned views along, as it does the rest of the sheet.
     */
    private fun offsetOf(list: RecyclerView): Float {
      val sheet = list.getChildAt(0) ?: return 0f
      return maxOf(0, list.paddingLeft - sheet.left).toFloat()
    }
  }
}
