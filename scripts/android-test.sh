#!/usr/bin/env bash
# Starts the finished Android file twice and then plays it: android-launch.sh, then android-play/run.mjs.
# scripts/android-test.sh <app.aab> <package> <folder for pictures and logs> [ads|phone]
# On a fresh virtual phone Google's own services update themselves once and take the running app down with them.
# Only when the phone's log says exactly that, everything is done again, at most twice. Any other failure counts at once.
set -uo pipefail
AAB=$1 PKG=$2 OUT=$3 PLAY=${4:-}; HERE=$(dirname "$0")
adb shell settings put global hide_error_dialogs 1 # or "Pixel Launcher isn't responding" lies on top of the game
for try in 1 2 3; do
  if bash "$HERE/android-launch.sh" "$AAB" "$PKG" "$OUT/try$try"; then
    if [ -z "$PLAY" ] || node "$HERE/android-play/run.mjs" "$PKG" "$OUT/try$try/play" "$PLAY"; then exit 0; fi
  fi
  grep -rqE "Killing [0-9]+:$PKG.* in dying proc com\.google\.android\.gms" "$OUT/try$try" || exit 1
  echo "AGAIN: Google's services restarted and closed the game (try $try)"
done
exit 1
