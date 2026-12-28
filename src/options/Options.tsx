/**
 * Settings, and the guided setup that takes their place until something works.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/shared/cn';
import { DEFAULT_PREFERENCES } from '@/shared/constants';
import { KeyIcon, PolyglotMark, SlidersIcon, SpinnerIcon } from '@/shared/icons';
import { reportError } from '@/shared/logger';
import { readApiKeys, readLocalStatus, readPreferences } from '@/shared/store';
import { useDocumentLanguage } from '@/shared/useLanguage';
import { useTheme } from '@/shared/useTheme';
import type { ProviderType, UserPreferences } from '@/shared/types';
import { PageFooter } from './components/PageFooter';
import { LOCAL_HASH, PREFERENCES_HASH, chooseEntryView, forgetPlace, type EntryView } from './entry-view';
import { applyLanguageDefaults } from './first-language';
import { useApiConnections, useLocalTools, usePreferences } from './hooks';
import { LanguageContext, useTexts } from './i18n';
import { PreferencesTab } from './PreferencesTab';
import { providerStatus } from './provider-status';
import { ProvidersTab } from './ProvidersTab';
import { SetupWizard } from './setup/SetupWizard';

interface Entry {
  view: EntryView;
  preferences: UserPreferences;
}

async function loadEntry(): Promise<Entry> {
  try {
    await applyLanguageDefaults();
    const [preferences, apiKeys, localStatus] = await Promise.all([
      readPreferences(),
      readApiKeys(),
      readLocalStatus()
    ]);
    const view = chooseEntryView({ hash: location.hash, preferences, apiKeys, localStatus });
    return { view, preferences };
  } catch (error) {
    reportError('open settings', error);
    return { view: 'settings', preferences: DEFAULT_PREFERENCES };
  }
}

export default function Options() {
  const [loaded, setLoaded] = useState<Entry>();

  useEffect(() => {
    void loadEntry().then(setLoaded);
  }, []);

  return loaded ? <Page entry={loaded} /> : <Loading />;
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center text-brand-600 dark:text-brand-400">
      <SpinnerIcon className="h-8 w-8" />
    </div>
  );
}

/** `entry` counts once. The page must not leave setup because a key was typed into it. */
function Page({ entry }: { entry: Entry }) {
  const [preferences, onChange] = usePreferences(entry.preferences);
  const [api, connections] = useApiConnections();
  const [local, tools] = useLocalTools();
  const [inSetup, setInSetup] = useState(entry.view.startsWith('setup'));

  useTheme();
  useDocumentLanguage(preferences.language);

  if (!api.loaded || !local.loaded) return <Loading />;

  const shared = { preferences, onChange, api, connections, local, tools };
  return (
    <LanguageContext.Provider value={preferences.language}>
      {inSetup ? (
        <SetupWizard
          startWith={entry.view === 'setup-local' ? 'local' : undefined}
          onClose={() => {
            setInSetup(false);
            window.scrollTo(0, 0);
          }}
          {...shared}
        />
      ) : (
        <Settings showLocal={entry.view === 'settings-local'} {...shared} />
      )}
    </LanguageContext.Provider>
  );
}

type Tab = 'providers' | 'preferences';

function Settings({
  showLocal,
  ...shared
}: { showLocal: boolean } & Omit<React.ComponentProps<typeof ProvidersTab>, 'showLocal'>) {
  const { t } = useTexts();
  const [tab, setTab] = useState<Tab>(
    location.hash === PREFERENCES_HASH ? 'preferences' : 'providers'
  );

  // Whoever is here is no longer in the middle of setting up the bridge.
  useEffect(forgetPlace, []);

  useEffect(() => {
    document.title = t.options.title;
  }, [t]);

  // The address follows the tab, so that a reload stays where it was.
  const open = (next: Tab) => {
    setTab(next);
    const hash = next === 'preferences' ? PREFERENCES_HASH : '';
    history.replaceState(null, '', `${location.pathname}${hash}`);
  };

  useEffect(() => {
    const onHashChange = () => {
      if (location.hash === PREFERENCES_HASH) setTab('preferences');
      if (location.hash === LOCAL_HASH) setTab('providers');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 [@media(min-height:600px)]:sticky">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-5">
          <div className="flex items-center gap-3 pb-2 pt-4">
            <PolyglotMark className="h-8 w-8 shrink-0" />
            <h1 className="flex-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {t.options.title}
            </h1>
            <p className="text-[13px] text-slate-600 max-sm:hidden dark:text-slate-400">
              {t.options.savedAutomatically}
            </p>
          </div>
          <nav className="-mb-px flex gap-5" aria-label={t.options.title}>
            <TabButton active={tab === 'providers'} onClick={() => open('providers')}>
              <KeyIcon className="h-4 w-4" />
              {t.options.tabProviders}
            </TabButton>
            <TabButton active={tab === 'preferences'} onClick={() => open('preferences')}>
              <SlidersIcon className="h-4 w-4" />
              {t.options.tabPreferences}
            </TabButton>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-6 sm:px-5">
        {tab === 'providers' ? (
          <ProvidersTab showLocal={showLocal} {...shared} />
        ) : (
          <PreferencesTab
            preferences={shared.preferences}
            onChange={shared.onChange}
            statusOf={(provider: ProviderType) =>
              providerStatus(provider, shared.api, shared.local)
            }
          />
        )}
      </main>
      <PageFooter />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex items-center gap-2 rounded-t border-b-2 px-0.5 pb-2.5 pt-2 text-sm font-medium transition-colors',
        active
          ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
          : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
      )}
    >
      {children}
    </button>
  );
}
