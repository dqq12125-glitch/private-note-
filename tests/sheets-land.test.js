// 手机横过来时的三页弹窗：怪兽手册、换衣服、家长周报（2026-12-22：底下一整条「关闭 / 返回菜单」太占地方，改成小按钮）——
// 能点的都够 44 点高、整个在弹窗里；字不被切掉、不伸出自己的格子；不能横着滚；手册露出完整的两排、衣服三排连价格、周报六个格子都看得全。
// 用字最长的西语和葡语量，三种大小：iPhone Pro Max 956×440、iPhone 17 874×402、SE 667×375。
// 用法：node tests/sheets-land.test.js [es,pt,…] [pm,ip17,se]（约 15 秒）；没过的截图在 tests/screenshots/sheets-land/
'use strict';
const path = require('path'), fs = require('fs');
const L = require('../tools/ui-audit/lib');
const VIEWS = { pm: { w: 956, h: 440, ins: { top: 0, bottom: 21, left: 62, right: 62 }, ios: true }, ip17: L.VIEWS['ip17-l'], se: L.VIEWS['se-l'] };
const langs = (process.argv[2] || 'es,pt').split(','), views = (process.argv[3] || 'pm,ip17,se').split(',');
const OUT = path.join(__dirname, 'screenshots', 'sheets-land');
let fails = 0, n = 0;
const check = (ok, what, more) => { n++; console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) { fails++; if (more !== undefined) console.log('    ' + JSON.stringify(more).slice(0, 900)); } return ok; };

// 玩了一阵子的存档：有几套衣服、周报每一块都有内容（数字是编的）
function save(lang) {
  const s = L.SAVE({ lang });
  const day = k => { const d = new Date(); d.setDate(d.getDate() - k); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const row = k => ({ min: 26, learn: 14, play: 11, gateOpen: 1, levels: 2, revSess: 1, spoken: 8, review: 9, fresh: 3, voiceLines: 5, voiceWords: 24, voiceMax: 7, recall: 2, recallW: 3, aided: 2, chatZh: 1, chatHelp: 1, wrongs: 2, sayN: 6, saySum: 480, spkQ: 8, spk1: 5 + k % 2, weekN: 4, weekOk: 3, talk: 1 });
  s.log = {};
  for (let k = 0; k < 14; k++) if (k % 3 !== 1) s.log[day(k)] = row(k);
  s.weekly = [21, 14, 7].map((k, i) => ({ w: day(k), d: 3 + i, rc: 6 + i * 2, fin: 1 }));
  const tips = [{ said: 'I like apple', better: 'I like apples.' }, { said: 'I fine', better: "I'm fine." }];
  s.talk = Object.assign({ done: {}, days: {} }, s.talk, { log: [1, 3].map(k => ({ t: Date.now() - k * 864e5, sec: 240, npc: 'captain', stars: 3, tips })) });
  s.coins = 1280;
  s.fit = { on: 'rain', own: ['rain', 'sailor', 'farm'], v: 1 };
  s.settings.learner = 'kid';
  return s;
}

// 在页面里量一页。page：dex / dress / report
function measure(page) {
  const sh = document.querySelector('#sheet'), S = sh.getBoundingClientRect(), $$ = s => [...sh.querySelectorAll(s)], B = e => e.getBoundingClientRect();
  const nm = e => (e.dataset.act || e.className || e.tagName) + '：' + e.textContent.trim().slice(0, 24);
  const last = page === 'report' ? sh.querySelector('.rp-end .btn') : sh.lastElementChild;
  // 看得见的那一块到哪儿为止：贴底的那一行（手册的说明、周报的「关闭」）上沿；换衣服没有贴底的，到弹窗底
  const foot = page === 'dex' ? B(sh.querySelector(':scope > p')).top : page === 'report' ? B(sh.querySelector('.rp-end')).top : S.bottom;
  const low = $$('button').filter(b => B(b).height < 43.5).map(b => nm(b) + ' ' + B(b).height.toFixed(1));
  const l = B(last), out = !(l.top >= S.top && l.bottom <= S.bottom + .5 && l.left >= S.left && l.right <= S.right + .5 && l.bottom <= innerHeight);
  const hit = document.elementFromPoint(l.left + l.width / 2, l.top + l.height / 2), cover = !last.contains(hit);
  // 字：被省略 / 裁掉，或者伸出自己的格子、按钮、弹窗
  const cut = [];
  for (const e of $$('*')) {
    const own = [...e.childNodes].filter(x => x.nodeType === 3 && x.textContent.trim());
    if (!own.length || !B(e).width) continue;
    if (getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) cut.push('裁掉 ' + nm(e));
    const cell = e.closest('button, .rp-tile'), box = B(cell || sh), r = document.createRange();
    for (const x of own) {
      r.selectNodeContents(x);
      const q = r.getBoundingClientRect();
      if (q.left < box.left - 1.5 || q.right > box.right + 1.5 || (cell && q.bottom > box.bottom + 1.5)) { cut.push('伸出 ' + nm(e)); break; }
    }
  }
  // 一排一排的格子：几排整个看得见
  const rows = new Map();
  $$(page === 'dex' ? '.dex-i' : page === 'dress' ? '.ft-i' : '.rp-tile').forEach(e => {
    const q = B(e), k = Math.round(q.top);
    rows.set(k, rows.get(k) !== false && q.top >= S.top - .5 && q.bottom <= foot + .5);
  });
  const full = [...rows.values()].filter(Boolean).length;
  const half = page === 'report' ? $$('.rp-ab, .rp-legend, .rp-diag').filter(e => B(e).top < foot - 1 && B(e).bottom > foot + 1).map(nm) : [];
  return { low, out, cover, cut, half, rows: full, want: page === 'dress' ? 3 : 2, sideways: sh.scrollWidth - sh.clientWidth, btn: [Math.round(l.width), Math.round(l.height)], wide: l.width > S.width * .6 };
}

(async () => {
  const t0 = Date.now(), srv = await L.serve(process.env.OVER || null), browser = await L.IL.launch('chromium');   // OVER：一个目录，里面有的文件优先（拿改之前的 style.css 对比）
  await Promise.all(langs.map(async lang => {
    for (const v of views) {
      const t = await L.open(browser, srv.base, { viewDef: VIEWS[v], view: v, lang });
      try {
        await t.boot(save(lang), '', null, true);
        for (const [page, act, name] of [['dex', 'mDex', '手册'], ['dress', 'ftOpen', '换衣服'], ['report', 'report', '周报']]) {
          await t.E(() => EchoGame.closeModal());
          await t.act(act); await t.W(350); await t.settle(100);
          const m = await t.E(measure, page), at = lang + ' ' + VIEWS[v].w + '×' + VIEWS[v].h + ' ' + name, f0 = fails;
          check(!m.low.length && !m.out && !m.cover, at + '：按钮都够 44 点高，最后那个整个在弹窗里、没被盖住', { low: m.low, out: m.out, cover: m.cover, btn: m.btn });
          check(!m.wide, at + '：底下不是一整条按钮', m.btn);
          check(!m.cut.length && !m.half.length, at + '：没有切字', { cut: m.cut, half: m.half });
          check(m.sideways <= 1, at + '：不能横着滚', m.sideways);
          check(m.rows >= m.want, at + '：露出完整的 ' + m.want + ' 排', m.rows);
          if (fails > f0) { fs.mkdirSync(OUT, { recursive: true }); await t.p.screenshot({ path: path.join(OUT, lang + '-' + v + '-' + page + '.png') }); }
        }
        check(!t.errs.length, lang + ' ' + v + '：页面没有报错', t.errs.slice(0, 3));
      } catch (e) { check(false, lang + ' ' + v + ' 走不下去', String(e).slice(0, 400)); }
      await t.ctx.close();
    }
  }));
  await browser.close(); srv.close();
  console.log('\n' + (n - fails) + '/' + n + ' 过，' + ((Date.now() - t0) / 1000).toFixed(0) + ' 秒' + (fails ? '' : '，全部通过'));
  process.exit(fails ? 1 : 0);
})();
