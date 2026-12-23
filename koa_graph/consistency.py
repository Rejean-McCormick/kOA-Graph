"""Checks on the public aggregates and on local pages declared by a release."""
from collections import Counter
from pathlib import PurePosixPath
import json


def count(value, label):
    if type(value) is not int or value < 0:
        raise ValueError(f'Invalid count {label}: {value!r}')
    return value


def equal(value, expected, label):
    if count(value, label) != expected:
        raise ValueError(f'Inconsistent {label}: {value} vs {expected}')


def rows_by_id(data):
    result = {}
    for row in data['repositories']:
        name = row['repository']
        if not isinstance(name, str) or not name.strip() or name in result:
            raise ValueError('Duplicate or invalid repository')
        result[name] = row
    if not result:
        raise ValueError('Empty aggregate')
    equal(data['scope']['repositories'], len(result), 'scope.repositories')
    return result


def total(rows, key):
    return sum(count(r[key], key) for r in rows)


def check_totals(meta, quality=None):
    by_id = rows_by_id(meta)
    rows = by_id.values()
    equal(meta['scope']['captured_files_each'], total(rows, 'captured_files'), 'captured_files_each')
    for when in ('before', 'after'):
        key = 'observations_' + when
        equal(meta['observations'][when], total(rows, key), key)
        if 'tools' in meta:
            equal(meta['observations'][when], total(meta['tools'], key), 'tools.' + key)
    tests = [r['functional_tests'] for r in rows if r.get('functional_tests') is not None]
    for key in ('passed', 'failed', 'skipped', 'historical_blocked'):
        equal(meta['test_evidence'][key], total(tests, key), key)
    pages = sum(count(r.get('static_build_pages', 0), 'pages') for r in rows)
    equal(meta['test_evidence']['static_build_pages'], pages, 'static_build_pages')
    if quality is None:
        return
    other = rows_by_id(quality)
    if other.keys() != by_id.keys():
        raise ValueError('Repository sets differ between aggregates')
    scenarios = Counter()
    for name, row in other.items():
        equal(row['captured_files'], by_id[name]['captured_files'], name + '.captured_files')
        for status, n in row['scenario_counts'].items():
            if status not in ('PASS', 'FAIL', 'BLOCKED'):
                raise ValueError('Unsupported scenario status ' + status)
            scenarios[status] += count(n, status)
    for key in ('captured_files', 'verified_files', 'python_functions', 'large_function_candidates',
                'local_import_cycle_groups', 'normalized_python_clone_groups', 'exact_source_duplicate_groups',
                'relative_document_link_candidates', 'format_checks', 'capture_copy_restore_pass',
                'declared_invariants'):
        equal(quality['totals'][key], total(other.values(), key), 'quality.' + key)
    for status in scenarios.keys() | quality['scenarios'].keys():
        if status not in ('PASS', 'FAIL', 'BLOCKED'):
            raise ValueError('Unsupported scenario status ' + status)
        equal(quality['scenarios'].get(status, 0), scenarios[status], 'scenarios.' + status)


def check_pages(docs, rid):
    base = docs / 'publications'
    release = base / 'releases' / rid
    data = json.loads((release / 'manifest.json').read_bytes())
    if data['release_id'] != rid:
        raise ValueError('Manifest release mismatch')
    for repo in data['repos']:
        for doc in repo['documents']:
            page = doc['page']
            relative = PurePosixPath(page)
            if (relative.parts[:2] != ('releases', rid) or len(relative.parts) < 3
                    or '..' in relative.parts or '\\' in page or ':' in page):
                raise ValueError('Page outside release: ' + page)
            target = base / relative
            if not target.is_file() or target.is_symlink() or not target.resolve().is_relative_to(release.resolve()):
                raise ValueError('Missing or invalid release page: ' + page)
