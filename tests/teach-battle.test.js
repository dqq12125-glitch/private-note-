// 对战题面和反馈要跟着实际能用的声音走。node tests/teach-battle.test.js
'use strict';
const L = require('../tools/look/lib'), WHO = require('./who-kit');
let fails = 0;
const check = (v, m, data) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) { fails++; console.log(data); } };
const I = require('../tools/i18n/lib');
for (const ui of I.LANGS) {
  const t = I.load(ui).t;
  const keys = ['b.menu.say', 'b.menu.hear', 'b.read.mean', 'b.read.ok', 'b.read.wrong', 'b.read.answer', 'b.read.same', 'b.read.block'];
  check(keys.every(k => t[k]), '05/08 ' + ui + ' 有开口、听选、阅读和反馈的译文', keys.filter(k => !t[k]));
}
// iPad 卡片能放下的宽度很有限，原来的 Listen and tap the meaning 会在单词中间截断。
const table = I.tableOf('monsters.js');
for (const ui of ['zh', 'en', ...I.LANGS]) {
  const t = table[ui] || I.load(ui).t, labels = [t['b.pick.short'], t['b.pick.read']];
  check(labels.every(v => v && I.width(v) <= 16), '08 ' + ui + ' 选招卡的听选、阅读提示各一行', labels);
}
if (process.argv.includes('--words')) process.exit(fails ? 1 : 0);
(async () => {
  const { s, base } = await L.serve(), br = await L.launch({ gpu: true });
  try {
    const p = await br.newPage({ locale: 'en-US', viewport: { width: 402, height: 874 } }), errs = [];
    const E = (f, a) => p.evaluate(f, a);
    p.on('pageerror', e => errs.push(e.message));
    await p.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    const sv = L.SAVE('2d', { lead: 'sprouty' });
    sv.mon.box[0].moves = ['grass:0', 'grass:1', 'grass:2'];
    sv.settings.ui = 'en';
    sv.teach = { v: 1, step: 'done', know: 'none', own: { name: 'Leo' }, done: {} };
    await p.goto(base + '/tools/perf/blank.html');
    await E(([save, w]) => {
      localStorage.setItem('echo-who', w);
      localStorage.setItem('echo-course', 'ja');
      localStorage.setItem('echo-island-v1@ja', JSON.stringify(save));
    }, [WHO.save(sv, 'adult'), WHO.box('adult')]);
    await p.goto(base + '/index.html?edition=sales&teach=1&look=new&live=1');
    await p.waitForFunction(() => window.EchoTeach?.E?.teach && EchoTeach.know);
    await E(() => {
      const { course, know, E } = EchoTeach;
      E.S.teach.own.COUNTRY = Object.keys(course.data.own.country)[0];
      course.lessons.slice(0, 2).forEach(l => {
        E.S.teach.done[l.id] = { a: 1, b: 1 };
        l.items.forEach(id => know.mark(id, { skill: 'say', rung: 3, ok: true, help: 0, where: 'lesson' }));
      });
      E.speakMode = () => 'sr'; E.lvListen = () => false; E.aiDown = () => true;
      E.say = async () => {}; E.teach.sounds = () => true;
      MonsterGame.battle('wild', 0, { foes: [MonsterGame.newMon('bubbly', 4)] });
    });
    await p.waitForSelector('#b-panel [data-act=bMove]');
    const read = () => E(() => {
      const q = s => document.querySelector(s), t = MonsterGame._b().task;
      return { msg: q('#b-msg').textContent, head: q('#b-panel .task-h')?.textContent, hint: q('#b-hint')?.textContent,
        mic: !!q('#b-mic'), spk: !!q('#b-panel .spk'), text: q('#b-say, #b-q, #b-defw')?.textContent,
        target: t?.prompt || t?.target, mean: !!t?.lopts?.some(o => o.c && o.m), skill: t?.q?.skill };
    });
    const tap = a => E(a => document.querySelector('#b-panel [data-act=' + a + ']').click(), a);
    const pick = async ok => {
      await E(ok => {
        const t = MonsterGame._b().task, i = t.lopts.findIndex(o => !!o.c === ok);
        document.querySelectorAll('#b-panel [data-act=bLOpt]')[i].click();
      }, ok);
      return read();
    };
    // 选招后退回，再选一次。也验证上题迟到的播放失败不能改到下一题。
    let r = await read();
    check(/Listen.*meaning.*Sprouty/.test(r.msg), '08 不能评分的底栏提示听选，并用英文伙伴名', r);
    await E(() => { EchoTeach.E.say = () => new Promise(resolve => { window.late = resolve; }); });
    await tap('bMove');
    check(await E(() => [...document.querySelectorAll('#b-panel [data-act=bLOpt]')].every(b => b.disabled)), '05 录音还没响应，先别让人盲选');
    await tap('bBack');
    await E(() => { EchoTeach.E.say = async () => {}; });
    await tap('bMove'); await E(() => window.late(false)); r = await read();
    check(r.mean && !r.mic && !r.text && r.spk && /Listen/.test(r.head), '08 有声音才藏原文，过期回调不动这一题', r);
    await E(() => { EchoTeach.E.teach.sounds = () => false; });
    await tap('bBack'); await tap('bMove'); r = await read();
    check(r.mean && r.text && !r.spk && /Read/.test(r.head) && !/listen/i.test(r.msg), '05 没有录音的题直接看原文', r);
    await E(() => { EchoTeach.setMode({ mute: true, deaf: true }); EchoTeach.E.teach.sounds = () => true; });
    await tap('bBack'); r = await read();
    check(!/listen|say/i.test(r.msg), '08 跳过听和说时，底栏不要求听或说', r);
    await tap('bMove'); r = await read();
    check(!r.mic && !r.spk && r.text && /Read/.test(r.head), '05 两个开关同时打开，给阅读题', r);
    await E(() => { EchoTeach.setMode({ mute: true }); EchoTeach.E.aiDown = () => false; });
    await tap('bBack'); r = await read();
    check(/Listen|Choose a move/i.test(r.msg) && !/\bsay\b|speak/i.test(r.msg) && !await E(() => [...document.querySelectorAll('#b-panel .mv-do')].some(b => /say|speak|read aloud/i.test(b.textContent))), '08 在线并跳过说话，选招不预告开口', r);
    await tap('bMove');
    await E(() => { EchoTeach.setMode({}); });
    await tap('bBack'); r = await read();
    check(/Say.*Japanese.*Sprouty/.test(r.msg), '08 真的要开口才提示说日语', r);
    await tap('bMove'); r = await read();
    check(r.mic && !r.mean, '08 开口题保留话筒', r);
    await E(() => { EchoTeach.E.lvListen = () => true; });
    await tap('bBack'); r = await read();
    check(/Listen.*meaning/.test(r.msg), '08 按进度临时改成听选，底栏也改', r);
    await tap('bMove'); r = await read();
    check(r.mean && !r.mic && /Listen/.test(r.head), '08 选招后的题型跟预告一致', r);
    await E(() => {
      EchoTeach.E.lvListen = () => false;
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    });
    await tap('bBack'); await tap('bMove'); r = await read();
    check(r.mean && !r.mic, '08 断网又没有本机识别，立即给点选', r);
    await E(() => { EchoTeach.E.localSR = () => true; });
    await tap('bBack'); await tap('bMove'); r = await read();
    check(r.mic && !r.mean, '08 断网但能本机识别，保留开口', r);
    await E(() => {
      const E = EchoTeach.E;
      E.aiDown = () => true; E.say = async () => false;
    });
    await tap('bBack');
    await E(() => { MonsterGame._b().turns = 3; });
    await tap('bMove'); r = await read();
    check(r.mean && r.text && !r.spk && /Read/.test(r.head) && !/listen/i.test(r.msg), '05 博士练习，清单上有但播放失败，改成看字选意思', r);
    r = await pick(true);
    check(r.hint === 'Correct!' && r.skill === 'read', '05 阅读答对不给听力反馈，也不算听懂', r);
    await p.waitForFunction(() => MonsterGame._b()?.turn === 'task');
    r = await pick(false);
    check(!/hear|listen/i.test(r.hint), '05 阅读选错也不要求听', r);
    await E(() => { EchoTeach.E.say = async () => {}; });
    await p.waitForFunction(() => MonsterGame._b()?.turn === 'task');
    r = await pick(true);
    check(/heard/.test(r.hint) && r.skill === 'hear', '05 有声音的回合仍然说听对了', r);
    await E(() => {
      const E = EchoTeach.E;
      E.aiDown = () => false;
      E.recognize = async () => ({ alts: [MonsterGame._b().task.target] });
      MonsterGame.battle('wild', 0, { foes: [MonsterGame.newMon('bubbly', 30)] });
    });
    await p.waitForSelector('#b-panel [data-act=bMove]');
    await tap('bMove'); await tap('bMic'); r = await read();
    check(r.hint === 'Very clear!' && r.skill === 'say', '08 模拟识别正确才肯定发音', r);
    await E(() => { EchoTeach.E.say = async () => false; });
    await p.waitForSelector('#b-panel [data-act=bDef]');
    r = await read();
    check(!r.spk && r.text && /Read/.test(r.head), '05 缺音防守给原文和阅读提示', r);
    check(!errs.length, '没有页面错误', errs);
  } finally { await br.close(); s.close(); }
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
