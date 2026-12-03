# Deploy — Nginx + API (Docker opsional) + polling HTTP

## Apakah perlu Docker?

**Tidak wajib.**

| Cara | Kapan |
|------|--------|
| **Tanpa Docker** | VPS shared, sudah ada Node, ingin sederhana |
| **Dengan Docker** | Mau isolasi proses / restart otomatis compose |

Keduanya: **Nginx** di host melayani `web/dist` + proxy `/api` ke proses Node di localhost.

Port API di host default: **3001** (menghindari bentrok 3000).

---

## A. Tanpa Docker (paling simpel di VPS rame-rame)

### 1. Kode & env

```bash
cd /var/www/iot-kel2
git pull origin main
cp -n .env.example .env
nano .env   # NODE_TOKEN, JWT_SECRET, ...
mkdir -p data web/dist
# isi web/dist dari artifact Actions jika belum
```

### 2. Jalanin server Node

Butuh Node.js 22+ di VPS:

```bash
cd /var/www/iot-kel2/server
npm install --omit=dev

# tes manual (HOST mengikat localhost, PORT host = 3001)
export $(grep -v '^#' ../.env | xargs)
HOST=127.0.0.1 PORT=3001 node src/index.js
```

Tes di terminal lain:

```bash
curl -s http://127.0.0.1:3001/api/health
```

### 3. Systemd (biar selalu hidup)

Contoh unit `/etc/systemd/system/iot-kel2.service`:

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

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now iot-kel2
sudo systemctl status iot-kel2
curl -s http://127.0.0.1:3001/api/health
```

### 4. Nginx

Pakai `deploy/nginx-iot.conf` (sudah `proxy_pass` ke `3001`).

```bash
sudo cp /var/www/iot-kel2/deploy/nginx-iot.conf /etc/nginx/sites-available/iot-kel2
sudo nano /etc/nginx/sites-available/iot-kel2   # server_name
sudo ln -sf /etc/nginx/sites-available/iot-kel2 /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

---

## B. Dengan Docker (opsional)

Kalau masih ada sisa container/port aneh:

```bash
cd /var/www/iot-kel2
docker compose down --remove-orphans
sudo systemctl restart docker   # hanya jika port nyangkut
```

```bash
git pull origin main
docker compose up -d --build
curl -s http://127.0.0.1:3001/api/health
```

Compose mem-publish **127.0.0.1:3001→3000** di dalam container.

Nginx sama seperti di atas (`proxy_pass` ke 3001).

**Jangan** jalankan Docker **dan** systemd Node di port yang sama.

---

## Tes poll

```bash
curl -s -X POST http://127.0.0.1:3001/api/node/poll \
  -H "Authorization: Bearer ISI_NODE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":10,"on":true}]}'
```

Lewat domain (setelah Nginx):

```bash
curl -s -X POST https://iot.domain-mu.com/api/node/poll \
  -H "Authorization: Bearer ISI_NODE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fw":"0.0.0","seq":1,"devs":[{"id":"teras","w":10,"on":true}]}'
```

---

## Bersihkan Docker kalau pindah ke tanpa-Docker

```bash
cd /var/www/iot-kel2
docker compose down --remove-orphans
# optional: docker rmi iot-kel2-server
```

Docker Engine di VPS boleh tetap terpasang untuk project lain.
