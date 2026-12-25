import XCTest

// 开起来看一眼（在模拟器里跑，云上的 Mac：.github/workflows/ios-simulator.yml）。
// 怎么知道网页走到哪了：调试包带启动参数 -EchoUITest 时，原生在屏幕最下面放一行很小的字（accessibilityIdentifier = echo-status），
// 每半秒写一次 {"native":{…},"page":{…}}（GameViewController 的 statusProbe），这里读它。
// 测试按名字的顺序跑（test1… test6…）：前两个开游戏，第三个跑原生桥自测页（销售版里会设一个家长密码），后面几个弹界面，第六个问订阅的商品。
// 截图都挂在结果里（.xcresult），云上的工作流把它们导出来一起上传。
// iPad 模拟器上也跑这一份（工作流的「iPad」那一步）：iPad 只有横屏，第 1、7 个按状态行里的 native.pad 换成横屏的看法。
final class SmokeUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    // ---------- 小工具 ----------

    @MainActor
    private func launch(_ args: [String]) -> XCUIApplication {
        if UIDevice.current.userInterfaceIdiom == .pad { XCUIDevice.shared.orientation = .landscapeLeft }   // iPad 只有横屏：横着拿，截图才是正的
        let app = XCUIApplication()
        app.launchArguments = ["-EchoUITest"] + args
        app.launch()
        return app
    }

    // 读一次状态行（还没有 / 读不出来就是空的）
    @MainActor
    private func status(_ app: XCUIApplication) -> [String: Any] {
        let el = app.staticTexts["echo-status"]
        guard el.exists else { return [:] }
        let text = el.label
        return (try? JSONSerialization.jsonObject(with: Data(text.utf8))) as? [String: Any] ?? [:]
    }

    // 等到状态满足条件（每半秒看一次），返回最后一次读到的状态
    @MainActor
    private func waitStatus(_ app: XCUIApplication, timeout: TimeInterval, _ what: String,
                            _ ok: ([String: Any], [String: Any]) -> Bool) -> [String: Any] {
        let end = Date().addingTimeInterval(timeout)
        var last: [String: Any] = [:]
        _ = app.staticTexts["echo-status"].waitForExistence(timeout: min(timeout, 30))
        while Date() < end {
            last = status(app)
            let native = last["native"] as? [String: Any] ?? [:]
            let page = last["page"] as? [String: Any] ?? [:]
            if ok(native, page) { return last }
            Thread.sleep(forTimeInterval: 0.5)
        }
        attachJSON(last, "status-timeout-" + what)
        XCTFail("等了 \(Int(timeout)) 秒还没到：\(what)")
        return last
    }

    @MainActor
    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    // 系统自己的框（不是我们的 App 弹的）：上面所有的字连在一起，认内容用。
    // 一次拍下整个框再读（snapshot 读不到只是抛错）：一个一个去问的话，框正好收下去那一下测试就当场判失败
    @MainActor
    private func words(_ box: XCUIElement) -> String {
        guard let snap = try? box.snapshot() else { return "" }
        var out: [String] = [], todo: [XCUIElementSnapshot] = [snap]
        while let s = todo.popLast() {
            if !s.label.isEmpty { out.append(s.label) }
            todo.append(contentsOf: s.children)
        }
        return out.joined(separator: " ")
    }

    // 正开着的「允许使用麦克风」那个框：按字认（英文、简体、繁体），别的框一律不算
    @MainActor
    private func micAlert(_ springboard: XCUIApplication) -> XCUIElement? {
        for a in springboard.alerts.allElementsBoundByIndex where a.exists {
            let s = words(a).lowercased()
            if ["microphone", "麦克风", "麥克風"].contains(where: { s.contains($0) }) { return a }
        }
        return nil
    }

    // 关掉盖在上面的、和这个测试无关的系统框：只认「登录 Apple 账户」/ App Store 要密码这一类（iOS 27 的模拟器会自己弹）。
    // 只点「取消」「以后」这种；框里只有一个按钮时才点那一个。绝不点登录、也不碰权限的框。返回关掉的框上写的字
    @MainActor
    @discardableResult
    private func closeForeignSheets(_ app: XCUIApplication) -> [String] {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let signs = ["apple account", "apple id", "apple 账户", "apple 帐户", "apple 帳號", "apple 帳戶", "itunes store", "app store"]
        let never = ["microphone", "麦克风", "麥克風", "speech recognition", "语音识别", "語音辨識"]
        let away = ["Cancel", "Not Now", "Later", "Close", "取消", "以后", "以后再说", "稍后", "暂不", "关闭", "稍後", "關閉"]
        var closed: [String] = []
        for _ in 0..<3 {
            var hit = false
            for box in springboard.alerts.allElementsBoundByIndex + springboard.sheets.allElementsBoundByIndex + app.alerts.allElementsBoundByIndex where box.exists {
                let s = words(box), low = s.lowercased()
                if !signs.contains(where: { low.contains($0) }) || never.contains(where: { low.contains($0) }) { continue }
                shot("foreign-sheet")
                if let name = away.first(where: { box.buttons[$0].exists }) { box.buttons[name].tap() }
                else if box.buttons.count == 1 { box.buttons.firstMatch.tap() }
                else { print("EchoIsland UI: a system sheet covers the screen and has no Cancel: \(s)"); continue }
                closed.append(s)
                hit = true
                Thread.sleep(forTimeInterval: 1)             // 等它收下去
                break
            }
            if !hit { break }
        }
        if !closed.isEmpty { print("EchoIsland UI: closed foreign system sheets: \(closed)") }
        return closed
    }

    // 拍游戏画面：先把盖在上面的系统框关掉
    @MainActor
    private func gameShot(_ app: XCUIApplication, _ name: String) {
        closeForeignSheets(app)
        shot(name)
    }

    @MainActor
    private func attachJSON(_ o: [String: Any], _ name: String) {
        let data = (try? JSONSerialization.data(withJSONObject: o, options: [.prettyPrinted, .sortedKeys])) ?? Data("{}".utf8)
        let a = XCTAttachment(data: data, uniformTypeIdentifier: "public.json")
        a.name = name + ".json"
        a.lifetime = .keepAlways
        add(a)
    }

    // 大地图的画布是不是和画面那一层、和屏幕都对得上（wide：这时候应该是横的）。对得上返回空字符串，不然说哪里不对
    @MainActor
    private func worldFit(_ s: [String: Any], wide: Bool) -> String {
        let n = s["native"] as? [String: Any] ?? [:], p = s["page"] as? [String: Any] ?? [:]
        guard let w = p["world"] as? [String: Any] else { return "没有大地图" }
        func num(_ d: [String: Any], _ k: String) -> Int { return d[k] as? Int ?? -1 }
        let nw = num(n, "w"), nh = num(n, "h"), pw = num(p, "vw"), ph = num(p, "vh")
        let vw = num(w, "vw"), vh = num(w, "vh"), cw = num(w, "cw"), ch = num(w, "ch"), cx = num(w, "cx"), cy = num(w, "cy")
        let all = "屏幕 \(nw)×\(nh)，网页 \(pw)×\(ph)，画面层 \(vw)×\(vh)，画布 \(cw)×\(ch) 在 \(cx),\(cy)"
        if (nw > nh) != wide { return "屏幕还没转过来（" + all + "）" }
        if (pw > ph) != wide { return "网页还没转过来（" + all + "）" }
        if (vw > vh) != wide { return "画面那一层还是另一个方向的（" + all + "）" }
        if vw > pw || vh > ph { return "画面那一层比屏幕大（" + all + "）" }
        if cw != vw || ch != vh || cx != 0 || cy != 0 { return "画布和画面那一层对不上（" + all + "）" }
        return ""
    }

    // 等大地图的画布对上（每半秒看一次）。返回（对上没有，最后读到的状态，哪里不对）——对不上也不当场判失败，让调用的人先把截图拍了
    @MainActor
    private func settleWorld(_ app: XCUIApplication, wide: Bool, timeout: TimeInterval) -> (Bool, [String: Any], String) {
        let end = Date().addingTimeInterval(timeout)
        var last: [String: Any] = [:]
        var why = "读不到状态"
        while Date() < end {
            last = status(app)
            why = worldFit(last, wide: wide)
            if why.isEmpty { return (true, last, "") }
            Thread.sleep(forTimeInterval: 0.5)
        }
        return (false, last, why)
    }

    // ---------- 1. 打开 App，网页到了首页（第一次打开：商店版是「你想学哪门语言？」，不带服务器地址的销售版是家长首次设置向导） ----------
    @MainActor
    func test1LaunchReachesHomePortrait() {
        let app = launch([])
        let s = waitStatus(app, timeout: 90, "home") { _, p in
            (p["game"] as? Bool) == true && ((p["home"] as? Bool) == true || (p["wizard"] as? Bool) == true || (p["start"] as? Bool) == true)
        }
        let n = s["native"] as? [String: Any] ?? [:], p = s["page"] as? [String: Any] ?? [:]
        attachJSON(s, "status-home-portrait")
        XCTAssertEqual(p["secure"] as? Bool, true, "页面是安全来源（麦克风要用）")
        XCTAssertEqual(p["native"] as? Bool, true, "有 window.EchoNative")
        XCTAssertEqual(p["ios"] as? Bool, true, "有 window.ECHO_IOS")
        XCTAssertEqual(p["app"] as? Bool, true, "有 window.ECHO_APP")
        XCTAssertEqual(p["media"] as? Bool, true, "有 getUserMedia")
        XCTAssertEqual(n["crash"] as? Bool, false, "没有出错画面")
        XCTAssertNotNil(p["edition"] as? String)
        XCTAssertTrue((p["href"] as? String ?? "").hasPrefix("echoisland://localhost/index.html"))
        if (n["pad"] as? Bool) == true {
            checkPad(app, n, p)
            return
        }
        XCTAssertGreaterThan(n["h"] as? Int ?? 0, n["w"] as? Int ?? 0, "竖屏")
        Thread.sleep(forTimeInterval: 2)             // 等首页的图画完再拍
        gameShot(app, "portrait-home")
    }

    // iPad 上打开：横的；网页放大到 575 高（ipad.js），手机横屏那套两栏排版生效；宽高比例和屏幕一样（右边、下面不留缝）
    @MainActor
    private func checkPad(_ app: XCUIApplication, _ n: [String: Any], _ p: [String: Any]) {
        let nw = n["w"] as? Int ?? 0, nh = n["h"] as? Int ?? 0, vw = p["vw"] as? Int ?? 0, vh = p["vh"] as? Int ?? 0
        let pad = p["pad"] as? [String: Any] ?? [:]
        print("EchoIsland iPad: screen \(nw)×\(nh), page \(vw)×\(vh), \(pad)")
        XCTAssertGreaterThan(nw, nh, "iPad 是横屏")
        XCTAssertEqual(pad["land"] as? Bool, true, "手机横屏那套排版生效了")
        XCTAssertTrue((560...590).contains(vh), "网页高 575 左右（是 \(vh)）")
        XCTAssertLessThan(abs(Double(vw) / Double(max(vh, 1)) - Double(nw) / Double(max(nh, 1))), 0.02, "网页和屏幕的宽高比例一样")
        Thread.sleep(forTimeInterval: 2)
        gameShot(app, "ipad-home")
    }

    // ---------- 2. 横屏打开（-EchoOrient landscape 这次不记住） ----------
    @MainActor
    func test2LaunchLandscape() {
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }
        let app = launch(["-EchoOrient", "landscape"])
        let s = waitStatus(app, timeout: 90, "home-landscape") { n, p in
            (p["game"] as? Bool) == true && (n["w"] as? Int ?? 0) > (n["h"] as? Int ?? 0)
        }
        attachJSON(s, "status-home-landscape")
        let p = s["page"] as? [String: Any] ?? [:]
        XCTAssertGreaterThan(p["vw"] as? Int ?? 0, p["vh"] as? Int ?? 0, "网页也是横的")
        Thread.sleep(forTimeInterval: 2)
        gameShot(app, "landscape-home")
    }

    // ---------- 3. 原生桥自测页：每个方法都调一遍，一个都不能没过 ----------
    @MainActor
    func test3BridgeSelfTest() {
        let app = launch(["-EchoSelfTest", "all"])
        let s = waitStatus(app, timeout: 180, "selftest") { _, p in
            ((p["test"] as? [String: Any])?["done"] as? Bool) == true
        }
        let t = (s["page"] as? [String: Any])?["test"] as? [String: Any] ?? [:]
        attachJSON(t, "selftest-result")
        shot("selftest")
        let items = t["items"] as? [[String: Any]] ?? []
        let bad = items.filter { ($0["ok"] as? Bool) == false }.map { "\($0["name"] ?? "?")：\($0["got"] ?? "")" }
        XCTAssertEqual(t["fail"] as? Int, 0, "原生桥自测没过的：\n" + bad.joined(separator: "\n"))
        XCTAssertGreaterThanOrEqual(t["pass"] as? Int ?? 0, 30, "自测真的跑了")
        let warns = items.filter { ($0["ok"] as? String) == "warn" }.map { "\($0["name"] ?? "?")：\($0["got"] ?? "")" }
        if !warns.isEmpty { print("EchoIsland selftest warnings:\n" + warns.joined(separator: "\n")) }
    }

    // ---------- 4. 麦克风：第一次要会弹系统的「允许使用麦克风」，点「允许」以后 micPermission() 是 granted ----------
    // 框按内容认（micAlert），别的系统框（登录 Apple 账户）先关掉、不算数。
    // iOS 27 的模拟器框不弹、直接给声音：只有这一种（27 起 + 拿到了声音）记成「跳过」并写明。别的没弹框的一律算没过
    @MainActor
    func test4MicrophonePermission() throws {
        XCUIApplication().resetAuthorizationStatus(for: .microphone)     // 这台模拟器以前允许过：当没问过，重新问
        let app = launch(["-EchoSelfTest", "mic"])
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        var tapped = false, foreign: [String] = [], finished = false
        let end = Date().addingTimeInterval(30)
        while Date() < end && !tapped {
            if let alert = micAlert(springboard) {
                shot("mic-system-alert")
                // 模拟器默认英文；系统语言是中文时按钮是「允许」
                guard let label = ["Allow", "允许", "允許", "OK", "好"].first(where: { alert.buttons[$0].exists }) else {
                    XCTFail("麦克风的框里没找到「允许」：" + alert.buttons.allElementsBoundByIndex.map { $0.label }.joined(separator: " / "))
                    return
                }
                alert.buttons[label].tap()
                tapped = true
                break
            }
            foreign += closeForeignSheets(app)
            if finished { break }                        // 网页已经拿到结果，又多看了一眼，框还是没有
            let p = status(app)["page"] as? [String: Any] ?? [:]
            finished = ((p["test"] as? [String: Any])?["done"] as? Bool) == true
            Thread.sleep(forTimeInterval: 0.5)
        }
        let s = waitStatus(app, timeout: 30, "mic") { _, p in ((p["test"] as? [String: Any])?["done"] as? Bool) == true }
        let t = (s["page"] as? [String: Any])?["test"] as? [String: Any] ?? [:]
        let mic = t["mic"] as? [String: Any] ?? [:]
        attachJSON(t, "mic-result")
        print("EchoIsland mic: alert tapped = \(tapped), foreign sheets closed = \(foreign.count), result = \(mic)")
        XCTAssertNotEqual(mic["after"] as? String, "blocked", "麦克风没被拒绝")
        if tapped { XCTAssertEqual(mic["after"] as? String, "granted", "点了「允许」以后是 granted") }
        XCTAssertEqual((s["native"] as? [String: Any])?["mic"] as? String, mic["after"] as? String, "原生和网页看到的一样")
        if !tapped {
            shot("mic-no-alert")
            // GitHub 的云上模拟器（iOS 26.5）从来不弹这个框、直接给声音：12-22 那次「过了」其实也没弹（附件里没有框的截图），
            // 那时的测试没弹也算过。没弹可是拿到了声音 = 没验证（跳过、写明），没弹又没声音才是坏了
            let os = ProcessInfo.processInfo.operatingSystemVersionString
            guard (mic["ok"] as? Bool) == true else {
                XCTFail("没弹「允许使用麦克风」（\(os)）：前 \(mic["before"] ?? "?")，后 \(mic["after"] ?? "?")，拿到声音 \(mic["ok"] ?? "?")，错误 \(mic["error"] ?? "没有")")
                return
            }
            print("EchoIsland mic: NOT VERIFIED on this system (\(os)): the microphone alert never came")
            throw XCTSkip("没验证：这个系统（\(os)）一直没弹「允许使用麦克风」，可是拿到了声音（前 \(mic["before"] ?? "?")，后 \(mic["after"] ?? "?")）。权限这一步要在真手机上看")
        }
    }

    // ---------- 5. 分享面板、文件选择器弹得出来（导出存档、从文件恢复用） ----------
    @MainActor
    func test5ShareSheetAndPicker() {
        var app = launch(["-EchoSelfTest", "share"])
        var s = waitStatus(app, timeout: 30, "share-sheet") { n, _ in (n["presented"] as? String ?? "").contains("UIActivityViewController") }
        shot("share-sheet")
        attachJSON(s, "status-share")
        app.terminate()
        app = launch(["-EchoSelfTest", "pick"])
        s = waitStatus(app, timeout: 30, "document-picker") { n, _ in (n["presented"] as? String ?? "").contains("DocumentPicker") }
        shot("document-picker")
        attachJSON(s, "status-pick")
        app.terminate()
    }

    // ---------- 6. 订阅：网页问得到商品（异步桥一路通到 StoreKit 再回来）；有商品就看购买面板弹没弹出来 ----------
    // 云上的模拟器没有本地 App Store：xcodebuild test 不把 Store.storekit 交给模拟器（iOS 26.5 上 UI 测试里 SKTestSession 也不管用，
    // 苹果开发者论坛 FB22237318），所以多半一个商品都没有——只要求 iapProducts 回了话；商品、买、续费、退款在单元测试 StoreKitTests 里测
    @MainActor
    func test6StoreProductsAndBuySheet() {
        let app = launch(["-EchoSelfTest", "store"])
        let s = waitStatus(app, timeout: 60, "store") { _, p in ((p["test"] as? [String: Any])?["done"] as? Bool) == true }
        let t = (s["page"] as? [String: Any])?["test"] as? [String: Any] ?? [:]
        let store = t["store"] as? [String: Any] ?? [:]
        attachJSON(t, "store-result")
        shot("store")
        XCTAssertEqual(store["plumbing"] as? Bool, true, "网页 → 原生 Store.swift → window.__echoNative 一路通（不是 UUID 当场回 bad-token）")
        let count = store["count"] as? Int ?? 0
        // 问商品要连 App Store：回没回、有几个都只记下来（云上的模拟器多半没有）
        print("EchoIsland store: products answered = \(store["answered"] ?? "") count = \(count) \(store["ids"] ?? "") missing = \(store["missing"] ?? "") error = \(store["error"] ?? "")")
        guard count > 0 else { return }
        // 有商品：购买面板（系统的）应该弹出来。只看、不点，弹没弹出来都只记下来
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        var seen = ""
        let end = Date().addingTimeInterval(20)
        while Date() < end && seen.isEmpty {
            let n = status(app)["native"] as? [String: Any] ?? [:]
            if let pres = n["presented"] as? String, !pres.isEmpty { seen = "presented " + pres }
            else if springboard.alerts.count > 0 { seen = "springboard alert" }
            else if app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Subscribe' OR label CONTAINS[c] 'Confirm' OR label CONTAINS[c] 'Purchase'")).count > 0 { seen = "purchase button" }
            Thread.sleep(forTimeInterval: 0.5)
        }
        shot("buy-sheet")
        print("EchoIsland store: buy sheet = \(seen.isEmpty ? "not seen" : seen)")
        // 没登录 App Store 的模拟器弹的是系统的「Sign in to Apple Account」。它不跟着 App 走，不关掉就一直盖在后面两项测试上
        // （2026-12-25：转屏那项查了 20 分钟查不到界面）。只点取消，什么都不填
        let cancel = springboard.alerts.buttons["Cancel"].firstMatch
        if cancel.waitForExistence(timeout: 3) { cancel.tap(); _ = cancel.waitForNonExistence(timeout: 10) }
        app.terminate()
    }

    // ---------- 7. 大地图里转屏：画布一直和屏幕一样大 ----------
    // 老板 2026-11-20 在 iPhone 上：从横屏转回竖屏主角跑到屏幕最右边，从竖屏转到横屏只看得到天和屋顶（主角在屏幕下面外头）——
    // 画布还是转之前量的大小。电脑上的浏览器模拟不出 iPhone 转屏时「通知先到、版面后排」，所以在这里用真的 WKWebView 转。
    // -EchoWorldTest：放一份现成的存档、替人点进大地图（GameViewController 的 worldDriver）；-EchoOrient auto：跟着手机转。
    // 每个方向都拍一张（world-*.png），对不上也拍，最后一起判
    @MainActor
    func test7WorldSurvivesRotation() throws {
        XCUIDevice.shared.orientation = .portrait
        defer { XCUIDevice.shared.orientation = .portrait }
        let app = launch(["-EchoOrient", "auto", "-EchoWorldTest"])
        // 进了大地图、画过几帧、对话框点掉了。2D 的画面没有帧数（frame 是 -1）：进了地图、对话框点掉了就算。
        // 云上的模拟器有时候 WebGL 不好用（2026-11-20 连着三次：一次根本建不出来、退到 2D；两次建出来了又丢，着色器建不了、一帧都没画）：
        // 3D 画面一帧都画不出来、页面又报了 WebGL 的错 → 这次验证不了转屏，记成「跳过」并写明原因，不算转屏坏了；别的原因照样判失败
        var s0: [String: Any] = [:]
        var ready = false
        let end = Date().addingTimeInterval(240)
        while Date() < end {
            s0 = status(app)
            if let w = (s0["page"] as? [String: Any])?["world"] as? [String: Any], (w["dlg"] as? Bool) == false {
                let using = w["using"] as? String ?? "", map = w["map"] as? String ?? ""
                if (w["frame"] as? Int ?? 0) > 5 || (using == "2d" && !map.isEmpty) { ready = true; break }
            }
            Thread.sleep(forTimeInterval: 0.5)
        }
        let p0 = s0["page"] as? [String: Any] ?? [:]
        let w0 = p0["world"] as? [String: Any] ?? [:]
        print("EchoIsland world: renderer = \(w0["using"] ?? "") map = \(w0["map"] ?? "") frame = \(w0["frame"] ?? "")")
        if !ready {
            attachJSON(s0, "status-timeout-world")
            shot("world-timeout")
            let err = p0["lastErr"] as? String ?? ""
            if !(w0["map"] as? String ?? "").isEmpty && err.contains("WebGL") {
                print("EchoIsland world: SKIPPED, simulator WebGL unusable: \(err)")
                app.terminate()
                throw XCTSkip("这台模拟器的 WebGL 用不了（\(err)），大地图一帧都没画出来：转屏这一项这次验证不了")
            }
            XCTFail("等了 240 秒还没到：world（\(w0)，最后一个错：\(err)）")
            app.terminate()
            return
        }
        var problems: [String] = []
        let onPad = ((s0["native"] as? [String: Any])?["pad"] as? Bool) == true
        let steps: [(String, UIDeviceOrientation, Bool)] = onPad ? [      // iPad 只有横屏：两个横向都行，竖着拿也还是横的
            ("ipad-1-landscape-left", .landscapeLeft, true),
            ("ipad-2-landscape-right", .landscapeRight, true),
            ("ipad-3-held-upright", .portrait, true),
        ] : [
            ("1-portrait", .portrait, false),
            ("2-landscape-left", .landscapeLeft, true),
            ("3-portrait-again", .portrait, false),
            ("4-landscape-right", .landscapeRight, true),
            ("5-portrait-last", .portrait, false),
        ]
        for step in steps {
            closeForeignSheets(app)                      // 盖着的系统框先关掉，再转
            XCUIDevice.shared.orientation = step.1
            let r = settleWorld(app, wide: step.2, timeout: 25)
            Thread.sleep(forTimeInterval: 2)             // 等这一帧画完再拍
            gameShot(app, "world-" + step.0)
            attachJSON(r.1, "status-world-" + step.0)
            print("EchoIsland world: \(step.0) \(r.0 ? "ok" : "BAD " + r.2)")
            if !r.0 { problems.append(step.0 + "：" + r.2) }
        }
        XCTAssertTrue(problems.isEmpty, "转屏以后大地图的画布和屏幕对不上：" + problems.joined(separator: "；"))
        app.terminate()
    }

    // ---------- 8. 课程包（tools/pack/SPEC.md §6）：echoisland:// 能用 IndexedDB 存 ArrayBuffer；从 www-test/packs 的小样装一遍、放得出声；关掉重开还在 ----------
    // 自测页 run=packs 装、放；App 关掉再开 run=packs2 看还在不在、再放一次，最后删掉小样。没过的、看情况的都列出来
    @MainActor
    func test8CoursePackInstallAndRelaunch() {
        for (i, mode) in ["packs", "packs2"].enumerated() {
            let app = launch(["-EchoSelfTest", mode])
            let s = waitStatus(app, timeout: 120, mode) { _, p in ((p["test"] as? [String: Any])?["done"] as? Bool) == true }
            let t = (s["page"] as? [String: Any])?["test"] as? [String: Any] ?? [:]
            attachJSON(t, mode + "-result")
            shot(mode)
            let items = t["items"] as? [[String: Any]] ?? []
            let bad = items.filter { ($0["ok"] as? Bool) == false }.map { "\($0["name"] ?? "?")：\($0["got"] ?? "")" }
            let warns = items.filter { ($0["ok"] as? String) == "warn" }.map { "\($0["name"] ?? "?")：\($0["got"] ?? "")" }
            if !warns.isEmpty { print("EchoIsland \(mode) warnings:\n" + warns.joined(separator: "\n")) }
            print("EchoIsland \(mode): \(t["packs"] ?? "")")
            XCTAssertEqual(t["fail"] as? Int, 0, "课程包自测（\(mode)）没过的：\n" + bad.joined(separator: "\n"))
            XCTAssertGreaterThanOrEqual(t["pass"] as? Int ?? 0, i == 0 ? 6 : 5, "课程包自测（\(mode)）真的跑了")
            app.terminate()
        }
    }
}
