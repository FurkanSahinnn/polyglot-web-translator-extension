import type { ReactNode } from 'react';
import { ExternalLinkIcon } from '@/shared/icons';

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
    >
      {children}
      <ExternalLinkIcon className="ml-1 inline h-3 w-3 align-baseline" />
    </a>
  );
}
