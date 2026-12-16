// 开阔草原样品（tools/field.html）的截图、量速度、录像。真显卡的无头浏览器。
//   node tools/field/shots.js [--only start,run] [--tag x] [--q high|mid|low]   截图到 tests/screenshots/field/
//   node tools/field/shots.js --perf [--q mid] [--cpu 4]                        跑一段路，量一帧多少毫秒
//   node tools/field/shots.js --video [--vp 1280x720]                           一帧一帧录成带声音的 mp4（要 ffmpeg，约 5 分钟）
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
  camp: { tod: 'day', x: 17, z: 162, yaw: -12, pitch: .2 },
  farm: { tod: 'day', x: 23, z: 122, yaw: 6, pitch: .28 },
  market: { tod: 'day', x: 50, z: 112, yaw: 22, pitch: .12 },
  well: { tod: 'day', x: 58, z: 91, yaw: -150, pitch: .12 },
  mill: { tod: 'day', x: 72, z: 92, yaw: -42, pitch: .02 },
  dock: { tod: 'day', x: 14, z: 60, yaw: -18, pitch: .2 },
  swim: { tod: 'day', x: 22, z: 26, yaw: -20, pitch: .22, sec: 2.4, go: 1 },
  tread: { tod: 'day', x: 22, z: 26, yaw: 150, pitch: .12, sec: 2 },
  bridge: { tod: 'day', x: 127, z: 80, yaw: 12, pitch: .14 },
  isle: { tod: 'day', x: 24, z: 7, yaw: 30, pitch: .16 },
  isle2: { tod: 'day', x: 20, z: 34, yaw: 12, pitch: .12 },
  fire: { tod: 'dusk', x: 12.5, z: 162, yaw: -25, pitch: .14 },
  night: { tod: 'dusk', x: 54, z: 106, yaw: 20, pitch: .12 },
  wind: { tod: 'day', x: -11.5, z: 144, yaw: 30, pitch: .1, glide: 1, sec: 1.6, stay: 1 },
  bounce: { tod: 'day', x: -19, z: 149.5, yaw: 8, pitch: .12, go: 1, sec: 1.2 },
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
    // 一段一段拍：站到哪、往哪几个点跑、镜头从哪边看、第几秒干什么。画面一帧一帧截（带界面），声音按同一个时间轴在离线的音频里重放一遍，最后合在一起
    const vp = (opt('vp', '1280x720')).split('x').map(Number), p = await open(vp, 'day', '&shot=1'), fps = 30, f = path.join(OUT, opt('out', 'field.mp4')), tmp = f.replace(/\.mp4$/, '.v.mp4'), wav = f.replace(/\.mp4$/, '.wav');
    const R = [
      { sec: 5, at: [4, 170], to: [[2.6, 163.2], [1, 152], [-6, 140]], cam: 62, pitch: .10, dist: 4.4 },
      { sec: 4.2, at: [-17, 154], to: [[-19.8, 143.2], [-21, 132]], cam: 20, pitch: .14, jump: [3.2] },
      { sec: 5.4, at: 'farm', cam: 24, pitch: .34, dist: 5.6 },
      { sec: 5.2, at: 'chest', cam: 34, pitch: .20 },
      { sec: 3.4, at: 'pot', cam: 40, pitch: .20 },
      { sec: 6.4, at: 'dock', cam: 22, pitch: .22, dist: 6 },
      { sec: 7.0, at: 'wind', cam: 24, pitch: .14, dist: 6.0 },
      { sec: 4.6, tod: 'dusk', at: [22, 166], to: [[16.2, 160.4]], cam: 8, pitch: .16, dist: 5.2 },
      { sec: 4.2, tod: 'dusk', at: [44, 116], to: [[55, 103], [58, 98]], cam: 14, pitch: .14, dist: 5.4 },
    ], total = R.reduce((q, o) => q + o.sec, 0); let n = 0;
    await p.evaluate(async ([R, total]) => {
      const F = __field, H = F.HERO, C = F.CAM, I = F.IT; document.body.classList.add('hud'); ['#tod', '#snd', '#jump', '#tip', '#fps', '#act'].forEach(q => { const e = document.querySelector(q); if (e) e.style.visibility = 'hidden'; }); window.__vt = 0;
      const off = window.__off = new OfflineAudioContext(2, Math.ceil(44100 * (total + .6)), 44100); I.audio(new Proxy(off, { get: (t, k) => { if (k === 'currentTime') return window.__vt; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } })); for (const k of Object.keys(I.WORD)) await I.clip(I.en(k));
      const box = F.BOXES.filter(q => Math.abs(q.top - .82) < .01), put = (x, z) => { H.pos.set(x, F.floor(x, z, 99), z); H.vel.set(0, 0, 0); H.ground = true; H.hold = H.glide = H.swim = false; };
      const spec = { farm: () => { const V = I.ITEMS.filter(t => t.still && ['tomato', 'corn'].includes(t.k)).sort((a, b) => b.z - a.z), t = V.filter(q => q.k === 'tomato'), c = V.filter(q => q.k === 'corn').reverse(); return { at: [t[0].x + .4, t[0].z + 4], to: t.map(q => [q.x, q.z]).concat(c.map(q => [q.x, q.z])) }; }, chest: () => { const q = I.CHEST[0], d = r => [q.x + Math.sin(q.a) * r, q.z + Math.cos(q.a) * r]; return { at: d(6), to: [d(1.2)], act: [1.5], then: [2.6, [d(2.4), [q.x + 2.6, q.z + 1], [q.x - 2, q.z + 2.4]]] }; }, pot: () => { const q = I.BREAK.filter(b => b.k === 'crate' || b.k === 'barrel').find(b => Math.hypot(b.x - I.SITE.camp[0], b.z - I.SITE.camp[1]) < 9) || I.BREAK[0]; return { at: [q.x - 3.4, q.z + 3.4], to: [[q.x - .7, q.z + .7]], act: [1.1], then: [1.7, [[q.x + .3, q.z - .3], [q.x + 1.6, q.z + 1]]] }; }, dock: () => { const a = box[0], z = box[box.length - 1]; return { at: [a.x + (a.x - z.x) * .5, a.z + (a.z - z.z) * .5], to: [[z.x, z.z], [z.x + (z.x - a.x) * 1.2, z.z + (z.z - a.z) * 1.2]], jumpAt: z }; }, wind: () => { const w = I.WIND[I.WIND.length - 1]; return { at: [w.x + 2, w.z + 7], to: [[w.x, w.z]], float: w, then: [3.6, [[w.x + 16, w.z - 60]]] }; } };
      window.__cut = (o, i) => { if (typeof o.at === 'string') Object.assign(o, spec[o.at]()); put(o.at[0], o.at[1]); const t = o.to[0]; H.yaw = Math.atan2(t[0] - H.pos.x, t[1] - H.pos.z); C.dist = o.dist || 4.6; C.pitch = o.pitch; C.yaw = H.yaw + Math.PI + o.cam * Math.PI / 180 * (i % 2 ? -1 : 1); o.cy = o.cam * (i % 2 ? -1 : 1); if (o.tod) F.setTod(o.tod, true); F.MON.forEach(m => { if (m.follow) m.root.position.set(H.pos.x + 1.4, F.hAt(H.pos.x + 1.4, H.pos.z + .6), H.pos.z + .6); }); const v = window.__vt; for (let k = 0; k < 40; k++) F.step(1 / 60); put(o.at[0], o.at[1]); window.__vt = v; window.__o = o; window.__i = 0; window.__t = 0; };
      window.__frame = () => { const o = window.__o; for (let s = 0; s < 2; s++) {
        const t = window.__t += 1 / 60; window.__vt += 1 / 60; if (o.then && t >= o.then[0]) { o.to = o.then[1]; window.__i = 0; o.then = null; } const g = o.to[window.__i]; let go = 0;
        if (g) { const dx = g[0] - H.pos.x, dz = g[1] - H.pos.z, d = Math.hypot(dx, dz); if (d < .5) window.__i++; else { go = 1; const want = Math.atan2(dx, dz), y = want + Math.PI + o.cy * Math.PI / 180; C.yaw += Math.atan2(Math.sin(y - C.yaw), Math.cos(y - C.yaw)) * .035; const a = C.yaw + Math.PI - want; F.IN.y = Math.cos(a); F.IN.x = Math.sin(a); } } if (!go) F.IN.x = F.IN.y = 0; C.idle = 0;
        (o.jump || []).forEach((q, k) => { if (q && t >= q) { H.jump = true; o.jump[k] = 0; } }); (o.act || []).forEach((q, k) => { if (q && t >= q) { I.scan(); I.act(); o.act[k] = 0; } }); if (o.jumpAt && Math.hypot(H.pos.x - o.jumpAt.x, H.pos.z - o.jumpAt.z) < .9) { H.jump = true; o.jumpAt = null; } if (o.float && Math.hypot(H.pos.x - o.float.x, H.pos.z - o.float.z) < 1) { H.jump = true; H.hold = true; o.float = null; }
        F.step(1 / 60); } };
    }, [R, total]);
    await p.clock.install();
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', opt('crf', '25'), '-preset', 'slow', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < R.length; i++) { await p.evaluate(([o, i]) => window.__cut(o, i), [R[i], i]); for (let k = 0; k < Math.round(R[i].sec * fps); k++) { await p.evaluate(() => window.__frame()); await p.clock.runFor(Math.round(1000 / fps)); const buf = await p.screenshot({ type: 'jpeg', quality: 93 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); n++; } console.log('第', i + 1, '段', n, '帧'); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
    const pcm = await p.evaluate(async () => { const b = await window.__off.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), o = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { o[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    const d = Buffer.from(pcm, 'base64'), hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + d.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(2, 22); hd.writeUInt32LE(44100, 24); hd.writeUInt32LE(176400, 28); hd.writeUInt16LE(4, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(d.length, 40); fs.writeFileSync(wav, Buffer.concat([hd, d]));
    await new Promise((y, x) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-c:v', 'copy', '-af', 'loudnorm=I=-18:TP=-2', '-ar', '44100', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', f], { stdio: 'inherit' }).on('close', c => (c ? x(Error('ffmpeg ' + c)) : y()))); fs.unlinkSync(tmp); fs.unlinkSync(wav); console.log(f, (fs.statSync(f).size / 1e6).toFixed(1) + ' MB');
  } else {
    const only = opt('only'), L2 = Object.entries(SPOTS).filter(([k]) => !only || only.split(',').includes(k));
    for (const [k, o] of L2) {
      const p = await open(o.vp || [1280, 720], o.tod, '&shot=1');
      const i = await p.evaluate(o => { const F = __field, H = F.HERO, C = F.CAM; if (o.x != null) { H.pos.set(o.x, F.hAt(o.x, o.z), o.z); F.MON[0] && F.MON.filter(m => m.follow).forEach(m => m.root.position.set(o.x + 1.5, F.hAt(o.x + 1.5, o.z), o.z)); } if (o.yaw != null) C.yaw = o.yaw * Math.PI / 180; if (o.pitch != null) C.pitch = o.pitch; if (o.dist) C.dist = o.dist; H.yaw = o.face ? C.yaw + .35 : C.yaw + Math.PI; if (o.glide) { H.ground = false; H.hold = true; H.pos.y += o.stay ? 3 : 11; F.IN.y = o.stay ? 0 : 1; } if (o.go) F.IN.y = 1; for (let n = 0; n < (o.sec || 1.2) * 60; n++) { C.idle = 0; F.step(1 / 60); } return Object.assign(F.info(), { pos: H.pos.toArray().map(v => +v.toFixed(1)), ready: Math.round(F.ready), size: F.size() }); }, o);
      const f = path.join(OUT, k + (opt('tag') ? '-' + opt('tag') : '') + '.jpg'); const d = await p.evaluate(() => document.querySelector('#gl').toDataURL('image/jpeg', .92).split(',')[1]); fs.writeFileSync(f, Buffer.from(d, 'base64')); console.log(k, JSON.stringify(i)); await p.context().close();
    }
  }
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
