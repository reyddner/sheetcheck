import { Crosshair, FileStack, FlaskConical, ScanSearch } from 'lucide-react';
import { Dict, useI18n } from '../i18n';
import { CheckId } from '../types/review';

/**
 * Results of the SheetCheck Bench: real A3 sheets from a deterministic drawing engine, each re-rendered with
 * exactly one planted defect, so the correct answer is known before the AI looks at it.
 * Filled from bench/resultado.json after each benchmark run. null = not run yet (nothing is shown).
 */
export interface BenchRow {
  check: CheckId;
  planted: number;
  caught: number;
  cleanFalseAlarms: number;
  cleanSheets: number;
}
export interface BenchData {
  runDate: string;
  sheets: number;
  cases: number;
  caught: number;
  located: number;
  rows: BenchRow[];
  note: string;
}
export const BENCH: BenchData | null = null;

export function benchHeadline(t: Dict): string | null {
  if (!BENCH) return null;
  return t.benchHeadline(BENCH.caught, BENCH.cases);
}

export function AccuracySection() {
  const { t } = useI18n();
  return (
    <section id="accuracy" className="no-print scroll-mt-20">
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#7A5820]">
            <FlaskConical className="h-3.5 w-3.5" /> {t.accKicker}
          </div>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">{t.accTitle}</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#4A4D52]">
            {t.accP1}
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-[#6B6E74]">
            {t.accP2[0]}
            <b>{t.statusUnsure}</b>
            {t.accP2[1]}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2DACB] bg-white/70 p-5">
          {BENCH ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Big label={t.bigCaught} value={`${BENCH.caught}/${BENCH.cases}`} />
                <Big label={t.bigPinned} value={`${BENCH.located}/${BENCH.caught}`} />
                <Big label={t.bigSheets} value={`${BENCH.sheets}`} />
              </div>
              <table className="mt-5 w-full text-left text-[13px]">
                <thead className="font-mono text-[10.5px] uppercase tracking-wider text-[#9A9DA3]">
                  <tr>
                    <th className="py-1.5 font-medium">{t.thCheck}</th>
                    <th className="py-1.5 text-right font-medium">{t.thCaught}</th>
                    <th className="py-1.5 text-right font-medium">{t.thFalse}</th>
                  </tr>
                </thead>
                <tbody>
                  {BENCH.rows.map((r) => (
                    <tr key={r.check} className="border-t border-[#EFE9DD]">
                      <td className="py-2">{t.checks[r.check]}</td>
                      <td className="py-2 text-right font-mono">
                        <Bar part={r.caught} whole={r.planted} />
                      </td>
                      <td className="py-2 text-right font-mono text-[#6B6E74]">
                        {r.cleanFalseAlarms}/{r.cleanSheets}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[11.5px] text-[#9A9DA3]">
                {t.runOn(BENCH.runDate)} {BENCH.note}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#6B6E74]">{t.benchEmpty}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#F6F1E6] p-3">
      <div className="font-mono text-2xl font-semibold tabular-nums text-[#1E2023]">{value}</div>
      <div className="mt-1 text-[11.5px] leading-tight text-[#6B6E74]">{label}</div>
    </div>
  );
}

function Bar({ part, whole }: { part: number; whole: number }) {
  const pct = whole ? part / whole : 0;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-[#EFE9DD] sm:block">
        <span
          className="block h-full rounded-full"
          style={{ width: `${pct * 100}%`, background: pct >= 0.75 ? '#2F7D55' : pct >= 0.5 ? '#B7791F' : '#D9442B' }}
        />
      </span>
      {part}/{whole}
    </span>
  );
}

export function HowItWorks() {
  const { t } = useI18n();
  const icons = [FileStack, ScanSearch, Crosshair];
  const steps = t.steps.map((s, i) => ({ ...s, Icon: icons[i] }));
  return (
    <section id="how" className="no-print scroll-mt-20">
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map(({ Icon, t, d }, i) => (
          <div key={t} className="rounded-2xl border border-[#E2DACB] bg-white/60 p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#1E2023] text-[#E6C27A]">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="font-mono text-[11px] text-[#9A9DA3]">0{i + 1}</span>
            </div>
            <div className="mt-3 font-display text-[16px] font-bold">{t}</div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5A5D63]">{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
