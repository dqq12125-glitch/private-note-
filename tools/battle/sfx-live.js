// 对战音效检查的后两段（node tools/battle/sfx.js 里调）：手机上搭一个声音占主线程多久；真的放起来对不对——
// 同时太多会不会超、开麦克风是不是当场没声、念英语是不是变小、左右走得对不对、放完收拾干净没有
'use strict';
const HTML = '<!doctype html><meta charset="utf-8"><title>sfx</title><body class="scr-battle">';
async function open(br, file, slow) {
  const pg = await br.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type())) errs.push(m.text()); });
  await pg.setContent(HTML); await pg.addScriptTag({ path: file });
  await pg.mouse.click(10, 10);
  if (slow) await (await pg.context().newCDPSession(pg)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  await pg.evaluate(() => { BattleSFX.enabled = true; window.zzz = ms => new Promise(r => setTimeout(r, ms)); });
  return { pg, errs };
}

// ---------- 手机速度：CPU 降 4 倍 ----------
// 量时间的会被别的程序干扰（只会变慢）：不合格就再量，最多三次，有一次合格就算
async function cpu(br, file, say) {
  for (let i = 1; ; i++) { const n = await cpu1(br, file, say); if (!n || i === 3) return n; say('  （可能是别的程序占着处理器，再量一次）'); await new Promise(r => setTimeout(r, 4000)); }
}
async function cpu1(br, file, say) {
  const { pg, errs } = await open(br, file, 4), F = [];
  const r = await pg.evaluate(async () => {
    const S = BattleSFX, D = S._debug(), T = S.TYPES, out = {}, tm = f => { const t = performance.now(); f(); return performance.now() - t; };
    const longs = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => longs.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch (e) { /* 没有就不看 */ }
    out.warm = tm(() => S.warm({ types: ['fire', 'ice'], surface: 'grass' }));
    const q0 = performance.now(); while (S.state().waiting && performance.now() - q0 < 30000) await zzz(20);
    out.warmAll = performance.now() - q0; out.cached = S.state().cached; out.mb = S.state().cacheMB; out.longs = longs.slice();
    // 每个声音完整的配方：搭节点要多久（烤的时候一步一个，在主线程）
    const all = [].concat(...T.map(t => [].concat(...['charge', 'launch', 'impact'].map(p => [0, 1, 2].map(k => [t, p, k]))))).concat([['ko', {}], ['cutin', {}], ['swing', {}], ['mood', {}], ['ready', {}], ['faint', {}], ['enter', {}], ['crit', { tier: 2 }], ['hit', { tier: 2 }], ['land', { tier: 2 }], ['debris', { tier: 2, geo: 'ice' }]]);
    const b = []; for (const a of all) { const n = D.norm(...a), oc = D.newOAC(3); D.kitOf(oc); let V, all = 0, t = tm(() => { V = D.make(oc, oc.destination, 0.02, Math.random, n, 1, 0, true); }); all = t; while (V.jobs) { const q = tm(() => D.some(V, 3)); all += q; t = Math.max(t, q); } b.push({ id: a.filter(x => typeof x !== 'object').join('.'), t, all }); await zzz(0); }
    b.sort((x, y) => y.t - x.t); out.build = { worst: b.slice(0, 5), avg: b.reduce((s, x) => s + x.all, 0) / b.length, most: Math.max(...b.map(x => x.all)), over: b.filter(x => x.t > 16).length };
    // 放一个烤好的
    S.stopAll(); await zzz(100); const p = [];
    for (let i = 0; i < 24; i++) { const a = [['fire', 'impact', 1], ['ice', 'charge', 0], ['fire', 'launch', 2], ['ice', 'impact', 2]][i % 4]; p.push(tm(() => S.play(a[0], a[1], a[2], { side: i % 2 ? 'me' : 'foe' }))); await zzz(60); }
    const st = S.state(); out.play = { avg: p.reduce((s, x) => s + x, 0) / p.length, max: Math.max(...p), baked: st.baked, lite: st.lite };
    // 没烤过的：当场搭一份简化的；同时量「从蓄力到命中烤好要多久」
    S.stopAll(); await zzz(1500); const li = [], lat = [];
    for (const [t, k, budget] of [['rock', 0, 250], ['dragon', 1, 450], ['steel', 2, 1200], ['bug', 0, 250], ['water', 2, 1200]]) {
      li.push({ id: t, t: tm(() => S.play(t, 'charge', k, { side: 'me' })) });
      const t0 = performance.now(); let la = 0, im = 0; while (performance.now() - t0 < 3000 && !(la && im)) { const e = performance.now() - t0, C = S._debug().CACHE; if (!la && C.has(t + '/launch/' + k)) la = e; if (!im && C.has(t + '/impact/' + k)) im = e; await zzz(4); }
      lat.push({ t, k, budget, la: Math.round(la), im: Math.round(im) }); await zzz(300);
    }
    out.lite = li; out.lat = lat; return out;
  });
  say('\n手机速度（CPU 降 4 倍）');
  say('  warm()：当场 ' + r.warm.toFixed(1) + ' 毫秒；后台烤好 ' + r.cached + ' 个声音（' + r.mb + ' MB）用了 ' + Math.round(r.warmAll) + ' 毫秒，主线程超过 50 毫秒的长任务 ' + (r.longs.length ? r.longs.join('、') + ' 毫秒' : '没有'));
  say('  烤一个声音搭节点：一共平均 ' + r.build.avg.toFixed(1) + '、最多 ' + r.build.most.toFixed(1) + ' 毫秒，分几次做，一次最长 ' + r.build.worst.map(x => x.id + ' ' + x.t.toFixed(1)).join('、') + '；一次超过 16 毫秒的 ' + r.build.over + ' 个');
  say('  放一个烤好的：平均 ' + r.play.avg.toFixed(2) + '、最慢 ' + r.play.max.toFixed(2) + ' 毫秒（' + r.play.baked + ' 个烤好的、' + r.play.lite + ' 个当场搭的）');
  say('  当场搭简化的：' + r.lite.map(x => x.id + ' ' + x.t.toFixed(1)).join('、') + ' 毫秒');
  say('  没预热过的属性，蓄力响了以后多久出招 / 命中烤好：' + r.lat.map(x => x.t + '.' + x.k + ' ' + x.la + '/' + x.im + '（要在 ' + x.budget + ' 以内）').join('  '));
  if (r.play.max > 8) F.push('放一个烤好的最慢 ' + r.play.max.toFixed(1) + ' 毫秒');
  if (r.build.worst[0].t > 30) F.push('搭 ' + r.build.worst[0].id + ' 要 ' + r.build.worst[0].t.toFixed(0) + ' 毫秒');
  if (r.lite.some(x => x.t > 16)) F.push('当场搭的太慢');
  if (r.longs.some(x => x > 90)) F.push('预热有长任务 ' + Math.max(...r.longs) + ' 毫秒');
  if (errs.length) F.push('报错 ' + errs.join(' | '));
  if (F.length) say('  ✗ ' + F.join('\n  ✗ '));
  await pg.close(); return F.length;
}

// ---------- 真的放 ----------
async function live(br, file, say) {
  const { pg, errs } = await open(br, file, 0);
  const r = await pg.evaluate(async () => {
    const S = BattleSFX, T = S.TYPES, P = ['charge', 'launch', 'impact', 'cutin', 'crit', 'hit'], C = S.CUES, bad = [], ok = [], say = (c, t) => (c ? ok : bad).push(t);
    // 假的配乐：数着开了几次麦克风、正在念几句
    let hold = 0, duck = 0; window.EchoMusic = { hold(on) { hold = Math.max(0, hold + (on ? 1 : -1)); }, duck(on) { duck = Math.max(0, duck + (on ? 1 : -1)); }, state: () => ({ hold, duck }) };
    say(S.warm({ types: ['fire', 'water'], surface: 'rock' }) === true, 'warm() 建好 AudioContext');
    const D = S._debug(), M = D.M, x = D.ctx, sp = x.createChannelSplitter(2), an = [0, 1].map(i => { const a = x.createAnalyser(); a.fftSize = 2048; sp.connect(a, i); return a; }); M.gate.connect(sp);
    const buf = new Float32Array(2048), lev = (i, ms) => { an[i].getFloatTimeDomainData(buf); const n = Math.min(2048, Math.round((ms || 40) / 1000 * x.sampleRate)); let s = 0; for (let j = 2048 - n; j < 2048; j++) s += buf[j] * buf[j]; return 10 * Math.log10(s / n + 1e-14); }, both = ms => Math.max(lev(0, ms), lev(1, ms));
    const t0 = performance.now(); while (S.state().waiting && performance.now() - t0 < 15000) await zzz(30);
    const loud = async (f, ms) => { f(); let m = -140; const t = performance.now(); while (performance.now() - t < ms) { await zzz(12); m = Math.max(m, both(20)); } return m; };
    // 1. 响、左右
    const a1 = await loud(() => S.play('fire', 'impact', 2, { side: 'me' }), 400); say(a1 > -35, '大招命中有声音（' + a1.toFixed(0) + ' dB）');
    S.stopAll(); await zzz(900);
    S.play('water', 'launch', 2, { side: 'me', ms: 700 }); const tr = []; for (let i = 0; i < 16; i++) { await zzz(50); tr.push(lev(1, 45) - lev(0, 45)); }
    const early = Math.min(...tr.slice(0, 6)), late = Math.max(...tr.slice(8)); say(early < -2 && late > 2, '我方出招的「呼——」从左到右（' + early.toFixed(1) + ' → +' + late.toFixed(1) + ' dB）');
    S.stopAll(); await zzz(700);
    // 2. 开麦克风：当场没声（含混响尾巴），听的时候一声不出，关了又能放
    S.play('fire', 'impact', 2, { side: 'me' }); S.play('ko', {}); await zzz(180); const before = both(30); const th = performance.now(); EchoMusic.hold(true); let silentAt = -1; while (performance.now() - th < 300) { await zzz(4); if (both(8) < -90) { silentAt = performance.now() - th; break; } }
    await zzz(40); let leak = -140; for (let i = 0; i < 40; i++) { await zzz(15); leak = Math.max(leak, both(30)); }
    say(before > -40 && silentAt >= 0 && silentAt < 90, '开麦克风 ' + silentAt.toFixed(0) + ' 毫秒后完全没声（之前 ' + before.toFixed(0) + ' dB）'); say(leak < -90, '听的时候没有漏出来的（' + leak.toFixed(0) + ' dB）');
    say(S.play('spark', 'impact', 2) === false && S.play('select') === false, '听的时候 play() 不放');
    EchoMusic.hold(false); await zzz(30); const a2 = await loud(() => S.play('spark', 'impact', 1, { side: 'foe' }), 250); say(a2 > -40, '关了麦克风又能放（' + a2.toFixed(0) + ' dB）');
    // 刚关就开又关（快速来回）
    for (let i = 0; i < 5; i++) { EchoMusic.hold(true); EchoMusic.hold(false); S.play('hit', { tier: i % 3 }); await zzz(25); } await zzz(100); const a3 = await loud(() => S.play('crit', { tier: 1 }), 250); say(a3 > -40, '麦克风来回开关以后还有声（' + a3.toFixed(0) + ' dB）');
    S.stopAll(); await zzz(1000);
    // 3. 念英语的时候小 7 dB 左右
    const med = v => v.slice().sort((a, b) => a - b)[v.length >> 1], n1 = [], n2 = [];
    for (let i = 0; i < 3; i++) { n1.push(await loud(() => S.play('water', 'impact', 1), 260)); S.stopAll(); await zzz(900); EchoMusic.duck(true); await zzz(150); n2.push(await loud(() => S.play('water', 'impact', 1), 260)); EchoMusic.duck(false); S.stopAll(); await zzz(900); }
    const dd = med(n1) - med(n2); say(dd > 4.5 && dd < 10, '念英语时小 ' + dd.toFixed(1) + ' dB'); say(Math.abs(M.duck.gain.value - 1) < 0.02, '念完回到原来');
    // 4. hush
    S.play('ko', {}); await zzz(120); S.hush(); await zzz(60); say(both(20) < -90, 'hush() 当场没声'); S.hush(true); say(S.play('ko', {}) === false, 'hush(true) 以后不放'); S.hush(false); await zzz(50); say(S.play('ko', {}) === true, 'hush(false) 又能放');
    S.stopAll(); await zzz(800);
    // 5. 一通乱放：声音、节点有上限，没有报错
    let mv = 0, mn = 0, pk = 0, n = 0; const look = () => { const s = S.state(); mv = Math.max(mv, s.voices); mn = Math.max(mn, s.nodes); };
    for (let i = 0; i < 60; i++) { if (S.play(T[i % 17], P[i % 6], i % 3, { side: i % 2 ? 'me' : 'foe' })) n++; look(); }
    for (let i = 0; i < 90; i++) { if (i % 3 ? S.play(T[(i * 7) % 17], P[(i * 5) % 6], (i * 2) % 3, { side: i % 2 ? 'me' : 'foe' }) : S.play(C[i % C.length], { tier: i % 3, side: 'foe', type: T[i % 17] })) n++; look(); await zzz(14); for (const a of an) { a.getFloatTimeDomainData(buf); for (let j = 0; j < 2048; j++) pk = Math.max(pk, Math.abs(buf[j])); } }
    const s5 = S.state(); say(mv <= 7 && mn <= 44, '乱放 150 个：真的放了 ' + n + ' 个，同时最多 ' + mv + ' 个声音、约 ' + mn + ' 个节点，掐掉 ' + s5.stolen + ' 个'); say(20 * Math.log10(pk) <= -3, '乱放时峰值 ' + (20 * Math.log10(pk)).toFixed(1) + ' dBFS');
    ['nope', undefined, null, 3, {}].forEach(v => { try { S.play(v); S.play(v, 'impact', 9); S.play('fire', v, v); S.play('fire', 'impact', v, v); S.play('land', { tier: v, surface: v }); } catch (e) { bad.push('怪参数抛错：' + e.message); } });
    S.enabled = false; say(S.play('fire', 'impact', 2) === false, 'enabled = false 不放'); S.enabled = true; window.EchoGame = { S: { settings: { sfx: false } } }; say(S.play('fire', 'impact', 2) === false && S.warm() === false, '设置里关了音效不放、不预热'); delete window.EchoGame;
    S.stopAll(); await zzz(400); say(S.state().alive === 0 && S.state().voices === 0, '停了以后节点都断开了（还剩 ' + S.state().alive + '）');
    // 6. 每个都放一遍，等它自己放完
    for (const c of C) { S.play(c, { side: 'me', tier: 2 }); await zzz(45); } await zzz(4600); say(S.state().alive === 0, '自己放完也收拾干净（还剩 ' + S.state().alive + '）');
    // 7. AudioContext 被关掉：下一次自己重建
    await x.close(); await zzz(30); S.play('select'); await zzz(60); say(S.play('fire', 'impact', 0) === true && S._debug().ctx !== x, 'AudioContext 没了能重建'); await zzz(200); S.stopAll();
    say(S.state().errors === 0, '没有内部错误（' + S.state().errors + '）');
    return { ok, bad };
  });
  say('\n真的放：'); r.ok.forEach(t => say('  ✓ ' + t)); r.bad.forEach(t => say('  ✗ ' + t)); if (errs.length) say('  ✗ 报错 / 警告：' + [...new Set(errs)].join(' | '));
  await pg.close(); return r.bad.length + (errs.length ? 1 : 0);
}
module.exports = { cpu, live };
