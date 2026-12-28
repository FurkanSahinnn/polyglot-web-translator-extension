/** What an extension ID looks like: 32 letters a to p in Chromium browsers. */
export const CHROMIUM_ID = /^[a-p]{32}$/;
/** An e-mail-like name or a GUID in Firefox. */
export const FIREFOX_ID = /^(?:\{[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\}|[A-Za-z0-9._-]*@[A-Za-z0-9._-]+)$/;

/**
 * The browser already checks who may start us. This repeats the check, so that
 * an edited manifest alone is not enough.
 *
 * Chromium passes the caller's origin first; Firefox passes the manifest's path
 * and then the add-on's ID.
 *
 * @param {string[]} args
 * @param {{ chromiumIds: string[], firefoxIds: string[] }} allowed
 */
export function isAllowedCaller(args, allowed) {
  const origin = /^chrome-extension:\/\/([a-p]{32})\/?$/.exec(args[0] ?? '');
  if (origin) return allowed.chromiumIds.includes(origin[1]);
  return args.length >= 2 && FIREFOX_ID.test(args[1]) && allowed.firefoxIds.includes(args[1]);
}
