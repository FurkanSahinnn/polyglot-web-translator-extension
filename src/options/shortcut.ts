/** The keyboard shortcut belongs to the browser: we can read it, but not change it. */

import { browserAPI, supportsSidebarAction } from '@/shared/browser-api';

const COMMAND = 'translate-selection';

interface FirefoxCommands {
  openShortcutSettings?: () => Promise<void>;
}

/** Empty when no shortcut is set, for example because another extension has it. */
export function readShortcut(): Promise<string> {
  return new Promise((resolve) => {
    browserAPI.commands.getAll((commands) => {
      resolve(commands.find((command) => command.name === COMMAND)?.shortcut ?? '');
    });
  });
}

function firefoxCommands(): FirefoxCommands {
  return browserAPI.commands as unknown as FirefoxCommands;
}

/** `manual`: older Firefox versions let nobody but the user open that page. */
export function shortcutSettingsKind(): 'page' | 'manual' {
  return supportsSidebarAction() && !firefoxCommands().openShortcutSettings ? 'manual' : 'page';
}

export async function openShortcutSettings(): Promise<void> {
  const { openShortcutSettings: open } = firefoxCommands();
  if (open) {
    await open.call(browserAPI.commands);
    return;
  }
  // Edge and the other Chromium browsers turn this into their own address.
  await browserAPI.tabs.create({ url: 'chrome://extensions/shortcuts' });
}
