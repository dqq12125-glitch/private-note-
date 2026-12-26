// node tests/play-2.test.js  读实际教学字表和五种翻译源，避免误读上次打的包。
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const I = require('../tools/i18n/lib');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const D = {}, EchoI18n = { add: d => Object.keys(d).forEach(k => Object.assign(D[k] ||= {}, d[k])) };
vm.runInNewContext(read('teach/strings.js'), { window: { EchoI18n }, EchoI18n });
EchoI18n.add(require('../teach/strings-lesson'));
for (const l of ['es', 'pt', 'ja', 'zh-Hant', 'id']) Object.assign(D[l], I.load(l).t);
const check = (ok, msg) => { console.log(ok ? '✓' : '✗', msg); if (!ok) process.exitCode = 1; };
const langs = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];
const all = (key, re) => langs.every((l, i) => re[i].test(JSON.stringify(D[l]['te.' + key] || '')));
const world = read('world.js'), errand = read('teach/errand.js');
check(['en', 'zh'].every(l => /iPhone.*iPad/.test(read('pages/privacy-' + l + '.html'))), '06 隐私页注明两种设备');
for (const [ui, re] of Object.entries({es:/inglés/i, ja:/英語/, id:/Inggris/, pt:/inglês/i, 'zh-Hant':/簡體中文/})) {
  // 按钮只写「隐私政策」，正文上面那一行（su.doc.lang）说清目前有哪几种语言
  check(D[ui]['ac.m.privacy'] && D[ui]['g.set.priv.doc.pub'] && (ui === 'zh-Hant' ? /英文.*中文/ : re).test(D[ui]['su.doc.lang']), '07 正文上面写明有哪几种语言 ' + ui);
}
check(['su.open.doc', 'su.kid.doc.privacy'].every(k => read('setup.js').includes("h(cloud() ? 'ac.m.privacy' : '" + k + "')")), '07 公开版两种欢迎页用公开版正文语言');
check(['zh', 'zh-Hant'].every(l => /^向回[声聲]博士/.test(D[l]['te.tell.echo'])), '出发按钮两行平衡时博士的名字不跨行');
check(D.id['te.e.play'] === 'Naik ke {place}', '16 印尼语上行指路');
check(!/E\.toast\(t\('home.tell'/.test(errand) && /w-banner[^;]*hidden/.test(world.slice(world.indexOf('if (!fresh && !ws.flags.qtip)'), world.indexOf('WS().flags.qtip = 1'))) && /toasts/.test(world.slice(world.indexOf('function goalGo('), world.indexOf('function goalLine('))), '10 出门、委托与切课不留旧任务条');
// 切到课程时也要撤走委托以外的地图消息，例如刚进草丛的目击提示。
const cut = world.slice(world.indexOf('function goalGo('), world.indexOf('function goalLine('));
let opened, notice = true;
const goalGo = new Function('objective', 'E', 'document', cut + ';return goalGo')(
  () => ({ go: 'teach', lesson: '0.3' }), { closeModal() {}, teach: { go: id => { opened = id; } } },
  { querySelectorAll: s => ['#toasts .toast', '#toasts .gold'].includes(s) ? [{ remove: () => { notice = false; } }] : [] });
goalGo('hud');
check(!notice && opened === '0.3', '10 进课撤走未过期的目击提示');
check(/w-banner/.test(read('sighting.js')), '10 稀有怪兽的提示也要等地名收起');
check(all('lang.none', [/界面/, /app language/i, /de la app/i, /do app/i, /表示言語/, /介面語言/, /aplikasi/]), '12 界面语言入口');
check(all('e.look', [/角色/, /character/, /personaje/, /personagem/, /キャラクター/, /角色/, /karakter/]) && !/bare \? \[row\]/.test(errand), '14 角色选择可见标题');
check(all('much.q', langs.map(() => /\{lang\}/)) && /t\('much.q',/.test(read('teach/start.js')), '程度题写出课程语言');
check(all('l.end.next', [/现在/, /now/, /ahora/, /agora/, /今/, /現在/, /sekarang/]), '15 当天就能继续');
check(all('e.play', [/往上/, /up/, /Sube/, /Suba/, /上/, /往上/, /Naik/]), '16 放行后先进一号路');
check(D.en['te.e.play'].replace('{place}', 'Route 1').length <= 20, '16 手机 HUD 不把路线号截掉');
check(all('home.today', [/句/, /phrase/, /frase/, /frase/, /フレーズ/, /句/, /ungkapan/]), '17 练习数有单位');
check(/Skip speaking/.test(D.en['te.me.mute']) && /Skip listening/.test(D.en['te.me.deaf']) && /lebih lambat/.test(D.id['te.me.slow']), '我的开关和语速');
check(/introduce yourself/i.test(D.en['te.tell.echo']) && /介紹自己/.test(D['zh-Hant']['te.tell.echo']) && /從哪裡來/.test(D['zh-Hant']['te.tell.hugo']), '出门说明要做什么');
check(/la profesora/.test(D.es['te.tell.echo']) && /al guardia/.test(D.es['te.tell.hugo']) && /la señora/.test(D.es['te.home.rosa']) && /道をあけ/.test(D.ja['te.e.road']) && /El guardia/.test(D.es['te.e.road']), '西语称呼和日语放行');
check(/to challenge/.test(D.en['te.br.obj']) && /la capitana/.test(D.es['te.br.polly']), '18 岛主挑战任务');
check(!/E\.toast\(tx\('ft.gift'/.test(read('wardrobe.js')) && /hx\('ft.gift'/.test(read('wardrobe.js')), '19 礼物提示在换装页内');
check(/nowrap/.test(world.slice(world.indexOf('function shopSheet()'),world.indexOf('function shopSheet()') + 1200)) && /nowrap/.test(read('monsters.js').split("hx('b.nick.t'").pop().slice(0,250)), '20 命名、商品词组不拆开');
check(/'w.shop.bye.c': 'Done · \{w\}'/.test(world) && /menghadap air/.test(D.id['b.item.rod']), '21 商店双语退出和钓竿提示');

// 在岛主门槛前后都用实际剧情目标。家用版保留原有的目标语人名。
for (const name of ['ポリー船長', '鹦鹉船长']) {
  const S = { mon: { badges: {} }, world: { flags: { teRoute: 1 } } };
  const E = { S, W: [{ boss: { name: '鹦鹉船长' } }], teach: { t: k => k, objective: (g, who) => who }, personOf: () => name };
  const C = { E, MG: {}, flag: () => true, map: { id: 't0' }, rivalInfo: () => ({ name: 'Kai' }), gymNeed: () => ({ ok: false }) };
  const window = { EchoGame: { personOf: E.personOf }, EchoTeach: { on: true }, EchoI18n: { lang: () => 'en', label: x => x.en, add() {}, t: k => k }, EchoWorld: { teach: { place: () => 'Route 1' } } };
  vm.runInNewContext(read('story.js'), { window, ...window });
  const goal = () => window.EchoStory.objective(C);
  check(goal().map === 'r0' && !goal().go, '16 第一次出村前先给路线');
  C.map.id = 'r0';
  check(goal().zh.includes('Captain Polly') && goal().go === 'teach', '18 路上给出岛主英文名 ' + name);
  window.EchoTeach.on = false;
  check(goal().zh === name, '18 关闭教学后人名仍随课程');
}
