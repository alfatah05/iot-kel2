# Deploy — Node + Mosquitto + Nginx (MQTT)

Jalur default: **tanpa Docker**, tanpa WebSocket.

```text
Browser --> Nginx :443 --+-- /      --> web/dist (static)
                         +-- /api/* --> 127.0.0.1:3001 (Node / Fastify)
                                               |
                                               | MQTT 127.0.0.1:1883
                                               v
ESP32 --MQTT/TLS :8883--------------------> Mosquitto
```

---

## 1. Kode & env

```bash
cd /var/www/iot-kel2
git pull origin main

cp -n .env.example .env
nano .env
# wajib ganti: API_TOKEN, MQTT_PASS
mkdir -p data web/dist
```

## 2. Mosquitto

```bash
sudo apt update
sudo apt install mosquitto mosquitto-clients

# user backend + satu user per ESP (username = NODE_ID di firmware)
sudo mosquitto_passwd -c /etc/mosquitto/passwd backend
sudo mosquitto_passwd /etc/mosquitto/passwd lampu1

sudo cp deploy/mosquitto/iot.conf /etc/mosquitto/conf.d/iot.conf
sudo cp deploy/mosquitto/acl      /etc/mosquitto/acl
```

### Sertifikat TLS (port 8883)

Pakai sertifikat Let's Encrypt yang sudah ada dari certbot Nginx (domain yang sama):

```bash
sudo RENEWED_LINEAGE=/etc/letsencrypt/live/iot.domain-mu.com \
  sh deploy/mosquitto/certbot-deploy-hook.sh

# supaya ikut diperbarui otomatis tiap perpanjangan:
sudo cp deploy/mosquitto/certbot-deploy-hook.sh /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
```

```bash
sudo systemctl enable --now mosquitto
sudo systemctl restart mosquitto
sudo systemctl status mosquitto
```

### Firewall

```bash
sudo ufw allow 8883/tcp      # MQTT TLS untuk ESP
# 1883 TIDAK dibuka: hanya listen di 127.0.0.1
```

Kalau VPS punya firewall di panel provider, buka juga port 8883 di sana.

### Tes broker

```bash
mosquitto_sub -h 127.0.0.1 -u backend -P 'PASSWORD_BACKEND' -t 'iot/#' -v &
mosquitto_pub -h 127.0.0.1 -u backend -P 'PASSWORD_BACKEND' -t 'iot/lampu1/cmd' -m '{"x":1}'
```

---

## 3. Dependency & jalankan API

Node.js **22+**.

```bash
cd /var/www/iot-kel2/server
npm install --omit=dev
npm test            # 13 tes logika, tanpa broker

set -a && source ../.env && set +a
HOST=127.0.0.1 PORT=3001 node src/index.js
curl -s http://127.0.0.1:3001/api/health
# harus ada "transport":"mqtt" dan "mqttConnected":true
```

### systemd

`/etc/systemd/system/iot-kel2.service`:

```ini
[Unit]
Description=IoT Monitor API
After=network.target mosquitto.service
Wants=mosquitto.service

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
sudo journalctl -u iot-kel2 -f
```

---

## 4. Nginx (tidak berubah)

Static + proxy `/api` ke `127.0.0.1:3001`, lihat `deploy/nginx-iot.conf`. HTTPS: `sudo certbot --nginx -d iot.domain-mu.com`.

---

## 5. Tes ujung ke ujung (tanpa ESP)

Pura-pura jadi ESP `lampu1` (password node dari langkah 2). Karena port 1883 hanya lokal, jalankan di VPS:

```bash
mosquitto_pub -h 127.0.0.1 -u backend -P 'PASSWORD_BACKEND' -t iot/lampu1/status -r -m online
mosquitto_pub -h 127.0.0.1 -u backend -P 'PASSWORD_BACKEND' -t iot/lampu1/telemetry \
  -m '{"fw":"test","mode":"auto","devs":[{"id":"lampu","on":false}]}'

curl -s -H "Authorization: Bearer $API_TOKEN" http://127.0.0.1:3001/api/nodes
curl -s -X POST -H "Authorization: Bearer $API_TOKEN" -H 'Content-Type: application/json' \
  -d '{"dev":"lampu","action":"set","on":true}' http://127.0.0.1:3001/api/nodes/lampu1/cmd
```

Tes ACL (harus ditolak/diabaikan): login sebagai `lampu1` lalu publish ke `iot/lampu2/telemetry`.

## Ringkas

1. `git pull` + `.env` (API_TOKEN, MQTT_PASS) + `web/dist`
2. `apt install mosquitto`, user + ACL + TLS, buka 8883
3. `cd server && npm install --omit=dev && npm test`
4. systemd `iot-kel2` + Nginx
