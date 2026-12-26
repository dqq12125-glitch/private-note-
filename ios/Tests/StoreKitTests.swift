import XCTest
import UIKit
import StoreKit
import StoreKitTest
@testable import EchoIsland

// 订阅的真流程（StoreKit 2 + Xcode 的本地 App Store，App/Store.storekit）：商品、买、等家长批准、恢复、续费、过期、退款（通知 + 自己补查）；
// AI 加时包（消耗型）：商品、买、等服务器加好再 finish、不算「现在有效的订阅」。
// 用的是 Store.swift 本身（和原生桥给网页的一样），不弹界面（disableDialogs）、不花钱、不连苹果。
// 云上单独一步跑（.github/workflows/ios-simulator.yml「StoreKit tests」）：iOS 26.5 的模拟器上 SKTestSession 存不进配置
// （苹果的已知问题，开发者论坛 FB22237318），所以那一步挑 26.2 / 26.1 的模拟器；别的单元测试那一步跳过这个类。
// 交易签名（jws）是 Xcode 本地证书签的：手机这边算核对过，服务器那边（只认 Apple Root CA）会拒，这是对的。
// 要事件的测试先 listen()：等 Store 的 Transaction.updates 任务跑起来再买。StoreKit 只把新交易交给当时正在听的人
// （run 44526910786：批准「请求购买」后 140 毫秒交易就到了 App，那时还没人在听，事件就没了；见 Store.start() 的说明）。

@MainActor
private final class Events {
    var items: [[String: Any]] = []
}

// 诊断用：另起的监听收到了什么
private actor Lines {
    var items: [String] = []
    func add(_ s: String) { items.append(s) }
}

// 有时限的一步的结果放这里（StoreReply 带着 [String: Any]，不能直接从任务里带出来）
@MainActor
private final class Box<T> {
    var value: T?
}

// JWS 中间那段（交易本身）解出来看：服务器看到的就是它
private func jwsPayload(_ jws: String) -> [String: Any] {
    let parts = jws.split(separator: ".")
    guard parts.count == 3 else { return [:] }
    var b = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b.count % 4 != 0 { b += "=" }
    guard let d = Data(base64Encoded: b) else { return [:] }
    return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
}

final class StoreKitTests: XCTestCase {
    private let monthly = BuildConfig.iapMonthly
    private let yearly = BuildConfig.iapYearly
    private let packs = Store.list(BuildConfig.iapPacks)

    // iOS 27 起（27.0 的模拟器上，续费的 Transaction.updates 不一定响）
    private static let ios27 = ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 27, minorVersion: 0, patchVersion: 0))

    // 每个测试一个干净的本地 App Store（Store.storekit 由 project.yml 放进测试包）
    @MainActor
    private func makeSession() throws -> SKTestSession {
        let url = try XCTUnwrap(Bundle(for: StoreKitTests.self).url(forResource: "Store", withExtension: "storekit"),
                                "Store.storekit 打包进了测试包（project.yml 的 EchoIslandTests）")
        let s = try SKTestSession(contentsOf: url)
        s.resetToDefaultState()
        s.disableDialogs = true
        s.clearTransactions()
        return s
    }

    // 等到条件成立（每 0.2 秒看一次），等不到就算没过
    @MainActor
    @discardableResult
    private func waitFor(_ what: String, seconds: Double = 20, _ ok: () async -> Bool) async -> Bool {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end {
            if await ok() { return true }
            try? await Task.sleep(nanoseconds: 200_000_000)
        }
        // 到点了。主线程刚才可能被别的事卡住过（宿主 App 里的网页在加载：run 44526910786 里它查系统语音卡了主线程 47 秒），
        // 排在后面的事（比如 Transaction.updates 刚交来的那一笔）还没轮到：让它们先跑，再看最后一次
        try? await Task.sleep(nanoseconds: 500_000_000)
        if await ok() { return true }
        XCTFail("等了 \(Int(seconds)) 秒还没到：" + what)
        return false
    }

    // 问 StoreKit 的一步：到点还没回就当场失败、写明卡在哪一步（以前卡住了只看得到整个测试超时，不知道是买、是批准还是等事件）
    @MainActor
    private func step<T>(_ what: String, seconds: Double = 20, _ work: @escaping @MainActor () async -> T) async throws -> T {
        let box = Box<T>(), done = expectation(description: what), t0 = Date()
        let task = Task { @MainActor in
            box.value = await work()
            done.fulfill()
        }
        await fulfillment(of: [done], timeout: seconds)
        print("EchoIsland StoreKit step [\(what)]: \(box.value == nil ? "STUCK" : "done") after \(Int(Date().timeIntervalSince(t0) * 1000)) ms")
        if box.value == nil { task.cancel() }
        return try XCTUnwrap(box.value, "卡在这一步：" + what)
    }

    // 这个测试自己的一份「交过的退款」（不和 App 的、别的测试的混在一起）
    @MainActor
    private func freshMemory() throws -> UserDefaults {
        let name = "echo-tests-refunds-" + UUID().uuidString
        let d = try XCTUnwrap(UserDefaults(suiteName: name))
        addTeardownBlock { UserDefaults.standard.removePersistentDomain(forName: name) }
        return d
    }

    // 退款：记下来的文字放进结果里（.xcresult 里看得到，不用翻日志）
    @MainActor
    private func note(_ name: String, _ text: String) {
        print("EchoIsland StoreKit [\(name)]: \(text)")
        let a = XCTAttachment(string: text)
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    // 像 App 里一样先听着 Transaction.updates，再买（App 一打开就 start()，买的时候早就在听了）
    @MainActor
    private func listen(_ store: Store, _ events: Events) async {
        store.onEvent = { events.items.append($0) }
        let t0 = Date()
        // 对照：同一时刻起一个 background 优先级的任务（Store 以前用的就是它），看它多久才排上
        Task.detached(priority: .background) {
            print("EchoIsland StoreKit: a .background task started after \(Int(Date().timeIntervalSince(t0) * 1000)) ms")
        }
        store.start()
        await waitFor("Store 的 Transaction.updates 任务跑起来", seconds: 15) { store.listening }
        print("EchoIsland StoreKit: Store listener running after \(Int(Date().timeIntervalSince(t0) * 1000)) ms")
        try? await Task.sleep(nanoseconds: 300_000_000)      // 让它进到 StoreKit 里等下一笔
    }

    // 事件没来时打出来：本地 App Store 和 StoreKit 各自看到的交易（下次看日志分得清是交易没变、还是变了没交给 Transaction.updates）
    @MainActor
    private func dump(_ label: String, _ session: SKTestSession) async {
        var all: [String] = []
        for await r in Transaction.all {
            let t = Store.payload(r)
            all.append("\(t.id)/\(t.originalID) \(t.productID) kind=\(Store.kind(t)) revoked=\(t.revocationDate.map { "\($0)" } ?? "nil")")
        }
        var unfinished: [UInt64] = []
        for await r in Transaction.unfinished { unfinished.append(Store.payload(r).id) }
        let local = session.allTransactions().map { "\($0.identifier) \($0.productIdentifier) askToBuy=\($0.pendingAskToBuyConfirmation)" }
        print("EchoIsland StoreKit [\(label)]: Transaction.all = \(all); unfinished = \(unfinished); SKTestSession = \(local)")
    }

    // 诊断：现在新订阅一次 Transaction.updates，几秒内给了什么（开始听的时候 StoreKit 会不会补上刚才变了的交易）
    private func freshUpdates(seconds: Double) async -> [String] {
        let got = Lines()
        let t = Task.detached(priority: .userInitiated) {
            for await r in Transaction.updates {
                let tx = Store.payload(r)
                await got.add("\(tx.id) \(tx.productID) kind=\(Store.kind(tx))")
            }
        }
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        t.cancel()
        return await got.items
    }

    @MainActor
    private func buy(_ store: Store, _ id: String, _ token: UUID = UUID()) async -> StoreReply {
        return await store.buy(id, token: token.uuidString, confirmIn: nil)
    }

    // ---------- 商品 ----------

    @MainActor
    func testProductsLoad() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly)
        let r = await store.products("")
        XCTAssertTrue(r.ok, r.json)
        let list = r.body["products"] as? [[String: Any]] ?? []
        XCTAssertEqual(list.map { $0["id"] as? String ?? "" }, [monthly, yearly], "空的 = 月度、年度两个，按这个顺序")
        let mo = list.first ?? [:], yr = list.last ?? [:]
        XCTAssertEqual(mo["kind"] as? String, "monthly"); XCTAssertEqual(yr["kind"] as? String, "yearly")
        XCTAssertTrue((mo["displayPrice"] as? String ?? "").contains("8.99"), "\(mo)")
        XCTAssertTrue((yr["displayPrice"] as? String ?? "").contains("59.99"), "\(yr)")
        XCTAssertEqual(mo["price"] as? String, "8.99"); XCTAssertEqual(mo["currency"] as? String, "USD")
        XCTAssertFalse((mo["title"] as? String ?? "").isEmpty)
        XCTAssertEqual((mo["period"] as? [String: Any])?["unit"] as? String, "month")
        XCTAssertEqual((yr["period"] as? [String: Any])?["unit"] as? String, "year")
        XCTAssertEqual(mo["groupId"] as? String, yr["groupId"] as? String, "两个在同一个订阅组（换档不会两份钱）")
        XCTAssertEqual((mo["introOffer"] as? [String: Any])?["paymentMode"] as? String, "freeTrial", "月度也是 7 天免费试用（2026-12-21 老板定：两个都开）")
        XCTAssertEqual(mo["trial"] as? Bool, true)
        let intro = yr["introOffer"] as? [String: Any] ?? [:]
        XCTAssertEqual(intro["paymentMode"] as? String, "freeTrial", "年度：7 天免费试用")
        let ip = intro["period"] as? [String: Any] ?? [:]
        let unit = ip["unit"] as? String, value = ip["value"] as? Int
        XCTAssertTrue((unit == "week" && value == 1) || (unit == "day" && value == 7), "\(ip)")
        XCTAssertEqual(yr["introEligible"] as? Bool, true, "没买过：能用首次优惠")
        XCTAssertEqual(yr["trial"] as? Bool, true)
        XCTAssertEqual(r.body["missing"] as? [String], [])
        let none = await store.products("com.echoisland.app.none")
        XCTAssertTrue(none.ok)
        XCTAssertEqual(none.body["missing"] as? [String], ["com.echoisland.app.none"], "App Store 里没有的写在 missing")
    }

    // ---------- AI 加时包（消耗型）：问得到、买得到、等服务器加好再 finish、恢复购买不管它 ----------

    @MainActor
    func testTimePacks() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        XCTAssertEqual(packs.count, 2, "打包设置里默认两个加时包（App 标识 + .time60 / .time200）")
        let store = Store(monthly: monthly, yearly: yearly, packs: packs)
        let r = await store.products("")
        XCTAssertTrue(r.ok, r.json)
        let list = r.body["products"] as? [[String: Any]] ?? []
        XCTAssertEqual(list.map { $0["id"] as? String ?? "" }, [monthly, yearly] + packs, "空的 = 两个订阅 + 加时包，按这个顺序")
        let p60 = list.first { $0["id"] as? String == packs[0] } ?? [:]
        XCTAssertEqual(p60["kind"] as? String, "pack"); XCTAssertEqual(p60["type"] as? String, "Consumable")
        XCTAssertEqual(p60["price"] as? String, "4.99"); XCTAssertTrue(p60["period"] is NSNull); XCTAssertEqual(p60["trial"] as? Bool, false)
        XCTAssertEqual((list.first { $0["id"] as? String == packs[1] } ?? [:])["price"] as? String, "12.99")

        let token = UUID()
        let b = await buy(store, packs[0], token)
        XCTAssertTrue(b.ok, b.json)
        XCTAssertEqual(b.body["status"] as? String, "purchased")
        XCTAssertEqual(b.body["type"] as? String, "Consumable")
        XCTAssertTrue(b.body["expires"] is NSNull, "加时包没有到期时间")
        XCTAssertEqual(b.body["appAccountToken"] as? String, token.uuidString.lowercased())
        let p = jwsPayload(b.body["jws"] as? String ?? "")
        XCTAssertEqual(p["type"] as? String, "Consumable", "服务器从 JWS 里看得到是消耗型（cloud/src/iap.js 只收消耗型的加时包）")
        let tx = try XCTUnwrap(b.body["transactionId"] as? String)
        // 没 finish：iapPending 里有（服务器没加好之前 App 被杀了，下次打开再交）
        // 刚买完那一下 Transaction.unfinished 偶尔还是空的（Mac 上碰到过一次，连跑 20 次没再出现）：最多等 3 秒
        var pend = await store.pending()
        for _ in 0..<10 {
            if (pend.body["transactions"] as? [[String: Any]] ?? []).contains(where: { $0["transactionId"] as? String == tx }) { break }
            try await Task.sleep(nanoseconds: 300_000_000)
            pend = await store.pending()
        }
        XCTAssertTrue((pend.body["transactions"] as? [[String: Any]] ?? []).contains { $0["transactionId"] as? String == tx }, pend.json)
        // 不算「现在有效的订阅」：恢复购买不会把它再交一次
        let cur = await store.current()
        XCTAssertFalse((cur.body["entitlements"] as? [[String: Any]] ?? []).contains { $0["productId"] as? String == self.packs[0] }, cur.json)
        // 服务器加好了：finish；以后不再出现
        let f = await store.finish(tx)
        XCTAssertEqual(f.body["finished"] as? Bool, true, f.json)
        pend = await store.pending()
        XCTAssertFalse((pend.body["transactions"] as? [[String: Any]] ?? []).contains { $0["transactionId"] as? String == tx })
        // 消耗型的可以再买
        let again = await buy(store, packs[0], token)
        XCTAssertEqual(again.body["status"] as? String, "purchased", again.json)
        XCTAssertNotEqual(again.body["transactionId"] as? String, tx, "再买一次是新的一笔")
    }

    // ---------- 买：带着账号的 UUID，finish 要等网页说服务器存好了 ----------

    @MainActor
    func testBuyMonthlyCarriesTheAccountToken() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly)
        let token = UUID()
        let r = await buy(store, monthly, token)
        XCTAssertTrue(r.ok, r.json)
        XCTAssertEqual(r.body["status"] as? String, "purchased")
        XCTAssertEqual(r.body["verified"] as? Bool, true)
        XCTAssertEqual(r.body["productId"] as? String, monthly)
        XCTAssertEqual(r.body["appAccountToken"] as? String, token.uuidString.lowercased())
        XCTAssertGreaterThan(r.body["expires"] as? Int64 ?? 0, Store.ms(Date()), "订阅有到期时间、在以后")
        print("EchoIsland StoreKit: environment = \(r.body["environment"] ?? "?")")
        let jws = r.body["jws"] as? String ?? ""
        XCTAssertEqual(jws.split(separator: ".").count, 3, "JWS 是三段")
        let p = jwsPayload(jws)
        XCTAssertEqual((p["appAccountToken"] as? String)?.lowercased(), token.uuidString.lowercased(), "服务器从 JWS 里看得到账号的 UUID")
        XCTAssertEqual(p["bundleId"] as? String, Bundle.main.bundleIdentifier)
        XCTAssertEqual(p["productId"] as? String, monthly)
        let tx = try XCTUnwrap(r.body["transactionId"] as? String)
        XCTAssertNotNil(UInt64(tx), "编号是数字写成的字符串")

        // 还没 finish：iapPending 列得出来（App 被杀了下次从这里补）
        // 刚买完那一下，本地商店的交易列表有时还是空的（2026-12-23 在忙的机器上 12 次里 3 次，最晚 0.21 秒后才有，Transaction.all 也一样），所以等一等再看
        var pend = await store.pending()
        await waitFor("iapPending 列出刚买的这一笔", seconds: 5) {
            pend = await store.pending()
            return (pend.body["transactions"] as? [[String: Any]] ?? []).contains { $0["transactionId"] as? String == tx }
        }
        // 网页说服务器存好了：finish；再来一次说没有这一笔（不算错）
        let f = await store.finish(tx)
        XCTAssertEqual(f.body["finished"] as? Bool, true, f.json)
        let again = await store.finish(tx)
        XCTAssertTrue(again.ok); XCTAssertEqual(again.body["finished"] as? Bool, false)
        pend = await store.pending()
        XCTAssertFalse((pend.body["transactions"] as? [[String: Any]] ?? []).contains { $0["transactionId"] as? String == tx })
        // 有效的订阅里有它
        let cur = await store.current()
        let ent = cur.body["entitlements"] as? [[String: Any]] ?? []
        XCTAssertTrue(ent.contains { $0["productId"] as? String == monthly && ($0["jws"] as? String ?? "").count > 100 }, cur.json)
    }

    // 网页收到同一笔两次、或者同一个 iapFinish 回调了两次：StoreKit 只 finish 一次，两个请求都要有结果。
    @MainActor
    func testDuplicateFinishOnlyFinishesOnce() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly)
        let bought = await buy(store, monthly)
        XCTAssertEqual(bought.body["status"] as? String, "purchased", bought.json)
        let tx = try XCTUnwrap(bought.body["transactionId"] as? String)
        // 和上面 testBuyMonthly… 一样：刚买完那一下本地商店的名单可能还是空的，这时收尾会落空。先等它出现
        // （App 里收尾以前要先等服务器存好，隔着一次网络；真落空了，下次打开 iapPending 会再列出来补）
        await waitFor("iapPending 列出刚买的这一笔", seconds: 5) {
            let now = await store.pending()
            return (now.body["transactions"] as? [[String: Any]] ?? []).contains { $0["transactionId"] as? String == tx }
        }

        let first = Task { @MainActor in await store.finish(tx) }
        let second = Task { @MainActor in await store.finish(tx) }
        let replies = [await first.value, await second.value]
        XCTAssertEqual(replies.filter { $0.body["finished"] as? Bool == true }.count, 1, "只有一个请求真正 finish")
        XCTAssertEqual(replies.filter { $0.body["finished"] as? Bool == false }.count, 1, "重复的那个也要当场回话")
        XCTAssertTrue(replies.contains {
            let why = $0.body["reason"] as? String
            return why == "already-finishing" || why == "not-unfinished"
        })
        // 收尾以后，StoreKit 的「没收尾」名单不一定当场就更新（模拟器上两遍里有一遍还在）：等它没了为止，一直在才算错
        await waitFor("收尾的那一笔从「没收尾」的名单里去掉", seconds: 10) {
            let left = await store.pending()
            return !(left.body["transactions"] as? [[String: Any]] ?? []).contains { $0["transactionId"] as? String == tx }
        }
    }

    // ---------- 请求购买（家长批准）：先回 pending，批准以后从 Transaction.updates 来 ----------

    @MainActor
    func testAskToBuyIsPendingThenArrivesAsAnEvent() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        session.askToBuyEnabled = true
        let store = Store(monthly: monthly, yearly: yearly)
        let events = Events()
        await listen(store, events)
        defer { store.stop() }
        let token = UUID()
        let r = try await step("买：要回 pending") { await self.buy(store, self.monthly, token) }
        XCTAssertTrue(r.ok, r.json)
        XCTAssertEqual(r.body["status"] as? String, "pending", "要等家长批准")
        // 回了 pending，那一笔不一定马上就列得出来：等它出现再批准
        await waitFor("本地 App Store 里出现等批准的那一笔", seconds: 10) { session.allTransactions().contains { $0.pendingAskToBuyConfirmation } }
        let waiting = session.allTransactions().first { $0.pendingAskToBuyConfirmation }
        try session.approveAskToBuyTransaction(identifier: try XCTUnwrap(waiting, "本地 App Store 里有一笔等批准的").identifier)
        let arrived = await waitFor("家长批准以后，这一笔从 Transaction.updates 发给网页（echo-iap）") {
            events.items.contains { $0["productId"] as? String == self.monthly && $0["kind"] as? String == "purchase" }
        }
        if !arrived {
            await dump("ask-to-buy", session)
            // 事件没来时玩家还有一条路：下次打开网页问 iapPending。那条路通不通也记下来
            let pend = await store.pending()
            note("ask-to-buy", "no event from Transaction.updates; iapPending = \(pend.json.prefix(400))")
        }
        let e = events.items.first { $0["productId"] as? String == monthly } ?? [:]
        XCTAssertEqual(e["appAccountToken"] as? String, token.uuidString.lowercased(), "批准以后还是这个账号的")
        XCTAssertEqual(e["verified"] as? Bool, true)
        if let tx = e["transactionId"] as? String { _ = await store.finish(tx) }
    }

    // ---------- 恢复购买 ----------

    @MainActor
    func testRestoreListsTheSubscription() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly)
        let r = await buy(store, yearly)
        XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
        if let tx = r.body["transactionId"] as? String { _ = await store.finish(tx) }
        let back = await store.restore()
        XCTAssertTrue(back.ok, back.json)
        print("EchoIsland StoreKit: AppStore.sync() in the test store: synced = \(back.body["synced"] ?? "?") \(back.body["syncError"] ?? "")")
        let ent = back.body["entitlements"] as? [[String: Any]] ?? []
        XCTAssertTrue(ent.contains { $0["productId"] as? String == yearly }, "恢复以后列得出年度订阅：\(back.json)")
    }

    // ---------- 续费、过期（本地 App Store 的时间控制） ----------
    // 续费也是两条路：苹果当场通知（Transaction.updates）、网页打开时自己问（iapPending：还没 finish 的都在）。
    // 前一条 iOS 26 上一定要响，27 起只记下来（和下面的退款一样）；后一条一定要通

    @MainActor
    func testRenewalThenExpiry() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly)
        let events = Events()
        await listen(store, events)
        defer { store.stop() }
        let r = await buy(store, monthly)
        XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
        let first = try XCTUnwrap(r.body["transactionId"] as? String), original = try XCTUnwrap(r.body["originalId"] as? String)
        _ = await store.finish(first)

        try session.forceRenewalOfSubscription(productIdentifier: monthly)
        let isRenewal: ([String: Any]) -> Bool = { $0["originalId"] as? String == original && $0["transactionId"] as? String != first }
        // 第一条路：App 开着，苹果当场通知。等 8 秒，来没来都记下来
        let end = Date().addingTimeInterval(8)
        while Date() < end && !events.items.contains(where: isRenewal) { try? await Task.sleep(nanoseconds: 200_000_000) }
        let told = events.items.first(where: isRenewal)
        if let e = told {
            note("renewal-updates", "Transaction.updates delivered the renewal on iOS \(UIDevice.current.systemVersion)")
            XCTAssertEqual(e["kind"] as? String, "renewal", "\(e)")
            XCTAssertFalse((e["jws"] as? String ?? "").isEmpty, "续费的 jws 也交给服务器")
        } else {
            await dump("renewal", session)
            note("renewal-updates", "Transaction.updates did NOT deliver the renewal on iOS \(UIDevice.current.systemVersion)")
        }
        if !StoreKitTests.ios27 { XCTAssertNotNil(told, "iOS 26 上苹果当场通知的续费要发给网页") }

        // 第二条路：网页打开时问 iapPending。还没 finish，所以第一条路来过也照样列得出来
        var listed: [String: Any] = [:]
        await waitFor("网页问 iapPending，列得出续费的那一笔") {
            let r = await store.pending()
            listed = (r.body["transactions"] as? [[String: Any]] ?? []).first(where: isRenewal) ?? [:]
            return !listed.isEmpty
        }
        XCTAssertEqual(listed["kind"] as? String, "renewal", "\(listed)")
        XCTAssertFalse((listed["jws"] as? String ?? "").isEmpty, "续费的 jws 也交给服务器")
        let second = try XCTUnwrap(listed["transactionId"] as? String, "续费的那一笔有编号")
        if let e = told { XCTAssertEqual(e["transactionId"] as? String, second, "两条路说的是同一笔") }
        _ = await store.finish(second)
        await waitFor("有效的订阅换成续费的那一笔") {
            let ent = await store.entitlements()
            return ent.contains { $0["productId"] as? String == self.monthly && $0["transactionId"] as? String == second }
        }

        try session.expireSubscription(productIdentifier: monthly)
        await waitFor("过期以后不再算有效") {
            let ent = await store.entitlements()
            return !ent.contains { $0["productId"] as? String == self.monthly }
        }
    }

    // ---------- 退款（撤销）：网页一定要知道，kind = revoked ----------
    // 两条路：苹果当场通知（Transaction.updates）、自己补查（Store.sweep：网页打开时、从后台回来时、在前台每 10 分钟）。
    // 两条都要通；交给服务器以后不再发第二遍

    @MainActor
    func testRefundArrivesAsRevokedEvent() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let memory = try freshMemory()
        let store = Store(monthly: monthly, yearly: yearly, memory: memory)
        store.sweepEvery = 0
        let events = Events()
        await listen(store, events)
        defer { store.stop() }
        let r = await buy(store, monthly)
        XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
        let tx = try XCTUnwrap(r.body["transactionId"] as? String)
        _ = await store.finish(tx)
        let local = try XCTUnwrap(session.allTransactions().filter { $0.productIdentifier == monthly }.max { $0.purchaseDate < $1.purchaseDate },
                                  "本地 App Store 里有这一笔")
        // 隔几秒再退：刚 finish 就退，iOS 27.0 的模拟器常常不送 Transaction.updates（2026-12-23 对照过：马上退 17 次里 11 次没送，隔 3 秒 6 次都送了）
        try? await Task.sleep(nanoseconds: 3_000_000_000)
        try session.refundTransaction(identifier: local.identifier)
        // 第一条路：这时候网页还没问过 iapPending，补查还没开始，来的只会是 Transaction.updates 的。等 8 秒，来没来都记下来
        let refunded: @MainActor () -> [[String: Any]] = { events.items.filter { $0["productId"] as? String == self.monthly && $0["kind"] as? String == "revoked" } }
        let end = Date().addingTimeInterval(8)
        while Date() < end && refunded().isEmpty { try? await Task.sleep(nanoseconds: 200_000_000) }
        let byUpdates = !refunded().isEmpty
        if !byUpdates {
            await dump("refund", session)
            let fresh = await freshUpdates(seconds: 3)
            note("refund-updates", "Transaction.updates did NOT deliver the refund on iOS \(UIDevice.current.systemVersion); a fresh listener got \(fresh)")
        } else {
            note("refund-updates", "Transaction.updates delivered the refund on iOS \(UIDevice.current.systemVersion)")
        }
        XCTAssertTrue(byUpdates, "苹果当场通知的退款要发给网页（received 别多吞）")

        // 第二条路：网页打开了（问 iapPending）→ 补查 → 同样的事件。网页还没说交好了，所以第一条路来过也照样再发
        events.items = []
        _ = await store.pending()
        await waitFor("补查把退款发给网页，kind = revoked") { !refunded().isEmpty }
        let e = refunded().first ?? [:]
        XCTAssertEqual(e["transactionId"] as? String, tx)
        XCTAssertGreaterThan(e["revoked"] as? Int64 ?? 0, 0, "带撤销时间")
        XCTAssertNotNil(jwsPayload(e["jws"] as? String ?? "")["revocationDate"], "服务器从 jws 里看得到撤销时间")

        // 没交成（没网）：回到前台再发；交好了（iapFinish）：回到前台、关掉重开都不再发
        try? await Task.sleep(nanoseconds: 500_000_000)      // 上一遍查完
        events.items = []
        await store.sweep()
        XCTAssertEqual(refunded().count, 1, "还没交成：回到前台再发一次")
        _ = await store.finish(tx)
        events.items = []
        await store.sweep()
        XCTAssertEqual(refunded().count, 0, "交好了就不再发")
        let reopened = Store(monthly: monthly, yearly: yearly, memory: memory), later = Events()
        reopened.onEvent = { later.items.append($0) }
        _ = await reopened.pending()
        try? await Task.sleep(nanoseconds: 1_500_000_000)
        XCTAssertFalse(later.items.contains { $0["kind"] as? String == "revoked" }, "关掉重开也不再发")
        // 换了一台新手机（没记过）：再交一次，服务器才一定知道（要不要对玩家说一句由网页定）
        let phone = Store(monthly: monthly, yearly: yearly, memory: try freshMemory()), there = Events()
        phone.onEvent = { there.items.append($0) }
        _ = await phone.pending()
        await waitFor("新手机上再交一次") { there.items.contains { $0["kind"] as? String == "revoked" && $0["transactionId"] as? String == tx } }

        await waitFor("退了款不再算有效") {
            let ent = await store.entitlements()
            return !ent.contains { $0["productId"] as? String == self.monthly }
        }
    }

    // 网页还没来问过（没打开、没登录）：有退款也不发、不算查过；网页一来问就发，只发一次
    @MainActor
    func testSweepWaitsForThePage() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let first = Store(monthly: monthly, yearly: yearly, memory: try freshMemory())
        let r = await buy(first, monthly)
        XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
        let tx = try XCTUnwrap(r.body["transactionId"] as? String)
        _ = await first.finish(tx)
        let local = try XCTUnwrap(session.allTransactions().first { $0.productIdentifier == self.monthly }, "本地 App Store 里有这一笔")
        try session.refundTransaction(identifier: local.identifier)
        // 先等 StoreKit 自己看得到这笔退款，下面的「一个都没发」才说明问题
        await waitFor("Transaction.all 里已经是撤销的") {
            for await v in Transaction.all where Store.payload(v).revocationDate != nil { return true }
            return false
        }
        let store = Store(monthly: monthly, yearly: yearly, memory: try freshMemory()), events = Events()      // 不 start()：来的只会是补查的
        store.onEvent = { events.items.append($0) }
        await store.sweep()
        await store.sweep(force: true)
        XCTAssertEqual(events.items.count, 0, "网页还没来问：不发")
        _ = await store.pending()
        await waitFor("网页来问了：发") { !events.items.isEmpty }
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        XCTAssertEqual(events.items.count, 1, "只发一次")
        XCTAssertEqual(events.items.first?["kind"] as? String, "revoked")
        XCTAssertEqual(events.items.first?["transactionId"] as? String, tx)
    }

    // 加时包退款：finish 过的消耗型平时不在 Transaction.all 里，退了款的在（苹果文档写的；所以 Info.plist 不用加那个键）
    @MainActor
    func testRefundedTimePackIsFound() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly, packs: packs, memory: try freshMemory()), events = Events()
        store.onEvent = { events.items.append($0) }
        let r = await buy(store, packs[0])
        XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
        let tx = try XCTUnwrap(r.body["transactionId"] as? String)
        _ = await store.finish(tx)
        let local = try XCTUnwrap(session.allTransactions().first { $0.productIdentifier == self.packs[0] }, "本地 App Store 里有这一笔")
        try session.refundTransaction(identifier: local.identifier)
        store.sweepEvery = 0
        _ = await store.pending()
        let found = await waitFor("补查到加时包的退款") {
            await store.sweep()
            return events.items.contains { $0["transactionId"] as? String == tx && $0["kind"] as? String == "revoked" }
        }
        if !found { await dump("pack-refund", session) }
        let e = events.items.first { $0["kind"] as? String == "revoked" } ?? [:]
        XCTAssertEqual(e["type"] as? String, "Consumable", "网页按 type 知道是加时包")
    }

    // ── 只靠手机，退款什么时候知道（2026-12-23）：一直开着 / 切到后台再回来 / 关掉重开。会员和加时包都看 ──

    // 买一个会员、一个加时包，都交好（finish），回来两笔的编号
    @MainActor
    private func buyBoth(_ store: Store, _ token: UUID) async throws -> (sub: String, pack: String) {
        var ids: [String] = [], jws: [String] = []
        for id in [monthly, packs[0]] {
            let r = await buy(store, id, token)
            XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
            ids.append(try XCTUnwrap(r.body["transactionId"] as? String))
            jws.append(r.body["jws"] as? String ?? "")
            _ = await store.finish(ids.last!)
        }
        note("bought-jws", jws.joined(separator: "\n"))
        return (ids[0], ids[1])
    }

    // 退一笔，等到 StoreKit 自己看得到（下面「没发」才说明问题），再等 seconds 秒看 Transaction.updates 送不送来：回来的是隔了多久（毫秒），nil = 没送来
    @MainActor
    private func refund(_ session: SKTestSession, _ id: String, _ events: Events, seconds: Double) async throws -> Int? {
        let local = try XCTUnwrap(session.allTransactions().first { String($0.identifier) == id }, "本地 App Store 里有这一笔")
        let t0 = Date()
        try session.refundTransaction(identifier: local.identifier)
        await waitFor("Transaction.all 里是撤销的") {
            for await v in Transaction.all where String(Store.payload(v).id) == id && Store.payload(v).revocationDate != nil { return true }
            return false
        }
        while Date().timeIntervalSince(t0) < seconds {
            if revokedIds(events).contains(id) { return Int(Date().timeIntervalSince(t0) * 1000) }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        return nil
    }

    @MainActor
    private func revokedIds(_ e: Events) -> Set<String> {
        Set(e.items.filter { $0["kind"] as? String == "revoked" }.compactMap { $0["transactionId"] as? String })
    }

    // 一直开着、还没到 10 分钟：只能等 Transaction.updates。会员的退款会送来；加时包的在 iOS 27.0 的模拟器上从来没送来过，只记下来。
    // 关掉重开：网页一问 iapPending 就查全部交易，两笔都发给网页，不受「10 分钟查一次」管
    @MainActor
    func testRefundIsFoundOnTheNextOpen() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let memory = try freshMemory()
        let store = Store(monthly: monthly, yearly: yearly, packs: packs, memory: memory), events = Events()
        await listen(store, events)
        let tx = try await buyBoth(store, UUID())
        _ = await store.pending()                            // 打开 App 那一次已经查过了
        try? await Task.sleep(nanoseconds: 5_000_000_000)
        events.items = []
        let pack = try await refund(session, tx.pack, events, seconds: 10), sub = try await refund(session, tx.sub, events, seconds: 10)
        note("refund-while-open", "iOS \(UIDevice.current.systemVersion), app still open, Transaction.updates within 10 s: time pack \(pack.map { "\($0) ms" } ?? "never"), subscription \(sub.map { "\($0) ms" } ?? "never")")
        XCTAssertNotNil(sub, "一直开着：会员的退款苹果当场通知")
        store.stop()

        let again = Store(monthly: monthly, yearly: yearly, packs: packs, memory: memory), later = Events()
        again.onEvent = { later.items.append($0) }
        _ = await again.pending()
        await waitFor("关掉重开：会员和加时包的退款都发给网页") { revokedIds(later) == [tx.sub, tx.pack] }
        note("refund-jws", later.items.filter { $0["kind"] as? String == "revoked" }.compactMap { $0["jws"] as? String }.joined(separator: "\n"))
    }

    // 切到后台再回来：走 App 自己的 SceneDelegate → Store.shared，10 分钟的限制不改。
    // 拉控制中心（没进后台）不查；真的进过后台就查，两笔都发；没交成（没网）的下次回来再发，交好了就不再发；退出登录了不查
    @MainActor
    func testRefundIsFoundWhenTheAppComesBack() async throws {
        let session = try makeSession()
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first { $0.delegate is SceneDelegate }, "App 自己的画面开着")
        let delegate = try XCTUnwrap(scene.delegate as? SceneDelegate)
        let shared = Store.shared, page = shared.onEvent, ask = shared.signedIn
        let told = UserDefaults.standard.object(forKey: Store.toldName)
        defer {
            shared.onEvent = page
            shared.signedIn = ask
            if let told { UserDefaults.standard.set(told, forKey: Store.toldName) } else { UserDefaults.standard.removeObject(forKey: Store.toldName) }
            session.clearTransactions()
        }
        XCTAssertEqual(shared.sweepEvery, 600, "10 分钟")
        let events = Events()
        var signed = true
        shared.onEvent = { events.items.append($0) }
        shared.signedIn = { signed }
        let tx = try await buyBoth(shared, UUID())
        _ = await shared.pending()
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        for id in [tx.sub, tx.pack] { _ = try await refund(session, id, events, seconds: 3) }
        let away: @MainActor (Bool) async -> Void = { background in
            events.items = []                                // 前面的是 Transaction.updates 送来的，下面只看补查的
            delegate.sceneWillResignActive(scene)
            if background { delegate.sceneDidEnterBackground(scene) }
            delegate.sceneDidBecomeActive(scene)
            try? await Task.sleep(nanoseconds: 2_000_000_000)
        }
        let n = shared.looks
        await away(false)
        XCTAssertEqual(shared.looks, n, "拉了下控制中心，离上次查不到 10 分钟：不查")
        XCTAssertEqual(events.items.count, 0)
        await away(true)
        XCTAssertEqual(revokedIds(events), [tx.sub, tx.pack], "从后台回来：会员和加时包的退款都发给网页")
        XCTAssertEqual(events.items.count, 2, "一笔只发一次")
        await away(false)
        XCTAssertEqual(events.items.count, 0, "进过后台只算一次，后面拉控制中心照旧不查")
        await away(true)
        XCTAssertEqual(revokedIds(events), [tx.sub, tx.pack], "网页没说交好（没网）：下次回来两笔都再发")
        _ = await shared.finish(tx.pack)
        await away(true)
        XCTAssertEqual(revokedIds(events), [tx.sub], "加时包交好了不再发，会员的还发")
        signed = false
        let m = shared.looks
        await away(true)
        XCTAssertEqual(shared.looks, m, "退出登录了：不查")
        signed = true
        await away(true)
        XCTAssertEqual(revokedIds(events), [tx.sub], "登录着回来：没交好的那笔还在")
        _ = await shared.finish(tx.sub)
        await away(true)
        XCTAssertEqual(events.items.count, 0, "都交好了：不再发")
        XCTAssertEqual(shared.clocks, 1, "来回切了好几次，只有一个计时器")
    }

    // 一直在前台：到点自己查（这里把 10 分钟改成 2 秒）。不听 Transaction.updates，来的只会是补查的。
    // 离开前台就停；来回切只有一个计时器；没登录到点也不查，登录以后（网页来问 iapPending）马上查
    @MainActor
    func testRefundIsFoundWhileTheAppStaysOpen() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly, packs: packs, memory: try freshMemory()), events = Events()
        var signed = false, asks = 0
        store.sweepEvery = 2
        store.onEvent = { events.items.append($0) }
        store.signedIn = { asks += 1; return signed }
        let tx = try await buyBoth(store, UUID())
        for id in [tx.sub, tx.pack] { _ = try await refund(session, id, events, seconds: 0) }

        // 没登录：网页没来问过 → 一遍都不查
        store.appActive(back: false)
        try? await Task.sleep(nanoseconds: 3_000_000_000)
        store.appActive(back: true)
        try? await Task.sleep(nanoseconds: 3_000_000_000)
        XCTAssertEqual(store.looks, 0, "没登录：到点、从后台回来都不查")
        XCTAssertEqual(events.items.count, 0)
        // 登录了：网页来问 iapPending → 马上查
        signed = true
        _ = await store.pending()
        await waitFor("登录以后：两笔退款都发给网页") { revokedIds(events) == [tx.sub, tx.pack] }
        XCTAssertEqual(events.items.count, 2, "一笔只发一次")

        // 交好一笔、另一笔没交成：到点再发没交成的那笔
        _ = await store.finish(tx.sub)
        events.items = []
        await waitFor("到点自己查：没交成的再发") { revokedIds(events) == [tx.pack] }

        // 退出登录：到点问一下网页，不查
        try? await Task.sleep(nanoseconds: 500_000_000)
        signed = false
        let n = store.looks, q = asks
        try? await Task.sleep(nanoseconds: 5_000_000_000)
        XCTAssertEqual(store.looks, n, "退出登录了：到点不查")
        XCTAssertTrue((1...3).contains(asks - q), "5 秒里到点两次左右，没有一直转：\(asks - q)")
        signed = true

        // 离开前台：停。来回切几次：还是一个计时器
        store.appInactive()
        try? await Task.sleep(nanoseconds: 500_000_000)
        XCTAssertEqual(store.clocks, 0, "离开前台：计时器停了")
        let m = store.looks
        try? await Task.sleep(nanoseconds: 3_000_000_000)
        XCTAssertEqual(store.looks, m, "不在前台：不查")
        for _ in 0..<5 { store.appActive(back: false) }
        store.appInactive()
        for _ in 0..<5 { store.appActive(back: false) }
        try? await Task.sleep(nanoseconds: 5_000_000_000)
        XCTAssertEqual(store.clocks, 1, "回来：只有一个计时器")
        XCTAssertTrue((2...4).contains(store.looks - m), "5 秒里查两三遍：\(store.looks - m)")
        store.stop()
        try? await Task.sleep(nanoseconds: 500_000_000)
        XCTAssertEqual(store.clocks, 0)
    }

    // 正在付款：不插进去查（回到前台、到点、网页来问都一样），付完补上
    @MainActor
    func testRefundCheckWaitsForThePurchase() async throws {
        let session = try makeSession()
        defer { session.clearTransactions() }
        let store = Store(monthly: monthly, yearly: yearly, packs: packs, memory: try freshMemory()), events = Events()
        store.onEvent = { events.items.append($0) }
        let tx = try await buyBoth(store, UUID())
        _ = await store.pending()
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        _ = try await refund(session, tx.pack, events, seconds: 0)
        let n = store.looks
        let paying = Task { @MainActor in await self.buy(store, self.packs[1]) }
        while !store.buying { await Task.yield() }
        await store.sweep(force: true)
        XCTAssertTrue(store.buying, "还在付款")
        XCTAssertEqual(store.looks, n, "付款的时候不查")
        XCTAssertEqual(events.items.count, 0)
        let r = await paying.value
        XCTAssertEqual(r.body["status"] as? String, "purchased", r.json)
        await waitFor("付完了补查：退款发给网页") { revokedIds(events) == [tx.pack] }
        XCTAssertEqual(store.looks, n + 1, "只补一遍")
    }

    // 问网页登没登录：Bridge 接上了、是 / 不是传得回来；网页没开好（没有 EchoAccount）当没登录。
    // 单元测试里不打开游戏，这里放一个假的 EchoAccount；同一句话在真的网页里对不对，tests/account.test.js 第 16 段查
    @MainActor
    func testAsksThePageWhetherSomeoneIsSignedIn() async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first { $0.delegate is SceneDelegate }, "App 自己的画面开着")
        let game = try XCTUnwrap((scene.delegate as? SceneDelegate)?.window?.rootViewController as? GameViewController)
        let ask = try XCTUnwrap(Store.shared.signedIn, "Bridge 接上了")
        defer { game.runJS("delete window.EchoAccount") }
        for (js, want) in [("delete window.EchoAccount", false), ("window.EchoAccount = { signed: () => true }", true), ("window.EchoAccount = { signed: () => false }", false)] {
            game.runJS(js)
            var got = await ask()
            // 网页 5 秒没回话按设计当没登录；云端的旧机器就是这么慢（12-25 红过一次），再问几次
            for _ in 0..<5 where got != want { got = await ask() }
            XCTAssertEqual(got, want, js)
        }
    }
}
