#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, 'package.json'), 'utf8')
);
const chromeManifest = JSON.parse(
  fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
);
const firefoxManifestPath = path.join(root, 'firefox', 'manifest.json');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertFile(relativePath, label) {
  assert(
    fs.existsSync(path.join(root, relativePath)),
    `${label} is missing: ${relativePath}`
  );
}

assert(chromeManifest.manifest_version === 3, 'Expected Manifest V3.');
assert(
  chromeManifest.version === packageJson.version,
  `Manifest version ${chromeManifest.version} must match package version ${packageJson.version}.`
);
assert(
  chromeManifest.background?.service_worker,
  'Chrome manifest must declare a background service worker.'
);
assert(
  !chromeManifest.background?.scripts,
  'Chrome manifest must not declare Firefox background.scripts.'
);
assert(
  !chromeManifest.permissions?.includes('activeTab'),
  'Remove activeTab unless the extension uses it.'
);
function assertIconField(iconField, label) {
  assert(iconField, `${label} is missing.`);
  if (typeof iconField === 'string') {
    assertFile(iconField, label);
    return;
  }
  const paths = Object.values(iconField);
  assert(paths.length > 0, `${label} must define at least one icon path.`);
  for (const iconPath of paths) {
    assertFile(iconPath, label);
  }
}

assertFile(chromeManifest.background.service_worker, 'Background script');
assertFile(chromeManifest.action?.default_popup, 'Popup');
assertIconField(chromeManifest.icons, 'Manifest icons');
assertIconField(chromeManifest.action?.default_icon, 'Action icon');
for (const contentScript of chromeManifest.content_scripts ?? []) {
  for (const script of contentScript.js ?? []) {
    assertFile(script, 'Content script');
  }
}

assert(
  fs.existsSync(firefoxManifestPath),
  'Firefox manifest is missing; run build:firefox first.'
);
const firefoxManifest = JSON.parse(
  fs.readFileSync(firefoxManifestPath, 'utf8')
);
assert(
  firefoxManifest.version === chromeManifest.version,
  'Firefox manifest version must match the Chrome manifest.'
);
assert(
  firefoxManifest.background?.scripts?.[0] ===
    chromeManifest.background.service_worker,
  'Firefox manifest must use the background script from the Chrome source manifest.'
);
assert(
  !firefoxManifest.background?.service_worker,
  'Firefox output must not contain Chrome background.service_worker.'
);
assert(
  firefoxManifest.browser_specific_settings?.gecko?.id,
  'Firefox output must preserve its Gecko extension ID.'
);

console.log('Chrome and Firefox manifests are consistent.');
