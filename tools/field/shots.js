// 开阔草原样品（tools/field.html）的截图、量速度、录像。真显卡的无头浏览器。
//   node tools/field/shots.js [--only start,run] [--tag x] [--q high|mid|low]   截图到 tests/screenshots/field/
//   node tools/field/shots.js --perf [--q mid] [--cpu 4]                        跑一段路，量一帧多少毫秒
//   node tools/field/shots.js --video [--vp 1280x720]                           一帧一帧录成 mp4（要 ffmpeg）
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const L = require('../look/lib');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : true; };
const OUT = path.join(L.ROOT, 'tests', 'screenshots', 'field'); fs.mkdirSync(OUT, { recursive: true });
const DPR = +opt('dpr', 1);
// 每张：时间、站哪、朝哪看（度，0 = 北）、俯角、多远、往前跑几秒、竖屏
const SPOTS = {
  start: { tod: 'day' },
  run: { tod: 'day', x: -2, z: 150, yaw: -18, pitch: .10, sec: 1.4, go: 1 },
  back: { tod: 'day', x: 4, z: 168, yaw: 168, pitch: .03, dist: 2.1, face: 1 },
  near: { tod: 'day', x: 4, z: 168, yaw: 20, pitch: .06, dist: 2.3 },
  lake: { tod: 'day', x: 24, z: 62, yaw: 22, pitch: .12, sec: 1, go: 1 },
  fall: { tod: 'day', x: -28, z: 26, yaw: 48, pitch: .03 },
  village: { tod: 'day', x: 30, z: 110, yaw: -55, pitch: .12 },
  glide: { tod: 'day', x: 0, z: 140, yaw: 5, pitch: .2, glide: 1 },
  dusk: { tod: 'dusk', x: 4, z: 166, yaw: -20, pitch: .08, sec: 1.2, go: 1 },
  dawn: { tod: 'dawn', x: -2, z: 158, yaw: 14, pitch: .08, sec: 1.2, go: 1 },
  port: { tod: 'day', vp: [430, 932], sec: 1, go: 1 },
};
(async () => {
  const { s, base } = await L.serve(), b = await L.launch();
  const open = async (vp, tod, extra) => {
    const c = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DPR }), p = await c.newPage(); let n = 0;
    p.on('pageerror', e => console.log('[err]', e.message.slice(0, 400))); p.on('console', m => { if (m.type() !== 'log' && m.type() !== 'info' && n++ < 6) console.log('[console]', m.text().slice(0, 1500)); });
    await p.goto(base + '/tools/field.html?dpr=' + DPR + '&tod=' + tod + '&q=' + opt('q', 'high') + (extra || '')); await p.waitForFunction(() => window.__field, null, { timeout: 60000 }); return p;
  };
  if (opt('perf')) {
    const p = await open((opt('vp', '430x932')).split('x').map(Number), 'day', '&shot=1'); if (+opt('cpu', 1) > 1) { const cs = await p.context().newCDPSession(p); await cs.send('Emulation.setCPUThrottlingRate', { rate: +opt('cpu', 1) }); }
    const r = await p.evaluate(async () => { const F = __field, gl = document.querySelector('#gl').getContext('webgl2'), px = new Uint8Array(4), t = []; F.IN.y = 1; for (let i = 0; i < 240; i++) { const a = performance.now(); F.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } const u = t.slice(40).sort((x, y) => x - y); return { avg: u.reduce((x, y) => x + y, 0) / u.length, p95: u[Math.floor(u.length * .95)], max: u[u.length - 1], info: F.info(), size: F.size(), ready: F.ready, q: F.q }; });
    console.log(JSON.stringify(r));
  } else if (opt('video')) {
    const vp = (opt('vp', '1280x720')).split('x').map(Number), p = await open(vp, 'day', '&shot=1'), fps = 30, f = path.join(OUT, opt('out', 'field.mp4'));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', opt('crf', '25'), '-preset', 'slow', '-movflags', '+faststart', f], { stdio: ['pipe', 'inherit', 'inherit'] });
    // 剧本：[到第几秒, 这一段里每帧怎么动]
    const S = [[2.2, 'stand'], [7.5, 'run'], [8.0, 'jump'], [13.5, 'glide'], [17, 'run2'], [20, 'dusk'], [26, 'run3']]; let t = 0, seg = 0;
    for (let i = 0; i < 26 * fps; i++, t = i / fps) {
      while (t >= S[seg][0]) seg++; const k = S[seg][1];
      const buf = await p.evaluate(([k, t, first]) => { const F = __field, H = F.HERO, C = F.CAM; C.idle = 0; F.IN.y = k === 'stand' ? 0 : 1; F.IN.x = 0; if (k === 'stand') C.yaw += .0011; if (k === 'run') { C.yaw += .0012; C.pitch += (.10 - C.pitch) * .03; } if (k === 'jump' && first) { H.jump = true; H.hold = true; } if (k === 'glide') { H.hold = true; C.pitch += (.26 - C.pitch) * .02; C.yaw -= .0016; } if (k === 'run2') { H.hold = false; C.pitch += (.08 - C.pitch) * .04; C.yaw -= .002; } if (k === 'dusk' && first) F.setTod('dusk'); if (k === 'dusk' || k === 'run3') { C.pitch += (.07 - C.pitch) * .03; C.yaw -= .0045; const a = C.yaw, q = H.pos; if (F.hAt(q.x - Math.sin(a) * 5, q.z - Math.cos(a) * 5) < 1.2) F.IN.y = 0; } F.step(1 / 60); F.step(1 / 60); return document.querySelector('#gl').toDataURL('image/jpeg', .94).split(',')[1]; }, [k, t, t - (seg ? S[seg - 1][0] : 0) < 1 / fps]);
      if (!ff.stdin.write(Buffer.from(buf, 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (i % 120 === 0) console.log('frame', i);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(f, (fs.statSync(f).size / 1e6).toFixed(1) + ' MB');
  } else {
    const only = opt('only'), L2 = Object.entries(SPOTS).filter(([k]) => !only || only.split(',').includes(k));
    for (const [k, o] of L2) {
      const p = await open(o.vp || [1280, 720], o.tod, '&shot=1');
      const i = await p.evaluate(o => { const F = __field, H = F.HERO, C = F.CAM; if (o.x != null) { H.pos.set(o.x, F.hAt(o.x, o.z), o.z); F.MON[0] && F.MON.filter(m => m.follow).forEach(m => m.root.position.set(o.x + 1.5, F.hAt(o.x + 1.5, o.z), o.z)); } if (o.yaw != null) C.yaw = o.yaw * Math.PI / 180; if (o.pitch != null) C.pitch = o.pitch; if (o.dist) C.dist = o.dist; H.yaw = o.face ? C.yaw + .35 : C.yaw + Math.PI; if (o.glide) { H.ground = false; H.hold = true; H.pos.y += 11; F.IN.y = 1; } if (o.go) F.IN.y = 1; for (let n = 0; n < (o.sec || 1.2) * 60; n++) { C.idle = 0; F.step(1 / 60); } return Object.assign(F.info(), { pos: H.pos.toArray().map(v => +v.toFixed(1)), ready: Math.round(F.ready), size: F.size() }); }, o);
      const f = path.join(OUT, k + (opt('tag') ? '-' + opt('tag') : '') + '.jpg'); const d = await p.evaluate(() => document.querySelector('#gl').toDataURL('image/jpeg', .92).split(',')[1]); fs.writeFileSync(f, Buffer.from(d, 'base64')); console.log(k, JSON.stringify(i)); await p.context().close();
    }
  }
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
