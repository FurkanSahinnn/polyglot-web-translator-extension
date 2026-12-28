import { useEffect, useState } from 'react';
import { MAX_HISTORY_ENTRIES, STORAGE_KEYS } from '@/shared/constants';
import { reportError } from '@/shared/logger';
import { clearHistory, onStoreChange, readHistory } from '@/shared/store';
import { Button, Modal, Toggle } from '@/shared/ui';
import type { HistoryEntry } from '@/shared/types';
import { useTexts } from '../i18n';

export function HistorySetting({
  enabled,
  onChange
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const { t, format } = useTexts();
  const [count, setCount] = useState(0);
  const [asking, setAsking] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    readHistory()
      .then((history) => setCount(history.length))
      .catch((error: unknown) => reportError('read history', error));
    return onStoreChange([STORAGE_KEYS.HISTORY], (changes) => {
      const history = changes[STORAGE_KEYS.HISTORY].newValue as HistoryEntry[] | undefined;
      setCount(history?.length ?? 0);
      if (history?.length) setCleared(false);
    });
  }, []);

  const clear = () => {
    setAsking(false);
    clearHistory()
      .then(() => {
        setCount(0);
        setCleared(true);
      })
      .catch((error: unknown) => reportError('clear history', error));
  };

  return (
    <div className="space-y-3">
      <Toggle
        checked={enabled}
        onChange={onChange}
        label={t.options.saveHistory}
        description={format(t.options.saveHistoryText, { max: MAX_HISTORY_ENTRIES })}
      />
      <div className="flex flex-wrap items-center gap-3 pl-14">
        <Button size="sm" disabled={count === 0} onClick={() => setAsking(true)}>
          {t.options.clearHistory}
        </Button>
        <span role="status" className="text-[13px] text-slate-600 dark:text-slate-400">
          {cleared
            ? t.options.historyCleared
            : count === 0
              ? t.options.historyEmpty
              : format(t.options.historyCount, { count })}
        </span>
      </div>

      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title={t.options.clearHistoryTitle}
        size="sm"
        footer={
          <>
            <Button onClick={() => setAsking(false)}>{t.common.cancel}</Button>
            <Button variant="danger" onClick={clear}>
              {t.options.clearHistory}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {format(t.options.clearHistoryText, { count })}
        </p>
      </Modal>
    </div>
  );
}
