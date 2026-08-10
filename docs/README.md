# Documentation

User guides for the annet-oil web console, covering **Exec commands**, **Diff**,
**Diff & Deploy**, and the **Topology / neighbors** view.

| File | Language |
|------|----------|
| [`annet-oil-web-guide-EN.docx`](./annet-oil-web-guide-EN.docx) | English |
| [`annet-oil-web-guide-SR.docx`](./annet-oil-web-guide-SR.docx) | Serbian (Latin) |

Both documents share the same structure and screenshots. An English version of
the guide is also built into the app itself at **`/docs`** (see `frontend/src/pages/Docs.tsx`).

## Screenshots

`screenshots/` holds the source images embedded in the documents:

| File | Shows |
|------|-------|
| `01-exec.jpg` | Exec Commands tab running `display interface brief` |
| `02-diff.jpg` | Per-host configuration diff (interfaces + BGP) |
| `03-deploy-confirm.jpg` | Deploy confirmation with dry-run selected |
| `04-deploy-dryrun.jpg` | Dry-run deploy result |
| `05-topology-graph.jpg` | Network topology graph |
| `06-topology-neighbors.jpg` | Node table + neighbor table for a selected node |
| `07-device-neighbors.jpg` | Device page "Neighbors" tab |
| `08-docs.jpg` | In-app documentation page |

## Regenerating the documents

The `.docx` files are produced from `_generator/gen_docx.py`:

```bash
pip3 install python-docx
python3 _generator/gen_docx.py     # rewrites the two .docx files from screenshots/
```

To re-capture the screenshots, `_generator/mock-annet-oil.mjs` is a dependency-free
mock of the annet-oil API with demo data (inventory, diff, topology, …):

```bash
node _generator/mock-annet-oil.mjs                 # mock API on :8080
cd ../frontend && VITE_PROXY_TARGET=http://localhost:8080 npm run dev
# open http://localhost:5173, log in with any token, capture the screens
```
