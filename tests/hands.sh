#!/bin/sh
# Games by touch, with every option, at several sizes. Through the queue the sessions on this Mac share.
cd "$(dirname "$0")/.." && Y=../games-ios/.venv/bin/python; F=0
for a in "1 393x852 191 3" "1 360x640 63 2" "1 852x393 31 2" "1 1180x820 159 4" "1 466x678 64 1"; do echo "== $a"; $Y tests/hand.py $a ${1:-1} || F=1; done; exit $F
