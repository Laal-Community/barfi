"""The splash's self-hosted fonts (public/fonts/splash/): tiny subsets holding only the letters the splash shows, so they
arrive with the page (preloaded in index.html, font-display: block) and the splash never flashes a fallback font.

  splash-vazirmatn-800.woff2  the wordmark (Vazirmatn ExtraBold)        SIL OFL 1.1, github.com/rastikerdar/vazirmatn
  splash-vazirmatn-400.woff2  the tagline (Vazirmatn Regular)
  splash-inter-600.woff2      "BARFI" (Inter SemiBold)                  SIL OFL 1.1, github.com/rsms/inter
  splash-inter-500.woff2      the footer (Inter Medium)

The text is read from index.html (.sp-name, .sp-tag, .sp-latin, .sp-made), so after changing any of it, run again:
  python3 art3d/splash/make_splash_fonts.py           (from the repo root; needs: pip install fonttools brotli)
Source fonts are downloaded from github.com/google/fonts (ofl/vazirmatn, ofl/inter).
"""
import os, re, sys, tempfile, urllib.request
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'fonts', 'splash')
GF = 'https://github.com/google/fonts/raw/main/ofl/'
SRC = {'vazirmatn': GF + 'vazirmatn/Vazirmatn%5Bwght%5D.ttf', 'inter': GF + 'inter/Inter%5Bopsz,wght%5D.ttf'}

html = open(os.path.join(ROOT, 'index.html'), encoding='utf8').read()
splash = html[html.index('<div id="splash"'):html.index('<!-- Shown until the app starts')]
def text_of(cls):
    m = re.search(r'class="%s"[^>]*>(.*?)</(?:p|span)>\s*(?:<|$)' % cls, splash, re.S)
    if not m: sys.exit('no .%s in index.html' % cls)
    return re.sub(r'<[^>]+>', '', m.group(1))
name, tag, latin, made = text_of('sp-name'), text_of('sp-tag'), text_of('sp-latin'), text_of('sp-made')
made = made.replace('\u2764', '').replace('\ufe0f', '')      # the heart is the system's emoji

tmp = tempfile.mkdtemp()
def fetch(k):
    p = os.path.join(tmp, k + '.ttf'); urllib.request.urlretrieve(SRC[k], p); return p

def sub(src, txt, out, feats, wght=None, **axes):
    f = TTFont(src)
    if wght: f = instancer.instantiateVariableFont(f, {'wght': wght, **axes}, updateFontNames=False)
    o = subset.Options(); o.layout_features = feats; o.flavor = 'woff2'; o.name_IDs = [0, 1, 2, 3, 4, 5, 6]; o.hinting = False; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(text=txt + ' '); s.subset(f); f.flavor = 'woff2'; f.save(os.path.join(OUT, out))
    print(out, os.path.getsize(os.path.join(OUT, out)), 'bytes:', repr(txt))

os.makedirs(OUT, exist_ok=True)
vz = fetch('vazirmatn')
sub(vz, name, 'splash-vazirmatn-800.woff2', ['*'], 800)            # all shaping features: Persian letters join
sub(vz, tag + '\u200c', 'splash-vazirmatn-400.woff2', ['*'], 400)
it = fetch('inter')
sub(it, latin, 'splash-inter-600.woff2', ['kern'], 600, opsz=14)
sub(it, made, 'splash-inter-500.woff2', ['kern'], 500, opsz=14)
