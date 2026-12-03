# Stage 0 — HTTP polling (tanpa Docker)

## Selesai kalau

- `GET /api/health` → `ok: true`, `transport: "http-poll"`
- `POST /api/node/poll` + Bearer token → `200` + `interval` + `cmds`

## Cara jalanin (VPS / lokal)

```bash
cd server
npm install --omit=dev

# dari root project: pastikan .env ada (NODE_TOKEN)
HOST=127.0.0.1 PORT=3001 NODE_TOKEN=dev-node-token-change-me \
  node src/index.js
```

Tes:

```bash
curl -s http://127.0.0.1:3001/api/health

curl -s -X POST http://127.0.0.1:3001/api/node/poll \
  -H "Authorization: Bearer dev-node-token-change-me" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":12,"on":true}]}'
```

Di VPS: Nginx proxy `/api` → `127.0.0.1:3001`, static dari `web/dist`.
Lihat **[docs/DEPLOY.md](docs/DEPLOY.md)**.

Docker **tidak** diperlukan.
