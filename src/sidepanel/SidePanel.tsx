import { useState } from 'react';
import { PROVIDERS } from '@/shared/constants';
import { interpolate } from '@/shared/i18n';
import { Announcer } from '@/shared/translate-ui/Announcer';
import { PageHeader, PageLoading } from '@/shared/translate-ui/PageHeader';
import { useCurrentWindow } from '@/shared/translate-ui/current-window';
import { useTranslator } from '@/shared/translate-ui/useTranslator';
import type { HistoryEntry } from '@/shared/types';
import { useTheme } from '@/shared/useTheme';
import { HistoryView } from './HistoryView';
import { TabPanel, Tabs } from './Tabs';
import { TranslateView } from './TranslateView';
import { useHistory } from './useHistory';
import { usePageTranslation } from './usePageTranslation';
import { usePanelPort } from './usePanelPort';

type Tab = 'translate' | 'history';

export default function SidePanel() {
  useTheme();
  const [tab, setTab] = useState<Tab>('translate');
  const currentWindow = useCurrentWindow();
  usePanelPort(currentWindow?.id);
  const history = useHistory(currentWindow?.id);
  const pageTranslation = usePageTranslation(currentWindow?.id);
  const translator = useTranslator('sidepanel');
  const { settings, state, inputRef, draft } = translator;
  const { t } = settings;

  const edit = (entry: HistoryEntry) => {
    draft.setText(entry.originalText);
    setTab('translate');
    // The field is still hidden; it can take the focus once the tab has changed.
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const { latest, latestIsNew } = history;
  const active = state.phase === 'running' ? state.job.provider : pageTranslation?.provider;
  const announcement =
    active
      ? {
          text: interpolate(t.translator.translating, {
            provider: PROVIDERS[active].displayName
          })
        }
      : latest && latestIsNew
        ? { text: latest.translation, lang: latest.targetLang }
        : { text: state.phase === 'done' ? state.result.translation : '' };

  return (
    <div className="flex h-screen min-w-[280px] flex-col overflow-hidden">
      <PageHeader title={t.sidePanel.title} t={t}>
        <Tabs
          label={t.sidePanel.title}
          items={[
            { id: 'translate', label: t.sidePanel.tabCompose },
            { id: 'history', label: t.sidePanel.tabHistory }
          ]}
          value={tab}
          onChange={setTab}
        />
      </PageHeader>

      {translator.loading ? (
        <PageLoading />
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          <TabPanel id="translate" open={tab}>
            <TranslateView translator={translator} latest={latest} pageTranslation={pageTranslation} />
          </TabPanel>
          <TabPanel id="history" open={tab}>
            <HistoryView
              history={history}
              settings={settings}
              incognito={currentWindow?.incognito ?? false}
              onEdit={edit}
              onRemove={(id) => {
                if (id === latest?.id) translator.dismissResult();
                void history.remove(id);
              }}
              onClear={() => {
                translator.dismissResult();
                void history.clear();
              }}
            />
          </TabPanel>
        </main>
      )}
      <Announcer {...announcement} />
    </div>
  );
}
