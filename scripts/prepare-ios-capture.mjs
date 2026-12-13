// Instrument only the ephemeral GitHub Actions simulator checkout. The App
// Store build runs on EAS without this file being executed.
import { readFileSync, writeFileSync } from 'node:fs';
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_OS !== 'macOS' || process.env.EAS_BUILD) {
  throw new Error('Only for the macOS simulator capture job');
}

function replace(path, target, content) {
  const text = readFileSync(path, 'utf8');
  if (!text.includes(target)) throw Error('Unknown capture target in ' + path);
  writeFileSync(path, text.replace(target, content));
}

// simctl openurl shows a SpringBoard confirmation over every frame. Use
// Expo Router within the simulator and acknowledge each screen to the job.
replace('app/_layout.tsx', 'import { Stack,', `import * as captureFS from 'expo-file-system/legacy';
import { router as captureRouter, Stack,`);
replace('app/_layout.tsx', '      <ToastHost />', '      <ToastHost /><CaptureDriver />');
const layout = 'app/_layout.tsx';
writeFileSync(layout, readFileSync(layout, 'utf8') + `
function CaptureDriver() {
  useEffect(() => {
    let last = '';
    let busy = false;
    const root = captureFS.documentDirectory;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const route = (await captureFS.readAsStringAsync(root + 'capture-request')).trim();
        if (!route || route === last) return;
        last = route;
        if (route !== 'welcome') captureRouter.replace(route as never);
        await new Promise((r) => setTimeout(r, 2500));
        await captureFS.writeAsStringAsync(root + 'capture-ready', route);
      } catch {} finally { busy = false; }
    }, 350);
    return () => clearInterval(timer);
  }, []);
  return null;
}
`);

// Separate review-only screenshot of the real paywall view with the app's
// test catalog. Use it only if StoreKit on this simulator returns no products.
// The job neither grants entitlements nor performs transactions.
replace('src/services/purchases.ts', 'const DEV_PLANS:', 'export const DEV_PLANS:');
replace('app/paywall.tsx', '  const loadCatalog = () => {', `
  const captureInput = require('expo-router').useLocalSearchParams();
  const loadCatalog = () => {
    if (captureInput.catalog === 'test') {
      const plans = require('@/services/purchases').DEV_PLANS;
      setCatalog({status: 'ready', plans: [plans[1], plans[0], plans[2]], mock: true});
      return;
    }`);
