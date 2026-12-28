import { useEffect, useId, useState, type ReactNode } from 'react';
import { cn } from '@/shared/cn';
import { PROVIDERS } from '@/shared/constants';
import { ChevronDownIcon, ProviderTile } from '@/shared/icons';
import { Badge, Button } from '@/shared/ui';
import type { ProviderType } from '@/shared/types';
import { useTexts } from '../i18n';
import type { ProviderStatus } from '../provider-status';
import { StatusText } from './StatusText';

/** One provider in a list: a compact row that opens to its details. */
export function ProviderRow({
  provider,
  status,
  detail,
  isDefault,
  attention,
  onMakeDefault,
  children
}: {
  provider: ProviderType;
  status: ProviderStatus;
  /** Short fact behind the status, such as the version or the model. */
  detail?: string;
  isDefault: boolean;
  /** There is something to see. Opens the row, but never closes it again. */
  attention: boolean;
  onMakeDefault: () => void;
  children: ReactNode;
}) {
  const { t } = useTexts();
  const [open, setOpen] = useState(attention);
  useEffect(() => {
    if (attention) setOpen(true);
  }, [attention]);
  const panelId = useId();

  return (
    <li>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-slate-50 sm:px-5 dark:hover:bg-slate-800/50"
        >
          <ProviderTile provider={provider} />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[15px] font-medium text-slate-900 dark:text-slate-100">
                {PROVIDERS[provider].displayName}
              </span>
              {isDefault && <Badge tone="brand">{t.options.defaultBadge}</Badge>}
            </span>
            <StatusText provider={provider} status={status} detail={detail} />
          </span>
          <ChevronDownIcon
            className={cn(
              'h-5 w-5 shrink-0 text-slate-500 transition-transform dark:text-slate-400',
              open && 'rotate-180'
            )}
          />
        </button>
      </h3>

      <div id={panelId} hidden={!open} className="px-4 pb-5 pt-2 sm:pl-[68px] sm:pr-5">
        {open && (
          <div className="space-y-5">
            {children}
            {status.state === 'ready' && !isDefault && (
              <Button size="sm" variant="subtle" onClick={onMakeDefault}>
                {t.options.makeDefault}
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
