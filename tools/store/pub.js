// 回声岛 · 商店截图用的八个画面，公开版的样子（新教学的主页、13–17 岁）。shots.js 拍的是老的家用版那几页，商店改用这一份。
//   node tools/store/pub.js [--langs en,zh] [--only world,battle,…] [--ipad 1] [--dpr 1 试拍] [--out 目录]
//   输出 <目录>/{raw,framed}/<语言>-<nn>-<名字>[-ipad].png；iPhone 竖屏 1320×2868，iPad 只有横屏 2752×2064（只有 raw）
'use strict';
const fs = require('fs'), path = require('path'), L = require('../ui-audit/lib'), SC = require('../ui-audit/screens'), K = require('../../tests/who-kit');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] || ''); };
const IPAD = arg('ipad', '') === '1', DPR = +arg('dpr', IPAD ? 2 : 3), OUT = path.resolve(arg('out', path.join(L.ROOT, 'dist', 'appstore', 'screenshots-pub'))), LANGS = arg('langs', 'en,zh').split(','), ONLY = arg('only', '').split(',').filter(Boolean);
const VIEW = IPAD ? { w: 1376, h: 1032, ins: { top: 24, bottom: 20, left: 0, right: 0 }, ios: true, pad: true } : { w: 440, h: 956, ins: { top: 62, bottom: 34, left: 0, right: 0 }, ios: true };
const Q = 'edition=sales&teach=1&live=1&cloud=http%3A%2F%2F127.0.0.1%3A9' + (IPAD ? '&ipad=1' : '');
const TALK = SC.screens().find(s => s.id === 'chat').cfg;

function save(lang, o) {
  o = o || {}; const s = L.SAVE({ lang, gfx: 'high' }), w = {}; vmDex(w); const box = [], dex = {};
  w.list.slice(0, 230).forEach((d, i) => { dex[d.id] = i % 11 === 9 ? 'seen' : 'caught'; });
  (o.team || ['pyrolynx', 'bravemane', 'torrent', 'stormkite', 'moonfox', 'magmaking']).forEach((sp, i) => { box.push({ uid: 'm' + (i + 1), sp, lv: 24 - i * 2, xp: 0 }); dex[sp] = 'caught'; });
  s.mon.box = box; s.mon.dex = dex; s.mon.team = box.map(m => m.uid); s.coins = 1280; s.player = Object.assign({}, s.player, { name: 'Leo', gender: o.gender || 'girl' });
  s.teach = { v: 1, know: 'some', step: 'done', own: { name: 'Leo' }, done: { '0.1': { s: 3 }, '0.2': { s: 3 }, '0.3': { s: 3 }, '0.4': { s: 3 } } };
  K.save(s, 'teen'); return s;
}
function vmDex(w) { const c = { location: { search: '?edition=sales' }, localStorage: { getItem() { return null; } }, navigator: {} }; c.window = c; require('vm').runInNewContext(fs.readFileSync(path.join(L.ROOT, 'dex.js'), 'utf8'), c); w.list = c.DEX.list; }

// 学哪一门：中文的商店图学英语，别的语言的商店图学西语（课那一张学日语）
const COURSE = { zh: { '': 'en' }, en: { '': 'es', lesson: 'ja', dex: 'en' } }, courseOf = (lang, n) => (COURSE[lang] || COURSE.en)[n] || (COURSE[lang] || COURSE.en)[''];
const boot = async (t, o) => { const s = save(t.lang, o), c = t.course || 'en'; await t.boot(s, t.q || Q, Object.assign({ 'echo-who': K.box('teen', { agreed: '9' }), 'echo-course': c }, c === 'en' ? {} : { ['echo-island-v1@' + c]: JSON.stringify(s) }), true); await K.agree(t.p).catch(() => {}); await t.W(400);
  await t.E(() => { const C = EchoTeach.course, T = EchoTeach.S.teach; T.k = T.k || {}; C.order.filter(id => /^0\./.test(C.lessonOf(id))).forEach(id => { T.k[id] = T.k[id] || [3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; }); }); };   // 第一座岛学过的回声
const frames = (t, n) => t.until(() => t.E(n => { const R = EchoWorld._debug().R; return !!(R && R.info && R.info().render.frame > n); }, n), 120, 150);
// 进大地图（新教学的主页上没有「进大地图」的按钮：点一个临时的），站到 (x, y)，镜头转到 deg
async function land(t, o, map, x, y, dir, deg, pet) {   // pet：怪兽站在他旁边哪一格（不给 = 身后）
  await boot(t, o); await t.E(() => { window.__echoLive = true; const e = document.createElement('i'); e.dataset.act = 'wEnter'; document.body.appendChild(e); e.click(); e.remove(); });
  await frames(t, 3); await t.E(() => { EchoStory.enter = EchoStory.step = () => null; });
  await t.E(([m, h]) => EchoWorld._debug().goMap(m, h), [map, map === 't0' ? 'from:r0' : 'start']); await t.until(() => t.E(m => EchoWorld._debug().M.id === m, map), 80, 200);
  for (let i = 0; i < 20 && await t.E(() => !!EchoWorld._debug().dlg); i++) { await t.E(() => { const b = [...document.querySelectorAll('#w-dlg [data-act=wPick]')].pop() || document.querySelector('#w-dlg'); if (b) b.click(); }); await t.W(250); }
  await t.E(([x, y, dir, deg, pet]) => { const d = EchoWorld._debug(), D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; Object.assign(d.PL, { x, y, fx: x, fy: y, dir, moving: false }); const f = pet ? [x + pet[0], y + pet[1]] : [x - D[0], y - D[1]]; Object.assign(d.FL, { x: f[0], y: f[1], fx: f[0], fy: f[1], dir }); d.M.npcs.forEach(n => { n.sight = 0; }); d.R.orbit('set', deg * Math.PI / 180); }, [x, y, dir, deg, pet]);
  await t.W(+arg('still', 5000));
}
async function fight(t, foe, move) {
  await t.E(foe => { const MG = MonsterGame, f = MG.battle; MG.battle = (k, z, o) => { MG.battle = f; return f.call(MG, k, z, Object.assign({}, o, { foes: [MG.newMon(foe, 24)] })); }; EchoWorld._debug().battle('wild', { noWhiteout: true, after() {} }); }, foe);
  if (!(await t.until(() => t.E(() => !!document.querySelector('#b-panel [data-act=bMove]')), 200, 150))) throw new Error('招式菜单没出来');
  await t.W(2500);
  for (let i = 0; move != null && i < 8; i++) {   // 随机出题：要开口说的那种（有话筒），抽到听力题就换个技能再来
    await t.E(k => document.querySelectorAll('#b-panel [data-act=bMove]')[k].click(), move); await t.W(i ? 1500 : 3500);
    if (await t.E(() => !!document.querySelector('#b-panel [data-act=bMic]'))) return;
    await t.E(() => { const b = document.querySelector('#b-panel [data-act=bBack]'); if (b) b.click(); }); await t.W(600);
  }
}
// 上一节课：一路说对，走到 stop(状态) 那一页
async function lesson(t, id, stop, secs) {
  await boot(t); await t.E(id => {
    const C = EchoTeach.course; EchoTeach.open(id);
    TeachLesson.T.hear((exp, st) => String(exp || (st && st.show && (C.view(st.show) || {}).t) || '').replace(/\{([A-Z]+)\d?(?::[A-Za-z]+)?\}/g, (_, c) => (c === 'NAME' ? 'Leo' : (Object.values(C.own(c))[0] || {}).t || 'Leo')));
  }, id);
  const end = Date.now() + (secs || 80) * 1000; let last = '', n = 0;
  while (Date.now() < end) {
    const s = await t.E(() => { const x = TeachLesson.busy ? TeachLesson.T.state() : null; return x && { k: x.kind, v: x.view, w: x.waiting, i: x.step && x.step.no, t: document.querySelectorAll('#teach .te-turns .d').length }; });
    if (!s) { await t.W(200); continue; }
    const sig = [s.k, s.v, s.w, s.i, s.t].join('-'); if (sig !== last) { last = sig; n++; if (process.env.TRY) { await t.W(350); await t.p.screenshot({ path: path.join(OUT, 'try-' + t.lang + '-' + String(n).padStart(3, '0') + '-' + sig.replace(/[^\w-]+/g, '_') + '.png') }); } if (stop && stop(s)) { return; } }
    if (s.w) { await t.W(250); await t.E(k => { if (!TeachLesson.busy || TeachLesson.T.state().kind !== k) return; for (const x of ['right!', 'go', 'mic']) { try { if (TeachLesson.T.tap(x)) return; } catch (e) { /* 这一页没有这个 */ } } }, s.k); }
    await t.W(100);
  }
}
const NPC = { en: 'chef', es: 'es1-u6' }, CHAT = {   // 英语：和厨师罗莎聊爱吃的；西语：和衣摊主玛丽索尔聊穿什么。她说的、（他说的、她接的）……
  en: ["Hi! Welcome to my kitchen. What's your favorite food?", ['I like noodles with beef.', 'Yum! What do they taste like?'], ['They are hot and a little salty.', 'Sounds great! When do you eat them?']],
  es: ['¡Hola! Bienvenido a mi puesto. ¿Qué llevas hoy?', ['Llevo una camiseta azul.', '¡Qué bonita! ¿Prefieres el gorro rojo o el verde?'], ['Prefiero el gorro rojo.', '¡Buena elección! ¿Por qué el rojo?']],
};
const SCENE = {
  battle: async t => { await land(t, { team: ['bravemane', 'pyrolynx', 'torrent'], gender: 'boy' }, 'r2', 13, 31, 'down', 0); await fight(t, 'moonfox', 0); },
  world: t => { const [m, x, y, dir, deg, px, py] = arg('at', 'r1,20,19,up,0,1,0').split(','); return land(t, { team: ['pyrolynx', 'bravemane', 'torrent'] }, m, +x, +y, dir, +deg, px === undefined ? null : [+px, +py]); },
  lesson: t => lesson(t, arg('unit', '0.5'), arg('all', '') ? null : s => s.k === 'swap' && s.v === 'listen' && s.t >= 1, +arg('secs', 70)),
  chat: async t => {   // 聊天用假的那一份（不联网），所以不带服务器的地址；画面和真的一样
    const L0 = CHAT[t.course] || CHAT.en; t.q = Q.replace(/&cloud=[^&]*/, '');
    if (t.course !== 'en') await t.p.route(/\/talk\.js/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(L.ROOT, 'talk.js'), 'utf8').replace('if (direct()) return false;', 'if (direct()) return true;') }));   // 假的那一份只会英语：当作服务器会聊这门语言（真的服务器会）
    await boot(t); await t.E(l => { window.__fk.reply = l; }, L0[0]);
    await t.E(npc => { const n = document.createElement('i'); n.dataset.act = 'talk_open'; n.dataset.npc = npc; document.body.appendChild(n); n.click(); n.remove(); }, NPC[t.course]);
    if (!(await t.until(() => t.E(() => !!document.querySelector('#tk-mic:not([disabled])')), 40, 150))) throw new Error('聊天没打开 ' + await t.E(() => (document.querySelector('#tk-ov, #modal') || {}).innerText));
    await t.E(n => { window.__fk.stepsResp = n; }, t.course === 'es' ? [0, 1, 2] : [0, 1]);
    const has = (x, ms) => t.p.waitForFunction(x => (document.querySelector('#tk-log') || { innerText: '' }).innerText.replace(/\s+/g, ' ').includes(x), x, { timeout: ms }).then(() => true, () => false);
    if (!await has(L0[0], 6000)) throw new Error('第一句没出来');
    for (const [say, reply] of L0.slice(1)) {   // 每一句都到齐了才往下：漏一句，前后就对不上
      let ok = false;
      for (let k = 0; k < 3 && !ok; k++) {
        await t.E(([l, r]) => { window.__fk.said = [l]; window.__fk.reply = r; }, [say, reply]);
        await t.p.locator('#tk-mic').dispatchEvent('pointerdown'); await t.W(650); await t.p.locator('#tk-mic').dispatchEvent('pointerup');
        ok = await has(say, 5000);
      }
      if (!ok || !await has(reply, 6000)) throw new Error('这句没到齐：' + say);
      await t.W(1200);
    }
  },
  montalk: async t => { await boot(t); if (process.env.TRY) for (let i = 1; i < 7; i++) { await t.act('mTalk', { u: 'm' + i }); await t.W(200); console.log(t.course, i, await t.E(() => (document.querySelector('#talk-say') || {}).innerText)); await t.act('close'); } await t.act('mTalk', { u: arg('mon', 'm4') }); await t.W(2500); },
  dex: async t => { await boot(t); await t.act('mDex'); await t.W(2500); },
  dress: async t => { await boot(t); await t.act('ftOpen'); await t.W(3500); },
  home: async t => { await boot(t); await t.W(1500); },
};
const NAMES = Object.keys(SCENE), nn = n => String(NAMES.indexOf(n) + 1).padStart(2, '0');
const HEAD = {
  battle: { zh: ['开口说对了', '怪兽才出招'], en: ['Say it right', 'and your monster attacks'] },
  world: { zh: ['走遍一座座小岛', '走到哪，说到哪'], en: ['Explore island after island', 'and speak as you go'] },
  lesson: { zh: ['听一句，说一句', '说对了再往下走'], en: ['Listen. Say it.', 'Then use it for real'] },
  chat: { zh: ['和 AI 岛民', '真的开口聊'], en: ['Really talk', 'with AI islanders'] },
  montalk: { zh: ['你的怪兽', '也陪你练口语'], en: ['Talk to your monster', 'and it grows closer'] },
  dex: { zh: ['收服几百只', '原创怪兽'], en: ['Befriend hundreds', 'of original monsters'] },
  dress: { zh: ['换上喜欢的衣服', '再出发'], en: ['Dress your way', 'then set off'] },
  home: { zh: ['从零开始也行', '一节课约 10 分钟'], en: ['Start from zero', 'about 10 minutes a lesson'] },
};
// iPhone：图放进带标题的底板（iPad 只交原图）
async function frame(b, lang, n, raw, out) {
  const css = fs.readFileSync(path.join(L.ROOT, 'style.css'), 'utf8'), v = k => (css.match(new RegExp('--' + k + ':\\s*(#[0-9a-fA-F]+)')) || [])[1], W = 1320 * .8, H = Math.round(W * 2868 / 1320), [h1, h2] = HEAD[n][lang === 'zh' ? 'zh' : 'en'];
  const ff = lang === 'zh' ? '"Microsoft YaHei",sans-serif' : '"Baloo 2",sans-serif', font = [700, 800].map(w => '@font-face{font-family:"Baloo 2";font-weight:' + w + ';src:url(data:font/woff2;base64,' + fs.readFileSync(path.join(L.ROOT, 'assets/fonts/baloo-2-latin-' + w + '-normal.woff2')).toString('base64') + ')}').join('');
  const p = await b.newPage({ viewport: { width: 1320, height: 2868 }, deviceScaleFactor: 1 });
  await p.setContent('<!doctype html><meta charset=utf-8><style>' + font + 'html,body{margin:0;width:1320px;height:2868px;overflow:hidden}body{background:linear-gradient(180deg,' + v('sea') + ' 0%,' + v('foam') + ' 62%,#fff 100%);position:relative;font-family:' + ff + '}h1{position:absolute;left:0;right:0;top:128px;margin:0;text-align:center;color:' + v('ink') + ';font-weight:800;font-size:' + (lang === 'zh' ? 116 : 100) + 'px;white-space:nowrap;line-height:1.18}h1 span{display:block}h1 span+span{color:' + v('lagoon') + '}.s{position:absolute;left:' + (1320 - W) / 2 + 'px;top:' + (2868 - H - 110) + 'px;width:' + W + 'px;height:' + H + 'px;border-radius:64px;overflow:hidden;box-shadow:0 40px 90px rgba(18,48,74,.28),0 8px 24px rgba(18,48,74,.16)}.s img{width:100%;height:100%;display:block}</style><h1><span>' + h1 + '</span><span>' + h2 + '</span></h1><div class=s><img src="data:image/png;base64,' + fs.readFileSync(raw).toString('base64') + '"></div>');
  await p.evaluate(() => document.fonts.ready); await p.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); await p.waitForTimeout(200);
  const over = await p.evaluate(() => [...document.querySelectorAll('h1 span')].some(s => { const g = document.createRange(); g.selectNodeContents(s); return g.getBoundingClientRect().width > 1250; })); if (over) console.log('标题太长', lang, n);
  await p.screenshot({ path: out }); await p.close();
}
module.exports = { SCENE, HEAD, land, fight, boot, save, lesson };
if (require.main === module) (async () => {
  for (const d of ['raw', 'framed']) fs.mkdirSync(path.join(OUT, d), { recursive: true }); const srv = await L.serve(null), b = await L.IL.launch('chromium'); let bad = 0;
  // 手机自己的语音识别：假的那一份说「这台能听」，对战和怪兽说话里才出话筒（真机上就是这样）
  const PHONE = { version: { code: 100, name: '1.0.0' }, speech: { state: { auth: 'granted', mic: 'granted', onDevice: true, available: true, engine: 'SpeechAnalyzer' }, start: 'ok' } };
  try {
    for (const lang of LANGS) for (const n of NAMES) { if (ONLY.length && !ONLY.includes(n)) continue;
      const t = await L.open(b, srv.base, Object.assign({ view: 'pub', viewDef: VIEW, dpr: DPR, lang, look: 'new' }, n === 'chat' ? TALK : { bridge: PHONE })); await t.ctx.grantPermissions(['microphone']).catch(() => {}); await K.seed(t.p, 'teen', { agreed: '9' }); t.course = arg('course', '') || courseOf(lang, n);
      try { await SCENE[n](t); } catch (e) { bad++; console.log(lang, n, 'FAIL', e.message.split('\n')[0].slice(0, 200)); }
      await t.E(() => { document.querySelectorAll('#toasts .toast, #__ios_badge').forEach(x => x.remove()); const a = document.activeElement; if (a && a.blur) a.blur(); }).catch(() => {}); await t.W(150);
      const nm = lang + '-' + nn(n) + '-' + n + (IPAD ? '-ipad' : '') + '.png', raw = path.join(OUT, 'raw', nm); await t.p.screenshot({ path: raw }); if (IPAD && DPR === 2) await require('./shots').exact(t, raw, 2752, 2064); if (!IPAD && DPR === 3) await frame(b, lang, n, raw, path.join(OUT, 'framed', nm));
      console.log(lang, n, t.course, t.errs.slice(0, 2).join(' | ')); await t.ctx.close(); }
  } finally { await b.close(); srv.close && srv.close(); srv.s && srv.s.close(); } process.exit(bad ? 1 : 0);
})();
