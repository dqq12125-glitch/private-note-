// node tests/ios-release.test.js。只运行本地流程分支，签名、标签、任务和外测接口都用替身。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r/g, '');
const tf = read('.github/workflows/ios-testflight.yml'), testers = read('.github/workflows/ios-testers.yml');
const asc = read('ios/scripts/asc-beta.mjs');
let fails = 0;
function check(ok, what, extra) {
  console.log((ok ? '✓ ' : '✗ ') + what, ok ? '' : JSON.stringify(extra));
  if (!ok) fails++;
}

function shell(input) {
  const win = process.platform === 'win32';
  const bash = win ? 'C:/Program Files/Git/bin/bash.exe' : '/bin/bash';
  const env = { PATH: win ? 'C:/Program Files/Git/usr/bin' : '/bin:/usr/bin', LANG: 'C.UTF-8', SystemRoot: process.env.SystemRoot };
  const s = spawnSync(bash, ['--noprofile', '--norc'], { input, env, encoding: 'utf8', timeout: 8000 });
  if (s.error || s.stderr) throw s.error || Error(s.stderr);
  return { code: s.status, log: s.stdout.trim().replace(/\r/g, '') };
}
function chain(status, next = 0) {
  const src = read('tools/ios/tf-chain.sh').split('id=""\n')[1];
  return shell('TAG=testflight-qa; PRE=x; R=mock; HERE=mock\n' +
    'gh(){ case "$*" in *list*) echo 9;; *status*) echo completed;; *conclusion*) echo ' + status + ';; *--log*) echo "ECHO_VERSION_CODE: 101"; echo "TestFlight: build 100 is processing in App Store Connect";; esac; }\n' +
    'sleep(){ :; }\nbash(){ echo next=$2; return ' + next + '; }\n' + src);
}
function poll(state, failed = '') {
  const src = read('tools/ios/tf-await.sh').replace(/^cd .*$/m, '');
  return shell('set -- 100 qa\nseq(){ echo 1; }\nsleep(){ :; }\ngit(){ if [ "$1" = tag ]; then echo tag=$2; fi; [ "$1" != "' + failed + '" ]; }\n' +
    'gh(){ case "$*" in *list*wait*) echo 8;; *list*) echo 7;; *watch*) [ "$3" != "' + failed + '" ];; *conclusion*) if [ "$3" = "' + failed + '" ] || [ "' + failed + '" = bad-result ] || [ "' + failed + ':$3" = bad-status:7 ]; then echo failure; else echo success; fi;; *--log*) printf "job\\tRun\\tdate   - 101 date VALID\\njob\\tRun\\tdate   - 100 date ' + state + '\\n";; esac; }\n' + src);
}
function workflow(tag) {
  const body = testers.slice(testers.indexOf('case "$GITHUB_REF_NAME"'));
  return shell('set -e\nGITHUB_REF_NAME=' + tag + '\nnode(){ echo "$2:$ASC_BUILD"; }\n' + body);
}
function sign(signIn, age, ok, allow = '', failExport = false) {
  const body = tf.slice(tf.indexOf('siwa=0; age=0'), tf.indexOf('echo "AGE_RANGE_BUILT='));
  return shell('set -e\nWANT_APPLE_SIGNIN=' + signIn + '; WANT_AGE_RANGE=' + age + '; ECHO_ALLOW_SIGNING_DOWNGRADE=' + allow + '\n' +
    'archive(){ cfg=$1,$2; echo attempt=$cfg; [ "$cfg" = "' + ok + '" ] || [ "' + failExport + '" = true ]; }\n' +
    'export_to(){ [ "$cfg" = "' + ok + '" ]; }\n' + body + '\necho config=$siwa,$age');
}

// 只取原脚本的查询、选包、加组、送审和等待逻辑。每轮五分钟用假时钟推进。
async function beta(action, mode, build = '100') {
  let now = 0, code, sent = false, members = ['old'];
  const calls = [], logs = [], patches = [];
  function state(id) {
    if (id === '101' || mode === 'notify-fail') return 'BETA_APPROVED';
    if (mode === 'timeout') return 'IN_BETA_REVIEW';
    if (mode === 'unknown') return 'UNKNOWN';
    if (mode === 'reject' && sent) return 'BETA_REJECTED';
    if (mode === 'stuck') return 'READY_FOR_BETA_SUBMISSION';
    return sent ? 'IN_BETA_TESTING' : 'READY_FOR_BETA_SUBMISSION';
  }
  const group = { id: 'g', attributes: { name: 'Friends', publicLinkEnabled: true } };
  async function get(url) {
    if (url.startsWith('/v1/builds?')) {
      const ids = mode !== 'older' ? ['101', '100'] : url.includes('filter[version]=100') ? ['100'] : ['101'];
      return { data: ids.map(id => ({ id, attributes: { version: id, processingState: id === '100' && mode === 'invalid' ? 'INVALID' : 'VALID', expired: false } })) };
    }
    if (url.includes('/buildBetaDetail')) return { data: { attributes: { externalBuildState: state(url.split('/')[3]) } } };
    if (url.includes('/betaGroups?')) return { data: [group] };
    if (url.includes('/betaTesters?')) return { data: [] };
    if (url.includes('/betaAppLocalizations?')) return { data: [{ attributes: { locale: 'en-US', description: 'QA', feedbackEmail: 'QA' } }] };
    if (url.includes('/betaAppReviewDetail')) return { data: { id: 'r', attributes: { contactFirstName: 'QA', contactLastName: 'QA', contactPhone: 'QA', contactEmail: 'QA', notes: mode === 'notes' ? '' : 'QA', demoAccountRequired: true } } };
    if (url.includes('/betaBuildLocalizations?')) return { data: [{ attributes: { locale: 'en-US', whatsNew: 'QA' } }] };
    if (url.includes('/builds?')) return { data: members.map(id => ({ id, attributes: { version: id } })) };
    if (url === '/v1/betaGroups/g') return { data: group };
    throw Error('未模拟的查询 ' + url);
  }
  async function api(method, url, { data }) {
    if (url.includes('/betaAppReviewDetails/')) { patches.push(data.attributes); return; }
    if (url.includes('/relationships/builds')) {
      calls.push(method + ' ' + data.map(x => x.id));
      if (method === 'POST' && mode === 'add-fail') throw Error('mock 503');
      if (method === 'POST' && mode !== 'missing') members.push(data[0].id);
      if (method === 'DELETE') members = members.filter(id => !data.some(x => x.id === id));
    } else if (url.includes('/betaAppReviewSubmissions')) {
      calls.push('submit ' + data.relationships.build.data.id);
      if (mode === 'submit-fail') throw Error('mock 503');
      sent = true;
    } else if (url.includes('/buildBetaNotifications')) {
      calls.push('notify ' + data.relationships.build.data.id);
      if (mode === 'notify-fail') throw Error('mock 503');
    }
    else throw Error('未模拟的写入 ' + url);
  }
  const context = {
    Date: class extends Date { static now() { return now; } }, setTimeout(f, ms) { now += ms; f(); },
    process: { env: { ASC_BUILD: build }, argv: ['node', 'mock', action], exit(c) { code = c; } },
    console: { log: s => logs.push(String(s)) }, GROUP: 'Friends', appOf: async () => ({ id: 'app', attributes: {} }), get, api, has: Boolean,
  };
  vm.runInNewContext(asc.slice(asc.indexOf('const WHAT ='), asc.indexOf('const KID =')), context);
  await vm.runInNewContext(asc.slice(asc.indexOf('async function buildsOf'), asc.indexOf('// 在老板电脑上')), context, { timeout: 2000 });
  return { code, calls, members, patches, last: logs.slice(-2) };
}

(async () => {
  let s = chain('failure');
  check(s.code !== 0 && !s.log.includes('next='), '08 上传失败不再往下走', s);
  s = chain('success');
  check(s.code === 0 && s.log.includes('next=100'), '08 只用实际上传完成的包号', s);
  s = poll('INVALID');
  check(s.code !== 0 && !s.log.includes('tag=asc-wait-'), '08 目标无效时不能拿别的有效包顶上', s);
  s = poll('VALID');
  const tag = (s.log.match(/tag=(asc-wait-\S+)/) || [])[1];
  check(s.code === 0 && tag && workflow(tag).log === 'wait:100', '08 等待任务从标签传递指定包号', s);
  check(workflow('asc-link-build-100-qa').log === 'link:100' && workflow('asc-wait-build-x-qa').code !== 0, '08 明确给号的标签不能漏传，写错也不自动选最新包');
  let b = await beta('wait', 'ok');
  check(b.code === 0 && b.calls.includes('submit 100') && !b.calls.some(x => x.includes('101')) && b.members.join() === '100', '08 另一包已通过，仍只操作目标包', b);
  b = await beta('link', 'older');
  check(b.code === 0 && b.calls.includes('submit 100') && !b.calls.some(x => x.includes('101')), '08 目标排出最近六个包后仍按指定号单独查', b);
  b = await beta('link', 'invalid');
  check(b.code !== 0 && !b.calls.length, '08 目标不可用时停止', b);
  for (const mode of ['add-fail', 'missing']) {
    b = await beta('link', mode);
    check(b.code !== 0 && b.members.join() === 'old' && b.calls.join() === 'POST 100', '09 加包失败或读回仍缺包，保留旧包并停止 ' + mode, b);
  }
  b = await beta('link', 'ok');
  check(b.code === 0 && b.members.join() === '100' && b.calls.join() === 'POST 100,DELETE old,submit 100', '09 确认加包才移出旧包、送审', b);
  for (const [age, ok, exp] of [[1, '1,0', false], [1, '0,0', true], [0, '0,0', false]]) {
    s = sign(true, age, ok, '', exp);
    check(s.code !== 0 && s.log.includes('::error::') && (s.log.match(/attempt=/g) || []).length === 1, '10 默认保留所选能力，归档或导出失败即停 ' + [age, ok, exp], s);
  }
  s = sign(false, 1, '0,0');
  check(s.code !== 0 && s.log.includes('::error::') && !s.log.includes('attempt='), '10 单选年龄范围不能静默忽略', s);
  for (const cfg of ['1,1', '1,0', '0,0']) {
    s = sign(true, 1, cfg, '1');
    check(s.code === 0 && s.log.includes('config=' + cfg), '10 明确允许后按顺序降级 ' + cfg, s);
  }
  check(tf.includes('vars.ECHO_ALLOW_SIGNING_DOWNGRADE'), '10 降级只认显式仓库变量');
  for (const mode of ['submit-fail', 'reject', 'stuck', 'timeout', 'notify-fail', 'unknown']) {
    b = await beta(mode === 'submit-fail' || mode === 'unknown' ? 'link' : 'wait', mode);
    check(b.code === 1 && !b.last.some(x => x.startsWith('✓')), '22 失败、拒绝或未完成时退出非零 ' + mode, b);
  }
  for (const failed of ['tag', 'push', '7', '8', 'bad-status', 'bad-result']) {
    s = poll('VALID', failed);
    check(s.code !== 0 && (['8', 'bad-result'].includes(failed) || !s.log.includes('tag=asc-wait-')), '22 建标签、推送、监看或最终结论失败必须停下 ' + failed, s);
  }
  check(chain('success', 1).code !== 0, '22 外层也传递送测失败');
  b = await beta('link', 'ok');
  check(!b.patches.length, '23 已填写的审核备注和演示账号要求不变', b);
  b = await beta('link', 'notes');
  const notes = b.patches[0] && b.patches[0].notes;
  check(b.code === 0 && notes && Object.keys(b.patches[0]).join() === 'notes' &&
    /Google/.test(notes) && /under 13/i.test(notes) && /email.*code/i.test(notes) && /Apple/.test(notes), '23 只补空备注，写清 Google、年龄限制、邮箱验证码和 Apple 登录', b);
  check(/email.*code/i.test(asc.match(/const WHAT = .*/)[0]), '23 外测操作说明也能走邮箱登录');
  const group = tf.match(/^  group: (.*)$/m)[1];
  check(group.includes("inputs.edition || 'sales'") && !group.includes('github.ref') && /^  cancel-in-progress: false$/m.test(tf) && /^  queue: max$/m.test(tf), '24 同一应用按顺序排队，不覆盖已有等待任务', group);
  // 两个任务同一分钟抵达，前一个刚分完号就结束，后一个立刻接上。
  const expr = tf.match(/n=\$\(node -e '([^']+)'\)/)[1];
  let now = Date.UTC(2026, 11, 26, 1, 0, 0);
  const codes = [];
  for (const second of [0, 59, 60]) {
    now = Math.max(now, Date.UTC(2026, 11, 26, 1, 0, second));
    vm.runInNewContext(expr, { Date: { now: () => now, UTC: Date.UTC }, console: { log: n => codes.push(n) }, setTimeout(f, ms) { now += ms; f(); } });
    check(codes.at(-1) === Math.floor((now - Date.UTC(2026, 0, 1)) / 60000), '24 分号时仍按 2026 UTC 分钟数');
  }
  check(codes[0] >= 517020 && codes[0] < codes[1] && codes[1] < codes[2], '24 连续任务分到不同且递增的包号', codes);
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
