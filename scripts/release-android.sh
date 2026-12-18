#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
fail() { echo "$1" >&2; exit 2; }
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
[[ -n "$sdk" && ( -f "$sdk/platforms/android-37/android.jar" || -f "$sdk/platforms/android-37.0/android.jar" ) ]] || fail "Missing Android SDK platform 37. Set ANDROID_HOME to a provisioned SDK."
tools="$sdk/build-tools/${DAYOS_BUILD_TOOLS:-37.0.0}"
for tool in zipalign apksigner aapt; do
  [[ -x "$tools/$tool" ]] || fail "Missing $tools/$tool"
done
for name in DAYOS_KEYSTORE DAYOS_KEY_ALIAS DAYOS_STORE_PASS DAYOS_KEY_PASS DAYOS_CERT_SHA256; do
  [[ -n ${!name:-} ]] || fail "Missing $name"
done
[[ -f "$DAYOS_KEYSTORE" && "${DAYOS_KEY_ALIAS,,}" != androiddebugkey ]] || fail "Supply a release keystore and alias."
cert=${DAYOS_CERT_SHA256//:/}
[[ "$cert" =~ ^[a-fA-F0-9]{64}$ ]] || fail "Invalid certificate fingerprint."
export -n DAYOS_STORE_PASS DAYOS_KEY_PASS
export ANDROID_HOME="$sdk" EXPO_OFFLINE=1 NODE_ENV=production
npx --no-install expo prebuild -p android --no-install
node tests/release.cjs --native
(cd android && ./gradlew --no-daemon -Pandroid.builder.sdkDownload=false :app:assembleRelease)
source_apk=android/app/build/outputs/apk/release/app-release-unsigned.apk
mkdir -p release-artifacts
temp=$(mktemp -d release-artifacts/build.XXXXXXXX)
trap 'rm -rf "$temp"' EXIT
"$tools/zipalign" -P 16 -f 4 "$source_apk" "$temp/aligned.apk"
apk="$temp/signed.apk"
DAYOS_STORE_PASS="$DAYOS_STORE_PASS" DAYOS_KEY_PASS="$DAYOS_KEY_PASS" \
  "$tools/apksigner" sign --ks "$DAYOS_KEYSTORE" --ks-key-alias "$DAYOS_KEY_ALIAS" \
  --ks-pass env:DAYOS_STORE_PASS --key-pass env:DAYOS_KEY_PASS --out "$apk" "$temp/aligned.apk"
report=$("$tools/apksigner" verify --verbose --print-certs "$apk")
grep -Fxiq "Signer #1 certificate SHA-256 digest: $cert" <<<"$report" || fail "Unexpected signing certificate."
if grep -Eiq 'CN[ ]*=[ ]*Android Debug|Signer #2 certificate' <<<"$report"; then fail "Unexpected signer."; fi
"$tools/zipalign" -c -P 16 4 "$apk"
python3 scripts/check-apk.py "$apk"
info=$("$tools/aapt" dump badging "$apk")
grep -Fqx "targetSdkVersion:'36'" <<<"$info" || fail "Unexpected target SDK."
grep -Fq "package: name='in.dayos.personal' versionCode='3' versionName='1.0.0'" <<<"$info" || fail "Unexpected package or version."
for permission in USE_BIOMETRIC USE_FINGERPRINT; do
  grep -Fq "android.permission.$permission" <<<"$info" || fail "Missing $permission in signed APK"
done
if grep -q 'application-debuggable' <<<"$info"; then fail "Debuggable package."; fi
out=release-artifacts/DayOS-1.0.0.apk
mv "$apk" "$out"
wc -c "$out"
sha256sum "$out"
