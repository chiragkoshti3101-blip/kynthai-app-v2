import UIKit
import Capacitor

/// SceneDelegate for the Kynthai iOS shell.
///
/// The WebView background colour is the single most visible cause of a flash on
/// iOS: WKWebView paints its own background beneath the web content, and if that
/// colour is wrong the user sees a full-screen blink at launch and again on every
/// page load. It therefore has to follow the system appearance rather than one
/// fixed brand colour, and has to be re-applied when the appearance changes.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    /// Kynthai palette. Keep in sync with `src/app/layout.tsx`, which paints the
    /// same two colours in the anti-FOUC style block.
    private static let lightBackground = UIColor(red: 0.976, green: 0.992, blue: 0.984, alpha: 1.0) // #f9fdfb
    private static let darkBackground = UIColor(red: 0.027, green: 0.059, blue: 0.047, alpha: 1.0) // #070f0c

    /// True when the interface is currently dark.
    ///
    /// Reads the window's own trait collection rather than the global
    /// `UITraitCollection.current`, which on iOS 13+ reflects the last view drawn
    /// anywhere in the app rather than the scene being launched and was reporting
    /// the wrong appearance at cold start.
    private var isCurrentlyDark: Bool {
        window?.traitCollection.userInterfaceStyle == .dark
    }

    /// Paint the WebView and its scroll view with the correct opaque background.
    ///
    /// `isOpaque` must stay true. A non-opaque WebView composites its background
    /// over whatever is behind it, which renders as white during a load and is
    /// exactly the flash this is guarding against — the fix is the right colour,
    /// not transparency.
    private func applyWebViewBackground(_ webView: WKWebView?) {
        guard let webView = webView else { return }
        let background = isCurrentlyDark
            ? SceneDelegate.darkBackground
            : SceneDelegate.lightBackground
        webView.backgroundColor = background
        // The scroll view is visible when the user over-scrolls past the end of
        // the content, so it needs the same colour or the bounce area blinks.
        webView.scrollView.backgroundColor = background
        webView.isOpaque = true
    }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        let bridge = CAPBridgeViewController()
        applyWebViewBackground(bridge.webView)
        // Follow the system appearance. Capacitor's default would otherwise pin
        // the WebView to the appearance captured at launch, so a mid-session
        // light/dark switch left a stale background behind the web content.
        bridge.webView?.overrideUserInterfaceStyle = .unspecified
        window?.rootViewController = bridge
        window?.makeKeyAndVisible()

        // Re-apply when the app returns to the foreground. This covers a system
        // appearance change made while the app was backgrounded, which does not
        // deliver a trait-collection callback to a scene that is not displayed.
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAppDidBecomeActive),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    @objc private func handleAppDidBecomeActive() {
        applyWebViewBackground((window?.rootViewController as? CAPBridgeViewController)?.webView)
    }

    /// iOS calls this when the scene's configuration changes while it is on
    /// screen, which is how a Control Centre dark-mode toggle reaches us.
    func windowScene(_ windowScene: UIWindowScene, didUpdate previousConfiguration: UIScene.Configuration) {
        super.windowScene?(windowScene, didUpdate: previousConfiguration)
        applyWebViewBackground((window?.rootViewController as? CAPBridgeViewController)?.webView)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }
}
