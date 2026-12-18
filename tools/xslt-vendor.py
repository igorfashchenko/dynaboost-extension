#!/usr/bin/env python3
"""Makes src/features/xslt-fix-hook.js: the open-source XSLT polyfill
(npm: xslt-polyfill, BSD-3-Clause) inside DynaBoost's own wrapper
(tools/xslt-fix.template.js).

    npm pack xslt-polyfill@1.0.39        # -> xslt-polyfill-1.0.39.tgz
    python3 tools/xslt-vendor.py xslt-polyfill-1.0.39.tgz

The polyfill goes in as published but for two places, each found by its
shape and changed only when it is there exactly once - a new version that
looks different stops this script instead of giving a wrong file:

  1. its transform (text in, text out) is handed to the wrapper as it
     installs, so the wrapper can make a fragment the way the browser did;
  2. xsl:sort with a language tag the browser does not know (a classic
     stylesheet says lang="$languageName") compares without one, where the
     polyfill gave up and sorted nothing.

Nothing is downloaded by this script and nothing of it runs in the
extension: the package is fetched by hand, the result is a file in src/.
"""
import hashlib
import io
import os
import re
import sys
import tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE = os.path.join(ROOT, 'tools', 'xslt-fix.template.js')
OUT = os.path.join(ROOT, 'src', 'features', 'xslt-fix-hook.js')
VERSION = '1.0.39'  # the version this script was written against


def stop(msg):
    sys.exit('xslt-vendor: ' + msg)


def once(pattern, src, what):
    found = re.findall(pattern, src)
    if len(found) != 1:
        stop('%s: found %d times, wanted once - the polyfill changed, look at it before going on' % (what, len(found)))
    return re.search(pattern, src)


def read(path):
    if path.endswith('.tgz') or path.endswith('.tar.gz'):
        with tarfile.open(path) as t:
            return t.extractfile('package/xslt-polyfill.min.js').read()
    with io.open(path, 'rb') as f:
        return f.read()


def main():
    if len(sys.argv) != 2:
        stop('usage: python3 tools/xslt-vendor.py <xslt-polyfill-%s.tgz | xslt-polyfill.min.js>' % VERSION)
    data = read(sys.argv[1])
    sha = hashlib.sha256(data).hexdigest()
    src = data.decode('utf-8')

    m = once(r'const \w+="(\d+\.\d+\.\d+)";let \w+,\w+;window\.xsltPolyfillVersion=', src, 'the version')
    if m.group(1) != VERSION:
        stop('this is xslt-polyfill %s, the script is for %s - check the two places and VERSION' % (m.group(1), VERSION))

    # 1. The transform, handed to the wrapper (its `raw`).
    call = once(r'\{content:\w+,mimeType:\w+\}=(\w+)\(\w+,this\.#\w+,this\.#\w+,this\.#\w+,!1,!1\)', src, 'the call of the transform in transformToFragment')
    transform = call.group(1)
    inst = once(r'window\.XSLTProcessor=(\w+),window\.xsltPolyfillReady=(\w+)', src, 'the place where the polyfill installs its class')
    src = src[:inst.end()] + ',raw=' + transform + src[inst.end():]

    # 2. xsl:sort: a language tag the browser refuses is left out.
    sort = once(r'(\w)\.localeCompare\((\w),(\w),(\w)\)\}catch\((\w)\)\{return console\.error\("js_collate error:",\5\),0\}', src, 'the comparison of xsl:sort')
    a, b, lang, opts = sort.group(1), sort.group(2), sort.group(3), sort.group(4)
    fixed = '(()=>{try{return %s.localeCompare(%s,%s,%s)}catch(e){return %s.localeCompare(%s,void 0,%s)}})()}catch(%s){return console.error("js_collate error:",%s),0}' % (
        a, b, lang, opts, a, b, opts, sort.group(5), sort.group(5))
    src = src[:sort.start()] + fixed + src[sort.end():]

    with io.open(TEMPLATE, encoding='utf-8') as f:
        template = f.read()
    if template.count('/* @@POLYFILL@@ */') != 1 or template.count('@@VERSION@@') != 1:
        stop('the template has lost its marks')
    note = ('// ---- xslt-polyfill %s (https://github.com/mfreed7/xslt_polyfill, BSD-3-Clause), as published\n'
            '// ---- (sha256 %s) but for the two places tools/xslt-vendor.py names.\n' % (VERSION, sha))
    out = template.replace('/* @@POLYFILL@@ */', note + src.rstrip('\n') + '\n// ---- end of xslt-polyfill').replace('@@VERSION@@', VERSION)
    with io.open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(out)
    print('written %s (%d bytes) from xslt-polyfill %s, sha256 %s' % (os.path.relpath(OUT, ROOT), len(out.encode('utf-8')), VERSION, sha))


if __name__ == '__main__':
    main()
