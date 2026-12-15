# Lightwell Pulp Demo API

Local **REST JSON** facade for the public Lightwell demo content tree and the Lightwell Network OpenAPI catalog.

## What it wraps

| Upstream | Role |
|----------|------|
| [Lightwell OpenAPI](https://console.redhat.com/api/lightwell/v0.1/openapi.json) | Catalog JSON: repositories, packages, package_versions, advisories, remediations |
| [Pulp content index](https://console.redhat.com/api/pulp-content/public-lightwell-demo/) | Public demo Maven/npm/python/OSV/VEX directory tree (HTML indexes upstream) |

Upstream pulp-content returns **HTML directory listings**. This service turns those into **JSON** so tools can consume them as a normal REST API. Catalog calls use `demo=true` and optionally a Red Hat **offline token**.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Liveness |
| `GET` | `/` | Service map |
| `GET` | `/api/pulp-content/public-lightwell-demo/` | JSON listing of demo root (`java/`, `javascript/`, `python/`, `osv/`, `vex/`, …) |
| `GET` | `/api/pulp-content/public-lightwell-demo/*` | JSON listing for any subdirectory (e.g. `java/remediated/`) |
| `GET` | `/api/lightwell/v0.1/{resource}` | Proxy to Lightwell OpenAPI collections (`repositories`, `packages`, `package_versions`, `advisories`, `remediations`, …) |
| `GET` | `/api/demo/summary` | Combined pulp root + Lightwell catalog slice |

Example pulp JSON shape:

```json
{
  "path": "/",
  "url": "https://console.redhat.com/api/pulp-content/public-lightwell-demo/",
  "count": 5,
  "entries": [
    { "name": "java", "type": "directory", "href": "java/", "url": "https://…" }
  ],
  "source": "https://console.redhat.com/api/pulp-content/public-lightwell-demo/"
}
```

## Deploy with Podman

```bash
git clone https://github.com/bmos300/lightwell-pulp-demo-api.git
cd lightwell-pulp-demo-api

# Optional — for /api/lightwell and /api/demo/summary
cp .env.example .env
# edit OFFLINE_TOKEN=… from https://access.redhat.com/management/api

chmod +x run-podman.sh
./run-podman.sh
```

Open:

- http://localhost:9090/health  
- http://localhost:9090/api/pulp-content/public-lightwell-demo/  
- http://localhost:9090/api/pulp-content/public-lightwell-demo/java/remediated/  
- http://localhost:9090/api/demo/summary  

```bash
# other host port
HOST_PORT=9190 ./run-podman.sh

podman logs -f lightwell-pulp-demo-api
podman rm -f lightwell-pulp-demo-api
```

## Run without Podman

```bash
npm install
# optional: export OFFLINE_TOKEN=…
PORT=9090 npm start
```

## Auth notes

- **Pulp public demo indexes** — no credentials required.
- **Lightwell catalog proxy** — set `OFFLINE_TOKEN` / `LIGHTWELL_OFFLINE_TOKEN` (offline token → `rhsm-api` refresh). Without it, pulp JSON still works; catalog routes may return 401.
- Never commit real tokens.

## Related

- [bmos300/lightwell-beacon-swagger](https://github.com/bmos300/lightwell-beacon-swagger) — Swagger UI  
- [bmos300/lightwell-cso-dashboard](https://github.com/bmos300/lightwell-cso-dashboard) — CSO exposure UI  
- Public Maven URLs: `https://packages.redhat.com/lightwell/public-lightwell-demo/java/remediated/`
