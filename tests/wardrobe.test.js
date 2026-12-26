// 换衣服（wardrobe.js）：node tests/wardrobe.test.js [--data 只查数据，不开浏览器] [--gpu 真显卡]
// 数据：每套衣服的模型、画、四门课的词和配音都在；买、穿、送的规矩（钱不够买不了、没有的穿不上、乱写的存档不出错）；没有抽奖
// 浏览器：冒险菜单里的入口、第一次送一套、点一套看样子念名字、买和穿、头像和大地图里的人跟着换、存下来重新打开还在、对战里也穿着、冠军那一套、
// 衣服读不到就穿原来的、横屏、英文界面没有中文、别的语言的课不夹英语、别的人（不是主角）不受影响
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'screenshots'), F = require('../wardrobe.js');
let fails = 0, n = 0; const ok = (c, s, more) => { n++; if (!c) { fails++; console.log('✗ ' + s + (more === undefined ? '' : '\n    ' + JSON.stringify(more).slice(0, 700))); } return c; }, say = s => console.log('· ' + s);
const CJK = /[㐀-䶿一-鿿]/, KANA = /[ぁ-ヿ]/, has = (f, lo) => { const p = path.join(ROOT, f); return fs.existsSync(p) && fs.statSync(p).size > lo; };

// ================= 数据 =================
function data() {
  const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/people3d/index.json'), 'utf8')), uniq = { en: new Set(), es: new Set(), ja: new Set(), zh: new Set() }, su = fs.readFileSync(path.join(ROOT, 'setup.js'), 'utf8'), AV = /const AV = \{ boy: \[([^\]]+)\], girl: \[([^\]]+)\]/.exec(su), heads = (AV[1] + ',' + AV[2]).match(/\w+/g);
  ok(JSON.stringify(Object.keys(F.WORDS).sort()) === JSON.stringify([...F.IDS].sort()), '每套衣服都有名字'); ok(heads.length === 8 && [...heads].sort().join() === [...(/const HEADS = \[([^\]]+)\]/.exec(fs.readFileSync(path.join(ROOT, 'wardrobe.js'), 'utf8'))[1].match(/\w+/g))].sort().join(), '主角能挑的脸和衣柜里的一样', heads);
  ok(Object.keys(ix.fits).sort().join() === [...F.IDS].sort().join(), '模型和衣柜一一对上', Object.keys(ix.fits));
  F.IDS.forEach(id => {
    ok(has('assets/people3d/fit/' + id + '.glb', 30000) && heads.every(h => has('assets/people2d/fit/' + h + '-' + id + '.webp', 4000) && has('assets/people2d/fit/' + h + '-' + id + '_p.webp', 2000)), id + ' 有模型、每张脸穿上的画和头像');
    const W = { en: F.word(id, 'en'), es: F.word(id, 'es'), ja: F.word(id, 'ja'), zh: F.word(id, 'zh') };
    ok(/^[a-z]+( [a-z]+)?$/.test(W.en.t) && !W.en.r, id + ' 英语', W.en); ok(/^(el|la|los|las) [a-záéíóúñü]+( [a-záéíóúñü]+)*$/.test(W.es.t), id + ' 西语要带冠词', W.es);
    ok(KANA.test(W.ja.say) && !CJK.test(W.ja.say) && (CJK.test(W.ja.t) ? W.ja.r === W.ja.say : W.ja.r === ''), id + ' 日语念的是假名；有汉字才标读音', W.ja);
    ok(/^[一-鿿]+$/.test(W.zh.t) && W.zh.seg.length === W.zh.t.length && W.zh.seg.every(s => s[1]), id + ' 中文一个字一个拼音', W.zh); Object.keys(uniq).forEach(c => uniq[c].add(W[c].t));
    Object.keys(W).forEach(c => ok(has('assets/fit/' + c + '/' + id + '.ogg', 900), id + ' 的配音 ' + c));
  });
  Object.keys(uniq).forEach(c => ok(uniq[c].size === F.IDS.length, c + ' 没有重复的词'));
  // 规矩
  const S = { coins: 100 }; ok(F.recOf(S).on === '' && F.recOf(undefined).own.length === 0 && F.recOf({ fit: 'x' }).own.length === 0 && F.recOf({ fit: { on: 'cape', own: 'cape' } }).on === '', '没有存档、乱写的存档：穿自己的');
  ok(F.settle(S).join() === F.GIFT1 && F.settle(S).length === 0 && S.fit.own.join() === F.GIFT1, '第一次送一套，只送一次', S.fit); ok(!F.wear(S, 'cape') && S.fit.on === '', '没有的穿不上'); ok(F.wear(S, F.GIFT1) && S.fit.on === F.GIFT1 && F.wear(S, '') && S.fit.on === '', '穿上、换回自己的');
  ok(!F.buy(S, 'cape') && S.coins === 100 && F.stateOf(S, 'cape') === 'poor', '钱不够买不了'); ok(F.buy(S, 'rain') && S.coins === 20 && S.fit.on === 'rain' && !F.buy(S, 'rain') && S.coins === 20, '买了就穿上，不会付两次', S);
  ok(F.stateOf(S, 'champ') === 'lock' && !F.buy(S, 'champ') && !F.wear(S, 'champ'), '冠军那套买不到'); S.world = { flags: { 's:champion': 1 } }; ok(F.settle(S).join() === 'champ' && F.wear(S, 'champ'), '当上冠军就有了'); ok(!F.buy(S, 'nope') && !F.wear(S, 'nope'), '没有这一套');
  ok(F.IDS.every(k => F.LIST[k][0] > 0 || F.LIST[k][1] || k === F.GIFT1), '每一套都说得清怎么得到'); ok(!/random/i.test(fs.readFileSync(path.join(ROOT, 'wardrobe.js'), 'utf8')), '里面没有随机（没有抽奖）');
}

// ================= 浏览器 =================
const L = require('../tools/look/lib.js');
async function browser() {
  fs.mkdirSync(OUT, { recursive: true });
  const { s, base } = await L.serve(), b = await L.launch({ gpu: process.argv.includes('--gpu') }), errs = [];
  const open = async (o, set) => {
    const t = await L.open(b, base, Object.assign({ vp: { width: 440, height: 956 }, dsf: 1, gfx: '2d' }, o)), p = t.p; t.E = (f, a) => p.evaluate(f, a); errs.push(t.errs);
    await t.E(set => { const E = EchoWorld._debug().E; E.S.settings.cards = false; E.S.settings.ui = set.ui || 'zh'; if (set.ui) EchoI18n.set && EchoI18n.set(set.ui); if (set.fit) E.S.fit = set.fit; if (set.coins != null) E.S.coins = set.coins; if (set.flag) E.S.world.flags[set.flag] = 1;
      window.__said = []; E.sayFile = (u, t) => { __said.push([u, t]); return Promise.resolve(); };
      if (set.course) { Object.defineProperty(E, 'course', { get: () => set.course, configurable: true }); Object.defineProperty(E, 'lang', { get: () => ({ script: { es: 'latin', ja: 'kana', zh: 'hanzi' }[set.course] }), configurable: true }); } }, set || {});
    t.menu = async () => { await t.E(() => document.querySelector('[data-act=wMenu]').click()); await t.W(300); }; t.box = async () => { await t.menu(); await p.click('.ft-go'); await t.W(700); };
    t.info = () => t.E(() => { const E = EchoWorld._debug().E, q = document.querySelector('#ft-top .btn'); return { btn: q && q.innerText, off: q && q.disabled, act: q && q.dataset.act, name: (document.querySelector('#ft-top .ft-w') || {}).innerText, coins: E.S.coins, fit: E.S.fit || null, said: __said.slice(), tiles: document.querySelectorAll('#ft-grid .ft-i').length, txt: (document.getElementById('sheet') || {}).innerText }; });
    t.pick = async k => { await p.click('#ft-grid .ft-i[data-k="' + k + '"]'); await t.W(250); return t.info(); };
    return t;
  };
  let t, p, r;

  // ---- 从头走一遍 ----
  t = await open({}, { coins: 100 }); p = t.p; await t.go('t1'); await t.W(300); await t.closeDlg();
  const por = () => t.E(() => EchoPeople.portrait(EchoFit.dress(EchoPeople.LOOKS.boy))), p0 = await por(); ok(/people2d\/boy_p\.webp/.test(p0), '没换衣服：就是原来那张头像', p0); ok(await t.E(() => EchoFit.dress(EchoPeople.LOOKS.boy) === EchoPeople.LOOKS.boy && !EchoWorld._debug().E.S.fit), '没打开过衣柜：什么都不变、存档里什么都没有');
  await t.menu(); r = await t.E(() => { const s = document.getElementById('sheet'), g = document.querySelector('.ft-go').getBoundingClientRect(); return { more: s.scrollHeight - s.clientHeight, h: g.height, w: g.width, img: document.querySelector('.ft-go img').naturalWidth }; }); ok(r.h >= 44 && r.w >= 44 && r.img > 50 && r.more <= 2, '冒险菜单上面有自己的头像，菜单不用滚', r); await p.screenshot({ path: path.join(OUT, 'wardrobe-menu.png') });
  await p.click('.ft-go'); await t.W(900); r = await t.info(); ok(r.tiles === F.IDS.length + 1 && r.fit && r.fit.own.join() === F.GIFT1 && r.fit.on === '' && r.act === 'ftWear' && r.name.includes('overalls') && /送你/.test(await t.E(() => document.querySelector('#sheet h2').innerText)) && !/送你/.test(await t.E(() => document.getElementById('toasts').innerText)), '第一次打开：送一套，先看着它', r);
  ok(await t.E(() => [...document.querySelectorAll('#sheet img[data-ft]')].every(m => m.naturalWidth > 100) && [...document.querySelectorAll('#ft-grid img[data-ft]')].filter(m => m.dataset.ft).every(m => /people2d\/fit\/boy-\w+\.webp/.test(m.src))), '每一格都是自己穿着那套的样子'); await p.screenshot({ path: path.join(OUT, 'wardrobe.png') });
  r = await t.pick('rain'); ok(r.said.length === 1 && r.said[0].join() === 'assets/fit/en/rain.ogg,raincoat' && r.name.includes('raincoat') && r.txt.includes('雨衣') && r.act === 'ftBuy' && r.fit.on === '', '点一套：念名字、写意思，还没付钱', r); await p.click('.ft-say'); ok((await t.info()).said.length === 2, '再点名字再念一遍');
  r = await t.pick('cape'); ok(r.off && /100/.test(r.btn), '钱不够：说还差多少，按不了', r.btn); r = await t.pick('champ'); ok(r.off && /冠军/.test(r.btn), '冠军那套写着怎么得到', r.btn);
  await t.pick('rain'); await p.click('[data-act=ftBuy]'); await t.W(700); r = await t.info(); ok(r.coins === 20 && r.fit.on === 'rain' && r.off && /穿着/.test(r.btn), '买下来就穿上', r); const p1 = await por(); ok(/people2d\/fit\/boy-rain_p\.webp/.test(p1), '头像跟着换', p1); ok(/boy_p\.webp/.test(await t.E(() => EchoPeople.portrait(EchoPeople.LOOKS.boy))) && /leo_p/.test(await t.E(() => EchoPeople.portrait(EchoPeople.LOOKS.leo))), '别的地方、别的人还是原来的');
  await t.pick(''); await p.click('[data-act=ftWear]'); await t.W(200); ok((await t.info()).fit.on === '' && /boy_p\.webp/.test(await por()), '换回自己的衣服'); await t.pick('farm'); await p.click('[data-act=ftWear]'); await t.W(300); await p.click('#sheet [data-act=wMenu]'); await t.W(300); ok(await p.isVisible('.ft-go img[src*="people2d/fit/boy-farm_p"]'), '返回菜单：头像穿着新衣服');
  await t.E(() => EchoGame.flush()); await p.reload(); await p.waitForSelector('[data-act=wEnter]'); ok(await t.E(() => JSON.stringify(EchoWorld._debug().E.S.fit)) === JSON.stringify({ on: 'farm', own: ['farm', 'rain'], v: 1 }), '重新打开：还在', await t.E(() => EchoWorld._debug().E.S.fit)); await t.ctx.close();

  // ---- 冠军、衣服读不到 ----
  t = await open({}, { flag: 's:champion', fit: { on: 'farm', own: ['farm'], v: 1 } }); await t.go('t1'); await t.W(300); await t.closeDlg(); await t.box(); r = await t.info(); ok(r.fit.own.includes('champ') && r.fit.on === 'farm' && r.name.includes('overalls'), '当上冠军：打开衣柜就有了，身上的不动', r.fit); await t.ctx.close();

  // ---- 3D：大地图里的人换了、别人没换、对战里也穿着、模型读不到就穿原来的 ----
  t = await open({ look: 'new', gfx: '3d' }, { coins: 500, fit: { on: 'snow', own: ['farm', 'snow'], v: 1 } }); p = t.p; await t.go('t1'); await t.W(600); await t.closeDlg(); const ids = () => t.E(() => [...EchoPeople3D._src().keys()]);
  await p.waitForFunction(() => EchoPeople3D._src().has('boy+snow') && EchoPeople3D._src().get('boy+snow').scene, null, { timeout: 20000 }).catch(() => {}); r = await ids(); ok(r.includes('boy+snow') && r.filter(k => k.includes('+')).length === 1, '大地图：只有主角换了', r);
  r = await t.E(() => { const e = EchoPeople3D._src().get('boy+snow'), a = e.geo.attributes, bb = e.geo.boundingBox || (e.geo.computeBoundingBox(), e.geo.boundingBox), w = a.skinWeight; let bad = 0; for (let i = 0; i < w.count; i++) { const s = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i); if (!(Math.abs(s - 1) < .01)) bad++; } return { tris: e.tris, y: [bb.min.y, bb.max.y], bad, h: e.h }; }); ok(r.tris > 3000 && r.tris < 34000 && Math.abs(r.y[0]) < .03 && Math.abs(r.y[1] - 1) < .05 && !r.bad && Math.abs(r.h - 1.24) < .01, '拼好的人：一样高、脚踩着地、权重对', r);
  await p.screenshot({ path: path.join(OUT, 'wardrobe-3d.png') });
  await p.route('**/people3d/fit/farm.glb', q => q.abort()); await t.E(() => { EchoFit.wear(EchoWorld._debug().E.S, 'farm'); }); await t.W(1500); r = await ids(); ok(r.includes('boy') && !r.includes('boy+farm'), '衣服的模型读不到：穿原来的，人不会没了', r); await t.ctx.close();

  // ---- 横屏、别的界面语言、别的课 ----
  for (const [course, ui, vp] of [['en', 'zh', [956, 440]], ['en', 'en', [375, 667]], ['es', 'zh', [375, 667]], ['ja', 'zh', [440, 956]], ['zh', 'en', [844, 390]]]) {
    const tag = course + '-' + ui + '-' + vp[0]; t = await open({ vp: { width: vp[0], height: vp[1] } }, { ui, course: course === 'en' ? '' : course, coins: 200, fit: { on: '', own: ['farm'], v: 1 } }); p = t.p; await t.go('t2'); await t.W(300); await t.closeDlg(); await t.menu();
    r = await t.E(() => { const s = document.getElementById('sheet'); return { more: s.scrollHeight - s.clientHeight, hs: [...s.querySelectorAll('button')].filter(b => b.offsetWidth).map(b => Math.round(b.getBoundingClientRect().height)) }; }); ok(r.more <= 2 && Math.min(...r.hs) >= 40, tag + ' 菜单不用滚、按钮够大', r); await p.screenshot({ path: path.join(OUT, 'wardrobe-menu-' + tag + '.png') });
    await p.click('.ft-go'); await t.W(700); r = await t.pick('star'); const W = F.word('star', course), flat = s => s.replace(/\s/g, ''); ok(flat(r.name).includes(flat(W.seg.map(s => s.join('')).join(''))) && r.said[0].join() === 'assets/fit/' + course + '/star.ogg,' + W.say, tag + ' 名字和读音', [r.name, r.said]); if (ui === 'en') ok(!CJK.test(course === 'zh' ? r.txt.replace(r.name, '') : r.txt), tag + ' 没有中文', r.txt); if (course !== 'en' && ui === 'zh') ok(!/space suit/i.test(r.txt), tag + ' 不夹英语', r.txt);
    r = await t.E(() => ({ side: document.getElementById('sheet').scrollWidth - document.getElementById('sheet').clientWidth, small: [...document.querySelectorAll('#sheet button')].filter(b => b.offsetHeight < 40).length, over: [...document.querySelectorAll('#sheet .ft-w, #sheet .btn')].filter(e => e.scrollWidth > e.clientWidth + 1).length })); ok(r.side <= 1 && !r.small && !r.over, tag + ' 排得下', r); await p.screenshot({ path: path.join(OUT, 'wardrobe-' + tag + '.png') }); await t.ctx.close();
  }
  ok(errs.flat().length === 0, '没有报错', errs.flat().slice(0, 4)); await b.close(); s.close();
}
(async () => { data(); say('数据 ' + n + ' 项'); if (!process.argv.includes('--data')) await browser(); console.log(fails ? '✗ 换衣服：' + fails + ' 项没过（共 ' + n + '）' : '✓ 换衣服 ' + n + ' 项全过'); process.exit(fails ? 1 : 0); })().catch(e => { console.log('✗ ' + (e.stack || e)); process.exit(1); });
