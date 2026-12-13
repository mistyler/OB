import SwiftUI
import WebKit
import PhotosUI
import Vision
import UniformTypeIdentifiers

@main
struct ObserverRoomApp: App {
    var body: some Scene { WindowGroup { ObserverRootView() } }
}

struct ObserverRootView: View {
    @AppStorage("serverURL") private var serverURL = "http://localhost:3000"
    @State private var draftURL = ""
    @State private var settings = false
    @State private var photos: [PhotosPickerItem] = []
    @State private var filePicker = false
    @State private var pending: NativeImport?
    @State private var goHomeTrigger = UUID()
    @State private var error: String?
    @State private var reading = false
    @Environment(\.scenePhase) private var phase

    var body: some View {
        ZStack {
            ObserverWebView(serverURL: serverURL, goHomeTrigger: goHomeTrigger, pending: $pending, error: $error)
            if reading {
                ProgressView("正在本地识别截图对话…")
                    .padding(24)
                    .background(.regularMaterial)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack(spacing: 18) {
                Button {
                    goHomeTrigger = UUID()
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "bubble.left.and.bubble.right.fill")
                            .foregroundStyle(Color(red: 0.88, green: 0.35, blue: 0.23))
                        Text("观察室").font(.headline).foregroundStyle(.primary)
                    }
                }
                .accessibilityLabel("返回观察室首页")

                Spacer()

                PhotosPicker(selection: $photos, maxSelectionCount: 20, matching: .images) {
                    Image(systemName: "photo.on.rectangle")
                }
                .accessibilityLabel("导入聊天截图")

                Button { filePicker = true } label: { Image(systemName: "doc.badge.plus") }
                    .accessibilityLabel("导入 TXT 或 ZIP")

                Button { draftURL = serverURL; settings = true } label: { Image(systemName: "gearshape") }
                    .accessibilityLabel("服务地址")
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 11)
            .background(Color(red: 0.969, green: 0.965, blue: 0.949))
            .overlay(alignment: .bottom) { Divider() }
        }
        .onChange(of: photos) { _, items in Task { await readPhotos(items) } }
        .onChange(of: phase) { _, value in if value == .active { drainInbox() } }
        .onAppear { drainInbox() }
        .onOpenURL { url in if url.scheme == "observerroom" { drainInbox() } }
        .fileImporter(isPresented: $filePicker, allowedContentTypes: [.plainText, .zip]) { result in
            do {
                let url = try result.get()
                let access = url.startAccessingSecurityScopedResource()
                defer { if access { url.stopAccessingSecurityScopedResource() } }
                let data = try Data(contentsOf: url)
                guard data.count <= 8_000_000 else { throw ImportError.message("文件最大 8 MB。") }
                if url.pathExtension.lowercased() == "zip" {
                    pending = .zip(data.base64EncodedString())
                } else {
                    guard let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .utf16) else {
                        throw ImportError.message("请将 TXT 转为 UTF-8 后重试。")
                    }
                    pending = .text(text)
                }
            } catch { self.error = error.localizedDescription }
        }
        .sheet(isPresented: $settings) {
            NavigationStack {
                Form {
                    Section("后端服务地址") {
                        TextField("https://your-server.example", text: $draftURL)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .keyboardType(.URL)
                    }
                    Section {
                        Text("真机测试请填写同一网络下电脑的局域网地址，不能使用 localhost。正式部署请使用 HTTPS。截图在设备本地通过 Vision 识别左右气泡，导入后也可点任意气泡单条切换发言人。")
                    }
                }
                .navigationTitle("连接观察室")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("取消") { settings = false } }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("保存") {
                            guard let url = URL(string: draftURL), ["https", "http"].contains(url.scheme ?? ""), url.host != nil else {
                                error = "请输入有效的 HTTP 或 HTTPS 地址。"
                                return
                            }
                            serverURL = draftURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
                            settings = false
                        }
                    }
                }
            }
        }
        .alert("先检查一下", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
            Button("知道了") { error = nil }
        } message: { Text(error ?? "") }
        .tint(Color(red: 0.88, green: 0.35, blue: 0.23))
    }

    private func readPhotos(_ items: [PhotosPickerItem]) async {
        guard !items.isEmpty else { return }
        reading = true
        defer { reading = false; photos = [] }
        do {
            var pieces: [String] = []
            for item in items {
                guard let data = try await item.loadTransferable(type: Data.self), let image = UIImage(data: data) else { continue }
                let part = try await LocalOCR.recognize(image)
                if !part.isEmpty { pieces.append(part) }
            }
            let text = pieces.joined(separator: "\n")
            guard !text.isEmpty else { throw ImportError.message("没找到清晰的对话文字，请尝试更清楚的截图或粘贴文字。") }
            pending = .text(text)
        } catch { self.error = error.localizedDescription }
    }

    private func drainInbox() {
        guard let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.observerroom.shared")?.appendingPathComponent("Inbox") else { return }
        do {
            let urls = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.creationDateKey]).sorted { $0.lastPathComponent < $1.lastPathComponent }
            guard !urls.isEmpty else { return }
            let fresh = urls.filter { (try? $0.resourceValues(forKeys: [.creationDateKey]).creationDate)?.timeIntervalSinceNow ?? -300_000 > -259_200 }
            for url in urls where !fresh.contains(url) { try? FileManager.default.removeItem(at: url) }
            guard !fresh.isEmpty else { return }
            Task {
                reading = true
                defer { reading = false }
                do {
                    var text: [String] = []
                    var archives: [(Data, URL)] = []
                    for url in fresh {
                        let data = try Data(contentsOf: url)
                        if url.pathExtension == "zip" { archives.append((data, url)) }
                        else if let image = UIImage(data: data) { text.append(try await LocalOCR.recognize(image)) }
                        else if let string = String(data: data, encoding: .utf8) { text.append(string) }
                    }
                    if let archive = archives.first {
                        guard archives.count == 1 && text.isEmpty else { throw ImportError.message("ZIP 请一次分享一个；其他附件请分批导入。") }
                        pending = .zip(archive.0.base64EncodedString(), files: fresh)
                    } else if !text.isEmpty {
                        pending = .text(text.joined(separator: "\n"), files: fresh)
                    }
                } catch { self.error = error.localizedDescription }
            }
        } catch { /* Normal first-launch state when Inbox does not exist yet. */ }
    }
}

enum ImportError: LocalizedError {
    case message(String)
    var errorDescription: String? { if case let .message(text) = self { return text }; return nil }
}

struct NativeImport: Identifiable {
    let id = UUID()
    let kind: String
    let value: String
    var files: [URL] = []
    static func text(_ text: String, files: [URL] = []) -> NativeImport { .init(kind: "text", value: text, files: files) }
    static func zip(_ data: String, files: [URL] = []) -> NativeImport { .init(kind: "zip", value: data, files: files) }
}

enum LocalOCR {
    private struct BubbleRun {
        var speaker: String
        var text: String
        var minY: CGFloat
    }

    static func recognize(_ image: UIImage) async throws -> String {
        try await Task.detached(priority: .userInitiated) {
            guard let cg = image.cgImage else { throw ImportError.message("无法读取这张图片。") }
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.recognitionLanguages = ["zh-Hans", "en-US"]
            request.usesLanguageCorrection = true
            let orientations: [UIImage.Orientation: CGImagePropertyOrientation] = [
                .up: .up, .down: .down, .left: .left, .right: .right,
                .upMirrored: .upMirrored, .downMirrored: .downMirrored,
                .leftMirrored: .leftMirrored, .rightMirrored: .rightMirrored
            ]
            try VNImageRequestHandler(cgImage: cg, orientation: orientations[image.imageOrientation] ?? .up).perform([request])

            let sorted = (request.results ?? []).sorted { $0.boundingBox.maxY > $1.boundingBox.maxY }
            var merged: [BubbleRun] = []

            for item in sorted {
                let box = item.boundingBox
                guard let raw = item.topCandidates(1).first?.string.trimmingCharacters(in: .whitespacesAndNewlines),
                      !raw.isEmpty,
                      box.midY > 0.08,
                      box.midY < 0.89 else { continue }

                // Skip standalone timestamps and system banners
                if raw.range(of: #"^(?:(?:\d{4}年)?\d{1,2}月\d{1,2}日|昨天|今天|前天|星期[一二三四五六日天])?\s*(?:上午|下午|晚上|凌晨)?\s*\d{1,2}:\d{2}$"#, options: .regularExpression) != nil {
                    continue
                }
                if raw.range(of: #"^(?:以上是打招呼的内容|按住\s*说话|微信|返回)$"#, options: .regularExpression) != nil {
                    continue
                }

                // Margin symmetry distinguishes multi-line right bubbles ("我") from left bubbles ("TA")
                let leftGap = box.minX
                let rightGap = 1.0 - box.maxX
                let isRight = box.minX > 0.42 || box.midX > 0.51 || (leftGap > 0.17 && rightGap + 0.025 < leftGap)
                let speaker = isRight ? "我" : "TA"

                if var last = merged.last, last.speaker == speaker, (last.minY - box.maxY) < 0.028, (last.minY - box.maxY) > -0.015 {
                    last.text += raw
                    last.minY = min(last.minY, box.minY)
                    merged[merged.count - 1] = last
                } else {
                    merged.append(BubbleRun(speaker: speaker, text: raw, minY: box.minY))
                }
            }

            return merged.map { "\($0.speaker)：\($0.text)" }.joined(separator: "\n")
        }.value
    }
}

struct ObserverWebView: UIViewRepresentable {
    let serverURL: String
    let goHomeTrigger: UUID
    @Binding var pending: NativeImport?
    @Binding var error: String?

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        let script = WKUserScript(source: "document.documentElement.classList.add('ios-native');", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        configuration.userContentController.addUserScript(script)
        configuration.userContentController.add(context.coordinator, name: "observerNative")
        let web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = context.coordinator
        web.isInspectable = _isDebugAssertConfiguration()
        web.allowsBackForwardNavigationGestures = true
        web.backgroundColor = UIColor(red: 0.969, green: 0.965, blue: 0.949, alpha: 1)
        context.coordinator.web = web
        context.coordinator.lastHomeTrigger = goHomeTrigger
        context.coordinator.load(serverURL)
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.parent = self
        if context.coordinator.loadedURL != serverURL {
            context.coordinator.load(serverURL)
        } else if context.coordinator.lastHomeTrigger != goHomeTrigger {
            context.coordinator.lastHomeTrigger = goHomeTrigger
            context.coordinator.goHome()
        }
        context.coordinator.deliver()
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        var parent: ObserverWebView
        weak var web: WKWebView?
        var ready = false
        var loadedURL = ""
        var lastHomeTrigger = UUID()
        var delivering: UUID?

        init(_ parent: ObserverWebView) { self.parent = parent }

        func load(_ string: String) {
            ready = false
            loadedURL = string
            if let url = URL(string: string) { web?.load(URLRequest(url: url)) }
        }

        func goHome() {
            guard ready else { load(loadedURL); return }
            web?.evaluateJavaScript("if (typeof history !== 'undefined') { history.pushState({}, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); }")
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { ready = true; deliver() }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            parent.error = "连接不到服务，请检查顶部设置中的服务器地址。\n\(error.localizedDescription)"
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url, let origin = URL(string: loadedURL) else { decisionHandler(.cancel); return }
            if url.host == origin.host && url.port == origin.port && url.scheme == origin.scheme {
                decisionHandler(.allow)
            } else {
                decisionHandler(.cancel)
                if url.scheme == "https" { UIApplication.shared.open(url) }
            }
        }

        func deliver() {
            guard ready, let item = parent.pending, delivering != item.id else { return }
            delivering = item.id
            let name = item.kind == "zip" ? "observerImportZip" : "observerImport"
            Task { @MainActor [weak self] in
                guard let self else { return }
                do {
                    _ = try await self.web?.callAsyncJavaScript(
                        "if (typeof window[name] !== 'function') throw new Error('网页尚未准备好'); return await window[name](value);",
                        arguments: ["name": name, "value": item.value],
                        in: nil,
                        contentWorld: .page
                    )
                    for url in item.files { try? FileManager.default.removeItem(at: url) }
                    self.parent.pending = nil
                } catch {
                    self.parent.error = "导入未完成，原始附件仍保留在本机。请重新打开 App 重试。"
                }
                self.delivering = nil
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.host == URL(string: loadedURL)?.host,
                  let body = message.body as? [String: String],
                  body["type"] == "share",
                  let raw = body["url"],
                  let url = URL(string: raw),
                  url.host == URL(string: loadedURL)?.host else { return }
            let controller = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
                  var root = scene.windows.first(where: \.isKeyWindow)?.rootViewController else { return }
            while let presented = root.presentedViewController { root = presented }
            controller.popoverPresentationController?.sourceView = root.view
            controller.popoverPresentationController?.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 0, height: 0)
            root.present(controller, animated: true)
        }
    }
}
