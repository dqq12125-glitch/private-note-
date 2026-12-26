// 用本机替身控制原生桥和响应顺序，复现退出、改年龄和重复交易。
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const cloud = path.resolve(__dirname, '../cloud'), BID = 'com.echoisland.app';
const ok = data => ({type:'ok', data:JSON.stringify(data)});
const X = {url:'http://127.0.0.1:8765'};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const check = (v, label) => { console.log(v ? '✓' : '✗', label); if (!v) process.exitCode = 1; };
async function device(X,u,opts={}){
 const {storage=new Map(),band='adult',native={},region='AU'}=opts;
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k),key:i=>[...storage.keys()][i],get length(){return storage.size}};
 if(u){storage.set('echo-cloud-token',u.token);storage.set('echo-cloud-me',JSON.stringify(u.me))}
 let html='',dict={};
 const notifications=[],bridge=[],requests=[],boot=[],timers=new Set(),clips=new Set(['min.zh.0','min.en.2','first']);
 const modal={hidden:true},vals={},events=new EventTarget();
 const document={hidden:false,addEventListener(){},querySelector(k){
  if(k==='#modal')return modal;
  if(k==='#home')return {hidden:true};
  return html.includes('id="'+k.slice(1)+'"')?{value:vals[k]||'',focus(){}}:null;
 }};
 const t=(k,p={})=>String(dict[k]||k).replace(/\{(\w+)\}/g,(all,x)=>p[x]??all);
 let loading=true;
 const win={Date:class extends Date{static now(){return Date.now()+(opts.delta||0)}},location:{search:'?teach=1'},__ECHO_BOOT:{cloudUrl:X.url},navigator:{onLine:true},URLSearchParams,AbortController,Event,CustomEvent,crypto,localStorage,document,
  addEventListener:events.addEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),
  setTimeout:(f,ms)=>{if(loading){boot.push({f,ms});return 0}const timer=setTimeout(f,ms);timers.add(timer);return timer},clearTimeout,clearInterval,
  EchoI18n:{add:o=>Object.assign(dict,o.zh),server:()=>'zh',locale:()=>'zh-CN',h:t,t},
  EchoWhoUI:{init(){},mix(){},isOpen:()=>false},EchoTeach:{on:true,held:()=>false,t,esc:String},
  TeachLesson:{clips:{wipe:async prefix=>{for(const k of clips)if(k.startsWith(prefix))clips.delete(k);return true}},first:{drop:async()=>clips.delete('first')}},
  EchoNative:{diag:()=>JSON.stringify({ageRange:!!native.ageRange}),...Object.fromEntries(Object.keys(native).map(k=>[k,()=>{}]))},
  EchoTalk:{nativeCall:async(m,args)=>{bridge.push(m);return native[m]?native[m](args):ok({})}},
  fetch:async(url,params)=>{
   if(new URL(url).origin!==X.url)throw Error('offline only');
   const [status,json]=opts.reply?.(new URL(url).pathname,params.method,params)||[200,new URL(url).pathname.endsWith('health')?{here:{shut:{adult:[],teen:[]},adult:'self'}}:u?.me||{}];
   const response={status,ok:status===200,text:async()=>JSON.stringify(json)};
   const req={method:params.method,path:new URL(url).pathname,status:response.status};requests.push(req);
   if(opts.hold)await opts.hold(req);
   return response;
  }};
 win.window=win;const context=vm.createContext(win);
 const load=f=>vm.runInContext(fs.readFileSync(path.join(cloud,'..',f),'utf8'),context,{filename:f});
 load('who.js');load('teach/minute.js');const who=win.EchoWho;
 if(!who.phone())who.set(band);
 load('account.js');
 const a=win.EchoAccount,act=a.init({openModal:text=>{html=text;modal.hidden=false},closeModal:()=>{html='';modal.hidden=true},toast:m=>notifications.push(m),parentOk:(_,then)=>then()});
 loading=false;
 await a.askPub();
 return {a,act,storage,who,vals,bridge,requests,clips,notifications,html:()=>html,online:()=>win.dispatchEvent(new Event('online')),boot:async()=>boot.find(x=>x.ms===300).f(),event:detail=>win.dispatchEvent(new CustomEvent('echo-iap',{detail})),stop(){for(const tm of timers)clearTimeout(tm)}};
}
const products=[{id:BID+'.premium.monthly',kind:'monthly',displayPrice:'$8.99'},{id:BID+'.time60',kind:'pack',type:'Consumable',displayPrice:'$4.99'}];
const store={iapProducts:()=>ok({products}),iapBuy:()=>ok({status:'cancelled'})};
(async () => {
  const me = {id:'first', email:'first@example.test', ageGroup:'adult', iapToken:'first', plan:'free', features:{talk:true},
    packs:[{productId:products[1].id,min:60}], quota:{talk:{limitSec:300,leftSec:0}, bank:{leftSec:0,owedSec:3300}, resetsAt:new Date(Date.now()+60000).toISOString()}};
  const u = {token:'local',me}, tx = {jws:'test',transactionId:'123',productId:products[0].id};
  for (const response of [[401,{error:'auth'}],[200,{}],[200,{deleted:true}]]) {
    const d = await device(X,u,{reply:(p,m)=>m==='DELETE'?response:null});
    d.act.ac_delete(); d.act.ac_delete_next(); await d.act.ac_delete_go(); await sleep(10);
    const deleted = !!response[1].deleted;
    check(d.html().includes('账号已经删除')===deleted && d.clips.size===(deleted?0:3) && (response[0]!==401 || /重新登录/.test(d.notifications.join()+d.html())), '01 仅确认删除才清录音 '+JSON.stringify(response));
    d.stop();
  }
  // 过期后只续删同一账号，原来的确认不能落到另一个人身上。
  const b = {token:'other',me:{...me,id:'second'}}, apple = {appleSignIn:()=>ok({identityToken:'test'})};
  for (const login of [u,b]) {
    let deletes = 0;
    const d = await device(X,u,{native:apple,reply:(p,m)=>m==='DELETE'?(++deletes===1?[401,{error:'auth'}]:[200,{deleted:true}]):p.endsWith('/auth/apple')?[200,login]:null});
    d.act.ac_delete(); d.act.ac_delete_next(); await d.act.ac_delete_go();
    check(d.html().includes('ac-signin') && d.html().includes('账号还没删') && d.html().includes('不能撤销') && d.clips.size===3,'02 会话过期请重新登录，说明会继续删号');
    await d.act.ac_apple(); await sleep(10);
    check(login===u ? deletes===2 && d.html().includes('ac-deleted') && !d.clips.size : deletes===1 && d.a.me()?.id==='second' && d.clips.size===3, '02 重登只续删原号 '+login.me.id);
    d.stop();
  }
  {
    const d = await device(X,u,{native:apple,reply:(p,m)=>m==='DELETE'?[401,{error:'auth'}]:p.endsWith('/auth/apple')?[200,u]:null});
    d.act.ac_delete(); d.act.ac_delete_next(); await d.act.ac_delete_go();
    d.a.accountSheet(true); d.act.ac_signin(); await d.act.ac_apple();
    check(d.a.signed() && d.requests.filter(r=>r.method==='DELETE').length===1, '02 已离开删号登录页，之后单独登录不再删');
    d.stop();
  }
  for (const leave of [false,true]) {
    let deletes=0, release;
    const d=await device(X,u,{native:{...apple,ageRange:args=>args[0]==='look'?ok({required:false}):new Promise(r=>release=r)},reply:(p,m)=>{
      if (p.endsWith('/health')) return [200,{here:{shut:{adult:[],teen:[]},adult:'apple'}}];
      if (m==='DELETE') return ++deletes===1?[401,{error:'auth'}]:[200,{deleted:true}];
      if (p.endsWith('/auth/apple')) return [200,u];
    }});
    d.act.ac_delete(); d.act.ac_delete_next(); await d.act.ac_delete_go();
    if (leave) d.a.accountSheet();
    release(ok({cls:'adult',checked:true})); await sleep(10);
    if (!leave) await d.act.ac_apple();
    check(leave ? !d.html().includes('ac-signin') && deletes===1 : deletes===2 && !d.clips.size,'02 重登前校验年龄，'+(leave?'离开后不再弹登录':'通过后仍能续删'));
    d.stop();
  }
  {
    let age='child'; const pauses=[];
    const d=await device(X,u,{native:{...apple,ageRange:()=>ok({cls:age,checked:true})},reply:(p,m,o)=>{
      if (p.endsWith('/pause')) { pauses.push(o.headers.Authorization); return pauses.length===1?[503,{}]:[200,{paused:true}]; }
      if (p.endsWith('/auth/apple')) return [200,b];
      if (p.endsWith('/me')) return [200,b.me];
    }});
    await d.a.askAge(); await sleep(10);
    age='adult'; await d.a.askAge(); d.who.set('adult',{how:'apple'});
    d.act.ac_signin(); await d.act.ac_apple(); d.online(); await sleep(20);
    check(pauses.length===2 && pauses.every(x=>x==='Bearer '+u.token) && d.a.me()?.id==='second' && d.a.signed() && !d.storage.has('echo-cloud-stop'),'01 停号离线重试只发原账号，保留新登录');
    d.stop();
  }
  {
    let finish;
    const d=await device(X,u,{native:{...apple,ageRange:()=>new Promise(r=>finish=r)},reply:p=>p.endsWith('/auth/apple')?[200,b]:null});
    const old=d.a.askAge(); await d.a.signOut(); d.act.ac_signin(); await d.act.ac_apple();
    finish(ok({cls:'child'})); await old;
    check(!d.requests.some(r=>r.path.endsWith('/pause')) && d.a.me()?.id==='second' && !d.who.child(),'01 旧登录的年龄答复不能停新账号');
    d.stop();
  }
  for (const remove of [true,false]) {
    let send;
    const d=await device(X,u,{hold:r=>r.method==='GET' && r.path.endsWith('/me')?new Promise(r=>send=r):null,
      reply:(p,m)=>m==='DELETE'?[200,{deleted:true}]:m==='PATCH'?[503,{}]:p.endsWith('/me')?[200,{...me,plan:'yearly'}]:null});
    const pending=d.a.refresh();
    if(remove){d.act.ac_delete(); d.act.ac_delete_next(); await d.act.ac_delete_go();}else d.who.set('teen');
    send(); await pending; await sleep(10);
    check(remove ? !d.a.me() && !d.storage.has('echo-cloud-me') && !d.a.signed() : d.a.me()?.plan==='free' && JSON.parse(d.storage.get('echo-cloud-me')).plan==='free',remove?'11 删号后不写回旧资料':'11 手机上换人也丢弃旧回应');
    d.stop();
  }
  {
    let patches=0;
    const d=await device(X,u,{native:apple,reply:(p,m)=>{
      if (m==='PATCH') {patches++;return [503,{}];}
      if (p.endsWith('/auth/apple')) return [200,b];
      if (p.endsWith('/me')) return [200,b.me];
    }});
    d.who.set('teen'); await sleep(20); await d.a.signOut(); d.act.ac_signin(); await d.act.ac_apple(); d.online(); await sleep(20);
    check(patches===1 && d.a.me()?.id==='second','11 不替新账号补交旧人的年龄');
    d.stop();
  }
  {
    let fail=true; const receipts=[];
    const d=await device(X,null,{native:{...apple,appTransaction:()=>fail?{type:'fail'}:ok({jws:'second'})},reply:(p,m,o)=>{
      if (p.endsWith('/auth/apple')) {receipts.push(!!JSON.parse(o.body).appTx);return [200,{...u,me:{...me,appReceipt:!fail}}];}
    }});
    d.act.ac_signin(); await d.act.ac_apple();
    check(!d.storage.has('echo-cloud-tx') && d.a.signed(),'03 Apple 登录没拿到交易不标已交');
    await d.a.signOut(); fail=false; d.act.ac_signin(); await d.act.ac_apple();
    check(receipts.join()==='false,true' && d.storage.get('echo-cloud-tx')===me.id,'03 下次 Apple 登录重新取交易');
    d.stop();
  }
  {
    let age = 'child', pauses = 0;
    const d = await device(X,u,{native:{...apple,ageRange:()=>ok({cls:age,checked:true})},reply:p=>{
      if (p.endsWith('/pause')) { pauses++; return [503,{}]; }
      if (p.endsWith('/auth/apple')) return [200,{token:'new',me}];
    }});
    await d.a.askAge(); await sleep(10);
    age='adult'; await d.a.askAge(); d.who.set('adult',{how:'apple'});
    d.act.ac_signin(); await d.act.ac_apple(); d.online(); await sleep(10);
    check(pauses===1 && !d.storage.has('echo-cloud-stop') && d.a.signed(),'01 同账号确认成年后重新登录，旧停号待办作废');
    d.stop();
  }
  {
    let resumed = false;
    const d = await device(X,null,{native:apple,reply:p=>p.endsWith('/auth/apple')?[200,{...b,me:{...b.me,ageGroup:'teen',quota:null}}]:null});
    d.a.ask('talk',()=>{ resumed = true; }); d.who.set('teen');
    await d.act.ac_apple(); await sleep(90);
    check(d.a.signed() && !resumed, '11 换人后不延续原来等登录的操作');
    d.stop();
  }
  {
    const d = await device(X,u,{reply:p=>p.endsWith('/me')?[200,b.me]:null});
    await d.a.refresh();
    check(d.a.me()?.id===me.id && JSON.parse(d.storage.get('echo-cloud-me')).id===me.id, '11 回复中的账号也要吻合');
    d.stop();
  }
  const owned = p => p.endsWith('/iap/apple')?[409,{reason:'iap_owned',assigned:true}]:null;
  const s = await device(X,u,{native:{...store,iapPending:()=>ok({transactions:[tx]}),iapCurrent:()=>ok({entitlements:[tx]})},reply:owned});
  await s.a.reconcile();
  check(s.bridge.includes('iapFinish') && s.requests.filter(r=>r.path.endsWith('/iap/apple')).length===1 && /另一个/.test(s.notifications.join()), '02 已记给别人就结束，不重复交'); s.stop();
  const restart = await device(X,u,{storage:s.storage,native:{...store,iapCurrent:()=>ok({entitlements:[tx]})},reply:owned});
  await restart.a.reconcile();
  check(!restart.requests.some(r=>r.path.endsWith('/iap/apple')), '02 下次启动不再提交已归给别人的当期交易'); restart.stop();
  { // 测试版买的：登录时没拿到 App 收据，服务器先不收；手机补交收据再交一次，不用他重来
    let proven = false, posts = 0; const m2 = Object.assign({}, me, {appReceipt:false});
    const v = await device(X,{token:'local',me:m2},{native:{...store,appTransaction:()=>ok({jws:'receipt'}),iapPending:()=>ok({transactions:[tx]}),iapCurrent:()=>ok({entitlements:[]})},
      reply:(p,m)=>{ if(p.endsWith('/iap/apple')){ posts++; return proven?[200,{me:Object.assign({},m2,{appReceipt:true,plan:'monthly'})}]:[400,{error:'bad_request',reason:'environment'}]; }
        if(m==='PATCH'){ proven = true; return [200,Object.assign({},m2,{appReceipt:true})]; } return p.endsWith('/me')?[200,Object.assign({},m2,{appReceipt:proven})]:null; }});
    await v.a.reconcile(); check(posts===2 && proven && v.bridge.includes('iapFinish'), '05 沙盒交易缺收据：补交收据再试一次，成了才结束'); v.stop();
  }
  for (const [payload,msg] of [[{synced:false,entitlements:[]},/稍后/],[{synced:true,entitlements:[tx]},/登录/],[{synced:true,entitlements:[]},/没找到/]]) {
    const v = await device(X,u,{native:{...store,iapRestore:()=>ok(payload)},reply:owned});
    await v.act.ac_restore(); check(msg.test(v.notifications.join()),'28 恢复购买 '+msg); v.stop();
  }
  const pack = {...tx,productId:products[1].id,type:'Consumable',kind:'purchase'};
  let added = true;
  const v = await device(X,u,{native:{...store,iapBuy:()=>ok({...pack,status:'purchased'})},reply:p=>p.endsWith('/iap/apple')?[200,{pack:{min:60,state:'credited',added},me:{...me,quota:{...me.quota,bank:{leftSec:300,leftMin:5}}}}]:null});
  v.a.memberSheet(); await sleep(20); v.act.ac_pack({dataset:{id:pack.productId}}); await sleep(30);
  added=false; v.event(pack); await sleep(30);
  check(v.notifications.length===1 && /5 分钟/.test(v.notifications[0]),'29 抵欠后可用五分钟、重复事件静默'); v.stop();
  const z = await device(X,u,{native:store,reply:p=>p.endsWith('/me')?[200,{...me,ageGroup:'teen',packs:[]}]:null});
  z.a.memberSheet(); await sleep(20); z.act.ac_pack({dataset:{id:pack.productId}}); await sleep(30);
  check(!z.bridge.includes('iapBuy') && z.notifications.length,'04 刷新变为青少年，停购并说明'); z.stop();
  let release;
  const pending = new Promise(r=>release=r);
  const old = await device(X,u,{hold:r=>r.path.endsWith('/me')?pending:null});
  const reading=old.a.refresh(); await old.a.signOut(); release(); await reading;
  check(!old.a.me() && !old.storage.has('echo-cloud-me'),'16 退出后丢弃旧回应'); old.stop();
  const d = await device(X,null,{native:{appTransaction:()=>({type:'fail'})},reply:p=>p.endsWith('/verify')?[200,u]:null});
  d.act.ac_signin(); d.vals['#ac-email']=me.email; await d.act.ac_send(); d.vals['#ac-code']='123456'; await d.act.ac_verify();
  check(d.a.signed() && d.storage.get('echo-cloud-tx')!==me.id,'11 没拿到收据不标已交'); d.stop();
  const retry = await device(X,null,{storage:d.storage,native:{appTransaction:()=>ok({jws:'retry'})},reply:p=>p.endsWith('/me')?[200,{...me,appReceipt:true}]:null});
  await retry.boot();
  check(retry.requests.some(r=>r.method==='PATCH') && retry.storage.get('echo-cloud-tx')===me.id, '11 下次启动补交成功'); retry.stop();
  const legacy = await device(X,u,{storage:retry.storage,native:{appTransaction:()=>ok({jws:'fresh'})},reply:(p,m)=>p.endsWith('/me')?[200,{...me,appReceipt:m==='PATCH'}]:null});
  await legacy.boot();
  check(legacy.requests.some(r=>r.method==='PATCH'), '11 升级前误标已交的登录也会补交'); legacy.stop();
  const clock = await device(X,u,{delta:2*86400000});
  check(clock.a.talkLeft()===0,'30 日期快两天不恢复时间'); clock.stop();
  const mail = await device(X,null,{reply:p=>p.endsWith('/start')?[503,{what:'email'}]:null});
  mail.act.ac_signin(); mail.vals['#ac-email']=me.email; await mail.act.ac_send();
  check(mail.html().includes('邮箱登录暂时用不了'),'31 缺配置提示'); mail.stop();
})().catch(e=>{ console.error(e); process.exitCode=1; });
