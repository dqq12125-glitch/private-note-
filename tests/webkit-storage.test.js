// WebKit 把主存档键清掉以后：现成备份要先恢复，不能拿空白新档盖掉当天的 iPhone 备份。
// 运行：node tests/webkit-storage.test.js
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ROOT = path.join(__dirname, '..');

function loadFunction() {
  const src = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  const a = src.indexOf('  function load(fallback) {');
  const b = src.indexOf('\n  // 整份存档存进去了', a);
  assert(a >= 0 && b > a, '找不到 game.js 的 load()');
  return new Function('D', `
    const { KEY, RT, lsGet, parseSave, merge, fresh, posApply, lsDel, POS,
      bestBackup, packBig, lsSet, BAD, BAK, bakMeta, dayStr, BAK_META,
      window, EchoErr, tr, anySave, posOf, cleanMons } = D;
    ${src.slice(a, b)}
    return load;
  `);
}

function bootNotice() {
  const src = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  const a = src.indexOf('    // 存档读不出来（坏了）');
  const b = src.indexOf('    // 刚从备份恢复（restore 以后重新打开的）', a);
  assert(a >= 0 && b > a, '找不到 game.js 的启动存档提示');
  return new Function('D', `
    const { RT, setTimeout, openModal, trh, tr, toast } = D;
    ${src.slice(a, b)}
    return told;
  `);
}

const makeLoad = loadFunction();
function run(o = {}) {
  const RT = { lastTxt: '', badSave: false, restored: '', noSave: false, bornNew: false };
  const writes = [], removed = [];
  let asked = 0, cleaned = 0; const how = [];
  const backup = o.backup === undefined ? {
    o: { coins: 777, world: { map: 't1', x: 3 } },
    txt: '{"coins":777,"world":{"map":"t1","x":3}}',
    label: 'iPhone 备份',
  } : o.backup;
  const D = {
    KEY: 'echo-island-v1', POS: 'echo-island-v1-pos', BAD: 'bad', BAK: ['b1', 'b2', 'b3'], BAK_META: 'bm', RT,
    window: { ECHO_IOS: !!o.ios }, EchoErr: null, tr: k => k,
    lsGet: k => (k === 'echo-island-v1' ? (o.raw || null) : null),
    lsSet: (k, v) => { writes.push([k, v]); return o.write !== false; },
    lsDel: k => removed.push(k),
    parseSave: t => { try { return JSON.parse(t); } catch (e) { return null; } },
    fresh: () => ({ coins: 50, world: { map: 'home', x: 0 } }),
    merge: (a, b) => Object.assign(a, b), posApply() {}, posOf: w => [w.map, w.x],
    bestBackup: gone => { asked++; how.push(gone); return backup; }, cleanMons: () => { cleaned++; return false; },
    packBig: x => x, bakMeta: () => ({}), dayStr: () => '2026-12-26',
    anySave: () => !!o.anySave,
  };
  const state = makeLoad(D)(o.fallback || null);
  return { state, RT, writes, removed, asked, how, cleaned };
}

{
  const x = run({ ios: true });
  assert.equal(x.state.coins, 777, 'iPhone 主键缺失时应恢复原生备份');
  assert.equal(x.asked, 1, '主键缺失时应查备份');
  assert.deepEqual(x.how, [true], '要说明是主存档不见了，不是坏了');
  assert.equal(x.cleaned, 1, '接回来的备份也要收拾认不出的怪兽');
  assert.deepEqual(x.writes[0], ['echo-island-v1', '{"coins":777,"world":{"map":"t1","x":3}}'], '恢复后应补回主键');
  assert.equal(String(x.RT.restored), 'iPhone 备份', '应记下恢复来源，启动后告诉玩家');
  assert.equal(x.RT.bornNew, false, '有备份就不是第一次打开');
}

{
  const x = run({ ios: true, write: false });
  assert.equal(x.state.coins, 777, 'localStorage 写不进时，当前会话仍应读回备份');
  assert.equal(x.RT.noSave, true, '主键补不回时禁止保存，免得拿新状态覆盖原生备份');
  let modal = '', toasted = '';
  const told = bootNotice()({
    RT: x.RT,
    setTimeout: f => f(),
    openModal: html => { modal = html; },
    trh: (k, p) => k + (p && p.w ? ':' + p.w : ''),
    tr: (k, p) => k + (p && p.w ? ':' + p.w : ''),
    toast: s => { toasted = s; },
  });
  assert.equal(told, true, '不能保存时启动提示要挡住后续新手页');
  assert(modal.includes('g.boot.restored') && modal.includes('g.save.full.h') && modal.includes('g.save.full'), '要同时告诉玩家备份已恢复、这次进度存不下');
  assert.equal(toasted, '', '不能只用一闪而过的恢复成功 toast');
}

{
  const x = run({ ios: true, fallback: { coins: 123 } });
  assert.equal(x.state.coins, 123, '测试/显式传入的 fallback 仍应优先');
  assert.equal(x.asked, 0, '有 fallback 时不应擅自换成设备备份');
}

{
  const x = run({ backup: null });
  assert.equal(x.state.coins, 50, '确实没有备份时才从新档开始');
  assert.equal(x.RT.bornNew, true, '一份存档都没有时仍是第一次打开');
}

// 手机里的备份：主存档不见了时只有 iPhone 才接回来；安卓「清除数据」是忘了家长密码的正规做法，不能替人恢复。存档坏了（不是不见了）两边都用
{
  const src = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8'), a = src.indexOf('  function bestBackup('), b = src.indexOf('\n  }', a);
  assert(a >= 0 && b > a, '找不到 game.js 的 bestBackup()');
  const shape = src.slice(src.indexOf('  function saveShape('), src.indexOf('  function saveFor('));
  const ask = (ios, gone) => new Function('D', `const { bakMeta, BAK, bakGet, parseSave, tr, bakDayTxt, natBaks, COURSE, EchoNative, record, window } = D; ${shape} ${src.slice(a, b)}\n  } return bestBackup;`)({
    bakMeta: () => ({}), BAK: ['b1'], bakGet: () => null, parseSave: t => (t ? JSON.parse(t) : null), tr: k => k, bakDayTxt: x => x, COURSE: 'en', record: x => !!x && typeof x === 'object' && !Array.isArray(x), window: { ECHO_IOS: ios },
    natBaks: () => [{ lang: 'en', name: 'echo-save-2026-12-26.json', date: '2026-12-26' }], EchoNative: { backupRead: () => '{"coins":9,"settings":{},"stars":{}}' },
  })(gone);
  assert.equal(ask(true, true).o.coins, 9, 'iPhone：主存档不见了，接回手机里的备份');
  assert.equal(ask(false, true), null, '安卓：清除数据以后不自动接回');
  assert.equal(ask(false, false).o.coins, 9, '安卓：存档坏了照旧用手机里的备份');
  assert.equal(ask(true, false).o.coins, 9, 'iPhone：存档坏了照旧用手机里的备份');
}

console.log('webkit-storage: ok');
