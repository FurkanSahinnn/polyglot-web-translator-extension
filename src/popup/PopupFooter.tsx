import type { ReactNode } from 'react';
import type { TranslationKeys } from '@/shared/i18n';
import { CoffeeIcon, GitHubIcon } from '@/shared/icons';
import { SidePanelIcon } from '@/shared/translate-ui/icons';
import { Button } from '@/shared/ui';
import { useShortcut } from './useShortcut';

interface PopupFooterProps {
  /** Absent in browsers without a side panel. */
  onOpenSidePanel?: () => void;
  t: TranslationKeys;
}

export function PopupFooter({ onOpenSidePanel, t }: PopupFooterProps) {
  const shortcut = useShortcut();
  const [before, after] = t.popup.shortcutHint.split('{shortcut}');

  return (
    <footer className="shrink-0 border-t border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
      {shortcut && (
        <p className="mb-1.5 mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {before}
          <kbd className="whitespace-nowrap rounded border border-slate-300 bg-slate-50 px-1 py-0.5 font-sans text-[11px] font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            {shortcut}
          </kbd>
          {after}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        {onOpenSidePanel ? (
          <Button size="sm" variant="ghost" onClick={onOpenSidePanel} className="-ms-2">
            <SidePanelIcon />
            {t.popup.openSidePanel}
          </Button>
        ) : (
          <span />
        )}
        <span className="-me-1.5 flex items-center">
          <FooterLink label={t.footer.coffee} href="https://buymeacoffee.com/furkansahinnn">
            <CoffeeIcon className="h-4 w-4" />
          </FooterLink>
          <FooterLink
            label={t.footer.github}
            href="https://github.com/FurkanSahinnn/polyglot-web-translator-extension"
          >
            <GitHubIcon className="h-4 w-4" />
          </FooterLink>
        </span>
      </div>
    </footer>
  );
}

function FooterLink({
  href,
  label,
  children
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
      className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
    >
      {children}
    </a>
  );
}
