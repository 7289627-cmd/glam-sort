# GLAM SORT! — Multi-Platform Launch Guide

Publishing **GLAM SORT!** across **CrazyGames (Web)**, **Google Play (Android)**, and **Apple App Store (iOS)** is 100% allowed — CrazyGames' standard Developer Portal submission is **non-exclusive** (just never put external App Store download links inside the CrazyGames web build, which `build:cg` already keeps clean).

---

## 1. CrazyGames Web Launch (Fastest Path to Ad Revenue — Upload Today!)

1. Create / log into your account at [developer.crazygames.com](https://developer.crazygames.com/).
2. Click **Submit New Game** and upload:
   - **Game Zip:** `releases/glam-sort-crazygames-full.zip` (`0.65 MB`, `46` files — well below the `20 MB` mobile-homepage target and `50 MB` limit!).
   - **Landscape Cover (1920×1080):** `releases/store-art/crazygames-landscape-1920x1080.png`
   - **Portrait Cover (800×1200):** `releases/store-art/crazygames-portrait-800x1200.png`
   - **Square Cover (800×800):** `releases/store-art/crazygames-square-800x800.png`
3. **Recommended Listing Copy:**
   - **Title:** `GLAM SORT!`
   - **Short Description:** `Tap to match 3 glossy 3D glam items, chase huge endless combos, and see how high you can push your score!`
   - **Tags:** `Puzzle`, `Match-3`, `3D`, `Casual`, `Mobile`, `Endless`, `Hypercasual`
   - **Controls:** Tap / Click items to move them to your 7-slot collector tray. Match 3 identical items to blast them, build combos, and clear waves!
4. **SDK & Ads Checklist (Already Wired):**
   - CrazyGames SDK v3 (`loadingStart`, `loadingStop`, `gameplayStart`, `gameplayStop`, `happytime`, `muteAudio` sync, cloud `data.getItem/setItem`).
   - Rewarded Ads on depleted boosters (`Undo`, `Magnet`, `Shuffle`) + single high-value **Near-Miss Revive** per run.
   - Midgame interstitial on restart after Wave 2+ with a strict `150s` cooldown.
   - Automatic full audio muting during ads (`setAdMuted`).
5. **Optional Bonus (Recommended for Higher CTR):** Record a crisp `15–18s` silent gameplay clip (1080p, no cursor) showing a fast combo clear and Wave 1 → 4×4 Wave 2 transition for CrazyGames hover preview.

---

## 2. Google Play (Android) — Native App via Capacitor + AdMob

1. Create a Google Play Console developer account ($25 one-time) and a Google AdMob account.
2. In AdMob, create an **Android App** (`GLAM SORT!`) and 2 Ad Units:
   - **Interstitial** (shown on run restart after Wave 2+)
   - **Rewarded** (shown for Revive + Booster refills)
3. Drop your real IDs in two places:
   - `android/app/src/main/res/values/strings.xml` → replace `admob_app_id` with your real **AdMob Android App ID**.
   - `.env.mobile` → set `VITE_ADMOB_TESTING=0` and paste your real `VITE_ADMOB_INTERSTITIAL_ANDROID` and `VITE_ADMOB_REWARDED_ANDROID`.
4. Build & open in Android Studio:
   ```bash
   npm run cap:android
   ```
5. In Android Studio: **Build → Generate Signed App Bundle (`.aab`)** and upload to Google Play Console along with:
   - **App Icon (512×512):** `releases/store-art/google-play-icon-512x512.png`
   - **Feature Graphic (1024×500):** `releases/store-art/google-play-feature-1024x500.png`
   - **Screenshots:** Phone screenshots from `qa-artifacts/v5-title-phone-390x844.png` and `qa-artifacts/v5-fit-phone-390x844.png`.

---

## 3. Apple App Store (iOS) — Native App via Capacitor + AdMob

1. Enroll in the Apple Developer Program ($99/year) and create an **iOS App** in Google AdMob (with 1 Interstitial + 1 Rewarded Ad Unit).
2. Drop your real IDs in two places:
   - `ios/App/App/Info.plist` → replace `GADApplicationIdentifier` with your real **AdMob iOS App ID**.
   - `.env.mobile` → set `VITE_ADMOB_TESTING=0` and paste your real `VITE_ADMOB_INTERSTITIAL_IOS` and `VITE_ADMOB_REWARDED_IOS`.
3. On a Mac (or cloud Mac CI like Codemagic / GitHub Actions `macos-latest`):
   ```bash
   npm install
   npm run cap:ios
   ```
4. In Xcode:
   - Set your Signing Team & Bundle Identifier (`com.glamsort.game`).
   - Drop `releases/store-art/apple-app-icon-1024x1024.png` into `App/Assets.xcassets/AppIcon`.
   - **Product → Archive → Distribute App → App Store Connect**.
   - Note: `NSUserTrackingUsageDescription` (ATT) and Google's `SKAdNetworkItems` are already pre-configured in `Info.plist`, and UMP GDPR consent runs automatically at boot in `src/platform/mobile-ads.ts`.
