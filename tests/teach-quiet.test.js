// 第一课跟读后切到不能说，练三下、出招、收服。识别和播放都用本机替身。
'use strict';
const L = require('../tools/look/lib'), WHO = require('./who-kit');
let fails = 0;
function ok(c, msg, got) {
  console.log((c ? '✓ ' : '✗ ') + msg, c ? '' : got);
  if (!c) fails++;
}
(async () => {
  const { s, base } = await L.serve();
  let b;
  try {
    b = await L.launch();
    const p = await b.newPage({ viewport: { width: 874, height: 402 } });
    p.setDefaultTimeout(12000);
    p.on('pageerror', e => ok(false, '页面错误', e.message));
    await p.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    const sv = L.SAVE('2d');
    sv.settings.ui = 'zh';
    sv.mon.box[0].moves = ['fire:0', 'fire:1', 'fire:2'];
    sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} };
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([save, who]) => {
      localStorage.setItem('echo-island-v1', JSON.stringify(save));
      localStorage.setItem('echo-who', who);
    }, [WHO.save(sv, 'adult'), WHO.box('adult')]);
    await p.goto(base + '/index.html?teach=1&look=new&live=1');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.plan && EchoTeach.E.teach && window.TeachLesson);
    const lesson = await p.evaluate(async () => {
      const T = EchoTeach, R = TeachLesson.T;
      R.fast(true); R.hear([{ loud: true }]);
      await T.open(T.plan.today(), { first: true });
      let said = false, swap = '', n;
      for (let i = 0; i < 300; i++) {
        await new Promise(r => setTimeout(r, 12));
        const st = R.state();
        if (!st.waiting) continue;
        if (st.kind === 'swap') { swap = document.getElementById('teach').innerText; break; }
        if (st.waiting === 'mic') {
          if (said) {
            n = T.E.weekNow().lines;
            R.tap('left');
            [...document.querySelectorAll('button')].find(b => b.textContent.includes('不能说') && b.offsetWidth).click();
            continue;
          }
          said = true;
        }
        R.tap('right!');
      }
      TeachLesson.stop();
      return { n, swap, mute: T.mode().mute, after: T.E.weekNow().lines };
    });
    ok(lesson.mute && /换一个词，拼出来/.test(lesson.swap) && !/再说/.test(lesson.swap), '15 静音换词的指令和拼词一致', lesson);
    ok(lesson.n === 1 && lesson.after === 1, '17 首句跟读算一次，后面点选不加', lesson);
    await p.evaluate(() => {
      const T = EchoTeach, E = T.E;
      T.course.lessons.slice(0, 2).forEach(l => {
        E.S.teach.done[l.id] = { a: 1, b: 1 };
        l.items.forEach(id => T.know.mark(id, { skill: 'say', rung: 1, ok: true, help: 0, where: 'lesson' }));
      });
      E.speakMode = () => 'sr'; E.aiDown = E.lvListen = () => false;
      E.say = async () => true;
      E.recognize = async () => ({ alts: [MonsterGame._b().task.target] });
      T.setMode({ mute: true });
      MonsterGame.battle('trainer', 0, { turns: 3, foes: [MonsterGame.newMon('nibbler', 3)], trainer: { name: 'Echo', own: true } });
    });
    const turn = name => p.waitForFunction(v => MonsterGame._b().turn === v, name);
    const click = act => p.evaluate(a => document.querySelector('#b-panel [data-act=' + a + ']').click(), act);
    const listen = () => p.evaluate(() => {
      const t = MonsterGame._b().task, opts = document.querySelectorAll('#b-panel [data-act=bLOpt]');
      return !!(t.listen && opts.length >= 2 && t.lopts.some(o => o.c) && !document.getElementById('b-mic') && !/AI|出了点问题/.test(document.getElementById('b-panel').innerText));
    });
    const answer = () => p.evaluate(() => {
      const t = MonsterGame._b().task;
      document.querySelectorAll('#b-panel [data-act=bLOpt]')[t.lopts.findIndex(o => o.c)].click();
    });
    const lines = () => p.evaluate(() => EchoTeach.E.weekNow().lines);
    for (let i = 1; i <= 3; i++) {
      await turn('task');
      const can = await listen();
      ok(can, '2 博士训练第 ' + i + ' 回合直接听选', await p.innerText('#b-panel'));
      if (!can) break;
      await answer();
      if (i === 3) await turn('done');
    }
    const wild = async hab => {
      await p.evaluate(h => {
        MonsterGame.stop();
        MonsterGame.battle('wild', 0, { hab: h });
      }, hab);
      await turn('me');
    };
    const weaken = () => p.evaluate(() => {
      const B = MonsterGame._b();
      B.foeHp = 1; B.foes[0].st = 'slp';
    });
    await wild('grass');
    await weaken();
    await click('bMove');
    ok(await listen(), '2 野外小招也能听选', await p.innerText('#b-panel'));
    await click('bBack');
    await click('bCatch');
    const quiet = await listen();
    ok(quiet, '2 收服不用开口，题头不误报识别故障', await p.innerText('#b-panel'));
    if (quiet) await answer();
    else await click('bMic');
    await turn('done');
    const result = async (hab, count) => {
      const r = await p.evaluate(h => [EchoI18n.t('w.md.hab.' + h).replace(/^[^\p{L}]+/u, ''), document.getElementById('b-panel').innerText], hab);
      ok(r[1].includes(r[0]) && r[1].includes(count + '/6'), '16 结算和地图同一栏 ' + r[0], r);
    };
    await result('grass', 1);
    ok(await lines() === lesson.after && await p.evaluate(() => !EchoGame.S.stats.spoken), '2 听选不算开口', await lines());
    await p.evaluate(() => EchoTeach.setMode({ mute: false }));
    // 听选还是开口在选招那一屏就定好，底栏、招式和答题用同一结果。
    await p.evaluate(() => { EchoTeach.E.lvListen = () => true; EchoTeach.E.teach.sounds = () => true; });
    await wild('water');
    const menu = await p.innerText('#b-panel');
    await weaken();
    await click('bMove');
    ok(await listen() && !menu.includes('说单词'), '14 随机出听选的小招不预告说单词', menu);
    await p.evaluate(() => { EchoTeach.E.lvListen = () => false; });
    await click('bBack');
    await p.evaluate(() => { document.querySelector('#b-panel [data-act=bMove][data-i="1"]').click(); });
    ok(await p.isVisible('#b-mic'), '2 改回能说后恢复话筒');
    await click('bMic');
    await turn('done');
    ok(await lines() === 2, '17 对战说句计入本周', await lines());
    await result('water', 0);
    await wild('grass');
    await weaken();
    await click('bMove'); await click('bBack'); await click('bCatch');
    ok(await p.isVisible('#b-mic'), '2 开口收服恢复话筒');
    await click('bMic'); await turn('done');
    await p.reload();
    await p.waitForSelector('.te-sh-me');
    const progress = await p.evaluate(() => {
      TeachLesson.first.has = async () => true;
      TeachHome.openMe();
      const box = document.querySelector('.te-sh-stat');
      return { n: EchoProgress.data().week.lines, chat: EchoGame.dayLog().voiceLines || 0, notes: box.querySelectorAll('small').length, text: box.innerText };
    });
    ok(progress.n === 3 && !progress.chat && progress.notes === 3 && /3\s*近 7 天开口次数/.test(progress.text), '17 重开后跟读、出招、收服都记，三项有说明，聊天任务不变', progress);
    const del = await p.textContent('[data-me="voice"]');
    ok(del.includes('删掉第一天的录音'), '17 首日录音的删除按钮仍写明用途', del);
  } finally { if (b) await b.close(); s.close(); }
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
