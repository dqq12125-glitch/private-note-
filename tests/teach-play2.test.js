// node tests/teach-play2.test.js。用课上和地图共用的意思表，防止改对了一门又改错另外三门。
'use strict';
const Z = require('../tools/teach/lib/src'), M = require('../teach/mean'), C = require('../teach/course'), W = require('../teach/strings-lesson');
let errors = 0, n = 0;
const check = (ok, m) => { if (!ok) { console.error('✗ ' + m); errors++; } };
const wave = { es: /ruido de una ola/i, id: /ombak/i, ja: /お名前は……？（波の音/, pt: /onda/, 'zh-Hant': /浪/ };
const weather = { en: /weather/i, zh: /天气/, es: /clima/, id: /cuaca/, pt: /tempo/, 'zh-Hant': /天氣/ };
const greet = { en: /feel the same/, zh: /也很高兴/, es: /también/, id: /juga/, ja: /自分も/, pt: /também/, 'zh-Hant': /也很高興/ };
for (const lang of Z.LANGS) {
  require('../teach/data/' + lang);
  const course = C.get(lang), src = Z.source(lang), lines = {};
  for (const t of Object.values(src.talks)) for (const {s} of Z.says(t)) lines[t.id + '.' + s.id] = s.g;
  for (const [id, t] of Object.entries(src.adult.who || {})) for (const s of Object.values(t.say || {})) lines[id + '.' + s.id] = s.g;
  for (const ui of Z.pairs(lang)) {
    require('../teach/data/mean-' + lang + '-' + ui);
    const w = M.create({course, lang: ui}), pair = lang + '/' + ui;
    if (wave[ui]) {
      for (const [key, g] of Object.entries(lines)) if (/\([^()]+\)/.test(g)) {
        check(/[（(][^（）()]+[)）]/.test(w.of(key)), pair + ' 缺场景提示 ' + key);
        n++;
      }
      const b = lang + '.0.1.talk.' + (lang === 'zh' ? 'b_1' : 'b1');
      check(wave[ui].test(w.of(b)), pair + ' 03 问名字时，浪声盖住最后几个字');
    }
    if (lang === 'ja') {
      check([w.title('0.3'), w.can('0.3'), w.want('ask.how')].every(s => weather[ui].test(s)), pair + ' 22 日语第三课题名、目标和提示都讲天气');
      if (ui === 'en') check(w.title('0.3') === 'Greetings and the weather', '22 地图和课程共用英文标题');
    } else {
      check(greet[ui].test(w.want('meet.reply')), pair + ' 回应对方也很高兴');
      if (ui === 'en') check(w.title('0.3') === 'How are you', pair + ' 其他课仍是问候近况');
      if (ui === 'id') check(w.title('0.1') === 'Berkenalan', pair + ' 第一次见面');
    }
  }
}
const en = globalThis.TEACH_MEAN.en, tw = en['zh-Hant'];
check(n > 10000, '核对所有有译文的场景，包括成人课');
check(tw['title.0.1'] === '自我介紹' && W['zh-Hant']['te.l.goal'] === '今天要學的對話', '繁中第一课开场');
check(W['zh-Hant']['te.l.look'] === '哪一句才對？' && /I am 的縮寫/.test(tw['en.0.1.look']), '繁中观察题和缩写解释');
check(W['zh-Hant']['te.l.undo'] === '全部重排', '繁中重排');
check(tw['en.you_too'] === '我也很高興認識你！' && tw['en.0.1.x5'] === 'Ken，我也很高興認識你！', '繁中回话和防御不带旁白');
check(W.id['te.l.quiet'] === 'Belum bisa bicara', '印尼语明确不能说话');
check(en.pt['title.0.1'] === 'Apresentações' && en.es['title.0.1'] === 'Presentaciones', '葡语和西语第一课介绍自己');
const guest = globalThis.TEACH_MEAN.ja;
for (const [k, re] of Object.entries({ es: /grupo grande/, id: /rombongan besar/, pt: /grupo grande/ }))
  check(re.test(guest[k]['ja.10.1.talk.b9']), k + ' 占最后一桌的是一大群客人');
check(/mengangkat/.test(globalThis.TEACH_MEAN.zh.id['zh.6.1.talk.e9']), '印尼语保留举起手表的动作');
check(/天黑.*外面/.test(tw['en.0.3.talk.d1']), '天黑时还在外面，不混用晚安用法说明');
check(/太陽.*外面/.test(globalThis.TEACH_MEAN.es['zh-Hant']['es.0.3.talk.e1']), '日落时还在外面，不能把场景换成用法解释');
for (const [k, re] of Object.entries({ es: /cabeza/, pt: /cabeça/, 'zh-Hant': /點頭/ }))
  check(re.test(guest[k]['ja.1.4.use.a1']), k + ' 手上都是颜料，只能点头示意');
check(/tenis|zapatillas/.test(globalThis.TEACH_MEAN.zh.es['zh.10.1.use.a1']), '穿跑鞋的客人');
check(/cabeça/.test(globalThis.TEACH_MEAN.zh.pt['zh.10.1.use.d9']), '厨师在炉边点头');
console.log(n + ' 条场景译文，' + errors + ' 处没过');
process.exitCode = errors ? 1 : 0;
