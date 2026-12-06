internal import Foundation
internal import NitroModules

/// The xlsx files other apps open in this one. iOS copies each into Documents/Inbox before it tells the app's scene
/// delegate, which posts `notification` without needing to import this module. Each file is moved out of the inbox, so
/// it isn't handed over again with the next, and handed to the listener JavaScript set.
enum ReceivedFiles {
  /// What the app's scene delegate posts when it's given files, as the README shows.
  static let notification = Notification.Name("IronCalcReceivedFiles")

  private static var listener: (any Callback<String, Void>)?
  private static var observer: (any NSObjectProtocol)?

  static func listen(_ listener: any Callback<String, Void>) {
    Self.listener = listener
    if observer == nil {
      observer = NotificationCenter.default.addObserver(forName: notification, object: nil, queue: .main) { _ in
        deliver()
      }
    }
    // A file that opened the app came before JavaScript could listen.
    deliver()
  }

  private static func deliver() {
    guard let listener else {
      return
    }
    let files = FileManager.default
    let inbox = files.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("Inbox")
    let received = files.temporaryDirectory.appendingPathComponent("ironcalc-received", isDirectory: true)
    let waiting = (try? files.contentsOfDirectory(at: inbox, includingPropertiesForKeys: nil)) ?? []
    for file in waiting {
      let destination = received.appendingPathComponent(file.lastPathComponent)
      do {
        try files.createDirectory(at: received, withIntermediateDirectories: true)
        try? files.removeItem(at: destination)
        try files.moveItem(at: file, to: destination)
        listener.callAndForget(destination.path)
      } catch {
        // A file that can't be moved stays in the inbox, and is tried again with the next one.
      }
    }
  }
}
