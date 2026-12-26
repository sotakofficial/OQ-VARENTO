#!/usr/bin/env sh
set -eu
command -v openssl >/dev/null 2>&1 || { echo "OpenSSL is required to create local TLS certificates." >&2; exit 1; }
CERT_DIR="infra/docker/certs"
mkdir -p "$CERT_DIR"
openssl req -x509 -nodes -newkey rsa:3072 -keyout "$CERT_DIR/privkey.pem" -out "$CERT_DIR/fullchain.pem" -days 30 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
chmod 600 "$CERT_DIR/privkey.pem"
chmod 644 "$CERT_DIR/fullchain.pem"
printf 'Local TLS certificate created in %s\n' "$CERT_DIR"
