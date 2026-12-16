// 回声岛 · 指路：从主角站的地方到「现在要做」的地方，下一步该往哪走。只算路，不碰页面（Node 里也能用，见 tests/guide.test.js）
// 地图怎么连用 EchoMaps 的出入口（warps / dives / surfaces / 渡轮），能不能走和 world.js 的走路规矩一样：
//   台阶只能往下跳、冰面一直滑、水要踏浪、小树 / 裂石 / 大石头 / 瀑布要有对应的回声贝和徽章、人和守卫挡路、关着的机关门过不去。
// 玩家现在过不去的地方不会算进路里；算不出来就返回 null（画面上什么都不指）。
(function () {
  'use strict';
  const DX = [0, 0, -1, 1], DY = [-1, 1, 0, 0];
  const WALK = '.,=F^v<>o@S:_ueI%U';
  // 每种格子走一步算多少：沿着小路走最便宜，草丛贵一点（会遇到怪兽），要用回声技能的更贵（有别的路就不绕去砍树）
  const COST = { '=': 2, ',': 5 }, WATER = 4, FALL = 5, CUT = 12, PUSH = 14;
  const HOP = 8;   // 换一张地图算几格的路
  const EDGE = { '^': [0, 1], v: [0, -1], '<': [1, 0], '>': [-1, 0] };

  // ---------- 一张地图里：从一格出发到每一格的最短路（按上面的价钱）----------
  // 数组都是共用的，大小够最大的地图；算一次不新建东西（world.js 走路的时候会一直算）
  let CAP = 0, dist, prev, how, block, rock, heap, nh = 0;
  function room(n) {
    if (n <= CAP) return;
    CAP = Math.max(n, 48 * 80);
    dist = new Int32Array(CAP); prev = new Int16Array(CAP); how = new Uint8Array(CAP); block = new Uint8Array(CAP); rock = new Uint8Array(CAP);
    heap = new Int32Array(CAP * 4 + 16);
  }
  const push = v => { let i = nh++; while (i > 0) { const p = (i - 1) >> 1; if (heap[p] <= v) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  const pop = () => {
    const top = heap[0], v = heap[--nh]; let i = 0;
    for (;;) { let c = i * 2 + 1; if (c >= nh) break; if (c + 1 < nh && heap[c + 1] < heap[c]) c++; if (heap[c] >= v) break; heap[i] = heap[c]; i = c; }
    heap[i] = v;
    return top;
  };
  // 每张地图记一份：warp 能踩上去的出口格（踩上去就换地图，路不能从上面穿过去）、水边的出口格（要踏浪）、门和洞口；
  // code 每一格是什么：0 过不去，1–9 能走（就是价钱），下面这几种另外算
  const C_L = 20, C_W = 21, C_N = 22, C_B = 23, C_G = 24, C_WET = 25, C_F = 26, C_I = 27;
  const CODE = { L: C_L, '~': C_W, D: C_W, w: C_F, n: C_N, b: C_B, '|': C_G, I: C_I };
  const INFO = new WeakMap();
  function info(m) {
    let o = INFO.get(m);
    if (o) return o;
    const n = m.W * m.H;
    o = { warp: new Uint8Array(n), code: new Uint8Array(n) };   // warp：1 能踩的出口、2 水边的出口、3 门和洞口（在下面一格往上走）
    for (let y = 0, i = 0; y < m.H; y++) for (let x = 0; x < m.W; x++, i++) { const c = m.grid[y][x]; o.code[i] = CODE[c] || (WALK.includes(c) ? COST[c] || 3 : 0); }
    m.warps.forEach(w => {
      const d = EDGE[w.via], c = (m.grid[w.y] || [])[w.x], i = w.y * m.W + w.x;
      o.warp[i] = d && '~Dw'.includes((m.grid[w.y + d[1]] || [])[w.x + d[0]] || '#') ? 2 : WALK.includes(c) ? 1 : 3;
      if (o.warp[i] === 2) o.code[i] = C_WET;
    });
    INFO.set(m, o);
    return o;
  }
  let cur = null, cw = 0, sk = {}, live = false, code = null;   // 正在算的地图、它的宽、有哪些技能、是不是人站着的这张（砍掉的树、推过的石头看现在的）、它的格子表
  const key = (x, y) => x + ',' + y;
  function use(env, m) { cur = m; cw = m.W; sk = env.skills || {}; live = env.cur === m; code = info(m).code; }
  // 格子现在是什么（砍掉的树、碎掉的石头、开了的机关门当地面）；0 = 墙、地图外面
  function at0(env, x, y) {
    if (y < 0 || x < 0 || y >= cur.H || x >= cw) return 0;
    const c = code[y * cw + x];
    if (c !== C_N && c !== C_B && c !== C_G) return c;
    if (live) return (cur._cleared && cur._cleared.has(key(x, y))) || (cur._open && cur._open.has(key(x, y))) ? 3 : c;
    if (c === C_G && env.gate) { const g = cur.gates.find(q => q.x === x && q.y === y); if (g && env.gate(cur, g.i)) return 3; }
    return c;
  }
  // 走上这种格子（c，第 i 格；dy：往哪边走，瀑布要分上下）多少钱，0 = 不能
  function fee(c, i, dy) {
    if (!c || block[i]) return 0;
    if (rock[i]) return sk.strength ? PUSH : 0;
    if (c < 10) return c;
    if (c === C_I) return 3;
    if (c === C_W || c === C_WET) return sk.surf ? WATER : 0;
    if (c === C_N) return sk.cut ? CUT : 0;
    if (c === C_B) return sk.smash ? CUT : 0;
    if (c === C_F) return sk.surf && (dy > 0 || (dy < 0 && sk.falls)) ? FALL : 0;
    return 0;
  }
  function flood(env, m, sx, sy) {
    use(env, m);
    const n = m.W * m.H, W = info(m).warp;
    room(n);
    dist.fill(-1, 0, n); block.fill(0, 0, n); rock.fill(0, 0, n); nh = 0;
    for (let i = 0; i < m.npcs.length; i++) { const q = m.npcs[i]; if (q.x >= 0 && q.y >= 0 && q.x < cw && q.y < m.H && env.vis(m, q)) block[q.y * cw + q.x] = 1; }
    const bs = live && m._bould ? m._bould : m.boulders || [];
    for (let i = 0; i < bs.length; i++) rock[bs[i].y * cw + bs[i].x] = 1;
    const s = sy * cw + sx;
    dist[s] = 0; prev[s] = -1; how[s] = 0;
    push(s);
    while (nh) {
      const v = pop(), i = v & 4095, d = v >> 12;
      if (d !== dist[i]) continue;
      if (i !== s && (W[i] === 1 || W[i] === 2)) continue;
      const x = i % cw, y = (i / cw) | 0;
      for (let k = 0; k < 4; k++) {
        const dx = DX[k], dy = DY[k];
        let nx = x + dx, ny = y + dy, c = 0, h = 0, t = at0(env, nx, ny);
        if (!t) continue;
        if (t === C_L) { if (dy !== 1) continue; ny += 1; t = at0(env, nx, ny); c = 2; }   // 台阶：往下跳两格
        if (t === C_F && dy === 0) continue;   // 瀑布两边进不去
        let j = ny * cw + nx, e = fee(t, j, dy);
        if (!e) continue;
        c += e;
        if (rock[j]) h = 1;
        while (t === C_I) { const u = at0(env, nx + dx, ny + dy); e = fee(u, j + dx + dy * cw, dy); if (!e) break; nx += dx; ny += dy; j += dx + dy * cw; c += e; h = 1; t = u; }   // 冰面：一直滑到撞上东西
        const nd = d + c;
        if (dist[j] < 0 || nd < dist[j]) { dist[j] = nd; prev[j] = i; how[j] = h; push(nd * 4096 + j); }
      }
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cw || y >= cur.H ? -1 : dist[y * cw + x]);
  // 站到哪一格就算到了 (x, y)：能踩的站上去；门、洞口站在下面一格；人、牌子站在旁边（隔着柜台也行）。返回格子号，-1 = 到不了
  function standExit(w) { const k = info(cur).warp[w.y * cw + w.x]; return k === 3 ? (at(w.x, w.y + 1) >= 0 ? (w.y + 1) * cw + w.x : -1) : at(w.x, w.y) >= 0 ? w.y * cw + w.x : -1; }
  function standBy(x, y, on) {
    if (on && at(x, y) >= 0 && !block[y * cw + x]) return y * cw + x;
    let best = -1, bd = 1e9;
    for (let k = 0; k < 4; k++) {
      let nx = x + DX[k], ny = y + DY[k], d = at(nx, ny);
      if (d < 0 && cur.grid[ny] && cur.grid[ny][nx] === 'Q') { nx += DX[k]; ny += DY[k]; d = at(nx, ny); }
      if (d >= 0 && d < bd) { bd = d; best = ny * cw + nx; }
    }
    return best;
  }

  // ---------- 目标 ----------
  // t：{ map, npc?, x?, y? } / { map, role }（那张图上的这种人，比如岛主）/ { z }（第 z 座岛的小镇）/ { role }（随便哪张图上最近的，比如护士）。npc 可以是好几个（哪个近去哪个）
  // 在现在这张图（刚 flood 过）上找到目标了吗：{ i 站哪格, x, y, kind, npc } / 'map' 只知道在这张图上 / null 不在这张图 / 'shut' 在这张图、但是走不到
  const homeOf = t => t.map || (t.role || t.z == null ? '' : 't' + t.z);
  function found(env, m, t) {
    const here = homeOf(t);
    if (here ? m.id !== here : !t.role) return null;
    if (t.npc || t.role) {
      let best = null, any = false;
      for (const n of m.npcs) {
        if (!(t.role ? n.role === t.role : Array.isArray(t.npc) ? t.npc.includes(n.id) : t.npc === n.id) || !env.vis(m, n)) continue;
        any = true;
        const i = standBy(n.x, n.y);
        if (i >= 0 && (!best || dist[i] < dist[best.i])) best = { i, x: n.x, y: n.y, kind: 'npc', npc: n.id };
      }
      if (any) return best || 'shut';
      if (!here) return null;
    }
    if (t.x != null) { const i = standBy(t.x, t.y, true); return i >= 0 ? { i, x: t.x, y: t.y, kind: 'spot' } : 'shut'; }
    return 'map';
  }
  const kindOf = w => (w.via === 'door' || w.via === 'K' ? 'door' : w.via === 'D' ? 'dive' : w.via === 'U' ? 'up' : 'exit');

  // ---------- 整个世界：要经过哪几张图 ----------
  // from：{ map, x, y }。返回 { legs: [{ map, x, y, kind, to, gk, npc }…], vague }：一段一段的路，最后一段是目标本身；
  // vague：只知道在那张图上（legs 的最后一段走到那张图的门口为止；人已经在那张图上的话 legs 是空的）。到不了返回 null
  function plan(env, from, target) {
    const here = target ? homeOf(target) : '';
    if (!target || !(here ? env.get(here) : target.role)) return null;
    const N = [], seen = new Map(), open = [];
    // 只有一个出口的屋子（民房、休息站……）：要找的人不在里面就不用进去看
    const skip = m => (here ? m.id !== here : !m.npcs.some(n => n.role === target.role)) && m.groups.length < 2 && !m.npcs.some(n => n.role === 'ferry');
    const add = (map, x, y, g, par, leg) => {
      const k = map + '|' + x + ',' + y, o = seen.get(k);
      if (o && o.g <= g) return;
      const n = { map, x, y, g, par, leg }; seen.set(k, n); N.push(n); open.push(n);
    };
    const back = (n, last) => { const legs = last ? [last] : []; for (; n && n.par; n = n.par) legs.unshift(n.leg); return legs; };
    add(from.map, from.x, from.y, 0, null, null);
    let half = null, best = null;
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].g < open[bi].g) bi = i;
      const n = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (seen.get(n.map + '|' + n.x + ',' + n.y) !== n) continue;
      if (best && n.g >= best.g) break;
      if (half && n.g > half.g + 400) break;   // 到了那张图、但是走不到那个人跟前（机关门关着）：附近绕一绕还不行就算了
      const m = env.get(n.map);
      if (!m) continue;
      flood(env, m, n.x, n.y);
      const f = found(env, m, target);
      if (f === 'map' || (f === 'shut' && m.room === 'G')) return { legs: back(n), vague: true };
      if (f === 'shut') { if (!half) half = n; }
      else if (f) { const g = n.g + dist[f.i]; if (!best || g < best.g) best = { g, n, leg: { map: m.id, x: f.x, y: f.y, kind: f.kind, npc: f.npc } }; }
      // 每组出口挑最近的一格
      const go = (list) => {
        for (let a = 0; a < list.length;) {
          const w0 = list[a], gk = w0.arrive.slice(0, w0.arrive.lastIndexOf(':')) + w0.to; let w1 = null, d1 = 1e9;
          for (; a < list.length && list[a].to === w0.to && list[a].arrive.slice(0, list[a].arrive.lastIndexOf(':')) + list[a].to === gk; a++) { const i = standExit(list[a]); if (i >= 0 && dist[i] < d1) { d1 = dist[i]; w1 = list[a]; } }
          if (!w1) continue;
          const tm = env.get(w1.to); if (!tm || skip(tm)) continue;
          const p = env.arrival(tm, w1.arrive);
          add(w1.to, p.x, p.y, n.g + d1 + HOP, n, { map: m.id, x: w1.x, y: w1.y, kind: kindOf(w1), to: w1.to, gk });
        }
      };
      go(m.warps);
      if (sk.dive) go(m.dives);
      go(m.surfaces);
      for (const q of m.npcs) {
        if (q.role !== 'ferry' || !q.to || !env.vis(m, q) || !(q.badge == null || env.badges >= q.badge) || (q.need && !(env.flag && env.flag(q.need)))) continue;
        const i = standBy(q.x, q.y), tm = i >= 0 && env.get(q.to); if (!tm) continue;
        const p = q.how ? env.arrival(tm, q.how) : tm.start;
        add(q.to, p.x, p.y, n.g + dist[i] + HOP, n, { map: m.id, x: q.x, y: q.y, kind: 'npc', to: q.to, npc: q.id });
      }
    }
    if (best) return { legs: back(best.n, best.leg), vague: false };
    return half ? { legs: back(half), vague: true } : null;
  }

  // ---------- 这张图里：从 (x, y) 走到这一段的终点，一格一格的路 ----------
  // out：{ xs, ys（Int16Array）, n, cut, x, y, kind, npc, to }，反复用同一个。路的第 0 格是自己脚下，最后一格是出口 / 门 / 人旁边；
  // cut：到第几格为止可以把路画出来——后面是冰面、推石头这种要自己动脑筋的，不画。走不到返回 false
  const MAXP = 1024, rx = new Int16Array(MAXP), ry = new Int16Array(MAXP), rh = new Uint8Array(MAXP);
  const pathBuf = () => ({ xs: new Int16Array(MAXP), ys: new Int16Array(MAXP), n: 0, cut: 0, x: 0, y: 0, kind: '', npc: null, to: null });
  function path(env, m, sx, sy, leg, out) {
    flood(env, m, sx, sy);
    let i = -1, gx = leg.x, gy = leg.y;
    if (leg.gk) {   // 出口：同一组里离得最近的一格
      let bd = 1e9;
      const list = leg.kind === 'dive' ? m.dives : leg.kind === 'up' ? m.surfaces : m.warps;
      for (let a = 0; a < list.length; a++) { const w = list[a]; if (w.to !== leg.to || !w.arrive.startsWith(leg.gk.slice(0, leg.gk.length - leg.to.length) + ':')) continue; const s = standExit(w); if (s >= 0 && dist[s] < bd) { bd = dist[s]; i = s; gx = w.x; gy = w.y; } }
    } else if (leg.kind === 'npc') { const q = m.npcs.find(z => z.id === leg.npc && env.vis(m, z)); if (q) { gx = q.x; gy = q.y; i = standBy(gx, gy); } }
    else i = standBy(gx, gy, true);
    if (i < 0) return false;
    // 从终点倒着走回来；跳台阶、滑冰一下走了好几格的，把中间的补上
    let k = 0;
    const put = (x, y, h) => { if (k < MAXP) { rx[k] = x; ry[k] = y; rh[k] = h; k++; } };
    if (leg.kind === 'door' && i !== gy * cw + gx) put(gx, gy, 0);
    for (let j = i, g = 0; j >= 0 && g < 4096; j = prev[j], g++) {
      const x = j % cw, y = (j / cw) | 0, p = prev[j], h = how[j];
      put(x, y, h);
      if (p >= 0) { const px = p % cw, py = (p / cw) | 0, sx1 = Math.sign(px - x), sy1 = Math.sign(py - y); for (let a = x + sx1, b = y + sy1; a !== px || b !== py; a += sx1, b += sy1) put(a, b, h); }
    }
    out.n = k; out.cut = k;
    for (let a = 0; a < k; a++) { const b = k - 1 - a; out.xs[a] = rx[b]; out.ys[a] = ry[b]; if (rh[b] && out.cut === k) out.cut = a; }
    out.x = gx; out.y = gy; out.kind = leg.kind; out.npc = leg.npc || null; out.to = leg.to || null;
    return true;
  }
  // 沿着路往前看：最远的、中间没有东西挡着的那一格（最多看 far 格）——箭头指着它，绕弯的地方就指着弯口，不会指着墙和过不去的水
  // （紧接着 path() 叫：挡路的人、石头用的是刚才那一遍算出来的）
  // 前面是冰面、推石头（cut）：只指到它跟前；人已经在跟前、在冰上了，就指这一下要往哪边滑 / 推（冰上斜着指没有用，一踩上去就滑跑了）
  function aim(env, m, p, far) {
    use(env, m);
    const x0 = p.xs[0], y0 = p.ys[0];
    let n = Math.min(p.n - 1, far || 14), best = Math.min(1, n);
    if (p.cut < p.n && p.cut <= 1) { const dx = p.xs[1] - x0, dy = p.ys[1] - y0; while (best < n && p.xs[best + 1] - p.xs[best] === dx && p.ys[best + 1] - p.ys[best] === dy) best++; return best; }
    if (p.cut < p.n) n = Math.min(n, p.cut - 1);
    for (let i = 2; i <= n; i++) if (clear(env, x0, y0, p.xs[i], p.ys[i])) best = i;
    return best;
  }
  function clear(env, x0, y0, x1, y1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .34));
    for (let i = 1; i < n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n), c = at0(env, x, y);
      if (x === x0 && y === y0) continue;
      if (c === C_I || !(c === C_L ? y1 > y0 : fee(c, y * cw + x, Math.sign(y1 - y0)))) return false;
    }
    return true;
  }
  // 画面上的箭头往哪转（弧度，0 = 朝上，顺时针为正）：(dx, dy) 是地图上的方向，yaw 是镜头转到哪（R.heading()：「往画面里走」在地上是 (-sin, -cos)）
  const turn = (dx, dy, yaw) => Math.atan2(dx * Math.cos(yaw) - dy * Math.sin(yaw), -dx * Math.sin(yaw) - dy * Math.cos(yaw));

  // 走回头路、拐弯用：整张图能走到几格（测试用）
  const reach = (env, m, x, y) => { flood(env, m, x, y); const o = new Set(); for (let i = 0; i < m.W * m.H; i++) if (dist[i] >= 0) o.add(key(i % m.W, (i / m.W) | 0)); return o; };

  const API = { plan, path, pathBuf, aim, turn, reach, SKILL_BADGE: { cut: 3, smash: 4, strength: 6, surf: 8, dive: 10, falls: 12 } };
  if (typeof window !== 'undefined') window.EchoGuide = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
