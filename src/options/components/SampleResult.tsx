import { CheckCircleIcon } from '@/shared/icons';
import { useTexts } from '../i18n';

/** Proof that translating works: what came back for the test sentence. */
export function SampleResult({ title, sample }: { title: string; sample?: string }) {
  const { t } = useTexts();
  return (
    <div className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[13px] leading-relaxed text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
      <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {sample && (
          <p className="break-anywhere">
            {t.options.sampleLabel}: <bdi>“{sample}”</bdi>
          </p>
        )}
      </div>
    </div>
  );
}
