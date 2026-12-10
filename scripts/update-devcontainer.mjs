import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const configPath = new URL('../.devcontainer/devcontainer.json', import.meta.url);
const featurePrefix = 'ghcr.io/devcontainers/features/';
const tools = [
  ['Azure/azure-cli', 'azure-cli:1', 'version', /^azure-cli-(\d+\.\d+\.\d+)$/],
  ['Azure/bicep', 'azure-cli:1', 'bicepVersion', /^(v\d+\.\d+\.\d+)$/],
  ['cli/cli', 'github-cli:1', 'version', /^v(\d+\.\d+\.\d+)$/],
  ['PowerShell/PowerShell', 'powershell:2', 'version', /^v(\d+\.\d+\.\d+)$/],
  ['hashicorp/terraform', 'terraform:1', 'version', /^v(\d+\.\d+\.\d+)$/],
];

export async function updateVersions(config, fetchRelease = fetch) {
  const updated = structuredClone(config);
  for (const [repository, feature, option, pattern] of tools) {
    const response = await fetchRelease(`https://api.github.com/repos/${repository}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) {
      throw new Error(`${repository}: release lookup failed (HTTP ${response.status}).`);
    }
    const release = await response.json();
    const match = typeof release.tag_name === 'string' && release.tag_name.match(pattern);
    if (release.draft || release.prerelease || !match) {
      throw new Error(`${repository}: unexpected stable release tag ${release.tag_name}.`);
    }
    updated.features[`${featurePrefix}${feature}`][option] = match[1];
  }
  return updated;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const updated = await updateVersions(config);
  await writeFile(configPath, `${JSON.stringify(updated, null, 2)}\n`);
  console.log('Updated stable tool versions. Run devcontainer upgrade to refresh the feature lockfile.');
}
