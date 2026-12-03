# Stage 0 — HTTP polling + health

## Selesai kalau

- `GET /api/health` → `ok: true`, `transport: "http-poll"`
- `POST /api/node/poll` dengan Bearer token → `200` + `interval` + `cmds`

## Deploy

Lihat **[docs/DEPLOY.md](docs/DEPLOY.md)** (Nginx + Docker server saja).

WebSocket dan Caddy **tidak** dipakai.

## Tes lokal

```bash
cd server && npm install
NODE_TOKEN=dev-node-token-change-me npm start

curl -s http://127.0.0.1:3000/api/health

curl -s -X POST http://127.0.0.1:3000/api/node/poll \
  -H "Authorization: Bearer dev-node-token-change-me" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":12,"on":true}]}'
```

Protokol: [docs/PROTOCOL.md](docs/PROTOCOL.md)
