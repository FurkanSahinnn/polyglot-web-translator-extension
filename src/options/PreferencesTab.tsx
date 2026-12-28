import { supportsSidePanel, supportsSidebarAction } from '@/shared/browser-api';
import {
  API_PROVIDER_IDS,
  LOCAL_PROVIDER_IDS,
  PROVIDERS
} from '@/shared/constants';
import { languageNames, type LanguageCode } from '@/shared/i18n';
import { Card, CardHeader, Field, SegmentedControl, Select, Toggle } from '@/shared/ui';
import type { DisplayMode, ProviderType, UserPreferences } from '@/shared/types';
import { HistorySetting } from './components/HistorySetting';
import { LanguageSelect } from './components/LanguageSelect';
import { ShortcutSetting } from './components/ShortcutSetting';
import type { UpdatePreferences } from './hooks';
import { useTexts } from './i18n';
import type { ProviderStatus } from './provider-status';

export function PreferencesTab({
  preferences,
  onChange,
  statusOf
}: {
  preferences: UserPreferences;
  onChange: UpdatePreferences;
  statusOf: (provider: ProviderType) => ProviderStatus;
}) {
  const { t, format } = useTexts();
  const sidebar = supportsSidebarAction();
  const hasPanel = supportsSidePanel() || sidebar;
  const { defaultProvider } = preferences;
  const defaultState = statusOf(defaultProvider).state;

  const providerOptions = (providers: ProviderType[]) =>
    providers.map((provider) => {
      const { state } = statusOf(provider);
      const { displayName } = PROVIDERS[provider];
      return (
        <option key={provider} value={provider}>
          {state === 'ready' || state === 'checking'
            ? displayName
            : format(t.options.optionNotReady, { provider: displayName })}
        </option>
      );
    });

  return (
    <>
      <Card>
        <CardHeader title={t.options.translationTitle} />
        <div className="space-y-5 p-4 sm:p-5">
          <Field
            label={t.options.defaultProvider}
            hint={t.options.defaultProviderHint}
            error={
              defaultState === 'ready' || defaultState === 'checking'
                ? undefined
                : t.options.defaultProviderBroken
            }
          >
            <Select
              value={defaultProvider}
              onChange={(event) =>
                onChange({ defaultProvider: event.target.value as ProviderType })
              }
            >
              <optgroup label={t.options.localTitle}>
                {providerOptions(LOCAL_PROVIDER_IDS)}
              </optgroup>
              <optgroup label={t.options.apiTitle}>{providerOptions(API_PROVIDER_IDS)}</optgroup>
            </Select>
          </Field>

          <LanguageSelect
            value={preferences.defaultTargetLang}
            onChange={(defaultTargetLang) => onChange({ defaultTargetLang })}
          />

          <HistorySetting
            enabled={preferences.saveHistory}
            onChange={(saveHistory) => onChange({ saveHistory })}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title={t.options.startTitle} />
        <div className="space-y-5 p-4 sm:p-5">
          <Toggle
            checked={preferences.enableFloatingButton}
            onChange={(enableFloatingButton) => onChange({ enableFloatingButton })}
            label={t.options.floatingButton}
            description={t.options.floatingButtonText}
          />
          <Toggle
            checked={preferences.enableContextMenu}
            onChange={(enableContextMenu) => onChange({ enableContextMenu })}
            label={t.options.contextMenu}
            description={format(t.options.contextMenuText, {
              entry: t.contextMenu.translateSelection
            })}
          />
          <ShortcutSetting />
        </div>
      </Card>

      <Card>
        <CardHeader title={t.options.appearanceTitle} />
        <div className="space-y-5 p-4 sm:p-5">
          <Field
            label={t.options.displayMode}
            hint={
              !hasPanel
                ? t.options.displayNoPanel
                : sidebar
                  ? t.options.displayHintSidebar
                  : t.options.displayHint
            }
          >
            <Select
              value={hasPanel ? preferences.displayMode : 'popup'}
              disabled={!hasPanel}
              onChange={(event) => onChange({ displayMode: event.target.value as DisplayMode })}
            >
              <option value="popup">{t.options.displayPopup}</option>
              <option value="sidepanel">
                {sidebar ? t.options.displaySidebar : t.options.displaySidepanel}
              </option>
              <option value="both">{t.options.displayBoth}</option>
            </Select>
          </Field>

          <Field label={t.options.theme}>
            <SegmentedControl
              value={preferences.theme}
              onChange={(theme) => onChange({ theme })}
              options={[
                { value: 'auto', label: t.options.themeAuto },
                { value: 'light', label: t.options.themeLight },
                { value: 'dark', label: t.options.themeDark }
              ]}
            />
          </Field>

          <Field label={t.options.language}>
            <Select
              value={preferences.language}
              onChange={(event) => onChange({ language: event.target.value as LanguageCode })}
            >
              {Object.entries(languageNames).map(([code, name]) => (
                <option key={code} value={code} lang={code}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>
    </>
  );
}
