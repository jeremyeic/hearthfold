#!/usr/bin/env python3
"""The website without internet, and what an update downloads: offline.py. Works on a copy with a build of its own, so the real build isn't touched.
Cards whose picture isn't painted yet get a plain stand-in there."""
import functools, glob, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, time
from collections import Counter
from PIL import Image
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = tempfile.mkdtemp(prefix='hf-offline-'); fails = []; hits = Counter()
shutil.copytree(os.path.join(R, 'src'), os.path.join(T, 'src')); shutil.copy(os.path.join(R, 'build.py'), T); [shutil.copy(f, T) for f in glob.glob(os.path.join(R, '*-*.webp'))]
for i in re.findall(r"id:'(\w\w)'", open(os.path.join(R, 'src', 'cards.js'), encoding='utf-8').read())[:40]:
    f = os.path.join(T, f'card-{i}.webp'); os.path.exists(f) or Image.new('RGB', (320, 240), '#a86').save(f)
build = lambda v: subprocess.run([sys.executable, 'build.py'], cwd=T, env={**os.environ, 'HF_DRAFT': '1', 'HF_VERSION': v}, check=True, stdout=subprocess.DEVNULL); build('one'); ALL = len(glob.glob(os.path.join(T, '*-*.webp')))
def check(n, ok, d=''): print(('ok   ' if ok else 'FAIL ') + n + ('' if ok else f'  {d}'), flush=True); ok or fails.append(n)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self): hits[self.path.lstrip('/')] += 1; super().do_GET()
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
def serve(port=0): s = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=T)); threading.Thread(target=s.serve_forever, daemon=True).start(); return s
srv = serve(); port = srv.server_address[1]; U = f'http://127.0.0.1:{port}/index.html'; KEPT = "caches.open('hearthfold-pics').then(c=>c.keys()).then(k=>k.map(r=>r.url.split('/').pop()))"; pics = lambda: [k for k in hits if '.webp' in k for _ in range(hits[k])]
def until(f, secs=120):
    end = time.time() + secs
    while time.time() < end and not f(): pg.wait_for_timeout(400)
PLAY = "() => { const X=__HF, L=X.legal().filter(c => !'xX'.includes(c[0])); X.act(L[(X.S.v*7)%L.length]); }"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=metal']); c = b.new_context(viewport={'width': 393, 'height': 852}, has_touch=True, reduced_motion='reduce'); c.add_init_script('window.HF_SW=1'); errs = []
    c.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort()); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    pg.goto(U); pg.wait_for_function("navigator.serviceWorker&&navigator.serviceWorker.controller", timeout=30000); pg.reload(); until(lambda: len(ev(KEPT)) >= ALL); check(f'all {ALL} pictures are kept', len(ev(KEPT)) == ALL, len(ev(KEPT))); top = max(Counter(pics()).values(), default=0); check('each was fetched only a few times at most', top <= 3, top)
    srv.shutdown(); srv.server_close(); pg.reload(); pg.wait_for_timeout(1500); check('the page opens with the server gone', pg.locator('[data-act=start]').count() == 1); ev("() => { __HF.prefs.fast=true; }"); pg.locator('[data-act=start]').tap()
    for _ in range(14): pg.wait_for_function("__HF.S&&(__HF.S.over||(__HF.V===__HF.S&&!__HF.playing&&__HF.legal().length))", timeout=60000); ev(PLAY)
    check('a game goes on without internet', ev("__HF.G.moves.length") > 14); last = sorted(k for k in ev(KEPT) if k.startswith('card-'))[-1]; ok = ev("u => new Promise(r => { const i=new Image(); i.onload=() => r(i.naturalWidth>50); i.onerror=() => r(false); i.src=u; })", last); check('a picture nobody has looked at yet shows', ok, last)
    # an update: a new page, one changed picture
    f = os.path.join(T, last.split('?')[0]); Image.new('RGB', (320, 240), '#357').save(f); build('two'); hits.clear(); srv = serve(port); gid = ev("__HF.G.gid"); n = ev("__HF.G.moves.length")
    pg.reload(); pg.wait_for_timeout(2500); pg.reload(); until(lambda: any(k.startswith(last.split('?')[0]) and k != last for k in ev(KEPT)), 60); pg.wait_for_timeout(1200); k = ev(KEPT)
    check('after an update only the changed picture is downloaded', len(set(pics())) == 1, pics()[:5]); check('and its old one is gone', len(k) == ALL and sum(q.startswith(last.split('?')[0]) for q in k) == 1, [len(k), ALL]); check('the game goes on in the new version', ev("__HF.G&&__HF.G.gid") == gid and ev("__HF.G.moves.length") >= n); OLD = "caches.keys().then(k => k.filter(z => z.startsWith('hearthfold-')&&z!=='hearthfold-pics'))"; until(lambda: len(ev(OLD)) == 1, 20); check('old copies of the page are cleared away', len(ev(OLD)) == 1, ev(OLD))
    check('no page errors', not errs, errs[:4]); b.close()
shutil.rmtree(T); print('all passed' if not fails else f'{len(fails)} failed'); sys.exit(bool(fails))
