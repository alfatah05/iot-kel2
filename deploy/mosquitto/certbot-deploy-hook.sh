#!/bin/sh
# Hook Certbot untuk Mosquitto di Docker (/opt/mosquitto).
#
# Pasang:
#   sudo cp deploy/mosquitto/certbot-deploy-hook.sh /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
#   sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh
# Uji:
#   sudo RENEWED_LINEAGE=/etc/letsencrypt/live/dewa.nbil.my.id \
#     /etc/letsencrypt/renewal-hooks/deploy/mosquitto.sh

# Hanya sertifikat domain broker
[ "$(basename "$RENEWED_LINEAGE")" = "dewa.nbil.my.id" ] || exit 0

set -e
DEST=/opt/mosquitto/certs
cp -L "$RENEWED_LINEAGE/fullchain.pem" "$RENEWED_LINEAGE/privkey.pem" "$DEST/"
chown root:1883 "$DEST"/*.pem 2>/dev/null || chown root:root "$DEST"/*.pem
chmod 640 "$DEST"/*.pem
docker restart mosquitto
