// 新教学的第一次打开（tools/teach/TEACH.md §2）：node tests/teach-start.test.js  （--only=zh,en 只跑几种界面语言）
// 1. 七种界面语言各走一遍：选语言 → 谁来学 → 会多少 → 目标 → 第一次开口。量第一次开口以前：
//    最多 5 次点击（话筒权限那个框算 1 次；成年人还要选样子，6 次）、45 秒、界面文字 63 个词（中文 105 个字；日文假名多，按 150 个字）
//    不算的：风筝上要学的话、纸牌上的意思、目标那段对话（都是课的内容），带头像的人名按钮
// 2. 写进存档的字段；走到一半关掉再打开接着走；第一句只听有没有声音、不叫识别
// 3. 学自己的语言先问一句、「没有我的语言」、会一点 → 先聊一段试试；以前的存档不清掉
// 系统弹的框也算（§2、§15 第 2 条）：第一次开口以前只弹 iPhone 的「话筒」那一个框（「语音识别」的框留到第一道要打分的题）。
//    这个框里我们写的说明（ios/App/Resources/<语言>.lproj/InfoPlist.strings）算进字数，看它、点「允许」的时间按每秒 3 个词（中文 6 个字）加 1 秒算进秒数；
//    七种语言的两条说明都要有，每条不超过 15 个词（按字数：中文 30 个字、日文假名多按 40 个字）
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg', glb: 'model/gltf-binary' };
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let fails = 0;
const check = (ok, what, extra) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + JSON.stringify(extra).slice(0, 700) : '')); if (!ok) fails++; return ok; };
// 界面语言、手机的语言、学哪门
const ROWS = [['zh', 'zh-CN', 'en'], ['en', 'en-US', 'es'], ['es', 'es-MX', 'en'], ['pt', 'pt-BR', 'en'], ['ja', 'ja-JP', 'en'], ['zh-Hant', 'zh-TW', 'ja'], ['id', 'id-ID', 'zh']];
// iPhone 弹框用哪一份说明：界面语言 → .lproj
const LPROJ = { zh: 'zh-Hans', en: 'en', es: 'es', pt: 'pt', ja: 'ja', 'zh-Hant': 'zh-Hant', id: 'id' };
const plistStrings = ui => { const o = {}; fs.readFileSync(path.join(ROOT, 'ios/App/Resources', LPROJ[ui] + '.lproj/InfoPlist.strings'), 'utf8').replace(/^"([A-Za-z]+)"\s*=\s*"((?:[^"\\]|\\.)*)";\s*$/gm, (m, k, v) => { o[k] = v; return m; }); return o; };

(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  const open = async (loc, o) => {
    o = o || {};
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: loc, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage();
    p.setDefaultTimeout(20000);
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    if (o.save) await p.addInitScript(s => { if (!localStorage.getItem('echo-island-v1')) localStorage.setItem('echo-island-v1', JSON.stringify(s)); }, o.save);
    await p.goto(base + '/index.html?teach=1');
    return { ctx, p, errs };
  };
  // 一屏的界面文字：风筝（要学的语言）、纸牌上的意思、目标那段对话（课的内容）不算，别的都算；一段一段地返回
  const uiText = p => p.evaluate(() => {
    const box = document.querySelector('#teach-start:not([hidden])') || document.querySelector('#teach'); if (!box) return '';
    const out = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const e = w.currentNode.parentElement; if (!e || !w.currentNode.data.trim() || e.closest('svg,style,script,[hidden],[aria-hidden=true]')) continue;
      const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || +c.opacity === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      if (e.closest('#teach') && e.closest('.te-kite,.te-tag,.te-strip,.te-lines,.te-chip.face-on')) continue;
      if (e.closest('#teach-start') && e.closest('.te-kite') && !e.closest('.te-kite-sub')) continue;
      out.push(w.currentNode.data.trim());
    }
    return out;
  });
  const han = ui => ui === 'zh' || ui === 'zh-Hant' || ui === 'ja';
  const most = ui => (ui === 'ja' ? 150 : han(ui) ? 105 : 63);   // 12-26：话筒说明写明了练习只在本机录、在本机放，多一两个词
  const size = (s, ui) => (han(ui) ? (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[A-Za-z0-9]+/gu) || []).length : s.split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length);
  // 家长那道关：把那道题算出来
  const yes = async p => { await p.waitForSelector('#who-sure'); await p.locator('#who-sure [data-w=yes]').click(); };   // 「你选的是……对吗？」
  const sum = async p => { await p.waitForSelector('#who-sum'); const m = /(\d+) × (\d+)/.exec(await p.locator('#who-sum').textContent()); for (const d of String(m[1] * m[2])) await p.locator('#who-pad [data-k="' + d + '"]').click(); await p.locator('#who-ok').click(); };
  const state = p => p.evaluate(() => { const T = window.TeachLesson && TeachLesson.T; return T && TeachLesson.busy ? T.state() : null; });
  // 一条弹框说明有多长：中文、日文按字（不算空格和标点），别的按词
  const dlgSize = (s, ui) => (han(ui) ? (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[A-Za-z0-9]+/gu) || []).length : s.split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length);
  const dlgMost = ui => (ui === 'ja' ? 40 : han(ui) ? 30 : 15);

  console.log('\n—— iPhone 的两个系统弹框：七种语言的说明 ——');
  for (const [ui] of ROWS) {
    const st = plistStrings(ui), two = [st.NSMicrophoneUsageDescription || '', st.NSSpeechRecognitionUsageDescription || ''], n = two.map(x => dlgSize(x, ui));
    check(two.every(Boolean) && n.every(k => k > 3 && k <= dlgMost(ui)), LPROJ[ui] + '：话筒 ' + n[0] + '、语音识别 ' + n[1] + (han(ui) ? ' 个字' : ' 个词') + '（每条最多 ' + dlgMost(ui) + '）', two);
  }

  try {
    for (const [ui, loc, course] of ROWS) {
      if (only.length && !only.includes(ui)) continue;
      console.log('\n—— ' + ui + ' 界面，学 ' + course + ' ——');
      const t = await open(loc), p = t.p, t0 = Date.now(); let taps = 0, words = 0; const seen = [];
      // 同一段字在下一屏还在（话筒下面的「跟着说」）只算一次
      const add = async () => { for (const s of await uiText(p)) if (!seen.includes(s)) { seen.push(s); words += size(s, ui); } };
      const tap = async sel => { await p.locator(sel).first().click(); taps++; };
      await p.waitForSelector('#teach-start .te-sh-k3'); await p.waitForTimeout(300);
      check(await p.evaluate(() => EchoTeach.ui) === ui, '界面语言跟着手机：' + ui, await p.evaluate(() => EchoTeach.ui));
      check(await p.evaluate(() => [...document.querySelectorAll('#teach-start [data-lang]')].map(b => b.dataset.lang)).then(a => a.length === 4 && new Set(a).size === 4), '四只风筝，四门语言');
      await add(); await tap('#teach-start [data-lang=' + course + ']');
      await p.waitForSelector('#teach-start [data-who=adult]');
      check(await p.evaluate(() => EchoTeach.lang) === course, '学的是 ' + course);
      await p.waitForTimeout(300); await add(); await tap('[data-who=adult]');
      await p.waitForSelector('#who-sure'); await p.waitForTimeout(200); 
      // 这一句不算进下面「界面文字」那个数（那是首次打开几页原来的限度），自己另有限度
      const sure = (await p.evaluate(() => document.querySelector('#who-sure').innerText)).trim(); check(size(sure, ui) <= (ui === 'ja' ? 28 : han(ui) ? 24 : 12), '「你选的是……对吗？」这一页很短', sure); await tap('#who-sure [data-w=yes]');   // 「你选的是……对吗？」（2026-12-25，四种人都问）
      const picked = await WHO.look(p, 0, add); if (picked) taps++;   // 成年人紧接着选样子（多点一下）
      await p.waitForSelector('[data-know=none]'); await p.waitForTimeout(300); await add();
      const sr = await p.evaluate(() => { window.__sr = 0; if (window.EchoTalk) { const f = EchoTalk.listenOnce; EchoTalk.listenOnce = function () { window.__sr++; return f.apply(this, arguments); }; } TeachLesson.T.hear((say, step) => String(say || 'x')); return true; });
      await tap('[data-know=none]');
      // 目标那段让它自己放完（不点「直接开始」），量到第一句的话筒亮起来
      let st = null; const kinds = [];
      for (let i = 0; i < 400; i++) {
        st = await state(p); if (st && kinds[kinds.length - 1] !== st.kind) kinds.push(st.kind);
        if (st) await add();
        if (st && st.kind === 'meet' && st.waiting === 'mic') break;
        await p.waitForTimeout(150);
      }
      const sec0 = (Date.now() - t0) / 1000;
      check(st && st.kind === 'meet' && st.waiting === 'mic', '目标放完自己到第一句，话筒等着', { st, kinds });
      const note = await p.evaluate(() => { const e = [...document.querySelectorAll('#teach .te-note')].filter(x => !x.hidden && x.offsetHeight).pop(); return e ? e.innerText.trim() : ''; });
      check(note && (han(ui) ? size(note, ui) <= 30 : size(note, ui) <= 15), '话筒上面先说一句「手机会问能不能用话筒」，不长：' + note, note);
      taps++; // 点话筒
      await p.evaluate(() => TeachLesson.T.tap('mic'));
      taps++; // 系统那个框点「允许」
      // 系统那个框：我们写的说明算进字数，看一遍、点「允许」的时间算进秒数
      const micDesc = plistStrings(ui).NSMicrophoneUsageDescription || '', dlgN = size(micDesc, ui), dlgSec = 1 + dlgN / (han(ui) ? 6 : 3);
      seen.push('[系统的框] ' + micDesc); words += dlgN;
      await p.waitForFunction(() => EchoTeach.T.counts.voice > 0, null, { timeout: 15000 }).catch(() => {});
      const c = await p.evaluate(() => Object.assign({ sr: window.__sr }, EchoTeach.T.counts));
      check(c.voice > 0, '第一次出声记上了', c);
      check(c.sr === 0, '第一句只听有没有声音，没有叫识别', c);
      check(taps <= (picked ? 7 : 6), '点了 ' + taps + ' 下（最多 6 下：比以前多一句「你选的是……对吗？」；成年人选样子再多一下）');
      check(words <= most(ui), '界面文字 ' + words + (han(ui) ? ' 个字' : ' 个词') + '（最多 ' + most(ui) + '）', seen);
      const sec = sec0 + dlgSec;
      check(sec <= 45, '到第一次开口 ' + sec.toFixed(1) + ' 秒（画面 ' + sec0.toFixed(1) + ' 秒 + 系统的框 ' + dlgSec.toFixed(1) + ' 秒；最多 45 秒）');
      const s = await p.evaluate(() => { const s = EchoTeach.S; return { who: s.teach.who, know: s.teach.know, step: s.teach.step, learner: s.settings.learner, track: s.settings.track, pw: s.place.who, seen: s.seenIntro, fam: s.settings.family, country: s.teach.own && s.teach.own.COUNTRY }; });
      check(s.who === 'adult' && s.know === 'none' && s.step === 'lesson1' && s.learner === 'open' && s.track === 'level' && s.pw === 'adult' && s.seen === true && s.fam && s.fam.who === 'open' && !s.fam.consent, '存档里该写的都写了，没有替他写同意', s);
      if (ui === 'es') check(s.country === 'country.mexico', '国家照手机猜：墨西哥', s);
      check(!t.errs.length, '没有报错', t.errs);
      await t.ctx.close();
    }

    if (!only.length || only.includes('more')) {
      console.log('\n—— 关掉再打开、别的走法 ——');
      let t = await open('en-US'), p = t.p;
      await p.waitForSelector('#teach-start .te-sh-k3'); await p.waitForTimeout(300);
      await p.locator('#teach-start [data-lang=en]').click();
      await p.waitForTimeout(500);
      check(await p.evaluate(() =>  !!document.querySelector('.te-cover') && !document.querySelector('[data-who=adult]')), '学自己的语言：先多问一句，不直接往下走');
      await t.ctx.close();

      t = await open('en-US'); p = t.p;
      await p.waitForSelector('#teach-start .te-sh-k3'); await p.waitForTimeout(300);
      await p.locator('[data-act=teUiNone]').click(); await p.waitForTimeout(500);
      const best = await p.evaluate(() => { const s = document.querySelector('.te-cover'); return s ? s.innerText : ''; });
      check(['中文', 'English', 'Español', 'Português', '日本語', '繁體中文', 'Bahasa Indonesia'].every(x => best.includes(x)), '「没有我的语言」：七种里挑一种看得最顺的', best);
      await t.ctx.close();

      t = await open('zh-CN'); p = t.p;
      await p.waitForSelector('#teach-start .te-sh-k3'); await p.waitForTimeout(300);
      await p.locator('#teach-start [data-lang=en]').click(); await p.waitForSelector('[data-who=small]'); await p.locator('[data-who=small]').click(); await yes(p);
      // 选了孩子：当场请家长设密码（只问一次，能先不设），设以前先算一道题（who-ui.js，不然孩子自己先设一个）；大人那几条路上没有这个框（上面点了 6 下就开口）
      await sum(p); await p.waitForSelector('#pin-pad');
      const ask = await p.evaluate(() => { const b = document.querySelector('#modal'), k = document.querySelector('#pin-pad [data-k="1"]'), r = k.getBoundingClientRect(); return { t: b.innerText, top: k.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }; });
      check(/请家长来设，不要告诉孩子/.test(ask.t) && /先不用/.test(ask.t) && !/取消/.test(ask.t) && ask.top, '选了孩子：请家长设密码，写着可以先不设，盖在最上面', ask);
      await p.locator('#modal [data-act=close]').click();
      await p.waitForSelector('[data-know=some]'); await p.waitForTimeout(200);
      await p.reload(); await p.waitForSelector('[data-know=some]');
      check(await p.evaluate(() => EchoTeach.S.teach.who === 'small' && EchoTeach.S.settings.learner === 'kid'), '走到一半关掉：再打开从「会多少」接着走，孩子照旧是孩子模式');
      await p.locator('[data-know=some]').click(); await p.waitForTimeout(700);
      const two = (await uiText(p)).join(' ');
      check(!/\d+ ?座岛/.test(two) && /刚开始学/.test(two) && await p.evaluate(() => document.querySelectorAll('#teach-start button').length >= 2), '会一点：照实说这里的课给刚开始学的人（不写几座岛，加了岛也不用改），给「先聊一段试试」和「从头学」', two);
      check(!t.errs.length, '没有报错', t.errs);
      await t.ctx.close();

      // 家长当场设好：接着往下走，以后孩子要改家长设置得先输它；自己换成「孩子」也问；七种语言的框都放得下
      t = await open('en-US'); p = t.p;
      await p.waitForSelector('#teach-start .te-sh-k3'); await p.waitForTimeout(300);
      await p.locator('#teach-start [data-lang=es]').click(); await p.waitForSelector('[data-who=kid]'); await p.locator('[data-who=kid]').click(); await yes(p);
      await sum(p); await p.waitForSelector('#pin-pad');
      const setUi = ui => p.evaluate(ui => new Promise(r => EchoI18n.load(ui, () => { EchoGame.S.settings.ui = ui; EchoI18n.set(ui); r(); })), ui), asks = new Set();
      await p.setViewportSize({ width: 375, height: 667 });   // 最小的 iPhone
      for (const ui of ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id']) {
        await setUi(ui);
        const f = await p.evaluate(async () => {
          EchoGame.pinInviteT(); await new Promise(r => setTimeout(r, 200));
          const m = /(\d+) × (\d+)/.exec(document.querySelector('#who-sum').textContent); for (const d of String(m[1] * m[2])) document.querySelector('#who-pad [data-k="' + d + '"]').click(); document.querySelector('#who-ok').click();
          await new Promise(r => setTimeout(r, 700));   // 等弹出来的动画停
          const s = document.querySelector('#sheet'), r = s.getBoundingClientRect(), b = s.querySelector('[data-act=close]').getBoundingClientRect(), z = s.querySelector('[data-k="0"]').getBoundingClientRect();
          return { t: s.innerText, why: s.querySelector('.pin-why').innerText, w: s.scrollWidth - s.clientWidth, top: r.top, h: innerHeight - b.bottom, k0: Math.round(b.top - z.bottom), over: s.scrollHeight - s.clientHeight };
        });
        asks.add(f.why);
        check(f.w <= 1 && f.top >= 0 && f.h >= 0 && f.k0 >= 0 && !/te\.|\{/.test(f.t), ui + '：请家长设密码的框放得下（最小的手机上「0」和「先不用」都在画面里）', f);
      }
      check(asks.size === 7, '七种语言各是各的字', [...asks]);
      await setUi('en');
      for (const k of '37423742') { await p.locator('#pin-pad [data-k="' + k + '"]').click(); await p.waitForTimeout(220); }
      await p.waitForSelector('[data-know=none]');
      check(await p.evaluate(() => EchoGame.S.settings.pin === '3742' && EchoGame.S.settings.learner === 'kid' && document.querySelector('#modal').hidden), '设好密码：存下来，接着问会多少');
      check(await p.evaluate(() => { EchoTeach.E.parentOk('x', () => { window.__in = 1; }); return !window.__in && !document.querySelector('#modal').hidden; }), '刚设完也不留空子：家长设置照样要密码');
      // 设置里：孩子那几句说的是公开版现在的规矩；大人换成「孩子」也先请家长设密码，关掉回到设置页
      await p.evaluate(() => { EchoGame.closeModal(); EchoGame.T.settings(); });
      const st = await p.evaluate(() => ({ txt: document.querySelector('#sheet').textContent, want: ['set.kid.d', 'set.gate.d', 'set.lim.d'].map(k => EchoI18n.t('te.' + k)) }));
      check(st.want.every(x => st.txt.includes(x)) && !/Daily review|6 sentences|Weekly report/.test(st.txt), '家长设置的说明：一节课开锁，冒险时间照样算，没有以前的规矩', st);
      await WHO.set(p, 'adult');
      await p.evaluate(() => { EchoGame.S.settings.pin = ''; EchoGame.pinInviteT(); EchoGame.T.settings(); });
      check(!await p.locator('#pin-pad').count(), '大人：不问');
      // 改成孩子：问一句对不对，再请家长设密码；关掉也已经改了。孩子没有 AI，不出「同意」那一页
      await p.locator('#set-learner [data-m=kid]').click(); await yes(p);
      await sum(p); check(!(await p.evaluate(() => [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.agree'))))), '改成孩子：没有「同意」那一页');
      await p.waitForSelector('#pin-pad'); await p.locator('#modal [data-act=close]').click(); await p.waitForSelector('#set-learner'); await p.waitForTimeout(300);
      check(await p.evaluate(() => !EchoWho.agreed() && EchoTeach.held()), '没有替孩子写同意');
      check(await p.evaluate(() => EchoGame.S.settings.learner === 'kid' && !EchoGame.S.settings.pin && document.querySelector('#set-learner .on').dataset.m === 'kid'), '设置里换成「孩子」：马上就换了');
      await p.evaluate(() => { EchoGame.closeModal(); });
      check(!t.errs.length, '没有报错', t.errs);
      await t.ctx.close();

      // 一直说到最后一座才调高聊天级别，中途停下照自己选的
      for (const both of [true, false]) {
        t = await open('zh-CN'); p = t.p;
        await p.waitForSelector('#teach-start .te-sh-k3'); await p.waitForTimeout(300);
        await p.locator('#teach-start [data-lang=en]').click(); await p.locator('[data-who=adult]').click(); await yes(p); await WHO.look(p); await p.locator('[data-know=lots]').click(); await p.waitForTimeout(500);
        await p.evaluate(both => {
          // 前两岛走完整的应用收尾，后续岛只测选择和等级，避开语音包下载。
          const open = EchoTeach.open, sum = job => ({ kind: job.kind, talk: { pass: job.unit === 0 || both, spoken: 10, n: 10 } });
          TeachLesson.open = (job, o) => setTimeout(() => o.onEnd(sum(job), 'home'), 30);
          EchoTeach.open = (job, o) => job.unit < 2 ? open(job, o) : setTimeout(() => o.done(sum(job)), 30);
        }, both);
        for (let i = 0; i < 2; i++) { await p.locator('#teach-start .te-go').first().click(); await p.waitForTimeout(900); }
        const v = await p.evaluate(() => ({ lv: EchoTeach.S.place.lv, chat: EchoPlace.chatLevel(), step: EchoTeach.S.teach.step, lessons: EchoGame.dayLog().les, txt: document.querySelector('#teach-start').innerText }));
        check(v.lv === 2 && v.chat === 2 && !v.lessons && v.step !== 'done' && v.txt.includes('再往上试一座') === both, both ? '两段都过了：还能继续试，级别不变' : '第二段没过：聊天还是他自己选的那一级', v);
        if (both) {
          const total = await p.evaluate(() => EchoTeach.course.units.length);
          for (let i = 2; i < total; i++) { await p.locator('#teach-start .te-go').first().click(); await p.waitForTimeout(300); }
          check(await p.evaluate(() => EchoTeach.S.place.lv === 2 && EchoPlace.chatLevel() === 3 && EchoTeach.S.teach.step === 'done'), '全部说过了：聊天从第 3 级开始，出题的级别不变');
          const adj = await p.evaluate(async () => { EchoPlace.sheet(); const hit = d => { document.querySelector('#sheet [data-act=plAdj][data-d="' + d + '"]').click(); return EchoPlace.chatLevel(); }; return [hit(-1), hit(1), hit(1)]; });
          check(adj.join() === '2,3,4', '设置里调低一级、再调高两级：跟着动', adj);
        }
        check(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
      }

      const save = { seenIntro: true, xp: 900, coins: 321, settings: { tts: 'online', mode: 'self', gfx: '2d', sfx: false, gate: false, cards: false, learner: 'open', ui: 'zh' }, player: { gender: 'girl', name: 'Coco' }, stars: { '0-1': 3 }, place: { lv: 2, who: 'adult' }, mon: { v: 2, box: [{ uid: 'u0', sp: 'emberpup', lv: 12, xp: 0 }], team: ['u0'], dex: {}, balls: 5, potions: 5, bag: {}, badges: {} } };
      t = await open('zh-CN', { save }); p = t.p;
      await p.waitForFunction(() => window.EchoTeach && EchoTeach.S && EchoTeach.S.teach && EchoTeach.S.teach.step && document.querySelector('#teach-start button'));
      const o = await p.evaluate(() => ({ t: EchoTeach.S.teach, coins: EchoTeach.S.coins, stars: EchoTeach.S.stars, box: EchoTeach.S.mon.box.length, lv: EchoTeach.S.place.lv, ask: !!document.querySelector('#teach-start [data-lang]') }));
      check(o.t.old === 1 && o.t.who === 'adult' && o.t.step === 'find' && o.t.own.name === 'Coco' && !o.ask, '以前玩过的：语言和谁在学不再问，名字抄过来', o);
      check(o.coins === 321 && o.box === 1 && o.lv === 2 && JSON.stringify(o.stars) === '{"0-1":3}', '以前的进度一样没少', o);
      check(!t.errs.length, '没有报错', t.errs);
      await t.ctx.close();
    }
  } finally { await br.close(); srv.close(); }
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错了：' + (e && e.stack || e)); process.exit(1); });
