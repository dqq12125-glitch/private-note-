// 回声岛 · 发布 Blender 做的新人物（母版 art/people4/<id>.glb，tools/blender/person.py 出的）
//   → assets/people3d/<id>.glb（meshopt + WebP，保住 COLOR_0 的描边粗细，不减面）：细的，主角、对战里的训练师、正在跟前的人用
//   → assets/people3d/lo/<id>.glb：同一个人减过面、贴图小一半，地图上远一点的人用（面多的新模型才有；index.json 的 lo / fits = 2 记着谁有）
//   → assets/people3d/index.json（身高照旧，没有的新 id 补 1.38）、assets/people3d/new.json（哪些 id 已经是新模型）
//   → 从发布好的模型拍 assets/people2d/<id>.webp（400×560）和 <id>_p.webp（224 圆头像），render2d.js
//   换的衣服 fitFarm → assets/people3d/fit/farm.glb、index.json 的 fits，再给 8 张能当主角的脸都拍穿上的样子；重做了哪张脸，也把它穿每套衣服的图重拍
//   这个人单独减过面的（art/<id>/hd/<id>.glb、art/<id>/lo/<id>.glb，比母版新、骨头和步子对得上、不超面数）就用那两份：做模型的人一个个看着走、跑、说话调的（大衣里层关了描边、藏在里面的面去掉、裙摆中线锁住），
//   同一套参数减不出来——白大衣一抬腿露出一块块黑的（12-23 对比过 master3、farmerF）。没有就照下面的参数减
//   减完以后粗的那份再过一遍 tidy.mjs（里子、贴成一片的鼻子不描边，外衣盖着的那几块去掉），细的只有 TIDY_HD 里的过
// 用法：node tools/people4/publish.js [id …] [--force] [--no2d] [--plain] [--lo] [--from 目录]   （--plain：不用单独减过的，一律照参数减；--lo：只重做粗的，细的和图不动；--from：母版在别的地方，比如另一个工作副本的 art/people4）
//   不写 id = art/people4 里有的、有配方的、比发布版新的；--force 不看新旧
// 规矩：不删任何老文件——没重建的 id 照旧用老模型和老图（游戏里新老混着没关系）
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), O3 = path.join(ROOT, 'assets', 'people3d');
const argv = process.argv.slice(2), fromI = argv.indexOf('--from'), SRC = fromI >= 0 ? path.resolve(argv.splice(fromI, 2)[1]) : path.join(ROOT, 'art', 'people4'), loOnly = argv.includes('--lo'), force = loOnly || argv.includes('--force'), no2d = loOnly || argv.includes('--no2d');
let ids = argv.filter(a => !a.startsWith('--')).flatMap(a => a.split(','));
const S4 = require('./srv'), FIT = /^fit([A-Z]\w*)$/, fitOf = id => { const m = FIT.exec(id); return m ? m[1][0].toLowerCase() + m[1].slice(1) : ''; }, rel = id => (fitOf(id) ? 'fit/' + fitOf(id) : id) + '.glb';
const mt = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
// 第三版的人（高清重画图做的，母版五六万面）：细的减到 2.6 万（放大到脸和母版看不出区别）、贴图 1024，粗的 512 和 4500 面；老做法的人（几千面）只有一份，贴图 512、110 KB
const FINE = 20000, KB0 = 110 * 1024, KB1 = 480 * 1024, HI = { tris: 26000, err: .002, skin: .13 }, LO = { tris: 4500, err: .04, skin: .26, kb: 90 * 1024 };
// skin / lockEnds（12-23，39 个新岛民）：减面时把骨骼权重也算进去——不算的话大衣、裙子、围裙的里层一走路就从外层戳出来；锁住最高最低的点——不锁的话粗的帽顶、发髻会塌掉一截（glbopt.mjs 的 wSkin / lockEnds）
// 粗的（地图上 2.6 格以外的人）：12-21 从 7000 降到 4500——新岛民一个个换成第三版以后，镇上同时站着七八个人，标准档的三角形超了预算（look 测试的 36 万），手机也烫
const TIDY_HD = ['painterF', 'mom', 'prof', 'scientist', 'octo', 'orion', 'master3'];   // 围裙、大衣一抬腿就露一块块黑的（mom 站着都有；后五位是 12-23 验收时补的，master3 是 12-25 重搭以后补的）
// 农夫的背带裤（farmer.py 的 BP / KP / 胸袋，往里缩 .006 左右）：胸片、背片底下的格子衬衫和胸袋底下的那块胸片都看不见，减完面会从外层戳出来——先去掉
const lerpT = (T, y) => { for (let i = 1; i < T.length; i++) if (y <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return 0; };
const BIB = [[0, .088], [.56, .088], [.63, .082], [.66, .078], [.689, .073], [.697, .06]], PANEL = [[0, .1], [.563, .1], [.5825, .094], [.604, .08], [.63, .063], [.656, .05], [.6776, .0415], [.7, .01]];
const ink = (k, r, g, b, e) => Math.abs(k[0] - r) < e && Math.abs(k[1] - g) < e && Math.abs(k[2] - b) < e;   // 描边颜色跟着布料走，认得出是哪件
const underBib = (v, k) => ink(k, .212, .153, .08, .012) ? v.every(p => Math.abs(p[0]) < lerpT(p[2] > 0 ? BIB : PANEL, p[1])) : ink(k, .0588, .1137, .1647, .004) && v.every(p => p[2] > 0 && Math.abs(p[0]) < .053 && p[1] > .593 && p[1] < .66);
// 刘海上画着一根根发绺线的人：减面时头顶那一块的贴图坐标多算几倍，不然直线拧成弯的、脏脏的一片（12-25）。逐个看过才写进来——weather 粗的用了发箍会破，skier、prof 用不用一样；farmer 粗的不加，鼻尖会削平、耳朵花；treedoc 细的不加，鼻翼边上拉出一个小疙瘩
const STRAND = { whisper: { hd: { uvTop: [.88, 200] }, lo: { wUV: 4, uvTop: [.86, 40] } }, weather: { hd: { uvTop: [.88, 200] } }, scientistF: { hd: { uvTop: [.88, 200] } }, scientistF2: { hd: { uvTop: [.88, 200] } }, farmer: { hd: { cut: underBib }, lo: { wUV: 8, cut: underBib } }, treedoc: { hd: { wUV: 5 } } }, strand = (id, lv) => (STRAND[id] || {})[lv] || {};
// 先保贴图大小、降 WebP 质量；还超再缩贴图
const LADDER = [{ q: 80 }, { q: 72 }, { q: 64 }, { q: 56, sharpYuv: false }, { q: 70, shrink: .75 }, { q: 64, shrink: .5 }];

// 母版有多少三角形（读 glTF 头里的 JSON）
const glbTris = f => { const b = fs.readFileSync(f), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); return j.meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + j.accessors[p.indices].count / 3, 0), 0); };
const hasLo = {};
// 单独减过面的那一份（lv = 'hd' / 'lo'）：查过对得上才用，不对就说一声、照参数减
function own(id, lv, max, kb) {
  const f = path.join(ROOT, 'art', id, lv, id + '.glb'), m = path.join(SRC, id + '.glb'); if (argv.includes('--plain') || STRAND[id] && STRAND[id][lv] || !fs.existsSync(f)) return null;   // STRAND 里单独定了的，照那个减
  const rd = p => { const b = fs.readFileSync(p); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); }, a = rd(m), j = rd(f), bones = q => q.skins[0].joints.map(i => q.nodes[i].name).join(), gait = q => ((q.scenes[0] || {}).extras || {}).gait, bytes = fs.statSync(f).size, tris = glbTris(f);
  const why = mt(f) < mt(m) ? '比母版旧' : bones(a) !== bones(j) || gait(a) !== gait(j) ? '骨头或步子和母版不一样' : j.meshes.length !== 1 || j.meshes[0].primitives.length !== 1 || !('COLOR_0' in j.meshes[0].primitives[0].attributes) ? '网格不对' : tris > max ? '面太多' : '';
  if (why) { console.log('   ' + id + ' 单独减过的 ' + lv + ' 不用：' + why); return null; }
  return { f, bytes, tris, tex: lv === 'hd' ? 1024 : 512, q: 80, hasColor: true, squeeze: bytes > kb };   // squeeze：只是没压过（面数够少），压一遍、不再减面
}
// 用单独减过的那一份：没压过的先压到上限以内（一个三角形也不减——波利船长的粗模型 251 KB，以前嫌大不用，照参数减出来头发碎成一片片、藏在里面的难过的脸露到外面）
async function take(optimize, r, tmp, kb) {
  if (!r.squeeze) { fs.copyFileSync(r.f, tmp); return r; }
  for (const st of LADDER) { const o = await optimize(r.f, tmp, { dropRest: true, minify: true, posPack: true, pos: 12, q: st.q, sharpYuv: st.sharpYuv !== false, effort: 6, tex: Math.round(r.tex * (st.shrink || 1)), texPx: 0, simplify: 1 }); Object.assign(r, { bytes: o.bytes, tris: o.tris, tex: o.tex, q: st.q }); if (o.bytes <= kb) break; }
  return r;
}

(async () => {
  const { optimize } = await import(pathToFileURL(path.join(ROOT, 'tools', 'mon3d', 'glbopt.mjs')).href), { tidy } = await import(pathToFileURL(path.join(__dirname, 'tidy.mjs')).href);
  // 不写 id：只发有配方（tools/blender/people/<id>.py）的——试验用的 dbg 之类不会被顺手发出去
  const RECIPE = path.join(ROOT, 'tools', 'blender', 'people');
  const has = id => fs.existsSync(path.join(RECIPE, (fitOf(id) ? 'fit_' + fitOf(id).toLowerCase() : id) + '.py'));
  if (!ids.length) ids = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)).filter(has) : [];
  const todo = ids.filter(id => fs.existsSync(path.join(SRC, id + '.glb')) && (force || mt(path.join(SRC, id + '.glb')) > mt(path.join(O3, rel(id)))));
  const missing = ids.filter(id => !fs.existsSync(path.join(SRC, id + '.glb')));
  if (missing.length) console.log('art/people4 里没有：' + missing.join(' ') + '（跳过）');
  let bad = 0; fs.mkdirSync(path.join(O3, 'fit'), { recursive: true });
  for (const id of todo) {
    const src = path.join(SRC, id + '.glb'), dst = path.join(O3, rel(id)), tmp = dst + '.tmp.glb';
    const n = glbTris(src), fine = n > FINE, tex0 = fine ? 1024 : 512, KB = fine ? KB1 : KB0;
    let r = loOnly ? { keep: 1 } : fine ? own(id, 'hd', HI.tris, KB) : null; if (r && r.f) await take(optimize, r, tmp, KB);
    if (!r) for (const st of LADDER) {
      const tex = Math.round(tex0 * (st.shrink || 1));
      r = await optimize(src, tmp, { dropRest: true, minify: true, posPack: true, pos: 12, q: st.q, sharpYuv: st.sharpYuv !== false, effort: 6, tex, texPx: 0, simplify: fine ? Math.min(1, HI.tris / n) : 1, err: HI.err, wSkin: HI.skin, lockEnds: true, ...(fine ? strand(id, 'hd') : {}) });
      r.q = st.q;
      if (r.bytes <= KB) break;
    }
    if (!loOnly && fine && TIDY_HD.includes(id)) { const t = await tidy(tmp, tmp, id, 'hd'); r.bytes = t.bytes; r.tris = t.tris; }
    if (!loOnly) fs.renameSync(tmp, dst);
    const dl = path.join(O3, 'lo', rel(id)); hasLo[id] = fine;
    if (fine) {
      fs.mkdirSync(path.dirname(dl), { recursive: true }); let l = own(id, 'lo', LO.tris, LO.kb); if (l) await take(optimize, l, tmp, LO.kb);
      if (!l) for (const st of LADDER) { const tex = Math.round(512 * (st.shrink || 1)); l = await optimize(src, tmp, { dropRest: true, minify: true, posPack: true, pos: 12, q: st.q, sharpYuv: st.sharpYuv !== false, effort: 6, tex, texPx: 0, simplify: LO.tris / n, err: LO.err, wSkin: LO.skin, lockEnds: true, ...strand(id, 'lo') }); if (l.bytes <= LO.kb) break; }
      { const t = await tidy(tmp, tmp, id, 'lo'); l.bytes = t.bytes; l.tris = t.tris; }
      fs.renameSync(tmp, dl); console.log('   ' + (loOnly ? id + ' ' : '') + '粗的 ' + (l.bytes / 1024).toFixed(0) + 'KB，' + l.tris + ' 三角形，贴图 ' + l.tex + (l.f ? '（单独减过的）' : ''));
    } else if (fs.existsSync(dl)) fs.unlinkSync(dl);
    if (loOnly) continue;
    if (!r.hasColor) { bad++; console.log('FAIL ' + id + ' 发布版没有 COLOR_0（描边粗细丢了）'); }
    console.log((r.bytes <= KB ? 'OK ' : 'BIG ') + id + ' ' + (fs.statSync(src).size / 1024).toFixed(0) + 'KB → ' + (r.bytes / 1024).toFixed(0) + 'KB，' + r.tris + ' 三角形，贴图 ' + r.tex + (r.f ? '（单独减过的）' : '，WebP 质量 ' + r.q));
  }
  // 索引：身高不动（index.json 原来写的就是游戏里的身高），新 id 补默认
  const IX = path.join(O3, 'index.json'), NJ = path.join(O3, 'new.json');
  const J = JSON.parse(fs.readFileSync(IX, 'utf8')); let addIx = 0;
  for (const id of ids) if (fs.existsSync(path.join(O3, rel(id)))) { if (fitOf(id)) { if (!J.fits || !J.fits[fitOf(id)]) { (J.fits = J.fits || {})[fitOf(id)] = 1; addIx++; } } else if (!J.people[id]) { J.people[id] = { h: 1.38 }; addIx++; } }
  for (const id in hasLo) { const f = fitOf(id), J1 = f ? J.fits : (J.lo = J.lo || {}), k = f || id, v = hasLo[id] ? (f ? 2 : 1) : f ? 1 : undefined; if (J1[k] !== v) { if (v) J1[k] = v; else delete J1[k]; addIx++; } }
  if (addIx) fs.writeFileSync(IX, JSON.stringify(J) + '\n');   // 没有新 id 就不碰它（不然换行符变了，git 也当它改过）
  let nw = []; try { nw = JSON.parse(fs.readFileSync(NJ, 'utf8')); } catch (e) { /* 第一次 */ }
  nw = [...new Set(nw.concat((todo.length ? todo : ids.filter(id => fs.existsSync(path.join(SRC, id + '.glb')))).filter(id => !fitOf(id))))].sort();
  fs.writeFileSync(NJ, JSON.stringify(nw) + '\n');
  console.log('new.json：' + nw.join(' '));
  if (!no2d && todo.length) {
    // 立绘和头像从发布好的模型拍（--dir assets：不换成母版）
    const H8 = S4.heads(), fits = Object.keys(J.fits || {}), newFit = todo.map(fitOf).filter(Boolean), list = todo.filter(id => !fitOf(id));
    H8.forEach(h => fits.forEach(f => { if (newFit.includes(f) || list.includes(h)) list.push(h + '+' + f); }));
    execFileSync(process.execPath, [path.join(__dirname, 'render2d.js'), ...list, '--dir', 'assets'], { stdio: 'inherit' });
  }
  if (bad) process.exitCode = 1;
})().catch(e => { console.log('FAIL ' + e.message.split('\n')[0]); process.exit(1); });
