/**
 * Post-build sanity checks on dist/.
 *
 * These exist because a service worker fails silently: if background.js throws
 * while being evaluated, the browser simply never starts it, every message goes
 * unanswered, and the only visible symptom is a spinner that never stops. That
 * happened once already — a bundler shim for `import.meta` reached for
 * `document.baseURI`, which does not exist in a worker. Catching it here turns
 * a day of debugging into a failed build.
 */

import { existsSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(rootDir, 'dist');

/** Globals that exist in a page but not in a service worker. */
const DOM_ONLY_GLOBALS = [/\bdocument\s*\./, /\bwindow\s*\./, /\blocalStorage\b/];

const REQUIRED_FILES = [
  'manifest.json',
  'background.js',
  'content-script.js',
  'src/popup/index.html',
  'src/options/index.html',
  'src/sidepanel/index.html',
  'icons/icons-dark-theme/icon128.png'
];

const failures = [];

for (const file of REQUIRED_FILES) {
  if (!existsSync(join(distDir, file))) {
    failures.push(`missing from dist/: ${file}`);
  }
}

if (existsSync(join(distDir, 'background.js'))) {
  const worker = readFileSync(join(distDir, 'background.js'), 'utf8');

  for (const pattern of DOM_ONLY_GLOBALS) {
    const match = pattern.exec(worker);
    if (match) {
      const at = Math.max(0, match.index - 60);
      failures.push(
        `background.js touches "${match[0].trim()}", which does not exist in a service worker.\n` +
          `    …${worker.slice(at, match.index + 80).replace(/\n/g, ' ')}…`
      );
    }
  }

  if (!worker.includes('onMessage.addListener')) {
    failures.push('background.js never registers a runtime.onMessage listener.');
  }
}

// The Firefox manifest must not ship inside the Chrome package.
if (existsSync(join(distDir, 'manifest.firefox.json'))) {
  failures.push('manifest.firefox.json leaked into the Chrome build.');
}

if (failures.length > 0) {
  console.error('\n❌ Build verification failed:\n');
  for (const failure of failures) console.error(`  • ${failure}`);
  console.error('');
  process.exit(1);
}

console.log('✅ Build verified: worker is service-worker safe, all files present.');
