"""Run without Blender. Check facial presets and the rig's source cage."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

ART = Path(__file__).resolve().parents[1]/'art'
sys.path.insert(0,str(ART))
from face_spec import read


class FaceSpec(unittest.TestCase):
    def test_presets(self):
        soft, normal, sharp = (read(ART/path) for path in
                               ['looks/soft.json','mio-face.json','looks/sharp.json'])
        for key in ['rise','width','height']:
            self.assertEqual(len({p['eyes'][key] for p in [soft,normal,sharp]}),3)
        self.assertLess(soft['eyes']['rise'],normal['eyes']['rise'])
        self.assertLess(normal['eyes']['rise'],sharp['eyes']['rise'])

    def test_invalid(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'preset.json'
            recipe = read(ART/'mio-face.json')
            for value in [False,0,101,'wide',float('nan')]:
                recipe['mouth']['width'] = value
                path.write_text(json.dumps(recipe))
                with self.assertRaisesRegex(ValueError,'mouth.width'):
                    read(path)
            del recipe['mouth']['width']
            path.write_text(json.dumps(recipe))
            with self.assertRaisesRegex(ValueError,'mouth requires'):
                read(path)

    def test_cage(self):
        cage = json.loads((ART/'relay-fit.json').read_text())
        n = len(cage['nodes'])
        self.assertEqual(len(set(cage['bones'])),10)
        self.assertEqual(set(range(n)),{i for f in cage['quads'] for i in f})
        for f in cage['quads']:
            self.assertEqual(len(f),4)
            self.assertEqual(len(set(f)),4)
        for row in cage['nodes']:
            self.assertIn(len(row),[5,7,9,11])
            self.assertTrue(all(0<=i<10 for i in row[3::2]))
            self.assertTrue(all(w>=0 for w in row[4::2]))
            self.assertAlmostEqual(sum(row[4::2]),1000,delta=2)


if __name__ == '__main__':
    unittest.main()
