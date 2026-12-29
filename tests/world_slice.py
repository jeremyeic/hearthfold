#!/usr/bin/env python3
"""The first slice for showing: one croft and the valley, by day and on a hearth-night, on a phone and on a tablet. -> shots/world-slice-*.png"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world_shots import shoot
shoot([(f'slice-{v}-{t}', w, h, k, f'view={v}&t=12' + ('&night=1' if t == 'night' else '')) for w, h, k in ((393, 852, 2), (1180, 820, 1)) for v in ('croft', 'valley') for t in ('day', 'night')] + [('slice-smithy-night', 393, 852, 1, 'view=place:k&t=12&night=1')])
