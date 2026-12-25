import UIKit
import DeclaredAgeRange

// 苹果的年龄范围（Declared Age Range，iOS 26 起）。iPhone 才有，给网页一个异步方法：
//   ageRange(id, how)  how 不写 / 'ask' → 问（系统可能弹苹果自己的面板）；'look' → 只看这个人要不要按地区规定来，什么都不弹。
//   两种都回 ok {cls:'child'|'teen'|'adult'|'none', checked, required}，没有 'fail'：不肯分享、出错、系统太老都是 none（没确认），不是错。
//     cls       算出来的结果：13 以下 / 13–17 / 18 以上 / 没确认
//     checked   苹果核对过的（自拍、信用卡、证件），不是自己填的、也不是家长填的
//     required  系统说这个人在有年龄规定的地方，要问苹果
// **只留结果**：苹果给的上下限只在 request() 里用一下，算完就丢——不回给网页、不存、不进记录（tests/ios.test.js 核对这个文件里没有存和打印）。
//
// 哪个系统能做什么（苹果文档 developer.apple.com/documentation/declaredagerange 每个名字下面写的「iOS … +」）：
//   26.0 以下  什么都没有：none（框架是弱链接的，见 project.yml，老系统照常打开）
//   26.0       requestAgeRange：能要年龄范围
//   26.2       isEligibleForAgeFeatures：这个人要不要按地区规定来
//   26.4       requiredRegulatoryFeatures：当地要哪几样（要不要问年龄，单独一项）
//   26.5       .confirmed：苹果核对过的。26.2 那六种（paymentChecked……）26.5 起合成了这一个，苹果说不再回了，所以不认它们
//
// 要有 com.apple.developer.declared-age-range 这个权限。**默认不带**：苹果后台的 App ID 要先勾上，不然签不了名。
// 打包时给 ECHO_AGE_RANGE=1 才带（scripts/make-config.mjs → App/EchoIslandAge.entitlements），BuildConfig.ageRange = true。
// 没带的包当场回 none，不去碰系统。

// 回给网页的一次结果
struct AgeAnswer: Equatable {
    enum Cls: String {
        case child, teen, adult
        case unsure = "none"          // 不叫 none：和 Optional 的 .none 容易看混
    }
    var cls: Cls = .unsure
    var checked = false
    var required = false

    var body: [String: Any] { return ["cls": cls.rawValue, "checked": checked, "required": required] }
}

@MainActor
final class AgeCheck {
    static let shared = AgeCheck()
    // 问的两个岁数。有年龄规定的地方，系统会换成当地的几档（苹果的沙盒说明：13 / 16 / 18），下面的 classify 都认
    static let gates = (13, 18)

    // 这个包带没带权限、这个系统有没有这个接口（diag().ageRange；网页看它决定显不显示「用苹果确认年龄」）
    static var available: Bool {
        guard BuildConfig.ageRange else { return false }
        if #available(iOS 26.0, *) { return true }
        return false
    }

    private var asking: Task<AgeAnswer, Never>?      // 面板开着的那一次：这时再来问，等同一个回答，不弹第二个

    // ---------- 小工具（纯逻辑，测试直接调；tests/ios.test.js 也把这两个函数照着跑一遍） ----------

    nonisolated static func band(_ age: Int) -> AgeAnswer.Cls {
        if age < 13 { return .child }
        if age < 18 { return .teen }
        return .adult
    }

    // 上下限 → 哪一档；跨两档的算小的。lower 空 = 比最低的那个岁数小；upper 空 = 到了最高的那个岁数。
    // 上限含不含这个岁数，苹果的文档写了两种（upperBound 那一页：13、18；沙盒的表：12、15、17），这里两种算出来一样：
    //   (空, 12) 和 (空, 13) 都是 child；(13, 17) 和 (13, 18) 都是 teen；(18, 空) 是 adult
    nonisolated static func classify(lower: Int?, upper: Int?) -> AgeAnswer.Cls {
        if lower == nil && upper == nil { return .unsure }
        let low = band(lower ?? 0)
        let high = band(upper ?? 200)
        if low == .child || high == .child { return .child }
        if low == .teen || high == .teen { return .teen }
        return .adult
    }

    // 苹果核对过的只有 26.5 的这一种。自己填的、家长填的、没写的都不算
    @available(iOS 26.0, *)
    nonisolated static func confirmed(_ d: AgeRangeService.AgeRangeDeclaration?) -> Bool {
        guard let d = d else { return false }
        if #available(iOS 26.5, *) { return d == .confirmed }
        return false
    }

    // ---------- 给网页的方法 ----------

    // host：游戏画面，苹果的面板弹在它最上面那一层（空的 = 画面不在，不弹）
    func answer(in host: GameViewController?, look: Bool) async -> StoreReply {
        guard AgeCheck.available else { return .ok(AgeAnswer().body) }
        let required = await AgeCheck.requiredHere()
        var a = AgeAnswer()
        if !look, let h = host { a = await ask(in: h.top()) }
        a.required = required
        return .ok(a.body)
    }

    private func ask(in vc: UIViewController) async -> AgeAnswer {
        if let t = asking { return await t.value }
        let t = Task { @MainActor in await AgeCheck.request(in: vc) }
        asking = t
        let a = await t.value
        asking = nil
        return a
    }

    // 问苹果。不肯分享（declinedSharing，或者抛 notAvailable——苹果的说明里不肯分享也可能是它）、没登录 Apple 账户、没网：都是没确认
    private static func request(in vc: UIViewController) async -> AgeAnswer {
        guard #available(iOS 26.0, *) else { return AgeAnswer() }
        do {
            let r = try await AgeRangeService.shared.requestAgeRange(ageGates: gates.0, gates.1, in: vc)
            switch r {
            case .sharing(let range):
                let cls = classify(lower: range.lowerBound, upper: range.upperBound)
                return AgeAnswer(cls: cls, checked: cls != .unsure && confirmed(range.ageRangeDeclaration))
            case .declinedSharing:
                return AgeAnswer()
            @unknown default:
                return AgeAnswer()
            }
        } catch {
            return AgeAnswer()
        }
    }

    // 系统说要不要问。问不出来（没登录、没网、系统太老）当不要：网页那边没确认的照样按没确认算，不会因此放宽
    private static func requiredHere() async -> Bool {
        if #available(iOS 26.4, *) {
            do {
                let need = try await AgeRangeService.shared.requiredRegulatoryFeatures
                return need.contains(.declaredAgeRangeRequired)
            } catch { return false }
        }
        if #available(iOS 26.2, *) {
            do { return try await AgeRangeService.shared.isEligibleForAgeFeatures } catch { return false }
        }
        return false
    }
}
