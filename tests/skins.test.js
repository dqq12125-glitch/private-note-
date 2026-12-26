// 幻彩（怪兽的颜色皮肤）和「这里的怪兽」怪兽册（2026-12-07）：
// spOf 的变体、野外对战的掉落（12% + 4% × 连着没掉的场数，10 场保底）、稀有度和已有的、六套都有送金币、掉落窗口和「给 TA 换上」、
// 详情页穿 / 脱 / 用金币买、存档重开和进化以后还在、训练师不掉；怪兽册的数、HUD 小块、窗口、领奖只一次、结算页那一行、英语界面没有中文、竖屏横屏截图
// 运行：node tests/skins.test.js
const H = require('./helpers');
(async () => {
  const t = await H.open();
  const { p, W, check } = t;
  const ls = () => p.evaluate(() => JSON.parse(localStorage.getItem('echo-island-v1')));
  // 改存档再重新载入（回到首页）：fn 是一段函数的源码，参数是整份存档
  const patch = async (fn, then) => {
    await p.evaluate(src => { const s = JSON.parse(localStorage.getItem('echo-island-v1')); new Function('s', src)(s); localStorage.setItem('echo-island-v1', JSON.stringify(s)); }, fn);
    await p.reload(); await W(500);
    if (then === 'world') { await p.click('[data-act=wEnter]'); await W(900); }
  };
  const CJK = /[　-〿㐀-䶿一-鿿＀-￯]/;
  const modalText = () => p.evaluate(() => (document.querySelector('#modal:not([hidden]) #sheet') || { textContent: '' }).textContent);
  // 一场对战：foes 指定对手；roll 是掉落的骰子；返回结算页的字
  const battle = async (opt) => {
    if (process.env.DBG) console.log('  [battle]', new Date().toTimeString().slice(0, 8), JSON.stringify(opt), await p.evaluate(() => [(document.querySelector('#modal:not([hidden]) #sheet') || { textContent: '' }).textContent.slice(0, 80), document.body.className].join(' | ')));
    await p.evaluate(o => { window.__skinRoll = o.roll; MonsterGame.battle(o.kind || 'wild', o.z == null ? 0 : o.z, { onEnd() {}, hab: o.hab, foes: o.sp ? [MonsterGame.newMon(o.sp, 3)] : undefined, trainer: o.kind === 'trainer' ? { name: 'Jack' } : undefined }); }, opt);
    await W(800);
    const r = await Promise.race([t.fight(), new Promise(res => setTimeout(() => res('STUCK'), 90000))]);
    if (r === 'STUCK') { console.log('  [stuck]', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 500))), await p.evaluate(() => document.getElementById('b-panel') && document.getElementById('b-panel').innerHTML.slice(0, 500))); process.exit(1); }
    if (process.env.DBG) console.log('  [fight]', new Date().toTimeString().slice(0, 8), String(r).slice(0, 60));
    await W(1200);
    return r;
  };
  // 首页怪兽（点队伍里的「更多」打开详情）
  const sheet = async (u) => { await p.evaluate(u => { const b = document.createElement('button'); b.dataset.act = 'mSum'; b.dataset.u = u; b.id = 'tmp-sum'; b.style.cssText = 'position:fixed;left:0;top:0;width:5px;height:5px;z-index:99'; document.body.appendChild(b); b.click(); b.remove(); }, u); await W(300); };
  const closeM = async () => { if (await p.isVisible('#modal')) { await p.evaluate(() => document.querySelector('#sheet [data-act=close], #sheet [data-act=mSkinOk]') && document.querySelector('#sheet [data-act=close], #sheet [data-act=mSkinOk]').click()); await W(300); } };

  const base = { seenIntro: true, coins: 1000, settings: { tts: 'online', mode: 'self', gfx: '2d', sfx: false, gate: false, cards: false }, player: { gender: 'girl', name: 'Coco' } };
  const put = (extra) => p.evaluate(x => localStorage.setItem('echo-island-v1', JSON.stringify(x)), Object.assign({}, base, {
    mon: { v: 2, box: [{ uid: 'a', sp: 'tidalfin', lv: 60, xp: 0 }, { uid: 'k', sp: 'twigling', lv: 8, xp: 0 }], team: ['a'], dex: {}, balls: 10, potions: 10, bag: {}, badges: {} },
    world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', arrive: 'door:C', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1 }, daily: {} },
  }, extra || {}));
  await put(); await p.reload(); await W(600);

  // ---------- spOf：变体 ----------
  const v = await p.evaluate(() => {
    const sp = MonsterGame.species('bubbly'), a = MonsterGame.spOf({ sp: 'bubbly', skin: 'jade' }), b = MonsterGame.spOf({ sp: 'bubbly', skin: 'jade', shiny: true }), c = MonsterGame.spOf({ sp: 'bubbly' });
    const hex = /^#[0-9a-f]{6}$/;
    return { id: a.id, same: a === MonsterGame.spOf({ sp: 'bubbly', skin: 'jade' }), skin: a.skin, c: a.c, a0: sp.c, ca: a.a, aa: sp.a, shiny: b.id, orig: c === sp, ok: hex.test(a.c) && hex.test(a.a), sk6: Object.keys(MonsterGame.SKINS).length };
  });
  check(v.id === 'bubbly~jade' && v.same && v.skin && v.skin.id === 'jade' && v.skin.mid && v.skin.gamma, 'spOf：带幻彩的是缓存的变体 bubbly~jade，带 skin 对象 ' + JSON.stringify(v.skin));
  check(v.c !== v.a0 && v.ca !== v.aa && v.ok, '幻彩换了 c / a 两个颜色（' + v.a0 + ' → ' + v.c + '）');
  check(v.shiny === 'bubbly~jade' && v.orig, '幻彩盖过稀有色；没有幻彩的还是原来那个对象');

  // ---------- 掉落 ----------
  const fam = await p.evaluate(() => MonsterGame.famOf('twigling'));
  let s = await ls();
  await battle({ roll: .99, sp: 'twigling' });
  s = await ls();
  check(!(s.mon.pendingSkin || []).length && s.mon.skinDry === 1 && !(await p.isVisible('#modal')), '骰子 0.99：没掉，连着没掉的场数记成 1');
  await battle({ roll: .99, sp: 'twigling' });
  s = await ls();
  check(s.mon.skinDry === 2, '再没掉一次：2');
  await p.evaluate(() => { window.__skinPick = 'jade'; });
  await battle({ roll: .05, sp: 'twigling' });
  s = await ls();
  check(((s.mon.skins || {})[fam] || []).join() === 'jade' && s.mon.skinDry === 0, '骰子 0.05：掉了，这一家（' + fam + '）有了翡翠，场数清零');
  await p.evaluate(() => document.getElementById('b-panel') && 0);
  const shown = await p.waitForSelector('#sheet .sk-drop', { timeout: 4000 }).then(() => true).catch(() => false);
  check(shown && /掉落幻彩/.test(await modalText()) && /翡翠/.test(await modalText()), '战斗结算之后弹出「✨ 掉落幻彩！」，写着翡翠');
  check(await p.isVisible('#sheet [data-act=mSkinWear]') && await p.isVisible('#sheet [data-act=mSkinOk]'), '有「给 TA 换上」和「收下」（箱子里有这一家的怪兽）');
  check(await p.evaluate(() => !!document.querySelector('#sheet .sk-pic svg, #sheet .sk-pic img')), '窗口里画着这只怪兽');
  await t.shot('skins-drop-port');
  await p.click('#sheet [data-act=mSkinWear]'); await W(400);
  s = await ls();
  const kid = s.mon.box.find(x => x.uid === 'k');
  check(kid.skin === 'jade' && !(await p.isVisible('#modal')) && !(s.mon.pendingSkin || []).length, '点「给 TA 换上」：箱子里的 twigling 穿上了翡翠，队列清空');
  // 收下（不穿）
  await p.evaluate(() => { window.__skinPick = 'frost'; });
  await battle({ roll: .01, sp: 'twigling' });
  await p.waitForSelector('#sheet .sk-drop', { timeout: 4000 }).catch(() => {});
  await p.click('#sheet [data-act=mSkinOk]'); await W(400);
  s = await ls();
  check(s.mon.skins[fam].join() === 'jade,frost' && s.mon.box.find(x => x.uid === 'k').skin === 'jade', '「收下」：有了霜银，但没有换上');
  // 保底
  await patch('s.mon.skinDry = 10;');
  await p.evaluate(() => { window.__skinPick = null; });
  await battle({ roll: .999, sp: 'twigling' });
  s = await ls();
  check(s.mon.skins[fam].length === 3 && s.mon.skinDry === 0, '连着 10 场没掉：第 11 场骰子 0.999 也一定掉，清零');
  await closeM();
  await patch('s.mon.skinDry = 9; s.mon.pendingSkin = [];');
  await battle({ roll: .49, sp: 'twigling' });
  s = await ls();
  check(s.mon.skins[fam].length === 3 && s.mon.skinDry === 10, '连着 9 场没掉：机会 48%，骰子 0.49 没掉 → 场数 10 ' + JSON.stringify([s.mon.skins[fam].length, s.mon.skinDry]));
  await patch('s.mon.skinDry = 3; s.mon.pendingSkin = [];');
  await battle({ roll: .23, sp: 'twigling' });
  s = await ls();
  check(s.mon.skins[fam].length === 4, '连着 3 场没掉：机会 24%，骰子 0.23 掉了');
  await closeM();

  // 稀有度和已有的（直接抽，换掉 Math.random）
  const pk = await p.evaluate(fam => {
    const MG = MonsterGame, old = Math.random, out = {};
    const at = r => { Math.random = () => r; try { return MG._pickSkin(fam); } finally { Math.random = old; } };
    const S = MG.SKINS;
    out.a = at(.3); out.b = at(.8); out.c = at(.97); out.own = MG.skinsOf(fam).slice();
    return { out, rare: [out.a, out.b, out.c].map(id => id && S[id].rare) };
  }, 'embling_none_family');
  check(pk.out.a && pk.rare.join() === '1,2,3', '一个新家：0.3 → 常见、0.8 → 少见、0.97 → 稀有（' + [pk.out.a, pk.out.b, pk.out.c] + '）');
  // 这一家已经有的不再抽；那一档没了就从没有的里面抽
  await patch("s.mon.skins = s.mon.skins || {}; s.mon.skins[" + JSON.stringify(fam) + "] = ['jade','sakura','frost','crimson'];");
  const pk2 = await p.evaluate(fam => { const old = Math.random, r = x => { Math.random = () => x; try { return MonsterGame._pickSkin(fam); } finally { Math.random = old; } }; return [r(.2), r(.8), r(.99), r(.8)]; }, fam);
  check(pk2.every(id => id === 'midnight' || id === 'gold') && pk2[0] === pk2[0], '已经有四套：常见档没有了也只会抽到没有的（' + pk2 + '）');
  check(pk2[1] === 'midnight' && pk2[2] === 'gold', '少见档还剩暗夜、稀有档是金辉');
  // 六套都有了：不再掉幻彩，送 50 金币
  await patch("s.mon.skins[" + JSON.stringify(fam) + "] = ['jade','sakura','frost','crimson','midnight','gold']; s.mon.pendingSkin = []; s.coins = 100; s.mon.skinDry = 0;");
  await battle({ roll: .01, sp: 'twigling' });
  s = await ls();
  check(s.coins >= 100 + 50 + 14 && !(s.mon.pendingSkin || []).length && s.mon.skins[fam].length === 6 && !(await p.isVisible('#sheet .sk-drop')), '六套都有了：没有窗口，多送 50 金币（' + s.coins + '）');
  // 训练师不掉
  await patch('s.mon.skinDry = 10; s.mon.skins = {}; s.mon.pendingSkin = [];');
  await battle({ roll: 0, sp: 'twigling', kind: 'trainer' });
  s = await ls();
  check(!(s.mon.pendingSkin || []).length && Object.keys(s.mon.skins || {}).length === 0 && s.mon.skinDry === 10, '训练师对战：不掉、场数不变');
  await closeM();
  // 收服以后掉：先起名字，再出掉落窗口；「给 TA 换上」换的是刚收服的那一只（不是队伍里原来的）
  await patch('s.mon.skinDry = 0; s.mon.skins = {}; s.mon.pendingSkin = []; s.mon.balls = 10; s.mon.box.forEach(x => delete x.skin);');
  const had = (await ls()).mon.box.map(x => x.uid);
  await p.evaluate(() => { window.__skinRoll = .01; window.__skinPick = 'frost'; MonsterGame.battle('wild', 0, { onEnd() {}, foes: [MonsterGame.newMon('twigling', 3)] }); });
  await p.waitForSelector('#b-panel [data-act=bBag]', { state: 'visible', timeout: 20000 }); await W(300);
  await p.evaluate(() => { window.__rnd0 = Math.random; MonsterGame._b().foeHp = 1; Math.random = () => 0; const b = document.querySelector('#b-panel [data-act=bCatch]'); b.disabled = false; b.click(); });
  await p.waitForSelector('#b-panel [data-act=bRate][data-v="2"]', { state: 'visible', timeout: 8000 });
  await p.click('#b-panel [data-act=bRate][data-v="2"]');
  await p.waitForSelector('#b-panel [data-act=bEnd]', { state: 'visible', timeout: 30000 });
  const resCatch = (await p.textContent('#b-panel .b-result')).replace(/\s+/g, ' ');
  await W(1500);
  await p.evaluate(() => { Math.random = window.__rnd0; document.querySelector('#b-panel [data-act=bEnd]').click(); });
  await W(1200);
  const nickFirst = !!(await p.$('#sheet [data-act=mNickSkip]')) && !(await p.$('#sheet .sk-drop'));
  if (nickFirst) { await p.click('#sheet [data-act=mNickSkip]'); await W(900); }
  s = await ls();
  const fresh = s.mon.box.find(x => !had.includes(x.uid));
  check(/收服成功/.test(resCatch) && fresh && fresh.sp === 'twigling', '收服了一只 twigling（' + (fresh && fresh.uid) + '）');
  check(nickFirst && await p.isVisible('#sheet .sk-drop') && !!(await p.$('#sheet [data-act=mSkinWear]')) && /霜银/.test(await modalText()), '收服以后也掉：先起名字，再出掉落窗口（霜银），有「给 TA 换上」');
  await p.click('#sheet [data-act=mSkinWear]'); await W(700);
  s = await ls();
  const worn = s.mon.box.filter(x => x.skin === 'frost').map(x => x.uid);
  check(fresh && worn.length === 1 && worn[0] === fresh.uid && (s.mon.skins[fam] || []).join() === 'frost' && !(s.mon.pendingSkin || []).length, '「给 TA 换上」：穿上的是刚收服的那一只，别的没变，队列清空');
  await closeM();

  // ---------- 详情页：穿 / 脱 / 买 ----------
  await patch("s.coins = 400; s.mon.skins = { " + JSON.stringify(fam) + ": ['jade'] }; s.mon.box.forEach(x => delete x.skin);");
  await sheet('k');
  check(await p.$$eval('#sheet .sk-row .sk-b', b => b.length) === 7, '详情页有「🎨 幻彩」一行：原色 + 六个色块');
  check(/幻彩/.test(await p.textContent('#sk-row')) && (await p.$$eval('#sk-row .sk-b.lock', b => b.length)) === 5 && /300/.test(await p.textContent('#sk-row')), '有的色块可以点，没有的写着价钱');
  const pic0 = await p.innerHTML('#sheet .sum-pic');
  await p.click('#sk-row [data-k=jade]'); await W(300);
  s = await ls();
  check(s.mon.box.find(x => x.uid === 'k').skin === 'jade' && await p.$eval('#sk-row [data-k=jade]', b => b.classList.contains('on')), '点翡翠：穿上，当场存档，色块亮起');
  check(await p.innerHTML('#sheet .sum-pic') !== pic0, '详情页里那张图跟着变了');
  await t.shot('skins-sheet-port');
  await p.click('#sk-row [data-k=jade]'); await W(300);
  s = await ls();
  check(!s.mon.box.find(x => x.uid === 'k').skin, '再点一下：脱下，回到原色');
  await p.click('#sk-row [data-k=jade]'); await W(300);
  await p.click('#sk-row [data-k=""]'); await W(300);
  check(!(await ls()).mon.box.find(x => x.uid === 'k').skin, '点「原色」：脱下');
  // 买：金币够
  await p.click('#sk-row [data-k=crimson]'); await W(300);
  check(/花 600 金币买下 绯红/.test(await modalText()) === false, '金币不够（400 < 600）：不弹确认，只提示');
  check(/还差 200 金币/.test(await p.evaluate(() => document.body.innerText)), '提示还差 200 金币');
  await p.click('#sk-row [data-k=sakura]'); await W(300);
  check(/花 300 金币买下 樱粉/.test(await modalText()), '金币够：问「花 300 金币买下 樱粉？」');
  await p.click('#sheet [data-act=mSkinBuy]'); await W(400);
  s = await ls();
  check(s.coins === 100 && s.mon.skins[fam].includes('sakura') && s.mon.box.find(x => x.uid === 'k').skin === 'sakura', '买下：扣 300 金币，这一家有了樱粉并且穿上');
  // 存档重开
  await p.reload(); await W(500);
  s = await ls();
  check(s.mon.box.find(x => x.uid === 'k').skin === 'sakura' && s.mon.skins[fam].join() === 'jade,sakura', '重新载入以后幻彩和拥有的都还在');
  // 进化以后还在
  const evo = await p.evaluate(() => { const s = DEX.list.find(x => x.evo && x.evo[0] && x.evo[0].lv && x.starter !== true && DEX.isBase(x)); return s && { id: s.id, to: s.evo[0].to, lv: s.evo[0].lv }; });
  await patch("s.mon.box.push({ uid: 'e', sp: " + JSON.stringify(evo.id) + ", lv: " + evo.lv + ", xp: 0, skin: 'gold' }); s.mon.skins = s.mon.skins || {}; s.mon.skins[" + JSON.stringify(evo.id) + "] = ['gold']; s.mon.pendingEvo = ['e'];");
  await p.waitForSelector('#evo-ok:not([hidden])', { timeout: 9000 }).catch(() => {});
  await p.click('#evo-ok').catch(() => {}); await W(400);
  s = await ls();
  const em = s.mon.box.find(x => x.uid === 'e');
  const fe = await p.evaluate(a => [MonsterGame.famOf(a[0]), MonsterGame.famOf(a[1])], [evo.id, evo.to]);
  check(em.sp === evo.to && em.skin === 'gold' && fe[0] === fe[1], '进化（' + evo.id + ' → ' + evo.to + '）：还穿着金辉，同一家');
  await closeM();

  // ---------- 怪兽册 ----------
  await patch('s.mon.dex = {}; s.coins = 500;', 'world');
  await t.go('r0'); await W(400);
  const info = await p.evaluate(() => { const d = EchoWorld._debug(), hs = EchoWorld.areaHabs(); return { id: d.M.id, z: d.M.z, hs, tb: hs.map(h => MonsterGame.wildTable(d.M.z, h).map(x => x.id)) }; });
  check(info.hs.length >= 1 && info.hs[0] === 'grass', '1 号路有遇怪的草丛：' + JSON.stringify(info.hs));
  const tb = info.tb[0];
  const chipOf = () => p.evaluate(() => { const c = document.getElementById('w-dexchip'); return c && !c.hidden ? c.textContent.trim() : null; });
  const total = new Set(info.tb.flat()).size;
  check(await chipOf() === '📖 0/' + total, 'HUD 小块：📖 0/' + total);
  const evoOf = await p.evaluate(id => (DEX.byId[id].evo || []).map(e => e.to)[0], tb[2]);
  const dexSet = { [tb[0]]: 'caught', [tb[1]]: 'seen' };
  if (evoOf) dexSet[evoOf] = 'caught';
  await patch('s.mon.dex = ' + JSON.stringify(dexSet) + ';', 'world');
  await t.go('r0'); await W(400);
  const exp = 1 + (evoOf ? 1 : 0);
  check(await chipOf() === '📖 ' + exp + '/' + total, '收服了一只 + 后一阶收服了一只（算前一阶）+ 见过一只：' + (await chipOf()));
  check(await p.evaluate(() => { const r = document.getElementById('w-dexchip').getBoundingClientRect(); return r.height >= 40 && r.width >= 40; }), '小块够大，能点（≥ 40px）');
  await p.click('#w-dexchip'); await W(400);
  const tiles = await p.evaluate(() => { const g = document.querySelector('#sheet .md-grid'); return { all: g.querySelectorAll('.md-i').length, caught: g.querySelectorAll('.md-i.caught').length, seen: g.querySelectorAll('.md-i.seen').length, none: g.querySelectorAll('.md-i.none').length, sections: document.querySelectorAll('#sheet .md-grid').length, text: document.querySelector('#sheet').textContent }; });
  check(tiles.all === tb.length && tiles.caught === exp && tiles.seen === 1 && tiles.none === tb.length - exp - 1 && tiles.sections === info.hs.length, '窗口：草丛一片每种一格，收服 ' + tiles.caught + ' / 见过 ' + tiles.seen + ' / 没见过 ' + tiles.none + '，共 ' + tiles.sections + ' 片');
  check(/这里的怪兽/.test(tiles.text) && /？？？/.test(tiles.text) && /\d+\/\d+/.test(tiles.text) && /金币/.test(tiles.text) && !(await p.$('#sheet [data-act=wDexClaim]')), '有标题、？？？、进度、奖励说明；没收齐没有「领取」');
  await t.shot('skins-dex-port');
  await closeM();
  // 收齐：领取
  const allCaught = {}; tb.forEach(id => { allCaught[id] = 'caught'; });
  await patch('s.mon.dex = ' + JSON.stringify(allCaught) + '; s.coins = 500; s.mon.skins = {}; s.mon.pendingSkin = [];', 'world');
  await t.go('r0'); await W(400);
  const info2 = await p.evaluate(() => { const hs = EchoWorld.areaHabs(); return hs.length; });
  await p.click('#w-dexchip'); await W(400);
  const nClaim = await p.$$eval('#sheet [data-act=wDexClaim]', b => b.length);
  check(nClaim >= 1, '草丛这一片收齐了：出现「领取」');
  await p.click('#sheet [data-act=wDexClaim][data-hab=grass]'); await W(500);
  s = await ls();
  check(s.coins === 620 && s.world.flags['md:' + info.z + ':grass'] === 1 && Object.values(s.mon.skins).flat().length === 1, '领取：+120 金币、记下 md:' + info.z + ':grass、拿到一套幻彩');
  check(await p.isVisible('#sheet .sk-drop') && /120/.test(await modalText()), '弹出掉落窗口，写着 +120 金币');
  await t.shot('skins-claim-port');
  await p.click('#sheet [data-act=mSkinOk]'); await W(300);
  await p.click('#w-dexchip'); await W(400);
  check(!(await p.$('#sheet [data-act=wDexClaim][data-hab=grass]')) && /已领取/.test(await modalText()), '再打开：显示「已领取」，不能再领');
  await closeM();
  // 室内没有
  await t.go('i0C'); await W(400);
  check(await chipOf() === null, '休息站里面没有这个小块');
  await t.go('r0'); await W(300);

  // 结算页那一行
  await patch('s.mon.dex = {}; s.mon.pendingSkin = []; s.mon.skinDry = 0;');
  const res1 = await battle({ roll: .99, hab: 'grass', z: info.z });
  check(/📖 (这一片|草丛)：已收服 \d+\/\d+/.test(res1) && /还差 \d+ 种/.test(res1), '结算页：' + (res1.match(/📖[^🪙]*?种/) || [res1.slice(0, 80)])[0]);
  await patch('s.mon.skinDry = 0; s.mon.dex = ' + JSON.stringify(allCaught) + '; s.world.flags = s.world.flags || {}; delete s.world.flags["md:' + info.z + ':grass"];');
  const res2 = await battle({ roll: .99, hab: 'grass', z: info.z });
  check(/收齐了！去领奖励/.test(res2), '收齐了还没领：写「收齐了！去领奖励」');
  await closeM();

  // ---------- 英语界面 ----------
  await patch("s.settings.ui = 'en'; s.coins = 1000; s.mon.skins = { " + JSON.stringify(fam) + ": ['jade'] }; s.mon.pendingSkin = []; s.mon.dex = " + JSON.stringify(allCaught) + '; s.world.flags = s.world.flags || {}; delete s.world.flags["md:' + info.z + ':grass"];', 'world');
  await t.go('r0'); await W(400);
  check(!CJK.test((await chipOf()) || ''), '英语界面：小块没有中文');
  await p.click('#w-dexchip'); await W(400);
  let en = await modalText();
  check(en.length > 20 && !CJK.test(en) && /Monsters here/.test(en), '英语界面：怪兽册窗口没有中文');
  await p.click('#sheet [data-act=wDexClaim][data-hab=grass]'); await W(500);
  en = await modalText();
  check(/colour skin|Colour|Area complete/i.test(en) && !CJK.test(en), '英语界面：领奖窗口没有中文');
  await p.click('#sheet [data-act=mSkinOk]'); await W(300);
  await patch("s.mon.pendingSkin = [];");
  await sheet('k'); await W(200);
  en = await modalText();
  check(/Colour skins/.test(en) && !CJK.test(en.replace(/[A-Za-z0-9\s\W]*/g, m => m)), '英语界面：详情页幻彩一行没有中文（名字用英文）');
  await p.click('#sk-row [data-k=frost]'); await W(300);
  check(!CJK.test(await p.evaluate(() => document.body.innerText.split('\n').filter(l => /coins|Not enough/.test(l)).join(' '))), '英语界面：金币不够的提示没有中文');
  await closeM();
  await p.evaluate(() => { window.__skinPick = 'jade'; });
  await patch("s.mon.pendingSkin = []; s.mon.skins = {};");
  await battle({ roll: .01, sp: 'twigling' });
  await p.waitForSelector('#sheet .sk-drop', { timeout: 4000 }).catch(() => {});
  en = await modalText();
  check(/dropped/.test(en) && !CJK.test(en), '英语界面：掉落窗口没有中文：' + en.replace(/\s+/g, ' ').slice(0, 90));
  await p.click('#sheet [data-act=mSkinOk]').catch(() => {}); await W(300);
  const resEn = await battle({ roll: .99, hab: 'grass', z: info.z });
  check(/This area|📖 (Tall g|G)rass/.test(resEn) && !CJK.test(resEn.replace(/\s+/g, ' ')), '英语界面：结算页那一行是英文：' + resEn.replace(/\s+/g, ' ').slice(0, 160));

  // ---------- 横屏截图 ----------
  await patch("s.settings.ui = 'zh'; s.mon.pendingSkin = []; s.coins = 1000; s.mon.skins = { " + JSON.stringify(fam) + ": ['jade','sakura'] }; s.mon.dex = " + JSON.stringify(dexSet) + ';', 'world');
  await p.setViewportSize({ width: 844, height: 390 }); await W(500);
  await t.go('r0'); await W(600);
  await t.shot('skins-world-land');
  await p.click('#w-dexchip'); await W(400);
  await t.shot('skins-dex-land');
  const fits = await p.evaluate(() => { const r = document.getElementById('sheet').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; });
  check(fits, '横屏：怪兽册窗口在屏幕里');
  await closeM();
  const chipBox = await p.evaluate(() => { const r = document.getElementById('w-dexchip').getBoundingClientRect(); return [r.height, r.right <= innerWidth]; });
  check(chipBox[0] >= 40 && chipBox[1], '横屏：小块 ≥ 40px 高、没挤出屏幕');
  await p.click('[data-act=wExit]').catch(() => {}); await W(500);
  await sheet('k'); await W(300);
  await t.shot('skins-sheet-land');
  await closeM();
  await p.evaluate(() => { window.__skinPick = 'frost'; });
  await patch("s.mon.pendingSkin = [];");
  await battle({ roll: .01, sp: 'twigling' });
  await p.waitForSelector('#sheet .sk-drop', { timeout: 4000 }).catch(() => {});
  await t.shot('skins-drop-land');
  await closeM();
  await t.done();
})().catch(e => { console.log('FAIL', e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e.message); process.exit(1); });
