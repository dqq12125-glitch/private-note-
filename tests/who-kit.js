// 测试共用：一句话设好「现在是谁」（who.js）。老测试别再自己写那四个旧记号（teach.who、settings.learner、place.who、settings.family.who）
// 谁：'adult' 18+ / 'teen' 13–17 / 'kid' 9–12 / 'small' 6–8 / null 还不知道
//
//   const WHO = require('./who-kit.js');
//   WHO.save(存档, 'adult')            打开页面以前：把存档里的四个旧记号写成一致的，返回同一份存档
//   WHO.box('adult', { agreed: v })    localStorage['echo-who'] 要放的那段文字（和存档一起放进去）；agreed：同意过哪一版（孩子算家长的，别人算自己的）
//   await WHO.seed(ctx 或 page, 'kid')  每次打开页面以前放好 echo-who（已经有了就不动，所以页面里改过的重新打开还在）
//   await WHO.set(page, 'teen')        页面开着的时候直接换人（不经过页面上那几步，也不过家长那道关）。家庭版只写旧记号，和以前一样
//   await WHO.agree(page)              当成同意过现在这一版说明（现在是孩子就算家长同意的）
//   await WHO.who(page)                现在是谁：{ aud, band, mix, agreed, phone }
'use strict';
const BANDS = ['small', 'kid', 'teen', 'adult'];
const young = who => who === 'kid' || who === 'small';
const check = who => { if (who !== null && !BANDS.includes(who)) throw new Error('who-kit：没有这种人：' + who); };

// 四个旧记号写成什么
const flags = who => { check(who); return { teach: who || '', learner: who === null || young(who) ? 'kid' : 'open', place: who === null ? '' : young(who) ? 'child' : who, family: who === null || young(who) ? 'kid' : 'open' }; };
function save(s, who) {
  const f = flags(who);
  s.settings = Object.assign({}, s.settings, { learner: f.learner });
  s.place = Object.assign({}, s.place, { who: f.place });
  if (s.teach) { s.teach = Object.assign({}, s.teach); if (f.teach) s.teach.who = f.teach; else delete s.teach.who; }
  if (s.settings.family) s.settings.family = Object.assign({}, s.settings.family, { who: f.family });
  return s;
}
function box(who, o) {
  check(who); o = o || {};
  const c = o.agreed ? { at: o.at || Date.now(), v: String(o.agreed) } : null, kid = who === null || young(who);
  return JSON.stringify({
    v: 1, band: who, at: who === null ? 0 : o.at || Date.now(), acc: o.acc || null, store: o.store || null,
    consent: { self: kid || !c ? null : Object.assign({ by: who }, c), parent: kid ? c : null }, gate: { miss: 0, until: 0 }, log: o.log || [],
  });
}
const seed = (target, who, o) => target.addInitScript(t => { try { if (!localStorage.getItem('echo-who')) localStorage.setItem('echo-who', t); } catch (e) { /* about:blank */ } }, box(who, o));

const set = (page, who, o) => page.evaluate(([f, text]) => {
  const W = window.EchoWho, G = window.EchoGame, T = window.EchoTeach, s = (G && G.S) || (T && T.S);
  if (!s) throw new Error('who-kit：页面里还没有存档');
  s.settings.learner = f.learner;
  if (W && W.pub()) {
    (s.place || (s.place = {})).who = f.place;
    if (s.teach) { if (f.teach) s.teach.who = f.teach; else delete s.teach.who; }
    if (s.settings.family) s.settings.family.who = f.family;
    localStorage.setItem('echo-who', text);
  }
  if (T && T.E && T.save) T.save();
  if (W) W.reload();
}, [flags(who), box(who, o)]);

// 公开版记在 who.js 里（按人）；家庭版还是旧的那一格（settings.family.consent）
const agree = page => page.evaluate(() => {
  const W = window.EchoWho, s = (window.EchoGame && EchoGame.S) || EchoTeach.S, v = EchoSetup.docV();
  if (W && W.pub()) W.agree(v);
  else { const f = s.settings.family || (s.settings.family = { who: s.settings.learner === 'kid' ? 'kid' : 'open', step: '', done: '' }); f.consent = { at: Date.now(), v }; }
  if (window.EchoTeach && EchoTeach.E) EchoTeach.save();
  return v;
});
const who = page => page.evaluate(() => ({ aud: EchoWho.aud(), band: EchoWho.band(), mix: EchoWho.mix(), agreed: EchoWho.agreed(), phone: EchoWho.phone() }));

module.exports = { BANDS, flags, save, box, seed, set, agree, who };
