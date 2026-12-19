// 西语、日语、中文的课程内容装进安装包一份（TEACH.md §2「不等下载」）：没下载课程包也能开始学。
//
// 运行：node tools/teach/course-bundle.js              三门都打     node tools/teach/course-bundle.js ja     只打一门
//       --check  不写，只看 assets/course/ 里的和现在的课程源文件对不对得上（测试用，退出码 1 = 该重打）
//
// 出来的：assets/course/<es|ja|zh>.js，整个文件就是一句（普通 <script>，file:// 也能用，要用的时候才插）：
//   window.ECHO_COURSE = window.ECHO_COURSE || {}; ECHO_COURSE['es'] = { fmt: 1, lang: 'es', WORLDS, SCENES, BOOKS, TALK, MAP, LINES, LINES_T, TERMS, QUESTS, PRIMER, LESSONS };
// 就是课程包里那份 course.json 去掉 VOICE（VOICE 是给配音和打包工具排先后用的名单，游戏不读；占一小半）。别的一字不差，
// 所以 packs.js 的 content() / line() 和 game.js 的 courseUse() 拿它当 course.json 用就行。英语没有这份（英语的内容就在游戏里）。
// 内容从 tools/course/build.js 来（和 dist/course/<语言>/course.json 同一个函数），改了 tools/course/<语言>/ 就要重打一次。
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..');
const B = require(path.join(ROOT, 'tools', 'course', 'build.js'));
const LANGS = ['es', 'ja', 'zh'], DIR = path.join(ROOT, 'assets', 'course');

// 大的那几样一条一行，改一句只动一行；U+2028 / 2029 在老的 JS 引擎里是换行，写成转义
const LS = new RegExp('[\\u2028\\u2029]', 'g');
const j = x => JSON.stringify(x).replace(LS, c => '\\u' + c.charCodeAt(0).toString(16));
const rows = o => '{\n' + Object.keys(o).map(k => j(k) + ':' + j(o[k])).join(',\n') + '\n}';
function text(course) {
  const c = Object.assign({}, course); delete c.VOICE;
  const body = Object.keys(c).map(k => j(k) + ':' + (k === 'LINES' ? rows(c[k]) : j(c[k]))).join(',\n');
  return `// 自动生成：node tools/teach/course-bundle.js ${c.lang}（源文件 tools/course/${c.lang}），别手改\nwindow.ECHO_COURSE = window.ECHO_COURSE || {};\nwindow.ECHO_COURSE['${c.lang}'] = {\n${body}\n};\n`;
}
// 读回来（测试、核对用）
function read(code) { const w = {}; new Function('window', code)(w); return w.ECHO_COURSE || {}; }

// 游戏开机要的几样：game.js 的 courseBoot / courseUse 看 WORLDS，packs.js 的 lineTable 看 LINES
function problems(lang, code) {
  const out = [], c = read(code)[lang], P = require(path.join(ROOT, 'packs.js'));
  if (!c) return [lang + ': the file does not set ECHO_COURSE.' + lang];
  if (c.fmt !== 1) out.push('fmt is not 1'); if (c.lang !== lang) out.push('lang is ' + c.lang); if ('VOICE' in c) out.push('VOICE is still inside');
  if (!Array.isArray(c.WORLDS) || c.WORLDS.length !== 13) out.push('WORLDS must have 13'); if (!Array.isArray(c.SCENES) || c.SCENES.length !== 13) out.push('SCENES must have 13');
  if (!c.BOOKS || !Array.isArray(c.BOOKS.list) || !c.BOOKS.list.length) out.push('BOOKS.list is empty'); if (!c.LINES || Object.keys(c.LINES).length < 1000) out.push('LINES is missing or short');
  const T = P._ && P._.lineTable ? P._.lineTable(c) : null; if (P._ && P._.lineTable && !T) out.push('packs.js cannot read its lines');
  return out.map(x => lang + ': ' + x);
}
const fileOf = lang => path.join(DIR, lang + '.js');

if (require.main === module) {
  const A = process.argv.slice(2), test = A.includes('--check'), langs = A.filter(x => !x.startsWith('--')); let bad = 0;
  if (langs.some(l => !LANGS.includes(l))) { console.error('usage: node tools/teach/course-bundle.js [es|ja|zh] [--check]'); process.exit(2); }
  for (const l of langs.length ? langs : LANGS) {
    // 写的时候先过 tools/course/check.js；只核对时不用再查一遍
    const code = text(test ? B.buildCourse(l, {}) : B.build(l, { check: true }).course), P = problems(l, code); P.forEach(x => console.log('✗ ' + x)); if (P.length) { bad++; continue; }
    const f = fileOf(l), old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null;
    if (test) { if (old !== code) { bad++; console.log(`✗ assets/course/${l}.js is ${old === null ? 'missing' : 'out of date'}: node tools/teach/course-bundle.js ${l}`); } else console.log(`✓ ${l}`); continue; }
    if (old !== code) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(f, code); }
    console.log(`${l}: ${(Buffer.byteLength(code) / 1024).toFixed(0)} KB, gzip ${(zlib.gzipSync(code).length / 1024).toFixed(0)} KB${old === code ? ' (no change)' : ''}`);
  }
  process.exitCode = bad ? 1 : 0;
}
module.exports = { LANGS, text, read, problems, fileOf, build: l => text(B.buildCourse(l, {})) };
