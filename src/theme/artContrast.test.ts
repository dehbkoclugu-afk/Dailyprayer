import assert from 'node:assert/strict';
import test from 'node:test';
import { themes } from './tokens.ts';
import { artContrast, artworkScrims, contrastRatio, worstCaseScrimBackground } from './artContrast.ts';

test('art scrim guarantees WCAG AA against the brightest possible image pixel', () => {
  const worstBackground = worstCaseScrimBackground();
  assert.ok(contrastRatio([247, 241, 231], worstBackground) >= 4.5);
  assert.ok(contrastRatio([232, 228, 220], worstBackground) >= 4.5);
  assert.equal(artworkScrims.strong, 'rgba(0,0,0,0.60)');
  assert.equal(artContrast.onArtwork, artContrast.primary);
  assert.equal(artContrast.onArtworkMuted, artContrast.secondary);
});

function rgb(hex: string) {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

test('gold labels and both ends of primary buttons stay readable in Dawn and Vigil', () => {
  for (const theme of Object.values(themes)) {
    for (const fill of [theme.gold, theme.sacredGold]) {
      assert.ok(contrastRatio(rgb(theme.onGold), rgb(fill)) >= 4.5);
    }
    for (const surface of [theme.bg, theme.goldSoft, theme.surface]) {
      assert.ok(contrastRatio(rgb(theme.gold), rgb(surface)) >= 4.5);
    }
  }
});
