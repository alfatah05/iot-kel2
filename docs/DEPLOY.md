# Deploy — Node + Nginx (HTTP polling)

Jalur default: **tanpa Docker**.

```text
ESP / Browser  -->  Nginx :80/:443
                      |-- /        -->  web/dist (static)
                      +-- /api/*   -->  127.0.0.1:3001 (Node / Fastify)
```

---

## 0. Kalau pernah pakai Docker

```bash
cd /var/www/iot-kel2
docker compose down --remove-orphans 2>/dev/null || true
```

Tidak perlu uninstall Docker Engine; cukup jangan dijalankan untuk project ini.

---

## 1. Kode & env

```bash
cd /var/www/iot-kel2
git pull origin main

cp -n .env.example .env
nano .env
# wajib ganti: NODE_TOKEN=...

mkdir -p data web/dist
# isi web/dist dari artifact GitHub Actions (web-dist) atau:
#   cd web && npm install && npm run build
```

---

## 2. Dependency server

Node.js **22+** di VPS.

```bash
cd /var/www/iot-kel2/server
npm install --omit=dev
```

---

## 3. Jalankan API

### Tes sekali jalan

```bash
cd /var/www/iot-kel2/server
set -a && source ../.env && set +a
HOST=127.0.0.1 PORT=3001 node src/index.js
```

Cek:

```bash
curl -s http://127.0.0.1:3001/api/health
```

Harus ada `"transport":"http-poll"`.

### Biar selalu hidup (systemd)

File `/etc/systemd/system/iot-kel2.service`:

```ini
[Unit]
Description=IoT Monitor API
After=network.target

[Service]
Type=simple
User=nabil
WorkingDirectory=/var/www/iot-kel2/server
EnvironmentFile=/var/www/iot-kel2/.env
Environment=HOST=127.0.0.1
Environment=PORT=3001
ExecStart=/usr/bin/node src/index.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Sesuaikan `User=` dan path `node` (`which node`).

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now iot-kel2
sudo systemctl status iot-kel2
curl -s http://127.0.0.1:3001/api/health
```

---

## 4. Nginx

Contoh: `deploy/nginx-iot.conf` (proxy ke **3001**).

```bash
sudo cp /var/www/iot-kel2/deploy/nginx-iot.conf /etc/nginx/sites-available/iot-kel2
sudo nano /etc/nginx/sites-available/iot-kel2
# ganti server_name

sudo ln -sf /etc/nginx/sites-available/iot-kel2 /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

HTTPS:

```bash
sudo certbot --nginx -d iot.domain-mu.com
```

---

## 5. Tes poll

```bash
curl -s -X POST http://127.0.0.1:3001/api/node/poll \
  -H "Authorization: Bearer ISI_NODE_TOKEN_DARI_ENV" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":10,"on":true}]}'
```

Lewat domain (setelah Nginx + DNS):

```bash
curl -s -X POST https://iot.domain-mu.com/api/node/poll \
  -H "Authorization: Bearer ISI_NODE_TOKEN_DARI_ENV" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":10,"on":true}]}'
```

---

## Ringkas

1. `git pull` + `.env` + `web/dist`
2. `cd server && npm install --omit=dev`
3. `HOST=127.0.0.1 PORT=3001 node src/index.js` (atau systemd)
4. Nginx: static + `proxy_pass http://127.0.0.1:3001` untuk `/api/`

Docker tidak dipakai.
