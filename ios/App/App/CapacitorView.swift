import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GroundViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Shows the color of the launch screen until the page is drawn. Capacitor's own `backgroundColor` has no dark variant.
final class GroundViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        webView?.backgroundColor = UIColor(named: "Ground")
        webView?.scrollView.backgroundColor = UIColor(named: "Ground")
    }
}
