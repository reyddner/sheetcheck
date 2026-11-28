import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, CircleHelp, Crosshair, Loader2, RotateCcw, Wrench, XCircle } from 'lucide-react';
import { CheckItem, SheetEntry } from '../types/review';
import { computeSheetStats } from '../utils/reportFormatter';
import { ScoreRing } from './SummaryBar';

interface ChecklistPanelProps {
  sheet: SheetEntry;
  activeKey: string | null;
  onHover: (key: string | null) => void;
  onLocate: (check: CheckItem) => void;
  onRetry: (id: string) => void;
}

export const failKey = (sheetId: string, checkId: string) => `${sheetId}:${checkId}`;

/** Right-hand panel: verdict for one sheet + its nine checks, failures first and numbered like the markers. */
export function ChecklistPanel({ sheet, activeKey, onHover, onLocate, onRetry }: ChecklistPanelProps) {
  const [showPass, setShowPass] = useState(false);

  if (sheet.status === 'queued' || sheet.status === 'analyzing') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-sm text-[#6B6E74]">
        <Loader2 className="h-6 w-6 animate-spin text-[#A8792E]" />
        <div className="font-semibold text-[#1E2023]">{sheet.status === 'queued' ? 'Waiting in queue' : 'Reviewing sheet'}</div>
        <p className="max-w-[260px]">
          Reading the title block at full resolution and checking nine pre-delivery rules. Usually 20–60 s per sheet.
        </p>
      </div>
    );
  }

  if (sheet.status === 'error' || !sheet.review) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-sm">
        <AlertTriangle className="h-6 w-6 text-[#C2412D]" />
        <div className="font-semibold">This sheet could not be reviewed</div>
        <p className="max-w-[280px] text-[#6B6E74]">{sheet.errorMessage}</p>
        <button
          onClick={() => onRetry(sheet.id)}
          className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#1E2023] px-3 py-2 text-sm font-semibold text-white"
        >
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
      </div>
    );
  }

  const checks = sheet.review.checks;
  const stats = computeSheetStats(checks);
  const fails = checks.filter((c) => c.status === 'FAIL');
  const unsure = checks.filter((c) => c.status === "CAN'T TELL");
  const passes = checks.filter((c) => c.status === 'PASS');

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-4 border-b border-[#E7E0D2] p-4">
        <ScoreRing value={stats.scorePercent} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#1E2023] px-1.5 py-0.5 font-mono text-[11px] text-white">
              {sheet.review.detectedSheetNumber ?? 'No sheet #'}
            </span>
            {sheet.review.elapsedMs != null && (
              <span className="font-mono text-[10.5px] text-[#9A9DA3]">{(sheet.review.elapsedMs / 1000).toFixed(0)} s</span>
            )}
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-[#1E2023]" title={sheet.review.detectedSheetTitle ?? sheet.sheetLabel}>
            {sheet.review.detectedSheetTitle ?? sheet.sheetLabel}
          </div>
          <div className="mt-0.5 text-xs text-[#6B6E74]">
            {stats.failCount} to fix · {stats.cantTellCount} to check by eye · {stats.passCount} passed
          </div>
        </div>
        <button
          onClick={() => onRetry(sheet.id)}
          title="Run the review again"
          className="rounded-lg p-2 text-[#6B6E74] transition hover:bg-[#EFE8DA] hover:text-[#1E2023]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {fails.length === 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-[#EAF3EC] p-3 text-sm font-medium text-[#21583B]">
            <CheckCircle2 className="h-4 w-4" /> No blocking issues on this sheet.
          </div>
        )}
        {fails.map((c, i) => {
          const key = failKey(sheet.id, c.id);
          const active = key === activeKey;
          return (
            <button
              key={c.id}
              id={`chk-${key}`}
              onMouseEnter={() => onHover(key)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onLocate(c)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                active ? 'border-[#D9442B] bg-[#FDF1EE] shadow-sm' : 'border-[#EBD3CC] bg-white hover:border-[#D9442B]/60'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#D9442B] text-[11px] font-bold text-white">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[#1E2023]">{c.shortTitle}</span>
                    {c.box ? (
                      <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#D9442B]" />
                    ) : (
                      <span className="shrink-0 font-mono text-[10px] text-[#9A9DA3]">not placed</span>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-[#4A4D52]">{c.reason}</p>
                  {c.fix && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-md bg-[#F6F1E6] px-2 py-1.5 text-[12.5px] text-[#5C4416]">
                      <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {c.fix}
                    </p>
                  )}
                  {c.location && <p className="mt-1.5 font-mono text-[10.5px] uppercase tracking-wide text-[#9A9DA3]">{c.location}</p>}
                </div>
              </div>
            </button>
          );
        })}

        {unsure.map((c) => (
          <Row key={c.id} c={c} />
        ))}

        {passes.length > 0 && (
          <div className="pt-1">
            <button
              onClick={() => setShowPass((v) => !v)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold text-[#2F7D55] hover:bg-[#EEF5F0]"
            >
              <CheckCircle2 className="h-4 w-4" /> {passes.length} checks passed
              <ChevronDown className={`ml-auto h-4 w-4 transition ${showPass ? 'rotate-180' : ''}`} />
            </button>
            {showPass && (
              <div className="mt-1 space-y-1.5">
                {passes.map((c) => (
                  <Row key={c.id} c={c} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ c }: { c: CheckItem }) {
  const pass = c.status === 'PASS';
  const fail = c.status === 'FAIL';
  const Icon = pass ? CheckCircle2 : fail ? XCircle : CircleHelp;
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border p-2.5 ${pass ? 'border-[#DDEBE1] bg-[#F7FBF8]' : 'border-[#EFDDB6] bg-[#FDF8EC]'}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${pass ? 'text-[#2F7D55]' : 'text-[#B7791F]'}`} />
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-[#1E2023]">
          {c.shortTitle}
          {!pass && <span className="ml-2 font-mono text-[10px] font-medium text-[#B7791F]">CHECK BY EYE</span>}
        </div>
        <p className="mt-0.5 text-[12.5px] leading-snug text-[#6B6E74]">{c.reason}</p>
      </div>
    </div>
  );
}
