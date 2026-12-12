import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const REQUIRED = {
  'store-prices-only': [
    ['src/services/purchases.ts', /__DEV__\s*\?[\s\S]*DEV_PLANS[\s\S]*status:\s*'unavailable'/],
    ['app/paywall.tsx', /catalog\.status === 'unavailable'/],
    ['app/paywall.tsx', /selectedPlan\.price/],
  ],
  'trial-eligibility': [
    ['src/services/purchases.ts', /checkTrialOrIntroductoryPriceEligibility/],
    ['src/services/purchases.ts', /freeTrial\(Platform\.OS, pkg\.product, eligible\)/],
    ['src/services/purchases.logic.ts', /iosEligible && intro\?\.price === 0/],
    ['src/services/purchases.logic.ts', /defaultOption\?\.freePhase/],
    ['app/paywall.tsx', /plan\.trialEligible/],
  ],
  'local-notifications': [
    ['src/data/legal.ts', /notifications are scheduled \*\*locally on your device\*\*/],
    ['src/services/notifications.ts', /requestPermissionsAsync/],
    ['src/services/notifications.ts', /scheduleNotificationAsync/],
    ['app/(tabs)/profile.tsx', /<ReminderControls/],
    ['app/(tabs)/today.tsx', /<ReminderControls/],
    ['src/components/ReminderControls.tsx', /Linking\.openSettings/],
  ],
  'local-private-data': [
    ['src/data/legal.ts', /stored \*\*only on[\s\S]*your device\*\*/],
    ['src/lib/localDataKeys.ts', /LOCAL_USER_DATA_KEYS/],
    ['src/lib/localDataKeys.test.ts', /lumen-entitlement/],
    ['src/lib/localDataKeys.test.ts', /lumen-application-content-v1/],
  ],
  'prayer-audio': [
    ['src/assets/prayerAudio.ts', /locale !== 'pt'/],
    ['src/hooks/usePrayerNarration.ts', /shouldPlayInBackground: true/],
    ['src/lib/prayerNarration.ts', /setActiveForLockScreen/],
    ['src/lib/sleepTimer.ts', /sleepMinutes = \[5, 10, 15, 30\]/],
  ],
  'scripture-rights': [
    ['src/data/legal.ts', /40 checksum-pinned source/],
    ['scripts/verify-scripture-integrity.mjs', /SHA|sha|digest/],
    ['scripts/verify-scripture-release-rights.mjs', /rights|license|source/i],
  ],
};

export function verifyReleaseClaims({ readFile = read } = {}) {
  const manifest = JSON.parse(readFile('docs/release-claims.json'));
  const ids = manifest.claims.map((claim) => claim.id);
  const failures = [];
  for (const id of Object.keys(REQUIRED)) {
    if (!ids.includes(id)) failures.push(`${id}: missing manifest claim`);
    for (const [path, pattern] of REQUIRED[id]) {
      let content = '';
      try { content = readFile(path); } catch { failures.push(`${id}: missing evidence file ${path}`); continue; }
      if (!pattern.test(content)) failures.push(`${id}: runtime evidence drifted in ${path}`);
    }
  }
  for (const claim of manifest.claims) {
    if (!REQUIRED[claim.id]) failures.push(`${claim.id}: claim has no fail-closed verifier`);
    if (!claim.statement || !Array.isArray(claim.evidence) || claim.evidence.length === 0) failures.push(`${claim.id}: incomplete claim metadata`);
  }
  return failures;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const failures = verifyReleaseClaims();
  if (failures.length) {
    console.error(`Release claim verification failed:\n- ${failures.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Release claim verification passed (${root}).`);
}
