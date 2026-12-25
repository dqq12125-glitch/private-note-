// 测试共用：「这里开没开」的假答案（EchoAccount.shut / whoBody / adultOk / shutText，接口见 talk.js 的 shutWhy、whoB、memOk）
// 真的要问公开服务器；聊天的测试只看手机拿到答案以后怎么做，所以自己放一个。页面里改 window.__open，再发一次 echo-open 就换了：
//   __open.shut = { all: 'state', tip: '' }   哪几样关着、为什么（all 是没单独写的那些）；{} = 全开
//   __open.sf = 'USA'                         App Store 是哪国的
//   __open.adult = false                      选了成年、还没被确认（请求里就是 teen）
//   __open.seen / __open.asks                 页面报过「服务器说没开」的、按过几次「再查一次」
//   await ctx.addInitScript(OPEN.install, { sf: 'USA' })
'use strict';
const install = st => {
  const X = window.__open = Object.assign({ shut: {}, sf: '', adult: true, seen: [], asks: 0 }, st);
  const aud = () => (window.EchoWho ? EchoWho.aud() : '') || 'child';
  const fake = {
    shut: n => { const s = X.shut; return (s[n] !== undefined ? s[n] : s.all) || ''; },
    whoBody: () => (window.EchoWho && EchoWho.pub() ? { who: aud() === 'adult' && !X.adult ? 'teen' : aud(), sf: X.sf } : {}),
    adultOk: () => aud() === 'adult' && X.adult,
    shutText: why => '这里没开聊天（' + why + '）。别的都能玩。',
    shutSeen: (n, place) => X.seen.push(n + ':' + place),
    shutAgain: () => { X.asks++; },
  };
  let A;
  Object.defineProperty(window, 'EchoAccount', { configurable: true, get: () => A, set: v => { A = v && typeof v === 'object' ? Object.assign(v, fake) : v; } });
};
module.exports = { install };
