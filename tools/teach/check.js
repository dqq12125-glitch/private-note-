// 查教学内容（合同 TEACH.md §7 的「check.js 拦下」+「第二版加的几样」+ 计划）。给作者看的话是英语：哪一条、错在哪、怎么改
// 运行：node tools/teach/check.js en            查这门语言写好的每座岛（连各种意思）
//       node tools/teach/check.js en 0          只查第 0 座岛        node tools/teach/check.js en 0.1   只看一节的
//       node tools/teach/check.js en 0.1 --plan   照计划这一节要写什么      node tools/teach/check.js en 0 --mean pt --todo   还缺哪些葡语意思
//       --quick 不跑打分模块（几秒）   --mean pt 只查葡语的意思   --src <文件夹> 源文件放在别处   --json 给脚本用
// 有错退出码 1；warn 不拦，但要看一眼。规则代号写在方括号里，tests/teach-content.test.js 和 AUTHORS.md 用的是同一套
'use strict';
const path = require('path');
const Z = require('./lib/src.js');
const { packMean } = require('./lib/pack.js');
const { cjk, bare, same, slotsOf } = Z;

// 有这几样错，后面的（打分、打包）做了也没意义
const BROKEN = new Set(['json', 'file', 'list', 'p', 'seg', 'join']);
// 每样东西认得的键：写错键名的（use、meaning…）会一声不响地没用
const KEYS = { unit: 'unit lang skip same items lines look talks hear probe', echo: 'id c lesson n kind t p g ok ex note pic self alt w set say', line: 'id lesson role t p uses g ok w alt note', look: 'id lesson ex mark ask wrong g', hear: 'id lesson t p g reply note', talk: 'id lesson kind who start short nodes', step: 'say want take plus you show react next openq pick', 'islander line': 'id t p g v if ifnot who note' };
const ROLES = { swap: 3, look: 1, new: 4, extra: 6 }, KINDS = ['word', 'phrase', 'frame'], TALKS = ['lesson', 'use', 'island', 'again'];
const arr = v => Array.isArray(v) ? v : v == null ? [] : [v];
const HINT = /[(（][^()（）]+[)）]/;                          // 意思里括号的那一段：岛民在做什么、眼前是什么
const short = (s, n) => { s = String(s); return s.length > (n || 60) ? s.slice(0, n || 60) + '…' : s; };

// 英语课的解释里不许有原句的实词；这些小字不算
const FUNC = new Set(('a an the to of is are am was were be been i you he she it we they and or but this that these those in on at for with by as my your his her its our their me us him them do does did done not no yes so very too just '
  + 'can could will would shall should may might must have has had if then there here up out about one ones s m re ve ll t d').split(' '));
const stem = w => w.replace(/ies$/, 'y').replace(/(?<=\w{3})(ing|ed|es|s)$/, '').replace(/e$/, '');
const words = s => String(s).replace(/\{[^}]*\}/g, ' ').toLowerCase().match(/[a-z]+/g) || [];

function check(lang, opt) {
  opt = opt || {}; const P = Z.plan(), X = Z.source(lang, { src: opt.src }), out = [], C = cjk(lang);
  const add = (lv, code, id, les, msg, fix) => out.push({ lv, code, id: id || '', les: les || '', msg, fix: fix || '' });
  X.errs.forEach(e => add('error', e.code, e.id, '', e.msg, e.fix));
  const zs = opt.unit != null ? [opt.unit] : X.zs;
  zs.forEach(z => { if (!X.units[z]) add('error', 'file', `u${Z.pad2(z)}.json`, '', `tools/teach/lang/${lang}/u${Z.pad2(z)}.json is missing`, 'write it (AUTHORS.md shows the shape)'); });
  const live = zs.filter(z => X.units[z]); if (!live.length) { if (opt.unit == null) add('warn', 'file', '', '', `nothing is written yet in tools/teach/lang/${lang}`, 'start with: node tools/teach/check.js ' + lang + ' 0 --plan'); return finish(); }
  const uses = {};                                         // 哪些小词、哪些形用到了
  const formsUsed = {}, hist = {};

  // ---------- 一块一块 ----------
  // where：learner 学的人说的 / islander 岛民说的 / hear 超过水平、只听的
  function pieces(x, id, les, at, where) {
    const E = (code, msg, fix) => add('error', code, id, les, msg, fix);
    if (x.seg !== undefined || x.r !== undefined) E('seg', '"seg" / "r" are written by hand', 'delete them: build.js makes them from p');
    if (typeof x.t !== 'string' || !x.t) return E('p', 'there is no t (the text)', 'write t');
    if (!Array.isArray(x.p) || !x.p.length) return E('p', 'there is no p (the pieces)', C ? 'write p as [[text, id, reading], …]' : 'write p as [[text, id], …]');
    const bad = x.p.find(q => !Array.isArray(q) || typeof q[0] !== 'string' || !q[0] || typeof q[1] !== 'string' || q.length > 3);
    if (bad) return E('p', 'this piece has the wrong shape: ' + JSON.stringify(bad), C ? 'a piece is [text, id, reading]' : 'a piece is [text, id]');
    const j = Z.joinP(lang, x.p); if (j !== x.t) { let k = 0; while (k < j.length && j[k] === x.t[k]) k++; E('join', `the pieces give "${j}", but t is "${x.t}" (they part at "${short(x.t.slice(Math.max(0, k - 3), k + 8))}")`, C ? 'pieces are joined with nothing between them; a mark belongs to the piece before it' : 'pieces are joined with one space; a mark belongs to its word'); }
    if (!C && x.p.some(q => /^\s|\s$|\s\s/.test(q[0]))) E('join', 'a piece starts or ends with a space', 'cut only at spaces and leave the space out');
    marks(x.t, id, les);
    x.p.forEach(([t, pid, r]) => {
      const slot = /^\{([A-Z]+)(\d?)\}$/.exec(pid), T = bare(t), low = same(t);
      // 读音
      if (C && !slot && pid !== undefined) reading(t, r, pid, E);
      if (slot) {
        const s = slotsOf(t); if (s.length !== 1 || same(t.replace(s[0].all, '')) || s[0].key !== slot[1] + slot[2]) return E('slot', `the piece ["${t}","${pid}"] must hold just {${slot[1]}} or {${slot[1]}:form}`, `write ["{${slot[1]}}","{${slot[1]}}"] and put the other words into pieces of their own`);
        return;
      }
      if (/\{/.test(t)) return E('slot', `the piece "${t}" has a gap, so its id must be the gap too`, 'use {CLASS} as the id, e.g. ["{COUNTRY}.","{COUNTRY}"]');
      if (pid === 'new') { if (where !== 'hear') E('taught', `"${T}" has the id "new" (a word nobody taught)`, '"new" is allowed only in hear lines and in openq'); return; }
      const it = X.items[pid], g = X.glue[pid], o = X.ownId[pid];
      if (!it && !g && !o) { const near = [...Object.keys(X.items), ...Object.keys(X.glue), ...Object.keys(X.ownId)].map(k => [lev(k, pid), k]).sort((a, b) => a[0] - b[0])[0]; return E('id', `the id "${pid}" of the piece "${T}" does not exist`, near && near[0] <= 3 ? `did you mean "${near[1]}"? if not, add it to glue.json (a small word) or use an id of own.json` : /^[a-z]+\./.test(pid) && P.own[pid.split('.')[0]] ? `add ${pid} to own.json` : 'add it to glue.json (a small word), or use the id of an echo'); }
      if (g) {
        (uses[pid] = uses[pid] || []).push({ at, where, id });
        if (!Z.glueForms(g).some(v => same(v[0]) === low)) E('text', `the piece says "${T}", but ${pid} is "${g.t}"`, `write "${g.t}", use another id, or add "${T}" to its "as" list in glue.json`);
        else if (C && typeof r === 'string' && g.r && !Z.glueForms(g).some(v => same(v[0]) === low && same(v[1] || g.r) === same(r))) E('read', `"${T}" is read "${r}" here and "${g.r}" in glue.json`, 'use one reading, or add the second one to "as" as [text, reading]');
        if (where !== 'hear' && X.glueAt(pid) > at) E('taught', `"${T}" (${pid}) may be used from ${g.from} on`, 'say it without this word, or set an earlier "from" if this lesson teaches it');
        if (g.only === 'islander' && where === 'learner') E('taught', `"${T}" (${pid}) is for islanders only`, 'take it out of what the learner says');
      } else if (it) {
        const ways = [it.t, ...arr(it.ok), ...Object.values(it.alt && !Array.isArray(it.alt) ? it.alt : {}).flatMap(a => [a.t, ...arr(a.ok)]), ...(P.C[it.c] && X.ownId[it.c] ? Z.forms(X.ownId[it.c].o).map(v => v[0]) : [])];
        if (!/\{/.test(it.t) && !ways.some(w => same(w) === low)) E('text', `the piece says "${T}", but ${pid} is "${it.t}"`, 'write it the same way, or cut it into small words');
        if (/\{/.test(it.t)) E('text', `${pid} has a gap ("${it.t}"), so it cannot be a single piece`, 'cut the sentence into the pieces of that echo and fill the gap with an own word');
        if (where !== 'hear' && X.at(it) > at) E('taught', `"${T}" (${pid}) is taught in ${it.z}.${it.lesson}`, 'use only echoes of this lesson or of earlier ones');
      } else {
        if (!Z.forms(o.o).some(v => same(v[0]) === low)) E('text', `the piece says "${T}", but ${pid} is "${o.o.t}"`, `write one of its forms (${short(Z.forms(o.o).map(v => v[0]).join(', '), 90)}) or add the form to own.json`);
        if (where !== 'hear' && o.at > at) E('taught', `"${T}" (${pid}) may be used from ${lesOf(o.at)} on`, 'choose another word');
        if (o.cls === 'word' && where === 'learner' && !(x.uses || []).some(u => { const i = X.items[u]; return i && (slotsOf(i.t).some(s => s.cls === 'WORD') || i.c === 'fix.howsay'); })) E('taught', `"${T}" (${pid}) is a word nobody taught`, 'only islanders say it, or the learner when asking what it means');
        if (o.o.no && where === 'learner') E('taught', `${pid} is not for the learner ("no": "learner")`, 'use a country of the list');
      }
    });
  }
  function reading(t, r, pid, E) {
    if (typeof r !== 'string' || !r.trim()) return E('read', `the piece "${bare(t)}" has no reading`, 'add the third column: ' + (lang === 'ja' ? 'kana, without marks' : 'pinyin with tone marks, one space between syllables'));
    if (lang === 'ja') {
      if (!/^[ぁ-ゖァ-ヺー]+$/.test(r)) return E('read', `the reading "${r}" of "${t}" must be kana only`, 'no kanji, no marks, no spaces');
      const k = bare(t); if (/^[ぁ-ゖァ-ヺー]+$/.test(k) && hira(k) !== hira(r)) E('read', `"${k}" is read "${r}"`, 'a piece in kana is read as written (the topic は stays は)');
      const tail = (k.match(/[ぁ-ゖァ-ヺー]+$/) || [''])[0], head = (k.match(/^[ぁ-ゖァ-ヺー]+/) || [''])[0]; if ((tail && !hira(r).endsWith(hira(tail))) || (head && !hira(r).startsWith(hira(head)))) E('read', `the reading "${r}" does not fit "${k}"`, 'the kana of the word must come back in the reading');
    } else {
      const s = r.trim().split(/\s+/), n = Z.hanN(t), er = (String(t).match(/儿/g) || []).length;
      if (!s.every(q => /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜńňǹ]+$/i.test(q))) return E('read', `the pinyin "${r}" of "${t}" has other signs in it`, 'letters with tone marks, one space between syllables');
      if (s.length > n || s.length < n - er) E('read', `"${bare(t)}" has ${n} characters, the pinyin "${r}" has ${s.length} syllables`, 'one syllable for each character, with a space between them');
    }
  }
  const hira = s => String(s).replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  // 标点、写法
  function marks(t, id, les) {
    const E = (msg, fix) => add('error', 'marks', id, les, msg, fix), full = t; t = t.replace(/\{[^}]*\}/g, 'X');
    if (C) {
      if (/[ \t]/.test(t)) E(`"${full}" has a space in it`, 'no spaces in Japanese and Chinese');
      if (/[,.!?;:()"']/.test(t)) E(`"${full}" has half-width marks`, 'use 、。，！？ and 「」');
      if (lang === 'zh' && /[ぁ-ゖァ-ヺ]/.test(t)) E(`"${t}" has kana in it`, 'Chinese only');
    } else {
      if (/[’‘“”]/.test(t)) E(`"${t}" has curly quote marks`, "use the straight ' ");
      if (/[、。，！？]/.test(t)) E(`"${t}" has full-width marks`, 'use , . ! ?');
      if (lang === 'es') { const n = c => t.split(c).length - 1; if (n('¿') !== n('?') || n('¡') !== n('!')) E(`"${t}": ¿ ? and ¡ ! do not come in pairs`, 'open and close every question and exclamation'); }
      if (/^[a-záéíóúñü]/.test(t) && /[.!?]$/.test(t)) E(`"${t}" starts with a small letter`, 'sentences start with a capital');
    }
  }
  function slots(t, id, les, at) {
    slotsOf(t).forEach(s => {
      const cl = Z.classes(s.cls), ok = P.S.slots[s.cls] || P.sets[s.cls.toLowerCase()] || s.cls === 'WHO';
      if (!ok) return add('error', 'slot', id, les, `{${s.cls}} is not a gap of the plan`, 'use one of: NAME WHO COUNTRY LANG THING DRINK FOOD COLOUR N WORD (TEACH.md §7)');
      if (s.cls === 'WHO' || Z.OPEN.has(s.cls)) return;
      if (!cl.some(c => Object.keys(X.own[c] || {}).length)) return add('error', 'slot', id, les, `{${s.cls}} has no words in own.json`, `write the class "${cl[0]}" in own.json`);
      if (cl.every(c => P.from[c] != null && P.from[c] > at) && s.cls !== 'N') add('error', 'taught', id, les, `{${s.cls}} may be used from ${lesOf(Math.min(...cl.map(c => P.from[c])))} on`, 'choose another gap');
      if (s.form) (formsUsed[s.cls + ':' + s.form] = formsUsed[s.cls + ':' + s.form] || []).push({ id, les, at });
    });
  }
  const lesOf = a => a >= 900 ? 'never' : Math.floor(a / 5) + '.' + (a % 5 + 1);
  const limit = z => ({ en: z < 3 ? 8 : 11, es: z < 3 ? 8 : 11, ja: z < 3 ? [5, 22] : [7, 30], zh: z < 3 ? 12 : 16 })[lang];
  function long(x, id, les, z, lax) {
    if (!Array.isArray(x.p)) return; const L = limit(z), f = lax ? 1.5 : 1; let over = '';
    const M = (n, l, what) => { if (n > l) over = over || [n, l, what]; };
    if (lang === 'ja') { const q = Z.segOf(X, x.p); M(q.seg.length, L[0], 'blocks'); M(Z.morae(q.r.join('')) + slotsOf(x.t).length * 3, L[1], 'morae'); } else if (lang === 'zh') M(Z.hanN(x.t) + slotsOf(x.t).length * 2, L, 'characters'); else M(bare(x.t).split(' ').length, L, 'words');
    if (over) add(over[0] > over[1] * f ? 'error' : 'warn', 'long', id, les, `${over[0]} ${over[2]}, the limit here is ${over[1]}: "${x.t}"`, 'make it shorter or split it into two lines');
  }
  // 同一句写两次
  const texts = {}; const twice = (x, id, les) => { const k = same(x.t); if (texts[k]) add('error', 'twice', id, les, `"${x.t}" is already there as ${texts[k]}`, 'write another sentence'); else texts[k] = id; };

  // ---------- 自己的词、小词 ----------
  const last = Math.max(...live), need = Z.needOwn(last), known = new Set(Object.values(P.own).flat().concat(Object.keys(P.C)));
  Object.entries(need).forEach(([c, ids]) => { const no = ids.filter(id => !(X.own[c] || {})[id]); if (no.length) add('error', 'own', 'own.json', '', `the class "${c}" lacks ${no.length} of ${ids.length}: ${short(no.join(' '), 200)}`, `add them under "${c}"`); });
  Object.entries(X.own).forEach(([c, list]) => Object.entries(list || {}).forEach(([id, o]) => {
    const fine = c === 'n' ? /^n\.\d+$/.test(id) : c === 'name' ? Z.NAMES[id.slice(5)] && id.startsWith('name.') : c === 'who' ? P.S.units.some(u => u.cast[id.slice(4)]) : c === 'word' ? /^word\.[a-z-]+$/.test(id) : known.has(id) || P.S.isles[id];
    if (!fine) return add('error', 'own', id, '', `own.json has "${id}" under "${c}", the plan has no such word`, 'ids are <class>.<id of spine.json own>; nobody makes up new ones (TEACH.md §7)');
    if (c === 'word' && !Z.HEARD[id]) add('warn', 'own', id, '', 'this heard-only word is not in the shared list, so no meaning language knows it', 'use word.shell or word.crayon, or ask to have it added');
    if (!o || typeof o.t !== 'string' || !o.t) return add('error', 'own', id, '', 'no t', 'write t');
    // nat：这个国家的人怎么说（I'm Chinese. / Soy chilena.）。日语、中文本来就有「～人」，不用写
    if (o.nat !== undefined && (c !== 'country' || C)) add('error', 'own', id, '', '"nat" is only for countries in English and Spanish', 'remove it');
    else if (o.nat !== undefined && !(Array.isArray(o.nat) && o.nat.length && o.nat.length <= 6 && o.nat.every(v => typeof v === 'string' && v.trim()))) add('error', 'own', id, '', '"nat" is a list of 1 to 6 texts', lang === 'es' ? 'write both genders: ["chileno", "chilena"]' : 'write ["Chinese"]');
    else if (c === 'country' && !C && /^country\./.test(id) && o.nat === undefined) add('error', 'own', id, '', 'no "nat": how do people from there call themselves?', lang === 'es' ? 'add "nat": ["chileno", "chilena"]' : 'add "nat": ["Chinese"]');
    if (C) Z.forms(o).forEach(([t, r]) => { const E = (code, msg, fix) => add('error', code, id, '', msg, fix); if (r === undefined && (o.ok || []).some(v => v === t) && lang === 'ja' && /^[ぁ-ゖァ-ヺー]+$/.test(t)) return; if (r === undefined && (o.ok || []).includes(t)) return; reading(t, r, id, E); });
  }));
  const free = {}; // 小词：没有跟着哪个回声来的，一节最多 2 个
  Object.entries(X.glue).forEach(([id, g]) => {
    const E = (code, msg, fix) => add('error', code, id, '', msg, fix);
    if (!id.startsWith(lang + '.g.')) E('id', 'ids of small words start with ' + lang + '.g.', 'rename it'); if (!g || !g.t) return E('shape', 'no t', 'write t');
    if (!g.g) E('mean', 'no meaning (g)', 'write a short English meaning'); if (!(g.from in P.at)) return E('shape', `"from" must be a lesson like "0.1", it is ${JSON.stringify(g.from)}`, 'write the first lesson that may use it');
    if (g.stick && !['prev', 'next'].includes(g.stick)) E('shape', '"stick" is "prev" or "next"', 'repair it'); if (g.only && g.only !== 'islander') E('shape', '"only" is "islander"', 'repair it');
    if (C) reading(g.t, g.r, id, E);
    const A = Object.values(X.items).filter(i => Array.isArray(i.p) && i.p.some(q => q && q[1] === id)).map(X.at), first = A.length ? Math.min(...A) : 999, f = P.at[g.from];
    if (first > f && g.only !== 'islander' && live.includes(Math.floor(f / 5))) (free[g.from] = free[g.from] || []).push(id);
    if (g.only === 'islander' && first < 999) E('taught', 'an echo contains it, so it cannot be "only": "islander"', 'remove "only"');
  });

  // ---------- 一座岛一座岛 ----------
  const keys = (x, kind, id, les) => { if (!x || typeof x !== 'object') return; const K = KEYS[kind].split(' '), no = Object.keys(x).filter(k => !K.includes(k) && k !== 'seg' && k !== 'r' && k[0] !== '_'); if (no.length) add('error', 'key', id, les, `unknown key ${no.map(k => `"${k}"`).join(' ')} in this ${kind}`, 'known keys: ' + KEYS[kind]); };
  const ids = {}; const unique = (id, les) => { if (!id) return add('error', 'list', '', les, 'an entry without an id', 'give it an id'); if (ids[id] || X.glue[id] || X.ownId[id]) add('error', 'twice', id, les, 'this id is used twice', 'ids are never used again, choose another one'); ids[id] = 1; };
  live.forEach(z => {
    const U = X.units[z], pu = P.S.units[z], L = i => z + '.' + i;
    if (U.lang !== lang || U.unit !== z) add('error', 'shape', `u${Z.pad2(z)}.json`, '', `"lang" and "unit" say ${U.lang} / ${U.unit}`, `write "unit": ${z}, "lang": "${lang}"`);
    const listed = ['items', 'lines', 'look', 'talks', 'hear'].filter(k => !Array.isArray(U[k])); if (listed.length) { add('error', 'list', `u${Z.pad2(z)}.json`, '', `${listed.join(', ')} must be lists`, 'write them as [ … ]'); return; }
    keys(U, 'unit', `u${Z.pad2(z)}.json`, ''); U.items.forEach(x => keys(x, 'echo', x.id, '')); U.lines.forEach(x => keys(x, 'line', x.id, '')); U.look.forEach(x => keys(x, 'look', x.id, '')); U.hear.forEach(x => keys(x, 'hear', x.id, ''));
    const okLes = (x, kind) => { if (Number.isInteger(x.lesson) && x.lesson >= 1 && x.lesson <= 5) return true; add('error', 'shape', x.id, '', `"lesson" of this ${kind} is ${JSON.stringify(x.lesson)}`, 'write a number from 1 to 5'); return false; };
    Object.entries(U.skip || {}).forEach(([c, why]) => { if (!P.C[c] || P.C[c].z !== z) add('error', 'plan', c, '', `"skip" names "${c}", which is not a concept of island ${z}`, 'use concept ids of spine.json'); if (typeof why !== 'string' || why.length < 5) add('error', 'plan', c, '', '"skip" has no reason', 'write in a few words why this language has no natural way to say it'); });
    Object.entries(U.same || {}).forEach(([a, b]) => { if (!P.C[a] || !P.C[b] || !X.conc(b).length) add('error', 'plan', a, '', `"same": ${a} → ${b} does not lead to an echo`, 'b must be a concept this language teaches'); });

    // 回声
    U.items.forEach(x => {
      const l = L(x.lesson); unique(x.id, l); if (!okLes(x, 'echo')) return; const at = X.at(x), E = (code, msg, fix) => add('error', code, x.id, l, msg, fix);
      if (!new RegExp('^' + lang + '\\.(?!g\\.)[a-z0-9_]+$').test(x.id || '')) E('shape', `the id of an echo looks like ${lang}.im_from_x`, 'lower case letters, digits and _');
      if (!KINDS.includes(x.kind)) E('shape', `"kind" is ${JSON.stringify(x.kind)}`, 'word, phrase or frame');
      pieces(x, x.id, l, at, 'learner'); long(x, x.id, l, z); twice(x, x.id, l); slots(x.t, x.id, l, at);
      const gap = slotsOf(x.t).length; if (gap && x.kind !== 'frame') E('shape', 'it has a gap but is not a frame', '"kind": "frame"'); if (!gap && x.kind === 'frame') E('shape', 'a frame without a gap', 'add the gap or write "phrase"');
      if (x.kind === 'frame') { const e = X.lines[x.ex]; if (!e) E('shape', `a frame needs "ex": the id of a line that shows it (now ${JSON.stringify(x.ex)})`, 'name one of its lines'); else if (!arr(e.uses).includes(x.id)) E('uses', `its example ${x.ex} ("${e.t}") does not use it`, 'name a line whose "uses" has this echo'); }
      const ok = x.ok === undefined ? [] : x.ok; if (!Array.isArray(ok) || ok.some(o => typeof o !== 'string')) E('shape', '"ok" is a list of texts', 'write ["…","…"]'); else { if (ok.length > 6) E('shape', `${ok.length} other ways in "ok"`, 'keep the 6 that people say most'); ok.forEach(o => { slots(o, x.id, l, at); marks(o, x.id, l); if (same(o) === same(x.t)) E('twice', `"ok" repeats t: "${o}"`, 'delete it'); }); if (new Set(ok.map(same)).size < ok.length) E('twice', '"ok" has the same text twice', 'delete one'); ok.forEach(o => { const y = U.items.find(q => q !== x && same(q.t) === same(o)); if (y) add('warn', 'passes', x.id, l, `"ok" has "${o}", which is the text of ${y.id}: saying that one counts as this one everywhere`, 'fine only if both really fit in every place; otherwise put it into "plus" of one talk'); }); }
      if (x.alt) { if (!['m', 'f'].includes(x.self)) E('shape', '"alt" needs "self": "m" or "f" (who says t)', 'add it'); Object.entries(x.alt).forEach(([k, a]) => { if (!['m', 'f'].includes(k) || k === x.self) E('shape', `"alt" has the key ${k}`, 'the other one of m / f'); else { pieces(a, x.id + '/' + k, l, at, 'learner'); } }); }
      if (x.w && !(Array.isArray(x.w) && x.w.every(q => Array.isArray(q) && q.length === 2))) E('shape', '"w" is [[spelling, reading], …]', 'repair it');
      const c = P.C[x.c]; if (!c && !/^local\.[a-z0-9_.-]+$/.test(x.c || '')) E('plan', `the concept "${x.c}" is not in the plan`, 'use an id of spine.json, or "local.…" for something this language needs'); else if (c && c.at !== at) add('warn', 'plan', x.id, l, `${x.c} is planned for ${c.z}.${c.i}`, 'fine if the plan (fit) asks for it; then the old place needs a "skip"');
      if (c && c.c.num) { const want = c.c.num.split('-').map(Number), all = []; for (let v = want[0]; v <= (want[1] || want[0]); v++) all.push('n.' + v); if (!Array.isArray(x.set) || !all.every(v => x.set.includes(v))) E('shape', `a run needs "set": ${JSON.stringify(all)}`, 'add it, and write t the way the run is counted aloud'); }
      if (x.set && x.set.some(v => !X.ownId[v])) E('id', `"set" names ${x.set.filter(v => !X.ownId[v]).join(' ')}, which own.json does not have`, 'add the words to own.json');
    });
    // 句子
    U.lines.forEach(x => {
      const l = L(x.lesson); unique(x.id, l); if (!okLes(x, 'line')) return; const at = X.at(x), E = (code, msg, fix) => add('error', code, x.id, l, msg, fix);
      if (!(x.id || '').startsWith(`${lang}.${z}.${x.lesson}.`)) E('shape', `the id of a line of lesson ${l} starts with ${lang}.${z}.${x.lesson}.`, 'rename it');
      if (!ROLES[x.role] && x.role !== 'talk') E('shape', `"role" is ${JSON.stringify(x.role)}`, 'swap, look, new, extra or talk');
      pieces(x, x.id, l, at, 'learner'); long(x, x.id, l, z); twice(x, x.id, l); slots(x.t, x.id, l, at);
      if (!arr(x.uses).length) E('uses', '"uses" is empty', 'list the echoes the line is made of'); if (!Array.isArray(x.p)) return;
      arr(x.uses).forEach(u => { const i = X.items[u]; if (!i) return E('uses', `"uses" names "${u}", which is not an echo`, P.C[u] ? `"uses" takes echo ids; ${u} is a concept (here: ${X.conc(u).map(q => q.id).join(' ') || 'none'})` : 'use an id of "items"'); if (X.at(i) > at) return E('taught', `"uses" names ${u}, which is taught in ${i.z}.${i.lesson}`, 'use only echoes taught by then'); if (Array.isArray(i.p) && !Z.holds(X, x, i)) E('uses', `"uses" says ${u} ("${i.t}"), but "${x.t}" does not contain it`, 'take it out of "uses" or put it into the sentence'); });
      const miss = [...new Set(x.p.map(q => q && X.itemOf(q[1])).filter(i => i && !arr(x.uses).includes(i.id)))]; if (miss.length) E('uses', `"${x.t}" contains ${miss.map(i => i.id).join(' ')}, "uses" does not say so`, 'add it to "uses"');
      if (x.role === 'new' && arr(x.uses).length < 2) E('uses', 'a "new" line is put together from two or more echoes', 'join it with another echo, or make it "extra"');
    });
    // 看一眼
    U.look.forEach(x => {
      const l = L(x.lesson); unique(x.id, l); if (!okLes(x, 'look')) return; const E = (msg, fix) => add('error', 'look', x.id, l, msg, fix), ex = arr(x.ex); if (x.id !== `${lang}.${l}.look`) add('error', 'shape', x.id, l, `its id should be ${lang}.${l}.look`, 'rename it');
      if (ex.length !== 3 || ex.some(e => !X.lines[e])) return E(`"ex" needs 3 lines that exist (now ${JSON.stringify(x.ex)})`, 'name three lines'); if ([...ex, x.ask].some(e => X.lines[e] && X.at(X.lines[e]) > X.at(x))) E('an example comes from a later lesson', 'use lines of this lesson or earlier');
      if (!X.lines[x.ask]) E(`"ask" must be the id of the right answer (now ${JSON.stringify(x.ask)})`, 'name a line with the role "look"'); else if (ex.includes(x.ask)) E('"ask" is one of the examples', 'ask for a fourth one');
      if (!arr(x.mark).length || !ex.every(e => arr(x.mark).some(m => same(X.lines[e].t).includes(same(m))))) E(`"mark" ${JSON.stringify(x.mark)} cannot be found in every example`, 'write the letters to colour exactly as they stand in the sentences');
      const w = arr(x.wrong); if (w.length < 1 || w.length > 2) E('"wrong" needs 1 or 2 wrong answers', 'add them'); else if (X.lines[x.ask] && w.some(q => same(q) === same(X.lines[x.ask].t))) E('a wrong answer is the right one', 'change it');
      if (!x.g) E('no rule (g)', 'write one sentence in English'); else ruleLong(x.g, 'en', x.id, l);
    });
    // 超过水平、只听的话
    U.hear.forEach(x => { const l = L(x.lesson); unique(x.id, l); if (!okLes(x, 'hear')) return; if (!(x.id || '').startsWith(`${lang}.${l}.hear`)) add('error', 'shape', x.id, l, `its id looks like ${lang}.${l}.hear1`, 'rename it'); pieces(x, x.id, l, X.at(x), 'hear'); slots(x.t, x.id, l, X.at(x)); const r = arr(x.reply); if (!r.length || r.some(q => !X.items[q] || X.at(X.items[q]) > X.at(x))) add('error', 'hear', x.id, l, `"reply" must name echoes the learner has (now ${JSON.stringify(x.reply)})`, 'list echo ids'); });
    U.talks.forEach(t => talk(t, z));

    // 一节一节数
    pu.lessons.forEach((pl, k) => {
      const i = k + 1, l = L(i), it = U.items.filter(x => x.lesson === i), E = (code, msg, fix) => add('error', code, l, l, msg, fix), W = (code, msg, fix) => add('warn', code, l, l, msg, fix);
      if (!it.length && !U.lines.some(x => x.lesson === i)) return E('six', 'this lesson is not written yet', 'write it; to check only the lesson you work on: check.js ' + lang + ' ' + z + '.1');
      if (it.length !== 6 || it.map(x => x.n).sort().join() !== '1,2,3,4,5,6') E('six', `a lesson has exactly 6 echoes with n from 1 to 6; here are ${it.length} (n = ${it.map(x => x.n).join(' ')})`, 'fill free places with "c": "local.…"');
      pl.concepts.forEach((c, n) => {
        const A = X.byC[c.id] || [], here = A.filter(x => X.at(x) === z * 5 + k); if (here.length > 1) E('plan', `${c.id} has ${here.length} echoes: ${here.map(x => x.id).join(' ')}`, 'one echo for one concept; write the other way into "ok"');
        if (!A.length && !X.skip[c.id] && !X.same[c.id]) E('plan', `the concept ${c.id} (${c.g}) has no echo`, `write one, or put "${c.id}": "why not" into "skip" at the top of the file`);
        if (A.length && X.skip[c.id] && here.length) E('plan', `${c.id} is skipped and taught at the same time`, 'delete one of the two');
        if (here[0] && n < 3 && here[0].n > 3) W('plan', `${c.id} belongs to the first half (n 1 to 3), here it is n ${here[0].n}`, 'the short lesson and the errand need it early');
      });
      const ln = U.lines.filter(x => x.lesson === i), cnt = r => ln.filter(x => x.role === r).length;
      Object.entries(ROLES).forEach(([r, n]) => { if (cnt(r) < n) E('lines', `${cnt(r)} lines with the role "${r}", at least ${n} are needed`, 'write more lines'); });
      const all = ln.filter(x => x.role !== 'talk').length; if (all < 14) E('lines', `${all} lines, at least 14 are needed ("talk" lines do not count)`, 'write more lines');
      const sw = ln.filter(x => x.role === 'swap'), f = sw.length ? arr(sw[0].uses).filter(u => sw.every(x => arr(x.uses).includes(u))) : []; if (sw.length && !f.length) E('lines', `the "swap" lines ${sw.map(x => x.id).join(' ')} do not share one echo`, 'all of them show the same frame with another word in it');
      if (f.length && !f.some(u => X.items[u] && (X.items[u].lesson < i || X.items[u].z < z || X.items[u].n <= 3))) E('lines', '"swap" comes in the first half of the lesson, but its frame is taught in the second half', 'swap with one of the first three echoes or an older one');
      const on = X.conc(pl.swap.on).map(x => x.id); if (f.length && on.length && !f.some(u => on.includes(u))) W('plan', `the plan swaps ${pl.swap.on} (${on.join(' ')}), these lines swap ${f.join(' ')}`, 'fine if this language needs it');
      if (!U.look.some(x => x.lesson === i)) E('look', 'no "look" for this lesson', 'write one');
      const h = (pl.hear || []).length, hh = U.hear.filter(x => x.lesson === i).length; if (hh < h) E('hear', `the plan has ${h} line${h > 1 ? 's' : ''} that a stranger really says here, "hear" has ${hh}: ${pl.hear.map(q => q.info).join('; ')}`, 'write them in "hear"');
      const T = U.talks.filter(t => t.kind === 'lesson' && t.lesson === i), V = U.talks.filter(t => t.kind === 'use' && t.lesson === i);
      if (T.length !== 1) E('talk', `${T.length} talks of the kind "lesson"`, `write ${lang}.${l}.talk`); if (V.length !== 1) E('talk', `${V.length} talks of the kind "use" (go and use it)`, `write ${lang}.${l}.use after the errand of the plan`);
      if (it.length === 6 && T[0] && T[0].nodes) {
        const mine = new Set(it.map(x => x.id)), turn = turns(T[0]).flatMap(y => usesOf(y)), nw = ln.filter(x => x.role === 'new').flatMap(x => arr(x.uses)), got = new Set([...turn, ...nw]), no = [...mine].filter(u => !got.has(u));
        if (no.length) E('cover', `the "new" lines and the talk never make the learner say ${no.join(' ')}`, 'use it in a "new" line or in an answer ("you") of the talk');
if (V[0] && U.look.some(x => x.lesson === i) && !out.some(q => q.lv === 'error' && (BROKEN.has(q.code) || ['id', 'talk', 'you', 'uses', 'look'].includes(q.code)))) {
          try { require('./lib/walk.js').walk(X, z, i).filter(q => q.bad).forEach(q => (q.bad > 2 ? E : W)('count', `${q.id} comes up ${q.n} times and is spoken ${q.sp} times in one lesson (5 and 3 are needed)`, 'put it into one more "new" or "extra" line, or into an answer of the talk')); } catch (err) { W('count', 'the lesson could not be played through: ' + String(err && err.message || err).split('\n')[0], 'report it: teach/plan.js'); }
        }
      }
    });
    const big = U.talks.filter(t => t.kind === 'island'), ag = U.talks.filter(t => t.kind === 'again'); if (opt.lesson == null) { if (big.length !== 1) add('error', 'talk', L('big'), '', `${big.length} island talks`, `write ${lang}.${z}.big`); if (ag.length !== 1) add('error', 'talk', L('again'), '', `${ag.length} talks of the kind "again"`, `write ${lang}.${z}.again: 4 lines for another day`); }
    arr(U.probe).forEach(g => { if (!Array.isArray(g) || g.length !== 3 || g.some(q => !X.items[q] && !X.lines[q])) add('error', 'id', 'probe', '', `a group of "probe" is 3 ids of echoes or lines: ${JSON.stringify(g)}`, 'repair it'); });
    const T = X.tests[z]; if (!T) add('warn', 'test', `u${Z.pad2(z)}.test.json`, '', 'there is no test file', 'write what a phone may write down ("yes") and what only sounds alike ("no")');
    else { const dry = U.items.filter(x => x.kind === 'frame' && !arr((T[x.id] || {}).yes).length); if (dry.length) add('warn', 'test', `u${Z.pad2(z)}.test.json`, '', `no "yes" for ${dry.map(x => x.id).join(' ')}`, 'write what a phone writes: digits, no marks, a foreign name'); Object.keys(T).forEach(id => { if (id !== 'both' && !X.items[id] && !X.lines[id]) add('error', 'test', id, '', 'the test file names an id that does not exist', 'repair the id'); }); }
  });

  // 整门课都查的时候才知道哪个小词没人用
  Object.entries(free).forEach(([l, L]) => { const extra = L.filter(id => uses[id]); if (!Object.values(X.items).some(i => X.at(i) === P.at[l])) return; if (extra.length > 2) add('error', 'taught', l, l, `${extra.length} small words may be used from ${l} on although no echo of that lesson contains them: ${extra.join(' ')}`, 'at most 2 such words in a lesson: set "from" to the lesson whose echo brings the word, or use fewer of them'); });
  if (opt.unit == null) { const idle = Object.keys(X.glue).filter(id => !uses[id]); if (idle.length) add('warn', 'text', 'glue.json', '', `small words that no sentence uses: ${short(idle.join(' '), 200)}`, 'delete them, or check the ids in p'); }

  // ---------- 对话 ----------
  function turns(t) { return Object.values(t.nodes || {}).map(n => n.you).filter(Boolean); }
  function usesOf(y) { return X.items[y] ? [y] : X.lines[y] ? arr(X.lines[y].uses) : []; }
  function talk(t, z) {
    const i = t.kind === 'island' || t.kind === 'again' ? 5 : t.lesson, l = z + '.' + i, pu = P.S.units[z]; unique(t.id, l);
    const E = (code, msg, fix, id) => add('error', code, id || t.id, l, msg, fix), W = (code, msg, fix, id) => add('warn', code, id || t.id, l, msg, fix);
    if (!TALKS.includes(t.kind)) return E('shape', `"kind" is ${JSON.stringify(t.kind)}`, 'lesson, use, island or again'); if (!Number.isInteger(t.lesson) || t.lesson < 1 || t.lesson > 5) return E('shape', `"lesson" is ${JSON.stringify(t.lesson)}`, 'a number from 1 to 5 (5 for island and again)');
    const name = { lesson: `${lang}.${l}.talk`, use: `${lang}.${l}.use`, island: `${lang}.${z}.big`, again: `${lang}.${z}.again` }[t.kind]; if (t.id !== name) E('shape', `its id should be ${name}`, 'rename it');
    const pl = pu.lessons[i - 1], at = z * 5 + i - 1, N = t.nodes; if (!N || typeof N !== 'object' || !Object.keys(N).length) return E('p', 'no "nodes"', 'write the steps');
    const who = { lesson: pl.who, use: pl.errand.who, island: pu.big.who }[t.kind]; if (!pu.cast[t.who]) E('talk', `"who" is ${JSON.stringify(t.who)}, the plan has: ${Object.keys(pu.cast).join(' ')}`, 'use one of these keys'); else if (who && t.who !== who) (t.kind === 'lesson' ? W : E)('plan', `the plan lets ${who} speak, here it is ${t.who}`, `"who": "${who}"`);
    if (!N[t.start]) return E('talk', `"start" is ${JSON.stringify(t.start)}, there is no such step`, 'name the first step');
    // 走得到、走得完（走过的不再走，所以绕回去可以，用来换顺序）
    const seen = new Set(), todo = [t.start]; while (todo.length) { const k = todo.pop(); if (seen.has(k) || !N[k]) continue; seen.add(k); todo.push(...arr(N[k].next)); }
    const stuck = Object.values(N).some(n => arr(n.next).some(q => !N[q])) ? [] : [...new Set(paths(N, t.start).map(w => w[w.length - 1]).filter(k => N[k] && arr(N[k].next).length))]; if (stuck.length) E('talk', `the talk can stop in the middle, at ${stuck.join(' ')}: everything in its "next" has been said already`, 'add a way on from there'); const lost = Object.keys(N).filter(k => !seen.has(k)); if (lost.length) E('talk', `nobody can reach the step${lost.length > 1 ? 's' : ''} ${lost.join(' ')}`, 'name it in "next" of another step');
    keys(t, 'talk', t.id, l); const sid = {}, took = new Set();
    function lastQ(n, at0) { if (n.openq && (arr(n.next).length || t.kind !== 'use')) E('openq', '"openq" is the very last thing in a talk of the kind "use"', 'put it into the last step', at0); }
    function picks(n, at0) {
      const c = arr(n.pick.cards); if (t.kind !== 'use') E('pick', '"pick" belongs into talks of the kind "use"', 'move it', at0); if (c.length !== 3 || new Set(c).size !== 3 || !c.includes(n.pick.right)) E('pick', `"pick" needs 3 different cards and "right" has to be one of them (now ${JSON.stringify(n.pick)})`, 'repair it', at0); c.forEach(q => { const o = X.ownId[q], it = X.itemOf(q); if (!o && !it) E('id', `the card ${q} does not exist`, 'use ids such as n.3, country.brazil or an echo id', at0); else if ((o ? o.at : X.at(it)) > at) E('taught', `the card ${q} has not been taught yet`, 'choose another card', at0); });
      const said = arr(n.say).flatMap(s => arr(s.p).map(q => q[1])), r = n.pick.right, it = X.itemOf(r); if (!said.includes(r) && !(it && said.some(q => X.itemOf(q) === it))) E('pick', `the islander never says the right card (${r}) in this step`, 'name it in "say": a piece with that id', at0);
    }
    const shown = c => !!packMean(X, { m: 'en' }, { units: live }).map['want.' + c];   // 不是概念的那几句「你想说什么」，页面上查不查得到
    const listen = n => !!(n && n.pick && !arr(n.take).length);               // 听了挑卡片的那一步：不开口
    Object.entries(N).forEach(([k, n]) => {
      const at0 = t.id + '/' + k; keys(n, 'step', at0, l); arr(n.next).forEach(q => { if (!N[q]) E('talk', `"next" names ${JSON.stringify(q)}, there is no such step`, 'name a step of this talk', at0); });
      ['say', 'react'].forEach(w => { if (n[w] !== undefined && !Array.isArray(n[w])) E('list', `"${w}" must be a list`, '[ { "id": … } ]', at0); });
      arr(n.say).concat(arr(n.react), n.openq ? [n.openq] : []).forEach(s => islander(s, t, z, l, at, n.openq === s, sid));
      [['say', arr(n.say)], ['react', arr(n.react)]].forEach(([w, A]) => A.forEach((s, j) => { if (w === 'say' && j < A.length - 1 && !s.if && !s.ifnot) E('talk', `"say" has ${A.length} lines, but ${s.id} has no "if": the ones after it are never heard`, 'the first that fits is taken: give every line but the last an "if" or "ifnot"', at0); ['if', 'ifnot'].forEach(q => { if (s[q]) Object.entries(s[q]).forEach(([key, v]) => { const cls = key.replace(/\d$/, ''); if (!P.S.slots[cls] && !P.sets[cls.toLowerCase()]) E('slot', `"${q}" asks for ${key}, which is not a gap`, 'use a class such as COUNTRY', t.id + '.' + s.id); arr(v).forEach(id => { if (!X.ownId[id]) E('id', `"${q}" names ${id}, which own.json does not have`, 'ids look like country.japan', t.id + '.' + s.id); }); }); }); }));
      if (n.pick) picks(n, at0);
      if (listen(n)) return lastQ(n, at0);
      const take = arr(n.take); if (!take.length) return E('take', 'this step takes nothing from the learner', 'list the concepts of the answers in "take"; what the islander says at the very end goes into "react" of the step before', at0);
      take.forEach(c => { const C1 = P.C[c], A = X.conc(c); if (!C1 && !A.length) return E('take', `"take" names ${JSON.stringify(c)}, which is neither a concept of the plan nor a local one of this language`, 'use concept ids, not echo ids', at0); if (!A.length) return E('take', `this language has no echo for ${c}${X.skip[c] ? ' (it is skipped)' : ''}`, 'take another concept', at0); if (!A.some(q => X.at(q) <= at)) return E('taught', `"take" names ${c}, which is taught in ${A[0].z}.${A[0].lesson}`, 'take only what has been taught', at0); took.add(c); });
      const want = typeof n.want === 'string' && n.want ? [n.want] : []; if (!want.length) E('want', `"want" is ${JSON.stringify(n.want)}`, 'one concept, the first thing to say here; a second thing gets a step of its own (with an empty "say")', at0); want.forEach(c => { if (!P.S.wants[c]) E('want', `there is no text for "${c}" in "wants" of spine.json`, P.C[c] ? 'ask to have it added' : 'use a concept of the plan; for a local echo name the concept whose place it has', at0); else if (!P.C[c]) { if (!shown(c)) W('want', `"${c}" is not a concept, and packMean (tools/teach/lib/pack.js) only takes the wants of concepts: the screen would not show "${P.S.wants[c]}"`, 'let packMean take the wants that talks use, too', at0); } else if (!take.includes(c) && !take.some(q => X.conc(q).some(y => X.conc(c).includes(y))) && !X.skip[c]) W('want', `the screen says "${P.S.wants[c]}", but "take" does not have ${c}`, 'make the two fit', at0); });
      arr(n.plus).forEach(s => { if (typeof s !== 'string') return E('shape', '"plus" is a list of texts', 'repair it', at0); slots(s, at0, l, at); marks(s, at0, l); });
      const y = X.items[n.you] || X.lines[n.you]; if (!y) E('you', `"you" is ${JSON.stringify(n.you)}: the id of an echo or a line that shows a good answer`, 'name one', at0); else if (X.at(y) > at) E('taught', `"you" is ${n.you}, which comes in ${y.z}.${y.lesson}`, 'use an earlier one', at0);
      const sh = arr(n.show); if (sh.length < 1 || sh.length > 3 || sh.some(q => !X.items[q])) E('show', `"show" is ${JSON.stringify(n.show)}`, '1 to 3 echoes that fit here (echo ids)', at0); else sh.forEach(q => { if (X.at(X.items[q]) > at) E('taught', `"show" has ${q}, which is taught in ${X.items[q].z}.${X.items[q].lesson}`, 'show only what has been taught', at0); if (!take.some(c => X.conc(c).includes(X.items[q]))) E('show', `"show" has ${q}, but this step does not take ${X.items[q].c}`, 'show answers that count', at0); });
      lastQ(n, at0);
    });
    // 几句：岛民没插话、接着说的下一步，算同一口气
    const ways = paths(N, t.start), turn = w => w.filter((k, j) => !listen(N[k]) && (!j || arr(N[k].say).length || arr(N[w[j - 1]].react).length)).length, cnt = ways.map(turn), lo = Math.min(...cnt), hi = Math.max(...cnt), R = { lesson: [3, 6], use: [3, 5], island: [5, 9], again: [4, 4] }[t.kind];
    if (lo < R[0] || hi > R[1]) E('talk', `the learner's turn comes ${lo === hi ? lo : lo + ' to ' + hi} times; ${R[0] === R[1] ? 'exactly ' + R[0] : R[0] + ' to ' + R[1]} in a talk of the kind "${t.kind}"`, 'add or remove steps (a step with an empty "say" right after one without "react" counts as the same turn)');
    if (t.kind === 'island') { const n = Math.max(...ways.map(w => turn(w) + w.filter((k, j) => arr(N[k].say).length || arr(N[k].react).length && j === w.length - 1 || arr(N[k].react).length && !arr((N[w[j + 1]] || {}).say).length).length)); if (n < 10 || n > 16) E('talk', `the island talk has ${n} lines (islander and learner together)`, '10 to 14, at most 16'); }
    // 和计划比
    const conc = t.kind === 'lesson' ? pl.talk.filter(b => b.by === 'you').flatMap(b => b.uses) : t.kind === 'use' ? pl.errand.say : t.kind === 'island' ? pu.big.beats.filter(b => b.by === 'you').flatMap(b => b.uses) : pu.again.flatMap(a => a.uses);
    const done = c => took.has(c) || [...took].some(q => X.conc(q).some(y => X.conc(c).includes(y))) || turns(t).flatMap(usesOf).some(u => X.conc(c).some(y => y.id === u)), lack = [...new Set(conc)].filter(c => !X.skip[c] && X.conc(c).length && !done(c) && !P.C[c].c.num && !(P.C[c].c.in && P.C[c].c.kind === 'word'));
    if (lack.length) (t.kind === 'use' ? E : W)('plan', `the plan lets the learner say ${lack.join(' ')} here, no step takes it`, t.kind === 'use' ? 'the thing only opens when this has been said: add a step' : 'fine if this language does it another way');
    if (t.kind === 'use') {
      const q = Object.values(N).find(n => n.openq), nx = pl.errand.next; if (nx && !q) E('openq', `the last step lacks "openq": ${nx.who} ${nx.info}`, 'add "openq": { id, t, p, g, who }'); if (q && nx && q.openq.who !== nx.who) E('openq', `"openq" is said by ${q.openq.who}, the plan says ${nx.who}`, `"who": "${nx.who}"`);
      if (pl.errand.pick && !Object.values(N).some(n => n.pick)) E('pick', `the plan has cards to choose from here: ${pl.errand.pick.info} (${pl.errand.pick.of.join(' ')})`, 'add "pick": { "cards": [3 ids], "right": one of them } to the step before which the islander names it');
    }
    if (t.kind === 'lesson') {
      const S = arr(t.short), half = id => { const it = X.itemOf(id); return it && X.at(it) === at && it.n > 3; }; if (S.length < 2 || S.some(k => !N[k])) E('short', `"short" is ${JSON.stringify(t.short)}`, 'two or more steps that can be played after the first three echoes');
      else { if (!S.includes(t.start) && !S.some(k => N[k])) E('short', 'the short talk has no start', 'begin with the first step'); S.forEach(k => { const n = N[k], bad = arr(n.say).flatMap(s => arr(s.p).map(q => q[1])).concat(usesOf(n.you)).filter(half); if (bad.length) E('short', `the step ${k} is in "short" but needs ${[...new Set(bad)].join(' ')} from the second half`, 'leave it out of "short"', t.id + '/' + k); }); }
    }
  }
  function paths(N, s) { const out = []; (function go(k, way) { if (!N[k] || way.includes(k) || out.length > 200) return; const w = way.concat(k), nx = arr(N[k].next).filter(q => N[q] && !w.includes(q)); if (!nx.length) out.push(w); else nx.forEach(q => go(q, w)); })(s, []); return out.length ? out : [[]]; }
  function islander(s, t, z, l, at, open, sid) {
    const id = t.id + '.' + (s && s.id), E = (code, msg, fix) => add('error', code, id, l, msg, fix); if (!s || !s.id) return E('list', 'a line of the islander without an id', 'give it an id that is new in this talk, e.g. "b1"');
    keys(s, 'islander line', id, l); if (sid[s.id]) E('twice', 'this id is used twice in the talk', 'choose another one'); sid[s.id] = 1;
    pieces(s, id, l, at, open ? 'hear' : 'islander'); if (typeof s.t !== 'string') return; slots(s.t, id, l, at); if (!open) long(s, id, l, z, true); if (!s.g) E('mean', 'no meaning (g)', lang === 'en' ? 'write an easier English explanation' : 'write it in English');
    if (open && !X.ownId['who.' + s.who]) E('openq', `"who" is ${JSON.stringify(s.who)}`, 'who asks: a key of "cast"');
    if (/\{NAME\}/.test(s.t) && (!s.v || /\{/.test(s.v))) E('voice', `"${s.t}" has the learner's name in it, so it needs "v": what the voice really says`, C ? 'leave the name out together with さん or the comma' : 'e.g. "Hi, {NAME}!" → "v": "Hi!"');
    // 单子里的词接的是另一段声音：只能自己成一句
    slotsOf(s.t).filter(q => q.cls !== 'NAME' && q.cls !== 'WHO').forEach(q => { const part = s.t.split(/(?<=[.!?。！？])/).find(a => a.includes(q.all)); if (part && same(part.replace(q.all, ''))) E('voice', `{${q.key}} stands inside the sentence "${part.trim()}"`, 'in what islanders say it must be a sentence of its own ("Brazil! Wow!"): the voice is put together from two recordings. Or write the word itself'); });
  }

  // ---------- 空格的形 ----------
  Object.entries(formsUsed).forEach(([k, at]) => {
    const [cls, f] = k.split(':'), w = at[0], end = Math.max(...at.map(a => a.at)); let V = Z.fills(X, cls, Math.floor(end / 5) * 5 + 4), no = [];
    if (/^[A-Z]+$/.test(f)) { const T = Z.fills(X, f, Math.floor(end / 5) * 5 + 4), bad = T.filter(v => !v.o.cnt); if (bad.length) add('error', 'slot', w.id, w.les, `{${k}}: ${bad.length} words have no "cnt" (which counter they take): ${short(bad.map(v => v.id).join(' '), 160)}`, 'add "cnt" in own.json'); const cs = [...new Set(T.map(v => v.o.cnt).filter(Boolean))]; no = V.filter(v => +v.id.slice(2) <= 10).flatMap(v => cs.filter(c => !(v.o.f || {})[c]).map(c => v.id + ':' + c)); }
    else no = V.filter(v => !(v.o.f || {})[f] && cls !== 'N').map(v => v.id);
    if (no.length) add('error', 'slot', w.id, w.les, `{${k}} is used, but ${no.length} words of own.json lack the form "${/^[A-Z]+$/.test(f) ? 'of the counter' : f}": ${short(no.join(' '), 160)}`, 'write the form under "f" for every word of the class');
  });

  // ---------- 意思 ----------
  function ruleLong(g, m, id, l) { const n = /^(zh|ja)/.test(m) ? Array.from(g.replace(/\s/g, '')).length : g.split(/\s+/).filter(Boolean).length, lim = /^(zh|ja)/.test(m) ? 40 : 25; if (n > lim) add('error', 'rule', id, l, `the rule has ${n} ${lim === 40 ? 'characters' : 'words'}${m === 'en' ? '' : ' in ' + m}, the limit is ${lim}`, 'one short sentence, no grammar terms'); }
  const key = s => String(s).replace(/（[^）]*）|\([^)]*\)/g, '').replace(/\{[^}]*\}|_+/g, '_').normalize('NFKC').replace(/[¿¡!?.,;:"“”'‘’、。，！？：；…\s]/g, '').toLowerCase();
  function sameMean(get, m) {
    const A = live.flatMap(z => X.units[z].items.concat(X.units[z].lines)).map(x => ({ id: x.id, at: X.at(x), l: x.z + '.' + x.lesson, t: x.t, g: get(x), k: key(get(x) || '') })).filter(x => x.k); const by = {}; A.forEach(x => (by[x.k] = by[x.k] || []).push(x));
    Object.values(by).forEach(G => G.forEach((x, n) => { const y = G.slice(0, n).find(q => Math.abs(q.at - x.at) <= 1); if (y) add('error', 'same', x.id, x.l, `${m === 'g' ? 'its meaning' : 'its meaning in ' + m} is the same as that of ${y.id} ("${short(y.t, 40)}" / "${short(x.t, 40)}"): "${short(x.g, 50)}"`, 'say the difference outside the brackets: the learner chooses between meanings'); }));
  }
  if (opt.mean === undefined) {
    sameMean(x => x.g, 'g');
    live.forEach(z => { const U = X.units[z]; U.items.concat(U.lines).forEach(x => { const l = L2(x); if (!x.g) return add('error', 'mean', x.id, l, 'no meaning (g)', lang === 'en' ? 'explain it in easier English' : 'write it in natural English'); if (lang !== 'en' && typeof x.t === 'string' && same(x.g) === same(x.t)) add('warn', 'mean', x.id, l, 'the meaning is the sentence itself', 'fine for words that are the same in both languages, otherwise write it in English'); if (lang === 'en') enWords(x, l); }); U.hear.forEach(x => { if (!x.g) add('error', 'mean', x.id, L2(x), 'no meaning (g)', 'write it'); }); });
  }
  function L2(x) { return x.z + '.' + x.lesson; }
  // 英语课：解释里有原句的实词，就能对着字选对
  function enWords(x, l) {
    const own = {}; arr(x.p).forEach(q => { const o = q && X.ownId[q[1]]; if (o) words(q[0]).forEach(w => { own[stem(w)] = ['country', 'lang', 'name', 'who', 'n'].includes(o.cls) ? 2 : 1; }); });
    const has = new Set(words(x.t).filter(w => !FUNC.has(w)).map(stem)), hit = [...new Set(words(x.g).filter(w => !FUNC.has(w) && has.has(stem(w))))], hard = hit.filter(w => !own[stem(w)]), soft = hit.filter(w => own[stem(w)] === 1);
    if (hard.length) add('error', 'enword', x.id, l, `the explanation "${short(x.g, 70)}" repeats ${hard.map(w => '"' + w + '"').join(', ')} of "${x.t}"`, 'the learner chooses between explanations: say it with other words'); else if (soft.length) add(X.items[x.id] ? 'error' : 'warn', 'enword', x.id, l, `the explanation repeats ${soft.map(w => '"' + w + '"').join(', ')} of "${x.t}"`, 'describe the thing instead (a bag = a thing to carry books in)');
  }
  // 计划里「你想说什么」另写给一门语言的：概念@语言
  Object.keys(P.S.wants).filter(k => k.includes('@')).forEach(k => { const [c, l] = k.split('@'); if (!P.C[c] || !Z.LANGS.includes(l)) add('error', 'want', k, '', `spine.json has a wish "${k}", but there is no such ${P.C[c] ? 'language' : 'concept'}`, 'write it as <concept>@<en|es|ja|zh>'); });
  const ms = opt.mean !== undefined ? [opt.mean] : Z.pairs(lang).filter(m => m !== 'en'), open = [];
  ms.forEach(m => {
    if (!Z.pairs(lang).includes(m)) return add('error', 'mean', m, '', `there is no meaning "${m}" for the course "${lang}"`, 'one of: ' + Z.pairs(lang).join(' '));
    const M = Z.mean(m, lang, { src: opt.src }); M.errs.forEach(e => add('error', 'json', e.id, '', e.msg, e.fix));
    const ready = live.filter(z => M.units[z]); if (!ready.length || !M.glue || !M.own || !M.spine) { const no = [...live.filter(z => !M.units[z]).map(z => `${lang}/u${Z.pad2(z)}.json`), ...(M.glue ? [] : [lang + '/glue.json']), ...(M.own ? [] : ['own.json']), ...(M.spine ? [] : ['spine.json'])]; if (opt.mean !== undefined) no.forEach(f => add('error', 'mean', m, '', `tools/teach/mean/${m}/${f} is missing`, 'write it')); else open.push(m); if (!ready.length) return; }
    ready.forEach(z => {
      const need = Z.needMean(X, z), F = M.units[z], lack = Object.keys(need).filter(id => !F[id] && !(need[id].like && F[need[id].like])); lack.slice(0, 12).forEach(id => add('error', 'mean', id, lessonOf(id), `no meaning in ${m}: "${short(need[id].t || need[id].g, 50)}"`, `add it to tools/teach/mean/${m}/${lang}/u${Z.pad2(z)}.json (--todo prints all that is missing)`)); if (lack.length > 12) add('error', 'mean', m, '', `${lack.length - 12} more entries of island ${z} have no meaning in ${m}`, 'see them all with --todo');
      Object.entries(F).forEach(([id, s]) => { if (!need[id]) return add('error', 'mean', id, '', `mean/${m} has a meaning for an id that does not exist`, 'repair the id or delete the line'); if (typeof s !== 'string' || !s.trim()) return; const bad = slotsOf(s).filter(q => q.cls !== 'NAME'); if (bad.length) add('error', 'mean', id, lessonOf(id), `the ${m} meaning has ${bad.map(q => q.all).join(' ')} in it`, 'write ___ : only {NAME} is filled in'); if (/\{NAME\}/.test(need[id].t) !== /\{NAME\}/.test(s) && /\{NAME\}/.test(need[id].g)) add('error', 'mean', id, lessonOf(id), `{NAME} is in the sentence or in its ${m} meaning, but not in both`, 'keep {NAME} where the name stands'); if (need[id].rule) ruleLong(s, m, id, lessonOf(id)); banned(s, id, lessonOf(id)); });
      // 岛民的话（say、react、openq）：英语的意思在括号里写了他在做什么，屏幕上的这一句也要有。回声、课里的句子的括号是用法说明，各门语言自己看着办
      X.units[z].talks.forEach(t => Z.says(t).forEach(({ s }) => { const id = t.id + '.' + s.id, n = need[id], v = F[id] || F[n.like]; if (typeof v === 'string' && v.trim() && HINT.test(n.g || '') && !HINT.test(v)) add('warn', 'mean', id, lessonOf(id), `the English meaning has a hint in brackets, the ${m} one has none: "${short(n.g, 90)}"`, `add it to tools/teach/mean/${m}/${lang}/u${Z.pad2(z)}.json`); }));
    });
    sameMean(x => (M.units[x.z] || {})[x.id], m);
    if (M.glue) small(M.glue, m);
    if (M.own && M.spine) { const miss = packMean(X, M, { units: live }).miss.filter(id => !/^[a-z]+\.\d/.test(id) || /^(title|can)\./.test(id)).filter(id => !X.glue[id] && (/^(want|title|can)\./.test(id) || X.ownId[id])); if (miss.length) add('error', 'mean', m, '', `${miss.length} shared meanings lack ${m}: ${short(miss.join(' '), 240)}`, `want. title. can. go into tools/teach/mean/${m}/spine.json, words into own.json`); }
  });
  // 小词的意思：一条不缺、没有多出来的、不长（中文日语 30 个字、别的 45 个字母）。英语界面没有这个文件时给 glue.json 里的 g
  if (lang !== 'en' && opt.mean === undefined) { const E = Z.mean('en', lang, { src: opt.src }); E.errs.filter(e => /glue/.test(e.id || e.msg)).forEach(e => add('error', 'json', e.id, '', e.msg, e.fix)); if (E.glue) small(E.glue, 'en'); }
  function small(G, m) {
    const f = `tools/teach/mean/${m}/${lang}/glue.json`, most = /^(zh|ja)/.test(m) ? 30 : 45, text = id => typeof G[id] === 'string' ? G[id].trim() : '';
    const no = Object.keys(X.glue).filter(id => !text(id)), old = Object.keys(G).filter(id => !X.glue[id]), long = Object.keys(X.glue).filter(id => [...text(id)].length > most);
    if (no.length) add('error', 'mean', m, '', `${no.length} small words have no meaning in ${m}: ${short(no.join(' '), 200)}`, `add them to ${f}`);
    if (old.length) add('warn', 'mean', m, '', `${f} has ${old.length} small words that do not exist: ${short(old.join(' '), 200)}`, 'delete those lines');
    if (long.length) add('warn', 'mean', m, '', `${long.length} meanings of small words are longer than ${most} letters in ${m}: ${short(long.join(' '), 200)}`, 'one short meaning, the rest can go');
    Object.keys(X.glue).forEach(id => { if (text(id)) banned(text(id), id, ''); if (/\{|\}|undefined/.test(text(id))) add('error', 'mean', id, '', `the ${m} meaning has a blank in it: "${short(text(id))}"`, 'write it out'); });
  }
  function lessonOf(id) { const x = X.items[id] || X.lines[id]; if (x) return L2(x); const m = /^[a-z]+\.(\d+)\.(\d)/.exec(id); return m ? m[1] + '.' + m[2] : ''; }
  if (open.length) add('warn', 'mean', '', '', `meanings not finished yet: ${open.join(' ')} (the English text is shown until then)`, '');

  // ---------- 不能出现的词 ----------
  function banned(s, id, l) { (banned.T = banned.T || require('../check-banned.js').terms()).forEach(t => { if (t.s ? String(s).includes(t.s) : t.re.test(String(s))) add('error', 'banned', id, l, `"${short(s, 60)}" has a word that must not appear: ${t.label}`, 'say it another way'); }); }
  live.forEach(z => { const U = X.units[z]; U.items.concat(U.lines, U.hear).forEach(x => [x.t, x.g, x.note, ...arr(x.ok)].forEach(s => { if (s) banned(s, x.id, L2(x)); })); U.look.forEach(x => [x.g, ...arr(x.wrong)].forEach(s => { if (s) banned(s, x.id, L2(x)); })); U.talks.forEach(t => Z.says(t).forEach(({ s }) => [s.t, s.g].forEach(q => { if (q) banned(q, t.id + '.' + s.id, z + '.' + t.lesson); }))); });
  return finish();

  function finish() {
    const pick = e => opt.lesson == null || !e.les || e.les === opt.unit + '.' + opt.lesson;
    const R = { lang, X, live, all: out, list: out.filter(pick) }; R.errors = R.list.filter(e => e.lv === 'error'); R.warns = R.list.filter(e => e.lv === 'warn'); return R;
  }
}
function lev(a, b) { const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return d[b.length]; }

// 带打分模块的一起查
async function full(lang, opt) {
  opt = opt || {}; const R = check(lang, opt); if (opt.quick || opt.mean !== undefined || !R.live.length) return R;
  // 样子都不对的时候跑打分没有意义
  const broken = R.all.filter(e => e.lv === 'error' && BROKEN.has(e.code)); if (broken.length) { R.warns.push({ lv: 'warn', code: 'match', id: '', les: '', msg: 'the listening tests did not run: repair the errors above first', fix: '' }); return R; }
  const J = await require('./lib/judge.js').run(lang, { src: opt.src, units: R.live, lesson: opt.lesson, threads: opt.threads });
  R.judged = J.n; J.list.forEach(e => { if (opt.lesson != null && e.les && e.les !== opt.unit + '.' + opt.lesson) return; (e.lv === 'error' ? R.errors : R.warns).push(e); R.list.push(e); }); return R;
}

function print(R, ms) {
  const out = [], order = e => (e.les || '~') + ' ' + (e.lv === 'error' ? 0 : 1); let head = null;
  R.list.slice().sort((a, b) => order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0).forEach(e => { const h = e.les || 'whole island'; if (h !== head) { out.push(`\n== ${R.lang} ${h}`); head = h; } out.push(`${e.lv === 'error' ? '✗' : '  warn'} ${e.id ? e.id + '  ' : ''}[${e.code}] ${e.msg}${e.fix ? `\n      → ${e.fix}` : ''}`); });
  const by = {}; R.errors.forEach(e => { by[e.code] = (by[e.code] || 0) + 1; });
  out.push(`\n${R.lang}: ${R.errors.length ? '✗ ' + R.errors.length + ' errors (' + Object.entries(by).map(([k, v]) => k + ' ' + v).join(', ') + ')' : '✓ no errors'}, ${R.warns.length} warnings${R.judged ? `, ${R.judged} answers judged` : ''}, ${(ms / 1000).toFixed(1)} s`); return out.join('\n');
}

if (require.main === module) (async () => {
  const A = process.argv.slice(2), val = k => { const i = A.indexOf(k); return i < 0 ? undefined : A.splice(i, 2)[1]; }, has = k => { const i = A.indexOf(k); if (i >= 0) A.splice(i, 1); return i >= 0; };
  const opt = { src: val('--src'), mean: val('--mean'), threads: val('--threads') }, json = has('--json'), wantPlan = has('--plan'), wantTodo = has('--todo'); opt.quick = has('--quick'); if (opt.src) opt.src = path.resolve(opt.src);
  const langs = A[0] && A[0] !== 'all' ? [A[0]] : Z.LANGS; if (langs.some(l => !Z.LANGS.includes(l))) { console.error('usage: node tools/teach/check.js <en|es|ja|zh|all> [island[.lesson]] [--quick] [--mean pt [--todo]] [--plan] [--src folder] [--json]'); process.exit(2); }
  if (A[1]) { const [z, i] = A[1].split('.'); opt.unit = +z; if (i) opt.lesson = +i; if (!Z.plan().S.units[opt.unit]) { console.error(`there is no island ${A[1]}`); process.exit(2); } } let bad = 0;
  if (wantPlan || wantTodo) { const S = require('./lib/sheet.js'), zs = opt.unit != null ? [opt.unit] : Z.source(langs[0], opt).zs; console.log(wantPlan ? S.plan(langs[0], opt.unit || 0, opt.lesson) : S.todo(langs[0], zs, opt.mean || 'zh', opt)); return; }
  for (const l of langs) { const t0 = Date.now(), R = await full(l, opt); bad += R.errors.length; if (json) console.log(JSON.stringify({ lang: l, errors: R.errors, warns: R.warns })); else console.log(print(R, Date.now() - t0)); }
  process.exitCode = bad ? 1 : 0;
})();
module.exports = { check, full, print, BROKEN };
