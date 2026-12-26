// IndexedDB 第一次打开超时：迟到的连接要关掉；回到前台或再次点下载时，本次打开还能重试。
// 纯 Node 假时序，不开浏览器：node tests/packs-idb.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'packs.js'), 'utf8');
let fails = 0;
function check(ok, what, more) {
  console.log((ok ? '✓ ' : '✗ ') + what + (!ok && more !== undefined ? '\n    ' + JSON.stringify(more) : ''));
  if (!ok) fails++;
}
const wait = ms => new Promise(r => setTimeout(r, ms));

function fakeDb(id) {
  const d = {
    id, closed: false, onclose: null, onversionchange: null,
    objectStoreNames: { contains: () => true },
    createObjectStore() {},
    close() { d.closed = true; },
    transaction() {
      return {
        objectStore() {
          return {
            get() {
              const r = { result: d.doc };
              setTimeout(() => r.onsuccess(), 0);
              return r;
            },
            openCursor() {
              const r = { result: null, onsuccess: null, onerror: null };
              if (d.meta) r.result = { value: d.meta, continue() { r.result = null; r.onsuccess(); } };
              setTimeout(() => { if (r.onsuccess) r.onsuccess(); }, 0);
              return r;
            },
          };
        },
      };
    },
  };
  return d;
}

function page() {
  const events = {};
  const first = fakeDb(1), second = fakeDb(2), dbs = [first, second];
  let opens = 0;
  const document = {
    hidden: true,
    querySelector() { return null; },
    getElementById() { return null; },
    addEventListener(type, fn) { (events[type] || (events[type] = [])).push(fn); },
    fire(type) { for (const fn of events[type] || []) fn({ type }); },
  };
  const local = new Map();
  const w = {
    console,
    __ECHO_BOOT: { packsUrl: '/packs' },
    indexedDB: {
      open() {
        const n = opens++, d = dbs[Math.min(n, dbs.length - 1)];
        const r = { result: d, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
        // 第一次比游戏的 6 秒上限晚；后面的连接马上成功。
        setTimeout(() => { if (r.onsuccess) r.onsuccess(); }, n === 0 ? 30 : 1);
        return r;
      },
    },
    localStorage: {
      getItem: k => local.has(k) ? local.get(k) : null,
      setItem: (k, v) => local.set(k, String(v)),
      removeItem: k => local.delete(k),
    },
    location: { search: '', reload() {} },
    navigator: {},
    document,
    fetch: () => Promise.reject(new Error('offline')),
    addEventListener(type, fn) { (events['window:' + type] || (events['window:' + type] = [])).push(fn); },
    // 把两个启动保护缩短；0 毫秒任务仍照常排到下一轮。
    setTimeout(fn, ms) { return setTimeout(fn, ms === 6000 ? 5 : ms === 4000 ? 3 : ms); },
    clearTimeout, AbortController,
  };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(SRC, w, { filename: 'packs.js' });
  return { w, document, first, second, opens: () => opens };
}

async function bootFails(p) {
  const seen = [];
  p.w.EchoPacks.on_('state', () => seen.push(p.w.EchoPacks.store));
  await p.w.EchoPacks.courseReady();
  return seen;
}

(async () => {
  const fore = page(), states = await bootFails(fore);
  check(fore.w.EchoPacks.store === 'none' && fore.opens() === 1, '第一次打开超时：先明确标成不能存，不反复重开', { store: fore.w.EchoPacks.store, opens: fore.opens() });
  fore.document.hidden = false;
  fore.document.fire('visibilitychange');
  fore.document.fire('visibilitychange');
  await wait(45);
  check(fore.first.closed, '超过上限以后才成功的第一个连接会立刻关闭');
  check(fore.w.EchoPacks.store === 'idb' && fore.opens() === 2, '下一次回到前台只重试一次，连接恢复', { store: fore.w.EchoPacks.store, opens: fore.opens() });
  check(states.includes('none') && states.includes('idb'), '存储状态变化会发 state，让已打开的界面重画', states);

  // 非英语课的锁定页还在时回到前台。数据库里本来就有整门课，不该再让人点下载（那会先删掉整包）。
  const saved = page(), P = saved.w.EchoPacks;
  saved.w.localStorage.setItem('echo-course', 'ja');
  let reloads = 0;
  saved.w.location.reload = () => reloads++;
  saved.second.meta = { lang: 'ja', list: [], files: {}, keys: { m: [], f: [] } };
  saved.second.doc = { WORLDS: [{}] };
  await bootFails(saved);
  P.init({ openModal() {} });
  P.missing('ja');
  saved.document.hidden = false;
  saved.document.fire('visibilitychange');
  await wait(45);
  check(P.content() && reloads === 1, 'recovered course opens without deleting the installed pack', { reloads });

  const click = page();
  await bootFails(click);
  let modal = '';
  const actions = click.w.EchoPacks.init({
    openModal(html) { modal = html; },
    refreshBars() {},
  });
  actions.pkSet();
  check(/data-act="pkGet"[^>]*data-l="en"/.test(modal) && modal.includes('pk.btn.retry'), '数据库超时后，语音包页真的显示「再试一次」按钮');
  let first = '';
  click.w.EchoPacks.firstStep('en', { paint: html => { first = html; }, live: () => true, next() {} });
  check(first.includes('data-act="pkFirstGet"') && first.includes('pk.btn.retry'), '首次选课被存储超时挡住时也能点重试');
  click.w.EchoPacks.missing('ja');
  check(modal.includes('data-act="pkMissGet"') && modal.includes('pk.btn.retry'), '非英语课程缺内容的锁定页也能点重试');
  actions.pkGet({ dataset: { l: 'en' } });
  await wait(35);
  const clickInfo = click.w.EchoPacks.info('en');
  check(click.w.EchoPacks.store === 'idb' && click.opens() === 2 && clickInfo.err && clickInfo.err.code === 'net', '玩家点界面的重试按钮会先重连存储；离线失败不是存储失败', { store: click.w.EchoPacks.store, opens: click.opens(), err: clickInfo.err });
  check(click.first.closed && click.opens() === 2, '点击触发的重试不会留下迟到连接，也不会轮询', { closed: click.first.closed, opens: click.opens() });

  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n全部通过');
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e && e.stack || e); process.exitCode = 1; });
