internal import NitroModules
internal import UIKit
internal import UniformTypeIdentifiers

/// The system's document picker for xlsx files, which settles its promise with the path of a copy of the file picked,
/// or with nil when it's cancelled. It keeps itself alive while it's up, since the picker holds its delegate weakly.
final class DocumentPicker: NSObject, UIDocumentPickerDelegate {
  private static var shown: DocumentPicker?

  private let promise: Promise_swift__Optional_swift__String_

  private init(promise: Promise_swift__Optional_swift__String_) {
    self.promise = promise
  }

  static func show(above presenter: UIViewController) -> Promise_swift__Optional_swift__String_ {
    let promise = Promise_swift__Optional_swift__String_.pending()
    let delegate = DocumentPicker(promise: promise)
    // The system shows one picker at a time, so one still up when another is asked for counts as cancelled.
    shown?.promise.resolve(result: nil)
    shown = delegate
    let xlsx = UTType("org.openxmlformats.spreadsheetml.sheet") ?? .spreadsheet
    // A copy needs no security-scoped access, and stays readable once the picker is gone.
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: [xlsx], asCopy: true)
    picker.delegate = delegate
    presenter.present(picker, animated: true)
    return promise
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    finish(with: urls.first?.path)
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    finish(with: nil)
  }

  private func finish(with path: String?) {
    promise.resolve(result: path)
    if Self.shown === self {
      Self.shown = nil
    }
  }
}
