"""Cut the two sign faces down to the characters the game can show.

    python3 web/assets/fonts/subset.py ZenMaruGothic_700Bold.ttf DotGothic16_400Regular.ttf

The sources are the OFL files of @expo-google-fonts/zen-maru-gothic and
@expo-google-fonts/dotgothic16. Needs fonttools and brotli.
"""
import sys
from pathlib import Path
from fontTools import subset

here = Path(__file__).parent
web = here.parent.parent
common = set(map(chr, [*range(0x20, 0x7f), *range(0x3000, 0x3100), *range(0xff01, 0xff5f)])) | set('¥×÷°℃−–—…‘’“”・→←↑↓▲▼●○◎■□※№')


def cut(source, name, chars):
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['kern', 'vert', 'vrt2', 'palt']
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    font = subset.load_font(source, options)
    tool = subset.Subsetter(options)
    tool.populate(text=''.join(sorted(chars)))
    tool.subset(font)
    subset.save_font(font, here / name, options)
    print(name, len(chars), 'characters', (here / name).stat().st_size, 'bytes')


def used(*names):
    return {c for n in names for c in (web / n).read_text() if ord(c) > 0x7f}


signs, dots = sys.argv[1:3]
cut(signs, 'sign.woff2', common | used('play.html', *(p.name for p in web.glob('*.js'))))
cut(dots, 'dots.woff2', common | used('play.html', *(p.name for p in web.glob('*.js'))))
