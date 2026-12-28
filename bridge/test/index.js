/**
 * Newer Node versions treat `node --test bridge/test/` as this one file, older
 * ones run every file in the folder by themselves.
 */
import { readdirSync } from 'node:fs';

if (Number(process.versions.node.split('.')[0]) > 20) {
  for (const name of readdirSync(new URL('.', import.meta.url)).sort()) {
    if (name.endsWith('.test.js')) await import(`./${name}`);
  }
}
