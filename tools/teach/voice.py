# 回声岛 · 第 0、1 座岛的配音（合同 tools/teach/TEACH.md §13）。本机的 Kokoro 合成、本机的 whisper 听写检查，不联网、不花钱。
#
# ==================== 出来的东西（网页照这个读）====================
# assets/teach/voice/<语言>/<声音>/<键>.ogg   Opus 放在 Ogg 里，单声道 32 kbit/s；首尾静音剪掉了，响度一样
#     <键>   clipKey(念的字)，和 game.js、tools/voice/key.js 同一个算法
#     <声音> 'f' 'm' = 教的两个声音（女、男）：回声、句子、例子、自己的词、数、人名、填好的句子、字块，两个都有
#            别的 = 说话的人（units[].cast 的编号：sam costa rosa tom polly echo hugo rick pen lucy clerk brush），只有他自己在对话里说的
# assets/teach/voice/<语言>/index.json        { '<声音>': { '<键>': 多长 } }   多长 = 百分之一秒（一定 ≥ 1，当「有没有」用也行）
# assets/teach/voice/<语言>/time.json         { '<声音>': { '<键>': [第 1 个开始, 第 2 个开始, …, 最后一个结束] } }   百分之一秒，给往上染的颜色用
#     一个 = 英语、西语：空白隔开的一个词；中文：读音里的一个音节；日语：读音里的一拍（ゃゅょぁぃぅぇぉ 不单算，っ ん ー 各算一拍）
# 慢的不另录：放的时候 playbackRate 调低、音高不变（preservesPitch）。
# 先找哪个：说话的人 → <who>/<键>；没有 → f 或 m/<键>；再没有 → E.say。带 {COUNTRY} 的岛民的话分两段，照 TeachDialog 的 voice 一段一段放。
# 字块（拼句子）：先去掉头尾的标点再算键：t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')，tools/teach/voice-list.js 的 tile() 就是它。
# 带学的人自己名字的句子没有录（名字每个人不一样），走 E.say。
#
# ==================== 怎么跑 ====================
#   D:/Claude/tools/kokoro/Scripts/python -X utf8 tools/teach/voice.py [en] [es] [ja] [zh] [选项]
#     不写语言 = 四门都做。只做没有的、读法或者配方变了的；不用了的删掉；可以反复跑。自己把优先级降到「低于正常」。
#   --dry     只数还差几段        --force 全部重做        --only=<键>,<键>  只重做这几段
#   --check   已有的也全部重新听写一遍（平常只听新做的）        --nocheck 不听写
#   --demo=<目录>  每个声音各念一句存成 wav，打印音高，调配方用
# 录哪些字、怎么读：node tools/teach/voice-list.js <语言>（读真的 teach/data、teach/dialog.js）。日语、中文的读音照课程的 r，不靠猜。
# tools/teach/voice-made.json  每一段用的读法和第几种做法（下次只重做变了的）；tools/teach/voice-check.json 听写一直对不上、要人听一听的。
import os, sys, json, time, subprocess, re, hashlib, ctypes

try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'teach', 'voice')
MADE_FN = os.path.join(ROOT, 'tools', 'teach', 'voice-made.json')
CHECK_FN = os.path.join(ROOT, 'tools', 'teach', 'voice-check.json')
LANGS = ['en', 'es', 'ja', 'zh']
SR, KBPS = 24000, 32
LOUD = -19.0          # 说话那几段的响度（K 计权，和老配音差不多）
PEAK = 0.84           # 最高点不超过 −1.5 dB

# ---------- 声音的配方 ----------
# tim = 音色（Kokoro 声音包的前一半），pro = 说话的节奏和语调（后一半，一律用这门语言自己的声音，不然带口音）；
# k = 音高和音色一起抬高 / 压低几倍（先合成得慢一点、再按倍数放快：小孩 > 1，老人 < 1）；sp = 语速（1 = Kokoro 平常的）。
# 本机只有这些声音：英语 3 女 3 男，西语 1 女 1 男，日语 4 女 1 男，中文 4 女 4 男。人不够的用别的声音掺进音色里。
def V(tim, pro, k=1.0, sp=0.95): return {'tim': tim if isinstance(tim, dict) else {tim: 1}, 'pro': pro, 'k': k, 'sp': sp}
VOICES = {
    'en': {
        'f': V('af_heart', 'af_heart', 1, .90), 'm': V('am_michael', 'am_michael', 1, .90),
        'sam': V({'af_bella': .6, 'am_puck': .4}, 'af_bella', 1.20, .95), 'costa': V({'am_michael': .5, 'am_fenrir': .5}, 'am_michael', .90, .86),
        'rosa': V({'af_bella': .7, 'af_nicole': .3}, 'af_bella', .91, .85), 'tom': V('am_fenrir', 'am_fenrir', 1, 1.12),
        'polly': V('am_puck', 'am_puck', 1.12, 1.0), 'echo': V('af_bella', 'af_bella', 1, .92), 'hugo': V({'am_fenrir': .7, 'am_puck': .3}, 'am_fenrir', .93, .95),
        'rick': V('am_puck', 'am_puck', 1.04, .98), 'pen': V({'af_heart': .5, 'af_bella': .5}, 'af_heart', .97, .95), 'lucy': V('af_heart', 'af_heart', 1.22, .93),
        'clerk': V({'am_michael': .6, 'am_puck': .4}, 'am_michael', 1.06, .97), 'brush': V({'am_puck': .5, 'am_michael': .5}, 'am_puck', .95, .90),
    },
    'es': {
        'f': V('ef_dora', 'ef_dora', 1, .90), 'm': V('em_alex', 'em_alex', 1, .90),
        'sam': V({'ef_dora': .7, 'af_bella': .3}, 'ef_dora', 1.18, .95), 'costa': V({'em_alex': .6, 'am_fenrir': .4}, 'em_alex', .89, .86),
        'rosa': V({'ef_dora': .6, 'af_nicole': .4}, 'ef_dora', .90, .85), 'tom': V({'em_alex': .5, 'am_fenrir': .5}, 'em_alex', 1, 1.12),
        'polly': V({'em_alex': .5, 'am_puck': .5}, 'em_alex', 1.14, 1.0), 'echo': V({'ef_dora': .6, 'af_bella': .4}, 'ef_dora', 1, .92), 'hugo': V({'em_alex': .7, 'am_michael': .3}, 'em_alex', .94, .95),
        'rick': V({'em_alex': .6, 'am_puck': .4}, 'em_alex', 1.06, .98), 'pen': V({'ef_dora': .5, 'af_heart': .5}, 'ef_dora', .97, .95), 'lucy': V({'ef_dora': .5, 'af_heart': .5}, 'ef_dora', 1.22, .93),
        'clerk': V({'em_alex': .5, 'am_michael': .5}, 'em_alex', 1.06, .97), 'brush': V({'em_alex': .6, 'zm_yunxi': .4}, 'em_alex', .96, .90),
    },
    'ja': {
        'f': V('jf_alpha', 'jf_alpha', 1, .90), 'm': V('jm_kumo', 'jm_kumo', 1, .90),
        'sam': V({'jf_tebukuro': .6, 'jf_nezumi': .4}, 'jf_tebukuro', 1.18, .95), 'costa': V({'jm_kumo': .6, 'am_fenrir': .4}, 'jm_kumo', .89, .86),
        'rosa': V({'jf_tebukuro': .7, 'af_nicole': .3}, 'jf_tebukuro', .90, .85), 'tom': V({'jm_kumo': .5, 'am_fenrir': .5}, 'jm_kumo', 1, 1.12),
        'polly': V({'jm_kumo': .5, 'am_puck': .5}, 'jm_kumo', 1.14, 1.0), 'echo': V('jf_gongitsune', 'jf_gongitsune', 1, .92), 'hugo': V({'jm_kumo': .7, 'am_michael': .3}, 'jm_kumo', .94, .95),
        'rick': V({'jm_kumo': .6, 'am_puck': .4}, 'jm_kumo', 1.06, .98), 'pen': V({'jf_alpha': .5, 'jf_gongitsune': .5}, 'jf_alpha', .97, .95), 'lucy': V('jf_nezumi', 'jf_nezumi', 1.20, .93),
        'clerk': V({'jm_kumo': .5, 'zm_yunxi': .5}, 'jm_kumo', 1.06, .97), 'brush': V({'jm_kumo': .5, 'am_michael': .5}, 'jm_kumo', .96, .90),
    },
    'zh': {
        'f': V('zf_xiaoxiao', 'zf_xiaoxiao', 1, .90), 'm': V('zm_yunxi', 'zm_yunxi', 1, .90),
        'sam': V('zm_yunxia', 'zm_yunxia', 1.12, .95), 'costa': V('zm_yunjian', 'zm_yunjian', .90, .86),
        'rosa': V('zf_xiaobei', 'zf_xiaobei', .88, .85), 'tom': V('zm_yunyang', 'zm_yunyang', 1, 1.10),
        'polly': V({'zm_yunxi': .5, 'am_puck': .5}, 'zm_yunxi', 1.14, 1.0), 'echo': V('zf_xiaoni', 'zf_xiaoni', 1, .92), 'hugo': V('zm_yunjian', 'zm_yunjian', 1, .96),
        'rick': V({'zm_yunxi': .6, 'zm_yunyang': .4}, 'zm_yunxi', 1.05, .98), 'pen': V('zf_xiaoyi', 'zf_xiaoyi', .97, .95), 'lucy': V('zf_xiaoyi', 'zf_xiaoyi', 1.22, .93),
        'clerk': V({'zm_yunyang': .6, 'zm_yunxia': .4}, 'zm_yunyang', 1.06, .97), 'brush': V({'zm_yunyang': .5, 'zm_yunjian': .5}, 'zm_yunyang', .95, .90),
    },
}
# 一直听不对的，换别的做法再试（第 0 种是平常的）。sp 语速乘几；len 按「长一点的句子」的样子念（短词不吞音）；twice 念两遍、剪下第二遍；pro / tim 换声音
TAKES = [{}, {'len': 24}, {'sp': .88}, {'twice': 1}, {'len': 40, 'sp': .85}, {'twice': 1, 'sp': .85}, {'alt': 1}, {'alt': 1, 'len': 24, 'sp': .88}, {'alt': 1, 'twice': 1}]
ALT = {'en': {'f': 'af_bella', 'm': 'am_fenrir'}, 'es': {'f': 'ef_dora', 'm': 'em_alex'}, 'ja': {'f': 'jf_gongitsune', 'm': 'jm_kumo'}, 'zh': {'f': 'zf_xiaoyi', 'm': 'zm_yunyang'}}   # alt：节奏换成这个（音色不变）
# 个别词软件念得不对的，直接写音素（英语、西语；整个词、不带标点）。ll、h 按西语念会把外来的名字念坏
WORD = {
    'en': {'Aisha': 'Iˈiʃə'},
    'es': {'Aisha': 'aˈiʃa', 'Echo': 'ˈeko', 'Polly': 'pˈoli', 'Yuki': 'jˈuki'},
}
ALONE = {'en': {'a': 'ˈʌ'}}        # 单独一个字块时

# ---------- 命令行 ----------
ARGV = sys.argv[1:]
opt = dict(a[2:].split('=', 1) for a in ARGV if a.startswith('--') and '=' in a)
has = lambda x: '--' + x in ARGV
PICK = [a for a in ARGV if a in LANGS] or LANGS

def wants(lang):
    p = subprocess.run(['node', os.path.join(ROOT, 'tools', 'teach', 'voice-list.js'), lang], capture_output=True, encoding='utf-8')
    if p.returncode: sys.exit(p.stderr)
    d = json.loads(p.stdout)
    if d['clash']: sys.exit('同一个文件名有两种念法：' + json.dumps(d['clash'], ensure_ascii=False))
    if d['unread']: sys.exit('没有读音：' + json.dumps(d['unread'], ensure_ascii=False))
    return d['clips']

def low():   # 低于正常的优先级（BELOW_NORMAL_PRIORITY_CLASS），别的活先用电脑
    try: ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
    except Exception:
        try: os.nice(10)
        except Exception: pass
low()

# ---------- 文字 + 读音 → 音素（同时记住每个词 / 音节 / 拍从哪一个音素开始） ----------
# 结果：[ [音素, 是不是一个单位] … ]，单位按先后；别的是标点和空格
_PUNC = {'，': ', ', '、': ', ', '。': '. ', '！': '! ', '？': '? ', '；': '; ', '：': ': ', '…': '… ', '—': '— ', ',': ', ', '.': '. ', '!': '! ', '?': '? '}
END = '.!?…'

def closed(t, dot):   # 没有结尾标点的补一个句号，语调才完整
    return t if re.search(r'[.!?。！？…]["”」』]?$', t) else t + dot

class En:
    def __init__(self):
        from kokoro import KPipeline
        self.g = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M', model=False).g2p
    def __call__(self, t, r):
        _, toks = self.g(closed(t, '.'))
        out, new = [], True
        for k in toks:
            if k.phonemes is None: sys.exit('英语念不出来：' + t + ' / ' + k.text)
            word = bool(re.search(r'\w', k.text))
            if word: k.phonemes = WORD['en'].get(k.text, k.phonemes) if t != k.text else ALONE['en'].get(t, WORD['en'].get(t, k.phonemes))
            if word and new: out.append([k.phonemes, True]); new = False
            elif word or not new: out[-1][0] += '' if not word else k.phonemes; out += [] if word else [[k.phonemes, False]]
            else: out.append([k.phonemes, False])
            if k.whitespace: out.append([' ', False]); new = True
        return out

class Es:   # es-419：拉丁美洲的念法（c、z 念 s），和课文的写法一致；老课程的配音是西班牙本土的 θ
    def __init__(self):
        from misaki import espeak
        self.g = espeak.EspeakG2P(language='es-419')
    def __call__(self, t, r):
        t = closed(t, '.'); words = t.split(); ps = self.g(t)[0].replace('ː', '').split()
        if len(words) != len(ps): ps = [self.g(w)[0].replace('ː', '') for w in words]      # espeak 把两个词连成一个了：一个一个来
        for i, w in enumerate(words):
            b = re.sub(r'[^\w]', '', w)
            if b in WORD['es']: ps[i] = WORD['es'][b] + re.sub(r'^.*?([.,!?…;:]*)$', r'\1', w)
        out = []
        for i, p in enumerate(ps):
            p = p.replace('¡', '').replace('¿', ''); m = re.match(r'^(.*?)([.,!?…;:]*)$', p)
            if i: out.append([' ', False])
            if m.group(1): out.append([m.group(1), True])
            if m.group(2): out.append([m.group(2), False])
        return out

class Zh:   # 直接照课程的拼音，不让软件猜多音字；拼音里一 / 不已经写成变了以后的声调，两个三声连着的这里变（从后往前：三三三 → 三二三）
    def __init__(self):
        from misaki.zh import ZHG2P
        from pypinyin.contrib.tone_convert import to_tone3
        self.ipa, self.t3 = ZHG2P.py2ipa, to_tone3
    def __call__(self, t, r, plain=False):
        t = closed(t, '。'); seq, ci, left = [], 0, None             # seq：['s', 拼音, 是不是词头] / ['p', 标点]
        chunks = [[a, b.split()] for a, b in r]
        for ch in t:
            if re.match(r'\w', ch):
                if left is None: left = [chunks[ci][0], list(chunks[ci][1])]; head = True
                if not left[0].startswith(ch) or len(left[0]) != len(left[1]): sys.exit('中文字和拼音对不上：' + t + ' ' + str(r))
                seq.append(['s', self.t3(left[1][0], neutral_tone_with_five=True), head]); head = False
                left = [left[0][1:], left[1][1:]]
                if not left[0]: left = None; ci += 1
            elif ch in _PUNC: seq.append(['p', _PUNC[ch]])
            elif ch.strip() and ch not in '“”‘’"《》「」': sys.exit('不认识的标点：' + t)
        if ci != len(chunks): sys.exit('中文拼音没用完：' + t)
        if not plain:                                                                          # 先看一个词里面，再看一个字的词和后面那个词（「你好，你…」的好不变）
            ss = lambda i: seq[i][0] == 's' and i + 1 < len(seq) and seq[i + 1][0] == 's' and seq[i][1][-1] == '3' and seq[i + 1][1][-1] == '3'
            for inside in (True, False):
                for i in range(len(seq) - 2, -1, -1):
                    if ss(i) and seq[i + 1][2] != inside and (inside or seq[i][2]): seq[i][1] = seq[i][1][:-1] + '2'
        out = []
        for i, x in enumerate(seq):
            if x[0] == 'p':
                if out and out[-1][0] in _PUNC.values(): continue                              # 「……」只留一个
                out.append([x[1], False])
            else:
                if x[2] and out and out[-1][1]: out.append([' ', False])
                out.append([self.ipa(x[1]), True])
        return out

_VOW = {}
for _v, _ks in {'あ': 'あかがさざただなはばぱまやらわゃぁ', 'い': 'いきぎしじちぢにひびぴみりぃ', 'う': 'うくぐすずつづぬふぶぷむゆるゅぅゔ', 'え': 'えけげせぜてでねへべぺめれぇ', 'お': 'おこごそぞとどのほぼぽもよろをょぉ'}.items():
    for _k in _ks: _VOW[_k] = _v
def spoken(r, whole):   # 课程的读音里，当助词的 は へ を 照着念的写成 わ え お；别的 は 就是 ha。r = [[字, 读音]…]，助词自己一块，或者粘在一块的最后
    out = []
    for a, b in r:
        if b[-1:] in 'はへを' and a[-1:] == b[-1:] and not (a == whole): b = b[:-1] + {'は': 'わ', 'へ': 'え', 'を': 'お'}[b[-1]]
        out.append([a, b])
    return out
def kana(s):   # 比读音用：都变成平假名，长音写成元音，づ ぢ → ず じ（一个字对一个字）
    out = []
    for ch in s:
        if 'ァ' <= ch <= 'ヶ': ch = chr(ord(ch) - 0x60)
        if not ('ぁ' <= ch <= 'ゖ' or ch == 'ー'): continue
        if ch == 'ー': ch = _VOW.get(out[-1], 'ー') if out else 'ー'
        elif out and ch == 'う' and _VOW.get(out[-1]) == 'お': ch = 'お'
        elif out and ch == 'い' and _VOW.get(out[-1]) == 'え': ch = 'え'
        out.append({'を': 'お', 'づ': 'ず', 'ぢ': 'じ', 'ゔ': 'ぶ'}.get(ch, ch))
    return ''.join(out)

class Ja:
    # 先让 pyopenjtalk 念原文（は / へ 当助词念得对），再和课程的读音比；哪一块不一样，就把那一块换成课程的假名再念。还是不一样就停下来，不许猜着录。
    FIX = {'g': 'ɡ', 'ᶄ': 'kʲ', 'ᶀ': 'bʲ', 'ᶃ': 'ɡʲ', 'ᶉ': 'ɾʲ', 'ᶈ': 'pʲ'}   # pyopenjtalk 的写法 → Kokoro 词表里有的
    def __init__(self):
        from misaki import ja
        self.ja, self.g = ja, ja.JAG2P(version='pyopenjtalk'); self.swapped = {}
    def read(self, t): return ''.join(k._.pron or '' for k in self.g(t)[1] if k._.mora_size)
    def __call__(self, t, r):
        r = spoken(r, t); t = closed(t, '。').replace('…', '、') if re.search(r'…[^。！？]', t) else closed(t, '。')
        want = kana(''.join(x[1] for x in r)); kata = lambda b: ''.join(chr(ord(c) + 0x60) if 'ぁ' <= c <= 'ゖ' else c for c in b)
        if kana(self.read(t)) != want:
            tries = []
            for how in (lambda b: b, kata, lambda b: kata(b) if 'は' in b else b):   # 换平假名、换片假名、只把带 は 的换成片假名（は 夹在顿号中间会被当成助词）
                new, at = t, 0
                for a, b in r:                                          # 一块一块看：单念不对的那块、或者到这一块还对不上的
                    i = new.find(a, at)
                    if i < 0: continue
                    x = a
                    if kana(self.read(a)) != kana(b) and a != 'は': x = how(b)
                    new = new[:i] + x + new[i + len(a):]; at = i + len(x)
                tries.append(new)
                new, at = '', 0
                for a, b in r:
                    i = t.find(a, at)
                    if i < 0: continue
                    new += t[at:i] + (a if a[-1:] in 'はへを' and b[-1:] in 'わえお' and len(a) == 1 else how(b)); at = i + len(a)
                tries.append(new + t[at:])
            new = next((x for x in tries if kana(self.read(x)) == want), None)
            if new is None: sys.exit('日语念的和课程的读音不一样：' + t + ' ' + self.read(t) + ' ≠ ' + want)
            self.swapped[t] = new; t = new
        _, toks = self.g(t); out, res = [], ''
        for k in toks:                                                  # 和 JAG2P.__call__ 一样的拼法，多记一个「一拍一个」
            if k.phonemes is None: sys.exit('日语念不出来：' + t + ' / ' + k.text)
            if k._.mora_size and not k._.chain_flag and res and res[-1] in self.ja.TAILS and k._.moras[0] != 'ン': out.append([' ', False])
            if k._.mora_size:
                for m in k._.moras: out.append([''.join(self.FIX.get(c, c) for c in self.ja.M2P[m]), True])
            else: out.append([k.phonemes, False])
            res += k.phonemes
            if k.whitespace: out.append([k.whitespace, False]); res += k.whitespace
        return out

FRONT = {'en': En, 'es': Es, 'ja': Ja, 'zh': Zh}
