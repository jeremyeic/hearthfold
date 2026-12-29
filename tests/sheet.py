#!/usr/bin/env python3
"""Put pictures from shots/ side by side: sheet.py out.png in1.png in2.png ..."""
import os, sys
from PIL import Image
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots'); ims = [Image.open(os.path.join(R, f)).convert('RGB') for f in sys.argv[2:]]
H = max(i.height for i in ims); W = sum(i.width + 10 for i in ims); o = Image.new('RGB', (W, H), '#888'); x = 0
for i in ims: o.paste(i, (x, 0)); x += i.width + 10
o.save(os.path.join(R, sys.argv[1]))
