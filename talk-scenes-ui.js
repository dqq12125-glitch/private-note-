// AI 生活情景的几页：首页的卡片、列表、开始以前那一页、聊完那一页（方案 §4.5、§5.4、§7.4）。情景本身在 talk-scenes.js，聊天在 talk.js。
// 13 岁以上、公开版、英语和中文课才有。孩子：card() 给 null，open() 给 false，什么都不记。
//
// EchoScenes.card()        首页的卡片（一段 HTML，放在 .te 里面）；没有可以出的给 null，首页改出今天的话题
// EchoScenes.today()       今天出哪一件（编号）或者 null。同一天不变：刚学完的课对得上的 → 他说的用处 → 没做过的 → 做过、上次离现在最久的
// EchoScenes.open(编号?)   没给编号 = 列表；给了 = 开始以前那一页。开不了给 false
// EchoScenes.entry()       「随便聊」那一页最上面的入口（talk.js 的 homeHTML）；学西语、日语的是一句「先有英语和中文的」
// EchoScenes.close()、.back() → bool（返回键，talk.js 的 endIfOpen 先问它）、.isOpen()
// EchoScenes.keep(x)       聊完了：记下来（talk.js 的 settle）
// EchoScenes.endHTML(x)、.endBtns(x)   聊完那一页（talk.js 的 showEval、evalBtns）
//
// 存档：S.talk.scenes[编号] = { n: 次数, t: 上次, ok: [1,1,0], said: '他自己说的那句' }（me-progress.js 照这个写「办成过的事」）
//       S.talk.sit = { w: 是谁的, why: 最想用在哪儿, day: { d, id, l }, last: { 编号: 上次那几个数 }, box: { 换了人以后别人的那一份 } }
// 能不能开一律问 EchoTalk.sceneOk（年龄、哪门课、界面语言、服务器关没关）。服务器只能关，不能多出来。
(function (root) {
  'use strict';
  // ---------- 字（键 | 简中 | English | Español | Português | 日本語 | 繁體中文 | Bahasa Indonesia）----------
  // 和 who-texts.js 一样七种都写齐、不进 tools/i18n 的译文表。简中、英文是定稿；另外五种还没有母语的人看过
  const L = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];
  const R = [
    ['sit.card', '今天办一件事：{t}', 'Get one thing done today: {t}', 'Resuelve una cosa hoy: {t}', 'Resolva uma coisa hoje: {t}', 'きょうの用事：{t}', '今天辦一件事：{t}', 'Satu urusan hari ini: {t}'],
    ['sit.h', '去办一件事', 'Get something done', 'Resuelve algo', 'Resolva alguma coisa', '用事をすませよう', '去辦一件事', 'Bereskan satu urusan'],
    ['sit.min', '约 {m} 分钟 · 今天还剩 {n} 分钟', 'About {m} min · {n} min left today', 'Unos {m} min · te quedan {n} min hoy', 'Cerca de {m} min · restam {n} min hoje', '約{m}分・きょうはあと{n}分', '約 {m} 分鐘 · 今天還剩 {n} 分鐘', 'Sekitar {m} menit · sisa {n} menit hari ini'],
    ['sit.about', '约 {m} 分钟', 'About {m} min', 'Unos {m} min', 'Cerca de {m} min', '約{m}分', '約 {m} 分鐘', 'Sekitar {m} menit'],
    ['sit.short', '约 {m} 分钟，今天只剩 {n} 分钟，可能说不完。', 'About {m} min. You have {n} min left today, so you may not finish.', 'Unos {m} min. Hoy te quedan {n} min, así que quizá no termines.', 'Cerca de {m} min. Hoje restam {n} min, então talvez não dê para terminar.', '約{m}分です。きょうはあと{n}分なので、最後まで話せないかもしれません。', '約 {m} 分鐘，今天只剩 {n} 分鐘，可能說不完。', 'Sekitar {m} menit. Hari ini tinggal {n} menit, jadi mungkin tidak selesai.'],
    ['sit.short0', '约 {m} 分钟，今天剩不到 1 分钟，可能说不完。', 'About {m} min. You have less than a minute left today, so you may not finish.', 'Unos {m} min. Hoy te queda menos de un minuto, así que quizá no termines.', 'Cerca de {m} min. Hoje resta menos de um minuto, então talvez não dê para terminar.', '約{m}分です。きょうはあと1分もないので、最後まで話せないかもしれません。', '約 {m} 分鐘，今天剩不到 1 分鐘，可能說不完。', 'Sekitar {m} menit. Hari ini tinggal kurang dari satu menit, jadi mungkin tidak selesai.'],
    ['sit.free', '约 {m} 分钟。免费的一天只有 {n} 分钟，可能说不完。', 'About {m} min. The free plan has {n} min a day, so you may not finish.', 'Unos {m} min. El plan gratis tiene {n} min al día, así que quizá no termines.', 'Cerca de {m} min. O plano grátis tem {n} min por dia, então talvez não dê para terminar.', '約{m}分です。無料では1日{n}分なので、最後まで話せないかもしれません。', '約 {m} 分鐘。免費的一天只有 {n} 分鐘，可能說不完。', 'Sekitar {m} menit. Paket gratis hanya {n} menit sehari, jadi mungkin tidak selesai.'],
    ['sit.out', '今天的聊天时间用完了。这件事留着，明天再来。', 'Today\'s chat time is used up. This one will be here tomorrow.', 'Se acabó el tiempo de chat de hoy. Esto te espera mañana.', 'O tempo de conversa de hoje acabou. Isto espera por você amanhã.', 'きょうの会話時間を使い切りました。この用事は、またあした。', '今天的聊天時間用完了。這件事留著，明天再來。', 'Waktu ngobrol hari ini sudah habis. Urusan ini menunggumu besok.'],
    ['sit.out.y', '今天的聊天时间用完了。别的都能接着玩。', 'That\'s all the chat time for today. Everything else is still open.', 'Se acabó el tiempo de chat de hoy. Todo lo demás sigue disponible.', 'O tempo de chat de hoje acabou. Todo o resto continua disponível.', '今日のチャット時間はおわりです。ほかはまだあそべます。', '今天的聊天時間用完了。別的都能接著玩。', 'Waktu obrolan hari ini sudah habis. Yang lain masih bisa dimainkan.'],
    ['sit.other', '换一件', 'Pick another', 'Elegir otra', 'Escolher outra', 'ほかの用事', '換一件', 'Pilih yang lain'],
    ['sit.now', '现在就能做', 'Ready now', 'Ya puedes hacerlas', 'Você já consegue', 'いまできます', '現在就能做', 'Sudah bisa sekarang'],
    ['sit.later', '再学几课会更顺', 'Easier after a few more lessons', 'Más fácil después de unas lecciones más', 'Mais fácil depois de mais algumas lições', 'もう少しレッスンを進めると楽です', '再學幾課會更順', 'Lebih mudah setelah beberapa pelajaran lagi'],
    ['sit.after', '学完「{t}」会更顺', 'Easier after "{t}"', 'Más fácil después de “{t}”', 'Mais fácil depois de “{t}”', '「{t}」のあとだと楽です', '學完「{t}」會更順', 'Lebih mudah setelah “{t}”'],
    ['sit.did', '办成过', 'Done before', 'Ya la hiciste', 'Você já fez', 'できました', '辦成過', 'Pernah berhasil'],
    ['sit.lv.1', '刚开始', 'Just starting', 'Para empezar', 'Para começar', 'はじめたばかり', '剛開始', 'Baru mulai'],
    ['sit.lv.2', '能说几句', 'A few sentences', 'Unas pocas frases', 'Algumas frases', '少し話せる', '能說幾句', 'Beberapa kalimat'],
    ['sit.lv.3', '能连着说', 'Longer answers', 'Respuestas más largas', 'Respostas mais longas', '続けて話せる', '能連著說', 'Jawaban lebih panjang'],
    ['sit.lv.4', '难一点', 'Harder', 'Más difícil', 'Mais difícil', '少し難しい', '難一點', 'Lebih sulit'],
    ['sit.why', '最想先用在哪儿？', 'Where do you want to use it first?', '¿Dónde quieres usarlo primero?', 'Onde você quer usar primeiro?', 'まずどこで使いたいですか？', '最想先用在哪兒？', 'Mau dipakai di mana dulu?'],
    ['sit.why.trip', '旅行', 'Travel', 'Viajes', 'Viagem', '旅行', '旅行', 'Perjalanan'],
    ['sit.why.work', '工作', 'Work', 'Trabajo', 'Trabalho', '仕事', '工作', 'Pekerjaan'],
    ['sit.why.live', '在外面过日子', 'Living abroad', 'Vivir en otro país', 'Morar fora', '海外での生活', '在外面過日子', 'Hidup di luar negeri'],
    ['sit.why.social', '和人来往', 'Meeting people', 'Conocer gente', 'Conhecer pessoas', '人づきあい', '和人來往', 'Bergaul'],
    ['sit.why.all', '先都看看', 'Show me all', 'Ver todo', 'Ver tudo', '全部見てみる', '先都看看', 'Lihat semua'],
    ['sit.who', '和 {name} 说话', 'With {name}', 'Con {name}', 'Com {name}', '{name}と話します', '和 {name} 說話', 'Dengan {name}'],
    ['sit.goals', '要办的三件事', 'Three things to do', 'Tres cosas por hacer', 'Três coisas para fazer', 'やることは三つ', '要辦的三件事', 'Tiga hal yang perlu dilakukan'],
    ['sit.mind', '留意：{t}', 'Keep in mind: {t}', 'Ten en cuenta: {t}', 'Fique de olho: {t}', '覚えておくこと：{t}', '留意：{t}', 'Ingat: {t}'],
    ['sit.use', '用得上的话，点一下听', 'Useful phrases. Tap to listen', 'Frases útiles. Toca para escuchar', 'Frases úteis. Toque para ouvir', '使えることば。タップで聞けます', '用得上的話，點一下聽', 'Kalimat yang berguna. Ketuk untuk mendengar'],
    ['sit.go', '开始', 'Start', 'Empezar', 'Começar', 'はじめる', '開始', 'Mulai'],
    ['sit.ok', '三件都办成了', 'You got all three done', 'Lograste las tres cosas', 'Você conseguiu as três coisas', '三つともできました', '三件都辦成了', 'Ketiganya berhasil'],
    ['sit.part', '办成了 {a} 件，还差：{t}', 'You got {a} done. Still to do: {t}', 'Lograste {a}. Falta: {t}', 'Você conseguiu {a}. Falta: {t}', '{a}つできました。あとは：{t}', '辦成了 {a} 件，還差：{t}', '{a} berhasil. Masih kurang: {t}'],
    ['sit.start', '开了个头。下次先说这一件：{t}', 'You made a start. Try this one first next time: {t}', 'Ya empezaste. La próxima vez, prueba primero esto: {t}', 'Você já começou. Da próxima vez, tente isto primeiro: {t}', '一歩進みました。次はまずこれを：{t}', '開了個頭。下次先說這一件：{t}', 'Kamu sudah mulai. Lain kali, coba ini dulu: {t}'],
    ['sit.few', '这次开口说了 {n} 句，说满 3 句才算数。打字的不算。', 'Sentences you said out loud: {n}. It takes 3 to count. Typing does not count.', 'Frases que dijiste en voz alta: {n}. Hacen falta 3 para que cuente. Lo escrito no cuenta.', 'Frases que você disse em voz alta: {n}. São necessárias 3 para contar. O que foi digitado não conta.', '声に出した文は{n}つでした。3つ話すと記録されます。入力した文は数えません。', '這次開口說了 {n} 句，說滿 3 句才算數。打字的不算。', 'Kalimat yang kamu ucapkan: {n}. Perlu 3 supaya dihitung. Yang diketik tidak dihitung.'],
    ['sit.said', '你是这样说的：', 'What you said:', 'Lo que dijiste:', 'O que você disse:', 'あなたのことば：', '你是這樣說的：', 'Yang kamu ucapkan:'],
    ['sit.next', '下次试一试这句：', 'Try this next time:', 'Prueba esto la próxima vez:', 'Tente isto da próxima vez:', '次はこう言ってみましょう：', '下次試一試這句：', 'Coba ini lain kali:'],
    ['sit.better', '更自然的说法：', 'A more natural way:', 'Una forma más natural:', 'Um jeito mais natural:', 'もっと自然な言い方：', '更自然的說法：', 'Cara yang lebih alami:'],
    ['sit.more', '下次可以试：{t}', 'You could try this next: {t}', 'Después puedes probar: {t}', 'Depois você pode tentar: {t}', '次はこれもどうぞ：{t}', '下次可以試：{t}', 'Berikutnya kamu bisa coba: {t}'],
    ['sit.again', '再来一次（时间和名字会换）', 'Try again (times and names will change)', 'Otra vez (cambian las horas y los nombres)', 'De novo (os horários e os nomes mudam)', 'もう一度（時間や名前が変わります）', '再來一次（時間和名字會換）', 'Coba lagi (waktu dan nama akan berganti)'],
    ['sit.soon', '「办一件事」现在只有英语课和中文课有。先从今天的话题聊起。', 'For now these are in the English and Chinese courses. Start with today\'s topic.', 'Por ahora están en los cursos de inglés y chino. Empieza con el tema de hoy.', 'Por enquanto, estão nos cursos de inglês e chinês. Comece pelo tema de hoje.', 'いまは英語と中国語のコースにあります。きょうの話題から始めましょう。', '「辦一件事」現在只有英語課和中文課有。先從今天的話題聊起。', 'Untuk sekarang, ini ada di kursus bahasa Inggris dan Mandarin. Mulai dari topik hari ini.'],
    ['sit.gone', '这一件现在开不了，换一件吧。', 'This one is not open right now. Pick another.', 'Esta no está disponible ahora. Elige otra.', 'Esta não está disponível agora. Escolha outra.', 'いまはこれを始められません。ほかの用事を選んでください。', '這一件現在開不了，換一件吧。', 'Yang ini sedang tidak bisa dibuka. Pilih yang lain.'],
    ['sit.empty', '现在一件也开不了。先从今天的话题聊起。', 'None of these are open right now. Start with today\'s topic.', 'Ahora no hay ninguna disponible. Empieza con el tema de hoy.', 'Agora nenhuma está disponível. Comece pelo tema de hoje.', 'いまは使えるものがありません。きょうの話題から話しましょう。', '現在一件也開不了。先從今天的話題聊起。', 'Saat ini belum ada yang bisa dibuka. Mulai dari topik hari ini.'],
  ];
  const D = {}; L.forEach((l, k) => { D[l] = {}; R.forEach(r => { D[l][r[0]] = r[k + 1]; }); });
  if (root.EchoI18n) { const I = root.EchoI18n; I.add(D); }

  const WHO = () => root.EchoWho, SC = () => root.TALK_SCENES, TK = () => root.EchoTalk, T = () => root.EchoTeach, G = () => T() && T().E, I18 = () => root.EchoI18n;
  const t = (k, v) => (I18() ? I18().t(k, v) : k), esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), own = (o, k) => (obj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

  // ---------- 能不能看 ----------
  const can = () => { const W0 = WHO(); return !!(W0 && W0.pub && W0.pub() && W0.can('scenes') && ['teen', 'adult'].includes(W0.aud())); };   // 说不清是谁的一律不给
  // 这里没开聊天（talk.js 的 shutTalk：那一句话，开着是 ''）：卡片、入口都不摆，页面不开。没确认成年的：时间用完了不提明天、不提加时
  const shut = () => { try { return (TK() && TK().shutTalk && TK().shutTalk()) || ''; } catch (e) { return ''; } };
  const young = () => { try { return !!(TK() && TK().young && TK().young()); } catch (e) { return false; } };
  const okId = id => { try { return !!(can() && TK() && TK().sceneOk && TK().sceneOk(id)); } catch (e) { return false; } };
  const langOk = () => { const m = T(); return !!(SC() && m && SC().langOf(m.lang)); };
  const ids = () => (can() && SC() ? SC().list.map(s => s.id).filter(okId) : []);

  // ---------- 学到哪儿了（teach/know.js 的 done：b 这节上完的那天，s 跳过的）----------
  const at = c => { const m = /^(\d+)\.(\d)$/.exec(String(c)); return m ? m[1] * 10 + +m[2] : -1; };
  function learned() {
    const m = T(), out = { far: null, just: null, when: -1 };
    let done = {}; try { done = (m && m.on && m.know && m.know.data().done) || {}; } catch (e) { return out; }
    Object.keys(done).forEach(k => {
      const e = done[k]; if (!obj(e) || at(k) < 0 || (e.b == null && !e.s)) return;
      if (out.far == null || at(k) > at(out.far)) out.far = k;
      if (e.b != null && (e.b > out.when || (e.b === out.when && at(k) > at(out.just)))) { out.when = e.b; out.just = k; }
    });
    return out;
  }
  // 第一节课上完（或者跳过）才进得来；「学完哪课」只管排在哪一组，不上锁
  const entered = () => learned().far != null;
  const lv = () => { try { const g = G(), v = g && g.chatLevel ? g.chatLevel() : null; return typeof v === 'number' ? v : null; } catch (e) { return null; } };
  const ready = (id, l) => SC().ready(id, (l || learned()).far, lv());

  // ---------- 存档 ----------
  // 同一台手机换了人（青少年 ↔ 成年人）：各看各的，和聊天记录一样。孩子的时候不读也不写
  function store() {
    const g = G(); if (!can() || !g || !g.S) return null;
    if (!obj(g.S.talk)) g.S.talk = { log: [], done: {}, days: {} };
    const X = g.S.talk, w = WHO().aud(); if (!obj(X.scenes)) X.scenes = {};
    const s = obj(X.sit) ? X.sit : (X.sit = { w });
    if (s.w !== w) {
      const box = obj(s.box) ? s.box : {}, o = obj(own(box, w)) ? box[w] : {}; delete box[w];
      if (s.w) box[s.w] = { scenes: X.scenes, last: s.last, why: s.why };
      X.scenes = obj(o.scenes) ? o.scenes : {}; X.sit = { w, why: o.why, last: o.last, box };
    }
    if (!obj(X.sit.last)) X.sit.last = {};
    return X;
  }
  const save = () => { const g = G(); try { if (g && g.save) g.save(); } catch (e) { /* 存不上就算了 */ } };
  const recOf = (X, id) => { const r = X && own(X.scenes, id); return obj(r) ? r : null; };
  const didIt = (X, id) => { const r = recOf(X, id), v = r && SC().result(id, r.ok); return !!(v && v.done); };

  // ---------- 今天出哪一件 ----------
  // 用处 → 哪几类排前面（买东西、吃饭，旅行和过日子都用得上）
  const WHY = { trip: ['trip', 'food', 'shop'], work: ['work'], live: ['live', 'shop', 'food'], social: ['social', 'live'] };
  const whyKeys = () => Object.keys(WHY).filter(k => ids().some(id => SC().byId(id).area === k));   // 他一件都看不到的那一类不问（青少年没有工作的）
  const fits = (X, s) => (own(WHY, X && X.sit.why) || []).indexOf(s.area);
  function rank(X, id, l) {
    const s = SC().byId(id), d = didIt(X, id), r = recOf(X, id), f = fits(X, s);
    return [d ? 1 : 0, !d && l.just === s.after ? 0 : 1, f < 0 ? 9 : f, d ? r.t || 0 : r ? 1 : 0, s.lv, at(s.after)];
  }
  const sorted = (X, xs, l) => xs.map(id => [rank(X, id, l), id]).sort((a, b) => { for (let i = 0; i < a[0].length; i++) if (a[0][i] !== b[0][i]) return a[0][i] - b[0][i]; return 0; }).map(x => x[1]);
  function today() {
    const X = store(), l = learned(); if (!X || l.far == null || !langOk()) return null;
    const d = G().dayStr(), c = X.sit.day, lang = T().lang, xs = ids().filter(id => ready(id, l));
    if (obj(c) && c.d === d && c.l === lang && xs.includes(c.id)) return c.id;
    const id = sorted(X, xs, l)[0]; if (!id) return null;
    X.sit.day = { d, id, l: lang }; save();
    return id;
  }

  // ---------- 还剩几分钟：照实说 ----------
  // → { t 那句话, out 今天的用完了, off 没网 }
  function minutes(s) {
    const K0 = TK(), left = K0 && K0.leftSec ? K0.leftSec() : null, A = root.EchoAccount, m = s.min, min = (A && A.MIN_START) || 20;
    if (noNet()) return { t: K0 && K0.errText ? K0.errText('offline') : '', off: true };
    if (left == null) { const f = 5; return { t: m > f ? t('sit.free', { m, n: f }) : t('sit.about', { m }) }; }   // 还没登录：不知道他还剩几分钟（免费的一天 5 分钟，和 account.js 的 FREE_MIN 一样）
    if (left < min) return { t: t(young() ? 'sit.out.y' : 'sit.out'), out: true };
    const n = Math.floor(left / 60);
    return { t: left >= m * 60 ? t('sit.min', { m, n }) : n ? t('sit.short', { m, n }) : t('sit.short0', { m }) };
  }

  // ---------- 样子 ----------
  const CSS = [
    // 首页那张卡（在 teach/home.js 的沙丘里）
    '.te .sit-home{display:flex;flex-direction:column;align-items:center;gap:2px;width:100%}',
    '.te .sit-card{width:100%;min-width:0;display:flex;align-items:center;gap:10px;min-height:60px;padding:7px 12px 7px 8px;background:var(--paper);border:2px solid var(--line);border-radius:15px;box-shadow:0 3px 0 rgba(59,42,32,.32);text-align:start}',
    '.te .sit-card:active,.te .sit-row:active{transform:translateY(2px)}',
    '.te .sit-card>img,.te .sit-row>img,.te .sit-top>img{flex:none;width:44px;height:44px;border-radius:50%;border:2px solid var(--line);background:#d9f0ea;object-fit:cover}',
    '.te .sit-card .tx,.te .sit-row .tx{flex:1 1 auto;min-width:0;display:block;overflow-wrap:break-word}',
    '.te .sit-card b,.te .sit-row b{display:block;font-weight:800;font-size:calc(16.5px * var(--z));line-height:1.25;text-wrap:balance}',
    '.te .sit-card small,.te .sit-row small{display:block;margin-top:2px;font-size:14px;font-weight:700;line-height:1.3;color:var(--ink2)}',
    '.te .sit-card small i,.te .sit-row small i{color:#2c6428;font-weight:800;white-space:nowrap}',
    '.te .sit-home .te-plain{min-height:44px;font-size:calc(15.5px * var(--z))}.te :is(.sit-card,.sit-row) small span{display:inline-block}',
    '.te-sh-scene{width:100%}.te-sh-scene[data-home=main] .sit-card{min-height:var(--go);background:var(--sun)}',
    // 整页
    '.te.sit{position:fixed;inset:0;z-index:45;display:flex;flex-direction:column;background:linear-gradient(180deg,#86c7ee 0,#cdeafa 110px,var(--sand) 170px)}',
    '.te.sit .sit-bar{position:relative;z-index:9;flex:none;display:grid;grid-template-columns:48px minmax(0,1fr) 48px;align-items:center;gap:8px;margin:var(--st) calc(var(--pad) + var(--sr)) 8px calc(var(--pad) + var(--sl));min-height:48px}',
    '.te.sit h1{font-family:var(--te-ft);font-weight:800;font-size:var(--fs-title);line-height:1.15;text-align:center;text-wrap:balance}',
    '.te.sit .sit-body{position:relative;z-index:8;flex:1 1 0;min-height:0;overflow:hidden auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}',
    '.te.sit .sit-in{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;max-width:620px;margin:0 auto;padding:4px calc(var(--pad) + var(--sr)) 20px calc(var(--pad) + var(--sl))}',
    '.te.sit .sit-sec{display:flex;flex-direction:column;gap:9px;min-width:0}.te.sit .sit-col{display:flex;flex-direction:column;gap:16px;min-width:0}',
    '.te.sit h2{font-family:var(--te-ft);font-weight:800;font-size:calc(19px * var(--z));line-height:1.2}',
    '.te.sit .sit-paper{background:var(--paper);border:2px solid var(--line);border-radius:14px;box-shadow:0 3px 0 rgba(59,42,32,.22);min-width:0;list-style:none}',
    '.te.sit .sit-row{display:flex;align-items:center;gap:11px;width:100%;min-height:62px;padding:8px 12px 8px 9px;border-radius:12px}',
    '.te.sit li+li{border-top:2px dashed rgba(59,42,32,.18)}',
    '.te.sit .sit-row .te-ic{color:#8a7a66;width:20px;height:20px}',
    '.te.sit .sit-why{display:flex;flex-direction:column;gap:10px;padding:12px}.te.sit .sit-why>div{display:flex;flex-wrap:wrap;gap:9px}.te.sit .sit-why .te-chip{min-height:46px}',
    '.te.sit .sit-top{display:flex;gap:11px;padding:11px 12px}.te.sit .sit-top>img{width:56px;height:56px}.te.sit .sit-top p{font-size:calc(17px * var(--z));line-height:1.42;overflow-wrap:break-word}.te.sit .sit-top small{display:block;font-size:14px;color:var(--ink2);margin-bottom:2px}.te.sit .sit-top p+p{margin-top:5px;font-size:calc(15.5px * var(--z));color:var(--ink2)}',
    '.te.sit .sit-goals li{display:grid;grid-template-columns:28px minmax(0,1fr) 44px;align-items:center;gap:2px 8px;padding:8px 6px 8px 11px;min-height:54px}',
    '.te.sit .sit-goals li>i{grid-row:1/3;align-self:center;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--sun);font-family:var(--te-ft);font-weight:800;font-size:16px;line-height:1}',
    '.te.sit .sit-goals b{font-size:calc(16.5px * var(--z));line-height:1.3;font-weight:800;grid-column:2}.te.sit .sit-goals q{grid-column:2;quotes:none;font-size:calc(15.5px * var(--z));line-height:1.35;color:var(--thread-d);overflow-wrap:break-word}',
    '.te.sit .sit-goals .spk{grid-column:3;grid-row:1/3}.te.sit .sit-goals li:not(:has(q)) b{grid-row:1/3}',
    '.te.sit .spk{width:44px;height:44px;display:grid;place-items:center;color:var(--thread-d)}.te.sit .spk .te-ic{width:25px;height:25px}.te.sit .spk:active{transform:translateY(2px)}',
    '.te.sit .sit-use button{display:flex;align-items:center;gap:8px;width:100%;min-height:50px;padding:6px 12px 6px 6px}.te.sit .sit-use .te-ic{color:var(--thread-d);width:25px;height:25px;margin:0 8px}',
    '.te.sit .sit-use span{flex:1 1 auto;min-width:0}.te.sit .sit-use b{display:block;font-weight:800;font-size:calc(16.5px * var(--z));line-height:1.3}.te.sit .sit-use small{display:block;font-size:14px;line-height:1.3;color:var(--ink2)}',
    '.te.sit rt{font-size:.62em;font-weight:700}.te.sit :is(q,.sit-use b):has(ruby){line-height:1.75}',
    '.te.sit .sit-ai{font-size:13.5px;line-height:1.35;color:var(--ink2);text-align:center}',
    '.te.sit .sit-foot{position:relative;z-index:9;flex:none;display:flex;flex-direction:column;align-items:center;gap:6px;padding:9px calc(var(--pad) + var(--sr)) calc(var(--sb) + 2px) calc(var(--pad) + var(--sl));background:var(--sand);border-top:2px dashed rgba(59,42,32,.28)}',
    '.te.sit .sit-foot>p{font-size:calc(15.5px * var(--z));line-height:1.35;text-align:center;text-wrap:balance;max-width:560px}.te.sit .sit-foot .te-go{max-width:440px}.te.sit .sit-foot .te-plain{min-height:44px}',
    // 横过来：左边背景和三件事，右边用得上的话；底下一行摆开始
    '.te.sit.te-w .sit-in,.te.sit.te-l .sit-in{max-width:1080px}.te.sit.te-w .sit-in.two,.te.sit.te-l .sit-in.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px 22px}.te.sit .sit-in>.all{grid-column:1/-1}',
    '.te.sit.te-w .sit-bar{margin-top:max(8px,env(safe-area-inset-top,0px));margin-bottom:4px}',
    '.te.sit.te-w .sit-foot{flex-direction:row;justify-content:center;gap:8px 16px;padding-top:7px;padding-bottom:max(8px,env(safe-area-inset-bottom,0px))}.te.sit.te-w .sit-foot>p{flex:1 1 0;min-width:0;text-align:start}.te.sit.te-w .sit-foot .te-go{flex:0 1 300px;width:auto}',
    // 聊完那一页（在聊天框里，不在 .te 里）
    '.tk-eval.sit-end{gap:8px;padding:12px 4px 10px}.sit-end>b:first-of-type{font-size:20px;line-height:1.3}',
    '.sit-end .sit-tick{list-style:none;margin:2px 0;padding:8px 13px;width:100%;box-sizing:border-box;max-width:520px;text-align:left;background:var(--card,#fff);border-radius:14px;box-shadow:0 3px 0 var(--line,#d3e6e2);font-size:15.5px;line-height:1.4}',
    '.sit-end .sit-tick li{display:flex;gap:9px;padding:4px 0}.sit-end .sit-tick li>i{flex:none;font-style:normal;font-weight:800;width:1.2em;text-align:center;color:#8a7a66}.sit-end .sit-tick li.ok>i{color:#1f8650}',
    '.sit-end .sit-note{width:100%;box-sizing:border-box;max-width:520px;text-align:left;padding:10px 13px;border-radius:14px;background:#fff6da;font-size:15.5px;line-height:1.42;overflow-wrap:anywhere}',
    '.sit-end .sit-note.said{background:#e4f4ea}.sit-end .sit-note>small{display:block;font-size:13.5px;font-weight:700;opacity:.82}.sit-end .sit-note q{display:block;quotes:none;font-size:17px;font-weight:800;margin:1px 0}.sit-end .sit-note q:has(ruby){line-height:1.8}',
    '.sit-end .sit-praise{max-width:520px}.tk-btns.sit-btns{flex-wrap:wrap;width:100%;max-width:520px;margin-inline:auto}.sit-btns .btn{flex:1 1 40%;min-width:0}.sit-btns .btn:not(.ghost){flex-basis:100%}',
    '@media (orientation:landscape) and (max-height:600px){.tk-eval.sit-end{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-rows:min-content;column-gap:20px;align-content:start;justify-items:center}.sit-end>.all,.sit-end>.tk-btns{grid-column:1/-1}.sit-btns{flex-wrap:nowrap!important}.sit-btns .btn,.sit-btns .btn:not(.ghost){flex:1 1 auto}}',
    '.sit-end>.sit-l,.sit-end>.sit-r{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;min-width:0}',
    '.tk-topic.sit-entry{margin-bottom:0}.tk-note.sit-soon{margin:0}',
  ].join('\n');
  function css() {
    if (typeof document === 'undefined' || document.getElementById('sit-css')) return;
    const st = document.createElement('style'); st.id = 'sit-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------- 首页的卡片、「随便聊」里的入口 ----------
  const look = id => (TK() && TK().sceneLook ? TK().sceneLook(id) : null);
  // 小字那一行：和谁 · 几分钟 · 多难 · 办成过（一段一段不拆开换行）
  const line = (v, X, id, lvl) => [esc(v.name), esc(t('sit.about', { m: v.min })), lvl ? esc(t('sit.lv.' + v.lv)) : '', didIt(X, id) ? '<i>✓ ' + esc(t('sit.did')) + '</i>' : ''].filter(Boolean).map((x, i, a) => '<span>' + x + (i < a.length - 1 ? ' ·' : '') + '</span>').join(' ');
  function card() {
    if (shut()) return null;
    const id = today(), v = id && look(id); if (!v) return null;
    css();
    return '<div class="sit-home"><button type="button" class="sit-card" data-sit="one" data-id="' + esc(id) + '"><img src="' + esc(v.face) + '" alt=""><span class="tx"><b>' + esc(t('sit.card', { t: v.title })) + '</b><small>' + line(v, store(), id) + '</small></span></button>' +
      '<button type="button" class="te-plain" data-sit="list">' + esc(t('sit.other')) + '</button></div>';
  }
  function entry() {
    if (!can() || !entered() || shut()) return '';
    css();
    if (!langOk()) return '<p class="tk-note sit-soon">' + esc(t('sit.soon')) + '</p>';
    if (!ids().length) return '';
    const id = today() || sorted(store(), ids(), learned())[0], v = look(id); if (!v) return '';
    return '<button type="button" class="tk-topic sit-entry" data-sit="list"><img src="' + esc(v.face) + '" alt=""><span class="tk-tt"><b>' + esc(t('sit.h')) + '</b><span>' + esc(v.title) + '</span><small>' + line(v, store(), id) + '</small></span><span class="tk-go">🎙️</span></button>';
  }

  // ---------- 两页 ----------
  let wrap = null, K = null, says = [], cur = null, fromList = false;
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const ic = n => root.TeachKite.icon(n);
  // 要学的话：中文标拼音（game.js 的 rubyLine）
  const rb = s => { const g = G(); try { return g && g.rubyLine && T().lang !== 'en' ? g.rubyLine(s) : esc(s); } catch (e) { return esc(s); } };
  const lang = () => ' lang="' + (T().lang === 'zh' ? 'zh-Hans' : esc(T().lang)) + '"';
  const say = s => { says.push(s); return 'data-sit="say" data-i="' + (says.length - 1) + '"'; };

  function listPage() {
    const X = store(), l = learned(), box = el('div', 'sit-in'), xs = sorted(X, ids(), l), W0 = T().mean;
    if (!langOk() || !xs.length) {
      const s = el('section', 'sit-sec');
      s.appendChild(K.note(langOk() ? t('sit.empty') : t('sit.soon')));
      if (TK().canTry && TK().canTry()) s.appendChild(K.go({ t: t('tk.tp.h').replace(/^[^\p{L}\p{N}]+/u, ''), onTap: () => { close(); TK().openTopic(); } }));
      box.appendChild(s); return box;
    }
    // 只问一次；不答也行（直接挑一件就当看过了）
    if (!X.sit.why) {
      const q = el('section', 'sit-paper sit-why all', '<h2>' + esc(t('sit.why')) + '</h2><div>' + whyKeys().concat('all').map(k => '<button type="button" class="te-chip" data-sit="why" data-k="' + k + '">' + esc(t('sit.why.' + k)) + '</button>').join('') + '</div>');
      box.appendChild(q);
    }
    const group = (k, list) => {
      if (!list.length) return;
      const s = el('section', 'sit-sec', '<h2>' + esc(t('sit.' + k)) + '</h2>'), ul = el('ul', 'sit-paper'); s.dataset.g = k;
      list.forEach(id => {
        const v = look(id); if (!v) return;
        const af = k === 'later' && W0 ? W0.title(v.after) || W0.can(v.after) : '';
        ul.appendChild(el('li', '', '<button type="button" class="sit-row" data-sit="one" data-id="' + esc(id) + '"><img src="' + esc(v.face) + '" alt=""><span class="tx"><b>' + esc(v.title) + '</b><small>' + line(v, X, id, true) + '</small>' + (af ? '<small>' + esc(t('sit.after', { t: af })) + '</small>' : '') + '</span>' + ic('next') + '</button>'));
      });
      s.appendChild(ul); box.appendChild(s);
    };
    const now = xs.filter(id => ready(id, l)), later = xs.filter(id => !now.includes(id));
    group('now', now); group('later', later);
    if (now.length && later.length) box.classList.add('two');
    return box;
  }

  function onePage(id, v) {
    const box = el('div', 'sit-in two'), a = el('div', 'sit-col'), b = el('div', 'sit-col');
    a.appendChild(el('div', 'sit-paper sit-top', '<img src="' + esc(v.face) + '" alt=""><div><small>' + esc(t('sit.who', { name: v.name })) + '</small><p>' + esc(v.set) + '</p>' + (v.twist ? '<p>' + esc(t('sit.mind', { t: v.twist })) + '</p>' : '') + '</div>'));
    const g = el('section', 'sit-sec', '<h2>' + esc(t('sit.goals')) + '</h2>');
    // 示范句里还盖着数的（…）：不念，那个数要他自己问出来
    g.appendChild(el('ol', 'sit-paper sit-goals', v.goals.map((x, i) => '<li><i>' + (i + 1) + '</i><b>' + esc(x.text) + '</b><q' + lang() + '>' + rb(x.say.t) + '</q>' + (/…/.test(x.say.t) ? '' : '<button type="button" class="spk" aria-label="' + esc(t('te.hear')) + '" ' + say(x.say.t) + '>' + ic('spk') + '</button>') + '</li>').join('')));
    a.appendChild(g);
    const u = el('section', 'sit-sec', '<h2>' + esc(t('sit.use')) + '</h2>');
    u.appendChild(el('ul', 'sit-paper sit-use', v.use.map(x => '<li><button type="button" ' + say(x.t) + '>' + ic('spk') + '<span><b' + lang() + '>' + rb(x.t) + '</b>' + (x.m ? '<small>' + esc(x.m) + '</small>' : '') + '</span></button></li>').join('')));
    b.append(u, el('p', 'sit-ai', esc(t('tk.ai.line'))));
    box.append(a, b);
    return box;
  }
  function footOf(id, v) {
    const m = minutes(v), f = el('div', 'sit-foot'), p = el('p', '', esc(m.t)); p.dataset.p = 'min'; f.appendChild(p);
    // 时间用完了：大按钮换成「加时 / 看会员」（account.js 的那一页）；没有这一页就不摆开始
    const A = root.EchoAccount, me = A && A.me ? A.me() : null, paid = me && (me.plan === 'monthly' || me.plan === 'yearly');   // 已经是会员、这台手机又买不了加时：没有能点的（和 account.js 的 outBlock 一样）
    if (m.out) { if (me && !young() && A.quotaFixLabel && (A.packsOn() || !paid)) f.appendChild(K.go({ t: A.quotaFixLabel().replace(/^[^\p{L}\p{N}]+/u, ''), onTap: () => { if (A.ask('talk', () => start(id))) start(id); } })); }
    else { const go = K.go({ t: t('sit.go'), icon: 'mic', onTap: () => start(id) }); go.dataset.p = 'go'; f.appendChild(go); }
    f.appendChild(el('button', 'te-plain', esc(t('sit.other')))); f.lastChild.type = 'button'; f.lastChild.dataset.sit = 'list';
    return f;
  }

  function render(keepTop) {
    if (!wrap || !K) return;
    if (!can() || !entered()) { close(); return; }
    if (shut()) { toast(shut()); close(); return; }   // 开着这一页的时候这里关了：说一句，收起来
    let v = cur ? look(cur) : null; if (cur && !v) { cur = null; fromList = false; toast(); }   // 这一件刚刚关掉了：回列表
    const old = wrap.querySelector('.sit-body'), top = keepTop && old ? old.scrollTop : 0;
    says = [];
    [...wrap.querySelectorAll('.sit-bar,.sit-body,.sit-foot')].forEach(x => x.remove());
    const bar = el('header', 'sit-bar'), x = el('button', 'te-x', ic('back')), h = el('h1', '', esc(v ? v.title : t('sit.h'))), body = el('div', 'sit-body');
    x.type = 'button'; x.setAttribute('aria-label', t('te.back')); x.addEventListener('click', () => back());
    wrap.setAttribute('aria-label', h.textContent); wrap.dataset.page = v ? 'one' : 'list';
    bar.append(x, h, el('span')); body.appendChild(v ? onePage(cur, v) : listPage());
    wrap.append(bar, body); if (v) wrap.appendChild(footOf(cur, v));
    body.scrollTop = top;
  }
  const toast = x => { const g = G(); if (g && g.toast) g.toast(x || t(ids().length ? 'sit.gone' : 'sit.empty')); };
  const noNet = () => typeof navigator !== 'undefined' && navigator.onLine === false;
  function open(id) {
    const m = T();
    if (typeof document === 'undefined' || !can() || !m || !m.on || !root.TeachKite || !G() || !TK() || !entered() || (id != null && !okId(id))) return false;
    if (langOk() && !ids().length && !SC().ids(WHO().aud(), m.lang).some(i => SC().hasUi(i, m.ui))) return false;   // 这种界面语言还没翻好
    if (shut()) { toast(shut()); return false; }
    fromList = false; css();
    if (!wrap) {
      wrap = el('div', 'te sit'); wrap.id = 'sit-page'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
      document.body.appendChild(wrap);
      K = root.TeachKite.mount(wrap, { lang: m.lang, mean: m.ui });
    }
    cur = id == null ? null : id; render();
    // 课名还没装好（刚开机）：装好了再画一次
    const me = wrap; if (m.ready) Promise.resolve(m.ready()).then(() => { if (wrap === me && !cur) render(true); }).catch(() => { /* 已经画了能画的 */ });
    return !!wrap;
  }
  function close() {
    if (!wrap) return false;
    const w = wrap; wrap = null; cur = null;
    try { if (G() && G().stopSay) G().stopSay(); } catch (e) { /* 没在念 */ }
    try { if (K && K.destroy) K.destroy(); } catch (e) { /* 忽略 */ }
    K = null; w.remove();
    return true;
  }
  function back() {
    if (!wrap) return false;
    if (cur && fromList) { cur = null; render(); return true; }
    return close();
  }
  // 开始：上次用的那几个数带上（这次换别的）。没同意、没登录的 talk.js 先弹那几页，弄好了接着开
  function start(id) {
    const X = store(); if (!X) return false;
    if (noNet()) { render(true); toast(TK().errText('offline')); return false; }   // 没网：不开，连上了那一页自己会改过来
    if (G().stopSay) G().stopSay();
    if (shut()) { render(); return false; }
    const ok = TK().openScene(id, {
      last: own(X.sit.last, id) || null,
      onReady: picks => { const Y = store(); if (Y) { Y.sit.last[id] = picks; save(); } },
      onResult: r => { if (r && r.off) open(); else if (wrap) render(true); },   // 服务器说这一件关了：回到列表换一件
    });
    if (!ok) { render(); toast(); return false; }
    close(); return true;
  }

  // ---------- 聊完了 ----------
  const nz = x => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  // 他自己开口说的一句：不要打字的、不要老师改过的，挑最长的（太长的不要）；都改过就还是挑他说的
  function bestLine(turns, ev) {
    const a = (turns || []).filter(x => x && x.who === 'you' && !x.typed && String(x.text || '').trim()).map(x => String(x.text).trim()), fix = ((ev && ev.tips) || []).map(x => nz(x.said)).filter(Boolean);
    const good = a.filter(s => { const q = nz(s); return q && s.length <= 120 && !fix.some(f => f.includes(q) || q.includes(f)); }), xs = good.length ? good : a.filter(s => s.length <= 120);
    return xs.sort((p, q) => nz(q).length - nz(p).length)[0] || '';
  }
  // 一段记一次（评语晚到了再补，不多算一次）。办成过一次就一直算办成过：后来没办成的那次不盖掉
  // x = { scene, rec 聊天记录那一条, ev 评语（没有就是还没到）, turns, bad 说到难过或者危险（那句不留） }
  function keep(x) {
    const X = store(), s = X && SC().byId(x.scene); if (!s || !x.rec || !(x.rec.voice > 0)) return null;
    const ev = x.ev, ok = s.goals.map((g, i) => (ev && ev.voice >= 3 && ev.steps && ev.steps[i] ? 1 : 0)), old = recOf(X, x.scene), n = SC().result(x.scene, ok), o = old && SC().result(x.scene, old.ok);
    const r = { n: (old ? old.n | 0 : 0) + (old && old.t === x.rec.t ? 0 : 1), t: x.rec.t, ok, said: x.bad ? '' : bestLine(x.turns, ev) };
    if (o && ((o.done && !n.done) || o.n > n.n)) { r.ok = old.ok; r.said = String(old.said || ''); }
    X.scenes[x.scene] = r;
    return r;
  }
  // 聊完那一页：办成了哪几件、他自己说的那句、下次试一样（只给一样：还差的那件怎么说 → 更自然的说法 → 换一件）
  // x = { scene, rec, ev, turns, steps: [{ txt, en }], bad }
  function endHTML(x) {
    css();
    const ev = x.ev, few = ev.voice < 3, r = SC().result(x.scene, few ? [] : ev.steps), miss = r.left[0], g = k => (x.steps[k] || {}).txt || '', sep = t('tk.rc.sep');
    const head = few ? t('sit.few', { n: ev.voice | 0 }) : r.all ? t('sit.ok') : r.n ? t('sit.part', { a: r.n, t: r.left.map(g).join(sep) }) : t('sit.start', { t: g(0) });
    const said = x.bad ? '' : bestLine(x.turns, ev), tip = (ev.tips || [])[0], eg = miss != null && !few ? (x.steps[miss] || {}).en || '' : '';
    let nx = '';
    if (eg) nx = '<small>' + esc(t('sit.next')) + '</small><q' + lang() + '>' + rb(eg) + '</q>';
    else if (tip && tip.better) nx = '<small>' + esc(t('sit.better')) + '</small><q' + lang() + '>' + rb(tip.better) + '</q>' + (tip.zh ? '<span>' + esc(tip.zh) + '</span>' : '');
    else if (r.all) { const X = store(), l = learned(), id = X && sorted(X, ids().filter(i => i !== x.scene && ready(i, l)), l)[0], v = id && look(id); if (v) nx = esc(t('sit.more', { t: v.title })); }
    return '<div class="sit-l"><b>' + esc(head) + '</b><ul class="sit-tick">' + x.steps.map((s, i) => { const y = !few && ev.steps[i]; return '<li' + (y ? ' class="ok"' : '') + '><i>' + (y ? '✓' : '○') + '</i><span>' + esc(s.txt) + '</span></li>'; }).join('') + '</ul></div>' +
      '<div class="sit-r">' + (said ? '<div class="sit-note said"><small>' + esc(t('sit.said')) + '</small><q' + lang() + '>' + rb(said) + '</q>' + (ev.praise ? '<span>' + esc(ev.praise) + '</span>' : '') + '</div>' : ev.praise ? '<p class="sit-praise">' + esc(ev.praise) + '</p>' : '') +
      (nx ? '<div class="sit-note next">' + nx + '</div>' : '') + '</div>';
  }
  // 按钮：全办成了先给「换一件」，还差的先给「再来一次」；今天的时间用完了（out）就不给「再来一次」
  function endBtns(x) {
    const b = (cls, a, k) => '<button class="btn' + cls + '" ' + a + '>' + esc(t(k)) + '</button>', other = c => b(c, 'data-sit="list"', 'sit.other'), again = c => b(c, 'data-act="talk_again" data-npc="dyn"', 'sit.again'), bye = b(' ghost', 'data-act="talk_close"', 'tk.btn.back');
    const can2 = okId(x.scene);
    return '<div class="tk-btns sit-btns">' + (x.out ? '' : !can2 ? other('') : x.all ? other('') + again(' ghost') : again('') + other(' ghost')) + bye + '</div>';
  }

  // ---------- 点 ----------
  function tap(e) {
    const b = e.target && e.target.closest && e.target.closest('[data-sit]'); if (!b || b.disabled) return;
    const a = b.dataset.sit, X = store(); if (!X) { close(); return; }
    if (a === 'say') { const s = says[+b.dataset.i], g = G(); if (s && g && g.say) { if (T().lang === 'en') g.say(s); else g.say(s, 0, '', true); } return; }
    if (a === 'why') { X.sit.why = b.dataset.k; save(); render(); return; }
    if (a === 'list') {
      if (TK().isOpen && TK().isOpen()) { TK().endIfOpen(); if (TK().isOpen()) return; }   // 聊完那一页上的「换一件」：先关掉聊天
      if (!wrap) { open(); return; }
      cur = null; render(); return;
    }
    if (a === 'one') {
      const id = b.dataset.id; if (!okId(id)) { if (wrap) render(); toast(); return; }
      if (!wrap) { open(id); return; }
      if (!X.sit.why) { X.sit.why = 'all'; save(); }
      cur = id; fromList = true; render();
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('click', tap);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && wrap && !document.querySelector('#modal:not([hidden])')) back(); });
    // 账号的信息变了、断网又连上：还剩几分钟重写一次。换了人：关掉
    ['online', 'offline'].forEach(n => root.addEventListener(n, () => { if (wrap && cur) render(true); }));
    root.addEventListener('echo-open', () => { if (wrap) render(true); });   // 这里开了什么有变化
    if (root.EchoWho && EchoWho.on) EchoWho.on('change', () => { close(); try { store(); } catch (e) { /* 存档还没好 */ } });
  }

  const api = Object.assign((typeof module === 'undefined' && root.EchoScenes) || {}, { card, today, entry, open, close, back, isOpen: () => !!wrap, keep, endHTML, endBtns, minutes, bestLine, D, R, L });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoScenes = api;
})(typeof window !== 'undefined' ? window : globalThis);
