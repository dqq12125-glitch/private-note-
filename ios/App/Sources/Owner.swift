import Foundation
import LocalAuthentication

// 是不是手机的主人（面容 / 指纹，不行就开机密码）。iPhone 才有，给网页一个异步方法：
//   confirmOwner(id)  → ok {ok:true/false}
// 网页在改大「谁在学」（孩子 → 青少年 → 成年）以前先问这一下。取消、没认出来、手机没设开机密码，都是 ok:false：不是错，就是不让改。
// 每次都重新验（新的 LAContext，不用刚才解锁的那一次），系统不告诉我们用的是脸还是密码，这里也不存、不记。
// 第一次用面容时系统会弹一次权限框，用的是 Info.plist 的 NSFaceIDUsageDescription（没有这一条，App 会当场崩）；
// 拒绝了面容也能用开机密码。
@MainActor
final class OwnerCheck {
    static let shared = OwnerCheck()

    private var asking: Task<Bool, Never>?          // 正在验的那一次：连点两下只弹一次，两边等同一个回答

    // 系统框里的那句话：和权限说明是同一句（按手机的语言，七种都有）
    static func reason() -> String {
        let s = Bundle.main.object(forInfoDictionaryKey: "NSFaceIDUsageDescription") as? String ?? ""
        return s.isEmpty ? echoText("改「谁在学」以前，确认是设备的主人。", "Checks that the device’s owner is changing who is playing.") : s
    }

    func confirm() async -> StoreReply {
        if let t = asking {
            let ok = await t.value
            return .ok(["ok": ok])
        }
        let t = Task { @MainActor in await OwnerCheck.ask(OwnerCheck.reason()) }
        asking = t
        let ok = await t.value
        asking = nil
        return .ok(["ok": ok])
    }

    // deviceOwnerAuthentication = 先面容 / 指纹，不行再开机密码（只要面容的那种，孩子的脸也登记了的手机就没有别的路）
    private static func ask(_ reason: String) async -> Bool {
        let c = LAContext()
        guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { return false }
        do {
            return try await c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason)
        } catch {
            return false
        }
    }
}
