#!/usr/bin/env bash
# Puts the finished Android file on the running emulator, the way a store phone gets it.
# scripts/android-install.sh <app.aab> <package>
set -uo pipefail
AAB=$1 PKG=$2
[ -f bundletool.jar ] || curl -fsSL -o bundletool.jar https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  bundletool.jar" | sha256sum -c - || exit 1
[ -f launch.keystore ] || keytool -genkeypair -keystore launch.keystore -storepass android -keypass android -alias t -keyalg RSA -validity 30 -dname CN=launch-test
java -jar bundletool.jar build-apks --bundle="$AAB" --output=app.apks --overwrite --connected-device --ks=launch.keystore --ks-pass=pass:android --ks-key-alias=t --key-pass=pass:android || exit 1
adb uninstall "$PKG" >/dev/null 2>&1
java -jar bundletool.jar install-apks --apks=app.apks || exit 1
