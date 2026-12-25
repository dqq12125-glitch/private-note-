#!/usr/bin/env node
// 隐私政策、安全说明（pages/privacy-zh|en.html、pages/safety-zh|en.html）里的地址、电话、生效日期：
// 仓库是公开的，里面只写 {{ADDRESS}} {{PHONE}} {{DATE}}；打包的时候才填，填的是复制出去的那一份（ios/www、网站的文件夹），不改仓库里的。
//   正式包（--release，而且 ECHO_BETA 不是 1，公开版）：填真的。少一样就停下，说少哪一样
//   别的包（测试包、家庭版、自己电脑上试的）：写「见 App Store 的隐私说明」，真的地址一次也不出现
// 真的写在仓库外面的 contact.json：{ "address": "…", "phone": "…", "date": "2027-01-31" }（date 是上架那天）。
//   先看环境变量 ECHO_CONTACT（整个 JSON，云上打包用 GitHub 的 secret），再看 ECHO_CONTACT_FILE（文件在哪），都没有就看下面的 LOCAL。
// 用法：
//   node tools/legal/pages.mjs --out <文件夹> [--release]   把四页填好写到一个文件夹（放到网站上用；要在仓库外面）
//   ios/scripts/copy-web.mjs 复制完网页会自己来填
// 出错、打出来的字里永远不写地址和电话。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LOCAL = 'C:/Claude/handoff/legal/us/drafts/contact.json';
export const PAGES = ['pages/privacy-zh.html', 'pages/privacy-en.html', 'pages/safety-zh.html', 'pages/safety-en.html'];
const LATER = { zh: { ADDRESS: '见 App Store 的隐私说明', PHONE: '见 App Store 的隐私说明', DATE: '上架那天' },
  en: { ADDRESS: 'see the privacy information on the App Store', PHONE: 'see the privacy information on the App Store', DATE: 'the release date' } };
const LANG = f => (/-zh\.html$/.test(f) ? 'zh' : 'en');
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// 正式包：公开版、带 --release、不是测试包（测试包的 ECHO_BETA 是 1，见 .github/workflows/ios-testflight.yml）
export const isRelease = (edition, release, env = process.env) => edition === 'sales' && !!release && String(env.ECHO_BETA || '').trim() !== '1';

export function contact(env = process.env) {
  const given = String(env.ECHO_CONTACT || '').trim(), file = String(env.ECHO_CONTACT_FILE || '').trim() || LOCAL;
  let raw = given;
  if (!raw) { try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { return {}; } }
  // JSON.parse 的错误信息会带上原文的一截：不往外抛
  let o = null; try { o = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch (e) { throw new Error((given ? 'ECHO_CONTACT' : 'contact.json') + ' 不是能读的 JSON'); }
  return o && typeof o === 'object' ? o : {};
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function day(iso, lang) {
  const m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(iso); if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return '';
  return lang === 'zh' ? ' ' + +m[1] + ' 年 ' + +m[2] + ' 月 ' + +m[3] + ' 日' : MONTH[m[2] - 1] + ' ' + +m[3] + ', ' + m[1];
}

// 要填的三样。正式包少一样就停下（说少哪一样，不说别的）
export function values(release, env = process.env) {
  if (!release) return LATER;
  const c = contact(env), s = k => String(c[k] == null ? '' : c[k]).trim(), lack = ['address', 'phone', 'date'].filter(k => (k === 'date' ? !day(s(k), 'en') : !s(k) || /[{}【】]/.test(s(k))));
  if (lack.length) throw new Error('正式包的隐私政策要写地址、电话和生效日期，现在少了：' + lack.join('、') + '。填在 contact.json 里（date 写成 2027-01-31 这样），云上打包填在 GitHub 的 secret ECHO_CONTACT 里');
  const of = l => ({ ADDRESS: esc(s('address')), PHONE: esc(s('phone')), DATE: day(s('date'), l) });
  return { zh: of('zh'), en: of('en') };
}

export function fill(html, lang, v) {
  const out = html.replace(/\{\{([A-Z]+)\}\}/g, (m, k) => (v[lang][k] == null ? m : v[lang][k]));
  const left = out.match(/\{\{[^}]*\}\}|【[^】]*】/);
  if (left) throw new Error('还有没填的地方：' + left[0]);
  return out;
}

// dir 里的四页（copy-web 复制进去的那份）就地填好。v 是 values() 给的
export function fillPages(dir, v) {
  for (const f of PAGES) {
    const p = path.join(dir, f);
    let t; try { t = fill(fs.readFileSync(p, 'utf8'), LANG(f), v); } catch (e) { throw new Error(f + '：' + (e.code === 'ENOENT' ? '没有这一页' : e.message)); }
    fs.writeFileSync(p, t);
  }
  return PAGES.length;
}

function main(argv) {
  const i = argv.indexOf('--out'), out = i >= 0 && argv[i + 1] ? path.resolve(argv[i + 1]) : '', release = argv.includes('--release');
  if (!out) throw new Error('要写 --out <文件夹>');
  const rel = path.relative(ROOT, out);
  if (!rel || !(rel.startsWith('..') || path.isAbsolute(rel))) throw new Error('--out 要在仓库外面：填好的页有地址和电话');
  const v = values(release);
  fs.mkdirSync(out, { recursive: true });
  for (const f of PAGES) fs.writeFileSync(path.join(out, path.basename(f)), fill(fs.readFileSync(path.join(ROOT, f), 'utf8'), LANG(f), v));
  console.log('legal-pages: ' + PAGES.length + ' 页写好了（' + (release ? '正式' : '测试') + '）');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error('legal-pages: ' + e.message); process.exit(1); }
}
