#!/usr/bin/env bash
# Starts the finished Android file on the running emulator, the way a store phone gets it.
# scripts/android-launch.sh <app.aab> <package> <folder for pictures and log>
# Fails if the app closes, reports a crash or shows no full board after 45 seconds, on the first start and on the second.
# With a browser part older than 108 (capacitor.config.json) the page that says what to update has to be there instead.
set -uo pipefail
AAB=$1 PKG=$2 OUT=$3; mkdir -p "$OUT"
bash "$(dirname "$0")/android-install.sh" "$AAB" "$PKG" || exit 1
adb shell "wm size 540x1200; wm density 210" # an everyday phone layout with a quarter of the points
BAD=0
for n in 1 2; do
  adb logcat -c
  adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
  for s in 15 45; do sleep $((s == 15 ? 15 : 30)); adb exec-out screencap -p > "$OUT/start$n-${s}s.png"; done
  adb logcat -d > "$OUT/start$n.log"
  PID=$(adb shell pidof "$PKG" | tr -d '\r')
  TOP=$(adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | tr -d '\r')
  VIEW=$(grep -oE 'Loading com.google.android.webview version [0-9]+' "$OUT/start$n.log" | grep -oE '[0-9]+$' | tail -1); SIZE=$(stat -c %s "$OUT/start$n-45s.png")
  adb forward tcp:9333 "localabstract:webview_devtools_remote_$PID" >/dev/null 2>&1
  PAGE=$(curl -s -m 10 http://127.0.0.1:9333/json | grep -oE 'https://localhost/[a-z.-]*' | head -1)
  echo "start $n: page ${PAGE:-none}, browser part ${VIEW:-unknown}, picture $SIZE bytes"
  if grep -A12 'FATAL EXCEPTION' "$OUT/start$n.log" | grep -q "$PKG"; then echo "FAIL start $n: it crashed"; grep -A14 'FATAL EXCEPTION' "$OUT/start$n.log" | head -30; BAD=1
  elif [ -z "$PID" ]; then echo "FAIL start $n: it is not running"; BAD=1
  elif [ "${VIEW:-999}" -lt 108 ] && [[ "$PAGE" != *old-phone.html ]]; then echo "FAIL start $n: no page that says what to update"; BAD=1
  elif [ "${VIEW:-999}" -ge 108 ] && ! node "$(dirname "$0")/android-play/run.mjs" "$PKG" "$OUT/board$n" board; then echo "FAIL start $n: no full board on the screen"; BAD=1
  elif ! grep -q "$PKG" <<<"$TOP"; then echo "NOTE start $n: something else is in front: $TOP"; else echo "PASS start $n: running as $PID, in front"; fi
  grep -E 'Capacitor/Console|chromium.*(ERROR|Uncaught)' "$OUT/start$n.log" | tail -n 8
  adb shell am force-stop "$PKG"; sleep 2
done
exit $BAD
