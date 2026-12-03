# Setup Docker — dari nol sampai web terhubung

Panduan ini untuk **deploy di VPS** memakai Docker Compose (server Node + Caddy).
Setelah selesai kamu punya:

- HTTPS di domain sendiri
- Web UI di `https://domain-mu`
- API di `https://domain-mu/api/health`
- WebSocket node di `wss://domain-mu/ws/node`

---

## 0. Yang perlu disiapkan dulu

| Item | Keterangan |
|------|------------|
| **VPS** | Ubuntu 22.04/24.04 (atau setara), minimal 1 GB RAM (2 GB lebih nyaman) |
| **Domain** | Contoh: `iot.namamu.my.id` — A record mengarah ke IP VPS |
| **Port terbuka** | 80 dan 443 (firewall / security group) |
| **Akses SSH** | Bisa login ke VPS |

Pastikan DNS sudah resolve sebelum `docker compose up` (Caddy butuh domain valid untuk sertifikat Let's Encrypt).

Cek DNS:

```bash
# dari laptop atau VPS
ping -c 2 iot.namamu.my.id
# atau
nslookup iot.namamu.my.id
```

---

## 1. Install Docker di VPS

Login SSH, lalu:

```bash
# Update sistem
sudo apt update && sudo apt upgrade -y

# Paket pendukung
sudo apt install -y ca-certificates curl git

# Repo resmi Docker
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo \"${VERSION_CODENAME}\") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Biar user biasa bisa pakai docker (opsional, logout/login setelahnya)
sudo usermod -aG docker $USER
```

Cek:

```bash
docker --version
docker compose version
```

Kalau baru menambahkan grup `docker`, **logout SSH lalu login lagi** agar grup aktif.

---

## 2. Clone repo

```bash
cd ~
git clone https://github.com/alfatah05/iot-kel2.git
cd iot-kel2
```

Struktur penting:

```text
iot-kel2/
├── docker-compose.yml
├── .env.example
├── deploy/Caddyfile
├── server/          # API + WebSocket (di-build jadi image Docker)
├── web/             # Frontend Vue (butuh folder dist)
└── data/            # akan dibuat otomatis (SQLite)
```

---

## 3. Isi file `.env`

```bash
cp .env.example .env
nano .env   # atau vim / editor lain
```

Minimal yang wajib diubah:

```env
# Harus sama dengan domain yang A-record ke VPS ini
DOMAIN=iot.namamu.my.id

# Token ESP Stage 0 — ganti, jangan pakai default di produksi
NODE_TOKEN=ganti-token-rahasia-panjang

# Rahasia JWT (buat acak)
JWT_SECRET=   # isi dengan output perintah di bawah
```

Buat `JWT_SECRET`:

```bash
openssl rand -hex 32
# tempel hasilnya ke JWT_SECRET di .env
```

**Jangan commit** file `.env` (sudah di `.gitignore`).

---

## 4. Siapkan frontend (`web/dist`)

Caddy menyajikan file statis dari **`web/dist`**. Folder itu **tidak** di-commit; harus diisi dulu.

### Opsi A — GitHub Actions (disarankan)

1. Di GitHub: tab **Actions** → workflow **Build web** → **Run workflow** (atau push perubahan di `web/`).
2. Setelah hijau, buka run tersebut → **Artifacts** → unduh **`web-dist`**.
3. Di VPS:

```bash
cd ~/iot-kel2
mkdir -p web/dist
# upload zip artifact ke VPS (scp dari laptop), lalu:
unzip ~/web-dist.zip -d web/dist
# pastikan index.html ada di web/dist/index.html (bukan nested folder aneh)
ls web/dist
```

### Opsi B — Build di VPS / laptop

Butuh Node 22 di mesin yang build:

```bash
cd ~/iot-kel2/web
npm install
npm run build
# hasil: web/dist/
```

Kalau build di laptop, copy `web/dist` ke VPS:

```bash
# dari laptop
scp -r web/dist user@IP_VPS:~/iot-kel2/web/
```

Tanpa `web/dist`, Caddy tetap jalan tapi halaman web kosong/error.

---

## 5. Jalankan Docker Compose

```bash
cd ~/iot-kel2
mkdir -p data

docker compose up -d --build
```

Pertama kali bisa memakan beberapa menit (download image Node & Caddy, `npm install` di dalam build server).

Cek status:

```bash
docker compose ps
docker compose logs -f --tail=50
```

Yang diharapkan:

- service **`server`** status `running`
- service **`caddy`** status `running`
- log server ada baris mirip: `iot-monitor server stage 0 ready`
- log Caddy tidak error soal certificate (DNS harus benar)

Stop log: `Ctrl+C` (kontainer tetap jalan).

---

## 6. Verifikasi sampai web terhubung

Ganti `iot.namamu.my.id` dengan domain di `.env`.

### 6.1 Health API

```bash
curl -s https://iot.namamu.my.id/api/health
```

Contoh respons Stage 0:

```json
{"ok":true,"stage":0,"nodesOnline":0,"ts":1733...}
```

Dari dalam VPS (tanpa HTTPS):

```bash
curl -s http://127.0.0.1:3000/api/health
# mungkin gagal: port 3000 hanya expose ke jaringan Docker, tidak ke host
# pakai:
docker compose exec server wget -qO- http://127.0.0.1:3000/api/health
```

### 6.2 Buka web di browser

```text
https://iot.namamu.my.id
```

Harus muncul halaman **IoT Monitor** Stage 0 (status health).
Kalau blank: cek `web/dist` dan log Caddy.

### 6.3 WebSocket node (opsional)

Dari laptop (install `wscat` bila perlu: `npm i -g wscat`):

```bash
wscat -c "wss://iot.namamu.my.id/ws/node" \
  -H "Authorization: Bearer ISI_NODE_TOKEN_DARI_ENV"
```

Kirim:

```json
{"t":"hello","fw":"0.0.0","devs":[{"id":"teras","type":"lamp"}]}
```

Harus dapat balasan `hello_ack` (ada field `t`, `now`, `interval`).

---

## 7. Alur singkat (cheat sheet)

```text
DNS A record → IP VPS
     ↓
Install Docker + compose plugin
     ↓
Clone repo → isi .env (DOMAIN, NODE_TOKEN, JWT_SECRET)
     ↓
Isi web/dist (Actions artifact atau npm run build)
     ↓
docker compose up -d --build
     ↓
https://domain/api/health  → ok
https://domain             → UI
wss://domain/ws/node       → hello_ack
```

---

## 8. Update setelah ada commit baru

```bash
cd ~/iot-kel2
git pull

# kalau web berubah: unduh artifact baru / build ulang ke web/dist

docker compose up -d --build
```

Data SQLite tetap di folder `./data` (volume bind mount), tidak hilang saat rebuild.

---

## 9. Perintah berguna

```bash
# Status
docker compose ps

# Log
docker compose logs -f server
docker compose logs -f caddy

# Restart
docker compose restart

# Stop
docker compose down

# Stop + hapus volume Caddy (sertifikat) — hati-hati
# docker compose down -v
```

---

## 10. Troubleshooting

| Gejala | Cek |
|--------|-----|
| Caddy error certificate / TLS | DNS belum ke IP ini; port 80 tertutup; `DOMAIN` di `.env` salah |
| Web 404 / blank | `web/dist/index.html` belum ada; path artifact salah (nested folder) |
| `/api/health` 502 | Container `server` crash — `docker compose logs server` |
| WS 401 / close 4001 | `Authorization: Bearer ...` tidak sama dengan `NODE_TOKEN` di `.env` |
| `permission denied` docker | User belum di grup `docker`, atau lupa re-login SSH |
| Build server gagal di `npm` | VPS kehabisan RAM — tambah swap atau naikkan RAM |

Tambah swap singkat (contoh 2G) jika build sering kehabisan memori:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

---

## 11. Keamanan singkat

- Ganti `NODE_TOKEN` dan `JWT_SECRET` dari default.
- Jangan commit `.env`.
- Firewall: buka hanya 22 (SSH), 80, 443.
- Nanti (fase berikutnya) token per-node di database, bukan satu token global.

---

## Selesai Stage 0 deploy

Checklist:

- [ ] `docker compose ps` → server & caddy running
- [ ] `https://DOMAIN/api/health` → `"ok": true`
- [ ] Browser buka `https://DOMAIN` → halaman Stage 0
- [ ] (Opsional) `wss://DOMAIN/ws/node` + hello → `hello_ack`

Lanjut Stage 1: ESP32 kirim telemetri, server simpan, angka di dashboard live.
