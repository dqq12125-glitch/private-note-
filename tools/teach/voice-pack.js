// 把第 2 座岛起的教学配音打成一座岛一个文件（手机上 teach/units.js 下、存、放）
//   node tools/teach/voice-pack.js [en] [es] [ja] [zh] [--src dist/teach-voice] [--out dist/packs] [--units 2,3]
//   读 <src>/<语言>/uNN/（voice.py --unit=N 出的 index.json、time.json、<声音>/<键>.ogg）→ <out>/teach/<语言>/uNN-<crc>.bin 和 index.json
//   打完再跑一次 node tools/pack/build.js --catalog（_headers 要带上 /teach）。同样的输入逐字节一样；旧的 .bin 留着（正在下的人还要）
//   node tools/teach/voice-pack.js --check [--out dist/packs]   核对大小、crc、每段对得上
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), P = require('../../packs.js')._;
const LANGS = ['en', 'es', 'ja', 'zh'], enc = o => new TextEncoder().encode(JSON.stringify(o));
const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
function args(a) {
  const v = n => { const i = a.indexOf('--' + n); return i < 0 ? '' : a[i + 1]; };
  return { langs: a.filter(x => LANGS.includes(x)), check: a.includes('--check'), src: path.resolve(v('src') || process.env.ECHO_TEACH_VOICE || path.join(ROOT, 'dist/teach-voice')), out: path.resolve(v('out') || path.join(ROOT, 'dist/packs')), units: v('units') ? v('units').split(',').map(Number) : null };
}
function pack(o) {
  const out = [];
  for (const l of o.langs.length ? o.langs : LANGS) {
    const sd = path.join(o.src, l), od = path.join(o.out, 'teach', l); if (!fs.existsSync(sd)) continue;
    fs.mkdirSync(od, { recursive: true });
    const fn = path.join(od, 'index.json'), idx = fs.existsSync(fn) ? J(fn) : { fmt: 1, lang: l, units: {} };
    for (const u of fs.readdirSync(sd).filter(x => /^u\d\d$/.test(x)).sort()) {
      const z = +u.slice(1), d = path.join(sd, u); if (o.units && !o.units.includes(z)) continue;
      const dur = J(path.join(d, 'index.json')), time = J(path.join(d, 'time.json')), items = [{ g: '_', k: 'index', data: enc({ dur, time }) }];
      for (const v of Object.keys(dur).sort()) for (const k of Object.keys(dur[v]).sort()) items.push({ g: v, k, data: new Uint8Array(fs.readFileSync(path.join(d, v, k + '.ogg'))) });
      const b = P.packBundle(items), crc = P.crcHex(b), file = u + '-' + crc + '.bin';
      if (b.length > 24 * 1048576) throw new Error(l + ' ' + u + ' 太大（一个文件最多 25 MiB）：' + b.length);
      fs.writeFileSync(path.join(od, file), b);
      idx.units[z] = { file, bytes: b.length, crc, n: items.length }; out.push([l, z, items.length - 1, b.length]);
    }
    fs.writeFileSync(fn, JSON.stringify(idx, null, 1) + '\n');
  }
  return out;
}
function check(out) {
  const bad = [], root = path.join(out, 'teach'); let n = 0; if (!fs.existsSync(root)) return { n, bad };
  for (const l of fs.readdirSync(root)) {
    const idx = J(path.join(root, l, 'index.json')); if (idx.fmt !== 1 || idx.lang !== l) bad.push(l + ' index');
    for (const [z, f] of Object.entries(idx.units)) {
      n++; const w = l + ' ' + z + ' ', p = path.join(root, l, f.file); if (!fs.existsSync(p)) { bad.push(w + '没有 ' + f.file); continue; }
      const b = new Uint8Array(fs.readFileSync(p)); if (b.length !== f.bytes || P.crcHex(b) !== f.crc) { bad.push(w + '大小或 crc 不对'); continue; }
      const { items, at } = P.readBundle(b), m = JSON.parse(new TextDecoder().decode(b.subarray(at[0], at[0] + items[0][2]))), has = new Set(items.slice(1).map(x => x[0] + '/' + x[1]));
      let k = 0; for (const v of Object.keys(m.dur)) for (const x of Object.keys(m.dur[v])) { k++; if (!has.has(v + '/' + x)) bad.push(w + '缺 ' + v + '/' + x); if (!m.time[v] || !m.time[v][x]) bad.push(w + '没有时间点 ' + v + '/' + x); }
      if (k !== items.length - 1 || items.length !== f.n) bad.push(w + '段数不对');
    }
  }
  return { n, bad };
}
module.exports = { pack, check };
if (require.main === module) {
  const o = args(process.argv.slice(2));
  if (!o.check) for (const [l, z, n, b] of pack(o)) console.log(l, '岛', z, n + ' 段', (b / 1048576).toFixed(2) + ' MiB');
  const r = check(o.out); console.log(r.bad.length ? '✗ ' + r.bad.slice(0, 20).join('\n✗ ') : '对得上：' + r.n + ' 个文件'); if (r.bad.length) process.exit(1);
}
