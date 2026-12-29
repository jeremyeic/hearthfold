#!/usr/bin/env python3
"""Adds Hearthfold's two words to the shared relay: its games (hearthfold-…) and its turn alerts (hearthfold-turn-…). Every word already there stays.
relay_words.py <relay folder>   Changes the files only. Testing, committing and deploying are separate steps, and need the user's yes."""
import re, sys
D = sys.argv[1].rstrip('/'); W = 'hearthfold'
def edit(p, L):
    s = open(f'{D}/{p}', encoding='utf-8').read()
    if W in s: print(p, 'has it already'); return
    for a, b in L: s, n = re.subn(a, b, s, count=1); assert n == 1, (p, a)
    open(f'{D}/{p}', 'w', encoding='utf-8').write(s); print(p, 'changed')
edit('worker.js', [(r'(topic: /\^\((?:[a-z]+\|)*[a-z]+)\)-\[A-Za-z0-9\]', rf'\1|{W})-[A-Za-z0-9]'), (r'(alertTopic: /\^\(\((?:[a-z]+\|)*[a-z]+)\)-turn-', rf'\1|{W})-turn-')])
edit('README.md', [(r'(Topic prefixes: (?:`[a-z]+`, )*`[a-z]+`)', rf'\1, `{W}`')])
edit('tests/relay_test.js', [(r"(for \(const t of \['blackwire-a1b2c[^\]]*')\]", rf"\1, '{W}-k3x9q-0a1z']"), (r"(for \(const t of \['saltmarket-turn[^\]]*')\]", rf"\1, '{W}-turn-abcd1234']"), (r"(ok\(WK\.gameOf\('nca-abc'\)[^;]*?)(, 'topics name)", rf"\1 && WK.gameOf('{W}-turn-x') === '{W}'\2")])
