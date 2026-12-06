# OllaiBooks Offline POS — Mobile APK & iOS Package

This folder isolates all native Capacitor mobile packaging content for the **OllaiBooks Offline POS** app (kept separate from the Expo voice agent app in `mobile/voice-agent-app/` and the web/API apps in `apps/`).

## Contents

- `capacitor.config.json` — Capacitor app ID (`com.ollaibooks.pos`), production POS URL, and splash settings
- `assets/` — Android & iOS adaptive icons and splash screens
- `www/` — Lightweight POS web shell assets (populated by `prepare-apk.js` from `apps/web/public`)
- `android-kotlin-dependencies.gradle` — Gradle init script aligning Kotlin stdlib artifacts
- `prepare-apk.js` — Copies POS shell assets into `apk/www/`
- `build-apk.js` — End-to-end local Android `.apk` build script (`apk/OllaiBooks.apk`)

## Local Android APK Build

```bash
cd apk
npm install
npm run build:apk
```

Requires Java JDK 17–21 and Android SDK. Tagged releases (`v*`) also build and attach `OllaiBooks.apk` automatically via `.github/workflows/build-native-apps.yml`.
