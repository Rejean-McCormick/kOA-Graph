import json,tempfile,unittest
from pathlib import Path
from koa_graph import latest_audit as a
def fixture(date, quality=False):
    p = Path(__file__).resolve().parents[1] / 'docs/audits/2026-12-22'
    data = json.loads(((p / 'quality' if quality else p) / 'summary.json').read_bytes())
    data['date'] = date
    return data

class Latest(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory();self.addCleanup(self.t.cleanup);self.docs=Path(self.t.name)/'docs';(self.docs/'audits').mkdir(parents=True)
    def add(self,date,valid=True):
        p=self.docs/'audits'/date;p.mkdir();(p/'index.html').write_text('report')
        if valid:(p/'summary.json').write_text(json.dumps(fixture(date)))
    def test_newest_and_future_update(self):
        self.add('2026-12-21');self.add('2026-12-22')
        a.generate(self.docs);self.assertIn('../2026-12-22/index.html',(self.docs/'audits/latest/index.html').read_text())
        self.add('2026-12-23');a.generate(self.docs);self.assertIn('../2026-12-23/index.html',(self.docs/'audits/latest/index.html').read_text())
    def test_supplemental(self):
        self.add('2026-12-22');p=self.docs/'audits/2026-12-22/quality';p.mkdir();(p/'index.html').write_text('quality')
        (p/'summary.json').write_text(json.dumps(fixture('2026-12-22', True)))
        a.generate(self.docs);self.assertIn('../2026-12-22/quality/index.html',(self.docs/'audits/latest/index.html').read_text())
    def test_incomplete_latest_fails(self):
        self.add('2026-12-21');self.add('2026-12-22',False)
        with self.assertRaises(ValueError):a.generate(self.docs)
    def test_non_generated_not_overwritten(self):
        self.add('2026-12-22');p=self.docs/'audits/index.html';p.write_text('manual')
        with self.assertRaises(ValueError):a.generate(self.docs)
        self.assertEqual(p.read_text(),'manual')

    def test_reject_broken_totals(self):
        from koa_graph.consistency import check_totals
        for field in ('passed', 'failed', 'skipped', 'historical_blocked', 'static_build_pages'):
            m = fixture('2026-12-22')
            m['test_evidence'][field] += 1
            with self.assertRaisesRegex(ValueError, field):
                check_totals(m)
        m = fixture('2026-12-22')
        q = fixture('2026-12-22', True)
        q['scenarios']['FAIL'] += 1
        with self.assertRaisesRegex(ValueError, 'scenarios.FAIL'):
            check_totals(m, q)
        m['repositories'][-1] = m['repositories'][0]
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            check_totals(m)

    def test_missing_page_and_traversal(self):
        from koa_graph.consistency import check_pages
        p = self.docs / 'publications/releases/abc'
        p.mkdir(parents=True)
        doc = {'page': 'releases/abc/one.html'}
        data = {'release_id': 'abc', 'repos': [{'documents': [doc]}]}
        (p / 'manifest.json').write_text(json.dumps(data))
        (p / 'one.html').write_text('page')
        check_pages(self.docs, 'abc')
        (p / 'one.html').unlink()
        with self.assertRaises(ValueError):
            check_pages(self.docs, 'abc')
        doc['page'] = 'releases/abc/../abc/manifest.json'
        (p / 'manifest.json').write_text(json.dumps(data))
        with self.assertRaises(ValueError):
            check_pages(self.docs, 'abc')
