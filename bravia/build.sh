#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export CACHE="${CACHE:-$HOME/Library/Caches/Afterburn}"
export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17)}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="${BUILD_TOOLS:-$CACHE/build35/android-15}"
JAR="${ANDROID_JAR:-$CACHE/android34/android-34/android.jar}"
export OUT="$CACHE/work"
umask 077
# AFTERBURN_DEBUG=1 builds a debuggable copy (WebView DevTools) under another name. Never release that file.
APK="${AFTERBURN_DEBUG:+$CACHE/Afterburn-debug.apk}"; APK="${APK:-Afterburn-preview.apk}"
mkdir -p "$OUT/classes"
echo "8d8064c1636fdaef7189dd9055c7d59950a8940a12f2293956446ec3c109fd82  $CACHE/qr.jar" |shasum -a 256 -c -
python3 prepare.py
# The native boxes use the same two fonts as the pages.
rm -rf "$OUT/res"; cp -R res "$OUT/res"; mkdir -p "$OUT/res/font"
cp ../edition/assets/Anton.ttf "$OUT/res/font/anton.ttf"; cp ../edition/assets/Barlow.ttf "$OUT/res/font/barlow.ttf"
"$BT/aapt2" compile --dir "$OUT/res" -o "$OUT/res.zip"
"$BT/aapt2" link ${AFTERBURN_DEBUG:+--debug-mode} -o "$OUT/base.apk" --manifest AndroidManifest.xml -I "$JAR" -0 wav --java "$OUT/gen" -A "$OUT/assets" "$OUT/res.zip"
javac --release 8 -cp "$JAR:$CACHE/qr.jar" -d "$OUT/classes" src/*.java "$OUT/gen/tv/afterburn/preview/R.java"
"$BT/d8" --lib "$JAR" --min-api 30 --output "$OUT" "$OUT/classes"/tv/afterburn/preview/*.class "$CACHE/qr.jar"
(cd "$OUT"; zip -q -u base.apk classes.dex)
"$BT/zipalign" -f 4 "$OUT/base.apk" "$OUT/aligned.apk"
KEYDIR="$HOME/Library/Application Support/Afterburn"
mkdir -p "$KEYDIR"
if [ ! -f "$KEYDIR/preview.p12" ]; then
  openssl rand -hex 24 > "$KEYDIR/keypass"
  keytool -genkeypair -alias afterburn -dname 'CN=Afterburn Local Preview' -keyalg RSA -keysize 3072 -validity 1825 -keystore "$KEYDIR/preview.p12" -storepass:file "$KEYDIR/keypass"
fi
"$BT/apksigner" sign --ks "$KEYDIR/preview.p12" --ks-pass "file:$KEYDIR/keypass" --out "$APK" "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose "$APK"
"$BT/aapt2" dump badging "$APK" |grep -E '^(package:|sdkVersion:|targetSdkVersion:|uses-permission|leanback-launchable|uses-feature)'
ls -lh "$APK"
