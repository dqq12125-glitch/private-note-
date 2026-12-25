// 假话筒用的「人声」：说 1.2 秒、停 0.25 秒，一直重复。Chrome 自带的假话筒是一下一下很短的滴声，量不出「说了多久」
// 用法：chromium.launch({ args: [...require('./fake-voice').args()] })（连 --use-fake-device-for-media-stream 一起给）
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { wavOf } = require('../teach/minute.js');
function file() {
  const R = 16000, n = Math.round(R * 1.45), a = new Int16Array(n);
  for (let i = 0; i < R * 1.2; i++) a[i] = (5200 + 2600 * Math.sin(i / R * 6.283 * 4)) * (Math.sin(i / R * 6.283 * 190) * .7 + Math.sin(i / R * 6.283 * 570) * .3);
  const f = path.join(os.tmpdir(), 'echo-fake-voice-' + process.pid + '.wav'); fs.writeFileSync(f, wavOf([a]));
  process.on('exit', () => { try { fs.unlinkSync(f); } catch (e) { /* 忽略 */ } });
  return f;
}
module.exports = { args: () => ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-audio-capture=' + file()] };
