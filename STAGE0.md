# Stage 0 — Kerangka server + deploy

## Selesai kalau
`GET /api/health` OK dan `wss://<domain>/ws/node` bisa handshake (`hello` → `hello_ack`).

## Di server (VPS)

```bash
cp .env.example .env
# isi DOMAIN, JWT_SECRET, NODE_TOKEN

cd server && npm install   # atau npm ci jika ada package-lock
# uji lokal:
NODE_TOKEN=dev-node-token-change-me npm start
# curl http://127.0.0.1:3000/api/health

# Docker (butuh web/dist dari CI atau build manual):
# download artifact web-dist dari GitHub Actions → taruh di web/dist
docker compose up -d --build
```

## Tes WebSocket node

```bash
# butuh: npm i -g wscat   (atau tool setara)
wscat -c "ws://127.0.0.1:3000/ws/node" -H "Authorization: Bearer dev-node-token-change-me"
# lalu kirim:
{"t":"hello","fw":"0.0.0","devs":[{"id":"teras","type":"lamp"}]}
# harus terima hello_ack
```

## Web build (GitHub Actions)
Workflow `.github/workflows/build-web.yml` menjalankan `npm ci`/`npm install` + `npm run build` di folder `web`, artifact `web-dist`.
Di VPS: unduh artifact → ekstrak ke `web/dist` → Caddy menyajikan file itu.
