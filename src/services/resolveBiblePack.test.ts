import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBiblePack } from './resolveBiblePack.ts';
import type { BiblePack, BiblePackRelease } from '@/data/biblePack';

const pack = { locale: 'it' } as BiblePack;
const release = { locale: 'it' } as BiblePackRelease;
const controller = new AbortController();

test('picker can retry failed manifest, missing locale and failed install with a new release', async () => {
  let attempts = 0;
  const sources = {
    load: async () => null,
    latest: async () => {
      attempts++;
      if (attempts === 1) throw new Error('offline');
      if (attempts === 2) return undefined;
      return { ...release, version: String(attempts) };
    },
    install: async (r: BiblePackRelease) => {
      if (r.version === '3') throw new Error('checksum');
      assert.equal(r.version, '4');
      return pack;
    },
  };
  const choose = () => resolveBiblePack('it', controller.signal, sources);
  await assert.rejects(choose(), /offline/);
  await assert.rejects(choose(), /unavailable/);
  await assert.rejects(choose(), /checksum/);
  assert.equal(await choose(), pack);
});

test('offline edition works before the installed list is loaded', async () => {
  assert.equal(await resolveBiblePack('it', controller.signal, {
    load: async () => pack, latest: async () => assert.fail(), install: async () => assert.fail(),
  }), pack);
});

test('cancel during manifest or install never activates an edition', async () => {
  for (const stage of ['manifest', 'install']) {
    const c = new AbortController();
    assert.equal(await resolveBiblePack('it', c.signal, {
      load: async () => null,
      latest: async () => { if (stage === 'manifest') c.abort(); return release; },
      install: async () => { assert.equal(stage, 'install'); c.abort(); return pack; },
    }), null);
  }
});
