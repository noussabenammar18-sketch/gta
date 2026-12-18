#!/usr/bin/env python3
"""يولّد أيقونات تطبيق GTA (PWA + أندرويد) وشاشات البداية.

يتطلب Pillow:  pip install pillow
يُنفَّذ من جذر المشروع:  python3 tools/make_icons.py
"""
import glob
import os
import re

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WWW_ICONS = os.path.join(ROOT, 'www', 'icons')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')

os.makedirs(WWW_ICONS, exist_ok=True)


def load_font(size):
    candidates = [
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
        '/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf',
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    for p in glob.glob('/usr/share/fonts/**/*Bold*.ttf', recursive=True):
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            pass
    try:
        return ImageFont.load_default(size)
    except Exception:
        return ImageFont.load_default()


def make_master():
    """أيقونة 512x512: شعار GTA نيون فوق مدينة عند الغروب."""
    S = 512
    img = Image.new('RGB', (S, S), '#0b1020')
    px = img.load()
    stops = [(0.0, (11, 16, 32)), (0.34, (49, 20, 96)), (0.55, (124, 58, 237)), (0.64, (244, 114, 182)), (0.66, (20, 12, 36)), (1.0, (8, 7, 18))]
    for y in range(S):
        t = y / S
        c = stops[-1][1]
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]
            t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                k = (t - t0) / max(1e-6, t1 - t0)
                c = tuple(int(c0[j] + (c1[j] - c0[j]) * k) for j in range(3))
                break
        for x in range(S):
            px[x, y] = c
    img = img.convert('RGBA')

    # الشمس
    sun = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sun)
    sd.ellipse((292, 168, 470, 346), fill=(253, 224, 71, 255))
    glow = sun.filter(ImageFilter.GaussianBlur(26))
    glow.putalpha(glow.getchannel('A').point(lambda a: int(a * 0.75)))
    img = Image.alpha_composite(img, glow)
    mask = sun.split()[3].point(lambda a: 255 if a > 128 else 0)
    sun.putalpha(mask)
    img = Image.alpha_composite(img, sun)

    # أفق المدينة (مبانٍ داكنة بنوافذ مضيئة)
    d = ImageDraw.Draw(img)
    state = 12345

    def r():
        nonlocal state
        state = (state * 1103515245 + 12345) & 0x7FFFFFFF
        return (state >> 8) / 8388608.0

    x = 0
    while x < S:
        w = 26 + int(r() * 40)
        h = 40 + int(r() * 95)
        top = 330 - h
        d.rectangle((x, top, x + w, 360), fill=(22, 15, 44, 255))
        d.rectangle((x, top, x + w, top + 4), fill=(45, 32, 82, 255))
        for wy in range(top + 10, 350, 16):
            for wx in range(x + 6, x + w - 6, 12):
                if r() < 0.42:
                    d.rectangle((wx, wy, wx + 5, wy + 7), fill=(253, 224, 71, 220))
        x += w + 4

    # الأرض والشريط السفلي
    d.rectangle((0, 352, S, S), fill=(8, 7, 18, 255))
    d.rectangle((0, 352, S, 356), fill=(163, 230, 53, 180))

    # نص GTA مائل
    font = load_font(196)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    text = 'GTA'
    ld.text((S // 2, 156), text, font=font, anchor='mm', fill=(163, 230, 53, 255), stroke_width=8, stroke_fill=(5, 46, 22, 255))
    sheared = layer.transform((S, S), Image.AFFINE, (1, -0.2, 0.2 * 156, 0, 1, 0), resample=Image.BICUBIC)

    # ظل وردي + توهج أخضر
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shadow.paste(sheared, (9, 9), sheared)
    shadow = shadow.filter(ImageFilter.GaussianBlur(5))
    pink = Image.new('RGBA', (S, S), (219, 39, 119, 255))
    pink.putalpha(shadow.getchannel('A'))

    glow2 = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    green = Image.new('RGBA', (S, S), (163, 230, 53, 255))
    glow2.paste(sheared, (0, 0), sheared)
    green.putalpha(glow2.getchannel('A'))
    green = green.filter(ImageFilter.GaussianBlur(14))
    green.putalpha(green.getchannel('A').point(lambda a: int(a * 0.55)))

    img = Image.alpha_composite(img, green)
    img = Image.alpha_composite(img, pink)
    img = Image.alpha_composite(img, sheared)
    return img.convert('RGB')


master = make_master()


def resized(im, size):
    return im.resize((size, size), Image.LANCZOS)


def rounded_mask(size, radius):
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


# ===== أيقونات PWA =====
def save_pwa(name, size):
    resized(master, size).save(os.path.join(WWW_ICONS, name), optimize=True)
    print('www/icons/' + name, size)


save_pwa('icon-512.png', 512)
save_pwa('icon-192.png', 192)
save_pwa('icon-maskable-512.png', 512)
save_pwa('apple-touch-icon.png', 180)
save_pwa('favicon-32.png', 32)


# ===== أندرويد: الأيقونات وشاشات البداية =====
def patch_android():
    if not os.path.isdir(RES):
        print('android: المجلد غير موجود — تم تخطي أيقونات أندرويد')
        return
    dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    for d, k in dens.items():
        folder = os.path.join(RES, 'mipmap-' + d)
        if not os.path.isdir(folder):
            continue
        resized(master, int(48 * k)).save(os.path.join(folder, 'ic_launcher.png'))
        rnd = resized(master, int(48 * k))
        mask = Image.new('L', rnd.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, rnd.size[0] - 1, rnd.size[1] - 1), fill=255)
        rnd.putalpha(mask)
        rnd.save(os.path.join(folder, 'ic_launcher_round.png'))
        resized(master, int(108 * k)).save(os.path.join(folder, 'ic_launcher_foreground.png'))
    print('android: mipmap icons ok')

    bg_xml = os.path.join(RES, 'values', 'ic_launcher_background.xml')
    if os.path.exists(bg_xml):
        with open(bg_xml, 'r', encoding='utf-8') as f:
            s = f.read()
        s = re.sub(r'(<color name="ic_launcher_background">)[^<]*(</color>)', r'\g<1>#1E1B4B\g<2>', s)
        with open(bg_xml, 'w', encoding='utf-8') as f:
            f.write(s)

    def make_splash(w, h):
        img = Image.new('RGB', (w, h), '#0b1020')
        px = img.load()
        for y in range(h):
            for x in range(w):
                t = (x / max(1, w) + y / max(1, h)) / 2
                px[x, y] = (int(30 + (11 - 30) * t), int(24 + (16 - 24) * t), int(64 + (32 - 64) * t))
        glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse((w * 0.55, -h * 0.35, w * 1.4, h * 0.55), fill=(163, 230, 53, 70))
        glow = glow.filter(ImageFilter.GaussianBlur(max(20, min(w, h) // 8)))
        img = Image.alpha_composite(img.convert('RGBA'), glow)
        side = int(min(w, h) * 0.34)
        icon = resized(master, side)
        icon.putalpha(rounded_mask(side, int(side * 0.22)))
        img.alpha_composite(icon, ((w - side) // 2, (h - side) // 2))
        d = ImageDraw.Draw(img)
        bar_w = int(side * 0.9)
        bar_y = (h + side) // 2 + int(side * 0.12)
        d.rounded_rectangle(((w - bar_w) // 2, bar_y, (w + bar_w) // 2, bar_y + max(6, side // 16)), radius=max(3, side // 32), fill=(163, 230, 53, 200))
        return img.convert('RGB')

    count = 0
    for path in glob.glob(os.path.join(RES, 'drawable*', 'splash.png')):
        with Image.open(path) as im:
            w, h = im.size
        make_splash(w, h).save(path)
        count += 1
    print('android: splash screens ok (%d)' % count)


patch_android()
print('done')
