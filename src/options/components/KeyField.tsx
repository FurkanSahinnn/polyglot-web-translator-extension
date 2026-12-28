import { useState } from 'react';
import { API_PROVIDERS } from '@/shared/constants';
import { AlertIcon, CheckCircleIcon, EyeIcon, EyeOffIcon, SpinnerIcon } from '@/shared/icons';
import { Button, Field, IconButton, TextInput } from '@/shared/ui';
import type { ApiProviderType } from '@/shared/types';
import type { ApiConnection } from '../api-connections';
import { useTexts } from '../i18n';
import { ProblemNote } from './ProblemNote';
import { TextLink } from './TextLink';

/** API key input with the live verdict on what was pasted. */
export function KeyField({
  provider,
  connection,
  onChange,
  onRetry,
  autoFocus
}: {
  provider: ApiProviderType;
  connection: ApiConnection;
  onChange: (value: string) => void;
  onRetry: () => void;
  autoFocus?: boolean;
}) {
  const { t, format } = useTexts();
  const [revealed, setRevealed] = useState(false);
  const config = API_PROVIDERS[provider];
  const { key, keyStatus, keyProblem } = connection;

  const hint =
    keyStatus === 'checking'
      ? t.options.keyChecking
      : keyStatus === 'valid'
        ? t.options.keyWorks
        : keyStatus === 'empty'
          ? t.options.keyHint
          : undefined;

  return (
    <div className="space-y-2">
      <Field
        label={t.options.apiKey}
        hint={hint && <span role="status">{hint}</span>}
        action={
          <span className="text-[13px]">
            <TextLink href={config.consoleUrl}>{t.options.getApiKey}</TextLink>
          </span>
        }
      >
        <div className="relative">
          <TextInput
            autoFocus={autoFocus}
            type={revealed ? 'text' : 'password'}
            value={key}
            invalid={keyStatus === 'rejected'}
            spellCheck={false}
            autoComplete="off"
            placeholder={format(t.options.keyPlaceholder, { example: config.keyHint })}
            onChange={(event) => onChange(event.target.value)}
            className="pr-20 font-mono text-[13px]"
          />
          <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {keyStatus === 'checking' && <SpinnerIcon className="h-4 w-4 text-slate-500" />}
            {keyStatus === 'valid' && (
              <CheckCircleIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            )}
            {keyStatus === 'rejected' && (
              <AlertIcon className="h-4 w-4 text-red-600 dark:text-red-400" />
            )}
            {key && (
              <IconButton
                label={revealed ? t.options.hideKey : t.options.showKey}
                onClick={() => setRevealed((value) => !value)}
                className="h-7 w-7"
              >
                {revealed ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </IconButton>
            )}
          </span>
        </div>
      </Field>

      <div aria-live="polite">
        {keyProblem && (
          <ProblemNote
            problem={keyProblem}
            provider={provider}
            tone={keyStatus === 'rejected' ? 'danger' : 'warning'}
            extra={keyStatus === 'unknown' ? t.options.keyUnknown : undefined}
            action={
              keyStatus === 'unknown' && (
                <Button size="sm" onClick={onRetry}>
                  {t.options.checkAgain}
                </Button>
              )
            }
          />
        )}
      </div>
    </div>
  );
}
