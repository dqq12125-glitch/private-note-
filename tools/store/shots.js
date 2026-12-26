// 回声岛 · App Store 截图（6.9 英寸 iPhone：竖屏 1320×2868 = CSS 440×956 @3；横屏 2868×1320）；--ipad 1 改拍 13 英寸 iPad（只有横屏：2752×2064 = 1376×1032 @2）。
// 复用 tools/ui-audit 的 lib.js / screens.js（真显卡无头 Chromium、注入安全区、假原生桥、新画风），只拍真实界面，不跑检查、不画标记框。
//   node tools/store/shots.js [--langs en,zh] [--only world,battle,...] [--land 0] [--frame 0] [--cand 1] [--ipad 1]
//   输出 dist/appstore/screenshots/{raw,framed}/<en|zh>-<nn>-<名字>.png（横屏加 -land，iPad 加 -ipad、只有 raw）；--cand 1 把 practice 候选各拍一张到 raw/cand/
// 只读游戏，不改任何游戏文件。
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const L = require('../ui-audit/lib'), SC = require('../ui-audit/screens');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] || ''); };
const OUT = path.join(L.ROOT, 'dist', 'appstore', 'screenshots'), RAW = path.join(OUT, 'raw'), FRM = path.join(OUT, 'framed');
const VIEW = { port: { w: 440, h: 956, ins: { top: 62, bottom: 34, left: 0, right: 0 }, ios: true }, land: { w: 956, h: 440, ins: { top: 0, bottom: 21, left: 62, right: 62 }, ios: true },
  ipad: { w: 1376, h: 1032, ins: { top: 24, bottom: 20, left: 0, right: 0 }, ios: true, pad: true } };
const IPAD = arg('ipad', '') === '1';
const LANGS = arg('langs', 'en,zh').split(',');
const ONLY = arg('only', '').split(',').filter(Boolean);
const NAMES = ['world', 'battle', 'chat', 'practice', 'dex', 'home', 'words', 'report'];
const NN = Object.fromEntries(NAMES.map((n, i) => [n, String(i + 1).padStart(2, '0')]));
const LAND = { world: 1, battle: 1 };
const HEAD = {
  world: { en: ['Explore 13 islands', 'where every step is practice'], zh: ['走遍 13 座小岛', '每一步都在练口语'] },
  battle: { en: ['Say it right', 'and your monster attacks'], zh: ['念对了', '怪兽才出招'] },
  chat: { en: ['Really talk', 'with AI islanders'], zh: ['和 AI 岛民', '真的开口聊'] },
  practice: { en: ['Listen, speak,', 'get honest scores'], zh: ['听一听、说一说', '打分不放水'] },
  dex: { en: ['Befriend hundreds', 'of original monsters'], zh: ['收服几百只', '原创怪兽'] },
  home: { en: ['A little every day', 'adds up'], zh: ['每天一点点', '积少成多'] },
  words: { en: ['Start from zero:', 'letters, then words'], zh: ['零基础也能学', '从字母到单词'] },
  report: { en: ['See your progress', 'week by week'], zh: ['每周进步', '一眼看到'] },
};

// ---------- 存档：把怪兽手册做得满一点（家里这份 dex.js 按销售版读，和公开版一致） ----------
function dexList() {
  const w = { location: { search: '?edition=sales' }, localStorage: { getItem() { return null; } }, navigator: {} }; w.window = w;
  vm.runInNewContext(fs.readFileSync(path.join(L.ROOT, 'dex.js'), 'utf8'), w);
  return w.DEX.list;
}
const LIST = dexList();
const orig = L.SAVE;
// screens.js 每次都 L.SAVE(...)：这里统一换成「精美档 + 手册里有一大批怪兽」
L.SAVE = function (o) {
  const s = orig(Object.assign({}, o, { gfx: 'high' }));
  const base = LIST.filter(d => d.stage === 1 || !d.stage);
  const pick = [0, 7, 15, 23, 31, 39].map(i => (LIST[i] || base[i]).id);
  const team = [['emberpup', 14], ['bubbly', 12]].map(([sp, lv]) => ({ sp, lv }));
  const box = [], dex = {};
  pick.forEach((sp, i) => box.push({ uid: 'm' + (i + 3), sp, lv: 10 + i * 3, xp: 0 }));
  LIST.slice(0, 96).forEach((d, i) => { dex[d.id] = i % 9 === 8 ? 'seen' : 'caught'; });
  LIST.slice(96, 112).forEach(d => { dex[d.id] = 'seen'; });
  box.push({ uid: 'm1', sp: 'emberpup', lv: 14, xp: 0 }, { uid: 'm2', sp: 'bubbly', lv: 12, xp: 0 });
  LIST.slice(40, 70).filter((d, i) => i % 2 === 0).forEach((d, i) => box.push({ uid: 'b' + i, sp: d.id, lv: 5 + i, xp: 0 }));
  s.mon.box = box; s.mon.dex = Object.assign(dex, { emberpup: 'caught', bubbly: 'caught' });
  s.mon.team = ['m1', 'm2'].concat(box.filter(m => /^m[3-6]$/.test(m.uid)).map(m => m.uid).slice(0, 4));
  s.coins = 1280;
  // 周报要有内容：最近 7 天的学习记录
  return s;
};

const byId = id => SC.screens().find(s => s.id === id);
const TALKCFG = byId('chat').cfg;

// ---------- 页面 ----------
const pages = {};
async function pageFor(browser, base, lang, orient, cfg) {
  const key = [lang, orient, JSON.stringify([cfg.bridge, (cfg.init || []).map(String)])].join('|');
  if (!pages[key]) pages[key] = await L.open(browser, base, { view: 'store-' + orient, viewDef: VIEW[orient], dpr: orient === 'ipad' ? 2 : 3, lang, look: 'new', bridge: cfg.bridge === undefined ? {} : cfg.bridge, init: cfg.init });
  return pages[key];
}
// 整页放大有零头（575.25 高算成 575），拍出来矮两行；商店只收 2752×2064、不带透明的：把最后一行接着往下补，再拍一次（浏览器截图存的是 RGB）
async function exact(t, file, w, h) {
  const ctx = await t.ctx.browser().newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  try {
    const p = await ctx.newPage(); await p.setContent('<body style="margin:0;overflow:hidden"><canvas width="' + w + '" height="' + h + '" style="display:block"></canvas>');
    await p.evaluate(async ([b, w, h]) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode();
      if (Math.abs(im.width - w) > 4 || Math.abs(im.height - h) > 4) throw new Error('截图 ' + im.width + '×' + im.height + '，差得太多');
      const g = document.querySelector('canvas').getContext('2d'); g.drawImage(im, 0, im.height - 1, im.width, 1, 0, 0, w, h); g.drawImage(im, 0, 0);
    }, [fs.readFileSync(file).toString('base64'), w, h]);
    await p.screenshot({ path: file });
  } finally { await ctx.close(); }
}
async function closeAll() { for (const k of Object.keys(pages)) { await pages[k].ctx.close().catch(() => {}); delete pages[k]; } }

// 截图前的清理：toast、焦点、选区；等动画落定
async function clean(t, ms) {
  await t.settle(ms || 500);
  await t.E(() => { document.querySelectorAll('#toasts .toast').forEach(x => x.remove()); const a = document.activeElement; if (a && a.blur) a.blur(); getSelection().removeAllRanges(); const b = document.getElementById('__ios_badge'); if (b) b.remove(); });
  await t.W(150);
}

// ---------- 每张图怎么走到位 ----------
const SETUP = {
  async world(t) {
    await t.boot(L.SAVE({ lang: t.lang, world: { map: 't0', x: 14, y: 9 } }), '', null, true);
    await t.enterWorld();
    await t.clearToasts();
    // 模型和贴图：等「3D 小人 / 怪兽 / 贴图」都进来
    await t.until(() => t.E(() => { const R = EchoWorld._debug().R; return !!(R && R.probe && R.probe().frame > 20); }), 80, 150).catch(() => {});
    await t.W(5000);
    await t.E(() => { EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; }); });
  },
  async battle(t) {
    await t.boot(L.SAVE({ lang: t.lang }), '', null, true); await t.home('mon');
    const foe = (LIST.find(d => d.id === 'twigling') || LIST[3]).id;
    await t.E(foe => MonsterGame.battle('wild', 0, { onEnd() {}, hab: 'grass', foes: [MonsterGame.newMon(foe, 12)] }), foe);
    if (!(await t.until(() => t.E(() => !!document.querySelector('#b-panel [data-act=bMove]')), 160, 150))) throw new Error('招式菜单没出来');
    await t.W(1500);
    await t.E(() => document.querySelectorAll('#b-panel [data-act=bMove]')[1].click());   // 中招：出任务面板
    await t.W(5000);
  },
  async chat(t) {
    // 和 audit 的 chat-talked 一样走到聊天页，但岛民的回答换成像样的（假 AI 默认每句都答同一句）
    await byId('chat').setup(t);
    const talk = [['I like the park because it is quiet.', 'Nice! What do you do there?'],
      ['We can fly kites there on Sunday.', 'Fun! Who goes with you?']      ];
    for (const [say, reply] of talk) {
      await t.E(([l, r]) => { window.__fk.said.push(l); window.__fk.reply = r; }, [say, reply]);
      const n0 = await t.E(() => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length);
      await t.p.locator('#tk-mic').dispatchEvent('pointerdown'); await t.W(650); await t.p.locator('#tk-mic').dispatchEvent('pointerup');
      await t.p.waitForFunction(n => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length > n, n0, { timeout: 4000 }).catch(() => {});
      await t.W(1500);
    }
    await t.W(1200);
  },
  async practice(t) { await byId(PRACTICE).setup(t); await t.W(1200); },
  async dex(t) { await byId('home-dex').setup(t); await t.W(2500); },
  async home(t) { await byId('home-mon').setup(t); await t.W(1800); },
  async words(t) { await byId('words-cards').setup(t); await t.W(1200); },
  async report(t) {
    await t.boot(L.SAVE({ lang: t.lang }));
    // 最近 7 天的记录：看着像在用
    // 最近两周的学习记录（本周 6/7 天做完、比上周略好），看着像一个真的在用的人；只写进内存里的存档
    await t.E(() => {
      const S = EchoGame.S; S.log = {}; const d = new Date(), P = n => String(n).padStart(2, '0');
      const key = i => { const x = new Date(d - i * 864e5); return x.getFullYear() + '-' + P(x.getMonth() + 1) + '-' + P(x.getDate()); };
      const mins = [24, 31, 0, 28, 35, 22, 26, 19, 25, 0, 21, 30, 17, 23];
      for (let i = 0; i < 14; i++) {
        const m = mins[i]; if (!m) continue; const cur = i < 7, k = key(i);
        S.log[k] = { min: m, learn: Math.round(m * 0.62), play: Math.round(m * 0.38), gateOpen: 1, levels: cur ? 3 + (i % 3) : 2 + (i % 2), revSess: 1, spoken: cur ? 14 + i * 2 : 9 + i, review: cur ? 12 + i : 8, recall: cur ? 5 + (i % 4) : 3, fresh: cur ? 6 : 4,
          voiceLines: cur ? 7 + (i % 3) : 6, voiceWords: cur ? 62 + i : 48, spkQ: 20, spk1: cur ? 15 + (i % 3) : 12, weekN: 8, weekOk: cur ? 7 : 5, aided: 2, chatGoals: 1 };
      }
      S.rev.gone = 86; S.talk = S.talk || {}; S.talk.log = [0, 1, 3, 4, 5].map(i => ({ t: Date.now() - i * 864e5 - 36e5, sec: 150 + i * 20, eval: { stars: i % 2 ? 2 : 3, tips: i === 0 ? [{ said: 'It cool in October', better: 'It is cool in October.' }, { said: 'I go to park', better: 'I go to the park.' }] : [] } }));
    });
    await t.act('report'); await t.W(900);
  },
};
let PRACTICE = arg('practice', 'q-sr_d');
const BR = { bridge: { version: { code: 100, name: '1.0.0' } } };   // 假原生桥默认版本号写着 fake000，周报底下会露出来
// 周报按公开版（云端模式）拍：家庭版才有的「AI 花费约 ¥」那一行不出来。地址指着本机这个小网站（/v1/… 立刻 404，等于没登录）
const CFG = { chat: TALKCFG, report: { bridge: BR.bridge, init: [() => { window.ECHO_CLOUD_URL = location.origin; }] } };

// ---------- 检查：画面不是空的 ----------
async function inspect(browser, file) {
  const p = await browser.newPage();
  const url = 'file:///' + file.replace(/\\/g, '/');
  await p.setContent('<img id=i src="' + url + '">').catch(() => {});
  await p.close();
}

async function main() {
  fs.mkdirSync(path.join(RAW, 'cand'), { recursive: true }); fs.mkdirSync(FRM, { recursive: true });
  const srv = await L.serve(null);
  const browser = await L.IL.launch('chromium');
  const report = [];
  const names = NAMES.filter(n => !ONLY.length || ONLY.includes(n));
  try {
    if (arg('cand', '') === '1') {
      const t = await pageFor(browser, srv.base, 'en', 'port', {});
      for (const id of ['q-sr_w', 'q-sr_s', 'q-sr_d', 'q-sp', 'q-lw', 'q-ls', 'q-lm', 'q-lr', 'q-lo', 'q-bt']) {
        try { await byId(id).setup(t); await clean(t, 900); await t.p.screenshot({ path: path.join(RAW, 'cand', id + '.png') }); } catch (e) { console.log('cand', id, 'FAIL', e.message.split('\n')[0]); }
      }
      return;
    }
    if (arg('frameonly', '') !== '1') for (const lang of LANGS) for (const name of names) {
      for (const orient of IPAD ? ['ipad'] : ['port'].concat(LAND[name] && arg('land', '1') !== '0' ? ['land'] : [])) {
        const tag = lang + '-' + NN[name] + '-' + name + (orient === 'port' ? '' : '-' + orient);
        const t = await pageFor(browser, srv.base, lang, orient, CFG[name] || BR);
        let ok = false, err = '';
        for (let tries = 0; tries < 2 && !ok; tries++) {
          try {
            t.fresh = true;
            await SETUP[name](t);
            await clean(t, 700);
            const info = await t.E(() => { const o = { vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, toasts: document.querySelectorAll('#toasts .toast').length, errs: [...document.querySelectorAll('.err, .toast.err, .errbar')].map(e => e.textContent.slice(0, 40)) };
              try { const d = EchoWorld._debug(); if (!document.querySelector('#world').hidden) { const R = d.R; o.world = { map: d.M.id, kind: R.kind, look: R.look, using: R.using && R.using(), tier: EchoWorld.gfxTier && EchoWorld.gfxTier(), probe: R.probe && (({ frame, tris, calls, line, dpr, tier }) => ({ frame, tris, calls, line, dpr, tier }))(R.probe()) }; } } catch (e) { o.worldErr = String(e).slice(0, 80); }
              try { const cv = document.querySelector('#b-arena canvas'); if (cv && cv.offsetParent) o.battle = { tier: EchoWorld.gfxTier && EchoWorld.gfxTier(), gfx: EchoGame.S.settings.gfx, cw: cv.width, ch: cv.height }; } catch (e) {}
              return o; });
            const file = path.join(RAW, tag + '.png');
            await t.p.screenshot({ path: file }); if (orient === 'ipad') await exact(t, file, 2752, 2064);
            report.push({ tag, info, errs: t.errs.slice(-3) });
            console.log(tag, JSON.stringify(info));
            ok = true;
          } catch (e) { err = e.message.split('\n')[0]; console.log(tag, 'retry:', err); await t.ctx.close().catch(() => {}); for (const k of Object.keys(pages)) if (pages[k] === t) delete pages[k]; }
        }
        if (!ok) report.push({ tag, error: err });
      }
    }
  } finally { await closeAll(); }
  if (arg('frameonly', '') !== '1') fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  if (!IPAD && arg('cand', '') !== '1' && arg('frame', '1') !== '0') await frame(browser, names);
  await browser.close(); srv.close();
}

// ---------- 宣传版：渐变底 + 两行标题 + 圆角截图 ----------
async function frame(browser, names) {
  const css = fs.readFileSync(path.join(L.ROOT, 'style.css'), 'utf8');
  const v = k => (css.match(new RegExp('--' + k + ':\\s*(#[0-9a-fA-F]+)')) || [])[1];
  const P = { sea: v('sea'), foam: v('foam'), lagoon: v('lagoon'), ink: v('ink'), sun: v('sun') };
  const fonts = [500, 600, 700, 800].map(w => '@font-face{font-family:"Baloo 2";font-weight:' + w + ';src:url(' + 'file:///' + path.join(L.ROOT, 'assets/fonts/baloo-2-latin-' + w + '-normal.woff2').replace(/\\/g, '/') + ')}').join('');
  const ctx = await browser.newContext({ viewport: { width: 1320, height: 2868 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  for (const lang of LANGS) for (const name of names) {
    const raw = path.join(RAW, lang + '-' + NN[name] + '-' + name + '.png');
    if (!fs.existsSync(raw)) continue;
    const [a, b] = HEAD[name][lang];
    const ff = lang === 'zh' ? '"Microsoft YaHei","Microsoft YaHei UI",sans-serif' : '"Baloo 2",sans-serif';
    const W = 1320 * 0.78, H = Math.round(W * 2868 / 1320);
    const html = '<!doctype html><meta charset=utf-8><style>' + fonts + 'html,body{margin:0;width:1320px;height:2868px;overflow:hidden}' +
      'body{background:linear-gradient(180deg,' + P.sea + ' 0%,' + P.foam + ' 62%,#ffffff 100%);position:relative;font-family:' + ff + '}' +
      'h1{position:absolute;left:0;right:0;top:150px;margin:0;text-align:center;color:' + P.ink + ';font-weight:800;font-size:' + (lang === 'zh' ? 112 : 100) + 'px;white-space:nowrap;line-height:1.16;letter-spacing:' + (lang === 'zh' ? '4px' : '0') + '}' +
      'h1 span{display:block}h1 span+span{color:' + P.lagoon + '}' +
      '.s{position:absolute;left:' + (1320 - W) / 2 + 'px;top:' + (2868 - H - 150) + 'px;width:' + W + 'px;height:' + H + 'px;border-radius:60px;overflow:hidden;box-shadow:0 40px 90px rgba(18,48,74,.28),0 8px 24px rgba(18,48,74,.16)}' +
      '.s img{width:100%;height:100%;display:block}</style><h1><span>' + a + '</span><span>' + b + '</span></h1><div class=s><img src="file:///' + raw.replace(/\\/g, '/') + '"></div>';
    const hf = path.join(FRM, '_tpl.html'); fs.writeFileSync(hf, html);
    await p.goto('file:///' + hf.replace(/\\/g, '/'));
    await p.evaluate(() => document.fonts.ready); await p.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(FRM, lang + '-' + NN[name] + '-' + name + '.png') });
    console.log('framed', lang, name);
  }
  fs.rmSync(path.join(FRM, '_tpl.html'), { force: true });
  await ctx.close();
}

module.exports = { exact };   // pub.js 也用
if (require.main === module) main().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
