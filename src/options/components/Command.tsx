import { CommandLine } from '@/shared/ui';
import { useTexts } from '../i18n';

export function Command({ command, className }: { command: string; className?: string }) {
  const { t } = useTexts();
  return (
    <CommandLine
      command={command}
      labelCopy={t.common.copy}
      labelCopied={t.common.copied}
      className={className}
    />
  );
}
