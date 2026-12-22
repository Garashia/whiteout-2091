"""Inspect the generated city and stage station props in a new editor JSON file."""
import argparse
import collections
import json
import math
from pathlib import Path
import subprocess
import sys

BRIDGE = Path(__file__).with_name('catalog.mjs')
KINDS = ('building', 'streetCollider', 'tree', 'world', 'collider', 'surface',
         'terminal', 'note', 'fixture', 'lift', 'prop', 'spot')


def finite(value):
    number = float(value)
    if not math.isfinite(number):
        raise ValueError('non-finite coordinate')
    return number


def dumps(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def create(path, value):
    content = dumps(value) + '\n'
    with Path(path).open('x', encoding='utf-8') as f:
        f.write(content)


def generated(station, kind=None, config_only=False):
    request = {'station': station, 'kind': kind, 'configOnly': config_only}
    result = subprocess.run(['node', str(BRIDGE)], input=dumps(request), capture_output=True,
                            encoding='utf-8', timeout=60)
    if result.returncode:
        raise ValueError(result.stderr[-1200:] or 'catalog failed')
    return json.loads(result.stdout)


def select(rows, args):
    if args.y and args.y[0] > args.y[1]:
        raise ValueError('expected --y MIN MAX')
    if args.near and args.near[2] < 0:
        raise ValueError('radius must be non-negative')
    for row in rows:
        if args.near:
            x, z, radius = args.near
            if math.hypot(x-row['x'], z-row['z']) > radius:
                continue
        if args.y:
            low, high = args.y
            if not low <= row['y'] <= high:
                continue
        if args.search and args.search.casefold() not in dumps(row).casefold():
            continue
        yield row


def indexed(rows):
    result = {}
    for row in rows:
        key = row['id']
        if not isinstance(key, str) or key in result:
            raise ValueError(f'invalid or duplicate id {key!r}')
        result[key] = row
    return result


def findings(rows):
    seen = {}
    for row in rows:
        if row['kind'] == 'spot':
            if not row['clear'] or abs(row['supportY']-row['y']) > .06:
                yield {'check': 'spawn', 'object': row}
        else:
            # Report exact coincident records only. Different levels, materials
            # and oriented beams must not be flagged by matching centres alone.
            key = json.dumps({k: v for k, v in row.items() if k != 'id'}, sort_keys=True)
            if key in seen:
                yield {'check': 'duplicate', 'also': seen[key], 'object': row}
            else:
                seen[key] = row['id']


def changes(before, after):
    for key in sorted(before.keys() | after.keys()):
        a, b = before.get(key), after.get(key)
        if a != b:
            yield {'change': 'added' if a is None else 'removed' if b is None else 'changed',
                   'id': key, 'before': a, 'after': b}


def edit(station, args):
    if args.command == 'config':
        return generated(None, config_only=True)
    # Require an export that round-trips. Silently dropping unknown fields or
    # normalising unrelated values makes it hard to review a placement change.
    if generated(station, config_only=True) != station:
        raise ValueError('expected a complete, current station editor export')
    props = station['customProps']
    if args.index is not None and not 0 <= args.index < len(props):
        raise ValueError('unknown prop index')
    if args.command == 'remove':
        props.pop(args.index)
    else:
        if args.index is None:
            props.append({'color': station['accent'], 'label': '', 'type': args.type})
        prop = props[-1 if args.index is None else args.index]
        prop.update(zip(('x','y','z'),args.at))
        for name in ('type','label','color'):
            if getattr(args, name) is not None:
                prop[name] = getattr(args, name)
    if generated(station, config_only=True) != station:
        raise ValueError('editor would change this prop; check coordinates, label, colour and count')
    return station


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    commands = p.add_subparsers(dest='command', required=True)
    for name in ['list','show','audit','snapshot','diff','config','put','remove']:
        sub = commands.add_parser(name)
        if name != 'config':
            sub.add_argument('--station', required=name in ('put','remove'), metavar='FILE')
        if name in ('config','put','remove','snapshot'):
            sub.add_argument('--out', required=True, help='create a new file')
        if name in ('put','remove'):
            sub.add_argument('--index', type=int, required=name=='remove',
                             help='zero-based prop index, omit to append')
        if name == 'put':
            sub.add_argument('--at', type=finite, nargs=3, required=True, metavar=('X','Y','Z'))
            sub.add_argument('--type', choices=('kiosk','bench','holo','pillar'))
            sub.add_argument('--label')
            sub.add_argument('--color')
        if name == 'show':
            sub.add_argument('id')
        if name == 'diff':
            sub.add_argument('before', help='objects.py snapshot')
        if name in ('list','audit','snapshot'):
            sub.add_argument('--kind', choices=KINDS)
            sub.add_argument('--near', type=finite, nargs=3, metavar=('X','Z','RADIUS'))
            sub.add_argument('--y', type=finite, nargs=2, metavar=('MIN','MAX'))
            sub.add_argument('--search')
        if name in ('list','audit','diff'):
            sub.add_argument('--limit', type=int, default=25)
            sub.add_argument('--offset', type=int, default=0)
    return p


def run(args):
    cmd = args.command
    station = read(args.station) if getattr(args, 'station', None) else None
    if getattr(args, 'station', None) and not isinstance(station, dict):
        raise ValueError('expected station JSON object')
    if cmd in ('config','put','remove'):
        if cmd == 'put' and args.index is None and args.type is None:
            raise ValueError('--type required for a new prop')
        result = edit(station, args)
        create(args.out, result)
        return {'created': args.out, 'props': result['customProps']}
    if cmd == 'show':
        kind = args.id.split(':', 1)[0]
        item = indexed(generated(station, kind)).get(args.id)
        if item is None:
            raise ValueError('unknown object id')
        return item
    if cmd == 'diff':
        snap = read(args.before)
        if not isinstance(snap, dict) or snap.get('schema') != 'whiteout.objects.v1':
            raise ValueError('expected an objects.py snapshot')
        args.kind, args.near, args.y, args.search = (snap['filter'][k] for k in
                                                     ('kind','near','y','search'))
    query = {k: getattr(args,k) for k in ('kind','near','y','search')}
    rows = list(select(generated(station, args.kind), args))
    after = indexed(rows)
    counts = collections.Counter(row['kind'] for row in rows)
    if cmd == 'snapshot':
        create(args.out, {'schema': 'whiteout.objects.v1', 'filter': query, 'objects': rows})
        return {'created': args.out, 'count': len(rows), 'byKind': counts}
    if cmd == 'audit':
        rows = list(findings(rows))
    if cmd == 'diff':
        rows = list(changes(indexed(snap['objects']), after))
    if args.limit < 0 or args.offset < 0:
        raise ValueError('pagination must be non-negative')
    return {'count': len(rows), 'selectedByKind': counts, 'offset': args.offset,
            'items': rows[args.offset:args.offset+args.limit]}


if __name__ == '__main__':
    try:
        print(dumps(run(parser().parse_args())))
    except (ValueError, KeyError, TypeError, IndexError, OSError, subprocess.TimeoutExpired) as error:
        print(dumps({'error': str(error)}), file=sys.stderr)
        sys.exit(2)
