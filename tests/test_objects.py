"""End-to-end object manager tests. Run python3 tests/test_objects.py."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

CLI = Path(__file__).resolve().parents[1] / 'tools' / 'objects.py'


class Objects(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)

    def command(self, *args, fails=False):
        p = subprocess.run([sys.executable, str(CLI), *args], cwd=self.folder,
                           capture_output=True, encoding='utf-8')
        self.assertEqual(p.returncode, 2 if fails else 0, p.stderr)
        return json.loads(p.stderr if fails else p.stdout)

    def test_catalog(self):
        summary = self.command('list', '--limit', '0')
        self.assertEqual(summary['items'], [])
        self.assertEqual(summary['count'], sum(summary['selectedByKind'].values()))
        for kind in ['building', 'terminal', 'collider', 'surface', 'fixture', 'note']:
            self.assertGreater(summary['selectedByKind'][kind], 0)
        seen = self.command('list', '--kind','collider','--near','0','-676','12',
                            '--y','0','4','--limit','1','--offset','1')
        self.assertGreater(seen['count'], 1)
        self.assertEqual(len(seen['items']), 1)
        row = seen['items'][0]
        self.assertLessEqual(row['x']**2 + (row['z']+676)**2, 144)
        self.assertTrue(0 <= row['y'] <= 4)
        self.assertEqual(self.command('show',row['id']), row)
        self.assertTrue(self.command('list','--kind','note','--search','改札')['count'])
        self.command('show','spot:nothing',fails=True)
        self.command('list','--kind','fixture','--near','0','0','-1',fails=True)

    def test_edit_audit_diff(self):
        base = self.command('config','--out','base.json')
        self.assertEqual(base['props'], [])
        original = (self.folder/'base.json').read_bytes()
        starts = self.command('audit','--kind','spot')
        self.assertEqual(starts['selectedByKind']['spot'],26)
        self.assertEqual(starts['count'],0)
        self.command('snapshot','--kind','spot','--search','station_gates','--out','old.json')
        self.command('put','--station','base.json','--at','0','.08','-661',
                     '--type','pillar','--label','試験','--out','blocked.json')
        audit = self.command('audit','--station','blocked.json','--kind','spot')
        self.assertEqual(audit['items'][0]['object']['id'],'spot:station_gates')
        delta = self.command('diff','old.json','--station','blocked.json')
        self.assertEqual(delta['count'],1)
        self.assertTrue(delta['items'][0]['before']['clear'])
        self.assertFalse(delta['items'][0]['after']['clear'])
        self.command('put','--station','blocked.json','--index','0','--at','3','.08','-661',
                     '--out','moved.json')
        self.assertEqual(self.command('show','prop:0','--station','moved.json')['label'],'試験')
        self.assertEqual(self.command('diff','old.json','--station','moved.json')['count'],0)
        self.command('put','--station','blocked.json','--at','0','.08','-661','--type','pillar',
                     '--label','試験','--out','duplicate.json')
        check = self.command('audit','--station','duplicate.json','--kind','prop')
        self.assertEqual(check['items'][0]['also'],'prop:0')
        self.command('remove','--station','moved.json','--index','0','--out','clean.json')
        self.assertEqual((self.folder/'clean.json').read_bytes(),original)
        self.command('put','--station','base.json','--at','500','.08','-660','--type','bench',
                     '--out','invalid.json',fails=True)
        self.assertFalse((self.folder/'invalid.json').exists())
        self.command('config','--out','base.json',fails=True)
        self.assertEqual((self.folder/'base.json').read_bytes(),original)


if __name__ == '__main__':
    unittest.main()
