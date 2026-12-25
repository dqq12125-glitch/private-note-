// 回声岛 · 界面语言（window.EchoI18n / Node 模块）
// 2026-11-19：游戏要给所有人用，不只是看得懂中文的人——界面上的字不再直接写在代码里，放进「字表」，按界面语言取。
// 现在有中文（zh，默认，老存档都是它）和英文（en）；新加的功能（能力检测、分级、谁在学……）已经全部走这里，
// 游戏里原来那两千多句中文以后一批一批搬进来（搬的时候照下面的用法）。
//
// 用法：
//   EchoI18n.add({ zh: { 'place.title': '能力检测' }, en: { 'place.title': 'Level check' } });   // 每个文件登记自己的字表，键加上自己的前缀
//   const t = EchoI18n.t, h = EchoI18n.h;
//   t('place.left', { n: 3 })            → 纯文字（toast、textContent、aria-label、prompt 用）：{n} 换成参数，参数原样放进去
//   h('place.hello', { name })           → 拼进 innerHTML 用：字表里的文字可以带 <b> 这类标签，**参数**先转义再放进去
//   `<p>${h('place.hello', { name })}</p>`   // 模板字符串里直接用
//   复数：值写成 { one: '{n} item', other: '{n} items' }，按参数 n 和这门语言的复数规则挑（中文只用 other）；
//         还可以写 zero（n 是 0 时优先用它），比如 { zero: '没有记录', other: '{n} 条记录' }
//   EchoI18n.raw('game.praise')          → 原样取出来（数组、对象也行，比如一组表扬的话）
//   EchoI18n.pick({ zh: '苹果', en: 'apple' })  → 数据里按语言写的字段，取当前界面语言的那个（没有返回 undefined；第二个参数给语言，第三个给 true 就退回中文 / 第一个有的）
//   EchoI18n.gloss(台词)                 → 内容（英文台词、线索……）在界面语言里的意思：中文界面给 zh；英语界面 / 没有这门语言的意思给 null（不显示、不出「译」）
//   EchoI18n.label(道具)                 → 数据里的名字：界面语言 → 英文 → 中文（道具、属性、招式名这种 { zh, en } 的）
// 取不到：这门语言 →（繁体中文再找简体，逐字转成繁体）→ 英文 → 键本身（界面上看到键名就知道哪句漏了）。不是中文界面，绝不出中文。
//   EchoI18n.missing() 给测试用，列出中文、英文哪边缺键；teach/strings.js 的「te.」那一组七种语言都要齐。别的语言缺什么看 tools/i18n/check.js。
// 界面语言存在 S.settings.ui：game.js 启动时 EchoI18n.use(() => S.settings.ui)。
//
// 2026-12-17：界面语言从两种变成七种（tools/teach/TEACH.md §12）。中文、英文写在各个源文件里；另外五种在 i18n/<语言>.js
// （node tools/i18n/build.js 打出来的，源文件 tools/i18n/<语言>.json），选了那门语言才插 <script>（file:// 也能用）：
//   · 打开页面时：下面的 boot() 看存档里的界面语言（没有存档就看手机的语言），是那五种就当场 document.write 一个 <script>，
//     排在别的脚本前面跑完——所以第一屏画出来的时候字已经在了，start() 不用等。
//   · 换语言时：EchoI18n.load(语言, cb)。文件没到以前画面照旧是原来的语言，到了再换（game.js 的 setUi）；没拿到也换，缺的字先出英文，
//     下次打开或者再点一次会重新拿。文件晚到了就叫 EchoI18n.on(fn) 登记的函数，把画面重画一遍。
//   · 一个文件里有三样：t 界面文字 { 键: 值 }；n 名字 { 英文名: 这门语言的名字 }（地名、人名、道具、招式……数据里只有 zh / en 的，label() 按英文名找）；
//     i18n/story-<语言>.js 里是 s 台词的意思 { 英语原文: 意思 }（带 {空} 的是模板）。
//   EchoI18n.line('Hello again!')        → 这句英语在界面语言里的意思；没有翻的 null。{ lang: 'ja' } 是在学日语：意思里的「英语」换成「日语」
//   EchoI18n.server()                    → 发给服务器的界面语言：服务器还只认中文、英文，别的发 en
//   EchoI18n.choices()                   → 语言选择里列哪几种：公开版七种，家庭版还是中文、英文
(function (root) {
  'use strict';
  const BASE = 'zh';
  // 界面语言的名单。name 是这门语言自己的写法（语言选择页上用；full 是七种都列出来时用的：两种中文要分得开），en 是它的英文名（给 AI 的提示里用），
  // html 是 <html lang>，loc 是日期、数字的写法，from 是找不到字时往哪儿退（顺着找，最后都是英文；不是中文界面绝不退到中文）
  const LANGS = [
    { id: 'zh', name: '中文', full: '简体中文', en: 'Chinese', html: 'zh-CN', loc: 'zh-CN', from: ['zh'] },
    { id: 'en', name: 'English', en: 'English', html: 'en', loc: 'en-GB', from: ['en'] },
    { id: 'es', name: 'Español', en: 'Spanish', html: 'es-419', loc: 'es-419', from: ['es', 'en'], file: 1 },
    { id: 'pt', name: 'Português', en: 'Portuguese', html: 'pt-BR', loc: 'pt-BR', from: ['pt', 'en'], file: 1 },
    { id: 'ja', name: '日本語', en: 'Japanese', html: 'ja', loc: 'ja-JP', from: ['ja', 'en'], file: 1 },
    { id: 'zh-Hant', name: '繁體中文', en: 'Traditional Chinese', html: 'zh-Hant', loc: 'zh-TW', from: ['zh-Hant', 'zh', 'en'], file: 1 },
    { id: 'id', name: 'Bahasa Indonesia', en: 'Indonesian', html: 'id', loc: 'id-ID', from: ['id', 'en'], file: 1 },
  ];
  const T = {};          // 语言 → { 键: 文字 | 数组 | { one, other, … } }
  const N = {}, SL = {}, SP = {}, CV = {};   // 语言 → 名字 { 英文名: 名字 }、台词 { 英语: 意思 }、台词模板 [{ re, keys, v }]、简转繁 { c: 字, w: 词 }
  let cur = BASE, getter = null;
  const LG = l => LANGS.find(x => x.id === l);
  const known = l => LANGS.some(x => x.id === l);
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  // 一个语言标记（BCP 47：zh-TW、pt-PT、es-419、in-ID……）是哪一种；不认识的 ''
  function match(tag) {
    const s = String(tag || '').replace(/_/g, '-').toLowerCase(), a = s.split('-')[0];
    if (a === 'zh' || a === 'yue') {
      if (/-hans\b/.test(s)) return 'zh';
      return /-(hant|tw|hk|mo)\b/.test(s) || s === 'yue' ? 'zh-Hant' : 'zh';
    }
    if (a === 'in') return 'id';   // 老安卓的印尼语写 in
    return a !== 'zh-hant' && known(a) ? a : '';
  }
  // 手机的语言 → 界面语言：顺着手机的单子找第一个认识的；都不认识是英文。中文只有排在第一个才算（手机是越南语的人不该看到中文）
  function fromDevice(list) {
    try { list = list || (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]); } catch (e) { list = []; }
    list = Array.prototype.slice.call(list || []);
    for (let i = 0; i < list.length; i++) { const l = match(list[i]); if (l && (i === 0 || !/^zh/.test(l))) return l; }
    return 'en';
  }

  // 现在的界面语言（没写 = 中文，老存档都是；写了不认识的 = 英文）
  const norm = l => (known(l) ? l : l ? 'en' : BASE);
  function lang() {
    let l = cur;
    if (getter) { try { l = getter() || cur; } catch (e) { l = cur; } }
    return norm(l);
  }
  // tables = { zh: { 键: 值 }, en: { … } }
  function add(tables) {
    for (const l of Object.keys(tables || {})) Object.assign(T[l] || (T[l] = {}), tables[l]);
    return api;
  }
  // 顺着这门语言的 from 找；繁体界面拿到的是简体那份时，逐字转成繁体再给
  function find(key, l) {
    const from = (LG(l) || { from: [l, 'en'] }).from;
    for (const f of from) if (own(T[f], key)) return { v: onPad(f === 'zh' && l !== 'zh' ? deep(T[f][key], x => conv(x, l)) : T[f][key], f === 'zh' ? l : f, key), l: f };
    return null;
  }
  // iPad 上「手机」换成 iPad（ipad.js 的 word）；手机上没有 EchoPad，原样
  const onPad = (v, l, key) => (root.EchoPad ? root.EchoPad.word(v, l, key) : v);
  const deep = (v, fn) => (typeof v === 'string' ? fn(v) : Array.isArray(v) ? v.map(x => deep(x, fn)) : v && typeof v === 'object' ? Object.keys(v).reduce((o, k) => { o[k] = deep(v[k], fn); return o; }, {}) : v);
  // 简体 → 繁体（表在 i18n/zh-Hant.js 里：先换词，再换字）。没有表（文件没拿到）就原样
  function conv(s, l) {
    const c = CV[l || lang()];
    if (!c || typeof s !== 'string' || !s) return s;
    if (c.re) s = s.replace(c.re, m => c.w[m]);
    let o = '';
    for (const ch of s) o += own(c.c, ch) ? c.c[ch] : ch;
    return o.replace(/[\ue000-\uefff]/g, m => c.back[m] || m);
  }
  const PR = {};
  // 复数：中文、日语、印尼语只有 other；葡语（巴西）0 和 1 都算 one；西语、英语 1 是 one。没有 Intl.PluralRules 的老手机照这个算
  function plural(l, n) {
    try { PR[l] = PR[l] || new Intl.PluralRules(l); return PR[l].select(n); } catch (e) { return /^(zh|ja|id)/.test(l) ? 'other' : n === 1 || (l === 'pt' && n === 0) ? 'one' : 'other'; }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // {名字} 换成参数；没给这个参数就原样留着（一眼看得出漏了）
  function fill(s, p, safe) {
    return String(s).replace(/\{(\w+)\}/g, (m, k) => (p && p[k] != null ? (safe ? esc(p[k]) : String(p[k])) : m));
  }
  // 别的语言的课（tools/course/ENGINE.md）：界面上写着「英语」的那几句另有一份「.c」的写法（{lang} = 在学的语言名），
  // game.js 在学别的语言时 variant('.c', () => ({ lang })) 打开：键有 .c 版本就用它。英语课不打开，一切照旧
  let VAR = '', VARP = null;
  function variant(sfx, params) { VAR = sfx || ''; VARP = params || null; return api; }
  // 第二层：13 岁以上的另一种说法，写成「键@adult」（18+）、「键@teen」（13–17）、「键@open」（两种都用），在 who-texts.js 里。
  // who.js 知道是谁以后叫 audience('adult' / 'teen' / '')；孩子（和家庭版）是 ''：不找第二层，拿到的字和以前一样
  let AUD = null;
  function audience(a) { AUD = a === 'adult' ? ['@adult', '@open'] : a === 'teen' ? ['@teen', '@open'] : null; return api; }
  // 给他看的是哪个键：键.c@adult → 键.c@open → 键@adult → 键@open；都没有返回 ''（照旧找 键.c、键）
  function forWho(key, l, vr) {
    for (const v of vr ? [vr, ''] : ['']) for (const a of AUD) if (find(key + v + a, l)) return key + v + a;
    return '';
  }
  function text(key, p, l, safe) {
    const k1 = AUD ? forWho(key, known(l) ? l : lang(), VAR) : '';
    if (k1) { if (VAR && k1.startsWith(key + VAR + '@')) p = Object.assign({}, typeof VARP === 'function' ? VARP() : VARP, p); key = k1; }
    else if (VAR && find(key + VAR, known(l) ? l : lang())) { key = key + VAR; p = Object.assign({}, typeof VARP === 'function' ? VARP() : VARP, p); }
    const f = find(key, known(l) ? l : lang());
    if (!f) return key;
    let v = f.v;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const n = p ? +p.n : NaN;
      v = (n === 0 && v.zero != null ? v.zero : v[plural(f.l, n)]);
      if (v == null) v = f.v.other != null ? f.v.other : '';
    }
    return fill(Array.isArray(v) ? v.join('') : v, p, safe);
  }
  const t = (key, p, l) => text(key, p, l, false);
  const h = (key, p, l) => text(key, p, l, true);
  function raw(key, l) { const l1 = known(l) ? l : lang(), f = find((AUD && forWho(key, l1, '')) || key, l1); return f ? f.v : undefined; }
  // 数据里只有 zh / en 的东西，在另外五种语言里的写法：名字表、台词表里按英文找；繁体从简体转。没有给 null
  const extra = l => l !== 'zh' && l !== 'en';
  function other(o, l, course) {
    if (!extra(l)) return null;
    const en = typeof o.en === 'string' ? o.en : '';
    if (en) {
      const two = en + '|' + (typeof o.zh === 'string' ? o.zh : '');   // 同一个英文有两个意思的（Poison：属性「毒」、状态「中毒」）名字表里写成「英文|中文」
      if (own(N[l], two)) return N[l][two];
      if (own(N[l], en)) return N[l][en];
      const s = line(en, { ui: l, lang: course }); if (s != null) return s;
    }
    return l === 'zh-Hant' && typeof o.zh === 'string' && o.zh ? conv(o.zh, l) : null;
  }
  // 台词表里找一句：先找整句，再对模板（空里的怪兽名、道具名照名字表换）
  function one(en, l) {
    if (own(SL[l], en)) return SL[l][en];
    for (const p of SP[l] || []) {
      const m = p.re.exec(en);
      if (m) return p.v.replace(/\{(\w+)\}/g, (x, k) => { const i = p.keys.indexOf(k); return i < 0 ? x : own(N[l], m[i + 1]) ? N[l][m[i + 1]] : m[i + 1]; });
    }
    return null;
  }
  // 一句英语（台词、告示牌）在界面语言里的意思；没有翻的 null（不退到英文：英文就是要学的那句）。中文、英文界面一律 null（中文的意思写在页面的 zh 里）
  // o.ui 哪种界面语言（不给 = 现在的）；o.lang 在学哪门语言：不是英语课时，意思里的「英语」换成那门语言的名字
  function line(en, o) {
    const l = (o && o.ui) || lang();
    if (!extra(l) || en == null || en === '') return null;
    en = String(en);
    const c = o && o.lang;
    // 讲英语词形的几句（“Ate” is the past of “eat”）：学英语时引号里留英文原词；学别的语言时用「原句|c」那份
    let v = c && c !== 'en' && own(SL[l], en + '|c') ? SL[l][en + '|c'] : one(en, l);
    // 几句拼成的（今日目击的线索：在哪里藏着 + 什么特点）：一句一句都有才拼起来
    if (v == null) {
      const a = en.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [];
      if (a.length > 1 && a.join('') === en) { const b = a.map(x => one(x.trim(), l)); if (b.every(x => x != null)) v = b.join(/^(ja|zh)/.test(l) ? '' : ' '); }
    }
    if (v == null) return null;
    if (c && c !== 'en' && /English/.test(en)) { const a = text('pk.name.en', null, l, false), b = text('pk.name.' + c, null, l, false); if (a && b && a !== 'pk.name.en') v = v.split(a).join(b); }
    return v;
  }
  // 数据 o 里 l 这门语言的那一格。印尼语的代号正好是 id，而道具、委托、地图的数据自己也有 id（'q0-cap'）：
  // 只有 id 一格、或者还写着别的几种语言的，才当成印尼语
  function at(o, l) {
    if (l === 'id' && o.id != null && Object.keys(o).length > 1 && !LANGS.some(x => x.id !== 'id' && extra(x.id) && o[x.id] != null)) return undefined;
    return o[l];
  }
  // 数据里按语言写的字段 { zh: …, en: … }
  function pick(o, l, fallback) {
    if (!o || typeof o !== 'object') return undefined;
    l = l || lang();
    if (at(o, l) != null) return at(o, l);
    if (extra(l)) { const x = other(o, l); if (x != null) return x; if (o.en != null) return o.en; }
    if (!fallback) return undefined;
    if (o[BASE] != null) return o[BASE];
    const k = Object.keys(o)[0];
    return k ? o[k] : undefined;
  }
  // 内容的「意思」：剧情 / 村民的台词、委托、目击线索……英文是要学的内容，旁边的 zh 是它的中文意思（以后加 fr、es……就是那门语言的意思）。
  // gloss(o) = 这句内容在现在的界面语言里的意思；界面语言就是要学的语言（英语界面学英语）、或者内容没有这门语言的意思 → null（不显示，也不出「译」按钮）。
  // 和 pick 的区别：英语界面时 pick 会拿到 o.en（内容本身），gloss 给 null；没有这门语言的意思时也不退回中文。
  // 另外五种语言：先找台词表、名字表，繁体从简体转；还没有的——学的是别的语言就给英文那份意思，学的就是英语给 null（英文是内容本身）
  function gloss(o, target) {
    const l = lang(), tg = target || 'en';
    if (!o || typeof o !== 'object' || l === tg) return null;
    const v = at(o, l);
    if (v != null && v !== '') return v;
    if (!extra(l)) return null;
    const x = other(o, l, tg);
    return x != null && x !== '' ? x : tg !== 'en' && o.en ? o.en : null;
  }
  // 数据里的名字（道具、属性、招式……有 zh / en 两个字段）：现在的界面语言 → 英文 → 中文（别的语言的人看英文名比看中文名强）
  function label(o) {
    if (!o || typeof o !== 'object') return o == null ? '' : String(o);
    const l = lang();
    if (at(o, l) != null) return at(o, l);
    const x = other(o, l);
    return x != null ? x : o.en != null ? o.en : o[BASE] != null ? o[BASE] : '';
  }
  // 换界面语言（game.js 把它存进 S.settings.ui）；顺手改 <html lang>，读屏和浏览器的翻译提示才对
  function set(l) {
    cur = norm(l);
    try {
      const el = root.document && root.document.documentElement;
      if (el) {
        el.lang = (LG(lang()) || LANGS[0]).html;
        // 在学的语言也写上（data-learn），style.css 按它挑汉字的字形。中文、英文界面不写，和原来一样
        const P = root.EchoPacks; if (extra(lang())) el.dataset.learn = (P && P.on && P.course()) || 'en'; else if (el.dataset && el.dataset.learn) delete el.dataset.learn;
      }
    } catch (e) { /* 没有页面（Node） */ }
    const now = lang(); if (!ready(now)) load(now, ok => { if (ok) fire(now); });   // 那五种语言的字还没进来（导入了别处的存档）：去拿，到了叫 on() 登记的函数重画
    return cur;
  }
  // ---------- 另外五种语言的文件 ----------
  // 打出来的文件（i18n/<语言>.js、i18n/story-<语言>.js）叫这个把内容放进来：{ t 界面文字, n 名字, s 台词, conv 简转繁 { c: '简繁简繁…', w: { 词: 词 } } }
  const GOT = {};   // 界面文字已经放进来的语言
  function put(l, d) {
    if (d.t) { add({ [l]: d.t }); GOT[l] = 1; }
    if (d.n) Object.assign(N[l] || (N[l] = {}), d.n);
    if (d.s) {
      const L = SL[l] || (SL[l] = {}), P = SP[l] || (SP[l] = []);
      for (const en of Object.keys(d.s)) {
        if (!/\{\w+\}/.test(en)) { L[en] = d.s[en]; continue; }
        const keys = [];
        // 模板：{空} 的地方什么都行（主角的名字、怪兽名）。只有一个空、别的什么都没有的不收——什么都对得上
        const re = en.split(/(\{\w+\})/).map(x => { const m = /^\{(\w+)\}$/.exec(x); if (m) { keys.push(m[1]); return '(.{1,60}?)'; } return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
        const n = en.replace(/\{\w+\}/g, '').trim().length;
        // 译文里留着「{…}」的（繁体有几句：中文原文那个空填不出来）不能拿去显示；繁体会改从中文那句转
        if (n > 3 && !/\{…\}/.test(d.s[en])) P.push({ re: new RegExp('^' + re + '$'), keys, v: d.s[en], n });
      }
      // 写死的字多的排前面：「Good job, Junior Officer! {x} more to go.」要先于只写死几个字的「Oops! {x}」这类，不然会对到别的句子上
      P.sort((a, b) => b.n - a.n);
    }
    if (d.conv) {
      const c = {}, w = d.conv.w || {}, a = Array.from(d.conv.c || ''), ks = Object.keys(w).sort((x, y) => y.length - x.length), ww = {}, back = {};
      for (let i = 0; i + 1 < a.length; i += 2) c[a[i]] = a[i + 1];
      // 换好的词先写成记号，免得里面的字（「里」「面」「后」）又被逐字的表换一遍
      let n = 0xe000;
      ks.forEach(k => { const m = String.fromCharCode(n++); ww[k] = m; back[m] = w[k]; });
      CV[l] = { c, w: ww, back, re: ks.length ? new RegExp(ks.join('|'), 'g') : null };
    }
    return api;
  }
  // 文件在哪：和 i18n.js 同一个地方的 i18n/ 里（tools/ 下面的小页面也能用）
  const DIR = (() => { try { const s = root.document.currentScript; return s && s.src ? s.src.replace(/[^/]*$/, '') + 'i18n/' : 'i18n/'; } catch (e) { return 'i18n/'; } })();
  const ST = {}, ON = [];   // 语言 → { s: 'wait' | 'ok' | 'bad', cbs, n }
  const fire = l => { if (l === lang()) ON.forEach(f => { try { f(l); } catch (e) { /* 重画出错不影响别的 */ } }); };
  const tag = (src, ok, bad) => { const d = root.document, e = d.createElement('script'); e.src = src; e.async = true; e.onload = ok; e.onerror = bad; (d.head || d.documentElement).appendChild(e); };
  // 台词表大一些，后到也不要紧（进大地图以前早就到了）
  const story = l => { try { tag(DIR + 'story-' + l + '.js', null, null); } catch (e) { /* 没有台词表：先出英文 */ } };
  // 现在能不能画这门语言：中文、英文写在源文件里，一直能；另外五种要文件到了
  const ready = l => !(LG(l || lang()) || {}).file || !!GOT[l || lang()];
  // 拿这门语言的文件。cb(拿到没有)：已经有了当场叫；8 秒没到当没拿到（后来到了照样放进来，再叫 on() 的函数）。没拿到的下次再叫会重新拿
  function load(l, cb) {
    cb = cb || (() => { });
    if (ready(l) || !known(l)) { cb(ready(l)); return api; }
    if (!root.document || !root.document.createElement) { cb(false); return api; }
    const t0 = ST[l] || (ST[l] = { s: '', cbs: [], n: 0 });
    t0.cbs.push(cb);
    if (t0.s === 'wait') return api;
    t0.s = 'wait'; t0.n++;
    let tm = 0;
    const end = ok => { const q = t0.cbs; t0.cbs = []; clearTimeout(tm); q.forEach(f => f(ok)); };
    const ok = () => { const late = !t0.cbs.length; t0.s = GOT[l] ? 'ok' : 'bad'; if (GOT[l]) { story(l); if (late) fire(l); } end(!!GOT[l]); };
    try { tag(DIR + l + '.js' + (t0.n > 1 ? '?r=' + t0.n : ''), ok, () => { t0.s = 'bad'; end(false); }); } catch (e) { t0.s = 'bad'; end(false); return api; }
    tm = setTimeout(() => { if (t0.s === 'wait') end(false); }, 8000);
    return api;
  }
  // 文件晚到（画面已经画过了）时叫：game.js 重画首页
  const on = fn => { if (typeof fn === 'function') ON.push(fn); return api; };
  // 打开页面：存档里的界面语言是那五种里的一种、或者这台手机还没有存档而手机的语言是，就当场把文件排进来（别的脚本跑之前就到了）
  function boot() {
    const d = root.document;
    if (!d || d.readyState !== 'loading' || !d.currentScript || d.currentScript.async || d.currentScript.defer || !d.write) return;
    let l = '';
    try {
      const L = root.localStorage, c = L.getItem('echo-course') || 'en', raw = L.getItem('echo-island-v1' + (c === 'en' ? '' : '@' + c)) || L.getItem('echo-island-v1');
      if (raw) l = (/"ui":"(es|pt|ja|zh-Hant|id)"/.exec(raw) || [])[1] || '';
      else {
        let any = false;
        for (let i = 0; i < L.length; i++) if (String(L.key(i)).indexOf('echo-island-v1') === 0) any = true;
        if (!any) l = fromDevice();
      }
    } catch (e) { return; }
    if (!(LG(l) || {}).file) return;
    const t0 = ST[l] = { s: 'wait', cbs: [], n: 1 };
    root.__echoI18nAt = ok => { t0.s = ok && GOT[l] ? 'ok' : 'bad'; if (GOT[l]) story(l); const q = t0.cbs; t0.cbs = []; q.forEach(f => f(!!GOT[l])); };
    try { d.write('<script src="' + DIR + l + '.js" onload="__echoI18nAt(1)" onerror="__echoI18nAt(0)"><\/script>'); } catch (e) { t0.s = ''; }
  }
  // 发给服务器的界面语言：服务器（talk-core.js 的 UI_EN）还只认中文、英文
  const server = l => { l = l || lang(); return l === 'zh' || l === 'en' ? l : 'en'; };
  // 语言选择里列哪几种：公开版（云端模式的销售版）和新的教学开着时七种；家庭版、上门安装的销售版还是中文、英文两种（别的语言没翻他们那几页）
  function choices() {
    let all = false;
    try { all = !!(root.EchoTeach && root.EchoTeach.on) || !!(root.DEX && root.DEX.sales && root.EchoCloud && root.EchoCloud.on); } catch (e) { all = false; }
    const l = lang();
    return LANGS.filter(x => all || !x.file || x.id === l).map(x => ({ id: x.id, name: all && x.full ? x.full : x.name }));
  }
  // 以后的语言从哪儿读（game.js：() => S.settings.ui）
  function use(fn) { getter = typeof fn === 'function' ? fn : null; set(lang()); return api; }
  // 哪门语言缺哪些键（以中文的为准；prefix 只看某个前缀）。测试用。
  // 只比中文和英文；另外五种语言只比 teach/strings.js 的「te.」那一组（写在源文件里，七种都要齐），别的在 tools/i18n/check.js 里查
  function missing(prefix) {
    const out = {}, base = Object.keys(T[BASE] || {}).filter(k => !prefix || k.startsWith(prefix));
    for (const x of LANGS) {
      if (x.id === BASE) continue;
      const mine = k => !x.file || k.startsWith('te.');
      const m = base.filter(k => mine(k) && !own(T[x.id], k));
      const more = Object.keys(T[x.id] || {}).filter(k => mine(k) && (!prefix || k.startsWith(prefix)) && !own(T[BASE], k));
      if (m.length || more.length) out[x.id] = { missing: m, extra: more };
    }
    return out;
  }
  const api = {
    BASE, LANGS, add, t, h, raw, pick, gloss, label, lang, set, use, missing, esc, variant, audience,
    // 有没有这个键：看这门语言自己和它会退到的那几种（别的语言界面里还没翻、但有英文的也算有）
    has: (key, l) => !!find(key, l || lang()),
    keys: l => Object.keys(T[l || BASE] || {}),
    name: l => (LG(l) || {}).name || l,     // 这门语言自己的写法
    enName: l => (LG(l) || {}).en || '',   // 英文名
    // 七种语言（2026-12-17）
    known, match, fromDevice, line, conv, put, load, ready, on, server, choices,
    locale: l => (LG(l || lang()) || LANGS[0]).loc,   // 日期、数字按哪种写法
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.EchoI18n = api; boot(); }
})(typeof window !== 'undefined' ? window : globalThis);
