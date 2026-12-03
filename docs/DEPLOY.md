# Deploy — Node + Nginx (HTTP polling)

Cara default: **tanpa Docker**. Sesimpel mungkin.

```text
ESP / Browser  →  Nginx (80/443)  →  static web/dist
                                  →  /api/*  →  node di 127.0.0.1:3001
```

---

## 1. Kode di VPS

```bash
cd /var/www/iot-kel2
git pull origin main

cp -n .env.example .env
nano .env    # wajib: NODE_TOKEN (ganti default)

mkdir -p data web/dist
# taruh hasil build frontend di web/dist (artifact Actions atau npm run build)
```

Kalau sebelumnya pernah pakai Docker, matikan supaya tidak ganggu port:

```bash
docker compose down --remove-orphans 2>/dev/null || true
```

---

## 2. Install dependency server (sekali / setelah package.json berubah)

Butuh **Node.js 22+** di VPS.

```bash
cd /var/www/iot-kel2/server
npm install --omit=dev
```

---

## 3. Jalankan API

### Tes manual

```bash
cd /var/www/iot-kel2/server
set -a && source ../.env && set +a
HOST=127.0.0.1 PORT=3001 node src/index.js
```

Terminal lain:

```bash
curl -s http://127.0.0.1:3001/api/health
# {