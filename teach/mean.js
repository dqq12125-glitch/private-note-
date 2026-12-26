// 回声岛 · 意思（window.TeachMean / Node 模块）。规矩在 tools/teach/TEACH.md §12。不碰 DOM。
// 找法：学的人的语言 → 英语那一份 → 条目自己带的英语 g。一律退到英语，绝不退到中文。
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachMean = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const LANGS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== '' && o[k] != null;
  // 两个意思是不是一样：去掉括号里的、标点、大小写再比
  const key = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)|（[^）]*）/g, '').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
  // 这一对能不能配：意思就是答案本身的不行（学中文看中文、学西语看西语、学日语看日语）。英语看英语可以：用更简单的解释
  const pair = (lang, mean) => LANGS.includes(mean) && !(lang === 'zh' && (mean === 'zh' || mean === 'zh-Hant')) && !(lang !== 'en' && lang === mean);

  // 中文里夹着字母写的名字、数字，前后空一格（「我叫 Ana。」「去找 Hugo 说」），和别的句子一样。每一处填名字的都用它
  const gap = s => String(s).replace(/(\p{sc=Han})([A-Za-z0-9])/gu, '$1 $2').replace(/([A-Za-z0-9])(\p{sc=Han})/gu, '$1 $2');

  /* ---------- 空格填上词以后的意思：葡语、西语、英语 ---------- */
  // 「Eu sou de ___」填「Brasil」不能直接塞：要带冠词，前面的介词跟它合起来（de + o Brasil → do Brasil）；「meu ___」的 meu、「ela é ___」的形容词跟着变，动词换人称。
  // 词是哪一种写在意思包里，编号后面加 #（源文件 tools/teach/mean/pt/forms.json；西语的从 tools/teach/lang/es/own.json 来，个别的在 mean/es/forms.json）：
  //   名词：它的定冠词 o a os as / el la los las，后面带 - 是不说「一个」的（água-）；没有 # 就是不带冠词的（Portugal、casa）。两样的用 | 隔开，后面那个是「___ 俱乐部」里的写法（cozinhar|culinária）
  //   动词：原形|我|你|过去的我|叫人别做|叫人做的原形（nadar|nado|nada|nadei|nade）
  // 英语（从 tools/teach/lang/en/own.json 来，个别的在 mean/en/forms.json）：a|books、an|eggs、-|tea（不说「一个」的）；接在 after、about 后面的写法 +chess；「___ 俱乐部」=film；「为了」后面要用 to 的 >；几号 @second（It's on March second.）
  const BR = /___|\{[A-Z]+\d?(?::[A-Za-z]+)?\}/, GEN = { o: 0, el: 0, a: 1, la: 1, os: 2, los: 2, as: 3, las: 3 };
  const GRAM = {
    pt: { art: ['o', 'a', 'os', 'as'], un: ['um', 'uma'], mine: ['o meu', 'a minha', 'os meus', 'as minhas'], pair: ', ', fixed: / dor de $/,
      join: { de: ['do', 'da', 'dos', 'das'], em: ['no', 'na', 'nos', 'nas'], a: ['ao', 'à', 'aos', 'às'], por: ['pelo', 'pela', 'pelos', 'pelas'] }, un1: { em: ['num', 'numa'] }, bare: { ao: 'para', no: 'em', do: 'de' },
      agree: ['meu minha meus minhas', 'seu sua seus suas', 'daquele daquela daqueles daquelas', 'no na nos nas', 'ao à aos às', 'todo toda todos:os todas:as', 'O A Os As', 'um uma - -'],
      single: { 'São': 'É', 'são': 'é', Faltam: 'Falta', 'Às': 'À', 'às': 'à', as: 'a', horas: 'hora', minutos: 'minuto', 'dólares': 'dólar', moedas: 'moeda', yuans: 'yuan', vezes: 'vez', noites: 'noite', 'porções': 'porção', anos: 'ano' },
      many: { 'é': 'são', 'É': 'São', foi: 'foram', 'está': 'estão', sumiu: 'sumiram' },
      hint: /\s*\((?:ou:? (?:esta é|com |minha(?=\))|minha _|a minha|uma(?=\))|todo(?=\))|no(?=[,)])|à(?=\))|a(?=\))|sua(?=\))|para o|sobre o|do,|ao,|daquela(?=\)))|(?:um|uma|o|a|outro|fazer algo|diga|alguém|divertido|doce|por causa)[ ,])[^()]*\)\s*$/ },
    es: { art: ['el', 'la', 'los', 'las'], un: ['un', 'una'], mine: ['mi', 'mi', 'mis', 'mis'], pair: ' / ', fixed: / dolor de $/,
      join: { de: ['del'], a: ['al'] }, un1: {}, bare: { al: 'a', del: 'de' }, agree: ['al a:la a:los a:las', 'un una - -', 'mi mi mis mis', 'tu tu tus tus', 'su su sus sus'],
      single: { Son: 'Es', son: 'es', Faltan: 'Falta', faltan: 'falta', las: 'la', minutos: 'minuto', 'dólares': 'dólar', monedas: 'moneda', yuanes: 'yuan', veces: 'vez', noches: 'noche', porciones: 'porción', 'años': 'año' },
      many: { es: 'son', Es: 'Son', gusta: 'gustan', falta: 'faltan', funciona: 'funcionan', 'perdió': 'perdieron', fue: 'fueron' },
      hint: /\s*\((?!para |su profesión|por teléfono|al |él |o ella|me encontré|de autobús|un regalo|un consejo)[^()]*\)\s*$/ },
  };
  // 哪一种词平常怎么放：d 定冠词，u 一个，p 我的，没写的光着放；COUNTRY 只在介词后面带。下面是和平常不一样的概念（两门语言不一样的分开写）
  const PUT = { PLACE: 'd', FOOD: 'd', BODY: 'd', COUNTRY: 'c', THING: 'u', CLOTHES: 'u', HELPER: 'u', KIN: 'p' };
  const PUTS = { 'ask.there': 'u', 'there.is': 'u', 'work.at': 'u', 'ate.x': 'u', 'have.kin': 'u', 'its.broken': 'd', 'lost.my': 'd', 'remember.x': 'd', 'have.not': '', 'order.without': '', 'order.unit': '', 'cant.eat': '', 'ask.inside': '',
    'pt im.allergic': '', 'pt put.off': 'd', 'pt see.then': 'd', 'pt ask.isok': 'd', 'es like.x': 'd', 'es dislike.x': 'd', 'es ask.likes': 'd' };
  const VERB = { 'do.not': 1, 'on.day': 1, 'freq.often': 1, 'freq.sometimes': 1, 'freq.always': 1, 'at.time': 1, 'plan.ifgood': 1, 'ask.whendo': 2, 'didnt.x': 3, 'rule.dont': 4 };
  const cap = s => s.replace(/^([¿¡]?)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  // 意思最后的括号：说空格里放什么的（「（说颜色）」「(bahasa)」）、讲那一课故事的（「(o mar estava um gelo)」），填好以后不带；说过去、打算、打电话、男女两种写法的留着
  const STAY = /phone|telefone|teléfono|telepon|電話|电话|my plan|rencana|direncanakan|waktu itu|lewat|过去|過去|以前|終わった|打算|决定|決定|advice|her home|女の人|同じ|ou aquela|uma ou várias|ou: ela é|ou: minha amiga|él o ella|\(o ella\)/;
  const trim = s => { const m = /\s*(\([^()]*\)|（[^（）]*）)\s*$/.exec(String(s || '')); return m && m.index > 0 && !STAY.test(m[1]) ? s.slice(0, m.index) : s; };
  // 葡语说好几个（¿Tienes bolígrafos? → Você tem canetas?）：第一个词和跟着它的形容词变，de 后面的不变
  const PTS = { 'irmão': 'irmãos', 'mãe': 'mães', 'pão': 'pães', mais: 'mais' };
  const plural = s => { const i = s.indexOf(' de '), a = i < 0 ? s : s.slice(0, i); return a.split(' ').map(x => PTS[x] || (/ão$/.test(x) ? x.slice(0, -2) + 'ões' : /m$/.test(x) ? x.slice(0, -1) + 'ns' : /al$/.test(x) ? x.slice(0, -1) + 'is' : /[rz]$/.test(x) ? x + 'es' : /s$/.test(x) ? x : x + 's')).join(' ') + (i < 0 ? '' : s.slice(i)); };
  // 这一格放哪个词：照着空格是哪一类找，意思里写成 ___ 的按先后
  const takeWord = (mk, left, tpl) => { const cls0 = (/[A-Z]+/.exec(mk) || [])[0], at = left.findIndex(w => (cls0 ? w.cls === cls0 : w.cls !== 'NAME' || !/\{NAME/.test(tpl))); return at < 0 ? null : left.splice(at, 1)[0]; };
  // tpl：课里的意思；c：哪个概念（岛民的话没有）；words：空格里的词，按原文的先后 [{ cls, g 意思, f 上面说的 # }]
  function fillIn(lang, c, tpl, words) {
    const G = GRAM[lang], bits = tpl.split(new RegExp(BR.source)), marks = tpl.match(new RegExp(BR.source, 'g')) || [], left = words.slice(); let out = bits[0], sex = /^(Ela|Ella)\b/.test(tpl) ? 1 : 0;
    marks.forEach((mk, i) => {
      const w = takeWord(mk, left, tpl), tail = bits[i + 1];
      if (!w) { out += '___' + tail; return; }
      const F = String(w.f || '').split('|'), k = GEN[F[0].replace('-', '')], one = k < 2 && !/-/.test(F[0]), m = /([^\s¿¡]+) $/.exec(out), prev = m ? m[1] : '', low = prev.toLowerCase(), key = lang + ' ' + c;
      const back = t => { out = out.slice(0, out.length - prev.length - 1) + (t ? (prev === low ? t : t[0].toUpperCase() + t.slice(1)) + ' ' : ''); };
      let x = w.g, put = PUTS[key] !== undefined ? PUTS[key] : PUTS[c] !== undefined ? PUTS[c] : PUT[w.cls] || '';
      if (lang === 'pt' && w.form === 'pl' && one && /^(ask\.have|have\.not)$/.test(c)) { x = plural(x.split(G.pair)[0]); put = ''; }   // ¿Tienes bolígrafos? 问的是好几支
      // 一个词写了两样：「professor, professora」按说的是谁挑，「xícara, copo」拿第一个；没写两样的形容词，o 结尾的变 a
      const both = x.split(G.pair); if (both.length === 2) { const more = both[1].split(' ').slice(1).join(' '); x = /^(JOB|TRAIT|ADJ|SIZE)$/.test(w.cls) && sex ? both[1] : both[0] + (more && !/ /.test(both[0]) ? ' ' + more : ''); } else if (/^(TRAIT|ADJ|SIZE)$/.test(w.cls) && sex) x = x.replace(/o$/, 'a');
      if (w.cls === 'ACT' && F.length > 4) {
        x = F[VERB[c] || 0]; const self = t => x.replace(/me$/, t).replace(' mis ', ' ');
        if (lang === 'es' && !VERB[c]) x = /(Tienes que|No puedes|¿Sabes|¿Quieres) $/.test(out) ? F[5] : /se puede $/.test(out) ? self('') : /Hay que $/.test(out) ? self('se') : /(Vamos a|¿Qué tal) $/.test(out) ? self('nos') : x;
        if (lang === 'pt' && /^ir /.test(x) && /^(vou|vamos)$/.test(low)) x = x.slice(3);                              // Vou ir dormir → Vou dormir
      } else if (w.cls === 'DAY' && lang === 'es' && low === 'los') x = x.replace(/^(sábado|domingo)$/, '$1s').replace(/^fin /, 'fines ');
      else if (w.cls === 'HOBBY') x = c === 'join.x' ? F[1] || x : put && F[0] ? F[0] : x;
      else if (w.cls === 'N' && lang === 'es') x = /^ (años|minutos|dólares|yuanes)/.test(tail) ? x.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') : /^ (monedas|noches|porciones|veces)/.test(tail) ? x.replace(/uno$/, 'una').replace(/(cient|quinient)os/, '$1as') : x;
      else if (w.cls === 'VEHICLE' && /^a /.test(x)) back('');                                                       // De a pé → A pé
      else if (w.cls === 'NAME') { if (k === 1) out = out.replace(/Este é $/, 'Esta é '); }
      else if (k !== undefined && !G.fixed.test(out) && (put || w.cls === 'DAY')) {
        const row = G.agree.map(r => r.split(' ')).find(r => r.includes(prev) || (r[0] !== 'O' && r.includes(low)));
        if (row) { const n = row[k].replace(':', ' ').replace('-', ''), own = row[0] === 'meu' && /(^| )(o|a) \S+ $/.test(out); back(row[0] === 'um' && !one ? '' : n); if (own) out = out.replace(/(o|a) (\S+ )$/, G.art[k] + ' $2'); }
        else if (!put) { /* 「Hoje é ___」 */ } else if (put === 'u') { if (one && G.un1[low]) { back(G.un1[low][k]); } else if (one) x = G.un[k] + ' ' + x; }
        else if (put === 'p') x = G.mine[k] + ' ' + x;
        else if (G.join[low] && G.join[low][k]) back(G.join[low][k]);
        else if (put === 'd' || /^(de|em|en|a|para|por)$/.test(low)) x = G.art[k] + ' ' + x;
      }
      else if (k === undefined && G.bare[low] && /^(PLACE|COUNTRY)$/.test(w.cls)) back(G.bare[low]);                 // Vamos ao ___ + casa → para casa
      if (lang === 'pt' && low === 'a' && x === 'casa' && !/frente a $/.test(out)) back('para');                    // Fui a casa → para casa
      if (/^(lá fora|afuera)$/.test(x) && /^(a|em|en|de)$/.test(low) && !/(lado|frente) \S+ $/.test(out)) back('');                  // em lá fora → lá fora，en afuera → afuera
      if (/^(BODY|KIN)$/.test(w.cls)) sex = k % 2;                                                                  // Minha cabeça … pequena
      let after = tail;
      // 一：Son las uno → Es la una，São 1 horas → É 1 hora，Una veces → Una vez
      if (w.cls === 'N' && lang === 'es' && /(^| )las $/i.test(out)) x = x.replace(/uno$/, 'una');
      if (w.cls === 'N' && /^(1|uno)$/.test(w.g)) { after = after.replace(/^ ([^\s.,!?]+)/, (z, y) => ' ' + (G.single[y] || y)); out = out.replace(/(\S+ )?(\S+) $/, z => z.replace(/[^\s¿¡]+/g, y => G.single[y] || y)); }
      if (k > 1 && put) { out = out.replace(/(\S+) $/, (z, y) => (G.many[y] || y) + ' '); after = after.replace(/^( (?:não |no )?)(\p{L}+)/u, (z, a, y) => a + (G.many[y] || y)); }   // 主语是复数，动词跟着变：No funcionan los lentes
      if (/(^|[¿¡!?.] ?)$/.test(out) && /[.!?…]/.test(tpl)) x = cap(x);
      out += x + after;
    });
    return trim(out.replace(G.hint, ''));
  }
  // 英语：a / an、好几个、after swimming、「家」「外面」前面不带 at the。哪些概念说「一个」、哪些说好几个：
  const UN = /^(tell\.this|ask\.have|want\.x|have\.kin|be\.job|work\.at|ask\.there|there\.is|bring\.x|need\.x|saw\.x|bought\.x|ate\.x|call\.for|wear\.x|take\.x|order\.have|bill\.notorder)$/, MANY = /^(have\.not|cant\.eat|ask\.inside|im\.allergic|order\.without|order\.unit)$/;
  function fillEn(c, tpl, words, same) {   // same：学的也是英语（意思是另一种说法），词的样子写在意思的空格里：{THING:un}
    const bits = tpl.split(new RegExp(BR.source)), marks = tpl.match(new RegExp(BR.source, 'g')) || [], left = words.slice(); let out = bits[0];
    marks.forEach((mk, i) => {
      const w = takeWord(mk, left, tpl); let tail = bits[i + 1]; if (!w) { out += '___' + tail; return; }
      const F = String(w.f || ''), [art, pl] = F.split('|'), noun = /^(an?|-)$/.test(art), prev = (/([^\s]+) $/.exec(out) || [])[1] || '', low = prev.toLowerCase(), back = t => { out = out.slice(0, out.length - prev.length - 1) + (t ? (prev === low ? t : cap(t)) + ' ' : ''); };
      let x = w.g; const pairs = noun && art === '-' && pl === x && /s$/.test(x);                                    // glasses、gloves：本来就是好几个
      if (same) { const f = (/:([a-z]+)/.exec(mk) || [])[1]; x = (w.own && (f ? (w.own.f || {})[f] : w.own.t)) || w.t || x; }
      else if (w.id === 'loc.outside') out = out.replace(/ (?:(?:at|to) )?(?:the |an? )?$/, ' ');
      else if (w.id === 'place.home') out = out.replace(/ to (?:the |a )?$/, ' ').replace(/ at (?:the |a )?$/, ' at ').replace(/ (?:the|a) $/, ' my ');
      else if (w.cls === 'ACT') { if (F[0] === '+' && /^(after|before|about|for)$/.test(low)) x = low === 'about' && F.slice(1) === x ? x + 'ing' : F.slice(1); }
      else if (w.cls === 'REASON') { if (F === '>' && low === 'for') back('to'); }                                     // For talk with people → To talk with people
      else if (w.cls === 'HOBBY') { if (F[0] === '=' && c === 'join.x') x = F.slice(1); }
      else if (w.cls === 'VEHICLE') { if (/^on /.test(x)) back(''); }
      else if (w.cls === 'DAY') { if (w.form === 'pl') x = x.replace(/^the /, '') + 's'; }
      else if (w.cls === 'N') { if (F[0] === '@' && c === 'date.on' && /(January|February|March|April|May|June|July|August|September|October|November|December) $/.test(out)) x = F.slice(1); if (/^(1|one)$/i.test(x)) { out = out.replace(/There are $/, 'There is '); if (/^ times a day/.test(tail)) { x = 'once'; tail = tail.replace(' times', ''); } else tail = tail.replace(/^( more)? (coin|dollar|minute|night|portion|year)s\b/, '$1 $2'); } }
      else if (noun) {
        if (/^an?$/.test(low)) { if (art !== '-') back(art); else { back(''); if (pairs) out = out.replace(/This is $/, 'These are ').replace(/There is $/, 'There are '); } }
        else if (/^(the|my|your|his|her|that)$/.test(low)) { if (pairs && low === 'that') back('those'); }
        else if (w.form === 'pl' || MANY.test(c) || low === 'any' || low === 'no') { x = pl || x; if (x !== w.g || pairs) out = out.replace(/Is there $/, 'Are there '); }
        else if (UN.test(c) || (c === 'fix.what' && low === 'is')) { if (art !== '-') x = art + ' ' + x; else if (pairs) out = out.replace(/It's $/, "They're "); }
        if (pairs) tail = tail.replace(/^ isn't /, " aren't ").replace(/^ is not /, ' are not ');
      }
      if (/(^|[.!?] )$/.test(out) && /[.!?…]/.test(tpl)) x = cap(x);
      out += x + tail;
    });
    return trim(out);
  }

  // o.course = TeachCourse.get(语言)；o.lang = 意思用哪门语言；o.data = TEACH_MEAN（平常不用给，装好了就在 window 上，每次现取）
  function create(o) {
    const C = o.course, lang = o.lang || 'en';
    const table = m => ((o.data || root.TEACH_MEAN || {})[C.lang] || {})[m];
    const en = id => { const t = table('en'); if (has(t, id)) return t[id]; const e = C.get(id); return e && e.g ? e.g : null; };
    const of = id => { const t = table(lang); return has(t, id) ? t[id] : en(id); };
    const mine = id => lang === 'en' ? en(id) !== null : has(table(lang), id);
    // 给人看的：报名字和国名跟着本人的选择，没选的格子仍留空
    const show = (id, own) => {
      const s = of(id); if (s == null) return null;
      const e = C.get(id), self = !e || !e.c || e.c === 'tell.name' || e.c === 'phone.this';
      if (own && own.COUNTRY && s.includes('{COUNTRY}')) {
        const w = C.word(own.COUNTRY);
        if (w && w.cls === 'country') {
          const slot = { cls: 'COUNTRY', id: own.COUNTRY, t: w.t };
          // 玩家选的国名按词表翻，不能拿别条例句的简称替换。
          return fill(id, null, [slot], own) || s.replace('{COUNTRY}', of(slot.id) || w.t);
        }
      }
      const out = s.replace(/\{([A-Z]+)(\d?)(?::[A-Za-z]+)?\}/g, (_, c) => (c === 'NAME' && self && own && own.name ? own.name : '___'));
      return /^zh/.test(lang) && out !== s ? gap(out) : out;
    };
    // 一块一块的意思：[{ t, r, id, g }]。英语配英语不出（解释不是一词对一词）；查不到的 g 是 null
    const words = id => {
      const e = typeof id === 'string' ? C.get(id) : id; if (!e || !e.p || !pair(C.lang, lang) || C.lang === lang) return [];
      return e.p.map(([t, w, r]) => ({ t, r, id: w, g: /^\{/.test(String(w)) ? '___' : show(w) }));
    };
    // 空格填好的一句是什么意思：t 填好的字，ws 填进去的词 [{ cls, id, t }]，按原文的先后。葡语、西语、英语才管（冠词、介词、动词都要变），别的给 null，照旧直接换。
    // 和课里写的哪一句一字不差，就用那一句的意思（人翻的整句，lesson.js 的 meanOf 也这么做）
    let byT = null;
    const lineOf = (id, t) => { if (!byT) { byT = {}; Object.keys(C.data.lines).forEach(k => { const l = C.data.lines[k]; if (!/\{/.test(l.t)) (byT[l.t] = byT[l.t] || []).push(k); }); } const e = C.get(id) || {}; return (byT[t] || []).find(k => k === e.ex || (C.data.lines[k].uses || []).includes(id)) || null; };
    const fill = (id, t, ws, own) => {
      const s = GRAM[lang] || lang === 'en' ? of(id) : null; if (s == null || !mine(id)) return null;
      const e = C.get(id) || {}, self = C.lang === lang, l = !t || self || e.c === 'tell.name' || e.c === 'phone.this' ? null : lineOf(id, t); if (l && mine(l)) return trim(show(l, own));   // 报自己的名字的不找：「エマです。」在课里有一句是说别人的
      const F = [...String(e.t).matchAll(/\{[A-Z]+\d?(?::([A-Za-z]+))?\}/g)].map(m => m[1] || ''), T = table(lang) || {};
      const W = ws.map((w, i) => ({ cls: w.cls, id: w.id, t: w.t, form: F[i] || '', own: self ? (C.own(w.cls) || {})[w.id] : null, g: (w.id && show(w.id)) || w.t, f: (w.id && T[w.id + '#']) || '' }));
      return lang === 'en' ? fillEn(e.c, s, W, self) : fillIn(lang, e.c, s, W);
    };
    const same = (a, b) => { const x = key(of(a)), y = key(of(b)); return !!x && x === y; };
    return {
      course: C, lang, of, show, fill, words, same, mine,
      // 有的语言这一步说的是另一件事（日语的「そうですね」），先找它自己的那一句
      want: c => of('want.' + c + '@' + C.lang) || of('want.' + c) || of('want.' + C.same(c)), title: id => of('title.' + id), can: id => of('can.' + id),
      missing: ids => ids.filter(id => of(id) == null), far: ids => ids.filter(id => !mine(id)),   // 一个意思都没有的 / 退到英语的
    };
  }
  return { create, pair, key, gap, trim, LANGS };
});
