// 回声岛 · 神兽岛的字（七种语言，键 leg.*，登记进 EchoI18n）。legend.js、legend-riddle.js、story.js 用。两个版本都装（老神兽打盹那一句家庭版也要）。
// 一行一句：键、简体中文、English、Español、Português、日本語、繁體中文、Bahasa Indonesia。西语 tú、葡语 você、印尼语 kamu、繁中用台湾说法。
// 说法的规矩和上课那几页一样（tools/teach/TEACH.md §0）：不说「错」「没过」，不叫考试（叫试炼）。
(function (root, make) {
  const T = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
  if (typeof window !== 'undefined') { window.EchoLegendStrings = T; if (window.EchoI18n) window.EchoI18n.add(T); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const LANGS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'], out = {}; LANGS.forEach(l => { out[l] = {}; });
  const W = (key, ...v) => LANGS.forEach((l, i) => { out[l]['leg.' + key] = v[i]; });

  /* ---------- 老神兽、小船、岛上 ---------- */
  W('doze', '{n} 在打盹。下次来再和它玩吧。', '{n} is taking a nap. Come back and play another time.', '{n} está echándose una siesta. Vuelve otro día a jugar.', '{n} está tirando uma soneca. Volte outro dia para brincar.', '{n} はお昼寝中。また今度遊びに来よう。', '{n} 在打瞌睡。下次來再跟牠玩吧。', '{n} sedang tidur siang. Datang lagi lain kali untuk bermain.');
  W('where', '要去哪儿？', 'Where to?', '¿Adónde vamos?', 'Para onde vamos?', 'どこへ行く？', '要去哪裡？', 'Mau ke mana?');
  W('stay', '先不去', 'Not now', 'Ahora no', 'Agora não', '今は行かない', '先不去', 'Nanti saja');
  W('back', '坐船回去吗？', 'Take the boat back?', '¿Volvemos en el bote?', 'Voltar de barco?', '船で帰る？', '要坐船回去嗎？', 'Naik perahu untuk pulang?');
  W('back.yes', '回去', 'Go back', 'Volver', 'Voltar', '帰る', '回去', 'Pulang');
  W('sign', '泉水很烫，看看就好。三面石鼓在路中间：先听，再说，然后敲。', 'The springs are hot, so just look. The three stone drums are in the middle of the path: listen, say it, then play.', 'El agua quema: solo míralas. Los tres tambores de piedra están en medio del camino: escucha, dilo y toca.', 'A água das fontes é muito quente: só olhe. Os três tambores de pedra ficam no meio do caminho: ouça, fale e toque.', '泉はとても熱いから、見るだけにしてね。道のまん中に石の太鼓が三つ。聞いて、言って、それからたたこう。', '泉水很燙，看看就好。三面石鼓在路中間：先聽，再說，然後敲。', 'Mata airnya panas, cukup dilihat saja. Tiga genderang batu ada di tengah jalan: dengarkan, ucapkan, lalu pukul.');
  W('spring', '泉水咕嘟咕嘟冒着泡，白色的石头是它一层一层留下来的。', 'The spring bubbles away. It made these white stone steps, layer by layer.', 'La fuente burbujea sin parar. Ella misma fue dejando estos escalones de piedra blanca, capa a capa.', 'A fonte borbulha sem parar. Foi ela que deixou estes degraus de pedra branca, camada por camada.', '泉がぶくぶくと湧いている。この白い石の段は、お湯が一枚一枚つくったもの。', '泉水咕嚕咕嚕冒著泡，白色的石頭是它一層一層留下來的。', 'Mata air itu bergelembung terus. Undakan batu putih ini terbentuk darinya, lapis demi lapis.');
  W('drums.done', '石鼓轻轻地响了一下。它们记得你。', 'The drums hum softly. They remember you.', 'Los tambores suenan bajito. Se acuerdan de ti.', 'Os tambores soam baixinho. Eles se lembram de você.', '太鼓がそっと鳴った。きみのことを覚えているみたい。', '石鼓輕輕地響了一下。它們記得你。', 'Genderang itu berbunyi pelan. Mereka mengingatmu.');
  W('piece', '稻草人脚下有一小块旧地图。上面画着一座冒白汽的小岛。', 'There is a scrap of an old map at the scarecrow\'s feet. It shows a small island with white steam.', 'A los pies del espantapájaros hay un trozo de un mapa viejo. Muestra una islita de la que sale vapor blanco.', 'Aos pés do espantalho há um pedaço de um mapa antigo. Ele mostra uma ilhazinha soltando vapor branco.', 'かかしの足もとに、古い地図のかけらがある。白い湯気の立つ小さな島が描いてある。', '稻草人腳下有一小塊舊地圖。上面畫著一座冒白煙的小島。', 'Di kaki orang-orangan sawah ada potongan peta tua. Ada gambar pulau kecil yang mengeluarkan uap putih.');
  W('out', '热水退下去了。狮头石那边，有谁走出来了！', 'The hot water is going down. Someone is coming out of the lion rock!', 'El agua caliente está bajando. ¡Alguien sale de la roca del león!', 'A água quente está baixando. Alguém está saindo da pedra do leão!', 'お湯が引いていく。ライオン岩から、だれか出てきた！', '熱水退下去了。獅頭石那邊，有誰走出來了！', 'Air panasnya surut. Ada yang keluar dari batu singa!');
  W('more', '它还想再听你说说。', 'It wants to hear more from you.', 'Quiere oírte hablar un poco más.', 'Ele quer ouvir você falar mais um pouco.', 'もっときみの話を聞きたいみたい。', '牠還想再聽你說說。', 'Dia masih ingin mendengar kamu bicara.');

  /* ---------- 三面石鼓 ---------- */
  W('r.t', '三面石鼓', 'The three stone drums', 'Los tres tambores de piedra', 'Os três tambores de pedra', '三つの石の太鼓', '三面石鼓', 'Tiga genderang batu');
  W('r.red', '红鼓，圆的记号', 'Red drum, circle mark', 'Tambor rojo, con un círculo', 'Tambor vermelho, com um círculo', '赤い太鼓、丸のしるし', '紅鼓，圓形記號', 'Genderang merah, tanda lingkaran');
  W('r.blue', '蓝鼓，方的记号', 'Blue drum, square mark', 'Tambor azul, con un cuadrado', 'Tambor azul, com um quadrado', '青い太鼓、四角のしるし', '藍鼓，方形記號', 'Genderang biru, tanda persegi');
  W('r.yellow', '黄鼓，三角的记号', 'Yellow drum, triangle mark', 'Tambor amarillo, con un triángulo', 'Tambor amarelo, com um triângulo', '黄色い太鼓、三角のしるし', '黃鼓，三角形記號', 'Genderang kuning, tanda segitiga');
  W('r.hear', '听，鼓后面有人在说话', 'Listen. Someone is talking behind the drums', 'Escucha. Alguien habla detrás de los tambores', 'Escute. Alguém está falando atrás dos tambores', '聞いて。太鼓のうしろでだれかが話しているよ', '聽，鼓後面有人在說話', 'Dengar. Ada yang bicara di balik genderang');
  W('r.say', '照着说一遍', 'Now you say it', 'Ahora dilo tú', 'Agora fale você', '同じように言ってみよう', '照著說一遍', 'Sekarang kamu yang mengucapkan');
  W('r.greet', '和大泡泡打个招呼', 'Say hello to the big bubble', 'Saluda a la gran burbuja', 'Cumprimente a bolha grande', '大きな泡にあいさつしよう', '和大泡泡打個招呼', 'Sapa gelembung besar itu');
  W('r.ask', '泡泡里是哪一面鼓？告诉它', 'Which drum is in the bubble? Tell it', '¿Qué tambor hay en la burbuja? Díselo', 'Qual tambor está na bolha? Diga a ela', '泡の中はどの太鼓？教えてあげよう', '泡泡裡是哪一面鼓？告訴它', 'Genderang mana yang ada di gelembung? Beri tahu dia');
  W('r.strike', '去敲刚才听到的那面鼓，听到几就敲几下', 'Play the drum you heard. Hit it as many times as you heard', 'Toca el tambor que escuchaste, tantas veces como lo escuchaste', 'Toque o tambor que você ouviu, tantas vezes quanto ouviu', '聞こえた太鼓を、聞こえた数だけたたこう', '敲剛才聽到的那面鼓，聽到幾就敲幾下', 'Pukul genderang yang kamu dengar, sebanyak yang kamu dengar');
  W('r.pick', '点一张你听到的', 'Tap the one you heard', 'Toca el que escuchaste', 'Toque no que você ouviu', '聞こえたほうをタップ', '點一張你聽到的', 'Ketuk yang kamu dengar');
  W('r.dong', '咚？再听一遍，慢一点', 'Dong? Listen once more, slowly', '¿Dong? Escucha otra vez, más despacio', 'Dong? Escute de novo, mais devagar', 'トン？もう一度、ゆっくり聞いてみよう', '咚？再聽一遍，慢一點', 'Dong? Dengarkan sekali lagi, pelan-pelan');
  W('r.once', '再说一遍给鼓听', 'Say it once more for the drums', 'Díselo otra vez a los tambores', 'Fale mais uma vez para os tambores', '太鼓にもう一度聞かせてあげて', '再說一遍給鼓聽', 'Ucapkan sekali lagi untuk genderang');
  W('r.ok', '说对了', "That's it", '¡Eso es!', 'Isso mesmo', 'そのとおり', '說對了', 'Benar');
  W('r.got', '听到了', 'I heard you', 'Te escuché', 'Ouvi você', '聞こえたよ', '聽到了', 'Aku dengar kamu');
  W('r.listen', '再听一遍', 'Listen again', 'Escuchar otra vez', 'Ouvir de novo', 'もう一度聞く', '再聽一遍', 'Dengarkan lagi');
  W('r.mic', '点一下，说出来', 'Tap and say it', 'Toca y dilo', 'Toque e fale', 'タップして言おう', '點一下，說出來', 'Ketuk lalu ucapkan');
  W('r.on', '听着呢', "I'm listening", 'Te escucho', 'Estou ouvindo', '聞いています', '聽著呢', 'Sedang mendengarkan');
  W('r.quiet', '现在不方便说', "I can't talk now", 'Ahora no puedo hablar', 'Agora não posso falar', '今は話せない', '現在不方便說', 'Sedang tidak bisa bicara');
  W('r.leave', '先走开', 'Leave for now', 'Me voy por ahora', 'Sair por enquanto', '今はやめておく', '先離開', 'Pergi dulu');
  W('r.nomic', '话筒没有打开，那就听了再敲吧。', "The microphone is off, so just listen and play.", 'El micrófono está apagado, así que escucha y toca.', 'O microfone está desligado, então só ouça e toque.', 'マイクがオフなので、聞いてからたたこう。', '麥克風沒有開，那就聽了再敲吧。', 'Mikrofon tidak aktif, jadi dengarkan lalu pukul saja.');

  /* ---------- 试炼：和它说几分钟话（teach/trial-ui.js） ---------- */
  W('t.t', '和它说话', 'Talking with it', 'Hablando con él', 'Conversando com ele', 'お話', '和牠說話', 'Mengobrol dengannya');
  W('t.stones', '亮起来的石头', 'Stones that light up', 'Piedras que se encienden', 'Pedras que se acendem', '光る石', '亮起來的石頭', 'Batu yang menyala');
  W('t.door', '它想先和你聊聊。想试试吗？', 'It wants to talk with you first. Want to try?', 'Primero quiere hablar contigo. ¿Quieres probar?', 'Primeiro ele quer conversar com você. Quer tentar?', 'まずは、おしゃべりがしたいみたい。やってみる？', '牠想先和你聊聊。想試試嗎？', 'Dia ingin mengobrol denganmu dulu. Mau coba?');
  W('t.back', '它还记得你。接着说吗？', 'It remembers you. Carry on?', 'Se acuerda de ti. ¿Seguimos?', 'Ele se lembra de você. Vamos continuar?', 'きみのことを覚えています。続きを話す？', '牠還記得你。接著說嗎？', 'Dia masih ingat kamu. Lanjutkan?');
  W('t.first', '先认识一下', 'Just getting to know each other', 'Primero, para conocerse', 'Primeiro, para se conhecerem', 'まずは顔合わせ', '先認識一下', 'Kenalan dulu');
  W('t.try', '试试', 'Try', 'Probar', 'Tentar', 'やってみる', '試試', 'Coba');
  W('t.opt', '听的设置', 'Listening settings', 'Ajustes de escucha', 'Ajustes de escuta', '聞き取りの設定', '聽的設定', 'Pengaturan mendengar');
  W('t.no', '先不了', 'Not now', 'Ahora no', 'Agora não', '今はやめておく', '先不要', 'Nanti saja');
  W('t.opt.auto', '我停下来一会儿，就算说完了', 'When I stop for a moment, I have finished', 'Si paro un momento, ya terminé', 'Se eu parar um pouco, é porque terminei', '少し黙ったら、話し終わったことにする', '我停下來一會兒，就算說完了', 'Kalau aku diam sebentar, berarti sudah selesai');
  W('t.opt.tap', '说完了我自己点一下', 'I tap when I have finished', 'Yo toco cuando termine', 'Eu toco quando terminar', '話し終わったら自分でタップする', '說完了我自己點一下', 'Aku ketuk sendiri kalau sudah selesai');
  W('t.okay', '好', 'OK', 'Está bien', 'Certo', 'OK', '好', 'Oke');
  W('t.enough', '今天说了好多。它明天还在这里。', 'You talked a lot today. It will still be here tomorrow.', 'Hoy hablaste mucho. Mañana seguirá aquí.', 'Você falou bastante hoje. Amanhã ele ainda estará aqui.', '今日はたくさん話したね。明日もここにいるよ。', '今天說了好多。牠明天還在這裡。', 'Hari ini kamu sudah banyak bicara. Besok dia masih di sini.');
  W('t.cant', '它听不见你。', 'It can’t hear you.', 'No puede oírte.', 'Ele não consegue ouvir você.', 'きみの声が聞こえないみたい。', '牠聽不見你。', 'Dia tidak bisa mendengarmu.');
  W('t.cant.p', '这台手机现在听不了你说话。可以打字跟它说，也可以去设置里打开话筒和语音识别。', 'This phone can’t listen to you right now. You can type instead, or turn on the microphone and speech recognition in Settings.', 'Ahora este celular no puede escucharte. Puedes escribir, o activar el micrófono y el reconocimiento de voz en Ajustes.', 'Agora este celular não consegue ouvir você. Você pode digitar, ou ligar o microfone e o reconhecimento de fala nos Ajustes.', '今、このスマホでは声を聞き取れません。文字で話すか、設定でマイクと音声認識をオンにしてください。', '這支手機現在聽不了你說話。可以打字跟牠說，也可以到設定裡打開麥克風和語音辨識。', 'Ponsel ini sedang tidak bisa mendengarmu. Kamu bisa mengetik, atau nyalakan mikrofon dan pengenalan suara di Pengaturan.');
  W('t.fix', '去设置', 'Open Settings', 'Abrir Ajustes', 'Abrir Ajustes', '設定を開く', '去設定', 'Buka Pengaturan');
  W('t.typeit', '打字跟它说', 'Type to it', 'Escribirle', 'Digitar para ele', '文字で話す', '打字跟牠說', 'Mengetik saja');
  W('t.type', '改成打字', 'Type instead', 'Mejor escribir', 'Prefiro digitar', '文字で答える', '改成打字', 'Ketik saja');
  W('t.type.ph', '写一句话', 'Write a sentence', 'Escribe una frase', 'Escreva uma frase', '文を書いてね', '寫一句話', 'Tulis satu kalimat');
  W('t.send', '给它', 'Send', 'Enviar', 'Enviar', '送る', '給牠', 'Kirim');
  W('t.speak', '改成说话', 'Speak instead', 'Mejor hablar', 'Prefiro falar', '声で答える', '改成說話', 'Bicara saja');
  W('t.mic', '点一下，回答它', 'Tap and answer', 'Toca y responde', 'Toque e responda', 'タップして答えよう', '點一下，回答牠', 'Ketuk lalu jawab');
  W('t.listen', '它在听', 'It is listening', 'Te está escuchando', 'Ele está ouvindo', '聞いているよ', '牠在聽', 'Dia sedang mendengarkan');
  W('t.listen.tap', '它在听。说完了点一下', 'It is listening. Tap when you finish', 'Te está escuchando. Toca al terminar', 'Ele está ouvindo. Toque quando terminar', '聞いているよ。話し終わったらタップ', '牠在聽。說完了點一下', 'Dia sedang mendengarkan. Ketuk kalau sudah selesai');
  W('t.again', '再听一遍，慢一点', 'Listen again, slower', 'Oírlo otra vez, más despacio', 'Ouvir de novo, mais devagar', 'もう一度ゆっくり聞く', '再聽一遍，慢一點', 'Dengarkan lagi, lebih pelan');
  W('t.see', '看字', 'See the words', 'Ver el texto', 'Ver o texto', '文字を見る', '看字', 'Lihat tulisannya');
  W('t.mean', '意思', 'Meaning', 'Significado', 'Significado', '意味', '意思', 'Artinya');
  W('t.help', '帮帮我', 'Help me', 'Ayúdame', 'Me ajude', 'ヒント', '幫幫我', 'Bantu aku');
  W('t.ok', '听明白了', 'It understood', 'Te entendió', 'Ele entendeu', '伝わったよ', '聽明白了', 'Dia mengerti');
  W('t.unsure', '它没听明白，再说一次吧。', 'It didn’t quite get that. Say it once more.', 'No te entendió bien. Dilo otra vez.', 'Ele não entendeu direito. Fale mais uma vez.', 'うまく伝わらなかったみたい。もう一度話してみて。', '牠沒聽明白，再說一次吧。', 'Dia belum mengerti. Coba katakan sekali lagi.');
  W('t.dump', '它问的是这一句。说一句短短的就够了。', 'Just answer this question. One short sentence is enough.', 'Responde solo a esta pregunta. Con una frase corta basta.', 'Responda só a esta pergunta. Uma frase curta já basta.', 'この質問にだけ答えてね。短いひとことで大丈夫。', '牠問的是這一句。說一句短短的就夠了。', 'Jawab pertanyaan ini saja. Satu kalimat pendek sudah cukup.');
  W('t.same', '这句刚才说过了，换一句吧。', 'You said that already. Try something else.', 'Eso ya lo dijiste. Prueba con otra frase.', 'Você já disse isso. Tente outra frase.', 'さっき聞いたよ。ほかの言い方をしてみて。', '這句剛才說過了，換一句吧。', 'Itu sudah kamu katakan. Coba kalimat lain.');
  W('t.heard', '我听到的是：', 'I heard: ', 'Escuché: ', 'Ouvi: ', '聞こえたのは：', '我聽到的是：', 'Yang kudengar: ');
  W('t.notme', '不是这样', 'That’s not it', 'No era eso', 'Não foi isso', 'ちがうよ', '不是這樣', 'Bukan begitu');
  W('t.askit', '现在你来问它。想知道什么就问什么。', 'Now you ask it. Ask anything you want to know.', 'Ahora pregunta tú. Lo que quieras saber.', 'Agora você pergunta. O que quiser saber.', '今度はきみが聞く番。知りたいことを聞いてみよう。', '現在你來問牠。想知道什麼就問什麼。', 'Sekarang kamu yang bertanya. Tanyakan apa saja.');
  W('t.asknow', '现在你来问它。', 'Now you ask it.', 'Ahora pregunta tú.', 'Agora você pergunta.', '今度はきみが聞く番。', '現在你來問牠。', 'Sekarang kamu yang bertanya.');
  W('t.askhim', '现在你来问这个小男孩。', 'Now you ask the little boy.', 'Ahora pregúntale al niño.', 'Agora pergunte ao menino.', '今度はこの男の子に聞いてみよう。', '現在你來問這個小男孩。', 'Sekarang tanyai anak kecil itu.');
  W('t.wind', '风有点大，靠近一点说。', 'It’s a bit windy. Come closer and say it.', 'Hace un poco de viento. Acércate y dilo.', 'Está ventando um pouco. Chegue mais perto e fale.', '風が強いみたい。もう少し近くで話してね。', '風有點大，靠近一點說。', 'Anginnya agak kencang. Bicaralah lebih dekat.');
  W('t.nosound', '我没听见。点话筒再试试，或者写给它。', 'I didn’t hear anything. Tap the microphone again, or write it.', 'No escuché nada. Toca el micrófono otra vez o escríbelo.', 'Não ouvi nada. Toque no microfone de novo ou escreva.', '聞こえなかったよ。もう一度マイクをタップするか、文字で書いてね。', '我沒聽見。點麥克風再試試，或者寫給牠。', 'Aku tidak mendengar apa-apa. Ketuk mikrofon lagi, atau tulis saja.');
  W('t.quiet', '不急，慢慢想。', 'No hurry. Take your time.', 'Sin prisa, piénsalo.', 'Sem pressa, pense com calma.', 'ゆっくり考えてね。', '不急，慢慢想。', 'Tidak usah buru-buru.');
  W('t.read', '这几句都可以说。点一下能听。', 'You can say any of these. Tap to listen.', 'Puedes decir cualquiera. Toca para oírla.', 'Você pode dizer qualquer uma. Toque para ouvir.', 'どれを言ってもいいよ。タップで聞けます。', '這幾句都可以說。點一下能聽。', 'Kamu bisa mengucapkan salah satunya. Ketuk untuk mendengar.');
  W('t.card', '今天你来当这个人', 'Today you are this person', 'Hoy eres esta persona', 'Hoje você é esta pessoa', '今日はこの人になろう', '今天你來當這個人', 'Hari ini kamu jadi orang ini');
  W('t.card.p', '它会问你的事。照这张卡说就行，不用说你自己的真名和住在哪里。', 'It will ask about you. Answer from this card. You don’t need to say your real name or where you live.', 'Te preguntará por ti. Responde con esta tarjeta. No hace falta decir tu nombre real ni dónde vives.', 'Ele vai perguntar sobre você. Responda com este cartão. Não precisa dizer seu nome verdadeiro nem onde você mora.', 'きみのことを聞かれます。このカードの人になって答えてね。本当の名前や住んでいる所は言わなくていいよ。', '牠會問你的事。照這張卡說就行，不用說你自己的真名和住在哪裡。', 'Dia akan bertanya tentangmu. Jawab sesuai kartu ini. Kamu tidak perlu menyebut nama asli atau tempat tinggalmu.');
  W('t.card.hear', '听听这张卡', 'Listen to this card', 'Escuchar la tarjeta', 'Ouvir o cartão', 'カードを聞く', '聽聽這張卡', 'Dengarkan kartu ini');
  W('t.on', '接着说', 'Carry on', 'Seguir', 'Continuar', '続ける', '接著說', 'Lanjut');
  W('t.stop', '先到这儿', 'Stop here for now', 'Lo dejamos aquí por ahora', 'Parar por aqui por enquanto', '今日はここまで', '先到這裡', 'Cukup sampai di sini dulu');
  W('t.pass', '它听懂你了，它喜欢和你说话。', 'It understands you, and it likes talking with you.', 'Te entiende, y le gusta hablar contigo.', 'Ele entende você e gosta de conversar com você.', '話がちゃんと通じたね。きみと話すのが好きみたい。', '牠聽懂你了，牠喜歡和你說話。', 'Dia mengerti kamu, dan dia senang mengobrol denganmu.');
  W('t.more', '它还想再听你说说。', 'It would like to hear more from you.', 'Quiere oírte un poco más.', 'Ele quer ouvir você mais um pouco.', 'もっときみの話を聞きたいみたい。', '牠還想再聽你說說。', 'Dia masih ingin mendengar ceritamu.');
  W('t.gentle', '今天先打个招呼。它记住你了。', 'Just a hello for today. It will remember you.', 'Por hoy, solo un saludo. Se acordará de ti.', 'Por hoje, só um oi. Ele vai se lembrar de você.', '今日はまず、ごあいさつ。きみのことを覚えたよ。', '今天先打個招呼。牠記住你了。', 'Hari ini cukup menyapa dulu. Dia akan mengingatmu.');
  W('t.fixes', '想练一练的话：', 'If you want some practice:', 'Si quieres practicar un poco:', 'Se quiser praticar um pouco:', '練習するなら：', '想練一練的話：', 'Kalau mau latihan sebentar:');
  W('t.soon', '练两分钟，马上能再来。', 'Practise for two minutes and come right back.', 'Practica dos minutos y vuelve enseguida.', 'Pratique dois minutos e volte logo.', '2分練習したら、すぐまた来られるよ。', '練兩分鐘，馬上能再來。', 'Latihan dua menit, lalu langsung ke sini lagi.');
  W('t.care', '谢谢你告诉我。我们先歇一会儿，泡泡狮会等你。', 'Thank you for telling me. Let’s take a break. Foamlion will wait for you.', 'Gracias por contármelo. Descansemos un rato. Foamlion te esperará.', 'Obrigado por me contar. Vamos descansar um pouco. O Foamlion vai esperar por você.', '話してくれてありがとう。少し休もう。フォームライオンは待っているよ。', '謝謝你告訴我。我們先休息一下，泡泡獅會等你。', 'Terima kasih sudah memberitahuku. Kita istirahat dulu. Foamlion akan menunggumu.');
  W('t.care.1', '如果你很难过，或者有人让你害怕、弄疼你，这不是你的错。', 'If you feel very sad, or someone scares or hurts you, it is not your fault.', 'Si te sientes muy mal, o alguien te da miedo o te hace daño, no es culpa tuya.', 'Se você está muito triste, ou se alguém assusta ou machuca você, a culpa não é sua.', 'とてもつらいときや、だれかに怖いこと、痛いことをされたとき、それはきみのせいではありません。', '如果你很難過，或者有人讓你害怕、弄痛你，這不是你的錯。', 'Kalau kamu sangat sedih, atau ada yang membuatmu takut atau menyakitimu, itu bukan salahmu.');
  W('t.care.2', '现在就去告诉一个你信得过的大人：家里人、老师，或者身边能帮你的人。要是马上有危险，请大人打当地的急救或报警电话。', 'Tell a grown-up you trust right now: family, a teacher, or someone near you who can help. If there is danger, ask them to call the emergency number where you live.', 'Cuéntaselo ahora a un adulto de confianza: tu familia, un maestro o alguien cerca que pueda ayudarte. Si hay peligro, que llame al número de emergencias de tu país.', 'Conte agora a um adulto em quem você confia: sua família, um professor ou alguém por perto que possa ajudar. Se houver perigo, peça para ligar para o número de emergência do seu país.', '今すぐ、信頼できる大人に話してください。家族、先生、近くで助けてくれる人なら、だれでもいいです。危ないときは、その国の緊急電話にかけてもらってください。', '現在就去告訴一個你信得過的大人：家裡人、老師，或者身邊能幫你的人。要是馬上有危險，請大人打當地的急救或報警電話。', 'Ceritakan sekarang juga kepada orang dewasa yang kamu percaya: keluarga, guru, atau orang di dekatmu yang bisa membantu. Kalau ada bahaya, minta mereka menelepon nomor darurat setempat.');
  W('t.skip', '下一个', 'Next one', 'Otra', 'Próxima', '次へ', '下一個', 'Berikutnya');
  W('t.see3', '看着画，说三样你看到的。', 'Look at the picture. Say three things you see.', 'Mira la imagen y di tres cosas que ves.', 'Olhe a imagem e diga três coisas que você vê.', '絵を見て、見えるものを三つ言ってみて。', '看著圖，說三樣你看到的。', 'Lihat gambarnya. Sebutkan tiga hal yang kamu lihat.');
  W('t.noLook', '听明白了！下一句，试着不看，自己说。', 'It understood! Try the next one without looking.', '¡Te entendió! Intenta la próxima sin mirar.', 'Ele entendeu! Tente a próxima sem olhar.', '伝わったよ！次は見ないで、自分のことばで言ってみよう。', '聽明白了！下一句，試著不看，自己說。', 'Dia mengerti! Coba yang berikutnya tanpa melihat.');
  W('t.soft', '它听到了。要是心里有很难过的事，也可以告诉家里人，或者你信得过的人。', 'It heard you. If something big is making you sad, you can also tell someone at home or someone you trust.', 'Te escuchó. Si algo grande te pone triste, también puedes contárselo a tu familia o a alguien de confianza.', 'Ele ouviu você. Se algo grande está deixando você triste, conte também para alguém de casa ou alguém de confiança.', 'ちゃんと聞いたよ。とてもつらいことがあるなら、おうちの人や、信じられる人にも話してみてね。', '牠聽到了。要是心裡有很難過的事，也可以告訴家裡的人，或是你信得過的人。', 'Dia mendengarmu. Kalau ada hal besar yang membuatmu sedih, ceritakan juga pada orang di rumah atau orang yang kamu percaya.');
  W('t.whole', '石头够了！它还想听你自己说两句整句。', 'You have enough stones! Now it just wants two whole sentences of your own.', '¡Ya tienes suficientes piedras! Solo quiere oír dos frases completas tuyas.', 'Já tem pedras suficientes! Agora ele só quer ouvir duas frases inteiras suas.', '石はもうじゅうぶん！あとは、自分のことばで文を二つ聞かせてほしいみたい。', '石頭夠了！牠還想聽你自己說兩句完整的話。', 'Batunya sudah cukup! Dia hanya ingin mendengar dua kalimat utuh darimu sendiri.');
  W('t.whole.p', '不看提示，自己说一整句，比如：', 'Say one whole sentence with no help. Like this:', 'Una frase completa, sin mirar los ejemplos. Por ejemplo:', 'Uma frase inteira, sem olhar os exemplos. Por exemplo:', 'お手本を見ないで、文をまるごと言ってみよう。たとえば：', '不看提示，自己說一整句，像這樣：', 'Satu kalimat utuh, tanpa melihat contoh. Misalnya:');
  W('t.whole.go', '再说两句', 'Say two more', 'Decir dos más', 'Dizer mais duas', 'あと二つ言う', '再說兩句', 'Ucapkan dua lagi');
  W('t.best', '你这次说得最完整的一句', 'The fullest sentence you said this time', 'La frase más completa que dijiste esta vez', 'A frase mais completa que você disse desta vez', '今回いちばんしっかり言えた文', '你這次說得最完整的一句', 'Kalimat terlengkap yang kamu ucapkan kali ini');
  W('spring.heal', '大家泡了泡温泉，又有力气了。', 'Everyone soaks in the warm spring and feels strong again.', 'Todos se dan un baño en la fuente termal y recuperan fuerzas.', 'Todos tomam um banho na fonte quente e recuperam as forças.', 'みんなで温泉につかって、元気になった。', '大家泡了泡溫泉，又有力氣了。', 'Semua berendam di mata air hangat dan kuat lagi.');
  W('rest', '它在泉水边歇着。下次带上它一起走吧。', 'It is resting by the spring. Bring it along next time.', 'Está descansando junto a la fuente. Llévalo contigo la próxima vez.', 'Está descansando perto da fonte. Leve-o com você da próxima vez.', '泉のそばで休んでいるよ。次はいっしょに連れていこう。', '牠在泉水邊休息。下次帶牠一起走吧。', 'Dia sedang beristirahat di dekat mata air. Ajak dia lain kali.');
  W('t.can.name', '你把名字说清楚了。', 'You said your name clearly.', 'Dijiste tu nombre con claridad.', 'Você disse seu nome com clareza.', '名前をはっきり言えたね。', '你把名字說清楚了。', 'Kamu menyebut namamu dengan jelas.');
  W('t.can.from', '你说清楚了自己从哪里来。', 'You said where you are from.', 'Explicaste de dónde eres.', 'Você contou de onde é.', 'どこから来たか伝えられたね。', '你說清楚了自己從哪裡來。', 'Kamu menjelaskan dari mana asalmu.');
  W('t.can.kin', '你讲了家里的兄弟姐妹。', 'You talked about brothers and sisters.', 'Hablaste de tus hermanos.', 'Você falou dos seus irmãos.', 'きょうだいのことを話せたね。', '你講了家裡的兄弟姊妹。', 'Kamu bercerita tentang saudaramu.');
  W('t.can.age', '你说清楚了几岁。', 'You said your age.', 'Dijiste tu edad.', 'Você disse sua idade.', '年齢を伝えられたね。', '你說清楚了幾歲。', 'Kamu menyebut umurmu.');
  W('t.can.speak', '你说了自己会讲什么话。', 'You said which languages you speak.', 'Dijiste qué idiomas hablas.', 'Você disse que línguas fala.', '何語を話すか伝えられたね。', '你說了自己會講什麼話。', 'Kamu menyebut bahasa yang kamu bisa.');
  W('t.can.feel', '你说出了自己现在怎么样。', 'You said how you feel.', 'Dijiste cómo te sientes.', 'Você disse como está se sentindo.', '今の気分を伝えられたね。', '你說出了自己現在怎麼樣。', 'Kamu menceritakan perasaanmu.');
  W('t.can.fam', '你讲了自己的家人。', 'You talked about your family.', 'Hablaste de tu familia.', 'Você falou da sua família.', '家族のことを話せたね。', '你講了自己的家人。', 'Kamu bercerita tentang keluargamu.');
  W('t.can.job', '你说清楚了一个人是做什么的。', 'You said what someone does.', 'Dijiste a qué se dedica alguien.', 'Você disse o que uma pessoa faz.', 'どんな仕事か伝えられたね。', '你說清楚了一個人是做什麼的。', 'Kamu menjelaskan pekerjaan seseorang.');
  W('t.can.colour', '你把颜色说清楚了。', 'You said the colour clearly.', 'Dijiste bien el color.', 'Você disse bem a cor.', '色を伝えられたね。', '你把顏色說清楚了。', 'Kamu menyebut warnanya dengan jelas.');
  W('t.can.want', '你说出了自己想要什么。', 'You said what you want.', 'Dijiste lo que quieres.', 'Você disse o que quer.', 'ほしいものを伝えられたね。', '你說出了自己想要什麼。', 'Kamu mengatakan apa yang kamu mau.');
  W('t.can.friend', '你讲了自己的朋友。', 'You talked about a friend.', 'Hablaste de un amigo.', 'Você falou de um amigo.', '友だちのことを話せたね。', '你講了自己的朋友。', 'Kamu bercerita tentang temanmu.');
  W('t.can.ask', '你会主动问别人了。', 'You asked a question of your own.', 'Hiciste tu propia pregunta.', 'Você fez a sua própria pergunta.', '自分から質問できたね。', '你會主動問別人了。', 'Kamu bisa mengajukan pertanyaan sendiri.');
  W('t.can.who', '你看出画里是谁，还说了出来。', 'You said who was in the picture.', 'Dijiste quién estaba en la imagen.', 'Você disse quem estava na imagem.', '絵の人がだれか伝えられたね。', '你看出畫裡是誰，還說了出來。', 'Kamu mengatakan siapa yang ada di gambar.');
  W('t.can.look', '你把一个人的样子讲清楚了。', 'You described how someone looks.', 'Describiste cómo es una persona.', 'Você descreveu a aparência de alguém.', '人の見た目を説明できたね。', '你把一個人的樣子講清楚了。', 'Kamu menggambarkan penampilan seseorang.');
  W('t.can.price', '你会问价钱了。', 'You asked for the price.', 'Preguntaste el precio.', 'Você perguntou o preço.', '値段を聞けたね。', '你會問價錢了。', 'Kamu bisa menanyakan harga.');
  W('t.can.change', '事情变了，你也接得上。', 'Things changed, and you kept up.', 'La situación cambió y supiste seguir.', 'A situação mudou e você acompanhou.', '急に変わっても、ちゃんと話せたね。', '事情變了，你也接得上。', 'Keadaannya berubah, dan kamu tetap bisa menjawab.');
  W('t.can.count', '你把数目说清楚了。', 'You said how many.', 'Dijiste cuántos hay.', 'Você disse quantos eram.', '数を伝えられたね。', '你把數目說清楚了。', 'Kamu menyebut jumlahnya dengan jelas.');

  /* ---------- 过了以后：三道回声盾、三声呼唤（legend-fight.js） ---------- */
  W('f.door', '它认得你的声音了。和它比一比吗？', 'It knows your voice now. Want to see how strong it is?', 'Ya conoce tu voz. ¿Quieres medir fuerzas con él?', 'Ele já conhece a sua voz. Quer medir forças com ele?', 'きみの声を覚えたよ。力くらべをしてみる？', '牠認得你的聲音了。要跟牠比一比嗎？', 'Dia sudah mengenal suaramu. Mau adu kekuatan dengannya?');
  W('f.again', '它还在等你。开过的盾不会再合上。接着比吗？', 'It is still waiting for you. The shields you opened stay open. Carry on?', 'Te sigue esperando. Los escudos que abriste siguen abiertos. ¿Seguimos?', 'Ele ainda está esperando você. Os escudos que você abriu continuam abertos. Vamos continuar?', 'まだ待っていてくれたよ。開いた盾はもう閉じません。続きをする？', '牠還在等你。打開過的盾不會再合上。要接著比嗎？', 'Dia masih menunggumu. Perisai yang sudah terbuka tidak akan menutup lagi. Lanjutkan?');
  W('f.go', '比一比', "Let's go", '¡Vamos!', 'Vamos!', '力くらべ', '比一比', 'Ayo!');
  W('f.hello', '{n}在等你。让它看看你的本事！', '{n} is waiting. Show it what you can do!', '{n} te espera. ¡Enséñale lo que sabes hacer!', '{n} está esperando. Mostre do que você é capaz!', '{n}が待っているよ。きみの力を見せてあげよう！', '{n}在等你。讓牠看看你的本事！', '{n} sudah menunggu. Tunjukkan kemampuanmu!');
  W('f.mercy', '它看你这么认真，把力气收了一点。', 'It sees how hard you are trying, so it is holding back a little.', 'Ve cuánto te esfuerzas, así que se contiene un poco.', 'Ele vê o quanto você se esforça e está pegando mais leve.', 'きみのがんばりを見て、少し手かげんしてくれるみたい。', '牠看你這麼認真，把力氣收了一點。', 'Dia melihat usahamu, jadi dia menahan tenaganya sedikit.');
  W('f.up', '回声盾张开了！现在打不进去。', 'An echo shield is up! Nothing gets through.', '¡Se abrió un escudo de eco! Ahora no pasa nada.', 'Um escudo de eco apareceu! Agora nada passa.', 'こだまの盾が出た！今は攻撃が届かない。', '回聲盾張開了！現在打不進去。', 'Perisai gema muncul! Serangan tidak bisa tembus.');
  W('f.q', '回答它，盾就开了', 'Answer it to open the shield', 'Respóndele y el escudo se abrirá', 'Responda e o escudo se abre', '答えると盾が開くよ', '回答牠，盾就開了', 'Jawab, dan perisainya terbuka');
  W('f.open', '盾开了！', 'The shield is open!', '¡El escudo se abrió!', 'O escudo se abriu!', '盾が開いた！', '盾開了！', 'Perisainya terbuka!');
  W('f.calls', '它不打了，静静地看着你。喊它三声吧。', 'It stops fighting and looks at you. Call it three times.', 'Deja de luchar y te mira en silencio. Llámalo tres veces.', 'Ele para de lutar e olha para você. Chame-o três vezes.', '戦うのをやめて、じっとこちらを見ている。三回呼びかけてみよう。', '牠不打了，靜靜地看著你。喊牠三聲吧。', 'Dia berhenti bertarung dan menatapmu. Panggil dia tiga kali.');
  W('f.c.come', '叫它一声，请它跟你一起走。', 'Call it. Ask it to come with you.', 'Llámalo. Pídele que vaya contigo.', 'Chame-o. Peça para ele ir com você.', '呼びかけて、いっしょに行こうとさそおう。', '叫牠一聲，請牠跟你一起走。', 'Panggil dia. Ajak dia ikut denganmu.');
  W('f.c.fact', '说一件它告诉过你的事。', 'Say one thing it told you about itself.', 'Di una cosa que te contó sobre él.', 'Diga uma coisa que ele contou sobre si.', 'この子が教えてくれたことを、一つ言ってみよう。', '說一件牠告訴過你的事。', 'Sebutkan satu hal yang pernah dia ceritakan tentang dirinya.');
  W('f.c.own', '再对它说一句你自己的话。说什么都行。', 'Now tell it something of your own. Anything you like.', 'Ahora dile algo tuyo. Lo que quieras.', 'Agora diga a ele algo seu. O que você quiser.', '最後に、きみの言葉で一言。何でもいいよ。', '再對牠說一句你自己的話。說什麼都行。', 'Sekarang katakan sesuatu dari dirimu sendiri. Apa saja boleh.');
  W('f.struggle', '它抖了抖鬃毛，凑近了听。', 'It shakes its mane and comes closer to listen.', 'Sacude la melena y se acerca a escuchar.', 'Ele balança a juba e chega mais perto para ouvir.', 'たてがみをふるわせて、耳を近づけてくれた。', '牠抖了抖鬃毛，湊近了聽。', 'Dia menggoyangkan surainya dan mendekat untuk mendengar.');
  W('f.lose.t', '先歇一歇', 'Time for a rest', 'Un descanso', 'Hora de descansar', 'ひと休みしよう', '先休息一下', 'Istirahat dulu');
  W('f.lose.p', '你的怪兽们累了。打掉的体力和开过的盾都还在，它会等你。', 'Your monsters are tired. Your progress and the shields you opened are kept, and it will wait for you.', 'Tus monstruos están cansados. Todo lo que avanzaste y los escudos abiertos se quedan como están, y él te esperará.', 'Seus monstros estão cansados. O que você já avançou e os escudos abertos ficam como estão, e ele vai esperar você.', 'きみのモンスターたちは、へとへと。減らした体力も、開いた盾もそのまま。この子は待っていてくれるよ。', '你的怪獸們累了。打掉的體力和開過的盾都還在，牠會等你。', 'Monster-monstermu kelelahan. Kemajuanmu dan perisai yang sudah terbuka tetap tersimpan, dan dia akan menunggumu.');
  W('f.lose.go', '去泡泡温泉', 'Soak in the spring', 'Ir a la fuente', 'Ir para a fonte', '温泉につかる', '去泡泡溫泉', 'Berendam dulu');
  W('f.rested', '泡了泡温泉，大家又有力气了。它还在狮头石那边等你。', 'After a soak in the warm spring, everyone feels strong again. It is still waiting by the lion rock.', 'Después de un baño en la fuente termal, todos han recuperado fuerzas. Sigue esperándote junto a la roca del león.', 'Depois de um banho na fonte quentinha, todos recuperaram as forças. Ele ainda está esperando perto da pedra do leão.', '温泉につかって、みんな元気になったよ。あの子はライオン岩のところで待っている。', '泡了泡溫泉，大家又有力氣了。牠還在獅頭石那邊等你。', 'Setelah berendam di mata air hangat, semuanya kuat lagi. Dia masih menunggu di dekat batu singa.');
  W('f.flee', '先走开吗？', 'Leave for now?', '¿Lo dejamos por ahora?', 'Sair por enquanto?', '今はやめておく？', '先離開嗎？', 'Pergi dulu?');
  W('f.flee.p', '打到哪儿都记着。它会在这里等你。', 'Your progress is kept. It will wait for you here.', 'Tu avance queda guardado. Te esperará aquí.', 'Seu progresso fica guardado. Ele vai esperar você aqui.', 'ここまでのことは覚えているよ。ここで待っていてくれるからね。', '打到哪裡都記著。牠會在這裡等你。', 'Kemajuanmu tersimpan. Dia akan menunggumu di sini.');
  W('f.aria.sh', '回声盾，开了 {n} 道', 'Echo shields, {n} open', 'Escudos de eco, {n} abiertos', 'Escudos de eco, {n} abertos', 'こだまの盾、開いた数 {n}', '回聲盾，開了 {n} 道', 'Perisai gema, {n} terbuka');
  W('f.aria.call', '光圈，合上了 {n} 个', 'Rings of light, {n} closed', 'Anillos de luz, {n} cerrados', 'Anéis de luz, {n} fechados', '光の輪、閉じた数 {n}', '光圈，合上了 {n} 個', 'Cincin cahaya, {n} tertutup');

  /* ---------- 家长那一页（legend.js 的 parentHTML；自己学的人在「更多」里看到同一块） ---------- */
  W('p.h', '🫧 和{n}说话', '🫧 Talking with {n}', '🫧 Hablando con {n}', '🫧 Conversas com {n}', '🫧 {n}とのお話', '🫧 和{n}說話', '🫧 Mengobrol dengan {n}');
  W('p.last', '{d}，说了 {m} 分钟。', '{d}: talked for {m} min.', '{d}: {m} min de conversación.', '{d}: {m} min de conversa.', '{d}、{m}分お話ししました。', '{d}，說了 {m} 分鐘。', '{d}: mengobrol {m} menit.');
  W('p.sum', '亮了 {s} 块石头，自己说了 {o} 句完整的话。', 'Stones lit: {s}. Full sentences said without help: {o}.', 'Piedras encendidas: {s}. Frases completas dichas sin ayuda: {o}.', 'Pedras acesas: {s}. Frases completas ditas sem ajuda: {o}.', '光った石は{s}個。自分で言えた文は{o}つ。', '亮了 {s} 塊石頭，自己說了 {o} 句完整的話。', 'Batu yang menyala: {s}. Kalimat utuh yang diucapkan sendiri: {o}.');
  W('p.can', '做得到：{l}。', 'Can do: {l}.', 'Ya sabe: {l}.', 'Já consegue: {l}.', 'できること：{l}。', '做得到：{l}。', 'Sudah bisa: {l}.');
  W('p.fix', '下次可以练：', 'Good to practise next:', 'Para practicar ahora:', 'Para praticar agora:', '次に練習するなら：', '下次可以練：', 'Bisa dilatih berikutnya:');
  W('p.at', '{t}（第 {a} 座岛第 {b} 节）', '{t} (island {a}, lesson {b})', '{t} (isla {a}, lección {b})', '{t} (ilha {a}, lição {b})', '{t}（{a}番目の島・レッスン{b}）', '{t}（第 {a} 座島第 {b} 節）', '{t} (pulau {a}, pelajaran {b})');
  W('p.old', '以前几次：', 'Earlier:', 'Antes:', 'Antes:', 'これまで：', '以前幾次：', 'Sebelumnya:');
  W('p.old.1', '{d} · {s} 块石头 · {o} 句', '{d} · stones: {s} · sentences: {o}', '{d} · piedras: {s} · frases: {o}', '{d} · pedras: {s} · frases: {o}', '{d} ・ 石 {s}個 ・ 文 {o}つ', '{d} · {s} 塊石頭 · {o} 句', '{d} · batu: {s} · kalimat: {o}');
  W('p.met', '打过招呼了，还没有好好说过一次。', 'They have said hello, but have not had a full talk yet.', 'Ya se han saludado, pero todavía no han tenido una charla completa.', 'Já se cumprimentaram, mas ainda não tiveram uma conversa completa.', 'あいさつはしました。ゆっくりお話しするのは、まだこれからです。', '打過招呼了，還沒有好好說過一次。', 'Sudah saling menyapa, tapi belum mengobrol sampai selesai.');
  W('p.st', '它已经听懂了，不用再试。回声盾开了 {n} 道。', 'It understands now, so there is no need to try again. Echo shields open: {n}.', 'Ya se entienden y no hace falta repetirlo. Escudos de eco abiertos: {n}.', 'Eles já se entendem, não é preciso repetir. Escudos de eco abertos: {n}.', 'もう話が通じています。くり返す必要はありません。開いたこだまの盾：{n}', '牠已經聽懂了，不用再試。回聲盾開了 {n} 道。', 'Dia sudah mengerti, jadi tidak perlu diulang. Perisai gema yang terbuka: {n}.');
  W('p.got', '{d}，它成了伙伴。', '{d}: it joined the team.', '{d}: se unió al equipo.', '{d}: ele entrou para o time.', '{d}、なかまになりました。', '{d}，牠成了夥伴。', '{d}: dia bergabung dengan tim.');
  W('p.note', '这是游戏里的记录，只用来安排接下来练什么。说话只在这台手机上判断，不保存录音，也不保存说过的话。', 'This is a game record, used only to choose what to practise next. Speech is checked on this phone only. No recordings are kept, and neither are the words that were said.', 'Es un registro del juego y solo sirve para elegir qué practicar. Lo que se dice se comprueba solo en este celular. No se guardan grabaciones ni las frases dichas.', 'É um registro do jogo e só serve para escolher o que praticar. A fala é conferida apenas neste celular. Nenhuma gravação é guardada, nem as frases ditas.', 'これはゲームの記録で、次に何を練習するかを決めるためだけに使います。話した内容の判定はこのスマホの中だけで行い、録音も言葉も保存しません。', '這是遊戲裡的記錄，只用來安排接下來練什麼。說話只在這支手機上判斷，不保存錄音，也不保存說過的話。', 'Ini catatan permainan, hanya untuk memilih latihan berikutnya. Ucapan hanya diperiksa di ponsel ini. Rekaman tidak disimpan, begitu juga kata-kata yang diucapkan.');
  W('p.care', '在小岛上和{n}说话的时候，说到了难过、害怕或者危险的事。', 'While talking with {n} on the isle, something sad, scary or unsafe came up.', 'Mientras hablaba con {n} en la isla, salió algo triste, que da miedo o peligroso.', 'Ao conversar com {n} na ilha, surgiu algo triste, assustador ou perigoso.', '島で{n}と話しているとき、つらいこと、怖いこと、危ないことが話に出ました。', '在小島上和{n}說話的時候，說到了難過、害怕或者危險的事。', 'Saat mengobrol dengan {n} di pulau, muncul hal yang sedih, menakutkan, atau berbahaya.');
  W('p.care.p', '说的话没有保存。请找个安静的时候问问。', 'The words were not saved. Please find a quiet moment to ask about it.', 'Las palabras no se guardaron. Busca un momento tranquilo para preguntarle.', 'As palavras não foram guardadas. Procure um momento tranquilo para perguntar.', '話した言葉は保存していません。落ち着いたときに、そっと聞いてみてください。', '說的話沒有保存。請找個安靜的時候問問。', 'Kata-katanya tidak disimpan. Cari waktu yang tenang untuk menanyakannya.');
  // 「做得到」里的说法，一样几个字
  W('p.c.name', '说名字', 'saying a name', 'decir el nombre', 'dizer o nome', '名前を言う', '說名字', 'menyebut nama');
  W('p.c.from', '说从哪里来', 'saying where someone is from', 'decir de dónde es', 'dizer de onde é', '出身を言う', '說從哪裡來', 'menyebut asal');
  W('p.c.kin', '说兄弟姐妹', 'talking about brothers and sisters', 'hablar de los hermanos', 'falar dos irmãos', 'きょうだいの話をする', '說兄弟姊妹', 'bercerita tentang saudara');
  W('p.c.age', '说几岁', 'saying an age', 'decir la edad', 'dizer a idade', '年齢を言う', '說幾歲', 'menyebut umur');
  W('p.c.speak', '说会讲什么话', 'naming languages', 'decir qué idiomas habla', 'dizer que línguas fala', '話せる言葉を言う', '說會講什麼話', 'menyebut bahasa yang dikuasai');
  W('p.c.feel', '说现在怎么样', 'saying how someone feels', 'decir cómo se siente', 'dizer como se sente', '気分を言う', '說現在怎麼樣', 'menceritakan perasaan');
  W('p.c.fam', '说家里人', 'talking about family', 'hablar de la familia', 'falar da família', '家族の話をする', '說家裡人', 'bercerita tentang keluarga');
  W('p.c.job', '说做什么工作', 'saying what someone does', 'decir en qué trabaja alguien', 'dizer o que alguém faz', '仕事を言う', '說做什麼工作', 'menyebut pekerjaan');
  W('p.c.colour', '挑颜色', 'choosing a colour', 'elegir un color', 'escolher uma cor', '色を選ぶ', '挑顏色', 'memilih warna');
  W('p.c.want', '说想要什么', 'saying what to have', 'decir qué quiere', 'dizer o que quer', 'ほしいものを言う', '說想要什麼', 'mengatakan apa yang diinginkan');
  W('p.c.friend', '说自己的朋友', 'talking about a friend', 'hablar de un amigo', 'falar de um amigo', '友だちの話をする', '說自己的朋友', 'bercerita tentang teman');
  W('p.c.ask', '自己提问', 'asking a question', 'hacer preguntas', 'fazer perguntas', '自分から質問する', '自己提問', 'mengajukan pertanyaan');
  W('p.c.who', '说画里是谁', 'saying who is in a picture', 'decir quién hay en una imagen', 'dizer quem está na imagem', '絵の人を言う', '說畫裡是誰', 'menyebut siapa di gambar');
  W('p.c.look', '说一个人的样子', 'describing how someone looks', 'describir a una persona', 'descrever uma pessoa', '人の見た目を言う', '說一個人的樣子', 'menggambarkan penampilan orang');
  W('p.c.price', '问价钱', 'asking the price', 'preguntar el precio', 'perguntar o preço', '値段を聞く', '問價錢', 'menanyakan harga');
  W('p.c.change', '事情变了也接得上', 'coping when plans change', 'seguir cuando algo cambia', 'continuar quando algo muda', '急に変わっても答える', '事情變了也接得上', 'tetap menjawab saat keadaan berubah');
  W('p.c.count', '说数目', 'saying how many', 'decir cuántos hay', 'dizer quantos são', '数を言う', '說數目', 'menyebut jumlah');

  /* ---------- 测试开关（只有测试版的包、本机开发时看得到） ---------- */
  W('dev.t', '神兽岛测试', 'Legend isle test', 'Prueba de la isla', 'Teste da ilha', '島のテスト', '神獸島測試', 'Uji pulau');
  W('dev.go', '直接上岛', 'Go to the isle', 'Ir a la isla', 'Ir para a ilha', '島へ行く', '直接上島', 'Ke pulau');
  W('dev.riddle', '谜题重来', 'Redo the riddle', 'Repetir el acertijo', 'Refazer o enigma', 'なぞをやり直す', '謎題重來', 'Ulangi teka-teki');
  W('dev.pass', '记成已经过了试炼', 'Mark the trial as done', 'Marcar la prueba como hecha', 'Marcar a prova como feita', '試練をすませたことにする', '記成已經過了試煉', 'Tandai ujian selesai');
  W('dev.day', '今天的次数清零', "Reset today's count", 'Poner a cero el día', 'Zerar o dia', '今日の回数を戻す', '今天的次數歸零', 'Atur ulang hitungan hari ini');
  W('dev.shield', '盾和体力重来', 'Reset shields and strength', 'Reiniciar escudos y energía', 'Reiniciar escudos e energia', '盾と体力を戻す', '盾和體力重來', 'Atur ulang perisai dan tenaga');
  W('dev.wipe', '全部复原', 'Reset everything', 'Reiniciar todo', 'Reiniciar tudo', 'すべて元に戻す', '全部復原', 'Atur ulang semua');
  W('dev.ok', '好了', 'Done', 'Hecho', 'Pronto', '完了', '好了', 'Selesai');
  return out;
});
