"""Validate candidate structure, not privacy or complete link integrity."""
import json,re,sys
from pathlib import Path
from .consistency import check_pages
from .latest_audit import select
def validate(docs):
    required=['index.html','data/graph-public.json','data/publication-current.json','publications/index.html']
    for rel in required:
        if not (docs/rel).is_file():raise ValueError('Missing '+rel)
    for p in docs.rglob('*'):
        if p.is_symlink():raise ValueError('Symbolic link forbidden: '+str(p))
        if p.is_file() and (p.name.lower() in {'.env','id_rsa','id_ed25519'} or p.suffix.lower() in {'.pem','.key','.pfx','.p12'}):raise ValueError('Sensitive filename: '+str(p))
        if p.suffix=='.json':json.loads(p.read_bytes())
    current=json.loads((docs/'data/publication-current.json').read_bytes())
    rid=current['release_id']
    if not re.fullmatch(r'[0-9]{8}T[0-9]{6}Z(?:-[0-9]+(?:-[0-9]+)?)?',rid):raise ValueError('Invalid release ID')
    if not (docs/'publications/releases'/rid/'manifest.json').is_file():raise ValueError('Missing current release manifest')
    check_pages(docs, rid)
    if (docs / 'audits').exists():
        select(docs)
    print('Candidate structure OK. Manual privacy and public scope review still required.')
if __name__=='__main__':
    try:validate(Path(sys.argv[1] if len(sys.argv)>1 else 'docs'))
    except (ValueError,OSError,KeyError) as e:sys.exit('STOP: '+str(e))
