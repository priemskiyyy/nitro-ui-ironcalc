internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

/// Workbooks, and what an app needs to open and share them. NitroUI calls it on the main thread, where UIKit lives.
final class HybridIronCalc: HybridIronCalcSpec {
  static func openWorkbook(path: String) throws -> any Promise<OpenedWorkbook> {
    dispatchPrecondition(condition: .onQueue(.main))
    let file = URL(fileURLWithPath: path)
    let timezone = TimeZone.current.identifier
    let queue = DispatchQueue(label: "IronCalc", qos: .userInitiated)
    let promise = Promise___IronCalc__OpenedWorkbook.pending()
    queue.async {
      let opened = Result { () throws -> (IronCalcEngine, WorkbookState, Int) in
        guard FileManager.default.fileExists(atPath: file.path) else {
          throw RuntimeError("There's no file at \(path) to open.")
        }
        let xlsx = try Data(contentsOf: file)
        let (engine, milliseconds) = try measure { try IronCalcEngine(xlsx: xlsx, timezone: timezone) }
        return (engine, engine.state(milliseconds: milliseconds), xlsx.count)
      }
      DispatchQueue.main.async {
        promise.settle(
          with: opened.flatMap { engine, state, byteCount in
            Result {
              OpenedWorkbook(
                workbook: try HybridWorkbook(engine: engine, queue: queue, fileByteCount: byteCount),
                state: state,
                byteCount: Double(byteCount)
              )
            }
          }
        )
      }
    }
    return promise
  }

  static func pickWorkbook() throws -> any Promise<String?> {
    dispatchPrecondition(condition: .onQueue(.main))
    return DocumentPicker.show(above: try presenter())
  }

  static func bundledFile(path: String) throws -> String {
    guard let file = Bundle.main.resourceURL?.appendingPathComponent(path), FileManager.default.fileExists(atPath: file.path)
    else {
      throw RuntimeError("The app has no file at \(path) in its bundle.")
    }
    return file.path
  }

  static func onReceivedFile(listener: any Callback<String, Void>) throws {
    dispatchPrecondition(condition: .onQueue(.main))
    ReceivedFiles.listen(listener)
  }

  static func setUpFormulaInput(input: any HybridTextInputSpec) throws {
    dispatchPrecondition(condition: .onQueue(.main))
    guard input.multiline, let field = input.view as? UITextView else {
      throw RuntimeError("Only a multiline TextInput can be set up for typing formulas.")
    }
    field.autocorrectionType = .no
    field.spellCheckingType = .no
    field.autocapitalizationType = .none
    field.smartQuotesType = .no
    field.smartDashesType = .no
    field.smartInsertDeleteType = .no
    if #available(iOS 17, *) {
      field.inlinePredictionType = .no
    }
    field.returnKeyType = .done
  }

  static func share(path: String) throws -> any Promise<Void> {
    dispatchPrecondition(condition: .onQueue(.main))
    guard FileManager.default.fileExists(atPath: path) else {
      throw RuntimeError("There's no file at \(path) to share.")
    }
    let presenter = try presenter()
    let sheet = UIActivityViewController(activityItems: [URL(fileURLWithPath: path)], applicationActivities: nil)
    // An iPad shows the sheet as a popover, which needs somewhere to point.
    sheet.popoverPresentationController?.sourceView = presenter.view
    sheet.popoverPresentationController?.sourceRect = CGRect(
      x: presenter.view.bounds.midX,
      y: presenter.view.bounds.maxY,
      width: 0,
      height: 0
    )
    let promise = Promise_void.pending()
    presenter.present(sheet, animated: true) { promise.resolve() }
    return promise
  }

  static func pinToLeadingEdge(view: any HybridViewSpec) throws {
    dispatchPrecondition(condition: .onQueue(.main))
    let pinned: UIView = view.view
    // A list binds a row before UIKit puts the row's cell in the list, so the list is looked for once it's there.
    DispatchQueue.main.async {
      guard let list = horizontalList(above: pinned) else {
        return
      }
      LeadingEdgeFollower.of(list).pin(pinned)
    }
  }

  /// The view controller presented last above the window's root, which sheets and pickers are presented from.
  private static func presenter() throws -> UIViewController {
    guard let root = try keyWindow().rootViewController else {
      throw RuntimeError("The app's window shows nothing to present from.")
    }
    return topmost(above: root)
  }

  private static func topmost(above controller: UIViewController) -> UIViewController {
    guard let presented = controller.presentedViewController else {
      return controller
    }
    return topmost(above: presented)
  }

  /// The nearest list above `view` that scrolls sideways: NitroUI's horizontal `List` is a collection view with a
  /// horizontal flow layout.
  private static func horizontalList(above view: UIView) -> UICollectionView? {
    guard let parent = view.superview else {
      return nil
    }
    if let list = parent as? UICollectionView,
      (list.collectionViewLayout as? UICollectionViewFlowLayout)?.scrollDirection == .horizontal
    {
      return list
    }
    return horizontalList(above: parent)
  }
}
