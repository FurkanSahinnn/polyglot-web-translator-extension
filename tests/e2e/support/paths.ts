import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

/** The build as it ships. */
export const SHIPPED = path.join(ROOT, 'dist');

/**
 * The same build, with the native messaging permission already given. Chrome asks
 * for it in a dialog of its own, which no test can click.
 */
export const PERMITTED = path.join(ROOT, 'test-results', 'extension');

export const INSTALLER = path.join(ROOT, 'bridge', 'bin', 'polyglot-bridge.js');
