import json,tempfile,unittest
from pathlib import Path
from koa_graph import latest_audit as a
class Latest(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory();self.addCleanup(self.t.cleanup);self.docs=Path(self.t.name)/'docs';(self.docs/'audits').mkdir(parents=True)
    def add(self,date,valid=True):
        p=self.docs/'audits'/date;p.mkdir();(p/'index.html').write_text('report')
        if valid:(p/'summary.json').write_text(json.dumps({'date':date,'format':a.FORMAT,'authority':a.AUTHORITY}))
    def test_newest_and_future_update(self):
        self.add('2026-12-21');self.add('2026-12-22')
        a.generate(self.docs);self.assertIn('../2026-12-22/index.html',(self.docs/'audits/latest/index.html').read_text())
        self.add('2026-12-23');a.generate(self.docs);self.assertIn('../2026-12-23/index.html',(self.docs/'audits/latest/index.html').read_text())
    def test_supplemental(self):
        self.add('2026-12-22');p=self.docs/'audits/2026-12-22/quality';p.mkdir();(p/'index.html').write_text('quality')
        (p/'summary.json').write_text(json.dumps({'format':'koa.audit.public-quality-aggregate.v1','date':'2026-12-22','authority':a.AUTHORITY}))
        a.generate(self.docs);self.assertIn('../2026-12-22/quality/index.html',(self.docs/'audits/latest/index.html').read_text())
    def test_incomplete_latest_fails(self):
        self.add('2026-12-21');self.add('2026-12-22',False)
        with self.assertRaises(ValueError):a.generate(self.docs)
    def test_non_generated_not_overwritten(self):
        self.add('2026-12-22');p=self.docs/'audits/index.html';p.write_text('manual')
        with self.assertRaises(ValueError):a.generate(self.docs)
        self.assertEqual(p.read_text(),'manual')
