// 回声岛 · 上课这几页的字（七种语言，键 te.l.*，登记进 EchoI18n）。teach/steps.js、teach/lesson.js 用：EchoI18n.t('te.l.…')。
// 一行一句：键、简体中文、English、Español、Português、日本語、繁體中文、Bahasa Indonesia。说法的规矩在 tools/teach/TEACH.md §0、§5：
// 不说「错」、不说「没过」、不叫考试、不说「英语」（写死了别的课就不对）；对话里的人不分男女。复数写成 [一个, 几个]。
(function (root, make) {
  const T = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
  if (typeof window !== 'undefined') { window.TeachStringsLesson = T; if (window.EchoI18n) window.EchoI18n.add(T); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const LANGS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'], out = {}; LANGS.forEach(l => { out[l] = {}; });
  const W = (key, ...v) => LANGS.forEach((l, i) => { out[l]['te.l.' + key] = Array.isArray(v[i]) ? { one: v[i][0], other: v[i][1] } : v[i]; });

  /* ---------- 到处都有的 ---------- */
  W('x', '停在这儿', 'Stop here', 'Parar aquí', 'Parar aqui', 'ここでやめる', '停在這裡', 'Berhenti di sini');
  W('of', '第 {n} 个，一共 {of} 个', '{n} of {of}', '{n} de {of}', '{n} de {of}', '{of}のうち{n}つ目', '第 {n} 個，一共 {of} 個', '{n} dari {of}');
  W('go', '接着来', 'Carry on', 'Seguir', 'Continuar', 'つづける', '接著來', 'Lanjut');
  W('quiet', '现在不方便', 'Not right now', 'Ahora no puedo', 'Agora não posso', '今はできない', '現在不方便', 'Sedang tidak bisa');
  W('slow', '慢一点', 'Slower', 'Más despacio', 'Mais devagar', 'ゆっくり', '慢一點', 'Lebih pelan');
  W('listen', '听一遍', 'Listen', 'Escuchar', 'Ouvir', '聞く', '聽一遍', 'Dengarkan');
  W('again', '再说一遍', 'Say it again', 'Otra vez', 'De novo', 'もう一度', '再說一遍', 'Ulangi');
  W('hint', '看提示', 'Show me', 'Ver una pista', 'Ver uma dica', 'ヒント', '看提示', 'Lihat petunjuk');
  W('old', '以前带回来的', 'From before', 'De antes', 'De antes', '前のことば', '以前帶回來的', 'Dari sebelumnya');
  W('yes', '好', 'Yes', 'Sí', 'Sim', 'はい', '好', 'Ya');
  W('no', '不用', 'No', 'No', 'Não', 'いいえ', '不用', 'Tidak');
  W('later', '先不用', 'Not now', 'Ahora no', 'Agora não', '今はしない', '先不用', 'Nanti saja');

  /* ---------- 线轮（话筒）底下那一行 ---------- */
  W('mic.say', '跟着说', 'Say it', 'Repite en voz alta', 'Fale junto', 'まねして言おう', '跟著說', 'Ikuti dan ucapkan');
  W('mic.tap', '点一下，说出来', 'Tap and say it', 'Toca y dilo', 'Toque e fale', 'タップして言おう', '點一下，說出來', 'Ketuk lalu ucapkan');
  W('mic.on', '听着呢', "I'm listening", 'Te escucho', 'Estou ouvindo', '聞いています', '聽著呢', 'Sedang mendengarkan');
  W('mic.turn', '该你说了，听着呢', "Your turn, I'm listening", 'Tu turno, te escucho', 'Sua vez, estou ouvindo', 'あなたの番です。どうぞ', '換你說了，聽著呢', 'Giliranmu, silakan bicara');
  W('mic.read', '念一句，或者点一句', 'Say one, or tap one', 'Di una o toca una', 'Fale uma ou toque em uma', '声に出すか、タップ', '念一句，或者點一句', 'Ucapkan satu atau ketuk satu');
  W('mic.busy', '马上好', 'One moment', 'Un momento', 'Um momento', '少し待ってね', '馬上好', 'Sebentar');
  W('mic.stop', '说完了', 'Done speaking', 'Terminé', 'Terminei', '言い終わった', '說完了', 'Selesai bicara');
  W('mic.rec', '正在录，说完再点一下', 'Recording. Tap when done.', 'Grabando. Toca al terminar.', 'Gravando. Toque ao terminar.', '録音中。終わったらタップ', '正在錄，說完再點一下', 'Merekam. Ketuk jika selesai.');
  W('mic.retry', '刚才停住了，再点一下说', 'Paused. Tap to try again.', 'Se pausó. Toca para intentar de nuevo.', 'Pausou. Toque para tentar de novo.', '止まりました。もう一度タップ', '剛才停住了，再點一下說', 'Terhenti. Ketuk untuk coba lagi.');
  W('mic.allow', '手机会问能不能用话筒，点「允许」', 'Your phone will ask about the microphone. Tap Allow.', 'El teléfono pedirá usar el micrófono. Toca «Permitir».', 'O celular vai pedir o microfone. Toque em “Permitir”.', 'マイクを使うか聞かれたら「許可」をタップ', '手機會問能不能用麥克風，點「允許」', 'Ponsel akan meminta izin mikrofon. Ketuk “Izinkan”.');
  W('voice.a', '声音 1', 'Voice 1', 'Voz 1', 'Voz 1', 'こえ 1', '聲音 1', 'Suara 1');
  W('voice.b', '声音 2', 'Voice 2', 'Voz 2', 'Voz 2', 'こえ 2', '聲音 2', 'Suara 2');
  W('loud', '听到你的声音了！', 'I can hear you!', '¡Te oigo!', 'Estou ouvindo você!', '声が聞こえました！', '聽到你的聲音了！', 'Suaramu terdengar!');
  W('soft', '没听到声音，靠近一点再说', "I couldn't hear you. Come closer and try again.", 'No te oí. Acércate y dilo otra vez.', 'Não ouvi você. Chegue mais perto e fale de novo.', '聞こえませんでした。近づいてもう一度どうぞ', '沒聽到聲音，靠近一點再說', 'Tidak terdengar. Dekatkan ponsel, lalu ucapkan lagi.');
  W('tone', '只看字对不对，不看声调', "Only the words are checked, not the tones", 'Se revisan las palabras, no los tonos', 'Só as palavras são conferidas, não os tons', '見るのはことばだけ。声調は見ません', '只看字對不對，不看聲調', 'Yang diperiksa katanya, bukan nadanya');

  /* ---------- 见、听懂、说 ---------- */
  W('good', '说对了', "That's right", '¡Así se dice!', 'Isso mesmo!', '言えました！', '說對了', 'Benar!');
  W('near', '差一点，算你说对了', 'Nearly. That counts!', 'Casi. ¡Cuenta!', 'Quase. Conta como certo!', 'おしい！でも伝わりました', '差一點，算你說對了', 'Hampir. Itu sudah cukup!');
  W('try', '再试一次，开头是这样', "Try again. It starts like this.", 'Otra vez. Empieza así.', 'De novo. Começa assim.', 'もう一度。はじめはこう', '再試一次，開頭是這樣', 'Coba lagi. Awalnya begini.');
  W('show', '是这样说的，跟着说一遍', 'It goes like this. Say it with me.', 'Se dice así. Repítela.', 'É assim. Repita.', 'こう言います。まねしてみよう', '是這樣說的，跟著說一遍', 'Begini caranya. Ayo ikuti.');
  W('rest', '没关系，一会儿再来一次', "That's fine. We'll come back to it.", 'No pasa nada. Volveremos a ella.', 'Tudo bem. Voltamos a ela depois.', 'だいじょうぶ。あとでもう一度', '沒關係，一會兒再來一次', 'Tidak apa-apa. Nanti kita ulangi.');
  W('ear', '这句是什么意思？', 'What does it mean?', '¿Qué significa?', 'O que significa?', 'どんな意味？', '這句是什麼意思？', 'Apa artinya?');
  W('it', '是这一句，再听一遍', "It's this one. Listen again.", 'Es esta. Escucha otra vez.', 'É esta. Ouça de novo.', 'こちらです。もう一度聞こう', '是這一句，再聽一遍', 'Yang ini. Dengarkan lagi.');
  W('nosound', '没放出声音，先看字', "The sound didn't play. Here are the words.", 'No sonó. Aquí está escrita.', 'O som não tocou. Aqui está escrito.', '音が出ませんでした。文字で見てね', '沒放出聲音，先看字', 'Suaranya tidak keluar. Ini tulisannya.');

  /* ---------- 换一换、拼、答、看一眼、听辨、文字 ---------- */
  W('swap', '换一个词，再说', 'Same line, new word', 'La misma frase, otra palabra', 'A mesma frase, outra palavra', 'ことばを替えて言おう', '換一個詞，再說', 'Kalimat sama, kata baru');
  W('build', '拼出这句话', 'Build this line', 'Arma esta frase', 'Monte esta frase', 'ならべて文にしよう', '拼出這句話', 'Susun kalimat ini');
  W('undo', '都解下来', 'Start over', 'Empezar de nuevo', 'Recomeçar', 'はじめから', '都解下來', 'Ulang dari awal');
  W('blind', '不看字，说一遍', 'Now say it without looking', 'Ahora dila sin mirar', 'Agora fale sem olhar', '見ないで言ってみよう', '不看字，說一遍', 'Sekarang ucapkan tanpa melihat');
  W('pick', '挑出这句话', 'Pick this line', 'Elige esta frase', 'Escolha esta frase', '合うことばをえらぼう', '挑出這句話', 'Pilih kalimat ini');
  W('reply', '听一听，回答', 'Listen and answer', 'Escucha y responde', 'Ouça e responda', '聞いて答えよう', '聽一聽，回答', 'Dengarkan, lalu jawab');
  W('look', '下一个怎么写？', 'What comes next?', '¿Cómo sigue?', 'Como é a próxima?', '次はどれ？', '下一個怎麼寫？', 'Mana yang berikutnya?');
  W('rule', '看看规矩', 'See the pattern', 'Ver la regla', 'Ver a regra', 'きまりを見る', '看看規矩', 'Lihat polanya');
  W('pair', '听到的是哪个？', 'Which one did you hear?', '¿Cuál oíste?', 'Qual você ouviu?', 'どちらが聞こえた？', '聽到的是哪個？', 'Mana yang kamu dengar?');
  W('letters', '听到的是哪个字？', 'Which letter did you hear?', '¿Qué letra oíste?', 'Qual letra você ouviu?', 'どの文字が聞こえた？', '聽到的是哪個字？', 'Huruf mana yang kamu dengar?');

  /* ---------- 目标、说下来 ---------- */
  W('goal', '今天，你会说下来这一段', "Today you'll have this conversation", 'Hoy tendrás esta conversación', 'Hoje você vai ter esta conversa', '今日、この会話ができるようになります', '今天，你會說下來這一段', 'Hari ini kamu akan bisa bercakap seperti ini');
  W('start', '直接开始', 'Skip', 'Saltar', 'Pular', 'スキップ', '直接開始', 'Lewati');
  W('wish', '你想说', 'You want to say', 'Quieres decir', 'Você quer dizer', '言いたいこと', '你想說', 'Yang ingin kamu katakan');
  W('heard', '我听到：', 'I heard:', 'Oí:', 'Ouvi:', '聞こえたのは：', '我聽到：', 'Terdengar:');
  W('here', '这儿用{lang}说：', 'Here, say it in {lang}:', 'Aquí dilo en {lang}:', 'Aqui, diga em {lang}:', 'ここでは{lang}で：', '這裡用{lang}說：', 'Di sini, ucapkan dalam bahasa {lang}:');
  W('rude', '差一点，再来', 'Not quite, once more', 'Casi, una vez más', 'Quase, mais uma vez', 'おしい、もう一度', '差一點，再來', 'Belum pas, sekali lagi');
  W('eng', '手机的语音识别出了点问题，不怪你', "The phone's speech recognition had a problem. It wasn't you.", 'Falló el reconocimiento de voz del teléfono. No fuiste tú.', 'O reconhecimento de voz do celular falhou. Não foi você.', '音声認識がうまく動きませんでした。あなたのせいではありません', '手機的語音辨識出了點問題，不怪你', 'Pengenal suara ponsel bermasalah. Bukan salahmu.');
  W('eng.pick', '听一听，点出这一句', 'Listen and tap this line', 'Escucha y toca esta frase', 'Ouça e toque nesta frase', '聞いて、この文をタップ', '聽一聽，點出這一句', 'Dengarkan, lalu ketuk kalimat ini');
  W('sorry', '没听清，慢慢再来一遍', "Didn't catch that. Once more, slowly.", 'No se entendió. Otra vez, despacio.', 'Não deu para entender. De novo, devagar.', '聞きとれませんでした。ゆっくりもう一度', '沒聽清，慢慢再來一遍', 'Tidak tertangkap. Sekali lagi, pelan-pelan.');
  W('models', '可以这样说', 'You can say', 'Puedes decir', 'Você pode dizer', 'こう言えます', '可以這樣說', 'Kamu bisa bilang');
  W('choose', '挑一句回答', 'Pick your answer', 'Elige tu respuesta', 'Escolha sua resposta', '答えをえらぼう', '挑一句回答', 'Pilih jawabanmu');
  W('card', '听一听，挑一张', 'Listen and pick one', 'Escucha y elige una', 'Ouça e escolha uma', '聞いて、1つえらぼう', '聽一聽，挑一張', 'Dengarkan, lalu pilih satu');

  /* ---------- 不方便、有点吵、话筒没开 ---------- */
  W('q.h', '现在哪样不方便？', "What can't you do right now?", '¿Qué no puedes hacer ahora?', 'O que você não pode fazer agora?', '今できないのはどれ？', '現在哪樣不方便？', 'Apa yang sedang tidak bisa?');
  W('q.talk', '不能说', "I can't talk", 'No puedo hablar', 'Não posso falar', '話せない', '不能說', 'Tidak bisa bicara');
  W('q.talk.s', '改成点和拼，路照样开', 'Tap and build instead. Every road still opens.', 'Toca y arma frases. Los caminos se abren igual.', 'Toque e monte frases. Os caminhos abrem igual.', 'タップで進めます。道はちゃんと開きます', '改成點和拼，路照樣開', 'Ketuk dan susun saja. Semua jalan tetap terbuka.');
  W('q.ear', '听不见', "I can't listen", 'No puedo escuchar', 'Não posso ouvir', '音が聞けない', '聽不見', 'Tidak bisa mendengar');
  W('q.ear.s', '他们说的话会写出来', 'What they say will be written out', 'Verás escrito lo que dicen', 'O que eles dizem aparece escrito', '相手のことばが文字で出ます', '他們說的話會寫出來', 'Ucapan mereka akan ditulis');
  W('q.none', '没事，接着说', "I'm fine, carry on", 'Todo bien, seguir', 'Tudo bem, continuar', 'だいじょうぶ、つづける', '沒事，接著說', 'Tidak apa-apa, lanjut');
  W('q.note', '关掉 App 半小时以后，自己会变回来', 'It switches back half an hour after you close the app', 'Vuelve a lo normal media hora después de cerrar la app', 'Volta ao normal meia hora depois de fechar o app', 'アプリを閉じて30分たつと元にもどります', '關掉 App 半小時以後，自己會變回來', 'Kembali seperti biasa setengah jam setelah aplikasi ditutup');
  W('noisy', '这儿有点吵？先用点的？', 'A bit noisy? Use taps for now?', '¿Hay ruido? ¿Seguimos con toques?', 'Muito barulho? Usar toques por enquanto?', 'まわりがうるさい？しばらくタップにする？', '這裡有點吵？先用點的？', 'Agak bising? Pakai ketuk dulu?');
  W('keep', '接着说', 'Keep talking', 'Seguir hablando', 'Continuar falando', '話しつづける', '接著說', 'Tetap bicara');
  W('nomic', '话筒没打开，先用点的', "The microphone is off. Let's tap for now.", 'El micrófono está apagado. Por ahora, con toques.', 'O microfone está desligado. Por enquanto, com toques.', 'マイクがオフです。今はタップで進めます', '麥克風沒打開，先用點的', 'Mikrofon mati. Sementara ini pakai ketuk.');
  W('nomic.where', '想开口说：到手机的「设置」里找到「回声岛」，打开麦克风', 'To speak, open your phone Settings, find Echo Island and turn on the microphone', 'Para hablar, abre Ajustes del teléfono, busca Echo Island y activa el micrófono', 'Para falar, abra os Ajustes do celular, encontre Echo Island e ative o microfone', '話すときは、スマホの「設定」で Echo Island を開いて、マイクをオンにしてください', '想開口說：到手機的「設定」裡找到「回聲島」，打開麥克風', 'Untuk bicara, buka Pengaturan ponsel, cari Echo Island, lalu nyalakan mikrofon');

  /* ---------- 手机认不了：听听自己 ---------- */
  W('self', '说一遍，听听自己', 'Say it and hear yourself', 'Dilo y escúchate', 'Fale e se ouça', '言って、自分の声を聞こう', '說一遍，聽聽自己', 'Ucapkan dan dengarkan suaramu');
  W('cmp', '先是示范，再是你', 'The model, then you', 'El modelo y después tú', 'O modelo e depois você', 'お手本、次にあなた', '先是示範，再是你', 'Contohnya, lalu suaramu');
  W('close', '差不多', 'Close', 'Se parece', 'Parecido', '近い', '差不多', 'Mirip');
  W('redo', '再来', 'Again', 'Otra vez', 'De novo', 'もう一度', '再來', 'Lagi');
  W('sign', '想让手机听懂你说的话？登录，免费。', "Want the app to check your speaking? Sign in, it's free.", '¿Quieres que la app entienda lo que dices? Inicia sesión, es gratis.', 'Quer que o app entenda o que você fala? Entre, é grátis.', 'アプリに声を聞きとってほしい？ログインは無料です。', '想讓手機聽懂你說的話？登入，免費。', 'Mau aplikasi memahami ucapanmu? Masuk, gratis.');
  W('sign.in', '登录', 'Sign in', 'Iniciar sesión', 'Entrar', 'ログイン', '登入', 'Masuk');

  /* ---------- 先问一下：名字、国家、写法 ---------- */
  W('name', '叫你什么？昵称就行。', 'What should we call you? A nickname is fine.', '¿Cómo te llamamos? Puede ser un apodo.', 'Como podemos te chamar? Pode ser um apelido.', '何と呼べばいいですか？ニックネームでOKです。', '叫你什麼？暱稱就行。', 'Kamu mau dipanggil siapa? Nama panggilan juga boleh.');
  W('name.ph', '你的名字', 'Your name', 'Tu nombre', 'Seu nome', 'なまえ', '你的名字', 'Namamu');
  W('name.ok', '就叫这个', "That's me", 'Así está bien', 'Pode ser esse', 'これでOK', '就叫這個', 'Ya, ini aku');
  W('country', '你从哪儿来？', 'Where are you from?', '¿De dónde eres?', 'De onde você é?', 'どこから来ましたか？', '你從哪裡來？', 'Kamu dari mana?');
  W('other', '别的地方', 'Somewhere else', 'Otro lugar', 'Outro lugar', 'ほかの場所', '別的地方', 'Tempat lain');
  W('form', '说你自己的时候，用哪一句？', 'Which one do you use for yourself?', '¿Cuál usas para ti?', 'Qual você usa para si?', '自分のことを言うときはどちら？', '說你自己的時候，用哪一句？', 'Mana yang kamu pakai untuk dirimu?');
  W('either', '都行', 'Either', 'Cualquiera', 'Tanto faz', 'どちらでも', '都行', 'Yang mana saja');

  /* ---------- 收尾 ---------- */
  W('end.mine', '已经会说 {n} 个了', 'You can already say {n} of these', 'Ya sabes decir {n} de estas', 'Você já sabe dizer {n} destas', 'もう{n}つ言えます', '已經會說 {n} 個了', 'Kamu sudah bisa mengucapkan {n} di antaranya');
  W('end.mine1', '已经会说：{w}', 'You can already say: {w}', 'Ya sabes decir: {w}', 'Você já sabe dizer: {w}', 'もう言えます：{w}', '已經會說：{w}', 'Kamu sudah bisa mengucapkan: {w}');
  W('end.talk', '去找{who}说', 'Go and talk to {who}', 'Ve a hablar con {who}', 'Vá falar com {who}', '{who}と話しに行く', '去找{who}說', 'Temui {who}');
  W('end.not', '今天不去', 'Not today', 'Hoy no', 'Hoje não', '今日はやめておく', '今天不去', 'Tidak hari ini');
  W('end.done', '好了', 'Done', 'Listo', 'Pronto', 'できた', '好了', 'Selesai');
  W('end.half', '上半节好了，下半节明天接着上', "First half done. The rest can wait until tomorrow.", 'Primera mitad lista. El resto puede esperar a mañana.', 'Primeira metade pronta. O resto pode ficar para amanhã.', '前半ができました。残りは明日でもだいじょうぶ', '上半節好了，下半節明天接著上', 'Paruh pertama selesai. Sisanya bisa besok.');
  W('end.back', '捡回来 {n} 个', ['{n} is back', '{n} are back'], ['{n} de vuelta', '{n} de vuelta'], ['{n} de volta', '{n} de volta'], '{n}つもどってきました', '撿回來 {n} 個', '{n} sudah kembali');
  W('end.taps', '点着聊完了', 'Finished by tapping', 'Terminada con toques', 'Concluída com toques', 'タップで話し終えました', '點著聊完了', 'Selesai dengan ketukan');
  W('end.all', '你和{who}聊下来了', 'You talked with {who}, start to finish', 'Hablaste con {who} de principio a fin', 'Você conversou com {who} do começo ao fim', '{who}と最後まで話せました', '你和{who}聊下來了', 'Kamu mengobrol dengan {who} sampai selesai');
  W('end.stamp', '隔了一天还会说，盖上章了', 'A day later, and you can still say it. Stamped!', 'Un día después y aún lo dices. ¡Sellado!', 'Um dia depois e você ainda sabe dizer. Carimbado!', '1日たっても話せました。スタンプを押しました', '隔了一天還會說，蓋上章了', 'Sehari kemudian kamu masih bisa. Dicap!');
  W('end.got', '{who}听懂了', '{who} understood you', '{who} te entendió', '{who} entendeu você', '{who}に伝わりました', '{who}聽懂了', '{who} mengerti');
  W('end.next', '明天教你答', 'Learn the answer tomorrow', 'Mañana aprendes la respuesta', 'Amanhã você aprende a resposta', '答え方は明日', '明天教你答', 'Besok kita belajar jawabannya');
  W('left', '还差这 {n} 句', ['One line to go', '{n} lines to go'], ['Falta una frase', 'Faltan {n} frases'], ['Falta uma frase', 'Faltam {n} frases'], 'あと{n}つだけ', '還差這 {n} 句', 'Tinggal {n} kalimat lagi');
  W('left.fix', '练两分钟', 'Practise for two minutes', 'Practicar dos minutos', 'Praticar dois minutos', '2分だけ練習する', '練兩分鐘', 'Latihan dua menit');
  W('left.now', '现在再聊', 'Talk again now', 'Hablar otra vez ahora', 'Conversar de novo agora', '今もう一度話す', '現在再聊', 'Ngobrol lagi sekarang');
  W('left.tom', '明天', 'Tomorrow', 'Mañana', 'Amanhã', '明日', '明天', 'Besok');
  W('left.ok', '这几句好了', 'Those lines are ready', 'Esas frases ya están', 'Essas frases já estão prontas', 'もうだいじょうぶ', '這幾句好了', 'Kalimat-kalimat itu sudah siap');
  W('day1', '听听第一天的你？', 'Hear yourself on day 1?', '¿Quieres oírte en el primer día?', 'Quer se ouvir no primeiro dia?', '1日目のあなたの声を聞く？', '聽聽第一天的你？', 'Mau dengar suaramu di hari pertama?');
  W('day1.play', '听', 'Play', 'Oír', 'Ouvir', '聞く', '聽', 'Putar');
  return out;
});
