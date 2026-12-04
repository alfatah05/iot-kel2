# Mosquitto di Docker (setup yang berjalan di VPS)

Hanya **broker MQTT** yang memakai Docker. Backend Node, Nginx, dan MariaDB berjalan langsung di host
(lihat [DEPLOY.md](./DEPLOY.md)). Dokumen Caddy + WebSocket yang lama sudah tidak dipakai.

## Lokasi dan struktur

```text
/opt/mosquitto/
├── docker-compose.yml
├── config/
│   ├── mosquitto.conf
│   ├── passwd
│   └── acl
├── data/
├── log/
└── certs/
    ├── fullchain.pem
    └── privkey.pem
```

Image `eclipse-mosquitto:2`, nama container `mosquitto`, `restart: unless-stopped`.

## docker-compose.yml

```yaml
services:
  mosquitto:
    image: eclipse-mosquitto:2
    container_name: mosquitto
    restart: unless-stopped
    ports:
      - "127.0.0.1:1883:1883"   # backend Node (lokal)
      - "127.0.0.1:9001:9001"   # MQTT WebSocket (lokal, belum dipakai)
      - "8883:8883"             # MQTT TLS untuk ESP (publik)
    volumes:
      - ./config:/mosquitto/config
      - ./data:/mosquitto/data
      - ./log:/mosquitto/log
      - ./certs:/mosquitto/certs:ro
```

Docker menulis aturan iptables sendiri dan melewati UFW untuk port yang di-publish. Karena itu 1883 dan 9001
di-bind ke `127.0.0.1`. Jangan diubah menjadi `0.0.0.0`.

## mosquitto.conf (yang berlaku sekarang)

```conf
# MQTT TCP (backend, lokal)
listener 1883
protocol mqtt

# WebSocket (lokal, belum dipakai di Stage 1)
listener 9001
protocol websockets

allow_anonymous false
password_file /mosquitto/config/passwd
acl_file /mosquitto/config/acl

persistence true
persistence_location /mosquitto/data/

log_dest stdout
log_type error
log_type warning
log_type notice
log_type all
connection_messages true

# MQTT over TLS (ESP, publik)
listener 8883
protocol mqtt
certfile /mosquitto/certs/fullchain.pem
keyfile /mosquitto/certs/privkey.pem
tls_version tlsv1.2
```

Catatan:

- `allow_anonymous`, `password_file`, `acl_file` berlaku untuk semua listener (default `per_listener_settings false`).
- `persistence true` membuat pesan retained (`status`, `config`) selamat dari restart broker.
- `log_type all` sangat ramai (termasuk debug). Setelah semuanya stabil, hapus baris `log_type all`.
- `deploy/mosquitto/iot.conf` di repo adalah versi systemd dan **tidak dipakai** di sini.

## Menambah user (backend dan tiap ESP)

User pertama (`iotadmin`) dibuat dengan `-c`. **Jangan pakai `-c` lagi**, karena `-c` menimpa seluruh file `passwd`.

```bash
cd /opt/mosquitto

# user untuk backend Node
sudo docker exec -it mosquitto mosquitto_passwd /mosquitto/config/passwd backend

# satu user per ESP; username HARUS sama dengan NODE_ID di firmware
sudo docker exec -it mosquitto mosquitto_passwd /mosquitto/config/passwd lampu1
```

Password yang dimasukkan lewat prompt tidak tersimpan di riwayat shell. Catat password `backend`
untuk `MQTT_PASS` di `.env`, dan password node untuk `MQTT_PASS` di `config.h` firmware.

## ACL

`/opt/mosquitto/config/acl` (target):

```conf
# Backend: semua topik iot/
user backend
topic readwrite iot/#

# Akun uji sementara. HAPUS setelah backend dan node berjalan.
user iotadmin
topic readwrite #

# Setiap ESP: username = NODE_ID (%u), hanya menyentuh topik miliknya sendiri.
pattern write iot/%u/telemetry
pattern write iot/%u/status
pattern write iot/%u/ack
pattern read  iot/%u/cmd
pattern read  iot/%u/config
```

Baris `pattern` berlaku untuk semua user. User yang namanya tidak ada di ACL dan tidak cocok pola
(mis. `iotadmin` setelah barisnya dihapus) hanya bisa menyentuh `iot/<username>/...`.

Terapkan perubahan `passwd` dan `acl` tanpa memutus container:

```bash
sudo docker kill -s HUP mosquitto
```

Kalau ada perubahan di `mosquitto.conf` atau `docker-compose.yml`:

```bash
cd /opt/mosquitto && sudo docker compose up -d      # compose berubah
sudo docker compose restart                          # conf berubah
```

Cek log: `sudo docker logs -f mosquitto`.

## Sertifikat TLS

Sertifikat Let's Encrypt untuk `dewa.nbil.my.id` disalin (bukan di-mount langsung) ke `/opt/mosquitto/certs/`:

```bash
sudo cp -L /etc/letsencrypt/live/dewa.nbil.my.id/fullchain.pem /opt/mosquitto/certs/
sudo cp -L /etc/letsencrypt/live/dewa.nbil.my.id/privkey.pem   /opt/mosquitto/certs/
sudo chown root:1883 /opt/mosquitto/certs /opt/mosquitto/certs/*.pem
sudo chmod 750 /opt/mosquitto/certs
sudo chmod 640 /opt/mosquitto/certs/*.pem
```

Masa berlaku saat laporan: **3 Maret 2027**. Salinan ini **tidak** ikut diperbarui Certbot. Pasang hook supaya
setelah tiap perpanjangan, salinan diperbarui dan broker di-restart:

`/etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh`

```sh
#!/bin/sh
# Hanya untuk sertifikat dewa.nbil.my.id (hook ini dijalankan untuk semua domain di Certbot)
[ "$(basename "$RENEWED_LINEAGE")" = "dewa.nbil.my.id" ] || exit 0
set -e
DEST=/opt/mosquitto/certs
cp -L "$RENEWED_LINEAGE/fullchain.pem" "$RENEWED_LINEAGE/privkey.pem" "$DEST/"
chown root:1883 "$DEST"/*.pem
chmod 640 "$DEST"/*.pem
docker restart mosquitto
```

```bash
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh

# uji hook secara manual (tanpa menunggu perpanjangan)
sudo RENEWED_LINEAGE=/etc/letsencrypt/live/dewa.nbil.my.id \
  /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
sudo docker ps --filter name=mosquitto
```

`privkey.pem` hanya ada di server. Jangan pernah dimasukkan ke firmware atau kode web.

## Tes cepat

Dari VPS, lewat TLS publik:

```bash
mosquitto_pub -h dewa.nbil.my.id -p 8883 --capath /etc/ssl/certs \
  -u backend -P 'PASSWORD_BACKEND' -t iot/lampu1/status -m online -r -d
```

Dari VPS, lewat jalur lokal yang dipakai backend:

```bash
mosquitto_sub -h 127.0.0.1 -p 1883 -u backend -P 'PASSWORD_BACKEND' -t 'iot/#' -v -d
```

Kalau subscriber diam padahal ESP mengirim data, jalankan dengan `-d` dan lihat `SUBACK`: nilai granted `128`
berarti ditolak ACL. Gunakan `-t '#'` sementara (dengan akun `iotadmin`) untuk memastikan topiknya benar.

## Restart VPS

`restart: unless-stopped` menjalankan container lagi setelah reboot, selama layanan Docker aktif saat boot
(`sudo systemctl is-enabled docker`). Pengujian reboot masih ada di daftar belum selesai ([STAGE1.md](../STAGE1.md)).
