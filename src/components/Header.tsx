import { Check, Copy, FileDown, Plus, Sparkles } from 'lucide-react';
import { Lang, useI18n } from '../i18n';

interface HeaderProps {
  hasReviewedSheets: boolean;
  hasSheets: boolean;
  copiedReport: boolean;
  onCopyReport: () => void;
  onPrintReport: () => void;
  onTriggerUpload: () => void;
  onLoadSample: () => void;
  sampleBusy: boolean;
}

export function Logo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="3" y="5" width="34" height="30" rx="3" fill="#1E2023" />
      <rect x="6" y="8" width="28" height="24" rx="1.5" fill="none" stroke="#E9DFC9" strokeWidth="1.2" />
      <rect x="21" y="24" width="13" height="8" fill="#A8792E" />
      <path d="M9 13h9M9 17h6M9 21h8" stroke="#E9DFC9" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M24 28.2l2.2 2.1 4.6-4.6" stroke="#1E2023" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Header({
  hasReviewedSheets,
  hasSheets,
  copiedReport,
  onCopyReport,
  onPrintReport,
  onTriggerUpload,
  onLoadSample,
  sampleBusy,
}: HeaderProps) {
  const { t, lang, setLang } = useI18n();
  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#E2DACB] bg-[#F4F0E8]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <a href="#top" className="flex items-center gap-2.5">
          <Logo />
          <div className="leading-tight">
            <div className="font-display text-[17px] font-bold tracking-tight">SheetCheck</div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8A7A5C]">
              {t.tagline}
            </div>
          </div>
        </a>

        <nav className="ml-6 hidden items-center gap-6 text-sm text-[#4A4D52] md:flex">
          <a href="#review" className="hover:text-[#1E2023]">{t.navReview}</a>
          <a href="#accuracy" className="hover:text-[#1E2023]">{t.navAccuracy}</a>
          <a href="#how" className="hover:text-[#1E2023]">{t.navHow}</a>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LangSwitch lang={lang} onChange={setLang} />
          {!hasSheets && (
            <button
              onClick={onLoadSample}
              disabled={sampleBusy}
              className="hidden items-center gap-1.5 rounded-lg border border-[#CDBF9F] px-3 py-2 text-sm font-medium text-[#5C4416] transition hover:bg-[#EFE6D2] disabled:opacity-60 sm:inline-flex"
            >
              <Sparkles className="h-4 w-4" />
              {sampleBusy ? t.loading : t.trySample}
            </button>
          )}
          {hasSheets && (
            <button
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CDBF9F] px-3 py-2 text-sm font-medium text-[#5C4416] transition hover:bg-[#EFE6D2]"
            >
              <Plus className="h-4 w-4" /> {t.addSheets}
            </button>
          )}
          {hasReviewedSheets && (
            <>
              <button
                onClick={onPrintReport}
                className="hidden items-center gap-1.5 rounded-lg border border-[#CDBF9F] px-3 py-2 text-sm font-medium text-[#5C4416] transition hover:bg-[#EFE6D2] sm:inline-flex"
              >
                <FileDown className="h-4 w-4" /> {t.pdfReport}
              </button>
              <button
                onClick={onCopyReport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A5820] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#654819]"
              >
                {copiedReport ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedReport ? t.copied : t.copyPunch}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function LangSwitch({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  const opts: [Lang, string][] = [
    ['en', 'EN'],
    ['pt-BR', 'PT-BR'],
  ];
  return (
    <div role="group" aria-label="Language / Idioma" className="flex rounded-lg border border-[#CDBF9F] p-0.5 font-mono text-[11px] font-semibold">
      {opts.map(([l, label]) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          aria-pressed={lang === l}
          className={`rounded-md px-2 py-1 transition ${lang === l ? 'bg-[#1E2023] text-white' : 'text-[#5C4416] hover:bg-[#EFE6D2]'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
