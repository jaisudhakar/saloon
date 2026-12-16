# Builds the 1080x1920 reel frames from desk/ and mob/ recordings -> out/NNNN.jpg
import math, os, sys
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 1080, 1920, 30
N = 720
D = os.path.dirname(os.path.abspath(__file__))
ANTON = f'{D}/fonts/Anton.ttf'
MAN = f'{D}/fonts/Manrope.ttf'
GOLD = (214, 170, 82)
INK = (20, 18, 16)
GREY = (112, 106, 97)
LIGHT = (140, 134, 124)


def man(size, wght=600):
    f = ImageFont.truetype(MAN, size)
    try:
        f.set_variation_by_axes([wght])
    except Exception:
        pass
    return f


def anton(size):
    return ImageFont.truetype(ANTON, size)


def clamp(x, a=0., b=1.):
    return max(a, min(b, x))


def eo(t):  # ease out cubic
    t = clamp(t)
    return 1 - (1 - t) ** 3


def prog(t, a, b):
    return eo((t - a) / (b - a))


def rounded_mask(w, h, r, ss=4):
    m = Image.new('L', (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w * ss - 1, h * ss - 1], r * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def shadow(w, h, r, blur, alpha, pad):
    s = Image.new('RGBA', (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    m = Image.new('L', s.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([pad, pad, pad + w, pad + h], r, fill=int(255 * alpha))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    s.putalpha(m)
    return s


def fade(img, a):
    if a >= 1:
        return img
    img = img.copy()
    al = img.getchannel('A').point(lambda v: int(v * a))
    img.putalpha(al)
    return img


def text_sprite(draw_fn, size):
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(im))
    return im


def tw(font, s, spacing=0):
    return font.getlength(s) + spacing * max(len(s) - 1, 0)


def spaced(d, xy, s, font, fill, spacing=0):
    x, y = xy
    for ch in s:
        d.text((x, y), ch, font=font, fill=fill)
        x += font.getlength(ch) + spacing


# ---------- static pieces ----------
def build_static():
    S = {}
    bg = Image.new('RGB', (W, H))
    top, bot = (244, 242, 238), (226, 222, 215)
    px = bg.load()
    for y in range(H):
        k = y / H
        c = tuple(int(top[i] + (bot[i] - top[i]) * k) for i in range(3))
        for x in range(W):
            px[x, y] = c
    glow = Image.new('L', (W, H), 0)
    ImageDraw.Draw(glow).ellipse([-200, 300, W + 200, 1500], fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    bg = Image.composite(Image.new('RGB', (W, H), (255, 255, 255)), bg, glow)
    # faint fine grid
    g = ImageDraw.Draw(bg, 'RGBA')
    for x in range(0, W, 60):
        g.line([(x, 0), (x, H)], fill=(0, 0, 0, 7))
    for y in range(0, H, 60):
        g.line([(0, y), (W, y)], fill=(0, 0, 0, 7))
    S['bg'] = bg

    # chips
    chips = ['Kling AI video', 'Scroll film', 'UI / UX', 'Responsive']
    f = man(25, 650)
    sprites = []
    for c in chips:
        w = int(tw(f, c)) + 44
        im = Image.new('RGBA', (w, 54), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle([0, 0, w - 1, 53], 27, fill=(255, 255, 255, 235), outline=(212, 207, 198), width=2)
        d.text((22, 12), c, font=f, fill=INK)
        sprites.append(im)
    total = sum(s.width for s in sprites) + 14 * (len(sprites) - 1)
    x = (W - total) // 2
    S['chips'] = []
    for s in sprites:
        S['chips'].append((s, x, 62))
        x += s.width + 14

    # pill
    f1, f2 = man(34, 800), man(19, 700)
    t1, t2 = 'DESKTOP + MOBILE', 'BUILD'
    w = int(46 + 40 + tw(f1, t1, 2) + 18 + tw(f2, t2, 2) + 40)
    pill = Image.new('RGBA', (w + 80, 84 + 80), (0, 0, 0, 0))
    sh = shadow(w, 84, 42, 18, .22, 40)
    pill.alpha_composite(sh, (0, 10))
    d = ImageDraw.Draw(pill)
    d.rounded_rectangle([40, 40, 40 + w, 40 + 84], 42, fill=(255, 255, 255), outline=(230, 226, 219), width=2)
    spaced(d, (40 + 46 + 40, 40 + 20), t1, f1, INK, 2)
    spaced(d, (40 + 46 + 40 + tw(f1, t1, 2) + 18, 40 + 33), t2, f2, LIGHT, 2)
    S['pill'] = (pill, (W - pill.width) // 2, 140 - 40)
    S['dot'] = (40 + 46 + 4, 40 + 42)  # centre of the recording dot inside the pill sprite

    # desktop
    dw, dh = 1000, 563
    S['dbox'] = (40, 262, dw, dh)
    S['dmask'] = rounded_mask(dw, dh, 26)
    S['dshadow'] = shadow(dw, dh, 26, 30, .38, 70)
    # phone
    pw, ph, bz = 340, 736, 13
    S['pbox'] = (W // 2 - (pw + 2 * bz) // 2, 772, pw, ph, bz)
    body = Image.new('RGBA', (pw + 2 * bz, ph + 2 * bz), (0, 0, 0, 0))
    bm = rounded_mask(pw + 2 * bz, ph + 2 * bz, 58)
    bodyc = Image.new('RGBA', body.size, (16, 15, 14, 255))
    # metallic rim
    ImageDraw.Draw(bodyc).rounded_rectangle([1, 1, body.width - 2, body.height - 2], 57, outline=(70, 66, 60), width=3)
    body = Image.composite(bodyc, body, bm)
    S['pbody'] = body
    S['pmask'] = rounded_mask(pw, ph, 46)
    S['pshadow'] = shadow(pw + 2 * bz, ph + 2 * bz, 58, 34, .45, 80)
    # dynamic island
    isl = Image.new('RGBA', (104, 30), (0, 0, 0, 0))
    ImageDraw.Draw(isl).rounded_rectangle([0, 0, 103, 29], 15, fill=(5, 5, 5, 255))
    S['island'] = isl

    # side labels
    def label(lines, align):
        small, big, sub = lines
        fs, fb, fu = man(27, 650), anton(96), man(24, 500)
        w = int(max(tw(fs, small), tw(fb, big), tw(fu, sub))) + 4
        im = Image.new('RGBA', (w, 200), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        def x_for(s, f):
            return 0 if align == 'l' else w - tw(f, s)
        d.text((x_for(small, fs), 0), small, font=fs, fill=GREY)
        d.text((x_for(big, fb), 30), big, font=fb, fill=INK)
        d.text((x_for(sub, fu), 148), sub, font=fu, fill=LIGHT)
        bx = 0 if align == 'l' else w - 60
        d.rectangle([bx, 188, bx + 60, 193], fill=GOLD)
        return im
    S['labels'] = [
        (label(('Pixel-perfect', 'UI', 'every screen size'), 'l'), 'l', 930),
        (label(('Scroll-driven', '3D', 'door to chair'), 'r'), 'r', 930),
        (label(('Kling AI', 'FILM', 'real motion'), 'l'), 'l', 1250),
        (label(('One-tap', 'BOOK', 'pick a time'), 'r'), 'r', 1250),
    ]

    # bottom headline
    fh, fs = anton(70), man(28, 600)
    h1 = 'A BARBERSHOP YOU CAN WALK INTO'
    b = Image.new('RGBA', (W, 150), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    spaced(d, ((W - tw(fh, h1, 1)) / 2, 0), h1, fh, INK, 1)
    s2 = 'Scroll to step inside  ·  works on every screen'
    d.text(((W - tw(fs, s2)) / 2, 98), s2, font=fs, fill=GREY)
    S['head'] = (b, 0, 1585)

    # footer
    ff = man(22, 650)
    left = '© 2026 Crown Cuts'
    lw = int(tw(ff, left)) + 40
    fl = Image.new('RGBA', (lw, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(fl)
    d.rounded_rectangle([0, 0, lw - 1, 47], 24, outline=(205, 200, 191), width=2, fill=(255, 255, 255, 160))
    d.text((20, 11), left, font=ff, fill=GREY)
    right = 'Book your chair  →'
    rw = int(tw(ff, right)) + 44
    fr = Image.new('RGBA', (rw, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(fr)
    d.rounded_rectangle([0, 0, rw - 1, 47], 24, fill=GOLD)
    d.text((22, 11), right, font=ff, fill=INK)
    S['foot'] = [(fl, 56, 1806), (fr, W - 56 - rw, 1806)]

    # end card pieces
    fa = anton(170)
    t1, t2 = 'CROWN ', 'CUTS'
    ww = int(tw(fa, t1) + tw(fa, t2))
    e1 = Image.new('RGBA', (ww + 10, 230), (0, 0, 0, 0))
    d = ImageDraw.Draw(e1)
    d.text((0, 0), t1, font=fa, fill=(246, 241, 232))
    d.text((tw(fa, t1), 0), t2, font=fa, fill=GOLD)
    S['e1'] = e1
    fk = man(26, 700)
    k = "MEN'S BARBER STUDIO"
    e0 = Image.new('RGBA', (int(tw(fk, k, 7)) + 4, 40), (0, 0, 0, 0))
    spaced(ImageDraw.Draw(e0), (0, 0), k, fk, GOLD, 7)
    S['e0'] = e0
    fe = man(32, 550)
    lines = ['A scroll-driven 3D website', 'for desktop and mobile']
    e2 = Image.new('RGBA', (W, 100), (0, 0, 0, 0))
    d = ImageDraw.Draw(e2)
    for i, l in enumerate(lines):
        d.text(((W - tw(fe, l)) / 2, i * 48), l, font=fe, fill=(200, 192, 180))
    S['e2'] = e2
    fb = man(34, 800)
    bt = 'Book your chair  →'
    bw = int(tw(fb, bt)) + 80
    e3 = Image.new('RGBA', (bw, 86), (0, 0, 0, 0))
    ImageDraw.Draw(e3).rounded_rectangle([0, 0, bw - 1, 85], 43, fill=GOLD)
    ImageDraw.Draw(e3).text((40, 22), bt, font=fb, fill=INK)
    S['e3'] = e3
    return S


S = None


def init():
    global S
    S = build_static()


def frame(f):
    t = f / FPS
    im = S['bg'].convert('RGBA')

    # chips
    for i, (s, x, y) in enumerate(S['chips']):
        k = prog(t, .05 + .08 * i, .5 + .08 * i)
        if k > 0:
            im.alpha_composite(fade(s, k), (x, int(y - 24 * (1 - k))))
    # pill
    k = prog(t, .2, .65)
    if k > 0:
        p, x, y = S['pill']
        pp = fade(p, k)
        sc = .9 + .1 * k
        if sc < 1:
            pp = pp.resize((int(p.width * sc), int(p.height * sc)), Image.LANCZOS)
            x, y = x + (p.width - pp.width) // 2, y + (p.height - pp.height) // 2
        im.alpha_composite(pp, (x, y))
        # blinking recording dot
        dx, dy = S['dot']
        blink = .55 + .45 * (0.5 + 0.5 * math.cos(t * 2 * math.pi / 1.4))
        r = 11 * sc
        cx, cy = x + dx * sc, y + dy * sc
        ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
        ImageDraw.Draw(ov).ellipse([cx - r - 7, cy - r - 7, cx + r + 7, cy + r + 7], fill=(214, 64, 52, int(50 * k * blink)))
        ImageDraw.Draw(ov).ellipse([cx - r, cy - r, cx + r, cy + r], fill=(214, 64, 52, int(255 * k)))
        im.alpha_composite(ov)

    # side labels (behind the phone)
    for i, (s, side, y) in enumerate(S['labels']):
        k = prog(t, .95 + .15 * (i // 2), 1.5 + .15 * (i // 2))
        if k > 0:
            x = 56 if side == 'l' else W - 56 - s.width
            off = int((-36 if side == 'l' else 36) * (1 - k))
            im.alpha_composite(fade(s, k), (x + off, y))

    # desktop
    k = prog(t, .12, .85)
    if k > 0:
        x, y, w, h = S['dbox']
        y += int(90 * (1 - k))
        im.alpha_composite(fade(S['dshadow'], k), (x - 70, y - 70 + 22))
        shot = Image.open(f'{D}/desk/{f:04d}.jpg').convert('RGB').resize((w, h), Image.LANCZOS)
        m = S['dmask'] if k >= 1 else S['dmask'].point(lambda v: int(v * k))
        im.paste(shot, (x, y), m)

    # phone
    k = prog(t, .42, 1.2)
    if k > 0:
        x, y, w, h, bz = S['pbox']
        y += int(340 * (1 - k))
        im.alpha_composite(fade(S['pshadow'], k), (x - 80, y - 80 + 26))
        im.alpha_composite(fade(S['pbody'], k), (x, y))
        shot = Image.open(f'{D}/mob/{f:04d}.jpg').convert('RGB').resize((w, h), Image.LANCZOS)
        m = S['pmask'] if k >= 1 else S['pmask'].point(lambda v: int(v * k))
        im.paste(shot, (x + bz, y + bz), m)

    # headline + footer
    k = prog(t, 1.2, 1.8)
    if k > 0:
        b, x, y = S['head']
        im.alpha_composite(fade(b, k), (x, int(y + 26 * (1 - k))))
        for s, x, y in S['foot']:
            im.alpha_composite(fade(s, k), (x, y))

    # end card
    k = prog(t, 21.5, 22.1)
    if k > 0:
        ov = Image.new('RGBA', im.size, (13, 12, 11, int(250 * k)))
        im.alpha_composite(ov)
        cy = 780
        for j, (key, y) in enumerate([('e0', cy - 70), ('e1', cy), ('e2', cy + 272), ('e3', cy + 430)]):
            kk = prog(t, 21.7 + .14 * j, 22.4 + .14 * j)
            if kk <= 0:
                continue
            s = S[key]
            x = (W - s.width) // 2
            im.alpha_composite(fade(s, kk), (x, int(y + 40 * (1 - kk))))
        # thin gold rule
        kk = prog(t, 22.2, 22.9)
        if kk > 0:
            d = ImageDraw.Draw(im)
            half = int(170 * kk)
            d.rectangle([W // 2 - half, cy + 244, W // 2 + half, cy + 247], fill=GOLD)

    im.convert('RGB').save(f'{D}/out/{f:04d}.jpg', quality=93)
    return f


if __name__ == '__main__':
    os.makedirs(f'{D}/out', exist_ok=True)
    frames = range(N) if len(sys.argv) < 2 else [int(a) for a in sys.argv[1:]]
    with Pool(os.cpu_count(), initializer=init) as pool:
        for f in pool.imap_unordered(frame, frames, chunksize=8):
            pass
    print('ok', len(list(frames)))
