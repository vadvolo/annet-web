# annet-oil web console

Web frontend for [annet-oil](https://github.com/vadvolo/annet-oil) — a REST API/orchestrator
for the `annet` network configuration tool.

Stack: **React + TypeScript + Vite + Tailwind CSS + TanStack Query**. Talks to the real
annet-oil REST API (`/api/v0`, Bearer token). See [`PLAN.md`](./PLAN.md) for the design.

## Features

| Page | Backend |
|------|---------|
| **Dashboard** — health, containers, inventory summary | `/health/extended`, `/containers`, `/inventory` |
| **Inventory** — devices, filters, hot-reload | `/inventory`, `/inventory/reload` |
| **Device** — Operational State · Neighbors · Diff → Deploy · Exec Commands · Check | `/state`, `/topology`, `/diff`, `/deploy`, `/execute`, `/check` |
| **Diff & Deploy** — pick targets, diff, deploy (dry-run + confirm) | `/diff`, `/deploy` |
| **Topology** — discover & browse device neighbors (LLDP/CDP/IP) as a graph | `/topology`, `/topology/collect` |
| **Feature Set** — platform capability lookup | `/featureset` |
| **Containers** — backend status | `/containers` |
| **Routing** — hostname → container mapping | `/routing` |
| **Docs** — in-app English user guide | — |

Auth: on the login screen enter the API base URL (or leave empty for the same-origin nginx
proxy) and a Bearer token; validated against `/health` and stored in `localStorage`.

## Documentation

- In-app guide at **`/docs`** (English) — [`frontend/src/pages/Docs.tsx`](./frontend/src/pages/Docs.tsx).
- Printable guides in [`docs/`](./docs) — English and Serbian (Latin) `.docx` with screenshots,
  covering exec commands, diff, diff & deploy, and topology.

## Quick start (Docker)

```bash
make build     # build the image
make run       # start on http://localhost:3000
make restart   # stop + start
make stop      # stop
make logs      # tail logs
```

Configuration lives in `.env` (created from `.env.example`):

- `WEB_PORT` — host port for the UI (default `3000`).
- `ANNET_OIL_UPSTREAM` — annet-oil API that nginx proxies `/api/*` to
  (default `http://host.docker.internal:8080`).

## Local development

```bash
make install   # npm install
make dev       # vite dev server on http://localhost:5173
```

`make dev` proxies `/api` to `VITE_PROXY_TARGET` (default `http://localhost:8080`).

## Build tooling

- `frontend/Dockerfile` — multi-stage (node build → nginx runtime).
- `frontend/nginx.conf` — SPA fallback + `/api` reverse proxy (templated at start).
- `docker-compose.yaml` — the `frontend` service.
- `Makefile` — `build` / `run` / `stop` / `restart` (+ `logs`, `dev`, `install`, `clean`).
