# kOA-Graph
Public, read-only architecture and documentation projection for the kOA Digital Ecosystem. C0 owns the portfolio and contracts; kOA-Audit owns private observations; kOA-Diag owns its diagnostic evidence. Graph does not run workflows, certify products, or promote evidence.

[Agent operating guide](AGENTS.md)
 
## Local review
From this repository root with Python 3.10 or later:
 
```powershell
python -B -m unittest discover -s tests
python -B -m koa_graph.validate docs
python -B -m http.server 8765 --bind 127.0.0.1 --directory docs
```
 
Visit http://127.0.0.1:8765/. This is a static public-mode preview; legacy controls may still be visible but private API requests are disabled in the migrated atlas and scenario-alignment scripts. Their endpoints are not provided by Graph. Review the committed source candidate for unintended sensitive content and check links before enabling Pages. No deployment occurs on push. Configure GitHub Pages to use Actions, and use Reviewed Graph Pages with publish=false first. Enable environment approval on github-pages when available; explicitly dispatch publish=true after inspection. Publishing a documentation snapshot via the migrated collector is an operator-run operation that may contact public repositories. No token or private repository content should be supplied.
 
```powershell
python -B -m koa_graph.publication_snapshots --help
```
 
The first migration intentionally preserves historical public snapshots byte-for-byte. Audit and Graph may temporarily have identical public documents until cutover; local Audit UI remains in Audit. No private reports or automatic publication in this repo. Do not interpret published aggregates as certifications.

<!-- koa-public-audit-links:begin -->
**Public audit / Audit public** — [Validations / Validation dashboard](https://rejean-mccormick.github.io/kOA-Graph/index.html#validations) · [Dernier audit / Latest audit](https://rejean-mccormick.github.io/kOA-Graph/audits/latest/)
<!-- koa-public-audit-links:end -->
