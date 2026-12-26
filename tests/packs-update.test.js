// WebKit 真 IndexedDB，下载和剩余空间都由本地替身控制，用音频首字节区分版本。
const { webkit } = require('playwright'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const check = (ok, label, more) => {
  console.log(ok ? '✓' : '✗', label, !ok && more ? JSON.stringify(more) : '');
  if (!ok) process.exitCode = 1;
};
async function run(b) {
  const p = await b.newPage({serviceWorkers:'block'});
  const script = f => p.addScriptTag({content:read(f)});
  await p.route('**/*', r => r.fulfill({contentType:'text/html', body:'<!doctype html><body></body>'}));
  await p.goto('http://127.0.0.1:19604/?teach=1');
  await p.evaluate(() => {
    window.__ECHO_BOOT = {packsUrl:location.origin};
    window.EchoTeach = {on:true, held:()=>false, dlOk:()=>true};
    window.EchoNative = {storage:()=>JSON.stringify({free:window.free})};
    window.bytes = new Map();
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = x => { const u = create(x); bytes.set(u, x); return u; };
    window.byte = async url => url ? new Uint8Array(await bytes.get(url).arrayBuffer())[0] : null;
    window.wait = ms => new Promise(r=>setTimeout(r, ms));
    window.events = []; window.fault = ''; window.free = 1e8;
    window.fetch = async (url, options={}) => {
      const file = url.split('/').pop(); events.push(file);
      if (fault === file) {
        window.signal = options.signal;
        await new Promise(r => window.finish = r);
      }
      if (file === 'catalog.json') return new Response(JSON.stringify(cat));
      if (file === 'manifest.json') return new Response(JSON.stringify(plan));
      if (fault === 'retry' || (fault === 'update' && file === 'b.epk')) { await wait(15); return new Response(null,{status:404}); }
      if (blobs[file]) return new Response(blobs[file]);
      throw Error('offline');
    };
  });
  await script('packs.js');
  await p.evaluate(async () => {
    window.pk = EchoPacks; pk.init({}); pk._.RETRY.fill(5);
    window.clip = async () => byte(await pk.clip('abc', 'f'));
    window.order = (v, extra=false) => {
      const ver = '20261226.'+v, buf = k => pk._.packBundle([{g:'f',k,data:new Uint8Array([v*10,2])}]);
      window.blobs = {'a.epk':buf('abc')};
      if (extra) blobs['b.epk'] = buf('more');
      window.plan = {fmt:1, lang:'en', ver, files:Object.entries(blobs).map(([name,b])=>({name,kind:'voice',core:true,bytes:b.length,crc:pk._.crcHex(b),n:1}))};
      window.cat = {fmt:1, packs:{en:{ver,bytes:plan.files.reduce((s,f)=>s+f.bytes,0)}}};
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(v,k) {
      if ((fault==='clip' && this.name==='clip') || (fault==='meta' && this.name==='meta' && v.files['a.epk']==='done') ||
          (fault==='swap' && this.name==='meta' && v.ver===plan.ver && !v.next && v.state==='full'))
        throw new DOMException('disk quota','QuotaExceededError');
      return put.call(this,v,k);
    };
    const del = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function(k) {
      if (fault==='discard' && this.name==='clip') throw Error('cannot clean up');
      return del.call(this,k);
    };
    order(1); await pk.courseReady(); await wait(40);
    if (pk.store !== 'idb') throw Error('IndexedDB unavailable');
  });
  for (const f of ['meta','clip','zero','unknown','small','catalog.json','manifest.json','a.epk','retry','update']) {
    const r = await p.evaluate(async f => {
      order(1); events.length = 0; free = f==='zero' ? 0 : f==='small' ? 1 : f==='unknown' ? -1 : 1e8;
      fault = f; window.finish = null; window.signal = null;
      const result = {};
      if (f.includes('.') || f==='retry') {
        pk._.RETRY.fill(750);
        const done = pk.install('en').then(()=>result.stopped=true);
        for (let i=0;i<100 && !(finish || (f==='retry' && events.includes('a.epk')));i++) await wait(10);
        if (f==='retry') await wait(60);
        await Promise.race([pk.pause('en'),wait(200)]); await wait(150);
        const info = pk.info('en');
        result.ok = result.stopped && !info.busy && info.paused && (f==='retry' || signal?.aborted);
        result.debug = [!!result.stopped, info.busy, info.paused, !!signal?.aborted];
        fault = ''; if (finish) finish(); await done; pk._.RETRY.fill(5);
      } else {
        result.ok = await pk.install('en');
        const info = pk.info('en');
        Object.assign(result,{state:info.state,err:info.err?.code,actual:await clip(),fetches:events.filter(x=>x==='a.epk').length});
        if (f==='meta') {
          fault = ''; result.retry = await pk.install('en'); result.after = await clip();
        }
        if (f==='update') {
          order(2,true); await pk.catalog(true);
          result.failed = !await pk.install('en'); result.old = await clip(); result.oldVer = pk.info('en').ver;
          fault = 'swap'; result.failedSwap = !await pk.install('en'); result.swap = await clip();
          fault = ''; events.length = 0;
          result.retry = await pk.install('en'); result.after = await clip(); result.again = events.includes('a.epk');
        }
      }
      fault = ''; await pk.remove('en'); return result;
    }, f);
    if (f==='meta') check(!r.ok && r.state!=='full' && r.retry && r.after===10, '17 写完成记录失败，重试能读到声音', r);
    else if (f==='clip') check(!r.ok && r.err==='space' && r.fetches===1, '19 WebKit 22 只下一次并报空间不足', r);
    else if (f==='update') check(r.ok && r.failed && r.oldVer==='20261226.1' && r.old===10 && r.failedSwap && r.swap===10 && r.retry && r.after===20 && !r.again, '18 更新或切换失败仍能播放旧版，续传完再换', r);
    else if (f==='zero'||f==='small') check(!r.ok && r.err==='space' && !r.fetches, '21 空间不足时不下 '+f, r);
    else if (f==='unknown') check(r.ok && r.actual===10, '21 未知时回退网页估算', r);
    else check(r.ok, '20 暂停立即结束 '+f, r);
  }
  check(!/volumeAvailableCapacityForImportantUsage\s*\?\?\s*0/.test(read('ios/App/Sources/Bridge.swift')), '21 原生读取失败不再返回零');
  // 课程正文、台词文字和两种声音也要一次换上，重开后还要能读。
  await p.evaluate(async()=>{
    localStorage.setItem('echo-course','es');
    window.coursePack = async v => {
      order(v);
      cat.packs.es = cat.packs.en; plan.lang = 'es';
      const encoded = new TextEncoder().encode(JSON.stringify({v}));
      const mon = pk._.packBundle([{g:'mon',k:'one',data:encoded},{g:'mon',k:'one/hello',data:new Uint8Array([v])}]);
      for (const [kind,b,n] of [['course',encoded,0],['mon',mon,2]]) {
        blobs[kind] = b;
        plan.files.push({name:kind,kind,core:true,bytes:b.length,crc:pk._.crcHex(b),n});
      }
      await pk.catalog(true);
      return pk.install('es');
    };
    window.parts = async()=>[pk.content()?.v, (await pk.mon('one'))?.v, new Uint8Array(await pk.monClip('one','hello'))[0], await clip()];
    await coursePack(1);
  });
  await script('packs.js');
  const old = await p.evaluate(async()=>{
    pk = EchoPacks; pk.init({}); await pk.courseReady(); await wait(30);
    fault = 'swap'; await coursePack(2);
    return parts();
  });
  check(old.join()==='1,1,1,10', '18 切换失败时正文、台词、配音保留旧版',old);
  const swapped = await p.evaluate(async()=>{ fault = ''; await pk.install('es'); return parts(); });
  check(swapped.join()==='2,2,2,20', '18 更新后正文、台词、配音一致',swapped);
  await script('packs.js');
  const restarted = await p.evaluate(async()=>{ pk = EchoPacks; pk.init({}); await pk.courseReady(); await wait(30); return parts(); });
  check(restarted.join()==='2,2,2,20', '18 重启后正文、台词、配音一致',restarted);
  const cleanup = await p.evaluate(async()=>{
    fault = 'discard'; const ok = await coursePack(3); fault = '';
    return {ok,read:await parts()};
  });
  check(!cleanup.ok && cleanup.read.join()==='2,2,2,20', '18 清旧失败时不提前发布新版',cleanup);
  await p.evaluate(async()=>{ await pk.remove('es'); localStorage.removeItem('echo-course'); });
  await p.evaluate(async()=>{
    order(1); await pk.install('en');
    const req = indexedDB.open('echo-packs');
    await new Promise(resolve=>req.onsuccess=resolve);
    const db = req.result, tx = db.transaction(['meta','clip'],'readwrite'), meta = tx.objectStore('meta'), r = meta.get('en');
    r.onsuccess = () => {
      const m = r.result;
      m.next = {...m,ver:'20261226.2'};
      m.paused = true;
      meta.put(m,'en');
      tx.objectStore('clip').put(new Uint8Array([20]).buffer,'en/f/abc');
    };
    await new Promise(resolve=>tx.oncomplete=resolve); db.close();
  });
  await script('packs.js');
  const legacy = await p.evaluate(async()=>{
    pk = EchoPacks; pk.init({}); await pk.courseReady(); await wait(30);
    const old = await clip(); await pk.remove('en');
    order(1); fault = 'clip'; await pk.install('en'); fault = ''; events.length = 0;
    return old;
  });
  check(legacy===null,'18 旧程序已覆盖同名声音时不读混合包',legacy);
  await script('packs.js');
  const early = await p.evaluate(async()=>{
    pk = EchoPacks; pk.init({}); const job = pk.install('en'); await pk.pause('en');
    await job; await pk.courseReady(); await wait(150);
    const ok = pk.info('en').paused && !events.includes('a.epk'); await pk.remove('en'); return ok;
  });
  check(early,'20 开库时按暂停，不让自动续传重新开始');
  await p.evaluate(() => {
    window.unit = n => {
      const list = [{g:'meta',k:'index',data:new TextEncoder().encode(JSON.stringify({dur:{a:n}}))}];
      for (let i=0;i<201;i++) list.push({g:'f',k:String(i),data:new Uint8Array([n])});
      const data = pk._.packBundle(list), file = {file:'island.epk',bytes:data.length,crc:pk._.crcHex(data)};
      window.fetch = async url => url.endsWith('/index.json') ? new Response(JSON.stringify({fmt:1,units:{2:file}})) : new Response(data);
    };
    window.getUnit = async () => {
      await TeachUnits.want('en',2,2);
      return [(await TeachUnits.load('en'))[0]?.dur?.a, await byte(await TeachUnits.url('en',2,'f','0')), await byte(await TeachUnits.url('en',2,'f','200'))];
    };
    unit(10);
  });
  await script('teach/units.js');
  check((await p.evaluate(()=>getUnit())).join()==='10,10,10', '18 分岛第一版');
  await p.evaluate(()=>{
    unit(20);
    const transaction = IDBDatabase.prototype.transaction;
    window.batch = 0;
    IDBDatabase.prototype.transaction = function(store,mode) {
      if (this.name==='echo-teach' && store==='clip' && mode==='readwrite' && ++batch===2) throw new DOMException('disk quota','QuotaExceededError');
      return transaction.apply(this,arguments);
    };
  });
  await script('teach/units.js');
  const v = await p.evaluate(()=>getUnit());
  check(v.join()==='10,10,10', '18 第 201 段写失败，分岛索引和首尾仍是旧版', v);
  await script('teach/units.js');
  check((await p.evaluate(()=>getUnit())).join()==='20,20,20', '18 重启后整岛更新');
  const notified = await p.evaluate(async()=>{
    let cleared = false;
    const off = TeachUnits.on_(x=>{ if (x.lang==='en' && x.cleared && !TeachUnits.have('en',2)) cleared = true; });
    await TeachUnits.clear('en'); off(); await TeachUnits.want('en',2,2); return cleared;
  });
  check(notified,'18 删除成功后通知播放器清掉旧索引');
  await p.evaluate(()=>{
    unit(30);
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function(store,mode) {
      if (this.name==='echo-teach' && Array.isArray(store) && mode==='readwrite') {
        if (window.wiped) throw Error('cannot delete');
        const tx = transaction.apply(this,arguments);
        tx.addEventListener('complete',()=>{ window.wiped = TeachUnits.clear('en'); });
        return tx;
      }
      return transaction.apply(this,arguments);
    };
  });
  await script('teach/units.js');
  await p.evaluate(async()=>{ await TeachUnits.want('en',2,2); await window.wiped; });
  await script('teach/units.js');
  const cleared = await p.evaluate(()=>getUnit());
  check(cleared.join()==='30,30,30', '18 提交时点删除但未删成，重开仍有完整版本',cleared);
}
(async()=>{
  const b = await webkit.launch();
  try { await run(b); } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
