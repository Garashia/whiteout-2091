"""Cut the three faces of the interface down to the characters the game can show.

    python3 web/assets/fonts/subset.py ZenKakuGothicNew_700Bold.ttf ShipporiMincho_700Bold.ttf BarlowSemiCondensed_600SemiBold.ttf

The sources are the OFL files of @expo-google-fonts/zen-kaku-gothic-new,
@expo-google-fonts/shippori-mincho and @expo-google-fonts/barlow-semi-condensed.
Needs fonttools and brotli.
"""
import re
import sys
from pathlib import Path
from fontTools import subset

here = Path(__file__).parent
web = here.parent.parent
latin = set(map(chr, range(0x20, 0x7f))) | set('¥×÷°℃−–—…‘’“”・')
common = latin | set(map(chr, [*range(0x3000, 0x3100), *range(0xff01, 0xff5f)])) | set('→←↑↓▲▼●○◎■□※№')


def cut(source, name, chars, features=('kern', 'palt')):
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = list(features)
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.hinting = False
    font = subset.load_font(source, options)
    tool = subset.Subsetter(options)
    tool.populate(text=''.join(sorted(chars)))
    tool.subset(font)
    subset.save_font(font, here / name, options)
    print(name, len(chars), 'characters', (here / name).stat().st_size, 'bytes')


pages = [(web / 'play.html').read_text(), *(p.read_text() for p in web.glob('*.js'))]
everything = {c for t in pages for c in t if ord(c) > 0x7f}
# Names and headings only: short strings without the points and commas of a sentence.
names = {c for t in pages for a, b in re.findall(r"""['`]([^'`\n]{1,24})['`]|>([^<>\n]{1,24})<""", t) for s in (a or b,) if not re.search('[。、…?！]', s) for c in s if ord(c) > 0x7f}
text, title, figures = sys.argv[1:4]
cut(text, 'text.woff2', common | everything)
cut(title, 'title.woff2', latin | names)
cut(figures, 'num.woff2', latin, ('kern', 'tnum'))
