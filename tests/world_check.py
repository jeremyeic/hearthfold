#!/usr/bin/env python3
"""Does src/world.js keep its side of the contract in DESIGN.md? Runs the bench page (tests/world.html) in headless Chrome.
   ../games-ios/.venv/bin/python tests/world_check.py [quick|smoke]      quick: one size. smoke: one size and one game, under a minute. WORLD_JS=<file> tests another copy
Checks, at the five sizes and with the part of the page the game itself leaves free: every place, plot, edge, house, beast, person and work on
offer has a spot of its own (r at least 22, inside the page) and is what a finger there picks; the name plates of open places keep apart
(118 px across or 42 px down); every effect plays inside its time; rush() ends one at once; reduced motion, turning the device, a lost graphics
context; seen() holds nothing but ids it was given. Where more places are open than plates fit on the glass, it says so: "40 open, room for 33"."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world_shots import serve, swap
from playwright.sync_api import sync_playwright

SIZES = {  # size: frame with six players and every option, two players, the Small Fold
    (393, 852): ((0, 163, 393, 472), (0, 108, 393, 527), (0, 108, 393, 571)), (360, 640): ((0, 163, 360, 260), (0, 107, 360, 316), (0, 107, 360, 360)),
    (852, 393): ((6, 59, 499, 326), (6, 56, 499, 329), (6, 56, 499, 329)), (820, 1180): ((0, 111, 820, 892), (0, 108, 820, 895), (0, 108, 820, 895)),
    (1180, 820): ((6, 59, 696, 753), (6, 57, 696, 755), (6, 57, 696, 755))}
GAMES = [('six players, all options, moon 12', 'n=6&x=127&moon=12&set=full', 0), ('six players, moon 6', 'n=6&x=0&moon=6&set=mid', 0), ('two players, moon 1', 'n=2&x=0&moon=1&set=start', 1), ('two players, moon 12', 'n=2&x=15&moon=12&set=full', 1), ('Small Fold', 'n=2&x=256&moon=5&set=mid', 2)]
FX = [dict(k='moon', m=6, open=[], wx='b'), dict(k='gather', got={}), dict(k='go', w='A', to='@0'), dict(k='get', w='A', g={'w': 3, 'l': 1}, **{'from': '@0'}), dict(k='go', w='B', to='@1'), dict(k='pay', w='A', g={'w': 2}, why='x'), dict(k='plough', w='A', p=15), dict(k='sow', w='A', o=[15], r=[12]),
      dict(k='wall', w='A', h=1, v=2), dict(k='room', w='A', p=[9]), dict(k='byre', w='A', p=[1]), dict(k='renew', w='A', mat=2), dict(k='grow', w='A'), dict(k='card', w='A', c='x1'), dict(k='work', w='A', c='5'), dict(k='wake', w='A', c='x1'), dict(k='draw', w='A', t='k'), dict(k='later', w='A', n=2, g={'m': 1}), dict(k='first', w='B'), dict(k='skip', w='A'), dict(k='rest', w='A'),
      dict(k='home'), dict(k='night', m=4), dict(k='reap', w='A'), dict(k='feed', w='A', want=6, made=2, short=1, back={}), dict(k='young', w='A', g={'g': 1}), dict(k='lost', w='A', g={'t': 1}), dict(k='burn', w='A', n=1, cold=0), dict(k='tree', w='A', p=5), dict(k='hive', w='A', p=5), dict(k='drain', w='A', p=5), dict(k='clear', w='A', p=5, t='b'), dict(k='order', w='A', c='x1'), dict(k='owe', w='A', n=1), dict(k='repay', w='A', n=1), dict(k='keep', w='A'), dict(k='undo'), dict(k='nonsense', w='Z'), dict(k='over')]
JS = """() => { window.wait = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { for (let i = 0; i < 400 && WD._t.busy; i++) await wait(16); await wait(60); };
 window.same = (a, b) => a && b && a.kind === b.kind && (a.id ?? a.p ?? a.e ?? a.k ?? a.w) === (b.id ?? b.p ?? b.e ?? b.k ?? b.w);
 window.spots = L => { WD.offer(L); const out = {n: L.length, bad: [], r: 999, pts: []}; for (const o of L) { const key = o.id ?? o.p ?? o.e ?? o.k ?? o.w, q = WD.at(o.kind, key, o.w); if (!q) { out.bad.push(o.kind + ' ' + key + ': no point'); continue; } out.pts.push([key, q.x, q.y, q.r]); out.r = Math.min(out.r, q.r); if (q.r < 22) out.bad.push(o.kind + ' ' + key + ': r ' + q.r.toFixed(1)); if (q.x < 0 || q.y < 0 || q.x > innerWidth || q.y > innerHeight) out.bad.push(o.kind + ' ' + key + ': off the page'); const k = WD.pick(q.x, q.y); if (!same(o, k)) out.bad.push(o.kind + ' ' + key + ': a finger there finds ' + JSON.stringify(k)); } WD.offer([]); return out; }; }"""


def main():
    smoke, bad, n = 'smoke' in sys.argv, [], 0; quick = smoke or 'quick' in sys.argv

    def ok(good, what):
        nonlocal n
        n += 1
        if not good: bad.append(what); print('  NOT OK', what)
    with sync_playwright() as p:
        b, url = p.chromium.launch(channel='chrome', headless=True), serve()

        def page(w, h, q, dsf=1):
            g = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf).new_page(); swap(g); g.errs = []
            g.on('pageerror', lambda e: g.errs.append(str(e)[:200])); g.on('console', lambda m: m.type in ('error', 'warning') and 'favicon' not in m.text and 'GPU stall' not in m.text and g.errs.append(m.text[:200]))
            g.goto(url + '?' + q); g.wait_for_function('window.READY!==undefined', timeout=60000); g.evaluate('READY'); g.evaluate(JS); g.evaluate('idle()'); return g
        for (w, h), frames in SIZES.items():
            for name, q, fi in GAMES:
                if quick and (w, h) != (393, 852) or smoke and fi != 1: continue
                fr = frames[fi]; g = page(w, h, f'view=valley&{q}&frame={",".join(map(str, fr))}'); tag = f'{w}x{h} {name}'
                r = g.evaluate("() => spots(NOW.places.map(p => ({kind: 'place', id: p.id})))"); P = r['pts']
                room = ((fr[2] - 108) // 118 + 1) * ((fr[3] - 30) // 42 + 1); hits = [(a[0], c[0]) for i, a in enumerate(P) for c in P[i + 1:] if abs(a[1] - c[1]) < 117.5 and abs(a[2] - c[2]) < 41.5]
                plate = [(min(max(a[1], 38), w - 38), max(fr[1] + 16, a[2] - a[3] - 6)) for a in P]; over = sum(abs(a[0] - c[0]) < 100 and abs(a[1] - c[1]) < 29 for i, a in enumerate(plate) for c in plate[i + 1:])
                print(f'{tag}: {len(P)} open, room for {room}; closer than 118x42: {len(hits)}; plates over each other: {over}; smallest spot {r["r"]:.0f}')
                ok(not r['bad'], f'{tag}: {r["bad"][:4]}'); ok(not hits or len(P) > room, f'{tag}: plates collide though there is room: {hits[:5]}')
                r = g.evaluate("""async () => { WD.look('croft', 0); await wait(80); const A = NOW.crofts.A, L = []; for (let p = 0; p < 16; p++) L.push({kind: 'plot', p}); const a = spots(L), E = []; for (let i = 0; i < 20; i++) E.push({kind: 'edge', e: 'h' + i}, {kind: 'edge', e: 'v' + i}); const b = spots(E), c = spots([{kind: 'house'}, ...[...new Set(A.beasts.filter(z => z.n).map(z => z.k))].map(k => ({kind: 'beast', k}))]), d = spots(A.works.map(id => ({kind: 'work', id}))), e = spots([...L.filter(o => !A.rooms.includes(o.p)), ...E]); return {bad: [a, b, c, d, e].flatMap(z => z.bad), r: Math.min(a.r, b.r, c.r, d.r, e.r)}; }""")
                ok(not r['bad'], f'{tag} croft: {r["bad"][:5]}')
                s = g.evaluate("""() => { const all = new Set(NOW.places.map(p => p.id)); for (const w in NOW.crofts) for (const k of NOW.crofts[w].works) all.add('work:' + k); return WD.seen().filter(k => !all.has(k)); }"""); ok(not s, f'{tag}: seen() holds {s}')
                ok(not g.errs and not g.evaluate('ERR.length'), f'{tag}: {g.errs[:3]}'); g.close()
        # what happens, acted out in both views
        for view in ('croft', 'valley'):
            for still in (0, 1):
                if smoke and (view == 'croft') == bool(still): continue
                g = page(393, 852, f'view={view}&n=2&x=15&moon=5&set=mid&frame=0,108,393,527' + ('&still=1' if still else ''))
                for f in FX:
                    f = {k: g.evaluate('i => NOW.places[i].id', int(v[1:])) if isinstance(v, str) and v[:1] == '@' else v for k, v in f.items()}; t = g.evaluate("async f => { const t = performance.now(); await WD.play(f); return performance.now() - t; }", f); ok(t <= (3060 if f['k'] in ('moon', 'night', 'over') else 1160), f'{view} {f["k"]} took {t:.0f} ms')
                t = g.evaluate("async () => { let m = 0; for (const f of [{k: 'night'}, {k: 'go', w: 'A', to: NOW.places[2].id}, {k: 'room', w: 'A', p: [13]}, {k: 'over'}]) { const q = WD.play(f); await wait(40); const t = performance.now(); WD.rush(); await q; m = Math.max(m, performance.now() - t); } return m; }"); ok(t < 60, f'{view}: rush() took {t:.0f} ms')
                g.evaluate("""async () => { WD.sync(NOW, {quiet: false}); await idle(); for (const [x, y] of [[100, 200], [200, 300], [300, 400], [60, 500], [200, 250]]) { WD.touch(x, y); await wait(60); } WD.drag(40, 30); WD.zoom(1.5, 100, 200); await wait(60); WD.release(); WD.look({croft: 'B'}, 200); await wait(300); WD.look('home', 200); await wait(300); WD.look({place: NOW.places[0].id}, 200); await wait(300); WD.look('valley', 200); await wait(300); WD.pause(true); await wait(50); WD.pause(false); WD.gfx('low'); await wait(200); WD.gfx('high'); await wait(200); WD.frame({x: 0, y: 60, w: 393, h: 700}); await idle(); }""")
                far = g.evaluate("async () => { let m = 0; for (const [v, o] of [['home', ['plot', 3, 'A']], ['home', ['plot', 12, 'A']], ['valley', ['place', NOW.places[0].id]]]) { WD.look(v, 0); await wait(80); const p = WD.at(...o); for (let i = 0; i < 8; i++) WD.zoom(1.1, p.x, p.y); await wait(80); const q = WD.at(...o); m = Math.max(m, Math.hypot(p.x - q.x, p.y - q.y)); } WD.look('valley', 0); return m; }"); ok(far < 44, f'{view}: zooming in moved the spot under the fingers by {far:.0f} px')
                ok(not g.errs, f'{view} still={still}: {g.errs[:3]}'); print(view, 'still' if still else 'moving', 'effects played'); g.close()
        # the device turned, the graphics context lost and given back
        g = page(393, 852, 'view=valley&n=4&x=15&moon=8&frame=0,163,393,472'); g.set_viewport_size({'width': 852, 'height': 393}); g.evaluate("async () => { WD.resize(); WD.frame({x: 6, y: 59, w: 499, h: 326}); await idle(); await wait(500); }"); r = g.evaluate("() => spots(NOW.places.map(p => ({kind: 'place', id: p.id})))"); ok(not r['bad'], f'turned: {r["bad"][:4]}')
        r = g.evaluate("""async () => { const x = WD._t.renderer().getContext().getExtension('WEBGL_lose_context'), sum = () => { WD._t.draw(); const gl = WD._t.renderer().getContext(), p = new Uint8Array(4), o = []; for (let i = 1; i < 6; i++) { gl.readPixels(gl.drawingBufferWidth * i / 6 | 0, gl.drawingBufferHeight / 2 | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); o.push([...p]); } return o; }; WD.look('croft', 0); WD._t.clock(5); await wait(300); const a = sum(); x.loseContext(); await wait(300); x.restoreContext(); await wait(1200); const b = sum(); return Math.max(...a.flatMap((p, i) => p.map((v, j) => Math.abs(v - b[i][j])))); }""")
        ok(r < 40, f'after a lost context the picture differs by {r}'); print('lost context: largest difference', r); g.close(); b.close()
    print(f'{n - len(bad)} of {n} checks passed'); [print(' -', x) for x in bad]; return 1 if bad else 0


if __name__ == '__main__': sys.exit(main())
