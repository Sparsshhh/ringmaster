#!/bin/sh
# Build The Don, replace /Applications/The Don.app and relaunch it (one command instead of five).
set -e
cd "$(dirname "$0")/.."
APP="/Applications/The Don.app"
npm run dist
pkill -f "$APP/Contents/MacOS" || true
sleep 1
rm -rf "$APP"
cp -R "release/mac-arm64/The Don.app" /Applications/
xattr -dr com.apple.quarantine "$APP"
open "$APP"
echo "installed and relaunched: $APP"
