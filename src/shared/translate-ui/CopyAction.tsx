import { useState } from 'react';
import type { TranslationKeys } from '../i18n';
import { AlertIcon, CheckIcon, CopyIcon } from '../icons';
import { Button, IconButton } from '../ui';
import { useCopy } from '../useCopy';

/** Copies `text` and says whether that worked, in sight and to screen readers. */
export function CopyAction({
  text,
  compact,
  t
}: {
  text: string;
  compact?: boolean;
  t: TranslationKeys;
}) {
  const { copied, copy } = useCopy();
  const [failed, setFailed] = useState(false);
  const onCopy = async () => setFailed(!(await copy(text)));

  const message = copied ? t.common.copied : failed ? t.translator.copyFailed : '';
  const icon = copied ? (
    <CheckIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
  ) : failed ? (
    <AlertIcon className="h-4 w-4 text-red-600 dark:text-red-400" />
  ) : (
    <CopyIcon className="h-4 w-4" />
  );

  return (
    <>
      <span role="status" className="sr-only">
        {message}
      </span>
      {compact ? (
        <IconButton label={message || t.translator.copyTranslation} onClick={() => void onCopy()}>
          {icon}
        </IconButton>
      ) : (
        <Button size="sm" onClick={() => void onCopy()}>
          {icon}
          {message || t.common.copy}
        </Button>
      )}
    </>
  );
}
