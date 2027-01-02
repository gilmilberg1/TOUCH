#!/usr/bin/env bash
# Package an existing Vite production build. Signing is a separate, private step.
set -euo pipefail
cd "$(dirname "$0")/.."
tools="${ANDROID_BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/36.0.0}"
platform="${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-36/android.jar}"
output="$(realpath -m "${1:?Supply an output APK path}")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/dex" "$tmp/assets"
cp -r dist/index.html dist/assets "$tmp/assets/"
"$tools/aapt2" compile --dir android/res -o "$tmp/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml \
  -A "$tmp/assets" -o "$tmp/table.apk" "$tmp/resources.zip"
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -encoding UTF-8 -1.8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$tmp/classes" android/TableActivity.java
else
  javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$tmp/classes" android/TableActivity.java
fi
"$tools/d8" --lib "$platform" --min-api 26 --output "$tmp/dex" "$tmp"/classes/io/github/gilmilberg1/touch/*.class
(cd "$tmp/dex" && zip -q "$tmp/table.apk" classes.dex)
"$tools/zipalign" -f 4 "$tmp/table.apk" "$output"
