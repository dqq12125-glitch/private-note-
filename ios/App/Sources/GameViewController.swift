import UIKit
import WebKit
import AVFoundation

// 原生自己写的几句话（出错画面、网页 alert / confirm 的按钮）：跟着手机的语言，中文手机中文，别的英文
func echoText(_ zh: String, _ en: String) -> String {
    return (Locale.preferredLanguages.first ?? "").hasPrefix("zh") ? zh : en
}

// 全屏的 WKWebView：铺满整个屏幕（刘海 / 灵动岛 / 底部横条下面也是网页，网页自己用 env(safe-area-inset-*) 让开）。
// 这里管：建网页、原生桥的两条通道、麦克风放行、网页自己的 prompt / alert / confirm、屏幕方向、声音被打断以后接上、
// 切到后台前让网页把存档存好、网页进程没了以后重建（连挂 3 次显示一句话，等孩子点一下）。
// iPhone 没有返回键：游戏里每个画面都有自己的「关闭 / 返回」按钮（网页版在 iPhone 上本来就是这样玩的），
// 所以这里不接任何「返回」手势，也不调 window.EchoBack（屏幕左边缘是摇杆的地方，右划返回会和摇杆抢手指）。
@MainActor
final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    static let background = UIColor(red: 0x12 / 255.0, green: 0x30 / 255.0, blue: 0x4a / 255.0, alpha: 1)
    // 切到后台前让网页存一下（走路攒着没整份存的那一份：game.js 的 EchoGame.flush）
    static let flushJS = "(function(){try{if(window.EchoGame&&EchoGame.flush)EchoGame.flush()}catch(e){}return 1})()"
    // 回到前台 / 声音打断结束：把被打断的声音接上（echo-native.js 的 wake）
    static let wakeJS = "(function(){try{if(window.__echoIOS&&window.__echoIOS.wake)return window.__echoIOS.wake()}catch(e){}return 0})()"

    // iPad：只有横屏（和手机上选的屏幕方向无关）；整页放大由网页的 ipad.js 做，这里只告诉它画面多大（bootScript 的 pad、fitPad）
    static let isPad = UIDevice.current.userInterfaceIdiom == .pad
    private var padSize = CGSize.zero

    private(set) var gen = 0                         // 第几个网页：旧网页的回调不发给新网页
    private var web: WKWebView?
    private let assets = WebAssetHandler()
    private let bridge = Bridge()
    private var recovered = false                    // 网页进程挂了、刚重建过（takeRecovered() 告诉网页一次）
    private var audioCut = false                     // 声音被来电 / Siri / 闹钟打断过、还没重新打开
    private var pendingReopen = false                // 在后台时网页进程没了：等回到前台再重建
    private var goneAt: [TimeInterval] = []
    private var crashLabel: UILabel?
    private var orient = "portrait"
    private var didApplyLaunchOrient = false
    private var observers: [NSObjectProtocol] = []
    private var bgTask: UIBackgroundTaskIdentifier = .invalid
    #if DEBUG
    private var statusLabel: UILabel?
    private var statusWindow: UIWindow?
    private var statusTimer: Timer?
    #endif

    // ---------- 画面 ----------

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = GameViewController.background
        bridge.host = self
        let saved = UserDefaults.standard.string(forKey: "orient") ?? "portrait"     // 上次在游戏设置里选的屏幕方向
        orient = GameViewController.orientMode(saved)
        #if DEBUG
        if let o = GameViewController.launchArg("-EchoOrient") { orient = GameViewController.orientMode(o) }   // 自动化测试：这次用哪个方向（不记住）
        #endif
        AppAudio.configure()
        watchAudio()
        watchPower()
        buildWebView()
        loadHome()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        // 一打开就是横屏 / 跟着转（上次选的、或者测试的启动参数）：viewDidLoad 那会儿还没有窗口，系统按竖屏开起来；
        // 窗口有了以后再要一次方向，系统才真的转过去（云上第一次跑 UI 测试，横屏打开一直停在竖屏）
        if orient != "portrait" && !didApplyLaunchOrient {
            didApplyLaunchOrient = true
            applyOrientation(orient)
        }
        #if DEBUG
        if statusTimer == nil && GameViewController.launchArg("-EchoUITest") != nil { startStatus() }
        #endif
    }

    override var prefersStatusBarHidden: Bool { return true }
    // 底部横条玩的时候自动淡掉
    override var prefersHomeIndicatorAutoHidden: Bool { return true }
    // 屏幕四边的系统手势（底部横条上滑、顶上下拉通知）让游戏先用：第一下只露出小横条，再划一次才真的出去
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { return .all }

    // 屏幕方向：portrait 竖屏 / landscape 横屏（两个横向都行）/ auto 跟着手机转
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        if GameViewController.isPad { return .landscape }
        return orient == "landscape" ? .landscape : orient == "auto" ? .allButUpsideDown : .portrait
    }

    static func orientMode(_ v: String) -> String {
        return v == "landscape" || v == "auto" ? v : "portrait"
    }

    func applyOrientation(_ mode: String) {
        if GameViewController.isPad { return }       // iPad 一直横着：网页一打开会按存的设置要一次竖屏，不听
        var m = mode
        #if DEBUG
        // 测试的启动参数说了用哪个方向，就一直用它：网页一打开会按自己存的设置调一次 setOrientation（默认竖屏），不能把测试要的横屏改回去
        if let o = GameViewController.launchArg("-EchoOrient") { m = o }
        #endif
        orient = GameViewController.orientMode(m)
        setNeedsUpdateOfSupportedInterfaceOrientations()
        if let scene = view.window?.windowScene {
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: supportedInterfaceOrientations)) { _ in }
        }
    }

    // iPad：画面大小变了（系统不认「只要全屏」、窗口被拖小的时候）告诉网页重新算放大几倍；网页重新打开以后也说一次。一样大的网页自己不理
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        if GameViewController.isPad && view.bounds.size != padSize { fitPad() }
    }

    private func fitPad() {
        let b = view.bounds.size
        if b.width < 1 || b.height < 1 { return }
        padSize = b
        runJS("window.EchoPad&&EchoPad.fit(\(Double(b.width)),\(Double(b.height)))")
    }

    // 最上面的那个画面（已经弹着分享面板时，新的弹窗要从它上面弹）
    func top() -> UIViewController {
        var vc: UIViewController = self
        while let p = vc.presentedViewController, !p.isBeingDismissed { vc = p }
        return vc
    }

    // 启动参数里 名字 后面的那个值（"-EchoUITest" 这种没有值的返回 ""）；没有这个参数返回 nil
    static func launchArg(_ name: String) -> String? {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: name) else { return nil }
        return i + 1 < a.count && !a[i + 1].hasPrefix("-") ? a[i + 1] : ""
    }

    // ---------- 建网页 ----------

    // 页面一开始就执行的脚本：原生告诉网页的几个值 + echo-native.js（EchoNative 那一层）
    private func bootScript() -> String {
        // cloudUrl：公开版服务器（make-config.mjs 的 ECHO_CLOUD_URL）；不是空的 = 云端模式（网页的 account.js 读 window.__ECHO_BOOT.cloudUrl）
        // beta：测试版（TestFlight 的工作流给了 ECHO_BETA）屏幕最下面那一行很小的版本号，空 = 不显示（echo-native.js 的 addBeta）
        // packsUrl：课程包放在网上的地址（make-config.mjs 的 ECHO_PACKS_URL）；不是空的 = 配音不在包里、要学哪门语言再下载（网页的 packs.js 读它）
        let beta = BuildConfig.beta ? BuildConfig.versionName + " (" + String(BuildConfig.versionCode) + ")" : ""
        var boot: [String: Any] = ["talkUrl": BuildConfig.talkUrl, "talkCode": BuildConfig.talkCode, "cloudUrl": BuildConfig.cloudUrl, "packsUrl": BuildConfig.packsUrl, "beta": beta]
        // pad：只在 iPad 上有（echo-native.js 见到它就立 window.ECHO_IPAD）。这时候窗口可能还没转成横的：按长边是宽算
        if GameViewController.isPad {
            let b = view.bounds.size
            boot["pad"] = ["w": Double(max(b.width, b.height)), "h": Double(min(b.width, b.height))]
        }
        var shim = ""
        if let u = Bundle.main.url(forResource: "echo-native", withExtension: "js"), let s = try? String(contentsOf: u, encoding: .utf8) { shim = s }
        return "window.__ECHO_BOOT=" + Bridge.json(boot) + ";\n" + shim
    }

    // 建一个网页放进画面（启动时一次；网页进程挂了以后再建一次）
    private func buildWebView() {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(assets, forURLScheme: WebAssets.scheme)
        cfg.websiteDataStore = WKWebsiteDataStore.default()          // 存档在 localStorage：写在磁盘上，重建网页、装新版都还在
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []            // 配音自动播放
        cfg.applicationNameForUserAgent = "Mobile/15E148 EchoIslandApp/" + BuildConfig.versionName
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
        // iPad 上 WKWebView 默认按「电脑版网页」来：不认 viewport（整页放大就没了）、UA 写成 Mac。要手机版的
        if GameViewController.isPad { cfg.defaultWebpagePreferences.preferredContentMode = .mobile }
        let ucc = WKUserContentController()
        ucc.addUserScript(WKUserScript(source: bootScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        ucc.add(bridge, name: Bridge.handlerName)
        cfg.userContentController = ucc

        let w = WKWebView(frame: view.bounds, configuration: cfg)
        w.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.navigationDelegate = self
        w.uiDelegate = self
        w.isOpaque = false
        w.backgroundColor = GameViewController.background
        w.scrollView.backgroundColor = GameViewController.background
        w.scrollView.contentInsetAdjustmentBehavior = .never         // 铺满全屏，安全区交给网页的 env()
        w.scrollView.bounces = false                                 // 不要拉到头的回弹
        w.scrollView.alwaysBounceVertical = false
        w.scrollView.alwaysBounceHorizontal = false
        w.scrollView.pinchGestureRecognizer?.isEnabled = false       // 不要双指缩放（网页的 viewport 也写了不许缩放）
        w.allowsLinkPreview = false                                  // 长按链接不出预览
        w.allowsBackForwardNavigationGestures = false
        #if DEBUG
        w.isInspectable = true                                       // 调试包：Mac 上的 Safari 能连上来看网页；正式包不行
        #endif
        view.insertSubview(w, at: 0)
        web = w
    }

    private func loadHome() {
        var url = WebAssets.home
        #if DEBUG
        // 单元测试住在这个 App 里跑，用不着游戏网页：不开它。第一次打开时网页会问系统的朗读声音，主线程最长卡过 47 秒，
        // 排在最前面的测试（StoreKitTests 的「请求购买」）就跟着等，看上去像卡死。UI 测试（带 -EchoUITest）照常打开
        if GameViewController.launchArg("-EchoUITest") == nil && ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil { return }
        // 自动化测试：打开原生桥自测页（ios/www-test/selftest.html，只有调试包里有）。值是要跑的那一组：all / mic / share / pick / store
        if let mode = GameViewController.launchArg("-EchoSelfTest"),
           let t = URL(string: WebAssets.origin + WebAssets.testPrefix + "selftest.html?run=" + (mode.isEmpty ? "all" : mode)) { url = t }
        // 自动化测试：放一份现成的存档再打开游戏（ios/www-test/world.html），pollStatus 里的 worldDriver 替人点「去冒险」、点掉对话框——转屏的检查用
        if GameViewController.launchArg("-EchoWorldTest") != nil,
           let t = URL(string: WebAssets.origin + WebAssets.testPrefix + "world.html") { url = t }
        #endif
        web?.load(URLRequest(url: url))
    }

    // 在网页里执行一段 JS（不要结果）。一定在主线程上
    func runJS(_ js: String) {
        web?.evaluateJavaScript(js, completionHandler: nil)
    }

    static let signedJS = "!!(window.EchoAccount && EchoAccount.signed())"

    // 网页里现在登没登录（补查退款以前问一下）。网页没开好、5 秒没回话的当没登录：它打开、登录时自己会来问 iapPending
    func signedIn() async -> Bool {
        guard let w = web else { return false }
        return await withCheckedContinuation { c in
            let once = Once(c)
            w.evaluateJavaScript(GameViewController.signedJS) { v, _ in once.end(v as? Bool ?? false) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 5) { once.end(false) }
        }
    }

    // 先到的那一个算数
    @MainActor
    private final class Once {
        private var c: CheckedContinuation<Bool, Never>?
        init(_ c: CheckedContinuation<Bool, Never>) { self.c = c }
        func end(_ ok: Bool) {
            c?.resume(returning: ok)
            c = nil
        }
    }

    func takeRecovered() -> Bool {
        let r = recovered
        recovered = false
        return r
    }

    // ---------- 前台 / 后台 ----------

    func appBecameActive() {
        if pendingReopen && crashLabel == nil {
            pendingReopen = false
            reopen()
        }
        // 打断结束的通知可能在后台就来了（那时声音会话打不开），也可能一直没来：回到前台再试一次。
        // 没被打断过就不碰：每次回来都重新打开会话，界面要停一下，还会把别的 App 正在放的音乐停掉
        if audioCut { reopenAudio() }
        bridge.net.appActive()
        bridge.notifyMic()
        bridge.notifyPower()
        bridge.applyBackupPolicy()
        // 来电、Siri、闹钟打断过声音：让网页把被打断的声音接上
        runJS(GameViewController.wakeJS)
    }

    // 要离开前台（来电、下拉通知中心、回主屏幕）：先让网页把存档存好
    func appWillResign() {
        flushPage()
    }

    func appWentBackground() {
        bridge.net.appBackground()
        bridge.applyBackupPolicy()
        flushPage()
    }

    // 让网页存一下；向系统多要几秒，免得还没写完 App 就被挂起（存档写进 localStorage 以后 WebKit 还要落盘）
    private func flushPage() {
        guard let w = web else { return }
        if bgTask == .invalid {
            bgTask = UIApplication.shared.beginBackgroundTask(withName: "echo-island-save") { [weak self] in
                MainActor.assumeIsolated { self?.endBackgroundTask() }
            }
        }
        w.evaluateJavaScript(GameViewController.flushJS) { [weak self] _, _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                MainActor.assumeIsolated { self?.endBackgroundTask() }
            }
        }
    }

    private func endBackgroundTask() {
        if bgTask == .invalid { return }
        UIApplication.shared.endBackgroundTask(bgTask)
        bgTask = .invalid
    }

    // ---------- 声音被打断（来电、闹钟、Siri）/ 声音服务重启 ----------

    private func watchAudio() {
        let nc = NotificationCenter.default
        observers.append(nc.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? NSNumber)?.uintValue ?? 0
            MainActor.assumeIsolated { self?.audioInterrupted(ended: type == AVAudioSession.InterruptionType.ended.rawValue) }
        })
        observers.append(nc.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.audioInterrupted(ended: true) }
        })
    }

    // ---------- 手机变烫、低电量模式（2026-12 性能）----------

    // 系统说温度档变了（ProcessInfo.thermalStateDidChangeNotification）、低电量模式开关了（NSProcessInfoPowerStateDidChange）：
    // 告诉网页（事件 echo-power），网页在 serious / critical、低电量模式时主动降一档画质。两个通知可能从别的线程来，指定在主线程收
    private func watchPower() {
        let nc = NotificationCenter.default
        for name in [ProcessInfo.thermalStateDidChangeNotification, Notification.Name.NSProcessInfoPowerStateDidChange] {
            observers.append(nc.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.bridge.notifyPower() }
            })
        }
    }

    private func audioInterrupted(ended: Bool) {
        audioCut = true
        if !GameViewController.resumeAudio(ended: ended, active: UIApplication.shared.applicationState == .active) { return }
        reopenAudio()
        runJS(GameViewController.wakeJS)
    }

    // 没打开成（电话还没挂）就留着记号，下次回前台再试
    private func reopenAudio() {
        audioCut = !AppAudio.configure()
    }

    nonisolated static func resumeAudio(ended: Bool, active: Bool) -> Bool {
        return ended && active
    }

    // ---------- 网页进程没了 ----------

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        renderGone(webView)
    }

    // 扔掉旧网页、重建、重新打开首页。存档在 localStorage（写在磁盘上），重建后还在。
    // 在后台被系统收回内存的：回到前台再重建，不算「连着挂」。前台 2 分钟里挂了 3 次就别死循环了：显示一句话，等孩子点一下再开
    private func renderGone(_ gone: WKWebView) {
        let d = UserDefaults.standard
        d.set(d.integer(forKey: "goneCount") + 1, forKey: "goneCount")
        d.set(Date().timeIntervalSince1970 * 1000, forKey: "goneLast")
        gone.removeFromSuperview()
        if gone !== web { return }
        web = nil
        gen += 1
        bridge.net.closeAll()
        bridge.speech.stop(reason: "page")           // 口语题的本机识别还开着：停掉（新网页不认它）
        if UIApplication.shared.applicationState != .active {
            pendingReopen = true
            return
        }
        let now = ProcessInfo.processInfo.systemUptime
        goneAt.append(now)
        goneAt.removeAll { now - $0 > 120 }
        if goneAt.count >= 3 { showCrashScreen(echoText("画面出了点问题 😵\n\n点这里重新打开\n（存档还在）", "Something went wrong with the screen 😵\n\nTap here to open it again\n(your progress is safe)")); return }
        reopen()
    }

    private func reopen() {
        recovered = true
        buildWebView()
        loadHome()
    }

    private func showCrashScreen(_ text: String) {
        if crashLabel != nil { return }
        let t = UILabel(frame: view.bounds)
        t.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        t.backgroundColor = GameViewController.background
        t.text = text
        t.textColor = .white
        t.font = .systemFont(ofSize: 22)
        t.textAlignment = .center
        t.numberOfLines = 0
        t.isUserInteractionEnabled = true
        t.accessibilityIdentifier = "echo-crash"
        t.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(crashTapped)))
        view.addSubview(t)
        crashLabel = t
    }

    @objc private func crashTapped() {
        crashLabel?.removeFromSuperview()
        crashLabel = nil
        goneAt.removeAll()
        pendingReopen = false
        if let w = web {                              // 网页还在（是首页没打开）：扔掉重来
            w.removeFromSuperview()
            web = nil
            gen += 1
            bridge.net.closeAll()
            bridge.speech.stop(reason: "page")
        }
        reopen()
    }

    // ---------- 网页去哪：只许在自己的地址里走；外面的网址交给系统的浏览器 ----------

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, let scheme = url.scheme?.lowercased() else { decisionHandler(.cancel); return }
        if scheme == WebAssets.scheme || scheme == "about" || scheme == "blob" || scheme == "data" {
            decisionHandler(.allow)
            return
        }
        // 写信的链接（隐私政策里的邮箱）：人点的才交给系统的邮件 App
        if scheme == "mailto" && navigationAction.navigationType == .linkActivated { openOutside(url) }
        // 求助电话（美国的 988）：人点的、只有数字的才交给系统，系统自己会再问一句要不要拨（echo-native.js 的 ECHO_DIAL）
        if scheme == "tel" && navigationAction.navigationType == .linkActivated && isPlainNumber(url) { openOutside(url) }
        if (scheme == "https" || scheme == "http") && navigationAction.targetFrame?.isMainFrame != false { openOutside(url) }
        decisionHandler(.cancel)
    }

    // target=_blank / window.open：不开新窗口，外面的网址交给系统
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, let s = url.scheme?.lowercased(), s == "https" || s == "http" { openOutside(url) }
        return nil
    }

    // tel: 后面只许是 3 到 15 位数字：* 和 # 能改手机的设置，不放行
    private func isPlainNumber(_ url: URL) -> Bool {
        let n = url.absoluteString.dropFirst(4)
        return (3...15).contains(n.count) && n.allSatisfy { $0.isASCII && $0.isNumber }
    }

    private func openOutside(_ url: URL) {
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if GameViewController.isPad && webView === web { fitPad() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        loadFailed(webView, error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        loadFailed(webView, error)
    }

    // 首页没打开（包里的文件不全之类）：显示一句话，点一下重试。自己取消的跳转（点了外面的链接）不算
    private func loadFailed(_ webView: WKWebView, _ error: Error) {
        let e = error as NSError
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        if webView !== web { return }
        NSLog("EchoIsland: page load failed: %@ %ld", e.domain, e.code)
        showCrashScreen(echoText("打不开游戏画面 😵\n\n点这里再试一次\n（\(e.domain) \(e.code)）", "The game screen could not open 😵\n\nTap here to try again\n(\(e.domain) \(e.code))"))
    }

    // ---------- 麦克风：自己的网页直接放行（系统那一次「允许使用麦克风」的弹窗还是会问），别的一律不给 ----------
    // 不实现这个方法时 WebKit 每次打开页面都会再弹一个「允许 echoisland://localhost 使用麦克风吗」，所以要实现

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping @MainActor @Sendable (WKPermissionDecision) -> Void) {
        decisionHandler(frame.isMainFrame && type == .microphone && Bridge.trusted(origin) ? .grant : .deny)
    }

    // ---------- prompt / alert / confirm ----------

    // prompt 有两种：原生桥的同步通道（开头是 Bridge.tag），和网页自己的输入框（家庭版粘贴 AI 密钥、填中转服务地址）
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (String?) -> Void) {
        if prompt.hasPrefix(Bridge.tag) {
            guard frame.isMainFrame, Bridge.trusted(frame.securityOrigin) else { completionHandler(nil); return }
            completionHandler(bridge.handlePrompt(prompt))
            return
        }
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { f in
            f.text = defaultText
            f.autocorrectionType = .no
            f.autocapitalizationType = .none
            f.clearButtonMode = .whileEditing
        }
        a.addAction(UIAlertAction(title: echoText("取消", "Cancel"), style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: echoText("好", "OK"), style: .default) { [weak a] _ in completionHandler(a?.textFields?.first?.text ?? "") })
        if !show(a) { completionHandler(nil) }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: echoText("好", "OK"), style: .default) { _ in completionHandler() })
        if !show(a) { completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: echoText("取消", "Cancel"), style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: echoText("好", "OK"), style: .default) { _ in completionHandler(true) })
        if !show(a) { completionHandler(false) }
    }

    // 弹得出来返回 true；画面还没上屏就返回 false（调用的人要自己把回调叫掉）
    private func show(_ alert: UIAlertController) -> Bool {
        if view.window == nil { return false }
        top().present(alert, animated: true)
        return true
    }

    // ---------- 调试包里给自动化测试看的状态（ios/UITests）：屏幕最下面一行很小的字，每半秒更新一次 ----------
    // 内容：{"native":{原生这边：网页在不在、出错画面、最上面弹着什么、画面大小、麦克风权限},"page":{网页那边：见 statusProbe}}
    #if DEBUG
    private static let statusProbe = #"""
        (function () {
          try {
            var h = document.getElementById('home');
            return JSON.stringify({
              ready: document.readyState, href: location.href, secure: window.isSecureContext === true,
              media: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
              native: !!window.EchoNative, ios: window.ECHO_IOS === 1, app: window.ECHO_APP === 1,
              game: !!window.EchoGame, home: !!(h && !h.hidden), wizard: !!document.querySelector('.su'),
              place: !!document.querySelector('.pl'), start: !!document.getElementById('teach-start'),
              edition: (window.EchoNative ? String(EchoNative.edition()) : ''),
              errs: (window.EchoErr && EchoErr.count ? EchoErr.count(1) : -1),
              lastErr: (function () { try { var l = window.EchoErr && EchoErr.list ? EchoErr.list() : []; var e = l && l.length ? l[l.length - 1] : null; return e ? String(e.msg || e.m || JSON.stringify(e)).slice(0, 160) : ''; } catch (e) { return ''; } })(),
              ogg: (function () { try { return new Audio().canPlayType('audio/ogg; codecs="opus"'); } catch (e) { return 'err'; } })(),
              vw: window.innerWidth, vh: window.innerHeight,
              pad: window.EchoPad ? { z: EchoPad.now.z, land: matchMedia('(orientation: landscape) and (max-height: 600px)').matches, tier: EchoPad.tier(), dpr: window.devicePixelRatio } : null,
              world: (function () {
                try {
                  var el = document.getElementById('world'), v = document.getElementById('w-view');
                  if (!el || el.hidden || !v || !window.EchoWorld || !EchoWorld._debug) return null;
                  var d = EchoWorld._debug(), R = d.R, cs = v.querySelectorAll('canvas'), c = null, i;
                  for (i = 0; i < cs.length; i++) { if (getComputedStyle(cs[i]).display !== 'none') c = cs[i]; }
                  var b = c ? c.getBoundingClientRect() : null, fr = -1, pr = null;
                  try { fr = R.info().render.frame; } catch (e) { fr = -1; }
                  try { pr = R.probe ? R.probe() : null; } catch (e) { pr = null; }
                  return {
                    map: d.M ? d.M.id : '', using: R ? (R.using ? R.using() : R.kind) : '', dlg: !!d.dlg, frame: fr,
                    vw: v.clientWidth, vh: v.clientHeight,
                    cx: b ? Math.round(b.left) : -1, cy: b ? Math.round(b.top) : -1, cw: b ? Math.round(b.width) : -1, ch: b ? Math.round(b.height) : -1,
                    bw: c ? c.width : -1, bh: c ? c.height : -1, fov: pr && pr.fov ? pr.fov : -1
                  };
                } catch (e) { return { err: String(e) }; }
              })(),
              test: window.__echoTestResult || null
            });
          } catch (e) { return JSON.stringify({ probeError: String(e) }); }
        })()
        """#

    // -EchoWorldTest：每半秒跑一次——还没进大地图就点「去冒险」（隔几秒没进去再点一次），进去以后有对话框就点掉
    //（要选的时候选最后一个：「以后再说」）。和 tools/ios/lib.js 的 enterWorld / closeDlg 做的一样
    private static let worldDriver = #"""
        (function () {
          try {
            if (!window.EchoGame || !window.EchoWorld || !EchoWorld._debug) return;
            var el = document.getElementById('world');
            if (!el || el.hidden) {
              window.__echoWT = (window.__echoWT || 0) + 1;
              if (window.__echoWT % 8 !== 1) return;
              var go = document.querySelector('[data-act=wEnter]');
              // 新教学的首页上没有老的「去冒险」按钮：那儿的「去冒险」调的就是 EchoTeach.E.play
              var et = window.EchoTeach && EchoTeach.E;
              if (go) go.click(); else if (et && et.play && EchoTeach.S && EchoTeach.S.teach && EchoTeach.S.teach.step === 'done') et.play(); else window.__echoWT = 0;
              return;
            }
            var d = EchoWorld._debug();
            if (d && d.dlg) {
              var pk = document.querySelectorAll('#w-dlg [data-act=wPick]');
              var a = pk.length ? pk[pk.length - 1] : (document.querySelector('#w-dlg [data-act=wSkip]:not([hidden])') || document.querySelector('#w-dlg [data-act=wSelfDone]') || document.querySelector('#world [data-act=wA].ba'));
              if (a) a.click();
            }
          } catch (e) { /* 下一拍再来 */ }
        })()
        """#

    // 放在一个单独的小窗口里（叠在最上面、不接触摸）：弹出分享面板、文件选择器时也读得到
    private func startStatus() {
        guard let scene = view.window?.windowScene else { return }
        let win = UIWindow(windowScene: scene)
        win.windowLevel = UIWindow.Level(rawValue: UIWindow.Level.alert.rawValue + 1)
        win.isUserInteractionEnabled = false
        win.backgroundColor = .clear
        let root = StatusRootController()
        root.host = self
        root.view.backgroundColor = .clear
        win.rootViewController = root
        let l = UILabel(frame: root.view.bounds)
        l.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        l.font = .systemFont(ofSize: 5)
        l.textColor = .white
        l.text = "{}"
        l.isAccessibilityElement = true
        l.accessibilityIdentifier = "echo-status"
        root.view.addSubview(l)
        win.isHidden = false
        statusWindow = win
        statusLabel = l
        placeStatus()
        statusTimer = Timer.scheduledTimer(timeInterval: 0.5, target: self, selector: #selector(pollStatus), userInfo: nil, repeats: true)
    }

    // 贴在屏幕最下面一条（转屏以后跟着换）
    private func placeStatus() {
        guard let win = statusWindow, let b = view.window?.bounds else { return }
        let f = CGRect(x: 0, y: b.height - 8, width: b.width, height: 8)
        if win.frame != f { win.frame = f }
    }

    private func nativeStatus() -> String {
        let presented = top() === self ? "" : String(describing: type(of: top()))
        let o: [String: Any] = [
            "web": web != nil, "crash": crashLabel != nil, "gen": gen, "presented": presented,
            "w": Int(view.bounds.width), "h": Int(view.bounds.height), "orient": orient, "pad": GameViewController.isPad,
            "mic": Bridge.micState(), "sockets": bridge.net.openCount,
        ]
        return Bridge.json(o)
    }

    @objc private func pollStatus() {
        placeStatus()
        let native = nativeStatus()
        guard let w = web else { statusLabel?.text = "{\"native\":" + native + ",\"page\":null}"; return }
        if GameViewController.launchArg("-EchoWorldTest") != nil { w.evaluateJavaScript(GameViewController.worldDriver, completionHandler: nil) }
        w.evaluateJavaScript(GameViewController.statusProbe) { [weak self] value, error in
            var page = "null"
            if let s = value as? String { page = s }
            else if let e = error { page = "{\"jsError\":" + Bridge.jsStr(String(describing: e)) + "}" }
            self?.statusLabel?.text = "{\"native\":" + native + ",\"page\":" + page + "}"
        }
    }
    #endif
}

#if DEBUG
// 测试用的状态行所在的小窗口的根画面：它叠在最上面，系统会问它要不要状态栏、能转哪些方向——
// 普通的 UIViewController 会把状态栏露出来（云上第一次跑的截图里看到了时间和电量），这里都听游戏画面的
@MainActor
final class StatusRootController: UIViewController {
    weak var host: UIViewController?
    override var prefersStatusBarHidden: Bool { return true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { return host?.supportedInterfaceOrientations ?? .allButUpsideDown }
}
#endif
