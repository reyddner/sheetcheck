import { AlertTriangle, CheckCircle2, Loader2, Play, ShieldCheck, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { SheetEntry } from '../types/review';
import { computeReadiness, computeSheetStats } from '../utils/reportFormatter';

export function ScoreRing({ value, size = 44 }: { value: number | null; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const v = value ?? 0;
  const color = value == null ? '#B9BCC2' : v >= 90 ? '#2F7D55' : v >= 70 ? '#B7791F' : '#D9442B';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#E7E0D2" strokeWidth="4" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          style={{ transition: 'stroke-dashoffset 700ms ease' }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-[11px] font-semibold text-[#1E2023]" style={{ fontSize: size * 0.24 }}>
        {value == null ? '–' : value}
      </span>
    </div>
  );
}

interface ReadinessBarProps {
  sheets: SheetEntry[];
  isRunningBatch: boolean;
  onRunReview: () => void;
  onClearAll: () => void;
}

/** The one answer a lead engineer wants: can this set go out today? */
export function ReadinessBar({ sheets, isRunningBatch, onRunReview, onClearAll }: ReadinessBarProps) {
  const { t } = useI18n();
  const r = computeReadiness(sheets, t);
  const tone = {
    blocked: { bg: 'bg-[#2A1A17]', ring: 'ring-[#D9442B]/40', dot: 'bg-[#FF5A3C]', Icon: AlertTriangle },
    manual: { bg: 'bg-[#2A2417]', ring: 'ring-[#B7791F]/40', dot: 'bg-[#E6A23C]', Icon: AlertTriangle },
    ready: { bg: 'bg-[#16261D]', ring: 'ring-[#2F7D55]/40', dot: 'bg-[#4CC38A]', Icon: ShieldCheck },
    running: { bg: 'bg-[#1E2023]', ring: 'ring-white/10', dot: 'bg-[#E6C27A]', Icon: Loader2 },
    pending: { bg: 'bg-[#1E2023]', ring: 'ring-white/10', dot: 'bg-[#9A9DA3]', Icon: Play },
  }[r.state];
  const queued = sheets.filter((s) => s.status === 'queued').length;

  return (
    <div className={`no-print flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl ${tone.bg} px-5 py-4 text-white ring-1 ${tone.ring}`}>
      <div className="flex items-center gap-3">
        <tone.Icon className={`h-6 w-6 ${r.state === 'running' ? 'animate-spin' : ''}`} />
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60">
            <span className={`h-2 w-2 rounded-full ${tone.dot}`} /> {t.issueStatus}
          </div>
          <div className="font-display text-xl font-bold tracking-tight">{r.headline}</div>
        </div>
      </div>
      <Stat label={t.sheets} value={`${r.done}/${sheets.length}`} />
      <Stat label={t.toFix} value={r.fails} hot={r.fails > 0} />
      <Stat label={t.checkByEye} value={r.unsure} />
      <Stat label={t.passScore} value={r.score == null ? '–' : `${r.score}%`} />
      <div className="ml-auto flex items-center gap-2">
        {queued > 0 && !isRunningBatch && (
          <button
            onClick={onRunReview}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#A8792E] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#946A27]"
          >
            <Play className="h-4 w-4" /> {t.reviewN(queued)}
          </button>
        )}
        <button
          onClick={onClearAll}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" /> {t.newReview}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, hot }: { label: string; value: string | number; hot?: boolean }) {
  return (
    <div>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-white/50">{label}</div>
      <div className={`font-mono text-xl font-semibold tabular-nums ${hot ? 'text-[#FF7A5E]' : ''}`}>{value}</div>
    </div>
  );
}

interface SheetRailProps {
  sheets: SheetEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export function SheetRail({ sheets, selectedId, onSelect, onRemove }: SheetRailProps) {
  const { t } = useI18n();
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:pb-0">
      {sheets.map((s) => {
        const stats = s.review ? computeSheetStats(s.review.checks) : null;
        const sel = s.id === selectedId;
        return (
          <div
            key={s.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(s.id)}
            onKeyDown={(e) => e.key === 'Enter' && onSelect(s.id)}
            className={`group relative flex w-60 shrink-0 cursor-pointer items-center gap-3 rounded-xl border p-2 transition lg:w-auto ${
              sel ? 'border-[#7A5820] bg-white shadow-sm' : 'border-[#E2DACB] bg-white/50 hover:bg-white'
            }`}
          >
            <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md bg-white ring-1 ring-[#E2DACB]">
              <img src={s.imageDataUrl} alt="" className="h-full w-full object-cover object-center" />
              {s.status === 'analyzing' && <div className="sc-scan absolute inset-x-0 h-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-semibold text-[#1E2023]">
                {s.review?.detectedSheetNumber ?? s.sheetLabel}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6B6E74]">
                {s.status === 'queued' && t.queued}
                {s.status === 'analyzing' && (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" /> {t.reviewing}
                  </>
                )}
                {s.status === 'error' && <span className="text-[#C2412D]">{t.errorRetry}</span>}
                {stats &&
                  (stats.failCount > 0 ? (
                    <span className="font-semibold text-[#D9442B]">{t.nToFix(stats.failCount)}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#2F7D55]">
                      <CheckCircle2 className="h-3 w-3" /> {t.clean}
                    </span>
                  ))}
                {stats && stats.cantTellCount > 0 && <span>· {t.nByEye(stats.cantTellCount)}</span>}
              </div>
            </div>
            {stats && <ScoreRing value={stats.scorePercent} size={34} />}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(s.id);
              }}
              aria-label={t.removeSheet}
              className="absolute -right-1.5 -top-1.5 hidden rounded-full bg-white p-1 text-[#9A9DA3] shadow ring-1 ring-[#E2DACB] hover:text-[#C2412D] group-hover:block"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
