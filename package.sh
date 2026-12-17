#!/bin/bash
set -eu
cd "$(dirname "$0")"
bash build.sh
stage=$(mktemp -d)
dest="$stage/Flight 15 II.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources"
cp Flight "$dest/MacOS/"
cp film.metal sound.wav "$dest/Resources/"
cp -R plates "$dest/Resources/"
cat > "$dest/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Flight</string>
<key>CFBundleIdentifier</key><string>com.dylanchauhan.flight15ii</string>
<key>CFBundleName</key><string>Flight 15</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
xattr -d com.apple.FinderInfo "$dest/.." 2>/dev/null || true
codesign --force --sign - "$dest/.."
ditto --norsrc "$stage/Flight 15 II.app" "${1:-.}/Flight 15 II.app"
codesign --verify --deep "${1:-.}/Flight 15 II.app"
