"""Run station walking surveys and mark unexpected paths for review."""
import argparse
from collections import defaultdict, deque
import json
import math
from pathlib import Path
import subprocess
import sys

from nav_view import render_html, render_suite, validate
from objects import generated, findings, read, create, dumps

HERE = Path(__file__).resolve().parent
PRESETS = ('link', 'transfer', 'arcade')


def tree(graph):
    parents = {0: None}
    queue = deque([0])
    while queue:
        i = queue.popleft()
        for j in graph[i]:
            if j not in parents:
                parents[j] = i
                queue.append(j)
    return parents


def nearby_solids(items, bounds):
    """Index visible solid boxes in 4 m bins. Ignore signs and rotated beams."""
    x0, z0, x1, z1 = bounds
    bins = defaultdict(list)
    for o in items:
        if o['kind'] == 'terminal':
            if o['batch'].startswith('panel'):
                continue
        elif o['kind'] != 'world' or o['batch'] not in ('blocks', 'trims'):
            continue
        if any(o.get(key) for key in ('extra', 'rx', 'ry', 'rz')):
            continue
        # Clip the search to this survey, including a narrow torso margin.
        x, z = o['x'], o['z']
        w, d = o['w']/2+.10, o['d']/2+.10
        if x+w < x0 or x-w > x1 or z+d < z0 or z-d > z1:
            continue
        for i in range(math.floor(max(x0, x-w)/4), math.floor(min(x1, x+w)/4)+1):
            for j in range(math.floor(max(z0, z-d)/4), math.floor(min(z1, z+d)/4)+1):
                bins[i, j].append(o)
    return bins


def audit(doc, items, maximum=20):
    """Keep explicit rules separate from warnings inferred from sampled data."""
    validate(doc)
    nodes = doc['nodes']
    if not nodes or nodes[0] != doc['start']:
        raise ValueError('No matching start node')
    forward, backward = defaultdict(list), defaultdict(list)
    for i, j in doc['edges']:
        forward[i].append(j)
        backward[j].append(i)
    parents = tree(forward)
    if len(parents) != len(nodes):
        raise ValueError('Graph contains nodes inaccessible from its start')
    returns = tree(backward) if doc['summary']['complete'] else None
    boxes = nearby_solids(items, doc['bounds'])
    counts = defaultdict(int)
    examples = defaultdict(list)
    seen = set()

    def flag(reason, i, title, *, via=None, piece=None, jump=None):
        counts[reason] += 1
        x, y, z = nodes[i]
        group = reason, math.floor(x/3), math.floor(y/2), math.floor(z/3)
        if group in seen or len(examples[reason]) >= maximum:
            return
        seen.add(group)
        path = []
        current = i if via is None else via
        while current is not None:
            path.append(nodes[current])
            current = parents[current]
        path.reverse()
        if via is not None:
            path.append(nodes[i])
        check = dict(kind='review', status='review', reason=reason, name=title,
                     node=i, box=[x-.28,y-.12,z-.28,x+.28,y+.12,z+.28], path=path)
        if piece:
            check['objectId'] = piece
        if jump is not None:
            check['maxFrameDelta'] = jump
        examples[reason].append(check)

    for move in sorted(doc.get('transitions', []), key=lambda x:-x['maxFrameDelta']):
        delta = move['maxFrameDelta']
        flag('heightChange', move['to'], f'急な段差 / Step {delta:.3f} m',
             via=move['from'], jump=delta)
    counts['heightChange'] = doc['summary']['abrupt']
    for i, (x, y, z) in enumerate(nodes):
        if returns is not None and i not in returns:
            flag('noWayBack', i, '範囲内の帰路なし / No return in survey')
        for o in boxes[math.floor(x/4), math.floor(z/4)]:
            if (abs(o['x']-x) < o['w']/2+.10 and abs(o['z']-z) < o['d']/2+.10 and
                    y+1.78 > o['y']-o['h']/2 and y+.35 < o['y']+o['h']/2):
                flag('solidOverlap', i, '形状と重なる / Overlap ' + o['id'], piece=o['id'])
                break
    # Round-robin across categories, so a long stair cannot hide other warnings.
    warnings = []
    for k in range(maximum):
        for group in examples.values():
            if k < len(group) and len(warnings) < maximum:
                warnings.append(group[k])
    doc['checks'].extend(warnings)
    doc['summary']['review'] = {key: counts[key] for key in ('heightChange', 'noWayBack', 'solidOverlap')}
    if returns is None:
        doc['summary']['review']['noWayBack'] = None
    doc['summary']['examples'] = len(warnings)
    return doc


def run(args):
    folder = Path(args.out)
    cfg = read(args.station) if args.station else None
    if args.station and not isinstance(cfg, dict):
        raise ValueError('expected a station JSON object')
    # Never overwrite an old report or any input data.
    folder.mkdir(parents=True, exist_ok=False)
    items = generated(cfg)
    spots = [o for o in items if o['kind'] == 'spot']
    problems = list(findings(spots))
    result = dict(schema='whiteout.qa.v1', station='custom' if cfg is not None else 'default',
                  starts=len(spots), startIssues=problems, surveys={})
    failed, unknown, reviews = bool(problems), False, False
    surveys = {}
    for preset in args.preset or PRESETS:
        cmd = ['node', str(HERE/'nav-probe.mjs'), '--preset', preset, '--step', str(args.step)]
        if args.station:
            cmd.extend(['--station', args.station])
        proc = subprocess.run(cmd, capture_output=True, encoding='utf-8', timeout=180)
        if proc.returncode == 2 and proc.stderr.strip() == 'Blocked or off-floor start':
            failed = True
            result['surveys'][preset] = dict(complete=False, visited=0, error=proc.stderr.strip())
            continue
        if proc.returncode not in (0, 1, 3):
            raise ValueError(proc.stderr.strip() or f'probe returned {proc.returncode}')
        doc = audit(json.loads(proc.stdout), items)
        surveys[preset] = doc
        summary = doc['summary']
        failed |= bool(summary['failures'])
        unknown |= bool(summary['unknown']) or not summary['complete']
        reviews |= any(summary['review'].values())
        create(folder/(preset+'.json'), doc)
        with (folder/(preset+'.html')).open('x', encoding='utf-8') as f:
            f.write(render_html(doc))
        result['surveys'][preset] = summary
    result['status'] = ('fail' if failed else 'incomplete' if unknown else
                        'review' if reviews else 'pass')
    create(folder/'summary.json', result)
    (folder/'index.html').write_text(render_suite(result, surveys), encoding='utf-8')
    print(dumps(result))
    return 1 if failed else 3 if unknown else 4 if reviews and args.strict else 0


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, help='new directory for JSON and HTML reports')
    parser.add_argument('--preset', choices=PRESETS, action='append', help='repeat to select a subset')
    parser.add_argument('--station', help='exported station configuration')
    parser.add_argument('--step', type=float, default=1, help='sampling interval in metres (0.25–2)')
    parser.add_argument('--strict', action='store_true', help='also exit 4 for heuristic warnings')
    options = parser.parse_args()
    if not .25 <= options.step <= 2 or len(set(options.preset or [])) != len(options.preset or []):
        parser.error('invalid step or repeated preset')
    try:
        sys.exit(run(options))
    except (ValueError, OSError, KeyError, TypeError, subprocess.TimeoutExpired) as exc:
        print(dumps({'error': str(exc)}), file=sys.stderr)
        sys.exit(2)
