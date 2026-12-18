#!/usr/bin/env bash
# Standalone hardware-test build from a clean checkout. Never sign the production ID with a temporary key.
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
[[ -f "$sdk/platforms/android-37/android.jar" || -f "$sdk/platforms/android-37.0/android.jar" ]] || { echo 'A provisioned Android SDK 37 is required.' >&2; exit 2; }
tools="$sdk/build-tools/37.0.0"
[[ ! -e android ]] || { echo 'Use a clean checkout without a generated android directory.' >&2; exit 2; }
export EXPO_OFFLINE=1 NODE_ENV=production
npx --no-install expo prebuild -p android --no-install
node tests/release.cjs --native
# Only the disposable checkout's application ID and label change, not its Java namespace.
sed -i "s/applicationId 'in.dayos.personal'/applicationId 'in.dayos.personal.biometricqa'/" android/app/build.gradle
grep -q "applicationId 'in.dayos.personal.biometricqa'" android/app/build.gradle
sed -i 's/>DayOS<\//>DayOS Biometric QA<\//' android/app/src/main/res/values/strings.xml
(cd android && ./gradlew --no-daemon --max-workers=2 -PreactNativeArchitectures=arm64-v8a,armeabi-v7a -Pandroid.builder.sdkDownload=false :app:assembleRelease)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export QA_PASSWORD="$(openssl rand -hex 20)"
keytool -genkeypair -keystore "$tmp/test.p12" -storepass:env QA_PASSWORD -keypass:env QA_PASSWORD -alias biometricqa -keyalg RSA -keysize 3072 -validity 90 -dname 'CN=DayOS Hardware Test'
"$tools/zipalign" -P 16 -f 4 android/app/build/outputs/apk/release/app-release-unsigned.apk "$tmp/aligned.apk"
apk="$tmp/DayOS-Biometric-QA.apk"
"$tools/apksigner" sign --ks "$tmp/test.p12" --ks-pass env:QA_PASSWORD --out "$apk" "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$apk"
"$tools/zipalign" -c -P 16 4 "$apk"
python3 scripts/check-apk.py "$apk"
info=$("$tools/aapt" dump badging "$apk")
grep -Fq "package: name='in.dayos.personal.biometricqa' versionCode='3'" <<<"$info"
for permission in USE_BIOMETRIC USE_FINGERPRINT; do
  grep -Fq "android.permission.$permission" <<<"$info"
done
mkdir -p release-artifacts
mv "$apk" release-artifacts/
sha256sum release-artifacts/DayOS-Biometric-QA.apk
