#!/bin/bash
set -eu
app="dist/Simple PDF.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources" dist/build
cp Info.plist "$app/Info.plist"
python3 build.py
python3 icon.py
for arch in arm64 x86_64; do
  swiftc -O -module-cache-path dist/build/cache -target "$arch-apple-macos13.0" Mac.swift -o "dist/build/$arch"
done
lipo -create dist/build/arm64 dist/build/x86_64 -output "$app/MacOS/SimplePDF"
codesign --force --sign - "dist/Simple PDF.app"
codesign --verify --strict "dist/Simple PDF.app"
ditto -c -k --keepParent "dist/Simple PDF.app" dist/SimplePDF-macOS-universal.zip
