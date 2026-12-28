import { ShieldIcon } from '@/shared/icons';
import { Button, Modal } from '@/shared/ui';
import { useTexts } from '../i18n';

export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTexts();
  const { footer } = t;
  const sections = [
    [footer.collectTitle, footer.collectText],
    [footer.sentTitle, footer.sentText],
    [footer.storedTitle, footer.storedText],
    [footer.keysTitle, footer.keysText],
    [footer.costTitle, footer.costText],
    [footer.licenseTitle, footer.licenseText]
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={footer.privacyTitle}
      icon={<ShieldIcon className="h-5 w-5" />}
      size="lg"
      footer={<Button onClick={onClose}>{t.common.close}</Button>}
    >
      <dl className="space-y-4 text-sm leading-relaxed">
        {sections.map(([title, text]) => (
          <div key={title}>
            <dt className="font-semibold text-slate-900 dark:text-slate-100">{title}</dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-300">{text}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
