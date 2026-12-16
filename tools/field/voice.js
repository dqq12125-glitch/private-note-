// 开阔草原样品的配音：node tools/field/voice.js —— 从 items.js 里取单词和路牌上的话，用本机的 Kokoro（tools/voice/gen.py）合成到 tools/field/voice/<文字>.ogg
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process'), { key } = require('../voice/key');
const js = fs.readFileSync(path.join(__dirname, 'items.js'), 'utf8'), W = [...js.matchAll(/\b(\w+): '(\w+) [\u4e00-\u9fff]+'/g)].map(m => m[2]), S = [...js.matchAll(/ en: '([^']+)', zh:/g)].map(m => m[1]);
const T = [...new Set(W.concat(S))], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'field-voice-')), out = path.join(__dirname, 'voice'); fs.mkdirSync(out, { recursive: true });
const file = t => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '') + '.ogg', todo = T.filter(t => !fs.existsSync(path.join(out, file(t)))); console.log(T.length + ' 句，要合成 ' + todo.length); if (!todo.length) process.exit();
fs.writeFileSync(path.join(tmp, 'l.json'), JSON.stringify(todo.map(t => ({ t, g: 'f', p: 0 })))); execFileSync('D:/Claude/tools/kokoro/Scripts/python', [path.join(__dirname, '../voice/gen.py'), '--lines', path.join(tmp, 'l.json'), '--out', tmp], { stdio: 'inherit' });
todo.forEach(t => fs.copyFileSync(path.join(tmp, 'f', key(t) + '.ogg'), path.join(out, file(t)))); fs.rmSync(tmp, { recursive: true });
