import SwiftUI
import Capacitor

/// `cap sync` only finds the native parts that come from packages. The game's own has to be handed over here.
final class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AgeCheckPlugin())
        bridge?.registerPluginInstance(BuzzPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GameViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
