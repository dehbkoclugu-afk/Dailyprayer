# iOS App Store Launch Guide (Selaora)

Everything prepared in code for iOS (`com.lumen.dailyprayer`) and the exact App Store Connect / RevenueCat / Meta steps needed to ship from Windows.

## What is already configured in the app
- **Bundle Identifier:** `com.lumen.dailyprayer` (`supportsTablet: false` — iPhone-only for v1 so iPad screenshots & iPad layout review aren't required).
- **Export Compliance:** `ITSAppUsesNonExemptEncryption: false` in `Info.plist` (uses only standard Apple HTTPS + Keychain + CryptoKit AES-GCM for local journal protection).
- **Privacy Manifest (`PrivacyInfo.xcprivacy`):** Declares `UserDefaults` (`CA92.1`), `FileTimestamp` (`C617.1`), `SystemBootTime` (`35F9.1`), `DiskSpace` (`E174.1`), tracking domain `graph.facebook.com`, and collected data types (`Device ID`, `Purchase History`, `Crash Data`).
- **App Tracking Transparency (ATT) + Meta iOS SDK:**
  - `expo-tracking-transparency` requests Apple's native ATT prompt once the app is active (only outside EEA/UK/CH when ad measurement is enabled).
  - Passes ATT grant status to `Settings.setAdvertiserTrackingEnabled(granted)` and `Settings.setAdvertiserIDCollectionEnabled(granted)`.
  - `SKAdNetworkItems` (`v9wttpbfk9.skadnetwork`, `n38lu8286q.skadnetwork`) are included automatically.
- **Paywall Guideline 3.1.2 Compliance:** Displays live store prices, billing period, trial end date, auto-renewal notice, Restore Purchases, and Terms of Service + Privacy Policy links; opens `https://apps.apple.com/account/subscriptions` for subscription management.

## Step-by-step from Windows (zero Mac required)

### 1. App Store Connect Setup
1. Open [App Store Connect](https://appstoreconnect.apple.com) -> **My Apps -> New App**:
   - Platform: **iOS**
   - Name: `Selaora: Daily Prayer & Bible`
   - Primary Language: **English (U.S.)**
   - Bundle ID: `com.lumen.dailyprayer` (create it in Apple Developer -> Identifiers first if not listed)
   - SKU: `com.lumen.dailyprayer`
2. **In-App Purchases & Subscriptions** (create under Monetization -> Subscriptions):
   - Create a Subscription Group (e.g. `Selaora Plus`) with:
     - Monthly auto-renewable subscription (`monthly`)
     - Annual auto-renewable subscription (`annual`) with a **7-day Free Trial** introductory offer
   - Create a Non-Consumable In-App Purchase for `lifetime` (`Selaora Plus Lifetime`).
   - Add at least one localization + screenshot for each product so Apple reviews them with your first build.
3. **App Privacy (Nutrition Labels)** — match `PrivacyInfo.xcprivacy`:
   - **Privacy Policy URL:** `https://dehbkoclugu-afk.github.io/Dailyprayer/privacy/`
   - **Support URL:** `https://dehbkoclugu-afk.github.io/Dailyprayer/`
   - **Data Collected:**
     - **Device ID** -> Third-Party Advertising & Analytics -> *Not linked to user identity* -> **Used for Tracking: Yes**
     - **Purchase History** -> App Functionality & Analytics -> *Not linked to user identity* -> **Used for Tracking: No**
     - **Crash Data** -> App Functionality -> *Not linked to user identity* -> **Used for Tracking: No**
4. **Age Rating:** `4+` (no objectionable content).
5. **App Store Description Reminder (Guideline 2.3.10):** Never write "Google Play" in App Store Connect descriptions — replace with **"App Store account settings"**.

### 2. RevenueCat iOS App Connection
1. In RevenueCat -> **Apps & providers -> + New App -> Apple App Store**:
   - Bundle ID: `com.lumen.dailyprayer`
   - Upload your **In-App Purchase Key (`.p8`)** + Key ID + Issuer ID from App Store Connect -> Users and Access -> Integrations -> In-App Purchase.
   - Attach the iOS Monthly, Annual, and Lifetime products to the existing `plus` entitlement and `current` offering.
2. Copy the RevenueCat **Apple Public API Key** (`appl_...`) and set it in EAS Secrets (`eas env:create --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --value appl_... --environment production`) and GitHub Secrets (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`).

### 3. Meta for Developers iOS Platform
1. In Meta Developers (`1797413218016293`) -> **App Settings -> Basic -> + Add Platform -> iOS**:
   - Bundle ID: `com.lumen.dailyprayer`
   - iPhone Store ID: your numeric App Store ID from App Store Connect (General -> App Information -> Apple ID).

### 4. Build & Submit to TestFlight / App Store from Windows (EAS Build)
```powershell
npm install -g eas-cli
eas login
eas init
eas env:create --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --value "appl_YOUR_KEY" --environment production --visibility plaintext
eas build --platform ios --profile production --auto-submit
```
EAS handles Apple distribution certificates, provisioning profiles, Xcode build on cloud macOS, and direct upload to App Store Connect / TestFlight.
