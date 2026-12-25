// 把界面上的字抄出来给翻译用：node tools/i18n/extract.js        重新生成下面几份
//                             node tools/i18n/extract.js --check  只看现有的几份是不是最新的（不是就退出码 1）
//   tools/i18n/src.json        { 键: { zh, en, file, where?, btn?, max?, note?, h } }  全部字表，加上数据里的名字（键 n:英文名）
//   tools/i18n/batch1.json     第一批要翻的键（公开版头 8 天会看到的；哪些进、为什么不进在 rules.js）
//   tools/i18n/story-src.json  { 英语原文: { zh, file, h, kind? } }  头 8 天的剧情、村民、告示牌、对战喊话、怪兽介绍、支线委托、目击线索
//   tools/i18n/es/auto.json、ja/auto.json、es/story-auto.json、ja/story-auto.json  课程里现成的翻译（垫底，翻译的人写的优先）
// 键：界面字表的键照抄；名字是 n:Echo Ball；同一个英文在两处意思不一样的写成 n:Poison|中毒（| 后面是中文）
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib.js');
const { batch1, NOTES } = require('./rules.js');
const CHECK = process.argv.includes('--check');
const R = f => path.join(L.ROOT, f);

// ---------- 界面字表 ----------
const SRC = {}, B1 = [], LATER = {}, errs = [];
// 整个工程里写在 <button …>…</button> 里的键（'g.set.x' 或者拼出来的 'g.set.gfx.' + m）
const BTN = { full: new Set(), pre: new Set() };
fs.readdirSync(L.ROOT).filter(f => f.endsWith('.js')).concat(fs.readdirSync(R('isles')).filter(f => f.endsWith('.js')).map(f => 'isles/' + f)).forEach(f => {
  const s = L.read(f);
  for (let i = s.indexOf('<button'); i >= 0; i = s.indexOf('<button', i + 7)) {
    let e = s.indexOf('</button>', i); if (e < 0 || e - i > 700) e = i + 300;
    const part = s.slice(i, e), txt = part.slice(Math.max(0, part.indexOf('>')));
    (txt.match(/'[a-z]+\.[\w.-]+'(?:\s*\+)?/g) || []).forEach(x => { const k = x.replace(/'|\s|\+/g, ''); if (/\+$/.test(x)) BTN.pre.add(k); else BTN.full.add(k); });
  }
});
const isBtn = k => { const b = k.replace(/\.(c|ch|q)$/, ''); return BTN.full.has(b) || [...BTN.pre].some(p => p.length > 3 && b.startsWith(p) && !b.slice(p.length).includes('.')); };
// 这个键用在哪：源文件里（字表以外）第一次出现的地方，往上最近的那个小标题（// ---------- 背包 ----------）
const CODE = {};
L.files().forEach(f => { const t = L.tableOf(f); let s = t.src; t.ranges.forEach(([a, b]) => { s = s.slice(0, a) + s.slice(a, b).replace(/[^\n]/g, ' ') + s.slice(b); }); CODE[f] = s; });
function whereOf(f, k) {
  const tries = ["'" + k + "'"], q = k.replace(/\.(c|ch|q)$/, ''); if (q !== k) tries.push("'" + q + "'");
  for (let p = q; p.lastIndexOf('.') > 0;) { p = p.slice(0, p.lastIndexOf('.')); tries.push("'" + p + ".'"); if (p.split('.').length < 2) break; }
  for (const t of tries) for (const g of [f].concat(Object.keys(CODE))) {
    const i = CODE[g].indexOf(t); if (i < 0) continue;
    const up = CODE[g].slice(0, i).split('\n');
    for (let j = up.length - 1; j >= 0; j--) { const m = /^\s*\/\/ ?(?:-{4,}|={4,}|——+)\s*(.*?)\s*(?:-{4,}.*|={4,}.*|——+.*)?\r?$/.exec(up[j]); if (m && m[1]) return m[1].replace(/[（(]20\d\d-.*$/, '').slice(0, 60); }
    return '';
  }
  return '';
}
for (const f of L.files()) {
  const t = L.tableOf(f); errs.push(...t.err);
  for (const k of Object.keys(t.zh)) {
    const zh = t.zh[k], en = t.en[k];
    if (en === undefined) continue;   // 缺英文的由 tests/i18n.test.js 报
    const x = { zh, en, file: f }, w = whereOf(f, k), note = NOTES.filter(n => k === n[0] || (n[0].endsWith('.') && k.startsWith(n[0]))).map(n => n[1]), S = L.strs(en);
    if (w) x.where = w;
    if (isBtn(k) && S.every(s => L.width(s) <= 34)) { x.btn = 1; x.max = Math.max(10, Math.round(Math.max(...S.map(L.width)) * 1.35) + 3); }
    if (/\.(c|ch)$/.test(k)) note.push(/\{lang\}/.test(S.join('')) ? '学的不是英语时用这一句；{lang} 是在学的语言名（pk.name.*）' : '学的不是英语时用这一句');
    if (Array.isArray(en)) note.push('一组，个数和先后不能变（' + en.length + ' 个）');
    else if (en && typeof en === 'object') note.push('按数 n 分单复数');
    if (S.some(s => /^\s|\s$/.test(s))) note.push('开头 / 结尾的空格要留（会和别的字接起来）');
    if (S.some(s => s === '')) note.push('可以是空的');
    if (note.length) x.note = note.join('；');
    x.h = L.hash(zh, en);
    if (SRC[k]) errs.push('两个文件都有 ' + k); SRC[k] = x;
    const why = batch1(f, k);
    if (why === true) B1.push(k); else LATER[why] = (LATER[why] || 0) + 1;
  }
}

// ---------- 数据里的名字（只有 zh / en 两个字段的：地名、道具、招式、属性……）----------
const COURSE = L.json(R('tools/course/lines-src.json')), CO = { es: L.json(R('tools/course/es/lines.json')), ja: L.json(R('tools/course/ja/lines.json')) };
const str = v => (v == null ? '' : typeof v === 'string' ? v : v.t || '');
const NAMES = [], AUTO = { es: {}, ja: {} };
// name(中文, 英文, 是什么, 进不进第一批, 课程里的词 [组, id])
const name = (zh, en, where, now, term) => { if (zh && en && !/^[\s\d]*$/.test(en)) NAMES.push({ zh, en, where, now, term }); };
// 这几份是给页面写的：在 Node 里给一个空的 window 就能跑到登记完。怪兽的名单按公开版（销售版）的来
const win = global.window = global; win.ECHO_EDITION = 'sales';
if (!win.addEventListener) win.addEventListener = () => { };
if (!win.document) win.document = { addEventListener() { }, createElement: () => ({ style: {}, setAttribute() { }, appendChild() { } }), head: { appendChild() { } } };
['i18n.js', 'dex.js', 'maps.js', 'people.js', 'monsters.js', 'story.js'].forEach(f => require(R(f)));
fs.readdirSync(R('isles')).filter(f => f.endsWith('.js')).sort().forEach(f => require(R('isles/' + f)));
const DEX = win.DEX, EM = win.EchoMaps, QL = require(R('quests.js')).list;
const A = fs.readdirSync(R('isles')).filter(f => f.endsWith('.js')).sort();
const tok = (c, id) => [c, id];
// 地名：课程那份已经收好了（tools/course/lines.js）。13 座岛的名字第一天就在地图上看得到
const firstPlace = new Set(); { const s = L.read('isles/' + A[0]); (s.match(/en:\s*'([^']+)'/g) || []).forEach(x => firstPlace.add(/'([^']+)'/.exec(x)[1])); }
COURSE.terms.place.forEach(t => name(t.zh, t.en, '地名', /^t\d+$/.test(t.id) || firstPlace.has(t.en), tok('place', t.id)));
COURSE.terms.item.forEach(t => name(t.zh, t.en, '道具', true, tok('item', t.id)));
COURSE.terms.move.forEach(t => name(t.zh, t.en, '招式', true, tok('move', t.id)));
COURSE.terms.skill.forEach(t => name(t.zh, t.en, '回声技能（大地图上用：开路、点灯、过水……）', true, tok('skill', t.id)));
COURSE.terms.crystal.forEach((t, i) => name(t.zh, t.en, '岛上的词语水晶', i === 0, tok('crystal', t.id)));
Object.keys(DEX.TYPES).forEach(k => name(DEX.TYPES[k].zh, DEX.TYPES[k].en, '怪兽的属性', true));
// monsters.js 里别的 { zh, en }：状态、幻彩；finds.js 的 32 样东西、wardrobe.js 的衣服
pairs('monsters.js').forEach(p => { if (!COURSE.terms.item.some(t => t.en === p.en) && !COURSE.terms.move.some(t => t.en === p.en)) name(p.zh, p.en, /^(烧伤|中毒|麻痹|睡眠|冰冻|混乱)$/.test(p.zh) ? '对战里的状态（异常）' : '怪兽的颜色（幻彩）', true); });
for (const [file, what] of [['finds.js', '路上捡的东西'], ['wardrobe.js', '能换的衣服（衣柜里）']]) { const m = /const WORDS = \{([\s\S]*?)\n  \};/.exec(L.read(file).replace(/\r/g, '')); (m ? m[1] : '').replace(/^\s+\w+: \['([^']+)', '([^']+)', '[^']*', '([^']*)', '([^']*)'/gm, (x, en, zh, es, ja) => { name(zh, en, what, true); AUTO.es['n:' + en] = es.replace(/^(el|la|los|las) /, '').replace(/^./, c => c.toUpperCase()); AUTO.ja['n:' + en] = ja.replace(/\([^)]*\)/g, ''); }); }
// 岛主的名字：对战的标题用 b.boss，大地图左上角、目标、训练馆说的是 data.js 里的英文名——登记进名字表，两边才写得一样（译文照 b.boss 抄）
SRC['b.boss'].en.forEach((en, i) => name(SRC['b.boss'].zh[i], en, '岛主的名字（和 b.boss 一样）', true));
// 支线委托的名字、目标（第 0、1 座岛的进第一批）
QL.forEach(q => { name(q.zh, q.en, '支线委托的名字', q.z <= 1); name(q.goalZh, q.goal, '支线委托的目标', q.z <= 1); });
// 岛上提示条里一个个列出来的名字：温馨家庭岛要找的家人、社团岛的三个社团（写在各岛自己的表里，课程词表里没有）
for (const [f, re, what] of [['isles/b-farm-school-lab.js', /^(mom|dad|grandma|little sister)$/, '要找的家人（提示条里列着，前面有 ✅ ⬜）'], ['isles/c-circus-clock-party.js', / club$/, '社团的名字（提示条里列着，后面有 ✅ ⬜）']]) pairs(f, 'nm').forEach(p => { if (re.test(p.en) && !NAMES.some(n => n.en === p.en)) name(p.zh, p.en, what, false); });
// 中文、英文挨着写的 { zh: '…', en: '…' }；alt：英文有的写在别的字段里（社团的 nm）
function pairs(f, alt) {
  const { toks } = L.lex(L.read(f)), st = [], out = [];
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.type === 'p' && (t.v === '(' || t.v === '[' || t.v === '{' || t.v === '${')) { st.push({ o: t.v, p: {} }); continue; }
    if (t.type === 'p' && (t.v === ')' || t.v === ']' || t.v === '}' || t.v === '}$')) { const x = st.pop(); if (x && x.o === '{' && x.p.zh != null && (x.p.en != null || (alt && x.p[alt] != null))) out.push(x.p.en != null ? x.p : { zh: x.p.zh, en: x.p[alt] }); continue; }
    const top = st[st.length - 1];
    if (top && top.o === '{' && t.type === 'str' && toks[k - 1] && toks[k - 1].v === ':' && toks[k - 2] && toks[k + 1] && /^[,}]$/.test(toks[k + 1].v)) top.p[toks[k - 2].v] = L.unq(t.v);
  }
  return out;
}
const byEn = {};
NAMES.forEach(x => { const l = byEn[x.en] || (byEn[x.en] = []); const same = l.find(y => y.zh === x.zh); if (same) { same.now = same.now || x.now; } else l.push(x); });
let nNames = 0;
for (const en of Object.keys(byEn)) byEn[en].forEach((x, i, all) => {
  const key = 'n:' + en + (all.length > 1 ? '|' + x.zh : ''); nNames++;
  const o = { zh: x.zh, en, file: '（数据）', where: x.where };
  if (x.where !== '支线委托的目标') o.max = Math.max(14, Math.round(L.width(en) * 1.6) + 6);
  if (all.length > 1) o.note = '同一个英文有两个意思，看中文';
  o.h = L.hash(x.zh, en); SRC[key] = o;
  if (x.now) B1.push(key); else LATER['后面的岛的名字'] = (LATER['后面的岛的名字'] || 0) + 1;
  if (x.term) for (const l of ['es', 'ja']) { const v = str(((CO[l].terms || {})[x.term[0]] || {})[x.term[1]]); if (v && !/English/.test(en)) AUTO[l][key] = l === 'es' ? v.replace(/^[a-zñáéíóú]/, c => c.toUpperCase()) : v; }   // 「English Cup」课程里译成了「西语杯」，不能要；单独放着的名字开头大写
});
// 回声贝：名字是拼的（回声贝 · 开路 / Echo Shell: Clear Way），在课程词表里已经是整条的道具
// ---------- 剧情、村民、告示牌、对战喊话…… ----------
const STORY = {}, SAUTO = { es: {}, ja: {} }, drop = { es: [], ja: [] };
const story = (en, zh, file, o) => { if (!en || STORY[en]) return false; STORY[en] = Object.assign({ zh: zh || '', file }, o); STORY[en].h = L.hash(STORY[en].zh, en); return true; };
// 课程里的译文是「这门课的台词」：原文说的是学英语，译文写成了学西语 / 日语。当「意思」用时这样的不能要
const BAD = { es: s => /español|castellano|hispano/i.test(s), ja: s => /日本語|にほんご/.test(s) };
const reuse = (en, l, v) => { if (!v) return; if (BAD[l](v) || /English/.test(en)) { drop[l].push(en); return; } SAUTO[l][en] = v; };
// story.js 里头 8 天走得到的几段：按函数名。开场（渡轮、醒来、选伙伴、博士的练习赛）公开版重写了，不收；
// 后面的岛、对手第二次以后、里程碑神兽、冠军赛以后再收
const ALLCO = () => {   // 课程里现成的台词整份都要（2,498 句 + 93 个模板，后面的岛也是）：src 只列头 8 天要翻的，这些垫在 story-auto.json 里
  COURSE.lines.concat(COURSE.templates).forEach(x => { for (const l of ['es', 'ja']) if (!SAUTO[l][x.en] && !drop[l].includes(x.en)) reuse(x.en, l, str(CO[l].lines[x.id] || (CO[l].templates || {})[x.id])); });
};
const FN = ['momTalk', 'rival1', 'giveExpShare', 'chapterIntro', 'hushBattle', 'restoreCrystal', 'statueQuiz', 'legendMeet'];
const sj = L.read('story.js').replace(/\r/g, ''), body = {};
sj.split(/\n(?=  (?:async )?function )/).forEach(p => { const m = /^  (?:async )?function (\w+)/.exec(p); if (m) body[m[1]] = p.slice(0, (p.indexOf('\n  }') + 1 || p.length)); });
const un = s => s.replace(/\\'/g, "'");
const inFn = FN.map(f => un(body[f] || '')).join('\n');
// 嘘声团那一段的台词是按岛写的一张表（CH）：只要第 1 座岛的那一条（颜色水晶），和喽啰（grunt / gruntF）说的
const stage1 = un((/crystal: 'Color Crystal'[\s\S]*?\},/.exec(sj) || [''])[0]);
const hush = un(sj.split('\n').filter(l => /^    gruntF?: \{ name: 'Hush Crew'/.test(l)).join('\n'));
const longest = en => en.split(/\{\w+\}/).sort((a, b) => b.length - a.length)[0].trim();
const inStory = x => { const p = longest(x.en); return [inFn, stage1, hush].some(s => s.includes(p)) || /^Ring, ring|got the \{crystal\} back/.test(x.en); };
const KINDS = { speak: '要大声说的句子', opt: '要选的回答', sign: '告示牌', ask: '问题' };
const take = x => {
  const f = x.src;
  if (f === 'isles/' + A[0] || f === 'world.js' || f === 'monsters.js' || f === 'game.js') return true;
  if (f === 'story.js') return inStory(x);
  return false;
};
COURSE.lines.concat(COURSE.templates).forEach(x => {
  if (!take(x)) return;
  const o = {}; if (KINDS[x.kind]) o.kind = KINDS[x.kind]; if (x.who && !/^\{/.test(x.who)) o.who = x.who; if (x.slots) o.note = '{…} 照样留着';
  if (!story(x.en, x.zh, f0(x.src), o)) return;
  for (const l of ['es', 'ja']) reuse(x.en, l, str(CO[l].lines[x.id] || (CO[l].templates || {})[x.id]));
});
function f0(s) { return s; }
// world.js 里 { zh, en } 写在对象里的几页（深海、瀑布、机关门……）
pairs('world.js').forEach(p => { if (/[.!?…]$/.test(p.en) && !/\{name\}.*Champion/.test(p.en)) story(p.en, p.zh, 'world.js'); });
// 岛主开口的第一句（data.js 的 boss.hello）：公开版头 8 天走得到第 0 座岛的挑战馆（第 1 座的也收上）。
// world.js 里中文界面配的是另写的一句（「我是鹦鹉船长！想拿本镇的徽章，就先打败我！」），不是这句的意思；这里的中文是给翻译的人看的意思
{
  require(R('data.js'));
  const ZH = ['你好！我是鹦鹉船长。你能和我说说话吗？', '我是彩虹蟹。我的壳是什么颜色？'];
  [0, 1].forEach(z => { const b = (win.WORLDS[z] || {}).boss; if (b && b.hello) story(b.hello, ZH[z], 'data.js', { who: b.en, kind: '岛主开场白' }); });
}
// 怪兽的介绍：公开版第 0、1 座岛草丛里、洞里、水里会出的，两位岛主的，三只伙伴；连它们长大以后的样子
{
  const MG = win.MonsterGame, seen = [];
  const add = id => { const s = DEX.byId[id]; if (!s || seen.includes(id)) return; seen.push(id); (s.evo || []).forEach(e => add(typeof e === 'string' ? e : e.to)); };
  MG.STARTERS.forEach(add);
  [0, 1].forEach(z => ['grass', 'cave', 'water'].forEach(h => MG.wildTable(z, h).forEach(s => add(s.id))));
  // 剧情里点名的
  (L.read('isles/' + A[0]).match(/mon: '(\w+)'|'(\w+)'/g) || []).forEach(x => { const id = /'(\w+)'/.exec(x)[1]; if (DEX.byId[id]) add(id); });
  const byId = {}; COURSE.lines.forEach(x => { if (x.src === 'dex.js') byId[x.en] = x; });
  seen.forEach(id => { const s = DEX.byId[id], x = byId[s.dexEn]; if (story(s.dexEn, s.dexZh, 'dex.js', { kind: '怪兽介绍', who: s.en }) && x) for (const l of ['es', 'ja']) reuse(x.en, l, str(CO[l].lines[x.id])); });
}
// 支线委托里说的话（第 0、1 座岛）
QL.filter(q => q.z <= 1).forEach(q => {
  const c = { es: ((L.json(R('tools/course/es/quests.json')).quests || {})[q.id]) || {}, ja: ((L.json(R('tools/course/ja/quests.json')).quests || {})[q.id]) || {} };
  const one = (p, get) => { if (!p) return; if (story(p[0], p[1], 'quests.js', { who: q.who })) for (const l of ['es', 'ja']) reuse(p[0], l, str(get(c[l]))); };
  (q.ask || []).forEach((p, i) => one(p, x => (x.ask || [])[i])); one(q.note, x => x.note); (q.thanks || []).forEach((p, i) => one(p, x => (x.thanks || [])[i])); one(q.bye, x => x.bye);
});
['Q_RETRY', 'Q_LATER'].forEach(n => { const m = new RegExp('const ' + n + ' = \\[(".*?"|\'.*?\'), \'(.*?)\'\\]').exec(L.read('world.js')); if (m) story(un(m[1].slice(1, -1)), un(m[2]), 'world.js'); });
// 今日目击的线索：一条是「在哪里藏着」+「什么特点」两句拼的，i18n.js 的 line() 会拆开一句一句找，所以只翻零件
{
  require(R('sighting.js')); const ES = win.EchoSight, zhen = {};
  ES.linePairs().forEach(p => { zhen[p.en] = p.zh; });
  const sj2 = L.read('sighting.js').replace(/\r/g, ''), ter = {}, sight = { es: L.json(R('tools/course/es/sight.json')).lines || {}, ja: L.json(R('tools/course/ja/sight.json')).lines || {} };
  (/const TERRAIN = \{([\s\S]*?)\n  \};/.exec(sj2) || ['', ''])[1].replace(/\['([^']+)', '([^']+)'\]/g, (x, en, zh) => { ter[en] = zh; return x; });
  const parts = {};
  Object.keys(zhen).forEach(en => { const t = Object.keys(ter).find(k => en.startsWith(k + ' ')); if (!t) return; const rest = en.slice(t.length + 1), zh = zhen[en].slice(ter[t].length); (parts[rest] = parts[rest] || { zh, of: [] }).of.push([t, en]); parts[t] = parts[t] || { zh: ter[t], of: [] }; parts[t].of.push([null, en]); });
  // 西语、日语：同一个地形开头的几句，共同的开头就是地形那句
  const cut = l => { const pre = {}; Object.keys(ter).forEach(t => { const vs = Object.keys(sight[l]).filter(e => e.startsWith(t + ' ')).map(e => str(sight[l][e])).filter(Boolean); if (vs.length < 3) return; let p = vs[0]; vs.forEach(v => { while (!v.startsWith(p)) p = p.slice(0, -1); }); const m = /^[\s\S]*[.!。！]/.exec(p); if (m) pre[t] = m[0].trim(); }); return pre; };
  const pre = { es: cut('es'), ja: cut('ja') };
  Object.keys(parts).sort().forEach(p => {
    if (!story(p, parts[p].zh, 'sighting.js', { kind: '今日目击的线索' })) return;
    for (const l of ['es', 'ja']) { let v = pre[l][p]; if (!v) for (const [t, en] of parts[p].of) { const whole = str(sight[l][en]); if (t && whole && pre[l][t] && whole.startsWith(pre[l][t])) { v = whole.slice(pre[l][t].length).trim(); break; } } reuse(p, l, v); }
  });
  // 「在哪座岛、从小镇怎么走」：第 0、1 座岛
  (EM.all ? EM.all() : []).forEach(id => { const m = EM.get(id); if (!m || m.isle > 1 || !ES.clues) return; [0, 1].forEach(v => { const sp = DEX.main[0]; ['grass', 'cave', 'sea', 'weed'].forEach(h => { const c = ES.clues({ map: id, hab: h, sp: sp.id, cv: [v, 0] }); c.slice(0, 2).forEach(x => { if (story(x.en, x.zh, 'sighting.js', { kind: '今日目击的线索' })) for (const l of ['es', 'ja']) reuse(x.en, l, str(sight[l][x.en])); }); }); }); });
  const nt = /const NOTE = \['([^']+)', '([^']+)'\]/.exec(sj2); if (nt) story(nt[1], nt[2], 'sighting.js');
}

const first = { es: Object.keys(SAUTO.es).length, ja: Object.keys(SAUTO.ja).length, dropEs: drop.es.length, dropJa: drop.ja.length };
ALLCO();

// ---------- 写出来 ----------
const dump = o => JSON.stringify(o, null, 1) + '\n';
// 一个键一行：好比对、好分给几个人
const lines = o => '{\n' + Object.keys(o).map(k => JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n') + '\n}\n';
const order = Object.keys(SRC), B = new Set(B1), batch = order.filter(k => B.has(k));
// 课程里的名字现成的，译的人没写时垫底
const out = {
  'src.json': lines(SRC), 'batch1.json': '[\n' + batch.map(k => JSON.stringify(k)).join(',\n') + '\n]\n', 'story-src.json': lines(STORY),
};
const keepAuto = o => { const r = { _: 'extract.js 从课程里现成的翻译抄来的，别手改；翻译的人在 tools/i18n/<语言>.json 里写了的优先' }; Object.keys(o).forEach(k => { if (SRC[k] || !k.startsWith('n:')) r[k] = o[k]; }); return r; };
for (const l of ['es', 'ja']) { out[l + '/auto.json'] = lines(keepAuto(AUTO[l])); out[l + '/story-auto.json'] = lines(keepAuto(SAUTO[l])); }
let stale = 0;
for (const f of Object.keys(out)) {
  const p = path.join(L.DIR, f), old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : '';
  if (old === out[f]) continue;
  stale++;
  if (CHECK) console.log('✗ ' + f + ' 不是最新的（跑一次 node tools/i18n/extract.js）'); else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, out[f]); }
}
const words = ks => ks.reduce((n, k) => n + L.strs(SRC[k].en).join(' ').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length, 0);
const SK = Object.keys(STORY), sw = SK.join(' ').split(/\s+/).length;
console.log('界面：' + (order.length - nNames) + ' 个键 + ' + nNames + ' 个名字；第一批 ' + batch.filter(k => !k.startsWith('n:')).length + ' 个键（' + words(batch.filter(k => !k.startsWith('n:'))) + ' 个英文词）+ ' + batch.filter(k => k.startsWith('n:')).length + ' 个名字');
console.log('台词：' + SK.length + ' 句（' + sw + ' 个英文词）；现成的西语 ' + first.es + ' 句、日语 ' + first.ja + ' 句；说到「英语」不能用的西语 ' + first.dropEs + '、日语 ' + first.dropJa + ' 句（整份课程台词：西语 ' + Object.keys(SAUTO.es).length + '、日语 ' + Object.keys(SAUTO.ja).length + '）');
console.log('名字：现成的西语 ' + Object.keys(AUTO.es).filter(k => SRC[k]).length + '、日语 ' + Object.keys(AUTO.ja).filter(k => SRC[k]).length);
if (!CHECK) Object.keys(LATER).forEach(w => console.log('  以后：' + LATER[w] + ' 个 · ' + w));
errs.forEach(e => console.log('! ' + e));
if (errs.length || (CHECK && stale)) process.exitCode = 1;
