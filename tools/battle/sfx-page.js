// 对战音效的量具（在页面里跑；node tools/battle/sfx.js 把它塞进去）。听不了就量：响度、长短、亮不亮、低音多少、起音快慢、
// 有没有「咔」一下、左右怎么走、两个声音像不像；还画波形 + 频谱图
(function () {
  'use strict';
  const db = x => (x > 1e-12 ? 10 * Math.log10(x) : -120), da = x => (x > 1e-6 ? 20 * Math.log10(x) : -120);
  // ---------- FFT（基 2，原地） ----------
  const TW = {};
  function fft(re, im) {
    const n = re.length; let t = TW[n];
    if (!t) { t = TW[n] = { c: new Float64Array(n / 2), s: new Float64Array(n / 2) }; for (let i = 0; i < n / 2; i++) { t.c[i] = Math.cos(2 * Math.PI * i / n); t.s[i] = Math.sin(2 * Math.PI * i / n); } }
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let q = re[i]; re[i] = re[j]; re[j] = q; q = im[i]; im[i] = im[j]; im[j] = q; } }
    for (let L = 2; L <= n; L <<= 1) {
      const h = L >> 1, st = n / L;
      for (let i = 0; i < n; i += L) for (let k = 0; k < h; k++) {
        const c = t.c[k * st], s = t.s[k * st], a = i + k, b = a + h, x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
  // 短时功率谱：[时间格][频率格]
  function stft(x, N, hop) {
    const out = [], w = new Float64Array(N);
    for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    for (let p = -N / 2; p + N / 2 < x.length; p += hop) {
      const re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < N; i++) { const q = p + i; re[i] = q >= 0 && q < x.length ? x[q] * w[i] : 0; }
      fft(re, im);
      const r = new Float32Array(N / 2);
      for (let k = 0; k < N / 2; k++) r[k] = (re[k] * re[k] + im[k] * im[k]) / (N * N * 0.0938);   // 满幅正弦 ≈ 0 dB
      out.push(r);
    }
    return out;
  }
  // ---------- 滤波 ----------
  function biquad(x, b0, b1, b2, a0, a1, a2) {
    const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  function hp(x, sr, f, Q) { const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * Q); return biquad(x, (1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al); }
  function shelf(x, sr, f, G, Q) {
    const A = Math.pow(10, G / 40), w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * Q), r = 2 * Math.sqrt(A) * al;
    return biquad(x, A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r), (A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r);
  }
  const kw = (x, sr) => hp(shelf(x, sr, 1682, 4, 0.707), sr, 38, 0.5);   // K 加权（BS.1770）
  const phone = (x, sr) => hp(hp(x, sr, 280, 0.54), sr, 280, 1.31);      // 手机小喇叭：280 Hz 以下四阶往下掉
  // 滑动窗口里最响的一段（dB）；chans 几个声道加起来
  function loudest(chans, sr, win) {
    const W = Math.round(win * sr), n = chans[0].length, st = Math.round(0.004 * sr); let best = 0, at = 0;
    const cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) { let s = 0; for (const c of chans) s += c[i] * c[i]; cum[i + 1] = cum[i] + s; }
    for (let i = st; i <= n; i += st) { const m = (cum[i] - cum[Math.max(0, i - W)]) / W; if (m > best) { best = m; at = i; } }
    return { v: -0.691 + db(best), at: at / sr };
  }
  // ---------- 一个声音的所有数 ----------
  async function measure(buf, o) {
    o = o || {};
    const sr = buf.sampleRate, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, n = L.length, t0 = o.t0 || 0;
    const mid = new Float64Array(n); for (let i = 0; i < n; i++) mid[i] = (L[i] + R[i]) / 2;
    let pk = 0, nan = 0, knee = 0, sum = 0, first = -1, last = -1;
    for (let i = 0; i < n; i++) {
      const a = Math.abs(L[i]), b = Math.abs(R[i]), m = a > b ? a : b;
      if (m !== m) { nan++; continue; }
      if (m > pk) pk = m;
      if (m > 0.45) knee++;
      sum += L[i] + R[i];
      if (m > 0.01 && first < 0) first = i;
      if (m > 0.00316) last = i;
    }
    if (last < 0 || nan) return { peak: da(pk), loud: -120, nan, silent: true };
    // 采样点之间的真峰值：最高的几处用 sinc 补 4 倍
    let tp = pk;
    for (const c of [L, R]) for (let i = 8; i < n - 8; i++) if (Math.abs(c[i]) > pk * 0.85) for (let f = 1; f < 4; f++) { let s = 0; for (let k = -7; k <= 8; k++) { const x = f / 4 - k; s += c[i + k] * Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * x / 9)); } if (Math.abs(s) > tp) tp = Math.abs(s); }
    const KL = kw(L, sr), KR = kw(R, sr), half = x => { const y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * Math.SQRT1_2; return y; };
    const lk = loudest([half(KL), half(KR)], sr, 0.2), mono = loudest([kw(mid, sr)], sr, 0.2), ph = loudest([kw(phone(mid, sr), sr)], sr, 0.2);
    // 频谱：重心、低音、亮度
    const N = 2048, S = stft(mid, N, 512); let e = 0, cen = 0, lo = 0, mi = 0, hi = 0, flat = 0, fe = 0;
    S.forEach(r => {
      let g = 0, a = 0, q = 0;
      for (let k = 1; k < N / 2; k++) { const f = k * sr / N, p = r[k]; e += p; cen += p * f; if (f < 160) lo += p; else if (f < 5000) mi += p; else hi += p; if (f > 100 && f < 10000) { g += Math.log(p + 1e-14); a += p; q++; } }
      flat += a * Math.exp(g / q) / (a / q + 1e-14); fe += a;
    });
    // 包络：3 毫秒一格；起音 = 从峰值的一成爬到九成要多久
    const H = Math.round(0.001 * sr), W = Math.round(0.003 * sr), env = [];
    for (let i = 0; i + W < n; i += H) { let s = 0; for (let j = 0; j < W; j++) { const a = L[i + j], b = R[i + j]; s += a * a + b * b; } env.push(Math.sqrt(s / W / 2)); }
    const em = Math.max(...env), i9 = env.findIndex(v => v >= 0.9 * em); let i1 = i9; while (i1 > 0 && env[i1] > 0.1 * em) i1--;
    const loudAt = env.indexOf(em);
    // 第一下有多硬：头 45 毫秒里最响的比整个最响的小几 dB（命中要第一下就打到，不是慢慢涨起来）
    const z0 = Math.round(t0 * 1000), hit = da(Math.max(...env.slice(z0, z0 + 45)) / em);
    // 左右：前三成和后三成的能量差（正 = 右边响）
    const bal = (a, b) => { let x = 1e-12, y = 1e-12; for (let i = Math.floor(a); i < b; i++) { x += L[i] * L[i]; y += R[i] * R[i]; } return db(y / x); };
    const A = Math.max(0, first), Z = last + 1, D = Z - A;
    // 两下半：衰减快不快——从最响的地方掉 20 dB 要多久
    let fall = loudAt; while (fall < env.length && env[fall] > em * 0.1) fall++;
    return {
      peak: da(pk), tp: da(tp), loud: lk.v, loudAt: +(lk.at - t0).toFixed(3), mono: mono.v, phone: ph.v, nan, knee: knee / n * 100, dc: da(Math.abs(sum / n / 2)),
      len: Z / sr - t0, lead: (first / sr - t0) * 1000, atk: (i9 - i1), topAt: loudAt / 1000 - t0, fall: fall - loudAt, hit, rise: i9 / 1000 - t0,
      cen: cen / (e || 1), lo: lo / (e || 1) * 100, mi: mi / (e || 1) * 100, hi: hi / (e || 1) * 100, flat: flat / (fe || 1),
      bal0: bal(A, A + D * 0.3), bal1: bal(A + D * 0.45, Z), balAll: bal(A, Z),
    };
  }
  // ---------- 「咔」：没经过总线的原声里，头上、尾上、中间有没有突然断开的地方 ----------
  // 断开 = 二阶差分比周围 ±1.5 毫秒大很多倍（噪音自己处处都大，不会误报）；end = 最后 60 毫秒收尾之前还有多响（尾巴是不是被一刀切掉）
  function clicks(buf, o) {
    const sr = buf.sampleRate, n = buf.length, out = { start: 0, end: -120, mid: 0, at: [], tail: -120 };
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const x = buf.getChannelData(ch); let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(x[i]));
      if (!pk) continue;
      const i0 = Math.round(o.t0 * sr);
      for (let i = i0; i < i0 + 6; i++) out.start = Math.max(out.start, Math.abs(x[i]) / pk);           // 头 0.14 毫秒就得从 0 开始
      let l = n - 1; while (l > 0 && Math.abs(x[l]) < 1e-6) l--;
      for (let i = Math.max(0, l - 3); i <= l; i++) out.end = Math.max(out.end, da(Math.abs(x[i]) / pk));  // 最后几个采样
      const iz = Math.round((o.t0 + o.max - Math.min(0.06, o.max * 0.2)) * sr); let r = 0;
      if (iz > 400 && iz < n) { for (let i = iz - 400; i < iz; i++) r = Math.max(r, Math.abs(x[i])); out.tail = Math.max(out.tail, da(r / pk)); }
      const W = Math.round(0.0015 * sr), d = new Float32Array(n); for (let i = 2; i < n; i++) d[i] = Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]);
      let run = 0; const c = new Float64Array(n + 1); for (let i = 0; i < n; i++) { run += d[i]; c[i + 1] = run; }
      for (let i = W + 4; i < n - W - 4; i++) {
        if (d[i] < pk * 0.05) continue;
        const a = (c[i - 2] - c[i - 2 - W]) / W, b = (c[i + 3 + W] - c[i + 3]) / W;
        if (d[i] > 14 * Math.max(a, b) + pk * 0.02) { out.mid++; if (out.at.length < 6) out.at.push(+((i / sr - o.t0) * 1000).toFixed(1)); i += W; }
      }
    }
    return out;
  }
  // ---------- 指纹：28 个梅尔带 × 每 25 毫秒一格（前 1.6 秒），各自对齐到最响处；两个指纹的差 = 听得见的格子里平均差几 dB ----------
  const BANDS = 28, mel = f => 2595 * Math.log10(1 + f / 700), imel = m => 700 * (Math.pow(10, m / 2595) - 1);
  function print(buf) {
    const sr = buf.sampleRate, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, x = new Float64Array(L.length);
    for (let i = 0; i < x.length; i++) x[i] = (L[i] + R[i]) / 2;
    const N = 2048, hop = Math.round(0.025 * sr), S = stft(x, N, hop).slice(0, 64), m0 = mel(60), m1 = mel(11000), eg = [];
    for (let b = 0; b <= BANDS + 1; b++) eg.push(imel(m0 + (m1 - m0) * b / (BANDS + 1)));
    let top = 1e-12;
    const G = S.map(r => { const o = new Float32Array(BANDS); for (let b = 0; b < BANDS; b++) { let s = 0, w = 0; for (let k = Math.floor(eg[b] * N / sr); k <= Math.ceil(eg[b + 2] * N / sr); k++) { const f = k * sr / N, q = f < eg[b + 1] ? (f - eg[b]) / (eg[b + 1] - eg[b]) : (eg[b + 2] - f) / (eg[b + 2] - eg[b + 1]); if (q > 0 && k < N / 2) { s += r[k] * q; w += q; } } o[b] = s * (1 + b * 0.12); if (o[b] > top) top = o[b]; } return o; });
    return G.map(o => o.map(v => Math.max(-45, db(v / top))));
  }
  function apart(a, b) {
    const n = Math.max(a.length, b.length); let s = 0, w = 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < BANDS; k++) {
      const p = a[i] ? a[i][k] : -45, q = b[i] ? b[i][k] : -45, g = Math.max(p, q);
      if (g <= -38) continue;
      const u = (g + 45) / 45; s += u * Math.abs(p - q); w += u;
    }
    return w ? s / w : 0;
  }
  // ---------- 画图：一格 = 上面波形、下面频谱（40 Hz–12 kHz，对数） ----------
  const RAMP = [[8, 10, 26], [38, 30, 92], [120, 40, 130], [214, 70, 88], [250, 158, 60], [255, 246, 190]];
  function heat(v) { v = Math.max(0, Math.min(1, v)) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, Math.floor(v)), f = v - i, a = RAMP[i], b = RAMP[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  function panel(g, buf, X, Y, W, H, title, secs, t0) {
    const sr = buf.sampleRate, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, i0 = Math.max(0, Math.round((t0 || 0) * sr)), n = Math.round(secs * sr), h1 = Math.round(H * 0.3), h2 = H - h1 - 16;
    g.fillStyle = '#0a0c1c'; g.fillRect(X, Y, W, H);
    g.fillStyle = '#dfe7ff'; g.font = '12px sans-serif'; g.fillText(title, X + 4, Y + 12);
    [[L, '#59c8ff', 0.25], [R, '#ffb25e', 0.75]].forEach(([c, col, p]) => {
      g.fillStyle = col;
      for (let x = 0; x < W; x++) { let a = 0, b = 0; for (let i = i0 + Math.floor(x / W * n); i < i0 + Math.floor((x + 1) / W * n) && i < c.length; i++) { if (c[i] > a) a = c[i]; if (c[i] < b) b = c[i]; } const m = Y + 16 + h1 * p, s = h1 * 0.25 / 0.7; g.fillRect(X + x, m - a * s, 1, Math.max(1, (a - b) * s)); }
    });
    const x = new Float64Array(Math.min(n, L.length - i0)); for (let i = 0; i < x.length; i++) x[i] = (L[i + i0] + R[i + i0]) / 2;
    const N = 2048, S = stft(x, N, Math.max(64, Math.round(n / W * 2))), im = g.createImageData(W, h2), lo = Math.log(40), hi = Math.log(12000);
    for (let py = 0; py < h2; py++) {
      const f = Math.exp(hi + (lo - hi) * py / h2), f2 = Math.exp(hi + (lo - hi) * (py + 1) / h2), k0 = f2 * N / sr, k1 = Math.max(k0 + 0.01, f * N / sr);
      for (let px = 0; px < W; px++) {
        const r = S[Math.min(S.length - 1, Math.round(px / W * n / Math.max(64, Math.round(n / W * 2))))]; let v = 0;
        if (px / W * n < x.length) { if (k1 - k0 < 1) { const k = Math.floor(k0), q = k0 - k; v = r[k] * (1 - q) + r[k + 1] * q; } else for (let k = Math.ceil(k0); k <= k1; k++) v = Math.max(v, r[k]); }
        const c = heat((db(v * (1 + f / 900)) + 84) / 62), j = (py * W + px) * 4; im.data[j] = c[0]; im.data[j + 1] = c[1]; im.data[j + 2] = c[2]; im.data[j + 3] = 255;
      }
    }
    g.putImageData(im, X, Y + 16 + h1);
    g.fillStyle = 'rgba(255,255,255,.28)';
    for (let t = 0.25; t < secs; t += 0.25) g.fillRect(X + Math.round(t / secs * W), Y + 16 + h1, 1, t % 1 ? 3 : 8);
    [100, 1000].forEach(f => { const y = Y + 16 + h1 + Math.round((hi - Math.log(f)) / (hi - lo) * h2); g.fillRect(X, y, 6, 1); });
  }
  function sheet(cells, cols, w, h, secs) {
    const c = document.createElement('canvas'), rows = Math.ceil(cells.length / cols); c.width = cols * (w + 6) + 6; c.height = rows * (h + 6) + 6;
    const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#2a3050'; g.fillRect(0, 0, c.width, c.height);
    cells.forEach((q, i) => { if (q && q.buf) panel(g, q.buf, 6 + (i % cols) * (w + 6), 6 + Math.floor(i / cols) * (h + 6), w, h, q.title, q.secs || secs, q.t0); });
    return c.toDataURL('image/png').split(',')[1];
  }
  // 16 位 WAV（base64）
  function wav(buf, from) {
    const sr = buf.sampleRate, ch = buf.numberOfChannels, a = Math.round((from || 0) * sr), n = buf.length - a, b = new ArrayBuffer(44 + n * ch * 2), v = new DataView(b), s = (p, t) => { for (let i = 0; i < t.length; i++) v.setUint8(p + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * ch * 2, true);
    const D = []; for (let c = 0; c < ch; c++) D.push(buf.getChannelData(c));
    for (let i = 0, p = 44; i < n; i++) for (let c = 0; c < ch; c++, p += 2) v.setInt16(p, Math.max(-1, Math.min(1, D[c][a + i])) * 32767, true);
    const u = new Uint8Array(b); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(t);
  }
  window.SfxLab = { measure, clicks, print, apart, sheet, wav, db, da };
})();
