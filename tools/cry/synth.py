"""在仓库根目录运行 python tools/cry/synth.py，带 --listen 只做一条连续试听。"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

from levels import ROOT, SR, decode, level
from recipes import CALLS, FAMILY

TAU = 2 * np.pi
TARGET = -26.63
OUT = ROOT / 'assets/cry'
ART = ROOT / 'art/cry'
MS = SR // 1000
KINDS = ('cry', 'hurt', 'happy')
DEX = json.loads(subprocess.check_output(
    ['node', '-e', "global.window={};require('./dex.js');console.log(JSON.stringify(window.DEX.byId))"],
    cwd=ROOT))


def curve(t, points):
    u = np.minimum(t * (len(points)-1), len(points)-1.000001)
    i = u.astype(int)
    a = np.asarray(points)
    return a[i] + (a[i+1]-a[i]) * (.5-.5*np.cos(np.pi*(u-i)))


def noise(t, hz, rng):
    return curve(t/t[-1], rng.normal(size=max(3, int(hz*t[-1])+2)))


def resonator(source, centre, bandwidth):
    # 随喉腔移动的共鸣峰：搬到零频、做低通，再搬回来。
    carrier = np.exp(1j * TAU/SR * np.cumsum(centre))
    hz = np.fft.fftfreq(len(source), 1/SR)
    spectrum = np.fft.fft(source * carrier.conj())
    return 2 * (carrier * np.fft.ifft(spectrum / (1+2j*hz/bandwidth)**2)).real


def syllable(mon, family, length, notes, rng):
    base, f1, f2, air, rasp, speed, depth, edge = FAMILY[family]
    age = mon['stage']-1
    base *= .81**age
    edge = min(.96, edge + .045*age)
    types, body = mon['types'], mon['b']
    throat = .88**age * {'bird': 1.13, 'golem': .86, 'blob': .92}.get(body, 1)
    if 'fire' in types:
        air *= 1.3
    if 'spark' in types:
        speed *= 1.14
    if 'rock' in types:
        rasp *= 1.17
    t = np.arange(length*MS)/SR
    u = t/t[-1]
    attack = min(.32, (.08 if body == 'ghost' else .022)/t[-1])
    env = np.sin(np.minimum(u/attack, 1)*np.pi/2)**2 * np.minimum((1-u)/.35, 1)**1.4
    flutter = np.sin(TAU*speed*t + .6*noise(t, 7, rng))
    pitch = base * curve(u, notes) * (1 + depth*flutter*(.3+u) +
            (.012+.09*rasp)*noise(t, 94, rng) + .023*noise(t, 15, rng))
    phase = TAU/SR * np.cumsum(pitch)
    mouth = np.sin(np.pi*u**.75) + .085*noise(t, 12, rng)
    # 声门开闭脉冲，闭合越快高次谐波越多；相邻周期一深一浅，加上不规则气流。
    k = edge*.86
    pulse = np.sin(phase) / (1+k*k-2*k*np.cos(phase))
    grit = .48*np.sin(phase*.5) + noise(t, 66, rng)*.62
    pulse *= (1+rasp*grit) * (1+.07*flutter)
    breath = rng.normal(size=len(t)) * (1.75-mouth) * air
    source = pulse + breath*3
    first = resonator(source, f1*throat*(.76+.43*mouth), f1*.39)
    second = resonator(source, f2*throat*(.85+.24*mouth), f2*.29)
    y = .34*pulse + first + .6*second + .11*breath
    if body == 'bird':
        y = .75*np.sin(phase) + .28*y + .11*first
        env *= .76 + .24*np.sin(35*t + 4*u**2)
        if length > 250:
            pitch2 = phase * 1.021
            y += .16*np.sin(pitch2)*u + .05*second
    if body == 'ghost':
        y = .46*pulse + .15*first + .44*second + .18*np.sin(phase*1.012)
        env *= np.sin(np.pi*u)**.56
    if body == 'dragon':
        # 低吼里叠进另一组略不同步的声带振动，快要收声时破成气音。
        growl = np.sin(phase*.693 + 1.4*noise(t, 40, rng))
        y = .6*y + .53*growl + .34*np.sin(phase*.504) + .51*resonator(
            source * (1+.7*growl), 730+mouth*390, 470)
        env *= (.58+mouth)**1.1 * (1+.33*noise(t, 39, rng) + .14*np.sin(121*t+7*u*u))
    if family == 'nibbler':
        y = .44*pulse + .12*second + .09*first + .17*breath
        env *= np.exp(-1.35*u) * (1+.27*noise(t, 47, rng))
    if family == 'zappy':
        y = .43*pulse + .7*first + .15*second
        env *= .67+.36*flutter
    if 'water' in types:
        y = .66*pulse + .24*first + .26*second
        env *= (.85+.17*flutter)*np.exp(-1.35*u)
        y += .44*np.sin(phase*1.5)*np.exp(-u*7)
    # 小石团长大才变成巨人身形，幼体也保留这串喉颤。
    if body == 'golem' or family == 'stonebud':
        y = .26*pulse + first + .35*second + .75*resonator(source, 300+mouth*36, 130)
        env *= (.84+.37*np.sin(119*t + 2.2*noise(t, 14, rng)))**2
    if family == 'emberpup':
        env *= np.exp(-2.45*u) * (1+.23*noise(t, 56, rng))
        y += .35*resonator(source, 1400-mouth*280, 730) + .41*np.sin(phase*.51)
    # 气流经过声道，尾部先松开声带，留下短促的呼气。
    exhale = rng.normal(size=len(t))
    wind = resonator(exhale, f2*throat*(.92+.13*mouth), f2*.52)
    y = y * np.clip((1-u)*4, 0, 1) + wind * air * (.7+3*u**3)
    y = np.tanh(y*.53) * env * (1+.075*noise(t, 29, rng))
    return y / np.sqrt(np.mean(y*y))


def render(mon, family, gestures, seed):
    rng = np.random.default_rng(seed)
    size = max(start+length for start, length, *_ in gestures)
    dry = np.zeros((size+95)*MS)
    for start, length, volume, notes in gestures:
        a = (start+8)*MS
        dry[a:a+length*MS] += volume * syllable(mon, family, length, notes, rng)
    out = dry.copy()
    for ms in (8, 13, 21, 32, 43, 58, 72):
        lag = ms*MS + rng.integers(85)
        out[lag:] += dry[:-lag] * (.23 if mon['b']=='ghost' else .105) * np.exp(-ms/38)
    out[-60*MS:] *= np.linspace(1, 0, 60*MS)**2
    return out * 10**((TARGET-level(out))/20)


def wav(path, y):
    with wave.open(str(path), 'wb') as f:
        f.setparams((1, 2, SR, 0, 'NONE', ''))
        f.writeframes(np.round(y*32767).astype('<i2').tobytes())


def main(preview):
    index, mix = {}, []
    if not preview:
        OUT.mkdir(parents=True, exist_ok=True)
        ART.mkdir(parents=True, exist_ok=True)
    for name, calls in CALLS.items():
        mon = DEX[name]
        root = mon
        while root.get('from'):
            root = DEX[root['from']]
        parts, spans = [], {}
        offset = 0
        for j, gestures in enumerate(calls):
            y = render(mon, root['id'], gestures, mon['sd']*3+j)
            spans[KINDS[j]] = [offset, offset+len(y)//MS]
            offset += len(y)//MS+140
            parts.extend([y, np.zeros(140*MS)])
        joined = np.concatenate(parts[:-1])
        if preview:
            mix.extend([joined, np.zeros(330*MS)])
            continue
        index[name] = spans
        path = OUT / (name+'.ogg')
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-',
                        '-c:a','libopus','-b:a','40k','-vbr','constrained',str(path)],
                       input=joined.astype('<f4').tobytes(), check=True)
        actual = decode(path)
        levels = [level(actual[a*MS:b*MS]) for a,b in spans.values()]
        print(name, path.stat().st_size, np.round(levels, 2), round(20*np.log10(max(abs(actual))), 2))
        assert path.stat().st_size <= 14000 and max(abs(actual)) <= 10**(-3/20)
        assert all(abs(db-TARGET) < 1 for db in levels)
        wav(ART / (name+'.wav'), actual)
    if preview:
        wav(Path(__file__).with_name('listen.wav'), np.concatenate(mix))
    else:
        (OUT/'index.json').write_text(json.dumps(index, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    main('--listen' in sys.argv)
