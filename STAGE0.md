# Stage 0 — Kerangka server + deploy

## Selesai kalau
`GET /api/health` OK dan `wss://<domain>/ws/node` bisa handshake (`hello` → `hello_ack`).

## Deploy Docker (lengkap)

Lihat panduan langkah demi langkah:

**[docs/DOCKER-SETUP.md](docs/DOCKER-SETUP.md)** — dari install Docker, isi `.env`, build web, `compose up`, sampai browser & WebSocket terhubung.

## Tes cepat lokal (tanpa Docker)

```bash
cp .env.example .env
# isi NODE_TOKEN

cd server && npm install
npm start

curl http://127.0.0.1:3000/api/health
```

### WebSocket node

```bash
wscat -c "ws://127.0.0.1:3000/ws/node" \
  -H "Authorization: Bearer dev-node-token-change-me"
# kirim:
{"t":"hello","fw":"0.0.0","devs":[{"id":"teras","type":"lamp"}]}
```

## Web build (GitHub Actions)

Workflow `.github/workflows/build-web.yml` → artifact **`web-dist`**.  
Di VPS: ekstrak ke `web/dist` (dibutuhkan Caddy). Detail ada di DOCKER-SETUP.md.
