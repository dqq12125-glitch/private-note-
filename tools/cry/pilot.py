"""从交付 WAV、分段表和原画生成手机试听片。"""
import io
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from synth import ART, DEX, MS, OUT, SR, wav

SOURCE = Path('C:/Claude/echo-island/art/gemini/cut2')
HERE = Path(__file__).parent
INDEX = json.loads((OUT/'index.json').read_text())
TIMES = (240, 1640, 2620)
LABELS = ('平时', '挨打', '高兴')
INK = '#162f42'


def card(i, name, active):
    mon = DEX[name]
    tint = {'normal': '#e59b32', 'flying': '#fdaf35', 'spark': '#32af90',
            'ghost': '#8f79ce', 'dragon': '#378883', 'water': '#39addd',
            'rock': '#ab795c', 'fire': '#ef693b'}[mon['types'][0]]
    if name == 'nibbler':
        tint = '#b07b5b'
    img = Image.new('RGB', (1280,720), '#faf9f4')
    d = ImageDraw.Draw(img)
    def label(x,y,text,size,color=INK,bold=True):
        face = 'msyhbd.ttc' if bold else 'msyh.ttc'
        font = ImageFont.truetype('C:/Windows/Fonts/'+face, size)
        d.text((x,y), text, font=font, anchor='lm', fill=color)
    pale = Image.blend(img, Image.new('RGB',img.size,tint), .18).getpixel((0,0))
    d.ellipse((56,85,606,635), fill=pale)
    art = Image.open(SOURCE/(name+'.png')).convert('RGBA')
    art.thumbnail((494,494), Image.Resampling.LANCZOS)
    img.paste(art, (331-art.width//2,360-art.height//2), art)
    label(680,105,'回声岛    /    怪兽叫声',26)
    label(1064,105,f'{i+1:02}  /  {len(INDEX):02}',25)
    label(674,214,mon['zh'],78)
    for j, text in enumerate(LABELS):
        y = 353+j*109
        on = active == j
        d.rounded_rectangle((676,y-45,1170,y+45),radius=22,fill=INK if on else '#eceeea')
        label(714,y-1,'0'+str(j+1),26,'#ffffff' if on else '#526777',False)
        label(798,y-2,text,39,'white' if on else '#526777')
        if on:
            for k, h in enumerate([6,12,22,10,16,7,12]):
                x = 1054+12*k
                d.rounded_rectangle((x,y-h,x+6,y+h),radius=3,fill=tint)
    for j in range(len(INDEX)):
        x = 56+j*147
        d.rounded_rectangle((x,670,x+135,677),radius=3,fill=tint if j==i else '#dee3df')
    return img


def main():
    if '--check' in sys.argv:
        sheet = Image.new('RGB',(1280,1440))
        for i,name in enumerate(INDEX):
            img = card(i,name,i%3)
            sheet.paste(img.resize((640,360)),(640*(i%2),360*(i//2)))
        sheet.save(HERE/'check.jpg',quality=93)
        return
    mix = np.zeros(4*SR*len(INDEX))
    track = HERE/'track.wav'
    for i,(name,segments) in enumerate(INDEX.items()):
        with wave.open(str(ART/(name+'.wav'))) as src:
            x = np.frombuffer(src.readframes(src.getnframes()),'<i2')/32768
        for start,(a,b) in zip(TIMES,segments.values()):
            pos = i*4*SR + start*MS
            mix[pos:pos+(b-a)*MS] = x[a*MS:b*MS]
    wav(track,mix)
    # 字幕提前约两百毫秒切换，画面一秒 25 帧。每只正好一百帧。
    args = ['ffmpeg','-y','-v','error','-f','image2pipe','-framerate','25','-c:v','mjpeg',
            '-i','-','-i',str(track),'-c:v','libx264','-threads','3','-preset','fast',
            '-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',
            str(ART/'pilot.mp4')]
    try:
        with subprocess.Popen(args, stdin=subprocess.PIPE) as enc:
            for i,name in enumerate(INDEX):
                for j,frames in enumerate((36,25,39)):
                    data = io.BytesIO()
                    card(i,name,j).save(data, 'JPEG', quality=98, subsampling=0)
                    for _ in range(frames):
                        enc.stdin.write(data.getvalue())
        if enc.returncode:
            raise RuntimeError('视频编码失败')
    finally:
        track.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
