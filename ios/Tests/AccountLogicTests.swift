import XCTest
import StoreKit
import AuthenticationServices
@testable import EchoIsland

// 订阅和「通过 Apple 登录」里不碰 App Store、不弹界面的那一层：参数检查、结果怎么回给网页。
// 真的买、续费、退款在 StoreKitTests.swift（要本地的 App Store，云上单独一步、指定模拟器的系统版本跑）。

private func parse(_ json: String) -> [String: Any] {
    return (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] ?? [:]
}

// AppleSignIn 回给网页的话记在这里（回调是 @MainActor @Sendable 的）
@MainActor
private final class Answers {
    var items: [(Bool, [String: Any])] = []
}

final class StoreLogicTests: XCTestCase {
    func testProductIds() {
        XCTAssertTrue(Store.okId("com.echoisland.app.premium.monthly"))
        XCTAssertTrue(Store.okId("premium_yearly_2026"))
        XCTAssertFalse(Store.okId(""))
        XCTAssertFalse(Store.okId("com.echoisland app"))
        XCTAssertFalse(Store.okId("a,b"))
        XCTAssertFalse(Store.okId("../x"))
        XCTAssertFalse(Store.okId(String(repeating: "a", count: 101)))
    }

    // 买的四种结果分得开：取消、等家长批准都是 ok + status，网页不当出错
    func testPurchaseOutcomes() {
        let c = Store.outcome(Product.PurchaseResult.userCancelled)
        XCTAssertTrue(c.ok); XCTAssertEqual(c.body["status"] as? String, "cancelled")
        let p = Store.outcome(Product.PurchaseResult.pending)
        XCTAssertTrue(p.ok); XCTAssertEqual(p.body["status"] as? String, "pending")
        let thrown = Store.outcome(error: StoreKitError.userCancelled)
        XCTAssertTrue(thrown.ok, "有的系统版本取消是抛错：也按 cancelled 回")
        XCTAssertEqual(thrown.body["status"] as? String, "cancelled")
        let net = Store.outcome(error: StoreKitError.networkError(URLError(.notConnectedToInternet)))
        XCTAssertFalse(net.ok); XCTAssertEqual(net.body["error"] as? String, "network")
        XCTAssertEqual(Store.code(StoreKitError.notAvailableInStorefront), "storefront")
        XCTAssertEqual(Store.code(Product.PurchaseError.productUnavailable), "purchase")
        let j = parse(StoreReply.fail("bad-token", "x").json)
        XCTAssertEqual(j["error"] as? String, "bad-token"); XCTAssertEqual(j["message"] as? String, "x")
    }

    // 交易是哪一种（echo-iap 事件和 iapPending 里的 kind）。Transaction 造不出来，喂字段：
    // 退款最先判（退了款的订阅可能同时已经过期、换过档、是续费的那一笔，网页都要按撤销收回会员），再过期、换档，最后看是不是第一笔
    func testTransactionKinds() {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        let past = now.addingTimeInterval(-60), later = now.addingTimeInterval(30 * 86_400)
        XCTAssertEqual(Store.kind(revoked: past, expires: later, upgraded: false, id: 7, originalId: 7, now: now), "revoked", "退款：订阅还没到期也是撤销")
        XCTAssertEqual(Store.kind(revoked: past, expires: past, upgraded: true, id: 8, originalId: 7, now: now), "revoked", "退款优先于过期、换档、续费")
        XCTAssertEqual(Store.kind(revoked: now, expires: nil, upgraded: false, id: 0, originalId: 0, now: now), "revoked", "家庭共享被收回（没有到期时间）也是撤销")
        XCTAssertEqual(Store.kind(revoked: nil, expires: past, upgraded: false, id: 8, originalId: 7, now: now), "expired")
        XCTAssertEqual(Store.kind(revoked: nil, expires: later, upgraded: true, id: 8, originalId: 7, now: now), "upgraded")
        XCTAssertEqual(Store.kind(revoked: nil, expires: later, upgraded: false, id: 7, originalId: 7, now: now), "purchase", "第一笔（包括家长批准了的「请求购买」）")
        XCTAssertEqual(Store.kind(revoked: nil, expires: later, upgraded: false, id: 8, originalId: 7, now: now), "renewal")
        XCTAssertEqual(Store.kind(revoked: nil, expires: nil, upgraded: false, id: 0, originalId: 0, now: now), "purchase", "本地 App Store 的编号从 0 开始也认得")
    }

    // AI 加时包：打包设置里的逗号列表拆开；商品分类（订阅优先，写了的或者 App Store 说是消耗型的算加时包）
    func testPackIdsAndKinds() {
        XCTAssertEqual(Store.list(" a.time60, b.time200,,"), ["a.time60", "b.time200"])
        XCTAssertEqual(Store.list(""), [])
        let m = "x.premium.monthly", y = "x.premium.yearly", packs = ["x.time60", "x.time200"]
        XCTAssertEqual(Store.kindOf(id: m, consumable: false, monthly: m, yearly: y, packs: packs), "monthly")
        XCTAssertEqual(Store.kindOf(id: y, consumable: false, monthly: m, yearly: y, packs: packs), "yearly")
        XCTAssertEqual(Store.kindOf(id: "x.time200", consumable: false, monthly: m, yearly: y, packs: packs), "pack")
        XCTAssertEqual(Store.kindOf(id: "x.other", consumable: true, monthly: m, yearly: y, packs: packs), "pack", "没写进打包设置、但 App Store 说是消耗型的")
        XCTAssertEqual(Store.kindOf(id: "x.other", consumable: false, monthly: m, yearly: y, packs: packs), "")
    }

    // 还没开始听：listening 是 false；stop() 以后也是
    @MainActor
    func testListenerFlag() async {
        let s = Store(monthly: "com.echoisland.app.premium.monthly", yearly: "com.echoisland.app.premium.yearly")
        XCTAssertFalse(s.listening)
        s.start()
        s.stop()
        XCTAssertFalse(s.listening, "叫停以后不算在听（晚到的任务也不会再把它改回 true）")
        try? await Task.sleep(nanoseconds: 300_000_000)
        XCTAssertFalse(s.listening)
    }

    // 参数不对：当场回，不去问 App Store
    @MainActor
    func testBadArgumentsAnswerWithoutTheStore() async {
        let s = Store(monthly: "com.echoisland.app.premium.monthly", yearly: "com.echoisland.app.premium.yearly")
        var r = await s.buy("com.echoisland.app.premium.monthly", token: "not-a-uuid", confirmIn: nil)
        XCTAssertFalse(r.ok); XCTAssertEqual(r.body["error"] as? String, "bad-token", "没有账号的 UUID 不买（买了服务器对不上账号）")
        r = await s.buy("com.echoisland.app.premium.monthly", token: "", confirmIn: nil)
        XCTAssertEqual(r.body["error"] as? String, "bad-token")
        r = await s.buy("bad id", token: UUID().uuidString, confirmIn: nil)
        XCTAssertEqual(r.body["error"] as? String, "bad-product")
        r = await s.products("ok.id,bad id")
        XCTAssertEqual(r.body["error"] as? String, "bad-product")
        r = await s.finish("12ab")
        XCTAssertEqual(r.body["error"] as? String, "bad-id")
        r = await s.manage(in: nil)
        XCTAssertEqual(r.body["error"] as? String, "no-scene")
    }
}

final class AppleSignInTests: XCTestCase {
    func testNonceHashAndRules() {
        // 已知答案：SHA-256("abc")；服务器拿原文算一遍和 identityToken 里的比
        XCTAssertEqual(AppleSignIn.sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        XCTAssertTrue(AppleSignIn.okNonce("0123456789abcdef"))
        XCTAssertFalse(AppleSignIn.okNonce("short"))
        XCTAssertFalse(AppleSignIn.okNonce("0123456789 abcdef"), "不许空格")
        XCTAssertFalse(AppleSignIn.okNonce(String(repeating: "x", count: 257)))
    }

    func testErrorsTheWebCanTellApart() {
        let cancel = AppleSignIn.errorResult(ASAuthorizationError(.canceled))
        XCTAssertTrue(cancel.0, "自己点了取消不算出错")
        XCTAssertEqual(parse(cancel.1)["cancelled"] as? Bool, true)
        let failed = AppleSignIn.errorResult(ASAuthorizationError(.failed))
        XCTAssertFalse(failed.0); XCTAssertEqual(parse(failed.1)["error"] as? String, "failed")
        let unknown = parse(AppleSignIn.errorResult(ASAuthorizationError(.unknown)).1)
        XCTAssertEqual(unknown["error"] as? String, "unknown"); XCTAssertEqual(unknown["code"] as? Int, 1000)
        XCTAssertNotNil(unknown["hint"], "1000 号带一句原因（没有权限 / 没登录 Apple 账户）")
        XCTAssertEqual(AppleSignIn.stateName(.revoked), "revoked")
        XCTAssertEqual(AppleSignIn.stateName(.authorized), "authorized")
    }

    // 没带权限的包（云上的模拟器包）：当场回 unavailable，不碰系统、不崩
    @MainActor
    func testUnsignedBuildSaysNotAvailable() {
        let got = Answers()
        let a = AppleSignIn { nil }
        // 参数不对：哪个包都当场回
        a.signIn(nonce: "") { ok, json in got.items.append((ok, parse(json))) }
        a.credentialState(user: "") { ok, json in got.items.append((ok, parse(json))) }
        XCTAssertEqual(got.items.count, 2, "当场回的")
        XCTAssertEqual(got.items[0].1["error"] as? String, "bad-nonce")
        XCTAssertEqual(got.items[1].1["error"] as? String, "bad-user")
        guard !AppleSignIn.available else {
            print("EchoIsland tests: this build has the Sign in with Apple entitlement; the not-available answer is not checked")
            return
        }
        a.signIn(nonce: "0123456789abcdef0123") { ok, json in got.items.append((ok, parse(json))) }
        a.credentialState(user: "001234.abcdef") { ok, json in got.items.append((ok, parse(json))) }
        XCTAssertEqual(got.items.count, 4, "没带权限：也是当场回，不弹面板")
        XCTAssertEqual(got.items[2].1["error"] as? String, "unavailable")
        XCTAssertTrue((got.items[2].1["message"] as? String ?? "").contains("not available in this build"))
        XCTAssertEqual(got.items[3].1["error"] as? String, "unavailable")
        XCTAssertFalse(got.items.contains { $0.0 }, "都是 fail")
    }
}
