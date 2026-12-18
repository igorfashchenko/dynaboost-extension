"""A feature file with its inner functions reachable: the names given are put
on window.__t right before the closing of its IIFE, nothing else changes.

    python3 tools/harness/expose.py src/features/flow-run-export.js buildHtml payloadOf > out.js
"""
import sys

src = open(sys.argv[1], encoding='utf-8').read()
names = sys.argv[2:]
i = src.rindex('})();')
line = '  window.__t = { ' + ', '.join('%s: typeof %s === "undefined" ? undefined : %s' % (n, n, n) for n in names) + ' };\n'
sys.stdout.write(src[:i] + line + src[i:])
