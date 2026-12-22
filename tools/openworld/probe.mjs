// 打开试验页，跑一段脚本，把结果打印出来：node probe.mjs --tier high [--base 目录] 脚本文件.js
import fs from 'fs'; import { openPage, arg } from './page.mjs';
const f = process.argv[process.argv.length - 1], { p, close } = await openPage({ tier: arg('tier', 'high'), base: arg('base', ''), pin: arg('pin', ''), q: arg('q', '') });
try { const r = await p.evaluate('(async () => {' + fs.readFileSync(f, 'utf8') + '\n})()'); console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); } catch (e) { console.log('出错', String(e).slice(0, 1500)); }
await close(); process.exit(0);
