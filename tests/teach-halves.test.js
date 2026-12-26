// 上下半节都上完：第一次开贝壳，第二次只聊刚学的。node tests/teach-halves.test.js
'use strict';
const L = require('../tools/look/lib'), WHO = require('./who-kit');
const Course = require('../teach/course'), Steps = require('../teach/steps');
const langs = ['en', 'es', 'ja', 'zh'];
let fails = 0;
const check = (ok, why, data) => { if (!ok) fails++; console.log((ok ? '✓ ' : '✗ ') + why + (ok ? '' : ' ' + JSON.stringify(data).slice(0, 400))); };

// 遍历四门课的收尾按钮。上半节没去，下半节仍能补。去过只保留博士的短对话。
async function buttons(C, l, used) {
  const noop = () => {}, dune = { appendChild: noop, insertBefore: noop }, btn = o => ({ click: o.onTap });
  const x = {
    C, job: {}, mode: {}, know: { data: () => ({ done: { [l.id]: used ? { a: 1, b: 2, u: 1 } : { a: 1, b: 2 } } }) },
    screen: () => ({ dune, sky: dune }), kiteData: () => ({}), lookOf: () => ({}), K: { view: () => ({}), title: noop, stack: noop, go: btn, row: noop, plain: btn },
    st: { place: noop, player: noop, monster: noop }, monId: noop, playerLook: noop, placeOf: noop, lessonWho: noop,
    mean: { can: noop }, micOff: noop, t: k => k, whoName: noop, syncDune: noop, view: noop, waiting: noop, setTap: h => h.go(),
  };
  return (await Steps.end(x, { sum: { kind: 'lesson', lesson: l.id, part: 'b', new: ['x'] } })).go;
}

async function checkCourse(lang) {
  require('../teach/data/' + lang);
  const C = Course.get(lang), bad = [];
  for (const l of C.lessons) {
    if (!l.use) continue;
    if (await buttons(C, l, false) !== 'use' || (await buttons(C, l, true) === 'use') !== (l.id === '0.1')) bad.push(l.id);
  }
  check(!bad.length, '6 ' + lang + ' 全部 ' + C.lessons.length + ' 节去过不重复，没去过可以补', bad);
}

async function opening(br, base, lang) {
  const p = await br.newPage({ viewport: { width: 375, height: 667 } });
  await p.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
  const sv = L.SAVE('low', {});
  sv.settings.ui = lang === 'zh' ? 'en' : 'zh';
  sv.mon.box = []; sv.mon.team = []; sv.mon.dex = {}; sv.world.flags = {};
  sv.teach = { v: 1, step: 'done', own: { name: 'Leo' }, done: {} };
  WHO.save(sv, 'kid');
  await p.addInitScript(([sv, lang, who]) => {
    localStorage.setItem('echo-who', who); localStorage.setItem('echo-course', lang);
    localStorage.setItem('echo-island-v1' + (lang === 'en' ? '' : '@' + lang), JSON.stringify(sv));
  }, [sv, lang, WHO.box('kid')]);
  await p.goto(base + '/index.html?edition=sales&teach=1&live=1&look=new', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.EchoTeach && EchoTeach.course && EchoTeach.plan && window.TeachErrand && window.TeachLesson && document.querySelector('#teach-home')?.offsetHeight);
  const result = await p.evaluate(async () => {
    const T = EchoTeach, C = T.course, K = T.know, S = T.S.teach, l = C.lesson('0.1'), L = TeachLesson.T;
    const wait = n => new Promise(r => setTimeout(r, n));
    window.__echoLive = true; L.fast(true); TeachErrand.T.fast = true; TeachErrand.T.force = 'lesson';
    T.setMode({ mute: true });
    const mark = id => K.mark(id, { skill: 'read', ok: true, rung: 2, where: 'lesson' });
    S.done[l.id] = { a: K.day() }; S.did = K.day(); l.items.slice(0, 3).forEach(mark);
    const targets = [], open = T.open, world = C.lang === 'en', drills = [];
    if (world) {
      // 走大地图的剧情分支，移动、镜头和战斗用替身，实际切到训练就记下回合数。
      const yes = () => true, noop = () => {}, pos = { x: 10, y: 18, path: [], face: 'down' };
      const SC = { LOOKS: {}, flag: yes, npc: () => null, spawn: n => n, remove: noop, faceEach: noop, portrait: noop, battle: async (_, o) => { drills.push(o.turns); return 'win'; } };
      Object.assign(EchoWorld.teach, { on: yes, busy: () => false, scene: play => play(SC), ready: () => '3d', calm: noop, spot: () => pos, go: noop, player: () => pos, screen: () => null, hud: noop, pal: null });
      TeachErrand.T.force = 'world';
      document.querySelector('#world').hidden = false;
    }
    T.open = (job, o) => { if (job.kind === 'use') return open(job, o); targets.push(job.lesson + job.part); return Promise.resolve(true); };
    async function visit() {
      const shells = [], wants = [];
      T.errand(l.id);
      for (let i = 0; i < 250; i++) {
        await wait(35);
        const st = L.state(), el = document.querySelector(world ? '#teach-errand' : '#teach');
        if (!el) continue;
        const tags = [...el.querySelectorAll('.te-er-cover .te-tag')];
        if (tags.length) {
          if (tags.length === 3) shells.push({ labels: tags.map(b => b.getAttribute('aria-label')), titles: tags.map(b => b.textContent.trim()), old: el.querySelector('.te-in').textContent.trim() });
          tags[tags.length - 1].click(); continue;
        }
        if (!st.waiting) continue;
        if (st.kind === 'end') {
          const copy = el.cloneNode(true), hook = S.hook || '', preview = el.querySelector('.te-tag small')?.textContent;
          copy.querySelectorAll('.rb i,.rm').forEach(e => e.remove());
          const text = copy.textContent.replace(/\s/g, '');
          const before = targets.length;
          L.tap('opt:1');
          for (let n = 0; n < 100 && targets.length === before; n++) await wait(35);
          return { shells, wants, text, hook, preview, sp: S.err[l.id].sp };
        }
        if (st.kind === 'talk') {
          const choice = el.querySelector('.te-in .te-tag');
          if (choice && !wants.includes(choice.textContent)) wants.push(choice.textContent);
        }
        L.tap('right!');
      }
      throw new Error(JSON.stringify([L.state(), TeachErrand.T.log, document.querySelector('#teach').innerText]).slice(0, 600));
    }
    const a = await visit();
    S.done[l.id].b = K.day(); l.items.slice(3).forEach(mark);
    const b = await visit(), next = Object.values(C.get(l.use).nodes).find(n => n.openq).openq.t;
    return { a, b, next, targets, drills, lesson: C.get(l.items[3]).t, praise: T.t('br.win', { who: T.name('echo') }), reply: ['fix.again', 'meet.reply'].map(w => T.mean.want(w)), count: T.S.mon.box.length };
  });
  const { a, b, next, targets, lesson, praise, reply, count } = result, sh = a.shells[0];
  if (lang === 'en') check(result.drills.join() === '3', '6 世界里只在第一次练三回合', result.drills);
  check(!b.shells.length && b.sp === a.sp && count === 1 && b.wants.length === 2 && reply.every(w => b.wants.some(t => t.includes(w))) && b.text.includes(praise.replace(/\s/g, '')), '6 ' + lang + ' 博士只练下半节两句，鼓励一次，伙伴不变', { b, praise, reply });
  check(a.text.includes(lesson.replace(/\s/g, '')) && !a.text.includes(next.replace(/\s/g, '')) && !a.hook && a.preview === (lang === 'zh' ? 'Continue the second half' : '继续下半节') && a.text.split(a.preview.replace(/\s/g, '')).length === 3 && b.text.includes(next.replace(/\s/g, '')) && targets.join() === '0.1b,0.2a', '12 ' + lang + ' 预告和点击目标先下半节，再下一节', { a: a.text, hook: a.hook, b: b.text, targets });
  check(sh && !sh.old && sh.titles.every((s, i) => s && sh.labels[i].includes(s)) && new Set(sh.titles).size === 3, '13 ' + lang + ' 选贝壳时清掉旧指令，三个名字看得见也读得出', sh || a);
  await p.close();
}

(async () => {
  for (const lang of langs) await checkCourse(lang);
  const br = await L.launch({ gpu: true }), { s, base } = await L.serve();
  try { for (const lang of langs) await opening(br, base, lang); }
  finally { await br.close(); s.close(); }
  if (fails) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
