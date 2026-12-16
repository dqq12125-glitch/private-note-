// 把开阔草原样品打成一个能单独打开的网页（three、代码、怪兽模型都塞进去），用来发给老板在手机上试。
//   node tools/field/bundle.js   → dist/field/index.html（dist 不进仓库）
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
const js = rd('tools/field/field.js'), ids = [...new Set([...js.matchAll(/monster\('([a-z]+)'/g)].map(m => m[1]))];
const glb = ids.map(id => JSON.stringify(id) + ':b(' + JSON.stringify(fs.readFileSync(path.join(R, 'assets/mon3d', id + '.glb')).toString('base64')) + ')').join(',');
const T = '回声岛：开阔草原画面样品';
// 网页放在沙箱里打开时，读不了 blob: 的图片数据，让模型的贴图走 <img>
const pre = 'window.createImageBitmap=undefined;window.FIELD_GLB=(function(){var b=function(s){var t=atob(s),a=new Uint8Array(t.length);for(var i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a.buffer};return{' + glb + '}})();';
const safe = s => { if (/<\/script/i.test(s)) throw Error('有 </script，不能直接塞进网页'); return s; };
let h = rd('tools/field.html').replace(/<title>.*?<\/title>/, () => '<title>' + T + '</title>\n<meta name="claude:search" content="手绘光影风格的三维大草原画面样品。主角可以在草原、湖边、瀑布和雪山之间自由跑、跳、撑着蒲公英飘下来，还能切换清晨、白天、傍晚。A playable open-field 3D scene with painterly cel shading, waving grass, a lake, a lighthouse and a snow mountain.">');
h = h.replace(/<script src="[^"]*three\.min\.js"><\/script>/, () => '<script>' + pre + '</script>\n<script>' + safe(rd('vendor/three.min.js')) + '</script>').replace(/<script src="field\/field\.js"><\/script>/, () => '<script>' + safe(js) + '</script>');
if (/<script src=/.test(h)) throw Error('还有外面的文件没塞进去');
const out = path.join(R, 'dist', 'field'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), h); console.log(path.join(out, 'index.html'), (Buffer.byteLength(h) / 1e6).toFixed(2) + ' MB', ids.join(' '));
