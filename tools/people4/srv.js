// 回声岛 · 人物新模型（Blender 做的，art/people4）还没发布时在游戏里看：起一个小网站，
//   /assets/people3d/<id>.glb 换成 art/people4/<id>.glb（有就换），index.json 补上这些 id（身高照旧）
// 别的文件原样给。look.js、shots.js 用它；不写 art/people4 里没有的 id
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), fitId = k => 'fit' + k[0].toUpperCase() + k.slice(1);
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', glb: 'model/gltf-binary', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', ogg: 'audio/ogg', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml' };

// dir：新模型在哪个目录（默认 art/people4）；ids：只换这几个（不写 = 目录里有的都换）
function serve(o) {
  o = o || {};
  const dir = path.resolve(ROOT, o.dir || 'art/people4');
  const have = () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)) : []).filter(id => !o.ids || o.ids.includes(id));
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const rel = decodeURIComponent(q.url.split('?')[0]);
      let file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
      if (!file.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
      const m = /^\/assets\/people3d\/([\w-]+)\.glb$/.exec(rel);
      if (m && have().includes(m[1])) file = path.join(dir, m[1] + '.glb');
      const ft = /^\/assets\/people3d\/fit\/(\w+)\.glb$/.exec(rel);   // 换装的身子：art/people4/fitFarm.glb → fit/farm.glb
      if (ft && have().includes(fitId(ft[1]))) file = path.join(dir, fitId(ft[1]) + '.glb');
      if (rel === '/assets/people3d/index.json') {
        let J = { v: 1, people: {} }; try { J = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* 没有就新建 */ }
        have().forEach(id => { if (J.lo) delete J.lo[id]; if (/^fit[A-Z]/.test(id)) { const f = id[3].toLowerCase() + id.slice(4); if (J.fits && J.fits[f]) J.fits[f] = 1; } });   // 换进来的母版只有细的一份
        have().forEach(id => { if (/^fit[A-Z]/.test(id)) { (J.fits = J.fits || {})[id[3].toLowerCase() + id.slice(4)] = J.fits[id[3].toLowerCase() + id.slice(4)] || 1; } else if (!J.people[id]) J.people[id] = { h: 1.38 }; });
        r.writeHead(200, { 'Content-Type': MIME.json, 'Cache-Control': 'no-store' }); return r.end(JSON.stringify(J));
      }
      fs.readFile(file, (e, buf) => {
        if (e) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'Content-Type': MIME[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        r.end(buf);
      });
    }).listen(o.port || 0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port, have }));
  });
}
// 能当主角的脸（setup.js 的 AV）：换的衣服要给每一张都拍立绘
const heads = () => { const m = /const AV = \{ boy: \[([^\]]+)\], girl: \[([^\]]+)\]/.exec(fs.readFileSync(path.join(ROOT, 'setup.js'), 'utf8')); return (m[1] + ',' + m[2]).match(/\w+/g); };
module.exports = { serve, ROOT, fitId, heads };
