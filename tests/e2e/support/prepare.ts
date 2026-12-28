import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PERMITTED, SHIPPED } from './paths';

const PERMISSION = 'nativeMessaging';

/** Runs once before all tests. */
export default function prepare(): void {
  const manifestFile = path.join(SHIPPED, 'manifest.json');
  if (!existsSync(manifestFile)) throw new Error('There is no dist/. Run "npm run build" first.');

  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  if (!manifest.optional_permissions?.includes(PERMISSION)) {
    throw new Error(`The build no longer asks for ${PERMISSION} as an optional permission.`);
  }

  rmSync(PERMITTED, { recursive: true, force: true });
  cpSync(SHIPPED, PERMITTED, { recursive: true });
  manifest.permissions.push(PERMISSION);
  manifest.optional_permissions = manifest.optional_permissions.filter(
    (name: string) => name !== PERMISSION
  );
  writeFileSync(path.join(PERMITTED, 'manifest.json'), JSON.stringify(manifest, null, 2));
}
