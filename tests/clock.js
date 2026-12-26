// 假时钟：页面里的 performance.now / requestAnimationFrame / setTimeout / setInterval 由测试一帧一帧往前推（每帧 1/60 秒）。
// 跑多快、滑多远、多少毫秒停住这类测试，机器忙的时候用真时钟量不准（2026-12-17：一晚上八条线一起跑，同一份代码一会儿过一会儿不过）。
// 用法：H.open({ clock: true }) → t.save() 之后 p.evaluate(() => __vt.start())；之后 t.W(ms) 就是把页面往前推 ms 毫秒。
// 页面里：await __vt.frame() 走一帧；await __vt.run(ms, fn) 走 ms 毫秒（fn 每帧叫一次，返回 false 就停）。重新载入页面 = 回到真时钟
module.exports = function inject() {
  const now0 = performance.now.bind(performance), raf0 = window.requestAnimationFrame.bind(window), caf0 = window.cancelAnimationFrame.bind(window),
    st0 = window.setTimeout.bind(window), ct0 = window.clearTimeout.bind(window), si0 = window.setInterval.bind(window), ci0 = window.clearInterval.bind(window);
  const V = window.__vt = { on: false, t: 0, hz: 60, raf: [], tm: [], id: 1e6 };
  const put = (cb, ms, every, a) => { const id = ++V.id; V.tm.push({ id, t: V.t + Math.max(1, ms || 0), every, cb: () => cb(...a) }); return id; };
  const drop = (list, id) => { const i = list.findIndex(q => q.id === id); if (i >= 0) list.splice(i, 1); return i >= 0; };
  performance.now = () => (V.on ? V.t : now0());
  window.requestAnimationFrame = cb => { if (!V.on) return raf0(cb); const id = ++V.id; V.raf.push({ id, cb }); return id; };
  window.cancelAnimationFrame = id => { if (!drop(V.raf, id)) caf0(id); };
  window.setTimeout = (cb, ms, ...a) => (V.on && typeof cb === 'function' ? put(cb, ms, 0, a) : st0(cb, ms, ...a));
  window.clearTimeout = id => { if (!drop(V.tm, id)) ct0(id); };
  window.setInterval = (cb, ms, ...a) => (V.on && typeof cb === 'function' ? put(cb, ms, Math.max(1, ms || 0), a) : si0(cb, ms, ...a));
  window.clearInterval = id => { if (!drop(V.tm, id)) ci0(id); };
  // 让排着的 Promise、消息都走完再往下
  const mc = new MessageChannel(); let wake = null; mc.port1.onmessage = () => { const w = wake; wake = null; if (w) w(); };
  const flush = () => new Promise(r => { wake = r; mc.port2.postMessage(0); });
  const safe = (f, a) => { try { f(a); } catch (e) { st0(() => { throw e; }, 0); } };   // 照样算「没接住的错误」
  // 换成假时钟的那一刻，游戏的下一帧多半已经挂在真时钟上了。不等它响完就往前推，快的机器几毫秒推完几十帧，游戏一帧都没跑（2026-12-26：free 的第一次推摇杆偶尔不动）。
  // 等两帧真的：第一帧里老的都响了、重新挂到假时钟上；页面藏着不出帧的，最多等 1 秒
  V.start = () => { if (!V.on) { V.t = now0(); V.on = true; V.ready = new Promise(r => { raf0(() => raf0(r)); st0(r, 1000); }).then(() => { V.ready = null; }); } return V.ready; };
  V.frame = async () => {
    if (V.ready) await V.ready;
    const end = V.t + 1000 / V.hz;
    for (;;) {
      let b = null; for (const q of V.tm) if (q.t <= end && (!b || q.t < b.t)) b = q;
      if (!b) break;
      V.t = Math.max(V.t, b.t); if (b.every) b.t += b.every; else drop(V.tm, b.id);
      safe(b.cb); await flush();
    }
    V.t = end; const q = V.raf; V.raf = [];
    for (const f of q) safe(f.cb, V.t);
    await flush();
    return V.t;
  };
  V.run = async (ms, fn) => { const end = V.t + ms - .01; while (V.t < end) { await V.frame(); if (fn && fn() === false) break; } };
};
