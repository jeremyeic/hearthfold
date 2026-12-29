#!/usr/bin/env python3
"""Test the computer players in macOS's jsc (no Node needed).

  python3 tests/run_ai.py                 everything: whole games on many mixes, matches between levels, scores, times (minutes: through slot.py)
  python3 tests/run_ai.py --quick         whole games only (always legal, no peeking, the same answer every time, advice)
  python3 tests/run_ai.py --only 2v1 --seats 4 --games 60     one match: one player of level 2 among level 1, each deal once from every seat
"""
import argparse, collections, json, os, random, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('--quick', action='store_true'); ap.add_argument('--only'); ap.add_argument('--seats', type=int, default=0); ap.add_argument('--games', type=int, default=0, help='deals in a match; each is played once from every seat')
ap.add_argument('--rounds', type=int, default=1, help='more whole games'); ap.add_argument('--from', dest='frm', type=int, default=0); ap.add_argument('--mix', help='options, such as 0,64,255'); ap.add_argument('--nice', action='store_true'); ap.add_argument('--jobs', type=int, default=3); ap.add_argument('--ai', help='another ai.js to test'); ap.add_argument('--src', default=os.path.join(R, 'src'), help='rules from a copy'); opt = ap.parse_args()
if opt.nice: os.nice(10)
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read() if os.path.exists(os.path.join(*p)) else ''
code = '\n'.join([rd(opt.src, f) for f in ('places.js', 'cards.js', 'engine.js')] + [rd(R, 'src', 'proto.js'), rd(opt.ai) if opt.ai else rd(R, 'src', 'ai.js')]); test = rd(R, 'tests', 'ai_test.js'); pool = ThreadPoolExecutor(opt.jobs); bad = 0; ms, cnt, worst = collections.Counter(), collections.Counter(), {}
def run(part):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f: f.write('const PART=' + json.dumps(part) + ';\n' + code + '\n' + test)
    p = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name); return p.stdout, p.stderr
def gather(parts):
    global bad
    for out, err in pool.map(run, parts):
        for l in out.split('\n'):
            if l.startswith('FAIL'): print(l[:600])
        m = [l for l in out.split('\n') if l.startswith('RESULT ')]
        if not m: bad += 1; print('FAIL no result', out[:900], err[:900]); continue
        o = json.loads(m[0][7:]); bad += o['fails']; ms.update(o['ms']); cnt.update(o['cnt'])
        for k, v in o['worst'].items(): worst[k] = max(v, worst.get(k, 0))
        yield o
def whole():
    global bad
    rand = random.Random(opt.frm); xs = [int(v) for v in opt.mix.split(',')] if opt.mix else [0, 1, 2, 4, 8, 16, 32, 64, 128, 255 - 64, 255, 256, 768, 256, 768, *(rand.randrange(256) for _ in range(7 + 12 * (opt.rounds - 1)))]; games = [(f'w{opt.frm}{i:x}{n}', n, x, [(j + i) % 3 for j in range(n)]) for i, x in enumerate(xs) for n in ((2,) if x & 256 else (1, 3, 5) if i % 2 else (2, 4, 6))] + [(f'k{opt.frm}{i}', 1, x, [i % 3], 1 + 2 * i % 7) for i, x in enumerate((0, 31, 0, 31))];      # the last four: crofts of the Long Lease, with folk who came along
    met, tot, said = collections.Counter(), collections.Counter(), {}
    for o in gather([dict(part='whole', every=29, made=i % 4 != 0, games=games[i:i + 3]) for i in range(0, len(games), 3)]): met.update(o['met']); tot.update({k: o[k] for k in ('games', 'moves', 'views', 'twice', 'later', 'tips')}); [said.setdefault(k, []).extend(v) for k, v in o['said'].items()]
    print(f"whole games: {tot['games']} of {len(games)}, seats 1 to 6, {len(xs)} mixes of options with the Small Fold, made-up cards in most, {tot['moves']} moves, all legal\n  no peeking: {tot['views']} views dealt again twice; asked again: {tot['twice']}; in slices: {tot['later']}; advice read: {tot['tips']}\n  questions met: {dict(sorted(met.items()))}", flush=True)
    if tot['games'] < len(games): bad += 1; print('FAIL games are missing')
    T = [('slow1', 1, 31), ('slow2', 1, 31), ('slow1', 1, 4), ('slow3', 1, 4), ('slow4', 2, 127), ('slow5', 1, 7)]; Z = list(gather([dict(part='tries', games=[g]) for g in T])); print(f"  tries: level 2 asked at {sum(o['moves'] for o in Z)} more questions with expansions, and for advice: at most {max(o.get('most', 0) for o in Z)}, allowed are 3000", flush=True)
    if len(Z) < len(T): bad += 1; print('FAIL games for the tries are missing')
    if opt.quick: print('  advice, for example:'); [print(f'    {k}: ' + ' | '.join(v[::max(1, len(v) // 6)][:6])) for k, v in sorted(said.items())]
MIX = [int(v) for v in opt.mix.split(',')] if opt.mix else [0, 64, 0, 191, 128, 7]
def match(a, b, seats, deals, xs=None):
    size = max(1, min(4, deals // 6)); n = first = 0; pts = [0, 0]; k = [0, 0]
    for o in gather([dict(part='match', a=a, b=b, seats=seats, xs=xs or MIX, n=min(size, deals - i), **{'from': opt.frm + i}) for i in range(0, deals, size)]): n += o['firstN']; first += o['first']; pts[0] += o['pts']['a']; pts[1] += o['pts']['b']; k[0] += o['na']; k[1] += o['nb']
    if xs: seats = f'{seats} (Small Fold)'
    r = first / max(1, n); se = (r * (1 - r) / max(1, n)) ** .5; print(f"  one level {a} among level {b}, {seats} seats: wins {100 * r:.0f}% +-{100 * se:.0f} (even would be {100 / int(str(seats)[0]):.0f}%), points {pts[0] / max(1, k[0]):.1f} and {pts[1] / max(1, k[1]):.1f}, {n} games", flush=True); return r, se
if opt.only: a, b = map(int, opt.only.split('v')); match(a, b, opt.seats or 2, opt.games or 60)
else:
    whole()
    if not opt.quick:
        print('matches')
        for a, b, seats, deals, xs in ((1, 0, 2, 60, None), (2, 1, 2, 60, None), (1, 0, 4, 24, None), (2, 1, 4, 24, None), (1, 0, 2, 50, [256, 768]), (2, 1, 2, 60, [256, 768])):
            r, se = match(a, b, seats, opt.games or deals, xs)
            if r - 2 * se <= 1 / seats: bad += 1; print(f'FAIL level {a} is not clearly better than level {b} at {seats} seats')
        print('average scores')
        for lv in range(3):
            for seats in (1, 2, 4, 6):
                L = []; debts = 0; games = (8 if lv == 2 else 24) // (2 if seats > 2 else 1)
                for o in gather([dict(part='score', a=lv, seats=seats, xs=MIX, n=2, **{'from': opt.frm + i}) for i in range(0, games, 2)]): L += o['pts']; debts += o['debts']
                print(f"  level {lv}, {seats} seats: {sum(L) / len(L):.1f} ({min(L)} to {max(L)}), {debts / len(L):.2f} debts", flush=True)
print('milliseconds a move: ' + '  '.join(f'{k} {1000 * ms[k] / cnt[k]:.1f} (most {1000 * worst[k]:.0f})' for k in sorted(ms)))
print('%d FAILED' % bad if bad else 'all passed'); sys.exit(1 if bad else 0)
