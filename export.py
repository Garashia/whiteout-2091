from pathlib import Path
p=Path('web')
Path('index.html').write_text((p/'play.html').read_text().replace('./city.js','./web/city.js'))
