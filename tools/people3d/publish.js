// 把绑好骨头的人物（art/people/rig/<id>.glb，rig.py 出的）压成游戏里用的：
//   assets/people3d/<id>.glb + index.json（每个人多高）、assets/people2d/<id>.webp（全身立绘，透明底）、<id>_p.webp（圆头像）
//   node tools/people3d/publish.js [id …] [--force]     不写 id = 全部；只做有变化的
// 原画和母版不进仓库：不在这个目录底下就用环境变量 ECHO_ART 指给它（另一份检出里的 art/people）
// 压缩用 tools/mon3d/glbopt.mjs（和怪兽同一套），立绘和头像从抠好的原画（art/people/cut/<id>.png，1024 见方，人高占 92%，脚底在下面 4%）裁
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process'), { createRequire } = require('module');
const ROOT = path.join(__dirname, '..', '..'), P = (...a) => path.join(ROOT, ...a), ART = process.env.ECHO_ART || P('art/people');
const GT = process.env.GLTF_TRANSFORM || 'D:/Claude/tools/gltf/node_modules/@gltf-transform/cli/bin/cli.js', sharp = createRequire(path.join(path.resolve(GT, '..', '..', '..', '..'), '_.js'))('sharp');
const argv = process.argv.slice(2), force = argv.includes('--force'), only = argv.filter(a => !a.startsWith('--'));
// 每个人在大地图里多高（一格 = 1；含帽子和头发）。没写的：大人 1.38
const TALL = {
  boy: 1.24, girl: 1.22, boy_b: 1.24, girl_b: 1.22, leo: 1.25, mia: 1.21, kai: 1.22, student: 1.26, studentF: 1.23, tr0: 1.16, tr1: 1.14, tr2: 1.27, tr3: 1.24, tr5: 1.23,
  kid: 1.03, kidF: 1.01, lily: 1.0, granny: 1.2, grandpa: 1.3, mom: 1.34, prof: 1.36, nurse: 1.34, msli: 1.34, chefmei: 1.36, weather: 1.34, swimmerF: 1.34, gruntF: 1.32,
  whisper: 1.4, champion: 1.4, master2: 1.36, master3: 1.4, guard: 1.44, strong: 1.46, gale: 1.4, chef: 1.46, octo: 1.36,
  sisP: 1.03, sisB: 1.18, kid2: 1.03, kidF2: 1.01, student2: 1.26, studentF2: 1.23, grannyB: 1.2, grannyT: 1.2, aunt: 1.34, momR: 1.34, momB: 1.34, momC: 1.34, dadG: 1.44,
  scientistF: 1.34, scientistF2: 1.34, painterF: 1.34, policeF: 1.34, rangerF: 1.34, rangerF2: 1.34, skierF: 1.34, skierF2: 1.34, minerF: 1.34, athleteF: 1.34, farmerF: 1.34, swimmerF2: 1.34,
};
const BIG = { boy: 1, girl: 1, boy_b: 1, girl_b: 1, leo: 1, mia: 1, prof: 1, mom: 1 };   // 镜头常在跟前的几个：贴图大一档
const mt = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };

(async () => {
  const rig = path.join(ART, 'rig'), o3 = P('assets/people3d'), o2 = P('assets/people2d'); [o3, o2].forEach(d => fs.mkdirSync(d, { recursive: true }));
  const all = fs.readdirSync(rig).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)).filter(i => !/^fit[A-Z]/.test(i)).sort(), ids = only.length ? only : all, self = mt(__filename);
  // 换装：衣服（没有头的身子）和只有头的画，fit.py 做好放在 art/people/fit
  const fdir = path.join(ART, 'fit'), fix = path.join(fdir, 'fit.json'), FX = mt(fix) ? JSON.parse(fs.readFileSync(fix, 'utf8')) : null, f3 = path.join(o3, 'fit'), f2 = path.join(o2, 'fit'); [f3, f2].forEach(d => fs.mkdirSync(d, { recursive: true }));
  const opts = big => ({ tex: big ? 1024 : 768, q: 82, sharpYuv: true, pos: 12, posPack: true, nrm: 8, uv: 12, simplify: big ? 1 : .72, err: .0012, wUV: 1, minify: true });
  // 1. 模型
  const jobs = ids.filter(i => force || mt(path.join(rig, i + '.glb')) > mt(path.join(o3, i + '.glb'))).map(id => ({ id, src: path.join(rig, id + '.glb'), dst: path.join(o3, id + '.glb'), opts: opts(BIG[id]) }));
  if (FX && !only.length) Object.keys(FX.fits).forEach(k => { const src = path.join(fdir, k + '.glb'), dst = path.join(f3, k + '.glb'); if (force || mt(src) > mt(dst)) jobs.push({ id: 'fit/' + k, src, dst, opts: opts(0) }); });
  const N = Math.min(4, jobs.length), kb = {};
  await Promise.all([...Array(N)].map((_, k) => new Promise(res => {
    const f = path.join(os.tmpdir(), 'people3d-' + process.pid + '-' + k + '.json'); fs.writeFileSync(f, JSON.stringify(jobs.filter((_, i) => i % N === k)));
    const c = spawn(process.execPath, [P('tools/mon3d/glbopt.mjs'), '--batch', f], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = '';
    c.stdout.on('data', d => { s += d; }); c.on('close', () => { fs.unlinkSync(f); s.split('\n').filter(Boolean).forEach(l => { const r = JSON.parse(l); kb[r.id] = r; if (!r.ok) { console.log('!! ' + r.id + ' ' + r.err); process.exitCode = 1; } }); res(); });
  })));
  // 2. 立绘和头像
  let n2 = 0;
  for (const id of ids) {
    const src = path.join(ART, 'cut', id + '.png'), a = path.join(o2, id + '.webp'), b = path.join(o2, id + '_p.webp'); if (!mt(src)) continue;
    if (!force && mt(a) > Math.max(mt(src), self) && mt(b) > Math.max(mt(src), self)) continue;
    const J = JSON.parse(fs.readFileSync(path.join(rig, id + '.json'), 'utf8')), y = v => 1024 * (.96 - .92 * v); n2++;
    // 全身：5 : 7 的一张，脚贴着底
    await sharp(src).extract({ left: 146, top: 0, width: 731, height: 1024 }).resize(400, 560).webp({ quality: 86, alphaQuality: 90 }).toFile(a);
    // 头像：从头顶到锁骨下面一点，圆的，淡青色的底
    const hi = y((J.top ? J.top[1] : .99) + .035), lo = y(J.neckb[1] - .075), w = Math.round(lo - hi), cx = 512 + Math.round(1024 * .92 * (J.cx || 0)), S = 224;
    const ext = await sharp(src).extend({ top: 60, bottom: 0, left: 0, right: 0, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();   // 分两步：sharp 一条链里先裁后补，次序不是写的次序
    const face = await sharp(ext).extract({ left: Math.max(0, cx - (w >> 1)), top: Math.max(0, Math.round(hi) + 60), width: w, height: w }).resize(S, S).png().toBuffer();
    const bg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + S + '" height="' + S + '"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f6f3"/><stop offset="1" stop-color="#b9e0da"/></linearGradient></defs><circle cx="112" cy="112" r="112" fill="url(#g)"/></svg>');
    const mask = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + S + '" height="' + S + '"><circle cx="112" cy="112" r="111" fill="#fff"/></svg>');
    const flat = await sharp(bg).composite([{ input: face }]).png().toBuffer();
    await sharp(flat).composite([{ input: mask, blend: 'dest-in' }]).webp({ quality: 84, alphaQuality: 90 }).toFile(b);
  }
  if (FX && !only.length) for (const n of Object.keys(FX.fits).concat(Object.keys(FX.heads).map(i => 'h_' + i))) {
    const src = path.join(fdir, n + '.png'), dst = path.join(f2, n + '.webp'); if (!force && mt(dst) > Math.max(mt(src), self)) continue; n2++;
    await sharp(src).extract({ left: 146, top: 0, width: 731, height: 1024 }).resize(400, 560).webp({ quality: 86, alphaQuality: 90 }).toFile(dst);
  }
  // 3. 索引
  const people = {}; fs.readdirSync(o3).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)).sort().forEach(id => { people[id] = { h: TALL[id] || 1.38 }; });
  fs.writeFileSync(path.join(o3, 'index.json'), JSON.stringify(FX ? { v: 1, people, fits: FX.fits, heads: FX.heads } : { v: 1, people }) + '\n');
  const sum = d => fs.readdirSync(d).reduce((s, f) => { const q = fs.statSync(path.join(d, f)); return s + (q.isDirectory() ? 0 : q.size); }, 0) / 1048576, t = Object.values(kb).filter(r => r.ok);
  console.log('模型 ' + t.length + ' 个' + (t.length ? '（平均 ' + Math.round(t.reduce((s, r) => s + r.bytes, 0) / t.length / 1024) + 'KB、' + Math.round(t.reduce((s, r) => s + r.tris, 0) / t.length) + ' 个三角形）' : '') + '，立绘 ' + n2 + ' 个；一共 ' + Object.keys(people).length + ' 人，' + sum(o3).toFixed(1) + 'MB + ' + sum(o2).toFixed(1) + 'MB');
})();
