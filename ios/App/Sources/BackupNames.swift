import Foundation

// 存档备份的文件名规则：一门在学的语言一套，每天一份，各留最新的 7 份（2026-12-25）：
//   英语   echo-save-YYYYMMDD.json（从一开始就叫这个，不改，老版本也还认得）
//   别的   echo-save-es-YYYYMMDD.json（es / ja / zh……，和「导出存档」的文件名一样）
// 和 android/…/BackupNames.java 一条一条对着写的，纯逻辑（ios/Tests/LogicTests.swift 的 BackupNamesTests 在模拟器里跑）。
// 同一天可能有「echo-save-20261007 (1).json」：从别处拷进来的、系统加了编号的，照样认。
enum BackupNames {
    static let KEEP = 7

    // 一个备份文件：time 是修改时间（毫秒）
    struct Item: Equatable {
        let id: Int64
        let name: String
        let size: Int64
        let time: Int64
    }

    static func forDay(_ yyyymmdd: String) -> String { return forDay("en", yyyymmdd) }

    static func forDay(_ lang: String, _ yyyymmdd: String) -> String { return "echo-save-" + (lang == "en" ? "" : lang + "-") + yyyymmdd + ".json" }

    // 语言代码：2–3 个小写字母
    static func okLang(_ l: String) -> Bool { return (2...3).contains(l.utf8.count) && l.utf8.allSatisfy { $0 >= 97 && $0 <= 122 } }

    private static func digits(_ s: Substring) -> Bool {
        return !s.isEmpty && s.allSatisfy { $0.isASCII && $0.isNumber }
    }

    // 拆开一个文件名：哪门语言、哪天；不合规就 nil。
    // 只认 echo-save-<8 位数字>.json（英语）、echo-save-<2–3 个小写字母>-<8 位数字>.json，日期后面都可以再带 (<1–4 位数字>)
    private static func parts(_ n: String?) -> (lang: String, day: String)? {
        guard let n = n else { return nil }
        let pre = "echo-save-", suf = ".json"
        guard n.hasPrefix(pre), n.hasSuffix(suf), n.count >= pre.count + 8 + suf.count else { return nil }
        var mid = n.dropFirst(pre.count).dropLast(suf.count)
        var lang = "en"
        if let dash = mid.firstIndex(of: "-") {
            lang = String(mid[..<dash])
            guard okLang(lang) else { return nil }
            mid = mid[mid.index(after: dash)...]
        }
        let d = mid.prefix(8)
        guard d.count == 8, digits(d) else { return nil }
        let rest = mid.dropFirst(8)
        if rest.isEmpty { return (lang, String(d)) }
        guard rest.hasPrefix(" ("), rest.hasSuffix(")"), rest.count >= 4 else { return nil }
        let num = rest.dropFirst(2).dropLast(1)
        guard num.count >= 1, num.count <= 4, digits(num) else { return nil }
        return (lang, String(d))
    }

    static func valid(_ n: String?) -> Bool { return parts(n) != nil }

    // 文件名里的日期 "20261007"，不合规就 nil
    static func day(_ n: String?) -> String? { return parts(n)?.day }

    // 是哪门语言的："es"；名字里没写的是英语 "en"；不合规就 nil
    static func lang(_ n: String?) -> String? { return parts(n)?.lang }

    // 只要这门语言的
    static func only(_ items: [Item], _ want: String?) -> [Item] {
        guard let want = want else { return [] }
        return items.filter { lang($0.name) == want }
    }

    // 新的在前：先比文件名里的日期，同一天再比修改时间
    static func sorted(_ items: [Item]) -> [Item] {
        return items.filter { valid($0.name) }.sorted { a, b in
            let da = day(a.name) ?? "", db = day(b.name) ?? ""
            if da != db { return da > db }
            return a.time > b.time
        }
    }

    // 要删掉哪些：和 keepName 同一门语言的，新的留 KEEP 份，其余删；别的语言的一份也不碰。keepName（刚写的那份）永远不删、占一个名额
    // （手机日期被往后调过时，它不一定排在最前面）
    static func toDelete(_ items: [Item], keepName: String) -> [Item] {
        let all = sorted(only(items, lang(keepName)))
        let keepIn = all.contains { $0.name == keepName }
        var slots = keepIn ? KEEP - 1 : KEEP
        var del: [Item] = []
        for it in all {
            if keepIn && it.name == keepName { continue }
            if slots > 0 { slots -= 1; continue }
            del.append(it)
        }
        return del
    }

    // [{"name":"echo-save-20261007.json","date":"2026-10-07","size":12345,"time":1791234567890,"lang":"en"}, …]，新的在前
    static func listJson(_ items: [Item]) -> String {
        var out: [String] = []
        for it in sorted(items) {
            let d = Array(day(it.name) ?? "00000000")
            let l = lang(it.name) ?? "en"
            let date = String(d[0..<4]) + "-" + String(d[4..<6]) + "-" + String(d[6..<8])
            out.append("{\"name\":\"\(it.name)\",\"date\":\"\(date)\",\"size\":\(it.size),\"time\":\(it.time),\"lang\":\"\(l)\"}")
        }
        return "[" + out.joined(separator: ",") + "]"
    }
}
