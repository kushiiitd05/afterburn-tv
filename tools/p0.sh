#!/bin/bash
# PERF_PLAN P0 baseline. Read-only on the TV: installs nothing, changes no setting.
# usage: tools/p0.sh <tv-ip[:port]> [runs=3]
# Compares nothing by itself: read summary.tsv and check the screenshots show the expected page.
set -uo pipefail
[ $# -ge 1 ] || { echo "usage: $0 <tv-ip[:port]> [runs]"; exit 2; }
ADB="${ADB:-$HOME/Library/Caches/Afterburn/platform-tools/adb}"
TV="$1"; [[ "$TV" == *:* ]] || TV="$TV:5555"
RUNS="${2:-3}"; PKG=tv.afterburn.preview
OUT="${P0_OUT:-$HOME/Library/Caches/Afterburn/p0}/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$OUT"
a(){ "$ADB" -s "$TV" shell "$@" </dev/null | tr -d '\r'; }
"$ADB" connect "$TV"
[ "$("$ADB" -s "$TV" get-state 2>/dev/null)" = device ] || { echo "TV not ready. VPN off? Debugging on? Accept the prompt on the TV."; exit 1; }

# Keep a copy of the installed build before anything else ever touches it.
APK=$(a pm path $PKG | sed -n 's/^package://p' | head -1)
[ -n "$APK" ] || { echo "Afterburn is not installed on this TV."; exit 1; }
"$ADB" -s "$TV" pull "$APK" "$OUT/installed.apk" >/dev/null || { echo "APK backup failed"; exit 1; }
shasum -a 256 "$OUT/installed.apk" | tee "$OUT/installed.sha256"

temps(){ a 'cat /sys/class/thermal/thermal_zone*/temp 2>/dev/null' | tr '\n' ' '; }
{ for p in ro.product.model ro.build.version.release ro.product.cpu.abi; do echo "$p=$(a getprop $p)"; done
  a dumpsys package $PKG | grep -E 'versionName|versionCode|lastUpdateTime'
  a dumpsys webviewupdate | grep -i 'current webview'
  a wm size; a wm density; a dumpsys display | grep -ioE 'fps=[0-9.]+|refreshRate[= ][0-9.]+' | sort -u | head
  a dumpsys SurfaceFlinger | grep -iE 'GLES' | head -1; a head -3 /proc/meminfo; echo "temp_before=$(temps)"; } > "$OUT/facts.txt"
cat "$OUT/facts.txt"

launch(){ a am start -W -n $PKG/.Hub; }
for i in 1 2 3 4 5; do
  a am force-stop $PKG; sleep 1; echo "cold $(launch | sed -n 's/^TotalTime: //p')"; sleep 3
  a input keyevent 3; sleep 2;   echo "warm $(launch | sed -n 's/^TotalTime: //p')"; sleep 1
done | tee "$OUT/start.txt"

go(){ a input keyevent 84; sleep 1.2; a input text "$1"; sleep .4; a input keyevent 66; sleep 2.5; }
keys(){ a "for i in 1 2 3 4 5 6; do input keyevent $1; sleep .3; done; for i in 1 2 3 4 5 6; do input keyevent $2; sleep .3; done"; }
get(){ sed -n "s/.*$1: *\([0-9.]*\).*/\1/p" "$2" | head -1; }
printf 'screen\trun\tframes\tjanky_pct\tp50\tp90\tp95\tp99\tmissed_vsync\tslow_ui\tslow_bitmap\tslow_draw\n' > "$OUT/summary.tsv"
rec(){ # screen run
  local f="$OUT/$1_$2.txt"; a dumpsys gfxinfo $PKG > "$f"; a dumpsys gfxinfo $PKG framestats > "$OUT/$1_$2.framestats"
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$(get 'Total frames rendered' $f)" \
   "$(sed -n 's/^Janky frames: .*(\([0-9.]*\)%).*/\1/p' $f | head -1)" "$(get '50th percentile' $f)" "$(get '90th percentile' $f)" \
   "$(get '95th percentile' $f)" "$(get '99th percentile' $f)" "$(get 'Number Missed Vsync' $f)" "$(get 'Number Slow UI thread' $f)" \
   "$(get 'Number Slow bitmap uploads' $f)" "$(get 'Number Slow issue draw commands' $f)" | tee -a "$OUT/summary.tsv"
  [ "$2" = 1 ] && "$ADB" -s "$TV" exec-out screencap -p > "$OUT/$1.png" </dev/null; true; }
reset(){ a dumpsys gfxinfo $PKG reset >/dev/null; }

for r in $(seq "$RUNS"); do
  a am force-stop $PKG; launch >/dev/null; sleep 4
  reset; keys 22 21; rec Home $r
  for s in Movies Music Anime Manga NBA F1 PS5; do
    reset; go $s; rec enter_$s $r        # includes the native search dialog
    reset; keys 22 21; rec move_$s $r
  done
done
{ a dumpsys meminfo $PKG | grep -E 'TOTAL PSS|Graphics:|Native Heap:|Java Heap:'; a dumpsys meminfo | grep -iE 'afterburn|sandboxed|webview' | head; echo "temp_after=$(temps)"; } | tee "$OUT/memory.txt"
a input keyevent 3
echo "Saved: $OUT"
