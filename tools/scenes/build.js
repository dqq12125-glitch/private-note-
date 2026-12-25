// 生成根目录的 talk-scenes.js：tools/scenes/scenes.json（内容）+ core.js（规矩）。手机和服务器读的是同一份。
//   node tools/scenes/build.js           生成
//   node tools/scenes/build.js --check   只检查，不写文件；talk-scenes.js 不是最新的就失败
// 会拦下：缺一种界面语言、缺一格、格子对不上、没写 for、数写不出来、不能出现的词。话学没学过在 check.js 里查。
'use strict';
const fs = require('fs'), path = require('path');
const HERE = __dirname, ROOT = path.join(HERE, '..', '..'), OUT = path.join(ROOT, 'talk-scenes.js');

// ---------- 数、时间、日期的别的写法（听写会写成 8:30、18、May 1） ----------
const ZN = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function zhNum(t) {                       // 0–999 的中文数；不是数给 null
  if (!t || !/^[一二两三四五六七八九十百]+$/.test(t)) return null;
  let n = 0, r = t; const h = r.indexOf('百'); if (h >= 0) { if (h !== 1) return null; n += ZN[r[0]] * 100; r = r.slice(2); }
  const d = r.indexOf('十'); if (d >= 0) { if (d > 1) return null; n += (d ? ZN[r[0]] : 1) * 10; r = r.slice(d + 1); }
  if (r.length > 1) return null; return n + (r ? ZN[r] : 0);
}
const MONTH = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const soft = t => t.toLowerCase().replace(/-/g, ' ');
// 返回 { n: 写成数字, f: { en: [听到这些就算说过了], zh: […] } }
function forms(v) {
  const key = v.key || v, en = [soft(key.en), soft(v.en)], zh = [key.zh, v.zh].map(t => t.replace(/\s/g, '')); let n = null, m;
  const num = zhNum(v.zh), time = /^([一二两三四五六七八九十]+)点(?:(半)|([一二三四五六七八九十]+)分)?$/.exec(v.zh), date = /^([一二三四五六七八九十]+)月([一二三四五六七八九十]+)号$/.exec(v.zh);
  if (num != null) { n = String(num); en.push(n); zh.push(n); if (v.zh === '两') zh.push('二'); }
  else if (time) {
    const H = zhNum(time[1]), M = time[2] ? 30 : time[3] ? zhNum(time[3]) : 0, mm = String(M).padStart(2, '0');
    n = H + ':' + mm; en.push(n, H + '.' + mm); zh.push(n, H + '点' + (time[2] ? '半' : M ? M + '分' : ''));
    if (!M) en.push(String(H)); if (time[2]) zh.push(time[1] + '点三十', H + '点30');
  } else if (date) {
    const mo = zhNum(date[1]), d = zhNum(date[2]), name = MONTH[mo - 1], w = /first|second|third|fourth|fifth/.exec(v.en);
    en.push(name + ' ' + d, name + ' ' + ord(d), d + ' ' + name, ord(d) + ' of ' + name, ord(d) + ' ' + name); if (w) en.push(name + ' ' + w[0], w[0] + ' of ' + name);
    zh.push(mo + '月' + d + '号', mo + '月' + d + '日', date[1] + '月' + date[2] + '日');
  } else if ((m = /^星期(.)$/.exec(v.zh))) zh.push('周' + m[1], '礼拜' + m[1]);
  else if ((m = /^([一二两三四五六七八九十]+)(天|台)$/.exec(v.zh))) {
    const c = zhNum(m[1]); en.push(soft(v.en).replace(/^\w+/, String(c))); zh.push(c + m[2]);
    if (m[2] === '天') { en.push(soft(v.en).replace(/ days/, ' more days'), c + ' more days'); }
  } else if (/^the /.test(en[0])) en.push(en[0].slice(4));
  return { n, f: { en: [...new Set(en)], zh: [...new Set(zh)] } };
}

// ---------- 查内容 ----------
// 哪一种年龄都不能有的：考试的说法、把 AI 叫老师、没做完的话、孩子和家长、学校（青少年也用这一份，不另写）。界面上统一不说的几个词由 tools/check-banned.js 查
const BAD = {
  zh: /考试|及格|分数|测验|老师|学生|孩子|小朋友|家长|爸爸妈妈|学校|作业|还在做|很快就可以|正在制作|敬请期待/,
  'zh-Hant': /考試|及格|分數|測驗|老師|學生|孩子|小朋友|家長|爸爸媽媽|學校|作業|還在做|很快就可以|正在製作|敬請期待/,
  en: /\b(exam|test|quiz|score|grade|pass|fail|teacher|student|pupil|child|children|kids?|parents?|school|homework|coming soon)\b/i,
  es: /\b(examen|prueba|nota|aprobar|profesora?|maestr[oa]|alumn[oa]|niñ[oa]s?|padres|escuela|tarea|próximamente)\b/i,
  pt: /\b(exame|prova|nota|professora?|alun[oa]|crianças?|pais|escola|tarefa|em breve)\b/i,
  ja: /試験|テスト|点数|合格|先生|生徒|学生|子ども|子供|保護者|学校|宿題|近日/,
  id: /\b(ujian|tes|nilai|lulus|guru|siswa|murid|anak|orang tua|sekolah|segera hadir)\b/i,
};
// 真的公司、App、银行卡牌子；看病和法律的话（情景里只说「不舒服」「过敏」）
const BRAND = /\b(visa|mastercard|paypal|alipay|wechat|whatsapp|uber|airbnb|booking\.com|google|apple pay|amazon|starbucks|ikea|line pay)\b|支付宝|微信|美团|滴滴|淘宝/i;
const CARE = /诊断|药|剂量|律师|合同|押金|處方|診斷|藥|律師|合約|押金|\b(diagnos\w*|medicine|dose|lawyer|contract|deposit|abogad[oa]|medicina|remédio|contrato|obat|kontrak)\b|薬|契約|弁護士/i;

function check(D) {
  const bad = [], no = (id, m) => bad.push(id + ': ' + m), seen = new Set(), vars = t => [...String(t).matchAll(/\{(\w+)\}/g)].map(m => m[1]);
  const both = (id, w, o, ok) => { if (!o || typeof o.en !== 'string' || typeof o.zh !== 'string' || !o.en.trim() || !o.zh.trim()) return no(id, w + ' 英文、中文要都有'); vars(o.en + o.zh).forEach(k => { if (!ok.includes(k)) no(id, w + ' 里的 {' + k + '} 没有这个数'); }); if (vars(o.en).sort().join() !== vars(o.zh).sort().join()) no(id, w + ' 英文和中文的 {} 不一样'); if (/[一-鿿]/.test(o.en)) no(id, w + ' 英文里有汉字'); };
  if (!Array.isArray(D.scenes) || !D.scenes.length) return ['没有 scenes'];
  if (D.uis.join() !== 'zh,zh-Hant,en,es,pt,ja,id') no('uis', '七种界面语言要齐');
  D.uis.forEach(u => { if (!D.week[u] || D.week[u].length !== 7) no('week', u + ' 的星期不是 7 个'); });
  for (const s of D.scenes) {
    const id = s.id, V = Object.keys(s.vals || {}), all = V.concat('me');
    if (!/^[a-z]+(-[a-z]+)+$/.test(id) || seen.has(id)) no(id, '编号不对或者重复'); seen.add(id);
    if (!['open', 'grown'].includes(s.for)) no(id, 'for 要写 open 或者 grown');
    if (![1, 2, 3].includes(s.lv) || s.min !== { 1: 3, 2: 4, 3: 6 }[s.lv]) no(id, 'lv / min 对不上（1 → 3 分钟，2 → 4，3 → 6）');
    if (!/^(\d|1[0-2])\.[1-5]$/.test(s.after)) no(id, 'after 不是一课'); if (!['trip', 'work', 'live', 'social', 'food', 'shop'].includes(s.area)) no(id, 'area 不认识');
    ['map', 'npc', 'look', 'role', 'persona'].forEach(k => { if (!s[k] || typeof s[k] !== 'string') no(id, '缺 ' + k); }); if (!['m', 'f'].includes(s.g)) no(id, 'g 要写 m 或者 f');
    ['en', 'zh', 'zh-Hant'].forEach(k => { if (!(s.who || {})[k]) no(id, '缺名字 ' + k); }); if (s.lv === 3 && !(s.key >= 0 && s.key < 3)) no(id, '长的要写 key（一定要办成的那一件）');
    if (V.length < 1 || V.length > 4 || V.includes('me') || V.includes('who')) no(id, 'vals 要 1–4 个，名字不能叫 me / who');
    V.forEach(k => { const L = s.vals[k]; if (!Array.isArray(L) || L.length !== 3) return no(id, k + ' 要三个'); L.forEach(v => both(id, 'vals.' + k, v, [])); if (new Set(L.map(v => v.en)).size < 2) no(id, k + ' 三个都一样'); });
    if (/[一-鿿]/.test(s.role + s.persona)) no(id, 'role / persona 写英文'); vars(s.role + s.persona).forEach(k => { if (!V.includes(k)) no(id, 'persona 里的 {' + k + '} 没有这个数'); });
    const used = new Set(vars(s.persona + JSON.stringify(s.open) + JSON.stringify(s.goals))); V.forEach(k => { if (!used.has(k)) no(id, k + ' 没有用到'); });
    both(id, 'open', s.open, V);
    if (!Array.isArray(s.goals) || s.goals.length !== 3) { no(id, '要三件事'); continue; } if (!Array.isArray(s.use) || s.use.length !== 4) { no(id, '有用的话要四句'); continue; }
    s.goals.forEach((g, i) => {
      if (!g.en || /[一-鿿]/.test(g.en)) no(id, '第 ' + (i + 1) + ' 件缺英文说明'); both(id, '示范句 ' + (i + 1), g.say, all); if (g.ask) both(id, '先问的 ' + (i + 1), g.ask, all);
      (g.fact || []).concat(g.hide || []).forEach(k => { if (!V.includes(k)) no(id, 'fact / hide 里的 ' + k + ' 没有'); }); (g.fact || []).forEach(k => { if (!(g.hide || []).includes(k)) no(id, k + ' 要问出来，就要盖住（hide）'); if (!g.any && !vars(g.say.en).includes(k)) no(id, k + ' 要问出来，示范句里却没有'); if (!vars(g.en).includes(k)) no(id, k + ' 没写进给打分看的说明'); });
      if (g.any && !(g.fact && g.fact.some(k => vars(g.say.en).includes(k)))) no(id, 'any 的示范句里一个也没有');
      if ((g.fact || []).length && !g.ask) no(id, '第 ' + (i + 1) + ' 件要问出来，缺先问的那句');
    });
    s.use.forEach((u, i) => both(id, '有用的话 ' + (i + 1), u, all));
    if (Object.keys(s.t).join() !== D.uis.join()) { no(id, '界面文字要七种都有，照 uis 的顺序'); continue; }
    for (const u of D.uis) {
      const t = s.t[u], w = m => no(id, u + ' ' + m), txt = JSON.stringify(t);
      ['title', 'set'].forEach(k => { if (typeof t[k] !== 'string' || !t[k].trim()) w('缺 ' + k); }); [['goals', 3], ['ask', 3], ['say', 3], ['use', 4]].forEach(([k, n]) => { if (!Array.isArray(t[k]) || t[k].length !== n) w(k + ' 要 ' + n + ' 格'); });
      if (!!t.twist !== (s.lv === 3)) w('twist 只给长的，长的一定要有'); if (vars(t.title + t.goals.join()).length) w('标题和三件事里不放会变的数'); vars(t.set + (t.twist || '')).forEach(k => { if (k !== 'who') w('背景里只能有 {who}'); });
      vars(t.brief || '').forEach(k => { if (!V.includes(k) || s.goals.some(g => (g.hide || []).includes(k))) w('brief 里的 {' + k + '} 是要问出来的'); });
      s.goals.forEach((g, i) => {
        if (!!t.ask[i] !== !!g.ask) w('ask ' + (i + 1) + ' 对不上'); [['ask', g.ask], ['say', g.say]].forEach(([k, o]) => { if (!o) return; const x = t[k][i]; if (typeof x !== 'string' && !(x && x.en && x.zh)) return w(k + ' ' + (i + 1) + ' 缺一门课'); (typeof x === 'string' ? [x] : [x.en, x.zh]).forEach(y => { if (!y.trim()) w(k + ' 是空的'); vars(y).forEach(z => { if (!vars(o.en).includes(z)) w(k + ' ' + (i + 1) + ' 里的 {' + z + '} 原句没有'); }); }); });
      });
      t.use.forEach((x, i) => { if (!x || !x.trim()) w('use ' + (i + 1) + ' 是空的'); vars(x).forEach(z => { if (!vars(s.use[i].en).includes(z)) w('use 里的 {' + z + '} 原句没有'); }); });
      const hit = BAD[u].exec(txt) || BRAND.exec(txt) || CARE.exec(txt); if (hit) w('有不能出现的词：' + hit[0]);
      if (!/^zh|^ja/.test(u) && /[぀-ヿ一-鿿]/.test(txt)) w('混进了汉字或者假名'); if (u === 'zh' && /[說這個們買賣錢問還會點]/.test(txt)) w('简体里有繁体字'); if (u === 'zh-Hant' && /[说这个们买卖钱问还会点请车]/.test(txt)) w('繁体里有简体字');
      if ([...t.title].length > (/^zh/.test(u) ? 14 : u === 'ja' ? 20 : 46)) w('标题太长：' + t.title);
    }
    // 会变的词在每种界面语言里都要写得出来（不是数、不是星期、又没写 ui 的，页面上会是一个 …）
    V.forEach(k => s.vals[k].forEach(v => D.uis.forEach(u => { if (u === 'zh' || u === 'en' || (v.ui && v.ui[u]) || forms(v).n || D.week.en.includes(v.en)) return; if (JSON.stringify([s.t[u].say, s.t[u].ask, s.t[u].use, s.t[u].brief || '']).includes('{' + k + '}')) no(id, u + ' 没写「' + v.zh + '」怎么说'); })));
    const say = JSON.stringify([s.open, s.goals.map(g => [g.say, g.ask]), s.use]); const hit = BAD.en.exec(say) || BAD.zh.exec(say) || BRAND.exec(say); if (hit) no(id, '课里的话有不能出现的词：' + hit[0]);
    const ai = BRAND.exec(s.role + ' ' + s.persona); if (ai) no(id, 'persona 里有真的公司名：' + ai[0]);
  }
  return bad;
}

function render(D) {
  const core = fs.readFileSync(path.join(HERE, 'core.js'), 'utf8').replace(/\r\n/g, '\n');
  const a = core.indexOf('function make(DATA)'), b = core.indexOf('module.exports'); if (a < 0 || b < a) throw new Error('core.js 里找不到 make()');
  const scenes = D.scenes.map(s => { const o = JSON.parse(JSON.stringify(s)); for (const k in o.vals) o.vals[k].forEach(v => { const x = forms(v); if (x.n) v.n = x.n; v.f = x.f; delete v.key; }); return o; });
  return [
    '// 「办一件事」：AI 生活情景（给 13 岁以上的人，方案 §4.5、§7.4）。由 node tools/scenes/build.js 从 tools/scenes/scenes.json 和 core.js 生成，不要手改。',
    '// 手机（window.TALK_SCENES）和服务器（require）是同一份：手机只发编号和 who，角色说明、这次用哪组数都由服务器拿这里的来拼。',
    '// 主要的几个：can(编号, who) 能不能看；pick() 挑这次的数；view() 给页面的字；npc() 给 talk-core 的角色；result() 办成没有。每个的说明在 core.js。',
    '(function (root) {', "  'use strict';", '  const DATA = { v: ' + D.v + ', uis: ' + JSON.stringify(D.uis) + ', week: ' + JSON.stringify(D.week) + ', scenes: [',
    scenes.map(s => '    ' + JSON.stringify(s)).join(',\n') + ',', '  ] };', '',
    core.slice(a, b).trimEnd().split('\n').map(l => (l ? '  ' + l : l)).join('\n'), '',
    '  const api = make(DATA);', '  if (typeof module !== \'undefined\' && module.exports) module.exports = api; else root.TALK_SCENES = api;', "})(typeof window !== 'undefined' ? window : globalThis);", '',
  ].join('\n');
}

module.exports = { forms, zhNum, check, render, read: () => JSON.parse(fs.readFileSync(path.join(HERE, 'scenes.json'), 'utf8')), OUT };

if (require.main === module) {
  const D = module.exports.read(), bad = check(D);
  if (bad.length) { console.error('scenes.json 有 ' + bad.length + ' 处不对：\n  ' + bad.join('\n  ')); process.exit(1); }
  const text = render(D), old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  if (process.argv.includes('--check')) {
    if (text !== old) { console.error('talk-scenes.js 不是最新的，跑一次 node tools/scenes/build.js'); process.exit(1); }
    console.log('talk-scenes.js 是最新的：' + D.scenes.length + ' 件，' + D.uis.length + ' 种界面语言');
  } else { fs.writeFileSync(OUT, text); console.log('写好 talk-scenes.js：' + D.scenes.length + ' 件（13 岁以上 ' + D.scenes.filter(s => s.for === 'open').length + '，18 岁以上 ' + D.scenes.filter(s => s.for === 'grown').length + '），' + Math.round(text.length / 1024) + ' 千字'); }
}
