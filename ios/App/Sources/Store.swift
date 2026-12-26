import UIKit
import StoreKit

// 订阅和 AI 加时包（App 内购买，StoreKit 2）。iPhone 才有；安卓以后接 Google Play 结算，现在没有对应的方法。
// AI 加时包（2026-12-21）是消耗型商品：买、交给服务器、服务器加好余额才 finish，和订阅走同一套方法；
// 余额记在服务器上（换手机照样在），恢复购买不管它（苹果的「现在有效的」里本来就没有消耗型的，这里再滤一次）。
// 给网页的几个异步方法（Bridge.callAsync → 这里 → window.__echoNative(id, 'ok' / 'fail', JSON 文字)）：
//   iapProducts  两个订阅和加时包的名字、价格、周期、首次优惠（免费试用）和这个账号还能不能用首次优惠
//   iapBuy       买：带上服务器给这个账号的 UUID（appAccountToken），苹果的服务器通知按它找到账号
//   iapRestore   恢复购买：AppStore.sync() 再列出现在有效的订阅
//   iapCurrent   现在有效的订阅（不弹任何界面）
//   iapPending   还没 finish 的交易（App 被杀、网页还没来得及交给服务器的，下次打开从这里补）
//   iapFinish    网页说「服务器已经存好了这笔」以后才调 finish()
//   iapManage    系统的「管理订阅」面板（取消、换档）
//   storefront     App Store 的国家（{code:"USA"}）
//   appTransaction 苹果签名的「这个 Apple 账户装了这个 App」（{jws}）
// 另外一开 App 就听 Transaction.updates（续费、退款、家长批准了「请求购买」、别的设备上买的），
// 来一笔就发事件 echo-iap 给网页（detail 和 iapPending 里的每一项一样）。
// 退款不能只靠它（2026-12-23，iOS 27.0 模拟器 + 本地 App Store 量的，不是真机）：会员刚 finish 就退常常不送（17 次里 11 次），隔 3 秒再退 6 次都送了；
// 加时包 16 次一次都没送。这些在 Transaction.all 里都已经是撤销的；App 关着时退的也有人报告收不到。
// 所以另外自己查（sweep）：网页打开、登录以后（它问 iapPending 的时候）查一遍；真的进过后台再回来，马上查；App 一直在前台，每 10 分钟查一次（appActive）。
// 没登录、正在付款时不查（付完补上）。
// 有撤销了、还没交给网页的，发一模一样的 echo-iap。网页交给服务器、回来调 iapFinish 才算交过（记在手机里，见 told）；没网、服务器忙的下次再发。
// 加时包（消耗型）：finish 过又退了款的，苹果说 Transaction.all 会列，iOS 27.0 的模拟器上其实不列（2026-12-22 在 Mac 上量的）。
// 所以 Info.plist 写了 SKIncludeConsumableInAppPurchaseHistory = YES：买过的每一包都会列出来，补查只挑撤销了的（missed），
// 没退款的不会再交；就算交了，服务器按交易编号只加一次（cloud/src/bank.js 的 packCredit）。
// **finish() 只在 iapFinish 里调**：网页把签名的交易（jws）交给服务器、服务器回了 200 才调。没 finish 的交易苹果下次打开 App 会再给一次。
// 交易的签名（jws）由服务器核对（cloud/API.md §7 POST /v1/iap/apple），这里的 verified 只是手机这一侧看的。
// 全部在主线程上（@MainActor），和 Bridge 一样。

// 回给网页的一次结果：ok = 'ok' / 'fail'，body 是 JSON 对象
struct StoreReply {
    let ok: Bool
    let body: [String: Any]

    static func ok(_ body: [String: Any]) -> StoreReply { return StoreReply(ok: true, body: body) }
    // 出错：{"error":"短代号","message":"英文说明"}
    static func fail(_ error: String, _ message: String) -> StoreReply { return StoreReply(ok: false, body: ["error": error, "message": message]) }

    var json: String { return Bridge.json(body) }
}

// 一笔交易里补查退款要看的几样（Transaction 没有公开的构造方法，单元测试从这里喂）
struct PastPurchase {
    let id: UInt64
    let originalId: UInt64
    let purchased: Date
    let revoked: Date?
    var verified = true        // 手机这一侧核对过签名；没过的只用来看哪一期最新，自己不发
}

@MainActor
final class Store {
    // App 里只有一个（AppDelegate 一开 App 就 start()，Bridge 设 onEvent）
    static let shared = Store(monthly: BuildConfig.iapMonthly, yearly: BuildConfig.iapYearly, packs: Store.list(BuildConfig.iapPacks))

    let monthly: String
    let yearly: String
    let packs: [String]          // AI 加时包（消耗型）的商品编号
    // 有交易从 Transaction.updates 来了（续费、退款……）：交给网页。detail 见 eventBody
    var onEvent: (@MainActor (_ detail: [String: Any]) -> Void)?
    private var listener: Task<Void, Never>?
    // 听 Transaction.updates 的那个任务已经跑起来了（马上就在等下一笔）。测试等它再买，和 App 里一样（一打开就听，买的时候早就在听了）
    private(set) var listening = false
    private var waiting: [UInt64: Transaction] = [:]      // 还没 finish 的（等网页说服务器存好了）
    private var finishing = Set<UInt64>()                  // 同一笔的重复回调不让 StoreKit finish 两次
    private(set) var buying = false
    // 补查退款
    var sweepEvery: TimeInterval = 600                    // 在前台多久查一次（秒）；测试里改小
    var signedIn: (@MainActor () async -> Bool)?          // 问网页现在登没登录（Bridge 接上）；没接的不问
    private let memory: UserDefaults                      // told 记在哪（测试用自己的一份）
    private var pageReady = false                         // 网页问过 iapPending 了：打开了、登录了，事件有人接
    private var swept: Date?
    private var sweeping = false
    private var again = false
    private var asked = false                             // 网页刚来问过 iapPending（一定登录了），还没查
    private var owed = false                              // 该查的时候正在付款：付完补上
    private var clock: Task<Void, Never>?                 // 前台的计时器，离开前台就停
    private(set) var clocks = 0                           // 现在有几个计时器在走、一共查过几遍（测试看）
    private(set) var looks = 0

    init(monthly: String, yearly: String, packs: [String] = [], memory: UserDefaults = .standard) {
        self.monthly = monthly
        self.yearly = yearly
        self.packs = packs
        self.memory = memory
    }

    // ---------- 小工具（纯逻辑，测试直接调） ----------

    // 商品编号：字母、数字、点、下划线（App Store Connect 的规矩），最长 100
    nonisolated static func okId(_ id: String) -> Bool {
        let ok = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._")
        return !id.isEmpty && id.count <= 100 && id.unicodeScalars.allSatisfy { ok.contains($0) }
    }

    // "a, b,,c" → ["a", "b", "c"]（打包设置里的加时包商品编号、网页传来的商品编号都是逗号隔开）
    nonisolated static func list(_ s: String) -> [String] {
        return s.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    }

    // 商品是哪一类：monthly / yearly / pack（AI 加时包：打包设置里写了的，或者 App Store 说是消耗型的）/ ''
    nonisolated static func kindOf(id: String, consumable: Bool, monthly: String, yearly: String, packs: [String]) -> String {
        if id == monthly { return "monthly" }
        if id == yearly { return "yearly" }
        if packs.contains(id) || consumable { return "pack" }
        return ""
    }

    // 时间 → 毫秒（和原生桥别的时间一样）
    nonisolated static func ms(_ d: Date) -> Int64 { return Int64((d.timeIntervalSince1970 * 1000).rounded()) }
    nonisolated static func msOrNull(_ d: Date?) -> Any {
        if let d = d { return ms(d) }
        return NSNull()
    }

    // 出错的英文说明和短代号（网页按代号分：没网 / 这个地区买不了 / 系统……）
    nonisolated static func text(_ error: Error) -> String { return String(describing: error) }
    nonisolated static func code(_ error: Error) -> String {
        if let e = error as? StoreKitError {
            switch e {
            case .userCancelled: return "cancelled"
            case .networkError: return "network"
            case .notAvailableInStorefront: return "storefront"
            case .notEntitled: return "not-entitled"
            case .systemError(let underlying): return urlErrorCode(underlying) ?? "system"
            default: return "store"
            }
        }
        if let code = urlErrorCode(error) { return code }
        if error is Product.PurchaseError { return "purchase" }
        return "store"
    }

    // StoreKit 有时直接抛 URLError，有时包在 systemError 里；断网不能落到笼统的「商店出错」。
    nonisolated private static func urlErrorCode(_ error: Error) -> String? {
        let e = error as NSError
        guard e.domain == NSURLErrorDomain else {
            if let under = e.userInfo[NSUnderlyingErrorKey] as? Error { return urlErrorCode(under) }
            return nil
        }
        return e.code == NSURLErrorCancelled ? "cancelled" : "network"
    }

    // 商店国家：正好三个字母（ISO 3166-1 alpha-3）才认，别的一律当不知道
    nonisolated static func countryCode(_ s: String?) -> String {
        let c = (s ?? "").uppercased()
        return c.count == 3 && c.unicodeScalars.allSatisfy { $0.value >= 65 && $0.value <= 90 } ? c : ""
    }

    // 周期：{"unit":"month","value":1}
    nonisolated static func period(_ p: Product.SubscriptionPeriod) -> [String: Any] {
        let unit: String
        switch p.unit {
        case .day: unit = "day"
        case .week: unit = "week"
        case .month: unit = "month"
        case .year: unit = "year"
        @unknown default: unit = "unknown"
        }
        return ["unit": unit, "value": p.value]
    }

    nonisolated static func paymentMode(_ m: Product.SubscriptionOffer.PaymentMode) -> String {
        if m == .freeTrial { return "freeTrial" }
        if m == .payAsYouGo { return "payAsYouGo" }
        if m == .payUpFront { return "payUpFront" }
        return String(describing: m)
    }

    // 交易里那一笔（没核对过的也拿得到；用不用由服务器定）
    nonisolated static func payload(_ r: VerificationResult<Transaction>) -> Transaction {
        switch r {
        case .verified(let t): return t
        case .unverified(let t, _): return t
        }
    }

    // 这一笔是什么：revoked 退款 / 撤销，expired 已经过期，upgraded 换了更高的档，renewal 续费，purchase 第一次买（包括家长批准了的「请求购买」、优惠码）
    nonisolated static func kind(_ t: Transaction, now: Date = Date()) -> String {
        return kind(revoked: t.revocationDate, expires: t.expirationDate, upgraded: t.isUpgraded, id: t.id, originalId: t.originalID, now: now)
    }

    // 同一条规则，只看那几个字段（Transaction 没有公开的构造方法，单元测试从这里喂：退了款的、过期的、换档的……）。
    // 退款最先判：退了款的订阅可能同时也过期了、换过档，网页要按「撤销」收回会员
    nonisolated static func kind(revoked: Date?, expires: Date?, upgraded: Bool, id: UInt64, originalId: UInt64, now: Date = Date()) -> String {
        if revoked != nil { return "revoked" }
        if let e = expires, e < now { return "expired" }
        if upgraded { return "upgraded" }
        return id == originalId ? "purchase" : "renewal"
    }

    // 这一次退款的记号：交易编号 + 退款时间（撤销了退款、以后又退一次的算新的一次）
    nonisolated static func toldKey(_ id: UInt64, _ revoked: Date) -> String { return String(id) + ":" + String(ms(revoked)) }

    // 这一笔的这一次退款交过没有。没退款的、换了退款时间的（撤销以后又退一次）都不算交过
    nonisolated static func handedOver(_ id: UInt64, revoked: Date?, told: [String]) -> Bool {
        guard let at = revoked else { return false }
        return told.contains(toldKey(id, at))
    }

    // 从所有交易里挑出要补发的退款（新退的在前，一次最多 20 笔）：撤销了的、还没交过的。
    // 订阅只看每个订阅最新的那一期：老早退掉的一期后面又续费、又订了的不发，和现在的会员没关系（服务器也会挡，cloud/src/iap.js 的 store）
    nonisolated static func missed(_ list: [PastPurchase], told: [String]) -> [UInt64] {
        var newest: [UInt64: Date] = [:]
        for p in list { newest[p.originalId] = max(newest[p.originalId] ?? p.purchased, p.purchased) }
        let done = Set(told)
        var due: [(id: UInt64, at: Date)] = []
        for p in list {
            guard p.verified, let at = p.revoked, p.purchased >= (newest[p.originalId] ?? p.purchased) else { continue }
            if !done.contains(toldKey(p.id, at)) { due.append((id: p.id, at: at)) }
        }
        return due.sorted { $0.at > $1.at }.prefix(20).map { $0.id }
    }

    // 一笔交易给网页的样子。jws = 苹果签名的整笔交易，原样交给服务器（POST /v1/iap/apple 的 signedTransaction）。
    // 编号都写成字符串（UInt64，JavaScript 的数字放不下全部）。时间是毫秒，没有就是 null
    nonisolated static func describe(_ r: VerificationResult<Transaction>) -> [String: Any] {
        let t = payload(r)
        var o: [String: Any] = [:]
        switch r {
        case .verified: o["verified"] = true
        case .unverified(_, let e): o["verified"] = false; o["verifyError"] = String(describing: e)
        }
        o["jws"] = r.jwsRepresentation
        o["transactionId"] = String(t.id)
        o["originalId"] = String(t.originalID)
        o["productId"] = t.productID
        o["type"] = t.productType.rawValue                 // "Consumable"（加时包）/ "Auto-Renewable Subscription"……
        o["purchaseDate"] = ms(t.purchaseDate)
        o["expires"] = msOrNull(t.expirationDate)
        o["revoked"] = msOrNull(t.revocationDate)
        if let why = t.revocationReason { o["revocationReason"] = why.rawValue }
        o["upgraded"] = t.isUpgraded
        o["appAccountToken"] = t.appAccountToken.map { $0.uuidString.lowercased() as Any } ?? NSNull()
        o["environment"] = t.environment.rawValue
        o["ownership"] = t.ownershipType.rawValue
        return o
    }

    // 事件 echo-iap 和 iapPending 里的一项：describe + kind
    nonisolated static func eventBody(_ r: VerificationResult<Transaction>) -> [String: Any] {
        var o = describe(r)
        o["kind"] = kind(payload(r))
        return o
    }

    // 买的结果 → 回给网页的话。四种都是 ok（status 分开），真出错才是 fail：
    //   purchased 买到了（签名核对过）/ unverified 买到了但手机这一侧核对没过（照样交给服务器，由服务器定）/
    //   pending 等家长批准（请求购买）或者要先处理付款问题，批准以后从 echo-iap 事件来 / cancelled 自己点了取消
    nonisolated static func outcome(_ r: Product.PurchaseResult) -> StoreReply {
        switch r {
        case .success(let v):
            var o = describe(v)
            o["status"] = (o["verified"] as? Bool) == true ? "purchased" : "unverified"
            return .ok(o)
        case .userCancelled:
            return .ok(["status": "cancelled"])
        case .pending:
            return .ok(["status": "pending"])
        @unknown default:
            return .fail("unknown", "unknown purchase result")
        }
    }

    // 买的时候抛出来的错：取消的也按 cancelled 回（有的系统版本是抛 StoreKitError.userCancelled，不是回 .userCancelled）
    nonisolated static func outcome(error: Error) -> StoreReply {
        if let e = error as? StoreKitError, case .userCancelled = e { return .ok(["status": "cancelled"]) }
        return .fail(code(error), text(error))
    }

    // ---------- 一开 App 就听 ----------

    // StoreKit 只把新来的交易（家长批准了「请求购买」、退款、续费、刚打开 App 时没 finish 的）交给**当时正在听**的人，
    // 晚一步开始听的拿不到。所以：
    //   · 优先级用 userInitiated，不用 background。background 的任务系统忙时可以一直排不上：2026-11-19 云上的 StoreKit 测试里，
    //     App 打开 9 秒后买东西，StoreKit 还报「Making a purchase without listening for transaction updates」，
    //     140 毫秒后家长批准的那一笔交到了 App，却没有人在听，事件就没发出去（run 44526910786 的系统日志）
    //   · 序列自己结束了（不是我们叫停的，比如 StoreKit 换了环境）：歇一秒再订阅一次，别把后面的漏了
    func start() {
        if listener != nil { return }
        listener = Task.detached(priority: .userInitiated) { [weak self] in
            while !Task.isCancelled {
                await self?.mark(true)
                for await r in Transaction.updates {
                    await self?.received(r)
                }
                await self?.mark(false)
                if Task.isCancelled { break }
                try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
        }
    }

    func stop() {
        listener?.cancel()
        listener = nil
        listening = false
        appInactive()
    }

    private func mark(_ on: Bool) {
        if listener != nil { listening = on }
    }

    private func received(_ r: VerificationResult<Transaction>) {
        let t = Store.payload(r)
        // 这一次退款补查时已经交过了、通知才来：不再发一遍（网页会再提示一次），只把苹果那边的收掉（服务器早就存好了）
        if Store.handedOver(t.id, revoked: t.revocationDate, told: told) {
            waiting[t.id] = t
            Task { _ = await self.finish(String(t.id)) }
            return
        }
        hand(r)
    }

    // 交给网页：记着等它回 iapFinish，发事件 echo-iap
    private func hand(_ r: VerificationResult<Transaction>) {
        let t = Store.payload(r)
        waiting[t.id] = t
        onEvent?(Store.eventBody(r))
    }

    // ---------- 补查退款：Transaction.updates 没响的 ----------

    // 网页已经交给服务器的退款（toldKey）。只留最近 200 次；丢了也只是再交一遍，服务器重复收没关系
    private var told: [String] { return memory.stringArray(forKey: Store.toldName) ?? [] }
    nonisolated static let toldName = "iapRefundsTold"

    private func tell(_ key: String) {
        var a = told
        if a.contains(key) { return }
        a.append(key)
        memory.set(Array(a.suffix(200)), forKey: Store.toldName)
    }

    // App 到了前台（SceneDelegate 叫）：打开、从后台回来，控制中心 / 来电 / 弹窗 / 付款框关掉也算。
    // back：真的进过后台（去苹果的网页申请退款一定要离开 App）→ 马上查，不看隔了多久。别的只让计时器接着走，离上次查满了才查
    func appActive(back: Bool) {
        clock?.cancel()                                      // 只留一个计时器
        clock = Task { [weak self] in await self?.tick(back) }
    }

    // 离开前台：计时器停
    func appInactive() {
        clock?.cancel()
        clock = nil
    }

    private func tick(_ back: Bool) async {
        clocks += 1
        defer { clocks -= 1 }
        if back && !Task.isCancelled { await look(force: true) }
        var tried: Date?                                     // 到点了没查成的（没登录、正在付款）也算一次，等下一个 10 分钟
        while !Task.isCancelled {
            let every = max(sweepEvery, 1)
            if let last = [swept, tried].compactMap({ $0 }).max() {
                let gap = Date().timeIntervalSince(last)
                if gap >= 0 && gap < every {
                    try? await Task.sleep(nanoseconds: UInt64((every - gap) * 1_000_000_000))
                    continue
                }
            }
            tried = Date()
            await look(force: false)
        }
    }

    // 另起一个任务去查：计时器半路被叫停时，翻到一半的交易记录不跟着断（断了会漏，还算查过了）
    private func look(force: Bool) async {
        await Task { await self.sweep(force: force) }.value
    }

    // force：不管隔了多久都查（网页刚问了 iapPending、真的从后台回来了）。
    // 网页还没问过之前不查：事件没人接，没登录的人也用不着去翻 App Store 的记录。后来退出登录了也不查（signedIn）
    func sweep(force: Bool = false) async {
        guard pageReady else { return }
        if buying { owed = true; return }                    // 正在付款：不插进去
        let now = Date()
        if !force, let last = swept {
            let gap = now.timeIntervalSince(last)
            if gap >= 0 && gap < sweepEvery { return }        // 负的 = 手机的钟往回调过：照查
        }
        if sweeping { again = again || force; return }
        sweeping = true
        defer { sweeping = false; again = false }
        if !asked, let ask = signedIn, !(await ask()), !asked { return }      // 没登录：不查，也不算查过（问的这一会儿网页自己来了，就照查）
        swept = Date()
        repeat {
            again = false
            asked = false
            looks += 1
            let found = await refunds()
            if buying { owed = true; break }                 // 查着查着开始付款了：先不发，付完重查
            for r in found { hand(r) }
        } while again
    }

    // 撤销了、还没交过的那几笔。手机这一侧核对没过的不发（服务器也不会收，留着只会一直再发），但算不算最新一期要看它
    private func refunds() async -> [VerificationResult<Transaction>] {
        var all: [UInt64: VerificationResult<Transaction>] = [:]
        var list: [PastPurchase] = []
        for await r in Transaction.all {
            let t = Store.payload(r)
            if all[t.id] != nil { continue }
            var good = false
            if case .verified = r { good = true }
            all[t.id] = r
            list.append(PastPurchase(id: t.id, originalId: t.originalID, purchased: t.purchaseDate, revoked: t.revocationDate, verified: good))
        }
        return Store.missed(list, told: told).compactMap { all[$0] }
    }

    // ---------- 给网页的方法 ----------

    // ids：逗号分开的商品编号（网页传数组也行，echo-native.js 转成 "a,b"）；空的 = 月度、年度两个 + 加时包
    func products(_ list: String) async -> StoreReply {
        var ids = Store.list(list)
        if ids.isEmpty { ids = [monthly, yearly] + packs }
        guard ids.count <= 20, ids.allSatisfy(Store.okId) else { return .fail("bad-product", "product ids are letters, digits, dots and underscores") }
        do {
            let found = try await Product.products(for: ids)
            var out: [[String: Any]] = []
            for id in ids {
                guard let p = found.first(where: { $0.id == id }) else { continue }
                out.append(await productBody(p))
            }
            let missing = ids.filter { id in !found.contains { $0.id == id } }
            return .ok(["products": out, "missing": missing, "canPay": AppStore.canMakePayments])
        } catch {
            return .fail(Store.code(error), Store.text(error))
        }
    }

    // 一个商品给网页的样子
    private func productBody(_ p: Product) async -> [String: Any] {
        var o: [String: Any] = [
            "id": p.id,
            "kind": Store.kindOf(id: p.id, consumable: p.type == .consumable, monthly: monthly, yearly: yearly, packs: packs),
            "type": p.type.rawValue,
            "title": p.displayName,
            "description": p.description,
            "displayPrice": p.displayPrice,
            "price": NSDecimalNumber(decimal: p.price).stringValue,
            "currency": p.priceFormatStyle.currencyCode,
        ]
        guard let sub = p.subscription else { o["period"] = NSNull(); o["introOffer"] = NSNull(); o["introEligible"] = false; o["trial"] = false; return o }
        o["groupId"] = sub.subscriptionGroupID
        o["period"] = Store.period(sub.subscriptionPeriod)
        let eligible = await sub.isEligibleForIntroOffer
        o["introEligible"] = eligible
        if let intro = sub.introductoryOffer {
            let mode = Store.paymentMode(intro.paymentMode)
            o["introOffer"] = ["paymentMode": mode, "period": Store.period(intro.period), "periodCount": intro.periodCount,
                               "displayPrice": intro.displayPrice] as [String: Any]
            o["trial"] = eligible && mode == "freeTrial"
        } else {
            o["introOffer"] = NSNull()
            o["trial"] = false
        }
        return o
    }

    // 买。token = 服务器给这个账号的 UUID（GET /v1/me 的 iapToken），没有或者不是 UUID 就不买（买了也对不上账号）。
    // confirmIn：弹购买确认面板的画面（App 里是游戏画面；单元测试里没有，用不带画面的写法）
    func buy(_ productId: String, token: String, confirmIn vc: UIViewController?) async -> StoreReply {
        let id = productId.trimmingCharacters(in: .whitespaces)
        guard Store.okId(id) else { return .fail("bad-product", "product id is letters, digits, dots and underscores") }
        guard let uuid = UUID(uuidString: token.trimmingCharacters(in: .whitespaces)) else { return .fail("bad-token", "appAccountToken must be the account's UUID") }
        guard !buying else { return .fail("busy", "another purchase is still open") }
        guard AppStore.canMakePayments else { return .fail("payments-disabled", "this device does not allow purchases (Screen Time)") }
        buying = true
        defer {
            buying = false
            if owed { owed = false; Task { await self.sweep(force: true) } }      // 付款时欠着的那一遍
        }
        do {
            guard let p = try await Product.products(for: [id]).first else { return .fail("not-found", "no such product in the App Store: " + id) }
            let opts: Set<Product.PurchaseOption> = [.appAccountToken(uuid)]
            let r: Product.PurchaseResult
            if let vc = vc {
                r = try await p.purchase(confirmIn: vc, options: opts)
            } else {
                r = try await p.purchase(options: opts)
            }
            if case .success(let v) = r {
                let t = Store.payload(v)
                waiting[t.id] = t                        // 等网页说服务器存好了再 finish
            }
            return Store.outcome(r)
        } catch {
            return Store.outcome(error: error)
        }
    }

    // 现在有效的订阅（每一项和 describe 一样，网页把每个 jws 交给服务器）。消耗型的（加时包）不算：余额在服务器上，恢复购买不碰它
    func entitlements() async -> [[String: Any]] {
        var out: [[String: Any]] = []
        for await r in Transaction.currentEntitlements where Store.payload(r).productType != .consumable { out.append(Store.describe(r)) }
        return out
    }

    func current() async -> StoreReply {
        return .ok(["entitlements": await entitlements()])
    }

    // 恢复购买：先 AppStore.sync()（可能要输 Apple 账户密码），不管成没成都列出现在有效的订阅
    func restore() async -> StoreReply {
        var o: [String: Any] = ["synced": true]
        do {
            try await AppStore.sync()
        } catch {
            o["synced"] = false
            o["syncError"] = Store.text(error)
            o["syncCode"] = Store.code(error)
            if let e = error as? StoreKitError, case .userCancelled = e { o["cancelled"] = true }
        }
        o["entitlements"] = await entitlements()
        return .ok(o)
    }

    // 还没 finish 的交易（网页打开时问一次：上次被杀、没交给服务器的都在这里）。回完话顺手补查一遍退款
    func pending() async -> StoreReply {
        var seen = Set<UInt64>()
        var out: [[String: Any]] = []
        for await r in Transaction.unfinished {
            let t = Store.payload(r)
            waiting[t.id] = t
            if seen.insert(t.id).inserted { out.append(Store.eventBody(r)) }
        }
        pageReady = true
        asked = true
        Task { await self.sweep(force: true) }
        return .ok(["transactions": out])
    }

    // 服务器存好了这一笔：finish。已经 finish 过的、没有这一笔的回 finished:false（网页不用当错）
    func finish(_ transactionId: String) async -> StoreReply {
        guard let id = UInt64(transactionId.trimmingCharacters(in: .whitespaces)) else { return .fail("bad-id", "transactionId is a number in a string") }
        guard !finishing.contains(id) else {
            return .ok(["finished": false, "transactionId": transactionId, "reason": "already-finishing"])
        }
        var t = waiting[id]
        if t == nil {
            for await r in Transaction.unfinished {
                let x = Store.payload(r)
                if x.id == id { t = x; break }
            }
        }
        guard let tx = t else { return .ok(["finished": false, "transactionId": transactionId, "reason": "not-unfinished"]) }
        // 上面查 Transaction.unfinished 会暂停：这一会儿另一个同 id 的请求可能已经抢先开始了。
        guard finishing.insert(id).inserted else {
            return .ok(["finished": false, "transactionId": transactionId, "reason": "already-finishing"])
        }
        defer { finishing.remove(id) }
        await tx.finish()
        waiting[id] = nil
        if let at = tx.revocationDate { tell(Store.toldKey(id, at)) }      // 退款交到服务器了：以后补查不再发
        return .ok(["finished": true, "transactionId": transactionId])
    }

    // 系统的「管理订阅」面板；关掉以后才回（网页再 iapCurrent 看变了没有）
    func manage(in scene: UIWindowScene?) async -> StoreReply {
        guard let s = scene else { return .fail("no-scene", "the game screen is not on screen") }
        do {
            try await AppStore.showManageSubscriptions(in: s)
            return .ok(["shown": true])
        } catch {
            return .fail(Store.code(error), Store.text(error))
        }
    }

    // App Store 的国家。没登录 App Store、问不出来：code 是空的，不算出错。现问现回，手机上不存（苹果：不要和客人的资料存在一起）
    func storefront() async -> StoreReply {
        let s = await Storefront.current
        return .ok(["code": Store.countryCode(s?.countryCode)])
    }

    // 苹果签名的 App 交易：里面的 appTransactionId 每个 Apple 账户、每个 App 一个。登录时交给服务器，
    // 家长以后在苹果那边撤回同意，苹果发给服务器的 RESCIND_CONSENT 里带着同一个编号，服务器才认得出是谁。
    // 手机这一侧核对没过的也照样回（服务器自己核对签名）。没登录 App Store、没网：fail，网页不带它照样登录，下次再补。
    // 不调会弹登录框的那个刷新方法：苹果说只能在人自己点了什么以后用
    func appTransaction() async -> StoreReply {
        do {
            let r = try await AppTransaction.shared
            return .ok(["jws": r.jwsRepresentation])
        } catch {
            return .fail(Store.code(error), Store.text(error))
        }
    }
}
