// 隐私政策、安全说明和 App 里说的话：几份说的一样、该有的有、不对的没有（不开浏览器，几秒）
//   node tests/legal-texts.test.js
// 仓库里的页只写占位（{{ADDRESS}} {{PHONE}} {{DATE}}），打包时才填：tools/legal/pages.mjs。这里用编的地址试填，不读真的那份
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { execFileSync, spawnSync } = require('child_process'), { pathToFileURL } = require('url');
const R = path.join(__dirname, '..') + '/', rd = f => fs.readFileSync(R + f, 'utf8');
let bad = 0; const ok = (v, s, x) => { console.log((v ? '✓ ' : '✗ ') + s + (v || x === undefined ? '' : '\n    ' + JSON.stringify(x))); if (!v) bad++; };
const UIS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'], text = h => h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

(async () => {
  const L = await import(pathToFileURL(R + 'tools/legal/pages.mjs').href);
  const FAKE = { address: '1/2 Test Lane, Nowhere NSW 0000, Australia', phone: '+00 000 000 000', date: '2031-02-03' };

  console.log('--- 1. 仓库里的四页 ---');
  const P = Object.fromEntries(L.PAGES.map(f => [f, rd(f)]));
  const zh = P['pages/privacy-zh.html'], en = P['pages/privacy-en.html'], sz = P['pages/safety-zh.html'], se = P['pages/safety-en.html'];
  [zh, en].forEach((s, i) => ok(s.split('{{ADDRESS}}').length === 2 && s.split('{{PHONE}}').length === 2 && s.includes('{{DATE}}'), (i ? 'en' : 'zh') + '：隐私政策里地址、电话、日期都是占位'));
  ok([/自杀/, /伤害自己/, /进食障碍/, /暴力/, /没人喜欢我/, /离家出走/].every(re => re.test(sz)) && [/suicide/, /self-harm/, /eating disorders/, /violence/, /nobody likes me/, /run away from home/].every(re => re.test(se)), '安全说明写全了会弹卡的五类话（talk-core 的 helpKind：suicide selfharm eating violence other）');
  ok([sz, se].every(s => s.includes('{{DATE}}') && !/\{\{(?:ADDRESS|PHONE)\}\}/.test(s)), '安全说明只有日期要填');
  ok(Object.values(P).every(s => !/[【】]/.test(s)), '四页里都没有【】');
  ok(/55 天/.test(text(zh)) && /55 days/.test(text(en)), '两种语言都写着谷歌留 55 天');
  ok(/谷歌（Gemini API）/.test(text(zh)) && /Google \(Gemini API\)/.test(text(en)) && !/阿里|Alibaba|新加坡|Singapore/.test(text(zh) + text(en)), '交给谁处理：谷歌（没有以前那家）');
  ok(/13 岁以下不开联网 AI/.test(text(zh)) && /under 13/i.test(text(en)), '13 岁以下不开联网 AI');
  // 中英两份一样：节数、每节几条、几行表格、数字都对得上
  const shape = h => h.replace(/<style[\s\S]*?<\/style>/, '').split(/<h2/).map(s => ['<li', '<tr', '<p'].map(t => s.split(t).length - 1).join('/'));
  const same = (a, b) => JSON.stringify(shape(a)) === JSON.stringify(shape(b));
  ok(same(zh, en), '隐私政策中英两份：节、条、表格一样多', [shape(zh), shape(en)]);
  ok(same(sz, se), '安全说明中英两份：节、条、表格一样多', [shape(sz), shape(se)]);
  // 写着数字的：英文里有的拼成单词，换回来再比；月份、988 / 911 在两份里都有
  const W2N = { one: 1, two: 2, three: 3 }, nums = h => { const t = text(h).replace(/\b(one|two|three)(?= (?:days?|years?|items?|things?)\b)/gi, m => W2N[m.toLowerCase()]); return [...new Set(t.match(/\d+/g) || [])].filter(n => +n > 9).sort(); };
  ok(JSON.stringify(nums(zh)) === JSON.stringify(nums(en)), '隐私政策中英两份：天数、岁数都一样', [nums(zh), nums(en)]);
  ok(JSON.stringify(nums(sz)) === JSON.stringify(nums(se)), '安全说明中英两份：电话、分钟都一样', [nums(sz), nums(se)]);
  ok([zh, sz].every(s => /<html lang="zh/.test(s)) && [en, se].every(s => /<html lang="en/.test(s)), 'lang 写对');
  // 页和页的链接都打得开（在 App 里是 iframe，写相对路径）
  const dead = L.PAGES.flatMap(f => [...P[f].matchAll(/href="([^"#:]+\.html)"/g)].map(m => m[1]).filter(h => !fs.existsSync(path.join(R, 'pages', h))).map(h => f + ' → ' + h));
  ok(!dead.length && /safety-zh\.html/.test(zh) && /safety-en\.html/.test(en) && /privacy-zh\.html/.test(sz) && /privacy-en\.html/.test(se), '隐私政策和安全说明互相链着，链接都在', dead);
  ok(/988/.test(sz) && /911/.test(sz) && /988/.test(se) && /911/.test(se), '安全说明写着 988 和 911');

  console.log('--- 2. 打包时填 ---');
  const env = o => Object.assign({ ECHO_CONTACT: '', ECHO_CONTACT_FILE: path.join(os.tmpdir(), 'echo-no-such-contact.json'), ECHO_BETA: '' }, o);
  const thr = f => { try { f(); return ''; } catch (e) { return e.message; } };
  ok(L.isRelease('sales', true, env()) && !L.isRelease('sales', true, env({ ECHO_BETA: '1' })) && !L.isRelease('sales', false, env()) && !L.isRelease('family', true, env()), '正式包 = 公开版 + --release + 不是测试包');
  const lack = thr(() => L.values(true, env()));
  ok(/address/.test(lack) && /phone/.test(lack) && /date/.test(lack), '正式包没有那份资料：停下，说少哪几样', lack);
  const noDate = thr(() => L.values(true, env({ ECHO_CONTACT: JSON.stringify(Object.assign({}, FAKE, { date: '' })) })));
  ok(/date/.test(noDate) && !/address|phone/.test(noDate) && !noDate.includes(FAKE.phone) && !noDate.includes('Test Lane'), '只少日期：说少日期，不把地址电话写进出错的话', noDate);
  const broken = thr(() => L.values(true, env({ ECHO_CONTACT: '{"address":"' + FAKE.address + '",' })));
  ok(broken && !broken.includes('Test Lane'), '资料写坏了：停下，也不写出来', broken);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-legal-'));
  try {
    fs.mkdirSync(path.join(tmp, 'pages'));
    const put = () => L.PAGES.forEach(f => fs.writeFileSync(path.join(tmp, f), P[f])), got = f => fs.readFileSync(path.join(tmp, f), 'utf8');
    put(); L.fillPages(tmp, L.values(true, env({ ECHO_CONTACT: JSON.stringify(FAKE) })));
    ok(['pages/privacy-zh.html', 'pages/privacy-en.html'].every(f => got(f).includes(FAKE.address) && got(f).includes(FAKE.phone)) && L.PAGES.every(f => !/\{\{|【/.test(got(f))), '正式包：地址、电话填好了，没有占位剩下');
    ok(/2031 年 2 月 3 日起生效/.test(got('pages/privacy-zh.html')) && /February 3, 2031/.test(got('pages/privacy-en.html')) && /2031 年 2 月 3 日/.test(got('pages/safety-zh.html')), '日期按两种语言写');
    put(); L.fillPages(tmp, L.values(false, env({ ECHO_CONTACT: JSON.stringify(FAKE) })));
    ok(L.PAGES.every(f => !/\{\{|【/.test(got(f)) && !got(f).includes(FAKE.address) && !got(f).includes(FAKE.phone)) && got('pages/privacy-zh.html').includes('地址：见 App Store 的隐私说明') && /see the privacy information on the App Store/.test(got('pages/privacy-en.html')), '测试包：写「见 App Store 的隐私说明」，就算手上有真的也不写');
    fs.writeFileSync(path.join(tmp, 'pages/privacy-en.html'), en + '{{EMAIL}}');
    ok(/EMAIL/.test(thr(() => L.fillPages(tmp, L.values(true, env({ ECHO_CONTACT: JSON.stringify(FAKE) }))))), '还有没填的占位：停下，说是哪一个');
    // 真的走一遍复制网页那一步：正式包没有资料，一个文件都还没复制就停下
    const out = path.join(tmp, 'www'), cw = (a, e) => spawnSync(process.execPath, [R + 'ios/scripts/copy-web.mjs', '--out', out, ...a], { cwd: R, encoding: 'utf8', env: Object.assign({}, process.env, env(e)) });
    const r = cw(['--edition', 'sales', '--release'], {});
    ok(r.status === 1 && /address/.test(r.stderr) && !fs.existsSync(out), 'copy-web 正式包：少资料就停下，什么都没复制', { s: r.status, e: r.stderr.slice(0, 300) });
    ok(/copy-web\.mjs', \['--edition', edition, \.\.\.\(argv\.includes\('--release'\)/.test(rd('ios/scripts/prepare.mjs')), 'prepare.mjs 把 --release 传下去');
    ok(/ECHO_CONTACT: \$\{\{ secrets\.ECHO_CONTACT \}\}/.test(rd('.github/workflows/ios-testflight.yml')), '云上打包拿得到 ECHO_CONTACT');
    const inside = spawnSync(process.execPath, [R + 'tools/legal/pages.mjs', '--out', R + 'dist/site'], { encoding: 'utf8', env: Object.assign({}, process.env, env()) });
    ok(inside.status === 1 && !fs.existsSync(R + 'dist/site'), '单独填四页：不许写进仓库的文件夹里');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }

  console.log('--- 3. 真的地址、电话没有进仓库 ---');
  // 手上有真的那份（老板的电脑）才查：会进仓库的文字文件里一处也没有。只说在哪个文件，不把内容打出来
  let real = null; try { real = JSON.parse(fs.readFileSync(L.LOCAL, 'utf8')); } catch (e) { real = null; }
  if (!real || !real.address || !real.phone) console.log('… 这台电脑上没有 contact.json，不查');
  else {
    const files = execFileSync('git', ['--no-optional-locks', 'ls-files', '-co', '--exclude-standard'], { cwd: R, encoding: 'utf8', maxBuffer: 1 << 28 }).split(/\r?\n/).filter(f => /\.(?:js|mjs|cjs|json|html|md|txt|yml|yaml|toml|css|swift|java|gradle|xml|plist|py|ts|sql|csv|ps1|sh|log|strings|jsonc)$/i.test(f));
    const squeeze = s => s.replace(/[\s\-–—()+.]/g, ''), ph = squeeze(real.phone), street = String(real.address).split(',')[0].trim().toLowerCase();
    const hit = files.filter(f => { let s; try { const st = fs.statSync(R + f); if (st.size > 20e6) return false; s = fs.readFileSync(R + f, 'utf8'); } catch (e) { return false; } return s.toLowerCase().includes(street) || (/\d[\d\s\-()]{7,}/.test(s) && (s.match(/\+?\d[\d\s\-()]{7,17}\d/g) || []).some(x => squeeze(x).endsWith(ph.slice(-9)))); });
    ok(!hit.length, '会进仓库的 ' + files.length + ' 个文字文件里没有真的地址和电话', hit);
  }

  console.log('--- 4. App 里七种语言的字 ---');
  // 家庭版（家长自己的密钥，不经过我们的服务器）才看得到的字说的是另一家，不在这里查：首次设置里粘贴密钥的那几页、聊天说明的家庭版两种、填密钥的框、家庭版首页红条的说明
  const FAMILY = k => (/^su\./.test(k) && !/\.gm$/.test(k)) || /^tk\.pv\.(?:s2|w1)$/.test(k) || /^tk\.cfg\./.test(k) || /^g\.bar\.i\./.test(k) || /^g\.set\.ai\./.test(k) || (k + '.pub') in D.zh || k === 'g.set.env.nat.dev';   // 有「键.pub」的：公开版用的是 .pub 那一句，这一句只有家庭版看得到（nat.dev 的 .pub 是 g.set.env.nat.pub）
  const BAD = [
    ['处理完不保存', /处理完(?:就)?不(?:会)?保存|處理完(?:就)?不(?:會)?(?:保存|儲存)|not (?:kept|stored) afterwards|después no se guardan|no se guardan después|não (?:ficam|são) guardados depois|(?:処理のあと|そのあと)は?、?保存されません|tidak disimpan sesudahnya/i],
    ['不会上传', /不会上传|不會上傳|(?:never|will not be|won't be) uploaded/i],
    ['新加坡', /新加坡|Singapore|Singapur|Singapura|Cingapura|シンガポール/i],
    ['阿里云', /阿里云|阿里雲|Alibaba|Aliyun|アリババ/i],
    // 「不拿去训练它别的模型」是真的（定稿就这么写），查的是没说「别的」那种
    ['不拿来训练模型', /不(?:会)?(?:拿来|用来)训练|不(?:會)?(?:拿來|用來)訓練|not use[sd]?(?: (?:it|them|this))? to train(?! its other)|no (?:los|las|lo) usa[n]? para entrenar(?! sus otros)|não os usa[m]? para treinar(?! seus outros)|(?<!ほかのAIモデルの)学習に(?:は)?使(?:われ|い)ません|tidak memakainya untuk melatih(?! model AI lainnya)/i],
  ];
  const D = {}, add = d => { for (const l in d) D[l] = Object.assign(D[l] || {}, d[l]); }, src = JSON.parse(rd('tools/i18n/src.json'));
  add({ zh: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.zh])), en: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.en])) });
  UIS.slice(2).forEach(l => { let got = null; require(R + 'i18n/' + l + '.js')({ put: (x, d) => { got = d; } }); add({ [l]: got.t }); });
  ['teach/strings.js', 'who-texts.js', 'talk-scenes-ui.js'].forEach(f => { const w = { EchoI18n: { add, onChange() {}, on() {} }, addEventListener() {} }; w.window = w; try { vm.runInContext(rd(f), vm.createContext(w), { filename: f }); } catch (e) { if (f !== 'talk-scenes-ui.js') throw e; } });
  ok(UIS.every(l => Object.keys(D[l] || {}).length > 2000), '七种语言的字都读到了', UIS.map(l => l + ' ' + Object.keys(D[l] || {}).length));
  // 这两句说的是手机自己听出来的那一句（没有发出去），是真的
  const LOCAL_ASR = k => k === 'tk.pv.dev' || k === 'g.mt.eng.device';
  BAD.forEach(([name, re]) => { const hit = {}; UIS.forEach(l => Object.keys(D[l]).forEach(k => { if (!FAMILY(k) && !(name === '不会上传' && LOCAL_ASR(k)) && typeof D[l][k] === 'string' && re.test(D[l][k])) (hit[k] = hit[k] || []).push(l); })); ok(!Object.keys(hit).length, '公开版的字里没有「' + name + '」', hit); });

  // 每段聊天开头那一句、求助卡：七种语言都有自己的字，和定稿一致的地方（988、911、不是真人）都在
  const each = (k, f) => UIS.filter(l => !D[l][k] || !f(D[l][k], l) || (l !== 'en' && D[l][k] === D.en[k])).map(l => l + '：' + D[l][k]);
  ok(!each('tk.ai.spoken', s => /AI|IA/.test(s)).length, 'tk.ai.spoken：七种语言都写着是 AI、不是真人', each('tk.ai.spoken', s => /AI|IA/.test(s)));
  ok(!each('tk.hc.p', s => /988/.test(s) && /911/.test(s) && s.indexOf('988') < s.indexOf('911')).length, 'tk.hc.p：七种语言都先写 988，再写 911', each('tk.hc.p', s => /988/.test(s) && /911/.test(s)));
  ['tk.hc.t', 'tk.hc.ok', 'tk.hc.end', 'tk.ai.note', 'tk.foot.priv', 'tk.foot.safe', 'tk.err.daily.min'].forEach(k => { const x = each(k, s => s.length > 1); ok(!x.length, k + '：七种语言都有自己的字', x); });
  const TMR = /明天|tomorrow|mañana|amanhã|明日|besok/i;
  ok(!each('tk.err.daily.min', s => !TMR.test(s)).length && !each('sit.out.y', s => !TMR.test(s)).length, '18 岁以下时间用完那句：不叫他明天再来');

  console.log(bad ? '\n✗ ' + bad + ' 项没过' : '\n全部通过');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('✗ ' + (e && e.stack || e)); process.exit(1); });
