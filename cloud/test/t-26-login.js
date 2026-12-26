import { eq, ok } from './lib.js';
import { signJws } from './pki.js';

export default async function (C) {
  const { A, P, base } = C;
  const receipt = id => signJws({ appTransactionId: id, bundleId: base.APPLE_BUNDLE_ID, receiptType: 'Production' }, P.good);
  const stop = appTx => A.api('POST', '/v1/iap/apple/notifications', { body: { signedPayload: signJws({
    notificationType: 'RESCIND_CONSENT', signedDate: Date.now(), appData: { signedAppTransactionInfo: appTx },
  }, P.good) } });
  const appTx = receipt('first26'), a = await C.signup(A, { age: 'teen', more: { appTx } });
  const b = await C.signup(A, { email: a.email, age: 'teen', more: { appTx: receipt('second26') } });
  eq((await A.api('GET', '/v1/me', { token: b.token })).json.appReceipt, true, '11 重启后仍能确认这次登录验过正式收据');
  await stop(appTx);
  eq(await Promise.all([a, b].map(async u => (await A.api('GET', '/v1/me', { token: u.token })).status)), [401, 401], '03 前一张收据撤回也停所有设备');
  eq((await C.signup(A, { age: 'teen', more: { appTx } })).status, 403, '12 撤回后换邮箱也不放行');
  const review = async () => A.api('POST', '/v1/auth/email/verify', { now: Date.now() + 5 * 3600000, body: { email: 'app-review@example.test', code: '246810', who: 'adult', appTx: receipt('review26') } });
  await review(); await stop(receipt('review26'));
  eq((await review()).status, 200, '17 演示账号不受撤回影响');
  const u = await C.signup(A);
  const me = (await A.api('GET', '/v1/me', { token: u.token, bare: true })).json;
  ok(me.updateRequired && !Object.values(me.features).some(Boolean) && !me.packs.length, '18 没带年龄时能力全关、提示更新');
  // 让占用语句没拿到行，稳定模拟同时验证时另一个请求先用了码。
  await A.api('POST', '/v1/auth/email/start', { body: { email: u.email, who: 'adult' } });
  const code = /\b(\d{6})\b/.exec(C.F.mails.findLast(m => m.to[0] === u.email).text)[1];
  await A.run('CREATE TRIGGER no_claim BEFORE DELETE ON email_codes BEGIN SELECT RAISE(IGNORE); END');
  const claim = () => A.api('POST', '/v1/auth/email/verify', { body: { email: u.email, code, who: 'adult' } });
  try { eq((await claim()).status, 401, '09 没占到码不发会话'); } finally { await A.run('DROP TRIGGER no_claim'); }
  eq((await Promise.all([claim(), claim(), claim(), claim()])).filter(r => r.status === 200).length, 1, '09 并发只成功一次');
  const X = await C.startWorker(C.script, { ...base, RESEND_API_KEY: '' }, C.rl);
  try {
    const email = C.uniq();
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await X.api('POST', '/v1/auth/email/start', { body: { email, who: 'adult' } })).status);
    eq([codes, (await X.one('SELECT count(*) n FROM email_codes')).n], [[503, 503, 503, 503], 0], '31 没配发信不存码、不占次数');
  } finally { await X.dispose(); }
}
