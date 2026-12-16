// 「路上捡到的东西」的图：node tools/finds/pics.js [每格多大，默认 144]
// 把 props3d.js 的 32 个小模型各拍一张（无头 Chromium，真显卡），按 finds.js 的 LIST 顺序排成 8 列 4 行，存成 assets/finds/pics.webp（透明底）。
// 卡片和「捡到的东西」那一页用它：地上是什么样，图就是什么样，每台手机都一样。改了模型或者加了东西再跑一遍
const fs = require('fs'), path = require('path'), L = require('../look/lib'), F = require('../../finds.js'), S = +process.argv[2] || 144;
(async () => {
  const { s, base } = await L.serve(), b = await L.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('[err]', e.message));
  await p.goto(base + '/tools/perf/blank.html'); await p.addScriptTag({ url: base + '/vendor/three.min.js' }); await p.addScriptTag({ url: base + '/props3d.js' });
  const url = await p.evaluate(([list, S]) => {
    const T = THREE, r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), K = 3, sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20), out = document.createElement('canvas'), g = out.getContext('2d');
    r.setSize(S * K, S * K, false); r.setClearColor(0, 0); out.width = S * 8; out.height = S * 4; g.imageSmoothingQuality = 'high';
    sc.add(new T.HemisphereLight(0xffffff, 0xb9a98c, 2.1)); const d = new T.DirectionalLight(0xfff1d6, 2.6); d.position.set(-2, 4, 3); sc.add(d);
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), YAW = { key: .2, book: .5, map: .3, letter: .3, umbrella: .4, leaf: .3, feather: .4 };
    list.forEach((id, i) => {
      const m = new T.Mesh(EchoProps3D.item(id, 1), mat); m.rotation.y = YAW[id] == null ? -.5 : YAW[id]; sc.add(m); m.updateMatrixWorld();
      // 从斜上方看；按画面上真的占多大来取景，四周留一点边
      const flat = m.geometry.boundingBox.max.y < .12, dir = new T.Vector3(0, flat ? 1.5 : .62, 1).normalize(); cam.position.copy(dir).multiplyScalar(8); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      const v = new T.Vector3(), P = m.geometry.attributes.position; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const h = Math.max(x1 - x0, y1 - y0) / 2 * 1.1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; cam.left = cx - h; cam.right = cx + h; cam.top = cy + h; cam.bottom = cy - h; cam.updateProjectionMatrix();
      r.render(sc, cam); g.drawImage(r.domElement, i % 8 * S, Math.floor(i / 8) * S, S, S); sc.remove(m);
    });
    return out.toDataURL('image/webp', .86);
  }, [F.LIST, S]);
  const f = path.join(L.ROOT, 'assets/finds/pics.webp'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f, fs.statSync(f).size + ' 字节');
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
