import Capacitor
import DeclaredAgeRange
import UIKit

/// Texas, and California from January 1, 2027, want an app to ask the phone for the player's age range when it opens.
/// Apple says where that applies and gives a range, never a birthday. The game only uses it to pick the rules for ads
/// (src/platform/age-check.ts). It is never saved.
@objc(AgeCheckPlugin)
final class AgeCheckPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AgeCheckPlugin"
    let jsName = "AgeCheck"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ask", returnType: CAPPluginReturnPromise)
    ]

    @objc func ask(_ call: CAPPluginCall) {
        guard #available(iOS 26.2, *), let screen = bridge?.viewController else {
            call.resolve(["group": "unknown"])
            return
        }
        Task { @MainActor in
            let group = await Self.group(over: screen)
            // The tracking question comes next, and iOS drops it while Apple's age sheet is still closing.
            while UIApplication.shared.applicationState != .active {
                try? await Task.sleep(nanoseconds: 200_000_000)
            }
            call.resolve(["group": group])
        }
    }

    /// "unknown": no such law here. When Apple can't tell, for example without an Apple account or a network, or when the
    /// law applies and no answer comes, the player counts as under 18: no tracking, no personalized ads.
    @available(iOS 26.2, *)
    @MainActor
    private static func group(over screen: UIViewController) async -> String {
        guard let lawApplies = try? await AgeRangeService.shared.isEligibleForAgeFeatures else { return "teen" }
        guard lawApplies else { return "unknown" }
        guard let answer = try? await AgeRangeService.shared.requestAgeRange(ageGates: 13, 18, in: screen),
            case .sharing(let range) = answer
        else { return "teen" }
        // No lower end means younger than the lowest gate.
        let atLeast = range.lowerBound ?? 0
        if atLeast >= 18 { return "adult" }
        return atLeast >= 13 ? "teen" : "child"
    }
}
