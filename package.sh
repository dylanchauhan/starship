#!/bin/bash
set -eu
cd "$(dirname "$0")"
bash build.sh
dest="${1:-.}/Flight 15.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources"
cp Flight "$dest/MacOS/"
cp film.metal sound.wav "$dest/Resources/"
cat > "$dest/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Flight</string>
<key>CFBundleIdentifier</key><string>com.dylanchauhan.flight15</string>
<key>CFBundleName</key><string>Flight 15</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
xattr -d com.apple.FinderInfo "$dest/.." 2>/dev/null || true
codesign --force --sign - "$dest/.."
