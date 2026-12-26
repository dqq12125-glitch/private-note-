// 同一件事到处说得一样：几岁能自己同意、家长设置的说明、「会员」的叫法、女船长（不开浏览器，几秒）
//   node tests/say-same.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '..') + '/', rd = f => fs.readFileSync(R + f, 'utf8');
let bad = 0; const ok = (v, s, x) => { console.log((v ? '✓ ' : '✗ ') + s + (v || x === undefined ? '' : '\n    ' + JSON.stringify(x))); if (!v) bad++; };
const UIS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];

const D = {}, w = { EchoI18n: { add: d => { for (const l of Object.keys(d)) Object.assign(D[l] || (D[l] = {}), d[l]); } } }; w.window = w;
vm.runInContext(rd('teach/strings.js'), vm.createContext(w), { filename: 'teach/strings.js' });
const te = (l, k) => D[l]['te.' + k] || '', all = (k, f) => UIS.filter(l => !f(te(l, k), l)).map(l => l + '：' + te(l, k));

// ① 几岁能自己同意：条款、隐私政策、服务器都是 13，画面上也得是 13
const age = f => [...new Set((rd(f).replace(/<[^>]+>/g, ' ').match(/under \d+|\d+ ?(?:周)?岁以下/g) || []).map(x => +x.match(/\d+/)[0]))];
['pages/terms-zh.html', 'pages/terms-en.html', 'pages/privacy-zh.html', 'pages/privacy-en.html'].forEach(f => ok(age(f).includes(13) && !age(f).includes(14), f + '：13 岁', age(f)));
ok(!all('ad.age', s => /13/.test(s) && !/14/.test(s)).length, '同意那一页七种语言都写 13 岁', all('ad.age', s => /13/.test(s) && !/14/.test(s)));
{ const s = rd('setup.js'), t = s.match(/'su\.open\.(?:consent(?:\.gm)?|under)': (?:'(?:[^'\\]|\\.)*')/g) || [];
  ok(t.length === 6 && t.every(x => x.includes('{age}') && !/1[34]/.test(x)) && /const age = cloud\(\) \? 13 : 14;/.test(s), '首次设置向导：有账号的版本写 13，自己填密钥的家庭版写它自己那份说明的 14', t); }

// ② 不写有几座岛的课（别的岛加进来以后也还对）
['two', 'try.all'].forEach(k => ok(!all(k, s => s && !/\d|两座|兩座|two |dos |duas |2 つ|dua /i.test(s)).length, 'te.' + k + '：不写几座岛', all(k, s => s && !/\d/.test(s))));

// ③ 公开版家长设置的说明：写的是代码真的怎么算（一节课开锁；冒险时间照样算；一节课、一个委托换 10 分钟）
const g = rd('game.js'), ta = rd('teach/app.js');
ok(/L\.pract = \(L\.pract \|\| 0\) \+ 1/.test(ta) && /bonusMin = \(n, c\) => Math\.min\(c\.max \|\| 0, n \* 10\)/.test(g) && /Math\.max\(L\.quests \|\| 0, \(L\.chatGoals \|\| 0\) - 1\) \+ \(L\.pract \|\| 0\)/.test(g) && /kidMode\(\) && \(TE \|\| S\.settings\.gate !== false\)/.test(g), '代码还是这么算的（改了的话，te.set.gate.d、te.set.lim.d、te.adv.more 也要改）');
// 几门语言合着算（2026-12-25）：代码把几门的加起来，七种语言的说明也都这么写
{ const W = { zh: /几门语言合着算/, 'zh-Hant': /合起來算/, en: /added up over all languages/, es: /sumando todos los idiomas/, pt: /somando tod[ao]s/, ja: /合わせて/, id: /semua bahasa/ }, bad = all('set.lim.d', (s, l) => !W[l] || W[l].test(s));
  ok(/used: sum\(o\.p\), extra: sum\(o\.x\)/.test(g) && UIS.every(l => W[l]) && !bad.length, '冒险时间几门语言合着算：代码和说明都是', bad); }
ok(['te.set.gate.d', 'te.set.lim.d', 'te.set.lim.s', 'te.adv.more', 'te.set.kid.d', 'te.set.kid.to'].every(k => g.includes("'" + k + "'")), '公开版的家长设置用的是这几句');
const OLD = /每日复习|每日複習|6 句|周报|週報|Daily review|Weekly report|Repaso diario|Informe semanal|Revisão diária|Relatório semanal|おさらい|週のレポート|Ulasan harian|Laporan mingguan/;
['set.gate.d', 'set.lim.d', 'set.lim.s', 'adv.more', 'set.kid.d', 'set.kid.to'].forEach(k => ok(!all(k, s => s && !OLD.test(s)).length, 'te.' + k + '：没有以前的规矩（每日复习、说满 6 句、周报）', all(k, s => s && !OLD.test(s))));
ok(!all('set.lim.d', s => /10/.test(s)).length && !all('adv.more', s => /10/.test(s) && s.includes('{n}')).length, '换多少分钟写着');

// ④ 日语：「会員」都叫メンバーシップ
{ const hit = []; Object.entries(D.ja).forEach(([k, s]) => { if (/会員/.test(s)) hit.push(k); }); if (/会員/.test(rd('i18n/ja.js'))) hit.push('i18n/ja.js'); ok(!hit.length && /メンバーシップ/.test(te('ja', 'me.acc')), '日语的会员只有一个叫法：メンバーシップ', hit); }

// ⑤ 西语：女船长
ok(JSON.parse(rd('tools/course/es/lines.json')).terms ? JSON.stringify(JSON.parse(rd('tools/course/es/lines.json')).terms).includes('Capitana Polly') : rd('tools/course/es/lines.json').includes('Capitana Polly'), '西语课的船长牌子：Capitana Polly');
ok(!/Capitán Polly/.test(rd('assets/course/es.js') + rd('tools/course/es/lines.json')), '没有留下 Capitán Polly');

// ⑥ 3.5 去用一下：要的是「直走再左转」整句，说反了方向的不算
for (const l of ['en', 'es']) {
  const s = rd('teach/data/' + l + '.js'), i = s.indexOf('"' + l + '.3.5.use"'), u = s.slice(i, i + 6000);
  ok(i > 0 && u.includes('"go.straight.left"') && !/then turn right|luego (?:gire|gira) a la derecha/i.test(u.slice(0, u.indexOf('go.straight.left') + 700)), l + '.3.5.use：要「直走，然后左转」', i > 0 ? u.slice(0, 200) : '没找到');
}
console.log(bad ? 'FAIL ' + bad : 'PASS'); process.exit(bad ? 1 : 0);
