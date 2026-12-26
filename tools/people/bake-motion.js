// 来源：Quaternius《Universal Animation Library [Standard]》Unreal-Godot/UAL1_Standard.glb
// CC0 1.0 Universal，见原库 License.txt。只导出重定向的曲线，不复制模型、贴图或原动画。
// node tools/people/bake-motion.js [本机的 UAL1_Standard.glb]
// 结果内嵌到 people3d.js，单独加载人物的页面也能同步用，手机端没有新请求。
const fs = require('node:fs'), path = require('node:path');
const input = process.argv[2] || 'D:/ai/anim-lib/ual1/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb';
const output = path.join(__dirname, '../../people3d.js');
const N = 32, C = 32, rad = Math.PI / 180;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const blend = (a, b, t) => a + (b - a) * t;

// 用左踝和前脚掌一起看落地、蹬离，右脚晚半圈。各段时长由运行时按腿长与速度重算。
// 原片给成人用，脊柱折得很深。保留每个通道的曲线，换成孩子的中位和摆幅（角度）。
const clips = [
  // 动作                  落地  离地   胯高差    前倾  拧肩  摆臂  张肘  屈肘
  ['Idle_Loop',          0,    0,    .009,    2,   2,    3,   12,  15],
  ['Walk_Loop',          0,    .58,  .056,    4,   8,   22,   12,  24],
  ['Jog_Fwd_Loop',       .04,  .185, .095,   12,  13,   40,   19,  90],
  ['Sprint_Loop',        .025, .225, .136,   18,  16,   49,   21,  94],
];

(async () => {
  const T = await import('three'), { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(fs.readFileSync(input)).buffer, '');
  const pos = name => scene.getObjectByName(name).getWorldPosition(new T.Vector3());
  const quat = name => scene.getObjectByName(name).getWorldQuaternion(new T.Quaternion());
  const rest = {};
  for (const n of ['pelvis', 'Head', 'foot_l', 'foot_r']) rest[n] = quat(n).invert();
  const rot = n => new T.Euler().setFromQuaternion(quat(n).multiply(rest[n]));
  const buf = Buffer.alloc(clips.length * (N + 1) * C * 2);
  let off = 0;
  for (const [id, [name, strike, lift, rise, tilt, twist, swing, spread, flex]] of clips.entries()) {
    const clip = animations.find(c => c.name === name);
    if (!clip) throw Error('找不到 ' + name);
    const mixer = new T.AnimationMixer(scene), run = id >= 2, idle = !id;
    mixer.clipAction(clip).play();
    function seek(t) { mixer.setTime(((t + 1) % 1) * clip.duration); scene.updateMatrixWorld(); }
    function arm(s) {
      const u = pos('lowerarm_' + s).sub(pos('upperarm_' + s)).normalize();
      const f = pos('hand_' + s).sub(pos('lowerarm_' + s)).normalize();
      const h = pos('middle_01_' + s).sub(pos('hand_' + s)).normalize();
      return { x: Math.atan2(-u.z, -u.y), z: Math.asin(u.x), bend: u.angleTo(f), wrist: h.angleTo(f) };
    }
    // 用关节世界位置消掉 UE 的骨轴、静止姿态、锁骨和三节脊柱的差异。x 朝左，z 朝前。
    const frames = Array.from({ length: N }, (_, i) => {
      seek(i / N + strike);
      const hip = pos('pelvis'), spine = pos('neck_01').sub(hip);
      const shoulders = pos('upperarm_l').sub(pos('upperarm_r')), knees = pos('calf_l').sub(pos('calf_r'));
      return { x: hip.x, y: hip.y, pitch: rot('pelvis').x, roll: rot('pelvis').z, reach: knees.z,
        lean: Math.atan2(spine.z, spine.y), turn: -Math.atan2(shoulders.z, shoulders.x),
        bank: Math.atan2(shoulders.y, shoulders.x), head: rot('Head'), arms: [arm('l'), arm('r')] };
    });
    const range = {};
    for (const key of ['x', 'y', 'roll', 'reach', 'lean', 'turn', 'bank']) {
      const vals = frames.map(f => f[key]);
      range[key] = [Math.min(...vals), Math.max(...vals)];
    }
    function wave(f, key) {
      const [a, b] = range[key];
      return (2 * f[key] - a - b) / Math.max(.006, b - a);
    }
    const angles = [0, 1].map(j => {
      const a = frames.map(f => f.arms[j].x);
      return [Math.min(...a), Math.max(...a)];
    });
    // 腾空段独立采样，记录踝相对两端连线的偏移，支撑段留给运行时。
    function ankle(s, t) {
      seek(lift + t * (1 + strike - lift) + (s === 'r' ? .5 : 0));
      const p = pos('foot_' + s);
      return [p.z, p.y, rot('foot_' + s).x];
    }
    const ends = ['l', 'r'].map(s => [ankle(s, 0), ankle(s, 1)]);
    for (let i = 0; i <= N; i++) {
      const t = i / N, f = frames[i % N], prev = frames[(i + N - 2) % N], row = new Array(C).fill(0);
      const h = new T.Euler(tilt * rad * .42 + (f.pitch - frames[0].pitch) * .3,
        idle ? -.045 : -wave(f, 'reach') * (run ? .16 : .09), wave(f, 'roll') * (idle ? .012 : run ? .068 : .042));
      const c = new T.Euler((tilt + wave(f, 'lean') * (run ? 2.5 : 1.3)) * rad,
        (idle ? -2 : twist * wave(f, 'turn')) * rad, (run ? .080 : .038) * wave(f, 'bank'));
      const head = new T.Euler((prev.head.x - .235) * .36 + tilt * rad * .075,
        prev.head.y * .48 + (idle ? 0 : .034 * wave(prev, 'turn')), prev.head.z * .35 + c.z * .2);
      const Q = e => new T.Quaternion().setFromEuler(e);
      const local = (parent, child) => new T.Euler().setFromQuaternion(Q(parent).invert().multiply(Q(child)));
      row[0] = (idle ? .024 : 0) + (idle ? .006 : run ? .019 : .032) * wave(f, 'x');
      row[1] = [-.014, -.064, -.078, -.083][id] + rise * .5 * wave(f, 'y');
      h.toArray(row, 2); local(h, c).toArray(row, 5); local(c, head).toArray(row, 8);
      for (let j = 0; j < 2; j++) {
        const a = f.arms[j], sign = j ? -1 : 1, [lo, hi] = angles[j], u = 11 + 6 * j;
        const drive = (2 * a.x - hi - lo) / (hi - lo);
        // 肘尖给背包让位，手往胸前收。用原片的肘夹角，不把前臂当成另一根钟摆。
        const ax = (swing * drive + [5, 4, 13, 15][id]) * rad;
        const az = (spread + (run ? 5 : 1) * drive) * rad + .22 * (sign * a.z - (run ? .52 : .28));
        const dir = new T.Vector3(sign * Math.sin(az), -Math.cos(ax) * Math.cos(az), -Math.sin(ax) * Math.cos(az)).applyQuaternion(Q(c).invert());
        row[u] = Math.atan2(-dir.z, -dir.y);
        row[u + 2] = Math.asin(dir.x);
        row[u + 3] = -(flex * rad + (a.bend - (run ? 87 : idle ? 31 : 36) * rad) * (run ? 1.15 : .75));
        row[u + 5] = -sign * (run ? .36 - .035 * drive : .06);
        row[29 + j] = run ? clamp(a.wrist * .28, .03, .20) : 0;
        if (idle) continue;
        const [start, end] = ends[j], shoe = ankle(j ? 'r' : 'l', t);
        for (let k = 0; k < 3; k++) {
          const x = shoe[k] - blend(start[k], end[k], t * t * (3 - 2 * t));
          row[23 + j * 3 + k] = x * (k === 2 ? .87 : run ? .84 : .69);
        }
      }
      // 原片左右脚回收的时刻不同，小腿缩短后会显得一瘸一拐。保留少量左右差异。
      for (let k = 23; k < 26; k++) {
        const d = (row[k + 3] - row[k]) * .44;
        row[k] += d; row[k + 3] -= d;
      }
      row[31] = (wave(prev, 'y') - wave(f, 'y')) * rise * .205;
      for (const x of row) {
        if (!Number.isFinite(x)) throw Error(name + ' 非法采样 ' + i);
        buf.writeInt16LE(Math.round(x * 10000), off); off += 2;
      }
    }
    mixer.stopAllAction();
  }
  const js = fs.readFileSync(output, 'utf8'), pat = /const GAIT64 = '[^']*';/;
  if (!pat.test(js)) throw Error('找不到 people3d.js 中的 GAIT64');
  fs.writeFileSync(output, js.replace(pat, "const GAIT64 = '" + buf.toString('base64') + "';"));
  console.log('已烘焙', clips.map(c => c[0]).join(' / '), buf.length, '字节，内嵌', buf.toString('base64').length, '字节');
})().catch(e => { console.error(e); process.exitCode = 1; });