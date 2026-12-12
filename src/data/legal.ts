/**
 * Legal copy shown in-app and exported for public hosting (stores require a
 * reachable Privacy Policy URL). Content reflects the app's ACTUAL behavior:
 * offline-first, no account, local storage only, purchases handled by
 * RevenueCat, local-only notifications, and the Meta SDK for ad-install
 * measurement (install/open/purchase events only).
 *
 * Entity: Umut Ceylan · Contact: dehbkoclugu@gmail.com · Governing law: Turkey.
 * Have a lawyer review before publishing.
 */
export const LEGAL_LAST_UPDATED = '2026-12-13';
const TERMS_LAST_UPDATED = '2026-08-08';

export const PRIVACY_POLICY = `# Privacy Policy

_Last updated: ${LEGAL_LAST_UPDATED}_

Selaora ("the app", "we") is built to respect your privacy. This policy explains
what the app does and does not do with your information.

## The short version
- No account is required to use Selaora.
- We do **not** sell your personal data, and Selaora shows **no ads** inside the app.
- Your journal entries, streaks, preferences, and highlights are stored **only on
  your device**.
- To measure our own ads for Selaora on Facebook and Instagram, the app tells Meta
  about installs, app opens, and purchases. It never sends your journal, prayers,
  name, or reading activity.

## Journal security and backups
On Android and iOS, journal entries and prayer requests are encrypted on your
device. The encryption key is kept in your device's secure store. Android app
backup is disabled. There is no cloud backup or account recovery, so
uninstalling the app, changing devices, or losing the key may permanently remove
access to encrypted entries unless you manually export a copy from Profile >
Export my data (exported JSON files are unencrypted and remain under your
control). Other locally stored information is not covered by this additional
journal encryption. There is no separate in-app biometric lock.

## Information stored on your device
The following is saved locally on your device and is not transmitted to us:
- Your first name (used only to greet you) and onboarding answers
- Prayer/reading streaks and completion progress
- Journal entries and prayer requests
- Highlighted verses, language, theme, and reminder preferences

Deleting the app removes this data from your device.

## Error reports
If error reporting is configured for a release, Selaora may send technical
crash and error details to Sentry to diagnose failures. The app filters journal
text, prayer requests, quiz answers, and user identity from reports. The
information may include an app version, error category, and technical device
details. Error reporting is inactive when no Sentry project is configured.

## Purchases
Subscriptions are processed by Apple App Store or Google Play through our
payments provider, RevenueCat, Inc. RevenueCat processes purchase history and
an anonymous app user ID to validate purchases, restore access, and understand
subscription performance. This information is encrypted in transit. We do not
receive your full payment details.

You may request deletion of the RevenueCat customer record associated with your
installation. Open Profile, copy the support ID, and email it to
dehbkoclugu@gmail.com. Apple or Google may retain store transaction records
under their own legal obligations.

## Advertising measurement (Meta)
We advertise Selaora on Facebook and Instagram. To learn whether those ads lead
to installs and subscriptions, the app includes the Meta (Facebook) SDK. It
sends Meta, Inc. these events only: the app was installed, the app was opened,
and a purchase or subscription started (with its price and currency). With each
event Meta receives your device's advertising ID, IP address, and basic device
information (model, operating system, language). Meta uses this to attribute
installs to our ads and to show our ads to people likely to be interested.

Selaora does not send Meta your journal, prayer requests, name, onboarding
answers, highlights, or what you read. You do not need a Facebook account, and
Selaora does not use Facebook Login. In the EEA, UK, and Switzerland, this
measurement is off by default unless you enable it. You can turn it off or on
at any time in Profile > Ad measurement, or limit tracking in device settings:
on Android, delete or reset your advertising ID in Settings > Privacy > Ads; on
iOS, the advertising ID is shared only if you allow tracking. See Meta's privacy
policy at facebook.com/privacy/policy.

## Downloads and network requests
Reading downloaded text works offline. Selaora connects to the internet to:
- stream a Bible chapter when you choose Listen. Depending on the edition,
  eBible.org, PublicDomainAudioBibles.com, Sermon-Online or Internet Archive
  and their delivery servers receive your IP address and the requested audio
  file or catalog. The file address can identify the book and chapter.
  Selaora does not send your journal or reading history to these providers.
- download optional Bible editions and language packs you choose, from our
  public release page on GitHub (github.com). Like any web request, GitHub
  receives your IP address and basic device/network information; the request
  contains no personal data from the app. See GitHub's privacy statement.
- check purchases through RevenueCat, which assigns an anonymous app user ID.
- send the advertising-measurement events described above to Meta.

## Notifications
If you enable reminders, notifications are scheduled **locally on your device**.
We do not run a server that sends you push messages, and enabling reminders does
not send any data to us.

## Children
Selaora is not directed to children under 13 (or the minimum age in your country).
We do not knowingly collect data from children.

## Changes
If this policy changes, we will update the date above and the version in the app.

## Contact
Questions about privacy: dehbkoclugu@gmail.com
Umut Ceylan
`;

export const TERMS_OF_SERVICE = `# Terms of Service

_Last updated: ${TERMS_LAST_UPDATED}_

By using Selaora ("the app") you agree to these terms.

## The service
Selaora provides daily Bible verses, devotionals, guided prayers, reading plans,
and a personal journal. The Bible reader offers separately sourced Scripture
editions through an edition manager. Scripture language is independent from the
app interface language. Devotionals and prayers are original devotional content
and are not a substitute for professional, medical, or pastoral advice.

## Scripture sources and rights
Selaora's production Scripture catalog contains 40 checksum-pinned source
editions that passed the project's public-domain source-evidence gate, plus the
separately licensed Turkish edition below. Public-domain status can depend on
jurisdiction; the catalog therefore preserves each edition's identity and
upstream rights evidence rather than treating all Scripture as one license.

Public-domain packs are built from exact, named editions supplied by eBible.org,
CrossWire SWORD, or the independently checked Open Bibles source used by the
release registry. Downloaded packs are integrity-checked before installation and
are not machine/model translations. The edition name displayed in Selaora's Bible
language manager identifies the source text currently selected.

- **Turkish — Yorumsuz Türkçe Çeviri (YTC):** copyright © 2023-2025 İsmail
  Serinken and eBible.org; CC BY-ND 4.0. This edition is not public domain. Selaora
  distributes the Scripture text without creating a derivative translation.
  Source and rights notice: https://ebible.org/turytc/copyright.htm. License:
  https://creativecommons.org/licenses/by-nd/4.0/.
- **eBible.org source editions:** edition-specific source and rights information
  is published by eBible.org at https://ebible.org/find/.
- **CrossWire SWORD source editions:** edition-specific module information and
  rights notices are published at https://www.crosswire.org/sword/modules/.
- **Open Bibles source used by the release registry:**
  https://github.com/seven1m/open-bibles. Selaora's release gate rejects a source
  when its claimed identity/rights do not match the text being packaged.

## Subscriptions (Selaora Plus)
- Selaora offers auto-renewable subscriptions that unlock additional content.
- Prices are shown in the app before purchase and may vary by region.
- Payment is charged to your Apple App Store or Google Play account at
  confirmation of purchase.
- **Auto-renewal:** your subscription renews automatically unless cancelled at
  least 24 hours before the end of the current period. Your account is charged
  for renewal within 24 hours before the period ends.
- **Free trial:** if a free trial is offered, any unused portion is forfeited
  when you purchase a subscription, where applicable.
- **Managing/cancelling:** you can manage or cancel in your App Store or Google
  Play account settings. Deleting the app does not cancel a subscription.
- Refunds are handled by Apple or Google under their policies.

## Acceptable use
Use the app for personal, non-commercial devotional purposes. Do not copy,
resell, or redistribute the app's original devotional and prayer content without
permission. Scripture remains governed by the edition-specific rights and
conditions listed above.

## Disclaimers
The app is provided "as is" without warranties of any kind. To the maximum extent
permitted by law, Umut Ceylan is not liable for any indirect or incidental damages
arising from use of the app.

## Changes
We may update these terms; continued use after changes means you accept them.

## Governing law
These terms are governed by the laws of Turkey, without regard to
conflict-of-law rules.

## Contact
dehbkoclugu@gmail.com
Umut Ceylan
`;
