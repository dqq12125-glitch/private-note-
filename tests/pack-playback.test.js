// 用两个有重名键的版本，让课程和分岛播放端也经历一次切换。
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const check = (v, label) => { console.log(v ? '✓' : '✗', label); if (!v) process.exitCode = 1; };
function part(file, a, b) {
  const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw Error(a);
  return src.slice(i, j);
}
(async () => {
  const view = { COURSE:'es', PK:()=>true, setTimeout(){}, start(){}, courseUse(c){ view.W = c.WORLDS; } };
  let content = { WORLDS:[1] }, state = () => {};
  view.EchoPacks = { ready:async()=>{}, content:()=>content, on_:(k,f)=>{ if(k==='state') state=f; } };
  vm.runInNewContext(part('game.js','  function courseBoot(d)', '  if (hot && typeof hot.ready')+'\ncourseBoot({});', view);
  await new Promise(r=>setImmediate(r));
  check(view.W[0]===1, '18 启动应用第一版');
  content = { WORLDS:[2] }; state({lang:'es', info:{state:'full'}});
  check(view.W[0]===2, '18 新版生效后，游戏同一页也取新正文');

  const VO = require('../teach/app.js').parseVoiceIndex({ f:{ base:5 } });
  let units = [{ z:2, dur:{ f:{ base:20, old:10, same:10 } }, time:{ f:{same:[0,10]} } }];
  const w = { VO, voLang:'es', TeachUnits:{ on:true, load:async()=>units } }; w.window = w;
  vm.runInNewContext(part('teach/app.js','  function far(l)', '  let unitZ'), w);
  await w.far('es');
  check(w.VO.dur.f.base===5 && w.VO.tm.f.same[1]===10, '18 安装包优先，分岛时间点可用');
  units = [{ z:2, dur:{ f:{same:20} }, time:{} }];
  await w.far('es');
  check(w.VO.dur.f.same===20 && !w.VO.by.f.has('old') && !w.VO.tm.f.same && !w.VO.dur.f.old, '18 新版去掉的键、时长和时间点不能留着');
  units = []; await w.far('es');
  check(w.VO.dur.f.base===5 && !w.VO.by.f.has('same'), '18 没有分岛录音时只保留随包索引');
})().catch(e => {console.error(e); process.exitCode=1;});
