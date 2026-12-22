// 回声岛 · 验收图 art/_sheet_<id>.jpg：原画 | 正面 | 侧面 | 背面 | 脸部特写 | 行走 | 远看（和 art/_sheet_guard.jpg 同一个排法）
// 用法：node tools/people4/card.js <id …> [--dir assets] [--out art] [--cmp 另一位] [--tag 尾巴]
//   不写 --dir = 看 art/people4 的母版；--dir assets = 看发布好的（近看用细的，远看用粗的）
//   --cmp kid：在特写右边再放一格另一位的正面（换色的人看和原来那位分不分得开）
const path = require('path'), fs = require('fs'), S = require('./srv');
const { chromium } = require(path.join(S.ROOT, 'node_modules', 'playwright'));
const CUT = process.env.ECHO_CUT || 'C:/Claude/echo-island/art/people/cut';
const NAME = { kid2: '男孩（绿 T 恤）', kidF2: '女孩（黄毛衣）', student2: '男学生  Jay', studentF2: '女学生（绿校服）', grannyT: '海龟奶奶  Granny Turtle', momC: '格林太太  Mrs Green', uncle: '叔叔（绿夹克）', tourB: '游客（蓝帽子）', swimmer2: '游泳的男孩（红）', swimmerF2: '游泳的女孩（青）', skier2: '滑雪的人（蓝）', skierF2: '滑雪的人  女（紫）', scientistF2: '女科学家（紫衬衫）', rangerF2: '护林员  女（蓝）' };
const argv = process.argv.slice(2), opt = {}, ids = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = argv[++i]; else ids.push(...a.split(',')); }
const BG = '#f6f7f1', MID = 880;

// 在 tools/people3d.html 里拍：同一套模型、材质、描边、灯
const joints = id => { for (const d of [opt.dir && opt.dir !== 'assets' ? opt.dir : 'art/people4', 'art/people4', '../mon/art/people4']) { try { return JSON.parse(fs.readFileSync(path.join(path.resolve(S.ROOT, d), id + '.json'), 'utf8')).joints; } catch (e) { /* 换一处找 */ } } return null; };
async function shots(p, id, lo) {
  return p.evaluate(async ({ id, lo, BG, JN }) => {
    const { T, renderer, scene, cam } = P3D, P3 = EchoPeople3D, PP = EchoPeople, out = {}; renderer.setPixelRatio(1); renderer.setScissorTest(false); P3D.V.forEach(v => { v.inst.root.visible = false; });
    scene.children.forEach(o => { if (o.isMesh) o.visible = false; }); const sun = scene.children.find(o => o.isDirectionalLight);
    const look = Object.assign({}, PP.MODELS[id] || PP.LOOKS.boy, { id }), mk = async lod => { const i = P3.create(look, { seed: .2, lod }); await i.ready; scene.add(i.root); i.root.visible = false; return i; };
    const shot = (i, w, h, yaw, y0, y1, x0 = 0) => {   // 画面里从身高的 y0 到 y1（1 = 头顶）
      const H = i.height, yw = yaw * Math.PI / 180, half = (y1 - y0) * H / 2, d = half / Math.tan(cam.fov * Math.PI / 360), ty = (y0 + y1) / 2 * H; renderer.setSize(w, h); cam.aspect = w / h;
      cam.position.set(-Math.sin(yw) * d + Math.cos(yw) * x0, ty, Math.cos(yw) * d + Math.sin(yw) * x0); cam.lookAt(Math.cos(yw) * x0, ty, Math.sin(yw) * x0); cam.updateProjectionMatrix(); sun.position.set(cam.position.x * .6 - Math.cos(yw) * 5, 11, cam.position.z * .6 - Math.sin(yw) * 5);
      renderer.setViewport(0, 0, w, h); renderer.setClearColor(new T.Color(BG), 1); renderer.clear(); i.root.visible = true; i.root.updateMatrixWorld(true); renderer.render(scene, cam); i.root.visible = false; return renderer.domElement.toDataURL('image/png');
    };
    const a = await mk('hd'); if (!a.model) return null; a.set({ yaw: 0, moving: false, speed: 0, state: '', snap: true }); for (let k = 0; k < 90; k++) a.tick(1 / 120);
    // 原画站姿：骨头静止时都不转；发布版压过顶点（反矩阵里带着放缩），不能用 skeleton.pose()
    const rest = i => { Object.values(i.bones).forEach(b => b.quaternion.identity()); if (JN) i.bones.hips.position.fromArray(JN.hips); i.root.updateMatrixWorld(true); }, E = .015;
    out.stand = shot(a, 440, 880, 0, -E, 1 + E); out.face = shot(a, 670, 880, 0, .72, 1.03); out.face35 = shot(a, 670, 880, 35, .72, 1.03);
    rest(a); out.front = shot(a, 1000, 1760, 0, -E, 1 + E); out.side = shot(a, 520, 1760, 90, -E, 1 + E); out.back = shot(a, 1000, 1760, 180, -E, 1 + E);
    a.set({ moving: true, speed: 1.9 }); const cyc = P3.cycle(id, 1.9); for (let t = 0; t < 2 + cyc * .3; t += 1 / 120) a.tick(1 / 120); out.walk = shot(a, 960, 1760, 40, -E, 1 + E); out.tris = a.tris;
    const b = lo ? await mk('lo') : a; b.set({ yaw: 0, moving: false, speed: 0, state: '', snap: true }); for (let k = 0; k < 90; k++) b.tick(1 / 120); out.far = [0, 90, 180].map(y => shot(b, 60, 100, y, -E, 1 + E)); out.lo = b.tris; return out;
  }, { id, lo, BG, JN: joints(id) });
}
const b64 = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');

(async () => {
  const out = path.resolve(S.ROOT, opt.out || 'art'), pub = opt.dir === 'assets'; fs.mkdirSync(out, { recursive: true });
  const { s, base } = await S.serve({ dir: pub ? '__none__' : opt.dir }), J = JSON.parse(fs.readFileSync(path.join(S.ROOT, 'assets/people3d/index.json'), 'utf8'));
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force-color-profile=srgb'] }), c = await b.newContext({ viewport: { width: 3327, height: 1204 } });
  for (const id of ids) {
    const p = await c.newPage(); p.on('pageerror', e => console.log('  [err]', e.message.slice(0, 300))); await p.goto(base + '/tools/people3d.html?sheet=turn&size=20&dpr=1&only=' + id); await p.waitForFunction(() => window.P3D && P3D.ready, null, { timeout: 90000 });
    const r = await shots(p, id, pub && J.lo && J.lo[id]), q = opt.cmp ? await shots(p, opt.cmp, false) : null; await p.close(); if (!r) { console.log('FAIL ' + id + ' 没读到模型'); process.exitCode = 1; continue; }
    // 原画：裁到人，和模型一样高
    const art = path.join(CUT, id + '.png'), col = (t, w, im, x = '') => `<div class="c" style="width:${w}px"><b>${t}</b><div class="i">${im}${x}</div></div>`, img = (u, h = MID) => `<img src="${u}" style="height:${h}px">`, n = v => v.toLocaleString('en-US');
    const html = `<meta charset="utf-8"><style>body{margin:0;background:${BG};width:3327px;height:1204px;font-family:"Microsoft YaHei";color:#16263f;position:relative}h1{position:absolute;left:48px;top:38px;margin:0;font-size:46px;line-height:60px;border-left:13px solid #c18a3f;padding-left:24px;white-space:pre}.r{position:absolute;right:57px;top:50px;font-size:30px;color:#5a6d8a;white-space:pre}.l{position:absolute;left:48px;right:48px;top:133px;border-top:3px solid #16263f}.f{position:absolute;left:48px;right:48px;top:1124px;border-top:2px solid #a9b6c8;padding-top:18px;font-size:25px;color:#44597a;display:flex;justify-content:space-between}.f b{color:#16263f}.w{position:absolute;left:48px;top:160px;display:flex;height:940px}.c{border-right:2px solid #d3d8dc;text-align:center;box-sizing:border-box;overflow:hidden}.c:last-child{border:0}.c b{display:block;font-size:29px;line-height:50px;color:#44597a}.i{height:880px;display:flex;justify-content:center;align-items:center;position:relative;margin-top:8px}.i img{flex:none}</style>
<h1>回声岛    /    ${NAME[id] || id}</h1><div class="r">岛民模型    /    ${id}</div><div class="l"></div><div class="w">
${col('原画', q ? 440 : 515, '<canvas id="art" style="height:880px"></canvas>')}${col('正面', q ? 440 : 515, img(r.front))}${col('侧面', 265, img(r.side))}${col('背面', q ? 440 : 515, img(r.back))}${col('脸部特写', q ? 560 : 696, img(r.face))}${q ? col('原来那位', 440, img(q.front)) : ''}${col('行走', 485, img(r.walk))}${col('远看', 160, `<div>${r.far.map(u => `<img src="${u}" style="display:block;margin:0 auto 110px">`).join('')}<span style="font-size:22px;color:#5a6d8a">约 100 像素</span></div>`)}</div>
<div class="f"><span>正侧背采用原画站姿    /    行走与远看采用游戏动作    /    ${pub ? '发布版' : '母版'}</span><b>近看 ${n(r.tris)} 面    ·    远看 ${n(r.lo)} 面    ·    15 根骨骼</b></div>`;
    const t = await c.newPage(); await t.setContent(html); await t.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const a = document.createElement('canvas'); a.width = i.width; a.height = i.height; const g = a.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let y = 0; y < i.height; y++) for (let x = 0; x < i.width; x++) if (d[(y * i.width + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const m = Math.round((y1 - y0) * .015), v = document.getElementById('art'); v.width = x1 - x0 + 1; v.height = y1 - y0 + 1 + 2 * m; v.getContext('2d').drawImage(i, -x0, m - y0); await Promise.all([...document.images].map(e => e.decode())); }, b64(art));
    const f = path.join(out, `_sheet_${id}${opt.tag ? '_' + opt.tag : ''}.jpg`); await t.screenshot({ path: f, type: 'jpeg', quality: 90 }); await t.close(); console.log(f, r.tris + ' 面');
  }
  await b.close(); s.close();
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
