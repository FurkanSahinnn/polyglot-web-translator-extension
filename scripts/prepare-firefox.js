/**
 * Firefox Build Preparation Script
 * 
 * This script prepares the dist folder for Firefox by:
 * 1. Copying dist to dist-firefox
 * 2. Replacing manifest.json with manifest.firefox.json
 */

import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

const distDir = join(rootDir, 'dist');
const distFirefoxDir = join(rootDir, 'dist-firefox');
const firefoxManifest = join(rootDir, 'public', 'manifest.firefox.json');

console.log('🦊 Preparing Firefox build...');

// Check if dist exists
if (!existsSync(distDir)) {
  console.error('❌ Error: dist folder not found. Run npm run build first.');
  process.exit(1);
}

// Remove existing dist-firefox if exists
if (existsSync(distFirefoxDir)) {
  console.log('🗑️  Removing existing dist-firefox...');
  rmSync(distFirefoxDir, { recursive: true, force: true });
}

// Copy dist to dist-firefox
console.log('📁 Copying dist to dist-firefox...');
cpSync(distDir, distFirefoxDir, { recursive: true });

// Replace manifest.json with Firefox version
console.log('📝 Replacing manifest.json with Firefox version...');
copyFileSync(firefoxManifest, join(distFirefoxDir, 'manifest.json'));

console.log('✅ Firefox build ready in dist-firefox/');
console.log('');
console.log('To load in Firefox:');
console.log('1. Go to about:debugging#/runtime/this-firefox');
console.log('2. Click "Load Temporary Add-on..."');
console.log('3. Select dist-firefox/manifest.json');
