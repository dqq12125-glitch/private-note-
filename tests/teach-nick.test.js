// 收服后选名字，题面、示范、识别和验收要用同一句。node tests/teach-nick.test.js
'use strict';
global.window = global;
global.addEventListener = () => {};
global.EchoI18n = require('../i18n.js');
const Course = require('../teach/course.js'), Mean = require('../teach/mean.js');
const L = require('../lang.js');
require('../lang-es.js'); require('../lang-ja.js'); require('../lang-zh.js');
require('../dex.js'); require('../monsters.js');
EchoI18n.set('zh');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) fails++; };

function pick(lang, mute, name) {
  const mon = { uid: 'p', sp: 'pillbug' }, S = { mon: { box: [mon] }, stats: { spoken: 0 } };
  const hint = {}, out = { S, mon, hint, said: [] };
  global.document = { getElementById: id => ({ 'nick-mic': { classList: { add() {}, remove() {} } }, 'nick-hint': hint, 'nick-in': { addEventListener() {}, value: name } })[id] };
  if (lang) {
    require('../teach/data/' + lang + '.js');
    const course = Course.get(lang);
    global.EchoTeach = { course, mean: Mean.create({ course, lang: 'en' }), mode: () => ({ mute }) };
  }
  const a = MonsterGame.init({
    S, RT: {}, teach: lang && { mute: () => mute }, lang: lang !== 'en' && lang, speakMode: () => 'sr',
    esc: String, wordsHTML: String, say: x => out.said.push(x), SFX: { win() {} }, save() {},
    openModal: x => { out.html = x; }, closeModal: () => { out.closed = true; }, toast: x => { out.toast = x; },
    learnLine: () => lang && { t: 'Mucho gusto, Mei. ¿Eres de China?', mean: 'Nice to meet you, Mei. Are you from China?' },
    recognize: async (_, [t]) => { out.target = t; return out.heard ? { alts: [out.heard] } : { alts: [], fail: 'unheard' }; },
    bestScore: (t, [heard]) => lang && lang !== 'en' && heard === t.toLowerCase() ? L.get(lang).best(t, [heard]) : { score: 95, heard },
  });
  MonsterGame.nickSheet(mon.uid);
  if (name) a.mNickOwn(); else a.mNickPick({ dataset: { n: 'Buggy' } });
  out.hear = a.mNickHear;
  out.say = text => { out.heard = text; return a.mNickMic(); };
  return out;
}
(async () => {
  for (const lang of ['en', 'es', 'ja', 'zh']) {
    const x = pick(lang), C = EchoTeach.course, line = C.get(C.concept('this.is')[0]).t.replace('{NAME}', 'Buggy');
    x.hear();
    check(x.html.includes('id="nick-say">' + line + '<') && /class="say-zh">[^<]*Buggy/.test(x.html) && x.said[0] === line && x.said[1] === line, lang + '：课里的介绍句、意思和两次示范都带 Buggy');
    await x.say(line.replace('Buggy', 'Buggyton'));
    check(x.target === line && !x.closed && !x.mon.nick && /名字没听清/.test(x.hint.textContent), lang + '：即使整句高分，名字不对也要再试一次');
    if (!x.closed) await x.say(line.toLowerCase());
    check(x.closed && x.mon.nick === 'Buggy' && x.S.stats.spoken === 1, lang + '：第二次听见名字，不分大小写，记一次开口');
  }
  const y = pick('es', false, 'pIP');
  await y.say('');
  check(y.html.includes('Este es Pip.') && !y.closed && /名字没听清/.test(y.hint.textContent), '自选名字也进句子，没听到时给一次机会');
  if (!y.closed) await y.say('Este es Mei.');
  check(y.closed && y.mon.nick === 'Pip' && !/听到|听见/.test(y.toast) && !y.S.stats.spoken, '两次都没说对也保存，只通知名字，不算说过');
  const w = pick('en', false, 'Is');
  await w.say('This is.');
  check(!w.closed && /名字没听清/.test(w.hint.textContent), '昵称恰好和句型中的词相同，也不能省掉');
  const z = pick('ja', true);
  check(z.closed && z.mon.nick === 'Buggy' && !z.S.stats.spoken && !z.html.includes('nick-mic'), '不能说话时点名字就保存，不算说过');
  check(pick(null).html.includes('Your name is Buggy!'), '家庭版保留原来的起名句');
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
