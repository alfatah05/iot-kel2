# Deploy — Nginx + Docker (server saja) + polling HTTP

VPS yang sudah pakai **Nginx** (shared): jangan pakai Caddy di Docker untuk port 80/443.

## Di VPS — bersihkan setup lama (WebSocket/Caddy)

```bash
cd /var/www/iot-kel2

# stop & hapus container lama + orphan Caddy
docker compose down --remove-orphans

# optional: hapus image lama
# docker images | grep iot-kel2
# docker rmi iot-kel2-server

git pull origin main
```

Tidak wajib uninstall Docker Engine. Docker tetap berguna untuk **jalanin API server** saja.

## Struktur

```text
Internet → Nginx :80/:443
              ├─ /           → file statis web/dist
              └─ /api/       → proxy ke 127.0.0.1:3000 (container server)
ESP32    → HTTPS POST /api/node/poll → Nginx → server
```

## Langkah

### 1. Update kode & env

```bash
cd /var/www/iot-kel2
git pull
cp -n .env.example .env
nano .env   # DOMAIN, NODE_TOKEN, JWT_SECRET
mkdir -p data web/dist
```

### 2. Isi `web/dist`

Dari artifact GitHub Actions **web-dist**, atau build lokal.

### 3. Jalankan server (Docker)

```bash
docker compose up -d --build
docker compose ps
curl -s http://127.0.0.1:3000/api/health
```

Harus: `{"ok":true,"transport":"http-poll",...}`

### 4. Nginx

Contoh config: `deploy/nginx-iot.conf`

```bash
sudo cp /var/www/iot-kel2/deploy/nginx-iot.conf /etc/nginx/sites-available/iot-kel2
sudo nano /etc/nginx/sites-available/iot-kel2   # ganti server_name
sudo ln -sf /etc/nginx/sites-available/iot-kel2 /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

HTTPS:

```bash
sudo certbot --nginx -d iot.domain-mu.com
```

### 5. Tes poll

```bash
curl -s -X POST https://iot.domain-mu.com/api/node/poll \
  -H "Authorization: Bearer ISI_NODE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":10,"on":true}]}'
```

### 5b. Tes perintah (antrian)

```bash
curl -s -X POST https://iot.domain-mu.com/api/node/cmd \
  -H "Authorization: Bearer ISI_NODE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"dev":"teras","on":false}'

# poll lagi — cmds harus berisi set on:false
```

## Tanpa Docker (opsional)

```bash
cd /var/www/iot-kel2/server
npm install --omit=dev
# systemd atau:
PORT=3000 HOST=127.0.0.1 NODE_TOKEN=... node src/index.js
```

Nginx tetap sama.

## Yang tidak dipakai lagi

- Caddy di `docker compose`
- `wss://…/ws/node`
- Buka port 80/443 di container
