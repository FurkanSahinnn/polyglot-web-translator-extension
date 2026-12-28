/**
 * Making a freshly granted `nativeMessaging` permission usable.
 *
 * Chrome decides which `chrome.runtime` methods exist when a context starts, so a
 * worker that was running when the user clicked "Allow" never gets
 * `connectNative`. A worker cannot restart itself; reloading the extension is the
 * only way. That closes our open pages, so Settings is reopened where it was.
 */

import { markLocalSetupPending, takeLocalSetupPending } from '@/shared/store';
import { canConnectNative } from './bridge/client';

/** The hash tells the options page to show the local tools section. */
const LOCAL_SETUP_PAGE = 'src/options/index.html#local';

export async function finishPermissionGrant(): Promise<void> {
  if (canConnectNative()) return;
  await markLocalSetupPending();
  chrome.runtime.reload();
}

/** Runs on every worker start; does something only right after such a reload. */
export async function resumeLocalSetup(): Promise<void> {
  if (await takeLocalSetupPending()) {
    await chrome.tabs.create({ url: chrome.runtime.getURL(LOCAL_SETUP_PAGE) });
  }
}
