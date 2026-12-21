#!/usr/bin/env bash
# Sign an unsigned release APK (the CI artifact "barfi-release-unsigned-apk") with Barfi's release key.
#
# Usage: scripts/release/sign-apk.sh <unsigned.apk> <signed-out.apk>
#
# Everything secret comes from the environment; nothing is hard-coded and passwords never reach the command line
# (apksigner reads them with env:VAR):
#   BARFI_KEYSTORE            path to barfi-release.jks (required; never commit it)
#   BARFI_KEYSTORE_PASSWORD   keystore password (required)
#   BARFI_KEY_ALIAS           key alias (default: barfi)
#   BARFI_KEY_PASSWORD        key password (default: the keystore password)
# Tools:
#   APKSIGNER                 path to apksigner (default: apksigner on PATH, else $ANDROID_HOME/build-tools/<newest>/apksigner)
#   BARFI_EXPECTED_SIGNER     expected signer SHA-256 (hex, colons optional); default is the Barfi release key below
set -euo pipefail

IN=${1:?usage: sign-apk.sh <unsigned.apk> <signed-out.apk>}
OUT=${2:?usage: sign-apk.sh <unsigned.apk> <signed-out.apk>}
HERE=$(cd "$(dirname "$0")" && pwd)

: "${BARFI_KEYSTORE:?set BARFI_KEYSTORE to the path of barfi-release.jks}"
: "${BARFI_KEYSTORE_PASSWORD:?set BARFI_KEYSTORE_PASSWORD}"
export BARFI_KEY_PASSWORD=${BARFI_KEY_PASSWORD:-$BARFI_KEYSTORE_PASSWORD}
ALIAS=${BARFI_KEY_ALIAS:-barfi}
# Public certificate fingerprint of the Barfi release key (not a secret; it is printed by every signed APK).
EXPECTED=${BARFI_EXPECTED_SIGNER:-68770a2742dade61bd8ce451c07cbf5716dd0bb5d0720961cde39cf2f63a80e5}

if [ -z "${APKSIGNER:-}" ]; then
  if command -v apksigner >/dev/null; then APKSIGNER=apksigner
  elif [ -n "${ANDROID_HOME:-}" ]; then APKSIGNER=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)
  else echo "apksigner not found: set APKSIGNER or ANDROID_HOME" >&2; exit 1; fi
fi

# The CI build is already zipaligned (4-byte entries, 16 KiB native libs); apksigner keeps that alignment.
echo "== alignment of the unsigned input"
R=$(python3 "$HERE/zipalign_check.py" "$IN"); echo "$R"; [ "$R" = OK ]

mkdir -p "$(dirname "$OUT")"
echo "== signing (alias $ALIAS)"
"$APKSIGNER" sign \
  --ks "$BARFI_KEYSTORE" --ks-key-alias "$ALIAS" \
  --ks-pass env:BARFI_KEYSTORE_PASSWORD --key-pass env:BARFI_KEY_PASSWORD \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT" "$IN"

echo "== verifying signature"
CERTS=$("$APKSIGNER" verify --verbose --print-certs "$OUT")
echo "$CERTS" | grep -E "Verified using|Signer #1 certificate (SHA-256|DN)"
GOT=$(echo "$CERTS" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p' | head -1)
WANT=$(echo "$EXPECTED" | tr -d ': ' | tr 'A-F' 'a-f')
if [ "$GOT" != "$WANT" ]; then echo "signer mismatch: got $GOT, expected $WANT" >&2; exit 1; fi

echo "== alignment of the signed APK"
R=$(python3 "$HERE/zipalign_check.py" "$OUT"); echo "$R"; [ "$R" = OK ]

echo "== signed: $OUT ($(stat -c %s "$OUT") bytes), sha256 $(sha256sum "$OUT" | cut -d' ' -f1)"
echo "Next: python3 $HERE/verify-apk.py $OUT <versionName>"
