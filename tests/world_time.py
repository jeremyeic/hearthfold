#!/usr/bin/env python3
"""How long a picture takes, and the longest time the page stands still while the valley is made.
Run: ../games-ios/.venv/bin/python tests/world_time.py [WxH] [scale]      CPU ms: our own code and three.js. GPU ms: the card's own clock. Medians of 90.
dirty=1: the shadows taken anew for every picture, which only happens while something grows. WORLD_JS=<file> times another copy."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world_shots import serve, swap
from playwright.sync_api import sync_playwright
JS = """async () => { const W = WD, gl = W._t.renderer().getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), cpu = [], gpu = [], wait = () => new Promise(r => requestAnimationFrame(r)); W.pause(true); W._t.draw(); await wait();
  for (let i = 0; i < 90; i++) { const q = ext && gl.createQuery(); if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q); const t = performance.now(); W._t.step(.016); if (location.search.includes('dirty')) W._t.dirty(); W._t.draw(); cpu.push(performance.now() - t); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); for (let k = 0; k < 40 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await wait(); if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } else await wait(); }
  const m = L => { L.sort((a, b) => a - b); return L.length ? +L[L.length >> 1].toFixed(2) : null; }, low = L => L.length ? +L[Math.floor(L.length * .1)].toFixed(2) : null, i = W._t.info.render; const s0 = performance.now(); W.sync(NOW, {quiet: true}); const s1 = performance.now() - s0; W.pause(false); return {cpu: m(cpu), cpu10: low(cpu), gpu: m(gpu), gpu10: low(gpu), calls: i.calls, tris: i.triangles, sync: +s1.toFixed(1), built: Math.round(W._t.stat.built), step: Math.round(W._t.stat.step), long: LONG.map(v => Math.round(v)), steps: JSON.stringify(W._t.stat.steps), jobs: JSON.stringify(W._t.stat.jobs)}; }"""
if __name__ == '__main__':
    w, h = map(int, (sys.argv[1] if len(sys.argv) > 1 else '393x852').split('x')); scale = float(sys.argv[2]) if len(sys.argv) > 2 else 2; url = serve(); print('load', os.getloadavg())
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True)
        for q in ('view=croft', 'view=croft&night=1', 'view=valley', 'view=valley&n=6&x=127&moon=12', 'view=croft&dirty=1', 'view=croft&gfx=low', 'view=valley&gfx=low'):
            g = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale).new_page(); swap(g); g.on('pageerror', lambda e: print('ERR', str(e)[:300])); g.add_init_script("self.LONG = []; new PerformanceObserver(l => { for (const e of l.getEntries()) LONG.push(e.duration); }).observe({type: 'longtask', buffered: true});"); g.goto(url + '?' + q); g.wait_for_function('self.READY!==undefined', timeout=60000); g.evaluate('READY'); g.wait_for_timeout(900); print(q, g.evaluate(JS), flush=True); g.close()
        b.close()
