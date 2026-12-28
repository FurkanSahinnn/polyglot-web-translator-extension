import { useState } from 'react';
import { supportsSidePanel, supportsSidebarAction } from '@/shared/browser-api';
import { PROVIDERS } from '@/shared/constants';
import { interpolate } from '@/shared/i18n';
import { Announcer } from '@/shared/translate-ui/Announcer';
import { Composer } from '@/shared/translate-ui/Composer';
import { Notice } from '@/shared/translate-ui/Notice';
import { PageHeader, PageLoading } from '@/shared/translate-ui/PageHeader';
import { ProviderNotice } from '@/shared/translate-ui/ProviderNotice';
import { RunningCard } from '@/shared/translate-ui/RunningCard';
import { SetupPrompt } from '@/shared/translate-ui/SetupPrompt';
import { TranslationCard } from '@/shared/translate-ui/TranslationCard';
import { useCurrentWindow } from '@/shared/translate-ui/current-window';
import { useTranslator } from '@/shared/translate-ui/useTranslator';
import { useTheme } from '@/shared/useTheme';
import { PopupFooter } from './PopupFooter';
import { openSidePanel } from './open-side-panel';

const PROBLEM_ID = 'provider-problem';

export default function Popup() {
  useTheme();
  const translator = useTranslator('popup');
  const currentWindow = useCurrentWindow();
  const [sidePanelFailed, setSidePanelFailed] = useState(false);
  const { settings, state, readiness } = translator;
  const { t, language } = settings;

  const hasSidePanel = supportsSidePanel() || supportsSidebarAction();
  const onOpenSidePanel = () => {
    void openSidePanel(currentWindow?.id).then((opened) => {
      if (opened) window.close();
      else setSidePanelFailed(true);
    });
  };

  const announcement =
    state.phase === 'running'
      ? interpolate(t.translator.translating, {
          provider: PROVIDERS[state.job.provider].displayName
        })
      : state.phase === 'done'
        ? state.result.translation
        : '';

  return (
    // 600 px is as tall as browsers let a popup be.
    <div className="flex max-h-[600px] w-[380px] flex-col">
      <PageHeader title={t.popup.title} t={t} />

      {translator.loading ? (
        <PageLoading />
      ) : (
        <main className="scrollbar-thin min-h-0 space-y-3 overflow-y-auto p-3">
          {translator.needsSetup ? (
            <SetupPrompt t={t} />
          ) : (
            <>
              <Composer
                translator={translator}
                rows={3}
                problemId={readiness.ready ? undefined : PROBLEM_ID}
              />
              <ProviderNotice id={PROBLEM_ID} translator={translator} />
              {state.phase === 'running' && (
                <RunningCard
                  provider={state.job.provider}
                  targetLang={state.job.targetLang}
                  startedAt={state.startedAt}
                  partial={state.partial}
                  t={t}
                />
              )}
              {state.phase === 'done' && (
                <TranslationCard
                  result={state.result}
                  targetLang={state.job.targetLang}
                  language={language}
                  t={t}
                />
              )}
            </>
          )}
          {sidePanelFailed && <Notice tone="danger" title={t.popup.sidePanelFailed} t={t} />}
        </main>
      )}

      <Announcer
        text={announcement}
        lang={state.phase === 'done' ? state.job.targetLang : undefined}
      />
      <PopupFooter onOpenSidePanel={hasSidePanel ? onOpenSidePanel : undefined} t={t} />
    </div>
  );
}
