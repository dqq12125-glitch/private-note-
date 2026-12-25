import XCTest
import DeclaredAgeRange
@testable import EchoIsland

// 苹果的年龄范围（AgeRange.swift）、手机主人（Owner.swift）、商店国家（Store.swift）里不弹界面、不碰苹果账户的那一层。
// 真的弹面板、真的核对过的年龄、撤回，只能在真 iPhone 的沙盒里试（ios/README.md「苹果的年龄范围」）。
final class AgeRangeTests: XCTestCase {
    private func cls(_ lower: Int?, _ upper: Int?) -> String { return AgeCheck.classify(lower: lower, upper: upper).rawValue }

    // 上限不到 13：孩子。上限含不含 13，苹果的文档写了两种，都认
    func testUnder13IsChild() {
        XCTAssertEqual(cls(nil, 12), "child"); XCTAssertEqual(cls(nil, 13), "child")
        XCTAssertEqual(cls(0, 12), "child"); XCTAssertEqual(cls(5, 9), "child"); XCTAssertEqual(cls(10, 13), "child")
    }

    // 上限不到 18：青少年（包括有的地方分的 13–15、16–17 两档）
    func testUnder18IsTeen() {
        XCTAssertEqual(cls(13, 17), "teen"); XCTAssertEqual(cls(13, 18), "teen")
        XCTAssertEqual(cls(13, 15), "teen"); XCTAssertEqual(cls(13, 16), "teen")
        XCTAssertEqual(cls(16, 17), "teen"); XCTAssertEqual(cls(16, 18), "teen")
    }

    // 下限 18 以上：成年
    func testFrom18IsAdult() {
        XCTAssertEqual(cls(18, nil), "adult"); XCTAssertEqual(cls(21, nil), "adult"); XCTAssertEqual(cls(18, 20), "adult")
    }

    // 跨两档的算小的
    func testARangeAcrossTwoBandsIsTheYounger() {
        XCTAssertEqual(cls(nil, 17), "child"); XCTAssertEqual(cls(nil, 18), "child"); XCTAssertEqual(cls(12, 15), "child")
        XCTAssertEqual(cls(16, 20), "teen"); XCTAssertEqual(cls(16, nil), "teen"); XCTAssertEqual(cls(13, nil), "teen"); XCTAssertEqual(cls(17, 25), "teen")
        XCTAssertEqual(cls(12, nil), "child"); XCTAssertEqual(cls(0, nil), "child")
        XCTAssertEqual(cls(18, 12), "child", "上下限反了（不该有）：也算小的")
    }

    func testNothingIsUnsure() { XCTAssertEqual(cls(nil, nil), "none") }

    // 回给网页的正好三样，没有苹果的上下限
    func testBodyHasOnlyTheResult() {
        XCTAssertEqual(AgeAnswer().body.keys.sorted(), ["checked", "cls", "required"])
        let o = AgeAnswer(cls: .adult, checked: true, required: true).body
        XCTAssertEqual(o["cls"] as? String, "adult"); XCTAssertEqual(o["checked"] as? Bool, true); XCTAssertEqual(o["required"] as? Bool, true)
        XCTAssertEqual(AgeAnswer().body["cls"] as? String, "none"); XCTAssertEqual(AgeAnswer().body["checked"] as? Bool, false)
    }

    // 「核对过」只认 26.5 的 confirmed
    func testOnlyConfirmedCounts() {
        guard #available(iOS 26.0, *) else { return }
        XCTAssertFalse(AgeCheck.confirmed(nil))
        XCTAssertFalse(AgeCheck.confirmed(AgeRangeService.AgeRangeDeclaration.selfDeclared))
        XCTAssertFalse(AgeCheck.confirmed(AgeRangeService.AgeRangeDeclaration.guardianDeclared))
        if #available(iOS 26.5, *) { XCTAssertTrue(AgeCheck.confirmed(AgeRangeService.AgeRangeDeclaration.confirmed)) }
    }

    // 没带权限的包（云上的模拟器包都是）：当场回没确认，不是错，不碰系统
    @MainActor
    func testWithoutTheEntitlementItIsUnsureNotAnError() async {
        guard !BuildConfig.ageRange else { return }
        XCTAssertFalse(AgeCheck.available)
        for look in [true, false] {
            let r = await AgeCheck.shared.answer(in: nil, look: look)
            XCTAssertTrue(r.ok)
            XCTAssertEqual(r.body["cls"] as? String, "none"); XCTAssertEqual(r.body["checked"] as? Bool, false); XCTAssertEqual(r.body["required"] as? Bool, false)
        }
    }

    // 系统框里的那句话一定要有（空的会让 LocalAuthentication 抛异常）
    @MainActor
    func testOwnerReason() { XCTAssertGreaterThanOrEqual(OwnerCheck.reason().count, 8) }

    func testCountryCode() {
        XCTAssertEqual(Store.countryCode("USA"), "USA"); XCTAssertEqual(Store.countryCode("aus"), "AUS")
        XCTAssertEqual(Store.countryCode(nil), ""); XCTAssertEqual(Store.countryCode("US"), ""); XCTAssertEqual(Store.countryCode("U.S"), "")
    }
}
