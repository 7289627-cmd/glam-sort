import Capacitor
import UIKit

/// A light touch in the hand at every match and a stronger one for a cleared stage (src/platform/buzz.ts).
/// iOS stays still by itself where the player switched System Haptics off, and on an iPad.
@objc(BuzzPlugin)
final class BuzzPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "BuzzPlugin"
    let jsName = "Buzz"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "buzz", returnType: CAPPluginReturnPromise)
    ]

    @objc func buzz(_ call: CAPPluginCall) {
        let win = call.getString("feel") == "win"
        DispatchQueue.main.async {
            if win {
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            } else {
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            call.resolve()
        }
    }
}
