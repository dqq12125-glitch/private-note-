// 对战不卡（2026-12-26 老板：「对战画面非常卡」）：node tests/battle-smooth.test.js [--node 只跑 A] [--gpu]
//   A 快慢怎么调：够快不动、慢了先缩小、缩了没用退回去稳 30 帧
//   B 浏览器（新教学、原地打）：预热画进的那块板和真打的是同一种格式——开打以后没有「第一次用到」的着色器组合（苹果的 Metal 每一种都要停下来现编）；
//     对战要用的字在大地图上已经排过一遍（第一次弹面板不再现找字体）；对战里一直 60 帧，只有画不动、手机烫了 / 低电量、放着十秒不碰才 30
// 这台电脑量不出 iPhone 上停了多久，所以这里数的是「原因」，不是毫秒
'use strict';
const path = require('path'), ROOT = path.join(__dirname, '..');
let fails = 0; const ok = (c, n, x) => { console.log((c ? '✓ ' : '✗ ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); if (!c) fails++; };

console.log('\n—— A 快慢怎么调 ——');
{
  const A = require('../world3d-battle.js').EchoArena || require('../world3d-battle.js'), P = () => ({ i: 0, was: 0, from: 0, slow: false, at: 0 });
  let p = P(); [16.7, 17, 19].forEach(v => A.decide(p, v, 3, 1)); ok(p.i === 0 && !p.slow, '50 帧以上：什么都不动', p);
  p = P(); A.decide(p, 28, 3, 1); ok(p.i === 1 && !p.slow, '慢了：先把画面缩小一档', p); A.decide(p, 17, 3, 2); ok(p.i === 1 && !p.slow && !p.was, '缩了有用：留在这一档', p);
  p = P(); A.decide(p, 28, 3, 1); A.decide(p, 27.5, 3, 2); ok(p.i === 0 && p.slow, '缩了没用：退回原来的清晰度，稳 30 帧', p);
  p = P(); A.decide(p, 40, 3, 1); A.decide(p, 33, 3, 2); ok(p.i === 2 && !p.slow, '有用但还不够：再缩一档', p); A.decide(p, 26, 3, 3); ok(p.i === 2 && p.slow, '最小了还不够：稳 30 帧', p);
  p = { i: 0, was: 0, from: 0, slow: true, at: 0 }; A.decide(p, 50, 3, 1); ok(p.i === 1 && p.slow, '30 帧都画不满：再缩', p);
  ok(A.SCALES.high[0] <= .85 && A.SCALES.mid[0] === 1 && Object.values(A.SCALES).every(a => a.every((v, i) => v >= .5 && (!i || v < a[i - 1]))), '每一档都比前一档小，最小不低于一半', A.SCALES);
}
// 热起来时即使正在放招也要稳住帧率，别等出完招才限速。
{
  const s = require('fs').readFileSync(path.join(ROOT, 'world.js'), 'utf8');
  const H = { active: () => true }, heat = { therm: 'serious' };
  const calm = new Function('LB', 'HEAT', 'let liveAct = 0; const LIVE_CALM_MS = 10000, HEAT_PLAY_MS = 900000; ' +
    s.slice(s.indexOf('  function liveCalm('), s.indexOf('\n  }', s.indexOf('  function liveCalm(')) + 4) + ' return liveCalm;')({ H }, heat);
  ok(calm(100), '手机烫了，正在放招也稳 30 帧');
  heat.therm = 'nominal'; heat.n = 1; heat.play0 = 0;
  ok(!calm(200), '凉下来又回 60 帧');
  H.active = () => false;
  ok(!calm(220), '出完招不马上掉帧');
  H.active = () => true;
  ok(!calm(910000), '玩久了但手机说不烫：还是 60 帧');
  heat.therm = ''; ok(calm(910000), '手机报不了温度的：连着玩 15 分钟以后稳 30 帧');
}
if (process.argv.includes('--node')) { console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过'); process.exit(fails ? 1 : 0); }

// 数「第一次用到的组合」：程序 × 混合 × 画板格式（颜色、抗锯齿几倍、深度）× 顶点排法
const hook = () => {
  const G = window.__p = { seen: new Set(), log: [], phase: 'map' }, P = WebGL2RenderingContext.prototype, st = new WeakMap(), S = g => { let x = st.get(g); if (!x) st.set(g, x = { prog: null, blend: 0, bf: '', cm: '', fb: null, rb: null, vao: null }); return x; };
  const w = (n, f) => { const o = P[n]; if (o) P[n] = function () { f(this, arguments); return o.apply(this, arguments); }; }, src = new WeakMap(), pn = new WeakMap(), rbf = new WeakMap(), txf = new WeakMap(), fbf = new WeakMap(), tx = new WeakMap(), va = new WeakMap(); let id = 0;
  w('shaderSource', (g, a) => { const m = /#define SHADER_NAME (\S+)/.exec(a[1]); src.set(a[0], m ? m[1] : '?'); }); w('attachShader', (g, a) => { if (!pn.has(a[0])) pn.set(a[0], src.get(a[1]) + '#' + (++id)); });
  w('useProgram', (g, a) => { S(g).prog = a[0]; }); w('enable', (g, a) => { if (a[0] === 3042) S(g).blend = 1; }); w('disable', (g, a) => { if (a[0] === 3042) S(g).blend = 0; });
  w('blendFunc', (g, a) => { S(g).bf = [...a].join(); }); w('blendFuncSeparate', (g, a) => { S(g).bf = [...a].join(); }); w('colorMask', (g, a) => { S(g).cm = [...a].map(Number).join(''); });
  w('bindFramebuffer', (g, a) => { if (a[0] !== 36008) S(g).fb = a[1]; }); w('bindRenderbuffer', (g, a) => { S(g).rb = a[1]; }); w('renderbufferStorage', (g, a) => { rbf.set(S(g).rb, a[1] + 'x0'); }); w('renderbufferStorageMultisample', (g, a) => { rbf.set(S(g).rb, a[2] + 'x' + a[1]); });
  w('bindTexture', (g, a) => { tx.set(g, a[1]); }); ['texImage2D', 'texStorage2D'].forEach(n => w(n, (g, a) => { const t = tx.get(g); if (t) txf.set(t, a[2] + 'x0'); }));
  const att = (g, k, v) => { const f = S(g).fb; if (!f) return; const o = fbf.get(f) || {}; o[k] = v; fbf.set(f, o); }; w('framebufferRenderbuffer', (g, a) => att(g, a[1], a[3] ? { r: a[3] } : null)); w('framebufferTexture2D', (g, a) => att(g, a[1], a[3] ? { t: a[3] } : null));
  const fmt = f => { if (!f) return 'screen'; const o = fbf.get(f) || {}; return Object.keys(o).filter(k => o[k]).sort().map(k => k + ':' + (o[k].r ? rbf.get(o[k].r) : txf.get(o[k].t))).join(' '); }, VA = g => { const k = S(g).vao || g; let m = va.get(k); if (!m) va.set(k, m = new Map()); return m; };
  w('bindVertexArray', (g, a) => { S(g).vao = a[0]; }); w('vertexAttribPointer', (g, a) => { VA(g).set(a[0], [a[1], a[2], +a[3], a[4]].join('/')); });
  const draw = g => { const x = S(g); if (!x.prog) return; const F = fmt(x.fb), k = [pn.get(x.prog), x.blend ? x.bf : '-', x.cm, F, [...VA(g)].map(q => q.join('=')).sort().join(';')].join('|'); if (!G.seen.has(k)) { G.seen.add(k); G.log.push([G.phase, pn.get(x.prog), F]); } };
  ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach(n => w(n, draw));
};
// 对战界面上每一段字的字号、粗细、字体
const spec = () => { const out = {}, w = document.createTreeWalker(document.getElementById('battle'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (!t) continue; const c = getComputedStyle(n.parentElement); if (c.fontSize === '0px') continue; out[[c.fontSize, c.fontWeight, c.fontFamily.split(',')[0]].join('|')] = n.parentElement.className + ':' + t.slice(0, 16); } return out; };

(async () => {
  const L = require('../tools/look/lib'), WHO = require('./who-kit.js'), { s, base } = await L.serve(), br = await L.launch({ gpu: process.argv.includes('--gpu') });
  try {
    console.log('\n—— B 新教学 + 原地打 ——');
    const ctx = await br.newContext({ viewport: { width: 300, height: 560 }, deviceScaleFactor: 1 }); await ctx.addInitScript(hook);
    const p = await ctx.newPage(), errs = [], E = (f, a) => p.evaluate(f, a); p.setDefaultTimeout(90000); p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 200)); });
    const sv = L.SAVE('mid', {}); sv.mon.box[0] = { uid: 'm1', sp: 'emberpup', lv: 30, xp: 0, moves: ['fire:0', 'fire:1', 'fire:2'] }; sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult');
    await p.goto(base + '/tools/perf/blank.html'); await E(([x, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); }, [sv, WHO.box('adult')]);
    await p.goto(base + '/index.html?teach=1&look=new&live=1'); await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.know && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.gymNeed);
    await E(() => { const C = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S; C.lessons.slice(0, 2).forEach((l, i) => { S.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach(id => { for (let k = 0; k < (i ? 1 : 3); k++) K.mark(id, { skill: 'say', rung: 3, ok: true, help: i ? 0 : 2, where: 'lesson' }); }); }); EchoTeach.save(); window.__echoLive = true; EchoTeach.E.play(); });
    const warmed = await p.waitForFunction(() => MonsterGame._warmText && MonsterGame._warmText('n') >= 14 && MonsterGame._warmText().length >= MonsterGame._warmText('n'), null, { timeout: 90000 }).then(() => true, () => false), log = await E(() => MonsterGame._warmText());
    ok(warmed && log.every(x => !x[2]), '进了地图以后，对战要用的字分 ' + log.length + ' 小步排过一遍，没有一步出错', log);
    ok(await E(() => { const b = document.getElementById('battle'); return b.hidden && !b.style.cssText && !b.classList.contains('b-away') && !b.querySelector('.moves, .task, .b-shout'); }), '排完都拿走了，对战界面还是藏着的、空的');
    ok(await E(() => { const o = MonsterGame._warmText('spec', () => { const b = document.getElementById('battle'), d = b.querySelector('.task.def'); return d ? { [b.dataset.p + (d.querySelector('.task-h') ? ':h' : '') + (d.querySelector('.opts') ? ':o' : '')]: 1 } : {}; }); return o['def:h'] && o['def:o'] && document.getElementById('battle').dataset.p !== 'def'; }), '防守那一块也排过（标题、选项，面板按防守的宽窄），排完标记收回去了');
    const pre = new Set(Object.keys(await E(f => MonsterGame._warmText('spec', eval('(' + f + ')')), spec.toString())));
    await p.waitForFunction(() => { const n = __p.log.length, q = window.__still || (window.__still = { n: -1, t: 0 }); if (q.n !== n) { q.n = n; q.t = performance.now(); return false; } return performance.now() - q.t > 5000; }, null, { timeout: 90000 }).catch(() => {});   // 预热画完了：5 秒没有新的组合
    const warm = await E(() => __p.log.filter(x => /multi|x0|x4|:/.test(x[2])).length); ok(warm > 20, '预热真的画过（' + warm + ' 种组合）', warm);
    await E(() => { __p.phase = 'fight'; EchoWorld._debug().battle('wild', { foes: [MonsterGame.newMon('voltlion', 40)], noWhiteout: true }); }); await p.waitForFunction(() => MonsterGame._b());
    ok(await E(() => document.body.classList.contains('battle-live')), '原地开打'); const miss = {}, seen = new Set(), t0 = Date.now(); let calm = null;
    while (Date.now() - t0 < 60000 && !(seen.has('foe') && seen.size >= 4 && Date.now() - t0 > 14000)) {
      const r = await E(f => { const o = eval('(' + f + ')')(), b = MonsterGame._b(), q = x => document.querySelector('#b-panel ' + x), t = b && b.task; let k = b ? b.turn : 'none';
        if (b && b.def && !b.def.done) { k = 'def'; document.querySelectorAll('#b-panel [data-act=bDef]')[b.def.opts.findIndex(x => x.c)]?.click(); } else if (b && b.turn === 'task') { const i = (t.lopts || t.opts || []).findIndex(x => x.c); (q('[data-act=bRate][data-v="2"]') || q('[data-act=bSelfDone]') || q('[data-act=bSelf]') || q('[data-act=' + (t.listen ? 'bLOpt' : 'bOpt') + '][data-i="' + i + '"]') || q('[data-act]'))?.click(); } else if (b && b.turn === 'me') q('[data-act=bMove]:not(:disabled)')?.click(); return { o, k }; }, spec.toString());
      seen.add(r.k); for (const k in r.o) if (!pre.has(k)) miss[k] = r.o[k]; await p.waitForTimeout(250);
      if (!calm && r.k === 'me') calm = await E(() => { const d = EchoWorld._debug(), n = performance.now(), H = d.live && d.live.H, h = d.heat, was = [h.low, h.therm, H && H.active]; if (!H) return null; H.active = () => true; d.liveCalm(n); H.active = () => false; const o = { now: d.liveCalm(n + 3000), rest: d.liveCalm(n + 10500) }; h.low = true; o.low = d.liveCalm(n + 100); h.low = was[0]; h.therm = 'serious'; o.hot = d.liveCalm(n + 100); h.therm = was[1]; H.active = was[2]; return o; });
    }
    const first = await E(() => __p.log.filter(x => x[0] === 'fight')); ok(first.length <= 2, '开打到打完一回合，没有第一次用到的着色器组合（以前 22 种）', first);
    ok(Object.keys(miss).length <= 4, '对战里的字号都预先排过（没排到的最多 4 种，现在 ' + Object.keys(miss).length + ' 种）', miss);
    ok(calm && !calm.now, '等出招、看题的时候照样 60 帧', calm); ok(calm && calm.rest && calm.low && calm.hot, '放着十秒不碰、低电量、手机烫了：30 帧', calm);
    ok(seen.has('task') && seen.has('foe'), '真的打了一回合', [...seen]); ok(!errs.length, '没有报错', errs); await ctx.close();
  } finally { await br.close(); s.close(); }
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
