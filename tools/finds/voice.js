// 「路上捡到的东西」的配音：node tools/finds/voice.js [en es ja zh] [--force]
// 从 finds.js 里取 32 个词，四门课各念一遍，用本机的 Kokoro（tools/voice/gen.py，免费、不联网）合成，放到 assets/finds/<课>/<词>.ogg（Opus）。
// 这些跟着安装包走（课程包里没有，所以不放在 assets/voice）。日语念的是假名读音（汉字交给它会猜错读法），西语带冠词；首尾的长静音 gen.py 会剪掉（--trim：碰到就要响，不能先等半秒）。
// 中文单个的词后面加个句号、用平常的语速（别的课是 0.92）：让本机的识别听做好的 32 个文件，认对的从 16 个到 20 个（没剪没压之前 21 → 27）；放得更慢反而会在前面多出一个「一」（0.75 时只认对 1 个）；压得轻一点（48 kbps）没有更好。日语、西语试过，差别不大，没动。
// 已经有的跳过；改了词或者想重做加 --force。Kokoro 装在 D:/Claude/tools/kokoro（只有做配音的这台电脑需要）
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process'), { key } = require('../voice/key');
const ROOT = path.join(__dirname, '../..'), F = require('../../finds.js'), PY = process.env.KOKORO_PY || 'D:/Claude/tools/kokoro/Scripts/python';
const args = process.argv.slice(2), force = args.includes('--force'), langs = args.filter(a => /^(en|es|ja|zh)$/.test(a));
for (const l of langs.length ? langs : ['en', 'es', 'ja', 'zh']) {
  const out = path.join(ROOT, 'assets/finds', l), todo = F.LIST.filter(id => force || !fs.existsSync(path.join(out, id + '.ogg')));
  console.log(l + '：' + F.LIST.length + ' 个词，要合成 ' + todo.length); if (!todo.length) continue;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'finds-voice-')), say = id => F.word(id, l).say + (l === 'zh' ? '。' : ''); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(tmp, 'l.json'), JSON.stringify(todo.map(id => ({ t: say(id), g: 'f', p: 0 }))));
  execFileSync(PY, [path.join(ROOT, 'tools/voice/gen.py'), '--lang', l, '--lines', path.join(tmp, 'l.json'), '--out', path.join(tmp, 'o'), '--trim'].concat(l === 'zh' ? ['--speed', '1'] : []), { stdio: 'inherit' });
  todo.forEach(id => fs.copyFileSync(path.join(tmp, 'o', 'f', key(say(id)) + '.ogg'), path.join(out, id + '.ogg')));
  fs.rmSync(tmp, { recursive: true });
}
