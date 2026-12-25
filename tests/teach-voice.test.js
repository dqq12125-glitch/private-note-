// 回声岛 · 第 0、1 座岛配音和安装包课程文本的检查：node tests/teach-voice.test.js
// 核对内容：
// 1. assets/course/{es,ja,zh}.js 和 tools/course/build.js 一字不差、无 VOICE、packs.js 读得出来、gzip 大小合理
// 2. tools/teach/voice-list.js 四门语言（en/es/ja/zh）零撞键、零缺读音
// 3. assets/teach/voice/<语言>/ 下每一段要录的 .ogg 都在（缺的列出来）、没有多余的旧 .ogg、头是合法 Ogg/Opus
// 4. index.json 形状 { 声音: { 键: 百分之一秒 } } 与名单一一对应，教的内容 f/m 成对、12 位岛民齐全
// 5. time.json 形状 { 声音: { 键: [开始0, …, 结束] } } 单调递增、长度等于单位数 + 1、不超过时长
// 6. 抽查解码（有 ffmpeg 时）确认音频非静音且不削波；核对 iOS/安卓打包脚本会带上 assets/teach/voice 和 assets/course
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const VOICE_DIR = path.join(ROOT, 'assets', 'teach', 'voice');
const VL = require(path.join(ROOT, 'tools', 'teach', 'voice-list.js'));
const CB = require(path.join(ROOT, 'tools', 'teach', 'course-bundle.js'));
const { key: clipKey } = require(path.join(ROOT, 'tools', 'voice', 'key.js'));

const CAST = ['sam', 'costa', 'rosa', 'tom', 'polly', 'echo', 'hugo', 'rick', 'pen', 'lucy', 'clerk', 'brush'];
let fails = 0;
const check = (ok, what, extra) => {
  console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + JSON.stringify(extra).slice(0, 600) : ''));
  if (!ok) fails++;
  return ok;
};

// 算一句话的单位数（和 tools/teach/voice.py 顶部约定一致）：英西 = 词数，中文 = 拼音音节数，日语 = 拍数
function unitCount(lang, clip) {
  if (lang === 'en' || lang === 'es') return clip.t.trim().split(/\s+/).filter(Boolean).length;
  if (lang === 'zh') return (clip.r || []).reduce((s, x) => s + x[1].trim().split(/\s+/).filter(Boolean).length, 0);
  if (lang === 'ja') {
    const rr = (clip.r || []).map(x => x[1]).join('');
    return [...rr].filter(ch => !'ゃゅょぁぃぅぇぉャュョァィゥェォ・ '.includes(ch)).length;
  }
  return 0;
}

// 查一个文件是不是合法的 Ogg Opus（头四字节 OggS，且前 64 字节含 OpusHead）
function isOggOpus(fn) {
  try {
    const fd = fs.openSync(fn, 'r');
    const buf = Buffer.alloc(64);
    const n = fs.readSync(fd, buf, 0, 64, 0);
    fs.closeSync(fd);
    const st = fs.statSync(fn);
    return st.size >= 200 && n >= 36 && buf.toString('latin1', 0, 4) === 'OggS' && buf.includes(Buffer.from('OpusHead'));
  } catch (e) { return false; }
}

(async () => {
  // ---------- 1. 安装包里的课程文本（assets/course/{es,ja,zh}.js） ----------
  const cbRun = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'teach', 'course-bundle.js'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  check(cbRun.status === 0, 'course-bundle.js --check 通过（es / ja / zh 均为最新）', (cbRun.stdout + cbRun.stderr).trim());

  const gzMax = { es: 250, ja: 450, zh: 450 };
  for (const l of CB.LANGS) {
    const fn = CB.fileOf(l);
    check(fs.existsSync(fn), `assets/course/${l}.js 存在`);
    if (!fs.existsSync(fn)) continue;
    const code = fs.readFileSync(fn, 'utf8');
    const probs = CB.problems(l, code);
    check(probs.length === 0, `assets/course/${l}.js 通过结构与 packs.js 校验`, probs);
    const gzKb = Math.round(zlib.gzipSync(code).length / 1024);
    check(gzKb > 50 && gzKb <= gzMax[l], `assets/course/${l}.js gzip 大小合理（${gzKb} KB ≤ ${gzMax[l]} KB）`);
  }

  // ---------- 2–5. 四门语言的配音、index.json、time.json ----------
  const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
  let totalClips = 0, totalBytes = 0;

  for (const lang of VL.LANGS) {
    const spec = VL.list(lang); spec.clips = spec.clips.filter(c => c.u <= 1);   // 第 2 座岛起的不在安装包里（teach/units.js、tests/teach-units.test.js）
    check(spec.clash.length === 0, `${lang} 名单零撞键`, spec.clash.slice(0, 5));
    check(spec.unread.length === 0, `${lang} 名单零缺读音`, spec.unread.slice(0, 5));
    check(spec.clips.length > 500, `${lang} 名单有 ${spec.clips.length} 段配音`);
    check(spec.clips.every(c => c.k === clipKey(c.t)), `${lang} 所有文件名键与 tools/voice/key.js 一致`);

    const ldir = path.join(VOICE_DIR, lang);
    const idxFn = path.join(ldir, 'index.json');
    const tmFn = path.join(ldir, 'time.json');
    check(fs.existsSync(idxFn) && fs.existsSync(tmFn), `${lang} 存在 index.json 和 time.json`);
    if (!fs.existsSync(idxFn) || !fs.existsSync(tmFn)) continue;

    const idx = JSON.parse(fs.readFileSync(idxFn, 'utf8'));
    const tm = JSON.parse(fs.readFileSync(tmFn, 'utf8'));
    const wantSet = new Set(spec.clips.map(c => c.v + '/' + c.k));
    const missing = [], badHeader = [], badIdx = [], badTm = [];
    const byVoice = new Map();

    for (const c of spec.clips) {
      if (!byVoice.has(c.v)) byVoice.set(c.v, new Set());
      byVoice.get(c.v).add(c.k);
      const fn = path.join(ldir, c.v, c.k + '.ogg');
      if (!fs.existsSync(fn)) {
        missing.push(`${c.v}/${c.k} (${c.t})`);
        continue;
      }
      totalClips++;
      totalBytes += fs.statSync(fn).size;
      if (!isOggOpus(fn)) badHeader.push(`${c.v}/${c.k}`);

      const d = idx[c.v] && idx[c.v][c.k];
      if (!Number.isInteger(d) || d < 1 || d > 3000) badIdx.push(`${c.v}/${c.k}=${d}`);

      const arr = tm[c.v] && tm[c.v][c.k];
      const u = unitCount(lang, c);
      const mono = Array.isArray(arr) && arr.length === u + 1 && arr.every((x, i) => Number.isInteger(x) && x >= 0 && x <= d && (i === 0 || x >= arr[i - 1])) && arr[arr.length - 1] > 0;
      if (!mono) badTm.push({ id: `${c.v}/${c.k}`, t: c.t, wantLen: u + 1, dur: d, arr });
    }

    // 检查目录里有没有多余的 .ogg
    const extra = [];
    if (fs.existsSync(ldir)) {
      for (const v of fs.readdirSync(ldir)) {
        const vd = path.join(ldir, v);
        if (!fs.statSync(vd).isDirectory()) continue;
        for (const f of fs.readdirSync(vd)) {
          if (f.endsWith('.ogg') && !wantSet.has(v + '/' + f.slice(0, -4))) extra.push(v + '/' + f);
        }
      }
    }
    // 检查 index.json / time.json 里有没有多余的键
    const extraIdx = [], extraTm = [];
    for (const [v, m] of Object.entries(idx)) for (const k of Object.keys(m || {})) if (!wantSet.has(v + '/' + k)) extraIdx.push(v + '/' + k);
    for (const [v, m] of Object.entries(tm)) for (const k of Object.keys(m || {})) if (!wantSet.has(v + '/' + k)) extraTm.push(v + '/' + k);

    check(missing.length === 0, `${lang} 无缺失配音（缺 ${missing.length}）`, missing.slice(0, 10));
    check(extra.length === 0, `${lang} 无多余配音文件（多 ${extra.length}）`, extra.slice(0, 10));
    check(badHeader.length === 0, `${lang} 全部 .ogg 为合法 Ogg/Opus（坏 ${badHeader.length}）`, badHeader.slice(0, 10));
    check(badIdx.length === 0 && extraIdx.length === 0, `${lang} index.json 与名单一一对应且时长有效`, badIdx.concat(extraIdx).slice(0, 10));
    check(badTm.length === 0 && extraTm.length === 0, `${lang} time.json 单调递增、长度 = 单位数 + 1 且不超过时长`, badTm.concat(extraTm).slice(0, 5));

    // f 与 m 成对、12 位岛民齐全
    const fKeys = [...(byVoice.get('f') || [])].sort(), mKeys = [...(byVoice.get('m') || [])].sort();
    check(JSON.stringify(fKeys) === JSON.stringify(mKeys) && fKeys.length > 0, `${lang} 女声 f 与男声 m 键集合完全一致（各 ${fKeys.length} 段）`);
    const missCast = CAST.filter(w => !byVoice.has(w) || byVoice.get(w).size === 0);
    check(missCast.length === 0, `${lang} 12 位岛民角色均有配音`, missCast);

    // 有 ffmpeg 时抽查 6 段（含 f、m、岛民）真解码验证非静音、无削波、时长对得上 index.json
    if (hasFfmpeg && missing.length === 0) {
      const pick = ['f', 'm', 'sam', 'costa', 'rosa', 'polly'].map(v => spec.clips.find(c => c.v === v)).filter(Boolean);
      const decBad = [];
      for (const c of pick) {
        const fn = path.join(ldir, c.v, c.k + '.ogg');
        const p = spawnSync('ffmpeg', ['-v', 'error', '-i', fn, '-f', 'f32le', '-ar', '24000', '-ac', '1', 'pipe:1'], { maxBuffer: 20 * 1024 * 1024 });
        if (p.status !== 0 || !p.stdout || p.stdout.length < 4000) { decBad.push(`${c.v}/${c.k}: 解码失败`); continue; }
        const f32 = new Float32Array(p.stdout.buffer, p.stdout.byteOffset, Math.floor(p.stdout.byteLength / 4));
        let sum2 = 0, mx = 0;
        for (let i = 0; i < f32.length; i++) { const a = Math.abs(f32[i]); sum2 += a * a; if (a > mx) mx = a; }
        const rms = Math.sqrt(sum2 / f32.length);
        const realCs = Math.round(f32.length * 100 / 24000);
        const idxCs = idx[c.v][c.k];
        if (rms < 0.01 || mx > 0.99 || Math.abs(realCs - idxCs) > 8) {
          decBad.push(`${c.v}/${c.k}: rms=${rms.toFixed(3)} mx=${mx.toFixed(3)} real=${realCs}cs idx=${idxCs}cs`);
        }
      }
      check(decBad.length === 0, `${lang} 抽查 ${pick.length} 段 Opus 解码正常、响度非空、时长吻合`, decBad);
    }
  }

  // ---------- 6. 打包脚本白名单核对（iOS copy-web.mjs，与安卓 build.gradle 同步） ----------
  const CW = await import(pathToFileURL(path.join(ROOT, 'ios', 'scripts', 'copy-web.mjs')).href);
  const pkFiles = CW.webFiles('sales', { salesDir: path.join(ROOT, 'ios', '.sales-web'), packs: true }).map(f => f.rel);
  check(CB.LANGS.every(l => pkFiles.includes(`assets/course/${l}.js`)), 'copy-web.mjs（课程包模式）包含 assets/course/{es,ja,zh}.js');
  check(VL.LANGS.every(l => pkFiles.includes(`assets/teach/voice/${l}/index.json`) && pkFiles.includes(`assets/teach/voice/${l}/time.json`)),
    'copy-web.mjs（课程包模式）包含 assets/teach/voice/<语言>/{index,time}.json');

  // ---------- 7. 记录文件有效 ----------
  const madeFn = path.join(ROOT, 'tools', 'teach', 'voice-made.json');
  const chkFn = path.join(ROOT, 'tools', 'teach', 'voice-check.json');
  // 每段录音的指纹：谁把哪一段换了、没一起改账本，这里就红（12-25 换成新声音以后，怕旧脚本又把它们盖掉）
  const made = fs.existsSync(madeFn) ? JSON.parse(fs.readFileSync(madeFn, 'utf8')) : {};
  const sha = fn => require('crypto').createHash('sha256').update(fs.readFileSync(fn)).digest('hex').slice(0, 16);
  const off = Object.keys(made).filter(id => { const fn = path.join(VOICE_DIR, id + '.ogg'); return !fs.existsSync(fn) || sha(fn) !== made[id]; });
  check(Object.keys(made).length === totalClips && !off.length, `tools/teach/voice-made.json 和 ${totalClips} 段录音一一对得上`, [Object.keys(made).length, off.slice(0, 5)]);
  check(fs.existsSync(chkFn) && typeof JSON.parse(fs.readFileSync(chkFn, 'utf8')) === 'object', 'tools/teach/voice-check.json 合法可读');

  console.log(`\n总计：${totalClips} 段配音，${(totalBytes / 1048576).toFixed(2)} MiB；${fails ? '✗ ' + fails + ' 项失败' : '✓ 全部通过'}`);
  process.exitCode = fails ? 1 : 0;
})();
