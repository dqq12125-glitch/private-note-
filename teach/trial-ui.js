// 回声岛 · 试炼的界面（和泡泡狮说几分钟话）。算法全在 teach/trial.js，这里只管画、念、听；字在 legend-strings.js 的 leg.t.*。
// 装好以后把 EchoLegend.lion 换成这一段：走近它按 A → 问一句 → 说话 → 收场。底下一条，大地图、流畅模式、横屏都是同一条，后面看得到它。
// 规矩：说话一定真的听（识别的第二个参数永远是空的，答案不交出去）；说到了先打勾、停一拍再走；不写分数、几段、还差几块、倒计时。
(function (root) {
  'use strict';
  const BEAT = 1300, AWAY = 6e5, IDLE = 25000, DEMO = 10000;   // 停一拍；离开多久算先到这儿；多久没点话筒小怪兽先来一遍；演完再等多久给三句
  const doc = () => root.document, tx = (k, v) => (root.EchoI18n ? root.EchoI18n.t('leg.t.' + k, v) : k), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TT = () => root.TeachTrial, ET = () => root.EchoTeach || {}, pad = n => String(n).padStart(2, '0'), dayOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const T = { hear: null, fast: false, rng: null, day: '', now: null, game: null, away: 0, mute: false, idle: 0, noise: null };   // mute：这一趟用打字（话筒没开、或者他自己选的）——试炼、三道盾、三声呼唤都照它来，点「改成说话」就取消。测试：hear 接下来「听到」什么（数组或函数；给 { err } / { alts } 也行）；fast 不等拍子；day 今天是哪天

  // ---------- 画（自己画的小图，不下载） ----------
  const COL = { red: '#e2574a', blue: '#3f86d8', yellow: '#f5bd35', green: '#58a955', white: '#fffdf7', brown: '#9a6a45', black: '#3b3431' }, INK = '#6b4632';
  const svg = (s, w) => '<svg viewBox="0 0 ' + (w || 64) + ' 64" aria-hidden="true">' + s + '</svg>', ST = ' stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"', C = c => COL[String(c || '').replace(/^colour\./, '')] || '#c9a27b';
  const ICON = {
    spk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.600L13 19V5L7.6 9.500z" fill="currentColor"/><path d="M15.8 9a4.2 4.2 0 0 1 0 6M18.3 6.500a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.500a6.5 6.5 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor"/></svg>',
    tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.7 4.800L19.5 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const PIC = {
    // 嘴巴加问号：现在轮到你问它
    ask: k => svg('<path d="M6 34c7-13 15-15 21-9 6-6 14-4 21 9-5 13-13 19-21 19S11 47 6 34z" fill="#e88274"' + ST + '/><path d="M13 34c9-3 19-3 28 0-4 7-9 10-14 10s-10-3-14-10z" fill="#7c2f2a"/><path d="M17 33.500h20v3.500H17z" fill="#fffdf7"/>' + (k === 'money' ? '<circle cx="66" cy="38" r="15" fill="#f5c542"' + ST + '/><circle cx="66" cy="38" r="9" fill="none" stroke="#b98316" stroke-width="2.4"/>' : '') + '<path d="M' + (k === 'money' ? '60 11c0-8 14-8 14 0 0 6-7 5-7 11' : '58 22c0-11 18-11 18 0 0 8-9 7-9 15') + '" fill="none" stroke="#b9583c" stroke-width="5" stroke-linecap="round"/>' + (k === 'money' ? '' : '<circle cx="67" cy="47" r="3.6" fill="#b9583c"/>'), 88),
    bag: c => svg('<path d="M22 22c0-13 20-13 20 0" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><path d="M12 21h40l4 32c0 4-3 6-6 6H14c-3 0-6-2-6-6z" fill="' + C(c) + '"' + ST + '/><path d="M12 30h40" stroke="#ffffff66" stroke-width="3"/>'),
    bubble: (c, big) => svg('<circle cx="32" cy="32" r="' + (big ? 29 : 23) + '" fill="' + C(c) + '" fill-opacity=".42" stroke="' + C(c) + '" stroke-width="3"/><path d="M18 27c2-7 7-11 13-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="45" cy="42" r="2.6" fill="#fff"/>'),
    cup: c => svg('<path d="M46 26h6c8 0 8 16-2 17h-6" fill="none" stroke="' + INK + '" stroke-width="3.4"/><path d="M12 20h36l-4 32c-1 4-3 6-6 6H22c-3 0-5-2-6-6z" fill="#fffdf7"' + ST + '/><path d="M14 27h32l-1 9H15z" fill="' + c + '"/>'),
    glass: c => svg('<path d="M15 10h34l-5 46c0 2-2 3-4 3H24c-2 0-4-1-4-3z" fill="#eefaff"' + ST + '/><path d="M17.5 24h29l-3 31H20.500z" fill="' + c + '"/><path d="M24 30l1.5 19" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
    bread: () => svg('<path d="M8 29c0-11 48-11 48 0 0 5-3 7-5 7v15c0 3-2 5-5 5H18c-3 0-5-2-5-5V36c-2 0-5-2-5-7z" fill="#e3a65c"' + ST + '/><path d="M23 30l5 5M34 28l5 5" stroke="#a56a2c" stroke-width="3" stroke-linecap="round"/>'),
    fish: () => svg('<path d="M44 32l14-12v24z" fill="#5fa8d8"' + ST + '/><path d="M6 32c8-16 30-18 42 0-12 18-34 16-42 0z" fill="#7cc0e8"' + ST + '/><circle cx="18" cy="29" r="3" fill="' + INK + '"/><path d="M29 24c4 5 4 11 0 16" fill="none"' + ST + '/>'),
    apple: () => svg('<path d="M32 20c-8-7-23-3-23 13 0 14 10 25 17 25 3 0 4-1 6-1s3 1 6 1c7 0 17-11 17-25 0-16-15-20-23-13z" fill="#e2574a"' + ST + '/><path d="M32 20c0-6 1-9 4-13" fill="none"' + ST + '/><path d="M36 13c5-6 12-5 14-3-2 5-9 7-14 3z" fill="#58a955"' + ST + '/>'),
    book: c => svg('<path d="M10 14c0-4 3-6 7-6h37v40H17c-4 0-7 2-7 6z" fill="' + C(c) + '"' + ST + '/><path d="M54 48v9H17c-9 0-9-9 0-9z" fill="#fffdf7"' + ST + '/><path d="M24 19h20" stroke="#ffffffaa" stroke-width="3.4" stroke-linecap="round"/>'),
    stone: v => '<svg viewBox="0 0 30 26" aria-hidden="true"><path d="M4 18C2 9 9 3 16 3s12 6 11 14c-1 6-7 7-12 7S6 24 4 18z" fill="#cbb9a6" stroke="#9b8570" stroke-width="1.8"/>' + (v ? '<path d="M4 18C2 9 9 3 16 3s12 6 11 14c-1 6-7 7-12 7S6 24 4 18z" fill="#ffb93e" stroke="#c4771a" stroke-width="1.8"' + (v < 1 ? ' style="clip-path:inset(0 50% 0 0)"' : '') + '/><path d="M8.5 12c1-3 3-4.5 6-5" fill="none" stroke="#fff3cf" stroke-width="2.2" stroke-linecap="round"/>' : '') + '</svg>',
  };
  const THING = { 'drink.tea': () => PIC.cup('#b9743a'), 'drink.juice': () => PIC.glass('#f6a13a'), 'drink.water': () => PIC.glass('#a9dcf3'), 'food.bread': PIC.bread, 'food.fish': PIC.fish, 'food.apple': PIC.apple };
  // 六面国旗（表情里的旗子有的设备上只显示两个字母）
  const box3 = (a, b, c, v) => (v ? '<path fill="' + a + '" d="M0 0h20v40H0z"/><path fill="' + b + '" d="M20 0h20v40H20z"/><path fill="' + c + '" d="M40 0h20v40H40z"/>' : '');
  const star = (x, y, r) => '<path fill="#ffde00" d="M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .4 : r; return (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); }).join('L') + 'z"/>';
  const FLAG = { brazil: '<path fill="#1f9a4b" d="M0 0h60v40H0z"/><path fill="#ffdf2b" d="M30 5l24 15-24 15L6 20z"/><circle cx="30" cy="20" r="8.5" fill="#2a4e9d"/><path d="M22 18c6-1 12 1 16 5" fill="none" stroke="#fff" stroke-width="1.6"/>', italy: box3('#1c9150', '#fff', '#d0343b', 1), france: box3('#24489c', '#fff', '#e0393e', 1), peru: box3('#d62b33', '#fff', '#d62b33', 1), japan: '<path fill="#fff" d="M0 0h60v40H0z"/><circle cx="30" cy="20" r="12" fill="#c8203a"/>', china: '<path fill="#de2a1f" d="M0 0h60v40H0z"/>' + star(11, 11, 7) + star(22, 5, 2.4) + star(26, 9.5, 2.4) + star(26, 15.5, 2.4) + star(22, 20, 2.4) };
  const flag = c => '<svg class="lt-flag" viewBox="0 0 60 40" aria-hidden="true">' + (FLAG[String(c).replace(/^country\./, '')] || '') + '</svg>', man = (n, cls) => '<img class="' + (cls || '') + '" src="assets/people2d/' + n + '.webp" alt="" draggable="false">';

  const CSS = '#leg-trial{position:absolute;inset:0;z-index:58;display:flex;align-items:flex-end;justify-content:center;padding:calc(8px + env(safe-area-inset-top,0px)) calc(8px + env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) calc(8px + env(safe-area-inset-left,0px));box-sizing:border-box;pointer-events:none;color:#4a2c1c;font-family:inherit}'
    + '#leg-trial *{box-sizing:border-box}#leg-trial .lt-box{pointer-events:auto;position:relative;display:flex;flex-direction:column;width:min(580px,100%);max-height:100%;overflow:hidden;background:#fff8ea;border:3px solid #b9583c;border-radius:24px;box-shadow:0 5px 0 #8d3f2a,0 12px 26px rgba(60,20,8,.28);padding:10px 14px 8px;text-align:center}'
    + '#leg-trial .lt-sc{flex:0 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}#leg-trial .lt-ft{flex:none}'   // 上面那一截放不下就自己滚；写字、话筒那一排钉在最下面，横着拿也看得见
    + '#leg-trial button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}#leg-trial button:focus-visible{outline:3px solid #2f7fd0;outline-offset:2px}#leg-trial [hidden]{display:none!important}'
    + '#leg-trial .lt-top{display:flex;align-items:center;gap:4px;margin:0 0 6px;min-height:26px}#leg-trial .lt-top .lt-stones{flex:1;margin:0}#leg-trial .lt-top .lt-l{flex:none;margin:-9px -4px -9px 0;white-space:nowrap;text-decoration:none}#leg-trial .lt-stones{display:flex;justify-content:center;gap:3px;margin:0 0 6px;min-height:22px}#leg-trial .lt-stones svg{width:clamp(18px,6.2vw,25px);height:22px}#leg-trial .lt-stones .new{animation:lt-pop .7s}'
    + '#leg-trial .lt-main{display:flex;flex-direction:column;gap:6px;min-width:0}#leg-trial .lt-pic{position:relative;display:flex;justify-content:center;align-items:flex-end;gap:10px;height:clamp(96px,24vh,196px);border-radius:16px;overflow:hidden;background:#f6e6cd center 68%/cover}#leg-trial .lt-pic.flat{height:clamp(66px,11vh,96px);align-items:center;background:none}#leg-trial .lt-pic svg{height:86%;width:auto;max-width:26%}#leg-trial .lt-pic.flat svg{height:100%;max-width:24%}#leg-trial .lt-pic .many{max-width:15%;height:62%;align-self:center}#leg-trial .lt-pic>img{height:96%;filter:drop-shadow(0 3px 3px rgba(60,20,8,.3))}#leg-trial .lt-pic .gone{opacity:.28;filter:grayscale(1)}#leg-trial .lt-pic .who{filter:brightness(0);opacity:.35}#leg-trial .lt-pic .pop{animation:lt-pop .5s}'
    + '#leg-trial .lt-side{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}#leg-trial .lt-line{display:flex;align-items:center;gap:10px;text-align:left}#leg-trial .lt-face{flex:none;width:58px;height:58px;border-radius:50%;background:#ffe3bd;border:2.500px solid #b9583c;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:30px}#leg-trial .lt-face img{width:118%;height:118%;object-fit:contain}#leg-trial .lt-face.on{animation:lt-talk .5s infinite alternate}'
    + '#leg-trial .lt-w1{flex:1;min-width:0}#leg-trial .lt-t{font-size:20px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;text-wrap:pretty}#leg-trial .lt-m{font-size:14px;font-weight:600;color:#7a5a44;line-height:1.35}#leg-trial .lt-see{display:flex;gap:6px;flex-wrap:wrap}'
    + '#leg-trial .lt-chip{border:2px solid #e3c49f;background:#fffdf7;border-radius:99px;min-height:44px;padding:4px 14px;font-size:14px;font-weight:700;color:#8d3f2a}#leg-trial .lt-rd{flex:none;width:46px;height:46px;border-radius:50%;border:2.500px solid #b9583c;background:#ffe9cd;padding:9px;color:#8d3f2a}'
    + '#leg-trial .lt-note{font-size:15px;font-weight:700;min-height:21px;line-height:1.35;color:#7a5238;text-wrap:balance}#leg-trial .lt-read{display:flex;flex-direction:column;gap:5px}#leg-trial .lt-read button{display:flex;align-items:center;gap:9px;width:100%;min-height:44px;border:2px solid #e3c49f;border-radius:14px;background:#fffdf7;padding:5px 12px;font-size:17px;font-weight:700;text-align:left}#leg-trial .lt-read svg{flex:none;width:22px;color:#b9583c}'
    + '#leg-trial .lt-act{display:flex;align-items:center;justify-content:space-between;gap:8px}#leg-trial .lt-act>*{flex:1 1 0}#leg-trial .lt-mc{flex:none;display:flex;flex-direction:column;align-items:center;gap:5px;max-width:52%}#leg-trial .lt-mc small{font-size:13px;font-weight:700;color:#7a5238;line-height:1.2}#leg-trial .lt-dots{display:flex;justify-content:center;gap:8px;margin:1px 0}#leg-trial .lt-dots i{width:13px;height:13px;border-radius:50%;border:2px solid #d9a986;background:#fffdf7}#leg-trial .lt-dots i.on{background:#4c9a4a;border-color:#4c9a4a}#leg-trial .lt-mic{flex:none;width:72px;height:72px;border-radius:50%;border:0;background:#b9583c;color:#fff8ea;padding:18px;box-shadow:0 4px 0 #8d3f2a}#leg-trial .lt-mic.on{background:#e2574a;animation:lt-p 1s infinite}#leg-trial .lt-mic.ok{background:#4c9a4a;box-shadow:0 4px 0 #35752f}#leg-trial .lt-mic[disabled]:not(.ok){opacity:.45}#leg-trial .lt-l{border:0;background:none;min-height:44px;padding:6px 4px;font-size:14px;font-weight:700;color:#8d3f2a;text-decoration:underline;text-underline-offset:3px}'
    + '#leg-trial .lt-heard{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-size:14px;font-weight:600;color:#6d5140;min-height:20px;overflow-wrap:anywhere}#leg-trial .lt-heard .lt-l{min-height:44px;padding:2px 10px;margin:-8px 0 0}#leg-trial form{display:flex;gap:8px}#leg-trial input{flex:1;min-width:0;min-height:46px;border:2.500px solid #d9b48c;border-radius:14px;background:#fff;padding:6px 12px;font:inherit;font-size:17px;color:#4a2c1c}'
    + '#leg-trial .lt-b{display:block;width:100%;min-height:50px;border:0;border-radius:16px;background:#b9583c;color:#fff8ea;font-size:17px;font-weight:800;box-shadow:0 4px 0 #8d3f2a;padding:8px 14px}#leg-trial .lt-b.two{background:#fffdf7;color:#8d3f2a;border:2.500px solid #d9a986;box-shadow:none}#leg-trial .lt-btns{display:flex;flex-direction:column;gap:9px;margin-top:8px}#leg-trial .lt-h{font-size:20px;font-weight:800;line-height:1.35;text-wrap:balance;margin:6px 0 4px}#leg-trial .lt-p{font-size:15.500px;font-weight:600;line-height:1.5;color:#6d4a35;text-wrap:pretty;margin:4px 0}#leg-trial .lt-tag{display:inline-block;background:#ffe3bd;border-radius:99px;padding:3px 12px;font-size:13.500px;font-weight:800;color:#8d3f2a}'
    + '#leg-trial .lt-big{width:96px;height:96px;margin:2px auto 4px;object-fit:contain;display:block}#leg-trial .lt-big.win{width:clamp(130px,24vh,210px);height:clamp(130px,24vh,210px);filter:drop-shadow(0 5px 7px rgba(60,20,8,.28));animation:lt-hop .6s 6 alternate}#leg-trial .lt-best{border:2px solid #e3c49f;border-radius:14px;background:#fffdf7;padding:8px 12px;margin:8px 0 2px}#leg-trial .lt-best small{display:block;font-size:13px;font-weight:700;color:#7a5a44}#leg-trial .lt-best b{font-size:18px;overflow-wrap:anywhere}#leg-trial .lt-care{display:flex;align-items:center;gap:10px}#leg-trial .lt-care .lt-h{flex:1;text-align:left}#leg-trial .lt-opt{display:flex;align-items:center;gap:10px;text-align:left}#leg-trial .lt-opt.on{border-color:#4c9a4a;background:#eff9ea}#leg-trial .lt-opt i{flex:none;width:22px;height:22px;border-radius:50%;border:2.500px solid #b89a7f;color:transparent}#leg-trial .lt-opt.on i{background:#4c9a4a;border-color:#4c9a4a;color:#fff}'
    + '#leg-trial .lt-card{display:flex;align-items:center;gap:14px;width:100%;border:3px solid #e2a54a;border-radius:18px;background:#fff;padding:8px 14px;text-align:left}#leg-trial .lt-card>img{height:clamp(96px,20vh,150px)}#leg-trial .lt-card b{display:block;font-size:23px}#leg-trial .lt-card .r{display:flex;align-items:center;gap:8px;font-size:18px;font-weight:700;margin-top:5px}#leg-trial .lt-flag{width:48px;height:32px;border-radius:5px;box-shadow:0 0 0 1.500px #0002}#leg-trial .lt-card .sib img{height:46px}#leg-trial .lt-card .sib img[src*=sisP]{height:62px}'
    + '#leg-trial .lt-mini{position:absolute;right:10px;top:-34px;pointer-events:auto;display:flex;align-items:center;gap:6px;border:2.500px solid #e2a54a;border-radius:14px;background:#fff;min-height:44px;padding:3px 9px;font-weight:800;font-size:14px}#leg-trial .lt-mini img{height:34px}#leg-trial .lt-mini .lt-flag{width:27px;height:18px;border-radius:3px}#leg-trial .lt-wrap{position:relative;display:flex;justify-content:center;width:min(580px,100%);max-height:100%}#leg-trial .lt-pal{position:absolute;left:10px;bottom:-4px;height:74px;animation:lt-hop .55s 4 alternate}'
    + '@keyframes lt-p{50%{box-shadow:0 0 0 9px rgba(226,87,74,.22)}}@keyframes lt-pop{0%{transform:scale(.3)}60%{transform:scale(1.25)}}@keyframes lt-talk{to{transform:translateY(-3px) scale(1.04)}}@keyframes lt-hop{to{transform:translateY(-14px)}}@media (prefers-reduced-motion:reduce){#leg-trial *{animation:none!important}}'
    + '@media (max-height:500px){#leg-trial{justify-content:flex-end}#leg-trial .lt-wrap{width:min(600px,72%)}#leg-trial .lt-box{padding:6px 12px 5px}#leg-trial .lt-main.pic{flex-direction:row;align-items:stretch}#leg-trial .lt-main.pic .lt-pic{flex:0 0 38%;height:min(44vh,176px)}#leg-trial .lt-main.pic .lt-pic svg{max-width:31%;height:60%}#leg-trial .lt-main.pic .lt-pic .many{max-width:21%;height:40%}#leg-trial .lt-main.pic .lt-pic.trio>img{height:62%}#leg-trial .lt-face{width:44px;height:44px}#leg-trial .lt-t{font-size:17px}#leg-trial .lt-mic{width:58px;height:58px;padding:14px}#leg-trial .lt-h{font-size:17px;margin:2px 0}#leg-trial .lt-p{font-size:14px;margin:2px 0}#leg-trial .lt-big{width:58px;height:58px}#leg-trial .lt-btns{flex-direction:row;margin-top:5px;gap:8px}#leg-trial .lt-read button{font-size:15px;min-height:44px;padding:3px 10px}#leg-trial .lt-stones,#leg-trial .lt-top{margin-bottom:3px}#leg-trial .lt-main.rd{display:block}#leg-trial .lt-main.rd .lt-pic.flat,#leg-trial .lt-main.rd .lt-pic.only{display:none}#leg-trial .lt-main.rd .lt-read{display:grid;grid-template-columns:1fr 1fr;gap:4px}#leg-trial .lt-main.rd .lt-read button{font-size:14px;line-height:1.2;padding:3px 8px;gap:6px}#leg-trial .lt-main.rd .lt-read svg{width:17px}#leg-trial .lt-main.rd.pic{display:grid;grid-template-columns:36% 1fr;gap:4px 8px;align-items:center}#leg-trial .lt-main.rd.pic .lt-side{display:contents}#leg-trial .lt-main.rd.pic .lt-more{grid-column:1/3}#leg-trial .lt-main.rd.pic .lt-pic:not(.flat):not(.only){height:min(26vh,96px)}#leg-trial .lt-main.rd.pic .lt-pic.flat+.lt-side .lt-line,#leg-trial .lt-main.rd.pic .lt-pic.only+.lt-side .lt-line{grid-column:1/3}#leg-trial .lt-main.rd .lt-line{margin:0}#leg-trial .lt-box.rd .lt-dots{display:none}#leg-trial .lt-box.rd .lt-heard{margin:0;line-height:1.2}#leg-trial .lt-mc{flex-direction:row}#leg-trial .lt-big.win{width:84px;height:84px;float:left;margin:0 10px 0 0}#leg-trial .lt-best{padding:4px 10px;margin:4px 0}#leg-trial .lt-heard{min-height:0}#leg-trial .lt-note{font-size:14px;min-height:19px}#leg-trial .lt-mini{top:auto;bottom:6px;right:calc(100% + 6px)}}';
  let styled = false;

  const canFix = () => { try { return !!(root.EchoNative && typeof root.EchoNative.openAppSettings === 'function'); } catch (e) { return false; } };
  // ---------- 听（试炼、三道盾、三声呼唤共用） ----------
  // → { alts 听到的几种, err: 'mic' 话筒没开 / 'mute' 手机认不了 / 'wind' 太吵 / 'quiet' 没出声 }。要认的那句永远不给（第二个参数是空的）
  const ears = () => (T.hear ? { kind: 'sr' } : ET().ears ? ET().ears() : { kind: 'self' });
  const noisy = () => { const k = root.EchoTalk, q = T.noise || (k && k.noise ? k.noise() : null); return !!(q && q.noisy); };
  async function listen(E, opt, onText, now) {
    if (T.hear) { const v = typeof T.hear === 'function' ? T.hear(now ? now() : {}) : T.hear.shift(); return v && !Array.isArray(v) && typeof v === 'object' ? Object.assign({ alts: [] }, v) : { alts: [].concat(v || []).filter(Boolean) }; }
    const ear = ears(); if (ear.kind !== 'sr' || !E.recognize) return { alts: [], err: 'mic' };
    const r = (await E.recognize(onText, null, Object.assign({ noCloud: !ear.cloud }, opt.tap ? { keep: true } : { patient: true }))) || {}; if (ET().touch) ET().touch();
    const f = [r.why, r.err, r.fail].join(' '), alts = r.alts || []; if (alts.length) return { alts };
    if (/\b(?:denied|blocked|mic|not-allowed|nokey|nodata|mute|net|network|key|engine)\b/.test(f)) return { alts, err: /\b(?:denied|blocked|not-allowed|mic|nokey)\b/.test(f) ? 'mic' : 'mute' };
    return { alts, err: noisy() ? 'wind' : 'quiet' };
  }

  // 一场（或者门口）。C 剧情工具，n 岛上那只，id 哪座岛 → 'pass' | 'more' | 'stop' | 'no' | 'worry' | { lesson }
  function play(C, n, id) {
    const E = C.E, S = E.S, tr = TT(), et = ET(), d = doc(), host = d.getElementById('world') || d.body, mon = n.mon, LG = root.EchoLegend, bank = (LG && LG.T && LG.T.bank && LG.T.bank(E.course || 'en')) || tr.bank(E.course || 'en');
    if (!bank || !bank.mon || !bank.mon[mon] || !bank.mon[mon].q) return Promise.resolve('no');
    if (!styled) { styled = true; const s = d.createElement('style'); s.textContent = CSS; d.head.appendChild(s); }
    const old = d.getElementById('leg-trial'); if (old) old.remove();
    const R = tr.rec(S, mon), B = bank.mon[mon], day = T.day || dayOf(new Date()), own = {}, o0 = et.own || {}, ck = o0.COUNTRY && et.course && et.course.own ? ((et.course.own('country') || {})[o0.COUNTRY] || {}).t : '';
    if (o0.name) own.NAME = o0.name; if (ck) own.COUNTRY = ck;
    const who = root.EchoWho.band() || 'kid', opt = S.trial.opt, first = R.n === 0, lang = bank.lang || E.course || 'en';
    const wrap = d.createElement('div'); wrap.id = 'leg-trial'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', tx('t')); wrap.innerHTML = '<div class="lt-wrap"><div class="lt-box"></div></div>'; host.appendChild(wrap);
    const el = wrap.querySelector('.lt-box'), $ = q => wrap.querySelector(q);
    const mine = [];   // 这一场他自己说得完整的句子：只在这一场里用（收场时给他看一句），不存
    let G = null, dead = false, res = null, tok = 0, listening = false, timer = 0, t0 = 0, hid = 0, lastRow = '', heard = '', typing = false, wasQ = '', shown = null, charged = false, offered = false;
    const done = new Promise(r => { res = r; }), wait = ms => new Promise(r => setTimeout(r, T.fast ? 0 : ms)), modes = () => (et.mode ? et.mode() : {}), mean = m => (LG && LG.T && LG.T.mean ? LG.T.mean(m) : '') || tr.mean(m, et.meanLang) || '';
    const over = v => { if (dead) return; dead = true; tok++; clearTimeout(timer); if (API.open === close) API.open = null; if (cam) { cam(); cam = null; } if (et.hush) et.hush(); if (listening && E.stopListening) E.stopListening(); wrap.remove(); d.removeEventListener('visibilitychange', onHide); T.now = T.game = null; res(v); };
    const alive = my => { if (dead) return false; if (!wrap.isConnected || (E.RT && E.RT.scr && E.RT.scr !== 'world')) { halt(); return false; } return my === tok; };   // 从左上角走开了：先到这儿，不再出声
    const close = () => { if (dead) return; if (pend) { const p = pend; pend = null; p(); } if (G && !G.state().done) halt(); else over('stop'); };   // 走开了（左上角、换图）：把石头存好，这一条收掉
    d.querySelectorAll('#toasts .toast').forEach(t => t.remove());   // 进地图弹的「现在要做」会盖住框
    let pend = null, cam = null; API.open = close; if (LG && LG.beside) cam = LG.beside(C, n);   // 镜头挪到旁边：你和它面对面站着，两个都看得见
    const face = '<div class="lt-face"><img src="assets/mon2d/' + esc(mon) + '.webp" alt="" onerror="this.remove()"></div>', big = '<img class="lt-big" src="assets/mon2d/' + esc(mon) + '.webp" alt="" onerror="this.remove()">';
    const stones = row => { const k = JSON.stringify(row), was = lastRow ? JSON.parse(lastRow) : row; lastRow = k; return '<div class="lt-stones" role="img" aria-label="' + esc(tx('stones')) + '">' + row.map((v, i) => '<span class="' + (v && v !== was[i] ? 'new' : '') + '">' + PIC.stone(v) + '</span>').join('') + '</div>'; };
    const btn = (k, t, c) => '<button type="button" class="' + (c || 'lt-b') + '" data-t="' + k + '">' + t + '</button>';
    // 念：没有录音就用手机自己的声音。念不出来也往下走，字会写出来
    async function say(t, o) { if (!t || dead) return; o = o || {}; const f = $('.lt-face'); if (f && !o.me) f.classList.add('on'); try { if (et.say) await Promise.race([et.say({ t, g: o.g || B.voice || 'm' }, { g: o.g || B.voice || 'm', slow: !!o.slow, rate: o.slow ? .75 : 1 }), new Promise(r => setTimeout(r, T.fast ? 0 : 1800 + t.length * 110))]); } catch (e) { /* 忽略 */ } if (f) f.classList.remove('on'); }
    const page = (html, foot) => { clearTimeout(timer); typing = false; const c = html.lastIndexOf('<div class="lt-btns">'); el.innerHTML = foot == null && c >= 0 && !/lt-read/.test(html) ? '<div class="lt-sc">' + html.slice(0, c) + '</div><div class="lt-ft">' + html.slice(c) + '</div>' : '<div class="lt-sc">' + html + '</div>' + (foot ? '<div class="lt-ft">' + foot + '</div>' : ''); };
    const store = () => { if (E.save) E.save(); };

    // ---------- 门口 ----------
    function door() {
      const my = ++tok; const rs = tr.resumeOf(S, mon, day); if (!tr.room(S, mon, day) && !(rs && rs.counted)) { page(big + '<div class="lt-h">' + esc(tx('enough')) + '</div><div class="lt-btns">' + btn('no', esc(tx('okay'))) + '</div>'); return; }
      const ear = ears(), deafLion = ear.kind !== 'sr';
      page(big + (first ? '<div><span class="lt-tag">' + esc(tx('first')) + '</span></div>' : '') + '<div class="lt-h">' + esc(tx(deafLion ? 'cant' : rs ? 'back' : 'door')) + '</div>' + (deafLion ? '<p class="lt-p">' + esc(tx('cant.p')) + '</p>' : '')
        + '<div class="lt-btns">' + (deafLion ? btn('type', esc(tx('typeit'))) + (canFix() ? btn('fix', esc(tx('fix')), 'lt-b two') : '') : btn('try', esc(tx('try'))) + btn('opt', esc(tx('opt')), 'lt-b two')) + btn('no', esc(tx('no')), 'lt-b two') + '</div>');
      return my;
    }
    function options() { tok++; const b = (k, on, t) => '<button type="button" class="lt-b two lt-opt' + (on ? ' on' : '') + '" data-t="' + k + '" role="radio" aria-checked="' + !!on + '"><i>' + ICON.tick + '</i><span>' + esc(t) + '</span></button>'; page('<div class="lt-h">' + esc(tx('opt')) + '</div><div class="lt-btns" role="radiogroup">' + b('auto', !opt.tap, tx('opt.auto')) + b('tap', opt.tap, tx('opt.tap')) + '</div><div class="lt-btns">' + btn('door', esc(tx('okay'))) + '</div>'); }
    function begin(typeIt) {
      const r = tr.resumeOf(S, mon, day);
      if (!r && R.resume) { R.seen = [R.resume.seen || []].concat(R.seen).slice(0, 2); R.resume = null; }   // 隔了一天多：那半场不接了，问过的题照样算问过
      // 18 岁以上不问「你几岁」（剧情里也不问）：当它最近问过；13–17 岁照旧，孩子照卡上的说
      const last = who === 'adult' ? [['q.age'].concat(R.seen[0] || []), R.seen[1] || []] : R.seen;
      const rng = T.rng || Math.random; G = tr.start({ bank, mon, rng, day, who, last, resume: r, own }); T.game = G; T.now = G.now; charged = !!(r && r.counted); t0 = Date.now(); mute = !!typeIt || !!modes().mute || T.mute; if (typeIt) T.mute = true; show();
    }
    let mute = false;   // 这一场用打字（门口就听不见、或者他自己选的）

    // ---------- 一步一步 ----------
    async function show(why) {
      const my = ++tok; if (dead) return; if (!wrap.isConnected) { over('stop'); return; }
      const s = G.now(); keep(s); wrap.dataset.part = s.part; wrap.dataset.kind = s.kind; mini(s);
      if (s.kind === 'end') return finish(); if (s.kind === 'card') return card(s, my); if (s.kind === 'rest') return rest(s, my);
      const l = s.line, qk = s.q.id + s.part + s.i, open = s.mode === 're' || s.mode === 'half' || s.mode === 'told' || !!modes().deaf || opt.txt, ask = s.asks; if (qk !== wasQ) { wasQ = qk; shown = null; }
      shown = { l, open, mean: s.mode === 're' || s.mode === 'told', read: s.part === 'near' || (ask && s.part !== 'fav' && s.q.part === 'ask') ? s.q.read.slice(0, 3) : null, ask };
      const pic = picture(s);
      page('<div class="lt-top">' + stones(s.stones) + (s.part === 'near' ? '' : btn('skip', esc(tx('skip')) + ' ›', 'lt-l')) + '</div><div class="lt-main' + (pic ? ' pic' : '') + '">' + pic + '<div class="lt-side"><div class="lt-line">' + face + '<div class="lt-w1"></div><button type="button" class="lt-rd" data-t="spk" aria-label="' + esc(tx('again')) + '">' + ICON.spk + '</button></div><div class="lt-more"></div></div></div>' + (s.part === 'look' ? '<div class="lt-dots" aria-hidden="true">' + G.state().s.look.map(v => '<i class="' + (v ? 'on' : '') + '"></i>').join('') + '</div>' : '') + '<div class="lt-heard"></div>',
        '<div class="lt-note" aria-live="polite"></div><div class="lt-form"></div><div class="lt-act">' + btn('typ', esc(tx('type')), 'lt-l') + '<span class="lt-mc"><button type="button" class="lt-mic" data-t="mic" aria-label="' + esc(tx('mic')) + '" disabled>' + ICON.mic + '</button>' + ((opt.talked | 0) < 3 && !mute ? '<small>' + esc(tx('mic')) + '</small>' : '') + '</span>' + btn('help', esc(tx('help')), 'lt-l') + '</div>');   // 头三次：话筒下面写一句「点一下，回答它」
      words(); reads(); heardBar(); note(why === 'dump' ? tx('dump') : why === 'same' ? tx('same') : why === 'unsure' ? tx('unsure') : s.part === 'look' ? tx('see3') : ask ? tx(s.scene === 'boy' ? 'askhim' : s.part === 'fav' ? 'asknow' : 'askit') : '');
      if (mute) form(true);
      await wait(260); if (!alive(my)) return; await say(l && l.t, { slow: s.mode === 're' }); if (!alive(my)) return;
      const m = $('.lt-mic'); if (m) m.disabled = false; if (ask && first && !opt.asked) { opt.asked = 1; await demo(my, s.q.read[0]); if (!alive(my)) return; }
      idle(my);
    }
    // 多久没动静：小怪兽先来一遍，再过一会儿给三句能念的。不催，不算一次
    function idle(my) { clearTimeout(timer); const a = T.idle || IDLE; if (T.fast && !T.idle) return; timer = setTimeout(() => { if (alive(my) && !listening && !typing) quiet(my, 'quiet'); }, a); }
    const words = () => { const b = $('.lt-w1'), l = shown && shown.l; if (!b) return; let m = l ? mean(l.m) : ''; if (l && m.trim() === l.t.trim()) m = '';   // 意思和原话一个字不差（界面就是这门语言）：不写第二遍
      b.innerHTML = (l && shown.open ? '<div class="lt-t" lang="' + esc(lang) + '">' + esc(l.t) + '</div>' : '') + (shown.open && shown.mean && m ? '<div class="lt-m">' + esc(m) + '</div>' : '') + (l && (!shown.open || (!shown.mean && m)) ? '<div class="lt-see">' + (shown.open ? btn('mean', esc(tx('mean')), 'lt-chip') : btn('see', esc(tx('see')), 'lt-chip')) + '</div>' : ''); };
    const reads = () => { const b = $('.lt-more'), a = $('.lt-main'); if (a) a.classList.toggle('rd', !!(shown && shown.read)); el.classList.toggle('rd', !!(a && shown && shown.read)); if (b) b.innerHTML = shown && shown.read ? '<div class="lt-read">' + shown.read.map((t, i) => '<button type="button" data-rd="' + i + '" lang="' + esc(lang) + '">' + ICON.spk + '<span>' + esc(t) + '</span></button>').join('') + '</div>' : ''; };
    const note = t => { const b = $('.lt-note'); if (b) b.textContent = t || ''; };
    const heardBar = () => { const b = $('.lt-heard'); if (b) b.innerHTML = heard ? '<span>' + esc(tx('heard')) + '<b lang="' + esc(lang) + '">' + esc(heard) + '</b></span>' + (G.canRedo() ? btn('redo', esc(tx('notme')), 'lt-l') : '') : ''; };
    function form(on) { typing = on; const f = $('.lt-form'); if (!f) return; f.innerHTML = on ? '<form><input type="text" maxlength="160" autocomplete="off" autocapitalize="sentences" spellcheck="false" lang="' + esc(lang) + '" aria-label="' + esc(tx('type')) + '" placeholder="' + esc(tx('type.ph')) + '"><button type="submit" class="lt-chip">' + esc(tx('send')) + '</button></form>' : ''; const i = f.querySelector('input'); if (i && !mute) i.focus(); const m = $('.lt-mic'), t = $('[data-t=typ]'); if (m) m.parentNode.hidden = on; if (t) t.textContent = tx(on ? 'speak' : 'type'); if (t && mute && ears().kind !== 'sr') t.style.visibility = 'hidden'; }
    // 走到哪存到哪：半路关掉 App、接了个电话回来，还是这一问。门口打招呼、角色卡那一页没什么可存
    const keep = s => { if (s.kind === 'end') return; const v = G.save(); if (!v) return; R.resume = v; if (G.counted() && !charged) { charged = true; tr.charge(S, mon, day); } store(); };
    // 说的是画里的什么：人、店里的东西、几本书、三位阿姨
    function picture(s) {
      const q = s.q, src = q.src || q, p = q.pic, bg = b => ' style="background-image:url(assets/teach/plates/' + b + '.webp)"', g = c => (s.said === c && q.src && q.src.gone ? 'gone' : ''), tag = (h, c, i) => h.replace('<svg ', '<svg class="' + c + '" ' + (i ? 'style="animation-delay:' + i * 60 + 'ms" ' : ''));
      if (s.kind === 'pic' && p) return '<div class="lt-pic' + (s.part === 'wrong' ? ' only' : '') + '"' + bg(p.bg) + '>' + man(p.who) + '</div>';
      if (s.part === 'fav') {
        if (src.trio) return '<div class="lt-pic trio"' + bg('village-day-p') + '>' + [['momR', 'red'], ['rangerF', 'green'], ['momC', 'blue']].map(([w, c]) => man(w, s.said === 'colour.' + c ? 'gone' : '')).join('') + '</div>';
        if (s.scene === 'boy') return '<div class="lt-pic"' + bg('village-day-p') + '>' + man(src.who || 'kid') + PIC.ask() + (/family/.test(src.hint || '') ? man('momC', 'who') : '') + '</div>';
        if (s.scene === 'books') return '<div class="lt-pic flat">' + Array.from({ length: s.n || 0 }, (_, i) => tag(PIC.book(s.colour), 'many pop', i)).join('') + '</div>';
        if (src.hint === 'money') return '<div class="lt-pic flat">' + PIC.ask('money') + '</div>';
        const f = s.scene === 'bubble' ? c => PIC.bubble(c) : /^f\.bag/.test(q.id) ? c => PIC.bag(c) : c => (THING[c] || THING['food.' + c] || THING['drink.' + c] || PIC.bread)();
        if (/\.big$/.test(q.id)) return '<div class="lt-pic flat">' + PIC.bubble(s.said, true) + '</div>';
        const one = s.said && !src.gone; return '<div class="lt-pic flat">' + (one ? [s.said] : s.goods || []).map(c => tag(f(c), g(/\./.test(c) ? c : pre(q.id) + c) + ' pop')).join('') + '</div>';
      }
      if (q.id === 'q.pal') return '<div class="lt-pic flat pal"><img src="assets/mon2d/' + esc(pal()) + '.webp" alt="" onerror="this.remove()"></div>';   // 「那是谁？是你的朋友吗？」：画的就是走在前面的那只
      if (s.asks) return '<div class="lt-pic flat">' + PIC.ask() + (q.girl ? man('mia') : '') + '</div>';
      return '';
    }
    const pal = () => { const q = S.mon || {}, t = (q.box || []).find(x => x.uid === (q.team || [])[0]) || {}; return t.sp || 'emberpup'; };
    const pre = i => (/^f\.(bag|bubble)/.test(i) ? 'colour.' : /^f\.drink/.test(i) ? 'drink.' : 'food.');

    // ---------- 角色卡（13 岁以下） ----------
    const cardHTML = c => '<button type="button" class="lt-card" data-t="hearcard" aria-label="' + esc(tx('card.hear')) + '">' + man(c.who) + '<span><b lang="' + esc(lang) + '">' + esc(c.name) + '</b><span class="r">' + flag(c.country) + '<span>' + esc(String(c.age)) + '</span></span>' + (c.kin.length ? '<span class="r sib">' + c.kin.map(k => man(/older-sister/.test(k[1]) ? 'sisP' : /younger-sister/.test(k[1]) ? 'kidF2' : /sister/.test(k[1]) ? 'kidF' : 'kid2').repeat(+k[0].slice(2) || 1)).join('') + '</span>' : '') + '</span></button>';
    async function card(s, my) { page('<div class="lt-h">' + esc(tx('card')) + '</div>' + cardHTML(s.card) + '<p class="lt-p">' + esc(tx('card.p')) + '</p><div class="lt-btns">' + btn('go', esc(tx('okay'))) + '</div>'); await wait(300); if (alive(my)) hearCard(s.card); }
    async function hearCard(c) { const my = tok; for (const t of c.tell || []) { if (!alive(my) || listening) return; await say(t, { me: 1, g: c.he }); await wait(180); } }
    function mini(s) { let b = $('.lt-mini'); const c = s.card && s.kind !== 'card' && s.kind !== 'end' ? s.card : null; if (!c) { if (b) b.remove(); return; } if (b) return; b = d.createElement('button'); b.type = 'button'; b.className = 'lt-mini'; b.dataset.t = 'hearcard'; b.setAttribute('aria-label', tx('card.hear')); b.innerHTML = man(c.who) + '<span>' + esc(c.name) + ' ' + c.age + '</span>' + flag(c.country); $('.lt-wrap').appendChild(b); }

    // ---------- 三处歇一歇：只有这里能先到这儿 ----------
    async function rest(s, my) {
      page(stones(s.stones) + '<div class="lt-line">' + face + '<div class="lt-w1"><div class="lt-t" lang="' + esc(lang) + '">' + esc(s.line.t) + '</div><div class="lt-m">' + esc(mean(s.line.m)) + '</div></div></div><div class="lt-heard"></div><div class="lt-btns">' + btn('go', esc(tx('on'))) + btn('stop', esc(tx('stop')), 'lt-b two') + '</div>'); heardBar(); await wait(200); if (alive(my)) say(s.line.t);
    }

    // ---------- 听 ----------
    async function hear() {
      return listen(E, opt, t => { if (!dead && listening && t) note(t); }, () => G.now());
    }
    async function onMic(b) {
      if (listening) { if (E.stopListening) E.stopListening(); return; } if (b.disabled) return;
      const my = ++tok; clearTimeout(timer); listening = true; if (et.hush) et.hush(); heard = ''; heardBar(); b.classList.add('on'); if (opt.tap) b.innerHTML = ICON.stop; note(tx(opt.tap ? 'listen.tap' : 'listen'));
      let h; try { h = await hear(); } catch (e) { h = { alts: [], err: 'mute' }; } listening = false; if (!alive(my)) return; if (h.alts.length) opt.talked = Math.min(9, (opt.talked | 0) + 1); b.classList.remove('on'); b.innerHTML = ICON.mic;
      if (!h.alts.length) return quiet(my, h.err || 'quiet'); await answer(h.alts, my, b);
    }
    async function answer(alts, my, b) {
      const was = JSON.stringify(G.now().stones), near = G.now().part === 'near'; if (b) b.disabled = true; let r; try { r = await G.hear(alts); } catch (e) { r = { v: 'unsure', stones: G.now().stones }; } if (!alive(my)) return;
      if (r.v === 'worry') return worry(); if (r.v === 'lit' && !r.copied && !r.soft && alts[0] && alts[0].length < 90) mine.push(alts[0].trim()); heard = near ? '' : String(alts[0] || ''); const st = $('.lt-stones'), lit = r.v === 'lit' || r.v === 'short' || near;
      if (lit && r.soft) {   // 他说的是一件难过的事：不打勾、不响、不跳，轻轻地回一句，再等久一点
        form(false); note(tx('soft')); heardBar(); if (st) st.outerHTML = stones(r.stones).replace(/class="new"/g, ''); await wait(700); if (!alive(my)) return; if (r.line) await react(r.line, my); if (alive(my)) { aloud([tx('soft')]); await wait(3200); } if (alive(my)) show(); return;
      }
      if (lit) {
        if (b) { b.classList.add('ok'); b.innerHTML = ICON.tick; } form(false); note(tx(r.copied ? 'noLook' : 'ok')); heardBar(); if (st && JSON.stringify(r.stones) !== was) st.outerHTML = stones(r.stones); if (E.SFX) { if (r.lit > 1 && E.SFX.star) E.SFX.star(r.lit); else E.SFX.ok(3); }
        await wait(r.copied ? BEAT * 2 : BEAT); if (!alive(my)) return; if (r.line) await react(r.line, my); if (alive(my)) show(); return;   // 说到了，停一拍再走
      }
      if (r.v === 'half' || r.v === 'same') { note(''); heardBar(); await wait(300); if (alive(my)) show(); return; }
      heardBar(); if (r.line) { note(''); await wait(500); if (!alive(my)) return; await react(r.line, my); if (alive(my)) show(); return; }
      note(tx(r.why === 'dump' ? 'dump' : r.why === 'same' ? 'same' : 'unsure')); await wait(900); if (alive(my)) show(r.why || 'unsure');
    }
    // 它回一句（说自己的事、说「没关系」）：字和意思都写出来
    async function react(l, my) { shown = { l, open: true, mean: true, read: null }; words(); reads(); const m = $('.lt-mic'); if (m && !m.classList.contains('ok')) m.disabled = true; await say(l.t); if (alive(my)) await wait(700); }
    async function quiet(my, kind) {
      const r = G.silent(kind), b = $('.lt-mic'); if (b) b.disabled = false;
      if (r.show === 'wind') { note(tx('wind')); return; } if (r.show === 'type') { mute = T.mute = true; note(tx('nosound')); form(true); if (kind === 'mic' && canFix()) { const f = $('.lt-form'); if (f) f.insertAdjacentHTML('beforeend', btn('fix', esc(tx('fix')), 'lt-l')); } return; }
      if (!r.show) return; note(tx('quiet'));
      if (r.show === 'demo') { await demo(my, r.t); if (!alive(my)) return; clearTimeout(timer); if (!T.fast || T.idle) timer = setTimeout(() => { if (alive(my) && !listening && !typing && !shown.read) quiet(my, 'quiet'); }, T.idle || DEMO); return; }
      shown.read = r.t; reads(); { const q = $('.lt-read'); if (q && q.scrollIntoView) q.scrollIntoView({ block: 'nearest' }); } note(tx('read'));
    }
    // 小怪兽先来一遍：跳两下，说它自己的那一句。只有声音，没有字
    async function demo(my, line) { const im = d.createElement('img'); im.className = 'lt-pal'; im.alt = ''; im.src = 'assets/mon2d/' + pal() + '.webp'; im.onerror = () => im.remove(); el.appendChild(im); await say(line, { me: 1, g: 'f' }); await wait(500); im.remove(); return alive(my); }

    // ---------- 收场 ----------
    // 石头都亮了，只是自己说的整句还不够：说清楚差什么，当场就能再来两句，不用等下一次
    function whole(r) {
      if (r.counts && !charged) { charged = true; tr.charge(S, mon, day); } offered = true; pend = () => { tr.commit(S, mon, day, r, Date.now() - t0); store(); };
      page(stones(r.row) + '<div class="lt-line">' + face + '<div class="lt-w1"><div class="lt-h">' + esc(tx('whole')) + '</div></div></div><p class="lt-p">' + esc(tx('whole.p')) + '</p><div class="lt-best"><b lang="' + esc(lang) + '">' + esc([].concat(((B.open || []).slice(-1)[0] || {}).read || '')[0] || '') + '</b></div><div class="lt-btns">' + btn('extra', esc(tx('whole.go'))) + btn('later', esc(tx('stop')), 'lt-b two') + '</div>'); wrap.dataset.kind = 'extra';
    }
    function finish() {
      const r = G.end(); if (r.worry) return worry(); if (r.stopped) return halt();
      if (G.canExtra() && !offered) return whole(r); pend = null;
      if (r.counts && !charged) { charged = true; tr.charge(S, mon, day); }
      tr.commit(S, mon, day, r, Date.now() - t0); store(); mini({ kind: 'end' }); tok++; heard = '';
      const L = r.pass ? B.good : r.gentle ? B.gentle : B.later, good = r.can && r.can.length ? r.can[r.can.length - 1] : '', more = tr.room(S, mon, day), W = et.mean, link = r.pass ? [] : r.weak.filter(w => w.fix && W).map(w => ({ id: w.fix, t: W.title(w.fix) || W.can(w.fix) || '' })).filter(x => x.t).slice(0, 2);
      if (r.pass && E.SFX) E.SFX.win(); const top = mine.filter((t, i) => mine.indexOf(t) === i).sort((a, b2) => b2.length - a.length)[0] || '';
      page((r.gentle ? '' : stones(r.row)) + (r.pass ? big.replace('lt-big', 'lt-big win') : '') + '<div class="lt-line">' + (r.pass ? '' : face) + '<div class="lt-w1"><div class="lt-t" lang="' + esc(lang) + '">' + esc(L.t) + '</div><div class="lt-m">' + esc(mean(L.m)) + '</div></div></div><div class="lt-h">' + esc(tx(r.pass ? 'pass' : r.gentle ? 'gentle' : 'more')) + '</div>' + (good ? '<p class="lt-p">' + esc(tx('can.' + good)) + '</p>' : '') + (top && !r.gentle ? '<div class="lt-best"><small>' + esc(tx('best')) + '</small><b lang="' + esc(lang) + '">' + esc(top) + '</b></div>' : '')
        + (r.pass ? '' : '<p class="lt-p">' + esc(tx(more ? 'soon' : 'enough')) + '</p>') + (link.length && !more ? '<p class="lt-p">' + esc(tx('fixes')) + '</p>' : '') + '<div class="lt-btns">' + link.map(x => '<button type="button" class="lt-b two" data-fix="' + esc(x.id) + '">' + esc(x.t) + '</button>').join('') + btn(r.pass ? 'pass' : 'end', esc(tx('okay'))) + '</div>');
      wrap.dataset.kind = 'end'; wrap.dataset.pass = r.pass ? 1 : 0; T.res = r; say(L.t);
    }
    // 先到这儿：石头留着，明天以前回来接着说。前三问还没说完就走开的，这一场不算；回来都从走开的那一问接着说
    function halt() { if (G && !G.state().done) { const v = G.save(); if (v) { R.resume = v; if (G.counted() && !charged) { charged = true; tr.charge(S, mon, day); } } G.stop(); } store(); over('stop'); }
    // 说到难过、危险的事：马上停，不再问，也不说「再练」。只在手机上，不联网
    function worry() { tok++; clearTimeout(timer); if (et.hush) et.hush(); tr.commit(S, mon, day, G.end(), 0); if (charged) { S.trial.day.n = Math.max(0, S.trial.day.n - (R.n > 1 ? 1 : 0)); R.n = Math.max(0, R.n - 1); } store(); heard = ''; mini({ kind: 'end' }); page(big + '<div class="lt-care"><div class="lt-h">' + esc(tx('care')) + '</div>' + btn('carespk', ICON.spk, 'lt-rd') + '</div><p class="lt-p">' + esc(tx('care.1')) + '</p><p class="lt-p">' + esc(tx('care.2')) + '</p><div class="lt-btns">' + btn('care', esc(tx('okay'))) + '</div>'); const s0 = $('[data-t=carespk]'); if (s0) s0.setAttribute('aria-label', tx('again')); wrap.dataset.kind = 'worry'; careSay(); }
    // 切走了：回来还问同一句；离开太久就先到这儿
    function onHide() {
      if (d.hidden) { hid = Date.now(); if (listening && E.stopListening) E.stopListening(); if (et.hush) et.hush(); return; }
      if (!hid || !G || dead) return; const long = Date.now() - hid > (T.away || AWAY); hid = 0; if (/^(end|worry|extra)$/.test(wrap.dataset.kind)) return; if (long) halt(); else if (!typing || !($('.lt-form input') || {}).value) { listening = false; show(); }
    }
    d.addEventListener('visibilitychange', onHide);

    wrap.addEventListener('keydown', ev => ev.stopPropagation()); wrap.addEventListener('keyup', ev => ev.stopPropagation());   // 打字时的 W A S D 不能让人走起来
    wrap.addEventListener('submit', ev => { ev.preventDefault(); ev.stopPropagation(); const i = $('.lt-form input'), t = i && i.value.trim(); if (!t || listening) return; i.value = ''; const my = ++tok; clearTimeout(timer); if (et.hush) et.hush(); answer([t], my, null); });
    wrap.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || dead) return; if (b.type !== 'submit') ev.stopPropagation(); const k = b.dataset.t; if (b.dataset.fix) { over({ lesson: b.dataset.fix }); return; }
      if (b.dataset.rd) { if (listening) return; clearTimeout(timer); say(shown.read[+b.dataset.rd], { me: 1, g: 'f' }); return; }
      if (k === 'try') begin(false); else if (k === 'type') begin(true); else if (k === 'opt') options(); else if (k === 'door') door(); else if (k === 'no') over('no'); else if (k === 'auto' || k === 'tap') { opt.tap = k === 'tap' ? 1 : 0; store(); options(); }
      else if (k === 'fix') { try { root.EchoNative.openAppSettings(); } catch (e) { /* 忽略 */ } } else if (k === 'mic') onMic(b); else if (k === 'spk') { if (!listening && shown && shown.l) say(shown.l.t, { slow: true }); }
      else if (k === 'see') { shown.open = true; opt.txt = 1; words(); } else if (k === 'mean') { shown.mean = true; words(); } else if (k === 'typ') { if (listening) return; if (typing) { mute = T.mute = false; form(false); } else { T.mute = true; form(true); } }
      else if (k === 'skip') { if (!listening) { tok++; heard = ''; if (et.hush) et.hush(); G.skip(); show(); } } else if (k === 'extra') { pend = null; heard = ''; if (G.extra()) show(); else finish(); } else if (k === 'later') { pend = null; finish(); } else if (k === 'carespk') careSay();
      else if (k === 'help') { if (!listening) { clearTimeout(timer); if (et.hush) et.hush(); const my = ++tok; quiet(my, 'quiet'); } }
      else if (k === 'redo') { if (!listening && G.redo()) { heard = ''; lastRow = ''; show(); } } else if (k === 'go') { heard = ''; if (et.hush) et.hush(); G.next(); show(); } else if (k === 'stop') halt(); else if (k === 'hearcard') { if (!listening) { if (et.hush) et.hush(); hearCard(G.card); } }
      else if (k === 'pass') over('pass'); else if (k === 'end') over('more'); else if (k === 'care') over('worry');
    });
    door(); return done;
  }

  // 用界面语言轻轻地念（意思要紧、可能还不识字的时候：求助那一页、难过那一句）。手机没有这门声音就只有字
  const LOC = { zh: ['zh-CN', 'zh'], 'zh-Hant': ['zh-TW', 'zh-HK', 'zh'], en: ['en-US', 'en'], es: ['es-MX', 'es-US', 'es'], pt: ['pt-BR', 'pt'], ja: ['ja-JP', 'ja'], id: ['id-ID', 'in-ID', 'id'] };
  function aloud(list) {
    const a = list.filter(Boolean), sp = root.speechSynthesis; if (T.said) T.said.push(...a); if (!sp || !root.SpeechSynthesisUtterance || !a.length) return false;
    try {
      const U = (root.EchoI18n && root.EchoI18n.lang && root.EchoI18n.lang()) || 'zh', L = LOC[U] || [U], vs = sp.getVoices() || [], low = v => String(v.lang || '').replace('_', '-').toLowerCase(), v = L.map(l => vs.find(x => x.localService !== false && low(x).startsWith(l.toLowerCase()))).find(Boolean);
      if (ET().hush) ET().hush(); sp.cancel(); a.forEach(t => { const u = new root.SpeechSynthesisUtterance(t); u.lang = L[0]; if (v) u.voice = v; u.rate = .85; u.pitch = .95; sp.speak(u); }); return true;
    } catch (e) { return false; }
  }
  const careSay = () => aloud([tx('care'), tx('care.1'), tx('care.2')]);
  // 难过、危险的那几天只记日子（和三道盾、石鼓共用）
  const careLog = (S, mon, day) => { const t = S.trial = S.trial || { v: 1 }; t.worry = (t.worry || []).concat({ d: day || T.day || dayOf(new Date()), mon, seen: 0 }).slice(-20); };

  // 走近它按 A。已经说通了的：不用再试，和它比一比（legend-fight.js）；刚说通的那一次，说完就接着问
  async function lion(C, n, id) {
    const E = C.E, tr = TT(), LG = root.EchoLegend; C.faceEach(n); if (ET().ready) await Promise.resolve(ET().ready()).catch(() => null);
    const bank = (LG.T.bank && LG.T.bank(E.course || 'en')) || tr.bank(E.course || 'en'), M = bank && bank.mon && bank.mon[n.mon], R = tr.rec(E.S, n.mon), sp = C.MG && C.MG.species ? C.MG.species(n.mon) : null, nm = sp ? (E.lang && E.termOf ? E.termOf('monster', sp.en) : sp.en) : n.name;
    if (!M || !M.q) { await C.talk([{ who: nm, emo: '🫧', en: '', ui: root.EchoI18n.t('leg.more'), lang: true }]); return 'no'; }   // 这门课还没有题库
    if (((E.S.mon || {}).dex || {})[n.mon] === 'caught') { await C.talk([{ who: nm, emo: '🫧', en: M.good ? M.good.t : '', ui: root.EchoI18n.t('leg.rest'), lang: true }]); return 'rest'; }   // 已经是伙伴，这次没带上：它在泉水边歇着
    const F = root.EchoLegendFight; if (F && R.st >= 1 && M.shield && M.call) return F.meet(C, n, id, { bank, nm });
    if (M.good && R.st >= 1) { await C.talk([{ who: nm, emo: '🫧', en: M.good.t, ui: (LG.T.mean && LG.T.mean(M.good.m)) || tr.mean(M.good.m, ET().meanLang) || '', lang: true }]); return 'pass'; }
    const r = await play(C, n, id); if (C.refresh) C.refresh();
    if (r && r.lesson && ET().open) { const back = () => (ET().E && ET().E.play ? ET().E.play() : ET().home(true)); setTimeout(() => ET().open(r.lesson, { first: false, done: back, quit: back }), 60); }   // 去练：先把这一段收干净再开课；练完、退出都回到岛上，它还在原地
    if (r === 'pass' && F && M.shield && M.call && C.npc(q => q === n)) return F.meet(C, n, id, { bank, nm, fresh: true });
    return r;
  }

  const API = { play, lion, T, PIC, ICON, flag, BEAT, IDLE, DEMO, ears, listen, aloud, careSay, careLog, canFix, open: null };
  root.TeachTrialUI = API;
  if (root.EchoLegend) root.EchoLegend.lion = lion;
})(typeof window !== 'undefined' ? window : globalThis);
