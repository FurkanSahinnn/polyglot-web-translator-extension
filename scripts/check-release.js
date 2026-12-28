/**
 * What has to be true before a release, and cannot be true during development.
 */

import { readFileSync } from 'fs';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));

const FILES = ['package.json', 'public/manifest.json', 'public/manifest.firefox.json', 'bridge/package.json'];
const failures = [];

const versions = FILES.map((file) => read(file).version);
if (new Set(versions).size > 1) {
  failures.push(
    `The versions differ:\n${FILES.map((file, index) => `      ${versions[index]}  ${file}`).join('\n')}`
  );
}

const geckoId = read('public/manifest.firefox.json').browser_specific_settings?.gecko?.id;
if (!geckoId || /@example\.(?:com|net|org)$/.test(geckoId)) {
  failures.push(
    `The Firefox add-on ID is still the placeholder "${geckoId}".\n` +
      '    Choose your own in public/manifest.firefox.json, such as polyglot@your-domain.\n' +
      '    It cannot be changed after the first upload to addons.mozilla.org.'
  );
}

if (failures.length > 0) {
  console.error('\n❌ Not ready for a release:\n');
  for (const failure of failures) console.error(`  • ${failure}`);
  console.error('');
  process.exit(1);
}

console.log(`✅ Version ${versions[0]} can be released.`);
