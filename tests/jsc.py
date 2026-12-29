"""Run engine files and a test script in macOS's own JavaScript engine (there is no Node on this Mac). jsc.run([files], args) -> exit code"""
import os, subprocess, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
RULES = ['src/places.js', 'src/cards.js', 'src/engine.js', 'src/proto.js', 'src/deep.js', 'src/guide.js', 'src/lessons.js']
def run(files, args=(), rules=RULES):
    parts = [open(os.path.join(ROOT, f), encoding='utf-8').read() for f in [*rules, *files] if os.path.exists(os.path.join(ROOT, f))]
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as t: t.write('const ARGS=' + repr([str(a) for a in args]) + ';\n' + '\n'.join(parts))
    try: return subprocess.call([JSC, t.name])
    finally: os.unlink(t.name)
if __name__ == '__main__': sys.exit(run([sys.argv[1]], sys.argv[2:]))
