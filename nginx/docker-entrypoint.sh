#!/usr/bin/env bash
set -euo pipefail

# HTTPS pour nginx/https.conf (bloc :443). Deux modes, choisis à CHAQUE
# démarrage du conteneur :
#  1. DOMAIN défini ET certificat Let's Encrypt présent dans /etc/letsencrypt
#     (monté depuis l'hôte, voir docker-compose.yml) : on l'utilise.
#  2. Sinon : certificat auto-signé (localhost + IP LAN), comme avant.
# nginx lit toujours /etc/nginx/tls/{cert,key}.pem, quel que soit le mode.
CERT_DIR=/etc/nginx/tls
mkdir -p "$CERT_DIR"

DOMAIN="${DOMAIN:-}"
LE_DIR="/etc/letsencrypt/live/${DOMAIN}"

# On supprime d'abord les anciens fichiers : en mode auto-signé, openssl
# écrirait sinon À TRAVERS un lien symbolique vers le dossier Let's Encrypt
# (monté en lecture seule, donc erreur).
rm -f "$CERT_DIR/cert.pem" "$CERT_DIR/key.pem"
: > /etc/nginx/hsts.conf

if [[ -n "$DOMAIN" && -r "$LE_DIR/fullchain.pem" && -r "$LE_DIR/privkey.pem" ]]; then
	echo "Using Let's Encrypt certificate for ${DOMAIN}."
	ln -s "$LE_DIR/fullchain.pem" "$CERT_DIR/cert.pem"
	ln -s "$LE_DIR/privkey.pem"   "$CERT_DIR/key.pem"
	# HSTS (le navigateur n'ouvrira plus ce site qu'en HTTPS pendant 1 an) :
	# seulement avec un vrai certificat, jamais avec l'auto-signé.
	echo 'add_header Strict-Transport-Security "max-age=31536000" always;' > /etc/nginx/hsts.conf
else
	# HOST_IP est transmis par docker-compose (lui-même alimenté par le
	# Makefile). Ajoutée au certificat UNIQUEMENT si c'est une vraie IPv4 :
	# le Makefile se rabat sur "localhost" quand il ne trouve aucune IP, et
	# "IP:localhost" ferait échouer openssl, donc planter nginx (set -e).
	SAN="DNS:localhost,IP:127.0.0.1"
	if [[ -n "$DOMAIN" ]]; then
		SAN="${SAN},DNS:${DOMAIN},DNS:www.${DOMAIN}"
	fi
	HOST_IP="${HOST_IP:-}"
	if [[ "$HOST_IP" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ && "$HOST_IP" != "127.0.0.1" ]]; then
		SAN="${SAN},IP:${HOST_IP}"
	else
		echo "HOST_IP='${HOST_IP}' is not a LAN IPv4 address, certificate will only cover localhost."
	fi

	echo "No Let's Encrypt certificate found, generating self-signed TLS certificate for: ${SAN}"
	openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
		-keyout "$CERT_DIR/key.pem" \
		-out "$CERT_DIR/cert.pem" \
		-subj "/CN=localhost" \
		-addext "subjectAltName=${SAN}"
fi
echo "TLS certificate ready."

# Finally run nginx (or the CMD passed)
exec "$@"