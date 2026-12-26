#!/usr/bin/env bash
# Creates the upload key (once) and writes public/.well-known/assetlinks.json.
#
#   ./android/scripts/make-upload-key.sh                # upload key only
#   ./android/scripts/make-upload-key.sh AA:BB:CC:...   # also add the Play signing key
#
# Run it again after Play Console shows the "App signing key certificate"
# SHA-256, and pass that value, so the site trusts the build Google ships.
set -euo pipefail

android_dir=$(cd "$(dirname "$0")/.." && pwd)
repo=$(cd "$android_dir/.." && pwd)
props="$android_dir/keystore.properties"
keystore="$android_dir/sayad-upload.jks"
play_fp="${1:-}"

keytool="keytool"
if ! command -v keytool >/dev/null 2>&1 && [ -n "${JAVA_HOME:-}" ]; then
  keytool="$JAVA_HOME/bin/keytool"
fi
if ! "$keytool" -help >/dev/null 2>&1; then
  echo "keytool not found. Install a JDK 17 and set JAVA_HOME." >&2
  exit 1
fi

if [ ! -f "$keystore" ]; then
  password=$(openssl rand -hex 12)
  "$keytool" -genkeypair -v \
    -keystore "$keystore" \
    -alias sayad \
    -keyalg RSA -keysize 4096 -validity 10000 \
    -storepass "$password" -keypass "$password" \
    -dname "CN=Sayad Mohammedia, O=Sayad Mohammedia, C=MA" >/dev/null
  printf 'storeFile=android/sayad-upload.jks\nstorePassword=%s\nkeyAlias=sayad\nkeyPassword=%s\n' \
    "$password" "$password" > "$props"
  echo "Created $keystore"
  echo "Created $props"
  echo "Keep both files safe and out of git. Losing them blocks all future updates."
fi

store_password=$(sed -n 's/^storePassword=//p' "$props")
upload_fp=$("$keytool" -list -v -keystore "$keystore" -alias sayad -storepass "$store_password" \
  | sed -n 's/^[[:space:]]*SHA256: //p' | head -1)

mkdir -p "$repo/public/.well-known"

{
  echo '['
  echo '  {'
  echo '    "relation": ["delegate_permission/common.handle_all_urls"],'
  echo '    "target": {'
  echo '      "namespace": "android_app",'
  echo '      "package_name": "ma.sayad.mohammedia",'
  echo '      "sha256_cert_fingerprints": ['
  echo "        \"$upload_fp\""
  if [ -n "$play_fp" ]; then
    echo "        ,\"$play_fp\""
  fi
  echo '      ]'
  echo '    }'
  echo '  }'
  echo ']'
} > "$repo/public/.well-known/assetlinks.json"

echo "Upload key SHA-256: $upload_fp"
echo "Wrote public/.well-known/assetlinks.json"
if [ -z "$play_fp" ]; then
  echo "TODO: after the first upload, run this again with the Play signing key SHA-256."
fi
