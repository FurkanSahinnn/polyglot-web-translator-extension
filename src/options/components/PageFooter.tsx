import { useState, type ReactNode } from 'react';
import { CoffeeIcon, GitHubIcon, ShieldIcon } from '@/shared/icons';
import { useTexts } from '../i18n';
import { COFFEE_URL, REPO_URL } from '../links';
import { PrivacyModal } from './PrivacyModal';

const LINK =
  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] text-slate-600 transition-colors ' +
  'hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

export function PageFooter() {
  const { t } = useTexts();
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-5">
        <p className="flex items-center gap-2 text-[13px] text-slate-600 dark:text-slate-400">
          <ShieldIcon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          {t.footer.localSecure}
        </p>
        <div className="-ml-2.5 flex flex-wrap items-center">
          <button type="button" onClick={() => setPrivacyOpen(true)} className={LINK}>
            {t.footer.privacyTerms}
          </button>
          <FooterLink href={REPO_URL}>
            <GitHubIcon className="h-4 w-4" />
            {t.footer.github}
          </FooterLink>
          <FooterLink href={COFFEE_URL}>
            <CoffeeIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            {t.footer.coffee}
          </FooterLink>
        </div>
      </div>
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
      {children}
    </a>
  );
}
