// 大地图试跑：显卡里一共放了多少东西（贴图、画布、网格顶点），自己记账。iPhone 不告诉网页用了多少内存；旧手机要是把页面收走了，得知道当时占了多少。
// openworld.html 在搭地图之前就装上；「先记一下现在的游戏」由 openworld-trial.js 装（那一页那时还没建过画面）。只有试验包里有。
// 只在「新建 / 删掉」一样东西的时候算一次，每一帧改数据的那些（bufferSubData、texSubImage2D）不碰，不拖慢。问「现在绑着哪一个」浏览器自己记着，不用等显卡。
(() => {
  'use strict';
  if (window.EchoGpu || !window.WebGL2RenderingContext) return;
  const P = WebGL2RenderingContext.prototype, sum = { tex: 0, rt: 0, buf: 0 }, was = new WeakMap();   // was：这一样东西记在哪一类、多少字节
  const gone = window.FinalizationRegistry ? new FinalizationRegistry(e => { sum[e.k] -= e.b; e.b = 0; }) : null;   // 没有明着删、被浏览器回收掉的也要减
  const put = (o, k, b) => { if (!o) return; let e = was.get(o); if (!e) { was.set(o, e = { k, b: 0 }); if (gone) gone.register(o, e); } sum[k] += b - e.b; e.b = b; };
  const cut = o => { const e = o && was.get(o); if (e) { sum[e.k] -= e.b; e.b = 0; } };
  // 一个点几个字节（没写的按 4 个算）
  const BPP = { 0x8229: 1, 0x1903: 1, 0x822B: 2, 0x81A5: 2, 0x822D: 2, 0x881A: 8, 0x8CAD: 8, 0x8814: 16, 0x1907: 4, 0x8051: 4, 0x8C41: 4 }, bpp = f => BPP[f] || 4;
  const TB = { 0x0DE1: 0x8069, 0x8513: 0x8514, 0x806F: 0x806A, 0x8C1A: 0x8C1D }, cube = t => t >= 0x8515 && t <= 0x851A, texOf = (g, t) => g.getParameter(TB[cube(t) ? 0x8513 : t] || 0x8069), bufOf = (g, t) => g.getParameter(t === 0x8893 ? 0x8895 : t === 0x8892 ? 0x8894 : 0x8A28);
  const wrap = (n, f) => { const o = P[n]; if (o) P[n] = function () { const r = o.apply(this, arguments); try { f(this, arguments); } catch (e) { /* 记账出错不能影响画面 */ } return r; }; };
  const pyr = (w, h, n) => { let s = 0; for (let i = 0; i < n; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i); return s; };
  wrap('texStorage2D', (g, a) => put(texOf(g, a[0]), 'tex', pyr(a[3], a[4], a[1]) * bpp(a[2]) * (a[0] === 0x8513 ? 6 : 1)));
  wrap('texStorage3D', (g, a) => put(texOf(g, a[0]), 'tex', pyr(a[3], a[4], a[1]) * a[5] * bpp(a[2])));
  wrap('texImage2D', (g, a) => { if (a[1]) return; const s = a.length < 9 ? a[5] : null, w = s ? s.naturalWidth || s.width : a[3], h = s ? s.naturalHeight || s.height : a[4]; put(texOf(g, a[0]), 'tex', w * h * bpp(a[2]) * (cube(a[0]) ? 6 : 1)); });
  wrap('renderbufferStorage', (g, a) => put(g.getParameter(0x8CA7), 'rt', a[2] * a[3] * bpp(a[1])));
  wrap('renderbufferStorageMultisample', (g, a) => put(g.getParameter(0x8CA7), 'rt', Math.max(1, a[1]) * a[3] * a[4] * bpp(a[2])));
  wrap('bufferData', (g, a) => put(bufOf(g, a[0]), 'buf', typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0));
  wrap('deleteTexture', (g, a) => cut(a[0])); wrap('deleteRenderbuffer', (g, a) => cut(a[0])); wrap('deleteBuffer', (g, a) => cut(a[0]));
  const mb = v => Math.round(v / 1048576);
  window.EchoGpu = { sum, mb: () => ({ tex: mb(sum.tex), rt: mb(sum.rt), buf: mb(sum.buf), all: mb(sum.tex + sum.rt + sum.buf) }) };
})();
