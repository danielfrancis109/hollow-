import AppTrackingTransparency
import Capacitor
@preconcurrency import GoogleMobileAds
import UIKit

/// Interstitial shown after the player dies.
///
/// Debug runs use Google's test interstitial so a local build never counts as
/// invalid traffic. Release (the App Store archive) uses the Hollow Run unit.
/// The ad unit's 1-impression-per-3-minutes cap is configured in AdMob; a cap,
/// a no-fill, or a load error resolves as "not shown" and the game continues.
enum HollowAdUnit {
    #if DEBUG
    static let interstitial = "ca-app-pub-3940256099942544/4411468910"
    #else
    static let interstitial = "ca-app-pub-3257271742977443/1144243974"
    #endif
}

@MainActor
final class HollowAds: NSObject, FullScreenContentDelegate {
    static let shared = HollowAds()

    /// Google expires a loaded interstitial after about an hour.
    private static let maxAge: TimeInterval = 50 * 60
    private static let retryDelay: TimeInterval = 90

    private var booted = false
    private var sdkReady = false
    private var loading = false
    private var retryPending = false
    private var ready: InterstitialAd?
    private var showing: InterstitialAd?
    private var loadedAt: Date?

    /// Called once the app is active. Safe from AppDelegate / SceneDelegate.
    /// Asks for tracking permission, then starts the SDK and preloads.
    /// Gameplay is not waiting on this.
    nonisolated static func startIfNeeded() {
        Task { @MainActor in
            await HollowAds.shared.bootIfNeeded()
        }
    }

    func show(completion: @escaping (Bool) -> Void) {
        Task {
            let shown = self.presentIfReady()
            completion(shown)
        }
    }

    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        Task { @MainActor in
            self.showing = nil
            self.preload()
        }
    }

    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        #if DEBUG
        print("HollowAds present failed: \(error.localizedDescription)")
        #endif
        Task { @MainActor in
            self.showing = nil
            self.preload()
        }
    }

    private func bootIfNeeded() async {
        guard !booted else { return }
        booted = true
        await requestTracking()
        MobileAds.shared.start { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                self.sdkReady = true
                self.preload()
            }
        }
    }

    /// The prompt only appears while the app is active. A short pause on the
    /// first launch avoids iOS returning `.notDetermined` without showing it.
    private func requestTracking() async {
        if ATTrackingManager.trackingAuthorizationStatus == .notDetermined {
            try? await Task.sleep(nanoseconds: 1_000_000_000)
        }
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            ATTrackingManager.requestTrackingAuthorization { _ in
                cont.resume()
            }
        }
    }

    private func presentIfReady() -> Bool {
        guard sdkReady, showing == nil else {
            preload()
            return false
        }
        if let loadedAt, Date().timeIntervalSince(loadedAt) > Self.maxAge {
            ready = nil
        }
        guard let ad = ready, let root = topViewController() else {
            preload()
            return false
        }
        do {
            _ = try ad.canPresent(from: root)
        } catch {
            #if DEBUG
            print("HollowAds not presentable: \(error.localizedDescription)")
            #endif
            ready = nil
            preload()
            return false
        }
        ready = nil
        loadedAt = nil
        showing = ad
        ad.present(from: root)
        return true
    }

    private func preload() {
        guard sdkReady, !loading, showing == nil, ready == nil else { return }
        loading = true
        let unit = HollowAdUnit.interstitial
        Task {
            do {
                let ad = try await InterstitialAd.load(with: unit, request: Request())
                ad.fullScreenContentDelegate = self
                self.loading = false
                self.ready = ad
                self.loadedAt = Date()
                self.scheduleExpiry()
            } catch {
                self.loading = false
                self.scheduleRetry()
                #if DEBUG
                print("HollowAds load failed: \(error.localizedDescription)")
                #endif
            }
        }
    }

    private func scheduleExpiry() {
        Task {
            try? await Task.sleep(nanoseconds: UInt64(Self.maxAge * 1_000_000_000))
            guard self.ready != nil, self.showing == nil else { return }
            self.ready = nil
            self.loadedAt = nil
            self.preload()
        }
    }

    private func scheduleRetry() {
        guard !retryPending else { return }
        retryPending = true
        Task {
            try? await Task.sleep(nanoseconds: UInt64(Self.retryDelay * 1_000_000_000))
            self.retryPending = false
            self.preload()
        }
    }

    private func topViewController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
        let window = scene?.windows.first { $0.isKeyWindow } ?? scene?.windows.first
        var top = window?.rootViewController
        while let presented = top?.presentedViewController, !presented.isBeingDismissed {
            top = presented
        }
        return top
    }
}

@objc(HollowAdsPlugin)
public class HollowAdsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HollowAdsPlugin"
    public let jsName = "HollowAds"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "showInterstitial", returnType: CAPPluginReturnPromise),
    ]

    @objc func showInterstitial(_ call: CAPPluginCall) {
        Task { @MainActor in
            HollowAds.shared.show { shown in
                call.resolve(["shown": shown])
            }
        }
    }
}

/// Registers the ads plugin on the Capacitor bridge that hosts the game.
class HollowBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(HollowAdsPlugin())
    }
}
