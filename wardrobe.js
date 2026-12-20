// 回声岛 · 换衣服（window.EchoFit / Node 模块）
// 老板 2026-12-18：「然后要加入换装功能」。长相不变（家长挑的那张脸），衣服随便换：任何一张脸能穿任何一套。
//
// 怎么画出来的：
//   · 3D：衣服是一个没有头的身子（assets/people3d/fit/<衣服>.glb），和主角自己的头在 people3d.js 的 dress() 里拼成一个普通的模型，走路、骑车、对战都照常；
//   · 2D（对话头像、站着的画）：身子的画 + 头的画在画布上叠一下（assets/people2d/fit/<衣服>.webp、h_<脸>.webp），位置写在 assets/people3d/index.json 的 fits / heads 里；
//     叠好以前、或者叠不了（file:// 打开）先用原来那张。做新衣服：tools/people3d/fit.py → publish.js → 这里 LIST 和 WORDS 各加一行 → tools/fit/voice.js。
//
// 规矩：
//   · 怎么得到：金币买，价钱写死；或者做到一件事（LIST 里的 get）。没有抽奖、没有限时、没有付真钱的。第一次打开送一套（GIFT1）。
//   · 衣服只是好看，不加能力。男孩女孩不分，谁都能穿。
//   · 每套衣服的名字就是一个要学的词：点一下念给你听。
//   · 存在 S.fit = { on: 现在穿哪套（'' = 自己的）, own: [有哪些], v: 看过了 }，第一次打开衣柜才写。
// 加载时不碰 DOM、不读存档；tests/wardrobe.test.js 在 Node 里直接 require。
(function (root) {
  'use strict';
  // 衣服: [价钱（金币）, 做到什么就送（没有 = 只能买）]；次序就是衣柜里的次序
  const LIST = { farm: [0], track: [60], rain: [80], trek: [100], sailor: [120], pj: [120], dress: [120], snow: [160], cape: [200], fest: [240], star: [300], champ: [0, 'champion'] };
  const GIFT1 = 'farm', IDS = Object.keys(LIST);
  // 词: [英语, 中文, 拼音（一个字一段）, 西语（带冠词）, 日语（汉字后面括号里是读音）]
  // @i18n-content 要学的词：四门语言的写法，界面上的意思也从这里拿（meanOf）
  const WORDS = {
    farm: ['overalls', '背带裤', 'bēi dài kù', 'el overol', 'オーバーオール'],
    track: ['tracksuit', '运动服', 'yùn dòng fú', 'la ropa deportiva', 'ジャージ'],
    rain: ['raincoat', '雨衣', 'yǔ yī', 'el impermeable', 'レインコート'],
    trek: ['hiking clothes', '登山服', 'dēng shān fú', 'la ropa de montaña', '登山(とざん)の服(ふく)'],
    sailor: ['sailor suit', '水手服', 'shuǐ shǒu fú', 'el traje de marinero', 'セーラー服(ふく)'],
    pj: ['pyjamas', '睡衣', 'shuì yī', 'la piyama', 'パジャマ'],
    dress: ['dress', '连衣裙', 'lián yī qún', 'el vestido', 'ワンピース'],
    snow: ['winter coat', '棉衣', 'mián yī', 'el abrigo', '冬(ふゆ)のコート'],
    cape: ['cape', '披风', 'pī fēng', 'la capa', 'マント'],
    fest: ['silk jacket', '唐装', 'táng zhuāng', 'la chaqueta de seda', '絹(きぬ)の上着(うわぎ)'],
    star: ['space suit', '太空服', 'tài kōng fú', 'el traje espacial', '宇宙服(うちゅうふく)'],
    champ: ['formal suit', '礼服', 'lǐ fú', 'el traje de gala', '礼服(れいふく)'],
  };
  const RUBY = /([一-鿿々]+)\(([ぁ-ゖー]+)\)/g;
  // 一个词在这门课里怎么写、怎么念：{ t 写法, r 读音（中文拼音 / 日语假名，没有 = ''）, say 给语音念的, seg [[字, 上面标的]] }
  function word(id, course) {
    const w = WORDS[id]; if (!w) return null;
    if (course === 'es') return { t: w[3], r: '', say: w[3], seg: [[w[3], '']] };
    if (course === 'zh') { const py = w[2].split(' '); return { t: w[1], r: py.join(''), say: w[1], seg: Array.from(w[1]).map((c, i) => [c, py[i] || '']) }; }
    if (course === 'ja') {
      const seg = []; let at = 0;
      w[4].replace(RUBY, (m, k, r, i) => { if (i > at) seg.push([w[4].slice(at, i), '']); seg.push([k, r]); at = i + m.length; return m; });
      if (at < w[4].length) seg.push([w[4].slice(at), '']);
      const t = seg.map(s => s[0]).join(''), say = seg.map(s => s[1] || s[0]).join(''); return { t, r: say === t ? '' : say, say, seg };
    }
    return { t: w[0], r: '', say: w[0], seg: [[w[0], '']] };
  }

  // ---------- 存档（只看数据，Node 里也能跑） ----------
  // 存档里乱写的、以后去掉的衣服都当没有；穿着没有的衣服当穿自己的
  const recOf = S => { const f = S && S.fit && typeof S.fit === 'object' ? S.fit : {}, own = IDS.filter(k => Array.isArray(f.own) && f.own.includes(k)); return { on: own.includes(f.on) ? f.on : '', own, v: !!f.v }; };
  const done = (S, what) => what === 'champion' && !!(S && S.world && S.world.flags && S.world.flags['s:champion']);
  // 这一套现在怎么样：'on' 穿着 / 'own' 有了 / 'buy' 买得起 / 'poor' 钱不够 / 'lock' 还没做到
  function stateOf(S, id) {
    const r = recOf(S); if (id === '' ? !r.on : r.on === id) return 'on'; if (id === '' || r.own.includes(id)) return 'own';
    const [price, get] = LIST[id]; return get ? 'lock' : ((S && S.coins) || 0) >= price ? 'buy' : 'poor';
  }
  // 打开衣柜：第一次送一套；做到了的补上。→ 这次新得到的
  function settle(S) {
    const r = recOf(S), got = []; if (!r.own.includes(GIFT1)) { r.own.push(GIFT1); got.push(GIFT1); }
    IDS.forEach(k => { if (LIST[k][1] && !r.own.includes(k) && done(S, LIST[k][1])) { r.own.push(k); got.push(k); } });
    S.fit = { on: r.on, own: r.own, v: 1 }; return got;
  }
  function wear(S, id) { const r = recOf(S); if (id !== '' && !r.own.includes(id)) return false; S.fit = Object.assign({}, r, { on: id, v: 1 }); return true; }
  function buy(S, id) { if (!LIST[id] || stateOf(S, id) !== 'buy') return false; const r = recOf(S); S.coins -= LIST[id][0]; S.fit = { on: id, own: r.own.concat(id), v: 1 }; return true; }

  const API = { LIST, IDS, GIFT1, WORDS, word, recOf, stateOf, settle, wear, buy };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoFit = API;

  // ================= 画面 =================
  const I18N = root.EchoI18n, tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  if (I18N) I18N.add({
    zh: {
      'ft.menu': '换衣服', 'ft.title': '👕 换衣服', 'ft.own': '我的衣服', 'ft.on': '穿着呢', 'ft.wear': '穿上', 'ft.buy': '💰 {n} 买下来穿上', 'ft.poor': '💰 {n}（还差 {m}）', 'ft.back': '返回菜单', 'ft.hear': '听一遍：{w}',
      'ft.get.champion': '当上联盟冠军就送你', 'ft.gift': '👕 送你一套新衣服：{w}', 'ft.have': '你有 💰 {n}', 'ft.pick': '看看这一套：{w}',
    },
    en: {
      'ft.menu': 'Change clothes', 'ft.title': '👕 Change clothes', 'ft.own': 'My own clothes', 'ft.on': 'Wearing it', 'ft.wear': 'Put it on', 'ft.buy': 'Buy for 💰 {n} and put it on', 'ft.poor': '💰 {n} ({m} more needed)', 'ft.back': 'Back to menu', 'ft.hear': 'Hear it: {w}',
      'ft.get.champion': 'Become the League Champion to get this', 'ft.gift': '👕 New clothes for you: {w}', 'ft.have': 'You have 💰 {n}', 'ft.pick': 'Look at this one: {w}',
    },
  });
  let E = null, H = null, IX = null, sel = null;   // game.js 的 api、world.js 的钩子 { look() 主角本来的造型, save() }、衣服和头的位置、衣柜里正看着哪套
  const course = () => (E && E.course) || 'en', ui = () => (I18N ? I18N.lang() : 'zh');
  const meanOf = (id, c, u) => (u === c ? null : u === 'zh' ? WORDS[id][1] : (I18N && I18N.pick({ zh: WORDS[id][1], en: WORDS[id][0] }, u)) || WORDS[id][0]);
  // 给主角的造型加上现在穿的衣服；没换 = 原来那个对象。大地图每一帧都问，所以记着
  const memo = new Map();
  function dress(look) {
    const on = E ? recOf(E.S).on : ''; if (!on || !look) return look;
    const k = JSON.stringify(look) + on; let o = memo.get(k); if (!o) { if (memo.size > 20) memo.clear(); memo.set(k, (o = Object.assign({}, look, { fit: on }))); } return o;
  }

  // ---------- 2D：身子的画 + 头的画 ----------
  const B = () => (root.ECHO_BASE || '') + 'assets/', imgs = new Map(), art = new Map();
  const load = u => { let p = imgs.get(u); if (!p) { p = new Promise(res => { const m = new Image(); m.onload = () => res(m); m.onerror = () => { imgs.delete(u); res(null); }; m.src = u; }); imgs.set(u, p); } return p; };
  const index = () => (IX ? Promise.resolve(IX) : root.EchoPeople3D && root.EchoPeople3D.ready ? root.EchoPeople3D.ready().then(j => (IX = j && j.fits && j.heads ? j : null)) : Promise.resolve(null));
  // 画在 1024 见方里：脚底在 .96、头顶在 .04，中线 512；存的图是中间 146–877 那一条（publish.js）
  function paint(g, b, h, fb, hb, w, hh, box) {
    const K = 942.08, k = hb[2] / fb[2], sx = w / box[2], sy = hh / box[3]; g.imageSmoothingQuality = 'high';
    const put = (m, s, ox) => g.drawImage(m, (512 + ox * K - (512 - 146) * s - box[0]) * sx, (983.04 - 983.04 * s - box[1]) * sy, 731 * s * sx, 1024 * s * sy);
    put(b, k, hb[1] - k * fb[1]); put(h, 1, 0);
  }
  function make(id, fit, face) {
    const key = id + '+' + fit + (face ? '_p' : ''); let a = art.get(key); if (a) return a;
    a = { url: null, p: null }; art.set(key, a);
    a.p = Promise.all([index(), load(B() + 'people2d/fit/' + fit + '.webp'), load(B() + 'people2d/fit/h_' + id + '.webp')]).then(([ix, b, h]) => {
      const fb = ix && ix.fits[fit], hb = ix && ix.heads[id]; if (!b || !h || !fb || !hb) { art.delete(key); return null; }
      const c = document.createElement('canvas'), g = c.getContext('2d');
      if (face) {   // 圆头像：从头顶到锁骨下面一点，和 publish.js 切的一样
        const S = (c.width = c.height = 224), y = v => 1024 * (.96 - .92 * v), top = y(hb[3] + .035), side = y(hb[2] - .034 - .075) - top, q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, '#e8f6f3'); q.addColorStop(1, '#b9e0da');
        g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.clip(); g.fillStyle = q; g.fillRect(0, 0, S, S); paint(g, b, h, fb, hb, S, S, [512 + hb[0] * 942.08 - side / 2, top, side, side]);
      } else { c.width = 400; c.height = 560; paint(g, b, h, fb, hb, 400, 560, [146, 0, 731, 1024]); }
      return new Promise(res => c.toBlob(x => res(x ? URL.createObjectURL(x) : null), 'image/png')).then(u => { a.url = u; return u; });
    }).catch(() => { art.delete(key); return null; });   // file:// 打开时画布不让读：就用原来那张
    return a;
  }
  // people.js 的 portrait / standing 问这里：有就给叠好的，没有先给 null（它用原来那张），顺便开始叠
  function img(look, id, face) { if (!look || !look.fit || !LIST[look.fit]) return null; return make(id, look.fit, face).url; }
  const warm = () => { const l = dress(H.look()); if (l && l.fit && root.EchoPeople) { const id = root.EchoPeople.modelOf(l); make(id, l.fit, true); make(id, l.fit, false); } };

  // ---------- 衣柜 ----------
  const speak = id => { const w = word(id, course()); if (w && E.sayFile) E.sayFile('assets/fit/' + course() + '/' + id + '.ogg', w.say); };
  function wordHTML(id) {
    const c = course(), w = word(id, c), r = E.lang && E.lang.script !== 'latin' && E.S.settings.ruby !== false;
    return '<b class="fd-w ft-w" lang="' + (c === 'zh' ? 'zh-CN' : c) + '">' + (r ? w.seg.map(([t, y]) => (y ? '<ruby>' + E.esc(t) + '<rt>' + E.esc(y) + '</rt></ruby>' : E.esc(t))).join('') : E.esc(w.t)) + '</b>';
  }
  const base = () => H.look(), idOf = () => (root.EchoPeople ? root.EchoPeople.modelOf(base()) : 'boy');
  const pic = (id, cls) => '<img class="' + cls + '" data-ft="' + id + '" alt="" decoding="async" src="' + E.esc((id && make(idOf(), id, false).url) || B() + 'people2d/' + idOf() + '.webp') + '"' + (id && !make(idOf(), id, false).url ? ' style="opacity:0"' : '') + '>';
  // 还没叠好的那几张：叠好了换上去（叠不了的就露出原来那张）
  const fill = () => document.querySelectorAll('#sheet img[data-ft]').forEach(m => { const id = m.dataset.ft; if (id && m.style.opacity === '0') make(idOf(), id, false).p.then(u => { if (u) m.src = u; m.style.opacity = ''; }); });
  function panel() {
    const s = stateOf(E.S, sel), mean = sel ? meanOf(sel, course(), ui()) : null, [price, get] = sel ? LIST[sel] : [0];
    const act = s === 'on' ? '<button class="btn wide" disabled>' + hx('ft.on') + '</button>' : s === 'own' ? '<button class="btn wide" data-act="ftWear">' + hx('ft.wear') + '</button>' : s === 'buy' ? '<button class="btn sun wide" data-act="ftBuy">' + hx('ft.buy', { n: price }) + '</button>'
      : s === 'poor' ? '<button class="btn wide" disabled>' + hx('ft.poor', { n: price, m: price - E.S.coins }) + '</button>' : '<button class="btn wide" disabled>' + hx('ft.get.' + get) + '</button>';
    return '<div class="ft-me">' + pic(sel, 'ft-big') + '</div><div class="ft-info">' + (sel ? '<button class="ft-say" data-act="ftSay" aria-label="' + hx('ft.hear', { w: word(sel, course()).t }) + '">' + wordHTML(sel) + ' <span aria-hidden="true">🔊</span></button>' + (mean ? '<small>' + E.esc(mean) + '</small>' : '') : '<b class="ft-w">' + hx('ft.own') + '</b>') + act + '<small class="ft-have">' + hx('ft.have', { n: E.S.coins }) + '</small></div>';
  }
  const tile = id => { const s = stateOf(E.S, id); return '<button class="ft-i' + (id === sel ? ' sel' : '') + (s === 'on' || s === 'own' ? '' : ' no') + '" data-act="ftPick" data-k="' + id + '" aria-pressed="' + (id === sel) + '" aria-label="' + (id ? hx('ft.pick', { w: word(id, course()).t }) : hx('ft.own')) + '">' + pic(id, 'ft-pic') + '<em>' + (s === 'on' ? '✓' : s === 'own' ? '' : s === 'lock' ? '🏆' : '💰' + LIST[id][0]) + '</em></button>'; };
  function sheet() {
    const first = !recOf(E.S).v, got = settle(E.S); if (sel == null || first) sel = first ? GIFT1 : recOf(E.S).on; if (got.length) H.save();
    E.openModal('<h2>' + hx('ft.title') + '</h2><div class="ft-top" id="ft-top">' + panel() + '</div><div class="ft-grid" id="ft-grid">' + [''].concat(IDS).map(tile).join('') + '</div><button class="btn wide ghost" data-act="wMenu">' + hx('ft.back') + '</button>');
    fill(); got.forEach(k => E.toast(tx('ft.gift', { w: word(k, course()).t }), 'gold'));
  }
  function refresh() { const a = document.getElementById('ft-top'), b = document.getElementById('ft-grid'); if (!a || !b) return; const y = b.scrollTop; a.innerHTML = panel(); b.innerHTML = [''].concat(IDS).map(tile).join(''); b.scrollTop = y; fill(); }
  const changed = () => { H.save(); if (E.renderTop) E.renderTop(); warm(); refresh(); };
  const actions = {
    ftOpen: () => { sel = null; sheet(); }, ftSay: () => { if (sel) speak(sel); },
    ftPick: t => { sel = t.dataset.k || ''; refresh(); if (sel) speak(sel); },
    ftWear: () => { if (wear(E.S, sel)) { E.SFX.ok ? E.SFX.ok() : E.SFX.coin(); changed(); } },
    ftBuy: () => { if (buy(E.S, sel)) { E.SFX.coin(); changed(); } },
  };
  Object.assign(API, {
    init(api, hooks) { E = api; H = hooks; index().then(() => warm()); return actions; },
    dress, img, sheet, meanOf,
    // 冒险菜单标题旁边：自己的头像，点一下换衣服
    menuBtn: () => '<button class="ft-go" data-act="ftOpen" aria-label="' + hx('ft.menu') + '"><img alt="" src="' + E.esc(root.EchoPeople.portrait(dress(base()))) + '"><span>' + hx('ft.menu') + '</span></button>',
    _: { make, sel: () => sel },   // 测试用
  });
})(typeof window !== 'undefined' ? window : globalThis);
