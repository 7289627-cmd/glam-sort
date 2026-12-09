# GLAM SORT! — Complete Copy-Paste Submission Kit

Everything below is formatted to paste directly into **Google Play Console**, **Apple App Store Connect**, **CrazyGames**, and **itch.io**.

---

## Step 0: Host Your Privacy Policy & `app-ads.txt` (Free, 2 Minutes via GitHub Pages)

Both Apple and Google **require** a live HTTPS Privacy Policy URL before accepting an AdMob app.

1. Push this repo to GitHub (public or private with GitHub Pages enabled).
2. In GitHub: **Settings → Pages → Source: `Deploy from a branch` → Branch: `v3` (or `main`), Folder: `/docs` → Save**.
3. Your live URLs will be:
   - **Marketing / Developer Website:** `https://<YOUR-GITHUB-USER>.github.io/<REPO>/`
   - **Privacy Policy URL:** `https://<YOUR-GITHUB-USER>.github.io/<REPO>/privacy-policy.html`
   - **Support URL:** `https://<YOUR-GITHUB-USER>.github.io/<REPO>/support.html`
   - **AdMob `app-ads.txt`:** `https://<YOUR-GITHUB-USER>.github.io/<REPO>/app-ads.txt`
4. Before publishing, replace `support@glamsort.app` in `docs/privacy-policy.html` & `docs/support.html` with your real email, and replace `pub-0000000000000000` in `docs/app-ads.txt` with your real AdMob Publisher ID.

---

## 1. Google Play Console (Android)

### Listing Copy

- **App Name (max 30 chars):** `GLAM SORT! — 3D Triple Match`
- **Short Description (max 80 chars):** `Match 3 glossy 3D glam items, chain huge combos & beat your endless high score!`
- **Full Description:**
  > Tap to match 3 glossy 3D items in **GLAM SORT!** — the sleek, addictive endless triple-match puzzle built for instant one-handed play.
  >
  > **HOW TO PLAY**
  >
  > - Tap any 3D item on the board to send it to your 7-slot collector tray.
  > - Match 3 identical items to blast them, trigger sparkling combos, and grow your endless milestone bar!
  > - Clear Wave 1's breezy 3×3 warm-up to unlock the big 4×4 endless board where deeper stacks and clever buried items test your strategy.
  > - Stuck on a tight tray? Use **Undo**, **Magnet**, or **Shuffle** — or save a record-breaking run!
  >
  > **FEATURES**
  >
  > - Glossy 3D luxury items: strawberry lattes, crystal perfume, designer bags, crowns, diamond rings & more.
  > - Pure endless Block-Blast style flow: zero energy timers, zero paywalls, instant replayability.
  > - Growing Milestone Bar (`WARM UP → CHIC → GLAM → ICON → DIVA → ROYAL → LEGEND → MYTHIC`) with free booster rewards.
  > - 6 unlockable velvet & jewel board palettes earned purely by beating high-score milestones.
  > - Studio-crafted pop audio & satisfying tactile animations tuned for 60fps mobile play.
- **Category:** `Games → Puzzle`
- **Tags:** `Puzzle`, `Match 3`, `Casual`, `Offline`, `Single player`, `Stylized`

### Ready Assets (Upload Directly)

- **App Icon (`512×512`):** `releases/store-art/google-play-icon-512x512.png`
- **Feature Graphic (`1024×500`):** `releases/store-art/google-play-feature-1024x500.png`
- **Phone Screenshots (`1080×1920`, 5 files):** `releases/store-art/google-play-screenshots/01-start.png` … `05-revive.png`
- **Signed `.aab` Build:** Run the GitHub Action **Build Store Releases** (`.github/workflows/build-stores.yml`) with your GitHub Secrets:
  - `ADMOB_ANDROID_APP_ID`, `VITE_ADMOB_INTERSTITIAL_ANDROID`, `VITE_ADMOB_REWARDED_ANDROID`
  - `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
  - (Generate a keystore once on any machine or cloud shell: `keytool -genkey -v -keystore release.keystore -alias glamsort -keyalg RSA -keysize 2048 -validity 10000`, then base64-encode it.)

### Data Safety Form Answers (Exact Match for AdMob)

- **Does your app collect or share user data?** `Yes` (via Google AdMob SDK)
- **Is all user data encrypted in transit?** `Yes`
- **Data types collected (Shared with third-party advertising — Google AdMob):**
  - `Device or other IDs` (Advertising ID) → Purpose: `Advertising or marketing`, `Analytics`, `Fraud prevention`
  - `App activity → App interactions` → Purpose: `Advertising or marketing`, `Analytics`
  - `App info and performance → Diagnostics` → Purpose: `Analytics`
  - `Location → Approximate location` → Purpose: `Advertising or marketing`
- **Contains Ads:** `Yes`
- **Target Audience:** `13+` (recommended — avoids Google's strict Families Policy ad restrictions on AdMob!)
- **Content Rating (IARC):** `Everyone / PEGI 3` (no violence, no gambling, no user-generated content).

---

## 2. Apple App Store Connect (iOS)

### Listing Copy

- **Name (max 30 chars):** `GLAM SORT!`
- **Subtitle (max 30 chars):** `Endless 3D Triple Match Puzzle`
- **Promotional Text (max 170 chars):** `Tap, match 3 glossy 3D items, chain sparkling combos, and chase your all-time high score! Unlock 6 luxury board palettes as you climb endless waves.`
- **Keywords (max 100 chars, comma-separated, no spaces after commas):**
  `triple match,3d puzzle,sort game,block blast,tile match,casual,endless,brain,relaxing,glam,sorting`
- **Primary Category:** `Games → Puzzle` | **Secondary Category:** `Games → Casual`
- **Age Rating:** `4+` (All switches `None`, no loot boxes, no gambling)
- **Bundle ID:** `com.glamsort.game`

### Ready Assets (Upload Directly)

- **App Icon (`1024×1024` opaque PNG — already baked into `ios/App/`):** `releases/store-art/apple-app-icon-1024x1024.png`
- **6.7" / 6.9" iPhone Screenshots (`1290×2796`, 5 files):** `releases/store-art/apple-screenshots/01-start.png` … `05-revive.png`
- **Privacy Manifest (`PrivacyInfo.xcprivacy`):** Already installed at `ios/App/App/PrivacyInfo.xcprivacy` (Apple-mandatory since May 2024!).
- **ATT & SKAdNetwork:** Already installed in `ios/App/App/Info.plist`.

### App Privacy Questionnaire Answers (Exact Match for AdMob + ATT)

- **Data Used to Track You:** `Device ID` (IDFA), `Advertising Data`
- **Data Not Linked to You (Third-Party Advertising):** `Device ID`, `Advertising Data`, `Product Interaction`, `Coarse Location`, `Diagnostics`
- **Data Linked to You:** `None`

### App Review Notes (Paste into App Store Connect)

> GLAM SORT! is an endless 3D triple-match puzzle game with no login or in-app purchases. Optional rewarded video ads (for extra boosters or one revive per run) and occasional interstitial ads are served via Google AdMob with Apple ATT permission and UMP consent. All game progress is stored locally on-device.

### Building iOS Without a Physical Mac

- **Option A (Fastest — Codemagic / EAS / GitHub Actions `macos-15`):** Push this repo to GitHub and connect it to **Codemagic** (free 500 Mac build minutes/month) OR add your Apple App Store Connect API Key (`.p8`) + Distribution Certificate to GitHub Secrets so `.github/workflows/build-stores.yml` archives and uploads directly to TestFlight!
- **Option B (On any Mac with Xcode):** `npm install && npm run cap:ios` → select your Apple Developer Team → **Product → Archive → Distribute App**.

---

## 3. Web Portals (CrazyGames, itch.io, Poki — Avoiding Portal Rejections)

Why web portals (like WildTangent / CrazyGames / Poki) often deny initial web submissions, and how **GLAM SORT!** clears every single hurdle:

1. **Desktop + Mobile Viewport Polish:** Most rejections happen from cropped mobile/desktop layouts or tiny tap targets — GLAM SORT! passes automated multi-viewport checks (`1280×720`, `900×560`, `390×844`, `375×667`).
2. **Instant First-10-Second Hook:** Portals reject slow intros or wall-of-text tutorials — GLAM SORT! opens on a 1-tap `PLAY` splash straight into a guided 3-tap first combo.
3. **Strict Ad & Audio Compliance:** CrazyGames rejects games that leak BGM during ads or spam interstitials — GLAM SORT! mutes all audio via `setAdMuted` during ads and enforces a `150s` interstitial cooldown.
4. **Tiny Instant Load (`0.65 MB`):** Well under CrazyGames' `20 MB` mobile-homepage threshold.

### Ready Web Upload Files

- **CrazyGames Full Zip:** `releases/glam-sort-crazygames-full.zip`
- **CrazyGames Covers:** `crazygames-landscape-1920x1080.png`, `crazygames-portrait-800x1200.png`, `crazygames-square-800x800.png`
- **CrazyGames Hover Preview Videos (15.4s, silent 1080p):** `crazygames-preview-landscape-1920x1080.mp4`, `crazygames-preview-portrait-720x1080.mp4`
- **itch.io Instant-Publish Zip (Zero Review Wait — Live in 60 Seconds!):** `releases/glam-sort-itch.zip`
