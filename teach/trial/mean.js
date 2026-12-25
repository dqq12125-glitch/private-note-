// 试炼里每句话的意思（window.ECHO_TRIAL_MEAN）。按 m 编号，四门课共用：问的是同样的事，意思只写一次。
// 一行七种：中文、英文、西、葡、日、繁中、印尼。空格里的词（哪国、几岁、什么颜色）不写进意思里：答案不能从意思里看出来，它说错的那个词也要听
(function (root) {
  'use strict';
  const M = {};
  const W = (m, zh, en, es, pt, ja, hant, id) => { M[m] = { zh, en, es, pt, ja, 'zh-Hant': hant, id }; };
  W('rumour', '看！那是什么？好大！毛好长！', 'Look! What\'s that? It is very big. It has long hair!', '¡Mira! ¿Qué es eso? ¡Es enorme! ¡Tiene el pelo largo!', 'Olha! O que é aquilo? É enorme! Tem o pelo comprido!', '見て！あれは何？すごく大きい！毛が長い！', '看！那是什麼？好大！毛好長！', 'Lihat! Apa itu? Besar sekali! Bulunya panjang!');

  W('hello', '你好！我是泡泡狮。', 'Hello! I\'m Foamlion.', '¡Hola! Soy Foamlion.', 'Oi! Eu sou o Foamlion.', 'こんにちは！ぼくは泡のライオン、Foamlion だよ。', '你好！我是泡泡獅。', 'Halo! Aku Foamlion.');

  W('f.age', '我？我九十岁了！', 'Me? I\'m ninety years old!', '¿Yo? ¡Tengo noventa años!', 'Eu? Tenho noventa anos!', 'ぼく？九十歳だよ！', '我？我九十歲了！', 'Aku? Umurku sembilan puluh tahun!');
  W('f.from', '我？我从水里来！', 'Me? I\'m from the water!', '¿Yo? ¡Vengo del agua!', 'Eu? Eu venho da água!', 'ぼく？水の中から来たんだ！', '我？我從水裡來！', 'Aku? Aku berasal dari air!');
  W('f.kin', '我有三个姐姐！', 'I have three big sisters!', '¡Tengo tres hermanas mayores!', 'Tenho três irmãs mais velhas!', 'お姉さんが三人いるよ！', '我有三個姊姊！', 'Aku punya tiga kakak perempuan!');
  W('f.speak', '我会说这种话，还会说狮子话！吼！', 'I speak this language, and Lion too! Roar!', 'Hablo este idioma, ¡y también león! ¡Grrr!', 'Eu falo esta língua e também a língua dos leões! Grrr!', 'この言葉と、ライオン語が話せるよ！ガオー！', '我會說這種話，還會說獅子話！吼！', 'Aku bisa bahasa ini dan bahasa singa! Graaa!');
  W('f.name', '我叫泡泡狮，我是你的朋友！', 'My name is Foamlion. I\'m your friend!', 'Me llamo Foamlion. ¡Soy tu amigo!', 'Meu nome é Foamlion. Sou seu amigo!', 'ぼくの名前は Foamlion。きみの友だちだよ！', '我叫泡泡獅，我是你的朋友！', 'Namaku Foamlion. Aku temanmu!');
  W('f.how', '我很好！谢谢！', 'I\'m good! Thank you!', '¡Estoy bien! ¡Gracias!', 'Estou bem! Obrigado!', '元気だよ！ありがとう！', '我很好！謝謝！', 'Aku baik! Terima kasih!');
  W('f.colour', '蓝色！水是蓝的！', 'Blue! The water is blue!', '¡Azul! ¡El agua es azul!', 'Azul! A água é azul!', '青！水は青いよ！', '藍色！水是藍的！', 'Biru! Air itu biru!');
  W('f.eat', '鱼！我喜欢鱼！', 'Fish! I like fish!', '¡Pescado! ¡Me gusta el pescado!', 'Peixe! Eu gosto de peixe!', '魚！ぼくは魚が好き！', '魚！我喜歡魚！', 'Ikan! Aku suka ikan!');
  W('f.job', '我是狮子呀！我很忙的！', 'I\'m a lion! I\'m very busy!', '¡Soy un león! ¡Estoy muy ocupado!', 'Sou um leão! Estou muito ocupado!', 'ぼくはライオンだよ！とてもいそがしいんだ！', '我是獅子呀！我很忙的！', 'Aku singa! Aku sibuk sekali!');
  W('f.any', '我？哈哈！我也不知道！', 'Me? Ha ha! I don\'t know!', '¿Yo? ¡Ja, ja! ¡No lo sé!', 'Eu? Ha, ha! Não sei!', 'ぼく？あはは！わからないや！', '我？哈哈！我也不知道！', 'Aku? Haha! Aku tidak tahu!');
  W('f.girl', '那是我的朋友，她人很好！', 'That\'s my friend. She\'s very kind!', 'Es mi amiga. ¡Es muy amable!', 'É minha amiga. Ela é muito gentil!', 'ぼくの友だちだよ。とてもやさしいんだ！', '那是我的朋友，她人很好！', 'Itu temanku. Dia baik sekali!');

  W('q.name', '你叫什么名字？', 'What\'s your name?', '¿Cómo te llamas?', 'Qual é o seu nome?', 'お名前は？', '你叫什麼名字？', 'Siapa namamu?');
  W('q.name.re', '请问你的名字？', 'Your name, please?', '¿Tu nombre, por favor?', 'Seu nome, por favor?', '名前を教えて？', '請問你的名字？', 'Boleh tahu namamu?');

  W('b.name', '你好！很高兴认识你！', 'Hi! Nice to meet you!', '¡Hola! ¡Encantado de conocerte!', 'Oi! Prazer em conhecer você!', 'こんにちは！会えてうれしい！', '你好！很高興認識你！', 'Hai! Senang berkenalan denganmu!');

  W('q.from', '你从哪里来？', 'Where are you from?', '¿De dónde eres?', 'De onde você é?', 'どこから来たの？', '你從哪裡來？', 'Kamu berasal dari mana?');
  W('q.from.re', '你的国家？哪个国家？', 'Your country? Which country?', '¿Tu país? ¿Qué país?', 'Seu país? Que país?', 'きみの国は？どこの国？', '你的國家？哪個國家？', 'Negaramu? Negara mana?');

  W('b.from', '哇！好远啊！', 'Wow! That is very far!', '¡Guau! ¡Qué lejos!', 'Uau! Que longe!', 'わあ！遠いね！', '哇！好遠啊！', 'Wah! Jauh sekali!');

  W('q.kin', '你有兄弟姐妹吗？', 'Do you have brothers or sisters?', '¿Tienes hermanos o hermanas?', 'Você tem irmãos ou irmãs?', 'きょうだいはいる？', '你有兄弟姊妹嗎？', 'Kamu punya saudara laki-laki atau perempuan?');
  W('q.kin.re', '有兄弟吗？有姐妹吗？', 'A brother? A sister?', '¿Un hermano? ¿Una hermana?', 'Um irmão? Uma irmã?', '男のきょうだい？女のきょうだい？', '有兄弟嗎？有姊妹嗎？', 'Saudara laki-laki? Saudara perempuan?');

  W('b.kin', '知道啦！我有三个姐姐！', 'I see! I have three big sisters!', '¡Ya veo! ¡Yo tengo tres hermanas mayores!', 'Entendi! Eu tenho três irmãs mais velhas!', 'そうなんだ！ぼくはお姉さんが三人いるよ！', '知道了！我有三個姊姊！', 'Oh, begitu! Aku punya tiga kakak perempuan!');

  W('q.age', '你几岁了？', 'How old are you?', '¿Cuántos años tienes?', 'Quantos anos você tem?', '何歳？', '你幾歲了？', 'Berapa umurmu?');
  W('q.age.re', '你的年纪？十岁？二十岁？', 'Your age? Ten? Twenty?', '¿Tu edad? ¿Diez? ¿Veinte?', 'Sua idade? Dez? Vinte?', '年は？十歳？二十歳？', '你的年紀？十歲？二十歲？', 'Umurmu? Sepuluh? Dua puluh?');

  W('b.age', '真好！我九十岁了！', 'Very good! I\'m ninety years old!', '¡Muy bien! ¡Yo tengo noventa años!', 'Muito bem! Eu tenho noventa anos!', 'いいね！ぼくは九十歳だよ！', '真好！我九十歲了！', 'Bagus! Umurku sembilan puluh tahun!');

  W('q.speak', '我说狮子话。你呢？你说什么话？', 'I speak Lion. And you? What do you speak?', 'Yo hablo león. ¿Y tú? ¿Qué hablas?', 'Eu falo a língua dos leões. E você? Que língua você fala?', 'ぼくはライオン語を話すよ。きみは？何語を話す？', '我說獅子話。你呢？你說什麼話？', 'Aku berbahasa singa. Kalau kamu? Bahasa apa?');
  W('q.speak.re', '你说……西班牙语？中文？', 'You speak... Spanish? Chinese?', '¿Hablas... español? ¿Chino?', 'Você fala... espanhol? Chinês?', '話すのは……スペイン語？中国語？', '你說……西班牙語？中文？', 'Kamu bicara... bahasa Spanyol? Bahasa Mandarin?');

  W('b.wow', '哇！真棒！', 'Wow! Very good!', '¡Guau! ¡Muy bien!', 'Uau! Muito bem!', 'わあ！すごい！', '哇！真棒！', 'Wah! Hebat!');

  W('q.feel', '你今天好吗？', 'How are you today?', '¿Qué tal estás hoy?', 'Como você está hoje?', '今日は元気？', '你今天好嗎？', 'Apa kabarmu hari ini?');
  W('q.feel.re', '你好不好？累不累？', 'Are you good? Are you tired?', '¿Estás bien? ¿Tienes sueño?', 'Você está bem? Está com sono?', '元気？疲れてる？', '你好不好？累不累？', 'Kamu baik-baik saja? Lelah?');

  W('b.too', '好的！我也是！', 'Okay! Me too!', '¡Está bien! ¡Yo también!', 'Certo! Eu também!', 'うん！ぼくも！', '好的！我也是！', 'Oke! Aku juga!');

  W('q.fam', '我家好多口！你家呢？几个人？', 'My family is very big! And your family? How many?', '¡Mi familia es muy grande! ¿Y la tuya? ¿Cuántos son?', 'Minha família é muito grande! E a sua? São quantos?', 'ぼくの家族は多いよ！きみの家は？何人？', '我家好多口！你家呢？幾個人？', 'Keluargaku besar sekali! Kalau keluargamu? Berapa orang?');
  W('q.fam.re', '你家。三个？四个？五个？', 'Your family. Three? Four? Five?', 'Tu familia. ¿Tres? ¿Cuatro? ¿Cinco?', 'Sua família. Três? Quatro? Cinco?', 'きみの家族。三人？四人？五人？', '你家。三個？四個？五個？', 'Keluargamu. Tiga? Empat? Lima?');

  W('b.nice', '哦！真好！', 'Oh! Very nice!', '¡Oh! ¡Qué bien!', 'Oh! Que legal!', 'へえ！すてきだね！', '哦！真好！', 'Oh! Bagus sekali!');

  W('q.job', '你是做什么的？是学生吗？', 'What do you do? Are you a student?', '¿A qué te dedicas? ¿Estudias?', 'O que você faz? Você é estudante?', '何をしている人？学生？', '你是做什麼的？是學生嗎？', 'Apa kegiatanmu? Kamu pelajar?');
  W('q.job.re', '学生？医生？厨师？', 'A student? A doctor? A cook?', '¿Estudiante? ¿Médico? ¿Cocinero?', 'Estudante? Médico? Cozinheiro?', '学生？お医者さん？料理人？', '學生？醫生？廚師？', 'Pelajar? Dokter? Juru masak?');

  W('b.good', '哇！真好！', 'Wow! Good!', '¡Guau! ¡Qué bien!', 'Uau! Que bom!', 'わあ！いいね！', '哇！真好！', 'Wah! Bagus!');

  W('q.colour', '我有红的、蓝的、黄的、绿的。你要哪个？', 'I have red, blue, yellow and green. Which one do you want?', 'Tengo rojo, azul, amarillo y verde. ¿Cuál quieres?', 'Tenho vermelho, azul, amarelo e verde. Qual você quer?', '赤、青、黄色、緑があるよ。どれがいい？', '我有紅的、藍的、黃的、綠的。你要哪個？', 'Aku punya merah, biru, kuning, dan hijau. Kamu mau yang mana?');
  W('q.colour.re', '红的？蓝的？', 'The red one? The blue one?', '¿El rojo? ¿El azul?', 'O vermelho? O azul?', '赤いの？青いの？', '紅的？藍的？', 'Yang merah? Yang biru?');

  W('b.here', '好的！给你！', 'Okay! Here you are!', '¡Está bien! ¡Aquí tienes!', 'Certo! Aqui está!', 'いいよ！はい、どうぞ！', '好的！給你！', 'Oke! Ini untukmu!');

  W('q.busy', '我今天好忙！你呢？你忙吗？', 'I\'m very busy today! And you? Are you busy?', '¡Hoy estoy muy ocupado! ¿Y tú? ¿También?', 'Hoje estou muito ocupado! E você? Está ocupado?', '今日はとてもいそがしい！きみは？いそがしい？', '我今天好忙！你呢？你忙嗎？', 'Hari ini aku sibuk sekali! Kalau kamu? Sibuk?');
  W('q.busy.re', '今天。忙？不忙？', 'Today. Busy? Not busy?', 'Hoy. ¿Mucho que hacer? ¿Poco?', 'Hoje. Ocupado? Não ocupado?', '今日。いそがしい？いそがしくない？', '今天。忙？不忙？', 'Hari ini. Sibuk? Tidak sibuk?');

  W('b.okay', '哦，好的！', 'Oh, okay!', '¡Ah, vale!', 'Ah, certo!', 'そっか、わかった！', '哦，好的！', 'Oh, oke!');

  W('q.drink', '我有茶，有水。你要什么？', 'I have tea and water. What do you want?', 'Tengo té y agua. ¿Qué quieres?', 'Tenho chá e água. O que você quer?', 'お茶と水があるよ。どっちがいい？', '我有茶，有水。你要什麼？', 'Aku punya teh dan air. Kamu mau apa?');
  W('q.drink.re', '茶？水？', 'Tea? Water?', '¿Té? ¿Agua?', 'Chá? Água?', 'お茶？水？', '茶？水？', 'Teh? Air?');

  W('b.here2', '给你！', 'Here you are!', '¡Aquí tienes!', 'Aqui está!', 'はい、どうぞ！', '給你！', 'Ini untukmu!');

  W('q.pal', '看！那是谁？是你的朋友吗？', 'Look! Who\'s that? Is that your friend?', '¡Mira! ¿Quién es? ¿Es tu amigo?', 'Olha! Quem é? É seu amigo?', '見て！あれはだれ？きみの友だち？', '看！那是誰？是你的朋友嗎？', 'Lihat! Siapa itu? Temanmu?');
  W('q.pal.re', '你的朋友？', 'Your friend?', '¿Tu amigo?', 'Seu amigo?', 'きみの友だち？', '你的朋友？', 'Temanmu?');

  W('b.pal', '你好呀，小朋友！', 'Hello, little friend!', '¡Hola, amiguito!', 'Olá, amiguinho!', 'こんにちは、小さな友だち！', '你好呀，小朋友！', 'Halo, teman kecil!');

  W('a.me', '那我呢？换你问我！', 'And me? Now you ask me!', '¿Y yo? ¡Ahora pregúntame tú!', 'E eu? Agora você pergunta!', 'ぼくは？今度はきみが聞いて！', '那我呢？換你問我！', 'Kalau aku? Sekarang kamu yang bertanya!');
  W('a.re', '问我呀！你想知道什么？', 'Ask me! What do you want to know?', '¡Pregúntame! ¿Qué quieres saber?', 'Pergunte! O que você quer saber?', '聞いてみて！何が知りたい？', '問我呀！你想知道什麼？', 'Tanya aku! Kamu ingin tahu apa?');
  W('a.turn', '轮到你了！请你问我！', 'It\'s your turn! Ask me, please!', '¡Te toca! ¡Pregúntame, por favor!', 'É a sua vez! Pergunte, por favor!', 'きみの番だよ！ぼくに聞いて！', '輪到你了！請你問我！', 'Giliranmu! Ayo tanya aku!');
  W('a.old', '我可不年轻了！问我吧！', 'I\'m not young! Ask me!', '¡No soy joven! ¡Pregúntame!', 'Eu não sou jovem! Pergunte!', 'ぼくは若くないよ！聞いてみて！', '我可不年輕了！問我吧！', 'Aku tidak muda lagi! Tanya aku!');
  W('a.old.re', '看我的毛！问我吧！', 'Look at my hair! Ask me!', '¡Mira mi pelo! ¡Pregúntame!', 'Olhe o meu pelo! Pergunte!', 'この毛を見て！聞いてみて！', '看我的毛！問我吧！', 'Lihat buluku! Tanya aku!');
  W('a.from', '这儿不是我的家！问我吧！', 'This isn\'t my home! Ask me!', '¡Esta no es mi casa! ¡Pregúntame!', 'Aqui não é a minha casa! Pergunte!', 'ここはぼくのふるさとじゃないよ！聞いてみて！', '這兒不是我的家！問我吧！', 'Ini bukan rumahku! Tanya aku!');
  W('a.from.re', '我的家……问我吧！', 'My home... Ask me!', 'Mi casa... ¡Pregúntame!', 'Minha casa... Pergunte!', 'ぼくのふるさとはね……聞いてみて！', '我的家……問我吧！', 'Rumahku... Tanya aku!');
  W('a.fam', '我家好多口！问我吧！', 'I have a big family! Ask me!', '¡Tengo una familia grande! ¡Pregúntame!', 'Tenho uma família grande! Pergunte!', '家族が多いんだ！聞いてみて！', '我家好多口！問我吧！', 'Keluargaku besar! Tanya aku!');
  W('a.fam.re', '我的家人……问我吧！', 'My family... Ask me!', 'Mi familia... ¡Pregúntame!', 'Minha família... Pergunte!', 'ぼくの家族はね……聞いてみて！', '我的家人……問我吧！', 'Keluargaku... Tanya aku!');
  W('a.friend', '看！我的朋友来了！问问我她的事！', 'Look! My friend is here! Ask me about her!', '¡Mira! ¡Mi amiga está aquí! ¡Pregúntame por ella!', 'Olha! Minha amiga chegou! Pergunte sobre ela!', '見て！友だちが来たよ！あの子のことを聞いてみて！', '看！我的朋友來了！問問我她的事！', 'Lihat! Temanku datang! Tanya aku tentang dia!');
  W('a.friend.re', '我的朋友……问我吧！', 'My friend... Ask me!', 'Mi amiga... ¡Pregúntame!', 'Minha amiga... Pergunte!', 'ぼくの友だちはね……聞いてみて！', '我的朋友……問我吧！', 'Temanku... Tanya aku!');

  W('l.more', '还有呢？再说一点！', 'And? Tell me more!', '¿Y qué más? ¡Cuéntame más!', 'E o que mais? Conte mais!', 'それから？もっと教えて！', '還有呢？再說一點！', 'Lalu? Ceritakan lagi!');
  W('l.re', '看看头发！看看衣服！', 'Look at the hair! Look at the clothes!', '¡Mira el pelo! ¡Mira la ropa!', 'Olhe o cabelo! Olhe a roupa!', '髪を見て！服を見て！', '看看頭髮！看看衣服！', 'Lihat rambutnya! Lihat bajunya!');
  W('l.nice', '对！对！太好了！', 'Yes! Yes! Very good!', '¡Sí! ¡Sí! ¡Muy bien!', 'Sim! Sim! Muito bem!', 'そう！そう！いいね！', '對！對！太好了！', 'Ya! Ya! Bagus sekali!');
  W('l.ask.f', '看！那是谁？她长什么样？', 'Look! Who\'s that? What does she look like?', '¡Mira! ¿Quién es? ¿Cómo es ella?', 'Olha! Quem é? Como ela é?', '見て！あれはだれ？どんな女の人？', '看！那是誰？她長什麼樣？', 'Lihat! Siapa itu? Seperti apa perempuan itu?');
  W('l.ask.m', '看！那是谁？他长什么样？', 'Look! Who\'s that? What does he look like?', '¡Mira! ¿Quién es? ¿Cómo es él?', 'Olha! Quem é? Como ele é?', '見て！あれはだれ？どんな男の人？', '看！那是誰？他長什麼樣？', 'Lihat! Siapa itu? Seperti apa laki-laki itu?');
  W('l.ask2', '看！那边！是谁呀？告诉我！', 'Look! Over there! Who is it? Tell me!', '¡Mira! ¡Allí! ¿Quién es? ¡Dímelo!', 'Olha! Ali! Quem é? Me conte!', '見て！あそこ！だれかな？教えて！', '看！那邊！是誰呀？告訴我！', 'Lihat! Di sana! Siapa itu? Beri tahu aku!');
  W('l.ask3.f', '我看不清！那是谁？她长什么样？', 'I can\'t see! Who\'s that? What does she look like?', '¡No veo bien! ¿Quién es? ¿Cómo es ella?', 'Não consigo ver! Quem é? Como ela é?', 'よく見えない！あれはだれ？どんな女の人？', '我看不清！那是誰？她長什麼樣？', 'Aku tidak bisa melihat! Siapa itu? Seperti apa perempuan itu?');
  W('l.ask3.m', '我看不清！那是谁？他长什么样？', 'I can\'t see! Who\'s that? What does he look like?', '¡No veo bien! ¿Quién es? ¿Cómo es él?', 'Não consigo ver! Quem é? Como ele é?', 'よく見えない！あれはだれ？どんな男の人？', '我看不清！那是誰？他長什麼樣？', 'Aku tidak bisa melihat! Siapa itu? Seperti apa laki-laki itu?');

  W('f.bag.a', '早上好！这是我的店！红的、蓝的、绿的。你要哪个包？', 'Good morning! This is my shop! Red, blue, green. Which bag do you want?', '¡Buenos días! ¡Esta es mi tienda! Rojo, azul, verde. ¿Qué bolso quieres?', 'Bom dia! Esta é a minha loja! Vermelha, azul, verde. Qual bolsa você quer?', 'おはよう！ここはぼくのお店！赤、青、緑。どのかばんがいい？', '早安！這是我的店！紅的、藍的、綠的。你要哪個包包？', 'Selamat pagi! Ini tokoku! Merah, biru, hijau. Mau tas yang mana?');
  W('f.bag.a.re', '哪个包？红的？蓝的？绿的？', 'Which bag? Red? Blue? Green?', '¿Qué bolso? ¿Rojo? ¿Azul? ¿Verde?', 'Qual bolsa? Vermelha? Azul? Verde?', 'どのかばん？赤？青？緑？', '哪個包包？紅的？藍的？綠的？', 'Tas yang mana? Merah? Biru? Hijau?');
  W('f.price', '你要的那个！给你！现在问我：多少钱！', 'The one you want! Here you are! Now ask me: the money!', '¡El que quieres! ¡Aquí tienes! Ahora pregúntame por el dinero.', 'A que você quer! Aqui está! Agora pergunte sobre o dinheiro!', 'きみがほしいのはこれだね！はい、どうぞ！次はお金のことを聞いて！', '你要的那個！給你！現在問我：多少錢！', 'Yang kamu mau! Ini! Sekarang tanyakan soal uangnya!');
  W('f.price.re', '钱！问我呀！', 'The money! Ask me!', '¡El dinero! ¡Pregúntame!', 'O dinheiro! Pergunte!', 'お金だよ！聞いてみて！', '錢！問我呀！', 'Uangnya! Tanya aku!');
  W('f.none', '八块钱。哎呀！对不起！你要的那个颜色没有了！', 'It\'s eight dollars. Oh no! Sorry! We don\'t have that one!', 'Son ocho dólares. ¡Oh, no! ¡Lo siento! ¡De ese color no queda!', 'São oito dólares. Ah, não! Desculpe! Não temos dessa cor!', '八ドルだよ。あっ、ごめん！その色はもうないんだ！', '八塊錢。哎呀！對不起！你要的那個顏色沒有了！', 'Delapan dolar. Aduh! Maaf! Warna itu habis!');
  W('f.none.re', '今天没有那个颜色。你要哪个？', 'None of that today. Which one do you want?', 'Hoy no queda de ese color. ¿Cuál quieres?', 'Hoje não temos dessa cor. Qual você quer?', '今日はその色がないんだ。どれがいい？', '今天沒有那個顏色。你要哪個？', 'Hari ini warna itu tidak ada. Mau yang mana?');
  W('f.ten', '八块钱。哦，对不起！是十块！可以吗？', 'It\'s eight dollars. Oh, sorry! It\'s ten dollars! Okay?', 'Son ocho dólares. ¡Oh, perdón! ¡Son diez dólares! ¿Está bien?', 'São oito dólares. Ah, desculpe! São dez dólares! Tudo bem?', '八ドルだよ。あっ、ごめん！十ドルだった！いい？', '八塊錢。哦，對不起！是十塊！可以嗎？', 'Delapan dolar. Eh, maaf! Sepuluh dolar! Boleh?');
  W('f.ten.re', '十块钱。可以吗？', 'Ten dollars. Okay?', 'Diez dólares. ¿Está bien?', 'Dez dólares. Tudo bem?', '十ドル。いい？', '十塊錢。可以嗎？', 'Sepuluh dolar. Boleh?');
  W('f.drink.a', '你好！我有茶、果汁和水。你要什么？', 'Hello! I have tea, juice and water. What do you want?', '¡Hola! Tengo té, jugo y agua. ¿Qué quieres?', 'Olá! Tenho chá, suco e água. O que você quer?', 'こんにちは！お茶、ジュース、水があるよ。何がいい？', '你好！我有茶、果汁和水。你要什麼？', 'Halo! Aku punya teh, jus, dan air. Mau apa?');
  W('f.drink.a.re', '茶？果汁？水？', 'Tea? Juice? Water?', '¿Té? ¿Zumo? ¿Agua?', 'Chá? Suco? Água?', 'お茶？ジュース？水？', '茶？果汁？水？', 'Teh? Jus? Air?');
  W('f.cups', '好的，你要的那个！几杯？', 'Okay! How many cups?', '¡Está bien! ¿Cuántos vasos?', 'Certo! Quantos copos?', 'いいよ！何杯？', '好的，你要的那個！幾杯？', 'Oke! Berapa gelas?');
  W('f.cups.re', '一杯？两杯？三杯？', 'One cup? Two? Three?', '¿Un vaso? ¿Dos? ¿Tres?', 'Um copo? Dois? Três?', '一杯？二杯？三杯？', '一杯？兩杯？三杯？', 'Satu gelas? Dua? Tiga?');
  W('f.nodrink', '哎呀！对不起！你要的那个没有了！', 'Oh no! Sorry! We don\'t have any of that!', '¡Oh, no! ¡Lo siento! ¡De eso no queda!', 'Ah, não! Desculpe! Isso acabou!', 'あっ、ごめん！それはもうないんだ！', '哎呀！對不起！你要的那個沒有了！', 'Aduh! Maaf! Yang itu habis!');
  W('f.nodrink.re', '今天没有那个。对不起！你要什么？', 'None of that today. Sorry! What do you want?', 'Hoy no queda de eso. ¡Lo siento! ¿Qué quieres?', 'Hoje não temos isso. Desculpe! O que você quer?', '今日はそれがないんだ。ごめん！何がいい？', '今天沒有那個。對不起！你要什麼？', 'Hari ini tidak ada. Maaf! Mau apa?');
  W('f.onecup', '哦！我有一杯。只有一杯！可以吗？', 'Oh! I have one cup. Only one! Okay?', '¡Oh! Tengo un vaso. ¡Solo uno! ¿Está bien?', 'Oh! Tenho um copo. Só um! Tudo bem?', 'おっと！一杯あるよ。一杯だけ！いい？', '哦！我有一杯。只有一杯！可以嗎？', 'Oh! Ada satu gelas. Cuma satu! Boleh?');
  W('f.onecup.re', '一杯。可以吗？', 'One cup. Okay?', 'Un vaso. ¿Está bien?', 'Um copo. Tudo bem?', '一杯。いい？', '一杯。可以嗎？', 'Satu gelas. Boleh?');
  W('f.count.a', '请帮帮我！我的书！有几本？', 'Help me, please! My books! How many books?', '¡Ayúdame, por favor! ¡Mis libros! ¿Cuántos hay?', 'Me ajude, por favor! Meus livros! Quantos são?', '手伝って！ぼくの本！何さつある？', '請幫幫我！我的書！有幾本？', 'Tolong bantu aku! Buku-bukuku! Ada berapa?');
  W('f.count.a.re', '看！一本，两本……几本？', 'Look! One, two... How many?', '¡Mira! Uno, dos... ¿Cuántos?', 'Olha! Um, dois... Quantos?', '見て！一さつ、二さつ……何さつ？', '看！一本，兩本……幾本？', 'Lihat! Satu, dua... Berapa?');
  W('f.count.b', '谢谢！它们是什么颜色？', 'Thank you! What colour are they?', '¡Gracias! ¿De qué color son?', 'Obrigado! De que cor eles são?', 'ありがとう！何色の本？', '謝謝！它們是什麼顏色？', 'Terima kasih! Warnanya apa?');
  W('f.count.b.re', '红的？蓝的？黄的？', 'Red? Blue? Yellow?', '¿Rojos? ¿Azules? ¿Amarillos?', 'Vermelhos? Azuis? Amarelos?', '赤？青？黄色？', '紅的？藍的？黃的？', 'Merah? Biru? Kuning?');
  W('f.minus', '哎呀！一本掉水里了！现在几本？', 'Oh no! One is in the water! How many now?', '¡Oh, no! ¡Uno se ha caído al agua! ¿Cuántos hay ahora?', 'Ah, não! Um caiu na água! Quantos agora?', 'たいへん！一さつ水に落ちた！今は何さつ？', '哎呀！一本掉水裡了！現在幾本？', 'Aduh! Satu jatuh ke air! Sekarang berapa?');
  W('f.minus.re', '一本在水里。几本书？', 'One is in the water. How many books?', 'Uno está en el agua. ¿Cuántos libros?', 'Um está na água. Quantos livros?', '一さつは水の中。本は何さつ？', '一本在水裡。幾本書？', 'Satu ada di air. Berapa buku?');
  W('f.plus', '哦！这里还有一本！现在几本？', 'Oh! Here\'s one more book! How many now?', '¡Oh! ¡Aquí hay otro libro! ¿Cuántos hay ahora?', 'Oh! Aqui tem mais um livro! Quantos agora?', 'あっ！もう一さつあった！今は何さつ？', '哦！這裡還有一本！現在幾本？', 'Oh! Ini ada satu buku lagi! Sekarang berapa?');
  W('f.plus.re', '又多一本！几本书？', 'One more! How many books?', '¡Uno más! ¿Cuántos libros?', 'Mais um! Quantos livros?', 'もう一さつ！本は何さつ？', '又多一本！幾本書？', 'Tambah satu! Berapa buku?');
  W('f.lost.a', '看！一个小男孩！他是谁？问问他叫什么！', 'Look! A little boy! Who is he? Ask him his name!', '¡Mira! ¡Un niño pequeño! ¿Quién es? ¡Pregúntale su nombre!', 'Olha! Um menininho! Quem é ele? Pergunte o nome dele!', '見て！小さな男の子！だれかな？名前を聞いてみて！', '看！一個小男孩！他是誰？問問他叫什麼！', 'Lihat! Anak laki-laki kecil! Siapa dia? Tanya namanya!');
  W('f.lost.a.re', '他的名字！问问他！', 'His name! Ask him!', '¡Su nombre! ¡Pregúntale!', 'O nome dele! Pergunte!', 'あの子の名前！聞いてみて！', '他的名字！問問他！', 'Namanya! Tanya dia!');
  W('f.tim', '我叫 Tim。', 'I\'m Tim.', 'Soy Tim.', 'Eu sou o Tim.', 'ぼくはティム。', '我叫 Tim。', 'Aku Tim.');
  W('f.lost.b', '嗨，Tim！他妈妈不在这儿。问问他妈妈的事！', 'Hi, Tim! His mother isn\'t here. Ask him about his mother!', '¡Hola, Tim! Su madre no está aquí. ¡Pregúntale por su madre!', 'Oi, Tim! A mãe dele não está aqui. Pergunte sobre a mãe dele!', 'やあ、ティム！お母さんがいないんだ。お母さんのことを聞いてみて！', '嗨，Tim！他媽媽不在這兒。問問他媽媽的事！', 'Hai, Tim! Ibunya tidak ada di sini. Tanya dia tentang ibunya!');
  W('f.lost.b.re', '他的妈妈！问问他！', 'His mother! Ask him!', '¡Su madre! ¡Pregúntale!', 'A mãe dele! Pergunte!', 'あの子のお母さん！聞いてみて！', '他的媽媽！問問他！', 'Ibunya! Tanya dia!');
  W('f.mum', '她头发很长，人很好。', 'She has long hair. She is very kind.', 'Tiene el pelo largo. Es muy amable.', 'Ela tem cabelo comprido. É muito gentil.', '髪が長くて、とてもやさしいよ。', '她頭髮很長，人很好。', 'Rambutnya panjang. Dia baik sekali.');
  W('f.which.g', '三位女士！是绿衣服那位吗？哎呀，他说不是！是哪一位？', 'Three women! Is it the green one? Oh no! He says no! Which one?', '¡Tres mujeres! ¿Es la de verde? ¡Oh, no! ¡Dice que no! ¿Cuál es?', 'Três mulheres! É a de verde? Ah, não! Ele diz que não! Qual é?', '女の人が三人！緑の服の人？ちがうって！どの人？', '三位女士！是綠衣服那位嗎？哎呀，他說不是！是哪一位？', 'Ada tiga perempuan! Yang berbaju hijau? Aduh! Katanya bukan! Yang mana?');
  W('f.which.g.re', '不是绿的那位。是哪一位？', 'Not the green one. Which one?', 'La de verde no. ¿Cuál es?', 'Não é a de verde. Qual é?', '緑の人じゃない。どの人？', '不是綠的那位。是哪一位？', 'Bukan yang hijau. Yang mana?');
  W('f.which.r', '三位女士！是红衣服那位吗？哎呀，他说不是！是哪一位？', 'Three women! Is it the red one? Oh no! He says no! Which one?', '¡Tres mujeres! ¿Es la de rojo? ¡Oh, no! ¡Dice que no! ¿Cuál es?', 'Três mulheres! É a de vermelho? Ah, não! Ele diz que não! Qual é?', '女の人が三人！赤い服の人？ちがうって！どの人？', '三位女士！是紅衣服那位嗎？哎呀，他說不是！是哪一位？', 'Ada tiga perempuan! Yang berbaju merah? Aduh! Katanya bukan! Yang mana?');
  W('f.which.r.re', '不是红的那位。是哪一位？', 'Not the red one. Which one?', 'La de rojo no. ¿Cuál es?', 'Não é a de vermelho. Qual é?', '赤い人じゃない。どの人？', '不是紅的那位。是哪一位？', 'Bukan yang merah. Yang mana?');
  W('f.bubble.a', '看这个！我会吹泡泡！你要什么颜色？', 'Look at this! I can make bubbles! What colour do you want?', '¡Mira esto! ¡Sé hacer burbujas! ¿De qué color la quieres?', 'Olha isso! Eu sei fazer bolhas! De que cor você quer?', 'これを見て！あわが作れるよ！何色がいい？', '看這個！我會吹泡泡！你要什麼顏色？', 'Lihat ini! Aku bisa membuat gelembung! Mau warna apa?');
  W('f.bubble.a.re', '红的？蓝的？黄的？绿的？', 'Red? Blue? Yellow? Green?', '¿Roja? ¿Azul? ¿Amarilla? ¿Verde?', 'Vermelha? Azul? Amarela? Verde?', '赤？青？黄色？緑？', '紅的？藍的？黃的？綠的？', 'Merah? Biru? Kuning? Hijau?');
  W('f.bubble.b', '好的！你要几个？', 'Okay! How many do you want?', '¡Está bien! ¿Cuántas quieres?', 'Certo! Quantas você quer?', 'いいよ！いくつほしい？', '好的！你要幾個？', 'Oke! Mau berapa?');
  W('f.bubble.b.re', '一个？两个？三个？', 'One? Two? Three?', '¿Una? ¿Dos? ¿Tres?', 'Uma? Duas? Três?', '一つ？二つ？三つ？', '一個？兩個？三個？', 'Satu? Dua? Tiga?');
  W('f.pop', '啪！啪！哎呀！那个颜色没有了！对不起！现在要哪个？', 'Pop! Pop! Oh no! I don\'t have any of that! Sorry! Which one now?', '¡Pop! ¡Pop! ¡Oh, no! ¡De ese color no quedan! ¡Lo siento! ¿Cuál quieres ahora?', 'Pop! Pop! Ah, não! Não tenho mais dessa cor! Desculpe! Qual agora?', 'パチン！パチン！あっ、その色はなくなった！ごめん！今度はどれ？', '啪！啪！哎呀！那個顏色沒有了！對不起！現在要哪個？', 'Plop! Plop! Aduh! Warna itu habis! Maaf! Sekarang yang mana?');
  W('f.pop.re', '那个颜色没有了。对不起！要哪个？', 'None left. Sorry! Which one?', 'No quedan. ¡Lo siento! ¿Cuál quieres?', 'Acabaram. Desculpe! Qual você quer?', 'もうないんだ。ごめん！どれがいい？', '那個顏色沒有了。對不起！要哪個？', 'Sudah habis. Maaf! Yang mana?');
  W('f.big', '哦！哦！看！这个好大好大！可以吗？', 'Oh! Oh! Look! This one is very, very big! Is it okay?', '¡Oh! ¡Oh! ¡Mira! ¡Esta es grandísima! ¿Está bien?', 'Oh! Oh! Olha! Esta é grande demais! Tudo bem?', 'わあ！わあ！見て！これ、すっごく大きい！いい？', '哦！哦！看！這個好大好大！可以嗎？', 'Oh! Oh! Lihat! Yang ini besar sekali! Boleh?');
  W('f.big.re', '它好大。可以吗？', 'It is very big. Okay?', 'Es muy grande. ¿Está bien?', 'É muito grande. Tudo bem?', 'とても大きいよ。いい？', '它好大。可以嗎？', 'Besar sekali. Boleh?');
  W('f.food.a', '早上好！面包、鱼、苹果！你要什么？', 'Good morning! Bread, fish, apples! What do you want?', '¡Buenos días! ¡Pan, pescado, manzanas! ¿Qué quieres?', 'Bom dia! Pão, peixe, maçãs! O que você quer?', 'おはよう！パン、魚、りんご！何がいい？', '早安！麵包、魚、蘋果！你要什麼？', 'Selamat pagi! Roti, ikan, apel! Mau apa?');
  W('f.food.a.re', '面包？鱼？苹果？', 'Bread? Fish? An apple?', '¿Pan? ¿Pescado? ¿Una manzana?', 'Pão? Peixe? Uma maçã?', 'パン？魚？りんご？', '麵包？魚？蘋果？', 'Roti? Ikan? Apel?');
  W('f.price2', '好的！给你！钱！问我呀！', 'Okay! Here you are! The money! Ask me!', '¡Está bien! ¡Aquí tienes! ¡El dinero! ¡Pregúntame!', 'Certo! Aqui está! O dinheiro! Pergunte!', 'いいよ！はい、どうぞ！お金のことを聞いてみて！', '好的！給你！錢！問我呀！', 'Oke! Ini! Uangnya! Tanya aku!');
  W('f.cat', '三块钱。哎呀！被猫叼走了！你要的没有了！对不起！你要什么？', 'It\'s three dollars. Oh no! The cat has it! None left! Sorry! What do you want?', 'Son tres dólares. ¡Oh, no! ¡Se lo ha llevado el gato! ¡No queda! ¡Lo siento! ¿Qué quieres?', 'São três dólares. Ah, não! O gato pegou! Acabou! Desculpe! O que você quer?', '三ドルだよ。あっ！猫が持っていった！もうないんだ、ごめん！何がいい？', '三塊錢。哎呀！被貓叼走了！你要的沒有了！對不起！你要什麼？', 'Tiga dolar. Aduh! Diambil kucing! Habis! Maaf! Mau apa?');
  W('f.cat.re', '那个没有了。对不起！你要什么？', 'None left. Sorry! What do you want?', 'No queda. ¡Lo siento! ¿Qué quieres?', 'Acabou. Desculpe! O que você quer?', 'もうないんだ。ごめん！何がいい？', '那個沒有了。對不起！你要什麼？', 'Sudah habis. Maaf! Mau apa?');
  W('f.thirty', '三块钱。哦，对不起！是三十块！可以吗？', 'It\'s three dollars. Oh, sorry! It\'s thirty dollars! Okay?', 'Son tres dólares. ¡Oh, perdón! ¡Son treinta dólares! ¿Está bien?', 'São três dólares. Ah, desculpe! São trinta dólares! Tudo bem?', '三ドルだよ。あっ、ごめん！三十ドルだった！いい？', '三塊錢。哦，對不起！是三十塊！可以嗎？', 'Tiga dolar. Eh, maaf! Tiga puluh dolar! Boleh?');
  W('f.thirty.re', '三十块钱。可以吗？', 'Thirty dollars. Okay?', 'Treinta dólares. ¿Está bien?', 'Trinta dólares. Tudo bem?', '三十ドル。いい？', '三十塊錢。可以嗎？', 'Tiga puluh dolar. Boleh?');

  W('w.from', '这是我的朋友！我的朋友来自……（它说对了吗？）', 'This is my friend! My friend is from …!', '¡Es mi amigo! Mi amigo es de... (¿Lo dijo bien?)', 'Este é meu amigo! Meu amigo é de... (Ele disse certo?)', 'ぼくの友だちだよ！友だちの出身は……（合ってるかな？）', '這是我的朋友！我的朋友來自……（牠說對了嗎？）', 'Ini temanku! Temanku berasal dari... (Benar tidak?)');
  W('w.from.re', '来自那里！对吧？', 'This is right, yes?', '¡De ahí! ¿Verdad?', 'É de lá! Certo?', 'そこから来たんだよね？', '來自那裡！對吧？', 'Dari sana! Benar, kan?');
  W('w.where', '哦！那是哪里？', 'Oh! Where, then?', '¡Oh! Entonces, ¿de dónde?', 'Oh! Então de onde?', 'あれ！じゃあ、どこ？', '哦！那是哪裡？', 'Oh! Kalau begitu, dari mana?');
  W('w.kin', '这是我的朋友！我的朋友家里有……（它说对了吗？）', 'This is my friend! My friend has a …!', '¡Es mi amigo! Mi amigo tiene... (¿Lo dijo bien?)', 'Este é meu amigo! Meu amigo tem... (Ele disse certo?)', 'ぼくの友だちだよ！きょうだいは……（合ってるかな？）', '這是我的朋友！我的朋友家裡有……（牠說對了嗎？）', 'Ini temanku! Temanku punya... (Benar tidak?)');
  W('w.kin.re', '家里有这个！对吧？', 'This is right, yes?', '¡Eso tiene! ¿Verdad?', 'Tem, sim! Certo?', 'いるんだよね？', '家裡有這個！對吧？', 'Punya, kan? Benar?');
  W('w.kin.half', '哦！是兄弟？还是姐妹？', 'Oh! A brother? A sister?', '¡Oh! ¿Un hermano? ¿O una hermana?', 'Oh! Um irmão? Ou uma irmã?', 'あれ！男のきょうだい？女のきょうだい？', '哦！是兄弟？還是姊妹？', 'Oh! Saudara laki-laki? Atau perempuan?');
  W('w.age', '这是我的朋友！我的朋友……岁了！（它说对了吗？）', 'This is my friend! My friend is … years old!', '¡Es mi amigo! Mi amigo tiene... años. (¿Lo dijo bien?)', 'Este é meu amigo! Meu amigo tem... anos! (Ele disse certo?)', 'ぼくの友だちだよ！年は……歳！（合ってるかな？）', '這是我的朋友！我的朋友……歲了！（牠說對了嗎？）', 'Ini temanku! Umur temanku... tahun! (Benar tidak?)');
  W('w.age.re', '是这个岁数！对吧？', 'This is right, yes?', '¡Esa edad! ¿Verdad?', 'Essa idade! Certo?', 'その年だよね？', '是這個歲數！對吧？', 'Segitu umurnya! Benar, kan?');
  W('w.old', '哦！那是几岁？', 'Oh! How old, then?', '¡Oh! Entonces, ¿cuántos años?', 'Oh! Então quantos anos?', 'あれ！じゃあ、何歳？', '哦！那是幾歲？', 'Oh! Kalau begitu, berapa umurnya?');
  W('w.speak', '这是我的朋友！我的朋友会说……（它说对了吗？）', 'This is my friend! My friend speaks …!', '¡Es mi amigo! Mi amigo habla... (¿Lo dijo bien?)', 'Este é meu amigo! Meu amigo fala... (Ele disse certo?)', 'ぼくの友だちだよ！話せるのは……（合ってるかな？）', '這是我的朋友！我的朋友會說……（牠說對了嗎？）', 'Ini temanku! Temanku berbahasa... (Benar tidak?)');
  W('w.speak.re', '说这个话！对吧？', 'This is right, yes?', '¡Ese idioma! ¿Verdad?', 'Essa língua! Certo?', 'その言葉だよね？', '說這個話！對吧？', 'Bahasa itu! Benar, kan?');
  W('w.what', '哦！那是什么？', 'Oh! What, then?', '¡Oh! Entonces, ¿qué?', 'Oh! Então o quê?', 'あれ！じゃあ、何？', '哦！那是什麼？', 'Oh! Kalau begitu, apa?');
  W('w.want', '我的朋友要这个颜色！给你！（它拿对了吗？）', 'My friend wants …! Here you are!', 'Mi amigo quiere este color. ¡Aquí tienes! (¿Es el que pediste?)', 'Meu amigo quer esta cor! Aqui está! (É a que você pediu?)', '友だちがほしいのはこの色！はい、どうぞ！（合ってるかな？）', '我的朋友要這個顏色！給你！（牠拿對了嗎？）', 'Temanku mau warna ini! Ini! (Benar yang ini?)');
  W('w.want.re', '这个颜色！对吧？', 'This is right, yes?', '¡Este color! ¿Verdad?', 'Esta cor! Certo?', 'この色だよね？', '這個顏色！對吧？', 'Warna ini! Benar, kan?');
  W('w.which', '哦！那是哪一个？', 'Oh! Which one, then?', '¡Oh! Entonces, ¿cuál?', 'Oh! Então qual?', 'あれ！じゃあ、どれ？', '哦！那是哪一個？', 'Oh! Kalau begitu, yang mana?');
  W('w.drink', '我的朋友要喝这个！给你！（它拿对了吗？）', 'My friend wants …! Here you are!', 'Mi amigo quiere beber esto. ¡Aquí tienes! (¿Es lo que pediste?)', 'Meu amigo quer beber isto! Aqui está! (É o que você pediu?)', '友だちが飲みたいのはこれ！はい、どうぞ！（合ってるかな？）', '我的朋友要喝這個！給你！（牠拿對了嗎？）', 'Temanku mau minum ini! Ini! (Benar yang ini?)');
  W('w.drink.re', '这个！对吧？', 'This is right, yes?', '¡Esto! ¿Verdad?', 'Isto! Certo?', 'これだよね？', '這個！對吧？', 'Ini! Benar, kan?');
  W('w.food', '我的朋友要吃这个！给你！（它拿对了吗？）', 'My friend wants …! Here you are!', 'Mi amigo quiere comer esto. ¡Aquí tienes! (¿Es lo que pediste?)', 'Meu amigo quer comer isto! Aqui está! (É o que você pediu?)', '友だちが食べたいのはこれ！はい、どうぞ！（合ってるかな？）', '我的朋友要吃這個！給你！（牠拿對了嗎？）', 'Temanku mau makan ini! Ini! (Benar yang ini?)');
  W('w.food.re', '这个！对吧？', 'This is right, yes?', '¡Esto! ¿Verdad?', 'Isto! Certo?', 'これだよね？', '這個！對吧？', 'Ini! Benar, kan?');
  W('w.look', '看！我知道！那是……（它说对了吗？）', 'Look! I know! That\'s a …!', '¡Mira! ¡Ya sé! Es... (¿Lo dijo bien?)', 'Olha! Já sei! É... (Ele disse certo?)', '見て！わかった！あれは……（合ってるかな？）', '看！我知道！那是……（牠說對了嗎？）', 'Lihat! Aku tahu! Itu... (Benar tidak?)');
  W('w.look.re', '是吧？', 'This is right, yes?', '¿Verdad?', 'Certo?', 'そうだよね？', '是吧？', 'Benar, kan?');
  W('w.who', '哦！那是谁？', 'Oh! Who is it, then?', '¡Oh! Entonces, ¿quién es?', 'Oh! Então quem é?', 'あれ！じゃあ、だれ？', '哦！那是誰？', 'Oh! Kalau begitu, siapa?');

  W('o.friend', '说说你的朋友！', 'Tell me about your friend!', '¡Háblame de tu amigo!', 'Fale do seu amigo!', 'きみの友だちのことを教えて！', '說說你的朋友！', 'Ceritakan tentang temanmu!');
  W('o.friend.re', '你的朋友！高吗？好吗？忙吗？', 'Your friend! Tall? Kind? Busy?', '¡Tu amigo! ¿Alto? ¿Amable? ¿Ocupado?', 'Seu amigo! Alto? Gentil? Ocupado?', 'きみの友だち！背が高い？やさしい？いそがしい？', '你的朋友！高嗎？好嗎？忙嗎？', 'Temanmu! Tinggi? Baik? Sibuk?');
  W('o.me', '看看我！我长什么样？', 'Look at me! What do I look like?', '¡Mírame! ¿Cómo soy?', 'Olhe para mim! Como eu sou?', 'ぼくを見て！どんな見た目？', '看看我！我長什麼樣？', 'Lihat aku! Seperti apa aku?');
  W('o.me.re', '我的毛！我的眼睛！告诉我！', 'My hair! My eyes! Tell me!', '¡Mi pelo! ¡Mis ojos! ¡Dímelo!', 'Meu pelo! Meus olhos! Me conte!', 'ぼくの毛！ぼくの目！教えて！', '我的毛！我的眼睛！告訴我！', 'Buluku! Mataku! Ceritakan!');

  W('s.name', '停！你是谁？', 'Stop! Who are you?', '¡Alto! ¿Quién eres?', 'Pare! Quem é você?', '止まれ！きみはだれ？', '停！你是誰？', 'Berhenti! Siapa kamu?');
  W('s.colour', '看！四个贝壳！要哪个？', 'Look! Four shells! Which one?', '¡Mira! ¡Cuatro conchas! ¿Cuál?', 'Olha! Quatro conchas! Qual?', '見て！貝がらが四つ！どれ？', '看！四個貝殼！要哪個？', 'Lihat! Empat kerang! Yang mana?');
  W('s.how', '哇！你好厉害！你好吗？', 'Wow! You are strong! How are you?', '¡Guau! ¡Qué fuerte eres! ¿Qué tal estás?', 'Uau! Você é forte! Como você está?', 'わあ！強いね！元気？', '哇！你好厲害！你好嗎？', 'Wah! Kamu kuat! Apa kabar?');
  W('s.drink', '停，停！茶？水？', 'Stop, stop! Tea? Water?', '¡Alto, alto! ¿Té? ¿Agua?', 'Pare, pare! Chá? Água?', '待って、待って！お茶？水？', '停，停！茶？水？', 'Berhenti, berhenti! Teh? Air?');
  W('s.drink.re', '你要什么？', 'What do you want?', '¿Qué quieres?', 'O que você quer?', '何がいい？', '你要什麼？', 'Kamu mau apa?');
  W('s.count', '看！几个贝壳？', 'Look! How many shells?', '¡Mira! ¿Cuántas conchas hay?', 'Olha! Quantas conchas?', '見て！貝がらはいくつ？', '看！幾個貝殼？', 'Lihat! Ada berapa kerang?');
  W('s.count.re', '一个，两个……几个？', 'One, two... How many?', 'Una, dos... ¿Cuántas?', 'Uma, duas... Quantas?', '一つ、二つ……いくつ？', '一個，兩個……幾個？', 'Satu, dua... Berapa?');
  W('s.pal', '那是谁？是你的朋友吗？', 'Who\'s that? Is that your friend?', '¿Quién es? ¿Es tu amigo?', 'Quem é? É seu amigo?', 'あれはだれ？きみの友だち？', '那是誰？是你的朋友嗎？', 'Siapa itu? Temanmu?');
  W('s.ask', '换你问我！我听着呢！', 'Now ask me! I\'m listening!', '¡Ahora pregúntame tú! ¡Te escucho!', 'Agora você pergunta! Estou ouvindo!', '今度はきみが聞いて！ちゃんと聞いてるよ！', '換你問我！我聽著呢！', 'Sekarang kamu yang bertanya! Aku mendengarkan!');
  W('s.busy', '你现在忙吗？', 'Are you busy now?', '¿Estás ocupado ahora?', 'Você está ocupado agora?', '今、いそがしい？', '你現在忙嗎？', 'Kamu sibuk sekarang?');
  W('s.busy.re', '忙？不忙？', 'Busy? Not busy?', '¿Mucho que hacer? ¿Poco?', 'Ocupado? Não ocupado?', 'いそがしい？いそがしくない？', '忙？不忙？', 'Sibuk? Tidak sibuk?');

  W('r.good', '好！太好了！', 'Good! Very good!', '¡Bien! ¡Muy bien!', 'Bom! Muito bom!', 'いいね！すごくいい！', '好！太好了！', 'Bagus! Bagus sekali!');
  W('r.wow', '哇！谢谢你！', 'Wow! Thank you!', '¡Guau! ¡Gracias!', 'Uau! Obrigado!', 'わあ！ありがとう！', '哇！謝謝你！', 'Wah! Terima kasih!');
  W('r.kind', '你人真好！', 'You are very kind!', '¡Eres muy amable!', 'Você é muito gentil!', 'きみはとてもやさしいね！', '你人真好！', 'Kamu baik sekali!');

  W('l.told', '对！这个你说过了！还有呢？', 'Yes! You told me that! What else?', '¡Sí! ¡Eso ya me lo dijiste! ¿Y qué más?', 'Sim! Isso você já me disse! O que mais?', 'うん！それはもう聞いたよ！ほかには？', '對！這個你說過了！還有呢？', 'Ya! Itu sudah kamu bilang! Apa lagi?');
  W('x.soft', '哦……我在这儿，和你在一起。', "Oh... I'm here with you.", 'Oh... Estoy aquí contigo.', 'Ah... Estou aqui com você.', 'そっか…。ぼくはここにいるよ。', '喔……我在這裡，和你在一起。', 'Oh... Aku di sini bersamamu.');
  W('x.okay', '没关系！', 'That\'s okay!', '¡No pasa nada!', 'Tudo bem!', 'だいじょうぶだよ！', '沒關係！', 'Tidak apa-apa!');
  W('x.again', '不好意思？请再说一遍！', 'Sorry? One more time, please!', '¿Perdón? ¡Otra vez, por favor!', 'Desculpe? Mais uma vez, por favor!', 'え、ごめん？もう一回お願い！', '不好意思？請再說一遍！', 'Maaf? Sekali lagi, ya!');

  W('e.good', '我认识你了！你是我的朋友！', 'I know you now! You are my friend!', '¡Ahora ya te conozco! ¡Eres mi amigo!', 'Agora eu conheço você! Você é meu amigo!', 'もうきみのことがわかったよ！きみは友だちだ！', '我認識你了！你是我的朋友！', 'Sekarang aku mengenalmu! Kamu temanku!');
  W('e.later', '我喜欢你的声音！回头见！', 'I like your voice! See you later!', '¡Me gusta tu voz! ¡Hasta luego!', 'Eu gosto da sua voz! Até logo!', 'きみの声、好きだな！またね！', '我喜歡你的聲音！回頭見！', 'Aku suka suaramu! Sampai jumpa!');
  W('e.gentle', '你好，朋友！回头见！', 'Hello, friend! See you later!', '¡Hola, amigo! ¡Hasta luego!', 'Olá, amigo! Até logo!', 'こんにちは、友だち！またね！', '你好，朋友！回頭見！', 'Halo, teman! Sampai jumpa!');

  const had = root.ECHO_TRIAL_MEAN || {}; for (const k in had) if (!M[k]) M[k] = had[k];   // 题库自己带的意思（es.…、ja.…、zh.…）先装进来的，不冲掉
  root.ECHO_TRIAL_MEAN = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
