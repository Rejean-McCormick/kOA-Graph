# Working with kOA Graph

Graph serves the public architecture, documentation snapshots and approved aggregate observations. C0 owns the architecture and portfolio. kOA-Audit and kOA-Diag own the private observations and diagnostic evidence they supply. Start with the [local review guide](README.md#local-review) and [current publication pointer](docs/data/publication-current.json).

From this checkout with Python 3.10 or later, check the existing projection locally:

```powershell
python -B -m unittest discover -s tests
python -B -m koa_graph.validate docs
python -B -m koa_graph.latest_audit docs --check
```

For a browser check, use the README's loopback-only static preview. Check the visible page against the [publication index](docs/publications/index.html) and its release manifest. Record the publication ID, source revision and date. The validator checks structure. Review public disclosure and links separately, and describe observations within their recorded scope.

Running `latest_audit` without `--check` regenerates the latest view. The [snapshot collector](koa_graph/publication_snapshots.py) can contact public repositories and write, replace or prune publication files. Use `--help` for inspection and review the intended output before running a mode with effects. Keep private reports, local paths and credentials out of the public tree.

For GitHub Pages, use [Reviewed Graph Pages](.github/workflows/pages.yml) in the **kOA-Graph** repository. `publish=false` builds a preview artifact from the committed `main` tree. For an authorized deployment, review that tree and its artifacts before using `publish=true`. Audit has its own dated candidate workflow with different inputs.
