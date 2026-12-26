// 谁在用：成年人（18+）、青少年（13–17）、孩子（9–12、6–8）。整个游戏只有这一处知道，别的文件一律问 EchoWho。
// 旧的四个记号（存档里的 teach.who、settings.learner、place.who、settings.family.who）现在只是抄本：只由这里写，谁也不许再读。
//
// 三个来源，按最小的算：手机上自己选的（band）、账号里写的（acc）、苹果给的（store）。还不知道是谁 = 按孩子保护。
// 往小改不拦。第一次回答随便选；选过以后，改成更大的（孩子 → 13 岁以上、13–17 → 18+）只有一条路，三道锁都要过（2026-12-25，全世界一样）：
// 苹果说到了那个年龄 + 手机主人的面容或开机密码 + 家长密码（设过的话）。那道两位数的乘法、光有密码都改不大；苹果没给的手机上改不了，只能删掉重装。
// 清空进度、换语言、恢复备份都不会让人变大，也不会带回同意；恢复的备份里是更小的人，就改小。
// 同意按人记，不按课记：self 是 13 岁以上自己同意的，parent 是家长替孩子同意的；现在是孩子就只认 parent，13 岁以上只认 self。
// self 还记着按的时候是谁（by）：成年人按的那份写着「已年满 18 周岁」，对 13–17 岁的人不算，要他自己看一遍；13–17 自己按的，到了 18 岁还算。
//
// 存在 localStorage['echo-who']，和各门课的存档分开：
// { v: 1, band: 'adult'|'teen'|'kid'|'small'|null, at, acc, store: 'child'|'teen'|'adult'|null,
//   consent: { self: { at, v, by: 'teen'|'adult' }|null, parent: { at, v }|null }, gate: { miss, until }, log: [{ from, to, at, how }] }
// how：first 第一次回答 / lower 往小改 / apple 三道锁都过了 / free 不用过关的（6–8 改 9–12）；旧的记录里还有 pin、gate
// 苹果给的：小的（child、teen）记住，苹果后来不给了也不变大；18+ 只记「给过」，下次打开悄悄再问，算不算数只看这一次打开问到的（sure）。
// 苹果给了什么不写进 log，也不发给别人看
//
// 家庭版（不是公开版）：只转述 settings.learner，不写 echo-who，也没有任何新东西，和以前一样。
//
// 接法（game.js 读完存档以后叫一次）：EchoWho.use(() => S, save)。没接以前只看不写：存档和 echo-who 都不动。
// Node 里：const W = require('./who.js')；W.make(root) 另做一个（测试用，root 里放 localStorage、EchoTeach 这些）
(function (root) {
  'use strict';

  const KEY = 'echo-who', V = 1, SAVE = 'echo-island-v1', SAVES = /^echo-island-v1(@[a-z]{2,3})?$/;   // 各门课的存档（不算 -bak1、-pos、-pre 那些）
  const BANDS = ['small', 'kid', 'teen', 'adult'], AUDS = ['child', 'teen', 'adult'];   // 从小到大
  const isBand = b => BANDS.includes(b), isAud = a => AUDS.includes(a), young = b => b === 'small' || b === 'kid';
  const audOf = b => (b === 'teen' || b === 'adult' ? b : 'child');
  const least = (list, order) => order[Math.min(...list.map(x => order.indexOf(x)))];
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  // 那道题。这里的错几次、等多久只给网页版用：网页不知道真的时间，把系统时间往前拨就能少等，拦不住。
  // iPhone、安卓的壳里要用原生的 PinGuard 记（用开机以来的时间，改系统时间也不能少等），那一份说还要等就还要等
  const GATE = { tries: 5, wait: 10 * 60e3 };
  const LOGS = 20;

  // ---------- can() 的表：这个功能给谁 ----------
  const CAN = {
    parentReport: 'child', parentSettings: 'child', pin: 'child', studyLock: 'child', timeLimit: 'child',
    lateLog: 'child', concernMark: 'child', parentMail: 'child', oldHome: 'child', bookMix: 'child',
    myProgress: 'open', scenes: 'open', freeTalkPage: 'open',
    adultLesson: 'adult', adultStory: 'adult', adultLook: 'adult',
  };
  // 内容写给谁（字段 for）：all 大家 / young 18 岁以下 / open 13 岁以上 / grown 18 岁以上
  const FOR = { all: ['child', 'teen', 'adult'], young: ['child', 'teen'], open: ['teen', 'adult'], grown: ['adult'] };

  // ---------- 小孩角色：成年人一律不能和他们 AI 聊天 ----------
  // 长相是 kid、boy、girl、student 开头的；再加几个名字看不出来、但画的就是小孩的（主角那几张脸、小凯、莉莉、小训练师、两个姐姐）
  const KID_LOOK = /^(kid|boy|girl|student)/i, KID_LOOKS = ['leo', 'mia', 'kai', 'lily', 'tr0', 'tr1', 'tr5', 'sisP', 'sisB'];
  // 身份那一句（给 AI 看的英文）说的就是小孩：a boy who…、a small girl…、a student with…
  const KID_ROLE = /^\s*(?:(?:a|an|the)\s+)?(?:[\w-]+\s+){0,2}(?:boy|girl|child|kid|pupil|student|schoolboy|schoolgirl|toddler|baby)\b/i;
  const kidLook = l => typeof l === 'string' && (KID_LOOK.test(l) || KID_LOOKS.includes(l));
  function isKid(p) {
    if (!p) return false;
    if (typeof p === 'string') return kidLook(p);
    const id = l => (typeof l === 'string' ? l : obj(l).id);
    return !!p.kid || kidLook(id(p.look)) || kidLook(id(p.lookObj)) || [p.role, p.is].some(r => typeof r === 'string' && KID_ROLE.test(r));
  }
  // 青少年能从哪几个门和小孩角色聊：用一用（刚上完那一课的人）、地图、委托；名单和话题里没有。没说是哪个门，按不能算
  const TEEN_DOORS = { use: 1, map: 1, quest: 1 };

  function make(root) {
    const lsOf = () => { try { return root.localStorage || null; } catch (e) { return null; } };
    const read = k => { try { const l = lsOf(); return l ? l.getItem(k) : null; } catch (e) { return null; } };
    const write = (k, v) => { try { const l = lsOf(); if (!l) return false; l.setItem(k, v); return true; } catch (e) { return false; } };
    const parse = t => { try { return JSON.parse(t); } catch (e) { return undefined; } };
    const oops = (msg) => { try { root.console && root.console.error('[who] ' + msg); } catch (e) { /* 没有控制台 */ } };

    // 公开版（新教学开着，或者上架版连着我们的服务器）才分人；别的都算家庭版
    const pub = () => !!((root.EchoTeach && root.EchoTeach.on) || (root.DEX && root.DEX.sales && root.EchoCloud && root.EchoCloud.on));

    let HOOK = null;                    // { get, save }：game.js 接进来的眼前这份存档
    let R = null;                       // 读进来的 echo-who
    let last = '', subs = [];

    // ---------- 眼前这份存档 ----------
    const course = () => { const c = read('echo-course'); return c && c !== 'en' ? c : ''; };
    const liveKey = () => SAVE + (course() ? '@' + course() : '');
    function live() {
      try { if (HOOK) return HOOK.get() || null; } catch (e) { return null; }
      const T = root.EchoTeach, s = T && T.S;
      return s && typeof s === 'object' && s.settings ? s : null;
    }
    function liveSave() {
      try { if (HOOK) { if (HOOK.save) HOOK.save(); return; } } catch (e) { oops('save: ' + e.message); return; }
      const T = root.EchoTeach; if (T && T.S && typeof T.save === 'function') { try { T.save(); } catch (e) { oops('save: ' + e.message); } }
    }
    function saveKeys() {
      const out = [], l = lsOf();
      try { for (let i = 0; l && i < l.length; i++) { const k = l.key(i); if (SAVES.test(k)) out.push(k); } } catch (e) { /* 读不了就只有下面那一份 */ }
      if (!out.includes(SAVE) && read(SAVE) != null) out.push(SAVE);
      return out.sort();
    }
    // 没接进来的时候看手机里存的那份；同一段文字不重复解析
    let memo = { txt: null, s: null };
    function current() {
      const s = live(); if (s) return s;
      const txt = read(liveKey()); if (txt !== memo.txt) memo = { txt, s: txt ? parse(txt) : null };
      return memo.s || null;
    }

    // ---------- 旧存档里说的是谁 ----------
    // 只认真的选过的。返回四种人之一；'?' = 只写着「大人」「自己学」、分不清青少年还是成年人；'' = 没选过
    function claim(s) {
      const t = obj(obj(s).teach), st = obj(obj(s).settings), p = obj(obj(s).place), f = obj(st.family), open = st.learner === 'open';
      const kids = [], grown = [];
      if (young(t.who)) kids.push(t.who);
      if (p.who === 'child') kids.push('kid');
      // 首次设置是家长那条路走完的（那时候 who 不一定写了，不写就是孩子）
      if (f.who === 'kid' || (f.who !== 'open' && (f.done || f.consent))) kids.push('kid');
      if (kids.length) return least(kids, BANDS);
      // teach.old = 老存档第一次进新教学时猜的；清空进度时没写过人的会自己补成「大人」。这两种「大人」不算他说的
      const guess = !!t.old || (t.who === 'adult' && t.step === 'done' && t.know === 'none' && !Object.keys(obj(t.own)).length && !f.consent);
      [t.who, p.who].forEach(w => { if (w === 'teen' || (w === 'adult' && !guess)) grown.push(w); });
      if (!grown.length) return open || f.who === 'open' ? '?' : '';
      // 选过「大人」，后来又在设置里改成「孩子」：那时候只改了 learner 一个。learner 出厂就是 kid，所以要真的走过第一次打开那几页才这么认
      if (!open) return t.who || st.family ? 'kid' : '?';
      return least(grown, BANDS);
    }
    // 旧存档里的同意算谁的：那份存档从头到尾都是孩子的 → parent；都是 13 岁以上的 → self；说法对不上的不要
    function oldConsent(s) {
      const st = obj(obj(s).settings), f = obj(st.family), c = obj(f.consent), t = obj(obj(s).teach), p = obj(obj(s).place);
      if (!c.v) return null;
      const kid = young(claim(s)), up = st.learner === 'open' || f.who === 'open' || audOf(t.who) !== 'child' || audOf(p.who) !== 'child';
      const down = young(t.who) || p.who === 'child' || f.who === 'kid' || st.learner !== 'open';
      if (kid ? up : down) return null;
      const q = claim(s); return { to: kid ? 'parent' : 'self', c: Object.assign({ at: +c.at || 0, v: String(c.v) }, q === 'teen' || q === 'adult' ? { by: q } : {}) };
    }

    // ---------- echo-who ----------
    const blank = () => ({ v: V, band: null, at: 0, acc: null, store: null, consent: { self: null, parent: null }, gate: { miss: 0, until: 0 }, log: [] });
    const oneC = c => (c && typeof c === 'object' && c.v ? Object.assign({ at: +c.at || 0, v: String(c.v) }, c.by === 'teen' || c.by === 'adult' ? { by: c.by } : {}) : null);
    // 读到的整理成上面那个样子。返回 null = 坏了。acc、store 写坏了按孩子算
    function tidy(o) {
      if (!o || typeof o !== 'object' || Array.isArray(o) || !(o.band === null || isBand(o.band))) return null;
      const a = v => (v == null ? null : isAud(v) ? v : 'child'), c = obj(o.consent), g = obj(o.gate);
      return {
        v: V, band: o.band, at: +o.at || 0, acc: a(o.acc), store: a(o.store),
        consent: { self: oneC(c.self), parent: oneC(c.parent) },
        gate: { miss: Math.max(0, g.miss | 0), until: +g.until || 0 },
        log: (Array.isArray(o.log) ? o.log : []).filter(x => x && typeof x === 'object' && x.how !== 'store').slice(-LOGS),   // 以前把苹果给的也记进去了，去掉
      };
    }
    // 第一次用（或者 echo-who 坏了）：从几门课的存档里搬。取最小的；分不清的留空，问一次
    function migrate() {
      const st = blank(), now = live(), lk = liveKey(), all = [];
      saveKeys().forEach(k => { if (!(now && k === lk)) { const s = parse(read(k)); if (s && typeof s === 'object') all.push(s); } });
      if (now) all.push(now);
      const sure = all.map(claim).filter(isBand);
      if (sure.length) st.band = least(sure, BANDS);
      all.forEach(s => {
        const c = oldConsent(s); if (!c || (st.band === 'teen' && claim(s) === 'adult')) return;   // 成年人按过的，不算到青少年头上
        if (!(st.consent[c.to] && st.consent[c.to].at >= c.c.at)) st.consent[c.to] = c.c;
      });
      return st;
    }
    // 手机空间满了：不带改人的记录再试一次（短一点，盖得上原来那段）
    const keep = () => write(KEY, JSON.stringify(R)) || (R.log.length > 0 && write(KEY, JSON.stringify(Object.assign({}, R, { log: [] }))));
    // echo-who 有了，或者 game.js 接进来了，才往手机里写；不然每次现看（不留下来）
    function state() {
      if (R) return R;
      const txt = read(KEY);
      if (txt != null) {
        R = tidy(parse(txt));
        // 坏了：人从抄本里认，上一个账号是谁记不清了，按孩子账号算（登录着 13 岁以上的账号，或者过了那三道锁就好）
        if (!R) { R = migrate(); R.acc = 'child'; keep(); }
        return R;
      }
      const st = migrate();
      if (HOOK) { R = st; keep(); }
      return st;
    }

    // ---------- 账号 ----------
    // 登录着：看账号里写的。登出了：只记得上一个是不是孩子账号
    let me = { txt: null, age: null };
    function acct() {
      const signed = !!read('echo-cloud-token'), txt = signed ? read('echo-cloud-me') : null;
      if (txt !== me.txt) { const a = obj(parse(txt)).ageGroup; me = { txt, age: a == null ? null : isAud(a) ? a : 'child' }; }
      return { signed, age: signed ? me.age : null };
    }
    function accNow() {
      const a = acct(), st = state();
      if (a.age) { if (st.acc !== a.age) { st.acc = a.age; if (st === R) keep(); } return a.age; }
      return st.acc === 'child' ? 'child' : null;
    }

    // ---------- 家庭版 ----------
    const famOpen = () => { const s = current(); return !!s && obj(s.settings).learner === 'open'; };
    // 学习锁、限时、改「自己学」要密码：现在就只管孩子；别的（周报、家长设置、熬夜记录……）家庭版谁在学都有，和以前一样
    const FAM_KID = { pin: 1, studyLock: 1, timeLimit: 1 };

    // ---------- 别人能问的 ----------
    function aud() {
      if (!pub()) return famOpen() ? 'teen' : 'child';   // 「自己学」分不清多大，按小的算
      const st = state(), a = [audOf(st.band)], acc = accNow();
      if (acc) a.push(acc);
      if (st.store) a.push(st.store);
      return least(a, AUDS);
    }
    function band() {
      const a = aud(); if (a !== 'child') return a;
      if (!pub()) return 'kid';
      const b = state().band;
      return b === null ? null : young(b) ? b : 'kid';
    }
    const child = () => aud() === 'child';
    function can(name) {
      const w = Object.prototype.hasOwnProperty.call(CAN, name) ? CAN[name] : '';
      if (!w) { oops('can: no such name "' + name + '"'); return false; }
      const a = aud();
      if (!pub()) return w === 'child' && (a === 'child' || !FAM_KID[name]);
      return w === 'child' ? a === 'child' : w === 'open' ? a !== 'child' : a === 'adult';
    }
    function ok(f) {
      const l = Object.prototype.hasOwnProperty.call(FOR, f) ? FOR[f] : null;
      if (!l) { oops('ok: "for" is missing or wrong: ' + f); return false; }
      if (!pub()) return f === 'all' || f === 'young';
      return l.includes(aud());
    }
    // door：list 聊天名单 / topic 今天的话题 / use 用一用 / map 地图上的按钮 / quest 委托
    function canTalkTo(p, door) {
      const a = aud();
      if (a === 'child' || !pub()) return true;
      if (!p) return false;
      return !isKid(p) || (a === 'teen' && !!TEEN_DOORS[door]);
    }
    // 手机和账号说的不一样：low 账号更小 / kid 手机是孩子（或者还没答）、账号是 13 岁以上 / left 登出了、上一个是孩子账号
    function mix() {
      if (!pub()) return '';
      const st = state(), a = acct(), acc = accNow(), p = audOf(st.band);
      if (acc === 'child') return p === 'child' ? '' : a.age === 'child' ? 'low' : 'left';
      return acc && p === 'child' ? 'kid' : '';
    }

    // ---------- 同意 ----------
    const docV = () => { try { return root.EchoSetup && root.EchoSetup.docV ? root.EchoSetup.docV() : ''; } catch (e) { return ''; } };
    const whose = () => (child() ? 'parent' : 'self');
    function agreed() {
      const v = docV(); if (!v) return false;
      if (!pub()) { const c = obj(obj(obj(current()).settings).family).consent; return !!(c && c.v === v); }
      const c = state().consent[whose()];
      return !!(c && c.v === v && (aud() !== 'teen' || c.by === 'teen'));
    }
    // 记下同意。o.of：这一页是给谁看的（'self' / 'parent'），中途换了人就不算；o.off：收回这一份
    function agree(v, o) {
      o = o || {}; if (!pub()) return false;
      const k = whose(); if (o.of && o.of !== k) return false;
      v = v || docV(); if (!v && !o.off) return false;
      const st = hold(), was = st.consent[k];
      st.consent[k] = o.off ? null : Object.assign({ at: Date.now(), v: String(v) }, k === 'self' ? { by: aud() } : {});
      if (!keep()) { if (!o.off) { st.consent[k] = was; return false; } }
      tell(true); return true;
    }

    // ---------- 那道题 ----------
    // 还要等多少毫秒。错的时候手机时间是乱的（比如快了四年），后来改对了：从现在重新等 10 分钟，不会一直锁着
    function gateLeft() {
      if (!pub()) return 0;
      const st = state(), g = st.gate, now = Date.now();
      if (g.until - now > GATE.wait) { g.until = now + GATE.wait; if (st === R) keep(); }
      return Math.max(0, g.until - now);
    }
    // 答错一次；错满 5 次要等 10 分钟。返回还要等多少毫秒
    function gateMiss() {
      if (!pub()) return 0;
      const g = hold().gate; if (gateLeft() > 0) return gateLeft();
      g.miss++; if (g.miss >= GATE.tries) { g.miss = 0; g.until = Date.now() + GATE.wait; }
      keep(); return gateLeft();
    }

    // ---------- 改人 ----------
    // 苹果这一次打开给的：{ cls: 'child' | 'teen' | 'adult' | 'none', checked }；null = 还没问。只放在手里，不写进手机
    let sure = null;
    const over = (a, b) => AUDS.indexOf(a) > AUDS.indexOf(b);
    // 改成 to 要不要先过那三道锁：比现在选的大（6–8 改 9–12 不算）；登录过孩子账号的手机（left）、苹果说过更小的也要——不过锁也能记下选了什么，但是不会变大
    function needs(to) {
      if (!pub() || young(to)) return '';
      const st = state(), a = audOf(to);
      return (st.band !== null && over(a, audOf(st.band))) || mix() === 'left' || (st.store && over(a, st.store)) ? 'apple' : '';
    }
    const hold = () => { if (!R) { R = state(); keep(); } return R; };
    const note = (st, from, to, how) => { st.log = st.log.concat({ from, to, at: Date.now(), how }).slice(-LOGS); };

    // 把一份存档里的四个旧记号改成 b；改了返回 true。
    // 存档里那份旧的同意（family.consent）不是这个人的就去掉：不然 echo-who 没了、坏了的时候，大人按过的会变成「家长替孩子同意的」
    function copyTo(s, b) {
      const kid = young(b), was = JSON.stringify([s.settings, s.place, obj(s.teach).who]), con = oldConsent(s), other = b === 'teen' && claim(s) === 'adult';   // 要在改记号以前看
      if (!s.settings || typeof s.settings !== 'object') s.settings = {};
      s.settings.learner = kid ? 'kid' : 'open';
      if (!s.place || typeof s.place !== 'object') s.place = {};
      s.place.who = kid ? 'child' : b;
      if (s.teach && typeof s.teach === 'object') s.teach.who = b;
      const f = s.settings.family;
      if (f && typeof f === 'object') {
        if (f.consent && (!con || con.to !== (kid ? 'parent' : 'self') || other)) f.consent = null;
        f.who = kid ? 'kid' : 'open';
      } else if (s.teach && typeof s.teach === 'object') s.settings.family = { who: kid ? 'kid' : 'open', step: '', done: '' };
      return JSON.stringify([s.settings, s.place, obj(s.teach).who]) !== was;
    }
    function copies(b) {
      if (!isBand(b)) return;
      const now = live(), lk = liveKey();
      if (now && copyTo(now, b)) liveSave();
      saveKeys().forEach(k => {
        if (now && k === lk) return;   // 眼前这一份由 game.js 自己存
        const s = parse(read(k)); if (s && typeof s === 'object' && copyTo(s, b)) write(k, JSON.stringify(s));
      });
      memo = { txt: null, s: null };
    }

    // 唯一能改的入口。o.how：'apple' 三道锁都过了（苹果这一次说到了那个年龄，这里再对一遍）/ 'pin'、'gate' 过了家长那道关，只把错几次清掉 / 不写 = 普通地改。
    // 不合规矩的返回 false，什么都不动
    function set(to, o) {
      const how = (o && o.how) || '', full = how === 'apple', passed = full || how === 'pin' || how === 'gate';
      if (!isBand(to)) return false;
      if (!pub()) {
        const s = live(); if (!s) return false;
        s.settings.learner = young(to) ? 'kid' : 'open';
        const f = obj(s.settings.family); if (f.path) f.who = f.path === 'open' ? 'open' : 'kid';   // 首次设置走的是哪条路（setup.js 的 F.path）：旧记号照旧跟着它，在设置里换人不改它
        liveSave(); tell(); return true;
      }
      if (full && (!sure || sure.cls === 'none' || over(audOf(to), sure.cls))) return false;
      if (state().band !== null && over(audOf(to), audOf(state().band)) && !full) return false;
      if (how === 'gate' && gateLeft() > 0) return false;
      if (!last) last = snap();
      const st = hold(), from = st.band, was = JSON.stringify(st), up = from !== null && BANDS.indexOf(to) > BANDS.indexOf(from);
      if (from !== to) {
        st.band = to; st.at = Math.max(Date.now(), st.at + 1);   // 一次比一次大：几个标签页靠它认哪一份新
        note(st, from, to, from === null ? (full ? how : 'first') : full && up ? how : up ? 'free' : 'lower');
        // 孩子的手机改大了：以前那份「我同意」不接着算，要他自己再看一遍说明
        if (young(from) && !young(to)) st.consent.self = null;
      }
      if (passed) st.gate = { miss: 0, until: 0 };
      if (full) { st.store = sure.cls; if (!acct().age && st.acc) st.acc = null; }   // 登录着的账号不归手机改
      // 往大改：先存这里、再改抄本；往小改反过来。中间断了，剩下的都是小的那个
      if (up) { if (!keep()) { R = JSON.parse(was); return false; } copies(to); } else { copies(to); keep(); }
      tell(); return true;
    }
    // 苹果这一次给的（'none' = 没给、问不到）。只会变小：以前说过孩子、13–17 的，后来说大了也先不算，要过那三道锁（set 的 how:'apple'）
    function store(a, o) {
      if (!pub()) return false;
      const st = hold(), v = a == null || a === 'none' ? 'none' : isAud(a) ? a : 'child', was = st.store;
      sure = { cls: v, checked: v !== 'none' && !!(o && o.checked) };
      if (v === 'none') { if (was === 'adult') st.store = null; } else if (!was || over(was, v)) st.store = v;
      if (st.store !== was) keep();
      tell(); return true;
    }

    // ---------- 接进游戏 ----------
    // 眼前这份存档换了（开机、恢复备份、清空进度、换语言以后）叫一次：里面的人更小就改小，然后把抄本写齐。永远不会改大
    function sync() {
      if (!pub()) { tell(); return api; }
      const st = hold(), s = live(), c = s ? claim(s) : '';
      if (isBand(c) && (st.band === null ? young(c) : BANDS.indexOf(c) < BANDS.indexOf(st.band))) {
        note(st, st.band, c, 'lower'); st.band = c; st.at = Math.max(Date.now(), st.at + 1); keep();
      }
      accNow(); copies(st.band); tell(); return api;
    }
    function use(get, save) { HOOK = { get, save }; return sync(); }

    const snap = () => JSON.stringify({ aud: aud(), band: band(), mix: mix() });
    const on = (ev, fn) => { if (ev === 'change' && typeof fn === 'function') { if (!last && awake()) last = snap(); subs.push(fn); } return () => { subs = subs.filter(x => x !== fn); }; };
    // 人变了：先告诉字表用哪一套说法，再告诉别人。force：人没变、同意变了
    function tell(force) {
      const k = snap(), now = JSON.parse(k), was = last ? JSON.parse(last) : null;
      const I = root.EchoI18n; if (I && I.audience) I.audience(pub() && now.aud !== 'child' ? now.aud : '');
      if (k === last && !force) return;
      last = k; if (!was) return;   // 第一次只是记下来
      subs.slice().forEach(f => { try { f(now, was); } catch (e) { oops('change: ' + (e && e.message)); } });
    }
    const awake = () => !!(HOOK || R || read(KEY) != null);
    // 另一个标签页写了 echo-who（只有网页版会有两个标签页）：重新读。
    // 那边要是一直忙着，写回来的可能是它手里旧的那份：比这里选的大、又不比这里新，就不认，把这里的写回去（往小的一律认）
    function other() {
      const mine = R; R = null; const st = state();
      if (mine && isBand(mine.band) && st.at <= mine.at && (st.band === null ? young(mine.band) : BANDS.indexOf(st.band) > BANDS.indexOf(mine.band))) { R = mine; keep(); }
      // 眼前这份存档的记号也跟着改，不然这一页下次存的时候又把旧的写回去。只改手里的，不存：这一页的进度可能比那边旧
      const s = live(), b = state().band; if (s && isBand(b)) copyTo(s, b);
      memo = { txt: null, s: null };
    }
    try {
      if (root.addEventListener) {
        root.addEventListener('echo-account', () => { if (awake()) tell(); });
        root.addEventListener('storage', e => { if (!e || e.key !== KEY || !awake()) return; if (pub()) other(); tell(); });
      }
    } catch (e) { /* 没有事件就算了 */ }

    const api = {
      KEY, BANDS: BANDS.slice(), CAN: Object.assign({}, CAN), FOR: Object.keys(FOR), GATE: Object.assign({}, GATE), DOORS: ['list', 'topic', 'use', 'map', 'quest'],
      aud, band, child, can, ok, canTalkTo, isKid, agreed, agree, set, mix, on,
      needs, gateLeft, gateMiss, store, use, sync, pub, claim,
      sure: () => (sure ? Object.assign({}, sure) : null),     // 苹果这一次打开给的；null = 还没问
      shared: () => (pub() ? state().store : null),            // 苹果以前给过什么（18+ 的下次打开悄悄再问）
      phone: () => (pub() ? state().band : band()),            // 手机上自己选的（不看账号）；null = 还没答，要问一次
      consent: () => JSON.parse(JSON.stringify(state().consent)),
      log: () => JSON.parse(JSON.stringify(state().log)),
      reload: () => { R = null; me = { txt: null, age: null }; memo = { txt: null, s: null }; tell(); return api; },   // 测试直接改了 localStorage 以后叫
    };
    return api;
  }

  const api = make(root);
  api.make = make;
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoWho = api;
})(typeof window !== 'undefined' ? window : globalThis);
