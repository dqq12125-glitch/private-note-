// 神兽那一场测试共用：把页面里的停顿变快，替人选招、念招式、防守，走到盾、呼唤、结算就停下来交给测试（legend-fight、legend-silent、整座岛的走查）
const LEG = { warmspring: { open: 1, seen: 1, heard: 1, solved: 1 } }, BIG = [{ sp: 'emberpup', lv: 34 }, { sp: 'emberpup', lv: 32 }], WEAK = [{ sp: 'emberpup', lv: 9 }, { sp: 'emberpup', lv: 9 }, { sp: 'emberpup', lv: 8 }];
const PASS = (more, facts) => ({ v: 1, day: { d: '', n: 0 }, opt: {}, worry: [], mon: { springlion: Object.assign({ st: 1, n: 1, d: '2026-12-22', seen: [['q.kin', 'q.from', 'a.old']], facts: facts || ['age', 'kin'], log: [{ d: '2026-12-22', ms: 250000, s: 9, own: 11, k: 8, w: 40, path: 'phone', fix: ['2.4'], good: 'price', can: ['name', 'colour', 'price'] }] }, more || {}) } });
// 存档里的队伍
const team = L => sv => { sv.mon.box = L.map((m, i) => Object.assign({ uid: 'm' + (i + 1), xp: 0, shiny: false }, m)); sv.mon.team = sv.mon.box.map(m => m.uid); };

// 装进页面：speed 停顿快几倍；说招式一定念对（__miss = true 念错），防守 __guard 几成听对
const setup = (t, speed) => t.E(speed => {
  if (!window.__st) { window.__st = window.setTimeout; window.setTimeout = (f, ms, ...a) => window.__st(f, ms > 30 ? Math.max(8, ms / window.__speed) : ms, ...a); }
  window.__speed = speed; const E = EchoWorld._debug().E, U = TeachTrialUI.T; window.__E = E; window.__log = []; window.__said = []; window.__miss = false; window.__guard = 1;
  EchoTeach.say = x => { window.__said.push(x && x.t); return Promise.resolve(true); }; E.say = () => Promise.resolve(true); E.aiDown = () => false; E.speakMode = () => 'sr'; if (window.MonCry) { MonCry.play = () => Promise.resolve(0); }
  const real = E.recognize; window.__rec = []; E.recognize = async (on, tg, o) => { if (tg == null) { window.__rec.push([tg === null, o || null]); return real ? { alts: [], why: 'none' } : { alts: [] }; } const k = MonsterGame._b().task; return { alts: [window.__miss ? 'zzz' : k.kind === 'ult' ? k.opts.find(x => x.c).t : k.target], ai: true, how: 'cloud' }; };
  U.fast = true; U.hear = U.hear || (() => ''); window.__right = z => z.reads[0];
}, speed || 12);
// 走近它、按 A、点「和它比一比」
async function begin(t) {
  await t.tp(29, 18, 'up'); await t.W(150); await t.A(); if (!await t.dlg(20000)) return false;
  for (let i = 0; i < 12; i++) { const p = await t.page(); if (!p) return false; if (p.kind === 'choice') break; await t.A(); await t.W(120); }
  await t.pick(0); return t.until(() => !!MonsterGame._b(), null, 30000);
}
// 打到下一个要停的地方：'shield' / 'call' / 'win' / 'lose' / 'out'
async function on(t, ms) {
  const end = Date.now() + (ms || 90000);
  while (Date.now() < end) {
    const s = await t.E(() => {
      const b = MonsterGame._b(), p = document.getElementById('b-panel'); if (!b || !p) return 'out'; const id = (p.querySelector('.lf[data-id]') || {}).dataset; if (id) return id.id === 'worry' ? 'worry' : /^s\./.test(id.id) ? 'shield' : 'call';
      if (p.querySelector('.b-result')) return b.result === 'lose' ? 'lose' : 'win'; const c = q => { const e = p.querySelector(q); if (e && !e.disabled) { e.click(); return true; } return false; };
      if (b.turn === 'me' && p.querySelector('.move')) { const L = [...p.querySelectorAll('.move')].filter(e => !e.disabled && !e.classList.contains('sup')); (L.find(e => e.classList.contains('ult')) || L[0]).click(); return ''; }
      if (b.def && !b.def.done && p.querySelector('[data-act=bDef]')) { const right = Math.random() < window.__guard, i = b.def.opts.findIndex(o => !!o.c === right); if (!window.__defT || window.__defT !== b.def) { window.__defT = b.def; return ''; } p.querySelectorAll('[data-act=bDef]')[i].click(); return ''; }
      if (b.turn === 'task' && b.task) { if (p.querySelector('[data-act=bLOpt]')) { const i = (b.task.lopts || []).findIndex(o => o.c); p.querySelectorAll('[data-act=bLOpt]')[Math.max(0, i)].click(); return ''; } if (b.task.shot) return ''; if (c('#b-mic:not(.on)')) return ''; const w = p.querySelector('[data-act=bOpt]') && (b.task.opts || []).findIndex(o => o.c); if (w >= 0 && w != null && !p.querySelectorAll('[data-act=bOpt]')[w].disabled) { p.querySelectorAll('[data-act=bOpt]')[w].click(); return ''; } if (c('[data-act=bRate][data-v="2"]')) return ''; }
      return '';
    }); if (s) return s; await t.W(45);
  }
  return 'slow:' + await t.E(() => { const b = MonsterGame._b(); return JSON.stringify({ turn: b && b.turn, hp: b && b.foeHp, panel: (document.getElementById('b-panel') || {}).innerText }); });
}
const lf = t => t.E(() => { const f = document.querySelector('#b-panel .lf'), b = MonsterGame._b(); if (!f || !b) return null; const m = f.querySelector('.lf-mic'); return { id: f.dataset.id, text: f.innerText, reads: f.querySelectorAll('[data-rd]').length, form: !!f.querySelector('form'), mic: !!m && !m.hidden && !m.disabled && !m.classList.contains('ok') && !m.classList.contains('on'), ok: !!m && m.classList.contains('ok'), note: (f.querySelector('.lf-n') || {}).textContent || '', hp: b.foeHp, max: MonsterGame.stats(b.foes[0]).hp, lv: b.foes[0].lv, mine: b.hp[b.team[b.ti]], hidden: f.style.visibility === 'hidden' }; });
const ready = t => t.until(() => { const f = document.querySelector('#b-panel .lf'), m = f && f.querySelector('.lf-mic'); return !!f && f.style.visibility !== 'hidden' && (f.querySelector('form') || (m && !m.disabled && !m.classList.contains('ok') && !m.classList.contains('on'))); }, null, 20000);
const mic = t => t.E(() => document.querySelector('#b-panel .lf-mic').click()), tap = (t, k) => t.E(k => { const e = document.querySelector('#b-panel [data-f="' + k + '"]'); if (e) e.click(); return !!e; }, k);
// 这一句说完（那一页换掉了）
const gone = (t, id) => t.until(id => { const f = document.querySelector('#b-panel .lf[data-id]'); return !f || f.dataset.id !== id; }, id, 25000);
async function answer(t, how) { await ready(t); const s = await lf(t); if (how) await t.E(how); await mic(t); return s && gone(t, s.id); }
const type = (t, s) => t.E(s => { const f = document.querySelector('#b-panel .lf form'), i = f.querySelector('input'); i.value = s; f.requestSubmit(); }, s);
const rec = t => t.E(() => JSON.parse(JSON.stringify(EchoWorld._debug().E.S.trial.mon.springlion)));
// 面板有没有挤出屏幕、按钮够不够大
const fit = async (t, where) => { await t.until(() => { const b = document.querySelector('#b-panel .lf'), q = b && b.getBoundingClientRect(), y = q && q.top + q.left, o = window.__fy === y; window.__fy = y; return o && q.bottom <= innerHeight + 1 && q.right <= innerWidth + 1; }, null, 15000); return t.E(where => { const b = document.querySelector('#b-panel .lf'), bad = []; if (!b) return [[where, 'none']]; const r = b.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) bad.push([where, 'out', Math.round(r.top), Math.round(r.bottom), innerHeight]); if (b.scrollHeight > b.clientHeight + 2) bad.push([where, 'scroll', b.scrollHeight, b.clientHeight]); if (b.scrollWidth > b.clientWidth + 2) bad.push([where, 'wide', b.scrollWidth, b.clientWidth]); b.querySelectorAll('button,.lf-hd,.lf-w').forEach(x => { const q = x.getBoundingClientRect(); if (x.tagName === 'BUTTON' && q.width && q.height < 43) bad.push([where, 'small', x.textContent.slice(0, 12), Math.round(q.height)]); if (x.scrollWidth > x.clientWidth + 2) bad.push([where, 'cut', x.textContent.slice(0, 20)]); }); return bad; }, where); };   // 面板是滑上来的：等它停下再量

// ---------- 从码头走到收服 ----------
// how：'speak' 开口（假的识别，走真的那条听的路）、'silent' 现在不方便说（一声不出）、'type' 手机听不了（写）、'deaf' 听不见（看字、开口）。step(名字, 对不对, 看的东西) 每一步叫一次
async function whole(t, how, step, shot) {
  const say = how === 'speak' || how === 'deaf', pic = shot || (() => 0);
  await t.E(([how, say]) => {
    const D = EchoWorld._debug().E, E = EchoTeach.E, U = TeachTrialUI.T; U.hear = null; U.fast = true; EchoRiddle.T.fast = true; if (EchoTeach.setMode) EchoTeach.setMode({ mute: how === 'silent', deaf: how === 'deaf' }); window.__rec = []; window.__audio = 0;
    EchoTeach.ears = () => (say ? { kind: 'sr', sr: true } : { kind: 'none' });
    const f = async (on, tg, o) => {
      if (tg != null) { const k = MonsterGame._b().task; return { alts: [k.kind === 'ult' ? k.opts.find(x => x.c).t : k.target], ai: true, how: 'cloud' }; }
      window.__rec.push([tg === null, o || null]); if (!say) return { alts: [], why: 'mic' };
      if (document.getElementById('leg-riddle')) { const s = EchoRiddle.T.game.now(), c = EchoTeach.course; return { alts: [EchoRiddle.line(c, s.phase === 'sayNum' ? { n: s.n } : s.phase === 'sayHello' ? { hello: true } : { colour: s.colour }).t] }; }
      return { alts: [document.getElementById('leg-trial') ? window.__ans(U.now()) : EchoLegendFight.T.now().reads[0]] };
    }; D.recognize = f; E.recognize = f; if (!say) { D.speakMode = E.speakMode = () => 'self'; }
    const own = r => String(r && r.t ? r.t : r).replace(/\{NAME\}/g, ((EchoTeach.own || {}).name) || 'Leo'); window.__ans = n => own(n.kind === 'pic' && n.q.facts ? n.q.facts.filter(f => !n.got.includes(f.id))[0].read[0] : n.q.read[(window.__try[n.q.id] = (window.__try[n.q.id] == null ? -1 : window.__try[n.q.id]) + 1) % n.q.read.length]); window.__try = {};   // 同一问再问一次就换一句能念的（数数那几问，亮出来的不止一个数）
  }, [how, say]);
  // 传闻
  await t.go('t2', 29, 10, 'right'); await t.A(); await t.dlg(); const r = await t.page(); step('农夫说传闻', r && r.en && r.ui, r); await pic('rumour'); await t.close(); await t.free();
  // 小白船
  await t.go('t0', 14, 23, 'right'); await t.A(); await t.dlg(); const q = await t.page(); step('码头的小船问去哪', q && q.kind === 'choice', q); await pic('boat'); await t.pick(0); step('坐船到了暖泉岛', await t.until(() => EchoWorld._debug().M.id === 'warmspring' && !EchoWorld._debug().busy)); await t.W(400); await t.close(); await t.free(); await pic('pier');
  // 石鼓
  await t.tp(13, 17, 'up'); await t.A();
  for (let n = 0; n < 60; n++) {
    await t.until(() => { const e = document.getElementById('leg-riddle'); return !e || (/^say|^ask$/.test(e.dataset.phase) && e.querySelector('.lr-mic:not(.on):not(.ok),[data-p]')) || (e.dataset.phase === 'strike' && e.querySelector('[data-c]')); }, null, 20000); if (n === 0) await pic('riddle');
    const g = await t.E(() => { const e = document.getElementById('leg-riddle'); if (!e) return null; const s = EchoRiddle.T.game.now(), k = s.i + s.phase + s.tries; if (s.phase === 'strike') { for (let i = 0; i < s.n; i++) document.querySelector('#leg-riddle [data-c=' + s.colour + ']').click(); } else if (e.querySelector('[data-p]')) document.querySelector('#leg-riddle [data-p="' + s.pics.findIndex(p => p.right) + '"]').click(); else { const m = e.querySelector('.lr-mic'); if (m) m.click(); } return k; }); if (!g) break;
    await t.until(g => { const e = document.getElementById('leg-riddle'); if (!e) return true; const s = EchoRiddle.T.game.now(); return s.i + s.phase + s.tries !== g; }, g, 15000); await t.W(60);
  }
  await t.dlg(30000); await t.close(); await t.free(); const lg = await t.leg(); step('石鼓解开了', lg && lg.warmspring && lg.warmspring.solved === 1, lg);
  // 试炼
  await t.tp(29, 18, 'up'); await t.W(300); await t.A(); step('走近泡泡狮：问要不要试试', await t.until(() => !!document.querySelector('#leg-trial [data-t]'), null, 30000)); await pic('trial-door');
  const T = k => t.E(k => { const b = document.querySelector('#leg-trial [data-t="' + k + '"]'); if (b) b.click(); return !!b; }, k); if (!await T(say || how === 'silent' ? 'try' : 'type')) await T('type');
  let end = '', forms = 0, asked = 0; for (let i = 0; i < 90; i++) {
    await t.until(() => { const r = document.getElementById('leg-trial'); if (!r) return true; const m = r.querySelector('.lt-mic'); return /^(end|rest|card|worry)$/.test(r.dataset.kind || '') || !!r.querySelector('form') || (m && !m.hidden && !m.disabled && !m.classList.contains('ok')); }, null, 25000);
    const s = await t.E(() => { const r = document.getElementById('leg-trial'); return r && { kind: r.dataset.kind || '', form: !!r.querySelector('form'), text: r.innerText, id: JSON.stringify([(TeachTrialUI.T.now() || {}).q && TeachTrialUI.T.now().q.id, (TeachTrialUI.T.now() || {}).got, TeachTrialUI.T.now() && TeachTrialUI.T.now().part, TeachTrialUI.T.now() && TeachTrialUI.T.now().i]) }; }); if (!s) break; if (s.kind === 'end' || s.kind === 'worry') { end = s.kind + ' ' + s.text; await pic('trial-end'); break; }
    if (s.kind === 'rest' || s.kind === 'card') { await T('go'); await t.W(120); continue; } asked++;
    if (say) await T('mic'); else if (s.form) { forms++; await t.E(() => { const i = document.querySelector('#leg-trial input'); i.value = window.__ans(TeachTrialUI.T.now()); i.form.requestSubmit(); }); } else await T('typ');
    await t.W(150);
  }
  step('试炼说通了（' + asked + ' 句' + (say ? '' : '，全是写的 ' + forms) + '）', /^end/.test(end) && /听懂你了|understands you/.test(end), end.slice(0, 200)); await T('pass');
  // 说通了马上问要不要比一比
  await t.dlg(20000); for (let i = 0; i < 20; i++) { const p = await t.page(); if (!p || p.kind === 'choice') break; await t.A(); await t.W(150); } const p = await t.page(); step('它马上问要不要比一比', p && p.kind === 'choice', p); await pic('fight-door'); await t.pick(0); await t.until(() => !!MonsterGame._b(), null, 30000);
  const seen = []; for (let i = 0; i < 14; i++) {
    const s = await on(t, 150000); if (s !== 'shield' && s !== 'call') { seen.push(s); break; } await ready(t); const a = await lf(t); seen.push(a.id); await pic((s === 'shield' ? 'shield-' : 'call-') + seen.length);
    if (say) await mic(t); else { if (!a.form) await tap(t, 'typ'); await t.W(80); await t.E(() => { const f = document.querySelector('#b-panel .lf form'); f.querySelector('input').value = EchoLegendFight.T.now().reads[0]; f.requestSubmit(); }); } await gone(t, a.id);
  }
  step('三道盾、三声呼唤、收服', seen.length === 7 && seen.slice(0, 3).every(x => /^s\./.test(x)) && seen.slice(3).join() === 'c.come,c.fact,c.own,win', seen); await t.W(700); await pic('caught');
  await t.E(() => { const e = document.querySelector('#b-panel [data-act=bEnd]'); if (e) e.click(); }); await t.until(() => !MonsterGame._b(), null, 20000); await t.W(500); await t.E(() => { const c = EchoWorld._debug().E.closeModal; if (c) c(); }); await t.close(); await t.free(); await pic('after');
  const o = await t.E(() => { const S = EchoWorld._debug().E.S; return { trial: S.trial, dex: S.mon.dex.springlion, box: S.mon.box.map(m => m.sp), v: S.world.v, gone: !EchoWorld.teach.npc('springlion'), rec: window.__rec }; });
  step('它进了队伍，岛上没有它了', o.dex === 'caught' && o.box.includes('springlion') && o.gone && o.v === 3 && !!o.trial.mon.springlion.got, o.box); step(say ? '识别每次都没拿到答案（' + o.rec.length + ' 次）' : '一次话筒都没开', say ? o.rec.length > 10 && o.rec.every(x => x[0]) : !o.rec.length, o.rec.slice(0, 3)); step('存档里没有他说的话', !/foamlion|please|Leo|[a-z] [a-z]/i.test(JSON.stringify(o.trial)), o.trial);
  return o;
}
module.exports = { whole, LEG, BIG, WEAK, PASS, team, setup, begin, on, lf, ready, mic, tap, gone, answer, type, rec, fit };
