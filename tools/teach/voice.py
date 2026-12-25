# 回声岛 · 教学的配音（合同 tools/teach/TEACH.md §13）。本机的 Kokoro 合成、本机的 whisper 听写检查，不联网、不花钱。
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
#   --unit=<岛号>  第 2 座岛起：只做这一座岛新要的，放在 dist/teach-voice/<语言>/u<两位岛号>/（不进仓库；环境变量 ECHO_TEACH_VOICE 改地方），
#             再用 tools/teach/voice-pack.js 打成一座岛一个文件。不写 = 第 0、1 座岛，放在 assets/teach/voice（跟着安装包走）
#   --dry     只数还差几段        --force 全部重做        --only=<键>,<键>  只重做这几段
#   --check   已有的也全部重新听写一遍（平常只听新做的）        --nocheck 不听写
#   --demo=<目录>  每个声音各念一句存成 wav，打印音高，调配方用
# 录哪些字、怎么读：node tools/teach/voice-list.js <语言>（读真的 teach/data、teach/dialog.js）。日语、中文的读音照课程的 r，不靠猜。
# tools/teach/voice-made.json  每一段用的读法和第几种做法（下次只重做变了的）；tools/teach/voice-check.json 听写一直对不上、要人听一听的。
#
# ==================== 12-25 起不用了 ====================
# 课程的声音全部换成了 Qwen3-TTS 录的（一人一个声音，录音的程序不在仓库里）。这个脚本再跑，会用旧声音把新的盖掉，所以要加 --old 才肯动。
# 文件怎么放、index.json 和 time.json 怎么写，上面说的都没变。voice-made.json 改成记每段录音的指纹（sha256 前 16 位），tests/teach-voice.test.js 逐段核对。
import os, sys, json, time, subprocess, re, hashlib, ctypes

try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'teach', 'voice')
MADE_FN = os.path.join(ROOT, 'tools', 'teach', 'voice-made.json')
CHECK_FN = os.path.join(ROOT, 'tools', 'teach', 'voice-check.json')
FAR = os.environ.get('ECHO_TEACH_VOICE') or os.path.join(ROOT, 'dist', 'teach-voice')   # 第 2 座岛起
LANGS = ['en', 'es', 'ja', 'zh']
SR, KBPS = 24000, 32
LOUD = -19.0          # 说话那几段的响度（K 计权，和老配音差不多）
PEAK = 0.84           # 最高点不超过 −1.5 dB

# ---------- 声音的配方 ----------
# tim = 音色（Kokoro 声音包的前一半），pro = 说话的节奏和语调（后一半，一律用这门语言自己的声音，不然带口音）；
# k = 音高和音色一起抬高 / 压低几倍（先合成得慢一点、再按倍数放快：小孩 > 1，老人 < 1）；sp = 语速（1 = Kokoro 平常的）。
# 本机只有这些声音：英语 3 女 3 男，西语 1 女 1 男，日语 4 女 1 男，中文 4 女 4 男。人不够的用别的声音掺进音色里。
def V(tim, pro, k=1.0, sp=0.95): return {'tim': tim if isinstance(tim, dict) else {tim: 1}, 'pro': pro, 'k': k, 'sp': sp}
# 波利船长 2026-12-22 改成女的：四种语言都掺一半 ef_dora（听着是同一个人），比别的女声低一点、说得快一点。方子是照别的人定的，还没录、没人听过。
VOICES = {
    'en': {
        'f': V('af_heart', 'af_heart', 1, .90), 'm': V('am_michael', 'am_michael', 1, .90),
        'sam': V({'af_bella': .6, 'am_puck': .4}, 'af_bella', 1.20, .95), 'costa': V({'am_michael': .5, 'am_fenrir': .5}, 'am_michael', .90, .86),
        'rosa': V({'af_bella': .7, 'af_nicole': .3}, 'af_bella', .91, .85), 'tom': V('am_fenrir', 'am_fenrir', 1, 1.12),
        'polly': V({'af_heart': .5, 'ef_dora': .5}, 'af_bella', .96, 1.0), 'echo': V('af_bella', 'af_bella', 1, .92), 'hugo': V({'am_fenrir': .7, 'am_puck': .3}, 'am_fenrir', .93, .95),
        'rick': V('am_puck', 'am_puck', 1.04, .98), 'pen': V({'af_heart': .5, 'af_bella': .5}, 'af_heart', .97, .95), 'lucy': V('af_heart', 'af_heart', 1.22, .93),
        'clerk': V({'am_michael': .6, 'am_puck': .4}, 'am_michael', 1.06, .97), 'brush': V({'am_puck': .5, 'am_michael': .5}, 'am_puck', .95, .90),
    },
    'es': {
        'f': V('ef_dora', 'ef_dora', 1, .90), 'm': V('em_alex', 'em_alex', 1, .90),
        'sam': V({'ef_dora': .7, 'af_bella': .3}, 'ef_dora', 1.18, .95), 'costa': V({'em_alex': .6, 'am_fenrir': .4}, 'em_alex', .89, .86),
        'rosa': V({'ef_dora': .6, 'af_nicole': .4}, 'ef_dora', .90, .85), 'tom': V({'em_alex': .5, 'am_fenrir': .5}, 'em_alex', 1, 1.12),
        'polly': V({'ef_dora': .5, 'zf_xiaoxiao': .5}, 'ef_dora', .96, 1.0), 'echo': V({'ef_dora': .6, 'af_bella': .4}, 'ef_dora', 1, .92), 'hugo': V({'em_alex': .7, 'am_michael': .3}, 'em_alex', .94, .95),
        'rick': V({'em_alex': .6, 'am_puck': .4}, 'em_alex', 1.06, .98), 'pen': V({'ef_dora': .5, 'af_heart': .5}, 'ef_dora', .97, .95), 'lucy': V({'ef_dora': .5, 'af_heart': .5}, 'ef_dora', 1.22, .93),
        'clerk': V({'em_alex': .5, 'am_michael': .5}, 'em_alex', 1.06, .97), 'brush': V({'em_alex': .6, 'zm_yunxi': .4}, 'em_alex', .96, .90),
    },
    'ja': {
        'f': V('jf_alpha', 'jf_alpha', 1, .90), 'm': V('jm_kumo', 'jm_kumo', 1, .90),
        'sam': V({'jf_tebukuro': .6, 'jf_nezumi': .4}, 'jf_tebukuro', 1.08, .95), 'costa': V({'jm_kumo': .6, 'am_fenrir': .4}, 'jm_kumo', .89, .86),
        'rosa': V({'jf_gongitsune': .7, 'af_nicole': .3}, 'jf_gongitsune', .86, .85), 'tom': V({'jm_kumo': .5, 'am_fenrir': .5}, 'jm_kumo', 1, 1.12),
        'polly': V({'jf_alpha': .5, 'ef_dora': .5}, 'jf_alpha', .96, 1.0), 'echo': V('jf_gongitsune', 'jf_gongitsune', 1, .92), 'hugo': V({'jm_kumo': .7, 'am_michael': .3}, 'jm_kumo', .94, .95),
        'rick': V({'jm_kumo': .6, 'am_puck': .4}, 'jm_kumo', 1.06, .98), 'pen': V({'jf_alpha': .5, 'jf_gongitsune': .5}, 'jf_alpha', .97, .95), 'lucy': V('jf_nezumi', 'jf_nezumi', 1.20, .93),
        'clerk': V({'jm_kumo': .5, 'zm_yunxi': .5}, 'jm_kumo', 1.06, .97), 'brush': V({'jm_kumo': .5, 'am_michael': .5}, 'jm_kumo', .96, .90),
    },
    'zh': {
        'f': V('zf_xiaoxiao', 'zf_xiaoxiao', 1, .90), 'm': V('zm_yunxi', 'zm_yunxi', 1, .90),
        'sam': V('zm_yunxia', 'zm_yunxia', 1.12, .95), 'costa': V('zm_yunjian', 'zm_yunjian', .90, .86),
        'rosa': V('zf_xiaobei', 'zf_xiaobei', .88, .85), 'tom': V('zm_yunyang', 'zm_yunyang', 1, 1.10),
        'polly': V({'zf_xiaoxiao': .5, 'ef_dora': .5}, 'zf_xiaoxiao', .96, 1.0), 'echo': V('zf_xiaoni', 'zf_xiaoni', 1, .92), 'hugo': V('zm_yunjian', 'zm_yunjian', 1, .96),
        'rick': V({'zm_yunxi': .6, 'zm_yunyang': .4}, 'zm_yunxi', 1.05, .98), 'pen': V('zf_xiaoyi', 'zf_xiaoyi', .97, .95), 'lucy': V('zf_xiaoyi', 'zf_xiaoyi', 1.12, .93),
        'clerk': V({'zm_yunyang': .6, 'zm_yunxia': .4}, 'zm_yunyang', 1.06, .97), 'brush': V({'zm_yunyang': .5, 'zm_yunjian': .5}, 'zm_yunyang', .95, .90),
    },
}
# 一直听不对的，换别的做法再试（第 0 种是平常的）。sp 语速乘几；len 按「长一点的句子」的样子念（短词不吞音）；twice 念两遍、剪下第二遍；pro / tim 换声音
TAKES = [{}, {'len': 24}, {'sp': .88}, {'twice': 1}, {'len': 40, 'sp': .85}, {'twice': 1, 'sp': .85}, {'alt': 1}, {'alt': 1, 'len': 24, 'sp': .88}, {'alt': 1, 'twice': 1}]
ALT = {'en': {'f': 'af_bella', 'm': 'am_fenrir'}, 'es': {'f': 'ef_dora', 'm': 'em_alex'}, 'ja': {'f': 'jf_gongitsune', 'm': 'jm_kumo'}, 'zh': {'f': 'zf_xiaoyi', 'm': 'zm_yunyang'}}   # alt：节奏换成这个（音色不变）
# 个别词软件念得不对的，直接写音素（英语、西语；整个词、不带标点）。ll、h 按西语念会把外来的名字念坏
WORD = {
    'en': {'Aisha': 'Iˈiʃə', 'Ms': 'mˈɪz', 'Nepal': 'nəpˈɔl', 'Lucas': 'lˈukəs'},
    'es': {'Aisha': 'aˈiʃa', 'Echo': 'ˈeko', 'Polly': 'pˈoli', 'Yuki': 'jˈuki'},
}
ALONE = {'en': {'a': 'ˈʌ'}}        # 单独一个字块时

# ---------- 命令行 ----------
ARGV = sys.argv[1:]
opt = dict(a[2:].split('=', 1) for a in ARGV if a.startswith('--') and '=' in a)
has = lambda x: '--' + x in ARGV
PICK = [a for a in ARGV if a in LANGS] or LANGS
UNIT = int(opt['unit']) if 'unit' in opt else None
if UNIT is not None and UNIT < 2: sys.exit('第 0、1 座岛不用写 --unit')

# ---------- 第 2 座岛起的岛民：照样子（spine.json 的 look、g）配声音 ----------
# 音色从这门语言的声音里挑两个掺，节奏用第一个；孩子抬高、老人压低，同一类的人之间再错开一点。编号 = 名字 + 岛号（lucy6）
POOL = {
    'en': {'f': ['af_heart', 'af_bella', 'af_nicole'], 'm': ['am_michael', 'am_fenrir', 'am_puck'], 'xf': [], 'xm': []},
    'es': {'f': ['ef_dora'], 'm': ['em_alex'], 'xf': ['af_bella', 'af_heart', 'af_nicole'], 'xm': ['am_fenrir', 'am_puck', 'am_michael']},
    'ja': {'f': ['jf_alpha', 'jf_gongitsune', 'jf_tebukuro', 'jf_nezumi'], 'm': ['jm_kumo'], 'xf': [], 'xm': ['am_fenrir', 'am_puck', 'zm_yunxi', 'am_michael']},
    'zh': {'f': ['zf_xiaoxiao', 'zf_xiaoyi', 'zf_xiaoni', 'zf_xiaobei'], 'm': ['zm_yunxi', 'zm_yunyang', 'zm_yunjian', 'zm_yunxia'], 'xf': [], 'xm': []},
}
AGE = {'kid': 'kid', 'kidF': 'kid', 'student': 'teen', 'studentF': 'teen', 'studentF2': 'teen', 'grandpa': 'old', 'granny': 'old', 'grannyB': 'old', 'monk': 'old'}
CAST = {}   # 声音编号 → 'f' / 'm'
def cast_voices():
    S = json.load(open(os.path.join(ROOT, 'tools', 'teach', 'spine.json'), encoding='utf-8'))
    i = {'f': 0, 'm': 0}
    for u in S['units']:
        if u['z'] < 2: continue
        for who, c in u['cast'].items():
            g = c['g']; n = i[g]; i[g] += 1; age = AGE.get(c['look'], 'adult'); vid = who + str(u['z']); CAST[vid] = g
            for l in LANGS:
                P = POOL[l][g]; X = POOL[l]['x' + g] or P
                a = P[n % len(P)]; b = X[(n // len(P) + n + 1) % len(X)]
                j = ((n * 7) % 5 - 2) * .015   # −.03 … +.03
                k = {'kid': 1.21 if g == 'f' else 1.18, 'teen': 1.07 if g == 'f' else 1.05, 'adult': 1.0, 'old': .89}[age] + j
                sp = {'kid': .94, 'teen': .97, 'adult': .95, 'old': .86}[age]
                VOICES[l][vid] = V(a if a == b else {a: .65, b: .35}, a, round(k, 3), sp)
cast_voices()

def wants(lang):
    p = subprocess.run(['node', os.path.join(ROOT, 'tools', 'teach', 'voice-list.js'), lang], capture_output=True, encoding='utf-8')
    if p.returncode: sys.exit(p.stderr)
    d = json.loads(p.stdout)
    if d['clash']: sys.exit('同一个文件名有两种念法：' + json.dumps(d['clash'], ensure_ascii=False))
    if d['unread']: sys.exit('没有读音：' + json.dumps(d['unread'], ensure_ascii=False))
    return [c for c in d['clips'] if (c['u'] <= 1 if UNIT is None else c['u'] == UNIT)]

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
        raw = t.strip()
        _, toks = self.g(closed(t, '.'))
        out, new = [], True
        for k in toks:
            if k.phonemes is None: sys.exit('英语念不出来：' + t + ' / ' + k.text)
            word = bool(re.search(r'\w', k.text))
            if word: k.phonemes = WORD['en'].get(k.text, k.phonemes) if raw != k.text else ALONE['en'].get(raw, WORD['en'].get(raw, k.phonemes))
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
                out.append([self.ipa(x[1]).replace(chr(815), ''), True])
        return out

_VOW = {}
for _v, _ks in {'あ': 'あかがさざただなはばぱまやらわゃぁ', 'い': 'いきぎしじちぢにひびぴみりぃ', 'う': 'うくぐすずつづぬふぶぷむゆるゅぅゔ', 'え': 'えけげせぜてでねへべぺめれぇ', 'お': 'おこごそぞとどのほぼぽもよろをょぉ'}.items():
    for _k in _ks: _VOW[_k] = _v
def spoken(r, whole):   # 课程的读音里，当助词的 は へ を 照着念的写成 わ え お；单念假名「は」「へ」不变，别的词尾助词（こんにちは、これは…）念 わ
    out = []
    for a, b in r:
        if b[-1:] in 'はへを' and a[-1:] == b[-1:] and not (len(a) == 1 and a == whole): b = b[:-1] + {'は': 'わ', 'へ': 'え', 'を': 'お'}[b[-1]]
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
    @staticmethod
    def _span(s, a, at):   # 在句子里找这一块：中间夹着顿号（ろく、なな、はち…）也能对上
        i = s.find(a, at)
        if i >= 0: return i, i + len(a)
        m = re.search(r'[、。！？…・\s]*'.join(map(re.escape, a)), s[at:])
        return (at + m.start(), at + m.end()) if m else (-1, -1)
    def __call__(self, t, r):
        r = spoken(r, t); t = closed(t, '。').replace('…', '、') if re.search(r'…[^。！？]', t) else closed(t, '。')
        want = kana(''.join(x[1] for x in r)); kata = lambda b: ''.join(chr(ord(c) + 0x60) if 'ぁ' <= c <= 'ゖ' else c for c in b)
        if kana(self.read(t)) != want:
            tries = []
            for how in (lambda b: b, kata, lambda b: kata(b) if 'は' in b else b):   # 换平假名、换片假名、只把带 は 的换成片假名（は 夹在顿号中间会被当成助词）
                new, at = t, 0
                for a, b in r:                                          # 一块一块看：单念不对的那块、或者到这一块还对不上的
                    i, j = self._span(new, a, at)
                    if i < 0: continue
                    orig = new[i:j]; x = orig
                    if kana(self.read(orig)) != kana(b) and a != 'は':
                        src_rep = orig if re.sub(r'[、。！？…・\s]', '', orig) == b else b
                        x = how(src_rep)
                    new = new[:i] + x + new[j:]; at = i + len(x)
                tries.append(new)
                new, at = '', 0
                for a, b in r:
                    i, j = self._span(t, a, at)
                    if i < 0: continue
                    orig = t[i:j]
                    src_rep = orig if re.sub(r'[、。！？…・\s]', '', orig) == b else b
                    rep = orig if a[-1:] in 'はへを' and b[-1:] in 'わえお' and len(a) == 1 else how(src_rep)
                    new += t[at:i] + rep; at = j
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

# ---------- 合成 + 剪静音 + K 计权响度 + 变调变速 + 编码 ----------
import math, glob, difflib, unicodedata
from concurrent.futures import ThreadPoolExecutor

VER = 1
HF_HOME = os.environ.setdefault('HF_HOME', 'D:/Claude/tools/hf-home')
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['TRANSFORMERS_OFFLINE'] = '1'
WHISPER_PT = os.environ.get('ECHO_WHISPER_PT', os.path.join(os.path.expanduser('~'), '.cache', 'whisper', 'small.pt'))
SEX = {'f': 'f', 'm': 'm', 'sam': 'm', 'costa': 'm', 'rosa': 'f', 'tom': 'm', 'polly': 'f', 'echo': 'f', 'hugo': 'm', 'rick': 'm', 'pen': 'f', 'lucy': 'f', 'clerk': 'm', 'brush': 'm'}
SEX.update(CAST)
ALT_POOL = {
    'en': {'f': ['af_bella', 'af_heart', 'af_nicole'], 'm': ['am_fenrir', 'am_michael', 'am_puck']},
    'es': {'f': ['ef_dora'], 'm': ['em_alex']},
    'ja': {'f': ['jf_gongitsune', 'jf_alpha', 'jf_tebukuro', 'jf_nezumi'], 'm': ['jm_kumo']},
    'zh': {'f': ['zf_xiaoyi', 'zf_xiaoxiao', 'zf_xiaoni', 'zf_xiaobei'], 'm': ['zm_yunyang', 'zm_yunxi', 'zm_yunjian', 'zm_yunxia']},
}

def _snap():   # 找本机缓存的 Kokoro 模型目录（不联网）
    base = os.path.join(HF_HOME, 'hub', 'models--hexgrad--Kokoro-82M', 'snapshots')
    for d in sorted(glob.glob(os.path.join(base, '*'))):
        if os.path.exists(os.path.join(d, 'kokoro-v1_0.pth')) and os.path.exists(os.path.join(d, 'config.json')):
            return d
    sys.exit('找不到本机 Kokoro 缓存目录：' + base)

def _resample(wav, k):   # 按倍数 k 放快 / 放慢（FFT 带限重采样，两端补零防卷绕，不混叠）
    import numpy as np
    if abs(k - 1.0) < 1e-4 or len(wav) < 8: return wav.astype(np.float32, copy=False)
    n_out = max(1, int(round(len(wav) / k)))
    pad = min(1024, len(wav))
    x = np.pad(wav.astype(np.float64), (pad, pad))
    n_in = len(x)
    n_out_p = max(2, int(round(n_in / k)))
    X = np.fft.rfft(x)
    Y = np.zeros(n_out_p // 2 + 1, dtype=np.complex128)
    m = min(len(X), len(Y))
    Y[:m] = X[:m] * (n_out_p / n_in)
    y = np.fft.irfft(Y, n=n_out_p)
    a = int(round(pad / k))
    out = y[a:a + n_out]
    if len(out) < n_out: out = np.pad(out, (0, n_out - len(out)))
    return out.astype(np.float32)

def _kweight_response(nfft, sr=SR):   # ITU-R BS.1770-4 K 计权两级二阶滤波器的频响（纯 NumPy）
    import numpy as np
    w = 2.0 * math.pi * np.fft.rfftfreq(nfft, d=1.0 / sr)
    z1 = np.exp(-1j * w)
    z2 = z1 * z1
    # 第一级：高频架式预加重
    f0, g, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = math.tan(math.pi * f0 / sr)
    vh = 10.0 ** (g / 20.0); vb = vh ** 0.4996667741545416; a0 = 1.0 + K / q + K * K
    b1 = ((vh + vb * K / q + K * K) / a0, 2.0 * (K * K - vh) / a0, (vh - vb * K / q + K * K) / a0)
    a1 = (1.0, 2.0 * (K * K - 1.0) / a0, (1.0 - K / q + K * K) / a0)
    h1 = (b1[0] + b1[1] * z1 + b1[2] * z2) / (a1[0] + a1[1] * z1 + a1[2] * z2)
    # 第二级：RLB 高通
    f0, q = 38.13547087602444, 0.5003270373238773
    K = math.tan(math.pi * f0 / sr); a0 = 1.0 + K / q + K * K
    b2 = (1.0 / a0, -2.0 / a0, 1.0 / a0)
    a2 = (1.0, 2.0 * (K * K - 1.0) / a0, (1.0 - K / q + K * K) / a0)
    h2 = (b2[0] + b2[1] * z1 + b2[2] * z2) / (a2[0] + a2[1] * z1 + a2[2] * z2)
    return h1 * h2

_KW_CACHE = {}
def k_lufs(wav, sr=SR):   # 说话那几段的 K 计权响度（LUFS；静默段门控掉）
    import numpy as np
    n = len(wav)
    if n < 64: return -70.0
    nfft = 1 << (n + 1024 - 1).bit_length()
    if (nfft, sr) not in _KW_CACHE: _KW_CACHE[(nfft, sr)] = _kweight_response(nfft, sr)
    kw = np.fft.irfft(np.fft.rfft(wav.astype(np.float64), n=nfft) * _KW_CACHE[(nfft, sr)], n=nfft)[:n]
    win = max(64, int(0.050 * sr)); hop = win // 2
    if n <= win:
        ms = float(np.mean(kw * kw))
        return -0.691 + 10.0 * math.log10(max(ms, 1e-12))
    idx = np.arange(0, n - win + 1, hop)
    e = np.array([float(np.mean(kw[i:i + win] ** 2)) for i in idx])
    abs_thr = 10.0 ** ((-70.0 + 0.691) / 10.0)
    e1 = e[e > abs_thr]
    if not len(e1): return -70.0
    rel_thr = float(np.mean(e1)) * 0.1   # −10 dB 相对门限（BS.1770）
    e2 = e1[e1 > rel_thr]
    ms = float(np.mean(e2 if len(e2) else e1))
    return -0.691 + 10.0 * math.log10(max(ms, 1e-12))

def trim_wav(wav, sr=SR):   # 剪首尾静音，保留开头 30ms（不切爆破音）和结尾 90ms，返回 (wav, 开头剪掉的采样数)
    import numpy as np
    k = sr // 100   # 10ms 一格
    n = len(wav) // k
    if n < 2: return wav, 0
    w = np.abs(wav[:n * k]).reshape(n, k).max(axis=1)
    mx = float(w.max())
    if mx < 1e-4: return wav, 0
    loud = np.where(w > max(0.003, 0.006 * mx))[0]
    if not len(loud): return wav, 0
    a = max(0, int(loud[0]) * k - int(0.030 * sr))
    b = min(len(wav), (int(loud[-1]) + 1) * k + int(0.090 * sr))
    out = wav[a:b].copy()
    # 首尾极短淡入淡出（5ms / 10ms），消掉切换咔嗒声
    fi = min(int(0.005 * sr), len(out) // 4)
    fo = min(int(0.010 * sr), len(out) // 4)
    if fi > 1: out[:fi] *= 0.5 * (1.0 - np.cos(np.linspace(0, math.pi, fi, dtype=np.float32)))
    if fo > 1: out[-fo:] *= 0.5 * (1.0 + np.cos(np.linspace(0, math.pi, fo, dtype=np.float32)))
    return out, a

def norm_loud(wav, sr=SR):   # 调到统一响度 LOUD，并柔限制峰值不超过 PEAK
    import numpy as np
    cur = k_lufs(wav, sr)
    if cur <= -65.0: return wav.astype(np.float32)
    gain = max(0.1, min(15.0, 10.0 ** ((LOUD - cur) / 20.0)))
    y = wav.astype(np.float64) * gain
    mx = float(np.max(np.abs(y)))
    if mx > PEAK:
        knee = 0.78
        if mx > 1.35:   # 极端脉冲先整体压回安全区再柔限
            y *= 1.35 / mx
        ab = np.abs(y)
        mask = ab > knee
        y[mask] = np.sign(y[mask]) * (knee + (PEAK - knee) * np.tanh((ab[mask] - knee) / (PEAK - knee)))
    return y.astype(np.float32)

def est_f0(wav, sr=SR):   # 估声音的中位基频（Hz，--demo 调声音配方用）
    import numpy as np
    win = int(0.040 * sr); hop = int(0.015 * sr)
    lo, hi = int(sr / 450), int(sr / 70)
    f0s = []
    for i in range(0, len(wav) - win, hop):
        f = wav[i:i + win].astype(np.float64)
        e = float(np.mean(f * f))
        if e < 1e-4: continue
        f -= np.mean(f)
        ac = np.correlate(f, f, mode='full')[win - 1:]
        if ac[0] <= 0: continue
        seg = ac[lo:min(hi, len(ac))]
        if not len(seg): continue
        p = int(np.argmax(seg))
        if seg[p] / ac[0] > 0.45: f0s.append(sr / (lo + p))
    return float(np.median(f0s)) if f0s else 0.0

def write_ogg(fn, wav):   # 24kHz 单声道浮点 → Opus/Ogg（32 kbit/s）；先写临时文件再改名
    import numpy as np
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    tmp = fn + '.part'
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                        '-c:a', 'libopus', '-b:a', f'{KBPS}k', '-vbr', 'on', '-compression_level', '10',
                        '-application', 'voip', '-frame_duration', '20', '-ac', '1', '-f', 'ogg', tmp],
                       input=wav.astype('<f4').tobytes(), capture_output=True)
    if p.returncode: raise RuntimeError(p.stderr.decode(errors='replace'))
    os.replace(tmp, fn)

def read_ogg(fn):   # 读回 .ogg 解成 24kHz 单声道浮点（--check 听写已有文件用）
    import numpy as np
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', fn, '-f', 'f32le', '-ar', str(SR), '-ac', '1', 'pipe:1'], capture_output=True)
    if p.returncode: raise RuntimeError(p.stderr.decode(errors='replace'))
    return np.frombuffer(p.stdout, dtype='<f4').copy()

def write_wav(fn, wav):   # --demo 存 wav 方便试听
    import soundfile as sf
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    sf.write(fn, wav, SR, subtype='PCM_16')

class Synth:   # 本机 Kokoro 合成器（只读本地缓存，不联网）
    def __init__(self):
        import torch
        from kokoro.model import KModel
        self.snap = _snap()
        self.dev = 'cuda' if torch.cuda.is_available() else 'cpu'
        cfg = os.path.join(self.snap, 'config.json')
        self.vocab = json.load(open(cfg, encoding='utf-8'))['vocab']
        self.model = KModel(repo_id='hexgrad/Kokoro-82M', config=cfg, model=os.path.join(self.snap, 'kokoro-v1_0.pth')).to(self.dev).eval()
        self.packs = {}
        self.torch = torch

    def pack(self, name):
        if name not in self.packs:
            p = os.path.join(self.snap, 'voices', name + '.pt')
            if not os.path.exists(p): sys.exit('找不到本机声音包：' + p)
            self.packs[name] = self.torch.load(p, weights_only=True).to(self.dev)
        return self.packs[name]

    def ref_s(self, lang, vid, n_ps, take):
        spec = VOICES[lang][vid]
        idx = max(0, min(509, (take.get('len') or n_ps) - 1))
        wsum = sum(spec['tim'].values())
        tim = sum((w / wsum) * self.pack(nm)[idx, :, :128] for nm, w in spec['tim'].items())
        pro_nm = spec['pro']
        if take.get('alt'):
            pro_nm = ALT[lang].get(vid)
            if not pro_nm:
                pool = ALT_POOL[lang][SEX.get(vid, 'm')]
                pro_nm = next((x for x in pool if x != spec['pro']), spec['pro'])
        pro = self.pack(pro_nm)[idx, :, 128:]
        return self.torch.cat([tim, pro], dim=-1)

    def render(self, lang, vid, pieces, take):
        import numpy as np
        # 把 pieces 拼成 vocab 里的音素串，并记下每个单位（词 / 音节 / 拍）在音素串里的 [起, 止)
        ps_list, units = [], []
        pos = 0
        for s, is_u in pieces:
            s_ok = ''.join(ch for ch in s if ch in self.vocab)
            if is_u: units.append([pos, pos + len(s_ok)])
            ps_list.append(s_ok); pos += len(s_ok)
        ps = ''.join(ps_list)
        if not ps: raise RuntimeError('空音素串')
        spec = VOICES[lang][vid]
        k = float(spec['k'])
        sp = float(spec['sp']) * float(take.get('sp', 1.0))
        synth_sp = max(0.55, min(1.50, sp / k))
        if take.get('twice'):
            sep = ' . '
            ps2 = ps + sep + ps
            off = len(ps) + len(sep)
            ref = self.ref_s(lang, vid, len(ps2), take)
            out = self.model(ps2, ref, synth_sp, return_output=True)
            wav2 = out.audio.numpy().astype(np.float32)
            dur2 = out.pred_dur.numpy().astype(np.float64)
            hop = len(wav2) / max(1.0, float(dur2.sum()))
            cum = np.concatenate([[0.0], np.cumsum(dur2)]) * hop
            # 在两遍之间找最安静的 10ms 切口
            s1 = int(cum[1 + len(ps)])
            s2 = int(cum[1 + off])
            if s2 > s1 + 240:
                seg = wav2[s1:s2]
                blk = 240
                nb = len(seg) // blk
                if nb >= 1:
                    rms = np.mean(seg[:nb * blk].reshape(nb, blk) ** 2, axis=1)
                    cut = s1 + int(np.argmin(rms)) * blk + blk // 2
                else: cut = (s1 + s2) // 2
            else: cut = max(0, min(len(wav2) - 1, s2))
            wav = wav2[cut:]
            u_samp = [[max(0.0, cum[1 + off + a] - cut), max(0.0, cum[1 + off + b] - cut)] for a, b in units]
        else:
            ref = self.ref_s(lang, vid, len(ps), take)
            out = self.model(ps, ref, synth_sp, return_output=True)
            wav = out.audio.numpy().astype(np.float32)
            dur = out.pred_dur.numpy().astype(np.float64)
            hop = len(wav) / max(1.0, float(dur.sum()))
            cum = np.concatenate([[0.0], np.cumsum(dur)]) * hop
            u_samp = [[cum[1 + a], cum[1 + b]] for a, b in units]
        # 按 k 变调变速
        if abs(k - 1.0) >= 1e-4:
            wav = _resample(wav, k)
            u_samp = [[a / k, b / k] for a, b in u_samp]
        # 剪首尾静音、统一响度
        wav, lead = trim_wav(wav, SR)
        wav = norm_loud(wav, SR)
        dur_cs = max(1, int(round(len(wav) * 100.0 / SR)))
        # 算 time.json：[第 1 个开始, 第 2 个开始, …, 最后一个结束]（百分之一秒）
        times = []
        if u_samp:
            for a, _ in u_samp:
                times.append(max(0, min(dur_cs, int(round((a - lead) * 100.0 / SR)))))
            times.append(max(0, min(dur_cs, int(round((u_samp[-1][1] - lead) * 100.0 / SR)))))
            for i in range(1, len(times)):
                if times[i] < times[i - 1]: times[i] = times[i - 1]
            if times[-1] == 0: times[-1] = dur_cs
        return wav, dur_cs, times

# ---------- 本机 whisper 听写检查（不联网，读本机 small.pt） ----------
_EN_ONES = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen']
_EN_TENS = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
def _en_num(n):
    if n < 20: return _EN_ONES[n]
    if n < 100: return _EN_TENS[n // 10] + (' ' + _EN_ONES[n % 10] if n % 10 else '')
    return str(n)
_EN_HOM = {}
for _g in ['one won', 'two to too', 'four for', 'eight ate', 'i eye aye', 'no know', 'hi high', 'see sea', 'here hear', 'there their',
           'by buy bye', 'hour our', 'meet meat', 'where wear ware', 'right write', 'new knew', 'ok okay', 'red read', 'blue blew',
           'colour color', 'grey gray', 'ms miss miz', 'a uh', 'hmm hm mmm', 'ha hah', 'oh o', 'hey hay', 'mr mister']:
    _w = _g.split()
    for _x in _w: _EN_HOM[_x] = _w[0]
_EN_CON = {"i'm": 'i am', "it's": 'it is', "what's": 'what is', "that's": 'that is', "he's": 'he is', "she's": 'she is',
           "where's": 'where is', "who's": 'who is', "you're": 'you are', "we're": 'we are', "they're": 'they are',
           "don't": 'do not', "doesn't": 'does not', "can't": 'can not', "won't": 'will not', "i'd": 'i would', "i'll": 'i will', "let's": 'let us',
           "im": 'i am', "its": 'it is', "whats": 'what is', "thats": 'that is', "hes": 'he is', "shes": 'she is', "youre": 'you are', "dont": 'do not', "cant": 'can not'}

def _norm_en(s):
    s = s.lower().replace('’', "'").replace('‘', "'")
    s = re.sub(r'\$\s*(\d+)', lambda m: _en_num(int(m.group(1))) + ' dollars', s)
    s = re.sub(r'\b(\d+)\b', lambda m: _en_num(int(m.group(1))) if int(m.group(1)) < 100 else m.group(1), s)
    for k, v in _EN_CON.items(): s = re.sub(r'\b' + re.escape(k) + r'\b', v, s)
    ws = re.findall(r"[a-z]+", s)
    return ' '.join(_EN_HOM.get(w, w) for w in ws)

_ES_NUMS = {0:'cero',1:'uno',2:'dos',3:'tres',4:'cuatro',5:'cinco',6:'seis',7:'siete',8:'ocho',9:'nueve',10:'diez',
            11:'once',12:'doce',13:'trece',14:'catorce',15:'quince',16:'dieciseis',17:'diecisiete',18:'dieciocho',19:'diecinueve',20:'veinte'}
def _fold(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
def _norm_es(s, ph=False):
    s = _fold(s)
    s = re.sub(r'\b(\d+)\b', lambda m: _ES_NUMS.get(int(m.group(1)), m.group(1)), s)
    ws = re.findall(r'[a-z]+', s)
    t = ' '.join(ws)
    if ph:
        t = t.replace('v', 'b').replace('ll', 'y').replace('ce', 'se').replace('ci', 'si').replace('z', 's').replace('h', '')
    return t

_ZH_DIG = {'0':'零','1':'一','2':'二','3':'三','4':'四','5':'五','6':'六','7':'七','8':'八','9':'九','10':'十',
           '11':'十一','12':'十二','13':'十三','14':'十四','15':'十五','16':'十六','17':'十七','18':'十八','19':'十九','20':'二十'}

class Checker:
    def __init__(self, ja_front=None):
        import torch, whisper
        from pypinyin import lazy_pinyin, Style
        from pypinyin.contrib.tone_convert import to_normal
        if not os.path.exists(WHISPER_PT): sys.exit('找不到本机 whisper 模型：' + WHISPER_PT)
        self.dev = 'cuda' if torch.cuda.is_available() else 'cpu'
        self.model = whisper.load_model(WHISPER_PT, device=self.dev)
        self.whisper = whisper
        self.torch = torch
        self.ja_front = ja_front
        self.lazy_pinyin, self.Style, self.to_normal = lazy_pinyin, Style, to_normal

    def transcribe_batch(self, lang, wavs):   # wavs = [24kHz float32]，批量送 GPU 听写
        import numpy as np
        if not wavs: return []
        out = []
        prompt = '以下是普通话的句子。' if lang == 'zh' else None
        opts = self.whisper.DecodingOptions(language=lang, fp16=(self.dev == 'cuda'), without_timestamps=True, temperature=0.0, prompt=prompt)
        bs = 32 if self.dev == 'cuda' else 8
        for i in range(0, len(wavs), bs):
            chunk = wavs[i:i + bs]
            mels = []
            for w in chunk:
                # 前后留静音再缩到 16kHz（短词直接贴头容易被 whisper 吞掉）
                w16 = _resample(w, SR / 16000.0)
                w16 = np.concatenate([np.zeros(int(0.35 * 16000), dtype=np.float32), w16, np.zeros(int(0.45 * 16000), dtype=np.float32)])
                mels.append(self.whisper.log_mel_spectrogram(self.whisper.pad_or_trim(w16)))
            batch = self.torch.stack(mels).to(self.dev)
            res = self.whisper.decode(self.model, batch, opts)
            out.extend(r.text.strip() for r in res)
        return out

    def score(self, lang, t, r, heard, dur_cs):   # → (过没过, 相似度 0–1, 原因)
        if dur_cs < 8: return False, 0.0, '太短'
        if not heard: return False, 0.0, '没听出字'
        if lang == 'en':
            a, b = _norm_en(t), _norm_en(heard)
            if not a: return True, 1.0, ''
            if a == b: return True, 1.0, ''
            # 去掉多余的空格比较（如 "thank you" vs "thankyou"）
            if a.replace(' ', '') == b.replace(' ', ''): return True, 0.98, ''
            sim = difflib.SequenceMatcher(None, a, b).ratio()
            aw, bw = a.split(), b.split()
            if len(aw) == 1:
                return (sim >= 0.85 and len(bw) == 1), sim, '' if sim >= 0.85 else '单词对不上'
            return (sim >= 0.88), sim, '' if sim >= 0.88 else '句子对不上'
        if lang == 'es':
            a, b = _norm_es(t), _norm_es(heard)
            if not a: return True, 1.0, ''
            if a == b: return True, 1.0, ''
            ap, bp = _norm_es(t, True), _norm_es(heard, True)
            if ap == bp: return True, 0.98, ''
            sim = max(difflib.SequenceMatcher(None, a, b).ratio(), difflib.SequenceMatcher(None, ap, bp).ratio())
            aw = a.split()
            if len(aw) == 1:
                return (sim >= 0.85 and len(b.split()) == 1), sim, '' if sim >= 0.85 else '单词对不上'
            return (sim >= 0.88), sim, '' if sim >= 0.88 else '句子对不上'
        if lang == 'ja':
            want = kana(''.join(x[1] for x in spoken(r, t)))
            if not want: return True, 1.0, ''
            if self.ja_front is None: self.ja_front = Ja()
            try: got = kana(self.ja_front.read(heard))
            except AssertionError: got = kana(heard)   # 听写听出怪词（「ドゥハッシィ」）时 misaki 数拍子会断言失败：照字面比，不让整批停下
            if got == want: return True, 1.0, ''
            # 听写偶尔把 7 / 4 / 9 写成汉字，pyopenjtalk 反推时按常读算；原文一致也算对
            sim = difflib.SequenceMatcher(None, want, got).ratio()
            if len(want) <= 2:
                return (got == want), sim, '' if got == want else '短假名对不上'
            thr = 0.88 if len(want) >= 6 else 0.85
            return (sim >= thr), sim, '' if sim >= thr else '日语读音对不上'
        if lang == 'zh':
            want_py = [self.to_normal(p) for _, b in r for p in b.split()]
            h = re.sub(r'\d+', lambda m: _ZH_DIG.get(m.group(0), m.group(0)), heard)
            h_han = ''.join(re.findall(r'[\u4e00-\u9fff]', h))
            if not h_han: return False, 0.0, '没听出中文'
            got_py = self.lazy_pinyin(h_han, style=self.Style.NORMAL)
            # 容忍「两/二」「呢/那」这类常见口语同义写法的检查前先严格比音节
            if want_py == got_py:
                # 关键容易混的字检查（四/十、那/哪、买/卖）
                for bad_a, bad_b in (('哪', '那'), ('四', '十'), ('买', '卖')):
                    if bad_a in t and bad_b in h_han and bad_a not in h_han:
                        return False, 0.7, f'听成{bad_b}了'
                return True, 1.0, ''
            ws, gs = ' '.join(want_py), ' '.join(got_py)
            sim = difflib.SequenceMatcher(None, ws, gs).ratio()
            # 按音节数比：短词（≤3 字）要求全对或只差一个韵母
            if len(want_py) <= 3:
                return (sim >= 0.90 and len(want_py) == len(got_py)), sim, '' if sim >= 0.90 else '短词对不上'
            return (sim >= 0.88), sim, '' if sim >= 0.88 else '中文音节对不上'
        return True, 1.0, ''

def clip_sig(lang, c, pieces):   # 这一段的配方指纹：字、读音、音素、声音配方、响度参数变了就会重做
    payload = [VER, lang, c['v'], c['t'], c['r'], pieces, VOICES[lang][c['v']], LOUD, PEAK, SR, KBPS]
    return hashlib.sha1(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode('utf-8')).hexdigest()[:16]

def load_json(fn, default):
    if os.path.exists(fn):
        try: return json.load(open(fn, encoding='utf-8'))
        except Exception: pass
    return default

def save_json(fn, obj):
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    tmp = fn + '.part'
    with open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, fn)

def run_demo(out_dir):   # 每个声音念一句存成 wav，打印响度和基频
    os.makedirs(out_dir, exist_ok=True)
    synth = Synth()
    checker = None if has('nocheck') else Checker()
    samples = {
        'en': ("Hi! I'm from Brazil. Five dollars, please.", None),
        'es': ('¡Hola! Soy de Brasil. Cinco monedas, por favor.', None),
        'ja': ('こんにちは！ブラジルから来ました。ペンは5コインです。',
               [['こんにちは', 'こんにちは'], ['ブラジル', 'ブラジル'], ['から', 'から'], ['来ました', 'きました'],
                ['ペン', 'ペン'], ['は', 'は'], ['5', 'ご'], ['コイン', 'コイン'], ['です', 'です']]),
        'zh': ('你好！我是巴西人。我要一杯茶，一共五块。',
               [['你好', 'nǐ hǎo'], ['我', 'wǒ'], ['是', 'shì'], ['巴西', 'bā xī'], ['人', 'rén'],
                ['我', 'wǒ'], ['要', 'yào'], ['一', 'yì'], ['杯茶', 'bēi chá'], ['一共', 'yí gòng'], ['五', 'wǔ'], ['块', 'kuài']]),
    }
    for lang in PICK:
        front = FRONT[lang]()
        t, r = samples[lang]
        pieces = front(t, r)
        print(f'=== DEMO {lang} ===', flush=True)
        wavs, vids, metas = [], [], []
        for vid in [x for x in VOICES[lang] if (x in CAST) == ('far' in ARGV)]:
            w, dcs, tms = synth.render(lang, vid, pieces, TAKES[0])
            fn = os.path.join(out_dir, f'{lang}_{vid}.wav')
            write_wav(fn, w)
            wavs.append(w); vids.append(vid); metas.append((dcs, tms, k_lufs(w), float(max(abs(w))), est_f0(w)))
        heards = checker.transcribe_batch(lang, wavs) if checker else [''] * len(wavs)
        for vid, (dcs, tms, lufs, pk, f0), h in zip(vids, metas, heards):
            ok_s = ''
            if checker:
                ok, sim, why = checker.score(lang, t, r, h, dcs)
                ok_s = f' | {"OK" if ok else "BAD"}({sim:.2f}) "{h}"'
            print(f'  {vid:6s} dur={dcs:3d}cs f0={f0:5.1f}Hz lufs={lufs:5.1f} pk={pk:.2f} units={len(tms)-1}{ok_s}', flush=True)

def main():
    if 'demo' in opt:
        run_demo(opt['demo'])
        return
    dry = has('dry'); force = has('force'); recheck = has('check'); nocheck = has('nocheck')
    only = set(x.strip() for x in opt['only'].split(',') if x.strip()) if 'only' in opt else None
    global MADE_FN, CHECK_FN
    if UNIT is not None: MADE_FN, CHECK_FN = (os.path.join(FAR, 'u%02d-%s.json' % (UNIT, x)) for x in ('made', 'check'))
    made = load_json(MADE_FN, {})
    bad_all = load_json(CHECK_FN, {})
    synth = None
    checker = None
    pool = ThreadPoolExecutor(max_workers=4)

    for lang in PICK:
        t0 = time.time()
        clips = wants(lang)
        front = FRONT[lang]()
        ldir = os.path.join(OUT, lang) if UNIT is None else os.path.join(FAR, lang, 'u%02d' % UNIT)
        idx_fn = os.path.join(ldir, 'index.json')
        tm_fn = os.path.join(ldir, 'time.json')
        idx = load_json(idx_fn, {})
        tm = load_json(tm_fn, {})
        want_ids = set()
        # 计算每段音素和指纹（相同 (t, r) 只算一次 G2P）
        g2p_cache = {}
        todo = []
        keep_check = []
        for c in clips:
            cid = f"{lang}/{c['v']}/{c['k']}"
            want_ids.add((c['v'], c['k']))
            ck = (c['t'], json.dumps(c['r'], ensure_ascii=False))
            if ck not in g2p_cache: g2p_cache[ck] = front(c['t'], c['r'])
            pieces = g2p_cache[ck]
            sig = clip_sig(lang, c, pieces)
            fn = os.path.join(ldir, c['v'], c['k'] + '.ogg')
            in_only = (only is None) or (c['k'] in only) or (f"{c['v']}/{c['k']}" in only) or (cid in only)
            have = os.path.exists(fn) and made.get(cid, [None])[0] == sig and (c['k'] in idx.get(c['v'], {})) and (c['k'] in tm.get(c['v'], {}))
            if only is not None:
                if in_only: todo.append((c, cid, pieces, sig, fn))
            elif force or not have:
                todo.append((c, cid, pieces, sig, fn))
            elif recheck:
                keep_check.append((c, cid, pieces, sig, fn))

        # 找出不再使用的旧文件
        unused = []
        if os.path.isdir(ldir):
            for v in os.listdir(ldir):
                vd = os.path.join(ldir, v)
                if not os.path.isdir(vd): continue
                for f in os.listdir(vd):
                    if f.endswith('.ogg') and (v, f[:-4]) not in want_ids:
                        unused.append((v, f[:-4], os.path.join(vd, f)))

        if dry:
            print(f'dry {lang}: total={len(clips)} todo={len(todo)} recheck={len(keep_check)} unused={len(unused)}', flush=True)
            continue

        # 清理多余文件与索引
        for v, k, fp in unused:
            try: os.remove(fp)
            except OSError: pass
            made.pop(f'{lang}/{v}/{k}', None)
            bad_all.pop(f'{lang}/{v}/{k}', None)
        if unused:
            print(f'{lang}: pruned {len(unused)} unused clips', flush=True)
        # 清理 idx / tm 中已不在名单里的条目
        for d in (idx, tm):
            for v in list(d.keys()):
                if v not in VOICES[lang]: d.pop(v, None); continue
                for k in list(d[v].keys()):
                    if (v, k) not in want_ids: d[v].pop(k, None)

        if todo or keep_check:
            if synth is None: synth = Synth()
            if not nocheck and checker is None: checker = Checker(ja_front=front if lang == 'ja' else None)
            elif checker is not None and lang == 'ja': checker.ja_front = front

        # 1) 如果开启 --check，先把已有文件听写一遍，不过的并进 todo 重做
        if keep_check and checker is not None:
            print(f'{lang}: checking {len(keep_check)} existing clips...', flush=True)
            re_bad = 0
            for i in range(0, len(keep_check), 64):
                batch = keep_check[i:i + 64]
                wavs = [read_ogg(fn) for _, _, _, _, fn in batch]
                heards = checker.transcribe_batch(lang, wavs)
                for item, h in zip(batch, heards):
                    c, cid, pieces, sig, fn = item
                    dcs = idx.get(c['v'], {}).get(c['k'], 1)
                    ok, sim, why = checker.score(lang, c['t'], c['r'], h, dcs)
                    if not ok:
                        todo.append(item); re_bad += 1
                    else:
                        bad_all.pop(cid, None)
            print(f'{lang}: existing check found {re_bad} clips to redo', flush=True)

        # 2) 合成 + 批量听写 + 失败自动换 TAKES[1..] 重试
        if todo:
            print(f'{lang}: synthesizing {len(todo)} clips (device={synth.dev}, check={not nocheck})...', flush=True)
            # 按批次（64 条一批）做：合成 → 批量听写 → 只对没过的逐个换配方试到过为止 → 后台写 ogg
            done_n, redone_n, still_bad_n = 0, 0, 0
            futs = []
            def flush_futs():
                for fut in futs: fut.result()
                futs.clear()

            for i in range(0, len(todo), 64):
                batch = todo[i:i + 64]
                b_res = []   # [(c, cid, pieces, sig, fn, wav, dcs, tms, take_i)]
                for c, cid, pieces, sig, fn in batch:
                    w, dcs, tms = synth.render(lang, c['v'], pieces, TAKES[0])
                    b_res.append([c, cid, pieces, sig, fn, w, dcs, tms, 0])

                if checker is not None:
                    heards = checker.transcribe_batch(lang, [x[5] for x in b_res])
                    need_retry = []   # 索引到 b_res + 最佳记录 (sim, take_i, wav, dcs, tms, heard, why)
                    for bi, (x, h) in enumerate(zip(b_res, heards)):
                        c, cid = x[0], x[1]
                        ok, sim, why = checker.score(lang, c['t'], c['r'], h, x[6])
                        if ok:
                            bad_all.pop(cid, None)
                        else:
                            need_retry.append([bi, sim, 0, x[5], x[6], x[7], h, why])

                    # 对这一批没过的，依次尝试 TAKES[1..]（同一次 take 批量送 whisper）
                    for ti in range(1, len(TAKES)):
                        if not need_retry: break
                        cand = []
                        for nr in need_retry:
                            x = b_res[nr[0]]
                            w, dcs, tms = synth.render(lang, x[0]['v'], x[2], TAKES[ti])
                            cand.append((nr, w, dcs, tms))
                        heards2 = checker.transcribe_batch(lang, [q[1] for q in cand])
                        next_retry = []
                        for (nr, w, dcs, tms), h in zip(cand, heards2):
                            x = b_res[nr[0]]
                            ok, sim, why = checker.score(lang, x[0]['t'], x[0]['r'], h, dcs)
                            if ok:
                                x[5], x[6], x[7], x[8] = w, dcs, tms, ti
                                bad_all.pop(x[1], None)
                                redone_n += 1
                            else:
                                if sim > nr[1]:
                                    nr[1], nr[2], nr[3], nr[4], nr[5], nr[6], nr[7] = sim, ti, w, dcs, tms, h, why
                                next_retry.append(nr)
                        need_retry = next_retry

                    # 全部配方都试过仍没过的：保留最像的一版并登记进 voice-check.json
                    for nr in need_retry:
                        bi, best_sim, best_ti, w, dcs, tms, h, why = nr
                        x = b_res[bi]
                        x[5], x[6], x[7], x[8] = w, dcs, tms, best_ti
                        still_bad_n += 1
                        bad_all[x[1]] = {'lang': lang, 'v': x[0]['v'], 'k': x[0]['k'], 't': x[0]['t'], 'kind': x[0]['kind'],
                                         'heard': h, 'sim': round(best_sim, 3), 'take': best_ti, 'dur': dcs, 'why': why}

                # 提交写盘并更新索引
                for c, cid, pieces, sig, fn, w, dcs, tms, ti in b_res:
                    futs.append(pool.submit(write_ogg, fn, w))
                    idx.setdefault(c['v'], {})[c['k']] = dcs
                    tm.setdefault(c['v'], {})[c['k']] = tms
                    made[cid] = [sig, ti]
                    done_n += 1
                flush_futs()
                # 每做 256 条存一次进度，中途停了也不白干
                if done_n % 256 < 64 or done_n == len(todo):
                    save_json(idx_fn, {v: dict(sorted(idx[v].items())) for v in sorted(idx)})
                    save_json(tm_fn, {v: dict(sorted(tm[v].items())) for v in sorted(tm)})
                    save_json(MADE_FN, made)
                    save_json(CHECK_FN, dict(sorted(bad_all.items())))
                    print(f'  {lang}: {done_n}/{len(todo)} ({time.time()-t0:.0f}s) redone_ok={redone_n} check_left={still_bad_n}', flush=True)

        # 确保目录里始终有排序好的 index.json 和 time.json
        save_json(idx_fn, {v: dict(sorted(idx[v].items())) for v in sorted(idx)})
        save_json(tm_fn, {v: dict(sorted(tm[v].items())) for v in sorted(tm)})
        save_json(MADE_FN, made)
        save_json(CHECK_FN, dict(sorted(bad_all.items())))
        n_bad_l = sum(1 for v in bad_all.values() if v.get('lang') == lang)
        print(f'done {lang}: clips={len(clips)} built={len(todo)} pruned={len(unused)} flagged={n_bad_l} ({time.time()-t0:.0f}s)', flush=True)
    pool.shutdown(wait=True)

if __name__ == '__main__':
    if '--old' not in sys.argv: sys.exit('不用了：课程的声音已经换成 Qwen3-TTS 录的，再跑会用旧声音盖掉。真要跑，加 --old')
    sys.argv.remove('--old')
    main()
