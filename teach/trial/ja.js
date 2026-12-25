// 回声岛 · 试炼的日语题库（ECHO_TRIAL.ja）。引擎在 teach/trial.js，字段的意思见 teach/trial/en.js 开头。量它准不准：node tools/teach/trial-check.js ja
//
// 日语没有空格，引擎里的规矩都是按「词」写的，所以这里自己带一副耳朵（ear.split）：先把听到的字切成词，每个词换成一个记号（わたし → watashi，は／が → is，の → of，
// 眼鏡／めがね／メガネ → megane），再切成一小句一小句；「ない」挪到它管的那个词前面（赤じゃないです → not 赤 desu pol）。下面所有句型都对着这种记号写，屏幕上从来不出现。
// 国家、语言、颜色、喝的、吃的：记号就是课程单子（own）里的写法。没学过的词记成 x_原样：名字、没见过的地名就靠它认。
// 狮子说话一律「です・ます」，和课程里的岛民一样；词尽量只用前三座岛教过的（没教过的在文件最后列出来了）。
// 意思：和英语那份同一句的，用 mean.js 里同一个编号；日语说得不一样的，编号前面加 ja.，意思写在这份文件最后（要在 mean.js 后面装）。
// ok 只由 trial-check.js 写：真的量过、够准才是 true。
(function (root) {
  'use strict';
  const B = {
    v: 1, lang: 'ja',
    /*OK*/ ok: { 1: true }, sum: '31f9605a6e4d41a3', /*KO*/
  };

  /* ==================== 词典：一行一个记号，后面是各种写法（汉字、假名、识别常听错的） ==================== */
  // 前面有 a: 的是形容词词干（自己长出 い・くて・くない…），v: 是「ます」前面那一截，c: 是颜色；片假名在比对时都当平假名看，所以只写一种
  const LEX = `
watashi=わたし|私|わたくし|ぼく|僕|おれ|俺|あたし|自分
we=わたしたち|私たち|私達|ぼくたち|僕たち|うちら
sochira=そちら|あなた|君|きみ
lion=ライオン|ライオンさん|フォームライオン|フォームライオンさん|泡ライオン
kore=これ|こちら|こっち
sore=それ
are=あれ|あちら
kono=この|その
anohito=あの人|この人|その人|あのひと|このひと|そのひと|あの方|この方|彼|かれ|彼女|かのじょ|この子|あの子|その子|このこ|あのこ
hito?=人
hito=ひと|方|かた|人物
koko=ここ|そこ|あそこ
is=は|が|って|わ
wo=を
ni=に
of=の
to=と|や|とか
mo=も
de=で
e=へ
ka=か
ne=ね|かな|かなあ|かしら|よ|な|よね|ねえ|わよ|ぞ|さ
kara=から
made=まで
dake=だけ|しか|のみ
shi=し|けど|けれど|けれども|ので|のに
demo=でも|そして|それから|あと|しかし|だから|それと
desu=です|でした|でしょう|でしょ|でございます|っす|ですう|でーす|んです|のです|なんです|なのです
da=だ|だった|なの|である
janai=じゃない|じゃありません|ではない|ではありません|じゃなくて|ではなくて|じゃなく|ではなく|じゃないん|じゃありませんでした
!iru=いません|いない|おりません|いませんでした|いなく|いないん|いねえ
!aru=ありません|ない|なし|ありませんでした|なくて|無い|無し|ないん
iru=います|いる|いて|いた|いました|おります|居ます|いらっしゃいます|いるん|いらっしゃる
aru=あります|ある|あって|ありました|ございます|有ります|あるん
v:kuru=来|き|参り|やって来|やってき
kuru=来た|来て|きて|来る|くる|来ています|来てます|来たん|きたん|北
umare=生まれ|うまれ|生まれました|うまれました|生まれた|生まれて|育ち|育ちました
sumu=住んでいます|すんでいます|住んでます|住んでる|住んで|すんで|住んでいる|住み|済んでいます
shusshin=出身|しゅっしん|ご出身|出身地|出生
kuni=国|くに|お国
machi=町|街|まち|都市|田舎|いなか|村|県|市|州
kudasai=ください|下さい|くださいませ|ちょうだい|頂戴|くださいな|ください
onegai=おねがいします|お願いします|おねがい|お願い|お願いいたします|おねがいいたします|お願いしたい|おねがいしまーす
hoshii=ほしい|いります|要ります|欲しい|ほしがって
suki=好き|すき|大好き|だいすき|好み
v:suru=し|いたし
suru=する|して|にする
v:nomu=飲み|のみ|いただき|頂き
nomu=飲む|のむ|飲んで
v:taberu=食べ|たべ
taberu=食べる|たべる|食べて
v:morau=もらい|貰い
morau=もらう|もらえます|もらえる|いただけます
v:kau=買い|かい
kau=買う|かう|払います|はらいます
v:erabu=選び|えらび
dekiru=できます|できる|出来ます|出来る|できて|できました|でき|できるん
!dekiru=できません|できない|出来ません|出来ない
v:hanasu=話し|はなし|話せ|はなせ|しゃべり|喋り|しゃべれ|喋れ
hanasu=話す|話せる|話して|話しています|話してます|はなす|はなせる|しゃべる|喋る|使います|使って|つかいます
v:benkyou=勉強し|べんきょうし|習い|ならい|学び
benkyou=勉強|べんきょう|勉強して|勉強しています|勉強してます|勉強中|習っています|習って|学んでいます|べんきょうしています|ならっています
wakaru=わかります|分かります|わかる|分かる|わかりました|分かりました
dontknow=わかりません|分かりません|わからない|分からない|知りません|しりません|知らない|忘れました|わすれました|忘れた|わからん
v:iku=行き|いき
iku=行く|いく|行って|行こう|いこう
issho=一緒|いっしょ|一緒に|いっしょに
iyada=やだ|いやだ|いやです|嫌だ|嫌です
fuwafuwa=ふわふわ|もふもふ
oide=おいで|ついてきて|ついて来て
wear=着ています|着てます|着てる|着ている|着て|着た|着ました|かぶっています|かぶってます|かぶって|被っています|被って|かけています|かけてます|かけて|掛けています|掛けて|しています|してます|してる|している|履いています|はいています|履いて|はいて|つけています|つけて|持っています|もっています|持って|もって|持ってます|持ってる|持ちます|背負っています|締めています|している
!wear=着ていません|かぶっていません|かけていません|していません|持っていません|かけてない|着てない|持ってない
mieru=見えます|みえます|見える|みえる|見ます
tsukare=つかれました|疲れました|つかれた|疲れた|つかれています|疲れています|疲れてます|つかれてます|くたくた|疲れ|つかれ|へとへと|疲れて|つかれて|つかれまして|疲れまして
!tsukare=疲れていません|つかれていません|疲れてない|つかれてない|疲れていない|疲れてません|疲れませんでした|疲れません|つかれません
genki=元気|げんき|お元気
a:atsui=暑|熱|あつ|厚
a:samui=寒|さむ
a:nemui=眠|ねむ
atama=頭|あたま
gurai=ぐらい|くらい|ごろ|頃|ほど|位
kotoba=母国語|母語|言葉|ことば
yaita=焼いた|やいた|焼き|煮た
sagasu=探しています|さがしています|探して|探し中
mata=また
onaka=おなか|お腹
nodo=のど|喉
suita=すいた|すきました|空きました|空いた|すいています|すいて|ぺこぺこ|減った|減りました
kawaita=かわいた|かわきました|渇いた|渇きました|乾いた|乾きました|からから
daijoubu=大丈夫|だいじょうぶ|大丈夫だ|問題ありません|問題ない|もんだいない|構いません|かまいません|平気|へいき|じゅうぶん|充分|で十分|しかたない|仕方ない|しょうがない
kekkou=結構|けっこう
a:ureshii=嬉し|うれし
ureshii=最高|さいこう|絶好調
a:tanoshii=楽し|たのし
a:kanashii=悲し|かなし
shiawase=幸せ|しあわせ
byouki=病気|びょうき|風邪|かぜ
a:itai=痛|いた
maamaa=まあまあ|ぼちぼち|普通|ふつう|まずまず
a:isogashii=忙し|いそがし
hima=暇|ひま
yasumi=休み|お休み|やすみ|休日|休憩
shigoto=仕事|お仕事|しごと|職業
!shigoto=働いていません|はたらいていません|働いてない|働きません
hataraku=働いています|はたらいています|働いてます|働いて|働く|はたらく|勤めています|つとめています|働き
v:hataraku=働き|はたらき
taishoku=退職|退職しました|定年|引退|引退しました
mushoku=無職|仕事なし
shufu=主婦|主夫|しゅふ|専業主婦
kaisha=会社|かいしゃ|オフィス|事務所
unten=運転|運転しています|運転します|運転して
oshieru=教えています|教えて|教えます|おしえて|おしえています|教える
v:tsukuru=作り|つくり
tsukuru=作っています|作って|作る|つくっています|作ってます|焼いて
ryouri=料理|りょうり|料理して|料理しています|ご飯|食べ物
uru=売っています|売ります|売って
ie?=いえ
ie=家|おうち|お家|うち|自宅
ima=今|いま|只今
kyou=今日|きょう|本日
ashita=明日|あした
shukudai=宿題|しゅくだい|テスト|試験
gakkou=学校|がっこう|大学|高校|小学校|中学校|中学|小学|教室
byouin=病院|びょういん|クリニック
resutoran=レストラン|食堂|台所|キッチン
mise=店|お店|みせ|おみせ|ショップ
hatake=畑|はたけ|野菜を作ります
tenki=天気|お天気|てんき|いい天気|日
very=とても|とっても|素晴らしい|すばらしい|びっくりしました|びっくり|すごく|すごい|すごくすごく|めっちゃ|本当に|ほんとうに|本当|ほんとう|ほんと|かなり|大変|たいへん|超|結構いい|いつも|一番|いちばん|毎日|まいにち
bit=少し|すこし|ちょっと|少しだけ|ちょっとだけ|すこしだけ|もう少し
amari=あまり|あんまり|そんなに|全然|ぜんぜん|べつに|別に
mou=もう|まだ|もうすぐ|たぶん|多分|だいたい|約|きっと
all=全部|ぜんぶ|みんな|皆|全員|全部で|合わせて
takusan=たくさん|多い|おおい|いっぱいあり
yes=はい|うん|ええ|そうです|そう|そうそう|そうなんです|もちろん|オッケー|オーケー|ok|okay|yes|イエス|はいはい|その通り|そのとおり|そうですね|そうだね|そうですよ
no=いいえ|ううん|いや|違います|ちがいます|違う|ちがう|no|ノー|いえいえ|いいへ|いい絵|違いました|ちがうちがう
sorry=すみません|すいません|ごめんなさい|ごめん|失礼します
thanks=ありがとうございます|ありがとう|どうもありがとうございます|どうもありがとう|どうも|サンキュー|ありがとうございました|有難うございます|感謝
hello=こんにちは|こんにちわ|こんばんは|こんばんわ|おはようございます|おはよう|やあ|ハロー|はじめまして|初めまして|hello|hi
bye=じゃあまた|じゃあまたね|さようなら|またね|バイバイ|また明日|じゃあね|気をつけて|お気をつけて
yoroshiku=よろしくおねがいします|よろしくお願いします|よろしく|どうぞよろしくお願いします|どうぞよろしく|どうぞよろしくおねがいします|宜しくお願いします|よろしくお願いいたします
douzo=どうぞ|はいどうぞ
again=もう一度|もう一回|もういちど|もういっかい|もう1度|もう1回|もう一度お願いします|もう一度おねがいします
um=えっと|ええと|えーと|えと|あの|あのう|あのー|えー|あー|うーん|んー|んーと|ん|まあ|えっとね|あ|え|お|う|わあ|わー|へえ|ああ|じゃあ|では|じゃ|それでは|ずっと|なんか|と思います|とおもいます|思います|おもいます|かも|かもしれません|ほら|おお|はは|ハハハ|実は|じつは|うーんと|ご|一応|やっぱり|とりあえず|みたい|らしい|みたいです
nani=何|なに|なん
nanimo=何も|なにも|何でも|なんでも
nansai=何歳|何才|なんさい|おいくつ|難裁|何サイ
ikutsu=いくつ|何個|なんこ|いくつか
doko=どこ|どちら|どこら
dore=どれ|どっち
dare=だれ|だあれ|誰|どなた
ikura=いくら|おいくら|いくらぐらい|何コイン|なんコイン|何円|何ドル
dou=どう|いかが|どうやって
donna=どんな|どういう
itsu=いつ|何時|なんじ
naze=なぜ|どうして|なんで|何で
nannin=何人|なんにん|何名
nansatsu=何冊|なんさつ
nanshoku=何色|なにいろ|なんしょく
nango=何語|なにご
namae=名前|お名前|なまえ|おなまえ|ニックネーム
toiu=といいます|と言います|っていいます|って言います|ていいます|と申します|ともうします|と呼んでください|とよんでください|って呼んでください|って呼んで|と呼んで|とよんで|と言う|という|とよびます|と呼ばれています
toshi=年|とし|年齢|お年|ねんれい|歳は
tanjoubi=誕生日|たんじょうび|お誕生日
san=さん|ちゃん|くん|様|さま|先輩
kiku=聞きます|ききます|聞いて|きいて|聞いてもいい|聞く
ani=兄|お兄さん|おにいさん|お兄ちゃん|おにいちゃん|あに|兄貴|お兄|兄さん|にいさん|お兄様
ane=姉|お姉さん|おねえさん|お姉ちゃん|おねえちゃん|あね|姉さん|ねえさん|お姉
otouto=弟|おとうと|弟さん|おとうとさん
imouto=妹|いもうと|妹さん|いもうとさん|芋と
kyoudai=兄弟|きょうだい|ご兄弟|ごきょうだい|兄妹|姉弟|兄弟姉妹|鏡台|ご兄弟姉妹|きょうだいしまい|京大
otokokyoudai=男のきょうだい|男兄弟|男の兄弟|男きょうだい|おとこのきょうだい
onnakyoudai=女のきょうだい|女の兄弟|女兄弟|姉妹|しまい|女きょうだい|おんなのきょうだい
futago=双子|ふたご
hitorikko=一人っ子|ひとりっ子|ひとりっこ|一人子|1人っ子|一人っこ
hitorigurashi=一人暮らし|ひとり暮らし|ひとりぐらし|1人暮らし|独り暮らし
haha=母|お母さん|おかあさん|はは|ママ|母親|お母ちゃん|かあさん|歯は
chichi=父|お父さん|おとうさん|ちち|パパ|父親|とうさん
musuko=息子|むすこ|息子さん
musume=娘|むすめ|娘さん
kodomo=子ども|子供|こども|お子さん|子ども達|子どもたち|子供たち
otto=夫|主人|旦那|おっと|旦那さん|ご主人
tsuma=妻|つま|奥さん|家内|嫁|おくさん
mysobo=祖母|そぼ|祖父|そふ
sobo=おばあさん|おばあちゃん|ばあちゃん|お祖母さん|お婆さん|おばーさん
sofu=おじいさん|おじいちゃん|じいちゃん|お爺さん
oba=おばさん|おば|叔母|伯母|おばちゃん
oji=おじさん|おじ|叔父|伯父|おじちゃん
itoko=いとこ|従兄弟|従姉妹
ryoushin=両親|りょうしん|親|おや|ご両親
kazoku=家族|ご家族|かぞく|ごかぞく
inu=犬|いぬ|ワンちゃん
neko=猫|ねこ|ネコちゃん
pet=ペット|モンスター|怪獣|相棒|パートナー|仲間|なかま
tomodachi=友だち|友達|ともだち|お友だち|お友達|おともだち|友人|親友
hon=本|ほん|ノート|教科書
kaban=かばん|鞄|バッグ|バック|リュック|リュックサック|ランドセル|カバン|荷物|トートバッグ
megane=めがね|眼鏡|メガネ|目がね|目鏡
boushi=帽子|ぼうし|ハット|キャップ|コック帽|麦わら帽子|ぼーし|帽氏
fuku=服|ふく|洋服|着物|服装|衣装|上着|ユニフォーム
seifuku=制服|せいふく|征服
hakui=白衣|はくい
coat=コート|ジャケット|ブレザー|カーディガン|セーター|ベスト
suit=スーツ
shatsu=シャツ|ティーシャツ|tシャツ|ワイシャツ|タンクトップ|ブラウス
dress=ワンピース|ドレス
skirt=スカート
zubon=ズボン|パンツ|スラックス|オーバーオール|つなぎ
jeans=ジーンズ|ジーパン|デニム
kutsu=靴|くつ|シューズ|ブーツ|苦痛
socks=靴下|くつした|タイツ|ソックス
belt=ベルト
necktie=ネクタイ|タイを
apron=エプロン
scarf=スカーフ|マフラー|ショール|ストール|肩掛け
ribbon=リボン
kami=髪|かみ|髪の毛|かみのけ|毛|紙|神|髪型|神の毛|ヘア
twintail=ツインテール|おさげ|二つ結び|ふたつむすび|ポニーテール|三つ編み
hige=ひげ|髭|口ひげ|口髭|ちょびひげ
me=目|おめめ|瞳
se is=背が|せが|世が|背は|せは|背も|聖が
se=背|身長|しんちょう|背丈
kao=顔|かお
karada=体|からだ|身体
ude=腕|うで
kinniku=筋肉|きんにく|マッチョ|ムキムキ|むきむき|力持ち|ちからもち|力
a:takai=高|たか
a:hikui=低|ひく
a:nagai=長|なが|永
a:mijikai=短|みじか
a:ookii=大き|おおき
ookii=大きな|おおきな|でかい|デカい|大柄|巨大
a:chiisai=小さ|ちいさ|ちっちゃ|ちいさ
chiisai=小さな|ちいさな|小柄
a:yasashii=やさし|優し|易し
shinsetsu=親切|しんせつ
a:kawaii=かわい|可愛|可愛い
a:utsukushii=美し|うつくし
kirei=きれい|綺麗|美人|びじん
a:wakai=若|わか
a:furui=古|ふる
toshiyori=お年寄り|年寄り|老人|年上|おとしより|としより|年をとって|年を取って|高齢|シニア
futoi=太っています|太っている|太ってます|太ってる|太って|太った|ふとった|ふとっています|ぽっちゃり|ふくよか|丸い|まるい|でぶ|太っちょ
a:futoi=太|ふと
a:tsuyoi=強|つよ
a:yowai=弱|よわ
a:kowai=怖|こわ|恐
okoru=怒っています|怒って|おこっています|怒ってる|怒ってます|真面目|まじめ|厳しい
warau=笑っています|笑って|わらっています|笑顔|えがお|にこにこ|にこにこして|スマイル|笑ってます|笑ってる|笑います|微笑んで|ほほえんで|にっこり|ニコニコしています|にこにこしています
hage=はげ|禿げ|坊主|ぼうず|スキンヘッド|つるつる|はげています|ハゲてる
a:yasui=安|やす
a:atarashii=新し|あたらし
kakkoii=かっこいい|格好いい|カッコいい|ハンサム|イケメン|かっこよく
a:omoshiroi=面白|おもしろ
omoshiroi=変|へん
a:ii=い|良|よ
ii=いいな|よかった|良かった|いいよ|オーケーです
warui=悪い|わるい|だめ|ダメ|駄目|無理|むり|いや
iranai=いりません|いらない|要りません|要らない|入りません|やめます|やめておきます|やめて|買いません|いらないん|いいえいりません
sports=スポーツ|ジム|運動|筋トレ
onna=女の人|女性|おんなのひと|おんな|女|じょせい|女の方|女人|女の一|レディー|婦人
otoko=男の人|男性|男|おとこ|おとこのひと|だんせい|男の方|男の一
onnanoko=女の子|おんなのこ|少女|女子|女の子供
otokonoko=男の子|おとこのこ|少年|男子|坊や|男の子供
isha=医者|女医|お医者さん|お医者|医師|いしゃ|ドクター|石屋|歯医者
kangoshi=看護師|看護婦|かんごし|ナース|看護師さん|看護士
kagakusha=研究員|けんきゅうしゃ|科学者|かがくしゃ|博士|研究者|はかせ
sensei=先生|せんせい|教師|きょうし
kokku=コック|コックさん|料理人|りょうりにん|シェフ|調理師|板前|パン屋|パン屋さん|りょうりにん
keisatsu=警察官|警察|けいさつかん|けいさつ|警官|お巡りさん|けいかん|おまわりさん|婦警さん|ポリス|警備員
gakusei=学生|がくせい|大学生|だいがくせい|こうこうせい|ちゅうがくせい|しょうがくせい|生徒|中学生|小学生|高校生|留学生|学生さん|楽生
nouka=農家|農民|のうみん|のうふ|のうか|農夫|農業|農家の人|農園|のうぎょう
untenshu=運転手|うんてんしゅ|ドライバー
kaishain=会社員|かいしゃいん|サラリーマン|公務員|こうむいん|事務員
otherjob=弁護士|べんごし|歌手|かしゅ|はいゆう|しゃちょう|てんちょう|びようし|だいく|店員|てんいん|ぎんこういん|スタッフ|警備|俳優|写真家|カメラマン|通訳|翻訳者|主任|社長|店長|パイロット|消防士|軍人|兵士|漁師|美容師|理容師|アルバイト|バイト|フリーター|フリーランス|ダンサー|選手|薬剤師|建築家|ライター|記者|ガイド|保育士|銀行員|経営者|自営業|販売員|受付|秘書|営業|ミュージシャン|作家|画家|大工|デザイナー|プログラマー|エンジニア|技術者
shoppai=コーヒー牛乳
coffee?=紅茶
okane=お金|おかね|値段|ねだん|お値段|代金|料金
coin=コイン|円|ドル|元|ユーロ
sai=歳|才|さい|歳です?
satsu=冊|さつ|札
hai=杯
ko=個|つ|枚|本目|匹
iro=色|いろ
kai=貝|かい|貝殻
bubble=シャボン玉|泡|あわ|バブル
mizunonaka=水の中|みずのなか|お水の中
naka=中|なか|隣|となり|前|近く
v:naru=なり
naru=なる|なって
thing=雨|雪|風|海|山|川|花|空|木|星|月|日曜日|月曜日|火曜日|水曜日|木曜日|金曜日|土曜日|車|電車|バス|駅|電話|音楽|歌|映画|写真|公園|机|椅子|部屋|窓|紙飛行機|ボール|サッカー|野球|テニス|ゲーム|旅行|夏|冬|春|秋|朝|昼|夜|昨日|きのう|ペン|傘|時計|鳥|うさぎ|馬|牛|豚|ねずみ|色々|いろいろ|くるま|難しい|むずかしい|簡単|かんたん|おもちゃ|ピアノ|ケーキ|ピザ|ラーメン|すし|寿司|コーヒー|ビール|ワイン|牛乳|ミルク|バナナ|卵|チーズ|動物|どうぶつ
yasai=野菜|やさい|果物|くだもの
shizuka=静か|しずか|にぎやか|便利|べんり|有名|ゆうめい|大人|おとな|外国
a:hayai=早|速|はや
a:tooi=遠|とお
a:omoi=重|おも
kondo=今度|こんど
daremo=誰も|だれも
a:tsumaranai=つまらな
taisetsu=大事|大切|だいじ|たいせつ
kaku=書いています|書いて|書きます|書く
v:neru=寝|ね
imi=意味|いみ
kagetsu=か月|ヶ月|カ月|ヵ月|かげつ|箇月
v:iu=言い
iu=言う|言って|いって
han=半|半分|はんぶん
tarinai=足りません|足りない|たりません|たりない
a:oishii=おいし|美味し
x.lion=ライオン語|ライオンご
`;

  const KATA = /[ァ-ヶ]/g, hira = s => s.replace(KATA, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const POL = /(?:です|でした|でしょう|ます|ました|ません|ませんでした|ください|下さい|お願い(?:いたし|し)ます|おねがいします|ませんか)$/;
  const YES = 'yes|no|hello|thanks|sorry|bye|yoroshiku|douzo|again', INTER = new RegExp('^(?:' + YES + ')$');
  // 数：1 → いち・一・ひとつ・ひとり・いっさい・いっさつ・いっぱい・いっこ……
  const NUM = (() => {
    const D = [['ぜろ', 'れい'], ['いち'], ['に'], ['さん'], ['よん', 'し'], ['ご'], ['ろく'], ['なな', 'しち'], ['はち'], ['きゅう', 'く'], ['じゅう']], K = '〇一二三四五六七八九十', out = new Map(), put = (s, t) => { if (!out.has(s)) out.set(s, t); };
    const read = n => { if (n <= 10) return D[n]; if (n >= 100) return n === 100 ? ['ひゃく'] : []; const t = n / 10 | 0, o = n % 10, a = (t === 1 ? [''] : D[t]).map(x => x + 'じゅう'); return o ? a.flatMap(x => D[o].map(y => x + y)) : a; };
    const kan = n => (n <= 10 ? K[n] : n === 100 ? '百' : ((n / 10 | 0) === 1 ? '' : K[n / 10 | 0]) + '十' + (n % 10 ? K[n % 10] : ''));
    // 数词最后一拍的变化：いち → いっ、はち → はっ、じゅう → じゅっ
    const small = (r, set) => (/いち$/.test(r) ? r.replace(/いち$/, 'いっ') : /はち$/.test(r) ? r.replace(/はち$/, 'はっ') : /ろく$/.test(r) && set.six ? r.replace(/ろく$/, 'ろっ') : /じゅう$/.test(r) ? r.replace(/じゅう$/, 'じゅっ') : null);
    for (let n = 0; n <= 100; n++) {
      const t = 'num' + n + 'x'; put(kan(n), [t]);
      for (const r of read(n)) {
        if (!/^(?:に|し|ご|く|さん)$/.test(r)) put(r, [t]);
        for (const [w, tok, o] of [['さい', 'sai', {}], ['さつ', 'satsu', {}], ['こ', 'ko', { six: 1 }], ['はい', 'hai', { six: 1, h: 1 }], ['にん', 'nin', { no: 1 }], ['こいん', 'coin', {}], ['えん', 'coin', { no: 1 }]]) {
          put(r + w, [t, tok]); const s = !o.no && small(r, o); if (s) { put(s + (o.h ? 'ぱい' : w), [t, tok]); if (/じゅっ$/.test(s)) put(s.replace(/じゅっ$/, 'じっ') + (o.h ? 'ぱい' : w), [t, tok]); } if (o.h && /さん$/.test(r)) put(r + 'ばい', [t, tok]);
        }
      }
    }
    'ひとつ ふたつ みっつ よっつ いつつ むっつ ななつ やっつ ここのつ とお'.split(' ').forEach((s, i) => put(s, ['num' + (i + 1) + 'x', 'tsu']));
    [['ひとり', 1], ['ふたり', 2], ['よにん', 4], ['じゅうよにん', 14], ['二人', 2], ['一人', 1]].forEach(([s, n]) => out.set(s, ['num' + n + 'x', 'nin'])); [['はたち', 20], ['二十歳', 20], ['山菜', 3], ['救済', 9]].forEach(([s, n]) => out.set(s, ['num' + n + 'x', 'sai'])); [['みつ', 3], ['三つ', 3], ['四つ', 4], ['五つ', 5], ['六つ', 6], ['二つ', 2], ['一つ', 1], ['七つ', 7], ['八つ', 8], ['よつ', 4], ['いっぱい', 1]].forEach(([s, n]) => out.set(s, ['num' + n + 'x', s === 'いっぱい' ? 'hai' : 'tsu']));
    return out;
  })();
  let DICT = null, MAXLEN = 1; const COUNTRIES = new Set(['othercountry']), COLOURS = new Set('赤 青 黄色 緑 白 黒 茶色 ピンク 紫 灰色 オレンジ色 金 銀'.split(' '));
  // 词典第一次用的时候才展开：上面那张表 + 课程里的国家、语言、颜色、喝的、吃的、工作、名字
  function dict(E) {
    if (DICT) return DICT; const D = new Map(), put = (s, t) => { s = hira(s.toLowerCase()); if (s && !D.has(s)) D.set(s, t); };
    const own = (E && E.own) || {}, val = (k, more) => { for (const id in own[k] || {}) { if (/^isle/.test(id)) continue; const o = own[k][id], t = [k === 'name' || k === 'who' ? 'x_' + o.t : o.t]; if (k === 'country') COUNTRIES.add(o.t); [o.t, o.r].concat(o.ok || []).flat().forEach(s => s && put(s, t)); } for (const w in more || {}) more[w].split('|').forEach(s => put(s, [w])); };
    for (const l of LEX.split('\n')) {
      const m = /^(!|[avc]:)?([^=]+)=(.+)$/.exec(l.trim()); if (!m) continue; const t = m[2].split(' '), ws = m[3].split('|');
      if (m[1] === '!') ws.forEach(s => put(s, ['!' + t[0]]));
      else if (m[1] === 'a:') ws.forEach(s => { ['い', 'くて', 'く', 'かった', 'いの', 'そう', 'すぎます', 'すぎる', 'すぎ'].forEach(e => put(s + e, e === 'いの' ? [t[0], 'of'] : t)); ['くない', 'くありません', 'くなくて', 'くなかった', 'くはない', 'くはありません'].forEach(e => put(s + e, ['~' + t[0]])); });
      else if (m[1] === 'v:') ws.forEach(s => { ['ます', 'ました', 'たい', 'ましょう', 'ますね'].forEach(e => put(s + e, e === 'たい' ? [t[0], 'tai'] : t)); ['ません', 'ませんでした', 'たくない'].forEach(e => put(s + e, ['!' + t[0]])); });
      else ws.forEach(s => put(s, t));
    }
    // 颜色：赤・赤い・赤色・レッド，都是课程单子里的「赤」
    for (const [t, ws] of [['赤', '赤|あか|真っ赤|まっか|垢|レッド'], ['青', '青|あお|真っ青|ブルー|紺|水|あおう'], ['黄色', '黄|き|イエロー|木'], ['緑', '緑|みどり|グリーン|黄緑|見取り'], ['白', '白|しろ|真っ白|まっしろ|ホワイト|城'], ['黒', '黒|くろ|真っ黒|まっくろ|ブラック'], ['茶色', '茶|ちゃ|ブラウン'], ['ピンク', 'ピンク|桃'], ['紫', '紫|むらさき'], ['灰色', '灰|はい|グレー|ねずみ'], ['オレンジ色', 'オレンジ'], ['金', '金|きん|ゴールド'], ['銀', '銀|ぎん|シルバー']])
      for (const s of ws.split('|')) { const one = /^(?:黄|き|木|水|茶|ちゃ|灰|はい|オレンジ|桃|城|金|きん)$/.test(s); if (!one || s === '金') put(s, [t]); if (!/^(?:城|垢|見取り|あおう)$/.test(s)) ['色', 'いろ', '色い', 'いろい'].forEach(e => put(s + e, [t])); if (!one && s !== '紺') { put(s + 'い', [t]); put(s + 'いの', [t, 'of']); } if (/^[赤青白黒]$|^(?:あか|あお|しろ|くろ)$/.test(s)) { ['くない', 'くありません', 'くはない'].forEach(e => put(s + e, ['~' + t])); ['くて', 'く', 'かった'].forEach(e => put(s + e, [t])); } }
    put('金髪', ['金', 'kami']); put('白髪', ['白', 'kami']); put('しらが', ['白', 'kami']); put('黒髪', ['黒', 'kami']); put('茶髪', ['茶色', 'kami']);
    val('country', { 日本: 'ジャパン|東京|大阪|京都|北海道|沖縄|福岡|名古屋|二本', 中国: 'チャイナ|北京|上海|広州|中国大陸|シャンハイ|ペキン', 台湾: '台北|たいぺい', 韓国: 'ソウル|コリア|勧告', アメリカ: 'ニューヨーク|ハワイ|カリフォルニア|ロサンゼルス|usa|雨りか', イギリス: 'ロンドン|uk', フランス: 'パリ', オーストラリア: 'シドニー|メルボルン|オージー', ベトナム: 'ハノイ|ホーチミン|ベトナン', タイ: 'バンコク|たい', インドネシア: 'ジャカルタ|バリ|インドネシヤ', ブラジル: 'サンパウロ|リオ|ブラジール|ブラシル', メキシコ: 'メヒコ', ドイツ: 'ベルリン|どいつ', イタリア: 'ローマ|ミラノ|イタリヤ', スペイン: 'マドリード|バルセロナ|スペイ', カナダ: 'トロント|バンクーバー|かなだ', ロシア: 'モスクワ|ロシヤ', フィリピン: 'マニラ|フィリッピン', othercountry: 'スウェーデン|ノルウェー|デンマーク|フィンランド|アイスランド|アイルランド|フィジー|サモア|トンガ|ジャマイカ|ハイチ|ドミニカ|パナマ|アルジェリア|チュニジア|エチオピア|タンザニア|ウガンダ|セネガル|アフガニスタン|イラク|シリア|レバノン|ヨルダン|カタール|ドバイ|ウズベキスタン|カザフスタン|ジョージア|アルメニア|セルビア|クロアチア|スロバキア|スロベニア|リトアニア|ラトビア|エストニア|ルクセンブルク|ブータン|ブルネイ|スイス|オーストリア|ベルギー|ギリシャ|ハンガリー|ルーマニア|ブルガリア|チェコ|モンゴル|カンボジア|ラオス|ミャンマー|バングラデシュ|スリランカ|イスラエル|モロッコ|ケニア|ガーナ|キューバ|ベネズエラ|エクアドル|ボリビア|ウルグアイ|パラグアイ|コスタリカ|グアテマラ|マカオ|ヨーロッパ|アフリカ|アジア' });
    val('lang', { 日本語: 'ジャパニーズ|二本語', 英語: 'イングリッシュ|えいごう|英国語|映画語', 中国語: 'マンダリン|北京語|普通話', 韓国語: '勧告語|ハングル', スペイン語: 'スペイン後', otherlang: 'オランダ語|スウェーデン語|ギリシャ語|ポーランド語|ウクライナ語|トルコ語|ネパール語|マレー語|タガログ語|フィリピン語|モンゴル語|ペルシャ語|ベンガル語|台湾語|上海語|ミャンマー語|ヘブライ語' });
    val('drink', { お茶: '茶|緑茶|お茶お|ティー|紅茶|麦茶|落ちゃ', お水: '水|みず|ウォーター|冷たい水|水道水|見ず', ジュース: 'オレンジジュース|りんごジュース|ジュウス|ジュスー|十酢', お湯: '湯' }); val('food', { 魚: 'おさかな|お魚', りんご: 'アップル|リンコ|林檎', パン: '食パン|トースト|ぱーん', いちご: '苺|いちご', 肉: '肉|にく', ご飯: 'ごはん|おにぎり|米' }); val('kin'); val('who'); val('name');
    for (const id in own.job || {}) [own.job[id].t, own.job[id].r].concat(own.job[id].ok || []).flat().forEach(s => s && put(s, ['otherjob']));
    '山本 山口 山下 川口 川上 石川 石井 石田 森 森田 前田 上田 吉田 松本 井上 林 清水 池田 橋本 中川 小川 岡田 長谷川 青木 黒田 白石 赤井 木下 水野 石黒 高木 大木 三木 八木 一郎 二郎 三郎 小山 中山 中島 町田 金子 金田 黒木 青山 赤松 白川 大友 王 たなか 田中 佐藤 さとう 鈴木 すずき 高橋 山田 やまだ 中村 小林 木村 李 王 陳 朴 林 ゆい はると さくら けんた まゆみ ひろし じゅん こうじ りく えみ ゆうき たろう 太郎 花子 はなこ みか りさ みき ようこ けいこ だいき ゆうと みゆ あんな 健 美咲 みさき'.split(' ').forEach(s => { const k = hira(s); if (!D.has(k)) D.set(k, ['x_' + k]); });
    NUM.forEach((t, s) => { if (/^num/.test(t[0])) D.set(s, t); }); MAXLEN = Math.max(...[...D.keys()].map(s => s.length)); return DICT = D;
  }

  // 切词：花费最小的一条路。没学过的一整段算一个词（x_…）；一整串片假名不从中间切开
  function cutWords(s, E) {
    const D = dict(E), h = hira(s), n = h.length, best = Array(n + 1).fill(null), run = Array(n).fill(0); best[0] = { c: 0 };
    for (let i = 0; i < n;) { let j = i; while (j < n && /[ァ-ヶーa-z]/.test(s[j])) j++; if (j - i > 1) for (let k = i + 1; k < j; k++) run[k] = 1; i = j > i ? j : i + 1; }   // run[k]：k 前面不能切
    const inside = i => i < n && run[i], at = (i, j, c, t) => { const b = best[i].c + c + (inside(j) ? .6 : 0) + (inside(i) ? .6 : 0); if (!best[j] || b < best[j].c - 1e-9) best[j] = { c: b, from: i, t, s: h.slice(i, j) }; };
    for (let i = 0; i < n; i++) {
      if (!best[i]) continue; let m = /^\d+/.exec(h.slice(i)); if (m) { at(i, i + m[0].length, 1, ['num' + +m[0] + 'x']); continue; } m = /^[〇一二三四五六七八九十百]+/.exec(h.slice(i));
      if (m) { const t = NUM.get(m[0]); if (t) at(i, i + m[0].length, 1.02, t); }
      for (let j = Math.min(n, i + MAXLEN); j > i; j--) { const t = D.get(h.slice(i, j)); if (t && !(FUNC.test(t[0]) && /^[ァ-ヶー]+$/.test(s.slice(i, j)))) at(i, j, (j - i === 1 ? (/[ぁ-ん]/.test(h[i]) ? 1.12 : 1.02) : 1.0 - .02 * (j - i)) + (i && (INTER.test(t[0]) || t[0] === 'demo') ? .4 : 0), t); }
      for (let j = i + 1; j <= n && j - i <= 12; j++) { const w = h.slice(i, j); if (/\d/.test(w)) break; at(i, j, /^[ァ-ヶーa-z]+$/.test(s.slice(i, j)) ? 1.5 + .05 * (j - i) : 1.6 + .9 * (j - i) + (i && /[はがのをにもとで]/.test(h[i]) ? .6 : 0) + (/^[一-龯々]+$/.test(w) ? 0 : .9) * [...w].filter(c => /[一-龯]/.test(c) && (D.has(c) || NUM.has(c))).length, ['x_' + s.slice(i, j)]); }
    }
    const out = []; for (let j = n; j > 0; j = best[j].from) out.unshift({ t: best[j].t, s: best[j].s }); return out.flatMap(x => x.t.map((t, i) => ({ t, s: i === x.t.length - 1 ? x.s : '' })));
  }
  const FUNC = /^(?:num\d+x|is|wo|ni|of|to|mo|de|e|ka|ne|kara|made|san|um|desu|da|shi|dake)$/;   // 片假名写的「ニコ」「チャン」是名字，不是「二个」「ちゃん」
  const isN = t => /^num\d+x$/.test(t), END = /^(?:desu|da|kudasai|onegai|janai)$/, PART = /^(?:is|wo|ni|of|to|mo|de|e|kara|made)$/, TOPIC = /^(?:watashi|we|sochira|kyou|ima|kore|sore|are|anohito|lion|um|very|bit|amari|mou|ie)$/;
  // 一小句的记号：看前后把说不准的定下来，再把「不」挪到它管的词前面，礼貌的说完整了加 pol
  function clause(ws) {
    let a = ws.filter((w, i, l) => w.t !== 'um' || w.s === 'ご' || l.length === 1).map(w => ({ t: w.t, s: w.s })); const next = i => (a[i + 1] || {}).t || '', prev = i => (a[i - 1] || {}).t || '', alone = i => !next(i) || /^(?:desu|ka|ne|kudasai|onegai|da|wo)$/.test(next(i));
    a.forEach((w, i) => {
      if (w.t === 'ni' && (!i && alone(i) || isN(prev(i)) && (alone(i) || /^san$/.test(next(i))))) w.t = 'num2x'; else if (w.t === 'san' && (!i || isN(prev(i)))) w.t = 'num3x'; else if (w.t === 'um' && w.s === 'ご' && alone(i)) w.t = 'num5x'; else if (w.t === 'shi' && !i && alone(i)) w.t = 'num4x';
      if (w.t === 'hito?') w.t = isN(prev(i)) ? 'nin' : COUNTRIES.has(prev(i)) || /^x_/.test(prev(i)) ? 'jin' : 'hito'; if (w.t === 'ikutsu' && COLOURS.has(prev(i))) w.t = 'kutsu';   // 茶色いくつ：くつ，不是いくつ if (w.t === 'coffee?') w.t = 'お茶';
      if (w.t === 'ka' && i && next(i) && !/^(?:desu|ne|pol|da|ka)$/.test(next(i))) w.t = 'to';   // パンか魚
      if (w.t === 'ie?') w.t = PART.test(next(i)) && next(i) !== 'mo' ? 'ie' : 'no'; if (w.t === 'tsu') w.t = 'ko'; if (w.t === '紺') w.t = '青';
    });
    if (a.length === 2 && a[0].s === '今日' && a[1].s === 'は') return ['hello'];   // こんにちは 常被写成「今日は」
    a = a.filter((w, i) => !(w.s === 'な' && next(i)));   // 強そうな人
    a = a.flatMap((w, i) => (w.t === 'desu' && w.s === 'なんです' && (!i || PART.test(prev(i))) ? [{ t: 'nani', s: '' }, { t: 'desu', s: 'です' }] : [w]));   // 名前はなんですか：なん 是「什么」，不是「なんです」
    a = a.filter((w, i) => !(w.t === 'hon' && isN(prev(i)))); const out = []; let pol = false, verb = false;
    for (const w of a) {
      let t = w.t; const c = t[0]; if (POL.test(w.s)) { pol = true; if (!/^(?:desu)$/.test(t)) verb = true; } if (t === 'janai') { let k = out.length - 1; while (k > 0 && (PART.test(out[k]) || out[k] === 'of' || out[k] === 'sai' || out[k] === 'nin' || out[k] === 'jin' || out[k] === 'very')) k--; out.splice(Math.max(k, 0), 0, 'not'); if (!/^desu/.test(((a[a.indexOf(w) + 1]) || {}).t || '')) out.push('desu'); if (/せん/.test(w.s)) pol = true; continue; }
      if (c === '~') { t = t.slice(1); let k = out.length; if (out[k - 1] === 'very' || out[k - 1] === 'amari' || out[k - 1] === 'bit') k--; out.splice(k, 0, 'not'); out.push(t); if (/せん/.test(w.s)) pol = verb = true; continue; }
      if (c === '!') { t = t.slice(1); let k = out.length - 1; while (k >= 0 && (PART.test(out[k]) || /^(?:amari|mou|very|bit|nanimo|dake)$/.test(out[k]))) k--; if (k >= 0 && !TOPIC.test(out[k])) { while (k > 0 && (out[k] === 'nin' || out[k] === 'jin')) k--; out.splice(k, 0, 'not', ); } else out.push('not'); out.push(t); continue; }
      out.push(t);
    }
    if (/^(?![^ ]*語 )[^ ]+ (?:is|wo) bit$/.test(out.join(' '))) return ['pass'];   // 「…はちょっと…」：没说完、不想说
    for (let k = out.length - 1; k > 0; k--) if (out[k] === out[k - 1] && !isN(out[k])) out.splice(k, 1);   // すごい、すごい
    if (pol) { if (verb && !/desu/.test(out[out.length - 1])) { const k = /^(?:ka|ne)$/.test(out[out.length - 1]) ? out.length - 1 : out.length; out.splice(k, 0, 'masu'); } out.push('pol'); }
    return out;
  }
  // 听到的一整句 → 一小句一小句。没有标点也能断：「です・ます・ください」说完就断，はい・いいえ 自己算一句
  function split(raw, E) {
    let s = String(raw == null ? '' : raw).normalize('NFKC').toLowerCase().replace(/[{}「」『』"“”'’()（）・*_~]/g, '').replace(/[〜～]/g, 'ー').replace(/(?:\.{2,}|…)+/g, ',').replace(/[、,]+/g, ',').replace(/[。.!！;:]+/g, '|').replace(/[?？]+/g, '?|').replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d)\s+(?=\d)/g, '$1,').replace(/([^\x00-\x7f])\s+(?=[^\x00-\x7f])/g, '$1,').replace(/\s+/g, '');
    const out = [];
    s.split('|').forEach((seg, si) => {
      const q = /\?/.test(seg), key = si + ':' + seg, cl = []; let cur = [], closed = false; const flush = () => { if (cur.some(w => w.t !== 'um') || (cur.length && !cl.length)) cl.push(cur); cur = []; closed = false; };
      seg.replace(/\?/g, '').split(',').forEach(chunk => {
        if (closed || (cur.length && /^(?:sai|ne|desu|da|de)$/.test(cur[cur.length - 1].t)) || (cur.length > 2 && cur.some(w => w.t === 'is') && !PART.test(cur[cur.length - 1].t) && /は|が/.test(chunk)) || (cur.length && cur.every(w => INTER.test(w.t) || w.t === 'um') && cur.some(w => w.t !== 'um'))) flush();
        if (!chunk) return; let ws = cutWords(chunk, E);
        ws.forEach((w, i) => {
          const nx = ws[i + 1] || {}; if (w.t === 'ie?' && !(nx.t && PART.test(nx.t))) w = { t: 'no', s: w.s }; const t = w.t, tail = /^(?:ne|ka|desu|da)$/.test(t) && cur.length, but = closed && (t === 'shi' || t === 'kara' || (t === 'is' && /^が$/.test(w.s)));
          if (but) { flush(); return; } if (t === 'demo') { if (cur.length && !(cur.length === 1 && cur[0].t === 'nani')) flush(); return; }
          if (INTER.test(t) && !(t === 'yes' && cur.length && !closed && nx.t)) { if (cur.some(x => x.t !== 'um')) flush(); cur.push(w); closed = true; return; }
          if (closed && !tail) flush(); cur.push(w); if (END.test(t) && !/^(?:is|ka|ne)$/.test(nx.t || '') || /^[!~]/.test(t) && !/^(?:desu|ka|ne|hito|of)$/.test(nx.t || '') && t[0] === '!' || (POL.test(w.s) && t !== 'hanasu?')) closed = true;
        });
      });
      flush(); const said = cl.map(clause);
      // 「はい、だれですか？」：问回来了，はい 不算回答；「仕事、はい。」：跟在半句后面的 はい 也不算
      said.forEach((w, i) => { if (w[0] === 'yes' && w.length === 1 && (said[i + 1] && E.ask.test(said[i + 1].join(' ')) && !/(?:^| )(?:aru|morau|ii)(?= )/.test(said[i + 1].join(' ')) || said[i - 1] && !/^(?:um|yes|hello|sorry|thanks)$/.test(said[i - 1][0]))) w[0] = 'um'; });
      said.forEach((c, i) => { const w = c.filter((x, k, l) => !(x === 'um' && l.length > 1)); if (!w.length) return; const t = w.join(' '); if (t === 'um' && cl.length > 1) return; out.push(piece(t, E, (q && i === cl.length - 1) || false, key)); });
    });
    return out;
  }
  // 和引擎里那个一样的一小句
  function piece(c, E, q, seg) { const w = c.split(' '), k = w.filter(x => !E.e.fill.test(x)); return { c, b: k.length ? k.join(' ') : c, s: c, w, q, seg, ask: E.ask.test(c) }; }

  /* ==================== 耳朵 ==================== */
  B.ear = {
    min: 3, split,   // 记号不少于三个才算「一句」：「学生です」是 gakusei desu pol，算一句；「学生」「9歳」「赤いの」不算
    fix: [], cut: '(?!)', open: /(?!)/, hold: /(?!)/, lead: /(?!)/, prone: /(?!)/, name: '(?!)', iam: '(?!)',
    fill: /^(?:um|pol|masu|desu|da|ne|san|mou|very)$/,
    ask: '(?:^| )(?:ka|nani|nansai|ikutsu|doko|dore|dare|ikura|dou|donna|itsu|naze|nannin|nansatsu|nanshoku|nango)(?= |$)',
    mine: '^(?:watashi|we)(?: (?:is|mo|of|ni))?(?= )|(?:^| )(?:watashi|we) of (?!tomodachi)|(?:^| )(?:chichi|haha|ani|ane|otouto|imouto|musuko|musume|otto|tsuma|mysobo|tomodachi|ryoushin)(?: (?:is|mo))(?= )|(?:^| )(?:kudasai|hoshii|onegai|suki|tai|kau)(?= |$)|(?: |^)ni naru(?= |$)|(?:^| )(?:kodomo|onnanoko|otokonoko|sobo|sofu) (?:is )?num\\d+x nin',
    none: /(?:^|[ |])(?:mo|all) (?:[^|]* )?(?:iranai|not )/, neg: /^(?:no|not)$/, negGap: /^(?:is|of|wo|very|jin|num\d+x)$/,
    glue: ['yes', 'no', 'hello', 'thanks', 'sorry', 'bye', 'yoroshiku', 'douzo', 'again', 'onegai', 'ii', 'very ii', 'dontknow', 'sorry again', 'um'],
    small: /^(?:is|wo|ni|of|to|mo|de|e|ka|ne|kara|made|dake|desu|da|masu|pol|um|san|very|bit|mou|watashi|we|sochira|kore|sore|are|kono|yes|no|not|onegai|kudasai|thanks|hello|sorry|yoroshiku|douzo|bye|again|dontknow|shi|suru|nani)$/,
  };

  /* ==================== 词 ==================== */
  const SIS = 'ane|imouto|onnakyoudai', BRO = 'ani|otouto|otokokyoudai', nums = {}; for (let i = 0; i <= 100; i++) nums['n.' + i] = 'num' + i + 'x';
  const JOBS = 'isha|kangoshi|kagakusha|sensei|kokku|keisatsu|gakusei|nouka|untenshu|kaishain|otherjob';
  B.cls = {
    COUNTRY: { own: 'country', more: { 'x.other': 'othercountry' } },
    LANG: { own: 'lang', more: { 'x.lang': 'otherlang' } },
    SIB: { more: { 'kin.sister': SIS, 'kin.brother': BRO, 'kin.sib': 'kyoudai|futago' } },
    FAM: { more: { 'kin.mother': 'haha', 'kin.father': 'chichi', 'kin.other': 'mysobo|ryoushin|musuko|musume|kodomo|otto|tsuma|sobo|sofu|oba|oji|itoko|akachan' } },
    N: { own: 'n', more: nums },
    COLOUR: { own: 'colour', more: { 'colour.white': '白', 'colour.black': '黒', 'colour.brown': '茶色', 'colour.pink': 'ピンク', 'colour.purple': '紫', 'colour.grey': '灰色|銀', 'colour.orange': 'オレンジ色', 'colour.gold': '金' } },
    DRINK: { own: 'drink' },
    FOOD: { own: 'food', more: { 'x.food': 'いちご|肉|ご飯' } },
    JOB: { more: { 'job.any': JOBS } },
    WHO: { more: { 'who.woman': 'onna|onnanoko|haha|sobo|oba', 'who.man': 'otoko|otokonoko|chichi|sofu|oji' } },
  };
  // 学过的记号（「说说看」那种随便说的，要大半是认得的词）
  B.cls.VOC = { more: { 'v.all': [...new Set(LEX.split('\n').map(l => (/^(?:!|[avc]:)?([a-z ]+)=/.exec(l.trim()) || [])[1]).filter(Boolean).flatMap(x => x.split(' ')))].concat('nin', 'jin', 'satsu').join('|') } };

  /* ==================== 几类常用的句型（对着记号写） ==================== */
  const t = x => '(?:^| )(?:' + x + ')(?= |$)', KIN = 'ani|ane|otouto|imouto|haha|chichi|otto|tsuma|musuko|musume|kodomo|mysobo|sobo|sofu|oba|oji|tomodachi|anohito|kyoudai|sensei|inu|neko|ryoushin';
  const ME = '(?:(?:watashi|we|uchi|sore|kore|kyou|ima|ie)(?: of)?(?: (?:is|mo|de))? |hello |mou |bit |dake )*', OTHER = '^(?:watashi of )?(?:' + KIN + ')(?: of (?:namae|toshi|kuni|shigoto))? (?:is|mo) ';   // 说的是别人
  // 挑一样东西（颜色、喝的、吃的）：说到那个词就算，除非是在说别的事
  const pick = (c, bag) => ({ pat: ['<' + c + '>'], asks: ['(?:aru|morau|kudasai|onegai|dekiru|ii)(?: desu| masu)? ka'], hear: [], val: c,
    no: [c === 'COLOUR' ? '(?!)' : 'of iro', t('thing|kuru|umare|jin|sumu|wear|gakusei|taberu ka|naze|dontknow|dou|coin|kami|suru ka|wakaru|samui|atsui|warui|dame'), '^(?:watashi|haha|chichi|tomodachi|anohito) of ', '^(?:kore|sore|are) is ', OTHER, '(?:^| )is (?:very |bit )?(?:takai|yasui|ookii|chiisai|furui|atarashii)(?= |$)', t('nanshoku|nani|doko|ikura|dare|iru'), 'not suki', '^oishii [^ ]+ desu', '(?:<DRINK>|<FOOD>|<COLOUR>) is (?:very )?(?:<COLOUR>|kirei|atsui|samui)', '(?:^| )aru(?! (?:masu )?ka)(?= |$)'].concat(c === 'COLOUR' ? ['<COLOUR> (?:of |iro )?(?:' + 'お茶|ジュース|お水|りんご|kutsu|megane|neko|inu|me|hon|fuku|boushi' + (bag ? '' : '|kaban') + ')(?= |$)'] : c === 'DRINK' ? ['naka'] : []) });
  const ADJ = LEX.split('\n').map(l => (/^a:([a-z]+)=/.exec(l) || [])[1]).filter(Boolean).join('|');
  // 「可以吗」的回答：行、不行、有点贵、那就算了
  const DEAL = [t('daijoubu|kekkou|iranai|tarinai'), 'not okane', '^(?:yes|no|thanks|onegai|kudasai|douzo|wakaru)(?= |$)', '^(?:bit |very |kore |sore |is |de |not |num\\d+x |ko |coin |hai |mo )*(?:ii|takai|yasui|warui|kau|suru|ookii|chiisai|kudasai|onegai|okay|morau|nomu)(?= |$)', '^(?:bit|amari)(?: (?:desu|pol|ne|is))*$'];
  const NOTHANKS = '^pass$|^(?:no |bit |sore |mou |all |is |kyou |mo )*(?:daijoubu|kekkou|iranai|ii(?= (?:desu|pol)))|' + t('iranai|kekkou') + '|^not (?:nomu|taberu|kau|hoshii)|^mata (?:kuru|iku|kondo)';
  // 问价钱
  const PRICE = { pat: [t('ikura'), '(?:^| )okane(?: is)?(?: (?:ikura|nani|dou|ikutsu))(?= |$)', '(?:^| )of okane(?: is)?(?: pol)?$', '^(?:kore |sore |of |is |all )*okane(?: is)?(?: pol| desu ka(?: pol)?)?$', '(?:^| )okane (?:wo )?(?:oshieru|kiku)'], patq: ['^okane(?: desu)?$'], no: ['^okane desu(?: pol)?$', '<N> coin', '(?:^| )okane is (?:not )?aru', '^watashi of okane'], ask: 1, short: ['ikura', 'okane is'] };
  // 问它什么都行：问的话里要有内容，光一句「何ですか」不算
  const ASKW = '(?:nansai|ikutsu|doko|dare|donna|itsu|nannin|nango|nanshoku|nani|dou|dore)';
  const ANYASK = ['^(?:lion )?(?:namae|toshi|kuni|shusshin|shigoto|kazoku|kyoudai|ie|<SIB>|<FAM>|tanjoubi|suki (?:iro|ryouri|taberu mono|taberu|nomu mono|<FOOD>|<DRINK>)) is$', 'nansai ni naru', '(?:^| )itsu (?:ni )?[^ ]+ masu ka', t(ASKW + '(?: [^ ]+)* (?:kuru|iru|aru|sumu|dekiru|hanasu|taberu|nomu|suki|suru|namae|hito|shigoto|umare|ii)'), t('(?:namae|toshi|kuni|shusshin|ie|shigoto|kazoku|kyoudai|tomodachi|tanjoubi|suki|iro|anohito|lion|sochira|kore|koko|<SIB>|<FAM>)(?: [^ ]+)* ' + ASKW), '(?:^| )(?:nansai|nannin|nango|dare)(?: (?:desu|of|kara))+(?: ka)?(?: pol)?$', '(?:^| )doko (?:kara|ni|de|of)(?= |$)', '^(?!watashi )[^ ]+ of (?:namae|toshi|kuni|shigoto|kazoku|<SIB>) is(?: pol)?$', '^(?!(?:ii|yes|no|dontknow|wakaru|daijoubu|nani|dou|dore|sou|kore|sore|watashi|again)(?= ))(?:[^ ]+ )*(?:[^ ]+) (?:desu|masu|iru|aru) ka(?= |$)', '(?:^| )(?:namae|toshi|kazoku|kuni|shigoto|kyoudai|ie)(?: of [^ ]+)? wo (?:oshieru|kiku)', '^sochira is$', '^(?:lion|sochira)(?: san)? is$'];
  const NOTASK = '^(?!(?:dare|nansai|nannin|doko|ikutsu|sochira) )[^ ]+ desu(?: pol)?$';
  const ANYASKQ = ['^(?:(?:lion|sochira|anohito|tomodachi)(?: of)? )?(?:namae|toshi|kuni|shusshin|shigoto|kazoku|kyoudai|ie|<SIB>|<FAM>|tomodachi|lion|sochira|tanjoubi|suki iro)(?: is)?$', '^(?:[^ ]+ )+(?:suki|iru|aru|dekiru|kuru|tsukare|genki|isogashii|desu)(?: masu| pol| desu)*$', '^(?:genki|tsukare|isogashii|suki)(?: masu| desu| pol)*$'];

  /* ==================== 画（看一看）：assets/people2d 里的人，每一样都是对着画写的 ==================== */
  const NEAR = ['^(?:anohito|onna|otoko|onnanoko|otokonoko|kore|kami|se|fuku|boushi)(?= )', t('hito')];
  const adj = x => '(?:^|(?<!not) )(?:' + x + ')(?= |$)';
  const TALL = ['(?:^| )(?<!not )se (?:is )?(?:very |bit )*takai', '^(?:anohito is |otoko is |onna is |very )*(?:takai|ookii)(?: (?:hito|otoko|onna|desu|pol|ne))*$', '(?:^| )karada is (?:very )?ookii'];
  const SEE = { tall: { id: 'tall', pat: TALL, no: ['not se ', 'okane'], short: ['se is takai', 'se takai', 'takai', 'ookii'], fix: '2.4', can: 'look' },
    glad: { id: 'mood', pat: [adj('tsuyoi|yasashii|shinsetsu|kawaii|utsukushii|kirei|warau|genki|kakkoii|ureshii|tanoshii|shiawase'), '(?:^| )ii (?:hito|onna|otoko|onnanoko|otokonoko|sensei|isha|kao)(?= |$)'], no: ['kami is (?:very )?(?:kirei|utsukushii|kawaii)', '(?:kirei|kawaii) (?:of |da )?(?:fuku|dress|boushi)'], short: ['yasashii', 'kawaii', 'warau', 'kirei', 'genki'], fix: '2.4', can: 'look' } };
  const WOMAN = { id: 'who', pat: [t('onna')], no: ['not onna'], short: ['onna', 'onna hito'], fix: '2.3', can: 'who' }, MAN = { id: 'who', pat: [t('otoko|oji')], no: ['not otoko'], short: ['otoko'], fix: '2.3', can: 'who' };
  const hair = (cols, len) => { const w = cols + (len ? '|' + len : ''); return { id: 'hair', hue: w, pat: ['(?:^| )(?:' + w + ')(?: (?:of|de|ne))? kami(?= |$)', /nagai/.test(w) && /mijikai/.test(w) ? 'kami is (?:not |very |amari )*(?:nagai|mijikai)' : '(?!)', '(?:^| )kami (?:of )?(?:iro )?(?:is |mo |de )*(?:very |bit )*(?:' + w + ')(?= |$)'], short: [], fix: '2.4', can: 'look' }; };
  const job = (words, also) => ({ id: 'job', pat: [t(words)].concat(also || []), no: ['not (?:' + words + ')', '(?:' + words + ') ni iku'], short: words.split('|'), fix: '2.5', can: 'job' });
  // 穿的、戴的：说到这样东西就算；说了颜色，颜色要对
  const wear = (id, items, cols, o) => Object.assign({ id, wear: items, cols, fix: '1.4', can: 'look' }, o || {});
  const CLOTHES = 'fuku|seifuku';
  // reads：每一样能念的那句（先放教过的词就说得出来的），也是第三次没声音时给他念的
  const HUES = { white: '白', black: '黒', brown: '茶色', pink: 'ピンク', purple: '紫', grey: '灰色|銀', orange: 'オレンジ色', gold: '金', red: '赤', blue: '青', yellow: '黄色', green: '緑' };
  const LIE = L => {
    const ok = {}, out = [], job = L.facts.find(f => f.id === 'job'); L.facts.forEach(f => f.wear && f.wear.split('|').forEach(w => { const h = f.cols ? f.cols.split('|') : Object.keys(HUES); ok[w] = (ok[w] || []).concat(h); }));
    for (const w in ok) { const no = Object.keys(HUES).filter(h => !ok[w].includes(h)).map(h => HUES[h]).join('|'); if (no) out.push('(?<!not )(?:' + no + ')(?: of)? ' + w + '(?= |$)', '(?:^| )' + w + ' (?:of iro )?is (?:very )?(?:' + no + ')(?= |$)'); }
    const none = ['boushi', 'megane', 'hige', 'kaban', 'necktie', 'ribbon', 'hakui'].filter(w => !ok[w] && !L.facts.some(f => (f.pat || []).join().includes(w))); if (none.length) out.push('(?<!not |not [^ ]+ )(?:' + none.join('|') + ')(?! is not)(?= |$)');
    const h = L.facts.find(f => f.id === 'hair'), bad = (h && h.hue ? Object.values(HUES).concat('nagai', 'mijikai').filter(x => !h.hue.split('|').some(y => x.split('|').includes(y))) : ['nagai']).join('|'); if (bad) out.push('(?<!not )(?:' + bad + ')(?: of)? kami(?= |$)', '(?:^|(?<!not) )kami is (?:very )?(?:' + bad + ')(?= |$)'); if (!h || !/nagai/.test(h.hue || '')) out.push('twintail');
    out.push('(?:^| )(?:thing|inu|neko|ie|machi|<DRINK>|<FOOD>)(?= (?:desu|is|of)(?= |$))');
    { const no = JOBS.split('|').filter(j => !(job ? job.pat.join('|') : 'sensei' + (L.id === 'l.girl' ? 'gakusei' : '')).includes(j)); out.push('(?:^|(?<!not) )(?:' + no.join('|') + ')(?= |$)'); }
    return out.length ? '|' + out.join('|') : '';
  };
  const look = (id, who, bg, facts, reads) => ({ id, part: 'look', pic: { who, bg }, need: 3, near: NEAR, facts: Object.keys(reads).map(k => Object.assign({}, facts.find(f => f.id === k), { read: [reads[k]] })), read: Object.values(reads).slice(0, 3) });

  B.mon = { springlion: {
    stage: 1, upTo: '2.5', lv: 16, ownNeed: 5, voice: 'm',
    rumour: [{ t: 'あ！あれは何ですか？とても大きいです！髪が長いです！', m: 'rumour' }],
    hello: [{ t: 'こんにちは！フォームライオンです。', m: 'hello' }],
    // 它自己的事：你问了它才说，记下来，三声呼唤时用得上
    facts: {
      age: { t: 'わたしですか？90歳です！', m: 'f.age', ask: [t('nansai|toshi|tanjoubi|ikutsu')], tell: ['^(?!watashi ).*num90x', '^(?!watashi ).*toshiyori'], read: '90歳です。' },
      from: { t: 'わたしですか？水の中から来ました！', m: 'f.from', ask: ['(?:^| )(?:doko|kuni|shusshin|sumu|umare)(?= |$)', '(?:^| )ie(?= |$)', '<COUNTRY>'], tell: ['(?:mizunonaka|お水(?: of naka)?)(?: (?:kara|ni|de|desu|is)|$)'], read: '水の中から来ました。' },
      kin: { t: '姉が3人います！', m: 'f.kin', ask: ['<SIB>', '<FAM>', t('kazoku|nannin')], tell: ['(?:^| )(?:ane|onnakyoudai|kyoudai)(?= )(?!.*not)'], read: '姉が3人います。' },
      speak: { t: '日本語とライオン語ができます！ガオー！', m: 'ja.f.speak', ask: ['<LANG>', t('nango|hanasu|dekiru')], tell: ['日本語', 'x\\.lion'], read: '日本語ができます。' },
      name: { t: 'フォームライオンといいます。もう友だちですね！', m: 'f.name', ask: [t('namae|dare')], tell: [t('lion')], read: 'フォームライオンです。' },
      how: { t: '元気です！ありがとうございます！', m: 'f.how', ask: [t('genki|tsukare|isogashii|atsui|daijoubu|nemui|onaka|dou')] },
      colour: { t: '青です！水の色です！', m: 'ja.f.colour', ask: [t('nanshoku|iro'), '<COLOUR>'], tell: ['青'], read: '青です。' },
      eat: { t: '魚です！魚をおねがいします！', m: 'ja.f.eat', ask: [t('taberu|nomu|suki'), '<FOOD>', '<DRINK>'], tell: ['魚'], read: '魚です。' },
      job: { t: 'わたしはライオンです！とても忙しいです！', m: 'f.job', ask: [t('shigoto|lion|hataraku')], tell: [t('isogashii')], read: 'とても忙しいです。' },
    },
    any: { t: 'わたしですか？ははは！わかりません！', m: 'f.any' },
    girl: { t: 'わたしの友だちです。とてもやさしいです！', m: 'f.girl' },

    /* ---------- 三问 ---------- */
    q: [
      { id: 'q.name', part: 'q', say: { t: 'お名前は？', m: 'q.name' }, re: { t: 'お名前は何ですか？', m: 'q.name' }, take: ['tell.name'],
        pat: ['^(?:hello |watashi (?:is |mo )?|watashi of |namae (?:is )?|de |ie )*(?:x_[^ ]+ ?)+(?:san )?(?:(?:toiu|desu|da|masu|kudasai|pol|to|is|ne)(?: |$))*$', '(?:^| )(?!(?:nani|is) )[^ ]+(?: of)? toiu(?= |$)', '^(?:watashi of )?namae is (?!nani|ii|aru|not|dontknow|desu|very|yes|no|um|again)[^ ]+(?: desu| pol|$)'],
        no: [t('nani|dou|doko|dare|kuru|suki|iru|aru|wo|thing|tai'), '^x_[^ ]*(?:しい|かった)(?= |$)', '^x_[^ ]*(?:ます|ません|ました|たい|でしょう|ない|すぎ)(?= |$)', '(?:^| )namae is (?:very |bit |not )*(?:' + ADJ + '|taisetsu|bit|ii|<COUNTRY>|<N>)'], no2: '(?:^| )(?:' + KIN + ') of namae', short: ['x_[^ ]+(?: x_[^ ]+)?'], near: ['yoroshiku', 'hajimemashite'], back: { t: 'はじめまして！よろしくおねがいします！', m: 'b.name' }, read: ['{NAME}です。', '{NAME}といいます。', 'わたしの名前は{NAME}です。'], own: true, role: 'name', fix: '0.1', can: 'name' },
      { id: 'q.from', part: 'q', say: { t: 'どこから来ましたか？', m: 'q.from' }, re: { t: 'お国はどちらですか？', m: 'ja.q.from.re' }, take: ['tell.from'],
        pat: ['^(?:chiisai |ookii |kirei |(?:watashi|we|kuni|shusshin|kazoku|ie|umare)(?: of)?(?: (?:kuni|shusshin|kazoku|ie))?(?: (?:is|mo|de))? |machi |koko |very |bit )*(?:x_[^ ]+ (?:of |to )?)?<COUNTRY>(?: (?:jin|kara|kuru|umare|shusshin|of|hito|is|de|ni|sumu|ne|kuni|x_[^ ]+|machi|chiisai|ookii|kirei|naka|<COUNTRY>|desu|masu|pol|da|naka|mo|to|san|aru))*$', '^(?:watashi (?:is |mo )?)?x_[^ ]+(?: (?:of|to|machi|x_[^ ]+))* (?:kara(?: (?:kuru|desu|pol)|$)|shusshin|umare|ni sumu|jin)', '(?:^| )<COUNTRY> (?:kara (?:kuru|desu|pol)|de umare|shusshin|ni sumu)'],
        no: [t('suki|iku|hanasu|dekiru|benkyou|taberu|ka|tomodachi|ryouri|shigoto is'), '<LANG>', OTHER, '^sochira', '^<COUNTRY> is (?!watashi)', '^not <COUNTRY>'], val: 'COUNTRY', near: [t('kuni|machi|shusshin|sumu|kuru')], back: { t: 'わあ！いいですね！', m: 'b.good' }, read: ['{COUNTRY}から来ました。', '{COUNTRY}です。', 'わたしは{COUNTRY}から来ました。'], own: true, role: 'from', fact: 'from', fix: '0.2', can: 'from' },
      { id: 'q.kin', part: 'q', say: { t: 'ごきょうだいはいますか？', m: 'q.kin' }, re: { t: 'お兄さんはいますか？妹さんはいますか？', m: 'ja.q.kin.re' }, take: ['have.kin', 'have.not'],
        pat: ['<SIB>', t('hitorikko'), 'not num1x nin mo iru', 'not daremo iru', '^(?:' + ME + ')not iru', '^(?:' + ME + ')(?:<N> nin |takusan )?iru(?: masu| pol)*$', '^' + ME + 'not aru(?: masu| pol| desu)*$', '^(?:watashi )?dake(?: desu| pol)*$', '^watashi dake', '^num1x nin(?: desu| pol| dake)*$'],
        no: ['^ii (?:<SIB>)', '(?:<SIB>)(?: is| mo) (?:very |bit |not )*(?:<JOB>|isogashii|yasashii|se |takai|kami|kirei|kawaii|genki|x_|<COUNTRY>|suki|<N> sai)', '(?:<SIB>) of namae', '^kyoudai(?: is)?$', t('kudasai|ka|hoshii')], val: 'SIB', short: ['yes', 'no', 'iru', 'not iru', 'not', '<N>(?: nin)?', 'hitorikko', 'not kyoudai', '<SIB>(?: to <SIB>)+', 'ane', 'ani', 'imouto', 'otouto', 'futago'], near: ['<FAM>', t('kazoku|inu|neko')], back: { t: 'そうですか！わたしは姉が3人います！', m: 'b.kin', fact: 'kin' }, read: ['姉がいます。', '弟が2人います。', 'いいえ、いません。'], own: true, role: 'family', fact: 'kin', fix: '2.1', can: 'kin' },
      { id: 'q.age', part: 'q', say: { t: '何歳ですか？', m: 'q.age' }, re: { t: 'おいくつですか？10歳？20歳？', m: 'q.age.re' }, take: ['tell.age'],
        pat: ['^(?:' + ME + '|toshi (?:is )?|(?:watashi )?of |yoroshiku )*(?:' + ME + ')<N>(?: sai| ko)?(?: (?:to|<N>|han|kagetsu|mou|toshi|gurai|ni|naru|desu|da|pol|masu|dake|ne|is|x_ぐらい|x_くらい|x_ごろ))*$', '(?:^| )<N> sai(?: han)?(?: ni)?(?: (?:desu|naru|da|$))'],
        no: [t('coin|nin|satsu|ka|hai|thing'), '<N> toshi', OTHER, '^not '], val: 'N', short: ['<N>', '<N> sai', '<N> ko'], near: [t('toshi|wakai|tanjoubi')], back: { t: 'いいですね！わたしは90歳です！', m: 'b.age', fact: 'age' }, read: ['{N}歳です。', 'わたしは{N}歳です。', '今、{N}歳です。'], own: true, role: 'age', fact: 'age', fix: '2.2', can: 'age' },
      { id: 'q.speak', part: 'q', say: { t: 'わたしはライオン語ができます！そちらは？何語ができますか？', m: 'q.speak' }, re: { t: '何語ができますか？スペイン語？中国語？', m: 'q.speak.re' }, take: ['tell.speak'],
        pat: ['<LANG>(?: [^ ]+)* (?:dekiru|hanasu|wakaru|benkyou|suru|oshieru|bit|kotoba)(?= |$)', '^(?:' + ME + '|ie de |kotoba is |mo )*(?:not )?<LANG>(?: (?:to|mo|is|bit|dake|and|desu|pol|ne|da|de|<LANG>))*$', '^' + ME + '<COUNTRY>(?: of kotoba)? is (?:bit )?(?:dekiru|hanasu)', '^(?:' + ME + ')<COUNTRY> (?:wo |is )?hanasu'],
        no: [t('ka|suki|nani|muzukashii|hon'), OTHER, '<LANG> is (?:very )?(?:omoshiroi|muzukashii|ii)'], val: 'LANG', near: [t('hanasu|dekiru|bit')], back: { t: 'わあ！すごいですね！', m: 'b.wow' }, read: ['スペイン語ができます。', '中国語と英語ができます。', '日本語が少しできます。'], own: true, fact: 'speak', fix: '0.4', can: 'speak' },
      { id: 'q.feel', part: 'q', say: { t: '今日は暑いですね！つかれましたか？', m: 'ja.q.feel' }, re: { t: 'つかれましたか？元気ですか？', m: 'ja.q.feel.re' }, take: ['feel.good', 'feel.tired', 'ask.how'],
        pat: ['^(?:' + ME + '|tenki is |amari |not |demo |very |shigoto de |karada is |onaka is |onaka |nodo is |nodo |atama is |atama |yes )*(?:tsukare|genki|atsui|samui|nemui|daijoubu|suita|kawaita|ureshii|tanoshii|maamaa|ii|byouki|itai|isogashii|warui|kanashii|hima|tenki|shiawase)(?: .*)?$'],
        no: [t('ka|inu|neko|<COLOUR>|<DRINK>|<FOOD>|nani|dou|hito'), OTHER], short: ['yes', 'no', 'bit', 'amari', 'very', 'tsukare', 'genki', 'not tsukare', 'yes desu'], near: [t('kyou|shigoto|yasumi')], back: { t: 'そうですか！わたしもです！', m: 'b.too' }, read: ['はい、つかれました。', 'いいえ、元気です。', '少しつかれました。'], fix: '0.3', can: 'feel' },
      { id: 'q.fam', part: 'q', say: { t: 'わたしの家族は10人です！そちらは？何人ですか？', m: 'ja.q.fam' }, re: { t: 'ご家族は何人ですか？3人？4人？', m: 'q.fam.re' }, take: ['family.n'],
        pat: ['(?:^| )<N> nin(?= |$)', '^(?:' + ME + '|kazoku (?:is )?|all )*<N>(?: (?:desu|pol|kazoku|iru|masu|dake))*$', '(?:<FAM>|<SIB>)(?: (?:to|mo|is|<N> nin))*(?: (?:<FAM>|<SIB>|watashi))(?= |$)', '(?:^| )(?:watashi|we)(?: to)?(?: (?:<FAM>|<SIB>))', t('hitorigurashi'), '(?:<FAM>|<SIB>) (?:to )?num2x nin', '<FAM> to (?:inu|neko)', '^watashi dake'],
        no: ['^<N> ko(?= |$)', '^(?:' + ME + ')?(?:<SIB>|<FAM>|tomodachi|<COUNTRY>|inu|neko)(?: is)? <N> (?:nin|ko)', '^(?:<SIB>|<FAM>) is ', t('sai|coin|ka|satsu|suki|isogashii'), '<COUNTRY> jin'], val: 'N', short: ['<N>', '<N> nin', 'we <N>'], near: ['<SIB>', '<FAM>', t('kazoku|takusan')], back: { t: 'わあ！いいですね！', m: 'b.good' }, read: ['4人です。', '家族は5人です。', '3人家族です。'], own: true, fact: 'fam', fix: '2.1', can: 'fam', adult: 1 },
      { id: 'q.job', part: 'q', say: { t: 'お仕事は何ですか？学生ですか？', m: 'q.job' }, re: { t: '学生ですか？お医者さんですか？コックさんですか？', m: 'q.job.re' }, take: ['be.job', 'job.student', 'job.doctor'],
        pat: ['^(?:' + ME + '|shigoto (?:is )?|x_[^ ]+ (?:of |de )?|kaisha (?:of )?|(?:<LANG> )?gakkou (?:of |de )?|byouin (?:of |de )?|mise (?:of |de )?|<LANG> of |not |ookii |chiisai |resutoran (?:of )?|<COUNTRY> of )*(?:<JOB>)(?: .*)?$', t('hataraku|taishoku|mushoku|shufu|unten|oshieru|uru'), '^' + ME + 'not (?:shigoto|hataraku)', '^(?:watashi of )?shigoto (?:is )?(?:ima )?not aru', '(?:^| )shigoto wo sagasu', '(?:^| )(?:kaisha|byouin|mise|resutoran|gakkou|ie|hatake)(?: (?:de|ni|of))? (?:shigoto|hataraku|benkyou|iru|tsutomeru|desu)', '^' + ME + '(?:[^ ]+ (?:de |wo )?)*(?:benkyou|tsukuru|ryouri)(?= |$)', '^(?:shigoto (?:is )?|' + ME + ')*(?:yasumi|ie)(?: (?:desu|pol|ni iru masu pol))*$', '^shigoto is (?!nani|ii|isogashii|very|suki|dontknow|not|takusan|bit|muzukashii|omoshiroi)[^ ]+(?: desu| pol)', '^' + ME + '(?:<LANG>|x_[^ ]+) (?:wo )?(?:suru|tsukuru|oshieru)', 'hon wo kaku'],
        no: [t('nani|ka|suki|dontknow|tai'), OTHER, '^sochira', '(?:<JOB>) ni iku'], short: ['yes', 'no', '<JOB>', 'not gakusei', 'shufu'], near: [t('shigoto|gakkou|kaisha')], back: { t: 'へえ！いいですね！', m: 'b.good' }, read: ['学生です。', '医者です。', 'いいえ、会社員です。'], own: true, adult: 1, fix: '2.5', can: 'job' },
      Object.assign({ id: 'q.colour', part: 'q', say: { t: '赤、青、黄色、緑があります。どれがいいですか？', m: 'q.colour' }, re: { t: '赤いのがいいですか？青いのがいいですか？', m: 'q.colour.re' }, take: ['want.colour'], slot: ['colour.red', 'colour.blue', 'colour.yellow', 'colour.green'], show: ['red', 'blue', 'yellow', 'green'], back: { t: 'はい、どうぞ！', m: 'b.here' }, read: ['赤いのをおねがいします。', '青いのをおねがいします。', '緑のがいいです。'], fact: 'want', near: [t('iro|suki|ii')], fix: '1.4', can: 'colour' }, pick('COLOUR')),
      { id: 'q.busy', part: 'q', say: { t: 'わたしは今日、とても忙しいです！そちらは？忙しいですか？', m: 'q.busy' }, re: { t: '今日は忙しいですか？', m: 'ja.q.busy.re' }, take: ['state.busy', 'at.home'],
        pat: ['^(?:' + ME + '|amari |not |very |shigoto (?:is |de )?|gakkou is |ashita is |demo |mo |tomo )*(?:isogashii|hima|yasumi|tsukare|daijoubu)(?= |$)', '(?:^| )(?:shigoto|shukudai|gakkou|x_[^ ]+)(?: is)?(?: very)?(?: takusan)? (?:aru|suru|takusan)', '(?:^| )ie(?: ni| de)? (?:iru|yasumi|desu)', '^' + ME + '(?:very |bit )*(?:hataraku|shigoto|benkyou)(?= |$)', '^' + ME + 'not (?:shigoto|shukudai)', 'nanimo not (?:aru|suru)', '^watashi mo(?: desu| pol)*$', '^(?:amari|not)(?: desu| pol)*$'],
        no: [t('ka|nani'), t('tanoshii|machi|tsuma'), 'isogashii (?!desu|masu|pol|shi|to|kara|ne|da|ka|is|demo|very|naru)[^ ]+', 'shigoto is <JOB>', OTHER, '^sochira is'], short: ['yes', 'no', 'isogashii', 'bit', 'very', 'not isogashii', 'amari', 'watashi mo', 'hima', 'maamaa', 'yes desu', 'bit isogashii'], near: [t('kyou|shigoto|ie|gakkou')], back: { t: 'ああ、そうですか！', m: 'ja.b.isee' }, read: ['はい、とても忙しいです。', 'いいえ、家にいます。', '少し忙しいです。'], fix: '2.5', can: 'feel' },
      Object.assign({ id: 'q.drink', part: 'q', say: { t: 'お茶とお水があります。どちらがいいですか？', m: 'q.drink' }, re: { t: 'お茶ですか？お水ですか？', m: 'q.drink.re' }, take: ['want.x', 'drink.water'], slot: ['drink.tea', 'drink.water', 'drink.hot-water'], show: ['tea', 'water'], back: { t: 'はい、どうぞ！', m: 'b.here2' }, read: ['お茶をおねがいします。', 'お水をください。', 'お水がいいです。'], fact: 'drink', near: [t('nomu|nodo|kawaita')], fix: '1.3', can: 'want' }, pick('DRINK')),
      { id: 'q.pal', part: 'q', say: { t: 'あ！だれですか？お友だちですか？', m: 'q.pal' }, re: { t: 'お友だちですか？', m: 'q.pal.re' }, take: ['my.friend', 'this.is', 'that.is', 'he.from'],
        pat: ['^(?:yes |' + ME + '|anohito is |very |ii |taisetsu |num1x |x_番 |kono |of |chiisai |kawaii )*(?:tomodachi|pet|inu|neko|kazoku)(?: (?:desu|da|pol|of|ne|x_[^ ]+|san|toiu|masu|is))*(?<! is)$', '(?:^| )tomodachi (?:is |of |ni naru)(?!.*iru)', '^(?:kore|anohito|namae|watashi of pet)(?: of namae)? is (?!nani|dare|desu|watashi desu|very desu)[^ ]+', '^x_[^ ]+(?: san)?(?: desu| toiu| da)', '^(?:anohito|kore) is .*(?:yasashii|kawaii|genki)'],
        no: [t('ka|dontknow|dare|kuru|iku|au|hoshii'), 'tomodachi of (?:ie|namae|haha|kuni|kaban)', 'num(?!1x)\\d+x nin', '^watashi is', '^sochira'], short: ['yes', 'no', 'tomodachi', 'watashi of tomodachi', 'pet', 'yes desu', 'watashi of pet'], near: [t('anohito|kore|yasashii|kawaii')], back: { t: 'はじめまして！よろしくおねがいします！', m: 'b.name' }, read: ['わたしの友だちです。', 'はい、友だちです。', 'こちらはわたしの友だちです。'], pal: true, fix: '0.5', can: 'friend' },

      { id: 'a.me', part: 'ask', say: { t: 'わたしは？わたしのことも聞いてください！', m: 'a.me' }, re: { t: 'どうぞ！聞いてください！', m: 'ja.a.re' }, hint: 'lion' },
      { id: 'a.turn', part: 'ask', say: { t: 'じゃあ、次はわたしに聞いてください！', m: 'a.turn' }, re: { t: 'どうぞ！聞いてください！', m: 'ja.a.re' }, hint: 'lion' },
      { id: 'a.old', part: 'ask', say: { t: 'わたしのケーキです！わたしの年を聞いてください！', m: 'ja.a.old' }, re: { t: 'わたしの年です！聞いてください！', m: 'ja.a.old.re' }, hint: 'cake' },
      { id: 'a.from', part: 'ask', say: { t: 'ここはわたしの家じゃないです！聞いてください！', m: 'a.from' }, re: { t: 'わたしの家は…。聞いてください！', m: 'a.from.re' }, hint: 'home' },
      { id: 'a.fam', part: 'ask', say: { t: '家族がたくさんいます！聞いてください！', m: 'a.fam' }, re: { t: 'わたしの家族は…。聞いてください！', m: 'a.fam.re' }, hint: 'family' },
      { id: 'a.friend', part: 'ask', say: { t: 'あ！友だちが来ました！友だちのことを聞いてください！', m: 'a.friend' }, re: { t: 'わたしの友だちは…。聞いてください！', m: 'a.friend.re' }, hint: 'friend', girl: 1 },
    ].map(q => (q.part !== 'ask' ? q : Object.assign({
      take: ['ask.name', 'ask.from', 'ask.back', 'ask.age', 'ask.family', 'ask.speak', 'ask.who', 'ask.isfrom', 'ask.hisjob', 'ask.look'], pat: ANYASK, patq: ANYASKQ, ask: 1,
      no: ['^(?:nani|dou|doko|dore|itsu|naze)(?: (?:desu|ka|is|pol|to|toiu))*$', q.girl ? '^sochira' : '^dare$', '(?:^| )(?:nani|dou) (?:to |wo )?(?:iu|toiu|kiku|hanasu|suru)(?! namae)', t('dontknow|again|imi|suru ka|iku ka'), NOTASK, '^tomodachi desu ka', '^x_[^ ]+ is doko', '^(?:watashi|we)(?: of [^ ]+)? is .*(?<! ka)(?<! ka pol)$', '^(?:ii|daijoubu|onegai|yes|wakaru|nani wo kiku|kore is nani|sore is nani|kiku) ?', '^watashi (?:is|of) ', '<LANG> (?:is|de) nani', t('ikura')],
      short: ['nansai', 'namae', 'sochira', 'sochira is', 'kuni', 'doko kara', 'kazoku', 'shigoto', 'toshi', 'kyoudai', 'nannin', 'nannin kazoku', 'x_[^ ]*ますか', 'nango', 'itsu', 'namae is', 'kuni is', 'lion is', 'shigoto is', 'toshi is', 'kazoku is', 'kyoudai is', 'ikutsu', 'tanjoubi is', 'dare desu ka'].concat(q.girl ? ['dare', 'donna tomodachi', 'donna hito', 'doko'] : []),
      back: { t: 'わたしですか？ははは！わかりません！', m: 'f.any' }, read: q.girl ? ['お名前は何ですか？', 'どんな人ですか？', '何歳ですか？'] : ({ home: ['どこから来ましたか？', 'お国はどちらですか？', '日本から来ましたか？'], family: ['ご家族は何人ですか？', 'ごきょうだいはいますか？', 'お姉さんはいますか？'], cake: ['何歳ですか？', 'おいくつですか？', '10歳ですか？'] })[q.hint] || ['何歳ですか？', 'どこから来ましたか？', 'ごきょうだいはいますか？'], fix: '2.2', can: 'ask' }, q))),

    /* ---------- 看一看 ---------- */
    more: { t: 'それから？もう少しおねがいします！', m: 'l.more' }, reLook: { t: '髪はどうですか？服はどうですか？', m: 'ja.l.re' }, nice: { t: 'はい、そうですね！いいですね！', m: 'l.nice' }, told: { t: 'はい、それは聞きました！ほかには？', m: 'l.told' },
    look: [
      look('l.coat', 'scientistF', 'gate-day-p', [WOMAN, job('isha|kangoshi|kagakusha|sensei', ['byouin (?:de|of|ni)']), wear('glasses', 'megane', null, { short: ['megane'], fix: '2.4' }), wear('coat', 'hakui|coat|shatsu|' + CLOTHES, 'white|green', { short: ['hakui', 'coat'] }), hair('茶色|オレンジ色', 'mijikai|nagai'), SEE.tall, SEE.glad, wear('legs', 'zubon|jeans', 'black|grey|blue'), wear('shoes', 'kutsu', 'brown'), { id: 'young', pat: [adj('wakai')], fix: '2.4', can: 'look' }], { who: '女の人です。', job: 'お医者さんです。', glasses: 'めがねの女の人です。', mood: 'やさしい人です。', tall: '背が高いです。', coat: '白い服を着ています。', hair: '髪は茶色です。', legs: 'ズボンは黒いです。', shoes: 'くつは茶色です。', young: '若い人です。' }),
      look('l.cook', 'chef', 'market-day-p', [MAN, job('kokku', ['(?:^| )(?:ryouri|パン|ご飯)(?: wo)? (?:tsukuru|suru|dekiru)', '(?:ryouri|resutoran|x_キッチン) (?:de|of|ni)', '^(?:onna |otoko |is |anohito )*ryouri(?: suru| wo tsukuru| wo (?:suru|wear)|(?: suru)? masu)']), wear('hat', 'boushi', 'white', { short: ['boushi', '白 (?:of )?boushi'] }), wear('coat', 'coat|shatsu|apron|' + CLOTHES, 'white', { short: ['apron'] }), { id: 'face', pat: [t('hige')], no: ['not hige'], fix: '2.4', can: 'look' }, SEE.tall, { id: 'fat', pat: [adj('futoi'), 'onaka is (?:very )?ookii', 'ookii onaka'], fix: '2.4', can: 'look' }, { id: 'busy', pat: [adj('isogashii|hataraku')], fix: '2.5', can: 'job' }, wear('shoes', 'kutsu|zubon', 'black|grey'), SEE.glad], { who: '男の人です。', job: 'コックさんです。', busy: 'とても忙しいです。', mood: 'やさしい人です。', tall: '背が高いです。', hat: '白い帽子の人です。', coat: '白い服を着ています。', face: 'ひげがあります。', fat: '少し太っています。', shoes: 'くつは黒いです。' }),
      look('l.police', 'policeF', 'gate-day-p', [WOMAN, job('keisatsu'), wear('hat', 'boushi', 'blue|black', { short: ['boushi', '青 (?:of )?boushi'] }), wear('coat', 'coat|shatsu|suit|' + CLOTHES, 'blue|black', { short: ['seifuku'] }), hair('黒|茶色', 'nagai'), SEE.tall, { id: 'young', pat: [adj('wakai')], fix: '2.4', can: 'look' }, wear('belt', 'belt|kaban', 'black'), wear('legs', 'zubon|kutsu', 'blue|black'), SEE.glad], { who: '女の人です。', job: '警察官です。', tall: '背が高いです。', mood: 'やさしい人です。', hair: '髪が長いです。', hat: '青い帽子の人です。', coat: '青い服を着ています。', young: '若い人です。', belt: 'ベルトは黒いです。', legs: 'くつは黒いです。' }),
      look('l.girl', 'sisP', 'village-day-p', [{ id: 'who', pat: [t('onnanoko|kodomo|musume')], no: ['not (?:onnanoko|kodomo)'], short: ['onnanoko', 'kodomo'], fix: '2.3', can: 'who' }, hair('茶色', 'nagai'), wear('dress', 'dress|skirt|shatsu|' + CLOTHES, 'pink|white', { short: ['dress', 'ピンク', 'ピンク (?:of )?(?:dress|fuku)'] }), { id: 'small', pat: ['(?:^| )(?<!not )(?:chiisai|wakai)(?! kaban)(?= |$)', '(?:num5x|num6x|num7x|num8x|num9x|num10x|num11x|num12x) sai', t('gakusei'), '(?:^| )se (?:is )?(?:very |bit )*(?:hikui|chiisai)'], short: ['chiisai'], fix: '2.4', can: 'look' }, SEE.glad, wear('shoes', 'kutsu|socks', 'white'), { id: 'eyes', pat: ['(?:ookii|茶色|kirei|kawaii) (?:of |da )?me(?= |$)', '(?:^| )me is (?:very )?(?:ookii|茶色|kirei|kawaii)'], fix: '2.4', can: 'look' }, { id: 'bow', pat: [t('ribbon|twintail')], fix: '2.4', can: 'look' }], { who: '女の子です。', hair: '髪が長いです。', mood: 'かわいいです。', small: '小さい子どもです。', dress: 'ピンクの服を着ています。', shoes: 'くつは白いです。', eyes: '目が大きいです。', bow: 'リボンは白いです。' }),
      look('l.granny', 'grannyT', 'village-eve-p', [{ id: 'who', pat: [t('onna')], no: ['not onna'], short: ['onna'], fix: '2.3', can: 'who' }, { id: 'kin', pat: [t('sobo|oba')], no: ['not sobo'], short: ['sobo'], fix: '2.1', can: 'who' }, { id: 'old', pat: [adj('toshiyori|furui'), '^(?:onna is |sobo is |very |mou )*toshi(?= |$)', '(?:num60x|num65x|num70x|num75x|num80x|num85x|num90x) sai', '(?:^| )toshi (?:is|wo) (?:very |ue|toru|x_|takai|ookii)'], no: ['furui (?:fuku|kutsu|megane)'], short: ['toshiyori'], fix: '2.2', can: 'look' }, wear('glasses', 'megane', null, { short: ['megane'], fix: '2.4' }), hair('白|灰色', 'mijikai'), wear('dress', 'dress|skirt|coat|scarf|shatsu|' + CLOTHES, 'green|purple|pink', {}), { id: 'small', pat: ['(?:^| )(?<!not )chiisai(?= (?:desu|hito|onna|sobo|pol|ne)|$)', '(?:^| )se (?:is )?(?:very |bit )*(?:hikui|chiisai)'], short: ['chiisai'], fix: '2.4', can: 'look' }, SEE.glad, wear('shoes', 'kutsu', 'brown')], { who: '女の人です。', kin: 'おばあさんです。', mood: 'とてもやさしいです。', glasses: 'めがねの女の人です。', old: '80歳です。', hair: '髪は白いです。', dress: '緑の服を着ています。', small: '背が低いです。', shoes: 'くつは茶色です。' }),
      look('l.student', 'student', 'crayon-day-p', [{ id: 'who', pat: [t('otokonoko|kodomo|musuko')], no: ['not (?:otokonoko|kodomo)'], short: ['otokonoko', 'kodomo'], fix: '2.3', can: 'who' }, job('gakusei', ['gakkou (?:e|ni|of|de)']), hair('黒', 'mijikai'), wear('bag', 'kaban', 'red', { short: ['kaban', '赤 (?:of )?kaban'], fix: '1.1' }), wear('coat', 'coat|suit|' + CLOTHES, 'blue|black', { short: ['seifuku'] }), wear('tie', 'necktie', 'red', { short: ['necktie', '赤 (?:of )?necktie'] }), { id: 'young', pat: [adj('wakai|chiisai'), 'num(?:9|1[0-8])x sai'], short: ['wakai'], fix: '2.4', can: 'look' }, SEE.tall, SEE.glad, wear('legs', 'zubon|kutsu', 'black|blue'), wear('shirt', 'shatsu', 'white')], { who: '男の子です。', job: '学生です。', bag: 'かばんは赤いです。', mood: 'やさしい人です。', hair: '髪は黒いです。', coat: '青い服を着ています。', tie: 'ネクタイは赤いです。', young: '若いです。', tall: '背が高いです。', legs: 'くつは黒いです。', shirt: 'シャツは白いです。' }),
      look('l.farmer', 'farmer', 'village-day-p', [MAN, job('nouka', ['(?:^| )(?:yasai|パン|りんご|x_[^ ]+)(?: wo)? tsukuru', 'hatake (?:de|of|ni)', '^(?:anohito |is |of )*hatake masu']), wear('hat', 'boushi', 'yellow|brown|gold', { short: ['boushi', '黄色 (?:of )?boushi'] }), wear('legs', 'zubon|jeans', 'blue', {}), wear('shirt', 'shatsu', 'green|yellow|white'), wear('clothes', CLOTHES, 'green|blue'), { id: 'old', pat: [adj('toshiyori|furui'), t('oji|sofu'), 'num(?:40|45|50|55|60|65)x sai'], no: ['furui (?:fuku|kutsu|boushi)'], short: ['oji', 'sofu'], fix: '2.2', can: 'look' }, SEE.tall, { id: 'busy', pat: [adj('isogashii|hataraku')], fix: '2.5', can: 'job' }, SEE.glad, wear('shoes', 'kutsu', 'brown')], { who: '男の人です。', busy: 'とても忙しいです。', tall: '背が高いです。', job: '農家の人です。', mood: 'やさしい人です。', hat: '大きい帽子の人です。', shirt: 'シャツは緑です。', clothes: '緑の服を着ています。', legs: 'ズボンは青いです。', old: '50歳です。', shoes: 'くつは茶色です。' }),
      look('l.strong', 'strong', 'gate-day-p', [MAN, { id: 'strong', pat: [adj('tsuyoi|kinniku|sports'), '(?:ookii|futoi) (?:of )?ude', 'ude is (?:very )?(?:ookii|futoi)'], short: ['tsuyoi', 'kinniku'], fix: '2.4', can: 'look' }, { id: 'hair', pat: ['not kami(?= |$)', t('hage')], short: ['not kami', 'hage'], fix: '2.4', can: 'look' }, wear('shirt', 'shatsu|' + CLOTHES, 'red', {}), wear('legs', 'zubon|jeans', 'blue', {}), { id: 'face', pat: [t('hige')], no: ['not hige'], fix: '2.4', can: 'look' }, SEE.tall, { id: 'mood', pat: [adj('okoru|kowai'), 'not (?:warau|yasashii)'], fix: '2.4', can: 'look' }, wear('belt', 'belt|kutsu', 'black|brown')], { who: '男の人です。', tall: '背が高いです。', hair: '髪がありません。', strong: 'とても強いです。', shirt: '赤いシャツを着ています。', legs: 'ズボンは青いです。', face: 'ひげがあります。', mood: '少しこわいです。', belt: 'ベルトは茶色です。' }),
    ].map(l => { const she = /F$|sis|granny/.test(l.pic.who), i = (l.id.length + l.pic.who.length) % 3, g = she ? 'f' : 'm'; return Object.assign(l, { sex: g, noun: /sis/.test(l.pic.who) ? '女の子' : l.pic.who === 'student' ? '男の子' : she ? '女の人' : '男の人', bad: (she ? t('otoko|otokonoko|oji|sofu|musuko') : t('onna|onnanoko|oba|sobo|haha|musume')) + (/sis/.test(l.pic.who) ? '|' + t('sobo|oba|toshiyori') : /granny/.test(l.pic.who) ? '|' + t('onnanoko|kodomo') : /student/.test(l.pic.who) ? '|' + t('sofu|toshiyori|otoko(?! (?:of )?(?:gakusei|kodomo))') : /farmer/.test(l.pic.who) ? '' : '|' + t('sofu|sobo|toshiyori|kodomo')) + LIE(l),
      say: [{ t: 'あ！あの人はだれですか？どんな人ですか？', m: 'l.ask.' + g }, { t: 'あ！人がいます！だれですか？どんな人ですか？', m: 'ja.l.ask2' }, { t: 'わあ！この人はだれですか？どんな人ですか？', m: 'l.ask.' + g }][i] }); }),

    /* ---------- 帮个忙 ---------- */
    favour: [
      { id: 'f.bag', scene: 'shop', goods: ['red', 'blue', 'green'], steps: [
        Object.assign({ id: 'f.bag.a', say: { t: 'いらっしゃいませ！赤いかばん、青いかばん、緑のかばんがあります。どれがいいですか？', m: 'ja.f.bag.a' }, re: { t: 'どのかばんですか？赤ですか？青ですか？緑ですか？', m: 'f.bag.a.re' }, take: ['want.colour'], slot: ['colour.red', 'colour.blue', 'colour.green'], read: ['赤いのをおねがいします。', '青いのをおねがいします。', '緑のをください。'], fix: '1.4', can: 'colour', keep: 'said' }, pick('COLOUR', 1)),
        Object.assign({ id: 'f.bag.b', say: { t: '{SAID}ですね！はい、どうぞ！じゃあ、お金のことを聞いてください！', m: 'f.price' }, re: { t: 'お金のことです！聞いてください！', m: 'f.price.re' }, take: ['ask.price', 'ask.total'], hint: 'money', read: ['いくらですか？', 'これはいくらですか？', 'このかばんはいくらですか？'], fix: '1.2', can: 'price' }, PRICE)],
        twist: [
          Object.assign({ id: 'f.bag.c.none', say: { t: '8コインです。あ、すみません！{SAID}のかばんはもうありません！', m: 'ja.f.none' }, re: { t: '今日は{SAID}がありません。どれがいいですか？', m: 'f.none.re' }, not: 'said', gone: 1, take: ['want.colour'], slot: ['colour.red', 'colour.blue', 'colour.green'], alt: [NOTHANKS], read: ['じゃあ、赤、おねがいします。', 'じゃあ、青、おねがいします。', 'じゃあ、緑、おねがいします。', 'いいえ、大丈夫です。'], fix: '1.4', can: 'change' }, pick('COLOUR', 1)),
          { id: 'f.bag.c.price', say: { t: '8コインです。あ、ちがいます！すみません、10コインです！いいですか？', m: 'ja.f.ten' }, re: { t: '10コインです。いいですか？', m: 'ja.f.ten.re' }, take: ['price.high'], pat: DEAL, no: [t('ikura|gakusei|kazoku|nansai'), 'num\\d+x (?:ko|hai|sai|nin|satsu)'], short: ['yes', 'no', 'takai', 'ii', 'daijoubu', 'bit takai', 'onegai', 'thanks'], read: ['はい、いいですよ。', 'ちょっと高いですね。', 'いいえ、大丈夫です。'], fix: '1.5', can: 'change' }] },
      { id: 'f.drink', scene: 'shop', goods: ['tea', 'juice', 'water'], steps: [
        Object.assign({ id: 'f.drink.a', say: { t: 'いらっしゃいませ！お茶、ジュース、お水があります。何がいいですか？', m: 'f.drink.a' }, re: { t: 'お茶ですか？ジュースですか？お水ですか？', m: 'f.drink.a.re' }, take: ['want.x', 'drink.water'], slot: ['drink.tea', 'drink.juice', 'drink.water', 'drink.hot-water'], read: ['お茶をおねがいします。', 'ジュースをください。', 'お水がいいです。'], fix: '1.3', can: 'want', keep: 'said' }, pick('DRINK')),
        { id: 'f.drink.b', say: { t: 'はい、{SAID}ですね！いくつですか？', m: 'f.cups' }, re: { t: 'ひとつですか？ふたつですか？みっつですか？', m: 'f.cups.re' }, take: ['want.n', 'num.1-5'], pat: ['<N>(?= |$)'], asks: ['(?:morau|kudasai|onegai|dekiru|ii)(?: masu| desu)? ka'], no: [t('sai|coin|nin|satsu|iru|again|ikutsu|thing'), 'ko of (?:hon|kai|kaban)'], val: 'N', short: ['<N>', '<N> (?:ko|hai)'], read: ['ひとつおねがいします。', 'ふたつおねがいします。', 'みっつください。'], fix: '1.3', can: 'count' }],
        twist: [
          Object.assign({ id: 'f.drink.c.none', say: { t: 'あ！すみません！{SAID}はもうありません！', m: 'f.nodrink' }, re: { t: '今日は{SAID}がありません。すみません！何がいいですか？', m: 'f.nodrink.re' }, not: 'said', gone: 1, take: ['want.x', 'drink.water'], slot: ['drink.tea', 'drink.juice', 'drink.water', 'drink.hot-water'], alt: [NOTHANKS], read: ['じゃあ、お水、おねがいします。', 'じゃあ、お茶、おねがいします。', 'じゃあ、ジュース、おねがいします。', 'いいえ、大丈夫です。'], fix: '1.3', can: 'change' }, pick('DRINK')),
          { id: 'f.drink.c.one', say: { t: 'あ！すみません！ひとつだけです！ひとつでいいですか？', m: 'f.onecup' }, re: { t: 'ひとつだけです。ひとつでいいですか？', m: 'f.onecup.re' }, take: [], pat: DEAL.concat(['^(?:yes |mo |ko |dake |de )*num1x (?:ko |hai |dake |de |mo |is )*(?:ii|daijoubu|onegai|kudasai|desu|$)']), no: [t('again|gakusei|nansai|ikutsu'), 'num(?!1x)\\d+x'], short: ['yes', 'no', 'ii', 'daijoubu', 'num1x(?: ko)?(?: de)?', 'onegai', 'thanks'], read: ['はい、いいですよ。', 'ひとつで大丈夫です。', 'いいえ、大丈夫です。'], fix: '1.3', can: 'change' }] },
      // 数出来几本、什么颜色，每一场不一样：例句由 reads 现写（引擎接上这一栏才用得到；没接上时念 read，不报错的数）
      { id: 'f.count', scene: 'books', make: 'count', steps: [
        { id: 'f.count.a', say: { t: 'ちょっとおねがいします！これはわたしの本です！何冊ありますか？', m: 'f.count.a' }, re: { t: '1冊、2冊…。何冊ありますか？', m: 'f.count.a.re' }, take: ['num.1-5', 'num.6-10', 'want.n'], pat: ['<N>(?= |$)'], no: [t('sai|coin|nin|ka|watashi is|thing|kudasai|onegai|hoshii')], val: 'N', exact: 'n', short: ['<N>', '<N> (?:satsu|ko)'], reads: x => [x.n + '冊です。', x.n + '冊あります。', '本は' + x.n + '冊です。'], read: ['1冊、2冊、3冊…。', '…冊です。', '…冊あります。'], fix: '1.2', can: 'count' },
        { id: 'f.count.b', say: { t: 'ありがとうございます！何色ですか？', m: 'f.count.b' }, re: { t: '赤ですか？青ですか？黄色ですか？', m: 'ja.f.count.b.re' }, take: ['want.colour', 'colour.red', 'colour.blue', 'colour.yellow', 'colour.green'], pat: ['<COLOUR>'], no: [t('suki|kudasai|ka|hoshii|kami|megane|watashi is|thing|お茶|fuku|boushi|kaban')], val: 'COLOUR', exact: 'colour', short: ['<COLOUR>'], reads: x => { const w = { red: '赤', blue: '青', yellow: '黄色', green: '緑' }[x.colour]; return [w + 'です。', '本は' + w + 'です。', w + 'ですね。']; }, read: ['赤ですか？青ですか？', '…です。', '本は…です。'], fix: '1.4', can: 'colour' }],
        twist: [
          { id: 'f.count.c.minus', d: -1, say: { t: 'あ！1冊、水の中です！今、何冊ですか？', m: 'f.minus' }, re: { t: '1冊は水の中です。今、何冊ですか？', m: 'f.minus.re' }, take: ['num.1-5', 'num.6-10', 'want.n'], pat: ['<N>(?= |$)'], no: [t('sai|coin|nin|ka|watashi is|thing|kudasai|onegai|hoshii'), 'num1x satsu is (?:mizunonaka|お水)'], val: 'N', exact: 'n', short: ['<N>', '<N> (?:satsu|ko)'], reads: x => [x.n + '冊です。', '今、' + x.n + '冊です。', x.n + '冊あります。'], read: ['1冊、2冊、3冊…。', '…冊です。', '…冊あります。'], fix: '1.2', can: 'change' },
          { id: 'f.count.c.plus', d: 1, say: { t: 'あ！もう1冊あります！今、何冊ですか？', m: 'f.plus' }, re: { t: 'もう1冊です！今、何冊ですか？', m: 'f.plus.re' }, take: ['num.1-5', 'num.6-10', 'want.n'], pat: ['<N>(?= |$)'], no: [t('sai|coin|nin|ka|watashi is|thing|kudasai|onegai|hoshii')], val: 'N', exact: 'n', short: ['<N>', '<N> (?:satsu|ko)'], reads: x => [x.n + '冊です。', '今、' + x.n + '冊です。', x.n + '冊あります。'], read: ['1冊、2冊、3冊…。', '…冊です。', '…冊あります。'], fix: '1.2', can: 'change' }] },
      { id: 'f.lost', scene: 'boy', steps: [
        { id: 'f.lost.a', say: { t: 'あ！男の子がいます！だれですか？名前を聞いてください！', m: 'f.lost.a' }, re: { t: '名前です！男の子に聞いてください！', m: 'f.lost.a.re' }, take: ['ask.name'], pat: ['(?:^| )namae(?: [^ ]+)* (?:nani|oshieru|kiku|dou)(?= |$)', '^(?:sochira |of |san |anohito |watashi (?!of|is))*namae is(?: pol)?$', '(?:^| )dare desu(?: ka)?', '(?:^| )nani (?:toiu|to iu|san)', '^(?:hello )?(?:sochira|kono|anohito|onnanoko|otokonoko) is dare'], patq: ['^(?:sochira of )?namae(?: is)?(?: desu)?(?: ka| pol)*$', '^dare$'], no: [NOTASK, t('imi'), '^watashi of namae', '^namae is x_', t('haha|chichi|suki|watashi is')], ask: 1, short: ['namae is', 'namae', 'namae desu ka', 'dare desu ka'], hint: 'name', who: 'kid', back: { t: 'ティムです。', m: 'f.tim' }, read: ['お名前は？', 'お名前は何ですか？', 'こんにちは。お名前は？'], fix: '0.1', can: 'ask' },
        { id: 'f.lost.b', say: { t: 'ティムさん、こんにちは！お母さんがいません。お母さんのことを聞いてください！', m: 'f.lost.b' }, re: { t: 'お母さんはどんな人ですか？ティムさんに聞いてください！', m: 'ja.f.lost.b.re' }, take: ['ask.look', 'ask.age', 'ask.hisjob', 'ask.where'], pat: ['(?:^| )haha(?= )(?:.* )(?:ka|doko|dare|dou|donna|nani|nansai|oshieru|kiku)(?= |$)', '^(?:sochira of |x_[^ ]+ (?:san )?(?:of )?)?haha is(?: pol)?$', '^(?!watashi )(?:[^ ]+ )?(?:san )?(?:of )?haha of (?:namae|toshi|shigoto|kami|fuku) is(?: pol)?$', '(?:^| )donna (?:hito|onna|kao|kami|fuku|haha)', '(?:^| )(?:kami|se|fuku|megane|kaban)(?: [^ ]+)* (?:ka|dou|nanshoku)(?= |$)', '^(?:x_[^ ]+ (?:san )?)?doko(?: ni)? (?:iru|desu)', '^(?:anohito|onna) (?:is|desu) .*(?:ka|dare|doko)', '^(?:yasashii|isogashii|takai)(?: hito)? desu ka', '^(?:dare|donna haha)$'], patq: ['^(?:[^ ]+ )*haha(?: [^ ]+)*$'], no: [NOTASK, '^watashi of haha', '^haha is (?!.*(?:ka|nani|doko|dou|donna|dare|nansai|oshieru)(?= |$)).+(?:desu|masu|pol)$', '^(?:sochira|x_[^ ]+)(?: san)? is (?!doko)', '^onna(?: desu| pol)*$'], ask: 1, short: ['haha is', 'haha doko', 'haha', 'haha of namae', 'doko', 'donna hito'], hint: 'family', who: 'kid', back: { t: '母は髪が長いです。とてもやさしいです。', m: 'f.mum' }, read: ['お母さんはどんな人ですか？', 'お母さんは何歳ですか？', 'お母さんは髪が長いですか？'], fix: '2.4', can: 'ask' }],
        twist: [
          Object.assign({ id: 'f.lost.c.green', said: 'colour.green', say: { t: '女の人が3人います！緑の服の人ですか？あ、ちがいます！どの人ですか？', m: 'f.which.g' }, re: { t: '緑の服の人じゃないです。どの人ですか？', m: 'f.which.g.re' }, trio: 1, not: 'said', gone: 1, take: ['want.colour'], slot: ['colour.red', 'colour.blue'], alt: ['kami (?:is |of )?(?:very )?nagai', 'nagai (?:of )?kami'], altshort: ['nagai kami'], read: ['赤い服の人です。', '青い服の人です。', '赤い服の女の人です。'], fix: '1.4', can: 'change' }, pickWho()),
          Object.assign({ id: 'f.lost.c.red', said: 'colour.red', say: { t: '女の人が3人います！赤い服の人ですか？あ、ちがいます！どの人ですか？', m: 'f.which.r' }, re: { t: '赤い服の人じゃないです。どの人ですか？', m: 'f.which.r.re' }, trio: 1, not: 'said', gone: 1, take: ['want.colour'], slot: ['colour.blue', 'colour.green'], alt: ['kami (?:is |of )?(?:very )?nagai', 'nagai (?:of )?kami'], altshort: ['nagai kami'], read: ['青い服の人です。', '青い服の女の人です。', '青です。'], fix: '1.4', can: 'change' }, pickWho())] },
      { id: 'f.bubble', scene: 'bubble', goods: ['red', 'blue', 'yellow', 'green'], steps: [
        Object.assign({ id: 'f.bubble.a', say: { t: 'わあ！シャボン玉です！何色がいいですか？', m: 'ja.f.bubble.a' }, re: { t: '赤ですか？青ですか？黄色ですか？緑ですか？', m: 'f.bubble.a.re' }, take: ['want.colour'], slot: ['colour.red', 'colour.blue', 'colour.yellow', 'colour.green'], read: ['黄色いのをおねがいします。', '青がいいです。', '赤いのをください。'], fix: '1.4', can: 'colour', keep: 'said' }, pick('COLOUR')),
        { id: 'f.bubble.b', say: { t: '{SAID}ですね！いくつですか？', m: 'f.bubble.b' }, re: { t: 'ひとつですか？ふたつですか？みっつですか？', m: 'f.bubble.b.re' }, take: ['want.n', 'num.1-5', 'num.6-10'], pat: ['<N>(?= |$)', '(?:^| )takusan(?= |$)'], asks: ['(?:morau|kudasai|onegai|dekiru|ii)(?: masu| desu)? ka'], no: [t('sai|coin|nin|satsu|again|ikutsu|thing'), 'ko of (?:hon|kai|kaban)', '(?:^| )takusan (?:iru|is)'], val: 'N', short: ['<N>', '<N> (?:ko|hai)', 'takusan'], read: ['みっつおねがいします。', 'ふたつおねがいします。', 'いつつください。'], fix: '1.3', can: 'count' }],
        twist: [
          Object.assign({ id: 'f.bubble.c.none', say: { t: 'パチン！パチン！あ！{SAID}はもうありません！すみません！どれがいいですか？', m: 'f.pop' }, re: { t: '{SAID}はもうありません。すみません！どれがいいですか？', m: 'f.pop.re' }, not: 'said', gone: 1, take: ['want.colour'], slot: ['colour.red', 'colour.blue', 'colour.yellow', 'colour.green'], alt: [NOTHANKS], read: ['じゃあ、赤、おねがいします。', 'じゃあ、緑、おねがいします。', 'じゃあ、黄色、おねがいします。', 'じゃあ、青、おねがいします。'], fix: '1.4', can: 'change' }, pick('COLOUR')),
          { id: 'f.bubble.c.big', say: { t: 'わあ！これはとても大きいです！これでいいですか？', m: 'f.big' }, re: { t: 'とても大きいです。これでいいですか？', m: 'f.big.re' }, take: [], asks: ['chiisai of is aru'], pat: DEAL.concat([adj('ookii|chiisai|kirei|kakkoii|omoshiroi|kowai|kawaii|utsukushii'), '^(?:very|very desu.*|very ne)$', '(?:^| )suki(?= |$)']), no: [t('watashi of|onna|otoko|haha|kami|nansai|ikura|kaban|boushi|fuku|inu|neko|iru|ie|machi|kuni|thing|hito|se'), OTHER], short: ['yes', 'no', 'ii', 'daijoubu', 'very', 'ookii', 'chiisai', 'kirei', 'onegai', 'thanks'], read: ['はい、いいですよ。', 'とても大きいですね！', '小さいのをおねがいします。'], fix: '1.5', can: 'change' }] },
      { id: 'f.food', scene: 'shop', goods: ['bread', 'fish', 'apple'], steps: [
        Object.assign({ id: 'f.food.a', say: { t: 'いらっしゃいませ！パン、魚、りんごがあります。何がいいですか？', m: 'ja.f.food.a' }, re: { t: 'パンですか？魚ですか？りんごですか？', m: 'f.food.a.re' }, take: ['want.x'], slot: ['food.bread', 'food.fish', 'food.apple'], read: ['パンをおねがいします。', 'りんごをください。', '魚がいいです。'], fix: '1.3', can: 'want', keep: 'said' }, pick('FOOD')),
        Object.assign({ id: 'f.food.b', say: { t: 'はい、どうぞ！じゃあ、お金のことを聞いてください！', m: 'f.price2' }, re: { t: 'お金のことです！聞いてください！', m: 'f.price.re' }, take: ['ask.price', 'ask.total'], hint: 'money', read: ['いくらですか？', 'これはいくらですか？', '全部でいくらですか？'], fix: '1.2', can: 'price' }, PRICE)],
        twist: [
          Object.assign({ id: 'f.food.c.none', say: { t: '3コインです。あ！猫が！すみません、{SAID}はもうありません！何がいいですか？', m: 'ja.f.cat' }, re: { t: '{SAID}はもうありません。すみません！何がいいですか？', m: 'f.cat.re' }, not: 'said', gone: 1, take: ['want.x'], slot: ['food.bread', 'food.fish', 'food.apple'], alt: [NOTHANKS], read: ['じゃあ、パン、おねがいします。', 'じゃあ、りんご、おねがいします。', 'じゃあ、魚、おねがいします。', 'いいえ、大丈夫です。'], fix: '1.3', can: 'change' }, pick('FOOD')),
          { id: 'f.food.c.price', say: { t: '3コインです。あ、ちがいます！すみません、30コインです！いいですか？', m: 'ja.f.thirty' }, re: { t: '30コインです。いいですか？', m: 'ja.f.thirty.re' }, take: ['price.high'], pat: DEAL, no: [t('ikura|gakusei|kazoku|nansai'), 'num\\d+x (?:ko|hai|sai|nin|satsu)'], short: ['yes', 'no', 'takai', 'ii', 'daijoubu', 'bit takai', 'very takai', 'onegai', 'thanks'], read: ['ちょっと高いですね。', 'はい、いいですよ。', 'いいえ、大丈夫です。'], fix: '1.5', can: 'change' }] },
    ],

    /* ---------- 它说错了（只用这一场说过的事） ---------- */
    wrong: [
      { id: 'w.from', pat: ['<COUNTRY>'], about: 'from', cls: 'COUNTRY', pool: ['country.spain', 'country.canada', 'country.japan', 'country.brazil'], say: { t: 'こちらはわたしの友だちです！{WRONG}から来ました！', m: 'w.from' }, re: { t: '{WRONG}から来ましたね？', m: 'w.from.re' }, half: { t: 'え？じゃあ、どこから来ましたか？', m: 'w.where' }, base: 'q.from', read: ['いいえ、{SAID}から来ました。', 'ちがいます。{SAID}です。', '{WRONG}じゃないです。{SAID}です。'], fix: '0.2' },
      { id: 'w.kin', pat: ['<SIB>'], about: 'kin', cls: 'SIB', pool: ['kin.brother', 'kin.sister'], say: { t: 'こちらはわたしの友だちです！{WRONG}がいます！', m: 'w.kin' }, re: { t: '{WRONG}がいますね？', m: 'w.kin.re' }, half: { t: 'え？じゃあ、だれがいますか？', m: 'ja.w.kin.half' }, base: 'q.kin', read: ['いいえ、{SAID}がいます。', 'ちがいます。{SAID}です。', '{WRONG}はいません。{SAID}がいます。'], fix: '2.1' },
      { id: 'w.age', pat: ['<N>(?= |$)'], about: 'age', cls: 'N', pool: ['n.40', 'n.70', 'n.5'], say: { t: 'こちらはわたしの友だちです！{WRONG}歳です！', m: 'w.age' }, re: { t: '{WRONG}歳ですね？', m: 'w.age.re' }, half: { t: 'え？じゃあ、何歳ですか？', m: 'w.old' }, base: 'q.age', read: ['いいえ、{SAID}歳です。', 'ちがいます。{SAID}歳です。', '{WRONG}歳じゃないです。{SAID}歳です。'], fix: '2.2' },
      { id: 'w.speak', pat: ['<LANG>'], about: 'speak', cls: 'LANG', pool: ['lang.russian', 'lang.italian', 'lang.korean', 'lang.french'], say: { t: 'こちらはわたしの友だちです！{WRONG}ができます！', m: 'w.speak' }, re: { t: '{WRONG}ができますね？', m: 'w.speak.re' }, half: { t: 'え？じゃあ、何語ですか？', m: 'ja.w.what.lang' }, base: 'q.speak', read: ['いいえ、{SAID}ができます。', 'ちがいます。{SAID}です。', '{WRONG}はできません。{SAID}ができます。'], fix: '0.4' },
      { id: 'w.want', pat: ['<COLOUR>'], about: 'want', cls: 'COLOUR', pool: ['colour.red', 'colour.blue', 'colour.yellow', 'colour.green'], say: { t: '{WRONG}でしたね！はい、どうぞ！', m: 'ja.w.want' }, re: { t: '{WRONG}ですね？', m: 'w.want.re' }, half: { t: 'え？じゃあ、どれですか？', m: 'w.which' }, base: 'q.colour', read: ['いいえ、{SAID}です。', 'ちがいます。{SAID}をおねがいします。', '{WRONG}じゃないです。{SAID}です。'], fix: '1.4' },
      { id: 'w.drink', pat: ['<DRINK>'], about: 'drink', cls: 'DRINK', pool: ['drink.tea', 'drink.water', 'drink.juice'], say: { t: '{WRONG}でしたね！はい、どうぞ！', m: 'ja.w.drink' }, re: { t: '{WRONG}ですね？', m: 'w.drink.re' }, half: { t: 'え？じゃあ、何ですか？', m: 'w.what' }, base: 'f.drink.a', read: ['いいえ、{SAID}です。', 'ちがいます。{SAID}をおねがいします。', '{WRONG}じゃないです。{SAID}です。'], fix: '1.3' },
      { id: 'w.food', pat: ['<FOOD>'], about: 'food', cls: 'FOOD', pool: ['food.bread', 'food.fish', 'food.apple'], say: { t: '{WRONG}でしたね！はい、どうぞ！', m: 'ja.w.food' }, re: { t: '{WRONG}ですね？', m: 'w.food.re' }, half: { t: 'え？じゃあ、何ですか？', m: 'w.what' }, base: 'f.food.a', read: ['いいえ、{SAID}です。', 'ちがいます。{SAID}をおねがいします。', '{WRONG}じゃないです。{SAID}です。'], fix: '1.3' },
      { id: 'w.look', about: 'look', cls: 'WHO', pool: ['who.man', 'who.woman'], say: { t: 'わかりました！あの人は{WRONG}ですね！', m: 'w.look' }, re: { t: '{WRONG}ですね？', m: 'w.look.re' }, half: { t: 'え？じゃあ、だれですか？', m: 'w.who' }, pic: 1, pat: ['<WHO>'], short: ['<WHO>'], no: ['^watashi (?:is|of)', '<WHO> is (?:iru|num)', t('suki|wear')], read: ['いいえ、{SAID}です。', 'ちがいます。{SAID}です。', '{WRONG}じゃないです。{SAID}です。'], fix: '2.3' },
    ],

    /* ---------- 收尾：说一整句给它听（石头够了、自己说得少的时候） ---------- */
    open: [
      { id: 'o.friend', open: 'ANY', say: { t: 'お友だちはどんな人ですか？', m: 'ja.o.friend' }, re: { t: '背が高いですか？やさしいですか？忙しいですか？', m: 'ja.o.friend.re' }, no: [t('dontknow|ka')], read: ['とてもやさしいです。', '友だちは背が高いです。', '髪が長いです。'], fix: '2.4', can: 'friend' },
      { id: 'o.me', open: 'ANY', say: { t: 'わたしはどんなライオンですか？', m: 'o.me' }, re: { t: '髪は長いですか？背は高いですか？', m: 'ja.o.me.re' }, no: [t('dontknow|ka')], read: ['髪が長いです。', 'とても大きいです。', 'やさしいライオンです。'], fix: '2.4', can: 'look' },
    ],

    /* ---------- 三道盾（不出试炼那天用过的） ---------- */
    shield: [
      { id: 's.name', base: 'q.name', say: { t: 'ストップ！お名前は？', m: 's.name' }, re: { t: 'お名前は何ですか？', m: 'q.name' } }, { id: 's.colour', base: 'q.colour', say: { t: 'あ！貝がよっつあります！どれがいいですか？', m: 's.colour' }, re: { t: '赤ですか？青ですか？黄色ですか？緑ですか？', m: 'f.bubble.a.re' } },
      { id: 's.how', base: 'q.feel', say: { t: 'わあ！強いですね！つかれましたか？', m: 'ja.s.how' }, re: { t: 'つかれましたか？元気ですか？', m: 'ja.q.feel.re' } }, { id: 's.drink', base: 'q.drink', say: { t: 'ストップ！お茶ですか？お水ですか？', m: 's.drink' }, re: { t: 'どちらがいいですか？', m: 's.drink.re' } },
      { id: 's.count', base: 'f.count.a', count: 1, say: { t: 'あ！貝はいくつありますか？', m: 's.count' }, re: { t: 'ひとつ、ふたつ…。いくつですか？', m: 's.count.re' }, reads: x => { const w = ['', 'ひとつ', 'ふたつ', 'みっつ', 'よっつ', 'いつつ', 'むっつ', 'ななつ', 'やっつ', 'ここのつ'][x.n] || x.n + 'こ'; return [w + 'です。', w + 'あります。', '貝は' + w + 'です。']; }, read: ['{N}です。', '{N}こです。', '{N}こあります。'] }, { id: 's.pal', base: 'q.pal', say: { t: 'あ！だれですか？お友だちですか？', m: 's.pal' }, re: { t: 'お友だちですか？', m: 'q.pal.re' } },
      { id: 's.ask', base: 'a.me', say: { t: 'じゃあ、わたしに聞いてください！', m: 's.ask' }, re: { t: 'どうぞ！聞いてください！', m: 'ja.a.re' } }, { id: 's.busy', base: 'q.busy', say: { t: '今、忙しいですか？', m: 's.busy' }, re: { t: '忙しいですか？忙しくないですか？', m: 's.busy.re' } },
    ],
    /* ---------- 三声呼唤 ---------- */
    call: [
      { id: 'c.come', say: { t: '...', m: 'c.come' }, pat: [t('lion|issho|iku|oide|kuru'), '(?:^| )tomodachi(?= |$)'], short: ['tomodachi', 'lion', 'oide', 'iku'], take: ['my.friend', 'this.is'], read: ['フォームライオンさん、友だちです！', 'フォームライオンさん、おねがいします！', 'わたしたちは友だちです！'], fix: '0.5', can: 'friend' },
      { id: 'c.fact', facts: 1, say: { t: '...', m: 'c.fact' }, fix: '2.2', can: 'look' },
      { id: 'c.own', open: 'ANY', say: { t: '...', m: 'c.own' }, read: ['とてもやさしいですね。', '友だちがいます。', 'わたしの友だちはライオンです。'], fix: '2.4', can: 'friend' },
    ],

    rest: [{ t: 'いいですね！とてもいいです！', m: 'r.good' }, { t: 'わあ！ありがとうございます！', m: 'r.wow' }, { t: 'とてもやさしいですね！', m: 'r.kind' }],
    skip: { t: '大丈夫ですよ！', m: 'x.okay' }, soft: { t: 'そうですか…。わたしはここにいますよ。', m: 'x.soft' }, again: { t: 'すみません、もう一度おねがいします！', m: 'x.again' },
    good: { t: 'よくわかりました！わたしたちはもう友だちです！', m: 'e.good' }, later: { t: 'とてもいい声ですね！じゃあ、また！', m: 'ja.e.later' }, gentle: { t: 'わたしたちは友だちです！じゃあ、また！', m: 'ja.e.gentle' },
    // 13 岁以下抽一张：替卡上的人回答，不说自己的真名、真住处
    cards: [
      { id: 'k.mia', who: 'mia', name: 'ミア', he: 'f', country: 'country.brazil', kin: [['n.1', 'kin.older-sister']], age: 9, tell: ['ミアです。', 'ブラジルから来ました。', '9歳です。', '姉が1人います。'] }, { id: 'k.leo', who: 'leo', name: 'レオ', he: 'm', country: 'country.italy', kin: [['n.2', 'kin.brother']], age: 10, tell: ['レオです。', 'イタリアから来ました。', '10歳です。', '弟が2人います。'] },
      { id: 'k.yuki', who: 'kidF', name: 'ゆき', he: 'f', country: 'country.japan', kin: [['n.1', 'kin.younger-brother']], age: 7, tell: ['ゆきです。', '日本から来ました。', '7歳です。', '弟が1人います。'] }, { id: 'k.lucas', who: 'athlete', name: 'ルーカス', he: 'm', country: 'country.france', kin: [], age: 8, tell: ['ルーカスです。', 'フランスから来ました。', '8歳です。', 'きょうだいはいません。'] },
      { id: 'k.sofia', who: 'lily', name: 'ソフィア', he: 'f', country: 'country.peru', kin: [['n.2', 'kin.sister']], age: 6, tell: ['ソフィアです。', 'ペルーから来ました。', '6歳です。', '姉が2人います。'] }, { id: 'k.ken', who: 'swimmer', name: 'ケン', he: 'm', country: 'country.china', kin: [['n.1', 'kin.younger-sister']], age: 11, tell: ['ケンです。', '中国から来ました。', '11歳です。', '妹が1人います。'] },
    ],
  } };
  // 三位女士里挑一位：「赤い人」「赤い服の人」「赤いの」「青です」都行
  function pickWho() { const p = pick('COLOUR'); p.no = [t('kudasai|onegai|morau|thing|kuru|umare|jin|gakusei|dontknow|coin|suki|ka|nani|doko|dare'), '^watashi (?:is|of)', '<COLOUR> (?:of )?(?:kaban|boushi|kami|me|megane|kutsu|hon|お茶|りんご)(?= |$)']; p.asks = []; return p; }
  B.words = { 'kin.sister': '女のきょうだい', 'kin.brother': '男のきょうだい', 'who.woman': '女の人', 'who.man': '男の人' };
  // 引擎没有这一场自己的词时拿来填空的（日语）；near 是打招呼那一步能念的。引擎接上这两栏才用得到
  B.example = { NAME: 'サム', COUNTRY: 'ブラジル', N: '20', LANG: 'スペイン語', JOB: '医者' }; B.near = ['こんにちは！', 'こんにちは、フォームライオンさん！', 'はじめまして！'];

  /* ==================== 日语说得不一样的那几句，意思写在这里（要在 mean.js 后面装） ==================== */
  // 一行七种：中、英、西、葡、日、繁中、印尼（和 mean.js 一样的次序）
  const M = {}, W = (m, zh, en, es, pt, ja, hant, id) => { M['ja.' + m] = { zh, en, es, pt, ja, 'zh-Hant': hant, id }; };
  W('f.speak', '我会说日语，还会说狮子话！吼！', 'I speak Japanese and Lion! Roar!', '¡Hablo japonés y león! ¡Grrr!', 'Eu falo japonês e a língua dos leões! Grrr!', '日本語とライオン語が話せるよ！ガオー！', '我會說日語，還會說獅子話！吼！', 'Aku bisa bahasa Jepang dan bahasa singa! Graaa!');
  W('f.colour', '蓝色！是水的颜色！', 'Blue! The colour of water!', '¡Azul! ¡El color del agua!', 'Azul! A cor da água!', '青！水の色だよ！', '藍色！是水的顏色！', 'Biru! Warna air!');
  W('f.eat', '鱼！请给我鱼！', 'Fish! Fish, please!', '¡Pescado! ¡Pescado, por favor!', 'Peixe! Peixe, por favor!', '魚！魚をちょうだい！', '魚！請給我魚！', 'Ikan! Minta ikan, ya!');
  W('q.from.re', '你的国家是哪里？', 'Which country are you from?', '¿De qué país eres?', 'De que país você é?', 'どこの国の人？', '你是哪個國家的人？', 'Kamu dari negara mana?');
  W('q.kin.re', '有哥哥吗？有妹妹吗？', 'Do you have a big brother? A little sister?', '¿Tienes un hermano mayor? ¿Una hermana menor?', 'Você tem um irmão mais velho? Uma irmã mais nova?', 'お兄さんはいる？妹さんはいる？', '有哥哥嗎？有妹妹嗎？', 'Kamu punya kakak laki-laki? Adik perempuan?');
  W('q.feel', '今天好热呀！你累了吗？', 'It\'s hot today, isn\'t it! Are you tired?', '¡Qué calor hace hoy! ¿Tienes cansancio?', 'Que calor hoje! Você está com cansaço?', '今日は暑いね！疲れた？', '今天好熱喔！你累了嗎？', 'Hari ini panas, ya! Kamu capek?');
  W('q.feel.re', '累了吗？精神好吗？', 'Are you tired? Are you well?', '¿Tienes cansancio? ¿Estás bien?', 'Está com cansaço? Está bem?', '疲れた？元気？', '累了嗎？精神好嗎？', 'Kamu capek? Kamu baik-baik saja?');
  W('q.fam', '我家有十口人！你家呢？几个人？', 'There are ten in my family! And yours? How many?', '¡En mi familia somos diez! ¿Y en la tuya? ¿Cuántos son?', 'Na minha família somos dez! E na sua? Quantos são?', 'うちは十人家族！きみの家は？何人？', '我家有十個人！你家呢？幾個人？', 'Keluargaku ada sepuluh orang! Keluargamu? Berapa orang?');
  W('q.busy.re', '你今天忙吗？', 'Are you busy today?', '¿Tienes mucho que hacer hoy?', 'Você tem muita coisa para fazer hoje?', '今日は忙しい？', '你今天忙嗎？', 'Hari ini kamu sibuk?');
  W('b.isee', '啊，这样啊！', 'Oh, I see!', '¡Ah, ya veo!', 'Ah, entendi!', 'ああ、そうなんだ！', '啊，這樣啊！', 'Oh, begitu!');
  W('a.re', '请吧！问我！', 'Go ahead! Ask me!', '¡Adelante! ¡Pregúntame!', 'Pode perguntar! Pergunte para mim!', 'どうぞ！聞いて！', '請吧！問我！', 'Silakan! Tanya aku!');
  W('a.old', '这是我的蛋糕！问问我几岁！', 'This is my cake! Ask me my age!', '¡Es mi pastel! ¡Pregúntame cuántos años tengo!', 'É o meu bolo! Pergunte quantos anos eu tenho!', 'ぼくのケーキだよ！年を聞いて！', '這是我的蛋糕！問問我幾歲！', 'Ini kueku! Tanya umurku!');
  W('a.old.re', '我的年纪！问我吧！', 'My age! Ask me!', '¡Mi edad! ¡Pregúntame!', 'A minha idade! Pergunte para mim!', 'ぼくの年！聞いて！', '我的年紀！問我吧！', 'Umurku! Tanya aku!');
  W('l.re', '头发怎么样？衣服怎么样？', 'How about the hair? How about the clothes?', '¿Y el pelo? ¿Y la ropa?', 'E o cabelo? E a roupa?', '髪はどう？服はどう？', '頭髮怎麼樣？衣服怎麼樣？', 'Rambutnya bagaimana? Bajunya bagaimana?');
  W('l.ask2', '看！有人！是谁呀？是什么样的人？', 'Look! There\'s somebody! Who is it? What are they like?', '¡Mira! ¡Hay alguien! ¿Quién es? ¿Cómo es?', 'Olhe! Tem alguém ali! Quem é? Como é essa pessoa?', 'あっ、だれかいるよ！だれ？どんな人？', '看！有人！是誰呀？是什麼樣的人？', 'Lihat! Ada orang! Siapa itu? Orangnya seperti apa?');
  W('f.bag.a', '欢迎！有红包、蓝包、绿包。你要哪个？', 'Welcome! I have a red bag, a blue bag and a green bag. Which one would you like?', '¡Hola! Tengo un bolso rojo, uno azul y uno verde. ¿Cuál quieres?', 'Olá! Tenho uma bolsa vermelha, uma azul e uma verde. Qual você quer?', 'いらっしゃい！赤いかばん、青いかばん、緑のかばんがあるよ。どれがいい？', '歡迎！有紅包包、藍包包、綠包包。你要哪個？', 'Selamat datang! Ada tas merah, tas biru, dan tas hijau. Kamu mau yang mana?');
  W('f.none', '八个币。哎呀，对不起！那个颜色的包没有了！', 'It\'s eight coins. Oh, sorry! We don\'t have that colour any more!', 'Son ocho monedas. ¡Ay, lo siento! ¡Ya no queda de ese color!', 'São oito moedas. Ah, desculpe! Não tem mais dessa cor!', '8コインだよ。あっ、ごめん！その色のかばんはもうないんだ！', '八個硬幣。哎呀，對不起！那個顏色的包包沒有了！', 'Delapan koin. Aduh, maaf! Tas warna itu sudah habis!');
  W('f.ten', '八个币。啊，不对！对不起，是十个币！可以吗？', 'It\'s eight coins. Oh no, wait! Sorry, it\'s ten coins! Okay?', 'Son ocho monedas. ¡Ay, no! ¡Perdón, son diez monedas! ¿Está bien?', 'São oito moedas. Ah, não! Desculpe, são dez moedas! Tudo bem?', '8コインだよ。あっ、ちがう！ごめん、10コインだ！いい？', '八個硬幣。啊，不對！對不起，是十個硬幣！可以嗎？', 'Delapan koin. Eh, bukan! Maaf, sepuluh koin! Boleh?');
  W('f.ten.re', '十个币。可以吗？', 'Ten coins. Okay?', 'Diez monedas. ¿Está bien?', 'Dez moedas. Tudo bem?', '10コインだよ。いい？', '十個硬幣。可以嗎？', 'Sepuluh koin. Boleh?');
  W('f.count.b.re', '红的？蓝的？黄的？', 'Red? Blue? Yellow?', '¿Rojo? ¿Azul? ¿Amarillo?', 'Vermelho? Azul? Amarelo?', '赤？青？黄色？', '紅的？藍的？黃的？', 'Merah? Biru? Kuning?');
  W('f.lost.b.re', '他妈妈是什么样的人？问问 Tim！', 'What is his mother like? Ask Tim!', '¿Cómo es su mamá? ¡Pregúntale a Tim!', 'Como é a mãe dele? Pergunte ao Tim!', 'お母さんはどんな人かな？ティムに聞いて！', '他媽媽是什麼樣的人？問問 Tim！', 'Ibunya seperti apa? Tanya Tim!');
  W('f.bubble.a', '哇！肥皂泡！你要什么颜色？', 'Wow! Soap bubbles! What colour would you like?', '¡Oh! ¡Burbujas de jabón! ¿Qué color quieres?', 'Uau! Bolhas de sabão! Que cor você quer?', 'わあ！シャボン玉だ！何色がいい？', '哇！泡泡！你要什麼顏色？', 'Wah! Gelembung sabun! Kamu mau warna apa?');
  W('f.food.a', '欢迎！有面包、鱼、苹果。你要什么？', 'Welcome! I have bread, fish and apples. What would you like?', '¡Hola! Tengo pan, pescado y manzanas. ¿Qué quieres?', 'Olá! Tenho pão, peixe e maçãs. O que você quer?', 'いらっしゃい！パン、魚、りんごがあるよ。何がいい？', '歡迎！有麵包、魚、蘋果。你要什麼？', 'Selamat datang! Ada roti, ikan, dan apel. Kamu mau apa?');
  W('f.cat', '三个币。啊！猫！对不起，你要的没有了！你要什么？', 'It\'s three coins. Oh! The cat! Sorry, there\'s none left! What would you like?', 'Son tres monedas. ¡Ay! ¡El gato! ¡Lo siento, ya no queda! ¿Qué quieres?', 'São três moedas. Ah! O gato! Desculpe, acabou! O que você quer?', '3コインだよ。あっ、猫が！ごめん、もうないんだ！何がいい？', '三個硬幣。啊！貓！對不起，你要的沒有了！你要什麼？', 'Tiga koin. Aduh! Kucingnya! Maaf, sudah habis! Kamu mau apa?');
  W('f.thirty', '三个币。啊，不对！对不起，是三十个币！可以吗？', 'It\'s three coins. Oh no, wait! Sorry, it\'s thirty coins! Okay?', 'Son tres monedas. ¡Ay, no! ¡Perdón, son treinta monedas! ¿Está bien?', 'São três moedas. Ah, não! Desculpe, são trinta moedas! Tudo bem?', '3コインだよ。あっ、ちがう！ごめん、30コインだ！いい？', '三個硬幣。啊，不對！對不起，是三十個硬幣！可以嗎？', 'Tiga koin. Eh, bukan! Maaf, tiga puluh koin! Boleh?');
  W('f.thirty.re', '三十个币。可以吗？', 'Thirty coins. Okay?', 'Treinta monedas. ¿Está bien?', 'Trinta moedas. Tudo bem?', '30コインだよ。いい？', '三十個硬幣。可以嗎？', 'Tiga puluh koin. Boleh?');
  W('w.kin.half', '咦？那你家里有谁？', 'Oh? Who do you have, then?', '¿Eh? Entonces, ¿a quién tienes?', 'Ué? Então, quem você tem?', 'え？じゃあ、だれがいるの？', '咦？那你家裡有誰？', 'Lho? Kalau begitu, kamu punya siapa?');
  W('w.what.lang', '咦？那是什么话？', 'Oh? Which language, then?', '¿Eh? Entonces, ¿qué idioma?', 'Ué? Então, que língua?', 'え？じゃあ、何語？', '咦？那是什麼話？', 'Lho? Kalau begitu, bahasa apa?');
  W('w.want', '你要的是这个颜色，对吧？给你！', 'It was this colour, right? Here you are!', 'Era este color, ¿verdad? ¡Toma!', 'Era esta cor, né? Aqui está!', 'この色だったよね？はい、どうぞ！', '你要的是這個顏色，對吧？給你！', 'Warna ini, kan? Ini, silakan!');
  W('w.drink', '你要喝的是这个，对吧？给你！', 'You wanted this drink, right? Here you are!', 'Querías beber esto, ¿verdad? ¡Toma!', 'Você queria beber isto, né? Aqui está!', '飲み物はこれだったよね？はい、どうぞ！', '你要喝的是這個，對吧？給你！', 'Kamu mau minum ini, kan? Ini, silakan!');
  W('w.food', '你要吃的是这个，对吧？给你！', 'You wanted this food, right? Here you are!', 'Querías comer esto, ¿verdad? ¡Toma!', 'Você queria comer isto, né? Aqui está!', '食べ物はこれだったよね？はい、どうぞ！', '你要吃的是這個，對吧？給你！', 'Kamu mau makan ini, kan? Ini, silakan!');
  W('o.friend', '你的朋友是什么样的人？', 'What is your friend like?', '¿Cómo es tu amigo o tu amiga?', 'Como é o seu amigo ou a sua amiga?', 'きみの友だちはどんな人？', '你的朋友是什麼樣的人？', 'Temanmu orangnya seperti apa?');
  W('o.friend.re', '个子高吗？人好吗？忙吗？', 'Tall? Kind? Busy?', '¿Es alto? ¿Es amable? ¿Tiene mucho que hacer?', 'É alto? É gentil? Tem muito o que fazer?', '背が高い？やさしい？忙しい？', '個子高嗎？人好嗎？忙嗎？', 'Tinggi? Baik hati? Sibuk?');
  W('o.me.re', '我的毛长吗？我个子高吗？', 'Is my hair long? Am I tall?', '¿Tengo el pelo largo? ¿Soy alto?', 'O meu pelo é comprido? Eu sou alto?', '毛は長い？背は高い？', '我的毛長嗎？我個子高嗎？', 'Rambutku panjang? Aku tinggi?');
  W('s.how', '哇！你好厉害！累了吗？', 'Wow! You are strong! Are you tired?', '¡Oh! ¡Cuánta fuerza! ¿Tienes cansancio?', 'Uau! Quanta força! Está com cansaço?', 'わあ！強いね！疲れた？', '哇！你好厲害！累了嗎？', 'Wah! Kamu kuat! Capek?');
  W('e.later', '你的声音真好听！回头见！', 'What a nice voice! See you later!', '¡Qué voz tan bonita! ¡Hasta luego!', 'Que voz bonita! Até logo!', 'とってもいい声だね！またね！', '你的聲音真好聽！待會見！', 'Suaramu bagus sekali! Sampai nanti!');
  W('e.gentle', '我们是朋友！回头见！', 'We\'re friends! See you later!', '¡Somos amigos! ¡Hasta luego!', 'Somos amigos! Até logo!', 'ぼくたちは友だち！またね！', '我們是朋友！待會見！', 'Kita teman! Sampai nanti!');
  root.ECHO_TRIAL_MEAN = Object.assign(root.ECHO_TRIAL_MEAN || {}, M); B.mean = M;

  // 前三座岛没教过、这里还是用了的词（每句都另有 m 那一栏的意思可看）：
  //   狮子说的：大きい、聞いてください、何色、何語、何冊・〜冊、お金、服、声、強い、大丈夫、それから、男の子、シャボン玉、ストップ、わかりました
  //   例句里的（看图说人那几张，前面几句都是教过的，后面才有这些）：白い、黒い、茶色、ピンク、小さい、若い、低い、太って、かわいい、こわい、着て、目、女の子、帽子、シャツ、ズボン、ひげ、ベルト、リボン、ネクタイ
  // 后来量出来漏掉的说法，按哪一问补在这里（'题' → 句型；'题/哪一样' → 看一看里那一样）。NO：看着像、其实没答的
  const FIND = id => { const M = B.mon.springlion, [a, f] = id.split('/'), q = M.q.concat(M.look, M.wrong, M.open, ...M.favour.map(x => x.steps.concat(x.twist))).find(x => x.id === a); return f ? q && q.facts.find(x => x.id === f) : q; };
  const MORE = (o, key, wrap) => { for (const ids in o) ids.split(' ').forEach(id => { const q = FIND(id), k = key || (id.includes('/') ? (q && q.wear ? 'also' : 'pat') : 'sure'); if (!q) throw new Error('没有这一问 ' + id); q[k] = (q[k] || []).concat(wrap ? o[ids].map(wrap) : o[ids]); }); };
  MORE({
    'q.kin': ['^(?:watashi )?(?:is )?num1x nin (?:dake|desu)'], 'q.age': ['num\\d+x (?:sai )?ni naru'], 'q.speak': ['(?:^| )(?:ie|gakkou|haha|chichi) .*<LANG>'], 'q.busy': ['(?:^| )naka shigoto'], 'q.pal': ['(?:^| )issho(?= |$)'], 'a.friend': ['^anohito mo lion'],
    'l.coat/who': ['^(?:very )?ane(?: desu| pol|$)'], 'l.coat/young': ['num(?:2\\d|3[0-5])x sai'], 'l.granny/kin': ['(?:^| )mysobo ni '], 'l.student/who': ['^(?:very )?ani(?: desu| pol|$)'],
    'f.bag.c.price f.food.c.price': ['num\\d+x coin ni suru', 'num\\d+x coin to iu', '^iyada'], 'f.drink.c.one': ['num2x nin de nomu'], 'f.lost.a': ['^nani .*namae$'], 'f.bubble.c.big': ['^ureshii', 'x_でっ'], 'o.friend': ['x_遊'], 'o.me': ['fuwafuwa'],
  });
  MORE({ 'q.job': ['^watashi of ie(?: |$)'] }, 'no');
  FIND('l.cook/fat').mute = 1;   // 听得懂，但不教人说「他很胖」

  root.ECHO_TRIAL = root.ECHO_TRIAL || {}; root.ECHO_TRIAL.ja = B;
  if (typeof module !== 'undefined' && module.exports) module.exports = B;
})(typeof window !== 'undefined' ? window : globalThis);
