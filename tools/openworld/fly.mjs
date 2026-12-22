// 从镇上跑过桥、起飞、绕着大地图飞一圈再回来，每一帧的脚本花多少毫秒：找「顿一下」的地方。node tools/openworld/fly.mjs --tier high [--secs 60] [--out 文件.json]
import fs from 'fs'; import { openPage, arg } from './page.mjs';
const tier = arg('tier', 'high'), secs = +arg('secs', 40), { p, bad, close } = await openPage({ tier, q: arg('q', '') });
try {
  console.log('搭地图每一小步最长（毫秒）', JSON.stringify(await p.evaluate(() => (OW.K.buildLog || []).map(r => r.id + ' ' + r.n + ' 步，最长 ' + r.max.toFixed(1) + '（第 ' + r.at + ' 步），超过 8 的 ' + r.over + '：' + (r.slow || []).join('、')))));
  const r = await p.evaluate(async ([secs, nogov]) => {
    OW.stop(); const P = OW.P, K = OW.K, out = [], gl = K.renderer.getContext(), WAY = [['run', 15, 10], ['run', 15, -40], ['run', 15, -60], ['run', 3, -66], ['run', 4, -90], ['fly', 30, -120], ['fly', 90, -90], ['fly', 105, -10], ['fly', 40, 60], ['fly', 0, 0], ['fly', -10, -120], ['fly', 0, -250], ['fly', 20, -380], ['fly', 200, -330], ['fly', 360, -330], ['fly', 260, -110], ['fly', 60, -40], ['fly', 15, 5]];
    if (nogov && K.far) K.far.T.bud = [1e9, 1e9, 1e9, 1e9];   // --nogov 1：关掉自动收近，看没有它时到底多少
    P.x = 15; P.z = 22; P.stay = false; OW.setMode('run', true); let t = performance.now(), w = 0, up = 0; const lods = () => K.far ? K.far.isl.map(i => i.lod).join() : ''; let l0 = lods();
    for (let i = 0; i < secs * 60; i++) {
      const g = WAY[w]; if (!g) break; if (g[0] === 'fly' && P.mode !== 'fly') { OW.sky ? OW.sky() : OW.setMode('fly', true); } const a = Math.atan2(g[1] - P.x, g[2] - P.z), dx = Math.sin(a), dz = Math.cos(a), so = Math.sin(P.orb), co = Math.cos(P.orb); P.auto = [dx * co - dz * so, dx * so + dz * co]; OW.btn && (OW.btn.up = P.mode === 'fly' && w > 8 && w < 14);
      if (Math.hypot(g[1] - P.x, g[2] - P.z) < 6 || w < 5 && i > (w + 1) * 60 * 7) { w++; if (w < 5 && Math.hypot(g[1] - P.x, g[2] - P.z) >= 6) { P.x = g[1]; P.z = g[2]; } }
      t += 1000 / 60; const q = performance.now(); try { OW.frame(t); } catch (e) { return { err: String(e.stack || e) }; } const js = performance.now() - q; gl.finish(); const l1 = lods(), S = K.far ? K.far.stat : {}; out.push([js, +P.x.toFixed(0), +P.y.toFixed(1), +P.z.toFixed(0), P.mode, l1 !== l0 ? l0 + ' > ' + l1 : '', +(S.fill || 0).toFixed(1), +(S.grass || 0).toFixed(1), OW.stat.shadowNow ? 1 : 0, K.renderer.info.render.triangles, K.renderer.info.render.calls, +(S.gk || 1).toFixed(3)]); l0 = l1; S.grass = 0;
      if (i % 10 === 0) await new Promise(r => setTimeout(r, 0));
    }
    P.auto = null; return { out, w };
  }, [secs, arg('nogov', '') !== '']);
  if (r.err) console.log('出错', r.err); else { const o = r.out, q = o.map(v => v[0]).sort((a, b) => a - b), pc = f => q[Math.floor(q.length * f)].toFixed(1); console.log(tier, '走到第', r.w, '个点，', o.length, '帧；脚本毫秒：中位', pc(.5), ' 95%', pc(.95), ' 99%', pc(.99), ' 最长', q[q.length - 1].toFixed(1), '；超过 8 的', q.filter(v => v > 8).length, '帧，超过 16 的', q.filter(v => v > 16).length, '帧');
    const plain = o.filter(v => !v[8]); for (const m of ['run', 'fly']) { const a = plain.filter(v => v[4] === m); if (a.length) console.log(m, '三角形 最多', Math.max(...a.map(v => v[9])), ' 平均', Math.round(a.reduce((s, v) => s + v[9], 0) / a.length), ' 绘制次数 最多', Math.max(...a.map(v => v[10])), ' 平均', Math.round(a.reduce((s, v) => s + v[10], 0) / a.length)); }
    console.log('最慢的 14 帧 [毫秒, x, y, z, 样子, 换远近, 树, 草, 影子]'); o.map((v, i) => [i, ...v]).sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(v => console.log(' ', v[0], v[1].toFixed(1), v.slice(2, 10).join(' ')));
    if (arg('out', '')) fs.writeFileSync(arg('out'), JSON.stringify(o)); }
  console.log('页面里的错', JSON.stringify(await p.evaluate(() => OWERR)), bad.join());
} catch (e) { console.log('出错', String(e).slice(0, 800)); }
await close(); process.exit(0);
