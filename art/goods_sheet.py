"""Lays the pictures of art/goods.py (and the clothes, photographed in the game) on a few
webp sheets, and writes down in web/goods.js what lies where.

    python3 art/goods_sheet.py GOODS_DIR [CLOTHES_DIR]
"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent.parent
CELL = 168
KINDS = {'drinks': r'can\.', 'food': r'(pan|cafe|men|don|meal|sw|mk)\.', 'boxes': r'eki\.', 'things': r'(gf|bk|gd|fl)\.|badge|parcel|mitten|postcard', 'beauty': r'(lips|cheeks|lids|eyes|hair):'}
found = {p.stem.replace('_', ':', 1) if re.match(r'(lips|cheeks|lids|eyes|hair)_', p.stem) else p.stem: p for p in Path(sys.argv[1]).glob('*.png')}
sheets = {kind: sorted(i for i in found if re.match(rule, i)) for kind, rule in KINDS.items()}
if len(sys.argv) > 2:
    worn = {p.stem.replace('cut_', 'cut:'): p for p in Path(sys.argv[2]).glob('*.png')}
    found.update(worn)
    small = r'(scarf|beret|specs|tote|phones)\.'
    sheets['clothes'] = sorted(i for i in worn if not re.match(small + '|cut:', i))
    sheets['small'] = sorted(i for i in worn if re.match(small, i))
    sheets['cuts'] = sorted(i for i in worn if i.startswith('cut:'))
WHOLE = {'clothes', 'small', 'cuts'}  # These run on beyond the lower edge.


def soften(im):
    """Shadows, which run on beyond the picture, fade out before its edge."""
    a = np.asarray(im, float).copy()
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    near = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h)
    fade = np.clip((near - .01) / .20, 0, 1)
    solid = np.clip((a[..., 3] / 255 - .62) / .3, 0, 1)
    a[..., 3] *= solid + (1 - solid) * fade * fade * (3 - 2 * fade)
    return Image.fromarray(a.astype('uint8'), 'RGBA')


for kind, ids in sheets.items():
    cols = min(8, len(ids))
    im = Image.new('RGBA', (cols * CELL, -(-len(ids) // cols) * CELL))
    for k, i in enumerate(ids):
        a = Image.open(found[i]).convert('RGBA')
        a = (a if kind in WHOLE else soften(a)).resize((CELL, CELL), Image.LANCZOS)
        im.paste(a, (k % cols * CELL, k // cols * CELL))
    out = HERE / f'web/assets/ui/goods-{kind}.webp'
    im.save(out, quality=76, alpha_quality=70, method=6)
    print(out.name, len(ids), im.size, out.stat().st_size)

rows = ',\n'.join(f"  {kind}: '{' '.join(ids)}'" for kind, ids in sheets.items())
(HERE / 'web/goods.js').write_text(f"""// Written by art/goods_sheet.py: what lies where on the sheets of pictures of everything that
// is sold. A sheet is fetched when the first thing on it is shown.
const SHEETS = {{
{rows}
}};
const at = new Map();
for (const [kind, ids] of Object.entries(SHEETS)) {{
  const list = ids.split(' '), cols = Math.min(8, list.length), rows = Math.ceil(list.length / cols);
  list.forEach((id, k) => at.set(id, [kind, k % cols, Math.floor(k / cols), cols, rows]));
}}
/** The picture of a thing as a square element, or null when there is none. */
export function picture(id) {{
  const spot = at.get(id); if (!spot) return null;
  const [kind, x, y, cols, rows] = spot, i = document.createElement('i'); i.className = /clothes|small|cuts/.test(kind) ? 'pic worn' : 'pic';
  Object.assign(i.style, {{aspectRatio: 1, backgroundImage: `url(${{new URL(`./assets/ui/goods-${{kind}}.webp`, import.meta.url).href}})`, backgroundSize: `${{cols * 100}}% ${{rows * 100}}%`, backgroundPosition: `${{cols > 1 ? x / (cols - 1) * 100 : 0}}% ${{rows > 1 ? y / (rows - 1) * 100 : 0}}%`}});
  return i;
}}
""")
