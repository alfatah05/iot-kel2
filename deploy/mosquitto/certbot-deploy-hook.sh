#!/bin/sh
# Salin sertifikat Let's Encrypt agar bisa dibaca user mosquitto, lalu restart broker.
#
# Pasang sebagai hook perpanjangan otomatis:
#   sudo cp deploy/mosquitto/certbot-deploy-hook.sh /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
#   sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
# Jalankan sekali manual untuk pertama kali:
#   sudo RENEWED_LINEAGE=/etc/letsencrypt/live/iot.domain-mu.com sh deploy/mosquitto/certbot-deploy-hook.sh
set -e
DEST=/etc/mosquitto/certs
mkdir -p "$DEST"
cp "$RENEWED_LINEAGE/chain.pem" "$RENEWED_LINEAGE/fullchain.pem" "$RENEWED_LINEAGE/privkey.pem" "$DEST/"
chown mosquitto:mosquitto "$DEST"/*.pem
chmod 640 "$DEST"/*.pem
systemctl restart mosquitto
