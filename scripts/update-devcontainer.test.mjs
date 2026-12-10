import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { updateVersions } from './update-devcontainer.mjs';

const config = JSON.parse(await readFile(new URL('../.devcontainer/devcontainer.json', import.meta.url)));
const tags = ['azure-cli-2.94.1', 'v0.49.2', 'v2.106.1', 'v7.6.1', 'v1.17.3'];

test('updates tool versions, preserves settings, and leaves the input unchanged', async () => {
  const original = structuredClone(config);
  let index = 0;
  const updated = await updateVersions(config, async () => ({
    ok: true,
    json: async () => ({ tag_name: tags[index++] }),
  }));
  const expected = structuredClone(config);
  expected.features['ghcr.io/devcontainers/features/azure-cli:1'].version = '2.94.1';
  expected.features['ghcr.io/devcontainers/features/azure-cli:1'].bicepVersion = 'v0.49.2';
  expected.features['ghcr.io/devcontainers/features/github-cli:1'].version = '2.106.1';
  expected.features['ghcr.io/devcontainers/features/powershell:2'].version = '7.6.1';
  expected.features['ghcr.io/devcontainers/features/terraform:1'].version = '1.17.3';
  assert.deepEqual(updated, expected);
  assert.deepEqual(config, original);
});

test('fails explicitly when release lookup is unavailable', async () => {
  await assert.rejects(
    updateVersions(config, async () => ({ ok: false, status: 403 })),
    /Azure\/azure-cli: release lookup failed \(HTTP 403\)/,
  );
});

test('rejects unexpected tags and prereleases instead of writing invalid versions', async () => {
  for (const release of [
    { tag_name: 'unexpected' },
    { tag_name: 'azure-cli-2.94.1', prerelease: true },
  ]) {
    await assert.rejects(
      updateVersions(config, async () => ({ ok: true, json: async () => release })),
      /unexpected stable release tag/,
    );
  }
});
