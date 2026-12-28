/**
 * The native messaging host. Started by the browser through the launcher that
 * `polyglot-bridge install` writes; stdin and stdout belong to the protocol.
 */

import { createEngines, Host } from './host.js';
import { FrameReader, encodeFrame } from './framing.js';
import { createLog } from './log.js';
import { isAllowedCaller } from './origin.js';
import { currentSystem, dataDir, layout } from './paths.js';
import { readConfig, readInstall } from './store.js';

// Anything a dependency of the runtime prints would corrupt the protocol.
console.log = console.info = console.debug = console.error;

const sys = currentSystem();
const files = layout(dataDir(sys));
const log = createLog(files.logs);
const install = readInstall(files);

if (!isAllowedCaller(process.argv.slice(2), install)) {
  log('refused', { caller: process.argv.slice(2).join(' ') });
  console.error('This program is started by the Polyglot browser extension. Run "polyglot-bridge doctor" to check it.');
  process.exit(1);
}
log('start', { node: process.version, platform: process.platform });

/** @type {import('./engines/engine.js').Context} */
const context = {
  sys,
  files,
  install,
  config: readConfig(files),
  log,
  reload: () => Object.assign(context, { install: readInstall(files), config: readConfig(files) })
};
const host = new Host({
  engines: createEngines(context),
  send: (reply) => process.stdout.write(encodeFrame(reply)),
  log
});

let leaving = false;
async function leave(/** @type {string} */ reason, code = 0) {
  if (leaving) return;
  leaving = true;
  await host.shutdown();
  log('stop', { reason });
  process.exit(code);
}

const reader = new FrameReader();
process.stdin.on('data', (chunk) => {
  if (leaving) return;
  try {
    for (const message of reader.push(chunk)) void host.handle(message);
  } catch (error) {
    leave(error instanceof Error ? error.message : 'framing', 1);
  }
});
process.stdin.on('end', () => leave('browser disconnected'));
process.stdin.on('error', () => leave('stdin failed'));
process.stdout.on('error', () => leave('stdout failed'));
for (const signal of /** @type {const} */ (['SIGTERM', 'SIGINT', 'SIGHUP'])) {
  process.on(signal, () => leave(signal));
}
process.on('uncaughtException', (error) => {
  log('crash', { message: error.message });
  leave('crash', 1);
});
process.on('unhandledRejection', (error) => {
  log('unhandled', { message: error instanceof Error ? error.message : String(error) });
});
