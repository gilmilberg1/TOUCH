#!/usr/bin/env bash
# Package an existing Vite production build as an Android App Bundle (.aab) for Google Play.
# Mirrors build.sh, but links resources in protobuf format and assembles the module with bundletool.
set -euo pipefail
cd "$(dirname "$0")/.."
tools="${ANDROID_BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/36.0.0}"
platform="${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-36/android.jar}"
bundletool="${BUNDLETOOL_JAR:?Supply BUNDLETOOL_JAR}"
output="$(realpath -m "${1:?Supply an output AAB path}")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/assets" "$tmp/module/manifest" "$tmp/module/dex"
cp -r dist/index.html dist/assets "$tmp/assets/"
"$tools/aapt2" compile --dir android/res -o "$tmp/resources.zip"
"$tools/aapt2" link --proto-format -I "$platform" --manifest android/AndroidManifest.xml \
  -A "$tmp/assets" -o "$tmp/linked.apk" "$tmp/resources.zip"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$tmp/classes" android/TableActivity.java
"$tools/d8" --lib "$platform" --min-api 26 --output "$tmp/module/dex" "$tmp"/classes/io/github/gilmilberg1/touch/*.class
(cd "$tmp/module" && unzip -q "$tmp/linked.apk" && mv AndroidManifest.xml manifest/ && zip -qr "$tmp/base.zip" .)
rm -f "$output"
java -jar "$bundletool" build-bundle --modules="$tmp/base.zip" --output="$output"
java -jar "$bundletool" validate --bundle="$output" > /dev/null
