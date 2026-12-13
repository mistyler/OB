import UIKit
import UniformTypeIdentifiers

final class ShareViewController: UIViewController {
    private let status = UILabel()
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.965, green: 0.961, blue: 0.941, alpha: 1)
        status.text = "正在接住这段聊天…"; status.textAlignment = .center; status.numberOfLines = 0
        status.frame = view.bounds.insetBy(dx: 24, dy: 90); status.autoresizingMask = [.flexibleWidth, .flexibleHeight]; view.addSubview(status)
        Task { await receive() }
    }
    private func receive() async {
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.observerroom.shared") else { finish("请先配置主 App 与扩展的 App Group。", success: false); return }
        let folder = base.appendingPathComponent("Inbox")
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
            var excluded = URLResourceValues(); excluded.isExcludedFromBackup = true; var mutable = folder; try mutable.setResourceValues(excluded)
            let prior = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.creationDateKey])
            for url in prior { if (try? url.resourceValues(forKeys: [.creationDateKey]).creationDate)?.timeIntervalSinceNow ?? -300_000 < -259_200 { try? FileManager.default.removeItem(at: url) } }
            let attachments = (extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap { $0.attachments ?? [] }
            guard !attachments.isEmpty && attachments.count <= 20 else { throw ShareError.message("一次最多分享 20 个附件。") }
            var saved = 0
            let batch = Int(Date().timeIntervalSince1970 * 1000)
            for (index, provider) in attachments.enumerated() {
                let fileName = "\(batch)-\(String(format: "%02d", index))-\(UUID().uuidString)"
                if provider.hasItemConformingToTypeIdentifier(UTType.zip.identifier) {
                    let data = try await loadData(provider, type: UTType.zip.identifier); try save(data, to: folder.appendingPathComponent(fileName + ".zip")); saved += 1
                } else if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                    let data = try await loadData(provider, type: UTType.image.identifier); try save(data, to: folder.appendingPathComponent(fileName + ".image")); saved += 1
                } else if provider.hasItemConformingToTypeIdentifier(UTType.text.identifier) {
                    let data = try await loadData(provider, type: UTType.text.identifier); try save(data, to: folder.appendingPathComponent(fileName + ".txt")); saved += 1
                }
            }
            guard saved > 0 else { throw ShareError.message("没有找到文字、图片或 TXT / ZIP 文件。") }
            finish("已接住 \(saved) 个附件。\n回到观察室 App，即可确认对话。", success: true)
        } catch { finish(error.localizedDescription, success: false) }
    }
    private func loadData(_ provider: NSItemProvider, type: String) async throws -> Data {
        try await withCheckedThrowingContinuation { continuation in
            provider.loadItem(forTypeIdentifier: type, options: nil) { item, error in
                if let error { continuation.resume(throwing: error); return }
                do {
                    if let url = item as? URL { continuation.resume(returning: try Data(contentsOf: url)) }
                    else if let data = item as? Data { continuation.resume(returning: data) }
                    else if let text = item as? String { continuation.resume(returning: Data(text.utf8)) }
                    else if let image = item as? UIImage, let data = image.jpegData(compressionQuality: 0.85) { continuation.resume(returning: data) }
                    else { continuation.resume(throwing: ShareError.message("无法读取这个附件。")) }
                } catch { continuation.resume(throwing: error) }
            }
        }
    }
    private func save(_ data: Data, to url: URL) throws {
        guard data.count <= 8_000_000 else { throw ShareError.message("每个附件最大 8 MB。") }
        try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
    @MainActor private func finish(_ text: String, success: Bool) {
        status.text = text
        let done = UIButton(type: .system); done.setTitle(success ? "完成" : "关闭", for: .normal)
        done.frame = CGRect(x: 30, y: view.bounds.height - 100, width: view.bounds.width - 60, height: 50)
        done.autoresizingMask = [.flexibleTopMargin, .flexibleWidth]; done.addTarget(self, action: #selector(close), for: .touchUpInside); view.addSubview(done)
    }
    @objc private func close() { extensionContext?.completeRequest(returningItems: nil) }
}
enum ShareError: LocalizedError { case message(String); var errorDescription: String? { if case let .message(text) = self { return text }; return nil } }
