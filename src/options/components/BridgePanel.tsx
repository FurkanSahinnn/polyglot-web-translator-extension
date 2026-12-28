import { bridgeInstallCommand } from '@/shared/bridge-access';
import { AlertIcon, ComputerIcon } from '@/shared/icons';
import { Button, Callout } from '@/shared/ui';
import { rememberPlace } from '../entry-view';
import { useOnReturn, usePolling } from '../hooks';
import { useTexts } from '../i18n';
import { BRIDGE_DOCTOR_COMMAND, BRIDGE_GUIDE_URL, NODE_URL } from '../links';
import { bridgeState, type LocalTools, type LocalToolsState } from '../local-tools';
import { Command } from './Command';
import { TechnicalDetail } from './ProblemNote';
import { TextLink } from './TextLink';
import { Waiting } from './Waiting';

const POLL_MS = 3_500;

interface Props {
  state: LocalToolsState;
  tools: LocalTools;
  /** Which screen to come back to after Chrome reloads the extension. */
  place: 'setup' | 'settings';
}

/** Whatever stands between the browser and the tools on this computer. */
export function BridgePanel(props: Props) {
  return bridgeState(props.state) === 'permission-needed' ? (
    <AllowConnection {...props} />
  ) : (
    <InstallBridge {...props} />
  );
}

function AllowConnection({ state, tools, place }: Props) {
  const { t } = useTexts();
  const { permission } = state;

  const allow = () => {
    void tools.allow();
    rememberPlace(place);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {t.setup.allowText}
      </p>

      <div aria-live="polite">
        {permission === 'denied' && (
          <Callout
            tone="warning"
            icon={<AlertIcon className="h-5 w-5" />}
            title={t.setup.deniedTitle}
          >
            {t.setup.deniedText}
          </Callout>
        )}
        {permission === 'starting' && <Waiting>{t.setup.connecting}</Waiting>}
      </div>

      {permission !== 'starting' && (
        <div>
          <Button variant="primary" loading={permission === 'asking'} onClick={allow}>
            <ComputerIcon className="h-4 w-4" />
            {t.setup.allow}
          </Button>
          <p className="field-hint">{t.setup.allowHint}</p>
        </div>
      )}
    </div>
  );
}

function InstallBridge({ state, tools }: Props) {
  const { t, describe } = useTexts();
  const bridge = bridgeState(state);
  const detail = state.status?.detail;
  const broken = bridge === 'error';
  const wrongCopy = detail?.includes(chrome.runtime.id) ?? false;

  // The command runs in a terminal and has no way to tell this page, so look now
  // and then, and at once when the user comes back.
  usePolling(() => void tools.refreshQuietly(), POLL_MS, !broken);
  useOnReturn(() => void tools.refreshQuietly());

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      {broken ? (
        <Callout
          tone="danger"
          icon={<AlertIcon className="h-5 w-5" />}
          title={describe('bridge-error', 'claude-cli').title}
        >
          {t.setup.brokenText}
          {detail && <TechnicalDetail text={detail} label={t.options.details} />}
        </Callout>
      ) : (
        <p>
          {bridge === 'outdated'
            ? t.setup.updateText
            : wrongCopy
              ? t.setup.wrongCopyText
              : t.setup.installText}
        </p>
      )}

      <div>
        <Command command={broken ? BRIDGE_DOCTOR_COMMAND : bridgeInstallCommand()} />
        <p className="field-hint">{t.setup.terminalHint}</p>
      </div>

      {!broken && (
        <ul className="list-disc space-y-1 pl-5 text-[13px]">
          <li>
            {t.setup.nodeNeeded} <TextLink href={NODE_URL}>{t.setup.nodeLink}</TextLink>
          </li>
          <li>
            {t.setup.notFound} <TextLink href={BRIDGE_GUIDE_URL}>{t.setup.guideLink}</TextLink>
          </li>
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 pt-4 dark:border-slate-700/70">
        {!broken && (
          <div className="min-w-0 flex-1 basis-56">
            <Waiting>{t.setup.waiting}</Waiting>
          </div>
        )}
        <Button size="sm" loading={state.checking} onClick={() => void tools.refresh()}>
          {t.options.checkAgain}
        </Button>
      </div>
    </div>
  );
}
