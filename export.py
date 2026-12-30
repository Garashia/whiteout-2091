"""Export the 3D page and an offline Classic page with local named ES modules."""
import re
from pathlib import Path

web = Path('web')
imports = re.compile(r"""^import\s+\{([^{}]+)\}\s+from\s+['"]\./([\w-]+\.js)['"];""", re.M)
exports = re.compile(r'^export (?:const|let|var|function|class) (\w+)', re.M)


def classic_bundle():
    # Keep module-private names scoped. Several station builders deliberately
    # use the same names for distinct palettes, labels and helper functions.
    modules = {}
    source = []
    visiting = set()

    def include(name):
        if name in modules:
            return modules[name]
        if name in visiting:
            raise ValueError('Circular Classic import in ' + name)
        visiting.add(name)

        def dependency(match):
            bindings = re.sub(r'\s+as\s+', ': ', match[1])
            return 'const {' + bindings + '} = ' + include(match[2]) + ';'

        code = imports.sub(dependency, (web / name).read_text())
        names = exports.findall(code)
        code = exports.sub(lambda m: m[0].removeprefix('export '), code)
        if re.search(r'^(?:import|export)\s', code, re.M):
            raise ValueError('Unsupported Classic module syntax in ' + name)
        var = 'module' + str(len(modules))
        modules[name] = var
        visiting.remove(name)
        source.append(f'// {name}\nconst {var} = (() => {{\n{code}\nreturn {{{", ".join(names)}}};\n}})();')
        return var

    entry = include('game.js')
    source.append(entry + '.start();')
    return '\n'.join(source)


script = '<script type="module">'
head = Path('classic.html').read_text().split(script)[0]
Path('classic.html').write_text(head + script + '\n' + classic_bundle() + '\n</script></body></html>\n')
Path('index.html').write_text((web / 'play.html').read_text().replace('./city.js', './web/city.js').replace('url(./assets/', 'url(./web/assets/'))
