/* 回声岛 Echo Island — 新画风的室内（屋里、休息站、商店、挑战馆、洞穴、基地、海底、冠军赛）
   和 world3d-open.js（户外）是一家的：镜头在主角身后上方、3D 小人、软软的卡通明暗、一遍后期；world3d-open.js 的 create() 碰到不是户外的地图就来这里要渲染器，
   建不出来才退回 world3d.js 的老画法。地图数据、机关规则一个字不改，这里只管画。
   · 屋子（kind inside）：最外面一圈墙是薄薄的高墙，中间的墙是半人高的厚墙；靠镜头这边的墙、挡在镜头和主角中间的墙自动矮下去，只剩一截墙根（着色器里按镜头方向算，见 LOW）；
     墙纸 / 木板 / 砖墙、地板、窗户、挂画、家具都按 ROOM / HALL 表挑（每座岛一套）
   · 洞穴（kind cave）、海底（kind under）：石头是一整块连着的、圆角的「山体」（massMesh），不是一格格的方块；黑洞穴只有主角身边那圈灯光
   · 机关地板（over 图层）、机关门、石像和黑板这些地标、会推的石头：单独建，换了就更新
   渲染器接口和 world3d-open.js 一样：load / resize / draw / destroy / glState / glCheck / info / marks / orbit / quarter / camState / heading / probe / stats */
(function () {
  'use strict';
  // 三档画质：dpr 像素比上限（精美档最多 2 倍，和 world3d-open.js 一样：3 倍屏按 3 倍画太烫），shadow 影子图，post 后期（描边 + 柔光 + 调色），msaa 抗锯齿，bloom 柔光缩几倍，det 东西多细，sub 洞穴山体每格切几份，lamps 同时几盏灯，over 机关地板每格多少像素，tex 墙和地板的贴图，cell 纸片人
  const TIERS = {
    high: { dpr: 2, shadow: 2048, post: true, msaa: 4, bloom: 4, det: 2, sub: 4, lamps: 6, over: 224, tex: 512, atlas: 1024, cell: 192, life: 1, aniso: 8 },
    mid: { dpr: 1.5, shadow: 1024, post: true, msaa: 2, bloom: 6, det: 1, sub: 3, lamps: 5, over: 160, tex: 512, atlas: 1024, cell: 96, life: .6, aniso: 4 },
    low: { dpr: 1, shadow: 0, post: false, msaa: 0, bloom: 0, det: 1, sub: 2, lamps: 4, over: 112, tex: 256, atlas: 512, cell: 64, life: .3, aniso: 2 },
  };
  const DIRI = { down: 0, left: 1, right: 2, up: 3 };
  const supports = m => !!m && m.kind !== 'town' && m.kind !== 'route';
  // 每座岛的屋子：墙、地板、点缀色、墙上挂什么（art 是小贴画图集里的格子）、窗外
  const ROOM = [
    { wall: 'paper', floor: 'wood', accent: '#3f8fd0', prop: 'sea' }, { wall: 'dots', floor: 'wood', accent: '#ef6a5a', prop: 'crayon' },
    { wall: 'plank', floor: 'wood', accent: '#d08a3a', prop: 'farm' }, { wall: 'plain', floor: 'parquet', accent: '#4f9a68', prop: 'school' },
    { wall: 'panel', floor: 'tile', accent: '#3ab4c8', prop: 'lab' }, { wall: 'stripe', floor: 'wood', accent: '#d9534f', prop: 'circus' },
    { wall: 'brick', floor: 'stone', accent: '#b8862b', prop: 'gear' }, { wall: 'dots', floor: 'check', accent: '#ec6fa0', prop: 'party' },
    { wall: 'bamboo', floor: 'wood', accent: '#4c9a4a', prop: 'jungle' }, { wall: 'brick', floor: 'tile', accent: '#f0a030', prop: 'city' },
    { wall: 'panel', floor: 'wood', accent: '#e2574c', prop: 'sport' }, { wall: 'log', floor: 'wood', accent: '#5b9bd0', prop: 'snow' },
    { wall: 'block', floor: 'stone', accent: '#b89a4a', prop: 'ruin' },
  ];
  // 挑战馆：比屋子大气，墙和地板换一套颜色（wc 墙、fc / f2 地板、tc 木线）
  const HALL = [
    { wall: 'paper', floor: 'parquet', accent: '#2f7fc4', wc: '#e8f1f7', fc: '#d9b585', f2: '#c99f6c', tc: '#3d6489', em: 'wave' },
    { wall: 'dots', floor: 'wood', accent: '#ef6a5a', wc: '#fff5e4', fc: '#ecd2a6', f2: '#dfc08e', tc: '#c9785a', em: 'crayon' },
    { wall: 'plank', floor: 'wood', accent: '#5f9a3a', wc: '#d9a566', fc: '#c69a63', f2: '#b58750', tc: '#7a5230', em: 'leaf' },
    { wall: 'plain', floor: 'parquet', accent: '#3f8a5c', wc: '#f3eeda', fc: '#d2a56f', f2: '#c29159', tc: '#7a5a3c', em: 'book' },
    { wall: 'panel', floor: 'tile', accent: '#25a5c0', wc: '#e9f0f4', fc: '#dbe5ea', f2: '#c9d7de', tc: '#58788a', em: 'atom' },
    { wall: 'stripe', floor: 'wood', accent: '#d8443f', wc: '#fff1dc', fc: '#d8a873', f2: '#c8945c', tc: '#c23c3a', em: 'star' },
    { wall: 'brick', floor: 'stone', accent: '#c0902c', wc: '#b5694c', fc: '#bfae98', f2: '#ad9b84', tc: '#6d4a2e', em: 'gear' },
    { wall: 'dots', floor: 'check', accent: '#ec6fa0', wc: '#fff0f5', fc: '#fbe3ea', f2: '#f3c6d6', tc: '#b8668a', em: 'cake' },
    { wall: 'bamboo', floor: 'wood', accent: '#3f8f46', wc: '#c9b36c', fc: '#a98355', f2: '#977245', tc: '#5f4527', em: 'paw' },
    { wall: 'brick', floor: 'asphalt', accent: '#f2a52e', wc: '#a9aeb8', fc: '#8b929c', f2: '#7d848f', tc: '#4b5563', em: 'road' },
    { wall: 'panel', floor: 'court', accent: '#e2574c', wc: '#edf0ee', fc: '#e0b27a', f2: '#d3a269', tc: '#4a6a8a', em: 'cup' },
    { wall: 'ice', floor: 'stone', accent: '#4a93d0', wc: '#d8ebf5', fc: '#cfdfe8', f2: '#bdd1dd', tc: '#6b8fae', em: 'snow' },
    { wall: 'block', floor: 'stone', accent: '#c9a13b', wc: '#c8b996', fc: '#c4b595', f2: '#b3a483', tc: '#7d6c4c', em: 'sun' },
  ];
  const DRAWN = { W: 1, X: 1, R: 1, L: 1 };   // 一整格都是实心的

  const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);


  // 网点镂空（4×4 的网点表）；挡住主角的东西在画面上主角周围那个圆里不画（uHole：圆心 x y、半径、主角离镜头多远；uHoleY：比这矮的挡不住人）
  const BAYER = 'float bayer4(vec2 p) { vec2 q = floor(mod(p, 4.0)); int i = int(q.x) + int(q.y) * 4; const float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0); return (m[i] + 0.5) / 16.0; }\n';
  const HOLE = 'uniform vec4 uHole; uniform float uHoleY;\n';
  const HOLE_CUT = '  if (vDep < uHole.w && vWp.y > uHoleY) { float hd = length(gl_FragCoord.xy - uHole.xy) / uHole.z; if (hd < 1.0 && bayer4(gl_FragCoord.xy) > smoothstep(0.68, 1.0, hd)) discard; }';


  const AR = window.EchoArena && EchoArena.on ? EchoArena : null;   // 在原地打（world3d-battle.js，和户外共用）：着色器里的几段、挑地方、战斗时的镜头
  // 挡住的东西淡掉时，大地图那边在地上留一条边（草丛里看不见）；屋里地是平的，桌腿、踢脚线剩一截很难看：竖着的面一直淡到底，贴着地的（地毯）照样留着。
  // 镜头这一侧的雕像、摆件多让开一格（1.85–2.45），结算转镜头时不挡主角；怪兽身后的桌子、书架照旧留着当背景
  const CUT = k => AR.GLSL[k].replace('float ah = smoothstep(uArC.y + 0.02, uArC.y + 0.06, vWp.y);', 'float ah = max(smoothstep(uArC.y + 0.02, uArC.y + 0.05, vWp.y), step(abs(normalize(cross(dFdx(vWp), dFdy(vWp))).y), 0.5));').replace('smoothstep(0.85, 1.35, arSeg(vWp.xz))', 'smoothstep(mix(0.9, 1.85, smoothstep(0.2, -0.5, dot(vWp.xz - uArC.xz, uArW.xy))), mix(1.4, 2.45, smoothstep(0.2, -0.5, dot(vWp.xz - uArC.xz, uArW.xy))), arSeg(vWp.xz))');
  const ARC = ['set', 'thing', 'dec', 'glow', 'decg', 'prop', 'bike'];   // 打起来时，挡住镜头的、落在场地里的用网点淡掉的那几种（墙、石头另外管，人另外管）

  function create(view, tier, A) {
    const T3 = window.THREE;
    if (!T3) return null;
    const Q = window.EchoPad ? EchoPad.sharp(TIERS[tier] || TIERS.mid) : TIERS[tier] || TIERS.mid;
    const canvas = document.createElement('canvas');
    canvas.className = 'w-canvas';
    let renderer;
    try {
      renderer = new T3.WebGLRenderer({ canvas, antialias: !Q.post && tier !== 'low', alpha: false, premultipliedAlpha: false, stencil: false, powerPreference: 'default' });
    } catch (e) { return null; }
    if (!renderer.getContext()) return null;
    view.prepend(canvas);
    // 画面丢了（和 world3d.js 一样的约定）：'ok' / 'lost' 刚丢 / 'restored' 恢复了 / 'dead' 2.5 秒还没恢复，后两种由 world.js 整个重建
    const gl = { lost: 0, restored: false };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl.lost = performance.now(); gl.restored = false; }, false);
    canvas.addEventListener('webglcontextrestored', () => { gl.restored = true; }, false);
    const glState = () => (!gl.lost ? 'ok' : gl.restored ? 'restored' : performance.now() - gl.lost > 2500 ? 'dead' : 'lost');
    // 「画面丢了」的事件晚一拍才到（显存被收走的那一刻页面还不知道）。这中间 three 一去编译着色器，iPhone 上 createShader 给的是 null，
    // 接着就抛 TypeError（2026-11-20 模拟器里就是这样：异常从 draw 里冒出去，world.js 的循环停了，画面卡死）。所以接住异常的地方
    // （开机自检、load 里的预热、draw）和 world.js 每秒一次的体检都来问一下：画面其实已经丢了就当场记上，和收到事件一样。返回现在算不算丢了
    const glCheck = () => { if (!gl.lost && renderer.getContext().isContextLost()) { gl.lost = performance.now(); gl.restored = false; } return !!gl.lost; };
    renderer.shadowMap.enabled = !!Q.shadow;
    renderer.shadowMap.type = T3.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = T3.NoToneMapping;
    renderer.info.autoReset = false;


    const scene = new T3.Scene();
    const camera = new T3.PerspectiveCamera(56, 1, .4, 70);
    camera.rotation.order = 'YXZ';
    // 光：屋里是头顶偏左的一盏大灯（影子短短的落在脚边），天光从上面来、地面反一点暖光；灯、窗、火把另外在着色器里加（uLp / uLc）
    const KEY_DIR = new T3.Vector3(-.42, .84, .34).normalize();
    const hemi = new T3.HemisphereLight(0xffffff, 0xd8c8b0, Math.PI * .66);
    const sun = new T3.DirectionalLight(0xfff1d8, Math.PI * .46);
    scene.add(hemi, sun, sun.target);
    const SHE = 13;   // 影子图管镜头周围多大一片
    if (Q.shadow) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(Q.shadow, Q.shadow);
      Object.assign(sun.shadow.camera, { left: -SHE, right: SHE, top: SHE, bottom: -SHE, near: 1, far: 50 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = tier === 'high' ? 4 : 2.5;
    }
    // ---------- 公用的量和贴图 ----------
    const C = h => new T3.Color(h);
    const NL = Q.lamps;
    const U = {
      uTime: { value: 0 }, uBc: { value: new T3.Vector2(1, 0) }, uHero: { value: new T3.Vector3(0, 0, 0) },   // 镜头绕主角转了多少（余弦, 正弦）；主角在哪
      uHole: { value: new T3.Vector4(0, 0, 1, -1) }, uHoleY: { value: 0 },
      uFogC: { value: C('#2a2c44') }, uFogP: { value: new T3.Vector3(50, 60, 0) },                          // 远处化进去的颜色；离主角多远开始、多远化完、最多化几成
      uLp: { value: Array.from({ length: NL }, () => new T3.Vector4(0, 0, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new T3.Vector3()) },   // 灯：在哪、照多远；颜色 × 强弱。第 0 盏是主角身边的
      uNoise: { value: null }, uSunC: { value: C('#ffffff') }, uAO: { value: null }, uAOs: { value: new T3.Vector4(1, 1, 0, 0) },                        // 墙根、家具脚下暗一圈（一张小图）
      uCaus: { value: 0 }, uFloorL: { value: .7 }, uBtl: { value: 0 }, uWp: { value: new T3.Vector4() }, uRm: { value: new T3.Vector2(999, 999) },                                                          // 海底的水光；人物最暗暗到几成；打起来几成了（墙矮到底，别在怪兽前面留半截）
    };
    if (AR) Object.assign(U, AR.uniforms(T3));   // 打起来的时候改的那一组数（平常全是 0）：一开始就接进每种材质，开战时不重新编译

    // 明暗的台阶。硬的三档（房子、物件）：背光 0、半亮、亮面 1，档和档之间只留很窄的一点过渡（像手绘的色块边）；
    // 软的两档（地面、草、树冠、山）：暗面和亮面之间是一条宽宽的、柔和的过渡带，圆的东西看起来就是软的一团
    const ramp = fn => {
      const n = 64, d = new Uint8Array(n);
      for (let i = 0; i < n; i++) d[i] = Math.round(255 * fn((i + .5) / n * 2 - 1));
      const t = new T3.DataTexture(d, n, 1, T3.RedFormat); t.minFilter = t.magFilter = T3.LinearFilter; t.needsUpdate = true;
      return t;
    };
    const rampTex = ramp(x => .5 * sstep(-.5, -.4, x) + .5 * sstep(.24, .33, x));
    const softTex = ramp(x => .55 * sstep(-.5, .2, x) + .45 * sstep(.05, .8, x));
    // 3D 小人用的：和硬的那种一样是三档，只是背光那一档退得更靠后。小人的脸是一整块用同一个法线（见 people3d.js 的 FACE_N），朝东走时它离「半亮 / 背光」的交界很近，
    // 头一晃整张脸会忽明忽暗；交界挪到 -0.6 以后，四个朝向都离交界有余量（朝南、朝西是亮面，朝东、朝北是半亮）
    const personTex = ramp(x => .5 * sstep(-.75, -.6, x) + .5 * sstep(.24, .33, x));
    // 噪声贴图（四个通道四种粗细，首尾相接）：地面的色块、路边不整齐的边、水面的亮点都查它
    const noiseTex = (() => {
      const n = 128, d = new Uint8Array(n * n * 4), per = [8, 16, 32, 4];
      for (let c = 0; c < 4; c++) {
        const P = per[c], cell = n / P, lat = (i, j) => hash2(((i % P) + P) % P + c * 57, ((j % P) + P) % P + c * 131);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const gx = x / cell, gy = y / cell, xi = Math.floor(gx), yi = Math.floor(gy), fx = gx - xi, fy = gy - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
          const a = lat(xi, yi), b = lat(xi + 1, yi), e = lat(xi, yi + 1), f = lat(xi + 1, yi + 1);
          d[(y * n + x) * 4 + c] = Math.round(255 * (a + (b - a) * u + (e - a) * v + (a - b - e + f) * u * v));
        }
      }
      const t = new T3.DataTexture(d, n, n); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
      return t;
    })();
    U.uNoise.value = noiseTex;
    const keep = [rampTex, softTex, personTex, noiseTex];   // 一直留着的贴图 / 几何体 / 材质，destroy 时才放
    function canvasTex(w, h, fn, srgb) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      fn(c.getContext('2d'), w, h);
      const t = new T3.CanvasTexture(c);
      if (srgb !== false) t.colorSpace = T3.SRGBColorSpace;
      return t;
    }
    const blobTex = canvasTex(64, 64, g => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(22,40,84,.5)'); gr.addColorStop(.55, 'rgba(22,40,84,.3)'); gr.addColorStop(1, 'rgba(22,40,84,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    keep.push(blobTex);



    // ---------- 材质：three 的卡通材质，改几处着色器 ----------
    // LOW（靠镜头这边的墙矮下去）：每个顶点带着 aLow = (哪一格的中心 x, z, 朝屋里的方向 x, z)。
    //   有方向的是外墙：这面墙背后就是镜头（朝屋里的方向和「主角 → 镜头」相反）→ 矮到只剩墙根；方向长度是 2 的是挂在墙上的东西，跟着矮、再低一点点（缩进墙里看不见）
    //   没方向的是中间的墙、石头：这一格比主角离镜头近 → 矮下去（方向长 0.06 的是摆在它们顶上的东西，缩到里面去）；x < -900 的不动
    //   矮下去以后原来高的还是高一点点（0.04–0.05 × 原来的高度）：都压到一样平的话，柜子顶和里面的书、墙头和墙头的边会叠在一起闪。牌子、电脑、电视不矮（压扁了认不出来），挡住主角时靠圆窗
    const LOWV = 'uniform vec2 uBc; uniform vec3 uHero; uniform float uBtl; uniform vec2 uRm; attribute vec4 aLow;\n' +
      'float lowK(vec3 p, float rk) { float a0 = 0.0; if (aLow.x < -900.0) return 0.0; vec2 bk = vec2(uBc.y, uBc.x); float nn = dot(aLow.zw, aLow.zw);' + (AR ? ' if (uArC.w > 0.0 && rk < 0.5 && nn < 0.5) { float ak = 1.75 * uArC.w - arSeg(aLow.xy); a0 = smoothstep(0.0, 0.3, ak); }' : '') + ' if (nn > 0.01) return smoothstep(0.07, 0.3, -dot(aLow.zw, bk) / sqrt(nn)); vec2 q = mix(aLow.xy, p.xz, rk) - uHero.xz; return max(a0, smoothstep(mix(0.1, 0.02, rk), mix(0.8, 0.4, rk), dot(q, bk) + uBtl * 0.95 * (1.0 - rk)) * (1.0 - smoothstep(5.5, 7.0, abs(dot(q, vec2(bk.y, -bk.x)))))); }\n' +
      'float lowL(float k, float rk, vec3 p) { float nn = dot(aLow.zw, aLow.zw); return mix(nn > 0.01 ? 5.4 : 3.4, nn > 2.0 ? -0.06 : mix(nn > 0.01 ? 0.2 + 0.04 * p.y : nn > 0.001 ? 0.12 : mix(0.24 + 0.05 * p.y, 0.3 + 0.12 * fract(p.y * 3.7), rk), mix(nn < 0.01 && uRm.x < 900.0 ? -0.06 : 0.004, 0.1 + 0.08 * fract(p.y * 3.7), rk), uBtl), k); }\n';
    // 打起来时屋子四面的墙往外退（uWp = 北、东、南、西各退几格，uRm = 屋子多大）：场地贴着墙也铺得开，背后还是这面墙，不是挖一个洞。
    //   外墙和挂在上面的东西整面退，和它相接的两面墙、地板跟着拉长；靠墙那一排的家具跟着走。机关、牌子（不带 aLow，有的还是单独一个会动的物件）照它现在站在哪算
    const WPUSH = 'uniform vec4 uWp;\nvec2 wEnd(vec2 p, float e) { return vec2((p.x > uRm.x - e ? uWp.y : 0.0) - (p.x < e ? uWp.w : 0.0), (p.y > uRm.y - e ? uWp.z : 0.0) - (p.y < e ? uWp.x : 0.0)); }\n';
    const WPUSHL = WPUSH + 'vec2 wPush(vec2 p) { float nn = dot(aLow.zw, aLow.zw); if (nn < 0.5) return wEnd(aLow.x < -900.0 ? (modelMatrix * vec4(p.x, 0.0, p.y, 1.0)).xz : aLow.xy, 1.9); vec2 a = step(0.5, aLow.zw), b = step(0.5, -aLow.zw); vec2 r = vec2(b.x * uWp.y - a.x * uWp.w, b.y * uWp.z - a.y * uWp.x); if (nn < 1.5) r += wEnd(p, 1.3) * (a + b).yx; return r; }\n';
    const LAMPS = 'uniform vec4 uLp[' + NL + ']; uniform vec3 uLc[' + NL + '];\n' +
      'vec3 lampAt(vec3 p, vec3 n) { vec3 s = vec3(0.0); for (int i = 0; i < ' + NL + '; i++) { vec3 d = uLp[i].xyz - p; float l = length(d); float a = clamp(1.0 - l / max(uLp[i].w, 0.01), 0.0, 1.0); s += uLc[i] * a * a * (0.3 + 0.7 * smoothstep(-0.15, 0.55, dot(n, d / max(l, 0.001)))); } return s; }\n';
    const CAUS = 'uniform float uCaus;\nfloat causAt(vec2 p) { vec2 q = p * 0.2; float a = texture2D(uNoise, q + vec2(uTime * 0.018, uTime * 0.011)).r, b = texture2D(uNoise, q * 1.3 - vec2(uTime * 0.014, -uTime * 0.017) + 0.37).g; return pow(clamp(1.0 - abs(a - b) * 3.4, 0.0, 1.0), 7.0); }\n';
    function paint(mat, o) {
      mat.userData.o = o;
      const flag = !Q.post || o.flag == null ? 1 : o.flag, basic = !!o.basic, rk = o.rock ? '1.0' : '0.0';
      mat.onBeforeCompile = sh => {
        const u = sh.uniforms;
        Object.keys(U).forEach(k => { u[k] = U[k]; });
        if (mat.userData.u) Object.assign(u, mat.userData.u);
        if (o.stg) u.uDu = uDu;
        const v = ['#include <begin_vertex>'];
        if (o.low) v.push('float lk = lowK(position, ' + rk + '); transformed.y = min(transformed.y, lowL(lk, ' + rk + ', position));');
        if (o.low && !o.rock) v.push('transformed.xz += wPush(position.xz);');
        if (o.key === 'floor') v.push('{ vec2 wp = wEnd(position.xz, 1.3); transformed.xz += wp;', '#ifdef USE_MAP', 'vMapUv += wp * vec2(0.5, -0.5);', '#endif', '}');
        if (o.wall) v.push('#ifdef USE_MAP', 'vMapUv.y = min(transformed.y * ' + (1 / WTH).toFixed(5) + ', 0.95);', '#endif');
        if (o.ray) v.push('vColor.rgb *= 1.0 - lk;');
        if (o.rock) v.push('vNy = normal.y;');
        if (o.key === 'glow') v.push('vColor.rgb *= 1.0 - 0.62 * uBtl * step(abs(dot(aLow.zw, aLow.zw) - 1.0), 0.1);');   // 打起来时屋里暗下来，门外那一大片白光跟着暗，不然从旁边看是一块白板（墙上的灯不变）
        // 洞里的石头往外鼓，会鼓进场地里：开打时把它们往外推一推，绕着场地让出一圈（不是挖一个洞）
        if (AR && o.rock) v.push('if (uArC.w > 0.0) { vec2 aq = transformed.xz - uArC.xz; vec2 an = aq - uArX.xy * clamp(dot(aq, uArX.xy), -uArX.z, uArX.z); float al = length(an) / uArX.w; an += vec2(uArX.y, -uArX.x) * uArX.w * 0.9 * max(0.0, 1.0 - al / 1.6); al = length(an) / uArX.w; if (al < 3.0) transformed.xz += an * (mix(1.75, 3.0, al / 3.0) - al) / max(al, 0.05) * uArC.w; }');
        if (o.sway) v.push('#ifdef USE_INSTANCING', 'float sph = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.9;', '#else', 'float sph = 0.0;', '#endif',
          'transformed.x += sin(uTime * 0.9 + sph + position.y * 1.6) * ' + o.sway.toFixed(3) + ' * position.y * position.y; transformed.z += cos(uTime * 0.7 + sph * 1.4 + position.y * 1.2) * ' + (o.sway * .7).toFixed(3) + ' * position.y * position.y;');
        if (AR && o.sway) v.push('#ifdef USE_INSTANCING', '{ vec4 ip = instanceMatrix[3]; vec3 oW = vec3(0.0); float ph = sph, wy = position.y * position.y * 2.4;', AR.GLSL.windMove, 'transformed += oW;',
          'if (uArC.w > 0.0) { float lo = min(smoothstep(0.95, 2.1, arSeg(ip.xz)), min(arLow(ip.xyz, 1.25), smoothstep(0.9, 2.0, length(ip.xz - cameraPosition.xz)))); lo = mix(1.0, lo, uArC.w); transformed *= vec3(mix(0.55, 1.0, lo), lo, mix(0.55, 1.0, lo)) * smoothstep(0.06, 0.16, lo); } }', '#endif');   // 海草跟着浪和风倒
        let vs = sh.vertexShader;
        if (o.low && !basic) vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  { float k0 = lowK(position, ' + rk + '); if (position.y > lowL(k0, ' + rk + ', position)) objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), k0)); }');
        // 矮下去的石头、墙头不接影子：压平了的小东西还在原来的高度投影子，会留下一块没来由的黑影
        if (o.low && !basic) vs = vs.replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\n  vDirectionalShadowCoord[ 0 ].z -= lk;\n#endif');
        sh.vertexShader = 'uniform highp float uTime; varying highp float vDep; varying highp vec3 vWp;\n' + (AR && (o.sprite || o.sway || o.low || o.rock) ? AR.GLSL.vpars : '') + (o.low ? LOWV : '') + (o.low && !o.rock ? WPUSHL : o.key === 'floor' ? 'uniform vec2 uRm;\n' + WPUSH : '') + (o.rock ? 'varying float vNy;\n' : '') + (AR && o.sprite ? 'varying float vPf;\n' : '') +
          vs.replace('#include <begin_vertex>', v.join('\n')).replace('#include <project_vertex>', ['vec4 mvPosition = vec4(transformed, 1.0);', '#ifdef USE_INSTANCING', 'mvPosition = instanceMatrix * mvPosition;', '#endif',
            'mvPosition = modelMatrix * mvPosition; vWp = mvPosition.xyz;' + (AR && o.sprite ? ' vPf = uArC.w > 0.0 ? arPerson((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz) : 0.0;' : ''), 'mvPosition = viewMatrix * mvPosition; vDep = -mvPosition.z;', 'gl_Position = projectionMatrix * mvPosition;'].join('\n'));
        let f = 'uniform highp float uTime; uniform vec3 uSunC; uniform vec3 uFogC; uniform vec3 uFogP; uniform sampler2D uNoise; uniform sampler2D uAO; uniform vec4 uAOs; uniform float uFloorL;\n' + 'uniform vec3 uHero; varying highp float vDep; varying highp vec3 vWp;\n' + BAYER + HOLE + LAMPS + CAUS + (o.ground ? 'uniform vec2 uBc; uniform float uBtl; uniform vec4 uWp; uniform vec2 uRm;\n' : '') + (AR ? AR.GLSL.fpars + (o.water ? AR.GLSL.waterPars : '') : '') + (AR && o.sprite ? 'varying float vPf;\n' : '') + (o.rock ? 'varying float vNy;\n' : '') + sh.fragmentShader;
        if (o.occ) f = f.replace('void main() {', 'void main() {\n' + HOLE_CUT);
        if (o.stg) f = 'uniform float uDu;\n' + f.replace('void main() {', 'void main() {\n  if (bayer4(gl_FragCoord.xy) >= uDu) discard;');   // 打起来时才有的布景：用网点显出来
        if (AR && (o.rock || o.wall || ARC.includes(o.key))) f = f.replace('void main() {', 'void main() {\n' + (o.rock ? AR.GLSL.fcutRock.replace('smoothstep(0.85, 1.35, arSeg', 'smoothstep(0.4, 0.8, arSeg') : o.wall ? AR.GLSL.fcutRock : CUT('fcut')));
        if (AR && o.sprite) f = f.replace('void main() {', 'void main() {\n  if (vPf > 0.02 && bayer4(gl_FragCoord.xy + 1.0) < vPf) discard;');
        const cf = ['#include <color_fragment>'];
        if (o.rock) cf.push(
          '  { float st = vWp.y * 3.1 + texture2D(uNoise, vWp.xz * 0.11 + vWp.y * 0.07).r * 1.7; float bd = fract(st); float id = floor(st);',
          '    float tone = 0.86 + 0.24 * fract(sin(id * 12.99) * 43758.5); float seam = smoothstep(0.0, 0.1, bd);',
          '    float gr = texture2D(uNoise, vec2(vWp.x + vWp.z, vWp.y * 3.0) * 0.6).g;',
          '    diffuseColor.rgb *= mix(1.0, tone * (0.78 + 0.22 * seam) * (0.9 + 0.2 * gr), 1.0 - smoothstep(0.5, 0.85, vNy));',
          '    float tk = smoothstep(0.55, 0.9, vNy); diffuseColor.rgb *= 1.0 + tk * (0.3 * (texture2D(uNoise, vWp.xz * 0.13).r - 0.5) + 0.22 * (texture2D(uNoise, vWp.xz * 0.9 + 0.3).g - 0.5)); }');
        if (o.ground) cf.push(   // 地面：深浅一块块地变一点点；墙根和家具脚下暗一圈
          '  { float g1 = texture2D(uNoise, vWp.xz * 0.07).a, g2 = texture2D(uNoise, vWp.xz * 0.5).g; diffuseColor.rgb *= 1.0 + ' + o.ground.toFixed(2) + ' * (0.6 * (g1 - 0.5) + 0.5 * (g2 - 0.5)); }',
          '  vec2 aoP = vWp.xz; { vec2 a = uRm - 1.6; if (aoP.y < 1.6) aoP.y = min(1.6, aoP.y + uWp.x); if (aoP.x < 1.6) aoP.x = min(1.6, aoP.x + uWp.w); if (aoP.y > a.y) aoP.y = max(a.y, aoP.y - uWp.z); if (aoP.x > a.x) aoP.x = max(a.x, aoP.x - uWp.y); }',   // 墙退开了，墙根那圈暗的跟着走
          '  diffuseColor.rgb *= 1.0 - 0.6 * texture2D(uAO, aoP * uAOs.xy + uAOs.zw).r * (1.0 - smoothstep(0.1, 0.5, vWp.y)) * (1.0 - uBtl * smoothstep(0.2, 1.2, dot(vWp.xz - uHero.xz, uBc.yx)));');   // （打起来时靠镜头那边的家具、墙都缩没了，它们脚下那圈暗的也收掉）
        if (o.wall) cf.push('  diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 0.55, vWp.y);');
        if (o.ice) cf.push('  { float w1 = texture2D(uNoise, vWp.xz * 0.21).r, w2 = texture2D(uNoise, vWp.xz * 0.9 + 0.4).g; float cr = smoothstep(0.02, 0.0, abs(texture2D(uNoise, vWp.xz * 0.07 + 0.7).g - 0.5)) ; diffuseColor.rgb = mix(diffuseColor.rgb * 0.9, vec3(0.82, 0.94, 1.0), smoothstep(0.25, 0.8, w1 * 0.8 + w2 * 0.2) * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.99, 1.0), cr * 0.34);',
          '    vec2 vd = normalize(vWp.xz - cameraPosition.xz); float gl = texture2D(uNoise, vec2(dot(vWp.xz, vec2(-vd.y, vd.x)) * 0.22, dot(vWp.xz, vd) * 0.03)).r; diffuseColor.rgb += 0.13 * smoothstep(0.5, 0.95, gl); }');
        if (o.water) cf.push(   // 水：两层噪声对着滑出来的亮纹；岩浆是亮的、慢的
          '  { vec2 q = vWp.xz * 0.22; float a = texture2D(uNoise, q + vec2(uTime * 0.02, uTime * 0.013)).r, b = texture2D(uNoise, q * 1.4 - vec2(uTime * 0.016, uTime * 0.021)).g; float ln = pow(clamp(1.0 - abs(a - b) * 4.0, 0.0, 1.0), 5.0);',
          '    if (uHot > 0.5) { float cr = smoothstep(0.42, 0.66, a * 0.65 + b * 0.35); diffuseColor.rgb = mix(vec3(1.0, 0.36, 0.06), vec3(0.28, 0.07, 0.05), cr * 0.9) + vec3(1.0, 0.75, 0.2) * ln * 0.7; }',
          '    else { diffuseColor.rgb = mix(diffuseColor.rgb, uTop, 0.35 * a) + vec3(0.6, 0.85, 0.95) * ln * 0.4; }',
          '    if (uFall > 0.5) { float s = texture2D(uNoise, vec2(vWp.x * 0.9, vWp.z * 0.16 - uTime * 0.55)).b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.98, 1.0), smoothstep(0.45, 0.75, s)); } }' + (AR ? '\n  if (uArC.w > 0.0) { vec3 ss = arShock(vWp.xz); diffuseColor.rgb = mix(diffuseColor.rgb, uHot > 0.5 ? vec3(1.0, 0.8, 0.35) : vec3(0.92, 0.98, 1.0), smoothstep(0.2, 0.75, ss.z) * 0.7); }' : ''));
        f = f.replace('#include <color_fragment>', cf.join('\n'));
        if (o.water) f = 'uniform float uHot; uniform float uFall; uniform vec3 uTop;\n' + f;
        if (!basic) {
          const L = ['{ vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);',
            '  float lit0 = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(diffuseColor.rgb, uSunC), 0.0001), 0.0, 1.0);',
            '  reflectedLight.indirectDiffuse *= mix(vec3(0.93, 0.94, 1.06), vec3(1.0), lit0);',
            '  reflectedLight.directDiffuse += diffuseColor.rgb * lampAt(vWp, wN);',
            '  if (uCaus > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.75, 1.05, 1.0) * causAt(vWp.xz + vWp.y * 0.6) * uCaus * smoothstep(-0.2, 0.7, wN.y);'];
          if (o.rim) L.push('  { float rk = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0) * smoothstep(-0.1, 0.7, wN.y + 0.3); reflectedLight.directDiffuse += (diffuseColor.rgb * 0.6 + 0.3) * uSunC * rk * ' + o.rim.toFixed(2) + '; }');
          if (o.hot) L.push('  reflectedLight.indirectDiffuse += diffuseColor.rgb * uHot * 1.1;');
          L.push('}');
          f = f.replace('#include <aomap_fragment>', L.join('\n'));
        }
        if (o.sprite) f = f.replace('#include <opaque_fragment>', ['outgoingLight = clamp(outgoingLight, diffuseColor.rgb * uFloorL, diffuseColor.rgb * 1.12);'].concat(o.prim ? [
          '  { float rk = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.5) * smoothstep(-0.1, 0.6, (vec4(normal, 0.0) * viewMatrix).y); outgoingLight += (diffuseColor.rgb * 0.5 + vec3(0.4, 0.36, 0.28)) * rk * ' + o.prim.toFixed(2) + ' * uFloorL; }'] : [], ['#include <opaque_fragment>']).join('\n'));
        f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  { float fk = smoothstep(uFogP.x, uFogP.y, length(vWp.xz - uHero.xz)) * uFogP.z; ' + (o.wall ? 'fk = max(fk, smoothstep(' + (WH + .1).toFixed(2) + ', ' + (WT - .25).toFixed(2) + ', vWp.y)); ' : '') + (o.add ? 'gl_FragColor.rgb *= 1.0 - fk;' : 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, fk);') + ' }' +
          // 打起来：大招时世界暗下来（自己发光的灯、水晶、屏幕只暗一半，黑里的亮点好看），特效的光照在地上和墙上
          (!AR ? '' : o.beam ? '' : o.add ? '\n  gl_FragColor.rgb *= 1.0 - 0.7 * uArM.w;' : basic ? '\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, arMood(gl_FragColor.rgb, 0.0), 0.5);' : '\n' + AR.GLSL.fend))
          .replace('#include <fog_fragment>', '');
        if (o.add && !Q.post) f = f.replace('#include <colorspace_fragment>', '');   // 省电档直接往画布上加光：画布里已经是 sRGB，照样转一遍再加会亮三四倍
        if (!o.trans) f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = ' + flag.toFixed(2) + (AR && flag > 0 ? ' * (1.0 - uArC.w * max(smoothstep(0.15, 0.7, smoothstep(uFogP.x, uFogP.y, length(vWp.xz - uHero.xz)) * uFogP.z), min(1.0, uArM.w * 3.0) * smoothstep(3.0, 5.5, length(vWp.xz - uHero.xz))))' : '') + ';');   // 打起来时远处淡进雾里的东西，描边也跟着淡掉（不然雕像、鱼只剩一圈线）；放大招四周暗下去时，远一点的也不描
        sh.fragmentShader = f;
      };
      mat.customProgramCacheKey = () => 'in:' + o.key;
      return mat;
    }
    const toon = (opts, o) => { const mt = paint(new T3.MeshToonMaterial(Object.assign({ gradientMap: rampTex, vertexColors: true }, opts || {})), o); keep.push(mt); return mt; };
    const glowy = (opts, o) => { const mt = paint(new T3.MeshBasicMaterial(Object.assign({ vertexColors: true }, opts || {})), Object.assign({ basic: true }, o)); keep.push(mt); return mt; };
    const wallMat = toon({ gradientMap: softTex }, { key: 'wall', low: true, wall: true, flag: 0 });            // 墙（贴图每张地图换）
    const floorMat = toon({ gradientMap: softTex }, { key: 'floor', ground: .22, flag: 0 });
    const earthMat = toon({ gradientMap: softTex }, { key: 'earth', ground: .5, flag: 0 });                      // 洞穴、海底的地
    const rockMat = toon({ gradientMap: softTex }, { key: 'rock', rock: true, low: true, flag: 0 });
    const setMat = toon({}, { key: 'set', low: true, occ: true, flag: .55 });                                    // 家具、墙上的线脚、摆设
    const thingMat = toon({}, { key: 'thing', low: true, occ: true, rim: .3 });                                  // 能对着按 A 的：描一圈边
    const propMat = toon({}, { key: 'prop', rim: .35 });                                                         // 会动 / 会消失的（门、石头、障碍）
    const decMat = toon({ gradientMap: softTex, alphaTest: .4 }, { key: 'dec', low: true, occ: true, flag: 0 }); // 小贴画：挂画、海报、黑板……
    const glowMat = glowy({}, { key: 'glow', low: true, occ: true, flag: 0 });                                   // 自己发光的：灯罩、屏幕边、水晶
    const decGMat = glowy({}, { key: 'decg', low: true, occ: true, flag: 0 });                                   // 发光的小贴画：屏幕、窗外的天
    const rayMat = glowy({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide }, { key: 'ray', low: true, ray: true, add: true, trans: true });   // 窗户照进来的光
    const overMat = toon({ gradientMap: softTex }, { key: 'over', ground: .12, flag: 0 });
    const iceMat = toon({ gradientMap: softTex }, { key: 'ice', ice: true, flag: 0 });
    const weedMat = toon({ gradientMap: softTex, side: T3.DoubleSide }, { key: 'weed', sway: .07, occ: true, flag: 0 });
    const mkWater = (hot, fall, c, top) => { const mt = toon({ gradientMap: softTex, color: c }, { key: 'water', water: true, hot: true, flag: 0 }); mt.userData.u = { uHot: { value: hot }, uFall: { value: fall }, uTop: { value: C(top) } }; return mt; };
    const waterMat = mkWater(0, 0, '#2d7fa6', '#57b6cf'), lavaMat = mkWater(1, 0, '#ff6a20', '#ffb040'), fallMat = mkWater(0, 1, '#4fa9cc', '#bfe9f5');

    // ---------- 每张地图的内容 ----------
    let world = null, m = null, own = [], overOwn = [], overG = null, PAL = {}, SP = null, KIND = 'room', PX = {}, DARK = false, LIM = null;
    let INFO = {};
    const lampList = [];
    const tIn = (x, y) => { const r = m.grid[y = Math.round(y)]; return (r && r[Math.round(x)]) || ''; };   // 自由跑时有些位置带小数（跟着走的怪兽脚下的「A」），取整了再查；查不到给空，不能抛异常
    const rnd = (x, y, s) => A.hsh(x, y, s);
    const still = o => { o.matrixAutoUpdate = false; o.updateMatrix(); return o; };
    function add(o, cast, recv) { o.castShadow = !!cast && !!Q.shadow; o.receiveShadow = recv !== false && !!Q.shadow; world.add(o); return o; }
    function inst(geo, mat, list, cast) {
      if (!list.length) { geo.dispose(); return null; }
      own.push(geo);
      const im = new T3.InstancedMesh(geo, mat, list.length), o = new T3.Object3D();
      list.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); o.scale.set(p.s || 1, p.sy || p.s || 1, p.s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (p.c) im.setColorAt(i, p.c); });
      im.computeBoundingSphere(); own.push(im);
      return still(add(im, cast));
    }
    const flatMat = toon({ gradientMap: softTex }, { key: 'flat', flag: 0 });                                    // 屋子外面那一片



    // ---------- 拼几何体的小工具：把很多小零件倒进一个「袋子」，最后变成一个网格（一次画完） ----------
    const Bag = () => ({ p: [], n: [], c: [] });
    const _c = new T3.Color();
    // col：'#rrggbb'，或者 (out, nx, ny, nz, px, py, pz) => 给 out 上色 的函数
    function put(bag, g, col, x, y, z) {
      const s = g.index ? g.toNonIndexed() : g;
      if (!s.attributes.normal) s.computeVertexNormals();
      const P = s.attributes.position, N = s.attributes.normal, fn = typeof col === 'function' ? col : null;
      if (!fn) _c.set(col);
      x = x || 0; y = y || 0; z = z || 0;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
        bag.p.push(px + x, py + y, pz + z); bag.n.push(nx, ny, nz);
        if (fn) fn(_c, nx, ny, nz, px, py, pz);
        bag.c.push(_c.r, _c.g, _c.b);
      }
      if (s !== g) s.dispose();
      g.dispose();
      return bag;
    }
    // 一个三角形 / 四边形（平的，法线自己算）；颜色可以每个角不一样
    function tri(bag, a, b, c, ca, cb, cc) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      bag.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); bag.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      cb = cb || ca; cc = cc || ca;
      bag.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    }
    function quad(bag, a, b, c, d, ca, cb, cc, cd) { tri(bag, a, b, c, ca, cb || ca, cc || ca); tri(bag, a, c, d, ca, cc || ca, cd || ca); }
    function bake(bag) {
      const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.Float32BufferAttribute(bag.p, 3));
      g.setAttribute('normal', new T3.Float32BufferAttribute(bag.n, 3));
      g.setAttribute('color', new T3.Float32BufferAttribute(bag.c, 3));
      return g;
    }
    const box = (bag, w, h, d, col, x, y, z) => put(bag, new T3.BoxGeometry(w, h, d).translate(0, h / 2, 0), col, x, y, z);
    // 上色的几种办法：按高度从 lo 到 hi；树叶团（顶上亮、底下暗）；顶面一种颜色、侧面一种
    const byY = (lo, hi, y0, y1) => { const a = C(lo), b = C(hi); return (out, nx, ny, nz, px, py) => { out.copy(a).lerp(b, clamp((py - y0) / (y1 - y0), 0, 1)); }; };
    const leafC = (lo, mid, hi) => { const a = C(lo), b = C(mid), c = C(hi); return (out, nx, ny) => { if (ny > 0) out.copy(b).lerp(c, ny * ny); else out.copy(b).lerp(a, Math.min(1, -ny * 1.4)); }; };
    const topSide = (top, side) => { const a = C(top), b = C(side); return (out, nx, ny) => { out.copy(ny > .5 ? a : b); }; };


    // ---------- 软的、圆的东西：球、树干、树叶贴片 ----------
    // 这些零件的法线都不是按一块块小面算的：球的法线从球心往外（还可以再往「整个树冠的中心」外面掰），树干的法线从轴心往外，所以受光是连续的、软的
    const BagU = () => ({ p: [], n: [], c: [], u: [], v: [] });   // 带贴图坐标的袋子（树叶贴片）；v：每个顶点绕哪一点跟着镜头转（见 paint 的 o.bill，没有就不转）
    const bakeU = bag => { const g = bake(bag); g.setAttribute('uv', new T3.Float32BufferAttribute(bag.u, 2)); if (bag.v && bag.v.length) g.setAttribute('aPv', new T3.Float32BufferAttribute(bag.v, 3)); return g; };
    // 把一模一样的顶点并起来（反复画很多遍的零件——树、草——顶点能少一大半）
    function weld(g) {
      const names = Object.keys(g.attributes), atts = names.map(n => g.attributes[n]), n = atts[0].count, seen = new Map(), idx = new Uint32Array(n), outs = atts.map(() => []);
      let cnt = 0;
      for (let i = 0; i < n; i++) {
        let key = '';
        for (let a = 0; a < atts.length; a++) { const s = atts[a].itemSize, arr = atts[a].array; for (let k = 0; k < s; k++) key += Math.round(arr[i * s + k] * 2048) + ','; }
        let j = seen.get(key);
        if (j === undefined) { j = cnt++; seen.set(key, j); for (let a = 0; a < atts.length; a++) { const s = atts[a].itemSize, arr = atts[a].array; for (let k = 0; k < s; k++) outs[a].push(arr[i * s + k]); } }
        idx[i] = j;
      }
      const o = new T3.BufferGeometry();
      names.forEach((nm, a) => o.setAttribute(nm, new T3.Float32BufferAttribute(outs[a], atts[a].itemSize)));
      o.setIndex(new T3.BufferAttribute(cnt > 65535 ? idx : new Uint16Array(idx), 1));
      g.dispose();
      return o;
    }
    const triCount = g => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
    const ICO = {};
    const icoPos = det => ICO[det] || (ICO[det] = (() => { const g = new T3.IcosahedronGeometry(1, det), a = new Float32Array(g.attributes.position.array); g.dispose(); return a; })());
    // 一个软的球：细分的二十面体，表面按噪声鼓一鼓（lump），可以压扁拉长（sx sy sz）。
    // o.bc / o.bk：法线往「从 bc 这一点往外」掰多少——一棵树的几团叶子都朝同一个中心掰，整个树冠受光就像一个大球；o.col(out, nx, ny, nz) 上色
    function ball(bag, r, det, x, y, z, o) {
      const U0 = icoPos(det), sx = o.sx || 1, sy = o.sy || 1, sz = o.sz || 1, lump = o.lump || 0, bc = o.bc, bk = bc ? (o.bk == null ? .55 : o.bk) : 0, seed = (o.seed || 0) * 3.7;
      for (let i = 0; i < U0.length; i += 3) {
        const ux = U0[i], uy = U0[i + 1], uz = U0[i + 2];
        const k = r * (1 + lump * 2 * (vnoise(ux * 2.2 + uz * 1.3 + seed, uy * 2.2 - uz * .9 + seed * 1.7) - .5));
        const px = x + ux * k * sx, py = y + uy * k * sy, pz = z + uz * k * sz;
        let nx = ux / sx, ny = uy / sy, nz = uz / sz, l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        if (bc) { const bx = px - bc[0], by = py - bc[1], bz = pz - bc[2], bl = Math.hypot(bx, by, bz) || 1; nx = lerp(nx, bx / bl, bk); ny = lerp(ny, by / bl, bk); nz = lerp(nz, bz / bl, bk); l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
        bag.p.push(px, py, pz); bag.n.push(nx, ny, nz);
        o.col(_c, nx, ny, nz, px - x, py - y, pz - z); bag.c.push(_c.r, _c.g, _c.b);
      }
    }
    // 树干：沿着一条弯线的一截截圆筒，法线从轴心往外；一圈深一圈浅（bands）或者从下往上由深到浅
    function trunkTo(bag, pts, r0, r1, sides, cLo, cHi, bands) {
      const n = pts.length - 1, ca = new T3.Color(), cb = new T3.Color();
      for (let k = 0; k < n; k++) {
        const A0 = pts[k], B0 = pts[k + 1];
        let ra = lerp(r0, r1, k / n), rb = lerp(r0, r1, (k + 1) / n);
        if (bands) { ca.copy(k % 2 ? cLo : cHi); cb.copy(ca).multiplyScalar(.9); ra *= 1.07; rb *= .95; } else { ca.copy(cLo).lerp(cHi, k / n); cb.copy(cLo).lerp(cHi, (k + 1) / n); }
        for (let q = 0; q < sides; q++) {
          const a0 = q / sides * 6.2832, a1 = (q + 1) / sides * 6.2832, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
          const V = [[A0[0] + c0 * ra, A0[1], A0[2] + s0 * ra, c0, s0, ca], [B0[0] + c0 * rb, B0[1], B0[2] + s0 * rb, c0, s0, cb], [B0[0] + c1 * rb, B0[1], B0[2] + s1 * rb, c1, s1, cb], [A0[0] + c1 * ra, A0[1], A0[2] + s1 * ra, c1, s1, ca]];
          for (const i of [0, 1, 2, 0, 2, 3]) { const p = V[i]; bag.p.push(p[0], p[1], p[2]); bag.n.push(p[3] * .97, .22, p[4] * .97); bag.c.push(p[5].r, p[5].g, p[5].b); }
        }
      }
    }

    function quadN(bag, a, b, c, d, na, nb, nc, nd, ca, cb, cc, cd) {
      for (const v of [[a, na, ca], [b, nb, cb], [c, nc, cc], [a, na, ca], [c, nc, cc], [d, nd, cd]]) { bag.p.push(v[0][0], v[0][1], v[0][2]); bag.n.push(v[1][0], v[1][1], v[1][2]); bag.c.push(v[2].r, v[2].g, v[2].b); }
    }


    // ---------- 拼东西：几个袋子（每个袋子一种材质、一个网格），place() 把一样东西转个方向放到地图上 ----------
    const NOLOW = [-999, 0, 0, 0], mkBag = () => ({ p: [], n: [], c: [], u: [], l: [] });
    let S, TH, G, D, DG, RY, WB, BAGS = [];   // 家具 / 能按 A 的 / 发光 / 小贴画 / 发光贴画 / 光柱 / 墙
    const pad = (b, low) => { const n = b.p.length / 3; while (b.u.length < n * 2) b.u.push(0, 0); while (b.l.length < n * 4) b.l.push(low[0], low[1], low[2], low[3]); };
    const bakeL = b => { pad(b, NOLOW); const g = bake(b); g.setAttribute('uv', new T3.Float32BufferAttribute(b.u, 2)); g.setAttribute('aLow', new T3.Float32BufferAttribute(b.l, 4)); return g; };
    // fn 里照「自己站在原点、正面朝 +z（南）」来搭；ry 转多少；low 见 LOWV（不给 = 不会矮下去）
    function place(x, y, z, ry, low, fn, s) {
      const i0 = BAGS.map(b => { pad(b, NOLOW); return b.p.length; }), c = Math.cos(ry || 0), sn = Math.sin(ry || 0), k = s || 1;
      fn();
      BAGS.forEach((b, j) => {
        for (let i = i0[j]; i < b.p.length; i += 3) {
          const px = b.p[i] * k, pz = b.p[i + 2] * k, nx = b.n[i], nz = b.n[i + 2];
          b.p[i] = x + px * c + pz * sn; b.p[i + 1] = y + b.p[i + 1] * k; b.p[i + 2] = z - px * sn + pz * c;
          b.n[i] = nx * c + nz * sn; b.n[i + 2] = -nx * sn + nz * c;
        }
        pad(b, low || NOLOW);
      });
    }
    const _a = new T3.Color(), _b = new T3.Color(), _d = new T3.Color();
    // 圆了顶边的方块（底面中心在 x y z）：直愣愣的方块一看就是积木，顶上削一圈斜边就像家具了
    function rbox(b, w, h, d, col, x, y, z, r) {
      r = r == null ? Math.min(.035, h * .3, w * .2, d * .2) : r;
      if (tier === 'low' || r < .004) return box(b, w, h, d, col, x, y, z);
      const X = w / 2, Z = d / 2, i = X - r, j = Z - r, y1 = y + h - r, y2 = y + h;
      _a.set(col); _b.copy(_a).multiplyScalar(.84); _d.copy(_a).lerp(WHITE, .1);
      const q = (a, e, f, g, ca, cb) => quad(b, a, e, f, g, ca, ca, cb, cb);
      q([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y1, z + Z], [x - X, y1, z + Z], _b, _a); q([x + X, y, z + Z], [x + X, y, z - Z], [x + X, y1, z - Z], [x + X, y1, z + Z], _b, _a);
      q([x + X, y, z - Z], [x - X, y, z - Z], [x - X, y1, z - Z], [x + X, y1, z - Z], _b, _a); q([x - X, y, z - Z], [x - X, y, z + Z], [x - X, y1, z + Z], [x - X, y1, z - Z], _b, _a);
      q([x - X, y1, z + Z], [x + X, y1, z + Z], [x + i, y2, z + j], [x - i, y2, z + j], _d, _d); q([x + X, y1, z + Z], [x + X, y1, z - Z], [x + i, y2, z - j], [x + i, y2, z + j], _d, _d);
      q([x + X, y1, z - Z], [x - X, y1, z - Z], [x - i, y2, z - j], [x + i, y2, z - j], _d, _d); q([x - X, y1, z - Z], [x - X, y1, z + Z], [x - i, y2, z + j], [x - i, y2, z - j], _d, _d);
      q([x - i, y2, z + j], [x + i, y2, z + j], [x + i, y2, z - j], [x - i, y2, z - j], _a, _a);
      return b;
    }
    // 半径 5 厘米以下的小圆珠（珊瑚尖、按钮）用省的那种：一丛珊瑚十二颗，圆得没人看得出来、影子图还要再画一遍
    const WHITE = C('#ffffff'), seg = n => (tier === 'high' ? n : tier === 'mid' ? Math.max(6, Math.round(n * .7)) : Math.max(5, Math.round(n * .5)));
    const cyl = (b, r0, r1, h, col, x, y, z, n) => put(b, new T3.CylinderGeometry(r1, r0, h, seg(n || 14)).translate(0, h / 2, 0), col, x, y, z);
    const sph = (b, r, col, x, y, z, sx, sy, sz) => ball(b, r, tier === 'high' && r > .05 ? 2 : 1, x, y, z, { sx: sx || 1, sy: sy || 1, sz: sz || 1, col: typeof col === 'function' ? col : (o => c => c.copy(o))(C(col)) });
    const tor = (b, r, t, col, x, y, z, rx, ry, arc) => put(b, new T3.TorusGeometry(r, t, tier === 'high' ? 8 : 5, seg(22), arc || Math.PI * 2).rotateX(rx || 0).rotateY(ry || 0), col, x, y, z);
    // 一根斜着的圆棍（从 a 到 c）
    const _m4 = new T3.Matrix4(), _vx = new T3.Vector3(), _vy = new T3.Vector3(), _vz = new T3.Vector3();
    function rod(b, a, c, r, col, n) { _vy.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const l = _vy.length() || .001; _vy.divideScalar(l); _vz.set(Math.abs(_vy.x) > .8 ? 0 : 1, Math.abs(_vy.x) > .8 ? 1 : 0, 0); _vx.crossVectors(_vy, _vz).normalize(); _vz.crossVectors(_vx, _vy).normalize(); _m4.makeBasis(_vx, _vy, _vz); put(b, new T3.CylinderGeometry(r, r, l, seg(n || 8)).applyMatrix4(_m4), col, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); }
    // 竖着 / 平放的小贴画。i 是图集第几格
    const CELL = i => { const x = i % 4, y = Math.floor(i / 4), e = .004; return [x / 4 + e, 1 - (y + 1) / 4 + e, (x + 1) / 4 - e, 1 - y / 4 - e]; };
    function dquad(b, uv, P, n, tint) {
      const n0 = b.p.length / 3; while (b.u.length < n0 * 2) b.u.push(0, 0); const c = C(tint || '#ffffff'), V = [[P[0], uv[0], uv[1]], [P[1], uv[2], uv[1]], [P[2], uv[2], uv[3]], [P[3], uv[0], uv[3]]];
      for (const i of [0, 1, 2, 0, 2, 3]) { const q = V[i]; b.p.push(q[0][0], q[0][1], q[0][2]); b.n.push(n[0], n[1], n[2]); b.c.push(c.r, c.g, c.b); b.u.push(q[1], q[2]); }
    }
    const dec = (b, i, w, h, x, y, z, tint) => { const X = w / 2; dquad(b, CELL(i), [[x - X, y, z], [x + X, y, z], [x + X, y + h, z], [x - X, y + h, z]], [0, 0, 1], tint); };
    const decF = (b, i, w, d, x, y, z, tint) => { const X = w / 2, Z = d / 2; dquad(b, CELL(i), [[x - X, y, z + Z], [x + X, y, z + Z], [x + X, y, z - Z], [x - X, y, z - Z]], [0, 1, 0], tint); };
    // 光柱、地上的光斑：加亮的面片，颜色就是加多少
    const ray = (P, c0, c1) => quad(RY, P[0], P[1], P[2], P[3], c0, c0, c1, c1);

    // ---------- 贴图：墙面、地板（按这张地图的颜色现画）、16 格小贴画 ----------
    const TX = Q.tex;
    const mix = (a, b, k) => '#' + _a.set(a).lerp(_b.set(b), k).getHexString();
    // 墙、地、洞里的地各留一张画布，换地图就在原来那张上重画：丢掉的贴图会被影子那一遍翻出来再传一次（three 记着上回的 map），来回走一趟漏一张
    const tiles = {};
    const tileTex = (k, w, h, fn) => {
      let t = tiles[k]; if (t) { const c = t.image; c.width = w; fn(c.getContext('2d'), w, h); t.needsUpdate = true; return t; }   // 重设宽 = 擦干净、画笔也还原
      t = tiles[k] = canvasTex(w, h, fn); t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = Q.aniso; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter; keep.push(t); return t;
    };
    const WTH = 2.6, WH = 2.6, WT = 4.6, PH = 1.2;   // 墙贴图一张多高（宽 2 格）；外墙到木线多高、木线上面再往上化进黑里到多高；中间的墙多高
    function wallTex(style, wc, tc, ac) {
      return tileTex('wall', TX, TX, (g, w, h) => {
        const X = v => v * w / 2, Y = v => h - v * h / WTH, R = (c, x0, y0, x1, y1) => { g.fillStyle = c; g.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); };
        const ln = (c, lw, x0, y0, x1, y1) => { g.strokeStyle = c; g.lineWidth = lw * w / 512; g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x1), Y(y1)); g.stroke(); };
        const dk = k => A.shade(wc, k), r = (a, b) => hash2(a * 7 + 3, b * 13 + 5);
        R(wc, 0, 0, 2, WTH);
        // 下半截护墙板：一格格凹进去的木板
        const wains = (c) => { R(c, 0, 0, 2, .84); for (let i = 0; i < 4; i++) { const x0 = i * .5 + .07, x1 = (i + 1) * .5 - .07; R(A.shade(c, .9), x0, .2, x1, .74); R(A.shade(c, 1.05), x0 + .025, .2, x1, .715); R(c, x0 + .025, .225, x1 - .025, .715); } };
        if (style === 'paper' || style === 'dots' || style === 'stripe') {
          if (style === 'paper') for (let i = 0; i < 8; i++) { R(i % 2 ? dk(.965) : dk(1.02), i / 4, .84, (i + 1) / 4, WTH); g.fillStyle = ac; g.globalAlpha = .2; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(X(i / 4 + .125), Y(1.05 + k * .42 + (i % 2) * .21), w * .011, w * .024, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
          else if (style === 'dots') { const cs = ['#ef7d6f', '#f6c445', '#6cb7e8', '#8fcf7a', '#c79be0']; for (let i = 0; i < 46; i++) { g.fillStyle = cs[i % 5]; g.globalAlpha = .42; g.beginPath(); g.arc(X(r(i, 1) * 2), Y(.95 + r(i, 2) * 1.55), w * (.008 + r(i, 3) * .011), 0, 7); g.fill(); } g.globalAlpha = 1; }
          else for (let i = 0; i < 4; i++) { R(i % 2 ? wc : ac, i / 2, .84, (i + 1) / 2, WTH); R('rgba(0,0,0,.07)', i / 2, .84, i / 2 + .05, WTH); R('rgba(255,255,255,.12)', i / 2 + .2, .84, i / 2 + .28, WTH); }
          wains(style === 'stripe' ? mix(tc, '#5a2a22', .4) : mix('#fbf6ea', tc, style === 'dots' ? .18 : .12));
        } else if (style === 'plain') { wains(mix(ac, '#ffffff', .12)); R('rgba(255,255,255,.5)', 0, .9, 2, .915); }
        else if (style === 'plank' || style === 'log') {
          const n = style === 'log' ? 7 : 10, hh = WTH / n;
          for (let i = 0; i < n; i++) {
            const c = dk(.9 + r(i, 4) * .16);
            if (style === 'log') { const gr = g.createLinearGradient(0, Y((i + 1) * hh), 0, Y(i * hh)); gr.addColorStop(0, A.shade(c, .7)); gr.addColorStop(.3, A.shade(c, 1.08)); gr.addColorStop(.65, c); gr.addColorStop(1, A.shade(c, .55)); g.fillStyle = gr; g.fillRect(0, Y((i + 1) * hh), w, h / n + 1); } else { R(c, 0, i * hh, 2, (i + 1) * hh); R(dk(.68), 0, i * hh, 2, i * hh + .014); R('rgba(255,255,255,.16)', 0, (i + 1) * hh - .012, 2, (i + 1) * hh); }
            g.globalAlpha = .16; for (let k = 0; k < 5; k++) ln(dk(.5), 1.5, r(i, k + 9) * 2, i * hh + hh * (.2 + r(i, k) * .6), r(i, k + 9) * 2 + .4 + r(k, i) * .5, i * hh + hh * (.2 + r(i, k) * .6)); g.globalAlpha = 1;
            if (style === 'plank') { const bx = r(i, 77) * 2; R(dk(.66), bx, i * hh, bx + .01, (i + 1) * hh); }
          }
        } else if (style === 'bamboo') { for (let i = 0; i < 16; i++) { const gr = g.createLinearGradient(X(i / 8), 0, X((i + 1) / 8), 0), c = dk(.9 + r(i, 2) * .18); gr.addColorStop(0, A.shade(c, .6)); gr.addColorStop(.4, A.shade(c, 1.12)); gr.addColorStop(1, A.shade(c, .62)); g.fillStyle = gr; g.fillRect(X(i / 8), 0, X(.125) + 1, h); for (let k = 0; k < 4; k++) R(A.shade(c, .55), i / 8, .3 + k * .62 + r(i, 8) * .4, (i + 1) / 8, .325 + k * .62 + r(i, 8) * .4); } R(mix(tc, '#8a6a3a', .3), 0, .82, 2, .9); R(mix(tc, '#8a6a3a', .3), 0, 2.0, 2, 2.08); }
        else if (style === 'brick' || style === 'block' || style === 'ice') {
          const bh = style === 'brick' ? .13 : WTH / 6, bw = style === 'brick' ? .333 : .666, n = Math.round(WTH / bh); R(dk(style === 'ice' ? 1.08 : .72), 0, 0, 2, WTH);
          for (let j = 0; j < n; j++) for (let i = -1; i < 2 / bw + 1; i++) { const x0 = i * bw + (j % 2 ? bw / 2 : 0), e = style === 'brick' ? .012 : .014, k = .9 + r((i + 12) % Math.round(2 / bw), j) * .2; R(dk(k), x0 + e, j * bh + e, x0 + bw - e, (j + 1) * bh - e); R('rgba(255,255,255,' + (style === 'ice' ? .34 : .12) + ')', x0 + e, (j + 1) * bh - e * 2.4, x0 + bw - e, (j + 1) * bh - e); if (style !== 'brick') R('rgba(0,0,0,.07)', x0 + e, j * bh + e, x0 + bw - e, j * bh + e * 2.6); }
          if (style === 'brick') wains(mix(tc, '#3a2c28', .25));
          if (style === 'block') { R(dk(.8), 0, 1.5, 2, 1.76); g.strokeStyle = dk(1.16); g.lineWidth = w * .009; for (let i = 0; i < 4; i++) { g.beginPath(); for (let k = 0; k <= 10; k++) { const a = k * .62, q = .1 - k * .008; g[k ? 'lineTo' : 'moveTo'](X(i * .5 + .25 + Math.cos(a) * q), Y(1.63 + Math.sin(a) * q)); } g.stroke(); } }
        } else if (style === 'panel' || style === 'metal') {
          const me = style === 'metal';
          for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x0 = i, y0 = j * 1.3; R(dk(.8), x0, y0, x0 + 1, y0 + 1.3); R(dk(1.04), x0 + .012, y0 + .016, x0 + .988, y0 + 1.288); R(dk(.96 + r(i, j) * .06), x0 + .03, y0 + .03, x0 + .988, y0 + 1.27); if (me) [[.08, .1], [.92, .1], [.08, 1.2], [.92, 1.2]].forEach(q => { g.fillStyle = dk(.7); g.beginPath(); g.arc(X(x0 + q[0]), Y(y0 + q[1]), w * .011, 0, 7); g.fill(); g.fillStyle = dk(1.3); g.beginPath(); g.arc(X(x0 + q[0]) - 1, Y(y0 + q[1]) - 1, w * .006, 0, 7); g.fill(); }); }
          if (me) { for (let i = 0; i < 9; i++) ln('rgba(20,14,12,.1)', 5, r(i, 1) * 2, 2.6 * r(i, 2), r(i, 1) * 2 + .02, 2.6 * r(i, 2) - .5); }
          else { R(ac, 0, .98, 2, 1.08); R(A.shade(ac, 1.25), 0, 1.055, 2, 1.08); R(dk(.86), 0, 0, 2, .16); }
        }
        // 一层很淡的颗粒，免得太「塑料」
        g.globalAlpha = .05; for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(r(i, 21) * w, r(i, 22) * h, 2, 2); } g.globalAlpha = 1;
      });
    }
    function floorTex(style, c1, c2, ac) {
      return tileTex('floor', TX, TX, (g, w) => {
        const X = v => v * w / 2, R = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(X(x), X(y), X(a), X(b)); }, r = (a, b) => hash2(a * 11 + 1, b * 5 + 7), lw = w / 512;
        const grain = (x, y, a, b, n, sd, hor) => { g.save(); g.beginPath(); g.rect(X(x), X(y), X(a), X(b)); g.clip(); g.globalAlpha = .13; g.strokeStyle = '#5a3414'; g.lineWidth = 1.6 * lw; for (let i = 0; i < n; i++) { const q = r(i, sd); g.beginPath(); if (hor) { g.moveTo(X(x + a * r(i, sd + 3) * .7), X(y + b * q)); g.quadraticCurveTo(X(x + a * .5), X(y + b * q) + 5 * lw, X(x + a * (.4 + r(i, sd + 5) * .6)), X(y + b * q)); } else { g.moveTo(X(x + a * q), X(y)); g.lineTo(X(x + a * q) + 3 * lw, X(y + b)); } g.stroke(); } g.restore(); };
        R(c2, 0, 0, 2, 2);
        if (style === 'wood' || style === 'court') {
          for (let j = 0; j < 8; j++) { let x = -r(j, 1) * .9; for (let i = 0; x < 2; i++) { const L = .8 + r(i, j + 20) * .7, c = A.shade(mix(c1, c2, r(i, j)), .93 + r(i + 5, j) * .12); [x, x + 2].forEach(q => { if (q > 2) return; R(c, q, j * .25, L, .25); grain(q, j * .25, L, .25, 5, i * 7 + j, true); R('rgba(60,30,10,.34)', q, j * .25, .011, .25); }); x += L; if (x > 2 - .2 && x < 2) { /* 右边留一小条：接着画 */ } } R('rgba(60,30,10,.3)', 0, j * .25, 2, .011); R('rgba(255,255,255,.13)', 0, j * .25 + .011, 2, .01); }
        } else if (style === 'parquet') { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const hor = (i + j) % 2; for (let k = 0; k < 4; k++) { const c = A.shade(mix(c1, c2, r(i * 4 + k, j)), .95 + r(i, j * 4 + k) * .09), x = i * .5 + (hor ? 0 : k * .125), y = j * .5 + (hor ? k * .125 : 0); R(c, x, y, hor ? .5 : .125, hor ? .125 : .5); R('rgba(60,30,10,.26)', x, y, hor ? .5 : .008, hor ? .008 : .5); } } }
        else if (style === 'tile' || style === 'check') { const n = 4, e = .012; R(A.shade(c2, .84), 0, 0, 2, 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = style === 'check' ? ((i + j) % 2 ? c1 : c2) : A.shade(c1, .97 + r(i, j) * .05); R(c, i * .5 + e, j * .5 + e, .5 - e * 2, .5 - e * 2); R('rgba(255,255,255,.3)', i * .5 + e, j * .5 + e, .5 - e * 2, .014); } }
        else if (style === 'stone') { R(A.shade(c2, .74), 0, 0, 2, 2); for (let j = 0; j < 4; j++) { let x = (j % 2) * -.22; for (let i = 0; i < 4; i++) { const L = .5 + (r(i, j) - .5) * .12, c = A.shade(mix(c1, c2, r(i, j + 9)), .93 + r(i + 3, j) * .13); [x, x + 2].forEach(q => { if (q > 2) return; g.fillStyle = c; A.rr(g, X(q + .014), X(j * .5 + .014), X(L - .028), X(.5 - .028), X(.05)); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; A.rr(g, X(q + .014), X(j * .5 + .014), X(L - .028), X(.03), X(.015)); g.fill(); }); x += L; } if (x < 2) { g.fillStyle = A.shade(c1, .95); g.fillRect(X(x + .014), X(j * .5 + .014), X(Math.max(.02, 2 - x - (j % 2) * .22 - .028)), X(.472)); } } }
        else if (style === 'metal') { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { R(A.shade(c2, .7), i, j, 1, 1); R(A.shade(c1, .97 + r(i, j) * .06), i + .012, j + .012, .976, .976); g.strokeStyle = A.shade(c1, .86); g.lineWidth = 4 * lw; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const px = X(i + .18 + a * .16), py = X(j + .18 + b * .16), d = X(.04), s = (a + b) % 2 ? 1 : -1; g.beginPath(); g.moveTo(px - d * s, py - d); g.lineTo(px + d * s, py + d); g.stroke(); } [[.07, .07], [.93, .07], [.07, .93], [.93, .93]].forEach(q => { g.fillStyle = A.shade(c1, .72); g.beginPath(); g.arc(X(i + q[0]), X(j + q[1]), 6 * lw, 0, 7); g.fill(); }); } }
        else if (style === 'asphalt') { R(c1, 0, 0, 2, 2); for (let i = 0; i < 1500; i++) { g.globalAlpha = .13; g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(r(i, 1) * w, r(i, 2) * w, 3 * lw, 3 * lw); } g.globalAlpha = 1; [0, 1].forEach(i => { R('rgba(0,0,0,.14)', i, 0, .012, 2); R('rgba(0,0,0,.14)', 0, i, 2, .012); }); }
        else if (style === 'marble') { R(A.shade(c2, .8), 0, 0, 2, 2); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { R((i + j) % 2 ? c1 : c2, i + .008, j + .008, .984, .984); g.save(); g.beginPath(); g.rect(X(i + .01), X(j + .01), X(.98), X(.98)); g.clip(); g.strokeStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 5; k++) { g.lineWidth = (1 + r(k, i) * 3) * lw; g.beginPath(); g.moveTo(X(i + r(k, j) - .3), X(j)); g.bezierCurveTo(X(i + r(k, 4)), X(j + .3), X(i + r(k, 5)), X(j + .7), X(i + r(k, 6) + .3), X(j + 1)); g.stroke(); } g.restore(); } }
        g.globalAlpha = .045; for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(r(i, 31) * w, r(i, 32) * w, 3 * lw, 3 * lw); } g.globalAlpha = 1;
      });
    }
    // 小贴画图集（4 × 4）：0 旗子上的徽 1 海岛画 2 灯塔画 3 地图 4 钟面 5 黑板 6 屏幕曲线 7 屏幕声波 8 窗外 9 花的海报 10 贝壳 11 价目牌 12 木箱 13 喇叭布 14 孩子的画 15 地毯花
    function emblem(g, k, c1, c2) {
      g.fillStyle = c1; g.strokeStyle = c1; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
      const P = (pts, close) => { g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); if (close) g.closePath(); }, arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a == null ? 0 : a, b == null ? 7 : b); };
      switch (k) {
        case 'wave': [-26, 4, 34].forEach(y => { g.beginPath(); for (let i = 0; i <= 24; i++) g[i ? 'lineTo' : 'moveTo'](-50 + i * 4.2, y + Math.sin(i * .78) * 10); g.stroke(); }); break;
        case 'crayon': g.save(); g.rotate(.6); g.fillRect(-13, -26, 26, 70); P([[-13, -30], [13, -30], [0, -58]], 1); g.fill(); g.fillStyle = c2; g.fillRect(-13, -8, 26, 6); g.fillRect(-13, 26, 26, 6); g.restore(); break;
        case 'leaf': g.beginPath(); g.moveTo(0, 56); g.quadraticCurveTo(-58, 10, 0, -56); g.quadraticCurveTo(58, 10, 0, 56); g.fill(); g.strokeStyle = c2; g.lineWidth = 5; P([[0, 50], [0, -34]]); g.stroke(); [-14, 8, 28].forEach(y => { P([[-20, y - 14], [0, y + 4], [20, y - 14]]); g.stroke(); }); break;
        case 'book': P([[0, -24], [-52, -38], [-52, 30], [0, 46], [52, 30], [52, -38]], 1); g.fill(); g.strokeStyle = c2; g.lineWidth = 5; P([[0, -22], [0, 44]]); g.stroke(); [-12, 6].forEach(y => { P([[-40, y - 4], [-12, y + 4]]); g.stroke(); P([[40, y - 4], [12, y + 4]]); g.stroke(); }); break;
        case 'atom': g.lineWidth = 6; [0, 1.05, 2.1].forEach(a => { g.beginPath(); g.ellipse(0, 0, 54, 20, a, 0, 7); g.stroke(); }); arc(0, 0, 11); g.fill(); break;
        case 'star': g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .6283 - 1.5708, r = i % 2 ? 24 : 56; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); break;
        case 'gear': for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * .785); g.fillRect(-10, -56, 20, 24); g.restore(); } arc(0, 0, 40); g.fill(); g.fillStyle = c2; arc(0, 0, 16); g.fill(); break;
        case 'cake': g.fillRect(-46, 0, 92, 42); g.fillRect(-32, -28, 64, 28); g.fillRect(-4, -52, 8, 22); g.fillStyle = c2; g.fillRect(-46, 14, 92, 7); arc(0, -57, 7); g.fill(); break;
        case 'paw': arc(0, 20, 27); g.fill(); [[-34, -12], [-12, -34], [12, -34], [34, -12]].forEach(q => { arc(q[0], q[1], 12); g.fill(); }); break;
        case 'road': P([[-20, -54], [20, -54], [50, 54], [-50, 54]], 1); g.fill(); g.fillStyle = c2; [-42, -14, 18].forEach((y, i) => g.fillRect(-4 - i, y, 8 + i * 2, 18 + i * 3)); break;
        case 'cup': P([[-32, -48], [32, -48], [24, 4], [-24, 4]], 1); g.fill(); g.fillRect(-6, 4, 12, 26); g.fillRect(-26, 30, 52, 14); g.lineWidth = 7; arc(-34, -26, 14, 1.2, 5); g.stroke(); arc(34, -26, 14, -2, 1.9); g.stroke(); break;
        case 'snow': g.lineWidth = 7; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * 1.0472); P([[0, 0], [0, -54]]); g.stroke(); P([[-13, -46], [0, -32], [13, -46]]); g.stroke(); g.restore(); } break;
        case 'sun': arc(0, 0, 25); g.fill(); for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * .5236); P([[-6, -33], [6, -33], [0, -56]], 1); g.fill(); g.restore(); } break;
        case 'hush': g.lineWidth = 8; [18, 34, 50].forEach(r => { arc(-14, 0, r, -.7, .7); g.stroke(); }); g.lineWidth = 12; P([[-44, 46], [44, -46]]); g.stroke(); break;
        default: for (let i = -2; i <= 2; i++) { g.save(); g.translate(0, 40); g.rotate(i * .36); g.beginPath(); g.ellipse(0, -44, 11, 46, 0, 0, 7); g.fill(); g.restore(); } g.fillRect(-18, 34, 36, 14);   // 贝壳：休息站、回声
      }
    }
    function atlasTex(ac, em, bg) {
      const t = canvasTex(Q.atlas, Q.atlas, (g, W0) => {
        const s = W0 / 4 / 256, cell = (i, fn) => { g.save(); g.translate(i % 4 * W0 / 4, Math.floor(i / 4) * W0 / 4); g.scale(s, s); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); fn(); g.restore(); };
        const F = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, cir = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, r = (a, b) => hash2(a, b);
        const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.closePath(); g.fill(); };
        const grad = (y0, y1, a, b, x, w) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x || 0, y0, w || 256, y1 - y0); };
        cell(0, () => { F(ac, 0, 0, 256, 256); F(A.shade(ac, .8), 0, 0, 16, 256); F(A.shade(ac, .8), 240, 0, 16, 256); F('#f7e7b8', 22, 0, 6, 256); F('#f7e7b8', 228, 0, 6, 256); cir('#fff6dc', 128, 122, 78); g.translate(128, 122); emblem(g, em, A.shade(ac, .82), '#fff6dc'); });
        const isle = () => { grad(0, 150, '#79c4ee', '#d9f0f6'); cir('#fff3c4', 190, 52, 22); grad(150, 256, '#3fa0cf', '#2b7cb0'); g.fillStyle = '#f2dfa8'; g.beginPath(); g.ellipse(118, 176, 92, 24, 0, 0, 7); g.fill(); g.fillStyle = '#6cb85a'; g.beginPath(); g.ellipse(112, 160, 62, 34, 0, Math.PI, 0); g.fill(); };
        cell(1, () => { isle(); g.strokeStyle = '#7a5230'; g.lineWidth = 8; g.beginPath(); g.moveTo(84, 150); g.quadraticCurveTo(78, 110, 98, 84); g.stroke(); for (let i = 0; i < 5; i++) { g.save(); g.translate(98, 84); g.rotate(-1.5 + i * .75); g.fillStyle = '#3f9a4a'; g.beginPath(); g.ellipse(0, -26, 8, 28, 0, 0, 7); g.fill(); g.restore(); } });
        cell(2, () => { grad(0, 160, '#f6b77a', '#fbe3b6'); cir('#fff0c0', 74, 120, 26); grad(160, 256, '#5b87b8', '#35608f'); poly('#6a5f56', [[120, 200], [236, 200], [214, 158], [146, 158]]); poly('#fbf6ec', [[162, 160], [198, 160], [192, 62], [168, 62]]); F('#d9534f', 165, 92, 30, 18); F('#d9534f', 163, 128, 34, 18); F('#4a4f5a', 164, 46, 32, 16); poly('#d9534f', [[160, 46], [200, 46], [180, 26]]); });
        cell(3, () => { F('#efe0b6', 0, 0, 256, 256); F('#8cc7de', 12, 12, 232, 232); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 14 + i * 7.2; g.fillStyle = ['#8fce74', '#e9d28a', '#c8e0a0'][i % 3]; g.beginPath(); g.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q * .86, 13 + r(i, 1) * 8, 9 + r(i, 2) * 7, r(i, 3) * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(90,70,40,.5)'; g.lineWidth = 2; g.stroke(); } g.setLineDash([7, 6]); g.strokeStyle = '#d0564c'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 14 + i * 7.2; g[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * q, 128 + Math.sin(a) * q * .86); } g.stroke(); g.setLineDash([]); });
        cell(4, () => { F('#ffffff', 0, 0, 256, 256); cir(A.shade(ac, .8), 128, 128, 122); cir('#fffdf4', 128, 128, 106); g.fillStyle = '#3a3a48'; g.font = '800 30px "Baloo 2", Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) g.fillText(i, 128 + Math.sin(i * .5236) * 84, 131 - Math.cos(i * .5236) * 84); g.strokeStyle = '#3a3a48'; g.lineCap = 'round'; g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(94, 98); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(168, 72); g.stroke(); cir('#d0564c', 128, 128, 10); });
        cell(5, () => { F('#2f6b52', 0, 0, 256, 256); for (let i = 0; i < 26; i++) { g.globalAlpha = .06; F('#ffffff', r(i, 1) * 200, r(i, 2) * 240, 80, 8); } g.globalAlpha = 1; g.strokeStyle = '#f4f6ee'; g.lineWidth = 6; g.lineCap = 'round'; g.font = '800 56px "Baloo 2", Nunito, sans-serif'; g.fillStyle = '#f7f3d8'; g.fillText('A B C', 34, 76); g.beginPath(); for (let i = 0; i < 30; i++) g[i ? 'lineTo' : 'moveTo'](30 + i * 6.6, 128 + Math.sin(i * .7) * 9); g.stroke(); g.fillStyle = '#ffd66b'; g.fillText('1 2 3', 34, 206); g.strokeStyle = '#f7a3b8'; g.beginPath(); g.arc(206, 190, 24, 0, 7); g.stroke(); });
        const scr = (c) => { grad(0, 256, A.shade(c, .5), A.shade(c, .3)); g.strokeStyle = 'rgba(255,255,255,.09)'; g.lineWidth = 2; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); } };
        cell(6, () => { scr('#2d9ab8'); g.strokeStyle = '#8ff5e0'; g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= 8; i++) g[i ? 'lineTo' : 'moveTo'](18 + i * 27, 190 - i * 10 - r(i, 4) * 60); g.stroke(); for (let i = 0; i < 6; i++) F(i % 2 ? '#ffd166' : '#6fe0ff', 24 + i * 38, 246 - 20 - r(i, 9) * 46, 22, 20 + r(i, 9) * 46); });
        cell(7, () => { scr('#5a4fb0'); for (let i = 0; i < 22; i++) { const h = 14 + Math.abs(Math.sin(i * .9) * Math.cos(i * .31)) * 170; F(i % 3 ? '#ff9bd0' : '#ffe27a', 14 + i * 10.6, 128 - h / 2, 6, h); } });
        cell(8, () => { grad(0, 176, '#8ed2f6', '#eaf8fb'); [[60, 60, 1], [176, 92, .8], [120, 34, .6]].forEach(q => { [[-26, 6, 18], [0, 0, 26], [28, 7, 19]].forEach(c => cir('rgba(255,255,255,.92)', q[0] + c[0] * q[2], q[1] + c[1] * q[2], c[2] * q[2])); }); grad(176, 256, '#5fb4dc', '#9adbe8'); poly('#8cc98a', [[0, 182], [0, 160], [40, 146], [92, 170], [120, 182]]); });
        cell(9, () => { F('#fff4dc', 0, 0, 256, 256); F(ac, 0, 0, 256, 12); F(ac, 0, 244, 256, 12); [[88, 112, '#ef7d6f'], [172, 92, '#f6c445'], [132, 168, '#7fb8ea']].forEach(q => { g.strokeStyle = '#5da35a'; g.lineWidth = 7; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(128, 238); g.stroke(); for (let i = 0; i < 6; i++) cir(q[2], q[0] + Math.cos(i * 1.047) * 22, q[1] + Math.sin(i * 1.047) * 22, 15); cir('#fff8e0', q[0], q[1], 13); }); });
        cell(10, () => { F('#fffaf2', 0, 0, 256, 256); cir(mix(ac, '#ffffff', .72), 128, 128, 112); g.translate(128, 134); g.scale(1.25, 1.25); emblem(g, 'shell', '#ff8a70', '#fff'); });
        cell(11, () => { F('#4a3626', 0, 0, 256, 256); F('#5d4531', 10, 10, 236, 236); g.fillStyle = '#ffe9b0'; [56, 112, 168].forEach((y, i) => { F('#ffe9b0', 34, y, 88 + i * 12, 14); cir('#ffcf4a', 206, y + 7, 16); cir('#f0b030', 206, y + 7, 10); }); });
        cell(12, () => { F('#b98a56', 0, 0, 256, 256); for (let i = 0; i < 5; i++) { F(A.shade('#b98a56', .9 + r(i, 3) * .16), 0, i * 51, 256, 49); } F('#8d6238', 0, 0, 26, 256); F('#8d6238', 230, 0, 26, 256); F('#8d6238', 0, 0, 256, 26); F('#8d6238', 0, 230, 256, 26); g.strokeStyle = '#8d6238'; g.lineWidth = 26; g.beginPath(); g.moveTo(20, 236); g.lineTo(236, 20); g.stroke(); });
        cell(13, () => { F('#5b5f78', 0, 0, 256, 256); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 3; for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 200, 256); g.stroke(); } g.strokeStyle = '#d9c79a'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 90); g.lineTo(256, 150); g.moveTo(0, 190); g.lineTo(256, 80); g.stroke(); g.translate(128, 128); g.scale(.8, .8); emblem(g, 'hush', '#e8dcc0', '#5b5f78'); });
        cell(14, () => { F('#ffffff', 0, 0, 256, 256); grad(0, 120, '#cfeaff', '#ffffff'); F('#9ad66e', 0, 196, 256, 60); poly('#ef7d6f', [[60, 120], [168, 120], [114, 64]]); F('#ffe08a', 76, 120, 76, 78); F('#8a5a3a', 100, 152, 26, 46); cir('#ffcf4a', 212, 46, 24); g.strokeStyle = '#5b4a8a'; g.lineWidth = 7; g.beginPath(); g.arc(206, 140, 15, 0, 7); g.moveTo(206, 156); g.lineTo(206, 196); g.moveTo(186, 172); g.lineTo(226, 172); g.stroke(); });
        cell(15, () => { const c = bg; F(c, 0, 0, 256, 256); cir(A.shade(c, 1.22), 128, 128, 112); cir(c, 128, 128, 96); for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * .5236); g.fillStyle = i % 2 ? '#fff3d0' : A.shade(c, 1.3); g.beginPath(); g.ellipse(0, -62, 14, 28, 0, 0, 7); g.fill(); g.restore(); } cir('#fff3d0', 128, 128, 30); cir(A.shade(c, .8), 128, 128, 18); });
      });
      t.anisotropy = Q.aniso; own.push(t); return t;
    }



    const MARK_OF = { hello: 'anchor', crayon: 'crayon', farm: 'scarecrow', school: 'bell', lab: 'telescope', circus: 'balloon', clock: 'clock', party: 'gift', jungle: 'totem', city: 'light', sports: 'trophy', snow: 'snowman', ruins: 'stone' };
    function markInto(bag, kind, x, y, z) {
      const part = (g, col, px, py, pz) => put(bag, g, col, x + (px || 0), y + (py || 0), z + (pz || 0));
      const pb = (w, h, d, col, px, py, pz) => box(bag, w, h, d, col, x + (px || 0), y + (py || 0), z + (pz || 0));
      const base = () => pb(.74, .22, .74, topSide('#dfe6ea', '#b4c0c8'));
      switch (kind) {
        case 'anchor': base(); part(new T3.TorusGeometry(.25, .06, 6, 14, Math.PI).rotateZ(Math.PI), '#546e7a', 0, .58); part(new T3.CylinderGeometry(.05, .05, .7, 6), '#546e7a', 0, .63); part(new T3.TorusGeometry(.1, .04, 6, 12), '#546e7a', 0, 1.03); break;
        case 'crayon': {
          // 一盒大蜡笔：黄绿色的纸盒（前面一块蓝色的标签），里面插着四支高高低低的蜡笔——圆笔杆、一圈深色的包装纸、圆锥形的蜡笔头
          pb(.78, .5, .4, byY('#7cc24a', '#a6dd6a', 0, .5), 0, 0, 0); pb(.5, .26, .02, '#42a5f5', 0, .12, .205);
          [['#ef5350', -.27, .95], ['#ffca28', -.09, 1.15], ['#42a5f5', .09, .85], ['#ab47bc', .27, 1.05]].forEach(([c, ox, hh]) => {
            part(new T3.CylinderGeometry(.085, .085, hh, 10).translate(0, hh / 2, 0), c, ox, .1, 0);
            part(new T3.CylinderGeometry(.088, .088, hh * .4, 10).translate(0, hh * .45, 0), A.shade(c, .72), ox, .1, 0);
            part(new T3.ConeGeometry(.085, .2, 10).translate(0, .1, 0), c, ox, .1 + hh, 0);
          });
          break;
        }
        case 'scarecrow': part(new T3.CylinderGeometry(.04, .04, 1.3, 5).translate(0, .65, 0), '#8a5a33'); pb(.8, .06, .06, '#8a5a33', 0, .95); part(new T3.SphereGeometry(.17, 8, 6), '#f5d7a1', 0, 1.3); part(new T3.ConeGeometry(.25, .22, 8), '#e8c35a', 0, 1.48); pb(.4, .4, .2, '#e57373', 0, .52); break;
        case 'bell': pb(.08, 1.2, .08, '#6d4c41', -.3); pb(.08, 1.2, .08, '#6d4c41', .3); pb(.7, .08, .1, '#6d4c41', 0, 1.2); part(new T3.ConeGeometry(.2, .3, 12).translate(0, -.15, 0), '#ffca28', 0, 1.18); break;
        case 'telescope': part(new T3.CylinderGeometry(.03, .03, .8, 5).translate(0, .4, 0).rotateZ(.25), '#546e7a', .1); part(new T3.CylinderGeometry(.03, .03, .8, 5).translate(0, .4, 0).rotateZ(-.25), '#546e7a', -.1); part(new T3.CylinderGeometry(.09, .12, .8, 10).rotateZ(-.9), '#eceff1', .05, .9); break;
        case 'balloon': [['#e53935', -.2, 1.1], ['#fdd835', .15, 1.25], ['#1e88e5', .02, .95]].forEach(([c, px, py]) => { part(new T3.SphereGeometry(.17, 10, 8).scale(1, 1.2, 1), c, px, py); part(new T3.CylinderGeometry(.008, .008, py, 3).translate(0, py / 2, 0), '#555555', px * .3, 0); }); pb(.2, .12, .2, '#8d6e63'); break;
        case 'clock': part(new T3.CylinderGeometry(.06, .08, 1.3, 8).translate(0, .65, 0), '#37474f'); part(new T3.CylinderGeometry(.3, .3, .1, 20).rotateX(Math.PI / 2), '#fffdf5', 0, 1.45); part(new T3.TorusGeometry(.3, .045, 6, 20), '#b8862b', 0, 1.45); [1, -1].forEach(d => { pb(.03, .2, .02, '#37474f', 0, 1.45, .06 * d); pb(.14, .03, .02, '#37474f', .06 * d, 1.44, .06 * d); }); break;   // 两面都有指针：镜头会转到背后
        case 'gift': pb(.7, .6, .7, '#ff80ab'); pb(.72, .1, .15, '#ffd54f', 0, .25); pb(.15, .62, .72, '#ffd54f'); part(new T3.TorusGeometry(.12, .04, 6, 12), '#ffd54f', -.1, .68); part(new T3.TorusGeometry(.12, .04, 6, 12), '#ffd54f', .1, .68); break;
        case 'totem': {
          // 动物岛的木图腾：三节圆木，每节刻着一张动物的脸（白眼圈、黑眼珠、一张嘴或一个尖嘴，脸的颜色各不一样），最上面张着一对木翅膀
          [['#a0714a', '#e57373', 0], ['#8d6040', '#4fc3f7', .44], ['#a87a50', '#ffd54f', .88]].forEach(([wc, fc, py], k) => {
            part(new T3.CylinderGeometry(.22, .24, .44, 10).translate(0, .22, 0), byY(A.shade(wc, .8), wc, 0, .44), 0, py);
            pb(.3, .1, .03, fc, 0, py + .24, .21);
            [-1, 1].forEach(sd => { part(new T3.CylinderGeometry(.065, .065, .03, 10).rotateX(Math.PI / 2), '#ffffff', sd * .09, py + .29, .22); part(new T3.CylinderGeometry(.032, .032, .03, 8).rotateX(Math.PI / 2), '#2b211a', sd * .09, py + .29, .235); });
            if (k === 1) part(new T3.ConeGeometry(.05, .14, 6).rotateX(Math.PI / 2), '#ffb300', 0, py + .18, .27); else pb(.14, .04, .02, '#3a2a1e', 0, py + .1, .225);
          });
          [-1, 1].forEach(sd => part(new T3.BoxGeometry(.5, .07, .16).rotateZ(sd * -.35), '#6d4121', sd * .38, 1.32, 0));
          part(new T3.ConeGeometry(.18, .2, 10).translate(0, .1, 0), '#43a047', 0, 1.32);
          break;
        }
        case 'light': part(new T3.CylinderGeometry(.04, .05, 1.2, 6).translate(0, .6, 0), '#455a64'); pb(.24, .6, .2, '#263238', 0, 1.1); [['#e53935', 1.58], ['#fdd835', 1.4], ['#43a047', 1.22]].forEach(([c, py]) => [.1, -.1].forEach(d => part(new T3.SphereGeometry(.06, 8, 6), c, 0, py, d))); break;
        case 'trophy': base(); part(new T3.CylinderGeometry(.08, .12, .3, 10).translate(0, .15, 0), '#ffca28', 0, .22); part(new T3.CylinderGeometry(.26, .1, .38, 14).translate(0, .19, 0), '#ffca28', 0, .52); part(new T3.TorusGeometry(.1, .03, 6, 10), '#ffca28', .28, .75); part(new T3.TorusGeometry(.1, .03, 6, 10), '#ffca28', -.28, .75); break;
        case 'snowman': part(new T3.SphereGeometry(.32, 12, 10), '#ffffff', 0, .3); part(new T3.SphereGeometry(.23, 12, 10), '#ffffff', 0, .78); part(new T3.ConeGeometry(.04, .2, 6).rotateX(Math.PI / 2), '#ff7043', 0, .8, .26); part(new T3.CylinderGeometry(.16, .16, .22, 10), '#37474f', 0, 1.08); part(new T3.TorusGeometry(.2, .05, 6, 14).rotateX(Math.PI / 2), '#e53935', 0, .6); break;
        case 'stone': {
          // 古老的立石：圆了角的高石头（有点歪），正面刻着几道浅浅的古文字，头上和脚下长着苔藓
          const sc = leafC('#8a857a', '#aaa496', '#cdc7b8');
          ball(bag, .3, 1, x, y + .72, z, { sx: 1.05, sy: 2.6, sz: .62, lump: .07, col: sc, seed: Math.round(x * 3 + z) });
          ball(bag, .2, 1, x + .03, y + 1.42, z, { sx: 1.2, sy: .5, sz: .9, lump: .2, col: leafC('#4f6f3c', '#6f8f4a', '#93b46a'), seed: Math.round(x + z * 5) });
          [[.0, .95, .22], [-.06, .78, .16], [.05, .62, .2], [-.02, .46, .14]].forEach(([ox, oy, wd]) => pb(wd, .03, .02, '#6a6458', ox, oy, .19));
          ball(bag, .26, 1, x, y + .04, z + .04, { sx: 1.6, sy: .3, sz: 1.2, lump: .25, col: leafC('#4f6f3c', '#6f8f4a', '#8fb064'), seed: 3 });
          break;
        }
        case 'statue': {
          // 石头的守护鸟：两层的石座上蹲着一只收着翅膀的大鸟（圆身子、圆脑袋、短短的尖嘴），石头上一块块苔藓
          const sc = leafC('#8f8a80', '#b6b0a2', '#dcd6c8'), mc = leafC('#4f6f3c', '#6f8f4a', '#8fb064');
          pb(.78, .22, .78, topSide('#c9c2b2', '#9d968a')); pb(.6, .22, .6, topSide('#d4cdbd', '#a8a194'), 0, .22);
          ball(bag, .3, 2, x, y + .78, z, { sy: 1.15, sz: .9, lump: .05, col: sc, seed: 11 });
          ball(bag, .2, 2, x, y + 1.2, z + .04, { lump: .04, col: sc, seed: 12 });
          part(new T3.ConeGeometry(.06, .16, 6).rotateX(Math.PI / 2), '#a79f8f', 0, 1.18, .25);
          [-1, 1].forEach(sd => { ball(bag, .2, 1, x + sd * .24, y + .8, z - .02, { sx: .45, sy: 1.15, sz: .95, lump: .06, col: sc, seed: 13 + sd }); pb(.05, .05, .02, '#3a362f', sd * .08, 1.24, .2); });
          ball(bag, .1, 1, x + .16, y + .48, z + .2, { sx: 1.4, sy: .5, lump: .3, col: mc, seed: 15 });
          ball(bag, .08, 1, x - .12, y + 1.36, z, { sx: 1.3, sy: .45, lump: .3, col: mc, seed: 16 });
          break;
        }
        case 'fountain': part(new T3.CylinderGeometry(.48, .54, .26, 16).translate(0, .13, 0), topSide('#e3eaee', '#b8c4cc')); part(new T3.CylinderGeometry(.4, .4, .05, 16), '#59c9ee', 0, .26); part(new T3.CylinderGeometry(.06, .09, .6, 8).translate(0, .3, 0), '#cfd8dc', 0, .2); part(new T3.SphereGeometry(.1, 8, 6), '#e3eaee', 0, .84); break;
        case 'boat': {
          // 小木船：船身两头翘、白色船舷、一根桅杆一面小帆
          const hull = new T3.CylinderGeometry(.34, .2, .3, 10, 1).scale(1.5, 1, .8).translate(0, .1, 0);
          part(hull, byY('#a9744a', '#c98e5c', -.05, .25)); part(new T3.TorusGeometry(.33, .035, 5, 14).rotateX(Math.PI / 2).scale(1.5, 1, .8), '#fffaf0', 0, .25);
          part(new T3.CylinderGeometry(.022, .028, 1.05, 5).translate(0, .52, 0), '#6d4121', -.05, .2);
          const sc = C('#fffdf5'), sc2 = C('#ffe9c9');
          tri(bag, [x - .03, y + 1.2, z], [x - .03, y + .42, z], [x + .5, y + .46, z], sc, sc2, sc); tri(bag, [x - .03, y + 1.2, z], [x + .5, y + .46, z], [x - .03, y + .42, z], sc, sc, sc2);
          pb(.18, .1, .05, '#e53935', -.14, 1.2);
          break;
        }
        default: pb(.6, .5, .6, topSide('#dfe6ea', '#b4c0c8')); part(new T3.OctahedronGeometry(.24, 0), '#ffc53d', 0, .8);
      }
    }



    // ---------- 家具：每样一个函数，站在原点、正面朝 +z；由 place() 放到地图上 ----------
    const BOOKC = ['#c4574c', '#3f7fa8', '#d9a13c', '#5b9a5e', '#8a6bb0', '#d07a4a', '#4a5f86', '#b04f72', '#e4d6b4', '#3e8f8a'];
    const LEAF = ['#4f9a52', '#62ad58', '#3f8750', '#79b860'];
    let WOOD = '#a9743f', WOOD2 = '#8a5a30';
    const K = {
      // 书柜：n 格宽
      shelf(n, s) {
        const w = n - .06, h = 1.72, d = .4, z0 = -.28, x0 = -(n - 1) / 2 - .5 + .03;
        box(S, w, h, .04, A.shade(WOOD, .72), x0 + w / 2, 0, z0 - d / 2 + .02); rbox(S, w + .05, .07, d + .05, WOOD, x0 + w / 2, h, z0);
        for (let i = 0; i <= n; i++) box(S, .05, h, d, i % n ? A.shade(WOOD, .92) : WOOD, x0 + Math.max(.025, Math.min(w - .025, i * w / n)), 0, z0);
        [0, .1, .53, .96, 1.39].forEach((y, i) => box(S, w - .04, i ? .035 : .1, d - .02, i ? A.shade(WOOD, 1.06) : WOOD2, x0 + w / 2, y, z0));
        for (let c = 0; c < n; c++) for (let r = 0; r < 4; r++) {
          let x = x0 + c * w / n + .06; const x1 = x0 + (c + 1) * w / n - .06, y = [.135, .565, .995, 1.425][r], hm = r === 3 ? .25 : .36; let k = 0;
          const prop = rnd(c, r, s) < .28 && r < 3, px = x + .12 + rnd(r, c, s + 3) * .3;
          while (x < x1 - .05) {
            const bw = .045 + rnd(k, r + c * 7, s) * .04, bh = hm * (.68 + rnd(k, r + 9 * c, s + 1) * .3);
            if (prop && x > px && x < px + .26) { if (k < 90) { const t = Math.floor(rnd(c, r, s + 5) * 4); if (t === 0) sph(S, .09, '#5aa7d6', px + .15, y + .12, z0 + .02); else if (t === 1) { cyl(S, .06, .045, .12, '#d98a5a', px + .15, y, z0, 10); sph(S, .085, LEAF[c % 4], px + .15, y + .17, z0); } else if (t === 2) { cyl(S, .03, .07, .14, '#f2c14e', px + .15, y + .04, z0, 10); box(S, .1, .04, .08, WOOD2, px + .15, y, z0); } else rbox(S, .2, .13, .2, BOOKC[(c + r) % 10], px + .15, y, z0); k = 90; } x += .05; continue; }
            if (rnd(k, c, s + r) > .1) box(S, bw, bh, .24 + rnd(k, 2, s) * .06, BOOKC[Math.floor(rnd(k + c * 5, r, s + 2) * 10)], x + bw / 2, y, z0 + .03);
            x += bw + .006; k = k >= 90 ? k + 1 : k + 1; if (tier === 'low') x += .03;
          }
        }
      },
      // 货架：瓶瓶罐罐、海螺、盒子
      goods(n, s) {
        const w = n - .06, h = 1.5, d = .42, z0 = -.26, x0 = -(n - 1) / 2 - .5 + .03, ac = SP.accent;
        box(S, w, h, .04, '#f4ead6', x0 + w / 2, 0, z0 - d / 2 + .02); rbox(S, w + .04, .22, .12, ac, x0 + w / 2, h, z0 + .1);
        for (let i = 0; i < w * 5; i++) box(S, .1, .2, .13, i % 2 ? '#fff6e4' : ac, x0 + .1 + i * .2, h + .01, z0 + .1);
        for (let i = 0; i <= n; i++) box(S, .045, h, d, '#d8c3a0', x0 + Math.max(.025, Math.min(w - .025, i * w / n)), 0, z0);
        [.08, .5, .92, 1.3].forEach((y, r) => {
          box(S, w - .04, .04, d, '#ecdcbf', x0 + w / 2, y, z0); if (r === 3) return;
          for (let i = 0, m1 = Math.floor(w / .2); i < m1; i++) {
            const x = x0 + .13 + i * .2, y0 = y + .04, t = Math.floor(rnd(Math.floor(i / 3), r, s) * 5), c = ['#e8604c', '#4aa3df', '#6cc06a', '#f2b632', '#b07cd8', '#ff8fb0'][(Math.floor(i / 3) + r * 2) % 6];
            if (t === 0) { cyl(S, .055, .055, .15, c, x, y0, z0 + .06, 10); cyl(S, .025, .025, .06, '#f7f3e6', x, y0 + .15, z0 + .06, 8); cyl(S, .058, .058, .05, '#fff8ea', x, y0 + .05, z0 + .06, 10); }
            else if (t === 1) { rbox(S, .14, .2, .12, c, x, y0, z0 + .05); box(S, .1, .07, .124, '#fff8ea', x, y0 + .06, z0 + .05); }
            else if (t === 2) { cyl(S, .07, .07, .17, '#f1e6cf', x, y0, z0 + .05, 12); cyl(S, .074, .074, .03, c, x, y0 + .16, z0 + .05, 12); }
            else if (t === 3) { sph(S, .08, c, x, y0 + .085, z0 + .06, 1, .95, 1); cyl(S, .03, .012, .06, '#fff3dd', x, y0 + .14, z0 + .06, 8); }
            else { cyl(S, .062, .03, .2, c, x, y0, z0 + .05, 9); }
          }
        });
        dec(D, 11, .34, .24, x0 + w - .3, h + .03, z0 + .17);
      },
      plant(s, big) {
        const t = Math.floor(rnd(s, 3, 7) * 3), pc = ['#d98a5a', '#e9e2d0', '#6b93b5'][Math.floor(rnd(s, 8, 1) * 3)];
        cyl(S, .17, .24, .34, pc, 0, 0, 0, 14); cyl(S, .262, .262, .07, A.shade(pc, 1.08), 0, .3, 0, 14); cyl(S, .2, .2, .02, '#5b4030', 0, .355, 0, 12);
        if (t === 0 || big) for (let i = 0; i < 9; i++) { const a = i * 2.4, o = i % 3, l = .5 + rnd(i, s, 2) * .28; place2(0, .36, 0, a, () => blade(l, .12, .28 + o * .2, LEAF[i % 4])); }
        else if (t === 1) { ball(S, .3, tier === 'high' ? 2 : 1, 0, .66, 0, { sx: 1, sy: 1, sz: 1, lump: .12, seed: s, col: cc => cc.set(LEAF[0]) }); ball(S, .2, 1, .13, .9, .05, { sx: 1, sy: .95, sz: 1, lump: .14, seed: s + 3, col: cc => cc.set(LEAF[1]) }); ball(S, .17, 1, -.15, .82, .08, { sx: 1, sy: .95, sz: 1, lump: .14, seed: s + 5, col: cc => cc.set(LEAF[3]) }); for (let i = 0; i < 6; i++) sph(S, .035, ['#ff9bb5', '#fff1a8', '#ffffff'][s % 3 | 0], Math.cos(i * 1.1) * .25, .68 + (i % 3) * .12, Math.sin(i * 1.1) * .25); }
        else { rod(S, [0, .34, 0], [.02, .8, 0], .035, '#8a6a44'); for (let i = 0; i < 7; i++) place2(.02, .78, 0, i * .9, () => blade(.5, .13, .5, LEAF[i % 4])); }
      },
      bed(n, c) {
        const L = n, z0 = -.5, zc = z0 + L / 2;
        rbox(S, .92, .2, L - .06, WOOD, 0, .1, zc); [[-.4, .1], [.4, .1], [-.4, L - .14], [.4, L - .14]].forEach(q => cyl(S, .045, .035, .12, WOOD2, q[0], 0, z0 + q[1], 8));
        rbox(S, .98, .78, .09, WOOD, 0, 0, z0 + .05, .05); rbox(S, .78, .42, .03, A.shade(WOOD, 1.16), 0, .26, z0 + .105, .02); rbox(S, .96, .42, .07, WOOD, 0, 0, z0 + L - .04, .04);
        rbox(S, .86, .16, L - .2, '#fbf7ee', 0, .29, zc + .01, .05); rbox(S, .62, .12, .3, '#ffffff', 0, .43, z0 + .3, .055);
        const bl = L - .62; rbox(S, .9, .15, bl, c, 0, .33, z0 + .52 + bl / 2, .06); rbox(S, .9, .155, .16, '#fdf6e6', 0, .335, z0 + .56, .05);
        for (let i = 0; i < 3; i++) rbox(S, .905, .153, .07, A.shade(c, 1.2), 0, .332, z0 + .9 + i * (bl - .4) / 3, .05);
      },
      tv() {
        rbox(S, .9, .42, .42, WOOD, 0, 0, -.22); box(S, .4, .28, .02, A.shade(WOOD, 1.14), -.21, .07, .0); box(S, .4, .28, .02, A.shade(WOOD, 1.14), .21, .07, .0); sph(S, .022, '#f1d18a', -.06, .21, .015); sph(S, .022, '#f1d18a', .06, .21, .015);
        cyl(S, .16, .12, .04, '#3a3f4c', 0, .42, -.22, 14); box(S, .06, .07, .05, '#3a3f4c', 0, .45, -.22); rbox(S, .84, .54, .07, '#2c303c', 0, .51, -.22, .03); dec(DG, 1, .76, .46, 0, .55, -.18, '#e8f2ff');
      },
      // 柜台：一排，正面朝南；l / r 是不是头尾
      counter(l, r, c) {
        const x0 = l ? -.47 : -.5, x1 = r ? .47 : .5, w = x1 - x0, x = (x0 + x1) / 2;
        rbox(S, w, .58, .62, '#f6efe0', x, .06, -.06, .02); box(S, w, .07, .56, A.shade(c, .6), x, 0, -.06); box(S, w, .11, .02, c, x, .47, .26); box(S, w, .035, .025, A.shade(c, 1.25), x, .43, .265);
        if (w > .5) { rbox(S, w - .2, .24, .02, '#fffaf0', x, .14, .255, .012); }
        rbox(S, w + (l ? .04 : 0) + (r ? .04 : 0), .07, .76, WOOD, x + (r && !l ? .02 : l && !r ? -.02 : 0), .64, -.06, .025);
      },
      computer() {
        rbox(S, .96, .07, .6, WOOD, 0, .66, -.16); box(S, .06, .66, .52, WOOD2, -.43, 0, -.16); rbox(S, .3, .6, .5, '#f1e8d6', .3, .04, -.16); for (let i = 0; i < 3; i++) box(S, .24, .02, .02, '#b9a88a', .3, .16 + i * .17, .1);
        cyl(S, .11, .09, .03, '#e9edf0', -.1, .73, -.24, 14); box(S, .05, .1, .04, '#cfd6dc', -.1, .75, -.26); rbox(S, .62, .42, .06, '#eef2f4', -.1, .83, -.26, .03); dec(DG, 6, .54, .34, -.1, .87, -.226);
        rbox(S, .46, .025, .16, '#f7f9fa', -.12, .73, .02, .01); for (let i = 0; i < 3; i++) box(S, .4, .008, .03, '#b8c4cc', -.12, .755, -.03 + i * .045); rbox(S, .07, .03, .1, '#ffffff', .2, .73, .03, .015);
        cyl(S, .2, .2, .05, SP.accent, -.1, .4, .34, 14); cyl(S, .03, .03, .38, '#8a94a0', -.1, .02, .34, 8); cyl(S, .17, .15, .03, '#8a94a0', -.1, 0, .34, 12);
      },
      // 桌子：w × d 格，桌上放点东西
      table(w, d, s, kind) {
        const X = w - .16, Z = d - .16, top = kind === 'lab' ? '#e6edf0' : WOOD, leg = kind === 'lab' ? '#8fa0ac' : WOOD2, h = .6;
        rbox(S, X, .07, Z, top, 0, h, 0, .03); rbox(S, X - .1, .07, Z - .1, A.shade(leg, 1.05), 0, h - .06, 0, .01);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => cyl(S, .035, .05, h - .02, leg, q[0] * (X / 2 - .09), 0, q[1] * (Z / 2 - .09), 8));
        const y = h + .07;
        if (kind === 'shop') { for (let i = 0; i < w * d * 2; i++) { const x = -X / 2 + .22 + (i % (w * 2)) * (X - .4) / Math.max(1, w * 2 - 1), z = -Z / 2 + .24 + Math.floor(i / (w * 2)) * (Z - .46) / Math.max(1, d - 1 || 1), c = ['#e8604c', '#4aa3df', '#6cc06a', '#f2b632'][(i + s) % 4]; rbox(S, .34, .1, .3, '#c99a5c', x, y, z); for (let k = 0; k < 4; k++) sph(S, .07, c, x - .08 + (k % 2) * .16, y + .12, z - .07 + (k > 1 ? .14 : 0)); } return; }
        if (kind === 'desk') { rbox(S, .3, .02, .22, '#fffdf4', -.08, y, .04, .004); rbox(S, .15, .04, .2, BOOKC[s % 10], .24, y, -.08, .008); rbox(S, .14, .035, .19, BOOKC[(s + 3) % 10], .25, y + .04, -.07, .008); rod(S, [-.02, y + .035, .1], [.12, y + .035, -.02], .011, '#f2b632', 6); chair(0, .46, Math.PI, WOOD); return; }
        if (kind === 'lab') { for (let i = 0; i < Math.max(2, w * 2); i++) { const x = -X / 2 + .2 + i * (X - .4) / Math.max(1, w * 2 - 1), c = ['#5ad0b0', '#f58ab0', '#7ab8f5', '#f7c84a'][(i + s) % 4]; if ((i + s) % 3 === 0) { cyl(G, .085, .03, .13, c, x, y, 0, 12); cyl(S, .03, .03, .1, '#eaf6fa', x, y + .13, 0, 8); } else if ((i + s) % 3 === 1) { box(S, .2, .03, .07, WOOD, x, y + .1, 0); for (let k = -1; k < 2; k++) cyl(G, .02, .02, .16, ['#5ad0b0', '#f58ab0', '#f7c84a'][k + 1], x + k * .06, y, 0, 7); } else { rbox(S, .17, .03, .13, '#5f6b78', x, y, 0); cyl(S, .028, .028, .2, '#5f6b78', x + .03, y + .07, 0, 8); box(S, .03, .2, .03, '#5f6b78', x - .06, y, 0); } } return; }
        // 家里的餐桌：桌布、一盘水果、杯子、花瓶
        rbox(S, X * .52, .012, Z + .02, mix(SP.accent, '#ffffff', .45), 0, y - .002, 0, .004); rbox(S, X * .52, .16, .012, mix(SP.accent, '#ffffff', .36), 0, y - .16, Z / 2 + .012, .004);
        cyl(S, .1, .19, .06, '#f7f3e8', 0, y + .01, 0, 14); [['#e8604c', -.06, .03], ['#f2b632', .07, .02], ['#8ac15a', 0, -.07], ['#e8604c', .01, .08]].forEach(q => sph(S, .065, q[0], q[1], y + .1, q[2]));
        if (w > 1) { [-1, 1].forEach(q => { const x = q * (X / 2 - .24); cyl(S, .05, .06, .1, q > 0 ? '#6fb7d9' : '#f3a05a', x, y, .12, 12); cyl(S, .13, .14, .015, '#ffffff', x, y, -.14, 14); }); cyl(S, .05, .04, .15, '#8fc7d8', -X / 4, y, -.02, 10); for (let i = 0; i < 4; i++) sph(S, .045, ['#ff9bb5', '#fff1a8', '#f27a6a', '#ffffff'][i], -X / 4 + Math.cos(i * 1.6) * .05, y + .22 + (i % 2) * .05, -.02 + Math.sin(i * 1.6) * .05); }
        if (d > 1) { chair(-X / 2 - .12, -.0, Math.PI / 2, WOOD); chair(X / 2 + .12, 0, -Math.PI / 2, WOOD); }
      },
      // 休息站柜台上的照顾盘：一排小碗，碗里是会亮的贝壳
      tray() {   // 休息站的恢复机：六个座，后面一块小屏幕，两边各一盏灯
        rbox(S, .9, .07, .5, '#f4fbf9', 0, 0, 0, .03); rbox(S, .82, .02, .36, '#35b3a2', 0, .062, .04, .01); rbox(S, .78, .34, .08, '#e4f3ef', 0, .05, -.21, .03); rbox(S, .6, .22, .02, '#22384a', 0, .11, -.165, .01); dec(DG, 7, .54, .18, 0, .13, -.153); [-.35, .35].forEach(x => { sph(G, .03, '#8ff0d0', x, .3, -.165); cyl(S, .035, .04, .05, '#35b3a2', x, .39, -.21, 10); });
        for (let i = 0; i < 6; i++) { const x = -.26 + (i % 3) * .26, z = i < 3 ? -.05 : .13; cyl(S, .06, .085, .04, '#fbfffd', x, .08, z, 12); sph(G, .05, ['#ffb38a', '#8fe3d4', '#ffe08a'][i % 3], x, .14, z); } },
      register() { rbox(S, .36, .16, .32, '#4a5264', 0, 0, 0, .03); rbox(S, .3, .2, .05, '#3a4152', 0, .16, -.08, .02); box(G, .22, .1, .01, '#8ff0d0', 0, .21, -.052); for (let i = 0; i < 9; i++) box(S, .05, .02, .04, '#dfe5ec', -.08 + (i % 3) * .08, .16, .02 + Math.floor(i / 3) * .055); },
      bell() { cyl(S, .075, .07, .025, WOOD2, 0, 0, 0, 12); sph(S, .06, '#f0c658', 0, .03, 0, 1, .75, 1); sph(S, .014, '#f0c658', 0, .085, 0); },
      planter(s) { box(S, .84, .32, .84, '#b07a45', 0, 0, 0); [.1, .22].forEach(y => box(S, .87, .03, .87, '#8d5c30', 0, y, 0)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => box(S, .08, .38, .08, '#8d5c30', q[0] * .4, 0, q[1] * .4)); box(S, .78, .04, .78, '#5f4330', 0, .31, 0); for (let i = 0; i < 4; i++) { const x = -.2 + (i % 2) * .4, z = -.2 + (i >> 1) * .4, hh = .26 + rnd(i, s, 5) * .1; ball(S, hh * .82, 1, x, .34 + hh * .6, z, { sx: 1, sy: 1.05, sz: 1, lump: .16, seed: s + i, col: leafC('#2f6b38', LEAF[(i + s) % 4], '#a6d668') }); if (s % 2) for (let k = 0; k < 3; k++) sph(S, .05, ['#e8503f', '#f2a52e'][(s >> 1) % 2], x + Math.cos(k * 2.1 + i) * hh * .75, .4 + hh * .5 + k * .05, z + Math.sin(k * 2.1 + i) * hh * .75); } },
      stairs() {   // 楼梯：往里、往上四级，两边有扶手
        for (let i = 0; i < 4; i++) { rbox(S, .84, .1 + i * .13, .25, A.shade('#c9b596', .86 + i * .06), 0, 0, .375 - i * .25, .015); box(S, .5, .012, .25, SP.accent, 0, .1 + i * .13, .375 - i * .25); }
        [-.45, .45].forEach(x => { rod(S, [x, .5, .46], [x, .95, -.46], .035, WOOD); [[.44, .5], [0, .72], [-.44, .95]].forEach(q => cyl(S, .028, .028, q[1], WOOD2, x, 0, q[0], 7)); sph(S, .06, SP.accent, x, .55, .46); });
        const c = C('#fff0c0').multiplyScalar(.34), z = C('#000000'); ray([[-.42, .5, -.47], [.42, .5, -.47], [.42, 1.7, -.47], [-.42, 1.7, -.47]], c, z);
      },
      sign() { cyl(S, .05, .06, .6, WOOD2, 0, 0, 0, 8); rbox(S, .78, .44, .08, WOOD, 0, .55, 0, .03); rbox(S, .66, .32, .02, '#fff3d8', 0, .61, .045, .008); for (let i = 0; i < 3; i++) box(S, [.46, .52, .34][i], .03, .01, '#8a6a4a', 0, .67 + i * .085, .058); },
      lamp(c) { cyl(S, .17, .15, .04, WOOD2, 0, 0, 0, 14); cyl(S, .022, .022, 1.25, WOOD2, 0, .04, 0, 8); cyl(G, .21, .13, .26, c || '#ffe2a0', 0, 1.22, 0, 16); },
      crate(s) { const w = .62 + rnd(s, 1, 3) * .16; box(S, w, w, w, '#a97c4a', 0, 0, 0); [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]].forEach((n, i) => place2(0, 0, 0, i < 2 ? (i ? Math.PI : 0) : (i === 2 ? Math.PI / 2 : -Math.PI / 2), () => dec(D, 12, w, w, 0, 0, w / 2 + .004))); decF(D, 12, w, w, 0, w + .004, 0); },
      barrel(c) { cyl(S, .22, .27, .3, c, 0, 0, 0, 14); cyl(S, .27, .22, .3, c, 0, .3, 0, 14); [.08, .3, .52].forEach(y => tor(S, y === .3 ? .272 : .245, .018, '#5b6470', 0, y, 0, Math.PI / 2)); cyl(S, .2, .2, .02, A.shade(c, .7), 0, .6, 0, 14); },
      bench(w) { rbox(S, w, .07, .34, WOOD, 0, .36, 0, .02); [-w / 2 + .12, w / 2 - .12].forEach(x => box(S, .07, .36, .28, WOOD2, x, 0, 0)); },
      column(h, c, cap) { cyl(S, .23, .23, .12, cap, 0, 0, 0, 16); cyl(S, .17, .15, h - .3, c, 0, .12, 0, 16); cyl(S, .16, .22, .1, cap, 0, h - .2, 0, 16); rbox(S, .48, .1, .48, cap, 0, h - .1, 0, .02); },
      torch() { box(S, .08, .3, .08, '#5b4a3c', 0, 0, .05); cyl(S, .05, .085, .16, '#6d5a48', 0, .26, .1, 8); put(G, new T3.ConeGeometry(.075, .24, 8).translate(0, .12, 0), '#ffb13d', 0, .4, .1); put(G, new T3.ConeGeometry(.045, .16, 8).translate(0, .08, 0), '#fff0a8', 0, .4, .12); },
      wallLamp(c) { rbox(S, .1, .16, .03, '#c9a25a', 0, 0, .015, .01); rod(S, [0, .06, .03], [0, .12, .14], .016, '#c9a25a', 6); cyl(G, .085, .06, .15, c || '#ffe6ac', 0, .12, .15, 12); },
      speaker(h) { rbox(S, .6, h || 1.1, .46, '#3f4356', 0, 0, 0, .04); dec(D, 13, .52, (h || 1.1) - .1, 0, .05, .236); [[.3], [.78]].forEach((q, i) => { if (q[0] + .3 > (h || 1.1)) return; tor(S, i ? .12 : .17, .022, '#c9b27a', 0, q[0], .24); }); },
      rack() { rbox(S, .8, 1.5, .42, '#3c4152', 0, 0, -.2, .03); for (let i = 0; i < 4; i++) { box(S, .7, .28, .02, '#2a2e3b', 0, .12 + i * .34, .012); for (let k = 0; k < 6; k++) box(G, .04, .04, .012, ['#6fe0a0', '#ffd166', '#ff7a6a', '#6fc3ff'][(k * 3 + i) % 4], -.28 + k * .07, .28 + i * .34, .024); box(S, .2, .012, .012, '#666f84', .2, .2 + i * .34, .024); } },
      desk3() { rbox(S, 1.5, .08, .6, '#59607a', 0, .6, 0, .02); box(S, .1, .6, .5, '#444a60', -.66, 0, 0); box(S, .1, .6, .5, '#444a60', .66, 0, 0); [-.48, 0, .48].forEach((x, i) => { rbox(S, .44, .34, .05, '#23262f', x, .76, -.12 + Math.abs(x) * .16, .02); dec(DG, i === 1 ? 7 : 6, .38, .28, x, .79, -.09 + Math.abs(x) * .16); box(S, .05, .08, .04, '#23262f', x, .68, -.14); }); rbox(S, .6, .03, .16, '#8a93ad', 0, .68, .14, .01); },
      stalag(h, r, c) { put(S, new T3.ConeGeometry(r, h, 7).translate(0, h / 2 - .02, 0), byY(A.shade(c, .72), A.shade(c, 1.25), 0, h), 0, 0, 0); put(S, new T3.ConeGeometry(r * .6, h * .5, 6).translate(0, h * .25 - .02, 0), byY(A.shade(c, .7), A.shade(c, 1.15), 0, h * .5), r * 1.1, 0, r * .3); },
      crystal(h, c) { const g = (hh, r) => new T3.CylinderGeometry(0, r, hh * .3, 6).translate(0, hh * .85, 0), b = (hh, r) => new T3.CylinderGeometry(r, r * .8, hh * .7, 6).translate(0, hh * .35, 0); [[0, 0, 0, 1, 0], [.13, 0, .05, .62, -.5], [-.12, 0, .03, .7, .45], [.02, 0, .12, .5, .1]].forEach((q, i) => { const hh = h * q[3], r = .09 * (i ? .8 : 1) * (.7 + h * .4); [g(hh, r), b(hh, r)].forEach((x, j) => put(G, x.rotateZ(q[4]).rotateX(i === 3 ? .5 : 0), A.shade(c, j ? .78 + i * .05 : 1.2), q[0], q[1], q[2])); }); },
      mushroom(h, c) { [[0, 0, 1], [.14, .06, .62], [-.11, .09, .5]].forEach((q, i) => { const s = h * q[2]; cyl(S, .05 * q[2] + .015, .04 * q[2] + .01, s, '#efe2c8', q[0], 0, q[1], 8); ball(G, .15 * q[2] * (1 + h), 1, q[0], s, q[1], { sx: 1, sy: .62, sz: 1, col: (cc, nx, ny) => cc.copy(ny < .1 ? C(A.shade(c, .5)) : C(A.shade(c, .72)).lerp(C(A.shade(c, i ? 1.15 : 1.05)), sstep(.1, .8, ny))) }); }); },   // 伞盖：底下暗、顶上亮，不然是一团平的颜色
    };
    function place2(x, y, z, ry, fn) { const i0 = BAGS.map(b => b.p.length), c = Math.cos(ry), sn = Math.sin(ry); fn(); BAGS.forEach((b, j) => { for (let i = i0[j]; i < b.p.length; i += 3) { const px = b.p[i], pz = b.p[i + 2], nx = b.n[i], nz = b.n[i + 2]; b.p[i] = x + px * c + pz * sn; b.p[i + 1] += y; b.p[i + 2] = z - px * sn + pz * c; b.n[i] = nx * c + nz * sn; b.n[i + 2] = -nx * sn + nz * c; } }); }
    // 一片弯下来的长叶子（往 +z 伸）
    function blade(l, w, up, col) {
      const c0 = C(A.shade(col, .72)), c1 = C(A.shade(col, 1.16)), N = 4, pt = i => { const t = i / N; return [l * .62 * t, l * (up + .75) * t - l * .85 * t * t * (1 - up * .6), w * Math.sin(Math.PI * Math.min(1, t * .86 + .12))]; };
      for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1), k0 = c0.clone().lerp(c1, i / N), k1 = c0.clone().lerp(c1, (i + 1) / N); [-1, 1].forEach(q => { const A0 = [0, a[1] + .02, a[0]], B0 = [0, b[1] + .02, b[0]], A1 = [q * a[2] / 2, a[1], a[0]], B1 = [q * b[2] / 2, b[1], b[0]]; quad(S, A0, q > 0 ? B0 : A1, q > 0 ? B1 : B1, q > 0 ? A1 : B0, k0, q > 0 ? k1 : k0, k1, q > 0 ? k0 : k1); quad(S, A0, q > 0 ? A1 : B0, B1, q > 0 ? B0 : A1, k0, q > 0 ? k0 : k1, k1, q > 0 ? k1 : k0); }); }
    }
    function chair(x, z, ry, c) { place2(x, 0, z, ry, () => { rbox(S, .36, .05, .34, c, 0, .34, 0, .015); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => box(S, .04, q[1] < 0 ? .78 : .35, .04, A.shade(c, .85), q[0] * .15, 0, q[1] * .14)); rbox(S, .34, .16, .03, c, 0, .58, -.14, .01); }); }
    // 挂在墙上的东西（底边中间在原点，往 +z 凸出来）
    const H = {
      frame(i, w, h, c) { rbox(S, w + .1, h + .1, .035, c || WOOD, 0, -.05, .018, .012); dec(D, i, w, h, 0, 0, .04); },
      screen(i, w, h) { rbox(S, w + .1, h + .1, .05, '#2c303c', 0, -.05, .025, .015); dec(DG, i, w, h, 0, 0, .054); },
      window(w, h, snow) {
        const c = WOOD; dec(DG, 8, w, h, 0, 0, .012, snow ? '#dfeaf6' : '#ffffff');
        [[-w / 2 - .035, -.07, .07, h + .14], [w / 2 + .035, -.07, .07, h + .14], [0, -.07, w, .07], [0, h, w, .07]].forEach(q => rbox(S, q[2], q[3], .07, c, q[0], q[1], .035, .012)); box(S, .035, h, .04, c, 0, 0, .03); box(S, w, .035, .04, c, 0, h * .52, .03); rbox(S, w + .26, .05, .16, c, 0, -.11, .07, .015);
        const cu = mix(SP.accent, '#ffffff', .3); rod(S, [-w / 2 - .22, h + .14, .09], [w / 2 + .22, h + .14, .09], .018, '#b98f4e', 6); [-1, 1].forEach(s => { for (let k = 0; k < 4; k++) { const x = s * (w / 2 + .17 - k * .075), y0 = -.2 + k * .07, hh = h + .34 - k * .07; box(S, .075, hh, .05 + (k % 2) * .03, A.shade(cu, k % 2 ? 1.06 : .9), x, y0, .08); } });
        cyl(S, .07, .09, .11, '#d98a5a', w * .28, -.06, .1, 10); sph(S, .1, LEAF[1], w * .28, .12, .1);
      },
      banner(h) { rod(S, [-.34, h, .05], [.34, h, .05], .02, '#c9a25a', 6); pad(D, NOLOW); const uv = CELL(0), P = (x, y, z) => [x, y, z]; dquad(D, uv, [P(-.28, .1, .06), P(.28, .1, .06), P(.28, h, .05), P(-.28, h, .05)], [0, 0, 1]); tri(S, [-.28, .1, .055], [0, -.08, .055], [.28, .1, .055], C(A.shade(SP.accent, .9))); },
      clock(r) { cyl0(r); },
      flags(w) { for (let i = 0, n = Math.round(w / .22); i < n; i++) { const x = -w / 2 + (i + .5) * w / n, y = -.22 * Math.sin(Math.PI * (i + .5) / n); tri(S, [x - .09, y, .05], [x, y - .2, .05], [x + .09, y, .05], C(['#ef6a5a', '#f6c445', '#5aa7d6', '#7fc070', '#b98ae0'][i % 5])); } },
      balloons() { [['#ef6a5a', -.16, .2], ['#f6c445', .12, .34], ['#5aa7d6', .02, 0]].forEach(q => { sph(S, .14, q[0], q[1], q[2], .14, 1, 1.18, 1); rod(S, [q[1], q[2] - .16, .14], [0, -.6, .05], .006, '#ffffff', 4); }); },
      gear(r) { put(S, new T3.TorusGeometry(r * .72, r * .16, 6, 20), '#c0902c', 0, 0, .06); for (let i = 0; i < 10; i++) { const g = new T3.BoxGeometry(r * .2, r * .26, .07).translate(0, r * .95, 0).rotateZ(i * .628); put(S, g, '#a87a22', 0, 0, .06); } put(S, new T3.CylinderGeometry(r * .16, r * .16, .1, 10).rotateX(Math.PI / 2), '#8a6418', 0, 0, .06); for (let i = 0; i < 4; i++) put(S, new T3.BoxGeometry(r * .1, r * 1.3, .04).rotateZ(i * .785), '#c0902c', 0, 0, .06); },
      wheel() { tor(S, .26, .035, WOOD, 0, 0, .06); for (let i = 0; i < 4; i++) put(S, new T3.BoxGeometry(.035, .76, .035).rotateZ(i * .785), WOOD2, 0, 0, .06); put(S, new T3.CylinderGeometry(.07, .07, .07, 10).rotateX(Math.PI / 2), '#c9a25a', 0, 0, .07); },
      buoy() { for (let i = 0; i < 8; i++) put(S, new T3.TorusGeometry(.22, .07, 7, 5, .7854).rotateZ(i * .7854), i % 2 ? '#f6f2e8' : '#e0604f', 0, 0, .07); },
      crayon() { ['#ef6a5a', '#f6c445', '#5aa7d6', '#7fc070'].forEach((c, i) => { const g = new T3.CylinderGeometry(.06, .06, .62, 8).translate(0, 0, 0).rotateZ(.3); put(S, g, c, -.3 + i * .2, 0, .08); put(S, new T3.ConeGeometry(.06, .13, 8).translate(0, .375, 0).rotateZ(.3), A.shade(c, 1.2), -.3 + i * .2, 0, .08); }); },
      leafy(w) { for (let i = 0; i < w * 9; i++) { const x = -w / 2 + rnd(i, 4, 9) * w, y = -rnd(i, 5, 9) * .7 * rnd(i, 6, 9); ball(S, .09 + rnd(i, 7, 9) * .05, 1, x, y, .08, { sx: 1, sy: .8, sz: .5, lump: .1, seed: i, col: c => c.set(LEAF[i % 4]) }); } },
      pipe(w) { [0, .16].forEach((y, i) => rod(S, [-w / 2, y, .1], [w / 2, y, .1], i ? .035 : .055, i ? '#b5604a' : '#7d8796', 8)); for (let i = 0; i < w; i++) box(S, .05, .34, .04, '#565d6c', -w / 2 + .3 + i, -.09, .04); },
      rug(w, h) { dquad(D, CELL(15), [[-w / 2, 0, .02], [w / 2, 0, .02], [w / 2, h, .02], [-w / 2, h, .02]], [0, 0, 1]); },
      skis() { [-.12, .12].forEach((x, i) => { const g = new T3.BoxGeometry(.08, 1.3, .03).rotateZ(i ? .2 : -.2); put(S, g, i ? '#5aa7d6' : '#e0604f', x, 0, .06); }); },
      sun(r) { put(S, new T3.CylinderGeometry(r * .5, r * .5, .05, 18).rotateX(Math.PI / 2), '#d8b04a', 0, 0, .04); for (let i = 0; i < 12; i++) put(S, new T3.ConeGeometry(r * .11, r * .36, 4).translate(0, r * .78, 0).rotateZ(i * .5236), '#c89a34', 0, 0, .04); },
    };
    function cyl0(r) { put(S, new T3.CylinderGeometry(r, r, .06, seg(24)).rotateX(Math.PI / 2), WOOD, 0, 0, .03); const n = 24, uv = CELL(4), cx = (uv[0] + uv[2]) / 2, cy = (uv[1] + uv[3]) / 2, ru = (uv[2] - uv[0]) / 2 * .94; const n0 = D.p.length / 3; while (D.u.length < n0 * 2) D.u.push(0, 0); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = r * .9; [[0, 0, 0, 0], [Math.cos(a), Math.sin(a), 1, 1], [Math.cos(b), Math.sin(b), 1, 1]].forEach((v, k) => { D.p.push(v[0] * q, v[1] * q, .064); D.n.push(0, 0, 1); D.c.push(1, 1, 1); D.u.push(cx + v[0] * ru, cy + v[1] * ru); }); } }


    // ---------- 一张图怎么盖：先看是哪一种（SP 是这张图的样子） ----------
    const EXIT = 'e^', CL = (x, y) => [x + .5, y + .5, 0, 0], CLT = (x, y) => [x + .5, y + .5, .06, 0];   // CLT：摆在墙头、石头顶上的东西——下面那块矮下去时整个缩进里面，不是压扁了摊在上面
    function styleOf() {
      const z = m.z == null ? 0 : m.z, P = m.pal || {}, id = m.id, R0 = ROOM[z] || ROOM[0];
      if (m.kind === 'under') return { kind: 'sea', accent: '#ff8f7a', tc: '#8a6a4a' };
      if (m.kind === 'cave') return { kind: /^h8/.test(id) ? 'base' : /^d12/.test(id) ? 'temple' : 'cave', accent: /^h8/.test(id) ? '#d9b04a' : '#c9a13b', tc: '#8a6a4a' };
      if (/^i12(L|[1-5])$/.test(id)) {   // 冠军赛：大理石地、金边、柱子，每间一个颜色
        const q = { L: ['#2f4f86', '#e0b54c'], 1: ['#8a3f66', '#f0a6c0'], 2: ['#2c6a78', '#8fe0dc'], 3: ['#9a5230', '#ffc27a'], 4: ['#54479a', '#c5b4ff'], 5: ['#3a2f6c', '#ffd66b'] }[id.slice(3)];
        return { kind: 'room', wall: 'block', floor: 'marble', accent: q[0], gold: q[1], wc: mix(q[0], '#f4ecdc', .62), fc: '#dcd3c2', f2: mix(q[0], '#cfc4b0', .7), tc: '#b88d3c', em: id === 'i125' ? 'star' : 'cup', grand: true, hall: true, prop: 'league' };
      }
      if (m.room === 'G') return Object.assign({ kind: 'room', hall: true, prop: ROOM[z].prop }, HALL[z] || HALL[0]);
      if (m.room === 'C') return { kind: 'room', rest: true, wall: 'plain', floor: 'tile', accent: P.trim || '#35b3a2', wc: P.wall || '#f4fbf9', fc: P.floor || '#e6f5f2', f2: P.floor2 || '#d3ece7', tc: mix(P.trim || '#1fa496', '#f3fbf9', .25), em: 'shell', prop: 'rest' };
      if (m.room === 'M') return { kind: 'room', shop: true, wall: 'stripe', floor: 'check', accent: mix(P.trim || '#f29b2b', '#fff6e2', .35), wc: P.wall || '#fffaf1', fc: P.floor || '#fff4e2', f2: P.floor2 || '#fbe6c6', tc: P.trim || '#f29b2b', em: 'shell', prop: 'shop' };
      const def = !P.floor || P.floor === '#efe6d6';   // 没特别写颜色的屋子：木地板 + 这座岛的墙
      const wcs = { paper: '#f7ead2', dots: '#fff4e2', plank: '#dcae74', plain: '#f5eedb', panel: '#eaf1f4', stripe: '#fff0da', brick: '#b87458', bamboo: '#cdb877', log: '#c08f5c', block: '#cbbd9c' };
      const wood = ['#d8ad78', '#cf9f68', '#c9975c', '#d6a873', '#dfe6ea', '#d2a068', '#b9a58c', '#f7dfe6', '#b98d5c', '#d9d3c8', '#d8ac78', '#b98a5a', '#c6b795'];
      return { kind: 'room', wall: R0.wall, floor: R0.floor, accent: P.rug && P.rug !== '#ffca28' ? P.rug : R0.accent, wc: def ? wcs[R0.wall] || '#f7ead2' : P.wall, fc: def ? wood[z] || wood[0] : P.floor, f2: def ? mix(wood[z] || wood[0], '#7a4a22', .14) : P.floor2, tc: def ? mix(P.trim || '#8a6a4a', '#7a4f2a', .5) : P.trim, em: 'shell', prop: R0.prop };
    }
    // 墙根、家具脚下暗一圈：每格 4 个点，糊两遍
    function buildAO(blocked) {
      const mg = 2, q = 4, w = (m.W + mg * 2) * q, h = (m.H + mg * 2) * q; let a = new Float32Array(w * h), b = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = blocked(Math.floor(x / q) - mg, Math.floor(y / q) - mg) ? 1 : 0;
      for (let k = 0; k < 2; k++) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let d = -1; d <= 1; d++) s += a[y * w + Math.max(0, Math.min(w - 1, x + d))]; b[y * w + x] = s / 3; }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let d = -1; d <= 1; d++) s += b[Math.max(0, Math.min(h - 1, y + d)) * w + x]; a[y * w + x] = s / 3; }
      }
      const px = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) px[i] = Math.min(255, a[i] * 290);
      const t = new T3.DataTexture(px, w, h, T3.RedFormat); t.magFilter = t.minFilter = T3.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; own.push(t);
      U.uAO.value = t; U.uAOs.value.set(1 / (m.W + mg * 2), 1 / (m.H + mg * 2), mg / (m.W + mg * 2), mg / (m.H + mg * 2));
    }
    // 一盏灯：在哪、照多远、颜色、多亮、晃不晃（火把）
    const lamp = (x, y, z, r, c, i, fl) => lampList.push({ x, y, z, r, c: C(c), i, fl: fl || 0, s: rnd(Math.floor(x * 7), Math.floor(z * 7), 5) * 9 });
    // 平铺的地：cells 是一块块 [x0, z0, x1, z1]，贴图按世界坐标走
    function planeOf(cells, y, mat, c) {
      if (!cells.length) return null;
      const g = mkBag(), cc = C(c || '#ffffff');
      cells.forEach(([x0, z0, x1, z1]) => [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]].forEach(v => { g.p.push(v[0], y, v[1]); g.n.push(0, 1, 0); g.c.push(cc.r, cc.g, cc.b); g.u.push(v[0] / 2, -v[1] / 2); }));
      const geo = bakeL(g); own.push(geo); return still(add(new T3.Mesh(geo, mat), false, true));
    }

    // ---------- 墙 ----------
    function wface(x0, z0, x1, z1, nx, nz, h, low, u0, y0) {   // 一面墙（从屋里看，左下角是 x0 z0、右下角是 x1 z1；法线 n）
      const L = Math.hypot(x1 - x0, z1 - z0), yb = y0 || 0, V = [[x0, yb, z0, 0, yb], [x1, yb, z1, L, yb], [x1, h, z1, L, h], [x0, h, z0, 0, h]];
      pad(WB, NOLOW);
      for (const i of [0, 1, 2, 0, 2, 3]) { const v = V[i]; WB.p.push(v[0], v[1], v[2]); WB.n.push(nx, 0, nz); WB.c.push(1, 1, 1); WB.u.push((u0 + v[3]) / 2, v[4] / WTH); WB.l.push(low[0], low[1], low[2], low[3]); }
    }
    // 外墙：四条边，每条边在出口的地方断开；d：0 北 1 东 2 南 3 西（墙在屋子的哪一边），n 朝屋里
    const SIDES = [{ n: [0, 1], ry: 0 }, { n: [-1, 0], ry: -Math.PI / 2 }, { n: [0, -1], ry: Math.PI }, { n: [1, 0], ry: Math.PI / 2 }];
    const WTK = .24;   // 外墙多厚
    function trim(xl, xr) {   // 墙头那一条线脚和墙顶（在 place 里用：x 沿墙，+z 朝屋里）
      const c = C(mix(SP.tc, '#20202c', .35)), t = C(SP.tc), t2 = C(A.shade(SP.tc, 1.14));
      quad(S, [xl, WH, .05], [xr, WH, .05], [xr, WH, -WTK], [xl, WH, -WTK], t2, t2, t, t);
      quad(S, [xl, WH - .13, .03], [xr, WH - .13, .03], [xr, WH, .05], [xl, WH, .05], t, t, t2, t2); quad(S, [xl, WH - .15, 0], [xr, WH - .15, 0], [xr, WH - .13, .03], [xl, WH - .13, .03], c, c, t, t);
    }
    function outerWalls() {
      const T = WTK, W = m.W, H = m.H, tc = SP.tc, dark = mix(tc, '#20202c', .35), info = [];
      SIDES.forEach((sd, d) => {
        const N = d % 2 === 0 ? W : H, at = i => (d === 0 ? tIn(i, 0) : d === 2 ? tIn(i, H - 1) : d === 1 ? tIn(W - 1, i) : tIn(0, i));
        const low = [0, 0, sd.n[0], sd.n[1]], low2 = [0, 0, sd.n[0] * 2, sd.n[1] * 2], P = (a, o) => (d === 0 ? [a, 1 - o] : d === 2 ? [a, H - 1 + o] : d === 1 ? [W - 1 + o, a] : [1 - o, a]);   // a 沿着墙，o 往外
        const cells = []; let i = 1;
        while (i < N - 1) {
          if (EXIT.includes(at(i))) { doorway(i, P, low, sd); cells.push({ i, door: true }); i++; continue; }
          let j = i; while (j < N - 1 && !EXIT.includes(at(j))) { cells.push({ i: j }); j++; }
          // 到墙角的那一头多伸 0.2，别露缝。朝着太阳的两面墙（北墙、东墙）背阴的那个角上单独切一条、法线背着光：影子图在墙角那一线总要漏一条亮边
          const i0 = i === 1 ? .8 : i, j0 = j === N - 1 ? j + .2 : j, fwd = d === 0 || d === 1, SH = [.777, -.629], sp = d === 1 && j === N - 1 ? [[i0, j - .12, sd.n], [j - .12, j0, SH]] : d === 0 && i === 1 ? [[i0, 1.12, SH], [1.12, j0, sd.n]] : [[i0, j0, sd.n]];
          sp.forEach(([a, b, n]) => { const A0 = P(a, 0), B0 = P(b, 0), l = fwd ? A0 : B0, r = fwd ? B0 : A0; [[0, WH], [WH, WT]].forEach(h => wface(l[0], l[1], r[0], r[1], n[0], n[1], h[1], low, fwd ? a : -b, h[0])); });
          const len = j - i, mid = P((i + j) / 2, 0), e0 = i === 1 ? T : 0, e1 = j === N - 1 ? T : 0, xl = -len / 2 - (fwd ? e0 : e1), xr = len / 2 + (fwd ? e1 : e0);
          place(mid[0], 0, mid[1], sd.ry, low, () => {   // 自己的坐标：x 沿墙，+z 朝屋里
            const c = C(dark), t = C(tc), t2 = C(A.shade(tc, 1.14));
            quad(S, [xr, 0, -T], [xl, 0, -T], [xl, WH, -T], [xr, WH, -T], c, c, c, c);
            quad(S, [xl, 0, -T], [xl, 0, .0], [xl, WH, .05], [xl, WH, -T], c, t, t, c); quad(S, [xr, 0, 0], [xr, 0, -T], [xr, WH, -T], [xr, WH, .05], t, c, c, t);
            trim(xl, xr);
            quad(S, [-len / 2, 0, .045], [len / 2, 0, .045], [len / 2, .13, .035], [-len / 2, .13, .035], c, c, t, t); quad(S, [-len / 2, .13, .035], [len / 2, .13, .035], [len / 2, .145, 0], [-len / 2, .145, 0], t2, t2, t, t);
          });
          i = j;
        }
        cells.forEach(q => { if (q.door) return; const p = P(q.i + .5, 0), f = d === 0 ? tIn(q.i, 1) : d === 2 ? tIn(q.i, H - 2) : d === 1 ? tIn(W - 2, q.i) : tIn(1, q.i); info.push({ d, i: q.i, x: p[0], z: p[1], ry: sd.ry, low: low2, lowR: low, front: f, n: sd.n }); });
      });
      return info;
    }
    // 门口：两根门柱、门楣、外面透进来的光
    function doorway(i, P, low, sd) {
      const q = P(i + .5, 0), c = A.shade(SP.tc, .92);
      place(q[0], 0, q[1], sd.ry, low, () => {
        [-.5, .5].forEach(x => { rbox(S, .16, 2.12, .34, c, x, 0, -.08, .02); rbox(S, .22, .14, .4, A.shade(c, .84), x, 0, -.08, .02); }); const w = C('#fff4d4'), sk = C('#d6ecf6'), g0 = C('#ffe6ad').multiplyScalar(.5), z = C('#000000');
        quad(G, [-.44, .01, -.3], [.44, .01, -.3], [.44, 2.1, -.3], [-.44, 2.1, -.3], w, w, sk, sk);
        ray([[-.95, .024, 1.7], [.95, .024, 1.7], [.44, .024, -.2], [-.44, .024, -.2]], z, g0);
      });
      place(q[0], 0, q[1], sd.ry, [0, 0, sd.n[0] * 2, sd.n[1] * 2], () => { rbox(S, 1.24, .18, .38, c, 0, 2.1, -.08, .02); rbox(S, 1.34, .07, .44, A.shade(c, 1.14), 0, 2.27, -.08, .02); });
      place(q[0], 0, q[1], sd.ry, low, () => trim(-.52, .52));
      const e0 = P(i, 0), e1 = P(i + 1, 0), fw = sd.ry === 0 || sd.ry < 0, a = fw ? e0 : e1, b = fw ? e1 : e0; [[2.25, WH], [WH, WT]].forEach(h => wface(a[0], a[1], b[0], b[1], sd.n[0], sd.n[1], h[1], [0, 0, sd.n[0] * 2, sd.n[1] * 2], fw ? i : -i - 1, h[0]));   // 和两边的墙一样在 WH 分一段，贴图才对得上
      const p = P(i + .5, -1.2); lamp(p[0], 1.1, p[1], 3.4, '#ffe3b0', .5);
    }
    // 中间的墙、基地和神殿的墙：一格一块，两边都空的做薄一点
    function blockWalls(solid, skip, h, o) {
      const cap = o.cap, dpc = C(o.deep || A.shade(o.cap, .5)), CP = C(cap), all4 = (X, Y) => solid(X - 1, Y - 1) && solid(X, Y - 1) && solid(X - 1, Y) && solid(X, Y), all16 = (X, Y) => { for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) if (!solid(X + i, Y + j)) return false; return true; }, mdc = CP.clone().lerp(dpc, .5), cc = (X, Y) => (all4(X, Y) ? (all16(X, Y) ? dpc : mdc) : CP), fat = .06, ins = (a, b) => (!a && !b ? (o.thin ? .25 : .06) : fat);
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        if (!solid(x, y) || skip(x, y)) continue;
        const sN = solid(x, y - 1), sS = solid(x, y + 1), sW = solid(x - 1, y), sE = solid(x + 1, y), iz = ins(sN, sS), ix = ins(sW, sE);
        const x0 = x + (sW ? 0 : ix), x1 = x + 1 - (sE ? 0 : ix), z0 = y + (sN ? 0 : iz), z1 = y + 1 - (sS ? 0 : iz), low = CL(x, y);
        // 四面都画（隔壁也是墙的那面平常藏在里面）：靠镜头的那块墙矮下去以后，后面那块露出来的断面不能是空的，不然是黑的一个三角、看得穿
        if (!sS || !skip(x, y + 1)) wface(x0, z1, x1, z1, 0, 1, h, low, x0); if (!sN || !skip(x, y - 1)) wface(x1, z0, x0, z0, 0, -1, h, low, -x1); if (!sE || !skip(x + 1, y)) wface(x1, z1, x1, z0, 1, 0, h, low, -z1); if (!sW || !skip(x - 1, y)) wface(x0, z0, x0, z1, -1, 0, h, low, z0);
        const e = .045, X0 = x0 - (sW ? 0 : e), X1 = x1 + (sE ? 0 : e), Z0 = z0 - (sN ? 0 : e), Z1 = z1 + (sS ? 0 : e), c = C(cap), cl = C(A.shade(cap, 1.16)), cd = C(A.shade(cap, .7)), y0 = h - .02, y1 = h + .07;
        place(0, 0, 0, 0, low, () => {
          { const nw = cc(x, y), ne = cc(x + 1, y), sw = cc(x, y + 1), se = cc(x + 1, y + 1), mx = (X0 + X1) / 2, mz = (Z0 + Z1) / 2, md = nw.clone().add(ne).add(sw).add(se).multiplyScalar(.25), M4 = [mx, y1, mz]; tri(S, [X0, y1, Z1], [X1, y1, Z1], M4, sw, se, md); tri(S, [X1, y1, Z1], [X1, y1, Z0], M4, se, ne, md); tri(S, [X1, y1, Z0], [X0, y1, Z0], M4, ne, nw, md); tri(S, [X0, y1, Z0], [X0, y1, Z1], M4, nw, sw, md); }
          if (o.lip) { const w = .13, q = (a, b2, c2, d2) => quad(S, [a, y1 + .012, d2], [c2, y1 + .012, d2], [c2, y1 + .012, b2], [a, y1 + .012, b2], cl, cl, cl, cl); if (!sS) q(X0, Z1 - w, X1, Z1); if (!sN) q(X0, Z0, X1, Z0 + w); if (!sE) q(X1 - w, Z0, X1, Z1); if (!sW) q(X0, Z0, X0 + w, Z1); }
          if (!sS) { quad(S, [X0, y0, Z1], [X1, y0, Z1], [X1, y1, Z1], [X0, y1, Z1], cd, cd, cl, cl); quad(S, [x0, 0, z1 + .03], [x1, 0, z1 + .03], [x1, .12, z1 + .02], [x0, .12, z1 + .02], cd, cd, c, c); }
          if (!sN) quad(S, [X1, y0, Z0], [X0, y0, Z0], [X0, y1, Z0], [X1, y1, Z0], cd, cd, cl, cl);
          if (!sE) quad(S, [X1, y0, Z1], [X1, y0, Z0], [X1, y1, Z0], [X1, y1, Z1], cd, cd, cl, cl); if (!sW) quad(S, [X0, y0, Z0], [X0, y0, Z1], [X0, y1, Z1], [X0, y1, Z0], cd, cd, cl, cl);
        });
      }
    }


    // ---------- 屋子 ----------
    const runs = (ch, fn) => { for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (tIn(x, y) === ch && tIn(x - 1, y) !== ch) { let n = 1; while (tIn(x + n, y) === ch) n++; fn(x, y, n); } };
    const rugCol = () => { const P = m.pal || {}; const c = SP.hall || !P.rug || P.rug === '#ffca28' ? SP.accent : P.rug, q = C(c), l = q.r * .3 + q.g * .6 + q.b * .1; return l > .36 ? mix(c, '#9a6a48', Math.min(.42, (l - .36) * .9 + .12)) : c; };
    function buildRoom() {
      const W = m.W, H = m.H, z = m.z || 0;
      WOOD = z === 4 && SP.floor === 'tile' ? '#c9a271' : mix(SP.tc, '#b07a45', SP.rest || SP.shop ? .85 : .55); WOOD2 = A.shade(WOOD, .76);
      wallMat.map = wallTex(SP.wall, SP.wc, SP.tc, SP.accent); floorMat.map = floorTex(SP.floor, SP.fc, SP.f2, SP.accent);
      decMat.map = decGMat.map = atlasTex(SP.accent, SP.em, mix(rugCol(), '#7a2f2a', .25));
      // 屋子外面一片：比屋里暗、带一点屋子的颜色
      const bgc = mix(mix(SP.wc, SP.accent, .4), '#10111c', .86); renderer.setClearColor(C(bgc), Q.post ? 0 : 1);   // 底色的 alpha 是 0：墙顶化进黑里的地方不描边（premultipliedAlpha 要关着，不然底色会被乘成全黑）。省电档没有后期、直接画到画布上：alpha 要是 1，不然露出来的是网页的底色
      U.uFogC.value.set(bgc); U.uFogP.value.set(60, 70, 0);
      const fl = [[1, 1, W - 1, H - 1]];
      for (let x = 0; x < W; x++) { if (EXIT.includes(tIn(x, 0))) fl.push([x - .1, .6, x + 1.1, 1]); if (EXIT.includes(tIn(x, H - 1))) fl.push([x - .1, H - 1, x + 1.1, H - .6]); }
      for (let y = 0; y < H; y++) { if (EXIT.includes(tIn(0, y))) fl.push([.6, y - .1, 1, y + 1.1]); if (EXIT.includes(tIn(W - 1, y))) fl.push([W - 1, y - .1, W - .6, y + 1.1]); }
      planeOf(fl, 0, floorMat);
      const border = (x, y) => x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1, sol = (x, y) => (border(x, y) ? !EXIT.includes(tIn(x, y)) : 'WX'.includes(tIn(x, y)));
      const walls = outerWalls();
      blockWalls(sol, border, PH, { thin: true, cap: mix(SP.tc, '#fff0d6', .16), deep: z === 8 ? '#4a3c22' : mix(SP.tc, bgc, .72) });
      if (z === 8 && SP.hall) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(d => sol(x + d[0], y + d[1]))) { const s = x * 7 + y * 3; place(x + .5, PH + .05, y + .5, 0, CLT(x, y), () => { [[0, 0, .5], [.6, .35, .34], [-.62, .2, .38], [.25, -.55, .32], [-.4, -.6, .3], [.75, -.4, .24], [-.15, .65, .3]].forEach((q, i) => ball(S, q[2], 1, q[0], q[2] * .5, q[1], { sy: .72, lump: .2, seed: s + i, col: leafC('#2f6b3a', LEAF[(i + s) % 4], '#9ad46c') })); for (let i = 0; i < 4; i++) sph(S, .07, ['#ff7f9a', '#ffc24a', '#ff9ad0', '#fff0a8'][i], Math.cos(i * 1.7 + s) * .55, .42, Math.sin(i * 1.7 + s) * .5); }); }
      buildAO((x, y) => (sol(x, y) ? 1 : 'kQPYpdtZrbnB'.includes(tIn(x, y) || '?')));
      rugs(); roomThings(walls); iceFloor();
    }
    // 地毯：一片一片的 u，边上一圈滚边、东西两头带流苏；大的地毯正中一朵花
    function rugs() {
      const is = (x, y) => tIn(x, y) === 'u', rc = rugCol(), base = C(rc), edge = C(mix(rc, '#fff1cc', .72)), dk = C(A.shade(rc, .74)), y0 = .016, seen = {};
      const Q = (a, b, c, d, yy, col) => quad(S, [a, yy, d], [c, yy, d], [c, yy, b], [a, yy, b], col, col, col, col);
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        if (!is(x, y)) continue;
        const n = is(x, y - 1), s = is(x, y + 1), w = is(x - 1, y), e = is(x + 1, y), i = .07, x0 = x + (w ? 0 : i), x1 = x + 1 - (e ? 0 : i), z0 = y + (n ? 0 : i), z1 = y + 1 - (s ? 0 : i), b = .075, g = .035;
        Q(x0, z0, x1, z1, y0, base);
        [[!n, x0, z0, x1, z0 + b], [!s, x0, z1 - b, x1, z1], [!w, x0, z0, x0 + b, z1], [!e, x1 - b, z0, x1, z1]].forEach(q => { if (q[0]) Q(q[1], q[2], q[3], q[4], y0 + .003, dk); });
        [[!n, x0 + (w ? 0 : b), z0 + b, x1 - (e ? 0 : b), z0 + b + g], [!s, x0 + (w ? 0 : b), z1 - b - g, x1 - (e ? 0 : b), z1 - b], [!w, x0 + b, z0 + (n ? 0 : b), x0 + b + g, z1 - (s ? 0 : b)], [!e, x1 - b - g, z0 + (n ? 0 : b), x1 - b, z1 - (s ? 0 : b)]].forEach(q => { if (q[0]) Q(q[1], q[2], q[3], q[4], y0 + .004, edge); });
        [[n && w && !is(x - 1, y - 1), x0, z0], [n && e && !is(x + 1, y - 1), x1 - b, z0], [s && w && !is(x - 1, y + 1), x0, z1 - b], [s && e && !is(x + 1, y + 1), x1 - b, z1 - b]].forEach(q => { if (q[0]) Q(q[1], q[2], q[1] + b, q[2] + b, y0 + .003, dk); });
        [[n && w && !is(x - 1, y - 1), x0 + b, z0 + b, -1, -1], [n && e && !is(x + 1, y - 1), x1 - b, z0 + b, 1, -1], [s && w && !is(x - 1, y + 1), x0 + b, z1 - b, -1, 1], [s && e && !is(x + 1, y + 1), x1 - b, z1 - b, 1, 1]].forEach(q => { if (!q[0]) return; const sx = -q[3], sz2 = -q[4], X2 = q[1], Z2 = q[2], far = (v, s2) => v - s2 * b, bx = (a2, b2, c2, d2) => Q(Math.min(a2, c2), Math.min(b2, d2), Math.max(a2, c2), Math.max(b2, d2), y0 + .004, edge); bx(X2 + sx * g, Z2, far(X2, sx), Z2 + sz2 * g); bx(X2, Z2 + sz2 * g, X2 + sx * g, far(Z2, sz2)); });
        if (!w || !e) for (let k = 0; k < 9; k++) { const zz = y + .1 + k * .1; if (!w) Q(x0 - .06, zz, x0, zz + .035, y0 - .004, edge); if (!e) Q(x1, zz, x1 + .06, zz + .035, y0 - .004, edge); }
        if (seen[x + ',' + y]) continue;
        const st = [[x, y]]; let a = x, B = x, c = y, d = y; seen[x + ',' + y] = 1;
        while (st.length) { const q = st.pop(); a = Math.min(a, q[0]); B = Math.max(B, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(v => { const X = q[0] + v[0], Y = q[1] + v[1], k = X + ',' + Y; if (is(X, Y) && !seen[k]) { seen[k] = 1; st.push([X, Y]); } }); }
        let best = 0, R0 = [a, c, B, d]; for (let X = a; X <= B; X++) for (let Y = c; Y <= d; Y++) for (let X1 = X + 2; X1 <= B; X1++) for (let Y1 = Y; Y1 <= d; Y1++) { const ar = (X1 - X + 1) * (Y1 - Y + 1); if (ar <= best) continue; let ok = true; for (let i2 = X; ok && i2 <= X1; i2++) for (let j2 = Y; j2 <= Y1; j2++) if (!is(i2, j2)) { ok = false; break; } if (ok) { best = ar; R0 = [X, Y, X1, Y1]; } }
        const cx = (R0[0] + R0[2] + 1) / 2, cy = (R0[1] + R0[3] + 1) / 2, sz = Math.min(1.9, Math.min(R0[2] - R0[0] + 1, R0[3] - R0[1] + 1) * .72);   // 连着的这片地毯里最大的一块长方形的正中间
        if (best && sz >= 1.2 && is(Math.floor(cx), Math.floor(cy))) {
          const u = CELL(15), uc = [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2], ur = (u[2] - u[0]) / 2 * .94, N = seg(28), Rr = sz / 2, at = (a, r, yy) => [cx + Math.cos(a) * r, yy, cy + Math.sin(a) * r], W1 = C('#ffffff');
          while (D.u.length < D.p.length / 3 * 2) D.u.push(0, 0);
          for (let k = 0; k < N; k++) { const a0 = k / N * 6.28319, a1 = (k + 1) / N * 6.28319; [[0, 0], [a1, 1], [a0, 1]].forEach(([a, r]) => { pushV(D, cx + Math.cos(a) * Rr * r, y0 + .006, cy + Math.sin(a) * Rr * r, [0, 1, 0], W1); D.u.push(uc[0] + Math.cos(a) * ur * r, uc[1] - Math.sin(a) * ur * r); }); quad(S, at(a1, Rr - .01, y0 + .0065), at(a0, Rr - .01, y0 + .0065), at(a0, Rr + .05, y0 + .0065), at(a1, Rr + .05, y0 + .0065), edge, edge, edge, edge); }
          pad(D, NOLOW);
        }
      }
    }
    const seedOf = () => (m.id || '').split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) & 1023;
    // 屋里的东西：按地图上的字放家具，再布置墙
    function roomThings(walls) {
      const W = m.W, H = m.H, hall = SP.hall, z = m.z || 0, wl = (x, y) => 'WX'.includes(tIn(x, y));   // 地图外面 tIn 是空串，也算墙
      const faceOf = (x, y) => (wl(x, y - 1) ? 0 : wl(x, y + 1) ? Math.PI : wl(x - 1, y) ? Math.PI / 2 : wl(x + 1, y) ? -Math.PI / 2 : 0);
      const used = {}, seed = seedOf();
      runs('k', (x, y, n) => place(x + n / 2, 0, y + .5, n > 1 ? (wl(x, y - 1) || !wl(x, y + 1) ? 0 : Math.PI) : faceOf(x, y), [x + n / 2, y + .5, 0, 0], () => (SP.shop ? K.goods(n, seed + x + y) : K.shelf(n, seed + x * 3 + y))));
      runs('Q', (x, y, n) => {
        for (let i = 0; i < n; i++) place(x + i + .5, 0, y + .5, 0, null, () => K.counter(i === 0, i === n - 1, SP.rest ? '#35b3a2' : SP.accent));
        const top = (i, dx, fn) => place(x + i + .5 + dx, .71, y + .46, 0, null, fn);
        if (SP.rest) {
          top(0, .1, K.tray); if (n > 2) top(Math.floor(n / 2), .34, K.bell);
          top(n - 1, 0, () => { cyl(S, .05, .04, .14, '#8fc7d8', -.1, 0, 0, 10); for (let i = 0; i < 5; i++) sph(S, .05, ['#ff9bb5', '#fff1a8', '#ffffff'][i % 3], -.1 + Math.cos(i * 1.3) * .06, .19 + (i % 2) * .05, Math.sin(i * 1.3) * .06); rbox(S, .22, .03, .16, '#fffdf4', .2, 0, .04, .005); });
        } else if (SP.shop) { top(n - 1, 0, K.register); top(0, 0, () => { for (let i = 0; i < 4; i++) cyl(S, .05, .05, .12, ['#e8604c', '#4aa3df', '#6cc06a', '#f2b632'][i], -.22 + i * .14, 0, 0, 10); }); }
        else { top(0, 0, () => { rbox(S, .3, .03, .22, '#fffdf4', 0, 0, 0, .005); rbox(S, .2, .05, .26, BOOKC[2], .28, 0, 0, .01); }); if (n > 2) top(n - 1, 0, K.bell); }
      });
      const school = /^i3/.test(m.id), lab = z === 4 && m.room !== 'C' && m.room !== 'M';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = tIn(x, y), s = seed + x * 7 + y * 13, one = (fn, low, ry) => place(x + .5, 0, y + .5, ry || 0, low || null, fn);
        if (c === 'P') one(K.computer, null, faceOf(x, y));
        else if (c === 't') one(K.tv, null, faceOf(x, y));
        else if (c === 'p') one(() => (hall && z === 2 ? K.planter(s) : K.plant(s, hall)));
        else if (c === 'd' && tIn(x, y - 1) !== 'd') { let n = 1; while (tIn(x, y + n) === 'd') n++; one(() => K.bed(n, ['#6fa8cf', '#e58f7a', '#8dbb74', '#b99ad6'][s % 4])); }
        else if (c === 'B') one(() => { const b0 = S; S = TH; K.sign(); S = b0; }, null);
        else if (c === '%') one(K.stairs, CL(x, y), faceOf(x, y));
        else if (c === 'r' || c === 'b') one(() => iceRock(s));
        else if (c === 'f') fenceAt(x, y);
        else if (c === 'Y' && !used[x + ',' + y]) {
          if (school) { one(() => K.table(1, 1, s, 'desk')); continue; }
          let w = 1, d = 1; while (tIn(x + w, y) === 'Y' && !used[(x + w) + ',' + y]) w++;
          const row = yy => { for (let i = 0; i < w; i++) if (tIn(x + i, yy) !== 'Y') return false; return tIn(x - 1, yy) !== 'Y' && tIn(x + w, yy) !== 'Y'; }; while (row(y + d)) d++;
          for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) used[(x + i) + ',' + (y + j)] = 1;
          place(x + w / 2, 0, y + d / 2, 0, null, () => K.table(w, d, s, SP.shop ? 'shop' : lab ? 'lab' : 'home'));
        }
      }
      dressWalls(walls, seed, hall, z);
    }
    function iceRock(s) { ball(S, .4, tier === 'high' ? 2 : 1, 0, .26, 0, { sx: 1, sy: .86, sz: .95, lump: .22, seed: s, col: leafC('#7f93a8', '#a9bccb', '#f6fbff') }); ball(S, .17, 1, .28, .1, .2, { lump: .2, seed: s + 4, col: leafC('#7f93a8', '#a9bccb', '#eef6fb') }); }
    function fenceAt(x, y) {
      const is = (a, b) => tIn(a, b) === 'f', l = is(x - 1, y), r = is(x + 1, y), u = is(x, y - 1), d = is(x, y + 1), me = KIND === 'base', c = me ? '#8f99ad' : WOOD, c2 = me ? '#5b6479' : WOOD2;
      place(x + .5, 0, y + .5, 0, null, () => {
        cyl(S, .05, .045, .8, c2, 0, 0, 0, 8); sph(S, .06, c, 0, .82, 0);
        const arm = ry => place2(0, 0, 0, ry, () => { [.3, .62].forEach(h => rod(S, [0, h, 0], [.5, h, 0], .028, c, 6)); if (me) for (let i = 1; i < 4; i++) rod(S, [i * .13, .04, 0], [i * .13, .72, 0], .014, c, 5); });
        if (r || (!l && !u && !d)) arm(0); if (l || (!r && !u && !d)) arm(Math.PI); if (u) arm(Math.PI / 2); if (d) arm(-Math.PI / 2);
      });
    }
    // 每座岛墙上挂的小东西：[怎么画, 挂多高]
    const PROPS = {
      sea: [[() => H.buoy(), 1.5], [() => H.wheel(), 1.55], [() => H.frame(2, .62, .62), 1.2], [() => H.frame(3, .8, .6), 1.2]], crayon: [[() => H.crayon(), 1.5], [() => H.frame(14, .62, .62, '#f6c445'), 1.2], [() => H.frame(14, .5, .5, '#5aa7d6'), 1.3], [() => H.flags(1.3), 1.95]],
      farm: [[() => H.frame(9, .62, .66), 1.2], [() => H.leafy(.9), 1.95], [() => H.frame(1, .7, .5), 1.25]], school: [[() => H.frame(5, 1, .62), 1.15], [() => H.frame(3, .86, .62), 1.15], [() => cyl0(.26), 1.7], [() => H.frame(14, .5, .5), 1.25]],
      lab: [[() => H.screen(6, .86, .56), 1.15], [() => H.screen(7, .66, .5), 1.2], [() => H.pipe(1), 2.05]], circus: [[() => H.flags(1.3), 2], [() => H.banner(1), 1], [() => H.balloons(), 1.5], [() => H.frame(9, .56, .6, '#d9534f'), 1.2]],
      gear: [[() => H.gear(.36), 1.55], [() => cyl0(.34), 1.6], [() => H.gear(.22), 1.9], [() => H.pipe(1), 2.1]], party: [[() => H.balloons(), 1.5], [() => H.flags(1.3), 2], [() => H.frame(9, .56, .6, '#f7b7cf'), 1.2]],
      jungle: [[() => H.leafy(1), 2.1], [() => H.rug(.6, .9), 1], [() => H.frame(1, .7, .55), 1.2]], city: [[() => H.frame(3, .86, .62, '#4b5563'), 1.15], [() => H.screen(6, .7, .5), 1.2], [() => cyl0(.26), 1.7]],
      sport: [[() => H.flags(1.3), 2], [() => H.banner(1), 1], [() => H.frame(9, .56, .6, '#e2574c'), 1.2]], snow: [[() => H.skis(), 1.4], [() => H.rug(.6, .9), 1], [() => H.frame(2, .62, .62), 1.2]],
      ruin: [[() => H.sun(.36), 1.6], [() => H.rug(.6, .9), 1], [() => H.frame(3, .8, .6), 1.2]], league: [[() => H.banner(1.15), .95]],
      rest: [[() => H.frame(10, .62, .62, '#35b3a2'), 1.2], [() => H.frame(1, .74, .56, '#e7d9bd'), 1.2], [() => H.leafy(.9), 2.05]], shop: [[() => H.frame(11, .7, .56, '#f29b2b'), 1.2], [() => H.flags(1.3), 2], [() => H.frame(9, .56, .6, '#f29b2b'), 1.2]],
    };
    // 布置墙：窗、画、灯、旗子，按屋子的种类和岛换花样
    function dressWalls(walls, seed, hall, z) {
      const on = (w, y, fn, dx, lo) => { const c = Math.cos(w.ry), s = Math.sin(w.ry); place(w.x + (dx || 0) * c, y, w.z - (dx || 0) * s, w.ry, lo || w.low, fn); };
      const win = (w, ww, hh) => { on(w, 1.12, () => H.window(ww || .95, hh || .95, z === 11)); on(w, 0, () => shaft(ww || .95, hh || .95), 0, w.lowR); lamp(w.x + w.n[0] * 1.5, .9, w.z + w.n[1] * 1.5, 3.2, '#ffe9c0', .3); };
      const wl = w => { on(w, 1.55, () => K.wallLamp(SP.grand ? '#fff0c0' : null)); lamp(w.x + w.n[0] * .4, 1.75, w.z + w.n[1] * .4, 3.6, SP.grand ? SP.gold : '#ffd28a', .5); };
      const tall = w => 'kW'.includes(w.front || ' '), mid = w => 'tP'.includes(w.front || ' '), prop = PROPS[SP.prop] || PROPS.sea;
      let k = seed % 3;
      [0, 1, 2, 3].forEach(d => {
        const list = walls.filter(w => w.d === d).sort((a, b) => a.i - b.i), n = list.length; if (!n) return; const c = (n - 1) / 2;
        list.forEach((w, i) => {
          const o = Math.abs(i - c);
          if (tall(w)) return;
          if (hall) {
            const dr = d === 0 ? Math.min(...[0, 1, 2, 3].map(k2 => (EXIT.includes(tIn(w.i - k2, 0)) || EXIT.includes(tIn(w.i + k2, 0)) ? k2 : 9))) : 9;
            if (dr === 1) { wl(w); return; } if (dr === 2) { on(w, .74, () => H.banner(1.5)); return; }
            if (d === 0 && o < .6) { if (i <= c) on(w, 1.02, () => { rbox(S, 1.5, 1.34, .05, A.shade(SP.tc, .9), 0, -.02, .02, .03); dec(D, 0, 1.36, 1.2, 0, .05, .05); }, o < .1 ? 0 : .5); return; }
            if (d === 0 && o < 1.6) { wl(w); return; }
            const st = (d % 2 ? i : Math.round(o)) % 4;
            if (SP.grand && st === 0) { place(w.x + w.n[0] * .12, 0, w.z + w.n[1] * .12, w.ry, w.lowR, () => K.column(WH, '#f5efe2', SP.tc)); return; }
            if (st === 1) on(w, .95, () => H.banner(1.2)); else if (st === 2) wl(w);
            else if (st === 3) { if (d % 2 && i % 8 === 3) win(w, .8, 1); else { const q = prop[k++ % prop.length]; on(w, q[1], q[0]); } }
            else on(w, 0, () => rbox(S, .2, WH - .1, .09, A.shade(SP.tc, 1.05), 0, 0, .04, .02), .5);
            return;
          }
          if (SP.rest && d === 0 && o < 2.6) { if (o < .1) on(w, .95, () => { shellSign(.5); dec(D, 10, .62, .62, 0, .19, .09); }); else if (Math.abs(o - 2) < .6) on(w, 1.16, () => H.screen(i < c ? 7 : 6, .74, .48), (i < c ? 1 : -1) * .22); return; }
          if (d === 2) { if (o > 1.2 && i % 2) on(w, 1.2, () => H.frame(1 + (i % 4 > 1 ? 1 : 0), .66, .52)); return; }
          const st = i % 3, w0 = d === 0 ? (n % 2 ? 1 : 2) : 1;
          if (st === w0 && !mid(w)) win(w);
          else if (st === (w0 + 2) % 3 && i > 0 && i < n - 1 && !mid(w)) { const q = prop[k++ % prop.length]; on(w, q[1], q[0]); }
          else if (st === (w0 + 1) % 3 && !mid(w) && i > 0 && i < n - 1 && (i + d) % 2) wl(w);
        });
      });
    }
    function shellSign(r) { put(S, new T3.CylinderGeometry(r, r, .05, seg(28)).rotateX(Math.PI / 2), '#ffffff', 0, r, .03); put(S, new T3.TorusGeometry(r, .035, 6, seg(28)), '#35b3a2', 0, r, .05); for (let i = 0; i < 12; i++) { const a = i * .5236; sph(G, .022, '#ffd9a0', Math.cos(a) * (r - .07), r + Math.sin(a) * (r - .07), .07); } }
    // 窗户照进来的光：斜着的光片 + 地上四块光斑
    function shaft(w, h) {
      const y0 = 1.12, f = t => .8 + t * 1.15, sk = t => .5 * (1 + t * .5), a = C('#ffe9b8').multiplyScalar(.12), z0 = C('#000000'), b = C('#ffe3a4').multiplyScalar(.2);
      [0, .5, 1].forEach(t => { const y = y0 + h * t, s = sk(t); ray([[-w / 2 + s, .02, f(t)], [w / 2 + s, .02, f(t)], [w / 2, y, .03], [-w / 2, y, .03]], z0, a); });
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const t0 = j * .52, t1 = t0 + .46, x0 = -w / 2 + i * .52 * w, x1 = x0 + .46 * w; ray([[x0 + sk(t1), .021, f(t1)], [x1 + sk(t1), .021, f(t1)], [x1 + sk(t0), .021, f(t0)], [x0 + sk(t0), .021, f(t0)]], b, b); }
    }
    // 出口外面照进来的天光：铺在地上的一片，从外面（离出口格中心 u0 远）往里（-u1）淡掉，两边也是慢慢淡的——有直边就像地上放了块发亮的板子
    function daylight(x, y, d, c, k, u0, u1) {
      const px = -d[1], pz = d[0], W = [-1, -.66, -.33, 0, .33, .66, 1], f = [0, .34, .84, 1, .84, .34, 0], N = 6, at = (a, t) => { const u = lerp(u0, -u1, t), w = lerp(.5, .98, t); return [x + .5 + d[0] * u + px * a * w, .03, y + .5 + d[1] * u + pz * a * w]; };
      const col = (i, t) => _a.copy(C(c)).multiplyScalar(k * f[i] * Math.pow(1 - t, 1.25) * Math.min(1, .35 + t * 5)).clone();
      for (let j = 0; j < N; j++) for (let i = 0; i < 6; i++) { const t0 = j / N, t1 = (j + 1) / N; quad(RY, at(W[i + 1], t0), at(W[i], t0), at(W[i], t1), at(W[i + 1], t1), col(i + 1, t0), col(i, t0), col(i, t1), col(i + 1, t1)); }
    }
    // 冰：比地面高一点点的一整片，边上一圈雪
    function iceFloor() {
      const cells = [], is = (x, y) => { const c = tIn(x, y); return c === 'I' || ((c === 'r' || c === 'p' || c === 'o') && (tIn(x - 1, y) === 'I' || tIn(x + 1, y) === 'I' || tIn(x, y - 1) === 'I' || tIn(x, y + 1) === 'I')); };
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (is(x, y)) cells.push([x, y, x + 1, y + 1]);
      INFO.ice = cells.length; if (!cells.length) return;
      planeOf(cells, .014, iceMat, '#a8dcf2');
      const c0 = C('#f7fcff'), c1 = C('#d5e9f4');
      cells.forEach(([x, y]) => [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach((d, i) => {
        if (is(x + d[0], y + d[1])) return; const w = .1 + rnd(x, y, i) * .05, q = i === 0 ? [x, y - .04, x + 1, y + w] : i === 2 ? [x, y + 1 - w, x + 1, y + 1.04] : i === 1 ? [x + 1 - w, y, x + 1.04, y + 1] : [x - .04, y, x + w, y + 1];
        quad(S, [q[0], .02, q[3]], [q[2], .02, q[3]], [q[2], .02, q[1]], [q[0], .02, q[1]], c0, c0, c1, c1);
      }));
    }


    // ---------- 洞穴、海底：石头是一整块连着的「山体」，地面按水边切开 ----------
    const MG = 5;   // 地图外面再补几格石头
    const clampi = (v, a, b) => (v < a ? a : v > b ? b : v);
    let PASS = new Set();   // 出口外面的通道（在地图里面、本来是石头的格子）：只管样子，走不走得过去是 world.js 的事
    const passOf = () => { PASS = new Set(); for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (EXIT.includes(tIn(x, y))) { const d = exitDir(x, y, (a, b) => a >= 0 && b >= 0 && a < m.W && b < m.H && !'XRWL'.includes(tIn(a, b))); for (let i = 1; i <= 3; i++) PASS.add((x + d[0] * i) + ',' + (y + d[1] * i)); } };
    // 出口朝哪边：在地图边上就朝外；不在边上的朝着石头、背着路
    const exitDir = (x, y, open) => (y === m.H - 1 || (!open(x, y + 1) && open(x, y - 1)) ? [0, 1] : y === 0 || !open(x, y - 1) ? [0, -1] : x === 0 ? [-1, 0] : [1, 0]);
    const rockAt = (x, y) => {   // 这一格是不是石头（地图外面都是，出口外面留三格通道，看着是一条往外走的路，不是墙上一个缺口）
      if (PASS.has(x + ',' + y)) return false;
      return x < 0 || y < 0 || x >= m.W || y >= m.H || 'XRWL'.includes(tIn(x, y));
    };
    // 一格格的 0 / 1 变成连着的高低：v(x, y) 是格子中心的值，at(X, Z) 中间插值
    function fieldOf(v) {
      const w = m.W + MG * 2 + 2, h = m.H + MG * 2 + 2, a = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = v(x - MG - 1, y - MG - 1);
      return (X, Z) => { const u = X - .5 + MG + 1, q = Z - .5 + MG + 1, x = clampi(Math.floor(u), 0, w - 2), y = clampi(Math.floor(q), 0, h - 2), fx = clamp(u - x, 0, 1), fy = clamp(q - y, 0, 1), i = y * w + x; return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + w] * (1 - fx) + a[i + w + 1] * fx) * fy; };
    }
    // 沿着「值 = thr」把平面切开：里面的多边形给 poly（顶点 [x, z, 在不在边上]），边上的一段给 seg（从 p 到 q）
    function march(x0, z0, x1, z1, st, f, thr, poly, seg, skip) {
      const nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st); let up = new Float32Array(nx + 1), dn = new Float32Array(nx + 1);
      for (let i = 0; i <= nx; i++) up[i] = f(x0 + i * st, z0) - thr;
      for (let j = 0; j < nz; j++) {
        const za = z0 + j * st, zb = za + st; for (let i = 0; i <= nx; i++) dn[i] = f(x0 + i * st, zb) - thr;
        for (let i = 0; i < nx; i++) {
          const V = [up[i], up[i + 1], dn[i + 1], dn[i]]; if (V[0] <= 0 && V[1] <= 0 && V[2] <= 0 && V[3] <= 0) continue;
          const xa = x0 + i * st, xb = xa + st; if (skip && skip(xa + st / 2, za + st / 2)) continue;
          const P = [[xa, za], [xb, za], [xb, zb], [xa, zb]], out = [], cr = [];
          for (let k = 0; k < 4; k++) { const a = V[k], b = V[(k + 1) % 4]; if (a > 0) out.push([P[k][0], P[k][1], 0]); if ((a > 0) !== (b > 0)) { const t = a / (a - b), n = P[(k + 1) % 4], c = [lerp(P[k][0], n[0], t), lerp(P[k][1], n[1], t), 1]; out.push(c); cr.push([c, a > 0]); } }
          poly(out); if (seg) for (let k = 0; k < cr.length; k++) if (cr[k][1]) seg(cr[k][0], cr[(k + 1) % cr.length][0]);
        }
        const t = up; up = dn; dn = t;
      }
    }
    const pushV = (b, x, y, z, n, c) => { b.p.push(x, y, z); b.n.push(n[0], n[1], n[2]); b.c.push(c.r, c.g, c.b); };
    // 石头山体
    const subOf = () => (m.W * m.H > 700 ? Math.min(Q.sub, 3) : Q.sub);   // 石头一格分几份：特别大的图（海底隧道 40 × 24）粗一点，重画影子的那一帧也在预算里
    function rockMass(o) {
      const st = 1 / subOf(), b = mkBag(), F = fieldOf((x, y) => (rockAt(x, y) ? 1 : 0)), THR = .56;
      const jit = (X, Z) => F(X, Z) + (vnoise(X * 1.7 + 3, Z * 1.7) - .5) * .2 * (1 - Math.abs(F(X, Z) * 2 - 1));
      // 离路多远：越往里越高、越暗
      const W2 = m.W + 2 * (MG + 1), H2 = m.H + 2 * (MG + 1), dg = new Uint8Array(W2 * H2).fill(9); let q = [];
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (!rockAt(x - MG - 1, y - MG - 1)) { dg[y * W2 + x] = 0; q.push(x, y); }
      for (let i = 0; i < q.length; i += 2) { const x = q[i], y = q[i + 1], d = dg[y * W2 + x] + 1; if (d > 5) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W2 && Y < H2 && dg[Y * W2 + X] > d) { dg[Y * W2 + X] = d; q.push(X, Y); } } }
      const DP = fieldOf((x, y) => Math.min(5, dg[clampi(y + MG + 1, 0, H2 - 1) * W2 + clampi(x + MG + 1, 0, W2 - 1)]));
      const H0 = o.h || 1.2, capY = (X, Z) => { const d = DP(X, Z), n = vnoise(X * .55 + 9, Z * .55 + 4), n2 = vnoise(X * 1.9, Z * 1.9 + 7); return H0 + clamp(d - .6, 0, 3) * (o.rise || .34) * (.5 + n) + (n2 - .5) * .3 + (n - .5) * .35; };
      const capN = (X, Z) => { const e = .16, dx = capY(X + e, Z) - capY(X - e, Z), dz = capY(X, Z + e) - capY(X, Z - e), l = Math.hypot(dx, 2 * e, dz); return [-dx / l, 2 * e / l, -dz / l]; };
      const out = (X, Z) => { const e = .22, dx = F(X - e, Z) - F(X + e, Z), dz = F(X, Z - e) - F(X, Z + e), l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
      const cTop = C(o.top), cIn = C(o.deep), cLo = C(A.shade(o.side, .62)), cHi = C(A.shade(o.side, 1.12)), _k = new T3.Color();
      const topC = (X, Z) => _k.copy(cTop).lerp(cIn, clamp((DP(X, Z) - 1.5) / 2.6, 0, 1));
      const RN = tier === 'low' ? [[-.04, .12], [.5, .13], [1, -.04]] : [[-.04, .1], [.22, .19], [.6, .13], [.88, .06], [1, -.05]];
      const ring = (p, k) => { const d = p.o || (p.o = out(p[0], p[1])), t = RN[k][0], n = k === RN.length - 1 ? 0 : (vnoise(p[0] * 2.6 + k * 7, p[1] * 2.6 + k * 3) - .5) * .16, r = RN[k][1] + n, X = p[0] + d[0] * r, Z = p[1] + d[1] * r; return [X, k === RN.length - 1 ? capY(X, Z) : t * H0, Z, d]; };
      let tri0 = 0;
      march(-MG, -MG, m.W + MG, m.H + MG, st, jit, THR, pts => {
        const v = pts.map(p => { if (p[2]) { const r = ring(p, RN.length - 1); return { x: r[0], y: r[1], z: r[2] }; } return { x: p[0], y: capY(p[0], p[1]), z: p[1] }; });
        v.forEach(q2 => { q2.n = capN(q2.x, q2.z); const c = topC(q2.x, q2.z); q2.c = { r: c.r, g: c.g, b: c.b }; });
        for (let i = 1; i + 1 < v.length; i++) { [v[0], v[i + 1], v[i]].forEach(k => pushV(b, k.x, k.y, k.z, k.n, k.c)); tri0++; }
      }, (p, q2) => {
        const L = Math.hypot(q2[0] - p[0], q2[1] - p[1]); if (L < .002) return;
        for (let k = 0; k < RN.length - 1; k++) {
          const a = ring(p, k), e = ring(q2, k), c = ring(q2, k + 1), d = ring(p, k + 1), ny = [.0, -.15, .2, .45, .8], n = (r, i) => { const y = RN.length === 3 ? [0, .1, .6][i] : ny[i] || 0, l = Math.hypot(1, y); return [r[3][0] / l, y / l, r[3][1] / l]; };
          const c0 = _a.copy(cLo).lerp(cHi, RN[k][0]), k0 = { r: c0.r, g: c0.g, b: c0.b }, c1 = _a.copy(cLo).lerp(cHi, RN[k + 1][0]), k1 = { r: c1.r, g: c1.g, b: c1.b };
          const wx = (e[0] - a[0]), wz = (e[2] - a[2]), s = wx * a[3][1] - wz * a[3][0];   // 朝外的那一面要在正面
          const T = s > 0 ? [[a, k, k0], [e, k, k0], [c, k + 1, k1], [a, k, k0], [c, k + 1, k1], [d, k + 1, k1]] : [[e, k, k0], [a, k, k0], [d, k + 1, k1], [e, k, k0], [d, k + 1, k1], [c, k + 1, k1]];
          T.forEach(t => pushV(b, t[0][0], t[0][1], t[0][2], n(t[0], t[1]), t[2]));
        }
      }, (X, Z) => DP(X, Z) > 4.4);
      b.l = []; for (let i = 0; i < b.p.length / 3; i++) b.l.push(0, 0, 0, 0);
      const g = bakeL(b); own.push(g); still(add(new T3.Mesh(g, rockMat), true, true));
      INFO.rock = Math.round(b.p.length / 9);
      SP.capY = capY; SP.deep = DP;
    }
    // 地面：水边切成弯弯的岸，往下有一截坡；水面低一点
    function groundMass(o) {
      const b = mkBag(), isW = (x, y) => '~D'.includes(tIn(x, y) || ' '), near = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (isW(x + i, y + j)) return true; return false; };
      const c = C('#ffffff'), up = [0, 1, 0], cells = []; let any = false;
      for (let y = -4; y < m.H + 4; y++) for (let x = -4; x < m.W + 4;) { if (near(x, y)) { any = true; x++; continue; } let n = 1; while (x + n < m.W + 4 && !near(x + n, y)) n++; cells.push([x, y, x + n, y + 1]); x += n; }
      cells.forEach(([x0, z0, x1, z1]) => [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]].forEach(v => pushV(b, v[0], 0, v[1], up, c)));
      if (any) {
        const F = fieldOf((x, y) => (isW(x, y) ? 0 : 1)), g = (X, Z) => F(X, Z) + (vnoise(X * 1.9 + 5, Z * 1.9) - .5) * .16 * (1 - Math.abs(F(X, Z) * 2 - 1)), dk = C(A.shade(o.side, .7)), st = 1 / subOf();
        march(-1, -1, m.W + 1, m.H + 1, st, g, .5, pts => { for (let i = 1; i + 1 < pts.length; i++) [pts[0], pts[i + 1], pts[i]].forEach(k => pushV(b, k[0], 0, k[1], up, c)); }, (p, q) => {
          const e = .2, nx = g(p[0] - e, p[1]) - g(p[0] + e, p[1]), nz = g(p[0], p[1] - e) - g(p[0], p[1] + e), l = Math.hypot(nx, nz) || 1, n = [nx / l * .8, .6, nz / l * .8], s = (q[0] - p[0]) * n[2] - (q[1] - p[1]) * n[0], A1 = s > 0 ? p : q, B1 = s > 0 ? q : p, ox = nx / l * .16, oz = nz / l * .16;
          [[A1, -.5, dk, 1], [B1, -.5, dk, 1], [B1, 0, c, 0], [A1, -.5, dk, 1], [B1, 0, c, 0], [A1, 0, c, 0]].forEach(k => pushV(b, k[0][0] + ox * k[3], k[1], k[0][1] + oz * k[3], n, k[2]));
        }, (X, Z) => !near(Math.floor(X), Math.floor(Z)));
        const list = []; for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (near(x, y)) list.push([x, y, x + 1, y + 1]);
        const wm = o.lava ? lavaMat : waterMat; planeOf(list, -.17, wm, '#ffffff').castShadow = false; INFO.water = list.length; INFO.lava = !!o.lava;
        if (!o.lava) planeOf(list, -.52, flatMat, A.shade(o.water || '#2d6f96', .5));
      }
      for (let i = 0; i < b.p.length; i += 3) b.u.push(b.p[i] / 3, -b.p[i + 2] / 3);
      const geo = bakeL(b); own.push(geo); still(add(new T3.Mesh(geo, earthMat), false, true));
    }
    // 地的细节：小石子、裂纹、深浅的块（白底，乘上地的颜色）
    function earthTex(kind, c1, c2) {
      return tileTex('earth', TX, TX, (g, w) => {
        const r = (a, b) => hash2(a * 17 + 3, b * 11 + 5), k = w / 512, wrap = (x, y, R, fn) => { for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) if (x + dx > -R && x + dx < w + R && y + dy > -R && y + dy < w + R) { g.save(); g.translate(x + dx, y + dy); fn(); g.restore(); } };
        g.fillStyle = c1; g.fillRect(0, 0, w, w);
        for (let i = 0; i < 46; i++) { const R = (26 + r(i, 1) * 60) * k; wrap(r(i, 2) * w, r(i, 3) * w, R, () => { g.globalAlpha = .16; g.fillStyle = i % 2 ? c2 : A.shade(c1, 1.12); g.beginPath(); g.ellipse(0, 0, R, R * (.5 + r(i, 4) * .4), r(i, 5) * 3, 0, 7); g.fill(); }); }
        if (kind === 'sand') for (let i = 0; i < 16; i++) { const y0 = (i + r(i, 6) * .5) * w / 16; g.globalAlpha = .22; g.strokeStyle = i % 2 ? A.shade(c1, 1.2) : A.shade(c2, .86); g.lineWidth = 4 * k; g.beginPath(); for (let x = 0; x <= 32; x++) g[x ? 'lineTo' : 'moveTo'](x * w / 32, y0 + Math.sin(x / 32 * 6.2832 * 2 + i) * 7 * k + Math.sin(x / 32 * 6.2832 * 5 + i * 3) * 3 * k); g.stroke(); }
        else for (let i = 0; i < 9; i++) { g.globalAlpha = .3; g.strokeStyle = A.shade(c2, .68); g.lineWidth = 2.6 * k; const x = (.12 + r(i, 7) * .76) * w, y = (.12 + r(i, 8) * .76) * w; g.beginPath(); g.moveTo(x, y); let px = x, py = y, a = r(i, 9) * 6.3; for (let j = 0; j < 4; j++) { a += (r(i, j + 20) - .5) * 1.5; px += Math.cos(a) * 20 * k; py += Math.sin(a) * 20 * k; g.lineTo(px, py); } g.stroke(); }
        for (let i = 0; i < (kind === 'sand' ? 60 : 95); i++) { const R = (2.5 + r(i, 31) * r(i, 32) * 11) * k; wrap(r(i, 33) * w, r(i, 34) * w, R * 2, () => { g.globalAlpha = .55; g.fillStyle = A.shade(c2, .62); g.beginPath(); g.ellipse(1.5 * k, 2.4 * k, R, R * .78, 0, 0, 7); g.fill(); g.fillStyle = A.shade(kind === 'sand' && i % 5 === 0 ? '#ffd9c8' : c1, .92 + r(i, 35) * .34); g.globalAlpha = .9; g.beginPath(); g.ellipse(0, 0, R, R * .78, 0, 0, 7); g.fill(); }); }
        g.globalAlpha = 1;
      });
    }
    const GEMS = ['#58c8e8', '#ff9ac0', '#7fd87a', '#8fd0ff', '#6fe0d0', '#ffb86a', '#f7c04a', '#ff9ad0', '#8fe07a', '#ffc24a', '#7ac8ff', '#9ad8ff', '#c79bff'];
    function buildCave() {
      const P = m.pal || {}, sea = KIND === 'sea', lava = /^#e0662f$/i.test(P.water || '') || m.def && m.def.cave === 'lava', ice = [].concat(...m.grid).includes('I') || (m.def && m.def.cave === 'ice');
      const fl = sea ? '#e6d3a4' : P.floor || '#8a7560', f2 = sea ? '#cdb888' : P.floor2 || A.shade(fl, .9), wl = sea ? '#4d7a94' : P.wall || A.shade(fl, .7), tp = sea ? '#6fa79c' : P.wallTop || A.shade(fl, .82), gem = sea ? '#8ff0e0' : lava ? '#ff9a3c' : ice ? '#9fe4ff' : GEMS[(m.z || 0) % 13];
      const bg = sea ? '#12688a' : lava ? '#2a1410' : ice ? '#2f4c66' : DARK ? '#0b0a12' : mix(wl, '#12111c', .72);
      renderer.setClearColor(C(bg), Q.post ? 0 : 1); U.uFogC.value.set(bg); U.uFogP.value.set(sea ? 7 : 10, sea ? 20 : 19, sea ? .94 : 1);
      earthMat.map = earthTex(sea ? 'sand' : 'rock', mix(fl, '#ffffff', .12), f2); decMat.map = decGMat.map = atlasTex(SP.accent, 'shell', SP.accent);
      passOf(); buildAO((x, y) => rockAt(x, y) || 'rbno'.includes(tIn(x, y) || ' '));
      rockMass({ h: sea ? 1.05 : 1.25, rise: sea ? .26 : .36, side: mix(wl, tp, .35), top: mix(tp, '#ffffff', sea ? .06 : .1), deep: mix(tp, bg, .86) });
      groundMass({ side: wl, lava, water: P.water }); iceFloor();
      const seed = seedOf(), list = [], LF = Q.life; let nT = 0; const torches = [];
      const inOpen = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && !'XRWL'.includes(tIn(x, y));
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        const c = tIn(x, y), s = seed + x * 13 + y * 7, r0 = rnd(x, y, seed), N = rockAt(x, y - 1), plain = ':.,_'.includes(c);
        if (rockAt(x, y)) {   // 石头顶上的小东西（跟着石头一起矮下去）
          const d = SP.deep(x + .5, y + .5); if (d > 2.2) continue;
          if (r0 < (sea ? .3 : .16) * (.4 + LF)) place(x + .3 + rnd(x, y, 2) * .4, SP.capY(x + .5, y + .5) - .06, y + .3 + rnd(x, y, 3) * .4, rnd(x, y, 4) * 6, CLT(x, y), () => (sea ? coral(s) : r0 < .05 || ice || lava ? K.crystal(.34 + rnd(x, y, 5) * .34, gem) : K.stalag(.3 + rnd(x, y, 5) * .5, .12, tp)));
          continue;
        }
        if (c === 'r') place(x + .5, 0, y + .5, 0, null, () => (ice ? iceRock(s) : boulder(S, s, mix(tp, '#ffffff', .08))));
        else if (c === '%') place(x + .5, 0, y + .5, N ? 0 : rockAt(x, y + 1) ? Math.PI : rockAt(x - 1, y) ? Math.PI / 2 : rockAt(x + 1, y) ? -Math.PI / 2 : 0, CL(x, y), () => stoneSteps(mix(fl, '#ffffff', .2)));
        else if (c === 'f') fenceAt(x, y);
        else if (c === 'B') place(x + .5, 0, y + .5, 0, null, () => { const b0 = S; S = TH; K.sign(); S = b0; });
        if (EXIT.includes(c)) {   // 出口：外面的天光
          const d = exitDir(x, y, inOpen);
          daylight(x, y, d, sea ? '#c8fff4' : '#fff2cf', ice ? .3 : DARK ? .42 : .5, 3, 1.9); lamp(x + .5 + d[0] * .4, 1, y + .5 + d[1] * .4, 3.4, sea ? '#c8fff4' : '#ffe9c0', .7);
        }
        if (c === 'U') { pillar(x + .5, y + .5); lamp(x + .5, 1, y + .5, 3.6, '#bff4ff', .26); }
        if (!plain) continue;
        // 贴着石头根的小东西，放在石头那一边，不占路
        if (N) {
          const wall3 = rockAt(x - 1, y - 1) && rockAt(x + 1, y - 1);
          if (!sea && !DARK && !ice && wall3 && torches.every(t => Math.hypot(t[0] - x, t[1] - y) > 7.5)) { torches.push([x, y]); place(x + .5, .62, y + .07, 0, CL(x, y - 1), K.torch); lamp(x + .5, 1.15, y + .45, 5.2, lava ? '#ff9a50' : '#ffb866', .95, 1); nT++; continue; }
          if (r0 < .24) { place(x + .22 + rnd(x, y, 6) * .56, 0, y + .06, rnd(x, y, 7) * 6, null, () => (sea ? coral(s) : r0 < .06 && !lava ? K.mushroom(.2 + rnd(x, y, 8) * .14, ice ? '#9ad8ff' : GEMS[(m.z + 4) % 13]) : r0 < .13 ? K.crystal(.3 + rnd(x, y, 8) * .4, gem) : K.stalag(.3 + rnd(x, y, 8) * .5, .11, tp))); if (r0 < .13 && !sea) lamp(x + .5, .4, y + .4, DARK ? 1.6 : 2.6, gem, DARK ? .3 : .5); }
        } else if (r0 < .05 * (.5 + LF) && (rockAt(x - 1, y) || rockAt(x + 1, y)) && !'%e^'.includes(tIn(x, y + 1) || ' ')) { const L = rockAt(x - 1, y); place(x + (L ? .08 : .92), 0, y + .5, r0 * 90, null, () => (sea ? coral(s) : r0 < .02 ? K.mushroom(.2, GEMS[(m.z + 4) % 13]) : K.stalag(.36, .1, tp))); }
        else if (!sea && !lava && !ice && r0 > .965) list.push([x, y]);
      }
      INFO.torch = nT;
      if (lava) { let last = []; for (let y = 1; y < m.H; y++) for (let x = 1; x < m.W; x++) if (tIn(x, y) === '~' && last.every(t => Math.hypot(t[0] - x, t[1] - y) > 3.4)) { last.push([x, y]); lamp(x + .5, .5, y + .5, 4.6, '#ff7a30', .9, .4); } }
      // 小水洼
      if (list.length) {
        // 边上颜色深、中间映着一点光；底下垫一块软软的湿印子（借圆影子那张图）。不然是一片硬边的蓝漆
        const g = mkBag(), n = 26, dp = [], du = [], lip = C('#5d5148'), mid = C('#b9ad9c'), eye = C('#f2f0e6');
        list.forEach(([x, y]) => {
          const a0 = .26 + rnd(x, y, 1) * .16, b0 = a0 * (.62 + rnd(x, y, 2) * .25), tw = rnd(x, y, 3) * 3, cx = x + .5, cz = y + .5;
          const p = (k, f) => { const t = k / n * 6.2832, q = f * (1 + .13 * Math.sin(t * 2 + x) + .1 * Math.sin(t * 3 + y * 2)), u = Math.cos(t) * a0 * q, v = Math.sin(t) * b0 * q; return [cx + u * Math.cos(tw) - v * Math.sin(tw), .012, cz + u * Math.sin(tw) + v * Math.cos(tw)]; };
          for (let i = 0; i < n; i++) { tri(g, [cx, .012, cz], p(i + 1, .7), p(i, .7), eye, mid, mid); quad(g, p(i, 1), p(i, .7), p(i + 1, .7), p(i + 1, 1), lip, mid, mid, lip); }
          const r = a0 * 2.1; [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]].forEach(([i, j]) => { dp.push(cx + i * r, .008, cz + j * r); du.push((i + 1) / 2, (j + 1) / 2); });
        });
        const geo = bakeL(g), wet = new T3.BufferGeometry(); wet.setAttribute('position', new T3.Float32BufferAttribute(dp, 3)); wet.setAttribute('uv', new T3.Float32BufferAttribute(du, 2)); own.push(geo, wet);
        still(add(new T3.Mesh(wet, blobMat), false, false)); still(add(new T3.Mesh(geo, waterMat), false, true)); INFO.puddle = list.length;
      }
      if (sea) seaLife(); else if (!DARK) motes(lava ? '#ffb25a' : ice ? '#ffffff' : '#ffe9c0', lava ? 1 : .35);
    }
    const boulder = (b, s, c) => { ball(b, .42, tier === 'high' ? 2 : 1, 0, .28, 0, { sx: 1, sy: .84, sz: .96, lump: .24, seed: s, col: leafC(A.shade(c, .6), A.shade(c, .94), A.shade(c, 1.22)) }); ball(b, .15, 1, .3, .08, .22, { lump: .2, seed: s + 4, col: leafC(A.shade(c, .6), A.shade(c, .9), A.shade(c, 1.15)) }); };
    function stoneSteps(c) { for (let i = 0; i < 4; i++) rbox(S, .92, .1 + i * .15, .25, A.shade(c, .8 + i * .08), 0, 0, .375 - i * .25, .02); [-.5, .5].forEach(x => rbox(S, .16, .85, .9, A.shade(c, .72), x, 0, -.05, .04)); ray([[-.42, .6, -.48], [.42, .6, -.48], [.42, 1.8, -.48], [-.42, 1.8, -.48]], C('#fff0c0').multiplyScalar(.36), C('#000000')); }
    function coral(s) {
      const c = ['#ff7f7a', '#ffb15c', '#e87ab8', '#b98af0', '#ffd66e'][s % 5 < 0 ? s % 5 + 5 : s % 5], t = Math.abs(s) % 3;
      if (t === 0) for (let i = 0; i < 6; i++) { const a = i * 1.05 + s, l = .2 + rnd(i, s, 1) * .22, x = Math.cos(a) * .07, z = Math.sin(a) * .07, e = [x + Math.cos(a) * l * .5, l, z + Math.sin(a) * l * .5]; rod(S, [x, 0, z], e, .035, A.shade(c, .85), 7); sph(S, .048, A.shade(c, 1.15), e[0], e[1], e[2]); const f = [e[0] * .6 + .07, l * .95, e[2] * .6 - .05]; rod(S, [e[0] * .55, l * .5, e[2] * .55], f, .025, c, 6); sph(S, .034, A.shade(c, 1.2), f[0], f[1], f[2]); }
      else if (t === 1) { ball(S, .2, 2, 0, .12, 0, { sx: 1, sy: .8, sz: 1, lump: .34, seed: s, col: leafC(A.shade(c, .62), c, A.shade(c, 1.25)) }); ball(S, .12, 1, .2, .06, .08, { sx: 1, sy: .8, sz: 1, lump: .3, seed: s + 2, col: leafC(A.shade(c, .62), A.shade(c, .9), A.shade(c, 1.2)) }); }
      else for (let i = 0; i < 4; i++) { const a = i * 1.57 + s, h = .16 + rnd(i, s, 3) * .2; cyl(S, .035, .06, h, c, Math.cos(a) * .09, 0, Math.sin(a) * .09, 9); cyl(S, .05, .045, .02, A.shade(c, .5), Math.cos(a) * .09, h - .012, Math.sin(a) * .09, 9); }
    }
    // 浮上水面的光柱：几片竖着交叉的光，两边和上头慢慢淡掉；脚下一圈亮的水纹。人站在里面要看得清，所以每一片都很淡
    function pillar(x, z) {
      const c = C('#bff6ff'), W = [-1, -.6, -.25, .25, .6, 1], f = [0, .5, 1, 1, .5, 0], Y = [[.04, .5], [1, .75], [2.2, .55], [3.6, 0]], k = .07, v = q => c.clone().multiplyScalar(k * q);
      for (let a = 0; a < 3; a++) { const t = a / 3 * Math.PI + .3, ux = Math.cos(t) * .56, uz = Math.sin(t) * .56; for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const p = (n, h) => [x + ux * W[n], Y[h][0], z + uz * W[n]]; quad(RY, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), v(f[i] * Y[j][1]), v(f[i + 1] * Y[j][1]), v(f[i + 1] * Y[j + 1][1]), v(f[i] * Y[j + 1][1])); } }
      const n = 20, q = (R, i) => { const t = i / n * 6.2832; return [x + Math.cos(t) * R, .04, z + Math.sin(t) * R]; }, lit = c.clone().multiplyScalar(.07), dk = C('#000000');
      for (let i = 0; i < n; i++) { tri(RY, [x, .04, z], q(.44, i + 1), q(.44, i), lit, lit, lit); quad(RY, q(.44, i), q(.44, i + 1), q(.86, i + 1), q(.86, i), lit, lit, dk, dk); }
      tor(G, .5, .022, '#d8fcff', x, .05, z, Math.PI / 2); tor(G, .7, .014, '#9fe8f2', x, .045, z, Math.PI / 2);
    }
    // ---------- 会动的小东西：气泡、鱼、灰尘、火星 ----------
    const lives = [], _o = new T3.Object3D();
    function swarm(geo, mat, n, step, cast) { if (n < 1) { geo.dispose(); return; } own.push(geo); const im = new T3.InstancedMesh(geo, mat, n); im.frustumCulled = false; own.push(im); add(im, !!cast, false); const L = { im, n, step, s: Array.from({ length: n }, (_, i) => [rnd(i, 1, 7), rnd(i, 2, 7), rnd(i, 3, 7), rnd(i, 4, 7)]) }; lives.push(L); }
    function seaLife() {
      const cells = []; for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (tIn(x, y) === ',') cells.push([x, y]);
      const fr = mkBag(), b0 = S; S = fr; [[0, 0, .95, 0], [.1, .04, .72, 2.1], [-.08, .07, .6, 4]].forEach(q => { const c0 = C('#1f6b4c'), c1 = C('#6fcf7a'), N = 5; for (let i = 0; i < N; i++) { const w = t => .085 * Math.sin(Math.PI * Math.min(1, t * .85 + .15)) + .012, p = (t, s) => { const a = q[3] + t * 1.1; return [q[0] + Math.cos(a) * w(t) * s + Math.sin(t * 5 + q[3]) * .05, t * q[2], q[1] + Math.sin(a) * w(t) * s]; }; const t0 = i / N, t1 = (i + 1) / N, k0 = c0.clone().lerp(c1, t0), k1 = c0.clone().lerp(c1, t1); quad(fr, p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1), k0, k0, k1, k1); } }); S = b0;
      const nK = tier === 'high' ? 4 : tier === 'mid' ? 3 : 2, kl = []; cells.forEach(([x, y]) => { for (let i = 0; i < nK; i++) kl.push({ x: x + .2 + (i % 2) * .5 + rnd(x, y, i) * .2, z: y + .2 + (i >> 1) * .45 + rnd(x, y, i + 5) * .2, ry: rnd(x, y, i + 9) * 6.3, s: .7 + rnd(x, y, i + 13) * .55 }); });
      inst(bakeL(fr), weedMat, kl, false); INFO.kelp = cells.length;
      const bub = mkBag(); ball(bub, .05, 1, 0, 0, 0, { col: c => c.set('#dffaff') });
      swarm(bakeL(bub), glowMat, Math.round(34 * Q.life) + 4, (o, s, t, cx, cz) => { const y = (t * (.25 + s[2] * .3) + s[3] * 5) % 3.4; o.position.set(cx + (s[0] - .5) * 15 + Math.sin(t + s[0] * 9) * .12, y, cz + (s[1] - .5) * 15); o.scale.setScalar(.4 + s[2] * .9); });
      const f = mkBag(); ball(f, .13, 1, 0, 0, 0, { sx: .42, sy: .72, sz: 1.2, col: (c, nx, ny) => c.set(ny > .3 ? '#ff8f4a' : ny < -.4 ? '#fff0d8' : '#ffb35c') }); [[[0, 0, -.13], [0, .1, -.27], [0, -.1, -.27]], [[0, 0, -.13], [0, -.1, -.27], [0, .1, -.27]], [[0, .07, .05], [0, .17, -.05], [0, .07, -.08]], [[0, .07, .05], [0, .07, -.08], [0, .17, -.05]]].forEach(q => tri(f, q[0], q[1], q[2], C('#ff7a3a')));
      swarm(bakeL(f), propMat, Math.round(16 * Q.life) + 2, (o, s, t, cx, cz) => { const a = t * (.25 + s[2] * .2) * (s[3] > .5 ? 1 : -1) + s[0] * 6.3, R = 3 + s[1] * 5, g = s[3] > .5 ? 1 : -1; o.position.set(cx + Math.cos(a) * R, 1 + s[2] * 1.2 + Math.sin(t * .7 + s[0] * 8) * .15, cz + Math.sin(a) * R * .8); o.rotation.y = -a + (g > 0 ? 0 : Math.PI) + Math.sin(t * 7 + s[1] * 9) * .14; o.scale.setScalar(.7 + s[0] * .7); });
      // 从水面斜着照下来的光
      const c = C('#9ff0ff').multiplyScalar(.15), z = C('#000000'); for (let y = 2; y < m.H - 2; y += 5) for (let x = 2; x < m.W - 2; x += 6) { const X = x + rnd(x, y, 1) * 4, Z = y + rnd(x, y, 2) * 3, w = .5 + rnd(x, y, 3) * .7; if (rockAt(Math.floor(X), Math.floor(Z))) continue; const Y = [[.05, 0], [1.1, .55], [2.4, 1], [4.4, 0]], at = (a, h) => { const t = Y[h][0] / 4.4; return [X + 1.4 * t + a * w * (1 + .2 * t), Y[h][0], Z - .8 * t]; }; for (let h = 0; h < 3; h++) [-1, 1].forEach(sd => { const a0 = c.clone().multiplyScalar(Y[h][1]), a1 = c.clone().multiplyScalar(Y[h + 1][1]); quad(RY, at(0, h), at(sd, h), at(sd, h + 1), at(0, h + 1), a0, z, z, a1); }); }
    }
    function motes(c, k) { const b = mkBag(); put(b, new T3.OctahedronGeometry(.016), c, 0, 0, 0); swarm(bakeL(b), glowMat, Math.round(46 * Q.life * k) + 3, (o, s, t, cx, cz) => { o.position.set(cx + (s[0] - .5) * 13 + Math.sin(t * .3 + s[2] * 9) * .5, (s[3] * 3 + t * (.05 + .1 * s[2] * k)) % 2.8 + .1, cz + (s[1] - .5) * 13 + Math.cos(t * .23 + s[3] * 9) * .5); o.scale.setScalar(.5 + s[2]); }); }
    function stepLives(t, cx, cz) { for (const L of lives) { for (let i = 0; i < L.n; i++) { _o.rotation.set(0, 0, 0); L.step(_o, L.s[i], t, cx, cz); _o.updateMatrix(); L.im.setMatrixAt(i, _o.matrix); } L.im.instanceMatrix.needsUpdate = true; } }

    // ---------- 嘘声团基地、神殿：砌出来的墙 ----------
    function buildHold() {
      const P = m.pal || {}, me = KIND === 'base', fl = P.floor || (me ? '#9aa1ad' : '#c9bfa8'), wl = P.wall || '#4b5160', tp = P.wallTop || '#626a7a', bg = me ? '#14161f' : '#2b2620', h = me ? 1.62 : 1.75;
      WOOD = me ? '#6b7388' : '#a98c5c'; WOOD2 = A.shade(WOOD, .74);
      wallMat.map = wallTex(me ? 'metal' : 'block', mix(wl, tp, me ? .75 : .8), '#3a3a44', SP.accent); floorMat.map = floorTex(me ? 'metal' : 'stone', mix(fl, me ? '#7a8296' : '#ffffff', me ? .35 : .05), mix(P.floor2 || A.shade(fl, .9), me ? '#6a7288' : fl, .3), SP.accent); decMat.map = decGMat.map = atlasTex(SP.accent, me ? 'hush' : 'sun', SP.accent);
      renderer.setClearColor(C(bg), Q.post ? 0 : 1); U.uFogC.value.set(bg); U.uFogP.value.set(11, 20, 1);
      const sol = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || 'XWR'.includes(tIn(x, y)), out = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H;
      const isW = c => c === '~'; if ([].concat(...m.grid).some(isW)) { earthMat.map = floorMat.map; groundMass({ side: wl, water: P.water }); } else planeOf([[0, 0, m.W, m.H]], 0, floorMat);
      blockWalls(sol, out, h, { thin: false, lip: true, cap: me ? mix(tp, '#8a93ad', .25) : mix(tp, '#fff3d8', .18), deep: mix(tp, bg, .62) });
      buildAO((x, y) => sol(x, y) || 'frbn'.includes(tIn(x, y) || ' ')); iceFloor();
      const seed = seedOf(), done = []; let n = 0;
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        const c = tIn(x, y), N = sol(x, y - 1), L = sol(x - 1, y), R = sol(x + 1, y), r0 = rnd(x, y, seed), s = seed + x * 5 + y * 11;
        if (sol(x, y)) continue;
        if (c === 'f') fenceAt(x, y); else if (c === '%') place(x + .5, 0, y + .5, N ? 0 : L ? Math.PI / 2 : R ? -Math.PI / 2 : Math.PI, CL(x, y), () => stoneSteps(me ? '#8a93a8' : fl));
        else if (c === 'r') place(x + .5, 0, y + .5, r0 * 1.5, null, () => (me ? K.crate(s) : boulder(S, s, mix(tp, '#ffffff', .1))));
        else if (c === 'B') place(x + .5, 0, y + .5, 0, null, () => { const b0 = S; S = TH; K.sign(); S = b0; });
        if (EXIT.includes(c)) { const d = y === m.H - 1 ? 1 : y === 0 ? -1 : sol(x, y + 1) ? 1 : -1; daylight(x, y, [0, d], '#fff2cf', .46, .55, 1.9); lamp(x + .5, 1, y + .5, 3.2, '#ffe9c0', .6); }
        if (!N || !'_:'.includes(c)) continue;
        const on = (yy, fn) => place(x + .5, yy, y + .06, 0, CL(x, y - 1), fn);
        if (done.every(t => Math.hypot(t[0] - x, t[1] - y) > (me ? 4.6 : 5.6))) {
          done.push([x, y]); n++;
          if (me) { const c2 = n % 3 ? '#ffd9a0' : '#c9a0ff'; on(1.06, () => { rbox(S, .34, .1, .12, '#565f74', 0, .1, .05, .02); box(G, .28, .05, .1, c2, 0, .06, .06); }); lamp(x + .5, 1.1, y + .5, 4.2, c2, .75); } else { on(.6, K.torch); lamp(x + .5, 1.2, y + .5, 4.8, '#ffbe70', .9, 1); }
          continue;
        }
        const wide = sol(x - 1, y - 1) && sol(x + 1, y - 1);
        if (me) { if (r0 < .2) on(.75, () => H.screen(r0 < .1 ? 6 : 7, .74, .46)); else if (r0 < .5 && wide) on(1.22, () => H.pipe(1)); else if (r0 < .62) on(.02, () => place2(0, 0, .12, 0, () => K.speaker(.72), .7)); else if (r0 < .72) on(.35, () => H.frame(3, .62, .5, '#4a5064')); else if (r0 < .84) { on(.05, () => { for (let i = 0; i < 3; i++) rod(S, [-.4 + i * .3, 1.1 - i * .2, .03], [-.12 + i * .3, .05, .06], .022, ['#c0564a', '#4a5064', '#d9b04a'][i], 5); }); } }
        else if (r0 < .3) on(.1, () => { const c1 = mix(tp, '#fff3d8', .3); rbox(S, .7, 1.2, .07, c1, 0, 0, .02, .02); put(S, new T3.TorusGeometry(.2, .035, 6, seg(18)), SP.accent, 0, .78, .07); put(S, new T3.CylinderGeometry(.08, .08, .03, 12).rotateX(Math.PI / 2), SP.accent, 0, .78, .07); }); else if (r0 < .5) on(.5, () => H.leafy(.8)); else if (r0 < .62) on(0, () => place2((r0 - .56) * 5, 0, .08, 0, () => K.plant(s)));
      }
      if (!me) { for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (tIn(x, y) === 'Z') lamp(x + .5, .8, y + .6, 2.8, '#c8b0ff', .6); }
      motes(me ? '#cfd6ff' : '#ffe9c0', .4); INFO.holdLamps = n;
    }


    // ---------- 机关地板（over 图层）：一格一块微微鼓起来的圆角砖，颜色和字照地图数据；没有字的连成一片（马路、斑马线）。换了只重建这一层 ----------
    function overTexOf(list, P, cols, px) {
      const rows = Math.ceil(list.length / cols);
      const t = canvasTex(cols * px, rows * px, (g, W0, H0) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W0, H0);
        list.forEach((ch, i) => {
          const d = P[ch]; if (!d) return; const c = d.c || d, x = (i % cols) * px, y = Math.floor(i / cols) * px, k = px / 100;
          g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.rect(0, 0, 100, 100); g.clip();
          g.fillStyle = c; g.fillRect(0, 0, 100, 100);
          if (d.t) {
            const gr = g.createLinearGradient(0, 0, 0, 100); gr.addColorStop(0, 'rgba(255,255,255,.26)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.1)'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100);
            g.strokeStyle = A.shade(c, .72); g.lineWidth = 4.5; A.rr(g, 7, 7, 86, 86, 13); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.6; A.rr(g, 10.5, 10.5, 79, 79, 11); g.stroke();
            const tx = window.EchoGame && EchoGame.termOf ? EchoGame.termOf('sign', d.t) : d.t, n = [...tx].length, emo = /\p{Extended_Pictographic}/u.test(tx);
            let fs = emo ? 56 : n > 6 ? 22 : n > 3 ? 30 : n > 1 ? 40 : 52; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 ' + fs + 'px "Baloo 2", Nunito, sans-serif';
            // 放不下：两个词的先分两行（「sudah melihat」），还不行再缩小
            const ws = tx.split(' '), hf = Math.ceil(ws.length / 2), rows = ws.length > 1 && g.measureText(tx).width > 78 ? [ws.slice(0, hf).join(' '), ws.slice(hf).join(' ')] : [tx];
            const w = Math.max(...rows.map(x => g.measureText(x).width)); if (w > 78) { fs = Math.max(11, fs * 78 / w); g.font = '800 ' + fs + 'px "Baloo 2", Nunito, sans-serif'; }
            const each = f => rows.forEach((x, k) => f(x, 53 + (k - (rows.length - 1) / 2) * fs * 1.05));
            const tc = d.tc || '#2b2b3a'; if (!emo) { g.lineJoin = 'round'; g.lineWidth = fs * .13; g.strokeStyle = /^#f/i.test(tc) ? A.shade(c, .55) : 'rgba(255,255,255,.75)'; each((x, y) => g.strokeText(x, 50, y)); }
            g.fillStyle = tc; each((x, y) => g.fillText(x, 50, y));
          } else if (/^#f[a-f0-9]f[a-f0-9]f[a-f0-9]$/i.test(c)) { g.fillStyle = '#58636f'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#f7f7f2'; for (let j = 0; j < 2; j++) g.fillRect(0, 8 + j * 50, 100, 34); }   // 斑马线
          else { for (let j = 0; j < 40; j++) { g.globalAlpha = .12; g.fillStyle = j % 2 ? '#ffffff' : '#000000'; g.fillRect(hash2(j, i) * 100, hash2(j, i + 7) * 100, 3, 3); } g.globalAlpha = 1; }
          g.restore();
        });
      });
      t.anisotropy = Q.aniso; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter; return t;
    }
    function buildOver() {
      if (overG) { world.remove(overG); overOwn.forEach(o => o.dispose()); } overOwn = []; overG = null; INFO.over = 0; INFO.overKey = '';
      const P = m.def && m.def.paint; if (!P || !m.over) return;
      const set = []; let n = 0; m.over.forEach(r => r.forEach(ch => { if (P[ch]) { n++; if (!set.includes(ch)) set.push(ch); } })); if (!n) return;
      const list = [' '].concat(set), cols = Math.ceil(Math.sqrt(list.length)), rows = Math.ceil(list.length / cols), tex = overTexOf(list, P, cols, Q.over), b = mkBag(), at = (x, y) => (m.over[y] && P[m.over[y][x]] ? m.over[y][x] : '');
      const uvOf = i => [(i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows, 1 / cols, 1 / rows], w0 = uvOf(0), wu = w0[0] + w0[2] / 2, wv = w0[1] + w0[3] / 2;
      const vert = (x, y, z, nx, ny, nz, c, u, v) => { b.p.push(x, y, z); b.n.push(nx, ny, nz); b.c.push(c.r, c.g, c.b); b.u.push(u, v); };
      const one = C('#ffffff');
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        const ch = at(x, y); if (!ch) continue;
        const d = P[ch], U4 = uvOf(list.indexOf(ch)), flat = !d.t, hh = flat ? .016 : .05, i0 = flat ? 0 : .045, bv = flat ? 0 : .03, sd = C(A.shade(d.c || d, .62)), sl = C(A.shade(d.c || d, .95));
        const R = flat ? 0 : .13, n0 = flat ? 1 : tier === 'low' ? 2 : 4, ring = (ins) => { const o = [], a = i0 + ins, r = Math.max(.001, R - ins); if (flat) return [[0, 0], [1, 0], [1, 1], [0, 1]]; [[1 - a - r, a + r, -Math.PI / 2], [1 - a - r, 1 - a - r, 0], [a + r, 1 - a - r, Math.PI / 2], [a + r, a + r, Math.PI]].forEach(q => { for (let k = 0; k <= n0; k++) { const t = q[2] + k / n0 * Math.PI / 2; o.push([q[0] + Math.cos(t) * r, q[1] + Math.sin(t) * r]); } }); return o; };
        const top = ring(bv), out = ring(0), uv = q => [U4[0] + clamp(q[0], .004, .996) * U4[2], U4[1] + (1 - clamp(q[1], .004, .996)) * U4[3]], K0 = top.length;
        for (let k = 0; k < K0; k++) {
          const p = top[k], q = top[(k + 1) % K0], ce = uv([.5, .5]), pu = uv(p), qu = uv(q);
          vert(x + .5, hh, y + .5, 0, 1, 0, one, ce[0], ce[1]); vert(x + q[0], hh, y + q[1], 0, 1, 0, one, qu[0], qu[1]); vert(x + p[0], hh, y + p[1], 0, 1, 0, one, pu[0], pu[1]);
          if (flat) continue;
          const a = out[k], e = out[(k + 1) % K0], nx = (p[0] + q[0]) / 2 - .5, nz = (p[1] + q[1]) / 2 - .5, l = Math.hypot(nx, nz) || 1, N = [nx / l * .75, .66, nz / l * .75];
          [[a, 0, sd], [q, hh, sl], [e, 0, sd], [a, 0, sd], [p, hh, sl], [q, hh, sl]].forEach(t => vert(x + t[0][0], t[1], y + t[0][1], N[0], N[1], N[2], t[2], wu, wv));
        }
      }
      b.l = []; const geo = bakeL(b); overMat.map = tex; overMat.needsUpdate = false; overG = still(new T3.Mesh(geo, overMat)); overG.receiveShadow = !!Q.shadow; overOwn = [geo, tex]; world.add(overG);
      INFO.over = n; INFO.overKey = m.over.map(r => r.join('')).join('|');
    }

    // ---------- 地标 Z：照 markKinds 的顺序（从上到下、从左到右）；没写的在屋里是雕像，别处按这座岛的 ----------
    function buildMarks() {
      const zk = (m.def && m.def.markKinds) || []; let zi = 0; INFO.marks = [];
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        if (tIn(x, y) !== 'Z') continue;
        const kind = zk[zi++] || (m.kind === 'inside' ? 'statue' : MARK_OF[m.theme] || 'stone'), wl = (a, b) => (KIND === 'room' ? 'WX'.includes(tIn(a, b)) : KIND === 'base' || KIND === 'temple' ? 'XWR'.includes(tIn(a, b)) : rockAt(a, b)), N = wl(x, y - 1), S1 = wl(x, y + 1);
        INFO.marks.push(kind);
        const ry = N || !S1 ? 0 : Math.PI, low = null;
        const solidMark = fn => place(x + .5, 0, y + .5, ry, low, fn);
        if (kind === 'board') solidMark(() => { [-.42, .42].forEach(k => { rbox(TH, .07, 1.5, .07, WOOD2, k, 0, -.02, .015); box(TH, .09, .06, .46, WOOD2, k, 0, 0); }); rbox(TH, .98, .76, .06, WOOD, 0, .72, 0, .02); dec(D, 5, .86, .62, 0, .79, .04); rbox(TH, .86, .04, .1, WOOD, 0, .68, .06, .01); box(TH, .1, .03, .03, '#ffffff', .2, .72, .08); });
        else if (kind === 'photo') solidMark(() => { rbox(TH, .86, .74, .06, '#b98a4a', 0, .62, -.2, .02); dec(D, 1, .7, .58, 0, .7, -.165); [-.3, .3].forEach(k => rod(TH, [k, 0, .12], [k * .4, 1.3, -.24], .025, WOOD2, 6)); rbox(TH, .7, .05, .12, WOOD, 0, .56, -.14, .01); });
        else if (kind === 'speaker') solidMark(() => { cyl(TH, .24, .2, .09, '#4b5568', 0, 0, 0, 16); cyl(TH, .045, .04, .92, '#8b98a8', 0, .08, 0, 10); put(TH, new T3.CylinderGeometry(.3, .07, .34, seg(20), 1, true).rotateX(Math.PI / 2), SP.accent, 0, 1.12, .16); put(TH, new T3.CylinderGeometry(.295, .06, .33, seg(20), 1, true).rotateX(Math.PI / 2).scale(-1, 1, 1), '#f4efe2', 0, 1.12, .165); tor(TH, .3, .022, '#f4efe2', 0, 1.12, .33); rbox(TH, .16, .2, .18, '#5a6577', 0, 1.02, -.08, .03); sph(G, .05, '#ffe08a', 0, 1.12, .1); });
        else if (kind === 'crystal') { solidMark(() => { cyl(TH, .34, .28, .2, '#b9ab8c', 0, 0, 0, 8); K.crystal(1.15, '#c9a4ff'); }); lamp(x + .5, .9, y + .7, 2.8, '#c8a6ff', .75); }
        else if (KIND === 'base' && kind === 'statue') { solidMark(() => { rbox(TH, .62, .72, .5, '#4a5064', 0, 0, 0, .03); rbox(TH, .68, .08, .56, '#69728c', 0, .7, 0, .02); cyl(TH, .19, .17, .06, '#d9b04a', 0, .77, 0, 16); sph(G, .14, '#ff4a3c', 0, .83, 0, 1, .62, 1); box(TH, .4, .12, .02, '#d9b04a', 0, .3, .255); }); lamp(x + .5, 1, y + .6, 2, '#ff6a5a', .6); }
        else { const b0 = TH.p.length / 3; solidMark(() => markInto(TH, kind, 0, 0, 0)); if (KIND === 'room') void b0; }
      }
    }

    // ---------- 会动、会消失的：机关门、裂开的岩石、小树、推得动的大石头、地上的道具 ----------
    let obstM = [], bouldM = [], gateM = [], pickS = [];
    const STEP = {};
    function buildMovables() {
      obstM = []; bouldM = []; gateM = []; pickS = []; Object.keys(STEP).forEach(k => delete STEP[k]);
      const P = m.pal || {}, rock = P.rock || '#a39b8b';
      const mk = (fn, x, z, ry, mat) => { const b = mkBag(), b0 = S; S = b; fn(b); S = b0; const g = bakeL(b); own.push(g); const o = new T3.Mesh(g, mat || propMat); o.position.set(x, 0, z); o.rotation.y = ry || 0; return add(o, true); };
      const sol = (x, y) => ('WXRLZ|kQpPYr'.includes(tIn(x, y)) ? 1 : 0);
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
        const c = tIn(x, y);
        if (c === 'n') obstM.push({ g: mk(b => { trunkTo(b, [[0, 0, 0], [.02, .22, 0], [0, .42, 0]], .09, .06, tier === 'high' ? 10 : 6, C('#5f3a1e'), C('#7a4a26')); ball(b, .34, 1, 0, .62, 0, { sy: .9, lump: .12, col: leafC('#3f7f3a', '#63ab4c', '#9fd66e'), seed: x + y }); ball(b, .22, 1, .12, .9, .05, { lump: .12, col: leafC('#4c8f42', '#7cc05a', '#b6e482'), seed: x * 3 + y }); }, x + .5, y + .5), key: x + ',' + y });
        else if (c === 'b') obstM.push({ g: mk(b => { ball(b, .42, tier === 'high' ? 2 : 1, 0, .34, 0, { sx: 1.05, sy: .95, lump: .2, col: leafC(A.shade(rock, .62), A.shade(rock, 1.02), A.shade(rock, 1.3)), seed: x + y * 3 }); [[0, .62, .37, .12, .4, .42], [.12, .4, .42, -.04, .2, .43], [.12, .4, .42, .26, .26, .37], [0, .62, .37, -.12, .46, .4]].forEach(q => rod(b, [q[0], q[1], q[2]], [q[3], q[4], q[5]], .022, '#2c2019', 5)); ball(b, .12, 1, .34, .07, .2, { lump: .2, col: leafC(A.shade(rock, .62), rock, A.shade(rock, 1.2)) }); }, x + .5, y + .5), key: x + ',' + y });
        else if (c === '|') {
          const ew = sol(x - 1, y) + sol(x + 1, y) >= sol(x, y - 1) + sol(x, y + 1), room = KIND === 'room', c1 = room ? mix(SP.accent, '#ffffff', .12) : KIND === 'base' ? '#8f99ad' : '#b9a374', c2 = room ? SP.tc : KIND === 'base' ? '#4a5266' : '#7d6c4c', au = SP.gold || '#f0c658';
          const g = mk(b => {
            [-.46, .46].forEach(k => rbox(b, .09, 1.26, .14, c2, k, 0, 0, .015)); rbox(b, 1, .12, .16, c2, 0, 1.2, 0, .02); rbox(b, 1, .1, .13, c2, 0, .06, 0, .015); rbox(b, .9, .07, .1, c1, 0, .64, 0, .01);
            for (let k = -2; k <= 2; k++) { cyl(b, .032, .032, 1.1, c1, k * .17, .12, 0, 8); sph(b, .05, au, k * .17, 1.36, 0); }
            put(b, new T3.CylinderGeometry(.15, .15, .1, seg(18)).rotateX(Math.PI / 2), au, 0, .67, 0); [1, -1].forEach(s => { put(b, new T3.CylinderGeometry(.035, .035, .03, 8).rotateX(Math.PI / 2), '#4a3a1c', 0, .7, s * .05); box(b, .035, .08, .03, '#4a3a1c', 0, .61, s * .05); });
          }, x + .5, y + .5, ew ? 0 : Math.PI / 2, thingMat);
          gateM.push({ g, key: x + ',' + y, y0: 0 });
        } else if (c === '%') { const wl = KIND === 'room' ? (a, b) => 'WX'.includes(tIn(a, b)) : KIND === 'base' || KIND === 'temple' ? (a, b) => 'XWR'.includes(tIn(a, b)) : rockAt; STEP[x + ',' + y] = wl(x, y - 1) ? [0, -1] : wl(x, y + 1) ? [0, 1] : wl(x - 1, y) ? [-1, 0] : [1, 0]; }
      }
      (m.boulders || []).forEach(q => bouldM.push(mk(b => { const c = mix(rock, '#b8b4ac', .5); ball(b, .46, tier === 'high' ? 3 : 2, 0, .42, 0, { sy: .94, lump: .09, col: leafC(A.shade(c, .58), c, A.shade(c, 1.28)), seed: q.x + q.y * 7 }); }, q.x + .5, q.y + .5)));
      m.picks.forEach(p => { const o = new T3.Mesh(pickGeo, pickMat); o.position.set(p.x + .5, 0, p.y + .55); world.add(o); pickS.push({ p, o }); });
    }
    const LAND = {
      at: (x, z) => { const s = STEP[Math.floor(x) + ',' + Math.floor(z)]; if (!s) return 0; const fx = x - Math.floor(x) - .5, fz = z - Math.floor(z) - .5, d = clamp(fx * s[0] + fz * s[1] + .5, 0, 1); return d * .6; },
      ground: () => 0, waterLevel: () => -.17,
    };

    // ---------- 载入一张地图 ----------
    const spriteList = [];
    function clear() {
      if (world) scene.remove(world);
      overOwn.forEach(o => o.dispose()); overOwn = []; overG = null;
      own.forEach(o => o.dispose && o.dispose()); own = [];
      spriteList.forEach(s => dropMesh(s)); spriteList.length = 0; sprites.clear();
      obstM = []; bouldM = []; gateM = []; pickS = []; lives.length = 0; lampList.length = 0; slots.forEach(s => { s.L = null; s.k = 0; });
      world = new T3.Group(); world.matrixAutoUpdate = false; scene.add(world);
    }
    // 出门了、这张画布藏起来：屋里的 3D 小人收掉（显存让给户外），再进屋画第一帧时重新搭
    function rest() { spriteList.concat(player).forEach(s => { dropMesh(s); s.key = ''; }); }
    function addPerson(n) { const s = person(n); sprites.set(n, s); spriteList.push(s); world.add(s.root); return s; }
    // 灯光：屋里亮堂、暖；洞穴靠火把；黑洞穴只有主角身边一圈；海底青绿；基地冷、暗；神殿暖
    const MOODS = {   // 天光, 地面反光, 天光多强, 主灯颜色, 主灯多强, 人物最暗几成, 水光, 主角身边的灯 [颜色, 多远, 多亮], 画面一角的天光多强（没写 = 没有）, 天光的颜色
      room: ['#fff9f0', '#dccbb4', .63, '#ffeccb', .44, .74, 0, ['#ffe6c0', 4.5, .13], 1, '#ffecc9'],
      cave: ['#cfd6f2', '#a08a78', .46, '#ffe9cc', .26, .7, 0, ['#ffdcae', 5, .42]],
      lava: ['#e8c0b8', '#c8683a', .4, '#ffd0a8', .22, .7, 0, ['#ffc890', 5, .4]],
      ice: ['#dcecff', '#b8d0e6', .62, '#f2f8ff', .34, .76, 0, ['#e6f4ff', 5, .2]],
      dark: ['#7d86c8', '#3a3648', .13, '#8d9ae0', .03, .42, 0, ['#ffd9a0', 10, 1.15]],
      sea: ['#a8ecff', '#6fb6c4', .66, '#e8fff8', .34, .78, .42, ['#d8fff6', 5, .2], .6, '#8fe6ff'],
      base: ['#b8c0ea', '#6a6078', .44, '#e8e4ff', .2, .7, 0, ['#ffe0b8', 4.6, .4]],
      temple: ['#fff0d4', '#b89a6c', .52, '#ffeac0', .34, .74, 0, ['#ffe2b0', 4.6, .3], .5, '#ffecc9'],
    };
    let MOOD = MOODS.room, buildMs = 0;
    function setMood() {
      const P = m.pal || {}, lava = KIND === 'cave' && (/^#e0662f$/i.test(P.water || '') || (m.def && m.def.cave === 'lava')), ice = KIND === 'cave' && ((m.def && m.def.cave === 'ice') || [].concat(...m.grid).includes('I'));
      MOOD = MOODS[DARK ? 'dark' : lava ? 'lava' : ice ? 'ice' : KIND] || MOODS.room;
      hemi.color.set(MOOD[0]); hemi.groundColor.set(MOOD[1]); hemi.intensity = Math.PI * MOOD[2]; sun.color.set(MOOD[3]); sun.intensity = Math.PI * MOOD[4];
      if (SP.grand) { hemi.intensity *= .92; sun.intensity *= 1.05; }
      STG.h0 = hemi.intensity; STG.s0 = sun.intensity;
      U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); U.uFloorL.value = MOOD[5]; U.uCaus.value = MOOD[6]; if (post) { const c = new T3.Color(MOOD[9] || '#ffffff'); post.comp.uniforms.uGlowC.value.set(c.r, c.g, c.b); }
      slots[0].c = C(MOOD[7][0]); INFO.mood = DARK ? 'dark' : lava ? 'lava' : ice ? 'ice' : KIND;
    }
    function load(map) {
      if (map === m && world && !gl.lost) { buildOver(); return; }   // 同一张地图再来一次：只是机关地板换了（world.js 的 refresh）
      const t0 = performance.now();
      if (arena.on()) arena.reset();
      m = map; lastV = null; clear();
      SP = styleOf(); KIND = SP.kind; DARK = !!m.dark; PAL = m.pal || {};
      INFO = { kind: KIND, style: SP.wall || KIND, hall: !!SP.hall, dark: DARK };
      setMood();
      S = mkBag(); TH = mkBag(); G = mkBag(); D = mkBag(); DG = mkBag(); RY = mkBag(); WB = mkBag(); BAGS = [S, TH, G, D, DG, RY, WB];
      if (KIND === 'room') buildRoom(); else if (KIND === 'base' || KIND === 'temple') buildHold(); else buildCave();
      buildMarks();
      [[WB, wallMat, true, true], [S, setMat, true, true], [TH, thingMat, true, true], [G, glowMat], [D, decMat, false, true], [DG, decGMat], [RY, rayMat]].forEach(q => { if (!q[0].p.length) return; const g = bakeL(q[0]); own.push(g); const o = add(new T3.Mesh(g, q[1]), q[2], !!q[3]); if (q[0] === RY) o.renderOrder = 3; still(o); });
      BAGS = []; buildMovables(); buildOver();
      LIM = KIND === 'room' ? [1, 1, m.W - 1, m.H - 1] : [0, 0, m.W, m.H];
      battleMap();
      world.add(blobs); m.npcs.forEach(addPerson);
      world.add(player.root, fol.root, bike, ripple, hintS); if (gfx) world.add(gfx.group); sparkS.forEach(sp => world.add(sp));
      hintS.visible = false; bike.visible = false; ripple.visible = false; INFO.lamps = lampList.length;
      camT.x = -999; snapKey = ''; jumpP.on = false; jumpF.on = false;
      resize();
      // 着色器先编译好，再把整张地图画一遍：网格的数据这时候就传给显卡，走到新地方不会头一次画某一块而卡一下
      const fc = [];
      try {
        if (rt) renderer.setRenderTarget(rt);
        world.traverse(o => { if (o.isMesh && o.frustumCulled) { fc.push(o); o.frustumCulled = false; } });
        camera.position.set(m.W / 2, 30, m.H / 2 + 20); camera.lookAt(m.W / 2, 0, m.H / 2); camera.updateMatrixWorld();
        sun.position.copy(KEY_DIR).multiplyScalar(24); sun.target.position.set(0, 0, 0);
        renderer.compile(scene, camera); if (Q.shadow) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
      } catch (e) { glCheck(); }
      if (STG.g) { STG.g.visible = false; if (STG.surf) STG.surf.visible = false; } STG.lit = false; STG.fog0.copy(U.uFogP.value); STG.fc0.copy(U.uFogC.value);   // 布景跟着画了这一遍（数据先传给显卡），平常收着
      fc.forEach(o => { o.frustumCulled = true; });
      try { renderer.setRenderTarget(null); } catch (e) { /* 忽略 */ }
      buildMs = Math.round(performance.now() - t0);
    }
    // ---------- 灯：着色器里同时只算几盏，挑离主角近的；换的时候先暗下去再亮起来，看不出来 ----------
    const slots = Array.from({ length: NL }, () => ({ L: null, k: 0, c: null }));
    function stepLamps(dt, t, px, py, pz, lit, snap) {
      const h = slots[0], H7 = MOOD[7], r = DARK ? (lit ? H7[1] : 4.6) : H7[1], i = DARK ? (lit ? H7[2] : .92) : H7[2];
      h.r = h.r == null || snap ? r : h.r + (r - h.r) * (1 - Math.exp(-dt * 3)); h.i = h.i == null || snap ? i : h.i + (i - h.i) * (1 - Math.exp(-dt * 3));
      U.uLp.value[0].set(px + (DARK ? .2 : 0), py + (DARK ? 1.7 : 1.5), pz + (DARK ? .5 : 0), h.r); U.uLc.value[0].set(h.c.r, h.c.g, h.c.b).multiplyScalar(h.i * (DARK ? 1 + .03 * Math.sin(t * 7) + .02 * Math.sin(t * 13.7) : 1));
      uMonF.value = DARK ? .16 + h.i * .46 : MOOD[5] * .84;
      for (const L of lampList) L.d = Math.hypot(L.x - px, L.z - pz) - L.r * .5 - (L.on ? .9 : 0);
      const want = lampList.length <= NL - 1 ? lampList : lampList.slice().sort((a, b) => a.d - b.d).slice(0, NL - 1);
      lampList.forEach(L => { L.w = false; }); want.forEach(L => { L.w = true; });
      for (let s = 1; s < NL; s++) {
        const q = slots[s];
        if (q.L && !q.L.w) { q.k = snap ? 0 : Math.max(0, q.k - dt * 3); if (!q.k) { q.L.on = false; q.L = null; } }
        if (!q.L) { const L = want.find(a => !a.on); if (L) { q.L = L; L.on = true; q.k = snap ? 1 : 0; } }
        if (q.L && q.L.w) q.k = Math.min(1, q.k + dt * 3);
        const v = U.uLp.value[s], c = U.uLc.value[s];
        if (!q.L) { v.set(0, -99, 0, 1); c.set(0, 0, 0); continue; }
        const L = q.L, f = L.fl ? 1 - L.fl * (.1 + .08 * Math.sin(t * 9 + L.s) + .07 * Math.sin(t * 17.3 + L.s * 2)) : 1;
        v.set(L.x, L.y, L.z, L.r); c.set(L.c.r, L.c.g, L.c.b).multiplyScalar(L.i * q.k * f);
      }
    }

    // ---------- 人物：能用 3D 小人（people3d.js 的 EchoPeople3D）就用——主角、对手、村民、剧情里临时出现的人都是；
    //   没装那个文件、或者这个造型它不认（has() 说不行），就还是纸片：笔直立着、正对镜头。脚下的圆影子两种都一样（统一在 blobs 里画）。
    //   3D 小人的材质是这里给的（personMat）：和别的东西一样受云影、雾、影子，描边照旧；身体和脸必须是同一种材质，不然脸那一块看得出边 ----------
    const P3S = 1;   // 3D 小人放大多少（和户外一样：主角约 1.2 格高、大人约 1.38）
    // 新人物的描边外壳（people3d.js 的 lineMat）：和身子一样进雾；打起来时站在场地边上的人身子用网点淡掉（arPerson），外壳也用同一套网点一起淡（2026-12-19 审查）
    const personLine = b => {
      const m = b.clone(), prev = b.onBeforeCompile;
      m.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);
        const u = sh.uniforms; u.uFogC = U.uFogC; u.uFogP = U.uFogP; u.uHero = U.uHero; if (AR) AR.bind(u, U);
        sh.vertexShader = 'varying highp vec3 vWp;\n' + (AR ? AR.GLSL.vpars + 'varying float vPf;\n' : '') +
          sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;' +
            (AR ? '\n  vPf = uArC.w > 0.0 ? arPerson((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz) : 0.0;' : ''));
        sh.fragmentShader = 'uniform vec3 uFogC; uniform vec3 uFogP; uniform vec3 uHero; varying highp vec3 vWp;\n' + BAYER + (AR ? AR.GLSL.fpars + 'varying float vPf;\n' : '') +
          sh.fragmentShader.replace('void main() {', 'void main() {' + (AR ? '\n  if (vPf > 0.02 && bayer4(gl_FragCoord.xy + 1.0) < vPf) discard;' : ''))
            .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  { float fk = smoothstep(uFogP.x, uFogP.y, length(vWp.xz - uHero.xz)) * uFogP.z; gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, fk); }' + (AR ? '\n  gl_FragColor.rgb = arMood(gl_FragColor.rgb, 0.0);' : ''));
      };
      m.customProgramCacheKey = () => b.customProgramCacheKey() + '|in'; m.userData.pLine = true;
      return m;
    };
    const personMat = (kind, p) => kind === 'line' ? personLine(p.base) : paint(p && p.map ? new T3.MeshToonMaterial({ gradientMap: personTex, map: p.map }) : new T3.MeshToonMaterial({ gradientMap: personTex, vertexColors: true }), { key: 'person-' + kind, sprite: true, prim: .3 });   // 这两个材质归 people3d.js 管（它来放掉），不进 keep
    const headTop = s => (s.inst ? s.inst.height * P3S : s.R ? s.tall : 1.2);   // 头顶多高（头上的牌子放在它上面）
    const atlasCache = {}, spriteMats = {}, PERSON = 1.5;   // 人物纸片多大（一格 = 1）
    let fineN = null; const ONE_FINE = tier !== 'high';   // 同一时刻换成细模型的那个人（见 draw 里那一段）
    const sprites = new Map();   // 地图上的人 n → 纸片
    function spriteMat(key, tex) {
      if (spriteMats[key]) return spriteMats[key];
      return (spriteMats[key] = paint(new T3.MeshToonMaterial({ gradientMap: rampTex, map: tex, alphaTest: .5 }), { key: 'sprite', sprite: true }));
    }
    function lookMat(look) {
      const key = JSON.stringify(look);
      if (!atlasCache[key]) { const t = new T3.CanvasTexture(A.atlas(look, Q.cell)); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; atlasCache[key] = t; }
      return spriteMat(key, atlasCache[key]);
    }
    function sheetGeo(size) {
      const g = new T3.PlaneGeometry(size, size).translate(0, size / 2, 0), n = g.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);   // 法线朝上：和地面受一样的光（在树影里会跟着暗下来）
      return g;
    }
    function person(n) {
      const s = { n, root: new T3.Group(), key: '', frame: -1, dir: '', mesh: null, inst: null, lookRef: null, lx: null, lz: 0, spd: 0, rx: n ? n.x : 0, ry: n ? n.y : 0, alert: null, quest: null, tex: null, im: null };
      return s;
    }
    // 怪兽模型收掉：每一只有自己的骨骼贴图，Mon3D.dispose 不管它（battle3d.js 也是自己放的），不放就换一次图漏一张
    function monDrop(R) { R.root.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); try { window.Mon3D.dispose(R); } catch (e) { /* 忽略 */ } }
    function dropMesh(s) {
      if (s.inst) { try { s.inst.dispose(); } catch (e) { /* 忽略 */ } s.inst = null; }
      if (s.R) { s.root.remove(s.R.root); monDrop(s.R); s.R = null; }
      s.lookRef = null;
      if (!s.mesh) return;
      s.root.remove(s.mesh); s.mesh.geometry.dispose();
      if (s.tex) { s.tex.dispose(); s.mesh.material.dispose(); s.tex = null; }
      s.mesh = null;
    }
    function setLook(s, look) {
      const key = JSON.stringify(look);
      if (s.key === key && (s.inst || s.mesh)) return;
      dropMesh(s);
      const P3 = window.EchoPeople3D;
      let inst = null;
      if (P3 && P3.has && P3.has(look)) { try { inst = P3.create(look, { mat: personMat, detail: tier === 'low' ? 'low' : 'high', lod: s === player ? 'hd' : 'lo', shell: tier === 'mid' ? 'lo' : '' }); } catch (e) { inst = null; } }   // shell：标准档里细的人，描边那层外壳借粗的那份网格画（people3d.js 的 thin），一个人省两万多个三角形
      if (inst) {
        inst.root.scale.setScalar(P3S);
        const recv = () => [inst.body, inst.face].forEach(o => { if (o) { o.receiveShadow = !!Q.shadow; o.castShadow = false; } });   // 影子还是脚下那块圆的
        inst.onready = recv; recv();
        s.root.add(inst.root); s.inst = inst;
      } else {
        s.mesh = new T3.Mesh(sheetGeo(PERSON), lookMat(look)); s.mesh.receiveShadow = !!Q.shadow;
        s.root.add(s.mesh);
      }
      s.key = key; s.lookRef = look; s.frame = -1; s.dir = ''; s.lx = null; s.spd = 0;
    }
    // 普通脚步直接用相邻两帧的位移，急停不再多滑一步。特殊动作沿用原来的速度。
    const _st = { dir: 'down', yaw: undefined, moving: false, speed: 0, state: '', phase: null, dx: 0, dz: 0 };
    function animate3(s, dt, x, z, dir, moving, state, phase, yaw, spd) {
      const dx = s.lx == null ? 0 : (x - s.lx) / P3S, dz = s.lx == null ? 0 : (z - s.lz) / P3S;
      const paceNow = dt > 0 ? Math.sqrt(dx * dx + dz * dz) / dt : 0;
      const v = spd != null ? spd / P3S : Math.min(14, paceNow);
      s.lx = x; s.lz = z;
      s.spd += (v - s.spd) * (1 - Math.exp(-dt * 12));
      const foot = !state && s.inst.model && dt > 0 && paceNow <= 14;
      _st.dx = foot ? dx : null; _st.dz = foot ? dz : null;
      _st.speed = foot ? paceNow : Math.max(s.spd, v);
      _st.moving = moving == null ? _st.speed > .45 : moving;
      _st.dir = dir || 'down'; _st.yaw = yaw == null ? undefined : yaw;
      _st.state = state || ''; _st.phase = phase == null ? null : phase;
      s.inst.set(_st);
      s.inst.tick(dt);
    }
    function setFrame(s, dir, frame) {
      if (!s.mesh) return;
      if (s.dir === dir && s.frame === frame) return;
      s.dir = dir; s.frame = frame;
      const col = DIRI[dir] || 0, u0 = col / 4, u1 = (col + 1) / 4, vt = 1 - frame / 3, vb = 1 - (frame + 1) / 3, uv = s.mesh.geometry.attributes.uv;
      uv.setXY(0, u0, vt); uv.setXY(1, u1, vt); uv.setXY(2, u0, vb); uv.setXY(3, u1, vb);
      uv.needsUpdate = true;
    }
    // 怪兽的 2D 图标做成纸片（剧情里站在地图上的野生怪兽；跟着走的怪兽模型没到之前也先用它）
    function iconSheet(s, sp, size) {
      const key = 'mon:' + sp.id, im = A.monImg(sp);
      if (s.key === key && s.im === im) return true;
      if (!im.complete || !im.naturalWidth) return !!s.mesh && s.key === key;
      const c = document.createElement('canvas'); c.width = c.height = Q.cell;
      c.getContext('2d').drawImage(im, 0, 0, Q.cell, Q.cell);
      const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace;
      dropMesh(s);
      s.mesh = new T3.Mesh(sheetGeo(size), paint(new T3.MeshToonMaterial({ gradientMap: rampTex, map: t, alphaTest: .5 }), { key: 'sprite', sprite: true }));
      s.mesh.receiveShadow = !!Q.shadow; s.tex = t; s.base = iconFace(c);
      s.root.add(s.mesh);
      s.key = key; s.im = im; s.frame = -1;
      return true;
    }
    // 原画里的怪兽朝哪边（1 朝右、-1 朝左、0 看不出来）：头（上面 40%）的重心比整只偏右就是朝右
    function iconFace(c) {
      try {
        const n = c.width, a = c.getContext('2d').getImageData(0, 0, n, n).data;
        let y0 = n, y1 = -1, x0 = n, x1 = -1;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (a[(y * n + x) * 4 + 3] > 128) { if (y < y0) y0 = y; y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
        if (y1 < 0) return 0;
        const yh = y0 + (y1 - y0) * .4;
        let sx = 0, sn = 0, hx = 0, hn = 0;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (a[(y * n + x) * 4 + 3] > 128) { sx += x; sn++; if (y < yh) { hx += x; hn++; } }
        const v = (hx / Math.max(1, hn) - sx / Math.max(1, sn)) / (x1 - x0 + 1);
        return v > .02 ? 1 : v < -.02 ? -1 : 0;
      } catch (e) { return 0; }
    }
    const blobMat = new T3.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
    const blobGeo = new T3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const blobs = new T3.InstancedMesh(blobGeo, blobMat, 96);
    blobs.frustumCulled = false; blobs.renderOrder = 1; blobs.matrixAutoUpdate = false;
    keep.push(blobMat, blobGeo, blobs);
    let nBlob = 0;
    // 脚下的圆影子：一个扁扁的椭圆，长的那一边横在画面上（跟着镜头转），中心比脚往镜头这边挪一点点
    const _sc3 = new T3.Vector3();
    function blobAt(x, y, z, sx, sz) { if (nBlob >= 96) return; _m4.makeRotationY(CAM.orb).scale(_sc3.set(sx, 1, sz)); _m4.setPosition(x + Math.sin(CAM.orb) * .02, y + .035, z + Math.cos(CAM.orb) * .02); blobs.setMatrixAt(nBlob++, _m4); }
    // 头顶上的牌子：按 A 的红圈、训练师的「!」、委托的金色「?」
    const bubGeo = new T3.PlaneGeometry(.5, .5);
    keep.push(bubGeo);
    function bubbleMat(ch, col, fill) {
      const t = canvasTex(64, 64, g => {
        g.fillStyle = 'rgba(0,0,0,.2)'; A.circ(g, 33, 35, 24); g.fill();
        g.fillStyle = fill || '#ffffff'; A.circ(g, 32, 32, 24); g.fill(); g.lineWidth = 5; g.strokeStyle = col; g.stroke();
        g.fillStyle = col; g.font = '900 30px "Baloo 2", Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 34);
      });
      // 和大地图一样：alpha 按盖住多少清掉，后期描边就不会画到牌子上
      const mt = new T3.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, blending: 5, blendEquation: 100, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 205 });
      keep.push(t, mt);
      return mt;
    }
    const hintMat = bubbleMat('A', '#e53935'), alertMat = bubbleMat('!', '#e53935'), questMat = bubbleMat('?', '#6d4300', '#ffc233');
    const wantMat = e => { const mt = new T3.MeshBasicMaterial({ map: canvasTex(64, 64, g => A.drawWant(g, 32, 27, 21, e)), transparent: true, depthTest: false }); keep.push(mt.map, mt); return mt; };
    const bubble = mt => { const o = new T3.Mesh(bubGeo, mt); o.renderOrder = 10; return o; };
    const hintS = bubble(hintMat);
    const gfx = window.EchoGuideUI ? EchoGuideUI.fx3d(T3, { at: (x, z) => LAND.at(x, z), tall: (x, y) => '~Dw'.includes(tIn(x, y) || '#') }) : null;   // 指路（guide-ui.js）：地上的脚印、目标上面的牌子
    if (gfx) keep.push(gfx);
    const pickGeo = sheetGeo(.46), pickTex = canvasTex(64, 64, g => A.drawPickup(g, 32, 34, 22));
    const pickMat = spriteMat('pick', pickTex);
    keep.push(pickGeo, pickTex);
    const player = person(null);
    // 自行车、踏浪时脚下的水圈、回声探测器让藏着的道具一闪一闪的亮点
    const bikeM = window.EchoPeople3D && EchoPeople3D.modelOK && EchoPeople3D.modelOK() ? EchoPeople3D.bike(c => paint(new T3.MeshToonMaterial({ gradientMap: rampTex, color: c }), { key: 'bike', sprite: true, prim: .3 })) : null;   // 和新人物一套尺寸的自行车；人物是代码搭的时候还是下面那辆小的
    const bike = bikeM ? bikeM.root : (() => {
      const g = new T3.Group(), wm = new T3.MeshLambertMaterial({ color: '#37474f' }), fm = new T3.MeshLambertMaterial({ color: '#e53935' }), tg = new T3.TorusGeometry(.17, .03, 6, 16), fg = new T3.BoxGeometry(.05, .05, .5), hg = new T3.BoxGeometry(.32, .04, .04);
      [-1, 1].forEach(k => { const w = new T3.Mesh(tg, wm); w.position.set(0, .18, k * .24); w.rotation.y = Math.PI / 2; g.add(w); });
      const f = new T3.Mesh(fg, fm); f.position.set(0, .3, 0); g.add(f);
      const h = new T3.Mesh(hg, wm); h.position.set(0, .45, .2); g.add(h);
      keep.push(wm, fm, tg, fg, hg);
      return g;
    })();
    if (bikeM) keep.push(bikeM);
    const ripple = new T3.Mesh(new T3.TorusGeometry(.5, .04, 6, 28), new T3.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75 }));
    ripple.rotation.x = Math.PI / 2;
    const sparkTex = canvasTex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(.4, 'rgba(255,240,150,.8)'); gr.addColorStop(1, 'rgba(255,240,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    const sparkMat = new T3.MeshBasicMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }), sparkGeo = new T3.PlaneGeometry(.55, .55);
    const sparkS = [0, 1, 2, 3].map(() => { const sp = new T3.Mesh(sparkGeo, sparkMat.clone()); sp.visible = false; keep.push(sp.material); return sp; });
    keep.push(ripple.geometry, ripple.material, sparkTex, sparkMat, sparkGeo);

    // ---------- 跟着走的怪兽：用会动的模型（走路 / 待机，朝着走的方向，转身是慢慢转过去的）；模型没有或者还没下载好就用纸片图标 ----------
    const fol = { root: new T3.Group(), key: '', R: null, icon: person(null), yaw: 0, lx: 0, lz: 0, still: 0, mode: '', want: null };
    fol.root.add(fol.icon.root);
    function folDrop() {
      if (fol.R) { fol.root.remove(fol.R.root); monDrop(fol.R); fol.R = null; }
    }
    // 怪兽的材质是 monster3d.js 的，不认屋里的灯：最暗也有这么亮（uMonF，黑洞穴里跟着主角身边的灯走）。稀有色 / 幻彩改过的着色器照旧，加在后面
    const uMonF = { value: .6 };
    function monLit(mat) {
      const old = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.call(mat) : '';
      mat.onBeforeCompile = function (sh, r) { if (old) old.call(this, sh, r); sh.uniforms.uMonF = uMonF; if (AR) AR.bind(sh.uniforms, U);
        sh.fragmentShader = 'uniform float uMonF;\n' + (AR ? AR.GLSL.fpars : '') + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = max(outgoingLight, diffuseColor.rgb * uMonF);\n' + (AR ? 'outgoingLight = arMood(outgoingLight, 0.0);\n' : '') + '#include <opaque_fragment>'); };
      mat.customProgramCacheKey = () => 'inmon:' + key; mat.needsUpdate = true;
    }
    // 会动的怪兽模型（没下载好、没有这只的模型都给 null，先用图标）。k：比模型自己的大小缩多少，lo / hi：最矮、最高多少格
    function monModel(sp, k, lo, hi) {
      const M3 = window.Mon3D;
      if (!(M3 && M3.hasModel && M3.hasModel(sp) && M3.isLoaded(sp))) return null;
      let R = null;
      try { R = M3.build(sp); } catch (e) { R = null; }
      if (!R || !R.rig) { if (R) monDrop(R); return null; }
      const tall = Math.min(clamp(R.height * k, lo, hi), hi * 1.03 * R.height / (R.top || R.height));   // 新模型连耳朵、翅膀一共（R.top）也不超过上限多少
      R.root.scale.multiplyScalar(tall / R.height);
      R.root.traverse(o => { if (o.isMesh) { o.receiveShadow = !!Q.shadow; o.castShadow = false; if (o.material && o.material.isMeshToonMaterial && o.material.userData.own) monLit(o.material); } });
      return { R, tall };
    }
    // 地图上站着的怪兽（剧情里的、守着路的）：和跟着走的一样用会动的模型，比跟着走的大一点；没到之前是图标
    function monSet(s, sp) {
      const M3 = window.Mon3D, key = 'mon3:' + sp.id;
      if (s.R && s.key === key) return;
      if (s.want !== sp.id) { s.want = sp.id; s.noM = false; if (M3 && M3.preload) M3.preload([sp]); }
      if (!s.noM && M3 && M3.isLoaded && M3.isLoaded(sp)) {
        const got = monModel(sp, .95, .75, 1.75);
        if (got) { dropMesh(s); s.R = got.R; s.tall = got.tall; s.mode = ''; s.yaw = null; s.root.add(s.R.root); s.key = key; s.im = null; return; }
        s.noM = true;   // 下载好了可是用不了：不再每帧试
      }
      if (s.R) dropMesh(s);
      iconSheet(s, sp, 1.05);
    }
    function monStep(s, dt, t, want, walking) {
      let d = s.yaw == null ? 0 : want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      s.yaw = s.yaw == null ? want : s.yaw + d * (1 - Math.exp(-dt * 8)); s.R.root.rotation.y = s.yaw;
      const mode = walking ? 'walk' : 'idle'; if (s.mode !== mode) { s.mode = mode; Mon3D.play(s.R, mode, 1); }
      Mon3D.animate(s.R, t);
    }
    function folSet(sp) {
      const M3 = window.Mon3D, key = sp ? sp.id : '';
      if (fol.key !== key) {
        folDrop(); fol.key = key; fol.mode = '';
        if (sp && M3 && M3.preload) M3.preload([sp]);   // 后台下载；到了下面就换上
      }
      if (!sp) return;
      if (!fol.R) {   // 大小：第一阶大约到主角腰上面一点，最大的也不比主角高太多
        const got = monModel(sp, .74, .58, 1.45);
        if (got) { fol.R = got.R; fol.tall = got.tall; fol.mode = ''; fol.root.add(fol.R.root); }
      }
      fol.icon.root.visible = !fol.R;
      if (!fol.R) iconSheet(fol.icon, sp, 1.0);
    }


    // ---------- 后期：描边（按深度图找轮廓）＋ 亮处的柔光 ＋ 一点点调色。没有移轴虚化 ----------
    let rt = null, post = null;
    // 预热用的小画板（world3d-battle.js 的 lend → battle3d.js 的 warmUp）：格式和 rt 一样，只有 8×8
    const warmTarget = () => { if (!rt) return null; const t = new T3.WebGLRenderTarget(8, 8, { samples: rt.samples, colorSpace: rt.texture.colorSpace, depthBuffer: true, depthTexture: rt.depthTexture ? new T3.DepthTexture(8, 8) : null }), d = t.depthTexture; if (d) t.addEventListener('dispose', () => d.dispose()); return t; };
    if (Q.post) {
      const dtex = T3.DepthTexture ? new T3.DepthTexture(4, 4) : null;
      rt = new T3.WebGLRenderTarget(4, 4, { samples: (window.devicePixelRatio || 1) >= 2.5 && Q.dpr >= 2.5 ? Math.min(2, Q.msaa) : Q.msaa, colorSpace: T3.SRGBColorSpace, depthBuffer: true, depthTexture: dtex });
      const mk = () => { const t = new T3.WebGLRenderTarget(4, 4, { colorSpace: T3.SRGBColorSpace, depthBuffer: false }); t.texture.minFilter = t.texture.magFilter = T3.LinearFilter; return t; };
      const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      const bright = new T3.ShaderMaterial({
        uniforms: { tDiffuse: { value: rt.texture }, uPx: { value: new T3.Vector2(1, 1) } }, vertexShader: VS, depthTest: false, depthWrite: false,
        fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 uPx; varying vec2 vUv;\nvoid main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0); vec3 s = texture2D(tDiffuse, vUv + o * uPx).rgb; float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(0.84, 1.06, l); } gl_FragColor = vec4(c * 0.25, 1.0); }',
      });
      const blur = new T3.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, uDir: { value: new T3.Vector2(1, 0) } }, vertexShader: VS, depthTest: false, depthWrite: false,
        fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227; c += (texture2D(tDiffuse, vUv + uDir * 1.3846).rgb + texture2D(tDiffuse, vUv - uDir * 1.3846).rgb) * 0.3162; c += (texture2D(tDiffuse, vUv + uDir * 3.2308).rgb + texture2D(tDiffuse, vUv - uDir * 3.2308).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }',
      });
      const comp = new T3.ShaderMaterial({
        uniforms: { tDiffuse: { value: rt.texture }, tDepth: { value: dtex }, tBloom: { value: null }, uPx: { value: new T3.Vector2(1, 1) }, uNF: { value: new T3.Vector2(.5, 600) }, uBloom: { value: Q.bloom ? .32 : 0 }, uLine: { value: dtex ? 1 : 0 }, uGlow: { value: new T3.Vector3(.08, 1.06, 1) }, uGlowC: { value: new T3.Vector3(1, .85, .6) }, ...(AR ? AR.postUniforms(T3) : {}) },
        vertexShader: VS, depthTest: false, depthWrite: false,
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform sampler2D tBloom; uniform vec2 uPx; uniform vec2 uNF; uniform float uBloom; uniform float uLine; uniform vec3 uGlow; uniform vec3 uGlowC; varying vec2 vUv;', AR ? AR.GLSL.post : '',
          'void main(){',
          '  vec2 uvF = vUv;' + (AR ? ' if (uFx > 0.5) uvF = clamp(fxWarp(vUv), 0.001, 0.999);' : ''),   // uvF：打起来时画面被冲击波、热浪拧过以后，这一点该取哪里
          '  vec4 c = texture2D(tDiffuse, uvF); vec3 col = c.rgb;',
          '  if (uLine > 0.0) {',
          // 描边：深度在这一点「拐弯」（左右或上下两边的差不一样）就是轮廓；平的地面再斜也不会拐弯。只描近处那个面认的（alpha = 1）
          '    vec2 ox = vec2(uPx.x, 0.0), oy = vec2(0.0, uPx.y);',
          '    float d0 = texture2D(tDepth, uvF).x, dl = texture2D(tDepth, uvF - ox).x, dr = texture2D(tDepth, uvF + ox).x, du = texture2D(tDepth, uvF + oy).x, dd = texture2D(tDepth, uvF - oy).x;',
          '    float fN = c.a, dm = d0, a;',
          '    a = texture2D(tDiffuse, uvF - ox).a; if (dl < dm) { dm = dl; fN = a; } a = texture2D(tDiffuse, uvF + ox).a; if (dr < dm) { dm = dr; fN = a; }',
          '    a = texture2D(tDiffuse, uvF + oy).a; if (du < dm) { dm = du; fN = a; } a = texture2D(tDiffuse, uvF - oy).a; if (dd < dm) { dm = dd; fN = a; }',
          '    float sc = 1.0 - dm * (1.0 - uNF.x / uNF.y);',                    // ≈ 近平面 / 距离
          '    float e = max(abs(dl + dr - 2.0 * d0), abs(du + dd - 2.0 * d0)) / (0.022 * sc);',
          '    float z = uNF.x / max(sc, 0.0001);',
          '    float k = smoothstep(1.0, 2.4, e) * fN * (1.0 - smoothstep(26.0, 120.0, z)) * uLine;',
          '    col = mix(col, col * vec3(0.30, 0.27, 0.42), k * 0.82);',
          '  }',
          AR ? '  if (uFx > 0.5) col = fxCol(tDiffuse, uvF, col);' : '',
          '  col += texture2D(tBloom, uvF).rgb * uBloom;',
          // 光照进来的那一边罩着一片淡淡的光。uGlow = (在画面上的位置，出了画面就贴在边上, 有多强)，uGlowC 颜色：屋里是窗外的暖光，海底是水面的青光；洞穴、基地没有天光，不画（drawFrame 里每帧算）
          '  vec2 gq = (vUv - uGlow.xy) * vec2(1.0, 1.5); col += uGlowC * pow(clamp(1.0 - length(gq), 0.0, 1.0), 2.2) * 0.22 * uGlow.z;',
          AR ? '  if (uFx > 0.5) col = fxVeil(col, vUv);' : '',
          // 调色（在显示的那个亮度曲线上做）：一条很缓的 S 形，亮部偏暖、暗部偏冷，饱和一点点，四角极轻的压暗
          '  vec3 gc = pow(clamp(col, 0.0, 1.0), vec3(0.4545));',
          '  gc = mix(gc, gc * gc * (3.0 - 2.0 * gc), 0.24);',
          '  float l = dot(gc, vec3(0.299, 0.587, 0.114));',
          '  gc += vec3(0.022, 0.010, -0.02) * smoothstep(0.6, 1.0, l) + vec3(-0.014, -0.002, 0.026) * (1.0 - smoothstep(0.0, 0.5, l));',
          '  gc = mix(vec3(l), gc, 1.07);',
          '  vec2 q = vUv - 0.5; gc *= 1.0 - dot(q, q) * 0.16;',
          '  col = pow(clamp(gc, 0.0, 1.0), vec3(2.2));',
          '  gl_FragColor = vec4(col, 1.0);',
          '  #include <colorspace_fragment>',
          '}',
        ].join('\n'),
      });
      const quad = new T3.Mesh(new T3.PlaneGeometry(2, 2), comp);
      quad.frustumCulled = false;
      post = { scene: new T3.Scene(), cam: new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad, bright, blur, comp, a: Q.bloom ? mk() : null, b: Q.bloom ? mk() : null, dtex, line: !!dtex };
      post.scene.add(quad);
      // 描边要读深度图。有的手机显卡不会把抗锯齿用的多重采样深度「合并」成一张能读的图（读出来是乱的或者全一样），所以建好以后先试一次：
      // 左半边放一块近处的板子，画完把深度图读回来，左右两边应该一个近一个远。试不过就不描边——别的照常画（人物的图自己带着勾线，画面照样看得清）
      if (dtex) {
        let ok = false, out = null, dm = null, tm = null, tg = null;
        try {
          rt.setSize(16, 16);
          const ts = new T3.Scene(), tc = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 2);
          tm = new T3.MeshBasicMaterial({ color: 0xffffff }); tg = new T3.PlaneGeometry(1, 2);
          const pl = new T3.Mesh(tg, tm); pl.position.set(-.5, 0, -1); ts.add(pl);
          renderer.setRenderTarget(rt); renderer.clear(); renderer.render(ts, tc);
          out = new T3.WebGLRenderTarget(16, 16, { depthBuffer: false });
          dm = new T3.ShaderMaterial({ uniforms: { tDepth: { value: dtex } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDepth; varying vec2 vUv; void main(){ gl_FragColor = vec4(vec3(texture2D(tDepth, vUv).x), 1.0); }', depthTest: false, depthWrite: false });
          quad.material = dm; renderer.setRenderTarget(out); renderer.render(post.scene, post.cam);
          const px = new Uint8Array(16 * 16 * 4); renderer.readRenderTargetPixels(out, 0, 0, 16, 16, px);
          const near = px[(8 * 16 + 3) * 4], far = px[(8 * 16 + 12) * 4];
          ok = far > 245 && near > 70 && near < 190;
        } catch (e) { ok = false; glCheck(); }   // 试到一半画面丢了：记上，world.js 第一帧就知道要重建
        renderer.setRenderTarget(null); quad.material = comp;
        [out, dm, tm, tg].forEach(x => x && x.dispose());
        post.line = ok; comp.uniforms.uLine.value = ok ? 1 : 0;
      }
    }


    // ---------- 镜头：跟在主角身后上方；地平线在画面上面四分之一左右，主角在中间偏下 ----------
    // 平常在主角南边朝北看。可以绕着主角转一整圈（world.js：右半边屏幕拖、Q / E 键；双击回到主角身后，点指北针回正北），上下拖调俯角。
    //   orb：现在转到哪了（0 = 在南边朝北看，正的 = 镜头往东边绕、画面往左转）；orbT：要转到哪（拖的时候两个一起变，按键 / 回正是慢慢转过去）；
    //   tilt：俯角比平常多多少；q：摇杆的「上」现在算哪边（见 quarter）；yaw：和人说话时另外绕开的那一点（见 draw）
    // 不转的时候（orb = 0、tilt = 0）下面每一处算出来都和「镜头固定朝北」的时候一样
    const CAM = { phi: 0, dl: 0, D: 11, frac: .1, cur: 0, yaw: 0, orb: 0, orbT: 0, tilt: 0, q: 0, hw: 4, hd: 4 };
    const PMIN = .34, PMAX = 1.12, HYS = .21;   // 手指能把镜头压到多低、抬到多高（往下看的角度，约 12°–45°）；HYS：转过 45° 再多这么多（12°），摇杆的「上」才换一边
    const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), angd = (a, b) => wrapA(a - b);
    const ROT4 = ['up', 'left', 'down', 'right'];   // 逆时针一圈（从上往下看）
    let lastYaw = Math.PI;   // 主角面朝哪边（弧度，0 = 朝南 +z，π/2 = 朝东）
    // 摇杆的「上」是哪边：镜头转了几个 90°（0 北、1 西、2 南、3 东——world.js 把按的方向在 ROT4 里往后挪这么多格）。
    // 按「要转到哪」算；停在 45° 附近时不来回变：离现在这一边的正中超过 45° + HYS 才换
    function quarter() {
      if (Math.abs(angd(CAM.orbT, CAM.q * Math.PI / 2)) > Math.PI / 4 + HYS) CAM.q = ((Math.round(CAM.orbT / (Math.PI / 2)) % 4) + 4) % 4;
      return CAM.q;
    }
    // 纸片人的图只有四个朝向：镜头转过去以后，TA 在画面上是朝哪边
    const scrDir = d => (CAM.q ? ROT4[(ROT4.indexOf(d || 'down') + 4 - CAM.q) % 4] : d);
    // world.js 转镜头用：'drag' 手指拖了 (a, b) 个像素（马上转到，不带惯性）；'step' 往左（1）/ 往右（-1）转到下一个 45°；'north' 回正北；
    // 'behind' 回到主角身后（朝主角面朝的方向看）；'set' 直接定在 a（弧度）、俯角多 b（测试和 tools/look 用）。不带参数只问现在的样子
    function orbit(op, a, b) {
      const tLo = Math.min(0, PMIN + CAM.phi - CAM.dl), tHi = Math.max(0, PMAX + CAM.phi - CAM.dl);   // 平常的俯角总在能调的范围里（横屏平常就是约 11°，不能再压低）
      if (op === 'drag') {
        // 横着拖过半个竖屏大约转半圈；往下拖镜头抬高（更俯视），往上拖压低（看得更远）
        const k = 5.2 / Math.min(VW, 560), dy = clamp(CAM.tilt + (b || 0) * k * .6, tLo, tHi) - CAM.tilt;
        CAM.orbT = wrapA(CAM.orbT - (a || 0) * k); CAM.orb = wrapA(CAM.orb - (a || 0) * k);
        CAM.tilt += dy; if (CAM.cur) CAM.cur += dy;
      } else if (op === 'step') {
        const u = CAM.orbT / (Math.PI / 4);
        CAM.orbT = wrapA((a > 0 ? Math.floor(u + .001) + 1 : Math.ceil(u - .001) - 1) * Math.PI / 4);
      } else if (op === 'north') { CAM.orbT = 0; CAM.tilt = 0; }
      else if (op === 'behind') { CAM.orbT = wrapA(lastYaw + Math.PI); CAM.tilt = 0; }
      else if (op === 'set') { CAM.orbT = CAM.orb = wrapA(a || 0); CAM.tilt = clamp(b || 0, tLo, tHi); CAM.q = ((Math.round(CAM.orbT / (Math.PI / 2)) % 4) + 4) % 4; }
      return { yaw: CAM.orb, to: CAM.orbT, tilt: CAM.tilt, q: quarter() };
    }
    // 画面丢了、world.js 整个重建的时候，镜头转到哪了要带到新的渲染器里去：不带参数 = 取，带参数 = 照原样放回去
    // （不按「set」那样重新算 q：停在 45° 附近时摇杆的「上」算哪边要和丢之前一样；俯角也不重新夹，画面多大没变）
    function camState(s) {
      if (s) { CAM.orbT = CAM.orb = wrapA(+s.to || 0); CAM.tilt = +s.tilt || 0; CAM.q = (s.q | 0) & 3; }
      return { to: CAM.orbT, tilt: CAM.tilt, q: CAM.q };
    }
    const FAR = 70;
    const camT = new T3.Vector3(-999, 0, 0), look = new T3.Vector2(), _v = new T3.Vector3();
    const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, DIRYAW = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
    let VW = 1, VH = 1, bufW = 1, bufH = 1, lastT = 0, snapKey = '', camLift = 0, seenTick = 0, bloomPx = [1, 1], baseFov = 58, lastV = null;
    let rk = 1;   // 打架时画进去的那张图缩成几成（world3d-battle.js 的 pace）；画布本身不动
    function resize() {
      VW = Math.max(1, view.clientWidth); VH = Math.max(1, view.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, Q.dpr), a = VW / VH;
      renderer.setPixelRatio(dpr);
      renderer.setSize(VW, VH, false);
      canvas.style.width = VW + 'px'; canvas.style.height = VH + 'px';
      // 竖屏：视角宽一些、主角约占画面高的七分之一；横屏：视角窄一些、主角大一些。比户外离得近、俯得更多（约 41° / 34°），墙和家具挡不住人
      // py：主角在画面上从上往下的位置。下面那一截要留给对话框、摇杆和 A / B 键
      const k = sstep(.75, 1.6, a), fov = lerp(58, 42, k), py = lerp(.55, .62, k), frac = lerp(.136, .215, k), tH = Math.tan(fov / 2 * Math.PI / 180);
      CAM.phi = Math.atan((2 * py - 1) * tH); CAM.dl = lerp(.65, .57, k) + CAM.phi; CAM.D = PERSON / (2 * tH * frac); CAM.frac = frac; CAM.hw = CAM.D * tH * a; CAM.hd = CAM.D * tH / Math.sin(CAM.dl) * .8;
      camera.aspect = a; camera.fov = baseFov = fov; camera.near = AR ? AR.NEARW : .5; camera.far = FAR;
      camera.updateProjectionMatrix();
      rtSize();
      if (arena.on()) arena.base();
    }
    function rtSize() {
      const dpr = Math.min(window.devicePixelRatio || 1, Q.dpr) * (rt ? rk : 1);
      bufW = Math.round(VW * dpr); bufH = Math.round(VH * dpr);
      if (rt) {
        const w = bufW, h = bufH;
        rt.setSize(w, h);
        post.comp.uniforms.uPx.value.set(1 / w, 1 / h); post.comp.uniforms.uNF.value.set(camera.near, camera.far); post.bright.uniforms.uPx.value.set(1 / w, 1 / h);
        if (post.a) { const bw = Math.max(8, Math.round(w / Q.bloom)), bh = Math.max(8, Math.round(h / Q.bloom)); post.a.setSize(bw, bh); post.b.setSize(bw, bh); bloomPx = [1 / bw, 1 / bh]; }
      }
    }
    // 跳台阶：起点和落点之间的地面高度直着连过去（不然人会在坎上「掉」一下），上面再加 world.js 给的那道弧线
    const jumpP = { on: false, z0: 0, y0: 0 }, jumpF = { on: false, z0: 0, y0: 0 };
    function hopY(st, hop, x, z, ground) {
      if (hop <= 0) { st.on = false; st.y0 = ground; return ground; }
      if (!st.on) { st.on = true; st.z0 = Math.floor(z - .5 + .02) + .5; }
      const p = clamp((z - st.z0) / 2, 0, 1);
      return lerp(st.y0, LAND.at(x, st.z0 + 2), p);
    }
    // ---------- 在原地打（对战第三版）：这间屋子 / 这个洞借给战斗用。怎么挑地方、镜头怎么接、挡着的怎么让开都在 world3d-battle.js，这里只告诉它「这里长什么样」 ----------
    // 屋里的墙、洞里的石头本来就会在靠镜头那边矮下去（lowK）：打起来时那个「主角」换成场地正中、「镜头」换成战斗的镜头，就一直看得进来。
    const onWet = (x, y) => '~D'.includes(tIn(x, y) || ' ');
    const solidAt = (x, y) => (KIND === 'cave' || KIND === 'sea' ? rockAt(x, y) : KIND === 'room' ? 'WX'.includes(tIn(x, y) || 'W') : 'XWR'.includes(tIn(x, y) || 'X'));
    let obstNow = [];   // 挡路的、还没清掉的（小树、裂石、大石头）站在哪
    // 这一格能不能打：0 空地 / 1 会让开的东西 / 2 不行。wet = 在水上打。机关门、雕像、大石头这些谜题的东西一律不占
    function cellKind(x, z, wet) {
      const ix = Math.floor(x), iz = Math.floor(z); if (ix < 0 || iz < 0 || ix >= m.W || iz >= m.H) return 2;
      const c = m.grid[iz][ix];
      if (c === '~' || c === 'D') return wet && c === '~' && !INFO.lava ? 0 : 2;
      if (wet || 'XWRL|ZOnbr'.includes(c)) { if (!wet && 'nb'.includes(c) && lastV && lastV.cleared && lastV.cleared.has(ix + ',' + iz)) return 0; return 2; }
      for (let i = 0; i < obstNow.length; i++) if (obstNow[i].x === ix && obstNow[i].y === iz) return 2;
      if ('e^v<>%Uo'.includes(c)) return 1;                                  // 出口、楼梯、光圈、道具：能站，最好别占着
      if (c === ',' && KIND === 'sea') return 0;                              // 海草：自己会倒、会让开
      if (EchoMaps.WALK.includes(c) || (c >= '1' && c <= '9')) return 0;
      return SP.hall || 'QPk'.includes(c) ? 2 : 1;                            // 家里的桌椅盆栽：屋子小，让开（网点淡掉）；柜台、电脑、书架不占
    }
    function battleDesc(wet) {
      obstNow = lastV ? lastV.obst.map(b => ({ x: Math.round(b.x), y: Math.round(b.y) })) : [];
      const D = {
        cls: (x, z) => cellKind(x, z, wet),
        ground: (x, z) => { const ix = Math.floor(x), iz = Math.floor(z); if (onWet(ix, iz)) return -.5; return KIND !== 'room' && solidAt(ix, iz) && !(arena.c && arena.seg(x, z) < 1.75) ? .42 : LAND.at(x, z); },   // 石头矮下去以后还有这么高：镜头别钻进去
        water: () => LAND.waterLevel(),
        y: (x, z) => (onWet(Math.floor(x), Math.floor(z)) ? LAND.waterLevel() : LAND.at(x, z)),
        top: (x, z) => (solidAt(Math.floor(x), Math.floor(z)) ? .4 : -99),
        tree: () => false, wet: (x, z) => onWet(Math.floor(x), Math.floor(z)),
        people: lastV ? lastV.npcs.map(q => ({ x: q.x + .5, z: q.y + .5 })) : [],
      };
      return D;
    }
    // 窄走廊尽头（基地门口那两三格）：附近实在没有一块放得下的，就沿着路往前挪几步再问（第 3、5、7、9 步各问一次）
    function nearBy(o) {
      const seen = new Set([o.x + ',' + o.y]), out = []; let q = [[o.x, o.y]];
      for (let d = 1; d <= 9 && q.length; d++) {
        const nx = [];
        for (const [x, y] of q) for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const X = x + a, Y = y + b, k = X + ',' + Y; if (seen.has(k) || cellKind(X + .5, Y + .5, false) === 2) continue; seen.add(k); nx.push([X, Y]); }
        q = nx; if (d > 1 && d % 2 && q.length) out.push({ x: q[0][0], y: q[0][1] });
      }
      return out;
    }
    // 脚下是什么：尘土、飞起来的小块用什么颜色
    function battleGround(x, z, wet) {
      const c = tIn(Math.floor(x), Math.floor(z)), P = m.pal || {}, sh = (a, k) => A.shade(a, k), S1 = (name, a, b, k) => ({ name, dust: [a, b], chunk: k });
      if (wet) return S1('water', '#dff4fb', '#8fd0e6', '#bfeaf6');
      if (KIND === 'sea') return S1('seabed', '#fff0cc', '#d9c08c', '#c9b07c');
      if (c === 'I' || INFO.mood === 'ice') return S1('ice', '#eaf6ff', '#b9dcf0', '#cfeaff');
      if (INFO.mood === 'lava') return S1('ash', '#a58a7c', '#5e463c', '#4a342c');
      if (KIND === 'cave') { const f = P.floor || '#8a7560'; return S1('rock', sh(f, 1.25), sh(f, .8), sh(f, .68)); }
      if (KIND === 'base' || KIND === 'temple') { const f = P.floor || '#9aa1ad'; return S1('tile', sh(f, 1.12), sh(f, .78), sh(f, .66)); }
      return 'wood court parquet'.includes(SP.floor || 'wood') ? S1('wood', mix(SP.fc, '#ffffff', .35), sh(SP.fc, .82), sh(SP.fc, .64)) : S1('tile', mix(SP.fc, '#ffffff', .4), sh(SP.fc, .82), sh(SP.fc, .7));
    }
    // ---------- 打起来时才有的布景：顶上的灯架 / 洞顶 / 水面、打下来的光柱、地上的光、空气里飘的东西、屋子外面的地 ----------
    // 屋里平常从上往下看，顶上、屋子外面都是黑的；打起来镜头放低了，那两片就空着——这里给它们盖上真的东西（不是背景板：全是场地周围的几何体，镜头绕着转一样对）。
    // 进地图时就搭好、编译好，平常整组藏着（visible = false，一点不画）；开战时按场地的位置和朝向摆过去，用网点一点点显出来。坐标是战斗单位：原点在两只怪兽正中，+x 自己 → 对手，+z 平常镜头那边。
    const uDk = { value: 0 }, uDu = { value: 0 }, uMv = { value: 1 }, uPx = { value: 400 }, uBz = { value: -9 };   // 地上的显出来几成；顶上的显出来几成（镜头从高处往下看时收掉）；动不动（少动效时 0）；离镜头 1 格远的 1 格有几个像素；背后的墙在哪（灯、光柱不能伸进墙里）
    const ADDB = { transparent: true, depthWrite: false, side: T3.DoubleSide, blending: 5, blendEquation: 100, blendSrc: 201, blendDst: 201, blendSrcAlpha: 200, blendDstAlpha: 201 };   // 只加颜色、不碰 alpha（alpha 是描边的开关）。数字 = CustomBlending / Add / One / One / Zero / One（裁过的 three 没有导出这几个名字）
    const CSP = Q.post ? '\n#include <colorspace_fragment>' : ' gl_FragColor.rgb *= 0.7;';
    function stageMat(vs, fs, u, add) {
      const U1 = { uTime: U.uTime, uNoise: U.uNoise, uHero: U.uHero, uFogC: U.uFogC, uFogP: U.uFogP, uDk, uDu, uMv, uPx, uBz }; AR.bind(U1, U); Object.assign(U1, u || {});
      const mt = new T3.ShaderMaterial(Object.assign({ uniforms: U1, vertexShader: 'uniform highp float uTime; uniform float uMv;\n' + vs, fragmentShader: 'uniform highp float uTime; uniform float uDk; uniform float uDu; uniform float uMv; uniform vec3 uHero; uniform vec3 uFogC; uniform vec3 uFogP; uniform sampler2D uNoise;\n' + BAYER + AR.GLSL.fpars + fs }, add ? ADDB : {}));
      keep.push(mt); return mt;
    }
    let stgMat = null;
    const STG = { g: null, tr: null, gm: null, st: null, at: null, lit: false, rc: new T3.Vector4(), surf: null, h0: 1, s0: 1, wp: new T3.Vector4(), fog0: new T3.Vector3(), fc0: new T3.Color() };
    function stageMats() {
      if (stgMat) return stgMat;
      return (stgMat = {
        set: toon({}, { key: 'stg', stg: true, rim: .25, flag: .35 }), rock: toon({ gradientMap: softTex }, { key: 'stgr', stg: true, rock: true, flag: 0 }),
        glow: glowy({}, { key: 'stgg', stg: true, flag: 0, beam: true }), dec: toon({ gradientMap: softTex, alphaTest: .4, side: T3.DoubleSide }, { key: 'stgd', stg: true, flag: 0 }),
        // 光柱：一头细一头粗的圆筒，正对着看的那一片亮、边上化掉；里面有慢慢飘的灰。所有光柱一次画完
        beam: stageMat('attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute vec4 aP; uniform float uBz; varying vec3 vC; varying vec3 vN2; varying vec3 vV; varying vec2 vT; varying float vFl;\n' +
          'void main() { float ph = aP.z; vec3 a0 = aA; a0.z = max(a0.z, uBz + 0.3); vec3 b = aB + vec3(sin(uTime * 0.43 + ph), 0.0, cos(uTime * 0.31 + ph * 1.7)) * aP.w * uMv; b.z = max(b.z, uBz + aP.y * 0.55); vec3 ax = normalize(b - a0); vec3 u = normalize(cross(ax, vec3(0.13, 0.05, 1.0))), w = cross(u, ax); vec3 rd = u * position.x + w * position.z;\n' +
          '  vec3 p = mix(a0, b, position.y) + rd * mix(aP.x, aP.y, position.y); vec4 wp = modelMatrix * vec4(p, 1.0); vN2 = (modelMatrix * vec4(normalize(rd * length(b - a0) - ax * (aP.y - aP.x)), 0.0)).xyz; vV = cameraPosition - wp.xyz; vC = aC; vT = vec2(atan(position.z, position.x), position.y); vFl = ph; gl_Position = projectionMatrix * viewMatrix * wp; }',
          'varying vec3 vC; varying vec3 vN2; varying vec3 vV; varying vec2 vT; varying float vFl;\n' +
          'void main() { float l = length(vV); float f = abs(dot(normalize(vN2), vV / l)); f = f * f * (0.35 + 0.65 * f); float t = vT.y; float n = texture2D(uNoise, vec2(vT.x * 0.12 + vFl, t * 0.55 - uTime * 0.016 * uMv)).r, n2 = texture2D(uNoise, vec2(vT.x * 0.35 - uTime * 0.008 * uMv + vFl, t * 0.16)).g;\n' +
          '  float a = f * smoothstep(0.0, 0.035, t) * (1.0 - t * 0.62) * smoothstep(1.0, 0.8, t) * (0.45 + 0.75 * n) * (0.62 + 0.7 * smoothstep(0.35, 0.72, n2)) * smoothstep(0.5, 2.5, l) * uDu;\n' +
          '  gl_FragColor = vec4(vC * a * (1.0 + 0.35 * uArM.w), 1.0);' + CSP + '\n}', null, true),
        // 空气里飘的东西：一把点，位置全在着色器里算。浪经过时被推开
        mote: stageMat('attribute vec4 aR; uniform vec3 uBx; uniform vec4 uMt; uniform vec4 uMs; uniform float uPx; varying float vA; varying float vS; varying float vR;\n' + AR.GLSL.waterPars +
          'void main() { float t = uTime * uMv; float h = fract(aR.y + t * uMt.x * (0.45 + aR.w) / uBx.y); vec3 p = vec3(position.x + sin(t * (0.3 + aR.w * 0.5) + aR.z * 40.0) * uMt.y, h * uBx.y, position.z + cos(t * (0.24 + aR.w * 0.4) + aR.x * 31.0) * uMt.y);\n' +
          '  float gl = step(1.0 - uMs.z, aR.x); p.y = mix(p.y, 0.15 + aR.y * aR.y * uMs.w, gl); vec4 wp = modelMatrix * vec4(p, 1.0); vec3 ss = arShock(wp.xz); wp.xz += ss.xy * 0.5; wp.y += ss.z * 0.25; vec4 mv = viewMatrix * wp; float d = -mv.z;\n' +
          '  float tw = 0.5 + 0.5 * sin(uTime * mix(0.4, 1.0, uMv) * (1.1 + 2.6 * aR.w) + aR.z * 60.0); vA = mix(smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.82, h) * mix(1.0, tw, uMs.y), tw * tw * tw * tw, gl) * smoothstep(1.2, 2.6, d); vS = mix(uMt.w, 2.0, gl); vR = aR.w;\n' +
          '  gl_PointSize = clamp(uMt.z * (0.45 + aR.z * 0.9) * (1.0 + gl * 2.6) * uPx / max(d, 0.2), 1.0, uPx * 0.05); gl_Position = projectionMatrix * mv; }',
          'uniform vec3 uA; uniform vec3 uB; uniform vec4 uMs; varying float vA; varying float vS; varying float vR;\n' +
          'void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q), a;\n' +
          '  if (vS < 0.5) { a = 1.0 - smoothstep(0.1, 1.0, r); a *= a; }\n' +                                                                                  // 灰尘
          '  else if (vS < 1.5) { a = smoothstep(0.6, 0.86, r) * (1.0 - smoothstep(0.88, 1.0, r)) * (0.55 - 0.45 * q.y) + 0.9 * (1.0 - smoothstep(0.0, 0.22, length(q - vec2(-0.36, -0.4)))) + 0.10 * (1.0 - smoothstep(0.8, 0.95, r)); }\n' +   // 气泡：一圈边 + 左上一点亮
          '  else if (vS < 2.5) { vec2 k = abs(q); a = max(0.0, 1.0 - k.x * 1.02) * max(0.0, 1.0 - k.y * 9.0) + max(0.0, 1.0 - k.y * 1.02) * max(0.0, 1.0 - k.x * 9.0); a = a * a + (1.0 - smoothstep(0.0, 0.34, r)); }\n' +   // 闪一下的亮点
          '  else { a = 1.0 - smoothstep(0.35, 0.6, abs(q.x) * 0.9 + abs(q.y) * 0.65 * (1.0 + 0.5 * vR)); }\n' +                                             // 火星：小菱形
          '  gl_FragColor = vec4(mix(uA, uB, fract(vR * 7.3)) * a * vA * uMs.x * uDk, 1.0);' + CSP + '\n}',
          { uBx: { value: new T3.Vector3(7, 5, 6) }, uMt: { value: new T3.Vector4() }, uMs: { value: new T3.Vector4() }, uA: { value: C('#ffffff') }, uB: { value: C('#ffffff') } }, true),
        // 地上的光：灯打出来的图案、从洞顶漏下来的一片、水光、扫来扫去的警戒灯。vQ = 战斗单位的 (x, z)
        pool: stageMat('varying vec2 vQ; varying vec3 vWp;\nvoid main() { vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          'uniform float uKd; uniform vec3 uA; uniform vec3 uB; varying vec2 vQ; varying vec3 vWp;\n' +
          'float ring(float r, float R, float w) { float aa = fwidth(r) + 0.004; return 1.0 - smoothstep(w, w + aa, abs(r - R)); }\n' +
          'void main() { float r = length(vQ), an = atan(vQ.y, vQ.x), t = uTime * uMv; vec2 m1 = vQ - vec2(-1.75, 0.0), m2 = vQ - vec2(1.75, 0.0); float sp = exp(-dot(m1, m1) * 1.05) + exp(-dot(m2, m2) * 1.05); float n = texture2D(uNoise, vQ * 0.11 + 0.3).r, n2 = texture2D(uNoise, vQ * 0.31 - t * 0.01).g; vec3 c;\n' +
          // 1 场馆：两团聚光、打在地上的一圈花样
          '  if (uKd < 1.5) { float sl = smoothstep(0.35, 0.5, abs(fract((an + t * 0.05) * 6.0 / 6.28318) - 0.5)); float tk = step(0.86, fract((an - t * 0.03) * 36.0 / 6.28318)) * ring(r, 3.34, 0.09); float star = pow(abs(cos((an + t * 0.05) * 4.0)), 24.0) * smoothstep(2.5, 0.5, r) * smoothstep(0.25, 0.6, r);\n' +
          '    float g = ring(r, 2.96, 0.028) + ring(r, 3.62, 0.06) * sl + tk * 0.8 + ring(r, 0.62, 0.02) * 0.8 + star * 0.35; float hal = exp(-abs(r - 2.96) * 5.5) * 0.10 + exp(-abs(r - 3.62) * 7.0) * 0.07; c = uA * sp * 0.46 + uB * (g * 1.05 + hal * 2.2) * (0.75 + 0.5 * n) * (0.92 + 0.08 * sin(t * 1.7)); c += uA * 0.12 * smoothstep(4.6, 1.0, r); }\n' +
          // 2 从洞顶漏下来的光：边上不齐；石缝里一圈圈往外亮的细纹
          '  else if (uKd < 2.5) { float e = smoothstep(3.7 + 1.4 * (n - 0.5), 0.9, r); vec2 q = vQ * 0.13 + 0.17; float v = abs(texture2D(uNoise, q).r - 0.5), v2 = abs(texture2D(uNoise, q * 2.3 + 0.4).g - 0.5); float vein = pow(clamp(1.0 - v * 13.0, 0.0, 1.0), 3.0) + 0.5 * pow(clamp(1.0 - v2 * 11.0, 0.0, 1.0), 3.0); float run = 0.45 + 0.55 * sin(r * 2.6 - t * 1.5 + n * 5.0);\n' +
          '    c = uA * e * (0.22 + 0.10 * n) + uA * sp * 0.20 + uB * vein * run * smoothstep(5.0, 2.6, r) * smoothstep(0.5, 1.8, r) * 0.6; }\n' +
          // 3 海底：密密的水光
          '  else if (uKd < 3.5) { vec2 q = vWp.xz * 0.24; float a = texture2D(uNoise, q + vec2(t * 0.022, t * 0.014)).r, b = texture2D(uNoise, q * 1.27 - vec2(t * 0.017, -t * 0.02) + 0.37).g; float k = pow(clamp(1.0 - abs(a - b) * 3.6, 0.0, 1.0), 6.0); c = (uB * k * 0.85 + uA * 0.10) * smoothstep(5.2, 1.4, r); }\n' +
          // 4 基地：转圈扫的雷达
          '  else if (uKd < 4.5) { float sw = fract((an + t * 0.6) / 6.28318); vec2 g = abs(fract(vQ) - 0.5); float ln = smoothstep(0.47, 0.49, max(g.x, g.y)); c = uB * (ring(r, 3.2, 0.025) + ring(r, 3.5, 0.012) + ring(r, 1.0, 0.012) * 0.6) * 0.8 + uB * pow(sw, 5.0) * smoothstep(3.2, 3.1, r) * (0.16 + 0.5 * ln) + uA * sp * 0.22; }\n' +
          // 5 神殿：太阳纹
          '  else if (uKd < 5.5) { float seg = fract(an * 12.0 / 6.28318 + 0.5) - 0.5; float ry = smoothstep(0.34, 0.26, abs(seg) * (1.0 + r * 0.35)) * smoothstep(2.3, 2.36, r) * smoothstep(3.1, 3.04, r); c = uB * (ring(r, 2.18, 0.035) + ring(r, 3.24, 0.05) + ry * 0.6) * 0.5 * (0.5 + 0.8 * n) + uA * sp * 0.3 + uA * 0.12 * smoothstep(4.4, 1.0, r); }\n' +
          // 6 岩浆洞：地缝里透出来的红光
          '  else if (uKd < 6.5) { float cr = pow(clamp(1.0 - abs(texture2D(uNoise, vQ * 0.16).r - 0.5) * 9.0, 0.0, 1.0), 4.0) * (0.55 + 0.45 * sin(t * 1.3 + n * 14.0)); c = uB * cr * smoothstep(5.0, 2.0, r) * smoothstep(0.6, 2.4, r) * 0.9 + uA * 0.16 * smoothstep(5.0, 0.5, r); }\n' +
          // 7 家里：吊灯下面两团暖光
          '  else { c = uA * (exp(-dot(m1, m1) * 0.42) + exp(-dot(m2, m2) * 0.42)) * 0.30; }\n' +
          '  if (bayer4(gl_FragCoord.xy) >= uDk) discard; gl_FragColor = vec4(c * (1.0 - 0.45 * uArM.w), 1.0);' + CSP + '\n}',
          { uKd: { value: 1 }, uA: { value: C('#ffffff') }, uB: { value: C('#ffffff') } }, true),
        // 屋子外面的地（uKd 0）：比屋里的地低一截，屋子就像一个台子；越远越暗。海底往上看的水面（uKd 1）：一张晃动的亮网
        far: stageMat('varying vec3 vWp;\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          'uniform float uKd; uniform vec3 uA; uniform vec3 uB; uniform vec4 uRc; varying vec3 vWp;\n' +
          'void main() { if (bayer4(gl_FragCoord.xy) >= uDk) discard; float r = length(vWp.xz - uHero.xz), t = uTime * uMv; vec3 c;\n' +
          '  if (uKd < 0.5) { vec2 o = max(max(uRc.xy - vWp.xz, vWp.xz - uRc.zw), 0.0); float e = length(o); float n = texture2D(uNoise, vWp.xz * 0.09).r; vec2 g = abs(fract(vWp.xz * 0.5) - 0.5); float ln = smoothstep(0.478, 0.494, max(g.x, g.y)) * smoothstep(16.0, 5.0, r); vec2 id = floor(vWp.xz * 0.5); float tn = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);\n' +
          '    c = uA * 0.5 * (0.10 + 0.90 * exp(-r * r * 0.012)) * (0.8 + 0.26 * tn) * (0.86 + 0.28 * n) * (1.0 - 0.35 * ln); c *= 0.45 + 0.55 * smoothstep(0.0, 1.5, e);\n' +
          '    vec3 v = normalize(vWp - cameraPosition); float fr = pow(clamp(1.0 + v.y, 0.0, 1.0), 5.0); c += uA * fr * 0.5 * (0.6 + 0.8 * texture2D(uNoise, vec2(dot(vWp.xz, vec2(v.z, -v.x)) * 0.16, r * 0.02)).g) * exp(-r * 0.11);\n' +   // 抛过光的地：贴着看时映一点亮
          '    c += uB * (step(0.001, e) * exp(-e * 13.0) * 0.6 + exp(-e * 2.2) * 0.05); c = mix(c, uFogC, smoothstep(6.0, 17.0, r)); }\n' +
          '  else { vec2 q = vWp.xz * 0.085; float a = texture2D(uNoise, q + vec2(t * 0.012, t * 0.008)).r, b = texture2D(uNoise, q * 1.3 - vec2(t * 0.01, -t * 0.011) + 0.37).g; float k = pow(clamp(1.0 - abs(a - b) * 3.2, 0.0, 1.0), 5.0); float s = smoothstep(15.0, 0.0, length(vWp.xz - uHero.xz - vec2(-3.0, -5.0))); c = mix(uFogC, uA, s * 0.62) + uB * k * (0.18 + 0.7 * s); c = mix(c, uFogC, smoothstep(9.0, 24.0, r)); }\n' +
          '  c = arMood(c, 0.0); if (uArN > 0.5) c += (c * 1.5 + 0.03) * arLit(vWp, vec3(0.0, 1.0, 0.0)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n  gl_FragColor.a = 0.0; }',
          { uKd: { value: 0 }, uA: { value: C('#ffffff') }, uB: { value: C('#ffffff') }, uRc: { value: STG.rc } }, false),
      });
    }
    // 每种地方打起来时的灯光和布景。天光、主灯是「平常的几成」；灯 = 场地正中上面那盏 [颜色, 多远, 多亮, 多高]；雾 = 从几格到几格、几成；边光 = 怪兽身上勾边的光；飘 = [几个, 往上多快, 飘多宽, 多大, 样子, 多亮, 一闪一闪几成, 亮点占几成, 亮点最高多高, 颜色, 颜色]；地 = [哪一种, 颜色, 颜色]；
    // 侧 = 后面两边贴着地往上打的两盏色光 [颜色, 多远, 多亮, 多高, 左右多远, 前后]；fc = 远处、墙顶化进去的颜色（不写 = 屋里本来的）；外 = 屋子外面的地 [颜色, 沿着屋边的亮边]；gem = 场地后面立几簇发光的石头
    function stageStyle() {
      const ac = SP.accent || '#4f8fd0', gold = SP.gold || mix(ac, '#ffe0a0', .7), hot = mix(ac, '#ffffff', .35);
      if (KIND === 'room') {
        if (SP.grand) return { k: 'champ', hemi: .27, sun: .2, fc: mix(mix(SP.f2, ac, .4), '#08060c', .86), lamp: ['#fff0cc', 6.4, 1.15, 3.6], side: [mix(gold, '#ffb060', .4), 4.4, .75, .5, 4.2, -3.4], fog: [5.5, 15, .9], rim: [gold, 1.2], mote: [170, -.2, .55, .05, 3, .95, .75, .16, 3.6, '#ffe7b0', gold], pool: [1, '#fff2d4', gold], far: [mix(SP.f2, '#14101c', .62), gold] };
        if (SP.hall) return { k: 'hall', hemi: .28, sun: .2, fc: mix(ac, '#070914', .88), lamp: ['#fff2d8', 6.4, 1.05, 3.6], side: [mix(ac, '#ffffff', .12), 4.4, .9, .5, 4.2, -3.4], fog: [5.5, 17, .9], rim: [hot, 1.15], mote: [170, .07, .5, .038, 0, 1.15, .5, .12, 3, '#fff3d6', hot], pool: [1, '#fff4dc', mix(ac, '#ffffff', .08)], far: [mix(SP.fc, '#12131f', .7), hot] };
        return { k: 'house', hemi: .62, sun: .62, fc: mix(mix(SP.fc, ac, .3), '#120d10', .8), lamp: ['#ffdca6', 6.5, .5, 3], fog: [7, 17, .75], rim: ['#ffe2b4', .85], mote: [90, .05, .4, .032, 0, 1, .4, 0, 2, '#ffe9c4', '#ffd7a0'], pool: [7, '#ffd69a', '#ffd69a'], far: [mix(SP.fc, '#181420', .66), '#ffcf90'] };
      }
      if (KIND === 'sea') return { k: 'sea', hemi: .8, sun: .85, lamp: ['#d8fff2', 8, .34, 4], fog: [7.5, 22, .92], rim: ['#b8fff4', 1.1], mote: [170, .75, .22, .085, 1, 1, 0, 0, 2, '#dffcff', '#9fe9ff'], pool: [3, '#8fe6ff', '#e8fff2'], far: ['#8fe9f4', '#f4fffa'] };
      if (INFO.mood === 'lava') return { k: 'lava', hemi: .85, sun: .75, lamp: ['#ff9a54', 8, .75, 1.6], side: ['#ff5a1e', 4.6, 1, .4, 4.2, -2.8], fog: [8, 19, 1], rim: ['#ff8a3c', 1.4], mote: [190, .62, .5, .04, 3, 1.6, .35, 0, 2, '#ffb04a', '#ff5a26'], pool: [6, '#ff7a34', '#ffb04a'], far: ['#2a0c08', '#ff5a20'], gem: '#ff9a3c' };
      if (INFO.mood === 'ice') return { k: 'ice', hemi: .5, sun: .42, lamp: ['#dff2ff', 7.5, .55, 3.6], side: ['#4fb0ff', 5, .6, .5, 4.2, -3], fog: [8, 19, 1], rim: ['#c8ecff', 1.2], mote: [150, -.16, .6, .036, 0, 1.2, .5, .3, 3.2, '#f2fbff', '#a8dcff'], pool: [2, '#9fd4ff', '#e6f8ff'], far: ['#16314c', '#6fc4ff'], gem: '#8fe0ff' };
      if (KIND === 'base') return { k: 'base', hemi: .86, sun: .76, fc: '#2a2754', lamp: ['#c9c4ff', 7, .75, 3.2], side: ['#ff4f70', 4.4, .7, .6, 4.2, -3], fog: [9, 19, 1], rim: ['#b9a2ff', 1.25], mote: [100, .06, .5, .03, 0, 1, .5, .1, 3, '#c9c0ff', '#ff8aa0'], pool: [4, '#b8b4ff', '#ff6f86'], far: ['#34324e', '#8a6bff'] };
      if (KIND === 'temple') return { k: 'temple', hemi: .6, sun: .58, lamp: ['#ffe6b0', 7.5, .8, 3.4], side: ['#ffb050', 4.4, .6, .5, 4.2, -3], fog: [9, 19, 1], rim: ['#ffe2a0', 1.2], mote: [170, .08, .5, .04, 0, 1.25, .6, .16, 3, '#ffeabc', '#ffd27a'], pool: [5, '#ffe6b4', '#ffcf6a'], far: ['#3a2c1a', '#ffcf6a'] };
      const gem = GEMS[(m.z || 0) % 13];
      return { k: DARK ? 'dark' : 'cave', hemi: DARK ? 2.6 : .9, sun: DARK ? 4.6 : .85, lamp: [DARK ? '#c6d8ff' : '#e6ecff', 8, DARK ? 1.05 : .8, 3.8], side: [gem, 4.6, 1, .5, 4.2, -2.8], fog: DARK ? [8.5, 18, 1] : [9, 19, 1], rim: [mix(gem, '#dfe9ff', .4), 1.4], mote: [170, .07, .55, .04, 0, 1.25, .7, .28, 2.6, mix(gem, '#ffffff', .5), '#e8f0ff'], pool: [2, mix('#bcd2ff', gem, .12), gem], far: [mix(PAL.wall || '#2a2638', '#0a0a14', .7), gem], gem };
    }
    // 一根根光柱 → 一个网格。每根：[从哪, 到哪, 上头多粗, 下头多粗, 颜色, 多亮, 晃多远]
    function beamGeo(list) {
      const N = tier === 'low' ? 12 : 22, p = [], a = [], b = [], c = [], q = [], ix = [];
      list.forEach((B, i) => {
        const col = C(B[4]), o = i * (N + 1) * 2;
        for (let k = 0; k <= N; k++) for (let j = 0; j < 2; j++) { const t = k / N * 6.28319; p.push(Math.cos(t), j, Math.sin(t)); a.push(...B[0]); b.push(...B[1]); c.push(col.r * B[5], col.g * B[5], col.b * B[5]); q.push(B[2], B[3], i * 2.39, B[6] || 0); }
        for (let k = 0; k < N; k++) ix.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3, o + k * 2 + 2);
      });
      const g = new T3.BufferGeometry(); [['position', p, 3], ['aA', a, 3], ['aB', b, 3], ['aC', c, 3], ['aP', q, 4]].forEach(v => g.setAttribute(v[0], new T3.Float32BufferAttribute(v[1], v[2]))); g.setIndex(ix); return g;
    }
    function gemStand(g, k, st, mesh, rr) {
      const was = [S, G, D, BAGS, TH], q = mkBag(); S = TH = mkBag(); G = q; D = mkBag(); BAGS = [S, G, D];
      [[0, 0, 1.15, 0], [.34, .14, .7, 1.3], [-.36, .1, .62, 2.2], [.08, .36, .42, .6]].forEach(v => place(v[0], 0, v[1], v[3], null, () => K.crystal(v[2], st.gem)));
      [S, G, D, BAGS, TH] = was; const geo = bakeL(q); own.push(geo);
      const im = STG.gm = new T3.InstancedMesh(geo, stageMats().glow, 8); own.push(im); im.frustumCulled = false; im.count = 0; g.add(still(im));
    }
    function gemPlace(a) {
      const im = STG.gm; if (!im) return; let n = 0; const c = Math.cos(a.yaw), s = Math.sin(a.yaw), solid = (x, z) => solidAt(Math.floor(a.cx + (x * c + z * s) * a.s), Math.floor(a.cz + (z * c - x * s) * a.s)), o = new T3.Object3D();
      for (let i = 0; i < 9 && n < 8; i++) {
        const t = -2.98 + i * .35 + (rnd(i, 3, a.cx | 0) - .5) * .16, X = Math.cos(t), Z = Math.sin(t); let r = 2.2;
        while (r < 5.4 && !solid(X * r, Z * r)) r += .2;
        if (r >= 5.4 && i % 3) continue; const x = X * (r - .66), z = Z * (r - .66); if (z > -1.5 || (Math.abs(x) > 2.3 && Math.abs(x) < 4.3 && z > -2.1)) continue;   // 训练师站的地方空出来
        o.position.set(x, -.03, z); o.rotation.set(0, i * 2.1, 0); o.scale.setScalar(.75 + rnd(i, 7, a.cz | 0) * .75); o.updateMatrix(); im.setMatrixAt(n++, o.matrix);
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
    function battleMap() {
      STG.gm = null; STG.g = null; STG.at = null; STG.surf = null; STG.st = null; if (!AR) return;
      const M1 = stageMats(), st = STG.st = stageStyle(), wc = C(SP.wc || '#808080'), dim = lerp(1.05, .62, sstep(.25, .8, wc.r * .3 + wc.g * .59 + wc.b * .11)), g = STG.g = new T3.Group(), k = st.k, ac = SP.accent || '#4f8fd0', gold = SP.gold || mix(ac, '#ffe0a0', .7), was = [S, TH, G, D, BAGS], R = mkBag(), beams = [], sd = (m.W * 7 + m.H * 13 + (m.z || 0) * 31) % 97, rr = (i, s) => rnd(i * 3 + 1, s, sd + 77);
      S = mkBag(); G = mkBag(); D = mkBag(); BAGS = [S, G, D, R]; TH = S;
      // 一盏聚光灯：吊在灯架上，灯口朝着 (tx, tz)
      const can = (x, y, z, tx, tz, col) => place(x, y, z, Math.atan2(tx - x, tz - z), null, () => { rod(S, [0, 0, 0], [0, -.2, 0], .035, '#2a2f3c', 5); put(S, new T3.CylinderGeometry(.13, .2, .42, seg(12)).rotateX(-.62).translate(0, -.38, .06), '#39414f', 0, 0, 0); put(G, new T3.CylinderGeometry(.165, .165, .03, seg(12)).rotateX(-.62).translate(0, -.56, .19), c => c.set(col).multiplyScalar(1.9), 0, 0, 0); });
      // 灯架：上下两根管子，中间一根根斜撑
      const truss = (a, b, c, w) => { const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .8)), at = (t, u) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + u, lerp(a[2], b[2], t)]; rod(S, a, b, .05, c, 6); rod(S, at(0, w), at(1, w), .05, c, 6); for (let i = 0; i < n; i++) rod(S, at(i / n, i % 2 ? 0 : w), at((i + 1) / n, i % 2 ? w : 0), .028, mix(c, '#000000', .18), 5); };
      if (k === 'hall' || k === 'champ') stageHall(k === 'champ', { ac, gold, can, truss, beams, rr, dim }); if (st.k !== 'house' && KIND === 'room') st.lamp[2] *= .5 + dim * .5;
      else if (k === 'house') {   // 房梁 + 两盏吊灯
        const w = A.shade(WOOD || '#b98a58', .8); [-5.4, -2.6, .4].forEach(z => rbox(S, 15, .24, .24, w, 0, 4.1 + (z + 5) * .05, z, .04)); [-5, 5].forEach(x => rbox(S, .2, .2, 8, A.shade(w, .86), x, 4.36, -2.2, .03));
        [-1.9, 1.9].forEach((x, i) => {
          const z = -1.15, y = 3.05, cA = C(i ? SP.accent : '#f3d9a0'); rod(S, [x, y + .2, z], [x, 4.3, z], .014, '#4a3b30', 4);
          put(S, new T3.CylinderGeometry(.09, .36, .28, seg(16), 1, true).translate(0, .14, 0), (o, nx, ny, nz, px, py) => o.copy(cA).multiplyScalar(.62 + py * 1.4), x, y, z); sph(G, .115, '#fff3cf', x, y + .03, z); put(G, new T3.CylinderGeometry(.33, .33, .012, seg(16)), '#ffd88e', x, y + .02, z);
          beams.push([[x, y, z], [x * .95, 0, z + .75], .3, 1.5, '#ffd493', .24, 0]);
        });
      } else if (k === 'base') {   // 钢架、管子、警戒灯
        const steel = '#4a4866', Y = 5; truss([-7, Y, -4.4], [7, Y, -4.4], steel, .42); truss([-7, Y, 1.6], [-7, Y, -4.4], steel, .42); truss([7, Y, 1.6], [7, Y, -4.4], steel, .42);
        [-6.8, -6.4, -1.4, -1].forEach((z, i) => rod(S, [-9, Y + .7 + (i % 2) * .22, z], [9, Y + .7 + (i % 2) * .22, z], .13 + (i % 2) * .05, ['#5c5880', '#3f3d58', '#6a5570', '#4b4968'][i], 8));
        [[-3.4, -1.75, 0, '#dcd6ff'], [3.4, 1.75, 0, '#dcd6ff'], [-5.6, -3.6, -2.6, '#ff5f7c'], [5.6, 3.6, -2.6, '#ff5f7c'], [0, 0, -4, '#9a7bff']].forEach(q => can(q[0], Y, -4.4, q[1], q[2], q[3]));
        beams.push([[-3.4, 4.55, -4.2], [-1.75, 0, 0], .1, 1.05, '#cfc8ff', .5, 0], [[3.4, 4.55, -4.2], [1.75, 0, 0], .1, 1.05, '#cfc8ff', .5, 0], [[-5.6, 4.55, -4.2], [-3.4, 0, -2.6], .07, .75, '#ff4f70', .55, 1.5], [[5.6, 4.55, -4.2], [3.4, 0, -2.6], .07, .75, '#ff4f70', .55, 1.5], [[0, 4.55, -4.2], [0, 0, -4.2], .07, .9, '#8a6bff', .45, 1.1]);
        for (let i = 0; i < 9; i++) { const x = -10.4 + i * 2.6 + rr(i, 1) * .5, z = -8.2 - rr(i, 3) * 1.6, h = 3 + rr(i, 4) * 2.2, w = 1.5 + rr(i, 5) * .5; rbox(S, w, h, 1.1, i % 2 ? '#39375a' : '#322f4c', x, 0, z, .06); for (let j = 0; j < 4; j++) rbox(S, w - .24, .05, .04, '#23213a', x, h - .55 - j * .62, z + .56, .01); for (let j = 0; j < 9; j++) if (rr(i * 9 + j, 6) > .35) { const c = ['#ff6f86', '#7ff0e0', '#b69aff', '#ffd27a'][Math.floor(rr(i * 9 + j, 7) * 4)]; put(G, new T3.BoxGeometry(rr(j, i) > .6 ? .26 : .09, .06, .03), c, x - w / 2 + .3 + (j % 3) * .34, h - .8 - Math.floor(j / 3) * .62, z + .58); } }   // 后面一排机柜，小灯亮着
        for (let i = 0; i < 4; i++) { const x = -6 + i * 4, y = Y - .5 - rr(i, 2) * .5; rod(S, [x, Y + .4, -4.4], [x + 1.1, y, -4.2], .03, '#2c2a3e', 5); rod(S, [x + 1.1, y, -4.2], [x + 2.4, Y + .4, -4.4], .03, '#2c2a3e', 5); }
      } else if (k === 'temple') {   // 后面两排大石柱，断掉的石梁、垂下来的藤，几道斜斜的阳光
        const sc = mix(PAL.wallTop || '#b8a888', '#fff0d0', .2);
        for (let i = 0; i < 11; i++) {
          const z = i % 2 ? -8.4 : -11.2, x = -11 + i * 2.2, h = rr(i, 11) > .3 ? 7.2 : 3 + rr(i, 12) * 1.6, R0 = i % 2 ? .5 : .6, c0 = C(A.shade(sc, .66)), c1 = C(A.shade(sc, .98));
          const shaft = new T3.CylinderGeometry(R0 * .86, R0, h, seg(16)), ps = shaft.attributes.position; for (let j = 0; j < ps.count; j++) { const a = Math.atan2(ps.getZ(j), ps.getX(j)), f = 1 - .09 * (Math.round(a / Math.PI * 8) % 2 ? 1 : 0); ps.setX(j, ps.getX(j) * f); ps.setZ(j, ps.getZ(j) * f); } shaft.computeVertexNormals();
          put(S, shaft.translate(0, h / 2, 0), (c, nx, ny, nz, px, py) => c.copy(c0).lerp(c1, clamp(py / 5, 0, 1)), x, 0, z); rbox(S, R0 * 2.7, .42, R0 * 2.7, A.shade(sc, .74), x, 0, z, .07); put(S, new T3.CylinderGeometry(R0 * 1.25, R0 * 1.05, .22, seg(16)), A.shade(sc, .86), x, .55, z); if (h > 6) { put(S, new T3.CylinderGeometry(R0 * 1.3, R0 * .9, .4, seg(16)), A.shade(sc, .9), x, h, z); rbox(S, R0 * 2.8, .3, R0 * 2.8, A.shade(sc, .96), x, h + .2, z, .05); }
        } [[-6.4, 5.5], [-3.2, 5.2]].forEach((q, j) => { for (let i = 0; i < 7; i++) if (rr(i, j + 3) > .14) rbox(S, 2.3, .62, .8, A.shade(sc, .62 + rr(i, j) * .24), -7.2 + i * 2.4 + rr(i, 9) * .1, q[1] + (rr(i, 5) - .5) * .12, q[0], .07); });
        for (let i = 0; i < 12; i++) { const x = -7 + i * 1.25 + rr(i, 6) * .6, z = -3 - (i % 2) * 3, L2 = .5 + rr(i, 7) * 1.7; let p = [x, 5.2, z]; for (let j = 1; j <= 4; j++) { const q = [x + Math.sin(j * 1.3 + i) * .09, 5.2 - L2 * j / 4, z + .05]; rod(S, p, q, .022, '#4f6f3c', 4); sph(S, .09, j % 2 ? '#6d9a4c' : '#84b25a', q[0] + (j % 2 ? .08 : -.08), q[1], q[2] + .04, 1, .5, .8); p = q; } }
        beams.push([[-5.4, 7.6, -5.6], [-1.6, 0, .1], .45, 1.3, '#ffe2a6', .42, 0], [[-1.6, 7.8, -6], [1.7, 0, 0], .4, 1.25, '#ffe2a6', .46, 0], [[2.6, 7.6, -6.2], [5, 0, -1.6], .3, .85, '#ffdc98', .32, 0], [[-8.4, 7.4, -6], [-5, 0, -1.8], .25, .8, '#ffdc98', .28, 0]);
      } else if (k === 'sea') {   // 从水面照下来的光，场地后面两侧几丛长得很高的海带
        for (let i = 0; i < 8; i++) { const x = -8.5 + i * 2.35 + rr(i, 1) * 1.1, z = -5.5 + rr(i, 2) * 5.5, w = .5 + rr(i, 3) * .75; beams.push([[x - 3.2, 8.2, z - 2.2], [x + .8, -.2, z + .4], w * .55, w * 1.5, i % 3 ? '#b8fbff' : '#eafff2', .17 + rr(i, 4) * .16, .5]); }
        const k1 = C('#3fa06a'), k2 = C('#8fd67a'), k3 = C('#2c7f5a'), k4 = C('#5fb06a');
        for (let i = 0; i < 12; i++) { const a = -2.75 + i / 11 * 2.35 + rr(i, 5) * .08, d = 7.2 + rr(i, 6) * 2.6, x = Math.cos(a) * d * 1.05, z = Math.sin(a) * d * .72 - .6, h = 2.2 + rr(i, 7) * 2.6; let p = [x, 0, z]; const NJ = 11; for (let j = 1; j <= NJ; j++) { const q = [x + Math.sin(j * .55 + i) * .05 * j, h * j / NJ, z + Math.cos(j * .4 + i) * .03 * j]; rod(S, p, q, .05 - j * .003, '#2c7f5a', 5); for (const e of [1, -1]) { const w = (.34 + .3 * Math.sin(j / NJ * 3.14)) * e, u = .1 + .16 * rr(i * 12 + j, e + 2), a1 = [q[0], q[1] - .13, q[2]], m1 = [q[0] + w * .55, q[1] - .02 + u * .3, q[2] + .07], b1 = [q[0] + w * 1.25, q[1] + u + .12, q[2] + .02], c1 = [q[0], q[1] + .13, q[2]]; tri(S, a1, m1, c1, k1, k4, k1); tri(S, m1, b1, c1, k4, k2, k1); tri(S, c1, m1, a1, k3, k4, k3); tri(S, c1, b1, m1, k3, k2, k4); } p = q; } }
      } else stageCave(k, st, { R, beams, rr, sd });
      const gt = STG.tr = new T3.Group(), mesh = (geo, mat, ord, to) => { own.push(geo); const o = new T3.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = ord || 0; (to || g).add(still(o)); return o; }; g.add(still(gt));   // gt：顶上的架子，整个可以往前挪（背后的墙近的时候）
      M1.dec.map = decMat.map || null;
      if (S.p.length) mesh(bakeL(S), M1.set, 0, gt); if (R.p.length) mesh(bakeL(R), M1.rock, 0, gt); if (G.p.length) mesh(bakeL(G), M1.glow, 0, gt); if (D.p.length && M1.dec.map) mesh(bakeL(D), M1.dec, 0, gt);
      [S, TH, G, D, BAGS] = was;
      if (st.gem) gemStand(g, k, st, mesh, rr);
      if (beams.length) mesh(beamGeo(beams), M1.beam, 4);
      const n = k === 'sea' ? 9 : 10.5, pu = M1.pool.uniforms; mesh(new T3.PlaneGeometry(n, n * .9).rotateX(-Math.PI / 2).translate(0, .034, 0), M1.pool, 2); pu.uKd.value = st.pool[0]; pu.uA.value.set(st.pool[1]); pu.uB.value.set(st.pool[2]);
      {   // 飘的东西。海底的气泡一串一串地从几个地方冒上来
        const q = st.mote, nn = Math.max(12, Math.round(q[0] * (tier === 'high' ? 1 : tier === 'mid' ? .7 : .35))), p = [], r4 = [], bx = k === 'sea' ? [8, 7, 7] : [7.5, 5.6, 6];
        for (let i = 0; i < nn; i++) { const a = [rnd(i, 1, 7), rnd(i, 2, 5), rnd(i, 3, 3), rnd(i, 4, 9)]; let x = (a[0] - .5) * 2 * bx[0], z = (a[2] - .62) * 1.6 * bx[2]; if (k === 'sea' && i % 3) { const c = i % 5; x = [-6.2, -3.6, 4.1, 6.4, 1][c] + (a[0] - .5) * .5; z = [-3.2, -5, -4.4, -2.4, -6][c] + (a[2] - .5) * .5; } else if (k !== 'sea' && i % 2 && q[7] > 0) { x = (i % 4 === 1 ? -1.75 : 1.75) + (a[0] - .5) * 2; z = (a[2] - .6) * 2.4; } p.push(x, 0, z); r4.push(a[0], a[1], a[2], a[3]); }
        const pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); pg.setAttribute('aR', new T3.Float32BufferAttribute(r4, 4)); own.push(pg);
        const o = new T3.Points(pg, M1.mote), u = M1.mote.uniforms; o.frustumCulled = false; o.renderOrder = 5; g.add(still(o)); u.uBx.value.set(bx[0], bx[1], bx[2]); u.uMt.value.set(q[1], q[2], q[3], q[4]); u.uMs.value.set(q[5], q[6], q[7], q[8]); u.uA.value.set(q[9]); u.uB.value.set(q[10]);
      }
      if (st.far) {
        const sea = k === 'sea', fg = new T3.PlaneGeometry(64, 64).rotateX(sea ? Math.PI / 2 : -Math.PI / 2), u = M1.far.uniforms, o = STG.surf = new T3.Mesh(fg, M1.far); own.push(fg); o.frustumCulled = false; o.renderOrder = sea ? 0 : 1; world.add(still(o));
        u.uKd.value = sea ? 1 : 0; u.uA.value.set(st.far[0]); u.uB.value.set(st.far[1]); if (KIND === 'room') STG.rc.set(.93, .93, m.W - .93, m.H - .93); else STG.rc.set(-5, -5, m.W + 5, m.H + 5);
      }
      world.add(still(g));
    }
    // 挑战馆、冠军赛：灯架、聚光灯、挂下来的长旗、拉到四角的小三角旗
    function stageHall(champ, o) {
      const { ac, gold, can, truss, beams, rr, dim } = o, steel = champ ? mix(gold, '#6a4a20', .35) : '#4a5364', Y = 4.75, w1 = '#fff1d2', a1 = mix(ac, '#ffffff', .3), g1 = champ ? gold : mix(ac, '#ffffff', .2), cA = C(ac), cD = C(A.shade(ac, .72)), cG = C(gold);
      truss([-6.6, Y, -4.2], [6.6, Y, -4.2], steel, .36); truss([-6.2, Y + .1, -4.4], [-6.2, Y + .1, 2.2], steel, .32); truss([6.2, Y + .1, -4.4], [6.2, Y + .1, 2.2], steel, .32);
      [[-3.6, -1.75, 0, w1], [3.6, 1.75, 0, w1], [-5.5, -4, -3, g1], [5.5, 4, -3, g1], [-1.3, -1.6, -3.6, a1], [1.3, 1.6, -3.6, a1]].forEach(q => can(q[0], Y, -4.2, q[1], q[2], q[3]));
      beams.push([[-3.6, 4.3, -4], [-1.75, 0, 0], .1, 1.15, w1, .62 * dim, 0], [[3.6, 4.3, -4], [1.75, 0, 0], .1, 1.15, w1, .62 * dim, 0], [[-5.5, 4.3, -4], [-4.2, 0, -3], .08, .95, g1, .75 * dim, .7], [[5.5, 4.3, -4], [4.2, 0, -3], .08, .95, g1, .75 * dim, .7], [[-1.3, 4.3, -4], [-2, 0, -3.8], .07, .7, a1, .7 * dim, .9], [[1.3, 4.3, -4], [2, 0, -3.8], .07, .7, a1, .7 * dim, .9]);
      const flag = (x, y, z, w, h) => place(x, y - h, z, 0, null, () => {
        const X = w / 2, uv = CELL(0); rod(S, [-X - .06, h, .02], [X + .06, h, .02], .03, gold, 6); quad(S, [-X, .12, -.012], [X, .12, -.012], [X, h, -.012], [-X, h, -.012], cD, cD, cA, cA); tri(S, [-X, .12, -.012], [0, -.2, -.012], [X, .12, -.012], cD);
        [-1, 1].forEach(e => quad(S, [e * X - .03, .12, .004], [e * X + .03, .12, .004], [e * X + .03, h, .004], [e * X - .03, h, .004], cG)); dquad(D, uv, [[-w * .46, h * .34, .006], [w * .46, h * .34, .006], [w * .46, h * .34 + w * .92, .006], [-w * .46, h * .34 + w * .92, .006]], [0, 0, 1]);
      });
      flag(-2.45, Y - .05, -4.2, .82, 1.9); flag(2.45, Y - .05, -4.2, .82, 1.9); flag(0, Y - .05, -4.25, 1.05, 1.55); if (!champ) { flag(-4.6, Y - .05, -4.2, .7, 1.5); flag(4.6, Y - .05, -4.2, .7, 1.5); }
      const cols = [ac, gold, '#fff6e4'].map(c => C(c)), n = 11;
      [[-6.2, 2.2], [6.2, 2.2], [-6.2, -4.2], [6.2, -4.2]].forEach((q, j) => {
        const pt = t => [lerp(q[0], 0, t), lerp(Y + .2, Y + 1, t) - Math.sin(t * Math.PI) * .75, lerp(q[1], -1, t)];
        for (let i = 0; i < n; i++) { const a = pt(i / n), b = pt((i + 1) / n), mid = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - .34, (a[2] + b[2]) / 2], cc = cols[(i + j) % 3]; rod(S, a, b, .012, '#e9dcc0', 4); tri(S, a, mid, b, cc); tri(S, b, mid, a, cc); }
      });
      if (champ) for (let i = 0; i < 9; i++) sph(G, .05 + rr(i, 1) * .03, '#ffe9a8', lerp(-5.6, 5.6, i / 8), Y + .58, -4.2);
    }
    // 洞：头顶一圈石头，正中开一个口子，光从口子里照下来；石头上倒挂着石笋（冰洞是冰溜子），几簇亮晶晶的石头。石头只有朝下的一面：镜头升到上面往下看时自己就看不见了
    function stageCave(k, st, o) {
      const { R, beams, rr, sd } = o, lava = k === 'lava', ice = k === 'ice', wl = PAL.wall || '#5c4a3c', tp = PAL.wallTop || '#7a6a58', hi = mix(tp, ice ? '#eaf8ff' : lava ? '#ff9a5a' : '#cfe0ff', ice ? .45 : .26), lo = mix(wl, ice ? '#2c5478' : '#141220', ice ? .3 : .45), gem = st.gem || (lava ? '#ff9a3c' : '#9fe4ff');
      const NA = tier === 'low' ? 20 : 34, RR = [2.7, 3.5, 4.8, 6.6, 9, 12.5], yy = (r, a, j) => 6.5 - (r - 2.7) * .16 + (vnoise(Math.cos(a) * r * .5 + 9, Math.sin(a) * r * .5 + sd) - .5) * 1.5 + (j ? 0 : .5), cH = C(hi), cL = C(lo), cc = RR.map((r, j) => cH.clone().lerp(cL, Math.min(1, j * .3))), V = [], at = (j, i) => V[j * (NA + 1) + i];
      RR.forEach((r, j) => { for (let i = 0; i <= NA; i++) { const a = i / NA * 6.28319, q = r * (1 + (j < 3 ? (vnoise(Math.cos(a) * 2.2 + 4, Math.sin(a) * 2.2 + sd) - .5) * .6 : 0)); V.push([Math.cos(a) * q, yy(r, a, j), Math.sin(a) * q]); } });
      for (let j = 0; j < RR.length - 1; j++) for (let i = 0; i < NA; i++) quad(R, at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i), cc[j], cc[j], cc[j + 1], cc[j + 1]);
      for (let i = 0; i < NA; i++) { const a = V[i], b = V[i + 1]; quad(R, [a[0] * 1.03, a[1] + 1.6, a[2] * 1.03], [b[0] * 1.03, b[1] + 1.6, b[2] * 1.03], b, a, cL, cL, cH, cH); }   // 口子的内壁
      const bag = ice ? S : R, cT = C(ice ? '#e4f6ff' : hi), cB = C(ice ? '#86c4ea' : lo), cone = (w, h, x, y, z) => put(bag, new T3.ConeGeometry(w, h, 7).rotateX(Math.PI).translate(0, -h / 2, 0), (c, nx, ny, nz, px, py) => c.copy(cB).lerp(cT, clamp(-py / h, 0, 1)), x, y, z);
      for (let i = 0; i < (tier === 'low' ? 14 : 30); i++) { const a = i * 2.4 + rr(i, 1), r = 3.4 + Math.pow(rr(i, 2), .8) * 6.2, h = (.5 + rr(i, 3) * 1.5) * (ice ? 1.15 : 1), w = h * (ice ? .13 : .19) + .05, x = Math.cos(a) * r, z = Math.sin(a) * r, y = yy(r, a, 1) + .22; if (z > 4.5) continue; cone(w, h, x, y, z); cone(w * .6, h * .5, x + w * 1.2, y, z + w * .4); }
      for (let i = 0; i < 7; i++) { const a = -2.9 + i * .44 + rr(i, 4) * .2, r = 5.2 + rr(i, 5) * 2.4; place(Math.cos(a) * r, yy(r, a, 1) + .1, Math.sin(a) * r, i, null, () => { const i0 = G.p.length; K.crystal(.55 + rr(i, 6) * .4, gem); for (let j = i0; j < G.p.length; j += 3) { G.p[j + 1] *= -1; G.p[j + 2] *= -1; G.n[j + 1] *= -1; G.n[j + 2] *= -1; } }); }
      if (lava) { beams.push([[0, 7.4, -1.6], [0, 0, -.6], 2.2, 2.9, '#ff7a3a', .2, 0], [[-5.2, 0, -4.2], [-5.6, 5, -4.6], .7, 1.6, '#ff5a1e', .3, .3], [[5.4, 0, -4], [5.8, 5, -4.4], .7, 1.6, '#ff5a1e', .3, .3]); return; }
      const sh = ice ? '#cdeeff' : k === 'dark' ? '#b4cbff' : '#dbe6ff'; beams.push([[.7, 8, -2.2], [.1, 0, -.1], 1.5, 2.7, sh, .4, 0], [[-.9, 8, -1.9], [-1.9, 0, -.2], .35, .8, sh, .4, .12], [[1.9, 8, -2.4], [1.8, 0, -.4], .28, .62, sh, .42, .1]);
      if (ice) beams.push([[-4.4, 7.6, -5], [-3.4, 0, -3.4], .3, .8, '#b4e6ff', .32, .15], [[4.8, 7.6, -5.4], [4, 0, -3.6], .3, .8, '#b4e6ff', .32, .15]);
    }
    // 摆到场地上、显出来 / 收起来；屋里的天光、主灯、雾跟着变（bk = 镜头换过去多少）
    const _eu = new T3.Euler(), _cs = new T3.Color(), _s3 = new T3.Vector3(), calmQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    function stageStep(bk) {
      const g = STG.g, st = STG.st; if (!g) return;
      const a = arena.c, on = !!a && bk > .001; g.visible = on; if (STG.surf) STG.surf.visible = on;
      if (on) {
        if (STG.at !== a) {
          STG.at = a; gemPlace(a); g.matrix.makeRotationFromEuler(_eu.set(0, a.yaw, 0)).scale(_s3.set(a.s, a.s, a.s)).setPosition(a.cx, a.cy, a.cz); g.matrixWorldNeedsUpdate = true;
          // 背后的墙离场地多远：灯架、光柱、挂旗都摆在墙前面
          const wp = STG.wp; wp.set(0, 0, 0, 0); if (KIND === 'room') U.uRm.value.set(m.W, m.H); else U.uRm.value.set(999, 999);
          if (KIND === 'room') {   // 四面墙各要退多少：平常两只怪兽连着训练师要 3 格左右、背后要 3 格多；朝着镜头那边的墙本来就矮下去了，不用退
            const sx = Math.sin(a.yaw), cx = Math.cos(a.yaw), side = (ox, oz, d) => { const f = ox * sx + oz * cx, ax = Math.abs(ox * cx - oz * sx); return f > .35 ? 0 : clamp((Math.max(ax * 2.6 + Math.max(0, -f) * 2.2, Math.max(0, -f) * 3.2) + .55) * a.s - d, 0, 3.2); };
            wp.set(side(0, -1, a.cz - 1), side(1, 0, m.W - 1 - a.cx), side(0, 1, m.H - 1 - a.cz), side(-1, 0, a.cx - 1));
          }
          const solidP = (x, z) => solidAt(Math.floor(x < 1 ? (x < 1 - wp.w ? .5 : 1.5) : x > m.W - 1 ? (x > m.W - 1 + wp.y ? m.W - .5 : m.W - 1.5) : x), Math.floor(z < 1 ? (z < 1 - wp.x ? .5 : 1.5) : z > m.H - 1 ? (z > m.H - 1 + wp.z ? m.H - .5 : m.H - 1.5) : z));
          let zb = 6; if (KIND === 'room') { const c = Math.cos(a.yaw) * a.s, n = Math.sin(a.yaw) * a.s; out: for (let z = 1.4; z < 6; z += .2) for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) if (solidP(a.cx + x * c - z * n, a.cz - z * c - x * n)) { zb = z; break out; } }
          uBz.value = -zb; STG.tr.matrix.makeTranslation(0, 0, KIND === 'room' && st.k !== 'house' ? Math.max(0, 4.5 - zb) : 0); STG.tr.matrixWorldNeedsUpdate = true;
          if (STG.surf) { STG.surf.matrix.makeTranslation(a.cx, KIND === 'sea' ? a.cy + 8 : KIND === 'room' ? -.2 : -.12, a.cz); STG.surf.matrixWorldNeedsUpdate = true; }
        }
        const e = sstep(.08, .8, bk); uDk.value = e * 1.02; uDu.value = e * (1 - sstep(4.1, 5.2, (camera.position.y - a.cy) / a.s)) * 1.02; uMv.value = calmQ && calmQ.matches ? 0 : 1; uPx.value = bufH / 2 / Math.tan(camera.fov * Math.PI / 360);
      } else STG.at = null;
      STG.lit = on; const e = on ? bk : 0; U.uBtl.value = e; if (on) U.uWp.value.copy(STG.wp).multiplyScalar(sstep(.05, .9, bk)); else U.uWp.value.set(0, 0, 0, 0);
      hemi.intensity = STG.h0 * lerp(1, st.hemi, e); sun.intensity = STG.s0 * lerp(1, st.sun, e); U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
      if (!DARK) { const f = U.uFogP.value, f0 = STG.fog0; f.set(lerp(Math.min(f0.x, 30), st.fog[0], e), lerp(Math.min(f0.y, 40), st.fog[1], e), lerp(f0.z, st.fog[2], e)); if (!on) f.copy(f0); }
      if (on) { const c = U.uLc.value[0], p = U.uLp.value[0], L = st.lamp; _cs.set(L[0]).multiplyScalar(L[2]); c.x = lerp(c.x, _cs.r, bk); c.y = lerp(c.y, _cs.g, bk); c.z = lerp(c.z, _cs.b, bk); p.y = lerp(p.y, a.cy + L[3] * a.s, bk); p.w = lerp(p.w, L[1] * a.s, bk);
        const D2 = st.side; if (D2) for (let j = 0; j < 2 && j + 1 < NL; j++) { const c2 = U.uLc.value[j + 1], p2 = U.uLp.value[j + 1], n = Math.max(D2[5], uBz.value + .7), x = (j ? 1 : -1) * D2[4], C0 = Math.cos(a.yaw), S0 = Math.sin(a.yaw); _cs.set(D2[0]).multiplyScalar(D2[2] * bk); c2.set(_cs.r, _cs.g, _cs.b); p2.set(a.cx + (x * C0 + n * S0) * a.s, a.cy + D2[3] * a.s, a.cz + (n * C0 - x * S0) * a.s, D2[1] * a.s); }
      }
      if (st.fc) U.uFogC.value.copy(STG.fc0).lerp(_cs.set(st.fc), e);
      // 底色跟着一起变暗（和着色器里的 arMood 一个式子）：不然放大招时四周暗了、最远处还亮着一条边
      _cs.copy(U.uFogC.value); const M = U.uArM && U.uArM.value;
      if (on && M && M.w > 0) { const l = (_cs.r * .3 + _cs.g * .59 + _cs.b * .11) * .42 + .012, k = M.w * (2 - M.w); _cs.setRGB(lerp(_cs.r, _cs.r * .15 + M.x * l, k), lerp(_cs.g, _cs.g * .15 + M.y * l, k), lerp(_cs.b, _cs.b * .15 + M.z * l, k)); }
      renderer.setClearColor(_cs, Q.post ? 0 : 1);
    }
    const hexC = c => '#' + c.getHexString();
    const actx = {
      T3, renderer, camera, tier, U, target: warmTarget, far: 70, sun: [KEY_DIR.x, KEY_DIR.z],
      map: () => m && m.id, size: () => ({ w: VW, h: VH, dpr: bufW / VW }), base: () => baseFov, orb: () => CAM.orb,
      hero: () => ({ x: player.root.position.x, y: player.root.position.y, z: player.root.position.z, h: player.inst ? player.inst.height * P3S || 1.24 : 1.24, yaw: lastV && lastV.pyaw != null ? lastV.pyaw : DIRYAW[lastV ? lastV.pdir : 'down'] || 0, pal: fol.root.visible ? { x: fol.root.position.x, z: fol.root.position.z, yaw: fol.yaw } : null }),
      wantWater: o => (onWet(Math.round(o.x), Math.round(o.y)) ? true : o.hab === 'water' && KIND !== 'sea' ? 'any' : false),
      desc: battleDesc, surface: battleGround,
      light: () => battleLight(), lowCam: .06, highCam: 1.2,
      // 镜头能去的范围：墙和石头在靠镜头那边会矮下去，所以可以退到墙外面几格；再远就只剩黑的了
      rect: (S, loc) => { const a = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }, o = {}, g = KIND === 'room' ? 9 : 8; [[-g, -g], [m.W + g, -g], [-g, m.H + g], [m.W + g, m.H + g]].forEach(([x, z]) => { loc(x, 0, z, o); a.x0 = Math.min(a.x0, o.x); a.x1 = Math.max(a.x1, o.x); a.z0 = Math.min(a.z0, o.z); a.z1 = Math.max(a.z1, o.z); }); return a; },
      home: () => { const a = VW / Math.max(1, VH), r = clamp(6.9 * (1 + .8 * (1 - a) / .54), 6.9, 12.6); return { a: 0, r, h: .9 + r * .2 }; },
      onReset: () => { snapKey = ''; },
    };
    const arena = AR ? AR.create(actx) : { k: 0, on: () => false, live: () => false, hidden: () => false, isFoe: () => false, back: () => null, seg: () => 99, blk: () => 0, reset() {}, destroy() {}, base() {} };
    // 怪兽身上的光：天光跟屋里一样的颜色，主灯照旧从左上来；边光用这个地方自己的颜色（洞里的水晶、岩浆、聚光灯）。亮度是定的，黑洞里也看得清
    function battleLight() { const st = STG.st; return { hemi: [hexC(hemi.color.clone().lerp(WHITE, DARK ? .35 : 0)), hexC(hemi.groundColor.clone().lerp(WHITE, DARK ? .2 : 0)), 1.45], sun: [hexC(sun.color.clone().lerp(WHITE, .3)), 1.25, KEY_DIR.toArray()], rim: [st ? st.rim[0] : '#ffffff', st ? st.rim[1] : .6], amb: 1 }; }
    const inRing = (x, z) => arena.on() && arena.seg(x, z) < 2.3;
    // 藏起来的、这一帧不动的人，连骨头带动作都不算（three 每帧会把每根骨头走一遍，看不看得见都走）
    const NOOP = () => {};
    const doze = (root, on) => { if (on === !!root.userData.zz) return; root.userData.zz = on; if (on) root.updateMatrixWorld = NOOP; else delete root.updateMatrixWorld; };
    function draw(now, V) {
      if (gl.lost) return;   // 画面丢了：等 world.js 重建
      // 画到一半抛了异常：画面其实已经丢了（事件还没到，见 glCheck）就记成丢了、不往外抛；别的错照原样交给 world.js（它记一笔，连着几帧都这样就重建）
      try { drawFrame(now, V); } catch (e) { if (!glCheck()) throw e; }
    }

    // 画面整个往左让多少像素（V.side）：横屏演「去用一下」时右边那一截被说话的面板盖着，人要站在剩下那半的中间。慢慢移过去；在原地打的时候面板收了，移回来
    // 整个往上让多少像素（liftV）：任务卡片（V.card = 它的上沿离画面顶上多远）比平常的对话框高，把说话的两个人往上挪到卡片上面；最多挪到头顶快碰到画面上沿
    let sideV = 0, liftV = 0, liftTo = 0;
    function slide(to, dt) {
      const go = (v, w) => (camT.x < -900 || Math.abs(w - v) < .5 ? w : v + (w - v) * (1 - Math.exp(-dt * 7)));
      sideV = go(sideV, to); liftV = go(liftV, liftTo);
      if (sideV || liftV) camera.setViewOffset(VW, VH, sideV, liftV, VW, VH); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    }
    // 下一帧要让多少：看主角和对面那个人的脚、头顶这会儿画在哪（已经让掉的加回去）
    function liftFor(V, px, py, pz) {
      liftTo = 0;
      if (!V.card || arena.on()) return;
      const yOf = (x, y, z) => { _v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix); return (.5 - _v.y * .5) * VH + liftV; };
      const dv = DIRV[V.pdir] || DIRV.down, tx = Math.round(V.px) + dv[0], ty = Math.round(V.py) + dv[1];
      let feet = yOf(px, py, pz), head = yOf(px, py + 1.4, pz);
      const q = V.npcs.find(n => n.x === tx && n.y === ty);
      if (q) { const x = q.x + (px - V.px), z = q.y + (pz - V.py); feet = Math.max(feet, yOf(x, py, z)); head = Math.min(head, yOf(x, py + 1.4, z)); }
      liftTo = Math.round(clamp(feet + 8 - V.card, 0, Math.max(0, head - 12)));
    }
    function drawFrame(now, V) {
      const dt = lastT ? Math.max(0, Math.min(.1, (now - lastT) / 1000)) : .016; lastT = now;
      const t = now / 1000, L = LAND, M3 = window.Mon3D;
      U.uTime.value = t;
      renderer.info.reset();
      nBlob = 0; lastV = V;
      const tF = performance.now();
      { const k = rt && arena.on() ? arena.scale() : 1; if (k !== rk) { rk = k; rtSize(); } }
      if (arena.on()) arena.step(now, dt);   // 在原地打：战斗自己先走一步（动作、特效、它的镜头），下面的镜头、灯、墙都跟着它
      const bt = arena.on(), bk = bt ? arena.k : 0;
      slide((V.side || 0) * (1 - bk), dt);
      // 镜头绕着主角转到哪了：按键、回正是慢慢转过去的（拖是当场到位，见 orbit）。(so, co) 从主角指向镜头，(-so, -co) 是镜头看过去的方向，(co, -so) 是画面的右边
      const snapCam = camT.x < -900;
      { const dO = angd(CAM.orbT, CAM.orb); CAM.orb = snapCam || Math.abs(dO) < .002 ? CAM.orbT : wrapA(CAM.orb + dO * (1 - Math.exp(-dt * 12))); }
      const so = Math.sin(CAM.orb), co = Math.cos(CAM.orb);
      const heroYaw = V.free && V.pyaw != null ? V.pyaw : null; lastYaw = heroYaw != null ? heroYaw : DIRYAW[V.pdir] || 0;
      // 主角
      const px = V.px + .5, pz = V.py + .5, wl = V.surf ? L.waterLevel(Math.round(V.px), Math.round(V.py)) : 0;
      const py = V.surf ? wl : hopY(jumpP, V.hop, px, pz, L.at(px, pz));
      setLook(player, V.plook);
      const hB = bt ? arena.back('me', px, pz) : null;   // 打完了：主角从战斗里站的地方跑回来
      player.root.visible = !arena.hidden('me'); doze(player.root, !player.root.visible);
      if (bt) U.uArP.value.set(hB ? hB.x : px, hB ? hB.z : pz, 1e4, 1e4);
      player.root.position.set(hB ? hB.x : px, hB ? L.at(hB.x, hB.z) : py, hB ? hB.z : pz);
      player.root.rotation.y = player.inst ? 0 : CAM.orb;   // 纸片人正对镜头（3D 小人自己管朝向）
      if (player.inst && player.root.visible) {
        // 踏浪：站在怪兽背上；骑车：坐在车上；跳台阶：world.js 只给了离地多高，上升还是下落看它比上一帧高了还是低了；冰面上滑的时候不迈步
        const hN = clamp(V.hop / .55, 0, 1), rising = V.hop >= (player.hop0 || 0), tc = tIn(Math.round(V.px), Math.round(V.py));
        player.hop0 = V.hop;
        if (hB) animate3(player, dt, hB.x, hB.z, V.pdir, true, '', null, hB.yaw, hB.v);
        else animate3(player, dt, px, pz, V.pdir, V.pmoving && tc !== 'I' && tc !== 'w', V.surf ? 'surf' : V.bike ? 'bike' : V.hop > .002 ? 'hop' : '', V.hop > .002 ? (rising ? Math.asin(hN) / Math.PI : 1 - Math.asin(hN) / Math.PI) : null, heroYaw, V.free ? V.pspeed : null);
        player.inst.root.position.y = V.hop + (V.surf ? (fol.R ? clamp(fol.tall * .5, .26, .6) : .34) + Math.sin(t * 2.2) * .03 : V.bike && !bikeM ? .16 : 0);
      } else if (player.mesh) {
        setFrame(player, scrDir(V.pdir), V.pmoving ? 1 + (Math.floor(now / 85) % 2) : 0);
        player.mesh.position.y = V.hop + (V.surf ? .36 + Math.sin(t * 2.2) * .03 : V.bike ? .16 : 0);
      }
      if (!V.surf && player.root.visible) blobAt(player.root.position.x, player.root.position.y, player.root.position.z, .78 - V.hop * .35, .46 - V.hop * .2);
      bike.visible = !!V.bike && player.root.visible && !hB;
      if (V.bike) { bike.position.set(px, py, pz); bike.rotation.y = lastYaw; }
      if (V.bike && bikeM && player.inst) { const P = player.inst; bike.position.y = py + V.hop; bike.scale.setScalar(P.height / 1.24 * P3S); bike.rotation.y = P.pivot ? P.pivot.rotation.y : bike.rotation.y; bikeM.tick(dt, V.pmoving ? player.spd / (P.height / 1.24) : 0, P.crank); }   // 车头跟着人转，脚蹬和脚一起转
      ripple.visible = !!V.surf && player.root.visible;
      if (V.surf) { ripple.position.set(px, wl + .03, pz); ripple.scale.setScalar(1 + Math.sin(now / 250) * .08); }
      for (let i = 0; i < gateM.length; i++) { const o = gateM[i], open = V.open && V.open.has(o.key); o.g.position.y += ((open ? o.y0 - 1.25 : o.y0) - o.g.position.y) * .2; o.g.visible = o.g.position.y > o.y0 - 1.15; }
      for (let i = 0; i < obstM.length; i++) obstM[i].g.visible = !V.cleared || !V.cleared.has(obstM[i].key);
      for (let i = 0; i < V.obst.length && i < bouldM.length; i++) { const b = V.obst[i], g = bouldM[i]; g.position.x += (b.x + .5 - g.position.x) * .3; g.position.z += (b.y + .5 - g.position.z) * .3; g.position.y = L.ground(g.position.x, g.position.z); }
      for (let i = 0; i < sparkS.length; i++) { const sp = sparkS[i], h = V.sparkles[i]; sp.visible = !!h && !bt; if (h) { sp.rotation.y = CAM.orb; sp.position.set(h.x + .5, L.at(h.x + .5, h.y + .5) + .28, h.y + .5); sp.material.opacity = .4 + .6 * (Math.sin(now / 230 + i * 2) + 1) / 2; sp.scale.setScalar(.7 + .5 * (Math.sin(now / 300 + i) + 1) / 2); } }
      // 跟着走的怪兽
      const showF = (V.showF || (V.surf && !!V.lead)) && !arena.hidden('pal');
      fol.root.visible = showF; doze(fol.root, bt && !showF);
      if (showF) {
        folSet(V.lead);
        let fx = V.fx + .5, fz = V.fy + .5, fy;
        if (V.surf) { fx = px + so * .05; fz = pz + co * .05; fy = wl - (fol.R ? fol.tall * .45 : .22); }
        else fy = hopY(jumpF, V.fhop, fx, fz, L.at(fx, fz));
        const fB = bt ? arena.back('pal', fx, fz) : null; if (fB) { fx = fB.x; fz = fB.z; fy = L.at(fx, fz); }
        fol.root.position.set(fx, fy + V.fhop, fz);
        // 朝向：走的时候朝着走的方向；停下来过一会儿慢慢转向主角
        const mvx = fx - fol.lx, mvz = fz - fol.lz, moving = fB ? true : V.free && V.fmoving != null ? V.fmoving && !V.surf : mvx * mvx + mvz * mvz > 1e-7 && V.pmoving && !V.surf;
        fol.lx = fx; fol.lz = fz;
        let want = fol.yaw;
        if (fB) want = fB.yaw;
        else if (V.surf) want = lastYaw;
        else if (moving) { want = V.free && V.fyaw != null ? V.fyaw : Math.atan2(mvx, mvz); fol.still = 0; }
        else { fol.still += dt; if (fol.still > .3) { const dx = px - fx, dz = pz - fz; if (dx * dx + dz * dz > .2) want = Math.atan2(dx, dz); } }
        let dy = want - fol.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        fol.yaw += dy * (1 - Math.exp(-dt * 11));
        if (fol.R) {
          fol.R.root.rotation.y = fol.yaw;
          const mode = moving ? 'walk' : 'idle';
          if (fol.mode !== mode) { fol.mode = mode; M3.play(fol.R, mode, mode === 'walk' ? (V.bike ? 1.8 : 1.2) : 1); }
          M3.animate(fol.R, t);
        } else if (fol.icon.mesh) {
          fol.icon.root.rotation.y = CAM.orb;   // 纸片图标正对镜头；朝左还是朝右按画面上主角在它哪边
          const fdx = (px - fx) * co - (pz - fz) * so;
          if (!V.surf && Math.abs(fdx) > .05) fol.face = fdx > 0 ? 1 : -1;
          fol.icon.mesh.position.y = V.pmoving ? Math.abs(Math.sin(now / 90)) * .08 : Math.sin(now / 600) * .02;
          fol.icon.mesh.scale.x = fol.icon.base && fol.face && fol.face !== fol.icon.base ? -1 : 1;
        }
        if (!V.surf) blobAt(fx, fy, fz, fol.R ? fol.tall * .95 : .7, fol.R ? fol.tall * .62 : .4);
      }
      // 其他人物：位置平滑跟上（训练师走过来时不会一格一格跳）
      seenTick++;
      const kN = 1 - Math.exp(-dt * 14), cpx = camera.position.x, cpz = camera.position.z;
      // 正在和谁说话：主角站着不动、面前一格有人、按 A 的提示收起来了（对话框开着）——那个人说话时点头、比划
      const dvT = DIRV[V.pdir] || DIRV.down, talkX = Math.round(V.px) + dvT[0], talkY = Math.round(V.py) + dvT[1], talking = !V.pmoving && !V.hint;
      // 走到跟前的人换成细的模型：精美档谁走近都换；标准档、省电档同一时刻最多一个——正在说话的那个，不然是最近的（两个人差不多远的时候不来回换）
      if (ONE_FINE) {
        let bn = null, bd = 9, hd = 9; for (let i = 0; i < V.npcs.length; i++) { const q = V.npcs[i]; if (q.mon || q.bare) continue; const d = Math.hypot(q.x - V.px, q.y - V.py) - (q.x === talkX && q.y === talkY ? .6 : 0); if (q.n === fineN) hd = d; if (d < bd) { bd = d; bn = q.n; } }
        if (hd > 3.2 || bd < hd - .5) fineN = bd < 2.6 ? bn : null;
      }
      for (let i = 0; i < V.npcs.length; i++) {
        const q = V.npcs[i], s = sprites.get(q.n) || addPerson(q.n);   // 剧情里临时出现的人现加
        s.seen = seenTick;
        // 在原地打：正在打的训练师由战斗自己画；镜头背后的人不画；旁边的人转过来看，远一点的三帧动一次
        const foeB = bt && arena.isFoe(q.x, q.y); if (foeB && arena.hidden('foe')) { s.root.visible = false; doze(s.root, true); continue; }
        if (q.mon) monSet(s, q.mon); else if (q.bare) { if (s.key) { dropMesh(s); s.key = ''; } } else setLook(s, q.look); if (s.inst && s.inst.near) { const dP = Math.hypot(q.x - V.px, q.y - V.py); if (ONE_FINE ? q.n === fineN : dP < 2.6) s.inst.near(true); else if (ONE_FINE || dP > 3.2) s.inst.near(false); }   // （12-21：换回粗的从 4.5 格收紧到 3.2 格——刚说完话往前走，细的一直挂着，镇上三角形超预算、手机烫）走到跟前的人换成细的模型
        s.rx += (q.x - s.rx) * kN; s.ry += (q.y - s.ry) * kN;
        let sx = s.rx + .5, sz = s.ry + .5;
        if (bt && !foeB) {
          const ax = sx - camera.position.x, az = sz - camera.position.z, e = camera.matrixWorld.elements, off = ax * -e[8] + az * -e[10] < -1.2;
          s.nap = off || (bk > .95 && (i + seenTick) % 3 !== 0 && Math.hypot(ax, az) > 6); doze(s.root, s.nap); if (off) { s.root.visible = false; s.late = 0; s.lx = null; continue; }
        } else { s.nap = false; doze(s.root, false); }
        const dtN = dt + (s.late || 0); s.late = s.nap ? dtN : 0;
        const nB = foeB ? arena.back('foe', sx, sz) : null; if (nB) { sx = nB.x; sz = nB.z; }
        if (foeB) { U.uArP.value.z = sx; U.uArP.value.w = sz; }
        const watch = bk > .2 && !foeB && !q.mon && Math.hypot(sx - arena.c.cx, sz - arena.c.cz) < 11 ? Math.atan2(arena.c.cx - sx, arena.c.cz - sz) : null;
        const sy = L.at(sx, sz), walking = nB ? true : Math.abs(q.x - s.rx) + Math.abs(q.y - s.ry) > .05;
        if (s.nap) { /* 这一帧不动 */ }
        else if (q.mon && s.R) {   // 怪兽的家（homes.js）：走近了看着主角，高兴了播 happy（没有这个动作的就只跳）
          monStep(s, dt, t, q.home && !bt && Math.hypot(px - sx, pz - sz) < 6 ? Math.atan2(px - sx, pz - sz) : q.yaw != null ? q.yaw : DIRYAW[q.face] || 0, walking);
          if (s.joy !== q.joy) { s.joy = q.joy; if (q.joy) Mon3D.play(s.R, 'happy', 1); }
        } else if (q.mon) { if (s.mesh) { s.mesh.position.y = q.home ? 0 : Math.abs(Math.sin(now / 110)) * .12; s.mesh.scale.y = q.home ? 1 + Math.sin(now / 600) * .02 : 1; } }
        else if (q.bare) { /* 藏着的：只有头上的泡泡 */ }
        else if (s.inst && (nB || watch != null)) animate3(s, dtN, sx, sz, q.face, nB ? true : null, '', null, nB ? nB.yaw : watch, nB ? nB.v : undefined);
        else if (s.inst) animate3(s, dtN, sx, sz, q.face, null, talking && q.x === talkX && q.y === talkY ? 'talk' : '', null, q.yaw != null ? q.yaw : q.n && q.n.yaw != null ? q.n.yaw : null);
        else setFrame(s, scrDir(watch != null ? ['down', 'right', 'up', 'left'][((Math.round(watch / (Math.PI / 2)) % 4) + 4) % 4] : q.face), walking ? 1 + (Math.floor(now / 90) % 2) : 0);
        s.root.position.set(sx, sy + (q.lift || 0), sz);
        s.root.rotation.y = s.inst || s.R ? 0 : CAM.orb;   // 纸片（人、怪兽的图标）正对镜头；3D 小人不转，只转 TA 头上的牌子
        const mY = s.inst || s.R ? CAM.orb : 0;
        s.root.visible = true;
        if (bk > .5 && (arena.seg(sx, sz) < 2.7 || arena.blk(sx, sy + 1, sz))) { /* 站在场地里、挡着镜头的：人淡掉了，影子也不画 */ }
        else if (s.R) blobAt(sx, sy, sz, s.tall * .95, s.tall * .6); else if (!q.bare) blobAt(sx, sy, sz, .76, .44);
        // 离镜头远的牌子放大一点，不然看不清
        const bs = clamp(((cpx - sx) * so + (cpz - sz) * co) / 8, 1, 1.9);
        if (q.alert && !bt) { if (!s.alert) { s.alert = bubble(alertMat); s.root.add(s.alert); } s.alert.visible = true; s.alert.position.set(0, headTop(s) + .3 + .2 * bs, 0); s.alert.scale.setScalar(bs); s.alert.rotation.y = mY; }
        else if (s.alert) s.alert.visible = false;
        // 这个人有委托：头上一个金色的「?」，轻轻上下浮（「!」出来时先让开）
        if (q.quest && !q.alert && !bt) { if (!s.quest) { s.quest = bubble(questMat); s.root.add(s.quest); } s.quest.visible = true; s.quest.position.set(0, headTop(s) + .32 + .22 * bs + Math.sin(now / 260 + q.x) * .05, 0); s.quest.scale.setScalar(bs); s.quest.rotation.y = mY; }
        else if (s.quest) s.quest.visible = false;
        // 藏着的怪兽（homes.js）：头上一个白泡泡
        if (q.want && !bt) { if (!s.wantB) { s.wantB = bubble(wantMat(q.want)); s.root.add(s.wantB); } s.wantB.visible = true; s.wantB.position.set(0, .9 + .2 * bs + Math.sin(now / 260 + q.x) * .05, 0); s.wantB.scale.setScalar(bs * 1.15); s.wantB.rotation.y = mY; }
        else if (s.wantB) s.wantB.visible = false;
      }
      for (let i = 0; i < spriteList.length; i++) { const s = spriteList[i]; if (s.seen !== seenTick) { s.root.visible = false; if ((s.inst || s.R) && seenTick - (s.seen || 0) > 600) { dropMesh(s); s.key = ''; } } }   // 很久没露面的（剧情里走掉的、被藏起来的）：把 3D 小人收掉，回来再建
      // 地上的道具
      for (let i = 0; i < pickS.length; i++) {
        const ps = pickS[i], on = V.picks.includes(ps.p) && !(bk > .5 && inRing(ps.p.x + .5, ps.p.y + .5));
        ps.o.visible = on;
        if (on) { const gy = L.at(ps.p.x + .5, ps.p.y + .55); ps.o.position.y = gy + .03 + Math.sin(now / 320 + ps.p.x) * .04; ps.o.rotation.y = CAM.orb; blobAt(ps.p.x + .5, gy, ps.p.y + .55, .44, .26); }
      }
      // A 键提示
      hintS.visible = !!V.hint && !bt;
      if (V.hint && !bt) {
        const hx = V.hint.x + .5, hz = V.hint.y + .5, hc = tIn(V.hint.x, V.hint.y) || ' ';
        let top = 'kW'.includes(hc) ? 1.5 : 'QdY'.includes(hc) ? .95 : hc === 'o' || hc === '%' ? .7 : 1.25;   // 提示的是一个人：放在 TA 头顶上面
        for (let i = 0; i < V.npcs.length; i++) if (V.npcs[i].x === V.hint.x && V.npcs[i].y === V.hint.y) { const hs = sprites.get(V.npcs[i].n); if (hs) top = headTop(hs); break; }
        hintS.position.set(hx, L.at(hx, hz) + top + .42 + Math.sin(now / 220) * .06, hz);
        hintS.rotation.y = CAM.orb;
      }
      if (gfx) gfx.group.visible = !bt;   // 打起来时不指路
      if (gfx && !bt) gfx.draw(V, now, px, pz, CAM.orb, n => { const s = sprites.get(n); return s ? headTop(s) : 1.3; });
      blobs.count = nBlob; blobs.instanceMatrix.needsUpdate = true;

      // 镜头：稍微慢半拍跟上，往主角面朝的方向多看一点；屋子小就往屋子中间收，不把半个画面留给墙外面
      const hy = V.free && V.pyaw != null ? V.pyaw : DIRYAW[V.pdir] || 0, hx = Math.sin(hy), hz = Math.cos(hy), kl = 1 - Math.exp(-dt * 2.2);
      const lkR = (hx * co - hz * so) * .6, lkF = -(hx * so + hz * co) * .75;
      look.x += (co * lkR - so * lkF - look.x) * kl; look.y += (-so * lkR - co * lkF - look.y) * kl;
      let gx = px + look.x, gz = pz + look.y;
      if (LIM) {
        const ex = Math.abs(co) * CAM.hw + Math.abs(so) * CAM.hd, ez = Math.abs(so) * CAM.hw + Math.abs(co) * CAM.hd;   // 画面里看得到多宽、多深（大概）
        const side = VW > VH ? .34 : .5;   // 主角最多偏离画面中间多少：横屏左下角是摇杆、右下角是按钮，少偏一点
        const fit = (g, p, a, b, e, mx) => { const c = (a + b) / 2, lo = a + e * .78, hi = b - e * .78, w = lo > hi ? c : clamp(g, lo, hi); return clamp(w, p - mx, p + mx); };
        gx = fit(gx, px, LIM[0], LIM[2], ex, Math.abs(co) * CAM.hw * side + Math.abs(so) * 1.5); gz = fit(gz, pz, LIM[1], LIM[3], ez, Math.abs(so) * CAM.hw * side + Math.abs(co) * 1.5);
        // 斜着看时 x、y 两边各收一点，加起来主角就被挤到画面最下面了：再按画面的左右、前后夹一次
        const ox = gx - px, oz = gz - pz, r = clamp(ox * co - oz * so, -CAM.hw * side, CAM.hw * side), f = clamp(-(ox * so + oz * co), -1.5, 1.5);
        gx = px + co * r - so * f; gz = pz - so * r - co * f;
      }
      // 对话框开着：主角往画面上面让（横屏的对话框占了下面三分之一，不然两个人只露半截）
      const dlgEl = document.getElementById('w-dlg');
      if (dlgEl && !dlgEl.hidden) { const f = -((gx - px) * so + (gz - pz) * co), up = Math.min(f, VW > VH ? -1.25 : -.35) - f; gx -= so * up; gz -= co * up; }
      if (snapCam) { camT.set(gx, py, gz); look.set(0, 0); }
      else { const kc = 1 - Math.exp(-dt * 6.5); camT.x += (gx - camT.x) * kc; camT.z += (gz - camT.z) * kc; camT.y += (py - camT.y) * (1 - Math.exp(-dt * 4)); }
      const fy0 = camT.y + .55;
      const base = CAM.tilt ? clamp(CAM.dl + CAM.tilt, Math.min(CAM.dl, PMIN + CAM.phi), Math.max(CAM.dl, PMAX + CAM.phi)) : CAM.dl;
      // 背对着镜头和人说话：镜头绕到主角右后方一点，两个人的脸和背影都看得到（只在对话框开着时）
      let yawT = 0, need = base;
      if (talking && !V.pmoving && -(hx * so + hz * co) > .64) for (let i = 0; i < V.npcs.length; i++) { const q = V.npcs[i]; if (Math.hypot(q.x - V.px - hx, q.y - V.py - hz) < .75) { yawT = .46; need = Math.max(need, .62); break; } }
      CAM.yaw = snapCam ? 0 : CAM.yaw + (yawT - CAM.yaw) * (1 - Math.exp(-dt * (yawT ? 4.5 : 8))); if (Math.abs(CAM.yaw) < .002 && !yawT) CAM.yaw = 0;
      CAM.cur = snapCam || !CAM.cur ? need : CAM.cur + (need - CAM.cur) * (1 - Math.exp(-dt * (need > CAM.cur ? 5 : 2.5)));
      const ya = CAM.orb + CAM.yaw, ch = Math.cos(CAM.cur) * CAM.D, cx = camT.x + Math.sin(ya) * ch, cz = camT.z + Math.cos(ya) * ch, cy = fy0 + Math.sin(CAM.cur) * CAM.D;
      camera.position.set(cx, cy, cz);
      camera.rotation.set(-(Math.atan2(cy - fy0, ch) - CAM.phi), ya, 0);
      // 在原地打：上面那个是「平常的镜头」，这里换成战斗的（刚开始时从平常的飞过去，收摊时飞回来）。下面凡是「围着主角、顺着镜头」的都改成围着场地、顺着现在这个镜头：
      //   (vx, vy, vz) 围着哪一点，(vso, vco) 从那一点指向镜头，vya 镜头朝哪
      let vx = px, vy = py, vz = pz, vso = Math.sin(ya), vco = Math.cos(ya), lx = camT.x, lz = camT.z;
      if (bt) {
        arena.aim(dt);
        const a = arena.c; vx = lerp(px, a.cx, bk); vy = lerp(py, a.cy, bk); vz = lerp(pz, a.cz, bk); lx = lerp(lx, a.cx, bk); lz = lerp(lz, a.cz, bk);
        // 墙矮哪一边看的是「从场地正中往镜头」的方向（不是镜头朝哪）：镜头贴着一只怪兽看过去时两个差得远
        const dx = camera.position.x - a.cx, dz = camera.position.z - a.cz, l = Math.hypot(dx, dz) || 1, e = sstep(.1, .7, bk); vso = lerp(vso, dx / l, e); vco = lerp(vco, dz / l, e); const l2 = Math.hypot(vso, vco) || 1; vso /= l2; vco /= l2;
      }
      U.uBc.value.set(vco, vso); U.uHero.value.set(vx, vy, vz);
      if (DARK) { const a = lerp(V.flash ? 8.5 : 3.6, 9, bk), b = lerp(V.flash ? 15 : 7.4, 18, bk), f = U.uFogP.value, kf = snapCam ? 1 : 1 - Math.exp(-dt * (bt ? 8 : 3)); f.x += (a - f.x) * kf; f.y += (b - f.y) * kf; }
      stepLamps(dt, t, vx, vy, vz, !!V.flash, snapCam); stepLives(t, lx, lz);
      if (bt || STG.lit) stageStep(bk);   // 打起来时才有的布景和灯光
      // 主角在画面上的位置（给「圆窗」用）：圆心在主角腰上
      camera.updateMatrixWorld();
      _v.set(px, py + .62 + V.hop, pz).applyMatrix4(camera.matrixWorldInverse);
      const pd = -_v.z;
      _v.applyMatrix4(camera.projectionMatrix);
      U.uHole.value.set((_v.x * .5 + .5) * bufW, (_v.y * .5 + .5) * bufH, CAM.frac * .72 * bufH, pd - .6); U.uHoleY.value = py + .42;
      liftFor(V, px, py, pz);
      if (bt) { if (bk > .25) U.uHole.value.w = -1; else U.uHole.value.z *= 1 - bk * 4 + .001; }   // 打起来：主角身上那扇「圆窗」收掉
      // 影子：范围跟着镜头走，按 4 格对齐，挪了、转了（墙矮下去了）才重画
      if (Q.shadow) {
        // （打起来的时候范围固定在场地上，镜头绕着转也不重画）
        const ab = bk > .35 ? arena.c : null, sx = ab ? Math.round(ab.cx) : Math.round((camT.x - so * 2) / 4) * 4, sz = ab ? Math.round(ab.cz) : Math.round((camT.z - co * 2) / 4) * 4, key = sx + ',' + sz + ',' + gateM.map(g => (g.g.visible ? 1 : 0)).join('') + obstM.map(g => (g.g.visible ? 1 : 0)).join('') + ',' + bouldM.map(g => Math.round(g.position.x * 4) + '.' + Math.round(g.position.z * 4)).join('');
        if (key !== snapKey) { snapKey = key; sun.target.position.set(sx, 0, sz); sun.position.set(sx + KEY_DIR.x * 24, KEY_DIR.y * 24, sz + KEY_DIR.z * 24); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
      }
      if (post) {
        const gw = MOOD[8] || 0, g = post.comp.uniforms.uGlow.value, tH = Math.tan(camera.fov * Math.PI / 360);
        _v.copy(KEY_DIR).transformDirection(camera.matrixWorldInverse);   // 光从哪边来（主灯的方向）：到了镜头背后就没有
        g.set(_v.x >= 0 ? .92 : .08, 1.06, gw * sstep(.02, .42, Math.abs(_v.x)) * (bt ? 1 - .8 * U.uArM.value.w : 1));
        const q = post.quad, cu = post.comp.uniforms;
        if (AR) { arena.fx(cu); cu.uBloom.value = (Q.bloom ? .32 : 0) * (bt ? cu.bloomK : 1); }
        renderer.setRenderTarget(rt);
        if (bt) arena.keep(() => renderer.render(scene, camera)); else renderer.render(scene, camera);
        if (bt) arena.paintB(rt);   // 战斗：画到同一个缓冲、同一份深度上
        if (post.a) {
          q.material = post.bright; renderer.setRenderTarget(post.a); renderer.render(post.scene, post.cam);
          q.material = post.blur; post.blur.uniforms.tDiffuse.value = post.a.texture; post.blur.uniforms.uDir.value.set(bloomPx[0], 0); renderer.setRenderTarget(post.b); renderer.render(post.scene, post.cam);
          post.blur.uniforms.tDiffuse.value = post.b.texture; post.blur.uniforms.uDir.value.set(0, bloomPx[1]); renderer.setRenderTarget(post.a); renderer.render(post.scene, post.cam);
          post.comp.uniforms.tBloom.value = post.a.texture;
        }
        q.material = post.comp; renderer.setRenderTarget(null);
        renderer.render(post.scene, post.cam);
      } else { if (AR) arena.fx(null); renderer.render(scene, camera); if (bt) { arena.paintB(null); arena.flat(); } }
      if (bt) arena.count(renderer.info.render.calls, renderer.info.render.triangles, performance.now() - tF);
    }

    function destroy() {
      // 拆到一半出了错（画面已经丢了的时候可能）也要把画布拿掉：旧画布留在页面上会盖住后面新建的那张
      try {
        arena.destroy();
        clear();
        scene.remove(world);
        folDrop(); dropMesh(fol.icon); dropMesh(player);
        Object.values(atlasCache).forEach(t => t.dispose());
        Object.values(spriteMats).forEach(x => x.dispose());
        keep.forEach(x => x.dispose && x.dispose());
        if (rt) { rt.dispose(); if (post.dtex) post.dtex.dispose(); if (post.a) { post.a.dispose(); post.b.dispose(); } post.bright.dispose(); post.blur.dispose(); post.comp.dispose(); post.quad.geometry.dispose(); }
        renderer.dispose();
      } finally {
        try { renderer.forceContextLoss(); } catch (e) { /* 忽略 */ }
        canvas.remove();
      }
    }
    // 贴图和画面缓冲大约占多少显存（MB，按尺寸估的：影子图、树叶 / 地面细节 / 云 / 噪声贴图、这张地图的遮罩和房子贴画、人物的图、抗锯齿的画面缓冲）
    function texMB() {
      const px = (im, mip) => (im ? im.width * im.height * 4 * (mip ? 4 / 3 : 1) : 0);
      let b = Q.shadow ? Q.shadow * Q.shadow * 4 : 0;
      [noiseTex].forEach(t => { b += px(t.image, true); });
      own.forEach(o => { if (o.isTexture) b += px(o.image, o.generateMipmaps); });
      Object.values(atlasCache).forEach(t => { b += px(t.image, true); });
      if (rt) { const n = rt.width * rt.height; b += n * 8 * Math.max(1, rt.samples || 1) + n * 8; if (post.a) b += post.a.width * post.a.height * 8; }
      return Math.round(b / 1048576);
    }
    // 测试和 tools/look 用：主角的头和胸口有多少露在外面（0…1）。把上一帧深度图里那一小块读回来，比主角近一大截的像素就是被别的东西挡住了
    // （开了圆窗、淡出去的地方读到的是后面的东西，不算挡）。没有后期（省电档）、深度图读不了的时候返回 null
    let seenRT = null, seenMat = null;
    function seen() {
      if (!post || !post.line) return null;
      try {
        if (!seenRT) {
          seenRT = new T3.WebGLRenderTarget(12, 12, { depthBuffer: false });
          seenMat = new T3.ShaderMaterial({
            uniforms: { tDepth: { value: post.dtex }, uBox: { value: new T3.Vector4() }, uNF: { value: new T3.Vector2() } }, depthTest: false, depthWrite: false,
            vertexShader: 'uniform vec4 uBox; varying vec2 vUv; void main(){ vUv = uBox.xy + uv * uBox.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }',
            fragmentShader: 'uniform sampler2D tDepth; uniform vec2 uNF; varying vec2 vUv; void main(){ float d = texture2D(tDepth, vUv).x; float z = uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); gl_FragColor = vec4(vec3(clamp(z / 48.0, 0.0, 1.0)), 1.0); }',
          });
          keep.push(seenRT, seenMat);
        }
        const h = U.uHole.value, unit = CAM.frac * bufH / PERSON, pd = h.w + .55;   // unit：主角那么远的地方，一格在画面上是多少像素
        seenMat.uniforms.uBox.value.set((h.x - .18 * unit) / bufW, (h.y + .15 * unit) / bufH, .36 * unit / bufW, .4 * unit / bufH);
        seenMat.uniforms.uNF.value.set(camera.near, camera.far);
        post.quad.material = seenMat; renderer.setRenderTarget(seenRT); renderer.render(post.scene, post.cam);
        const px = new Uint8Array(12 * 12 * 4); renderer.readRenderTargetPixels(seenRT, 0, 0, 12, 12, px);
        post.quad.material = post.comp; renderer.setRenderTarget(null);
        let ok = 0;
        for (let i = 0; i < 144; i++) if (px[i * 4] / 255 * 48 >= pd - .8) ok++;
        return ok / 144;
      } catch (e) { post.quad.material = post.comp; renderer.setRenderTarget(null); return null; }
    }

    // 一格在画面上哪儿（页面像素，h 是离地多高）：新教学「去用一下」把小喇叭挂在说话的人嘴边（teach/errand.js）；画面外 → null
    const _sp = new T3.Vector3();
    function screenAt(x, y, h) {
      if (!m) return null;
      _sp.set(x + .5, LAND.at(x + .5, y + .5) + (h || 0), y + .5).project(camera);
      if (_sp.z > 1 || _sp.z < -1) return null;
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (_sp.x + 1) / 2 * r.width, y: r.top + (1 - _sp.y) / 2 * r.height };
    }
    // 头顶在画面上哪儿（页面像素），照它真正画在的地方和真身高（伙伴会往旁边让开大半格，不在 V.fx 那儿）：n = 地图上站着的，不写 = 跟着走的那只
    // → { x, y, mid 身子中间, box }；没在画 / 在镜头后面 → null。说话的气泡（mon-talk.js）和「点伙伴」用
    const _hp = new T3.Vector3();
    function headPt(n) {
      const s = n ? sprites.get(n) : null, o = n ? s && s.root : fol.root; if (!o || !o.visible || !canvas) return null;
      const h = n ? headTop(s) : fol.R ? fol.tall : .8, r = canvas.getBoundingClientRect();
      const at = y => { _hp.set(o.position.x, o.position.y + y, o.position.z).project(camera); return _hp.z > 1 || _hp.z < -1 ? null : { x: r.left + (_hp.x + 1) / 2 * r.width, y: r.top + (1 - _hp.y) / 2 * r.height }; };
      const a = at(h), b = at(h / 2), c = at(0); if (!a || !b || !c) return null;
      const w = Math.max(8, (c.y - a.y) * .45); return { x: a.x, y: a.y, mid: b, box: [a.x - w, a.y, a.x + w, c.y] };
    }
    return {
      kind: '3d', look: 'new', canvas, load, resize, draw, rest, destroy, glState, glCheck, info: () => renderer.info, orbit, quarter, camState, heading: () => CAM.orb, screenAt, headPt,
      // 在原地打：o = { x, y, dir, foe, kind, hab }（或 { same: true }：画面丢了重建以后接着打）→ H（给战斗用的那一份，见 tools/battle/BATTLE.md §3.1）；没有能打的地方 → null
      battle(o) {
        if (!AR || gl.lost || !m || !lastV && !(o && o.same)) return null;
        const H = arena.begin(o); if (H || !o || o.same || o.x == null) return H;
        for (const q of nearBy(o)) { const N = arena.begin(Object.assign({}, o, q)); if (N) { const p = N.toLocal(o.x, o.y); if (N.at.me) { N.at.me.x = p.x; N.at.me.z = p.z; } return N; } }   // 主角还是从自己站的地方走过去
        return null;
      },
      lendBattle: () => (AR && !gl.lost && m ? arena.lend() : null),   // 第一次开打之前的预热用
      arenaCam: () => camera, arenaU: () => U, hiddenHero: () => !player.root.visible,   // 测试用
      spotAt: o => { if (!AR || !m) return null; const r = arena.probe(o); if (r && r.spot) return r; for (const q of nearBy(o)) { const n = arena.probe(Object.assign({}, o, q)); if (n && n.spot) return n; } return r; },   // 只问「在这里遇上了会在哪打」，不开打（tools/battle/spots-in.js）
      marks: () => spriteList.filter(s => s.quest && s.quest.visible && s.root.visible).length,
      stats: () => { const by = {}; world.traverse(o => { const g = o.geometry; if (!g || !o.visible) return; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1), k = (o.material.userData.o || {}).key || o.material.type, r = by[k] || (by[k] = [0, 0, k]); r[0] += Math.round(n); r[1]++; }); return Object.values(by).sort((a, b) => b[0] - a[0]); },
      // 测试和 tools/look 用：这张图建成了什么样、人和牌子在哪、灯、镜头、门沉没沉下去
      probe: () => ({
        arena: arena.c ? (a => ({ map: m && m.id, x: +a.cx.toFixed(2), y: +a.cy.toFixed(2), z: +a.cz.toFixed(2), yaw: +a.yaw.toFixed(3), s: a.s, k: +arena.k.toFixed(3), water: a.water, phase: a.phase, find: Math.round(a.find), score: +a.spot.score.toFixed(2), loose: a.spot.loose, surface: a.H.surface.name, info: a.info, why: a.spot.why, B: !!a.B }))(arena.c) : null,   // 在原地打的那一场
        texMB: texMB(), buildMs, line: !!(post && post.line), tier, look: INFO, at: (x, z) => LAND.at(x, z), ground: () => 0,
        player: player.root.position.toArray(), hop: player.inst ? player.inst.root.position.y : player.mesh ? player.mesh.position.y : 0,
        p3: { on: !!window.EchoPeople3D, player: !!player.inst, people: spriteList.filter(s => s.root.visible && s.inst).length, mons: spriteList.filter(s => s.root.visible && s.R).length, paper: spriteList.filter(s => s.root.visible && !s.inst && s.mesh && s.key.slice(0, 4) !== 'mon:').length, live: window.EchoPeople3D && EchoPeople3D.stats ? EchoPeople3D.stats().live : 0 },
        heads: spriteList.filter(s => s.root.visible).map(s => ({ top: headTop(s), alert: s.alert && s.alert.visible ? s.alert.position.y : null, quest: s.quest && s.quest.visible ? s.quest.position.y : null })), hintTop: hintS.visible ? hintS.position.y : null,
        follower: fol.root.visible ? fol.root.position.toArray() : null, model: !!fol.R, icon: !fol.R && !!fol.icon.mesh,
        people: spriteList.filter(s => s.root.visible).map(s => s.root.position.toArray()), picks: pickS.filter(p => p.o.visible).map(p => p.o.position.toArray()), hint: hintS.visible ? hintS.position.toArray() : null, guide: gfx ? gfx.probe() : null,
        cam: camera.position.toArray(), pitch: -camera.rotation.x, yaw: camera.rotation.y, fov: camera.fov, orb: CAM.orb, orbT: CAM.orbT, q: CAM.q, tilt: CAM.tilt, seen, hole: U.uHole.value.toArray(),
        alerts: spriteList.filter(s => s.alert && s.alert.visible && s.root.visible).length, gates: gateM.map(g => ({ key: g.key, y: g.g.position.y, on: g.g.visible })), obst: obstM.map(o => ({ key: o.key, on: o.g.visible })), boulders: bouldM.map(b => b.position.toArray()),
        light: { hero: U.uLc.value[0].toArray(), range: U.uLp.value[0].w, hemi: hemi.intensity, fog: U.uFogP.value.toArray(), on: slots.filter((s, i) => i && s.L).length },
      }),
    };
  }

  window.EchoWorldIn = { supports, create, TIERS };
})();
