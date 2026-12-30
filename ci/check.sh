#!/usr/bin/env bash
set -euo pipefail
case "$1" in
tv|mobile|star|navi)
  export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
  ;;
esac
case "$1" in
tv|mobile)
  sdkmanager 'platforms;android-37.0' 'build-tools;37.0.0'
  if [[ "$1" == tv ]]; then python3 ci/universal.py; fi
  cd "clients/android-$1"
  bash gradlew --no-daemon --max-workers=3 "-Powntv.corePath=$PWD/../owntv-core" :app:assembleStandardDebug
  find app/build/outputs -name '*.apk' -size +1M | grep .
  ;;
star)
  sdkmanager 'platforms;android-37.2' 'build-tools;37.0.0'
  cd star/android
  bash gradlew --no-daemon :app:assembleMobileDebug
  find app/build/outputs -name '*.apk' -size +1M | grep .
  ;;
radio)
  cd radio
  npm ci --no-audit --no-fund --ignore-scripts
  npm run build
  test -s dist/index.html
  export JAVA_HOME="$JAVA_HOME_21_X64"
  export PATH="$JAVA_HOME/bin:$PATH"
  ./node_modules/.bin/cap add android
  python3 scripts/android-tv-patch.py 1
  python3 scripts/android-native-patch.py
  cd android
  bash gradlew --no-daemon :app:assembleDebug
  test -s app/build/outputs/apk/debug/app-debug.apk
  ;;
desktop|windows|mac|macintel|navi)
  npm install -g pnpm@10.33.0
  cd desktop
  pnpm install --frozen-lockfile --ignore-scripts
  if [[ "$1" == navi ]]; then
    pnpm nx build web --configuration=pwa --skip-nx-cache
    cd ..
    node navi/scripts/prepare-www.mjs desktop/dist/apps/web navi/android/app/src/main/assets/www
    node navi/scripts/bundle-account.mjs
    test -s navi/android/app/src/main/assets/www/index.html
    sdkmanager 'platforms;android-37.2' 'build-tools;37.0.0' 'ndk;28.2.13676358'
    python3 ci/navi_unified.py
    cp ci/ModePicker.java navi/android/app/src/main/java/app/ottprime/navi/ui/
    
    cd navi/android
    bash gradlew --no-daemon :backend:backendTests :app:assembleDebug
    apk=app/build/outputs/apk/debug/app-debug.apk
    test -s "$apk"
    unzip -Z1 "$apk" > "$RUNNER_TEMP/navi-files.txt"
    grep -Fx assets/www/index.html "$RUNNER_TEMP/navi-files.txt"
    grep -Fx assets/extension/manifest.json "$RUNNER_TEMP/navi-files.txt"
    grep -Fx assets/extension/player.html "$RUNNER_TEMP/navi-files.txt"
  else
    pnpm nx build electron-backend --configuration=production --skip-nx-cache
    case "$1" in
      windows|macintel) arch=x64 ;;
      mac) arch=arm64 ;;
      desktop) exit 0 ;;
    esac
    pnpm nx build web --configuration=production --skip-nx-cache
    echo "Target architecture for packaging: $arch"
  fi
  ;;
extension|web)
  cd star
  node --check background.js
  test -s player.html
  node -e "const m=require('./manifest.json'); if(m.manifest_version!==3) process.exit(1); Object.values(m.icons).forEach(p=>require('fs').accessSync(p))"
  node firefox/build.mjs
  if [[ "$1" == extension ]]; then
    zip -qr "$RUNNER_TEMP/ottprime.zip" . -x 'android/*' 'firefox/*' 'dist/*' 'tests/*' 'tools/*' '.*'
    unzip -tq "$RUNNER_TEMP/ottprime.zip"
  fi
  ;;
*) exit 2 ;;
esac
