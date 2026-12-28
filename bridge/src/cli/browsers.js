import { execFile } from 'node:child_process';
import { existsSync, rmdirSync } from 'node:fs';
import path from 'node:path';
import { HOST_NAME } from '../constants.js';
import { createDirs } from '../paths.js';
import { readJson, removeFile, writeJson } from '../store.js';

/**
 * Where each browser looks for native messaging hosts, for the current user.
 *
 * Brave has no entry of its own on Linux and macOS because it reads Chrome's
 * folder. On Windows the lookup goes through the registry instead.
 *
 * @typedef {{ name: string, family: 'chromium' | 'firefox', dir?: string, key?: string, detected: boolean }} Browser
 * @typedef {(args: string[]) => Promise<{ code: number, stdout: string }>} Reg Runs reg.exe.
 */

/** @param {import('../paths.js').System} sys @returns {Browser[]} */
export function browsers(sys) {
  if (sys.platform === 'win32') {
    const key = (/** @type {string} */ vendor) => `HKCU\\Software\\${vendor}\\NativeMessagingHosts\\${HOST_NAME}`;
    // A registry value costs nothing, so there is no need to look for the browser.
    return [
      { name: 'Chrome', family: 'chromium', key: key('Google\\Chrome'), detected: true },
      { name: 'Chromium', family: 'chromium', key: key('Chromium'), detected: true },
      { name: 'Edge', family: 'chromium', key: key('Microsoft\\Edge'), detected: true },
      { name: 'Brave', family: 'chromium', key: key('BraveSoftware\\Brave-Browser'), detected: true },
      { name: 'Vivaldi', family: 'chromium', key: key('Vivaldi'), detected: true },
      { name: 'Firefox', family: 'firefox', key: key('Mozilla'), detected: true }
    ];
  }
  const mac = sys.platform === 'darwin';
  const base = mac
    ? path.join(sys.home, 'Library', 'Application Support')
    : sys.env.XDG_CONFIG_HOME || path.join(sys.home, '.config');
  /** @type {[string, string[]][]} */
  const chromium = mac
    ? [
        ['Chrome, Brave', ['Google', 'Chrome']],
        ['Chromium', ['Chromium']],
        ['Edge', ['Microsoft Edge']],
        ['Vivaldi', ['Vivaldi']]
      ]
    : [
        ['Chrome, Brave', ['google-chrome']],
        ['Chromium', ['chromium']],
        ['Edge', ['microsoft-edge']],
        ['Vivaldi', ['vivaldi']]
      ];
  const firefox = mac
    ? path.join(base, 'Mozilla', 'NativeMessagingHosts')
    : path.join(sys.home, '.mozilla', 'native-messaging-hosts');
  return [
    ...chromium.map(([name, parts], index) => {
      const profile = path.join(base, ...parts);
      return {
        name,
        family: /** @type {const} */ ('chromium'),
        dir: path.join(profile, 'NativeMessagingHosts'),
        // Always for Chrome, whose folder other browsers read too.
        detected: index === 0 || existsSync(profile)
      };
    }),
    { name: 'Firefox', family: 'firefox', dir: firefox, detected: true }
  ];
}

/** @param {'chromium' | 'firefox'} family @param {string} launcher @param {string[]} ids */
export function manifest(family, launcher, ids) {
  return {
    name: HOST_NAME,
    description: 'Polyglot: translate with the AI tools on this computer',
    path: launcher,
    type: 'stdio',
    ...(family === 'chromium'
      ? { allowed_origins: ids.map((id) => `chrome-extension://${id}/`) }
      : { allowed_extensions: ids })
  };
}

/** Whether a manifest is one we wrote, for this folder or an earlier one. */
export function isOurs(/** @type {string} */ file) {
  if (!existsSync(file)) return false;
  const current = readJson(file);
  return current?.name === HOST_NAME && /[\\/]run-host\.(?:sh|cmd)$/.test(String(current.path ?? ''));
}

/** @type {Reg} */
export const systemReg = (args) =>
  new Promise((resolve) => {
    const reg = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
    execFile(reg, args, { windowsHide: true }, (error, stdout) => {
      resolve({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout });
    });
  });

/** The default value of a key. Its label is translated on some systems, its type is not. */
async function regRead(/** @type {Reg} */ reg, /** @type {string} */ key) {
  const { code, stdout } = await reg(['query', key, '/ve']);
  return code === 0 ? /REG_SZ\s+(.+?)\s*$/m.exec(stdout)?.[1] : undefined;
}

/** A path we could have registered: `…\manifests\chromium.json`. */
const isOurValue = (/** @type {string} */ value) => /[\\/]manifests[\\/](?:chromium|firefox)\.json$/i.test(value);

/**
 * Tell one browser about the bridge.
 *
 * @param {Browser} browser @param {string} launcher @param {string[]} ids
 * @param {{ manifests: string, reg: Reg }} options
 * @returns {Promise<{ foreign?: string, createdDirs?: string[] }>} `foreign` is what we refused to replace.
 */
export async function register(browser, launcher, ids, { manifests, reg }) {
  const content = manifest(browser.family, launcher, ids);
  if (browser.key) {
    const current = await regRead(reg, browser.key);
    if (current && !isOurValue(current)) return { foreign: browser.key };
    const file = path.join(manifests, `${browser.family}.json`);
    writeJson(file, content);
    const { code } = await reg(['add', browser.key, '/ve', '/t', 'REG_SZ', '/d', file, '/f']);
    if (code !== 0) throw new Error(`reg.exe could not write ${browser.key}`);
    return {};
  }
  const file = path.join(/** @type {string} */ (browser.dir), `${HOST_NAME}.json`);
  if (existsSync(file) && !isOurs(file)) return { foreign: file };
  const createdDirs = createDirs(path.dirname(file));
  writeJson(file, content);
  return { createdDirs };
}

/**
 * Undo `register`, for this installation only.
 *
 * @param {Browser} browser @param {string} launcher
 * @param {{ manifests: string, reg: Reg }} options
 * @returns {Promise<string | undefined>} What was left alone.
 */
export async function unregister(browser, launcher, { manifests, reg }) {
  if (browser.key) {
    const current = await regRead(reg, browser.key);
    if (current === undefined) return undefined;
    // The path itself cannot be compared: reg.exe garbles letters outside its code page.
    if (!isOurValue(current) || !existsSync(path.join(manifests, `${browser.family}.json`))) return browser.key;
    await reg(['delete', browser.key, '/f']);
    return undefined;
  }
  const dir = /** @type {string} */ (browser.dir);
  const file = path.join(dir, `${HOST_NAME}.json`);
  if (!existsSync(file)) return undefined;
  if (!isOurs(file) || readJson(file)?.path !== launcher) return file;
  removeFile(file);
  removeIfEmpty(dir);
  return undefined;
}

/** @param {string} dir */
export function removeIfEmpty(dir) {
  try {
    rmdirSync(dir);
  } catch {
    // Not empty, a link, or already gone.
  }
}

/**
 * Whether the browser would find this launcher and let these extensions use it.
 *
 * @param {Browser} browser @param {string} launcher @param {string[]} ids
 * @param {{ manifests: string, reg: Reg }} options
 */
export async function isRegistered(browser, launcher, ids, { manifests, reg }) {
  let file = path.join(browser.dir ?? '', `${HOST_NAME}.json`);
  if (browser.key) {
    file = path.join(manifests, `${browser.family}.json`);
    const current = await regRead(reg, browser.key);
    if (!current || !isOurValue(current)) return false;
  }
  const current = readJson(file);
  const wanted = manifest(browser.family, launcher, ids);
  return current !== undefined && JSON.stringify(current) === JSON.stringify(wanted);
}
