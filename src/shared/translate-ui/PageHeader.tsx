import type { ReactNode } from 'react';
import type { TranslationKeys } from '../i18n';
import { PolyglotMark, SettingsIcon } from '../icons';
import { IconButton } from '../ui';
import { openSettings } from './open-settings';

/** The brand bar on top of the popup and the side panel. */
export function PageHeader({
  title,
  t,
  children
}: {
  title: string;
  t: TranslationKeys;
  children?: ReactNode;
}) {
  return (
    <header className="brand-gradient shrink-0 px-3.5 text-white">
      <div className="flex items-center gap-2.5 py-2.5">
        <PolyglotMark className="h-7 w-7 shrink-0 rounded-lg ring-1 ring-white/40" />
        <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</h1>
        <IconButton label={t.common.settings} tone="onBrand" onClick={() => openSettings()}>
          <SettingsIcon className="h-[18px] w-[18px]" />
        </IconButton>
      </div>
      {children}
    </header>
  );
}

/** Shown for the moment it takes to read the settings. */
export function PageLoading() {
  return (
    <div className="flex h-40 items-center justify-center" aria-busy="true">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600 dark:border-slate-700 dark:border-t-brand-400" />
    </div>
  );
}
