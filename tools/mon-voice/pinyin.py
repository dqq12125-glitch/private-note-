# 给怪兽台词里的中文配拼音：一个汉字一个音节，用空格隔开（build.js 调它，写进学中文那张表的 py）。
# 游戏里课程教过的词先用课程写的读音，这里只补课程没教过的字（mon-talk.js 的 zhLine），不然一句话里有的字有拼音、有的没有。
#   <本机 Kokoro 的 Python（有 jieba 和 pypinyin）> tools/mon-voice/pinyin.py < 句子数组.json > 拼音数组.json
#   … pinyin.py --check    拿课程里人写的读音对一遍；--words < 句子数组.json  列出课程没有的词和给它们的读音，人看一遍用
# 写法照课程：词典上的声调，「不」「一」写变调（bú huì、yí gè、yì zhī）；「这儿」「哪儿」这种儿化写成 zhè r（儿 = r）；轻声照课程（朋友 péng you）。
import io, json, os, re, sys
import logging; logging.disable(logging.CRITICAL)
import jieba
from pypinyin import pinyin, Style, load_phrases_dict
jieba.setLogLevel(60)
HAN = re.compile(r'[\u3400-\u9fff]')
ER = ('儿子', '女儿', '儿童', '婴儿', '幼儿', '孤儿', '儿歌', '儿女')   # 这些词里的「儿」是 ér
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SYL = re.compile(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜńňǹḿ]+")
# 一句的读音拆成一个字一个：课程把儿化写在一起（zhèr）→ zhè、r。拆不齐给 None
def split(r, n):
    w = SYL.findall(r.lower())
    if len(w) != n: w = [y for k in w for y in ([k[:-1], 'r'] if k.endswith('r') and k not in ('r', 'er', 'ér', 'ěr', 'èr') else [k])]
    return w if len(w) == n else None
# 课程里人写的读音：{ 词或句: 一个字一个音 }
def course(f=os.path.join(ROOT, 'assets', 'course', 'zh.js')):
    s = io.open(f, encoding='utf-8').read(); out = {}
    def walk(x):
        for v in (x.values() if isinstance(x, dict) else x if isinstance(x, list) else ()): walk(v)
        if isinstance(x, list) and x and isinstance(x[0], str) and isinstance(x[-1], dict) and isinstance(x[-1].get('r'), str):
            r = split(x[-1]['r'], len(HAN.findall(x[0])))
            if r and HAN.search(x[0]) and not re.search('[A-Za-z]', x[0]): out[x[0]] = r
    walk(json.loads(s[s.index('{\n"fmt"'):].rstrip().rstrip(';'))); return out
# 轻声和多音字：先照课程的词，课程没有的照 pinyin-fix.json（一个个看过的）
COURSE = course(); FIX = {w: r for w, r in COURSE.items() if len(w) > 1 and len(w) == len(HAN.findall(w)) <= 4}
FIX.update({w: r.split() for w, r in json.load(io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pinyin-fix.json'), encoding='utf-8')).items()})
load_phrases_dict({w: [[s] for s in r] for w, r in FIX.items() if len(w) > 1})
for w in list(FIX) + list(ER): jieba.add_word(w, 10 ** 7)

T4, NUM = set('àèìòùǜǹ'), '二三四五六七八九十百千'
def tone4(p): return any(c in T4 for c in p)
# 看前后一个字就能定的：多音字、变调、方位词的轻声。a / b = 紧挨着的前一个、后一个汉字（隔着标点就是空）
def rule(c, a, b, p, pb, w, pre, rest):
    one = pre[-2:-1] == '一'   # 「一闪一闪」「一动不动」不是「跑一跑」「好不好」
    if c == '一':
        if a in tuple('第十期') or a and a in NUM or not b or b in '二三四五六七八九楼' or a == '经' and b == '点': return 'yī'
        if a == b and not one: return 'yi'
        return 'yí' if tone4(pb) or b == '个' else 'yì'
    if c == '不':
        if a and b and (a == b and not one or a + b == '对起' or a in '看听停摔吹吼找抓推'): return 'bu'
        return 'bú' if b and tone4(pb) else 'bù'
    if c == '得': return 'de' if a and a not in '难获取赢' else 'dé'
    if c == '只': return 'zhī' if a and a in '一两几这那哪每半' + NUM and (not b or b not in '是会有能用要想') else 'zhǐ'
    if c == '倒': return 'dào' if b and b in '着转退数车立影水茶' else 'dǎo'
    if c == '弹': return 'dàn' if w in ('子弹', '炸弹', '弹珠') else 'tán'
    if c == '教': return p if w in ('教室', '教练', '教师', '教学', '教授', '教堂') or p == 'jiao' else 'jiāo'
    if c == '数': return p if w in ('数学', '数字', '无数', '数量', '多数', '少数', '数码') or p == 'shu' else 'shǔ'
    if c == '种': return 'zhòng' if b and b in '颗花树菜下了草瓜田地点在' else 'zhǒng'
    if c == '落': return 'luò'
    if c == '晃': return 'huàng'
    if c == '系' and b and b in '好上着紧': return 'jì'
    if c == '转': return p if p == 'zhuan' else 'zhuǎn' if a and a in '左右倒' or b and b in '弯身头过向学眼' else 'zhuàn'
    if c == '长':
        if a and a in '太很真好多最更不够挺么' or b and b in '椅长颈城度短着袖裤裙' or rest[:2] in ('一米',) or not b and a not in tuple('会船机校队生成'): return 'cháng'
        return 'zhǎng'
    if c == '场': return 'cháng' if a and a in '一这那' and re.match('[粉大小好金]?.{0,3}[雨雪]', rest) else 'chǎng'
    if c == '还': return 'huán' if b and b in '你给' else 'hái'
    if c == '发': return 'fa' if a == '头' else 'fà' if b == '型' else 'fā'
    if c == '上' and a and (w == '上' or not w.startswith('上')) and a not in '爬披带合戴闭往要不家快请就从在起关穿赶跟' and (not b or b not in '来去面空'): return 'shang'
    if c == '里' and a and a not in '这那哪公' and b != '面': return 'li'
    if c in '哇啊' and not a: return {'哇': 'wā', '啊': 'ā'}[c]
    if c == '哦': return 'o' if a else 'ò'
    return p

def read(text):
    out = []   # [字, 音, 所在的词, 在原句的位置]
    k = 0
    for w in jieba.cut(text, HMM=False):
        cs = [(c, k + i) for i, c in enumerate(w) if HAN.match(c)]; k += len(w)
        if not cs: continue
        ps = [p[0] for p in pinyin(w, style=Style.TONE, heteronym=False, neutral_tone_with_five=False, errors='ignore')]
        if len(ps) != len(cs): ps = [pinyin(c, style=Style.TONE)[0][0] for c, _ in cs]
        out += [[c, p, w, at] for (c, at), p in zip(cs, ps)]
    r = []
    for i, (c, p, w, at) in enumerate(out):
        a = out[i - 1] if i and out[i - 1][3] == at - 1 else None; b = out[i + 1] if i + 1 < len(out) and out[i + 1][3] == at + 1 else None
        if c == '儿' and i and w not in ER: r.append('r'); continue
        r.append(rule(c, a and a[0] or '', b and b[0] or '', p, b and b[1] or '', w, text[:at], text[at + 1:]))
    return r

if __name__ == '__main__':
    if '--check' in sys.argv:
        n = bad = 0; diff = []
        for zh, want in COURSE.items():
            for i, (a, b) in enumerate(zip(want, read(zh))):
                n += 1
                if a != b: bad += 1; diff.append(zh + ' ' + HAN.findall(zh)[i] + ' 课程 ' + a + ' / 这里 ' + b)
        print('课程里的词和句子', len(COURSE), '个，', n, '个字；不一样', bad, '个'); print('\n'.join(diff))
    elif '--words' in sys.argv:   # 列出台词里课程没有的词和给它们的读音（人看一遍用）
        seen = {}
        for t in json.load(io.TextIOWrapper(sys.stdin.buffer, encoding='utf-8')):
            i, r = 0, read(t)
            for w in jieba.cut(t, HMM=False):
                n = len(HAN.findall(w))
                if n and w not in COURSE and (n > 1 or w in '的地得着了长还好少都种行乐觉重只中为发数当教空转干分间相处背假倒调切散几便藏'): seen.setdefault((w, ' '.join(r[i:i + n])), t)
                i += n
        print('；'.join(w + ' ' + r + ('〔' + t + '〕' if len(w) == 1 else '') for (w, r), t in sorted(seen.items())))
    else:
        json.dump([' '.join(read(t)) for t in json.load(io.TextIOWrapper(sys.stdin.buffer, encoding='utf-8'))], io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8'), ensure_ascii=False)
