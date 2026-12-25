// 回声岛 · 教怪兽背你（window.EchoRideLearn / Node 模块）。骑的规矩在 ride.js，画面在 ride3d.js，句子在 ride-say.js（tools/ride/say-src.json 打出来的）。
//
//   · 一枚徽章以后走到小镇北门：守卫雨果带着看门犬拦一下，给回声贝，当场教（scene）；
//   · 怎么教（lesson）：听见跑步的声音 → 听一句 → 话筒真的打开，跟着说 → 绿勾，停 1.3 秒 → 它跑三步，回头看 → 只有头一回再说一句「再来一次」，它趴下来；
//     第三次还没听清也算学会。「现在不方便说」：听一遍，点出意思，一样学会。没有识别的机器用「我说完了」，AI 用不了的时候改成点意思；
//   · 每天第一次骑先大声说一次（day）。可以「不说，直接骑」：这一次打开这张地图里不再问，下次再问；
//   · 对不对（heard）：先把名字去掉 → 手机爱听错的字换回来 → 和几种说法比 → 说出要紧的那个词也算。识别那边不告诉它答案；屏幕上「我听到」写的是换好的字；
//   · 别处的几样：长按「跑」换一只（who）、背包里的回声贝（pickSheet）、怪兽卡片上一行（cardHTML）、手册一行（dexHTML）、长大以后就背不动的先问一声（evoAsk）、设置一行（setHTML）、老存档的卡片（oldCard）。
//     骑着跑关着（ride.js 的 LIVE）、省电的 2D 画面里没有这回事，这些地方都不出来（shown）；只有设置那一行跟着「伙伴画大」走（bigOn）。
//
// 存档：学会了 mon.ride.run = { d: 大声说过几天, last: 最近哪天 }（头一句的绿勾那一下就存）；先不长大 mon.noEvo = 长大以后是谁；别的在 ride.js 的头上。
// 加载时不碰 DOM、不读存档；heard 这些在 Node 里能直接跑（tests/ride.test.js）。
(function (root) {
  'use strict';
  const NODE = typeof module !== 'undefined' && !!module.exports && typeof require === 'function';
  const SAY = root.EchoRideSay || (NODE ? require('./ride-say.js') : { lines: {}, alt: {} }), RD = () => root.EchoRide;
  const BEAT = 1300, TRIES = 3;   // 说对以后停多久再往下走（和对话、上课一样长）；第几次没听清就算学会

  // ================= 说得对不对（Node 里也能跑） =================
  const lat = l => l === 'en' || l === 'es', reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const hira = s => s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)), LG = () => root.EchoLang || (NODE ? require('./lang.js') : null);
  const syl = c => { const L = LG(), z = L && L.has && L.has('zh') ? L.get('zh') : null; return /\p{Script=Han}/u.test(c) && z && z.units ? (z.units(c) || []).join('').normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase() : c.toLowerCase(); };
  // 名字去掉再比：「看门犬」里有「犬」，「小飞飞」里有「飞」，只喊名字不能算。手机把名字拆成两个词、写成同音字也认得
  // head：只去掉开头那一个。名字自己就是要说的那个词（给它起名叫 Run）的时候用，不然「Run, let's run!」整句都被去掉了
  function dropName(l, text, name, head) {
    if (!name) return text;
    if (lat(l)) return text.replace(new RegExp((head ? '^([^\\p{L}]*)' : '(^|[^\\p{L}])') + Array.from(name.replace(/[^\p{L}\p{N}]/gu, '')).map(reEsc).join("[\\s'’-]*") + '(?=$|[^\\p{L}])', 'giu'), '$1 ').trim();
    const f = l === 'zh' ? syl : c => hira(c.normalize('NFKC')), A = Array.from(text), a = A.map(f), n = Array.from(name).map(f); if (!n.length) return text;
    for (let i = head ? Math.max(0, A.findIndex(c => /[\p{L}\p{N}]/u.test(c))) : 0; i + n.length <= a.length; i++) { if (n.every((c, k) => c === a[i + k])) { A.splice(i, n.length); a.splice(i, n.length); i--; } if (head) break; }
    return A.join('');
  }
  const swap = (l, text, list) => (list || []).reduce((t, [a, b]) => (lat(l) ? t.replace(new RegExp('(^|[^\\p{L}])' + reEsc(a) + '(?=$|[^\\p{L}])', 'giu'), (m, p) => p + b) : t.split(a).join(b)), text);
  const hasKey = (l, text, must) => { const p = ' ' + plain(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ', q = text.normalize('NFKC'); return must.some(m => (lat(l) ? p.includes(' ' + plain(m) + ' ') : q.includes(m.normalize('NFKC')))); };
  // l 学的语言；id run / again；alts 手机给的几种写法；names 画面上那只叫什么（几个都去掉）；best：打分模块没拿到时用 game.js 的 bestScore
  // → { ok, show 屏幕上「我听到」写的字 }
  function heard(l, id, alts, names, best) {
    const x = SAY.lines[id][l], list = [].concat(alts).filter(Boolean).map(String), M = root.TeachMatch || (NODE ? require('./teach/match.js') : null), nm = [].concat(names || []).filter((s, i, a) => s && a.indexOf(s) === i);
    for (const h of list) {
      const t = swap(l, nm.reduce((a, b) => dropName(l, a, b, hasKey(l, b, x.must)), h), x.hear); if (!t.trim()) continue; let good = hasKey(l, t, x.must);
      if (!good && M) { try { const r = M.judge([t], x.accepts, { lang: l, me: {} }); good = r.band === 'clear' || r.band === 'near'; } catch (e) { good = false; } }
      if (!good && !M && best) good = x.accepts.some(a => best(a.t, [t]).score >= 55);
      if (good) return { ok: true, show: swap(l, h, x.hear) };
    }
    return { ok: false, show: swap(l, list[0] || '', x.hear) };
  }
  // 今天骑之前要不要先说一句
  const needDay = (S, today, skipped) => !skipped && (RD().rec(S).said || {}).run !== today;
  // 大声说过几天：一天只加一次；手机时间往回调的不加
  function star(mon, today, add) { const o = mon.ride || (mon.ride = {}), r = o.run || (o.run = { d: 0 }); if (add && !(r.last >= today)) { r.d = (r.d | 0) + 1; r.last = today; } return r; }

  // ================= 字 =================
  const I18N = root.EchoI18n, tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  if (I18N) I18N.add({
    zh: {
      'w.rd.run.n': '大步跑', 'b.item.ride_run': '教怪兽背你，用多少次都行', 'w.rd.got': '拿到「{skill}」回声贝！', 'w.rd.strip': '举起贝壳，说一句话，它就学会了',
      'w.rd.pick.t': '教谁学「{skill}」？', 'w.rd.hop': '骑上去', 'w.rd.later': '等一会儿', 'w.rd.tap': '点爪印按钮，就能骑上去', 'w.rd.hold': '长按爪印按钮，可以换一只来背你', 'w.rd.who': '谁来背你？', 'w.rd.bike': '自行车', 'w.rd.lent': '借来的',
      'w.rd.teach': '教它', 'w.rd.hear.run': '听！跑步的声音！', 'w.rd.say1': '大声对 {name} 说：', 'w.rd.say2': '真棒！叫它再来一圈：', 'w.rd.heard': '{name} 听懂了！',
      'w.rd.ok': '学会了！{name} 能背你了！', 'w.rd.ok.baby': '学会了！到 {lv} 级长大，就能背你了', 'w.rd.ok.song': '学会了！听曲子长大后，就能背你了', 'w.rd.keep': '不会忘，对战招式也不变',
      'w.rd.quiet': '现在不方便说', 'w.rd.quiet.q': '听一听，是什么意思？', 'w.rd.day': '今天第一次骑，大声叫它：', 'w.rd.day.tap': '不说，直接骑',
      'w.rd.st.on': '会了', 'w.rd.st.can': '可以教', 'w.rd.st.baby': '长大后能背', 'w.rd.st.no': '背不了', 'w.rd.no.small': '{name} 个子小，背不动你', 'w.rd.no.stand': '{name} 总是站着，没地方坐', 'w.rd.no.touch': '{name} 的背不能坐', 'w.rd.these': '这两只可以：{a}、{b}',
      'w.rd.evo.now': '{name} 长大了，背得动你了！', 'w.rd.evo.lose': '长成 {form}，就不能背你了', 'w.rd.evo.go': '长大', 'w.rd.evo.stay': '先不长大', 'w.rd.evo.nowbtn': '现在长大',
      'w.rd.old.t': '怪兽能背你了！', 'w.rd.old.p': '你去过的地方，一处都没少', 'w.rd.old.knew': '{name} 早就会「{skill}」了',
      'w.rd.set': '伙伴画小一点', 'w.rd.set.d': '打开以后，跟在身边的大伙伴一直画小的',
    },
    en: {
      'w.rd.run.n': 'Land Ride', 'b.item.ride_run': 'Teaches monsters to carry you. It never runs out.', 'w.rd.got': 'You got the {skill} Echo Shell!', 'w.rd.strip': 'Hold up the shell. Say the words. Your monster learns!',
      'w.rd.pick.t': 'Who will learn {skill}?', 'w.rd.hop': 'Hop on', 'w.rd.later': 'Later', 'w.rd.tap': 'Tap the paw button to ride', 'w.rd.hold': 'Hold the paw button to choose who carries you', 'w.rd.who': 'Who will carry you?', 'w.rd.bike': 'Bike', 'w.rd.lent': 'Borrowed',
      'w.rd.teach': 'Teach', 'w.rd.hear.run': 'Listen! Running feet!', 'w.rd.say1': 'Say this out loud to {name}:', 'w.rd.say2': 'Great! Now ask for one more lap:', 'w.rd.heard': '{name} understands!',
      'w.rd.ok': '{name} did it! It can carry you now!', 'w.rd.ok.baby': 'It learned how! It can carry you once it grows up at Lv {lv}.', 'w.rd.ok.song': 'It learned how! It can carry you once a growth song helps it grow.', 'w.rd.keep': 'It never forgets. Battle moves stay the same.',
      'w.rd.quiet': 'I can\'t talk now', 'w.rd.quiet.q': 'Listen. What does it mean?', 'w.rd.day': 'First ride of the day! Say it out loud:', 'w.rd.day.tap': 'Just ride',
      'w.rd.st.on': 'Knows it', 'w.rd.st.can': 'Can learn', 'w.rd.st.baby': 'When it grows up', 'w.rd.st.no': 'Can\'t carry you', 'w.rd.no.small': '{name} is too small to carry you.', 'w.rd.no.stand': '{name} stands up straight. There\'s nowhere to sit.', 'w.rd.no.touch': '{name}\'s back is not safe to sit on.', 'w.rd.these': 'These two can: {a} and {b}',
      'w.rd.evo.now': '{name} is big now. It can carry you!', 'w.rd.evo.lose': 'If it grows into {form}, it can\'t carry you anymore.', 'w.rd.evo.go': 'Grow up', 'w.rd.evo.stay': 'Stay like this', 'w.rd.evo.nowbtn': 'Grow up now',
      'w.rd.old.t': 'Monsters can carry you now!', 'w.rd.old.p': 'Every place you\'ve visited is still open.', 'w.rd.old.knew': '{name} already knows {skill}!',
      'w.rd.set': 'Draw partners small', 'w.rd.set.d': 'When this is on, big partners walking with you always stay small.',
    },
  });
  const skill = () => tx('w.rd.run.n');

  // ================= 大地图上 =================
  let E = null, MG = null, H = null;   // game.js 的 api、monsters.js、world.js 的钩子（ride.js 的 init 传过来）
  const wait = ms => new Promise(r => setTimeout(r, ms)), S = () => E.S, W = () => S().world, course = () => (E.lang ? E.course : 'en'), ui = () => (I18N ? I18N.lang() : 'zh');
  // 这一档画面里有没有骑着跑这回事（2D、老画面没有：哪儿都不提）；已经有贝壳了
  const shown = () => !!(E && RD().live() && H.pic()), has = () => shown() && RD().owns(S());
  const rec = o => { W().ride = Object.assign({}, RD().rec(S()), o); };
  const byUid = u => (S().mon.box || []).find(x => x.uid === u), dogName = () => MG.nm({ sp: RD().lentId }), spec = mon => MG.species(String(mon ? mon.sp : RD().lentId).replace(/_shiny$|~.*$/, '')), pic = mon => (root.Cartoon ? root.Cartoon.monster(MG.spOf(mon)) : '');
  // 名字的两种写法：nameH 学的语言、带读音（起了名字的照写）；nameU 界面语言，写在意思里
  const nameH = mon => (mon && mon.nick || !E.lang || !E.termHTML ? E.esc(mon ? MG.nm(mon) : dogName()) : E.termHTML('monster', spec(mon).en)), nameU = mon => (mon && mon.nick) || (I18N && I18N.label(spec(mon))) || dogName();
  const isBaby = mon => RD().why(mon) === 'baby', teachable = mon => !!mon && !mon.egg && !RD().knows(mon) && (RD().canCarry(mon) || isBaby(mon));
  // 小的长到几级才背得动；路上有一步要听曲子的：0
  function growLv(sp) { const to = RD().grown(sp); let lv = 0, s = MG.species(String(sp).replace(/_shiny$|~.*$/, '')); for (let i = 0; i < 4 && s && s.id !== to; i++) { const e = (s.evo || []).find(q => q.to === to || (MG.species(q.to).evo || []).some(z => z.to === to)) || (s.evo || [])[0]; if (!e || !e.lv) return 0; lv = Math.max(lv, e.lv); s = MG.species(e.to); } return lv; }

  // ---------- 句子 ----------
  const fill = (s, n) => String(s).split('{mon}').join(n), TAIL = /[\s、。，．,.!！?？]+$/u, HAN = /[㐀-鿿々]/;
  // 要学的那句：en 画面上的字、sayT 交给手机念的（日语是假名）、html 一块一块、带读音
  function line(id, name, html) {
    const l = course(), x = SAY.lines[id][l], ruby = S().settings.ruby !== false, esc = E.esc, seg = x.seg || x.t.split(/\s+/);
    const one = (s, r) => { if (s.includes('{mon}')) return esc(s).split('{mon}').join(html || esc(name)); const t = (TAIL.exec(s) || [''])[0], b = s.slice(0, s.length - t.length); return ruby && r && r !== b && HAN.test(b) ? '<ruby>' + esc(b) + '<rt>' + esc(r) + '</rt></ruby>' + esc(t) : esc(s); };
    return { en: fill(x.t, name), sayT: l === 'ja' ? x.seg.map((s, i) => fill(x.r[i], name) + (TAIL.exec(s) || [''])[0]).join('') : fill(x.t, name), html: seg.map((s, i) => '<span class="w">' + one(s, x.r && x.r[i]) + '</span>').join(lat(l) ? ' ' : ''), ruby: ruby && !!x.r };
  }
  // 它在界面语言里的意思；界面就是学的那种语言：不用写（null）
  const mean = (id, name) => { const x = SAY.lines[id], m = (x.meanBy && x.meanBy[course()]) || x.mean; return fill(m[ui()] || m.en, name); };
  const gist = id => mean(id, '{mon}').replace(/\{mon\}[,，、]\s*/, '').replace(/\p{L}/u, c => c.toUpperCase());   // 选意思的时候不带名字：三个里只有一个有名字，不听也猜得到
  const meanOr = (id, name) => (ui() === course() || (ui() === 'zh-Hant' && course() === 'zh') ? null : mean(id, name));
  // 雨果说的一页（和 finds.js 的 linePage 一样：自己带着界面语言的意思，不查台词表）
  function page(id, extra) { const L = line(id, dogName(), nameH(null)); return Object.assign({ who: 'Guard Hugo', look: 'guard', g: 'm', en: L.en, sayT: L.sayT, enHTML: L.ruby ? L.html : null, gl: meanOr(id, nameU(null)), own: true, lang: true }, extra || {}); }

  // ---------- 打分模块：上课的那一版一开始就有，别的版用到了再拿（最多等 2 秒，拿不到就用 game.js 的） ----------
  let matchP = null;
  const loadMatch = () => { if (root.TeachMatch) return Promise.resolve(); if (!matchP) matchP = new Promise(res => { const e = document.createElement('script'); e.src = 'teach/match.js'; e.onload = e.onerror = res; document.head.appendChild(e); setTimeout(res, 2000); }); return matchP; };
  // 跑步的声音：八下「咚咚」，由远到近（跟着「音效」的开关）
  function feet(n) { if (!S().settings.sfx || !E.ac) return; try { const a = E.ac(), t0 = a.currentTime + .05; for (let i = 0; i < n; i++) { const o = a.createOscillator(), g = a.createGain(), t = t0 + i * .15 + (i % 2) * .045; o.type = 'triangle'; o.frequency.setValueAtTime(i % 2 ? 118 : 98, t); o.frequency.exponentialRampToValueAtTime(46, t + .1); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 + .16 * i / n, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .13); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .15); } } catch (e) { /* 没有声音照样教 */ } }

  // ---------- 一页「教」（对话框里的 custom 页） ----------
  // o.quiet：选过「现在不方便说」（或者三次都没有声音）：后面那句也直接点意思，旁边有个小话筒可以换回来
  // o：{ mon 教谁（null = 借来的那只）, name, day 今天那一句, first 头一回（多说两句、再来一圈）, end 最后问要不要骑, pal 它就跟在身边, plan 往哪跑（leapPlan）, on(怎么过的) 头一句过了的那一下 }
  // o.res：'go' 要骑 / 'later' 以后再说 / 'ok' 完了 / 'skip' 不说直接骑 / 'no' 还没学就走了
  function panel(o) {
    const html = '<div class="rd-p"><div class="rd-top"><span class="rd-pic" id="rd-pic">' + (o.mon ? pic(o.mon) : root.Cartoon ? root.Cartoon.monster(MG.species(RD().lentId)) : '') + '</span><b class="rd-h" id="rd-h" aria-live="polite"></b><span class="rd-ok" id="rd-ok" hidden>✓</span></div><div id="rd-b"></div></div>';
    return { who: o.day || !o.hugo ? o.name : 'Guard Hugo', look: o.hugo ? 'guard' : null, emo: '🐚', en: '', zh: '', kind: 'custom', html, own: true, lang: true, plain: true, mount: (el, done) => { run(el, o).then(r => { o.res = r || 'no'; if (el.isConnected) done(); }); } };
  }
  async function run(el, o) {
    // cur：正在教的还是不是这一次。离开大地图又马上回来，老的那次还在等，不能让它接着动镜头、动怪兽
    const q = s => el.querySelector(s), alive = () => el.isConnected && going && cur === o, NH = nameH(o.mon), head = (k, p) => { q('#rd-h').innerHTML = hx(k, Object.assign({ name: '\u0001' }, p)).split('\u0001').join(NH); }, body = q('#rd-b'), names = [o.name, MG.nm({ sp: o.mon ? o.mon.sp : RD().lentId })];
    if (!o.day) {
      head('w.rd.hear.run'); body.innerHTML = o.first ? '<p class="rd-s">' + hx('w.rd.strip') + '</p>' : ''; q('#rd-pic').classList.add('ear'); feet(8);
      await Promise.all([loadMatch(), wait(o.first ? 1500 : 1100)]); if (!alive()) return 'no'; q('#rd-pic').classList.remove('ear');
    } else loadMatch();
    const r = await ask('run', o.day ? 'w.rd.day' : 'w.rd.say1'); if (!alive() || r === 'skip' || r === 'no') return r || 'no';
    if (o.day) return 'ok';
    body.innerHTML = ''; await leap(q('#rd-pic'), o); if (!alive()) return 'ok';
    if (o.first) { await ask('again', 'w.rd.say2'); if (!alive()) return 'ok'; body.innerHTML = ''; await lap(q('#rd-pic'), o); if (!alive()) return 'ok'; RD().bow(!o.pal, 1); if (o.end || !o.mon) await wait(700); }
    if (!o.mon || !alive()) return 'ok';
    // 学会了
    const baby = isBaby(o.mon), lv = baby ? growLv(o.mon.sp) : 0; head(!baby ? 'w.rd.ok' : lv ? 'w.rd.ok.baby' : 'w.rd.ok.song', { lv }); q('#rd-ok').hidden = true; if (E.SFX) E.SFX.win();
    body.innerHTML = '<p class="rd-s">' + hx('w.rd.keep') + '</p><div class="row">' + (baby ? '<button class="btn sun" data-r="ok">' + hx('b.okay') + '</button>' : '<button class="btn sun" data-r="go">' + hx('w.rd.hop') + '</button><button class="btn ghost" data-r="later">' + hx('w.rd.later') + '</button>') + '</div>';
    return new Promise(res => { body.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => res(b.dataset.r); }); });

    // 问一句：'said' 说对了 / 'third' 第三次也没听清 / 'self' 自己说的 / 'tap' 点对了意思 / 'skip' / 'no'
    function ask(id, title) {
      const L = line(id, o.name, NH), l = course(), x = SAY.lines[id][l]; let tries = 0, voice = 0, over = false;
      return new Promise(res => {
        const end = r => { if (over) return; over = true; res(r); };
        const pass = async how => {   // 绿勾：这一下就记好，停一拍再往下走
          if (over || !alive()) return; over = true; E.stopListening(); { const h = q('#rd-hint'); if (h) h.textContent = ''; } body.querySelectorAll('button').forEach(b => { b.disabled = true; }); body.querySelectorAll('.w').forEach(w => w.classList.add('ok'));
          head('w.rd.heard'); q('#rd-ok').hidden = false; q('#rd-pic').classList.add('nod'); if (E.SFX) E.SFX.ok(3);
          if (how === 'said' || how === 'self') { S().stats.spoken++; E.qProg('spoken', 1); } if (id === 'run') o.on(how); else rec({ again: 1 }); E.save(); if (id === 'run' && !o.day) show(o);   // 镜头先退远，等它跑
          await wait(BEAT); if (alive()) { q('#rd-ok').hidden = true; q('#rd-pic').classList.remove('nod'); } res(how);
        };
        const say = () => E.say(L.sayT, undefined, undefined, true), foot = '<div class="rd-f">' + (o.day ? '<button class="link" data-r="skip">' + hx('w.rd.day.tap') + '</button>' : '<button class="link" data-r="quiet">🤫 ' + hx('w.rd.quiet') + '</button>' + (o.hugo || id === 'again' ? '' : '<button class="link" data-r="no">' + hx('w.rd.later') + '</button>')) + '</div>';
        const wire = m => body.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { if (!over) m[b.dataset.r](b); }; });
        const txt = '<div class="rd-l"><button class="spk mini" data-r="hear" aria-label="' + hx('w.dlg.hear') + '">' + E.SPK + '</button><div class="say-text" id="rd-say" lang="' + l + '">' + L.html + '</div></div>';
        const leave = r => { E.stopListening(); end(r); };
        // 说
        function speak() {
          const self = E.speakMode() !== 'sr'; if (!self && E.aiDown && E.aiDown()) { quiet(); return; }
          const m = meanOr(id, nameU(o.mon)); head(title);
          body.innerHTML = txt + (m ? '<div class="say-zh">' + E.esc(m) + '</div>' : '') + (self ? '<div class="mic-hint" id="rd-hint">' + hx('w.self.hint') + '</div><button class="btn leaf" data-r="self">' + hx('w.self.done') + '</button>'
            : '<div class="heard" id="rd-heard"></div><button class="mic" id="rd-mic" data-r="mic" aria-label="' + hx('w.mic.aria') + '">' + E.MIC + '</button><div class="mic-hint" id="rd-hint">' + hx('w.mic.tap') + '</div>') + foot;
          wire({ hear: say, self: () => pass('self'), mic, quiet: () => { o.quiet = true; quiet(); }, no: () => leave('no'), skip: () => leave('skip') }); say();
        }
        async function mic() {
          if (E.RT.listening) { E.stopListening(); return; } const b = q('#rd-mic'), hint = t => { const h = q('#rd-hint'); if (h) h.textContent = t; }; b.classList.add('on'); b.innerHTML = E.STOP; hint(tx('w.listening'));
          // 交过去的两种说法只用来在本机上早点停，不发给识别（game.js 的 recognize）
          const r = await E.recognize(t => { const h = q('#rd-heard'); if (h && !over) h.textContent = swap(l, String(t || ''), x.hear); }, id === 'run' ? [x.say, L.en] : [x.say]); if (over || !alive() || !b.isConnected) return;
          b.classList.remove('on'); b.innerHTML = E.MIC;
          if (r.err && E.FATAL.includes(r.err)) { E.RT.srBroken = true; if (r.err === 'not-allowed' || r.err === 'audio-capture') E.RT.noRec = true; E.toast(tx('w.sr.broken')); if (E.speakMode() === 'sr') quiet(); else speak(); return; }
          const none = !(r.alts && r.alts.length);
          if (none && r.fail && r.fail !== 'unheard') { const why = E.failHint ? E.failHint(r) : ''; if (E.aiDown && E.aiDown()) { if (why) E.toast(why); quiet(); } else hint(why || tx('w.sr.unheard')); return; }   // 没网、话筒没开：不是他说得不好
          const v = none ? { ok: false, show: '' } : heard(l, id, r.alts, names, E.bestScore); if (v.show) q('#rd-heard').textContent = tx('w.heard', { t: v.show });
          if (!none) voice++; if (v.ok) { pass('said'); return; }
          if (++tries >= TRIES) { if (voice) pass('third'); else { o.quiet = true; quiet(); } return; }   // 说了三次没听清：算学会。三次都没有声音：可能是说不出口，换成听一遍点意思，不说「听懂了」
          hint(tx('w.sr.unheard'));
        }
        // 不方便说：念一遍，点出意思。写着的那句一直在（听不到声音的时候也做得出来）
        function quiet() {
          E.stopListening(); head('w.rd.quiet.q'); const alt = SAY.alt, PIC = { run: '🏃', again: '🔁' }, id2 = id === 'run' ? 'again' : 'run', back = E.speakMode() === 'sr' && !(E.aiDown && E.aiDown()), opts = [{ t: gist(id), p: PIC[id], c: true }, { t: gist(id2), p: PIC[id2] }, { t: alt[ui()] || alt.en, p: '☀️' }].map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
          body.innerHTML = (back ? txt.replace(/<\/div>$/, '<button class="spk mini rd-m" data-r="talk" aria-label="' + hx('w.mic.aria') + '">' + E.MIC + '</button></div>') : txt) + '<div class="opts list rd-o">' + opts.map((v, i) => '<button class="opt" data-r="opt" data-i="' + i + '"><span class="o-e" aria-hidden="true">' + v.p + '</span><span class="o-t">' + E.esc(v.t) + '</span></button>').join('') + '</div>' + (o.day ? foot : '');
          wire({ hear: say, talk: () => { o.quiet = false; tries = voice = 0; speak(); }, skip: () => leave('skip'), opt: b => { if (opts[+b.dataset.i].c) { b.classList.add('right'); pass('tap'); } else { b.classList.add('dim'); b.disabled = true; say(); } } }); say();
        }
        if (o.quiet) quiet(); else speak();
      });
    }
  }

  // ---------- 站哪、往哪跑：都要在画面里看得见（竖着拿手机，画面只有四五格宽） ----------
  // 一样东西写成 [x, y, 半边多宽]。lat2 在画面上偏右几格，dep 往镜头这边几格；鼻子伸多远、半边多宽照 ride-data.js
  const nose = mon => { const r = RD().row(mon ? mon.sp : RD().lentId); return r ? r.seat.nose : .5; }, half = mon => { const r = RD().row(mon ? mon.sp : RD().lentId); return r ? r.h * .5 : .45; };
  const far = mon => Math.max(half(mon), nose(mon) * .9);   // 横过来看有多长：拍进画面的时候照这个算，不然尾巴在画面外面
  const lat2 = (x, y) => { const a = H.cam(); return x * Math.cos(a) - y * Math.sin(a); }, dep = (x, y) => { const a = H.cam(); return x * Math.sin(a) + y * Math.cos(a); };
  const okAt = (x, y) => H.cell(Math.round(x - .3), Math.round(y)) && H.cell(Math.round(x + .3), Math.round(y)) && H.cell(Math.round(x), Math.round(y - .3)) && H.cell(Math.round(x), Math.round(y + .3));
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * u - px, ay + dy * u - py); };
  // 在 at 四周 lo–hi 格里挑一个地方：能站、不和谁挤在一起、不挡住谁也不被谁挡住、大家挨得越紧越好（镜头不用退太远）；少往镜头这边来，不然回头看主角的时候只看得到它的背。run：从 at 直着跑过去，路上都要能走
  function find(at, lo, hi, all, r, n, run) {
    const me = H.at(); let best = null, bs = -1e9;
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const x = (run ? at[0] : Math.round(at[0])) + i / 2, y = (run ? at[1] : Math.round(at[1])) + j / 2, d = Math.hypot(x - at[0], y - at[1]); if (d < lo || d > hi || !okAt(x, y)) continue;
      if (run) { let ok = true; for (let k = .25; k < 1 && ok; k += .125) ok = H.cell(Math.round(at[0] + (x - at[0]) * k), Math.round(at[1] + (y - at[1]) * k)); if (!ok) continue; }
      const m = Math.hypot(me.x - x, me.y - y) || 1, nx = x + (me.x - x) / m * n, ny = y + (me.y - y) / m * n; let a = 1e9, b = -1e9, p = 0;
      for (const q of all) {
        if (segD(q[0], q[1], x, y, nx, ny) < .5 || (run && segD(q[0], q[1], at[0], at[1], x, y) < .7)) { p = 1e9; break; }
        const s = Math.min(Math.abs(lat2(q[0] - x, q[1] - y)), run ? 9 : Math.abs(lat2(q[0] - nx, q[1] - ny)) + .25), f = Math.abs(dep(q[0] - x, q[1] - y)), w = ((dep(x - q[0], y - q[1]) > .3 ? r * 1.6 : r) + q[2]) * .95; if (s < w && f < 4) p += (w - s) * (run ? 6 : 2.5); a = Math.min(a, lat2(q[0], q[1]) - q[2]); b = Math.max(b, lat2(q[0], q[1]) + q[2]);
      }
      if (p >= 1e9) continue; const c = lat2(x, y), sc = -(Math.max(b, c + r) - Math.min(a, c - r)) - p - Math.max(0, dep(x - me.x, y - me.y) - (run ? 0 : 1)) * (run ? 1.2 : .6) + (run ? Math.min(d, 2.4) * .5 : -d * .1); if (sc > bs) { bs = sc; best = { x, y }; }
    }
    return best;
  }
  // 跑到哪：它站的地方、别的人都在 o.cast 里
  function plan(o) {
    if (o.plan !== undefined || !(o.pal || o.dog)) return; const at = H.at(), p = o.pal ? H.pa() : o.dog, r = half(o.pal ? o.mon : null); if (!o.cast) o.cast = [[at.x, at.y, .45]]; o.home = { x: p.x, y: p.y };
    o.plan = find([p.x, p.y], 1.75, 3.2, o.cast, r, .3, true) || find([p.x, p.y], 1.2, 2, o.cast, r, .3, true); o.r = far(o.pal ? o.mon : null);
  }
  // 人、它、它要跑到的地方都拍进来
  function show(o) { plan(o); if (o.home) RD().frame(o.cast.concat([[o.home.x, o.home.y, o.r]], o.pal && o.dog ? [[o.dog.x, o.dog.y, far(null)]] : [], o.plan ? [[o.plan.x, o.plan.y, o.r + .25]] : [])); }
  function send(o, t, v) { if (!t) return; if (o.pal) H.pal({ x: t.x, y: t.y, v, look: true }); else if (o.dog) RD().guestTo(t.x, t.y); }
  const hop = el => { if (el) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); } feet(5); };
  // 它跑三步（两格多），回头看你，停一会儿，再回来：跟在身边的那只、雨果的狗在地图上真的跑；别的只有画像跳一跳
  async function leap(el, o) { show(o); hop(el); send(o, o.plan, 5.2); await wait(1700); if (el.isConnected && cur === o) send(o, o.home, 4); }
  // 「再来一次」：真的又跑一圈
  async function lap(el, o) { hop(el); send(o, o.plan, 6); await wait(700); if (el.isConnected && cur === o) { send(o, o.home, 6); await wait(700); } }

  // ---------- 教一只 / 今天那一句 ----------
  let going = false, cur = null, skipMap = false; const said = {};   // 正在教；这次打开这张地图里不再问；这次打开游戏里问过它要不要学了
  const learned = (mon, how) => { const t = E.dayStr(); if (mon) star(mon, t, how === 'said' || how === 'self' || how === 'third'); rec({ said: Object.assign({}, RD().rec(S()).said, { run: t }) }); };
  // 教 mon（借来的 null）→ 完了以后 res：见 panel
  function lesson(mon, more) {
    const L = MG.lead(), o = Object.assign({ mon, name: mon ? MG.nm(mon) : dogName(), first: !RD().rec(S()).again, end: true, pal: !!(mon && L && L.uid === mon.uid), on: how => learned(mon, how) }, more || {}); return (cur = o);
  }
  const free = o => { cur = null; H.pal(null); RD().frame(null); RD().bow(false, 0); RD().bow(true, 0); going = false; if (o && o.res === 'go') { if (o.mon) RD().choose(o.mon.uid); RD().go(); } };
  function teach(mon) { if (!has() || !RD().usable() || !H.idle() || going) return false; going = true; const o = lesson(mon); H.talk([panel(o)], () => { if (cur === o) free(o); }); return true; }
  // 按了「跑」：该教的先教、今天那句先说。返回 true = 这一下归这里管，完了会自己骑上去（ride.js 的 start）
  function gate() {
    if (going) return true; const s = S(), L = MG.lead(), r = RD().rec(s), fav = (r.fav || {}).run;
    if (L && fav == null && RD().canCarry(L) && !RD().knows(L) && !said[L.uid]) { said[L.uid] = 1; going = true; const o = lesson(L); H.talk([panel(o)], () => { if (cur !== o) return; free(o); if (o.res === 'no') RD().go(); }); return true; }
    const c = RD().pick(s); if (!c || !needDay(s, E.dayStr(), skipMap)) return false;
    going = true; const o = lesson(c.mon, { day: true, first: false, on: how => learned(c.mon, how) }); H.talk([panel(o)], () => { if (cur !== o) return; if (o.res === 'skip') skipMap = true; free(o); if (o.res !== 'no') RD().go(); }); return true;
  }

  // ---------- 守卫雨果（story.js 的 step / talk） ----------
  // 老版本里一枚徽章以后他就不在门口了：临时请回来；新教学里他让到了路边，就用那一个
  const due = () => !!(E && !going && RD().usable() && !RD().owns(S()) && RD().badges(S()) >= RD().NEED && MG.lead());
  function story(kind, C, n) {
    if (kind === 'talk' && n && n.id === 'rd-hugo') return () => C.talk([page('h4')]);   // 教完了还没换地图：他还站在那
    if (!due() || C.map.id !== 't0') return null; const p = C.pl, hugo = C.npc(q => q.id === '2'), here = hugo && E.teach ? hugo : null;
    if (kind === 'talk') return n && n === hugo ? () => scene(C, n) : null;
    return p.y <= 5 && p.x >= 12 && p.x <= 17 ? () => scene(C, here) : null;
  }
  async function scene(C, n) {
    going = true; const me0 = (cur = {}); let o = me0, ride = false; const p = C.pl, spot = l => l.find(([x, y]) => H.cell(x, y) && !(n && n.x === x && n.y === y));
    try {
      if (!n) { const at = spot([[13, 3], [16, 3], [13, 4], [16, 4], [12, 3]]) || [13, 3]; n = C.spawn({ id: 'rd-hugo', role: 'story', name: 'Guard Hugo', look: 'guard', g: 'm', x: at[0], y: at[1], face: 'down' }); }
      let hx0 = n.x; if (n.x < 12 && C.tile(12, n.y)) for (let i = 0; i < 3 && H.cell(hx0 + 1, n.y); i++) hx0++;   // 他会走过来几步
      // 狗站在他旁边、身边那只站在主角旁边：都不挡人、不被人挡住，镜头退到大家都看得见
      const L = MG.lead(), mon = teachable(L) ? L : null, at = H.at(), cast = [[at.x, at.y, .45], [hx0, n.y, .45]], q = find([hx0, n.y], 1, 2.6, cast, half(null), nose(null)) || { x: hx0 + (hx0 >= p.x ? 1 : -1), y: n.y }, dog = { x: q.x, y: q.y }; RD().guest(RD().lentId, dog.x, dog.y, Math.atan2(at.x - dog.x, at.y - dog.y));
      const lr = half(L), h = H.pal({ x: at.x, y: at.y }) && find([at.x, at.y], Math.max(.9, nose(L) + .25), nose(L) + 1.6, cast.concat([[dog.x, dog.y, half(null)]]), lr, nose(L)); H.pal(h ? { x: h.x, y: h.y, v: 3.4, look: true } : null);
      RD().frame(cast.concat([[dog.x, dog.y, far(null)]], h ? [[h.x, h.y, far(L)]] : [])); await C.alert(n); while (n.x < hx0) await C.walk(n, 'right', 1);
      C.faceEach(n);
      await C.talk([page('h1'), page('h2', { onShow: () => { if (!(MG.itemCount('ride_run') > 0)) MG.addItem('ride_run', 1); rec({}); E.save(); E.jingle('item', E.SFX.win); E.toast('🐚 ' + tx('w.rd.got', { skill: skill() }), 'gold'); } })]);
      if (cur !== o) return; o = lesson(mon, { first: true, hugo: true, dog, cast: mon ? cast.concat([[dog.x, dog.y, half(null)]]) : cast }); await C.talk([panel(o)]); if (cur !== o) return; H.pal(null); RD().bow(false, 0); ride = o.res === 'go';
      // 自己的还背不动：先骑他的狗
      if (!mon || isBaby(mon)) { RD().bow(true, 1); await C.talk([page(mon ? 'h3' : 'h4', { kind: 'choice', opts: [{ html: '<span class="rd-nw">' + hx('w.rd.hop') + '</span>', cls: 'sun' }, { html: '<span class="rd-nw">' + hx('w.rd.later') + '</span>' }], pick: i => { ride = i === 0; return []; } })]); if (cur !== o) return; RD().bow(true, 0); }
      rec({ tip: 1 }); E.save(); if (ride) await room(C, n, dog, !!(o.mon && o.res === 'go'));
    } finally { if (cur === o || cur === me0) { cur = null; going = false; H.pal(null); RD().frame(null); } }
    if (ride) RD().go(); else E.toast(tx('w.rd.tap'));
  }
  // 要骑上去了：雨果让开一步，主角转向空的那边（先挑背对他的），上去的时候不和人、和狗挤在一起。mine 骑自己的：狗留在他身边
  async function room(C, n, dog, mine) {
    const at = H.at(), D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }, away = n.x >= at.x ? 'right' : 'left', bx = n.x + D[away][0]; if (Math.abs(n.x - at.x) < 2.2 && Math.abs(n.y - at.y) < 1 && H.cell(bx, n.y) && !(mine && Math.hypot(dog.x - bx, dog.y - n.y) < .9)) await C.walk(n, away, 1); C.faceEach(n);
    let best = '', bs = -9; for (const k in D) { const [dx, dy] = D[k]; let f = 0; while (f < 3 && H.cell(Math.round(at.x) + dx * (f + 1), Math.round(at.y) + dy * (f + 1)) && Math.hypot(at.x + dx * (f + 1) - n.x, at.y + dy * (f + 1) - n.y) > 1 && !(mine && Math.hypot(at.x + dx * (f + 1) - dog.x, at.y + dy * (f + 1) - dog.y) < 1.2)) f++; const s = f - (dx * (n.x - at.x) + dy * (n.y - at.y) > .1 ? 1.5 : 0) - (k === 'down' ? .5 : 0); if (s > bs) { bs = s; best = k; } }
    if (best) C.facePlayer(best); await wait(160);
  }

  // ---------- 老存档（每次打开看一次；ride.js 每帧叫） ----------
  // 已经有徽章、可是没走过雨果这一段的：有几枚徽章就有几枚徽章的本领——直接给贝壳，自己养的都算学会了，讲一张卡片。一枚都没有的记一下「见过了」，以后照常遇见雨果
  let seen = null, calm = 0, lost = 0;
  function tick(now) {
    // 教到一半离开了大地图（回主页、切走被系统关掉画面）：那段对话没有了，收拾干净，下次重新来
    if (going && H.idleFor()) { if (!lost) lost = now; if (now - lost > 800) { lost = 0; free(); RD().guest(null); } } else lost = 0;
    if (W() !== seen) {
      seen = W(); const s = S(), r = seen.ride, n = RD().badges(s), mine = !!(s.mon.bag && s.mon.bag.ride_run > 0);
      if (!mine && !r && n >= RD().NEED) { MG.addItem('ride_run', 1); (s.mon.box || []).forEach(m => { if (RD().canCarry(m) && !RD().knows(m)) m.ride = Object.assign({}, m.ride, { run: { d: 0 } }); }); rec({ old: 1, lent: { run: 1 } }); E.save(); }
      else if (!r) { rec({}); E.save(); }
    }
    // 这一版里玩到第二枚徽章、一直没去北门：贝壳给他，怪兽还是要一只一只教（按「跑」就教）；爪印跳一跳，让他看见
    if (S().mon.bag && !(S().mon.bag.ride_run > 0) && RD().badges(S()) > RD().NEED) { MG.addItem('ride_run', 1); rec({ tip: 1 }); E.save(); }
    if (RD().rec(S()).old === 1 && RD().usable() && H.idleFor()) { if (!calm) calm = now; if (now - calm > 1200) { calm = 0; oldCard(); } } else calm = 0;
  }
  function oldCard() {
    rec({ old: 2, tip: 1 }); E.save(); const c = RD().pick(S()), nm = c && c.mon ? MG.nm(c.mon) : dogName();
    E.openModal('<div class="big rd-big">' + (c && c.mon ? pic(c.mon) : root.Cartoon ? root.Cartoon.monster(MG.species(RD().lentId)) : '🐚') + '</div><h2>' + hx('w.rd.old.t') + '</h2><p><b>' + (c && c.mon ? hx('w.rd.old.knew', { name: nm, skill: skill() }) : E.esc(RD().comeText(nm))) + '</b></p><p>' + hx('w.rd.old.p') + '</p><p class="tip">🐾 ' + hx('w.rd.tap') + '</p>' +
      '<div class="row"><button class="btn sun" data-act="rdGo" data-u="">' + hx('w.rd.hop') + '</button><button class="btn ghost" data-act="close">' + hx('w.rd.later') + '</button></div>');
  }

  // ---------- 换一只来背（长按「跑」）、教谁 ----------
  const mrow = (mon, name, small, btn) => '<div class="mrow rd-r"><span class="mrow-svg">' + (mon ? pic(mon) : root.Cartoon ? root.Cartoon.monster(MG.species(RD().lentId)) : '') + '</span><div class="mrow-i"><b>' + E.esc(name) + '</b><small>' + small + '</small></div><div class="mrow-b">' + btn + '</div></div>';
  const mine = () => { const s = S(), t = s.mon.team || [], all = (s.mon.box || []).filter(m => !m.egg); return all.filter(m => t.includes(m.uid)).sort((a, b) => t.indexOf(a.uid) - t.indexOf(b.uid)).concat(all.filter(m => !t.includes(m.uid)).sort((a, b) => b.lv - a.lv)); };
  const btn = (act, u, k, cls) => '<button class="btn small ' + (cls || '') + '" data-act="' + act + '" data-u="' + u + '">' + hx(k) + '</button>';
  function who() {
    if (!has() || !RD().usable() || going || RD().on() || !H.idle()) return false; const s = S(), c = RD().pick(s), now = c ? (c.lent ? 'lent' : c.mon.uid) : '';
    const rows = mine().filter(m => RD().canCarry(m)).slice(0, 40).map(m => mrow(m, MG.nm(m), 'Lv ' + m.lv + ' · ' + hx(RD().knows(m) ? 'w.rd.st.on' : 'w.rd.st.can'), RD().knows(m) ? btn('rdGo', m.uid, 'w.rd.hop', m.uid === now ? 'sun' : 'ghost') : btn('rdTeach', m.uid, 'w.rd.teach', 'leaf')));
    rows.push(mrow(null, dogName(), hx('w.rd.lent'), btn('rdGo', 'lent', 'w.rd.hop', now === 'lent' ? 'sun' : 'ghost')));
    if (MG.itemCount('bike') > 0) rows.push('<div class="mrow rd-r"><span class="mrow-svg rd-bike">🚲</span><div class="mrow-i"><b>' + hx('w.rd.bike') + '</b></div><div class="mrow-b">' + btn('rdBike', '', 'w.rd.hop', 'ghost') + '</div></div>');
    E.openModal('<h2>' + hx('w.rd.who') + '</h2>' + rows.join('') + '<button class="btn ghost wide" data-act="close">' + hx('b.close') + '</button>'); return true;
  }
  const pupils = () => mine().filter(teachable).slice(0, 40);
  function pickSheet() {
    E.openModal('<h2>' + hx('w.rd.pick.t', { skill: skill() }) + '</h2><p>' + hx('w.rd.strip') + '</p>' + pupils().map(m => mrow(m, MG.nm(m), 'Lv ' + m.lv + (isBaby(m) ? ' · ' + hx('w.rd.st.baby') : ''), btn('rdTeach', m.uid, 'w.rd.teach', 'leaf'))).join('') + '<button class="btn ghost wide" data-act="mBag">' + hx('b.bag.back') + '</button>');
  }

  // ---------- 背包、怪兽卡片、手册、长大、设置 ----------
  // 背包里那一格的按钮；false = 这一格不出来（2D 画面里没有这回事）
  const bagBtn = () => (!shown() ? false : '<button class="btn small" data-act="rdPick" data-u=""' + (RD().usable() && pupils().length ? '' : ' disabled') + '>' + hx('w.rd.teach') + '</button>');
  // 卡片上一行：会了 / 可以教 / 长大后能背；背不了的说一句为什么，再说两只可以的。不知道为什么的不写
  function cardHTML(mon) {
    if (!E || !mon || mon.egg) return ''; const late = mon.noEvo && MG.evoReady && MG.evoReady(mon) ? '<button class="btn small ghost" data-act="mEvoNow" data-u="' + mon.uid + '">' + hx('w.rd.evo.nowbtn') + '</button>' : ''; if (!has()) return late ? '<div class="rd-c">' + late + '</div>' : '';
    const y = RD().why(mon), box = (st, more) => '<div class="rd-c"><b>🐾 ' + hx('w.rd.run.n') + '</b><span class="lvchip">' + hx(st) + '</span>' + late + (more || '') + '</div>', t = !RD().knows(mon) && RD().usable() ? btn('rdTeach', mon.uid, 'w.rd.teach', 'leaf') : '';
    if (!y) return box(RD().knows(mon) ? 'w.rd.st.on' : 'w.rd.st.can', t); if (y === 'baby') return box('w.rd.st.baby', t);
    const id = String(mon.sp).replace(/_shiny$|~.*$/, ''), k = ['small', 'stand', 'touch'].find(z => (' ' + (RD().no[z] || '') + ' ').includes(' ' + id + ' ')); if (!k) return late ? '<div class="rd-c">' + late + '</div>' : ''; const two = these();
    return box('w.rd.st.no', '<p class="tip">' + hx('w.rd.no.' + k, { name: MG.nm(mon) }) + (two ? '<br>' + hx('w.rd.these', two) : '') + '</p>');
  }
  // 可以的两只：先挑自己有的，再挑见过的，最后是雨果的狗和草丛里抓得到的云朵羊
  function these() { const out = [], put = id => { if (!out.includes(id) && RD().row(id) && MG.species(id)) out.push(id); }; mine().forEach(m => RD().canCarry(m) && put(String(m.sp).replace(/_shiny$|~.*$/, ''))); [RD().lentId].concat(Object.keys(S().mon.dex || {}), ['cloudsheep', 'mossbear']).forEach(put); return out.length > 1 ? { a: MG.nm({ sp: out[0] }), b: MG.nm({ sp: out[1] }) } : null; }
  const dexHTML = id => { if (!has()) return ''; const y = RD().why({ sp: id }); return y === 'no' ? '' : '<p class="tip rd-d">🐾 ' + hx('w.rd.run.n') + (y ? ' · ' + hx('w.rd.st.baby') : '') + '</p>'; };
  // 现在背得动、长大了反而背不动的：先问一声。go 长大，stay 先不（mon.noEvo 记着，以后不再问，卡片上有「现在长大」）。返回 false = 不用问
  let evo = null;
  function evoAsk(mon, to, go, stay) {
    if (!has() || !RD().canCarry(mon) || RD().row(to)) return false; evo = { go, stay };
    E.openModal('<div class="big rd-big">' + pic(mon) + '</div><h2 class="rd-evo">' + hx('w.rd.evo.lose', { form: MG.nm({ sp: to }) }) + '</h2><div class="row"><button class="btn sun" data-act="rdEvo" data-k="stay">' + hx('w.rd.evo.stay') + '</button><button class="btn ghost" data-act="rdEvo" data-k="go">' + hx('w.rd.evo.go') + '</button></div>', { locked: true }); return true;
  }
  // 长大了、早就学过的：背得动了
  const grew = mon => { if (has() && RD().able(mon)) E.toast(tx('w.rd.evo.now', { name: MG.nm(mon) }), 'gold'); };
  // 「回声技能」那一页上的一行：和别的技能放在一起（2D 画面里不提）
  const skillHTML = () => (!has() ? '' : '<div class="ach"><span class="ae">🐾</span><div style="flex:1"><b>' + hx('w.rd.run.n') + '</b><small>' + hx('b.item.ride_run') + '</small></div>' + bagBtn() + '</div>');
  // 按钮怎么用（ride.js 下来以后叫）：点一下骑 / 长按换一只
  const btnTip = tap => E.toast(tx(tap ? 'w.rd.tap' : 'w.rd.hold'));
  const setHTML = () => { if (!E || !RD().bigOn() || !H.pic()) return ''; const on = S().settings.rideSmall === true; return '<div class="set" id="set-ridesmall"><label>' + hx('w.rd.set') + '</label><div class="seg">' + [[1, 'g.set.on'], [0, 'g.set.off']].map(([v, k]) => '<button class="' + (on === !!v ? 'on' : '') + '" data-act="rdSmall" data-v="' + v + '">' + hx(k) + '</button>').join('') + '</div><small>' + hx('w.rd.set.d') + '</small></div>'; };

  const actions = {
    rdGo: t => { const u = t.dataset.u; E.closeModal(); if (u) RD().choose(u); RD().ask('on'); },
    rdTeach: t => { const m = byUid(t.dataset.u); E.closeModal(); if (m) teach(m); },
    rdPick: () => pickSheet(), rdBike: () => { E.closeModal(); if (root.EchoWorld) MG.useBike(); },
    rdEvo: t => { const e = evo; evo = null; E.closeModal(); if (e) e[t.dataset.k](); },
    rdSmall: t => { if (t.dataset.v === '1') S().settings.rideSmall = true; else delete S().settings.rideSmall; E.save(); E.SFX.tap(); t.closest('.seg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === t)); },
  };
  function init(api, mg, hooks) { E = api; MG = mg; H = hooks; return actions; }
  const API = { BEAT, TRIES, heard, dropName, swap, needDay, star, init, tick, gate, story, teach, who, bagBtn, cardHTML, dexHTML, evoAsk, grew, setHTML, skillHTML, btnTip, plan: () => (cur ? { home: cur.home, to: cur.plan, dog: cur.dog, r: cur.r } : null), onMap: () => { skipMap = false; }, going: () => going, growLv: sp => growLv(sp), line: (id, n) => line(id, n), mean: (id, n) => mean(id, n) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoRideLearn = API;
})(typeof window !== 'undefined' ? window : globalThis);
