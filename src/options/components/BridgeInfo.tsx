import { Button } from '@/shared/ui';
import { useTexts } from '../i18n';
import { BRIDGE_UNINSTALL_COMMAND } from '../links';
import { bridgeState, type LocalTools, type LocalToolsState } from '../local-tools';
import { Command } from './Command';

/** What was allowed and installed for the local tools, and how to undo both. */
export function BridgeInfo({ state, tools }: { state: LocalToolsState; tools: LocalTools }) {
  const { t, format } = useTexts();
  const { status } = state;
  if (bridgeState(state) === 'permission-needed') return null;

  return (
    <details className="group border-t border-slate-200 px-4 py-3 text-[13px] leading-relaxed text-slate-600 sm:px-5 dark:border-slate-700/70 dark:text-slate-400">
      <summary className="cursor-pointer rounded">
        {status?.bridge === 'ready' && status.bridgeVersion
          ? format(t.options.bridgeConnected, { version: status.bridgeVersion })
          : t.options.bridgeAllowed}
      </summary>
      <div className="mt-3 space-y-3">
        <p>{t.options.bridgeExplained}</p>
        <div>
          <p className="mb-1.5">{t.options.uninstallStep}</p>
          <Command command={BRIDGE_UNINSTALL_COMMAND} />
        </div>
        <div>
          <p className="mb-1.5">{t.options.disconnectStep}</p>
          <Button size="sm" onClick={() => tools.disconnect()}>
            {t.options.disconnect}
          </Button>
        </div>
      </div>
    </details>
  );
}
