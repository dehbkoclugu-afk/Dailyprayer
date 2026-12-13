#!/bin/bash
# Capture the actual Release simulator app. No demo content or account data.
set -euo pipefail
app=$(find "$HOME/Library/Developer/Xcode/DerivedData" -maxdepth 6 -type d -path '*/Build/Products/Release-iphonesimulator/*.app' -print -quit)
test -n "$app"
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
test "$bundle" = com.lumen.dailyprayer
device=$(xcrun simctl list devices available -j | python3 -c '
import sys,json
devices=json.load(sys.stdin)["devices"]
supported=["iPhone 17 Pro Max","iPhone 16 Pro Max","iPhone 15 Pro Max"]
for runtime in reversed(list(devices)):
    for name in supported:
        for device in devices[runtime]:
            if device["name"] == name:
                print(device["udid"])
                sys.exit(0)
sys.exit("No supported iPhone simulator available")')
xcrun simctl boot "$device" || true
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
xcrun simctl status_bar "$device" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
mkdir -p apple-captures
for lang in en tr es de fr pt; do
  mkdir -p "apple-captures/$lang"
  xcrun simctl terminate "$device" "$bundle" || true
  xcrun simctl launch "$device" "$bundle" -AppleLanguages "($lang)"
  sleep 6
  capture() {
    xcrun simctl openurl "$device" "lumen://$1"
    sleep "$2"
    xcrun simctl io "$device" screenshot --type=png "apple-captures/$lang/$3.png"
  }
  capture today 3 01-today
  capture pray 3 02-pray
  capture 'player?id=morning-light' 3 03-player
  capture 'plan/peace-7' 3 04-plan
  if [[ "$lang" != fr && "$lang" != pt ]]; then
    capture bible 3 05-bible
    capture 'read?b=PSA&c=22' 3 06-reader
  fi
  if [[ "$lang" == en ]]; then
    capture paywall 18 07-review
  fi
done
