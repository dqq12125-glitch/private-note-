// 固定判例。+ 应过，- 不应过。斜线分隔目标、实说、听写，省略实说时按标记推断。
// 英语和西语的词尾、日语助词按现行练习规则允许部分分。误判分开统计，不能拿一边抵另一边。
'use strict';
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const L = require('../lang');
require('../lang-es'); require('../lang-ja'); require('../lang-zh');
const rows = [];
function group(lang, kind, cases) {
  for (const s of cases.split('|')) {
    const [target, other, asr] = s.slice(1).split('/');
    const pass = s[0] === '+';
    const said = asr || !pass ? other : target;
    rows.push({ lang, kind, target, said, heard: asr || other, pass });
  }
}
group('en','同音与写法',"+right/write|+flower/flour|+one/won|+red/read|+sea/see|+hear/here|+their/there|+blue/blew|+meet/meat|+knight/night|+peace/piece|+weather/whether|+week/weak|+pair/pear|+brake/break|+hole/whole|+mail/male|+sale/sail|+hour/our|+colour/color");
group('en','数字缩写',"+two/2|+thirty one/31|+twenty degrees/20°|+eight o'clock/8:00|+ten percent/10%|+three point five/3.5|+doctor/Dr.|+mister/Mr.|+I am here/I'm here|+do not/don't|+we are/we're|+you are/you're|+five kilograms/5 kg|+first/1st|+nineteen ninety five/1995");
group('en','词尾',"+He likes tea/He like tea/He like tea|+book/books/books|+I walked home/I walk home/I walk home");
group('en','易混音',"-ship/sheep|-three/tree|-think/sink|-light/right|-rice/lice|-walk/work|-seat/sit|-bird/bed|-fifteen/fifty|-went/want|-cheap/chip|-glass/grass|-thin/thing|-cold/cord|-coat/goat|-play/pray|-bread/bead|-snake/stake|-sleep/sweep|-vest/west|-mouth/mouse");
group('en','漏词多词',"-I like milk/I do not like milk|-I am ready/I am not ready|-open/do not open|-I can swim/I can't swim|-I like this book/I like bookcases|-I never go there/I go there|-I want to eat a red apple/I do not want to eat a red apple|-I do not want to eat a red apple/I want to eat a red apple|-good morning/good|+good morning/um good morning/um good morning|-I want water/I want tea|-I like tea/I 不 like tea|-I can/can not|-I like it/I hate it");
group('es','同音与写法','+hola/ola|+vaca/baca|+tuvo/tubo|+hasta/asta|+hecho/echo|+casa/caza|+bello/vello|+cocer/coser|+hola/HOLA!|+gracias/¡Gracias!|+a ver/haber|+el agua/El agua.|+que tal/qué tal|+es mi amigo/Es mi amigo.');
group('es','重音','+mamá/mama|+papá/papa|+¿Dónde estás?/donde estas|+café/cafe|+buenos días/buenos dias|+sí/si|+teléfono/telefono|+inglés/ingles|+árbol/arbol|-papa/papá|-mama/mamá|-Mi mamá está aquí/Mi mama está aquí|-Mi papá está aquí/Mi papa está aquí|-práctico/practicó|-término/terminó');
group('es','数字缩写','+dos/2|+diez/10|+veinte/20|+treinta y dos/32|+cien/100|+uno/1|+tengo dos gatos/tengo 2 gatos|+señor/Sr.|+señora/Sra.|+son las ocho/son las 8|-doce/dos|-trece/tres');
group('es','词尾','+libros/libro/libro|+ella está cansada/ella está cansado/ella está cansado|+ellos comen pan/ellos come pan/ellos come pan');
group('es','易混音','-caro/carro|-pero/perro|-coro/corro|-pelo/perro|-casa/cosa|-niño/nido|-año/ano|-queso/peso|-gato/pato|-pollo/polo|-rosa/ropa|-pan/van|-piso/peso|-mesa/misa|-sol/sal');
group('es','漏词多词','-me gusta el café/no me gusta el café|-quiero agua/no quiero agua|-no quiero beber agua hoy/quiero beber agua hoy|-yo no quiero comer pan con queso/yo quiero comer pan con queso|-yo quiero comer pan con queso/yo nunca quiero comer pan con queso|-buenos días/buenos|-quiero agua/quiero vino|+hola/hola amigo/hola amigo|-me gusta el pan/me gusta el tren|-no puedo/puedo');
group('zh','同音与写法','+你好/你 好！|+他/她|+在/再|+老师/老诗|+名字/名子|+做/作|+知道/之道|+是/事|+那里/那裡|+谢谢/謝謝|+学习/學習|+天气/天氣|+工人/公人|+声音/生音|+我爱你/我愛你|+认识/認識|+早上好/早上好！|+一只猫/一隻貓');
group('zh','数字','+十二/12|+十五/15|+二十/20|+一百/100|+三个人/3个人|+五分钟/5分钟|+七点/7点|+十点半/10点半|+三本书/3本书|+星期一/星期1|+我今年十二岁/我今年12岁|-四/十|-十四/四十|-三点/五点');
group('zh','平翘舌','-知/资|-中/宗|-站/赞|-找/早|-住/组|-只/子|-真/增|-张/脏|-山/三|-是/四|-吃/次|-车/测|-纸/紫');
group('zh','鼻边音','-南/蓝|-男/兰|-牛/刘|-你/里|-年/连|-脑/老|-拿/拉|-泥/梨|-娘/凉|-怒/路');
group('zh','漏词多词','-我要喝水/我不要喝水|-我不喜欢喝牛奶/我喜欢喝牛奶|-我今天没有去学校/我今天有去学校|-他不是我的好朋友/他是我的好朋友|-我今天去公园/我今天没去公园|-我喜欢苹果/我喜欢|-我要茶/我要水|+你好/你好啊/你好啊|+他买了书/他买书/他买书|-不要/要|-别走/走|-我想要一本书/我想要一杯茶');
group('ja','假名同音','+ねこ/ネコ|+いぬ/イヌ|+すし/スシ|+はい/ハイ|+こんにちは/今日は|+がくせい/学生|+せんせい/先生|+がっこう/学校|+わたし/私|+きょう/今日|+みず/水|+ともだち/友達|+ありがとう/有難う|+にほん/日本|+ほん/本|+でんしゃ/電車|+おはよう/おはよう！|+りんご/リンゴ|+さかな/サカナ|+コーヒー/こーひー');
group('ja','数字','+さんじ/3時|+しちじ/7時|+はちじ/8時|+いち/1|+に/2|+さん/3|+じゅう/10|+じゅうに/12|+ふたり/2人|+ごがつ/5月|-さんじ/よじ|-いち/に');
group('ja','长短音促音','-おばあさん/おばさん|-おじいさん/おじさん|-ここ/こうこう|-ゆき/ゆうき|-びょういん/びよういん|-ビル/ビール|-コーヒー/コヒー|-ケーキ/ケキ|-くうき/くき|-とおい/とい|-きって/きて|-まって/まて|-がっこう/がこう|-さっか/さか|-ざっし/ざし|-ちず/ちづら|-すき/つき|-かさ/かた|-て/で|-かき/かぎ');
group('ja','助词词尾','+わたしは/わたしわ|+みずを/みずお|+がっこうへ/がっこうえ|+わたしは/わたしが/わたしが|-いきます/いきました/いきました|-たべます/たべる/たべる');
group('ja','漏词多词','-たべる/たべない|-いきます/いきません|-いきません/いきます|-みずをください/ください|-ねこ/いぬ|+はい/はいはい/はいはい|-すきです/すきではないです|-ほんをよみます/ほんをよみません|-がっこう/がくせい|-おはよう/おやすみ');

// 审查员的 61 对，另加反馈里单列的动词、数字和否定。两个入口都不能通过或提前结束。
const wrongJa = `いきます/いきました いきます/いきたい いきます/いきましょう たべます/たべました たべます/たべたい たべます/たべる たべる/たべた
みます/みました かいます/かいました のみます/のみました ねます/ねました きます/きました
かえる/かえす かえる/かえった かえる/かえて はなす/はなした はなす/はなし はな/はなし はな/はなび はな/はなみ
すき/すきだ すき/すきな ねこ/ねこだ いぬ/いぬや あめ/あめだ やま/やまだ
おかあさん/おかさん おばあさん/おばさん ここ/こうこう ゆき/ゆうき とり/とおり へや/へいや
きって/きて まって/まて きた/きった
しろ/しろい あか/あかい くろ/くろい あお/あおい
かう/かった かう/かいます かく/かいた かく/かかない いく/いかない
あります/ありました あります/あった います/いました
おいしい/おいしかった たかい/たかかった やすい/やすくない
さかな/さかなや ほん/ほんや はし/はしる くつ/くつした て/てがみ め/めがね
にく/にくい まど/まどぐち あさ/あさって
はい/はいる いいえ/いい`.split(/\s+/);
wrongJa.push('いる/いった', 'しる/した', 'ちず/ちづら', 'いい/いいえ', 'いいえ/いいよ', 'はい/いいえ',
  'かまいません/かまいます', 'わかりません/わかります', 'じゅう/じゅうに', 'じゅうに/じゅう',
  'いち/いちに', 'に/にじゅう', 'じゅう/12', 'じゅうに/10');
const entry = t => ({ entry: { t, r: t } });
function probe(lang, cases, withReading = false) {
  const m = L.get(lang);
  for (const pair of cases) {
    const pass = pair.startsWith('+'), [t,h] = pair.replace(/^\+/, '').split('/');
    const ctx = withReading ? entry(t) : {};
    const r = m.best(t, [h], ctx), early = m.early(t, h, ctx);
    assert.equal(r.score >= 60, pass, JSON.stringify({ t,h,ctx,r }));
    if (!pass) assert.ok(!early && !r.full, pair);
  }
}
for (const withReading of [false, true]) {
  probe('ja', wrongJa, withReading);
  probe('ja', ['+ないよう/内容', '+あんない/案内', '+すくない/少ない', '+あぶない/危ない', '+しない/市内',
    '+わたし/私', '+こんにちは/今日は', '+はな/はなを', '+じゅうに/12', '+じゅう/十', '+がくせい/学生'], withReading);
}
for (const [t, r, h] of [['地図','ちず','ちづら'], ['花','はな','はなし'], ['十円','じゅうえん','にじゅうえん']]) {
  const ctx = { entry: { t, r } }, ja = L.get('ja');
  assert.ok(ja.best(t, [h], ctx).score < 60 && !ja.early(t, h, ctx), t + '/' + h);
  assert.equal(ja.best(t, [r], ctx).score, 100);
}
// 词卡：前后加的只是 です、ございます、お、ありがとう那一类，或者嗯啊、说了两遍，都算说对。数和别的词还是错。
for (const [t, r, ok, bad] of [
  ['犬', 'いぬ', '犬です|犬ですか|これは犬です|えっと、犬です|犬、犬', '猫です|犬じゃない'], ['先生', 'せんせい', '先生です', '学生です'], ['お茶', 'おちゃ', 'お茶です', 'お水です'],
  ['水', 'みず', 'お水|水です', 'お茶'], ['寿司', 'すし', 'お寿司', 'お寺'], ['ありがとう', 'ありがとう', 'ありがとうございます', 'おはようございます'],
  ['おはよう', 'おはよう', 'おはようございます', 'おやすみ'], ['いくら', 'いくら', 'いくらですか', 'いくつですか'], ['どこ', 'どこ', 'どこですか', 'ここですか'],
  ['雨', 'あめ', 'えーと、雨|雨、雨|雨です', '飴屋'], ['はい', 'はい', 'はーい', 'いいえ'], ['おいしい', 'おいしい', '美味しいです', 'おいしかった'],
  ['何', 'なに', '何ですか', '誰ですか'], ['中', 'なか', '中です', 'おなか'], ['半', 'はん', '半です', 'ご飯'], ['色', 'いろ', '色です|色、色', '色々'],
  ['一万円', 'いちまんえん', '1万円|10000円|10,000円', '2万円|10万円|1円'], ['五百円', 'ごひゃくえん', '5百円|500円', '6百円|百円'],
  ['三千円', 'さんぜんえん', '3千円|3000円', '3万円|2千円'], ['一万二千円', 'いちまんにせんえん', '1万2千円|1万2000円|12000円', '1万円|1万3千円'],
  ['三時', 'さんじ', '3時|3時です|3、3時です|3時、3時です', '13時|4時|13、3時|3、4時|33時'], ['十二コインです', 'じゅうにコインです', '十二、十二コインです|12、12コインです', '十、十二コインです|2、12コインです'], ['行く', 'いく', '行きます', '行きました|行かない'], ['食べる', 'たべる', '食べます', '食べました|食べた'],
  ['知りません', 'しりません', '知りませんよ', '知りますよ|知ります'], ['いい', 'いい', 'いいね|いいよ', 'いいえ'], ['丘', 'おか', '丘です', 'お金'],
  ['あの人', 'あのひと', 'えっとあの人|えーと、あの人', 'この人|人'], ['ええと、はい', 'ええとはい', 'えーと、ええとはい', 'ええといいえ'],
  ['いいえ', 'いいえ', 'いえ|いーえ|いいえ、いいえ', 'いい|はい'], ['すみません', 'すみません', 'すいません', 'すみます'],
]) {
  const withR = { entry: { t, r } }, ja = L.get('ja');
  for (const h of ok.split('|')) assert.ok(ja.best(t, [h], withR).score >= 60, t + '/' + h);
  for (const h of bad.split('|')) assert.ok(ja.best(t, [h], withR).score < 60 && !ja.early(t, h, withR), t + '/' + h);
}
probe('ja', ['+この本は一万円ですか？/この本は1万円ですか', 'この本は一万円ですか？/この本は2万円ですか', '+いいえ、違います。/いえ、違います', '+いいえ、違います。/いいえ、いいえ、違います',
  'いいえ、違います。/はい、違います', '+すみません/すいません', '+すみません、駅はどこですか/すいません、駅はどこですか', '+間違いない/間違い無い', '間違いない/間違いある', '+これは何ですか/これは何ですか',
  '+八時半です/8:30です', '八時半です/9:30です', '+一、二、三/123', '一、二、三/124', '犬がいます/犬が3匹います', '三時です/13時です', '猫がいます/猫がいません', '猫がいません/猫がいます']);
probe('ja', ['+こんにちは/えっとこんにちは', '+ねこ/ねこが', '十円/二十円', '二十円/十円', '十円/20円']);
probe('zh', ['十块/二十块', '二十块/十块', '十块/20块', '我有十块钱/我有二十块钱', '四十/十四',
  '+我没有钱/我沒有錢', '+别人/別人', '不客气/客气', '对不起/对得起', '差不多/差多', '+只/隻', '+这里/這裡',
  '一只猫/一只狗', '+我们/我們', '+他说/他說', '+里/裡', '+里面/裏面', '+公里/公裡', '他不来/他來', '我不知道/我知道', '没关系/有关系']);
probe('es', ['diez/ciento diez', 'dos/dos mil', 'ciento diez/diez', 'Es bonito, ¿no?/es bonito', 'No, gracias/gracias', 'ni idea/idea', 'no hay de qué/hay de qué', '¿No tienes hambre?/tienes hambre', 'yo tampoco/yo también']);
// 同音字写成数字的字，不是说错数；多出来的数、少掉的数还是错。「一」可说可不说。
probe('zh', ['+酒/九', '+九/酒', '+医生/一生', '+我去医院/我去一院', '+跳舞/跳五', '+下午/下五', '+十/是', '+十/时', '+七/期', '+八/吧', '+六/留', '+三/伞',
  '+我想喝杯茶/我想喝一杯茶', '+有点大/有一点大', '+一百二/120', '+一、二、三/123', '+我不去/我部去', '+不，我不喝/不不，我不喝', '+我有三个苹果/我有，我有三个苹果', '+一共十二块/一共12，12块', '一共十二块/一共十，十二块', '+三点/三点十分',
  '我有苹果/我有三个苹果', '我喜欢猫/我喜欢三只猫', '我想买书/我想买两本书', '一个/十一个', '三点/十三点', '他十岁/他二十岁', '五十/五十五', '五十五/五十', '一百/一百二十',
  '是五/是十五', '不是，七块/不是，十七块', '第一/第十一', '一、二、三/一百二十三', '我不去/我去', '我去/我不去']);
probe('es', ['+uno/un', '+un café, por favor/1 café, por favor', '+dos cafés/2 cafés', '+No, gracias/No, no, gracias', '+No, no quiero/No quiero', '+Quiero dos boletos/Quiero, quiero dos boletos', '+Son doce monedas/Son doce, doce monedas', 'Son doce monedas/Son dos, doce monedas', 'No quiero café/Quiero café',
  'dos por favor/12 por favor', 'Quiero dos boletos/Quiero doce boletos', 'Quiero un café/Quiero diez cafés']);
// 日语：带课程的 seg 和读音打分。数错一个就是错；开口前的 えー / じゃ、 / まあ 不扣成不过关；数数只拆目标里就那么排的；词卡后面接整句客气话算对
const jaCard = (t, r, seg) => ({ entry: seg ? { t, seg, r } : { t, r } });
for (const [ctx, cases] of [
  [jaCard('十二コインです。', ['じゅうにコイン', 'です'], ['十二コイン', 'です。']), '+十二コインです|+12コインです|+えー、12コインです|十コインです。|10コインです。|13コインです|2コインです'],
  [jaCard('12コインですか？', ['じゅうに', 'コイン', 'ですか'], ['12', 'コイン', 'ですか？']), '+12コインですか|十コインですか|10コインですか'],
  [jaCard('ええと、全部で12コインです！', ['ええと', 'ぜんぶで', 'じゅうに', 'コイン', 'です'], ['ええと、', '全部で', '12', 'コイン', 'です！']), '+ええと、全部で12コインです|ええと、全部で十コインです'],
  [jaCard('青いのは12コインです。', ['あおいのは', 'じゅうに', 'コイン', 'です'], ['青いのは', '12', 'コイン', 'です。']), '+青いのは12コインです|青いのは十コインです'],
  [jaCard('ああ、12コインです！', ['ああ', 'じゅうに', 'コイン', 'です'], ['ああ、', '12', 'コイン', 'です！']), '+ああ、12コインです|ああ、十コインです'],
  [jaCard('13', 'じゅうさん'), '+13|+十三|14|23|十'], [jaCard('二十三', 'にじゅうさん'), '+23|24|13'], [jaCard('ルート3', 'ルートさん'), '+ルート3|ルート4|ルート13'], [jaCard('ルート1', 'ルートいち'), '+ルート1|ルート12'],
  [jaCard('先生', 'せんせい'), '+えー先生|+えー、先生|+じゃ、先生|+まあ先生|+うーん先生|えー学生|あの学生'], [jaCard('すみません', 'すみません'), '+えーすみません|+えー、すみません|+あのすみません|+じゃ、すみません'],
  [jaCard('絵', 'え'), '+えー、絵|えー駅'],
  [jaCard('うーんいいえ、ちがいます。', ['うーん', 'いいえ', 'ちがいます'], ['うーん', 'いいえ、', 'ちがいます。']), '+うーんいいえ、ちがいます。|うーんはい、ちがいます'],
  [jaCard('いいえ、ちがいます。', ['いいえ', 'ちがいます'], ['いいえ、', 'ちがいます。']), '+うーんいいえ、ちがいます。|+まあいいえ、違います|うーんはい、違います'],
  [jaCard('ありがとうございます！1、2、3…。', ['ありがとうございます', 'いち', 'に', 'さん'], ['ありがとうございます！', '1、', '2、', '3…。']), '+ありがとうございます、1、2、3|+ありがとうございます、123|ありがとうございます、1、12、3|ありがとうございます、1、2、13|ありがとうございます、10、2、3|ありがとうございます、1、2、三十'],
  [jaCard('1、2、3…。はい、ありがとうございます！', ['いち', 'に', 'さん', 'はい', 'ありがとうございます'], ['1、', '2、', '3…。', 'はい、', 'ありがとうございます！']), '+123、はい、ありがとうございます|1、12、3、はい、ありがとうございます|1、2、13、はい、ありがとうございます'],
  [jaCard('はい', 'はい'), '+はい、そうです|+はいそうです|はい、違います|いいえ、そうです'], [jaCard('いいえ', 'いいえ'), '+いいえ、違います|いいえ、そうです|はい、違います'],
  [jaCard('どうも', 'どうも'), '+どうもありがとう|+どうもありがとうございます'], [jaCard('水', 'みず'), '+水をください|+水、ください|+水、ありがとう|お茶をください|ください'],
  [jaCard('三つ', 'みっつ'), '+3つください|+三つをください|4つください|13ください'], [jaCard('待って', 'まって'), '+ちょっと待って|+待ってください|+ちょっと待ってください|ちょっと持って'],
  [jaCard('猫', 'ねこ'), '猫だ|猫、違います|犬をください'], [jaCard('元気', 'げんき'), '+元気です|元気そうです'], [jaCard('十', 'じゅう'), '+十ください|十二ください|二十ください'],
]) for (const c of cases.split('|')) {
  const pass = c[0] === '+', h = c.replace(/^\+/, ''), t = ctx.entry.t, ja = L.get('ja'), r = ja.best(t, [h], ctx);
  assert.equal(r.score >= 60, pass, t + '/' + h + ' ' + r.score);
  if (!pass) assert.ok(!r.full && !ja.early(t, h, ctx), t + '/' + h);
}
// 西语：开头的 No 可以不说，说成 Sí 不行；「No, tengo…」多一个逗号意思就反了
probe('es', ['No, no tengo hermanos./sí, no tengo hermanos', 'No, no estoy bien./sí no estoy bien', 'No, no es eso./sí no es eso', 'No, no hay./sí no hay', 'No, no hay./eh, sí no hay',
  '+No, no tengo hermanos./no tengo hermanos', '+No, no tengo hermanos./no no tengo hermanos', '+No, no tengo hermanos./No, eh, no tengo hermanos', '+No, no hay./no hay', '+No, no hay./No. No hay.',
  'No, no tengo hermanos./No, tengo hermanos', 'No, no hay./no, hay', 'No, no hay./hay']);
// 中文数数：每个数单独对
probe('zh', ['一、二、三、四、五。/一、12、三、四、五', '六、七、八、九、十。/六、七、八、90、十', '十一、十二、十三、十四、十五。/十一、十二、23、十四、十五',
  '+一、二、三、四、五。/12345', '+一、二、三、四、五。/1、2、3、4、5', '+一、二、三、四、五。/1 2 3 4 5', '+一、二、三、四、五。/一、二、二、三、四、五', '+一、二、三、四、五。/一、两、三、四、五', '+六、七、八、九、十。/6，7，8，9，10', '+十一、十二、十三、十四、十五。/11、12、13、14、15']);
// 第 0.1 课还要经过教学的填空判定，名字不会写进返回的显示文字。
const match = require('../teach/match');
const intro = match.live([{ t: "I'm {NAME}.", c: 'tell.name' }], { lang: 'en' });
intro.hear("I'm 小明", 0);
assert.equal(intro.done(640), true);
assert.equal(intro.last.slots.NAME, true);
assert.ok(!intro.last.heard.includes('小明'));
const enProbe = [
  // 审查报的原句：识别写美式拼法、a thousand 写成数字、No 多说少说、中文名字写成拼音或同音字
  '+An encyclopaedia is a type of reference book./an encyclopedia is a type of reference book', '+What can we learn from encyclopaedias?/what can we learn from encyclopedias',
  '+How do editors organize an encyclopaedia?/how do editors organize an encyclopedia', '+Shall we stop practising our play now?/shall we stop practicing our play now',
  "+Yes, let's keep practising it./yes let's keep practicing it", '+Stay positive and keep practising./stay positive and keep practicing',
  '+cosy/cozy', '+analyse/analyze', '+organiser/organizer', '+fertiliser/fertilizer', '+mould/mold', '+storey/story', '+moustache/mustache', '+aluminium/aluminum', '+ageing/aging', '+whisky/whiskey', '+sceptical/skeptical',
  'It is cold./it is could',
  '+They were painted over a thousand years ago./they were painted over 1000 years ago', '+This sculpture was made more than a thousand years ago./this sculpture was made more than 1000 years ago',
  '+I have a hundred stickers./I have 100 stickers', '+It costs a thousand dollars./it costs $1,000', 'It costs a thousand dollars./it costs $2,000',
  "+It's twelve dollars./it's twelve, twelve dollars", "It's twelve dollars./it's two, twelve dollars", '+Room three oh five./room 305', 'Room three oh five./room 315',
  "+No, he isn't./no no he isn't", "+No, he isn't./he isn't", "No, he isn't./no he is", "No, he isn't./he is", "He isn't here./he is here", "+I'm twelve./I'm twelve I'm twelve", '+four/four four', 'four/forty four',
  "+I'm 小明./I'm 晓明", "+My name is 王伟./My name is Wang Wei", "+Hi, I'm 小明. Nice to meet you./hi I'm Xiao Ming nice to meet you",
  // 课本里的英式拼法，识别写美式
  '+encyclopaedia/encyclopedia', '+I am practising my English./I am practicing my English', '+She practised the piano./She practiced the piano', '+the city centre/the city center', '+a grey jacket/a gray jacket', '+my favourite colour/my favorite color', '+a pair of pyjamas/a pair of pajamas', 'advice/advise', '+a cosy room/a cozy room',
  'cold/could', 'our/or',
  // No 说两遍、不说；数说两遍；百和千
  "+No, I don't./No no I don't", "+No, I don't./I don't", "No, I don't./I do", "+No, thank you./No no thank you", 'No, thank you./Thank you', '+two tickets/two two tickets', 'two tickets/two twelve tickets',
  '+a hundred/100', '+a thousand/1000', '+a hundred dollars/100 dollars', '+one hundred/a hundred', 'a hundred/200', 'a hundred/1000', 'a thousand/100', "I don't know/I know", "I know/I don't know",
  "+I have three cats/um I have three cats", '+I have three cats/I have I have three cats', 'I have three cats/I have thirteen cats', 'I have three cats/I have four cats', 'I have cats/I have three cats',
  // 目标里是中文姓名，识别写成拼音
  "+I'm 小明./I'm Xiaoming", "+I'm 小明./I'm Xiao Ming", "+My name is 李明./My name is Li Ming", "My name is 李明./My name is", "My name is 李明./My name",
  "+I'm 小明./I'm 小明", "I'm 小明./I'm 小红", "I'm 小明./I'm", "I'm Xiaoming./I'm 小明", 'My name is Li Ming./My name is 李明',
  'ten/one hundred ten', 'ten/twenty ten', 'two/two hundred', 'twenty two/two', 'I can swim/I cannot swim', "+I can't swim/I cannot swim", "I like it/I don't like it", 'Nobody is here/Somebody is here',
  'I have nothing/I have something', '+No, thank you/Know, thank you', '+I know/I no', '+judgement/judgment',
  '+practised/practiced', '+organised/organized', 'bed/bend', 'sleep/sweep', '+realise/realize', 'ship/sheep',
  'three/tree', 'went/want', 'I want water/I want tea', 'There is no milk/There is milk', 'I never eat meat/I ever eat meat',
  // 开头的 No 可以不说，说成 Yes 是错；No 前面的小词不算多一个否定
  "No, I don't./yes I don't", "No, I don't./yeah I don't", "No, not really./yes not really", "No, it's not a bag. It's a pen./yes it's not a bag it's a pen", "No, I haven't. I read it last term./yes I haven't I read it last term",
  "No, he isn't./yes he isn't", "No, I can't./yes I can't", "No, I haven't./yes I haven't", "No, he isn't./um yes he isn't", "+No, it's not a bag. It's a pen./it's not a bag it's a pen",
  "+No, I don't./yeah no I don't", "+No, I don't./so no I don't", "+No, I don't./okay no I don't", "+No, I don't./sorry no I don't", "+No, I don't./actually no I don't", "No, I don't./so I do", "No, I don't./yeah no I do",
  // a / an 说成 one 不是多一个数
  "+I have a sister./I have one sister", "+I have a sister./I have 1 sister", "I have a sister./I have two sisters", "I have a sister./I have one", "+I'll be there in an hour./I'll be there in 1 hour", "I'll be there in an hour./I'll be there in 2 hours",
  "+Can I have a coffee?/can I have one coffee", '+a dog/one dog', 'a dog/two dogs', 'I have a hundred dogs./I have one hundred ten dogs',
  "I won't go/I will go", "I will go/I won't go", "It isn't big/It is big", 'None of them/One of them',
].map(s => { const [target,heard] = s.replace(/^\+/, '').split('/'); return { target,heard,pass: s.startsWith('+') }; });

// 2026-12-22 第二轮查出来的。英语
const en2 = [
  // 重来一遍、中间夹着嗯啊
  "+At six o'clock./at six um at six o'clock", "+He can't play the piano./he can't um he can't play the piano", "+I'm twelve./I'm twelve um I'm twelve", "At six o'clock./at 5 um at 6:00", "She's forty./she's 14 um she's 40",
  '+We raised three hundred dollars./we raised three three hundred dollars', '+We raised three hundred dollars./we raised 3 $300', 'We raised three hundred dollars./we raised 3 $400', 'We raised three hundred dollars./we raised 33 $300', 'We raised three hundred dollars./we raised two three hundred dollars',
  // 开头的 No：说成别的「对」也是错；后面没有标点的不是这种
  ...["yup", "yea", "ya", "sure", "right", "uh huh", "of course", "yeah"].flatMap(y => [`No, I don't./${y} I don't`, `No, not really./${y} not really`, `No, it's not a bag. It's a pen./${y} it's not a bag it's a pen`, `No, it is not a poem./${y} it is not a poem`]),
  "+No, of course not./of course not", 'No rules, no order./rules no order', "+No rules, no order./no rules no order", "+No, he isn't./umm no he isn't", "+No, he isn't./uhm no he isn't", "+No, he isn't./hey no he isn't", "+No, I don't./but no I don't", "No, he isn't./hey no he is",
  // Yes 说成 nope / nah
  "Yes, it's snowing./nope it's snowing", 'Yes, I love them./nah I love them', 'Yes, I had a great time./nope I had a great time', 'Yes, I had a great time./no I had a great time', "+No, it isn't./nope it isn't", "+No, it isn't./nope no it isn't",
  // 开头的 No 说对了，不能让后面错一个实词的混过去
  'No, I finished it two days ago./no I finished it two years ago', 'No, I cancelled my swimming lesson today./no I cancelled my swimming lesson tomorrow', 'No, she lives in the same time zone./no she lives in the same time',
  // this one 不是多一个数
  '+How much is this?/how much is this one', "+What's that?/what's that one", '+Which?/which one', "+We don't have that./we don't have that one", "+We don't have that./we don't have that 1", 'I have that./I have that one hundred', 'I have a sister./I have one',
  // 数数连着写
  '+Six, seven, eight, nine, ten./678910', '+Six, seven, eight, nine, ten./678,910', '+Eleven, twelve, thirteen, fourteen, fifteen./1112131415', '+One, two, three, four, five./12345', 'Six, seven, eight, nine, ten./678911', 'One, two, three, four, five./12346', 'One, two, three, four, five./1234', 'Twenty two./202',
  // 几点的哪一头
  "+It's half past seven./it's 7:30", "+It's a quarter to six./it's 5:45", "+It's a quarter past six./it's 6:15", "+It's a quarter to one./it's 12:45", "It's a quarter to six./it's a quarter past 6", "I go to bed at half past nine./I go to bed at quarter past nine", "It's half past seven./it's 7:15", "It's a quarter to six./it's 6:45", "I get up at seven every day./I get up at half past seven every day",
  // 客气话里的 no
  "+I'm sorry./oh no I'm sorry", "+You're welcome./no problem you're welcome", "+You're welcome./no worries you're welcome", 'Thank you./no thank you', 'Yes, I do./oh no I do', 'I like it./oh no I like it', "It's fine./oh no it's not fine", 'I have a problem./I have no problem', 'Yes, sorry, I do./oh no sorry I do',
  '+I heard you very clearly too./I herd you very clearly too', '+Can you find it?/can you fined it', '+Do you mind?/do you mined', '+a red ball/a red bawl',
].map(s => { const [target, heard] = s.replace(/^\+/, '').split('/'); return { target, heard, pass: s.startsWith('+') }; });
enProbe.push(...en2);
// 西语：夹着嗯啊重来；claro / sip 也是「对」；否定挪到后一句是反的；数数连着写；mil gracias
probe('es', ['+Cuesta dos monedas./cuesta dos eh cuesta dos monedas', '+Tengo doce años./tengo 12, eh, 12 años', '+Quiero dos boletos./quiero dos este quiero dos boletos', 'Cuesta dos monedas./cuesta 3 eh cuesta 2 monedas', '+No, no tengo hermanos./eh, no, no tengo hermanos',
  ...['claro, no tengo hermanos', 'claro que sí, no tengo hermanos', 'oye, sí, no tengo hermanos', 'ok sí no tengo hermanos', 'sip no tengo hermanos', 'por supuesto, no tengo hermanos'].map(h => 'No, no tengo hermanos./' + h),
  'No, no es una bolsa. Es un bolígrafo./no es una bolsa no es un bolígrafo', 'No, no es tímida. Es muy valiente./no es tímida no es muy valiente', '+No, no es una bolsa. Es un bolígrafo./no es una bolsa es un bolígrafo', '+No, no es una bolsa. Es un bolígrafo./no no es una bolsa es un bolígrafo',
  'No, no. Hablo español./no hablo español', '+No, no. Hablo español./no no hablo español', '+No, no. Hablo español./no. Hablo español',
  '+Uno, dos, tres, cuatro, cinco./12345', '+Seis, siete, ocho, nueve, diez./678910', '+Seis, siete, ocho, nueve, diez./678.910', '+Seis, siete, ocho. ¡Ocho monedas!/678 8 monedas', '+Once, doce, trece, catorce, quince./1112131415', 'Seis, siete, ocho, nueve, diez./678911', 'Uno, dos, tres, cuatro, cinco./12346', 'Uno, dos, tres, cuatro, cinco./1234',
  'Son las tres./son las tres y media', 'Son las tres./son las 3:30', 'La clase empieza a las nueve./la clase empieza a las nueve y cuarto', 'Es la una./es la una y media', '+Son las tres y media./son las 3:30', '+Son las cuatro menos cuarto./son las 3:45', '+Son las cuatro menos cuarto./son las cuatro menos cuarto',
  '+Gracias./mil gracias', 'Gracias./2000 gracias']);
// 日语：读音表里有 1–20 的数字卡（真的课程就是这样），多出来的「十」也要看得出
const jaNums = 'いち に さん よん ご ろく なな はち きゅう じゅう じゅういち じゅうに じゅうさん じゅうよん じゅうご じゅうろく じゅうなな じゅうはち じゅうきゅう にじゅう'.split(' ');
const jaLex = L.lexicon('ja', jaNums.flatMap((r, i) => [{ t: String(i + 1), r }, { t: (i > 9 ? (i > 18 ? '二' : '') + '十' : '') + (i === 9 ? '十' : i === 19 ? '' : '一二三四五六七八九'[i % 10]), r }]));
for (const lex of [undefined, jaLex]) for (const [t, r, seg, cases] of [
  ['いち、に、さん、よん、ご。', ['いち', 'に', 'さん', 'よん', 'ご'], ['いち、', 'に、', 'さん、', 'よん、', 'ご。'], '+12345|+1、2、3、4、5|+1 2 3 4 5|+一二三四五|+いち、に、さん、よん、ご|12346|1、2、4、4、5|1、2、3、4、15|いいえ、12345|+1、1、2、3、4、5|+1、えーと、1、2、3、4、5'],
  ['いち、に、さん、し、ご。', ['いち', 'に', 'さん', 'し', 'ご'], ['いち、', 'に、', 'さん、', 'し、', 'ご。'], '+12345'],
  ['ろく、なな、はち、きゅう、じゅう。', ['ろく', 'なな', 'はち', 'きゅう', 'じゅう'], ['ろく、', 'なな、', 'はち、', 'きゅう、', 'じゅう。'], '+678910|+6、7、8、9、10|678911'],
  ['じゅういち、じゅうに、じゅうさん、じゅうよん、じゅうご。', ['じゅういち', 'じゅうに', 'じゅうさん', 'じゅうよん', 'じゅうご'], ['じゅういち、', 'じゅうに、', 'じゅうさん、', 'じゅうよん、', 'じゅうご。'], '+11、12、13、14、15|+1112131415|11、12、23、14、15'],
  ['いち、に、さん、よん、ご。5コインです。', ['いち', 'に', 'さん', 'よん', 'ご', 'ごコイン', 'です'], ['いち、', 'に、', 'さん、', 'よん、', 'ご。', '5コイン', 'です。'], '+1、2、3、4、5。5コインです|12345、6コインです'],
  ['はい、ろく、なな、はち！', ['はい', 'ろく', 'なな', 'はち'], ['はい、', 'ろく、', 'なな、', 'はち！'], '+はい、678|はい、679'],
  ['5', 'ご', null, '+5、ありがとうございます|15、ありがとうございます|6、ありがとうございます'],
  ['6コインです。', ['ろくコイン', 'です'], ['6コイン', 'です。'], '+6コインです|+6、えーと、6コインです|+六コインです|16コインです'], ['3コインです。', ['さんコイン', 'です'], ['3コイン', 'です。'], '+3コインです|+三コインです|13コインです'],
  ['10コインです。', ['じゅうコイン', 'です'], ['10コイン', 'です。'], '+10コインです|+十コインです|20コインです|11コインです'], ['五まいです。', ['ごまい', 'です'], ['五まい', 'です。'], '+5まいです|15まいです'],
  ['いいえ、8コインです！', ['いいえ', 'はちコイン', 'です'], ['いいえ、', '8コイン', 'です！'], '+いいえ、8コインです|18コイン|いいえ、18コインです'],
  // いいえ 说成 うん / ええ，はい 说成 いや
  ['いいえ、わかりません。', ['いいえ', 'わかりません'], ['いいえ、', 'わかりません。'], '+いいえ、わかりません|+わかりません|+えー、いいえ、わかりません|+うーん、いいえ、わかりません|+んーと、いいえ、わかりません|+なんか、いいえ、わかりません|なんか、はい、わかりません|+い、いいえ、わかりません|+ええ、いいえ、わかりません|うん、わかりません|ええ、わかりません|はい、わかりません'],
  ['いいえ、先生ではありません。', ['いいえ', 'せんせいでは', 'ありません'], ['いいえ、', '先生では', 'ありません。'], '+いいえ、先生ではありません|うん、先生ではありません'],
  ['はい、千円です。', ['はい', 'せんえん', 'です'], ['はい、', '千円', 'です。'], '+はい、千円です|いや、千円です|ううん、千円です'],
  // 嗯啊、说了半截重来
  ['ペン', 'ペン', null, '+んーペン|+えっとね、ペン|+んーと、ペン|+その、ペン|+なんか、ペン|+そう、ペン|+ペン、えーと、ペン|パン'], ['先生', 'せんせい', null, '+先生、えーと、先生|んー学生|んー、学生'], ['めがね', 'めがね', null, '+んーめがね'],
  ['いいえ、さわってはいけません。', ['いいえ', 'さわっては', 'いけません'], ['いいえ、', 'さわっては', 'いけません。'], '+んーいいえさわってはいけません'], ['宿題', 'しゅくだい', null, '+しゅ、宿題|しゅ、宿'], ['十二', 'じゅうに', null, 'じゅう、13'],
  // 半
  ['毎朝六時に起きます。', ['まいあさ', 'ろくじに', 'おきます'], ['毎朝', '六時に', '起きます。'], '+毎朝6時に起きます|+毎朝六時に、えーと、毎朝六時に起きます|毎朝六時半に起きます|毎朝6:30に起きます'], ['九時です。', ['くじ', 'です'], ['九時', 'です。'], '+9時です|九時半です'],
  ['八時半です。', ['はちじはん', 'です'], ['八時半', 'です。'], '+8:30です|+8時30分です|+八時半です'], ['はちじはんです。', ['はちじはん', 'です'], ['はちじはん', 'です。'], '+8時半です|+8:30です'],
  ['まず売店へ行って、それから公園で休みました。', ['まず', 'ばいてんへ', 'いって', 'それから', 'こうえんで', 'やすみました'], ['まず', '売店へ', '行って、', 'それから', '公園で', '休みました。'], '+まず売店へ行ってそれから公園で休みました|まず売店へ行ってそれから公園で休みませんでした'],
  ['はい、一年生です。はるとくんは？', 'はい、いちねんせいです。はるとくんは？', null, '+はい、1年生です。はるとくんは？|はい、2年生です。はるとくんは？|はい、21年生です。はるとくんは？'],
  ['つかれました。', ['つかれました'], ['つかれました。'], '+疲れました'], ['紙は何まいですか？', ['かみは', 'なんまい', 'ですか'], ['紙は', '何まい', 'ですか？'], '+紙は何枚ですか'], ['うさぎは何びきいますか？', ['うさぎは', 'なんびき', 'いますか'], ['うさぎは', '何びき', 'いますか？'], '+うさぎは何匹いますか'],
]) for (const c of cases.split('|')) {
  const pass = c[0] === '+', h = c.replace(/^\+/, ''), ctx = Object.assign(jaCard(t, r, seg), lex ? { lex } : {}), s = L.get('ja').best(t, [h], ctx).score;
  assert.equal(s >= 60, pass, t + '/' + h + ' ' + s + (lex ? ' 有读音表' : ''));
}
// 中文：数数连着写；八点 / 八点半；「不是，不是丽丽的」是反的
probe('zh', ['+六、七、八、九、十。/678910', '+六，七，八，九，十！/678910', '+六、七、八、九、十。谢谢！/678910谢谢', '+十一、十二、十三、十四、十五。/1112131415', '六、七、八、九、十。/678911', '六、七、八、九、十。/67811910', '十一、十二、十三、十四、十五。/1112231415', '一、二、三、四、五。/12346',
  '我们八点上课。/我们八点半上课', '我们八点上课。/我们8:30上课', '图书馆从九点到五点开门。/图书馆从九点半到五点开门', '我们八点半上课。/我们八点上课', '我们八点上课。/我们八点一刻上课', '+我们八点一刻上课。/我们8:15上课', '+我们立刻走。/我们立刻走', '+我们八点半上课。/我们8:30上课', '+我们八点上课。/我们8:00上课',
  '中文会一点。/中文会2点', '不是，是丽丽的。/不是，不是丽丽的', '+不是，是丽丽的。/不是不是，是丽丽的', '+不辣，很好吃。/不辣不辣，很好吃', '+没有，我有五十块。/没有，没有，我有五十块']);

(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const p = await b.newPage();
    await p.route(/^https?:/, r => r.abort());
    await p.goto(require('url').pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    const en = await p.evaluate(list => list.map(({target,heard}) => {
      const s = window.EchoGame.speech;
      return [s.bestScore(target,[heard]).score, s.earlyMatch(target,heard)];
    }), enProbe.concat(rows.filter(x => x.lang === 'en')));
    for (const x of enProbe) {
      const [score, early] = en.shift();
      assert.equal(score >= 60, x.pass, JSON.stringify({ ...x, score }));
      assert.ok(x.pass || !early);
    }
    for (const x of rows) {
      const m = L.get(x.lang);
      // 这 68 个日语目标全是假名。按课程词条传入读音，另测没有读音的题。
      const ctx = x.lang === 'ja' ? entry(x.target) : {};
      const [score, early] = x.lang === 'en' ? en.shift() : [m.best(x.target,[x.heard],ctx).score,m.early(x.target,x.heard,ctx)];
      x.score = score; x.early = early;
      x.issue = x.pass === (score >= 60) ? '' : x.pass ? '该过没过' : '不该过却过了';
      if (x.issue) console.log(x.lang,x.issue,x.target,x.heard,score);
      assert.ok(!early || score >= 90);
    }
    if (process.argv.includes('--save')) {
      const dir = path.resolve(__dirname,'../art/speech');
      fs.mkdirSync(dir,{recursive:true});
      const csv = ['课程,类型,目标,假设实说,可能听写,应过,得分,会早停,误判', ...rows.map(x =>
        [x.lang,x.kind,x.target,x.said,x.heard,+x.pass,x.score,+x.early,x.issue].join(','))];
      fs.writeFileSync(path.join(dir,'scores.csv'),'\ufeff' + csv.join('\n') + '\n');
    }
    for (const lang of ['en','es','zh','ja']) {
      const list = rows.filter(x => x.lang === lang);
      assert.ok(list.length >= 60);
      const counts = [true,false].map(pass => list.filter(x => x.pass === pass && x.issue).length);
      console.log(lang, list.length, '该过没过、不该过却过了', counts);
      // read 的读音无法从单个词确定。新错一条也要报。
      const known = ['en:red:read'];
      for (const x of list.filter(x => x.issue)) assert.ok(known.includes([lang,x.target,x.heard].join(':')), JSON.stringify(x));
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
