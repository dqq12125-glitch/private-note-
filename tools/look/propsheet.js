// 大地图道具总览：node tools/look/propsheet.js [名字,名字] [--q .5] [--items 1] [--out 文件] → tests/screenshots/look/props.jpg（每样一格，写着名字和三角形数；后面的灰柱子是主角那么高）
const fs = require('fs'), path = require('path'), L = require('./lib');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const only = A[0] && !A[0].startsWith('--') ? A[0] : '', { s, base } = await L.serve(), b = await L.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1200 } })).newPage();
  p.on('pageerror', e => console.log('[err]', e.message.slice(0, 400)));
  await p.goto(base + '/tools/perf/blank.html'); await p.addScriptTag({ url: base + '/vendor/three.min.js' }); await p.addScriptTag({ url: base + '/props3d.js' });
  const r = await p.evaluate(async ([only, q, items]) => {
    const T = THREE, E = EchoProps3D, ids = (items ? E.ITEMS : Object.keys(E.KINDS)).filter(k => !only || only.split(',').includes(k)), S = only ? 360 : 190, N = Math.min(ids.length, only ? 5 : 12), cv = document.createElement('canvas'); cv.width = S * N; cv.height = S * Math.ceil(ids.length / N); const g = cv.getContext('2d'); g.fillStyle = '#cfe3ea'; g.fillRect(0, 0, cv.width, cv.height);
    const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(S, S, false); const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .05, 100);
    const ramp = new Uint8Array(64 * 4); for (let i = 0; i < 64; i++) { const x = i / 63 * 2 - 1, f = (a, c) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); }, v = 255 * (f(-.06, .16) * .74 + f(.34, .8) * .26); ramp.set([v, v, v, 255], i * 4); } const rt = new T.DataTexture(ramp, 64, 1, T.RGBAFormat); rt.needsUpdate = true;
    const m = new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide, gradientMap: rt }), sun = new T.DirectionalLight(0xfff0cf, 4.2), he = new T.HemisphereLight(0xa8cbea, 0x8c9a62, 1.7); sun.position.set(-2, 3, 3.2); sc.add(sun, he);
    const man = new T.Mesh(new T.BoxGeometry(.06, 1.2, .06), new T.MeshToonMaterial({ color: 0x8a949c })); if (!items) sc.add(man); const out = {};
    ids.forEach((k, i) => { const geo = items ? E.item(k, q) : E.geo(k, q); const o = new T.Mesh(geo, m); sc.add(o); const bb = geo.boundingBox, c = new T.Vector3(); bb.getCenter(c); const rad = Math.max(.25, geo.boundingSphere.radius); man.position.set(bb.min.x - .12, .6, 0); const D = rad / Math.sin(15 * Math.PI / 180) * 1.02; cam.position.set(c.x + D * .42, c.y + D * .30, c.z + D * .86); cam.lookAt(c); R.render(sc, cam); g.drawImage(R.domElement, (i % N) * S, Math.floor(i / N) * S); g.fillStyle = '#123'; g.font = '13px sans-serif'; const n = geo.attributes.position.count / 3; g.fillText(k + ' ' + n, (i % N) * S + 5, Math.floor(i / N) * S + 15); out[k] = n; sc.remove(o); });
    return { out, img: cv.toDataURL('image/jpeg', .9).split(',')[1] };
  }, [only, +opt('q', .7), !!opt('items', '')]);
  const f = opt('out', path.join(L.ROOT, 'tests/screenshots/look/props.jpg')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.img, 'base64')); console.log(Object.keys(r.out).length, 'kinds', Object.values(r.out).reduce((a, c) => a + c, 0), 'tris →', f);
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
