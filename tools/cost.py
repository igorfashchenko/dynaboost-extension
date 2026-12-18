"""What the extension costs a page: for each group of content scripts in
manifest.json, the sites it runs on, the bytes it loads, and per file what
it sets up at load - observers, timers, storage reads, fetch hooks.

    python3 tools/cost.py            every group
    python3 tools/cost.py core.js    the files whose path contains this

The counts are of the words in the source (new MutationObserver, setInterval,
chrome.storage.*.get, window.fetch =), wherever they are - a measure of how
much a file does at all, not of what runs at load. Read-only.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

COUNTS = [
    ('observers', re.compile(r'new MutationObserver\b')),
    ('intervals', re.compile(r'\bsetInterval\s*\(')),
    ('timeouts', re.compile(r'\bsetTimeout\s*\(')),
    ('storage reads', re.compile(r'chrome\.storage\.(local|sync|session)\.get\b')),
    ('listeners', re.compile(r'\.addEventListener\s*\(')),
    ('fetch hooks', re.compile(r'\b(window\.)?fetch\s*=')),
    ('registers', re.compile(r'DynaBoost\.register\s*\(')),
]


def kb(n):
    return '%d KB' % round(n / 1024)


def row(f):
    s = open(f, encoding='utf-8').read()
    return [len(s.encode('utf-8'))] + [len(r.findall(s)) for _, r in COUNTS]


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    m = json.load(open('manifest.json'))
    head = ['file', 'bytes'] + [n for n, _ in COUNTS]
    for i, cs in enumerate(m.get('content_scripts', [])):
        files = [f for f in cs.get('js', []) + cs.get('css', []) if only in f]
        if not files:
            continue
        print('\n== group %d: %s%s' % (i + 1, ', '.join(cs.get('matches', [])), ' (all frames)' if cs.get('all_frames') else ''))
        print('   world %s, %s' % (cs.get('world', 'ISOLATED'), cs.get('run_at', 'document_idle')))
        rows = []
        for f in files:
            if not os.path.isfile(f):
                print('   missing: ' + f)
                continue
            rows.append([f] + row(f))
        js = sum(r[1] for r in rows if r[0].endswith('.js'))
        css = sum(r[1] for r in rows if r[0].endswith('.css'))
        print('   %s of script, %s of style, %d files' % (kb(js), kb(css), len(rows)))
        rows.sort(key=lambda r: -r[1])
        width = max(len(r[0]) for r in rows)
        print('   ' + head[0].ljust(width) + ''.join(h.rjust(15) for h in head[1:]))
        for r in rows:
            cells = [kb(r[1])] + [str(c) if c else '·' for c in r[2:]]
            print('   ' + r[0].ljust(width) + ''.join(c.rjust(15) for c in cells))
        tot = ['total'] + [sum(r[k] for r in rows) for k in range(1, len(head))]
        print('   ' + tot[0].ljust(width) + kb(tot[1]).rjust(15) + ''.join(str(c).rjust(15) for c in tot[2:]))


main()
