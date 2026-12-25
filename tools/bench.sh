#!/bin/bash
# Focus-move smoothness on the TV, with arrow keys that really move on each page.
# usage: bench.sh <tv-ip:port> [rounds=2]   Prints: page, frames, janky %, p90 per round.
ADB="${ADB:-$HOME/Library/Caches/Afterburn/platform-tools/adb}"; T="$1"; N="${2:-2}"; P=tv.afterburn.preview
a(){ "$ADB" -s "$T" shell "$@" </dev/null; }
front(){ case "$(a dumpsys window | grep -m1 mCurrentFocus)" in *$P*) ;; *) echo "STOP: Afterburn not in front"; exit 1;; esac; }
m(){ local n=$1; shift; front; a "dumpsys gfxinfo $P reset >/dev/null; for x in $*; do input keyevent \$x; sleep .25; done; dumpsys gfxinfo $P" |
 awk -v n="$n" '/Total frames rendered/&&!f{f=$NF} /^Janky frames:/&&!j{j=$4} /90th perc/&&!q{q=$NF} END{printf "%-8s %4s %9s %s\n",n,f,j,q}'; }
go(){ front; a "input keyevent 84; sleep 1; input text $1; sleep .3; input keyevent 66; sleep 2"; }
a input keyevent 224; sleep 1  # wake, or leave the screensaver
a am force-stop $P; a monkey -p $P -c android.intent.category.LEANBACK_LAUNCHER 1 >/dev/null 2>&1; sleep 4
W="22 22 22 21 21 21 20 19" # along the spines and back, then down and up the buttons
for r in $(seq "$N"); do m Home $W; done
for s in ${PAGES:-Movies Anime Manga NBA F1 Music PS5}; do go $s; for r in $(seq "$N"); do m $s $W; done; done
a input keyevent 3
