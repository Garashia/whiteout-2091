"""Checks for the offline walking survey runner."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

TOOLS = Path(__file__).resolve().parents[1] / 'tools'
sys.path.insert(0, str(TOOLS))
from map_qa import audit


def sample():
    return dict(schema='whiteout.nav.v1', bounds=[0, 0, 2, 0], step=1, start=[0, 0, 0],
                nodes=[[0, 0, 0], [1, 0, 0], [2, .8, 0]],
                edges=[[0, 1], [1, 0], [1, 2]], triangles=[], checks=[],
                transitions=[{'from': 1, 'to': 2, 'maxFrameDelta': .8}],
                summary=dict(complete=True, abrupt=1))


class MapQA(unittest.TestCase):
    def test_witnesses(self):
        box = dict(id='test', kind='terminal', batch='metal', x=1, y=1, z=0, w=.2, h=1, d=.5)
        data = audit(sample(), [dict(box, batch='panelA', x=0), dict(box, x=2, ry=1),
                                dict(box, x=2, y=10), box])
        self.assertEqual(data['summary']['review'], dict(heightChange=1, noWayBack=1, solidOverlap=1))
        checks = {c['reason']: c for c in data['checks']}
        self.assertTrue(all(c['status'] == 'review' for c in checks.values()))
        self.assertEqual(checks['solidOverlap']['objectId'], 'test')
        self.assertEqual(checks['solidOverlap']['path'], data['nodes'][:2])
        self.assertEqual(checks['noWayBack']['path'], data['nodes'])
        self.assertEqual(checks['heightChange']['path'], data['nodes'])
        self.assertEqual(checks['heightChange']['maxFrameDelta'], .8)

    def test_partial_survey_leaves_returns_unknown(self):
        graph = sample()
        graph['summary']['complete'] = False
        data = audit(graph, [])
        self.assertIsNone(data['summary']['review']['noWayBack'])
        self.assertEqual([c['reason'] for c in data['checks']], ['heightChange'])

    def test_broken_graph(self):
        with self.assertRaisesRegex(ValueError, 'inaccessible'):
            audit(dict(sample(), edges=[[1, 2]]), [])
        with self.assertRaisesRegex(ValueError, 'start'):
            audit(dict(sample(), start=[1, 0, 0]), [])

    def test_blocked_start_preserves_other_surveys(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'out'
            file = Path(tmp) / 'station.json'
            file.write_text(json.dumps(dict(customProps=[dict(type='pillar', x=-43, y=9, z=-729)])))
            cmd = [sys.executable, '-B', TOOLS/'map_qa.py', '--out', out, '--station', file,
                   '--preset', 'transfer', '--preset', 'arcade', '--step', '2']
            result = subprocess.run(cmd, capture_output=True)
            self.assertEqual(result.returncode, 1, result.stderr)
            summary = json.loads(result.stdout)
            self.assertEqual(summary, json.loads((out/'summary.json').read_bytes()))
            self.assertEqual(summary['status'], 'fail')
            self.assertEqual(summary['startIssues'][0]['object']['id'], 'spot:station_transfer')
            self.assertIn('error', summary['surveys']['transfer'])
            self.assertTrue(summary['surveys']['arcade']['complete'])
            self.assertIn('whiteout.suite.v1', (out/'index.html').read_text(encoding='utf-8'))
            self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 2)


if __name__ == '__main__':
    unittest.main()
