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
docs="$(xcrun simctl get_app_container "$device" "$bundle" data)/Documents"
mkdir -p "$docs"
for lang in en tr es de fr pt; do
  mkdir -p "apple-captures/$lang"
  xcrun simctl terminate "$device" "$bundle" || true
  echo welcome > "$docs/capture-request"
  : > "$docs/capture-ready"
  xcrun simctl launch "$device" "$bundle" -AppleLanguages "($lang)"
  capture() {
    echo "$1" > "$docs/capture-tmp"
    mv "$docs/capture-tmp" "$docs/capture-request"
    for _ in $(seq 1 50); do
      if [[ "$(cat "$docs/capture-ready")" == "$1" ]]; then break; fi
      sleep 0.6
    done
    sleep "$2"
    xcrun simctl io "$device" screenshot --type=png "apple-captures/$lang/$3.png"
    test "$(cat "$docs/capture-ready")" = "$1"
  }
  capture welcome 1 00-welcome
  capture '/(tabs)/today' 1 01-today
  capture '/(tabs)/pray' 1 02-pray
  capture '/plan/peace-7' 1 04-plan
  if [[ "$lang" != fr && "$lang" != pt ]]; then
    capture '/(tabs)/bible' 1 05-bible
    capture '/read?b=PSA&c=22' 1 06-reader
  fi
  capture '/player?id=morning-light' 1 03-player
  if [[ "$lang" == en ]]; then
    capture '/paywall' 16 07-review
    capture '/(tabs)/today' 1 08-return
    capture '/paywall?catalog=test' 2 09-catalog
  fi
done
