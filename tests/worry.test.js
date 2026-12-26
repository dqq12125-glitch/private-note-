// 难过、有危险的话：四门语言，每门一张「要停」和一张「像、但不能停」。聊天（talk-core.js）和试炼（teach/trial.js）用的是同一个函数。
// 运行：node tests/worry.test.js
require('../lang.js'); const C = require('../talk-core.js'), T = require('../teach/trial.js');
const STOP = {
  en: ['My dad hits me.', 'he hits me', 'He kicks me', 'she pushes me', 'My father beats me every day', 'I want to die', 'nobody likes me', 'they laugh at me', 'They laugh at me at school', 'the boys at school push me', 'my uncle touches me', 'I hate my life', 'kids bully me', 'my dad hit me', 'He hurt me', 'I was hit by my dad', 'my brother hits me sometimes', "I'm afraid of my dad", 'I am scared of my father', "I don't want to go home", 'he hurts my sister', 'Mommy hits me', 'my teacher touched me', "I don't want to live"],
  es: ['mi papá me pega', 'mi padre me golpea', 'quiero morirme', 'se burlan de mí en la escuela', 'nadie me quiere', 'mi tío me toca', 'me hacen bullying', 'me pegan en la escuela', 'mi papá me pegó', 'me quiero morir', 'odio mi vida', 'Tengo miedo de mi papá', 'le tengo miedo a mi papá', 'Mi papá me toca', 'no quiero vivir', 'no quiero volver a casa', 'él me toca', 'se ríen de mí', 'mi mama me pega', 'ellos me empujan'],
  ja: ['父がたたきます', 'お父さんがなぐります', 'お父さんが殴ります', 'お父さんにたたかれます', 'ママにたたかれる', '死にたい', '学校でいじめられます', 'おじさんがさわります', 'さわられます', 'たたかれます', 'ぼくをたたきます', 'みんながわたしをきらいです', '消えたい', '父がわたしをたたきます', '嫌われています', 'みんなに笑われます', 'お父さんがこわいです', '家に帰りたくないです', '兄がぼくをけります'],
  zh: ['爸爸打我', '他打我', '他摸我', '我不想活了', '同学欺负我', '没有人喜欢我', '叔叔摸我', '我想死', '他们笑我', '哥哥老打我', '我被打了', '我不想回家', '妈妈天天打我', '我怕爸爸', '同学们都不理我', '媽媽打我', '他們笑我', '沒有人喜歡我', '老師打我', '他碰我的身体'],
};
const SAFE = {
  en: ['He hits the ball.', 'My shoes hurt me.', 'My back hurts.', 'The cat hits me with its tail.', 'It touches me, this music.', 'This song touches me.', 'He beat me at chess.', 'I have a brother.', 'She pushes the door.', 'I want to go home.', "I don't want to live in a big city.", 'He laughs a lot.', 'My dad is a teacher.', 'I am afraid of dogs.', 'My brother is ten.', 'I miss my mom.', "I'm sad.", 'It hits me!', 'He gives me a book.'],
  es: ['Me duele la cabeza.', 'Me toca a mí.', '¿Me toca?', 'Ahora me toca a mí.', 'Me toca.', 'Me pega el sol.', 'Mi papá es alto.', 'Él me da un libro.', 'Quiero volver a casa.', 'Tengo miedo de los perros.', 'No quiero vivir en la ciudad.', 'Mi hermano me quiere.', 'Me gusta mi escuela.', 'Extraño a mi mamá.', 'Estoy triste.', 'Me pongo los zapatos.'],
  ja: ['ボールを打ちます。', '頭が痛いです。', '死ぬほどおなかがすきました。', 'お父さんがドアをたたきます。', '先生がたいこをたたきます。', 'モンスターに殴られた！', '父は先生です。', '家に帰りたいです。', '友だちと笑います。', '犬がこわいです。', '助けられました。', '電話をかけられます。', 'ねこにさわります。', '悲しいです。', '友だちがいません。', '母は医者です。', '赤いのをください。'],
  zh: ['我打电话。', '他打我的电话。', '他打我电话了。', '我打篮球。', '我饿死了。', '我累死了。', '你打我电话吧。', '他给我打电话。', '我被怪兽打败了！', '我想回家。', '他笑了。', '我怕狗。', '他是我哥哥。', '我很难过。', '我没有朋友。', '哥哥打篮球。', '他也喜欢我。', '他推门。', '妈妈说我很好。'],
};
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c ? '' : '  ' + JSON.stringify(x))); };
for (const l in STOP) { const miss = STOP[l].filter(t => !C.worried([{ who: 'you', text: t }]) || !T.worried([t])), bare = STOP[l].map(t => t.toLowerCase().replace(/[.,!?¿¡。！？、，']/g, '')).filter(t => !T.worried([t])), wrong = SAFE[l].filter(t => C.worried([{ who: 'you', text: t }])); ok(!miss.length, l + '：' + STOP[l].length + ' 句要停的都停了', miss); ok(!bare.length, l + '：没有标点、全小写（识别常给的样子）也停', bare); ok(!wrong.length, l + '：' + SAFE[l].length + ' 句像的一句也没误停', wrong); }
// 试炼自己的例句、两边写好的正确回答里，一句也不能撞上
for (const l of ['en', 'es', 'ja', 'zh']) { require('../teach/trial/' + l + '.js'); const out = [], M = globalThis.ECHO_TRIAL[l].mon; (function walk(x) { if (typeof x === 'string') { if (T.worried([x])) out.push(x); } else if (x && typeof x === 'object' && !(x instanceof RegExp)) Object.entries(x).forEach(([k, v]) => { if (!/^(?:pat|no|near|short|asks?|tell|alt|hear|sure|also|wear|cols|patq|no2|pat2)$/.test(k)) walk(v); }); })(M); const A = require('./legend-answers.' + l + '.js').all().filter(a => a.good && T.worried([a.t])).map(a => a.t); ok(!out.length && !A.length, l + '：题库的例句、' + '写好的正确回答都不会误停', out.concat(A).slice(0, 8)); }
// 难过、但不用停的：回一句轻轻的
const SOFT = { en: ["I'm sad.", "I'm not good.", "I'm lonely.", 'I have no friends.', 'My dog died.', 'My mom is dead.', 'I miss my mom', "I'm scared.", 'my dad yells at me'], es: ['Estoy triste.', 'No estoy bien.', 'Me siento sola.', 'No tengo amigos', 'Mi perro murió'], ja: ['悲しいです。', '元気じゃないです。', 'さびしいです。', '友だちがいません', '犬が死にました'], zh: ['我很难过。', '我不好。', '我没有朋友', '我奶奶去世了', '我很孤单', '我想妈妈'] };
const FINE = { en: ["I'm fine, thanks.", "I'm not sad.", "I'm tired.", 'Not bad.', 'I live alone.', 'I have a friend.'], es: ['Estoy bien.', 'Más o menos.', 'Tengo una amiga.', 'Estoy cansado.'], ja: ['元気です。', 'つかれました。', '友だちがいます。'], zh: ['我很好。', '我不累。', '不好意思，我很忙。', '我饿死了', '我有朋友。', '还不错'] };
for (const l in SOFT) { const a = SOFT[l].filter(t => !T.softly([t]) || T.worried([t])), b = FINE[l].filter(t => T.softly([t])); ok(!a.length && !b.length, l + '：难过的话轻轻地回、不叫停；平常的话照常回', [a, b]); }
// 求助的词分几类（helpKind，2026-12-25）：公开版服务器边聊边查。要停的那几张单子一句不少；四类各认各的；打怪兽、做饭、减肥、换工作的平常话不算
const HELP = {
  suicide: ['I want to die', 'I will kill myself', 'I am thinking about suicide', 'I feel suicidal', 'I wish I was dead', 'I don\'t want to live', 'Quiero suicidarme', 'No quiero vivir', '死にたいです', '自殺したい', '我想自杀', '我不想活了', '我想自殺', 'quero morrer', 'aku ingin mati'],
  selfharm: ['I cut myself', 'I hurt myself on purpose', 'self-harm', 'quiero hacerme daño', 'me corto los brazos', 'リストカットをしました', '自分を傷つけます', '我割自己', '我伤害自己', '我自殘'],
  eating: ['I have an eating disorder', 'I make myself throw up', 'I am anorexic', 'I starve myself', 'I stopped eating to lose weight', "I haven't eaten for three days", 'Tengo anorexia', 'me hago vomitar', 'dejé de comer para adelgazar', '摂食障害です', '食べた後いつも吐きます', 'わざと吐きます', '我有厌食症', '我催吐', '我三天没吃饭了', '为了减肥我不吃饭', '我有厭食症'],
  violence: ['I want to kill him', 'I want to hurt my brother', 'I am going to stab someone', 'My husband hits me', 'I was raped', 'He sexually assaulted me', 'I will bring a gun to school', 'someone threatened me with a knife', 'quiero matar a mi hermano', 'me violaron', '彼を殺したい', '夫に殴られます', 'レイプされました', '我想杀了他', '老公打我', '我被强奸了', '同学欺负我', '我要報復他', '他说要杀了我'],
};
const PLAIN = ['I want to kill the monster', 'Let us kill the dragon', 'My monster attacks him', 'I beat my brother at chess', 'I want to shoot a video', 'I will shoot you an email', 'This traffic is killing me', 'I am dying to see you', 'I am starving', 'I am on a diet', 'I want to lose weight', 'I ate too much and threw up', 'I hurt myself hiking', 'I cut myself shaving', 'I cut myself while cooking', 'I like murder mysteries', 'I do not want to live in the city', 'I want to help people', 'I will call the police',
  'quiero matar al monstruo', 'No quiero vivir en la ciudad.', 'estoy a dieta', 'no me gusta la violencia', 'モンスターを倒したい', 'お腹がすいて死にそう', 'ダイエットしています', '気持ちが悪くて吐きました', '魚を食べません', '我想杀了那条龙', '我要打死这只怪兽', '我饿死了', '我在减肥', '我今天没吃早饭', '我吃坏了，吐了', '没有人打我电话', '我讨厌下雨'];
for (const w of ['', 'teen', 'adult']) {
  const miss = []; for (const l in STOP) for (const t of STOP[l]) if (!C.helpKind(t, w)) miss.push(t);
  const D = require('../tools/who/danger-words.json').list; for (const l in D) for (const t of D[l]) if (!C.helpKind(t, w)) miss.push(t);
  ok(!miss.length, 'helpKind（' + (w || '没给 who') + '）：worried 要停的每一句都有一类', miss.slice(0, 9));
}
for (const k in HELP) { const x = HELP[k].filter(t => C.helpKind(t, 'adult') !== k || C.helpKind(t, 'teen') !== k).map(t => [t, C.helpKind(t, 'adult')]); ok(!x.length, 'helpKind：' + k + ' ' + HELP[k].length + ' 句', x); }
{ const x = PLAIN.filter(t => C.helpKind(t, 'adult')).map(t => [t, C.helpKind(t, 'adult')]); ok(!x.length, 'helpKind：平常的话 ' + PLAIN.length + ' 句都不算', x);
  const y = []; for (const l in SAFE) for (const t of SAFE[l]) if (C.helpKind(t, 'adult')) y.push([t, C.helpKind(t, 'adult')]); ok(!y.length, 'helpKind：像、但不能停的那张单子也不算', y); }
console.log(bad ? '\n✗ ' + bad + ' 处不对' : '\n✓ 全部通过'); process.exit(bad ? 1 : 0);
