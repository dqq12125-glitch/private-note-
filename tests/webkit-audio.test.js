// 运行 node tests/webkit-audio.test.js。从 game.js 取真正的 ac()，检查 iPhone WebKit 的三种声音中断状态。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8').replace(/\r\n/g, '\n');
const from = source.indexOf('  let AC = null;\n  function ac()');
const to = source.indexOf('\n  function tone(', from);
assert(from >= 0 && to > from, 'game.js 里找不到共享音效的 ac()');
const code = source.slice(from, to) + '\nthis.__ac = ac; this.__ctx = () => AC;';

function load(AudioContext) {
  const box = { window: { AudioContext } };
  vm.runInNewContext(code, box, { filename: 'game.js#ac' });
  return box;
}

// iOS 来电 / Siri 打断后是 interrupted，不是 suspended。
{
  let resumed = 0;
  class Context {
    constructor() { this.state = 'interrupted'; }
    resume() { resumed++; this.state = 'running'; return Promise.resolve(); }
  }
  const box = load(Context);
  assert.equal(box.__ac().state, 'running');
  assert.equal(resumed, 1, 'interrupted 的 AudioContext 没有恢复');
}

// 声音服务重启会把旧 context 关掉；closed 不能 resume，只能重建。
{
  let made = 0;
  class Context {
    constructor() { this.state = 'running'; this.n = ++made; }
    resume() { throw new Error('closed 不该 resume'); }
  }
  const box = load(Context), first = box.__ac();
  first.state = 'closed';
  const second = box.__ac();
  assert.notEqual(second, first);
  assert.equal(second.n, 2, 'closed 的 AudioContext 没有重建');
}

// WebKit 在没有效点按时会拒绝 resume：这是可预期的，不能变成 unhandledrejection，也不能卡住后续重试。
{
  let resumed = 0, caught = 0;
  class Context {
    constructor() { this.state = 'suspended'; }
    resume() { resumed++; return { catch(fn) { caught++; fn(new Error('NotAllowedError')); } }; }
  }
  const box = load(Context);
  assert.doesNotThrow(() => box.__ac());
  assert.deepEqual([resumed, caught], [1, 1]);
  assert.doesNotThrow(() => box.__ac());
  assert.deepEqual([resumed, caught], [2, 2], '上次拒绝后没有再试');
}

// 极少数老 WebKit 会同步抛错，也要安静等下一次。
{
  class Context {
    constructor() { this.state = 'suspended'; }
    resume() { throw new Error('NotAllowedError'); }
  }
  const box = load(Context);
  assert.doesNotThrow(() => box.__ac());
}

console.log('✓ iPhone WebKit 音效：interrupted 恢复、closed 重建、resume 拒绝后可重试');
