internal import UIKit

/// Follows one horizontally scrolling list, and moves the views pinned in it by as far as it has scrolled, so they stay
/// where they'd be with the list at its start. Views and lists are held weakly: a pinned view that's gone is let go,
/// and so is the follower of a list that's gone.
final class LeadingEdgeFollower {
  private static let followers = NSMapTable<UIScrollView, LeadingEdgeFollower>.weakToStrongObjects()

  private let pinned = NSHashTable<UIView>.weakObjects()
  private var observation: NSKeyValueObservation?
  private var offset: CGFloat = 0

  /// The follower of `list`, made the first time a view is pinned in it.
  static func of(_ list: UIScrollView) -> LeadingEdgeFollower {
    if let follower = followers.object(forKey: list) {
      return follower
    }
    let follower = LeadingEdgeFollower(list)
    followers.setObject(follower, forKey: list)
    return follower
  }

  private init(_ list: UIScrollView) {
    observation = list.observe(\.contentOffset, options: [.initial, .new]) { [weak self] list, _ in
      self?.follow(list)
    }
  }

  func pin(_ view: UIView) {
    pinned.add(view)
    place(view)
  }

  private func follow(_ list: UIScrollView) {
    // Bouncing past the start takes the pinned views along, as it does the rest of the sheet.
    offset = max(0, list.contentOffset.x + list.adjustedContentInset.left)
    for view in pinned.allObjects {
      place(view)
    }
  }

  private func place(_ view: UIView) {
    // NitroUI lays views out by their centre and bounds, which a translation leaves alone.
    view.layer.transform = CATransform3DMakeTranslation(offset, 0, 0)
  }
}
