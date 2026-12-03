# (Digantikan) Setup Docker lama

Dokumen Caddy + WebSocket **sudah tidak dipakai**.

Pakai panduan baru:

→ **[DEPLOY.md](./DEPLOY.md)** — Nginx + container `server` + HTTP polling

Di VPS yang sudah sempat `docker compose up` dengan Caddy:

```bash
cd /var/www/iot-kel2
docker compose down --remove-orphans
git pull
docker compose up -d --build
```
