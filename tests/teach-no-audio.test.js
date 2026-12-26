// node tests/teach-no-audio.test.js。不启动浏览器，给实际题面同一个播放失败结果，检查玩家眼前的字。
'use strict';
const steps = require('../teach/steps'), W = require('../teach/strings-lesson');
let errors = 0;
const check = (ok, m, detail) => { if (!ok) { errors++; console.error('✗ ' + m, detail); } };
const noop = () => {};
function el(o = {}) {
  const children = [];
  return Object.assign({ style: {}, children, remove: noop, insertBefore: c=>children.push(c), append: (...a) => children.push(...a), appendChild: c => children.push(c),
    set(a) { Object.assign(this, a); }, text(s) { this.t = s; }, click() { return this.onTap(); },
    all() { return this.hidden ? [] : [this.t, ...children.flatMap(c => c.all())].filter(Boolean); } }, o);
}
global.document = { createElement: () => el() };
async function exercise(type, sound, deaf) {
  const scr = {sky: el(), dune: el(), mid: el()}, t = k => k, model = {t: 'あ', id: 'a'};
  const x = {
    lessonWho: noop, placeOf: noop, monId: noop, trainData: noop, syncDune: noop, waiting: noop, view: noop,
    setTap: taps => { x.taps = taps; }, t, beat: noop, fx: noop, say: async () => sound, screen: () => scr,
    mean: {show:t}, mode: {deaf}, lookOf: () => ({}), entry: () => model, kiteData: () => model, fillText:t,
    C: {pairs: () => [{id:'a',a:'あ',b:'い'}], letters: () => [model,{t:'い',id:'i'}]},
    st: {place:noop, monster:noop, person:noop},
    K: {turns:()=>el(), toast:noop, kite:el, title:s=>el({t:s}), chip:el, strip:el, go:el, at:noop,
      row: children => { const row = el(); row.append(...children); return row; },
      choices: (opts,o) => el({tags:opts.map((v,i)=>el({onTap:()=>o.onPick(i)})),lock:noop})}
  };
  const step = { show:'a', opts:['a','i'], right:0, asks:[{show:'a',opts:['a','i'],right:'a'}] };
  if (type === 'engine') {
    step.by = 'voice';
    Object.assign(x, {needFirstVoice:()=>false, ears:()=>({kind:'self'}), engDown:()=>true, upTo:noop, own:{}, match:{accepts:()=>[],options:noop}, textOf:()=>model.t, whoName:noop});
    Object.assign(x.C, {order:[]});
    Object.assign(x.K, {mouth: el, tag: el, reel: el, side: el, hand:()=>el({say(s){this.t=s;},said(){return this.t;}}), thread:()=>({mode:noop}),note:s=>el({t:s})});
    const done = steps.reply(x,step);
    await new Promise(ok=>setImmediate(ok));
    await x.taps.mic();
    const shown = scr.dune.all();
    check(sound ? shown.includes('eng.pick') : shown.includes('pick') && !shown.includes('eng.pick'), '语音识别失败改点选，按能否播放切换提示', shown);
    x.taps['right!']();
    await done;
    return;
  }
  const done = steps[type](x,step);
  await new Promise(ok => setImmediate(ok));
  const ask = scr.dune.all(), words = scr.sky.all(), mode = type + (deaf ? ' 静音' : sound ? ' 可播' : ' 播放失败');
  if (sound && !deaf) check(ask.includes(type) && ask.includes('listen'), mode + ' 保留听辨', ask);
  else {
    check(words.includes(model.t), mode + ' 亮出原文', words);
    if (type !== 'ear') check(ask.includes('card'), mode + ' 选字或词，不问哪一句', ask);
    check(!ask.some(s=>['pair','letters','listen','slow'].includes(s)), mode + ' 不再要求听', ask);
  }
  if (type === 'ear') {
    await x.taps['wrong!']();
    if (!sound || deaf) check(!scr.dune.all().includes('listen'), mode + ' 选错也不要求重听', scr.dune.all());
    x.taps.go();
  } else x.taps['right!']();
  await done;
}
(async () => {
  for (const k of ['ear','pair','letters','engine']) for (const ok of [false,true]) await exercise(k, ok, false);
  await exercise('ear', true, true);
  for (const [ui, row] of Object.entries(W)) for (const key of ['it','reply','card'])
    check(!/听|聽|listen|escuch|ouça|聞|dengar/i.test(row['te.l.'+key]), ui + ' 静音时的提示 ' + key, row['te.l.'+key]);
  console.log(errors + ' 处没过'); process.exitCode = errors ? 1 : 0;
})().catch(e=>{console.error(e);process.exitCode=1;});
