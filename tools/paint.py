#!/usr/bin/env python3
"""Paint every picture in src/pics.js: card-<id>.webp and work-<id>.webp in the top folder, 480x320.

  paint.py                  only the ones whose description or the painter changed
  paint.py --all            everything
  paint.py n2 work-4        just these
  paint.py --same           paints nothing: the painter changed, but it was checked that the pictures come out the same
  paint.py --look           paints nothing: contact sheets of 40 into shots/art-1.png, art-2.png ...
  paint.py --words TOOL HAT try every word of the painter once, on a sheet: shots/art-words-tool.png. THING TOOL BEAST PLACE HAT HOLD LIGHT STAND.
                            Then paints whatever changed
  paint.py --icon           the app's picture, src/icon.png, 1024 x 1024; and shots/art-icon.png, as small as a phone shows it
  paint.py --slice n2 ...   a sheet of these alone, at the two sizes the game shows them: shots/art-slice.png

Each picture carries a mark of the painter and its description inside the file, so there is no list to keep: a card that
only changed its id gets its old picture back unpainted. Pictures of cards that are gone are named, never deleted.
Runs up to four headless Chromes side by side; a picture takes about three seconds. Many at once: go through
../games-ios/tools/slot.py. Python: ../games-ios/.venv/bin/python"""
import base64, concurrent.futures as cf, glob, hashlib, io, json, os, re, shutil, sys, time
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); J = lambda *p: os.path.join(R, *p); PAGE = 'file://' + J('tests/paint.html')
MOST, BEST = 16800, 75   # bytes a picture may have, and the quality beyond which it gains nothing
name = lambda i: J((i if i.startswith('work-') else 'card-' + i) + '.webp')

def mark_in(f):
    try: return (Image.open(f).info.get('xmp') or b'').decode()
    except Exception: return ''

def save(png, f, mark):
    im = Image.open(io.BytesIO(png)).convert('RGB'); assert im.size == (480, 320), im.size
    lo, hi, best = 30, BEST, None
    while lo <= hi:   # the best quality that fits
        q = (lo + hi) // 2; b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, xmp=mark.encode())
        if b.tell() <= MOST: best, lo = (q, b.getvalue()), q + 1
        else: hi = q - 1
    assert best, 'too big even at the lowest quality: ' + f
    open(f, 'wb').write(best[1]); return best[0], len(best[1])

def work(job):
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.goto(PAGE)
        for i, m in job:
            t = time.time()
            try: png = pg.evaluate('id => ART.png(ART.scene(PICS[id].pic).out)', i); q, n = save(base64.b64decode(png), name(i), m); out[i] = (q, n, time.time() - t)
            except Exception as e: out[i] = str(e)[:300]
        b.close()
    return out

def marks(pics):
    '''A mark of each picture: its description, the painter itself, and only those things, tools, beasts and places it can use.
    So a mended barrel repaints the pictures with a barrel in them and leaves the rest alone.'''
    core, words, table = [], {}, None
    for line in re.sub(r'function icon\(.*?(?=let LAST=)', '', open(J('src/paint.js')).read(), flags=re.S).splitlines(True):
        m = re.match(r'const (THING|TOOL|BEAST|PLACE)=\{', line)
        if m: table = m[1]
        names = re.findall(r'(?:^  |, )(\w+)(?:\(B|:\{)', line) if table and line.startswith('  ') and not line.startswith('  //') else []
        if names:
            for n in names: words.setdefault(n, []).append(line)
        else: core.append(line)
        if table and line.rstrip().endswith('};'): table = None
    near = {n: {w for l in ls for w in re.findall(r'\w+', l) if w in words} for n, ls in words.items()}
    def one(pic):
        text = json.dumps(pic, sort_keys=True); have, todo = set(), [w for w in re.findall(r'\w+', text) + ['croft'] if w in words]
        while todo:
            w = todo.pop()
            if w not in have: have.add(w); todo += near[w]
        return 'hf' + hashlib.sha1((''.join(core) + ''.join(l for w in sorted(have) for l in words[w]) + text).encode()).hexdigest()[:12]
    return {i: one(p) for i, p in pics.items()}

def deck():   # what each id is called today, to notice a picture left on the wrong card
    src = open(J('src/cards.js')).read() + open(J('src/places.js')).read().split('const WORKS')[1].split('\nconst W ')[0].replace("{id:'", "{id:'work-"); return dict(re.findall(r"\{id:'([\w-]+)'.*?name:'([^']+)'", src))

def sheet(ids, names, f, w=360, cols=8):
    h = w * 2 // 3; rows = -(-len(ids) // cols); S = Image.new('RGB', (cols * w, rows * h)); d = ImageDraw.Draw(S)
    try: font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 15)
    except OSError: font = None
    for k, i in enumerate(ids):
        x, y = k % cols * w, k // cols * h; S.paste(Image.open(name(i)).convert('RGB').resize((w, h), 1), (x, y)); d.text((x + 6, y + h - 22), f'{i}  {names[i]}', fill='white', font=font, stroke_width=2, stroke_fill='#222')
    S.save(f)

def words(kinds):
    who = [('grown she tan oval small calm', 'bob dark'), ('grown he olive square straight kind', 'short brown'), ('young he umber round broad warm', 'short black'), ('older she fair long hook keen', 'bun grey')]
    inside = 'kitchen workshop smithy byre loft weaving room'.split()
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.goto(PAGE)
        for kind in kinds:
            keys = 'straw brim felt cap tam wool skull fur kerchief bonnet hood wreath'.split() if kind == 'HAT' else pg.evaluate('Object.keys(ART.%s)' % kind); ims = []
            for i, k in enumerate(keys):
                pic = dict(who=who[i % 4][0], hair=who[i % 4][1], wear='shirt oat, waistcoat moss', at='croft', light='morning', turn=[8, 0, 0, 0], hold='rest')
                if kind in ('THING', 'BEAST'): pic = dict(thing=k, at='croft', light='morning')
                elif kind == 'STAND': pic = dict(thing='jug', on=k, at='yard', light='morning')
                elif kind in ('TOOL', 'HOLD'): pic['hold'] = k
                elif kind == 'HAT': pic['hat'] = k + ' madder'
                elif kind == 'PLACE': pic.update(at=k, light='window' if k in inside else 'morning')
                elif kind == 'LIGHT': pic.update(light=k, at='kitchen' if k in ('hearth', 'window') else 'croft')
                try: im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate('a => ART.png(ART.scene(a).out)', pic)))).convert('RGB').resize((330, 220), 1)
                except Exception as e: print(kind, k, 'FAILS', str(e)[:200]); continue
                ImageDraw.Draw(im).text((6, 4), k, fill='white', stroke_width=2, stroke_fill='#222'); ims.append(im)
            S = Image.new('RGB', (330 * 6, 220 * -(-len(ims) // 6))); [S.paste(m, (n % 6 * 330, n // 6 * 220)) for n, m in enumerate(ims)]; f = f'shots/art-words-{kind.lower()}.png'; S.save(J(f)); print(f, len(ims), 'of', len(keys))
        b.close()

def icon():
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.add_init_script('window.ART_SIZE=[1024,1024,2]'); pg.goto(PAGE); t = time.time()
        im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate('ART.png(ART.icon().out)')))).convert('RGB'); b.close()
    im = im.point(lambda v: min(255, (v + 1) & ~1)); im.save(J('src/icon.png'), optimize=True)   # half as many shades: a fifth smaller, not to be seen; assert im.size == (1024, 1024)
    S = Image.new('RGB', (1060, 560), '#8a8a8a'); S.paste(im.resize((520, 520), 1), (20, 20)); x = 560
    for n, z in ((180, 1), (120, 1), (60, 1)): S.paste(im.resize((n, n), 1), (x, 20)); x += n + 20
    S.paste(im.resize((60, 60), 1).resize((300, 300), 0), (560, 230)); f = J('shots/sheet-icons.png')
    if os.path.exists(f):
        o = Image.open(f).convert('RGB'); k = [o.crop((n * 260 + 5, 5, n * 260 + 255, 255)).resize((60, 60), 1) for n in range(min(5, o.width // 260))]
        for n, m in enumerate(k[:3] + [im.resize((60, 60), 1)] + k[3:]): S.paste(m, (880 + n % 2 * 76, 230 + n // 2 * 76))
    S.save(J('shots/art-icon.png')); print(f'src/icon.png {os.path.getsize(J("src/icon.png")) / 1024:.0f} KB, {time.time() - t:.1f} s; shots/art-icon.png')

def main():
    if '--icon' in sys.argv: return icon()
    if '--words' in sys.argv: words([a for a in sys.argv[1:] if not a.startswith('--')]); sys.argv[1:] = []   # then whatever changed, so that one turn in the queue does for both
    flags = [a for a in sys.argv[1:] if a.startswith('--')]; only = [a for a in sys.argv[1:] if not a.startswith('--')]
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome'); pg = b.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.goto(PAGE); assert not er, er
        pics = pg.evaluate('PICS'); b.close()
    names = {i: v['name'] for i, v in pics.items()}; bad = [i for i in only if i not in pics]; assert not bad, f'not in src/pics.js: {bad}'
    now = deck(); wrong = [f'{i} is {now.get(i)!r} in the deck, painted as {names[i]!r}' for i in pics if now.get(i) != names[i]]
    if '--slice' in flags:
        ids = only or list(pics); a, z = 340, 150; rows = -(-len(ids) // 4); S = Image.new('RGB', (4 * a + 60, rows * 235 + 24 + -(-len(ids) // 8) * 112), '#efe6d2')
        for k, i in enumerate(ids):
            m = Image.open(name(i)).convert('RGB'); S.paste(m.resize((a, 227), 1), (12 + k % 4 * (a + 12), 12 + k // 4 * 235)); S.paste(m.resize((z, 100), 1), (12 + k % 8 * (z + 22), 20 + rows * 235 + k // 8 * 112))
        S.save(J('shots/art-slice.png')); return print('shots/art-slice.png')
    if '--look' in flags:
        ids = only or [i for i in pics if os.path.exists(name(i))]
        for n in range(0, len(ids), 40): sheet(ids[n:n + 40], names, J(f'shots/art-{n // 40 + 1}.png'))
        return print(f'{-(-len(ids) // 40)} sheets of {len(ids)} pictures in shots/')
    mark = marks({i: v['pic'] for i, v in pics.items()})
    have = {f: mark_in(f) for f in glob.glob(J('card-*.webp')) + glob.glob(J('work-*.webp'))}; bym = {m: open(f, 'rb').read() for f, m in have.items() if m}
    if '--same' in flags:   # the mark has a fixed length, so it can be changed where it stands
        for i in pics:
            old = have.get(name(i))
            if old and old != mark[i]: b = open(name(i), 'rb').read(); assert b.count(old.encode()) == 1; open(name(i), 'wb').write(b.replace(old.encode(), mark[i].encode()))
        return print('marked as they are')
    todo = only or [i for i in pics if '--all' in flags or have.get(name(i)) != mark[i]]
    if not only and '--all' not in flags:
        for i in [i for i in todo if mark[i] in bym]: open(name(i), 'wb').write(bym[mark[i]]); todo.remove(i); print('moved', i, names[i])
    done = {}; t = time.time()
    if todo:
        n = min(4, max(1, len(todo) // 3))
        with cf.ProcessPoolExecutor(n) as ex:
            for r in ex.map(work, [[(i, mark[i]) for i in todo[k::n]] for k in range(n)]): done.update(r)
    for i, v in done.items(): print(f'{i:9} {names[i]:22}', v if isinstance(v, str) else f'{v[1] / 1024:5.1f} KB  quality {v[0]}  {v[2]:.1f} s')
    size = [os.path.getsize(name(i)) for i in pics if os.path.exists(name(i))]
    print(f'painted {len(done)} of {len(pics)} in {time.time() - t:.0f} s; {len(size)} pictures, {sum(size) / 1024:.0f} KB together, largest {max(size or [0]) / 1024:.1f} KB')
    for w in wrong: print('CHECK:', w)
    lost = sorted(os.path.basename(f) for f in have if f not in [name(i) for i in pics])
    if lost: print('no longer in src/pics.js:', *lost)
    miss = [i for i in now if i not in pics]; print(f'{len(miss)} cards and works have no picture yet' if miss else 'every card and work has a picture')
    sys.exit(any(isinstance(v, str) for v in done.values()))
if __name__ == '__main__': main()
