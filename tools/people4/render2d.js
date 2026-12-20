// 回声岛 · 从人物的 3D 模型拍立绘和头像（不再从原画裁）：assets/people2d/<id>.webp（400×560，透明底）、<id>_p.webp（224 圆头像，淡青色底）
// id 写 boy+farm = 男孩穿背带裤 → assets/people2d/fit/boy-farm.webp、boy-farm_p.webp（衣柜、对话头像用，wardrobe.js）
// 用法：node tools/people4/render2d.js <id …> [--dir art/people4] [--out assets/people2d] [--yaw 15] [--force]
//   只认新模型的 id（new.json 或 art/people4 里有的），别的要加 --force（会盖掉老图）
//   --dir：模型从哪儿拿（默认 art/people4 里的新模型；--dir assets 用已经发布的 assets/people3d）
// 游戏只认文件名：monsters.js 按 people2d/<id>_p.webp 找头像，people.js 的 portrait() / standing() 也是这两个名字
const path = require('path'), fs = require('fs'), { createRequire } = require('module'), S = require('./srv');
const { chromium } = require(path.join(S.ROOT, 'node_modules', 'playwright'));
const GT = process.env.GLTF_TRANSFORM || 'D:/Claude/tools/gltf/node_modules/@gltf-transform/cli/bin/cli.js';
const sharp = createRequire(path.join(path.resolve(GT, '..', '..', '..', '..'), '_.js'))('sharp');
const argv = process.argv.slice(2), opt = {}, ids = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--force') opt.force = 1; else if (a.startsWith('--')) opt[a.slice(2)] = argv[++i]; else ids.push(...a.split(',')); }

async function render(base, p, id, kind) {
  await p.goto(base + '/tools/people4/render2d.html?' + new URLSearchParams({ id, kind, yaw: opt.yaw || (kind === 'stand' ? 15 : 28), dpr: 2 }));
  await p.waitForFunction(() => window.R2D && R2D.ready, null, { timeout: 60000 });
  const r = await p.evaluate(() => window.R2D); if (r.err) throw new Error(id + '：' + r.err); if (!r.model) throw new Error(id + '：没读到 3D 模型');
  return p.locator('#gl').screenshot({ omitBackground: true });
}

(async () => {
  if (!ids.length) { console.log('要写人物编号：node tools/people4/render2d.js boy girl'); process.exit(1); }
  // 只拍新模型（new.json 里的、或 art/people4 里有母版的）：写错 id 会把老立绘盖掉，要盖就加 --force
  if (!('force' in opt)) {
    let nw = []; try { nw = JSON.parse(fs.readFileSync(path.join(S.ROOT, 'assets', 'people3d', 'new.json'), 'utf8')); } catch (e) { /* 还没有 */ }
    const bad = ids.filter(id => !id.includes('+') && !nw.includes(id) && !fs.existsSync(path.join(S.ROOT, 'art', 'people4', id + '.glb')));
    if (bad.length) { console.log('FAIL 这些不是新模型（不在 new.json、art/people4 里也没有）：' + bad.join(' ') + '；真要拍（会盖掉老图）加 --force'); process.exit(1); }
  }
  const out = path.resolve(S.ROOT, opt.out || 'assets/people2d'); fs.mkdirSync(out, { recursive: true });
  const { s, base } = await S.serve({ dir: opt.dir === 'assets' ? '__none__' : (opt.dir || 'art/people4') });
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force-color-profile=srgb'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1 })).newPage(); let bad = 0;
  p.on('pageerror', e => { console.log('  [err]', e.message.slice(0, 300)); });
  for (const id of ids) {
    const nm = id.includes('+') ? 'fit/' + id.replace('+', '-') : id; fs.mkdirSync(path.dirname(path.join(out, nm)), { recursive: true });
    try {
      // 全身：拍 2 倍大再缩，边缘干净
      const st = await render(base, p, id, 'stand');
      await sharp(st).resize(400, 560, { kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 92, smartSubsample: true }).toFile(path.join(out, nm + '.webp'));
      // 头像：圆的，淡青色的底（和老头像一样）
      const S2 = 224, pt = await render(base, p, id, 'portrait');
      const face = await sharp(pt).resize(S2, S2, { kernel: 'lanczos3' }).png().toBuffer();
      const bg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="224" height="224"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f6f3"/><stop offset="1" stop-color="#b9e0da"/></linearGradient></defs><circle cx="112" cy="112" r="112" fill="url(#g)"/></svg>');
      const mask = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="224" height="224"><circle cx="112" cy="112" r="111" fill="#fff"/></svg>');
      const flat = await sharp(bg).composite([{ input: face }]).png().toBuffer();
      await sharp(flat).composite([{ input: mask, blend: 'dest-in' }]).webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(out, nm + '_p.webp'));
      console.log('OK ' + id + ' → ' + path.relative(S.ROOT, path.join(out, nm + '.webp')) + '、_p.webp');
    } catch (e) { bad++; console.log('FAIL ' + id + ' ' + e.message.split('\n')[0]); }
  }
  await b.close(); s.close(); if (bad) process.exitCode = 1;
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
