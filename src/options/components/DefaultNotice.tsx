import { PROVIDERS, PROVIDER_IDS } from '@/shared/constants';
import { AlertIcon } from '@/shared/icons';
import { Button, Callout } from '@/shared/ui';
import type { ProviderType } from '@/shared/types';
import { useTexts } from '../i18n';
import type { ProviderStatus } from '../provider-status';

/**
 * Says so when the default provider cannot translate. Another one is offered, never
 * taken: which account pays for translations is the user's decision.
 */
export function DefaultNotice({
  provider,
  statusOf,
  onUse
}: {
  provider: ProviderType;
  statusOf: (provider: ProviderType) => ProviderStatus;
  onUse: (provider: ProviderType) => void;
}) {
  const { t, format } = useTexts();
  const status = statusOf(provider);
  if (status.state === 'ready' || status.state === 'checking') return null;

  const other = PROVIDER_IDS.find((id) => statusOf(id).state === 'ready');
  const nothingYet = !other && status.state === 'not-set-up';

  return (
    <Callout
      tone={nothingYet ? 'info' : 'warning'}
      icon={<AlertIcon className="h-5 w-5" />}
      title={
        nothingYet
          ? t.options.nothingReadyTitle
          : format(t.options.defaultNotReadyTitle, { provider: PROVIDERS[provider].displayName })
      }
    >
      <p>{nothingYet ? t.options.nothingReadyText : t.options.defaultNotReadyText}</p>
      {other && (
        <Button size="sm" className="mt-2.5" onClick={() => onUse(other)}>
          {format(t.options.useInstead, { provider: PROVIDERS[other].displayName })}
        </Button>
      )}
    </Callout>
  );
}
