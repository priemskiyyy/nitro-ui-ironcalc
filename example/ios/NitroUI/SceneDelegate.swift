import NitroUIRuntime
import UIKit

final class SceneDelegate: NitroUISceneDelegate {
  /// A workbook opened in this app from another one. iOS has already copied it into Documents/Inbox, where the IronCalc
  /// module looks once it hears of it, by a notification, so the app needn't import the module.
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    NotificationCenter.default.post(name: Notification.Name("IronCalcReceivedFiles"), object: nil)
  }
}
