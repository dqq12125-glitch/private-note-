// 回声岛 · 发布 Blender 做的新人物（母版 art/people4/<id>.glb，tools/blender/person.py 出的）
//   → assets/people3d/<id>.glb（meshopt + WebP，保住 COLOR_0 的描边粗细，不减面）：细的，主角、对战里的训练师、正在跟前的人用
//   → assets/people3d/lo/<id>.glb：同一个人减过面、贴图小一半，地图上远一点的人用（面多的新模型才有；index.json 的 lo / fits = 2 记着谁有）
//   → assets/people3d/index.json（身高照旧，没有的新 id 补 1.38）、assets/people3d/new.json（哪些 id 已经是新模型）
//   → 从发布好的模型拍 assets/people2d/<id>.webp（400×560）和 <id>_p.webp（224 圆头像），render2d.js
//   换的衣服 fitFarm → assets/people3d/fit/farm.glb、index.json 的 fits，再给 8 张能当主角的脸都拍穿上的样子；重做了哪张脸，也把它穿每套衣服的图重拍
// 用法：node tools/people4/publish.js [id …] [--force] [--no2d]
//   不写 id = art/people4 里有的、有配方的、比发布版新的；--force 不看新旧
// 规矩：不删任何老文件——没重建的 id 照旧用老模型和老图（游戏里新老混着没关系）
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), SRC = path.join(ROOT, 'art', 'people4'), O3 = path.join(ROOT, 'assets', 'people3d');
const argv = process.argv.slice(2), force = argv.includes('--force'), no2d = argv.includes('--no2d');
let ids = argv.filter(a => !a.startsWith('--')).flatMap(a => a.split(','));
const S4 = require('./srv'), FIT = /^fit([A-Z]\w*)$/, fitOf = id => { const m = FIT.exec(id); return m ? m[1][0].toLowerCase() + m[1].slice(1) : ''; }, rel = id => (fitOf(id) ? 'fit/' + fitOf(id) : id) + '.glb';
const mt = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
// 第三版的人（高清重画图做的，母版五六万面）：细的减到 2.6 万（放大到脸和母版看不出区别）、贴图 1024，粗的 512 和七千面；老做法的人（几千面）只有一份，贴图 512、110 KB
const FINE = 20000, KB0 = 110 * 1024, KB1 = 480 * 1024, HI = { tris: 26000, err: .002 }, LO = { tris: 7000, err: .03, kb: 110 * 1024 };
// 先保贴图大小、降 WebP 质量；还超再缩贴图
const LADDER = [{ q: 80 }, { q: 72 }, { q: 64 }, { q: 56, sharpYuv: false }, { q: 70, shrink: .75 }, { q: 64, shrink: .5 }];

// 母版有多少三角形（读 glTF 头里的 JSON）
const glbTris = f => { const b = fs.readFileSync(f), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); return j.meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + j.accessors[p.indices].count / 3, 0), 0); };
const hasLo = {};

(async () => {
  const { optimize } = await import(pathToFileURL(path.join(ROOT, 'tools', 'mon3d', 'glbopt.mjs')).href);
  // 不写 id：只发有配方（tools/blender/people/<id>.py）的——试验用的 dbg 之类不会被顺手发出去
  const RECIPE = path.join(ROOT, 'tools', 'blender', 'people');
  const fitsPy = fs.existsSync(path.join(RECIPE, 'fits.py')) ? fs.readFileSync(path.join(RECIPE, 'fits.py'), 'utf8') : '', has = id => (fitOf(id) ? new RegExp('^def ' + fitOf(id) + '\\(', 'm').test(fitsPy) : fs.existsSync(path.join(RECIPE, id + '.py')));
  if (!ids.length) ids = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)).filter(has) : [];
  const todo = ids.filter(id => fs.existsSync(path.join(SRC, id + '.glb')) && (force || mt(path.join(SRC, id + '.glb')) > mt(path.join(O3, rel(id)))));
  const missing = ids.filter(id => !fs.existsSync(path.join(SRC, id + '.glb')));
  if (missing.length) console.log('art/people4 里没有：' + missing.join(' ') + '（跳过）');
  let bad = 0; fs.mkdirSync(path.join(O3, 'fit'), { recursive: true });
  for (const id of todo) {
    const src = path.join(SRC, id + '.glb'), dst = path.join(O3, rel(id)), tmp = dst + '.tmp.glb';
    const n = glbTris(src), fine = n > FINE, tex0 = fine ? 1024 : 512, KB = fine ? KB1 : KB0;
    let r = null;
    for (const st of LADDER) {
      const tex = Math.round(tex0 * (st.shrink || 1));
      r = await optimize(src, tmp, { dropRest: true, minify: true, posPack: true, pos: 12, q: st.q, sharpYuv: st.sharpYuv !== false, effort: 6, tex, texPx: 0, simplify: fine ? Math.min(1, HI.tris / n) : 1, err: HI.err });
      r.q = st.q;
      if (r.bytes <= KB) break;
    }
    fs.renameSync(tmp, dst);
    const dl = path.join(O3, 'lo', rel(id)); hasLo[id] = fine;
    if (fine) {
      fs.mkdirSync(path.dirname(dl), { recursive: true }); let l = null;
      for (const st of LADDER) { const tex = Math.round(512 * (st.shrink || 1)); l = await optimize(src, tmp, { dropRest: true, minify: true, posPack: true, pos: 12, q: st.q, sharpYuv: st.sharpYuv !== false, effort: 6, tex, texPx: 0, simplify: LO.tris / n, err: LO.err }); if (l.bytes <= LO.kb) break; }
      fs.renameSync(tmp, dl); console.log('   粗的 ' + (l.bytes / 1024).toFixed(0) + 'KB，' + l.tris + ' 三角形，贴图 ' + l.tex);
    } else if (fs.existsSync(dl)) fs.unlinkSync(dl);
    if (!r.hasColor) { bad++; console.log('FAIL ' + id + ' 发布版没有 COLOR_0（描边粗细丢了）'); }
    console.log((r.bytes <= KB ? 'OK ' : 'BIG ') + id + ' ' + (fs.statSync(src).size / 1024).toFixed(0) + 'KB → ' + (r.bytes / 1024).toFixed(0) + 'KB，' + r.tris + ' 三角形，贴图 ' + r.tex + '，WebP 质量 ' + r.q);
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
