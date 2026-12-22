import re
from pathlib import Path

p = Path('web')
Path('index.html').write_text((p / 'play.html').read_text().replace('./city.js', './web/city.js'))

def strip_esm(code):
    code = re.sub(r'^\s*import\s+[\s\S]*?\s+from\s+[\'"][^\'"]+[\'"];\s*$', '', code, flags=re.M)
    code = re.sub(r'\bexport\s+(const|let|var|function|class)\b', r'\1', code)
    return code

bundle = "\n".join([
    strip_esm((p / 'engine.js').read_text()),
    strip_esm((p / 'map.js').read_text()),
    strip_esm((p / 'station.js').read_text()),
    strip_esm((p / 'interiors.js').read_text()),
    strip_esm((p / 'game.js').read_text()),
    "start();"
])

head = Path('classic.html').read_text().split('<script type="module">')[0]
Path('classic.html').write_text(head + '<script type="module">\n' + bundle + '\n</script></body></html>\n')
