'use strict';
// node tests/fix4b-legal.js。检查首屏实际打开的页面；发版的字用标记代替，不碰发布资料。
const fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let bad = 0;
const check = (v, why) => { if (!v) { bad++; console.error('✗ ' + why); } };

let doc, ui, strings;
const translate = k => strings[ui][k] || k;
const w = {
  EchoCloud: { on: true }, EchoAccount: {}, addEventListener() {},
  EchoI18n: { add: d => { strings = d; }, t: translate, h: translate },
  document: { createElement: () => ({}), querySelector: () => null, body: { appendChild: el => { doc = el.innerHTML; } } },
};
w.window = w;
vm.runInNewContext(rd('setup.js'), w);
for (ui of ['pt', 'es', 'id', 'ja', 'zh-Hant', 'en', 'zh']) {
  if (!strings[ui]) strings[ui] = JSON.parse(rd('tools/i18n/' + ui + '/us.json'));
  w.EchoSetup.init({ S: { settings: { ui } } });
  w.EchoSetup.openDoc('privacy');
  const note = strings[ui]['su.doc.lang'], before = doc.split('<iframe')[0];
  check(doc.includes('src="pages/privacy-' + (ui.startsWith('zh') ? 'zh' : 'en') + '.html"'), '9 ' + ui + ' 公开版正文');
  if (ui === 'zh' || ui === 'en') check(!note || !before.includes(note), '9 ' + ui + ' 已有原文');
  else check(note && before.includes(note) && (ui !== 'pt' || /inglês e chinês/.test(note)), '9 ' + ui + ' 正文前有本语言的提示');
  w.EchoCloud.on = false;
  w.EchoSetup.openDoc('privacy');
  check(doc.includes('src="pages/privacy.html"') && (!note || !doc.includes(note)), '9 ' + ui + ' 家庭版仍用原文');
  w.EchoCloud.on = true;
}

(async () => {
  const L = await import('../tools/legal/pages.mjs');
  const shown = html => html.split('<body>')[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '');
  for (const f of L.PAGES) {
    const lang = /-en/.test(f) ? 'en' : 'zh', html = rd(f);
    for (const page of [html, L.fill(html, lang, L.values(false, {}))]) {
      const s = shown(page);
      check(!/[{}]|Effective |Updated |Address: |Phone: |起生效|更新于|地址：|电话：/.test(s), '10 ' + f + ' 本地、非正式包隐藏未填字段和标签');
      if (f.includes('privacy')) check(s.includes('Echo of Forest Pty Ltd') && s.includes('@'), '10 ' + f + ' 保留公司和邮箱');
    }
    const out = shown(L.fill(html, lang, { [lang]: { DATE: 'TEST_DATE', PHONE: 'TEST_PHONE', ADDRESS: 'TEST_ADDRESS' } }));
    check(out.includes('TEST_DATE') && (!f.includes('privacy') || (out.includes('TEST_PHONE') && out.includes('TEST_ADDRESS'))), '10 ' + f + ' 正式包显示已填内容');
  }
  console.log('9、10：' + (bad ? bad + ' 项失败' : '通过'));
  process.exitCode = bad ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
