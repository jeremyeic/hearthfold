#!/usr/bin/env python3
"""Is Hearthfold fair, and what do the computer players make of it? Whole games between them in macOS's jsc (no Node needed).

  run_balance.py play  [--games 300] [--seats 2,3,4] [--x 64] [--level 1]    scores, debts, hearth-nights, places, works, ledger lines, seats
  run_balance.py plans [--games 300] [--seats 2,4]    each player leans to one plan (beasts, crops, people, cards, cottage): does one win more?
  run_balance.py lease [--level 2] [--x 0] [--games 40]   the Long Lease: seven crofts alone, one after the other
  run_balance.py learn [--rounds 6] [--games 1500]    plays, fits the judge (NET in src/ai.js), plays again; --keep-net writes it into src/ai.js
Everywhere: --src DIR rules from a copy (places.js, cards.js, engine.js), --net FILE another net, --jobs 3 (engines at a time).
Long runs: python3 ../games-ios/tools/slot.py python3 tests/run_balance.py ..."""
import argparse, json, os, re, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('what', choices=['play', 'plans', 'learn', 'lease']); ap.add_argument('--games', type=int, default=300); ap.add_argument('--seats', default='1,2,3,4,5,6'); ap.add_argument('--x', default='64', help='option bits, or several: 0,64,255'); ap.add_argument('--level', default='1', help='1, or 2,1,1: taken round the table')
ap.add_argument('--plan', help='other PLAN numbers for level 2, as JSON'); ap.add_argument('--rounds', type=int, default=6); ap.add_argument('--start', type=int, default=0); ap.add_argument('--src', default=os.path.join(R, 'src')); ap.add_argument('--ai', default=os.path.join(R, 'src', 'ai.js')); ap.add_argument('--net'); ap.add_argument('--out', help='learn: a folder for data and nets'); ap.add_argument('--keep-net', action='store_true'); ap.add_argument('--jobs', type=int, default=3); ap.add_argument('--gid', default='b'); ap.add_argument('--seed', type=int, default=1)
ap.add_argument('--keep', type=float, default=.8, help='learn: how much of the real ending counts against the net\'s own guess'); ap.add_argument('--a', type=int, default=32); ap.add_argument('--b', type=int, default=16); ap.add_argument('--epochs', type=int, default=6); ap.add_argument('--json', help='play: add the raw numbers to this file'); ap.add_argument('--brief', action='store_true'); ap.add_argument('--lean', help='plans: other leanings, as JSON: {"no crops": {"-oats": 3, "-roots": 3}}; a minus turns away from a ledger line'); ap.add_argument('--mix', help='learn: only these options, such as 0,64'); ap.add_argument('--small', action='store_true', help='the Small Fold: play it, or learn its own net (NETS)'); ap.add_argument('--fresh', action='store_true', help='learn: forget the net that is there'); o = ap.parse_args(); TAG = 'S' if o.small else ''
if o.small: o.seats = '2'; o.x = '256,768' if o.x == '64' else o.x; o.a, o.b = min(o.a, 24), min(o.b, 12)
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read() if os.path.exists(os.path.join(*p)) else ''
MARK = re.compile(r'/\*@@NET%s@@\*/.*?/\*@@END%s@@\*/' % (TAG, TAG), re.S); put = lambda s, net: MARK.sub(lambda m: f'/*@@NET{TAG}@@*/\nconst NET{TAG} = ' + json.dumps(net, separators=(',', ':')) + f';\n/*@@END{TAG}@@*/', s)
def held(): m = re.search(r'const NET%s = (.*?);\n/\*@@END' % TAG, rd(o.ai), re.S); return json.loads(m[1]) if m and m[1] != 'null' else None
net = None if o.fresh else json.load(open(o.net)) if o.net else held(); pool = ThreadPoolExecutor(o.jobs)
def jsc(part, net=None, to=None):
    js = '\n'.join(['const PART=' + json.dumps(part) + ';'] + [rd(o.src, f) for f in ('places.js', 'cards.js', 'engine.js')] + [put(rd(o.ai), net), rd(R, 'tests', 'balance.js')])
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as t: t.write(js)
    p = subprocess.run([JSC, t.name], stdout=open(to, 'w') if to else subprocess.PIPE, stderr=subprocess.PIPE, text=True); os.unlink(t.name); out = open(to).read() if to else p.stdout; lines = [l for l in out.split('\n') if l and l[0] != 'D']
    for l in lines:
        if l.startswith('FAIL'): print(l[:400])
    m = [l for l in lines if l.startswith('RESULT ')]
    if not m: print('NO RESULT', '\n'.join(lines)[-800:], p.stderr[-800:], flush=True); os._exit(1)
    return json.loads(m[0][7:])
def add(a, b):
    if a is None: return b
    if b is None: return a
    if isinstance(b, dict): return {k: add(a.get(k), b.get(k)) for k in {**a, **b}}
    if isinstance(b, list): return a + b
    return b if isinstance(b, str) else a + b
def table(r): return {**r, **{k: {i: dict(enumerate(v)) for i, v in r[k].items()} for k in ('work', 'line', 'card', 'visit')}}      # short lists that are sums, not lists to join
def play(n, games, x, level, plans=None):
    size = max(1, min(12 if n > 3 else 25, games // o.jobs or 1)); parts = [dict(mode='play', seed=o.seed * 100000 + i, games=min(size, games - i), n=n, x=x, level=level, gid=o.gid, **({'plans': plans} if plans else {}), **({'plan': json.loads(o.plan)} if o.plan else {})) for i in range(0, games, size)]; T = None; longest = None
    for r in pool.map(lambda p: jsc(p, net), parts): l = r.pop('long'); longest = l if l and (not longest or l['moves'] > longest['moves']) else longest; T = add(T, table(r))
    T['long'] = longest; return T
mean = lambda L: sum(L) / max(1, len(L)); sd = lambda L: (sum((v - mean(L)) ** 2 for v in L) / max(1, len(L) - 1)) ** .5
def pct(L, p): L = sorted(L); return L[min(len(L) - 1, int(len(L) * p))]
info = None
def report(n, T, short):
    global info
    if not info: info = json.loads(subprocess.run([JSC, '-e', rd(o.src, 'places.js') + '\nprint(JSON.stringify({p:Object.fromEntries(PLACES.L.map(p=>[p.id,p.name])),q:PLACES.L,w0:WORKS.map(z=>[z.id,z.sf||0]),w:Object.fromEntries(WORKS.map(p=>[p.id,p.name]))}))'], capture_output=True, text=True).stdout)
    N = T['games']; allp = sum(T['pts'].values(), []); k = len(allp); print(f"== {n} seats, {N} games, options {o.x}, level {o.level}")
    for key, L in sorted(T['pts'].items()): P = T['parts'][key]; print(f"  {key}: mean {mean(L):.1f} sd {sd(L):.1f}, middle four fifths {pct(L, .1)} to {pct(L, .9)}, quarters {pct(L, .25)} / {pct(L, .5)} / {pct(L, .75)}, best {max(L)}, worst {min(L)}" + (f", wins {100 * T['plan'].get(key, 0) / N:.0f}% of {n * len(L) / k:.2f} seats a table" if len(T['pts']) > 1 else '') + '\n     ' + ' '.join(f'{a} {v / len(L):.1f}' for a, v in P.items() if a != 'total' and abs(v) > .04 * len(L)))
    if T['bad']: print('  BAD', T['bad'][:3])
    D = T['debt']; ppl = ' '.join(f'{p}:{100 * v / k:.0f}%' for p, v in sorted(T['people'].items()))
    print('  empty lines, share of players (points against the table, wins): ' + ', '.join(f"{e}: {100 * z['n'] / k:.0f}% ({z['off'] / z['n']:+.1f}, {100 * z['win'] / z['n']:.0f}%)" for e, z in sorted(T['bare'].items())))
    if short: print('  short as the moon begins / ends in debt: ' + ' '.join(f"{m}:{100 * z['gap'] / z['n']:.0f}%/{100 * z['debt'] / z['n']:.0f}%" for m, z in T['night'].items()) + f"; debts {mean(D):.2f}, people {ppl}; {T['ms'] / sum(T['moves']):.1f} ms a move", flush=True); return
    if T['night']: print('  hearth-nights, moon: short when the one before is over (meals missing, everybody) / short as that moon begins (meals missing) / ends in debt / meals left over / beasts eaten\n     ' + '   '.join(f"{m}: {100 * z['far'] / z['n']:.0f}% ({z['farmiss'] / z['n']:.1f}) / {100 * z['gap'] / z['n']:.0f}% ({z['miss'] / max(1, z['gap']):.1f}) / {100 * z['debt'] / z['n']:.0f}% / {z['left'] / z['n']:.1f} / {z['beasts'] / z['n']:.1f}" for m, z in T['night'].items()))
    print(f"  debts a player {mean(D):.2f}, none {100 * D.count(0) / k:.0f}%, more than one {100 * sum(d > 1 for d in D) / k:.0f}%; people at the end {ppl}; cards played {mean(T['cards']):.1f}")
    print('  visits a game (share of games with any): ' + ', '.join(f"{info['p'][i]} {v / N:.1f} ({100 * T['used'][i] / N:.0f}%)" for i, v in sorted(T['place'].items(), key=lambda z: -z[1])) + '; never: ' + (', '.join(p['name'] for p in info['q'] if p['id'] not in T['place'] and any((x & 256 if p.get('sf') else not x & 256 and p.get('np', 0) <= n and (not p.get('x') or p['x'] & x)) for x in xs)) or 'none'))
    print('  works, share built of the games that have it (owner against the table, owner wins): ' + ', '.join(f"{info['w'][i]} {100 * v[0] / T['offer'][i]:.0f}% ({v[1] / v[0]:+.1f}, {100 * v[2] / v[0]:.0f}%)" for i, v in sorted(T['work'].items(), key=lambda z: -z[1][0] / T['offer'][z[0]])) + '; never: ' + (', '.join(info['w'][i] for i, sf in info['w0'] if i not in T['work'] and any(bool(sf) == bool(x & 256) and (sf < 2 or x & 512) for x in xs)) or 'none'))
    if o.small: print('  who goes where: visitor against the table, visitor wins: ' + ', '.join(f"{info['p'][i]} {v[1] / v[0]:+.1f}, {100 * v[2] / v[0]:.0f}%" for i, v in sorted(T['visit'].items(), key=lambda z: -z[1][1] / z[1][0])) + f"; the lead at the end {mean(T['margin']):.1f}")
    print('  ledger stars, share of players with 0 1 2 3 4: ' + ', '.join(f"{l} " + '/'.join(f'{100 * h[i] / sum(h.values()):.0f}' for i in range(5)) for l, h in T['line'].items()))
    print('  by place in the first turn order: ' + ', '.join(f"{int(p) + 1}: {mean(L):+.1f} points, {100 * T['win'].get(p, 0) / N:.0f}% wins (±{100 * (max(.01, T['win'].get(p, 0) / N * (1 - T['win'].get(p, 0) / N)) / N) ** .5:.0f})" for p, L in sorted(T['seat'].items()))); M = T['moves']; print(f"  moves a game {mean(M):.0f}, longest {T['long']}; {T['ms'] / sum(M):.1f} ms a move", flush=True)
xs = [int(v) for v in o.x.split(',')]; level = [int(v) for v in o.level.split(',')]; level = level[0] if len(level) == 1 else level
if o.what == 'lease':
    for x in xs:
        for lv in (level if isinstance(level, list) else [level]):
            size = max(1, o.games // (4 * o.jobs)); T = None
            for r in pool.map(lambda i: jsc(dict(mode='lease', seed=o.seed * 100000 + i, games=min(size, o.games - i), x=x, level=lv, gid=o.gid), net), range(0, o.games, size)): T = add(T, r)
            print(f"== the Long Lease, options {x}, level {lv}, {o.games} times through: lowest quarter / middle / highest quarter, best\n   " + '   '.join(f"croft {int(i) + 1}: {pct(L, .25)} / {pct(L, .5)} / {pct(L, .75)}, {max(L)}" for i, L in sorted(T['croft'].items())) + (f"\n   BAD {T['bad'][:2]}" if T['bad'] else ''), flush=True)
elif o.what != 'learn':
    P = [['plain', None], ['beasts', {'beasts': 1.2}], ['crops', {'crops': 1.2}], ['people', {'people': 1.5}], ['cards', {'cards': 1.5}], ['cottage', {'cottage': 1.2}]] if o.what == 'plans' else None
    if P and o.lean: P = [['plain', None]] + [[k, v] for k, v in json.loads(o.lean).items()]
    for n in map(int, o.seats.split(',')):
        T = play(n, o.games, xs, level, P); report(n, T, o.brief or bool(P))
        if o.json:
            with open(o.json, 'a') as f: f.write(json.dumps({'n': n, 'x': xs, 'level': level, 'src': o.src, 'T': T}) + '\n')
else:
    d = o.out or tempfile.mkdtemp(); os.makedirs(d, exist_ok=True); per = 12; at = lambda r, i: os.path.join(d, f'data-{r}-{i}.txt')
    for r in range(o.start, o.start + o.rounds):
        t0 = time.time(); K = max(1, o.games // per); parts = [dict(mode='data', seed=(r + 1) * 10000 + o.seed * 1000000 + i, games=per, n=[1, 2, 2, 3, 3, 4, 4, 5, 6], keep=o.keep if net else 1, **({} if net else {'feel': 1}), **({'small': 1} if o.small else {}), **({'x': [int(v) for v in o.mix.split(',')]} if o.mix else {})) for i in range(K)]
        A = list(pool.map(lambda z: jsc(parts[z], net, at(r, z)), range(K))); t1 = time.time(); use = [f for q in range(max(0, r - 1), r + 1) for f in (at(q, i) for i in range(5000)) if os.path.exists(f)]      # the round before counts too
        F = jsc(dict(mode='fit', files=use, a=o.a, b=o.b, epochs=o.epochs, lr=.0015 if net else .003, seed=r + 1, **({'warm': net} if net and net['a'] == o.a and net['b'] == o.b else {})))
        net = F['net']; json.dump(net, open(os.path.join(d, f'net-{r}.json'), 'w')); [os.unlink(f) for q in range(0, r) for f in (at(q, i) for i in range(5000)) if os.path.exists(f)]
        print(f"round {r}: {sum(a['made'] for a in A)} positions, mean score while learning {sum(a['pts'] for a in A) / sum(a['seats'] for a in A):.1f}; fitted on {F['rows']}, error {F['log'][0]} -> {F['log'][-1]} (spread {F['spread']:.2f}); {t1 - t0:.0f} s playing, {time.time() - t1:.0f} s fitting", flush=True)
    if o.keep_net:
        s = put(rd(o.ai), net)
        with open(o.ai, 'w', encoding='utf-8') as f: f.write(s)
        print('written into', o.ai)
