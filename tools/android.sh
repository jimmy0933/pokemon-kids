#!/bin/sh
# 打包未簽章的 APK：tools/android.sh 輸出.apk（需要 Godot 4.6.3 與匯出範本、Android SDK、JDK 17 以上）
set -e
cd "$(dirname "$0")/.."
OUT=$(realpath -m "$1"); V=4.6.3.stable; B=game/android/build
T=${GODOT_TEMPLATES:-$HOME/.local/share/godot/export_templates/$V}
rm -rf game/android; mkdir -p $B "$(dirname "$OUT")"
unzip -q "$T/android_source.zip" -d $B; echo $V > game/android/.build_version; touch game/android/.gdignore
sed -i "s/buildTools *: '[0-9.]*'/buildTools: '36.0.0'/" $B/config.gradle
# Android 11 以後要先宣告，才能使用手機的朗讀功能
sed -i 's#    <application#    <queries><intent><action android:name="android.intent.action.TTS_SERVICE" /></intent></queries>\n\n&#' $B/src/main/AndroidManifest.xml
grep -q TTS_SERVICE $B/src/main/AndroidManifest.xml
godot --headless --path game --import
godot --headless --path game --export-release Android "$OUT"
test -s "$OUT"
