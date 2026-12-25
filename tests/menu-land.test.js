// 横屏的冒险菜单放得下（2026-12-23）：标题、「换衣服」、「这座岛的单词表」、「徽章 · 金币」在同一排，英语、西语这些字长的界面语言里叠在一起。
// 横屏改成下面的按钮里有一个「📖 单词表」；竖屏照旧是标题下面那一行。
// 七种界面语言 × 两种横屏（iPhone 17、667×375，带安全区）：
//   标题那一排的字和框互相不压、不出弹窗；按钮最多两排、字不出框；「继续冒险」整个在安全区里、不用滚；单词表点得开、回得来
//   node tests/menu-land.test.js [--only=es,pt] [--shots=文件夹]
const path = require('path'), fs = require('fs');
const L = require('../tools/ui-audit/lib');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : ''; };
const LANGS = (arg('only') || 'zh,zh-Hant,en,es,pt,id,ja').split(','), SHOTS = arg('shots');
let fails = 0;
const check = (ok, what, more) => { console.log((ok ? '✓ ' : '✗ ') + what + (ok || more === undefined ? '' : '  ' + JSON.stringify(more).slice(0, 600))); if (!ok) fails++; return ok; };

// 页面里量：标题那一排每样东西的框（字按字的范围量，不按整行的框）、按钮排了几排、最下面那个按钮
function measure() {
  const S = document.querySelector('#sheet'), seen = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const R = (n, r) => ({ n, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) });
  const text = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  const head = [];
  const h2 = S.querySelector('.w-menu-top h2, h2'); if (seen(h2)) head.push(R('标题', text(h2)));
  const fit = S.querySelector('.ft-go'); if (seen(fit)) head.push(R('换衣服', fit.getBoundingClientRect()));
  S.querySelectorAll(':scope > p').forEach(p => {
    const bs = [...p.querySelectorAll('button')].filter(seen);
    if (bs.length) bs.forEach(b => head.push(R('链接 ' + b.dataset.act, text(b)))); else if (seen(p)) head.push(R('徽章金币', text(p)));
  });
  const hit = [];
  head.forEach((a, i) => head.slice(i + 1).forEach(b => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) hit.push(a.n + ' × ' + b.n); }));
  const box = S.getBoundingClientRect(), out = head.filter(a => a.l < box.left || a.r > box.right).map(a => a.n);
  const btns = [...S.querySelectorAll('.w-menu-grid .btn')].filter(seen);
  const rows = new Set(btns.map(b => Math.round(b.getBoundingClientRect().top))).size;
  const wide = btns.filter(b => { const t = text(b), q = b.getBoundingClientRect(); return t.left < q.left - 0.5 || t.right > q.right + 0.5; }).map(b => b.textContent.trim());
  const words = btns.filter(b => b.dataset.act === 'wordList').length, link = seen(S.querySelector('.w-menu-words [data-act=wordList]'));
  const c = S.querySelector(':scope > .btn.wide:last-child').getBoundingClientRect();
  return { head, hit, out, n: btns.length, rows, wide, words, link, close: R('继续冒险', c), scroll: S.scrollHeight - S.clientHeight, vh: innerHeight };
}

(async () => {
  const srv = await L.serve(null), browser = await L.IL.launch('chromium');
  const menu = async (view, lang) => {
    const t = await L.open(browser, srv.base, { view, lang, bridge: {} });
    const s = L.SAVE({ lang, world: { map: 't0', x: 14, y: 9 } }); s.settings.finds = true;   // 「我的篮子」也在：按钮最多的时候
    await t.boot(s, '', null, true); await t.enterWorld(); await t.act('wMenu');
    // 弹窗滑到位再量：连着两次一样才算（机器忙的时候固定等 0.4 秒不够）
    let a = null; for (let i = 0, last = ''; i < 40; i++) { a = await t.E(measure); const k = JSON.stringify([a.close, a.head]); if (k === last) break; last = k; await t.W(150); }
    return { t, a };
  };
  for (const view of ['ip17-l', 'se-l']) for (const lang of LANGS) {
    const bottom = L.VIEWS[view].ins.bottom;
    const { t, a } = await menu(view, lang), who = view + ' ' + lang + '：';
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await t.p.screenshot({ path: path.join(SHOTS, view + '-' + lang + '.png') }); }
    check(!a.hit.length && !a.out.length, who + '标题那一排互相不压、不出弹窗', { 压: a.hit, 出去: a.out, head: a.head });
    check(a.rows <= 2 && !a.wide.length, who + '按钮 ' + a.n + ' 个排 ' + a.rows + ' 排（最多两排），字不出框', a.wide);
    check(a.close.t >= 0 && a.close.b <= a.vh - bottom && a.scroll <= 1, who + '「继续冒险」整个在安全区里、不用滚（离底 ' + (a.vh - a.close.b) + '，安全区 ' + bottom + '）', { close: a.close, vh: a.vh, scroll: a.scroll });
    check(a.words === 1 && !a.link, who + '单词表是下面的一个按钮，标题那一排不再有', { words: a.words, link: a.link });
    if (a.words === 1) {
      await t.click('#sheet .w-menu-grid [data-act=wordList]'); await t.W(400);
      check(await t.E(() => !document.querySelector('#sheet .w-menu-grid') && document.querySelectorAll('#sheet .wd-row, #sheet [class*=wd-]').length > 5), who + '点开是单词表', await t.E(() => document.querySelector('#sheet').innerHTML.slice(0, 200)));
    }
    await t.p.context().close();
  }
  for (const lang of LANGS.filter(l => l === 'zh' || l === 'es')) {
    const { t, a } = await menu('ip17-p', lang);
    check(a.link && !a.words && !a.hit.length, 'ip17-p ' + lang + '：竖屏照旧是标题下面那一行，按钮里没有多出来的', { link: a.link, words: a.words, hit: a.hit });
    await t.p.context().close();
  }
  await browser.close(); srv.close && srv.close();
  console.log(fails ? fails + ' 项没过' : '✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 出错：' + (e.stack || e)); process.exit(1); });
