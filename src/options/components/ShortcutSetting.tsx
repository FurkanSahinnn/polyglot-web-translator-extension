import { useCallback, useEffect, useState } from 'react';
import { reportError } from '@/shared/logger';
import { Button } from '@/shared/ui';
import { useOnReturn } from '../hooks';
import { useTexts } from '../i18n';
import { openShortcutSettings, readShortcut, shortcutSettingsKind } from '../shortcut';

/** The shortcut as it is set in the browser right now, and the way to change it. */
export function ShortcutSetting() {
  const { t } = useTexts();
  const [shortcut, setShortcut] = useState<string>();
  const kind = shortcutSettingsKind();

  const load = useCallback(() => void readShortcut().then(setShortcut), []);
  useEffect(load, [load]);
  // It is changed on a page of the browser, not on this one.
  useOnReturn(load);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          {t.options.shortcut}
        </p>
        <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400">
          {shortcut ? (
            <kbd className="rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 font-sans text-[13px] font-medium text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
              {shortcut}
            </kbd>
          ) : (
            shortcut !== undefined && t.options.shortcutNone
          )}
        </p>
        {kind === 'manual' && <p className="field-hint">{t.options.shortcutFirefox}</p>}
      </div>
      {kind !== 'manual' && (
        <Button
          size="sm"
          onClick={() =>
            openShortcutSettings().catch((error: unknown) =>
              reportError('open shortcut settings', error)
            )
          }
        >
          {t.options.changeShortcut}
        </Button>
      )}
    </div>
  );
}
