// 把开阔草原样品打成一个能单独打开的网页（three、代码、怪兽模型都塞进去），用来发给老板在手机上试。
//   node tools/field/bundle.js   → dist/field/index.html（dist 不进仓库）
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
const js = rd('tools/field/field.js'), ids = [...new Set([...js.matchAll(/monster\('([a-z]+)'/g)].map(m => m[1]))];
const glb = ids.map(id => JSON.stringify(id) + ':b(' + JSON.stringify(fs.readFileSync(path.join(R, 'assets/mon3d', id + '.glb')).toString('base64')) + ')').join(',');
// 配音（单词和路牌上的话，node tools/field/voice.js 合成的）也塞进去
const V = path.join(__dirname, 'voice'), ogg = fs.readdirSync(V).filter(f => f.endsWith('.ogg')).map(f => JSON.stringify(f.slice(0, -4)) + ':b(' + JSON.stringify(fs.readFileSync(path.join(V, f)).toString('base64')) + ')').join(',');
const T = '回声岛：开阔草原画面样品';
// 网页放在沙箱里打开时，读不了 blob: 的图片数据，让模型的贴图走 <img>
const pre = 'window.createImageBitmap=undefined;window.FIELD_GLB=(function(){var b=function(s){var t=atob(s),a=new Uint8Array(t.length);for(var i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a.buffer};window.FIELD_VOICE={' + ogg + '};return{' + glb + '}})();';
const safe = s => { if (/<\/script/i.test(s)) throw Error('有 </script，不能直接塞进网页'); return s; };
let h = rd('tools/field.html').replace(/<title>.*?<\/title>/, () => '<title>' + T + '</title>\n<meta name="claude:search" content="手绘光影风格的三维大草原画面样品。主角可以自由跑、跳、游泳、乘风飘起来，路上有三十多种能捡的东西，每样都念英文单词；还有宝箱、营地、菜地、集市、栈桥和木桥。A playable open-field 3D scene: run, jump, swim and glide, and collect thirty-odd objects that each speak their English word.">');
h = h.replace(/<script src="[^"]*three\.min\.js"><\/script>/, () => '<script>' + pre + '</script>\n<script>' + safe(rd('vendor/three.min.js')) + '</script>').replace(/<script src="field\/(\w+)\.js"><\/script>/g, (m, f) => '<script>' + safe(rd('tools/field/' + f + '.js')) + '</script>');
if (/<script src=/.test(h)) throw Error('还有外面的文件没塞进去');
const out = path.join(R, 'dist', 'field'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), h); console.log(path.join(out, 'index.html'), (Buffer.byteLength(h) / 1e6).toFixed(2) + ' MB', ids.join(' '));
