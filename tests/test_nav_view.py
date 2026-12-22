"""Run with python3 tests/test_nav_view.py. Only uses the standard library."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOOL = ROOT / 'tools' / 'nav_view.py'


def run(doc, *options):
    return subprocess.run([sys.executable, str(TOOL), '-', *options],
                          input=json.dumps(doc).encode(), capture_output=True)


def fixture():
    return {
        'schema': 'whiteout.nav.v1',
        'bounds': [-1, -1, 2, 2],
        'step': 1,
        'start': [0, -6, 0],
        'nodes': [[0, -6, 0], [1, -6, 0], [0, -6, 1], [0, .08, 0]],
        'triangles': [[0, 1, 2]],
        'edges': [[0, 1], [0, 2]],
        'checks': [
            {'kind': 'forbid', 'id': 'テスト', 'box': [.9, -6, 0, 1.1, -5.9, .1],
             'status': 'fail', 'path': [[0, -6, 0], [1, -6, 0]]},
            {'kind': 'require', 'status': 'unknown', 'box': [3, 3, 3, 4, 4, 4], 'path': []},
        ],
        'summary': {'complete': False, 'visited': 4},
    }


class TestNavView(unittest.TestCase):
    def test_inert_json(self):
        doc = fixture()
        payload = '</ScRiPt><img src=x onerror=alert(1)>'
        doc['checks'].extend({'kind': 'review', 'name': payload, 'status': 'review',
                              'box': [0, 0, 0, 1, 1, 1]} for _ in range(20))
        result = run(doc)
        self.assertEqual(result.returncode, 0, result.stderr)
        text = result.stdout.decode()
        self.assertNotIn(payload, text)
        self.assertNotIn('innerHTML', text)
        raw = text.split('type="application/json">')[1].split('</script>')[0]
        self.assertEqual(json.loads(raw), doc)
        self.assertIn("default-src 'none'", text)

    def test_reject_bad_reports(self):
        for diff in [{'schema': 'bad'}, {'nodes': [[0, 0, float('nan')]]},
                     {'step': 0}, {'bounds': [0, 1, 2, 0]}, {'edges': [[-1, 2]]},
                     {'triangles': [[0, 1, 4]]}, {'summary': {'complete': 'true'}},
                     {'checks': [{'kind': 'forbid', 'status': 'invalid'}]},
                     {'checks': [{'kind': 'forbid', 'status': 'fail',
                                  'box': [0, 0, 0, 1, 1, 1], 'path': [[1, 2]]}]}]:
            with self.subTest(diff=diff):
                result = run(dict(fixture(), **diff))
                self.assertEqual(result.returncode, 2)
                self.assertFalse(result.stdout)
                self.assertNotIn(b'Traceback', result.stderr)

    def test_file_round_trip(self):
        with tempfile.TemporaryDirectory() as folder:
            src = Path(folder) / 'map.json'
            target = Path(folder) / 'map.html'
            src.write_text(json.dumps(fixture()), encoding='utf-8-sig')
            original = src.read_bytes()
            cmd = [sys.executable, str(TOOL), str(src), '-o']
            subprocess.run(cmd + [str(target)], check=True)
            self.assertEqual(target.read_bytes(), run(fixture()).stdout)
            result = subprocess.run(cmd + [str(src)], capture_output=True)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(src.read_bytes(), original)


if __name__ == '__main__':
    unittest.main()
