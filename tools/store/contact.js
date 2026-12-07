// 把 raw/ 或 framed/ 里的图缩成接触印样，方便看（node tools/store/contact.js raw|framed [前缀] ）→ dist/appstore/screenshots/contact-<目录>-<前缀>.png
'use strict';
const fs = require('fs'), path = require('path'); const L = require('../ui-audit/lib');
const dir = process.argv[2] || 'raw', pre = process.argv[3] || '';
const D = path.join(L.ROOT, 'dist', 'appstore', 'screenshots'), src = path.join(D, dir);
(async () => {
  const files = fs.readdirSync(src).filter(f => f.endsWith('.png') && f.startsWith(pre) && !/land/.test(f));
  const html = '<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1760px">' + files.map(f => '<div style="color:#fff;font:12px sans-serif"><img src="file:///' + path.join(src, f).split(path.sep).join('/') + '" width=420>' + f + '</div>').join('');
  const b = await L.IL.launch('chromium'), p = await b.newPage({ viewport: { width: 1780, height: 900 } });
  const h = path.join(D, '_c.html'); fs.writeFileSync(h, html); await p.goto('file:///' + h.split(path.sep).join('/')); await p.waitForTimeout(800);
  await p.screenshot({ path: path.join(D, 'contact-' + dir.replace(/[\/]/g, '_') + '-' + pre + '.png'), fullPage: true }); fs.rmSync(h); await b.close();
})();
