import { LOCAL_PROVIDERS } from '@/shared/constants';
import type { LocalProviderType } from '@/shared/types';
import { useTexts } from '../i18n';
import type { LocalToolsState } from '../local-tools';
import { fixCommand } from '../provider-status';
import { Command } from './Command';
import { TechnicalDetail } from './ProblemNote';
import { TextLink } from './TextLink';

/** How to get a tool that is not ready going: usually one command to run. */
export function ToolFix({ tool, state }: { tool: LocalProviderType; state: LocalToolsState }) {
  const { t, format } = useTexts();
  const engine = state.status?.engines[tool];
  const command = fixCommand(tool, state);
  const { displayName, docsUrl } = LOCAL_PROVIDERS[tool];

  const text = {
    'signed-out': t.options.fixSignIn,
    outdated: t.options.fixUpdate,
    error: t.options.fixError,
    'not-installed': t.options.fixInstall,
    ready: ''
  }[engine?.state ?? 'not-installed'];

  return (
    <div className="space-y-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
      <p>{format(text, { provider: displayName })}</p>
      {command && <Command command={command} />}
      <p>
        <TextLink href={docsUrl}>
          {format(t.options.toolGuide, { provider: displayName })}
        </TextLink>
      </p>
      {engine?.detail && engine.state !== 'not-installed' && (
        <TechnicalDetail text={engine.detail} label={t.options.details} />
      )}
    </div>
  );
}
