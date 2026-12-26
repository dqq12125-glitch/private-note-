// 把聊天、听写的连接回调放进同一台假手机，控制换人和应答的先后。
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../talk.js'), 'utf8').replace(/\r/g, '');
const part = (a, b) => {
  const from = src.indexOf(a), to = src.indexOf(b, from);
  if (from < 0 || to < 0) throw Error(a);
  return src.slice(from, to);
};
const check = (ok, name) => { console.log(ok ? '✓' : '✗', name); if (!ok) process.exitCode = 1; };
async function phone(kind, when, code, cloud = true) {
  let seq = 1, ws, sent = 0, changed = 0;
  const change = () => { changed++; };
  class Socket {
    constructor() { ws = this; this.readyState = 1; }
    addEventListener(k, f) { this['on' + k] = f; }
    send() { sent++; }
    close() { this.readyState = 3; }
  }
  const win = {
    EchoCloud:{on:cloud}, EchoAccount:{token:()=>'mock', lost:change, noteQuota:change, sessionStamp:()=>({seq}), sameSession:s=>seq===s.seq},
    WebSocket:Socket, URLSearchParams, setInterval(){}, setTimeout(){}, C:{npc:{}}, G:{S:{}}, npc:{id:'a'}, goal:{i:0}, lvl:null, mem:null, w:null, cl:null,
    url:'ws://127.0.0.1', relayUrl:()=>win.url, direct:()=>false, shutWhy:()=>'', whoB:()=>({}), LS:()=>'', $:()=>({}),
    micOpen:async()=>{ if (when==='mic') seq++; return true; }, close(){}, micClose(){}, noteErr(){}, errRaw(){}, status(){}, kidErr(){}, young:()=>false
  };
  win.window = win;
  const session = part('  const cloudOn =', '  const held =');
  const chat = part('    const c = C;\n    if (sayUi)', '    ws.onerror =') + '\n';
  const run = session + part('  function cloudErr(', '\n  }') + '\n  }\n' + part('  function asrSock(', '\n  }') + '\n  }\n' +
    'async function chat(){const sayUi=false;\n' + chat + '}\n' + (kind==='talk'?'chat()':'asrSock(()=>{})');
  win.progress = win.aiNotice = ()=>{}; win.OUT = {};
  await vm.runInNewContext(run, win);
  if (when === 'open') seq++;
  if (ws && ws.onopen) ws.onopen();
  if (when === 'reply') seq++;
  if (ws) ws.onmessage({data:JSON.stringify({type:'error',code,status:401})});
  const label = [kind,when,code,cloud?'公开':'家庭'].join(' ');
  if (when === 'open' || when === 'mic') check(!sent && !changed, label + ' 换人前的连接不认证');
  else check(changed === +(cloud && when==='same'), label + ' 仅本次登录接收账号错误');
}
(async()=>{
  for (const kind of ['talk','asr']) {
    await phone(kind,'open','auth');
    if (kind==='talk') await phone(kind,'mic','auth');
    for (const code of ['auth','quota']) {
      await phone(kind,'reply',code);
      await phone(kind,'same',code);
    }
    await phone(kind,'reply','auth',false);
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
