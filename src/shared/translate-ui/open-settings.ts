import { isLocalProvider } from '../constants';
import type { ProviderType } from '../types';

export type SettingsSection = 'local';

/** Opens Settings, straight at the local tools when those are the subject. */
export function openSettings(section?: SettingsSection): void {
  if (section === 'local') {
    void chrome.tabs.create({ url: chrome.runtime.getURL('src/options/index.html#local') });
  } else {
    chrome.runtime.openOptionsPage();
  }
}

export function settingsSectionFor(provider: ProviderType): SettingsSection | undefined {
  return isLocalProvider(provider) ? 'local' : undefined;
}
