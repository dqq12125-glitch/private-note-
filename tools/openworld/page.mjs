// 开一个只听本机的小服务器 + 一个无头浏览器，打开大地图试验页。bench.mjs（截图、数三角形）、bake-far.mjs（把远处的岛预先做好）、fly.mjs（飞一圈看卡不卡）都用它。
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, has = n => process.argv.includes('--' + n);
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json', glb: 'model/gltf-binary', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
// base：里面有的文件优先用它的（拿来和改之前比）；pin：只有这几个用 base 的；patch(rel, 文本) 可以在送出去之前改一改（只有烘焙用，文件本身不动）
export async function openPage({ q = '', tier = 'high', base = '', pin = '', patch = null, w = 874, h = 402, dpr = 2, wait = true } = {}) {
  const pw = createRequire(ROOT + '/package.json')('playwright'), bad = [];
  const server = http.createServer((rq, r) => { const rel = decodeURIComponent(rq.url.split('?')[0]).replace(/^\//, '') || 'openworld.html'; let file = path.resolve(path.join(ROOT, rel));
    if (!file.startsWith(ROOT) || /echo-relay|\.env|\.p8|Generated|echo\.properties|[\\/]\.git/.test(file)) { r.writeHead(403); return r.end(); }
    if (base && (!pin || pin.split(',').includes(rel)) && fs.existsSync(path.join(base, rel))) file = path.join(base, rel);
    fs.readFile(file, (e, b) => { if (e) { bad.push(rel); r.writeHead(404); return r.end(); } if (patch && /\.(js|html)$/.test(rel)) { const t = patch(rel, b.toString('utf8')); if (t != null) b = Buffer.from(t); } r.writeHead(200, { 'Content-Type': MIME[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); p.setDefaultTimeout(300000);
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text()) || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 1200)); }); p.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 600)));
  const t0 = Date.now(); await p.goto('http://127.0.0.1:' + server.address().port + '/openworld.html?clean=1&tier=' + tier + (q ? '&' + q : ''));
  for (const sg of ['SIGTERM', 'SIGINT']) process.once(sg, () => { b.close().catch(() => {}).finally(() => process.exit(1)); });
  const close = async () => { await b.close().catch(() => {}); server.close(); };
  if (wait) { await p.waitForFunction(() => window.OW && OW.ready || window.OWERR && OWERR.length > 0, null, { polling: 250 }); console.log('开好了', Date.now() - t0, 'ms', JSON.stringify(await p.evaluate(() => ({ err: OWERR.slice(0, 5), prep: window.OW && Math.round(OW.prepMs), ready: window.OW && Math.round(OW.readyMs), ms: window.OW && OW.cks && OW.cks.map(c => c.id + ':' + c.ms.total).join(' ') })))); }
  return { p, bad, close };
}
