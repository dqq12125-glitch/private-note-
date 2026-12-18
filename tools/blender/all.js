// 回声岛 · 批量并行建模脚本：多进程（核心数一半、低优先级）跑 make.py，支持断点续建、--changed、汇总表、总览拼图与翻页 HTML
// 用法：
//   node tools/blender/all.js                          续建 tools/blender/mons/*.py（已生成的跳过）
//   node tools/blender/all.js --changed                只重做源码比 glb 新的（加 --kit 时连 kit/*.py 改动一起算）
//   node tools/blender/all.js --force                  全部重做
//   node tools/blender/all.js sprouty emberpup         只建指定的几只
//   node tools/blender/all.js --jobs 4 --out art/mon4 [--mons-dir <目录>] [--tex 512] [--no-anim] [--webp] [--sheet-only] [--no-sheet]
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const http = require('http');
const { spawn } = require('child_process');

const HERE = __dirname;
const ROOT = path.resolve(HERE, '..', '..');
const MAIN_ART = 'C:/Claude/echo-island/art';
const DEFAULT_BLENDER = process.env.BLENDER || 'D:/Claude/tools/blender-5.2.1-windows-x64/blender.exe';

// ---------- 命令行解析 ----------
function parseArgs(argv) {
  const opt = {
    ids: [],
    monsDir: path.join(HERE, 'mons'),
    outDir: path.join(ROOT, 'art', 'mon4'),
    artDir: null,
    blender: DEFAULT_BLENDER,
    jobs: Math.max(1, Math.floor(os.cpus().length / 2)),
    changed: false,
    kit: false,
    force: false,
    tex: null,
    noAnim: false,
    webp: false,
    noSheet: false,
    sheetOnly: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--mons-dir' && i + 1 < argv.length) opt.monsDir = absPath(argv[++i]);
    else if (a === '--out' && i + 1 < argv.length) opt.outDir = absPath(argv[++i]);
    else if (a === '--art-dir' && i + 1 < argv.length) opt.artDir = absPath(argv[++i]);
    else if (a === '--blender' && i + 1 < argv.length) opt.blender = argv[++i];
    else if (a === '--jobs' && i + 1 < argv.length) opt.jobs = Math.max(1, +argv[++i] || 1);
    else if (a === '--tex' && i + 1 < argv.length) opt.tex = +argv[++i] || null;
    else if (a === '--changed') opt.changed = true;
    else if (a === '--kit') opt.kit = true;
    else if (a === '--force') opt.force = true;
    else if (a === '--no-anim') opt.noAnim = true;
    else if (a === '--webp') opt.webp = true;
    else if (a === '--no-sheet') opt.noSheet = true;
    else if (a === '--sheet-only') opt.sheetOnly = true;
    else if (a === '-h' || a === '--help') opt.help = true;
    else if (a.startsWith('-')) { console.error('不认识的参数：' + a); process.exit(2); }
    else opt.ids.push(a);
  }
  return opt;
}

const absPath = p => (path.isAbsolute(p) ? p : path.join(ROOT, p));
const mtime = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
const fsize = f => { try { return fs.statSync(f).size; } catch (e) { return 0; } };

function loadDex() {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'dex.js'), 'utf8');
    const ctx = { window: {} };
    vm.runInNewContext(src, ctx);
    return ctx.window.DEX || { byId: {} };
  } catch (e) { return { byId: {} }; }
}

function findArt(id, customArtDir) {
  const candIds = id.startsWith('test_') ? [id, id.slice(5)] : [id];
  const dirs = [];
  if (customArtDir) dirs.push([customArtDir, ['.png', '.webp', '.jpg']]);
  dirs.push(
    [path.join(ROOT, 'art', 'gemini', 'cut2'), ['.png']],
    [path.join(MAIN_ART, 'gemini', 'cut2'), ['.png']],
    [path.join(ROOT, 'art', 'gemini', 'cut'), ['.png']],
    [path.join(MAIN_ART, 'gemini', 'cut'), ['.png']],
    [path.join(ROOT, 'assets', 'mon2d'), ['.webp']]
  );
  for (const cid of candIds) {
    for (const [d, exts] of dirs) {
      for (const ext of exts) {
        const p = path.join(d, cid + ext);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return null;
}

// 计算 kit/*.py 与 make.py 的最新修改时间
function latestKitMtime() {
  let latest = mtime(path.join(HERE, 'make.py'));
  const kitDir = path.join(HERE, 'kit');
  if (fs.existsSync(kitDir)) {
    for (const f of fs.readdirSync(kitDir)) {
      if (f.endsWith('.py')) latest = Math.max(latest, mtime(path.join(kitDir, f)));
    }
  }
  return latest;
}

// 发现待建脚本列表
function discoverScripts(opt) {
  if (opt.ids.length) {
    return opt.ids.map(raw => {
      if (raw.endsWith('.py') && fs.existsSync(absPath(raw))) {
        return { id: path.basename(raw, '.py'), script: absPath(raw) };
      }
      return { id: raw, script: path.join(opt.monsDir, raw + '.py') };
    });
  }
  if (!fs.existsSync(opt.monsDir)) return [];
  return fs.readdirSync(opt.monsDir)
    .filter(f => f.endsWith('.py') && !f.startsWith('_'))
    .sort()
    .map(f => ({ id: f.slice(0, -3), script: path.join(opt.monsDir, f) }));
}

// ---------- 并行运行 Blender make.py（低优先级 + 按 PID 安全回收） ----------
const activePids = new Set();
process.on('SIGINT', () => {
  console.log('\n收到中断信号，正在停止本脚本启动的 Blender 进程...');
  for (const pid of activePids) {
    try { process.kill(pid); } catch (e) { /* 已退出 */ }
  }
  process.exit(130);
});

function runOneBlender(item, opt) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const args = ['-b', '--factory-startup', '--python', path.join(HERE, 'make.py'), '--', '--out', opt.outDir, '--script', item.script];
    if (opt.tex) args.push('--tex', String(opt.tex));
    if (opt.noAnim) args.push('--no-anim');
    if (opt.webp) args.push('--webp');

    const child = spawn(opt.blender, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    if (child.pid) {
      activePids.add(child.pid);
      try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* 忽略权限或已结束 */ }
    }
    let out = '', err = '';
    child.stdout.on('data', d => { out += d; if (out.length > 200000) out = out.slice(-100000); });
    child.stderr.on('data', d => { err += d; if (err.length > 200000) err = err.slice(-100000); });
    child.on('error', e => {
      if (child.pid) activePids.delete(child.pid);
      resolve({ id: item.id, ok: false, err: e.message, log: out + '\n' + err, sec: (Date.now() - t0) / 1000 });
    });
    child.on('close', code => {
      if (child.pid) activePids.delete(child.pid);
      const sec = (Date.now() - t0) / 1000;
      const glbPath = path.join(opt.outDir, item.id + '.glb');
      const jsonPath = path.join(opt.outDir, item.id + '.json');
      if (code === 0 && fsize(glbPath) > 0 && fs.existsSync(jsonPath)) {
        try {
          const info = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
          resolve({ id: item.id, ok: true, info, sec });
          return;
        } catch (e) {
          resolve({ id: item.id, ok: false, err: 'json 解析失败：' + e.message, log: out + '\n' + err, sec });
          return;
        }
      }
      const tail = (err || out).split(/\r?\n/).filter(Boolean).slice(-3).join(' | ');
      resolve({ id: item.id, ok: false, err: '退出码 ' + code + (tail ? '：' + tail : ''), log: out + '\n' + err, sec });
    });
  });
}

// ---------- 生成缩略图与总览拼图（用真实游戏材质 + 战斗光） ----------
const MIME = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  json: 'application/json', glb: 'model/gltf-binary',
  png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg',
};

async function renderOverviewAndThumbs(rows, opt) {
  const built = rows.filter(r => r.status !== 'fail' && fs.existsSync(path.join(opt.outDir, r.id + '.glb')));
  if (!built.length) return { overviewFiles: [] };

  const { chromium } = require(path.join(ROOT, 'node_modules', 'playwright'));
  const thumbsDir = path.join(opt.outDir, '_thumbs');
  fs.mkdirSync(thumbsDir, { recursive: true });

  const fileMap = new Map();
  const indexIds = [];
  const items = built.map(r => {
    const id = r.id;
    const glb = path.join(opt.outDir, id + '.glb');
    const thumb = path.join(thumbsDir, id + '.jpg');
    const art = findArt(id, opt.artDir);
    fileMap.set('/assets/mon3d/' + id + '__all.glb', glb);
    indexIds.push(id + '__all');
    let artUrl = null;
    if (art) {
      artUrl = '/_art/' + id + path.extname(art).toLowerCase();
      fileMap.set(artUrl, art);
    }
    const thumbFresh = !opt.force && fsize(thumb) > 0 && mtime(thumb) >= mtime(glb);
    if (thumbFresh) fileMap.set('/_thumb/' + id + '.jpg', thumb);
    return {
      id, name: r.name, tris: r.tris, bones: r.bones, kb: r.kb,
      warns: r.warnings.length, artUrl, thumbPath: thumb,
      thumbUrl: thumbFresh ? '/_thumb/' + id + '.jpg' : null,
    };
  });

  const srv = await new Promise(res => {
    const s = http.createServer((req, resp) => {
      const rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/p.html') {
        resp.writeHead(200, { 'Content-Type': MIME.html });
        return resp.end('<!doctype html><script>window.ECHO_BASE="/"</script><script src="/vendor/three.min.js"></script><script src="/monster3d.js"></script>');
      }
      if (rel === '/assets/mon3d/index.json') {
        resp.writeHead(200, { 'Content-Type': MIME.json });
        return resp.end(JSON.stringify(indexIds));
      }
      if (rel === '/assets/mon2d/index.json') {
        resp.writeHead(200, { 'Content-Type': MIME.json });
        return resp.end('[]');
      }
      let target = fileMap.get(rel);
      if (!target) {
        const cand = path.join(ROOT, rel);
        if (cand.startsWith(ROOT)) target = cand;
      }
      if (!target) { resp.writeHead(404); return resp.end(); }
      fs.readFile(target, (e, b) => {
        if (e) { resp.writeHead(404); return resp.end(); }
        resp.writeHead(200, { 'Content-Type': MIME[path.extname(target).slice(1).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        resp.end(b);
      });
    }).listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port }));
  });

  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const overviewFiles = [];
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    await page.goto(srv.base + '/p.html');
    await page.waitForFunction(() => !!window.Mon3D);

    // 1) 为每只生成/更新三联缩略图（原画 | 新模型前45° | 新模型后45°）
    for (const it of items) {
      if (it.thumbUrl) continue;
      const dataUrl = await page.evaluate(async it => {
        const T = THREE, S = 240;
        await Mon3D.ready;
        if (!window._allR) {
          const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
          r.setSize(S, S, false); r.setClearColor(0, 0); r.toneMapping = T.NoToneMapping;
          const sc = new T.Scene();
          sc.add(new T.HemisphereLight(0xeaf6ff, 0x9fcf7a, 1.5));
          const dl = new T.DirectionalLight(0xfff1d8, 2.2); dl.position.set(-3, 7, 4); sc.add(dl);
          const cam = new T.PerspectiveCamera(30, 1, 0.05, 100);
          window._allR = { r, sc, cam };
        }
        const { r, sc, cam } = window._allR;
        const sp = { id: it.id + '__all', stage: 2, sz: 1 };
        await Mon3D.preload([sp]);
        if (!Mon3D.isLoaded(sp)) return '';
        const R = Mon3D.build(sp, { unique: true });
        if (R.acts && R.acts.idle) { R.acts.idle.play(); R.acts.idle.time = 0.25; R.mixer.update(0); }
        R.root.updateMatrixWorld(true);
        // 求包围盒居中取景
        const v = new T.Vector3();
        let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
        R.root.traverse(o => {
          if (!o.isMesh || !o.geometry || (o.material && o.material.side === T.BackSide)) return;
          if (o.isSkinnedMesh && o.skeleton) o.skeleton.update();
          const n = o.geometry.attributes.position.count, st = Math.max(1, Math.floor(n / 200));
          for (let i = 0; i < n; i += st) {
            if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(o.geometry.attributes.position, i);
            v.applyMatrix4(o.matrixWorld);
            if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x;
            if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y;
            if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z;
          }
        });
        const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
        const rad = Math.max(y1 - y0, Math.hypot(x1 - x0, z1 - z0) * 0.85, 0.7) * 0.62;
        const dist = rad / Math.tan(15 * Math.PI / 180) + Math.max(x1 - x0, z1 - z0) * 0.35;
        cam.position.set(cx, cy + dist * 0.18, cz + dist);
        cam.lookAt(cx, cy, cz);

        const c = document.createElement('canvas'); c.width = S * 3; c.height = S;
        const g = c.getContext('2d');
        g.fillStyle = '#9fc98a'; g.fillRect(0, 0, c.width, c.height);

        // 左：原画
        if (it.artUrl) {
          const im = new Image(); im.src = it.artUrl;
          await im.decode().catch(() => {});
          if (im.naturalWidth) {
            const k = Math.min((S - 20) / im.naturalWidth, (S - 20) / im.naturalHeight);
            const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
            g.drawImage(im, (S - dw) * 0.5, S - 10 - dh, dw, dh);
          }
        } else {
          g.fillStyle = '#6f9c5d'; g.fillRect(8, 8, S - 16, S - 16);
          g.fillStyle = '#e2f0d9'; g.font = '13px sans-serif'; g.fillText('无原画', S / 2 - 20, S / 2);
        }

        // 中：前 3/4；右：后 3/4
        sc.add(R.root);
        [-0.45, 2.55].forEach((yaw, k) => {
          R.root.rotation.y = yaw;
          r.render(sc, cam);
          g.drawImage(r.domElement, (k + 1) * S, 0);
        });
        sc.remove(R.root);
        Mon3D.dispose(R);
        return c.toDataURL('image/jpeg', 0.88);
      }, it);
      if (dataUrl) {
        fs.writeFileSync(it.thumbPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
        it.thumbUrl = '/_thumb/' + it.id + '.jpg';
        fileMap.set(it.thumbUrl, it.thumbPath);
      }
    }

    // 2) 把全部缩略图拼成总览大图（每张最多 40 只，防止单图过高；单页时直接叫 _overview.jpg）
    const PER_PAGE = 40;
    const pages = [];
    for (let i = 0; i < items.length; i += PER_PAGE) pages.push(items.slice(i, i + PER_PAGE));
    for (let pi = 0; pi < pages.length; pi++) {
      const chunk = pages[pi];
      const dataUrl = await page.evaluate(async ({ chunk, pi, totalPages, totalAll }) => {
        const COLS = 3, W_CELL = 600, H_IMG = 200, H_LBL = 26, GAP = 8, HEAD = 44;
        const rows = Math.ceil(chunk.length / COLS);
        const c = document.createElement('canvas');
        c.width = COLS * W_CELL + (COLS + 1) * GAP;
        c.height = HEAD + rows * (H_IMG + H_LBL) + (rows + 1) * GAP;
        const g = c.getContext('2d');
        g.fillStyle = '#0f172a'; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = '#1e293b'; g.fillRect(0, 0, c.width, HEAD);
        g.fillStyle = '#f8fafc'; g.font = 'bold 17px sans-serif';
        g.fillText('新模型总览（原画 | 正侧 | 背侧）  已建 ' + totalAll + ' 只' + (totalPages > 1 ? '  第 ' + (pi + 1) + '/' + totalPages + ' 页' : ''), 14, 28);

        for (let i = 0; i < chunk.length; i++) {
          const it = chunk[i];
          const x = GAP + (i % COLS) * (W_CELL + GAP);
          const y = HEAD + GAP + Math.floor(i / COLS) * (H_IMG + H_LBL + GAP);
          g.fillStyle = '#9fc98a'; g.fillRect(x, y, W_CELL, H_IMG);
          if (it.thumbUrl) {
            const im = new Image(); im.src = it.thumbUrl;
            await im.decode().catch(() => {});
            if (im.naturalWidth) g.drawImage(im, x, y, W_CELL, H_IMG);
          }
          g.fillStyle = it.warns ? '#78350f' : '#1e293b';
          g.fillRect(x, y + H_IMG, W_CELL, H_LBL);
          g.fillStyle = '#f8fafc'; g.font = 'bold 13px sans-serif';
          g.fillText(it.id + (it.name ? ' · ' + it.name : ''), x + 8, y + H_IMG + 17);
          g.fillStyle = '#94a3b8'; g.font = '12px sans-serif';
          const st = it.tris + ' tris · ' + it.bones + ' 骨 · ' + it.kb + ' KB' + (it.warns ? ' · ⚠' + it.warns : '');
          g.fillText(st, x + W_CELL - g.measureText(st).width - 8, y + H_IMG + 17);
        }
        return c.toDataURL('image/jpeg', 0.90);
      }, { chunk, pi, totalPages: pages.length, totalAll: items.length });

      const fname = pages.length === 1 ? '_overview.jpg' : (pi === 0 ? '_overview.jpg' : '_overview_' + (pi + 1) + '.jpg');
      const outP = path.join(opt.outDir, fname);
      fs.writeFileSync(outP, Buffer.from(dataUrl.split(',')[1], 'base64'));
      overviewFiles.push(outP);
    }
  } finally {
    await browser.close();
    srv.s.close();
  }
  return { overviewFiles };
}

// ---------- 生成 Markdown 汇总表、JSON 与交互式翻页 HTML ----------
function writeTableAndHtml(rows, opt, overviewFiles) {
  const okRows = rows.filter(r => r.status !== 'fail');
  const failRows = rows.filter(r => r.status === 'fail');
  const warnRows = okRows.filter(r => r.warnings.length > 0);
  const avgTris = okRows.length ? Math.round(okRows.reduce((s, r) => s + r.tris, 0) / okRows.length) : 0;
  const avgKb = okRows.length ? (okRows.reduce((s, r) => s + r.kb, 0) / okRows.length).toFixed(1) : '0';

  // 1. 控制台与 Markdown 表格
  const mdLines = [
    '# 怪兽批量建模汇总表',
    '',
    `- 已建成功：${okRows.length}（告警 ${warnRows.length}），失败：${failRows.length}，平均三角形：${avgTris}，平均母版大小：${avgKb} KB`,
    '',
    '| ID | 名称 | 状态 | 三角形 | 骨骼 | 贴图 | 填充率 | 大小(KB) | 耗时(s) | 告警/错误 |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  ];
  for (const r of rows) {
    const st = r.status === 'fail' ? '✗ 失败' : (r.warnings.length ? '⚠ 告警' : (r.status === 'skip' ? '✓ 已有' : '✓ 新建'));
    const note = r.status === 'fail' ? r.err : (r.warnings.join('; ') || '—');
    mdLines.push(`| ${r.id} | ${r.name || '—'} | ${st} | ${r.tris} | ${r.bones} | ${r.tex} | ${r.fill} | ${r.kb} | ${r.sec} | ${note.replace(/\|/g, '/')} |`);
  }
  fs.writeFileSync(path.join(opt.outDir, '_summary.md'), mdLines.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(opt.outDir, '_summary.json'), JSON.stringify({
    updatedAt: new Date().toISOString(),
    ok: okRows.length, warn: warnRows.length, fail: failRows.length,
    avgTris, avgKb: +avgKb,
    overview: overviewFiles.map(f => path.basename(f)),
    rows,
  }, null, 2), 'utf8');

  // 2. 可离线直接打开的翻页浏览 HTML（index.html）
  const lookDir = path.join(opt.outDir, '_look');
  const htmlRows = rows.map(r => Object.assign({}, r, {
    thumb: fs.existsSync(path.join(opt.outDir, '_thumbs', r.id + '.jpg')) ? ('_thumbs/' + r.id + '.jpg') : '',
    look: fs.existsSync(path.join(lookDir, r.id + '.png')) ? ('_look/' + r.id + '.png') : '',
  }));

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>怪兽新模型浏览台</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #0f172a; color: #e2e8f0; font: 14px/1.5 system-ui, sans-serif; }
  header { position: sticky; top: 0; z-index: 10; background: #1e293b; border-bottom: 1px solid #334155; padding: 12px 18px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  header h1 { margin: 0; font-size: 17px; color: #f8fafc; }
  .stats { color: #94a3b8; font-size: 13px; }
  .bar { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; }
  input, select, button { background: #0f172a; color: #f1f5f9; border: 1px solid #475569; border-radius: 6px; padding: 6px 10px; font-size: 13px; }
  button { cursor: pointer; }
  button:hover { background: #334155; }
  main { padding: 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 14px; }
  .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; overflow: hidden; cursor: pointer; transition: transform .12s, border-color .12s; }
  .card:hover { transform: translateY(-2px); border-color: #38bdf8; }
  .card.warn { border-color: #d97706; }
  .card.fail { border-color: #ef4444; }
  .card img { width: 100%; display: block; background: #9fc98a; aspect-ratio: 3 / 1; object-fit: cover; }
  .card .noimg { aspect-ratio: 3 / 1; display: grid; place-items: center; background: #334155; color: #94a3b8; }
  .meta { padding: 10px 12px; }
  .top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .id { font-weight: 700; font-size: 15px; color: #f8fafc; }
  .nm { color: #94a3b8; font-size: 13px; margin-left: 6px; }
  .pill { font-size: 11px; padding: 2px 7px; border-radius: 99px; font-weight: 600; }
  .pill.ok { background: #14532d; color: #86efac; }
  .pill.warn { background: #78350f; color: #fde68a; }
  .pill.fail { background: #7f1d1d; color: #fecaca; }
  .nums { margin-top: 6px; font-size: 12px; color: #94a3b8; display: flex; gap: 10px; flex-wrap: wrap; }
  .msg { margin-top: 6px; font-size: 12px; color: #fbbf24; }
  .card.fail .msg { color: #f87171; }
  /* 翻页大图灯箱 */
  #lb { position: fixed; inset: 0; background: rgba(2,6,23,.92); display: none; flex-direction: column; z-index: 50; }
  #lb.on { display: flex; }
  .lb-head { display: flex; align-items: center; gap: 12px; padding: 12px 18px; background: #1e293b; border-bottom: 1px solid #334155; }
  .lb-body { flex: 1; overflow: auto; padding: 18px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .lb-body img { max-width: min(1400px, 96vw); border-radius: 8px; background: #9fc98a; }
  .lb-info { max-width: 1100px; width: 100%; background: #1e293b; border-radius: 8px; padding: 14px 18px; }
  .lb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; margin-top: 8px; font-size: 13px; }
  .kv { background: #0f172a; padding: 8px 10px; border-radius: 6px; }
  .kv b { display: block; color: #94a3b8; font-size: 11px; font-weight: 500; }
  a.btn { color: #38bdf8; text-decoration: none; border: 1px solid #0284c7; padding: 5px 10px; border-radius: 6px; font-size: 13px; }
</style>
</head>
<body>
<header>
  <h1>怪兽新模型浏览台</h1>
  <div class="stats" id="stats"></div>
  <div class="bar">
    <input id="q" placeholder="搜 ID 或名字…">
    <select id="flt">
      <option value="all">全部状态</option>
      <option value="ok">仅正常</option>
      <option value="warn">仅有告警</option>
      <option value="fail">仅失败</option>
    </select>
    <select id="srt">
      <option value="id">按 ID 排</option>
      <option value="tris">三角形从高到低</option>
      <option value="kb">文件从大到小</option>
      <option value="sec">耗时从慢到快</option>
      <option value="warn">告警 / 失败优先</option>
    </select>
    <button id="btnLeaf">翻页模式 (Enter)</button>
    ${overviewFiles.length ? '<a class="btn" href="' + path.basename(overviewFiles[0]) + '" target="_blank">打开总览大图</a>' : ''}
  </div>
</header>
<main id="grid"></main>
<div id="lb">
  <div class="lb-head">
    <button id="prev">← 上一只 (A)</button>
    <button id="next">下一只 (D) →</button>
    <strong id="lbTitle"></strong>
    <span id="lbIdx" class="stats"></span>
    <span style="margin-left:auto"></span>
    <a id="lbLook" class="btn" target="_blank" style="display:none">打开详细检查图</a>
    <button id="close">关闭 (Esc)</button>
  </div>
  <div class="lb-body">
    <img id="lbImg" alt="">
    <div class="lb-info" id="lbInfo"></div>
  </div>
</div>
<script>
const DATA = ${JSON.stringify(htmlRows)};
let shown = DATA.slice(), cur = -1;
const $ = s => document.querySelector(s);
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function apply() {
  const q = $('#q').value.trim().toLowerCase(), flt = $('#flt').value, srt = $('#srt').value;
  shown = DATA.filter(r => {
    if (q && !(r.id.toLowerCase().includes(q) || (r.name || '').toLowerCase().includes(q))) return false;
    if (flt === 'ok') return r.status !== 'fail' && !r.warnings.length;
    if (flt === 'warn') return r.status !== 'fail' && r.warnings.length > 0;
    if (flt === 'fail') return r.status === 'fail';
    return true;
  });
  shown.sort((a, b) => {
    if (srt === 'tris') return b.tris - a.tris;
    if (srt === 'kb') return b.kb - a.kb;
    if (srt === 'sec') return b.sec - a.sec;
    if (srt === 'warn') return (b.status === 'fail' ? 100 : b.warnings.length) - (a.status === 'fail' ? 100 : a.warnings.length) || a.id.localeCompare(b.id);
    return a.id.localeCompare(b.id);
  });
  const okN = DATA.filter(r => r.status !== 'fail').length, wN = DATA.filter(r => r.status !== 'fail' && r.warnings.length).length, fN = DATA.length - okN;
  $('#stats').textContent = '共 ' + DATA.length + ' 只（成功 ' + okN + ' · 告警 ' + wN + ' · 失败 ' + fN + '）  当前显示 ' + shown.length + ' 只';
  $('#grid').innerHTML = shown.map((r, i) => {
    const cls = r.status === 'fail' ? 'fail' : (r.warnings.length ? 'warn' : 'ok');
    const txt = r.status === 'fail' ? '失败' : (r.warnings.length ? '告警 ' + r.warnings.length : '通过');
    const msg = r.status === 'fail' ? r.err : r.warnings.join('；');
    return '<div class="card ' + cls + '" data-i="' + i + '">' +
      (r.thumb ? '<img loading="lazy" src="' + esc(r.thumb) + '">' : '<div class="noimg">无预览图</div>') +
      '<div class="meta"><div class="top"><div><span class="id">' + esc(r.id) + '</span><span class="nm">' + esc(r.name) + '</span></div><span class="pill ' + cls + '">' + txt + '</span></div>' +
      '<div class="nums"><span>' + r.tris + ' 三角</span><span>' + r.bones + ' 骨</span><span>' + r.tex + 'px (' + esc(r.fill) + ')</span><span>' + r.kb + ' KB</span><span>' + r.sec + 's</span></div>' +
      (msg ? '<div class="msg">' + esc(msg) + '</div>' : '') + '</div></div>';
  }).join('');
}

function openAt(i) {
  if (!shown.length) return;
  cur = (i + shown.length) % shown.length;
  const r = shown[cur];
  $('#lb').classList.add('on');
  $('#lbTitle').textContent = r.id + (r.name ? ' · ' + r.name : '');
  $('#lbIdx').textContent = (cur + 1) + ' / ' + shown.length;
  const img = $('#lbImg');
  img.src = r.look || r.thumb || '';
  img.style.display = img.src ? 'block' : 'none';
  const lk = $('#lbLook');
  if (r.look) { lk.href = r.look; lk.style.display = 'inline-block'; } else lk.style.display = 'none';
  $('#lbInfo').innerHTML =
    '<div class="lb-grid">' +
    '<div class="kv"><b>三角形</b>' + r.tris + '</div>' +
    '<div class="kv"><b>骨骼</b>' + r.bones + '</div>' +
    '<div class="kv"><b>贴图 / 利用率</b>' + r.tex + 'px / ' + esc(r.fill) + '</div>' +
    '<div class="kv"><b>母版大小</b>' + r.kb + ' KB</div>' +
    '<div class="kv"><b>身高 / 步态</b>' + esc(r.height) + ' / ' + esc(r.gait) + '</div>' +
    '<div class="kv"><b>动作</b>' + esc((r.clips || []).join(', ')) + '</div>' +
    '</div>' +
    (r.err ? '<div class="msg" style="color:#f87171;margin-top:10px">错误：' + esc(r.err) + '</div>' : '') +
    (r.warnings.length ? '<div class="msg" style="margin-top:10px">告警：' + esc(r.warnings.join('；')) + '</div>' : '');
}
const closeLb = () => { $('#lb').classList.remove('on'); cur = -1; };

$('#grid').onclick = e => { const c = e.target.closest('.card'); if (c) openAt(+c.dataset.i); };
$('#prev').onclick = () => openAt(cur - 1);
$('#next').onclick = () => openAt(cur + 1);
$('#close').onclick = closeLb;
$('#btnLeaf').onclick = () => openAt(0);
$('#q').oninput = $('#flt').onchange = $('#srt').onchange = apply;
window.onkeydown = e => {
  if ($('#lb').classList.contains('on')) {
    if (e.key === 'Escape') closeLb();
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') openAt(cur + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') openAt(cur - 1);
  } else if (e.key === 'Enter' && document.activeElement !== $('#q')) openAt(0);
};
apply();
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(opt.outDir, 'index.html'), html, 'utf8');
}

// ---------- 主流程 ----------
async function main() {
  const opt = parseArgs(process.argv.slice(2));
  if (opt.help) {
    console.log([
      '用法：node tools/blender/all.js [id…] [选项]',
      '  --changed          只重建源码比 glb 新的（默认断点续建：已有 glb+json 即跳过）',
      '  --kit              配合 --changed：kit/*.py 更新时也重做',
      '  --force            全部重做',
      '  --jobs <N>         并行 Blender 进程数（默认核心数的一半，低优先级）',
      '  --mons-dir <目录>   脚本目录（默认 tools/blender/mons）',
      '  --out <目录>        输出目录（默认 art/mon4）',
      '  --art-dir <目录>    原画目录',
      '  --tex <px> / --no-anim / --webp   透传给 make.py',
      '  --sheet-only       不跑 Blender，只重做表格、总览拼图与 HTML 浏览页',
      '  --no-sheet         不拍总览图（只建模型与表格）',
    ].join('\n'));
    process.exit(0);
  }

  fs.mkdirSync(opt.outDir, { recursive: true });
  const DEX = loadDex();
  const list = discoverScripts(opt);
  const kitM = latestKitMtime();

  if (!list.length && !opt.sheetOnly) {
    console.log('未在 ' + opt.monsDir + ' 找到任何怪兽脚本（*.py）。');
    return;
  }

  // --sheet-only 时从输出目录已有的 json/glb 收集列表
  let targets = list;
  if (opt.sheetOnly && !targets.length) {
    targets = fs.readdirSync(opt.outDir)
      .filter(f => f.endsWith('.glb') && !f.startsWith('.'))
      .sort()
      .map(f => ({ id: f.slice(0, -4), script: path.join(opt.monsDir, f.slice(0, -4) + '.py') }));
  }

  const toBuild = [];
  const skipped = [];
  let kitNewerCount = 0;

  for (const item of targets) {
    const glb = path.join(opt.outDir, item.id + '.glb');
    const jsf = path.join(opt.outDir, item.id + '.json');
    const hasOut = fsize(glb) > 0 && fs.existsSync(jsf);
    if (opt.sheetOnly) {
      skipped.push(item);
      continue;
    }
    if (opt.force || !hasOut) {
      toBuild.push(item);
      continue;
    }
    if (opt.changed) {
      const gm = mtime(glb);
      const sm = mtime(item.script);
      if (sm > gm || (opt.kit && kitM > gm)) toBuild.push(item);
      else {
        if (kitM > gm) kitNewerCount++;
        skipped.push(item);
      }
    } else {
      // 默认续建：已存在有效产物即跳过
      skipped.push(item);
    }
  }

  if (kitNewerCount > 0) {
    console.log('提示：kit/ 或 make.py 比 ' + kitNewerCount + ' 只已建模型更新；若需按工具箱改动重做请加 --changed --kit 或 --force');
  }
  console.log('怪兽批量建模：总计 ' + targets.length + ' 只，本次构建 ' + toBuild.length + ' 只，跳过已有 ' + skipped.length + ' 只（并行 ' + Math.min(opt.jobs, Math.max(1, toBuild.length)) + ' 进程，低优先级）');

  const results = new Map();
  const logsDir = path.join(opt.outDir, '_logs');
  const queue = toBuild.slice();
  let doneN = 0;
  const tAll = Date.now();

  if (toBuild.length && !fs.existsSync(opt.blender)) {
    console.error('✗ 找不到 Blender：' + opt.blender);
    process.exit(1);
  }

  const workers = Math.min(opt.jobs, toBuild.length);
  await Promise.all(Array.from({ length: workers }, async () => {
    while (queue.length) {
      const item = queue.shift();
      const r = await runOneBlender(item, opt);
      doneN++;
      results.set(item.id, r);
      if (r.ok) {
        const w = r.info.warnings && r.info.warnings.length ? '  ⚠ ' + r.info.warnings.join('; ') : '';
        console.log('  [' + doneN + '/' + toBuild.length + '] ✓ ' + item.id.padEnd(16) + String(r.info.tris).padStart(5) + ' tris  ' +
          String(r.info.bones).padStart(2) + ' 骨  ' + r.info.tex_size + 'px  ' + Math.round(r.info.file_bytes / 1024) + 'KB  ' + r.sec.toFixed(1) + 's' + w);
      } else {
        fs.mkdirSync(logsDir, { recursive: true });
        fs.writeFileSync(path.join(logsDir, item.id + '.log'), r.log || r.err || '', 'utf8');
        console.log('  [' + doneN + '/' + toBuild.length + '] ✗ ' + item.id.padEnd(16) + r.err);
      }
    }
  }));

  // 汇总每只的数据行
  const rows = targets.map(item => {
    const id = item.id;
    const dKey = DEX.byId[id] ? id : (id.startsWith('test_') && DEX.byId[id.slice(5)] ? id.slice(5) : null);
    const name = dKey ? DEX.byId[dKey].zh : '';
    const built = results.get(id);
    if (built && !built.ok) {
      return { id, name, status: 'fail', tris: 0, bones: 0, tex: 0, fill: '—', kb: 0, sec: +built.sec.toFixed(2), height: '—', gait: '—', clips: [], warnings: [], err: built.err };
    }
    let info = built && built.info;
    if (!info) {
      try { info = JSON.parse(fs.readFileSync(path.join(opt.outDir, id + '.json'), 'utf8')); } catch (e) { info = null; }
    }
    if (!info) {
      return { id, name, status: 'fail', tris: 0, bones: 0, tex: 0, fill: '—', kb: 0, sec: 0, height: '—', gait: '—', clips: [], warnings: [], err: '缺少 json' };
    }
    return {
      id, name,
      status: built ? 'built' : 'skip',
      tris: info.tris || 0,
      bones: info.bones || 0,
      tex: info.tex_size || 0,
      fill: info.atlas_fill != null ? Math.round(info.atlas_fill * 100) + '%' : '—',
      kb: +(fsize(path.join(opt.outDir, id + '.glb')) / 1024).toFixed(1),
      sec: +(info.build_sec || (built ? built.sec : 0)).toFixed(2),
      height: info.height != null ? Number(info.height).toFixed(2) : '—',
      gait: info.gait || '—',
      clips: Object.keys(info.clips || {}),
      warnings: info.warnings || [],
      err: '',
    };
  });

  // 拍照总览拼图 + 缩略图
  let overviewFiles = [];
  if (!opt.noSheet) {
    console.log('正在拍摄缩略图与总览拼图...');
    const ov = await renderOverviewAndThumbs(rows, opt);
    overviewFiles = ov.overviewFiles;
  }

  writeTableAndHtml(rows, opt, overviewFiles);

  // 打印简明终端表格
  console.log('\nID'.padEnd(18) + '状态   三角形  骨骼  贴图  大小(KB)  耗时(s)  告警');
  for (const r of rows) {
    const st = r.status === 'fail' ? '失败' : r.warnings.length ? '告警' : (r.status === 'skip' ? '已有' : '新建');
    console.log(
      r.id.padEnd(17) + st.padEnd(5) + String(r.tris).padStart(6) + String(r.bones).padStart(5) +
      String(r.tex).padStart(6) + String(r.kb).padStart(9) + String(r.sec).padStart(8) +
      '  ' + (r.err || r.warnings.join('; '))
    );
  }
  const failN = rows.filter(r => r.status === 'fail').length;
  console.log('\n完成，用时 ' + ((Date.now() - tAll) / 1000).toFixed(1) + 's：汇总表 ' + path.join(opt.outDir, '_summary.md') +
    '，翻页浏览 ' + path.join(opt.outDir, 'index.html') + (overviewFiles.length ? '，总览图 ' + overviewFiles[0] : ''));
  if (failN) process.exitCode = 1;
}

main().catch(e => { console.error(e); process.exit(1); });
