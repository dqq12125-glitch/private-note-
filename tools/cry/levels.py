"""与 tools/battle/sfx-page.js 同口径的单声道 K 加权，200 毫秒滑窗。"""
import json
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SR = 48000


def decode(path):
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1',
                                    '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(data, '<f4')


def level(x):
    # 补零后在频域应用高架和高通两节双二阶滤波器。
    n = 1 << (len(x) + SR // 4).bit_length()
    z = np.exp(-2j * np.pi * np.arange(n // 2 + 1) / n)
    w = 2 * np.pi * 1682 / SR
    a, c = 10 ** .1, np.cos(w)
    r = np.sqrt(a) * np.sin(w) / .707
    u, v = a + 1, a - 1
    shelf = a * (u+v*c+r - 2*(v+u*c)*z + (u+v*c-r)*z*z) / (
        u-v*c+r + 2*(v-u*c)*z + (u-v*c-r)*z*z)
    w = 2 * np.pi * 38 / SR
    c, r = np.cos(w), np.sin(w)
    hp = (1+c)/2 * (1-z)**2 / (1+r - 2*c*z + (1-r)*z*z)
    y = np.fft.irfft(np.fft.rfft(x, n) * shelf * hp)[:len(x)]
    power = np.r_[0, np.cumsum(y*y)]
    width = SR // 5
    return 10 * np.log10(np.max(power[width:] - power[:-width]) / width) - .691


if __name__ == '__main__':
    directory = ROOT / 'assets/voice'
    voices = json.loads((directory / 'index.json').read_text())
    all_db = []
    for sex in ('f', 'm'):
        keys = voices[sex]
        db = [level(decode(directory / sex / (keys[i]+'.ogg')))
              for i in np.linspace(0, len(keys)-1, 24, dtype=int)]
        print(sex, np.percentile(db, [25, 50, 75]))
        all_db.extend(db)
    print('英语中位数', np.median(all_db))
