import type { Dict } from '../i18n';
import { CheckItem, ReviewContext, SheetEntry } from '../types/review';

export interface SheetScoreStats {
  passCount: number;
  failCount: number;
  cantTellCount: number;
  judgedCount: number;
  scorePercent: number | null;
}

export function computeSheetStats(checks: CheckItem[]): SheetScoreStats {
  let passCount = 0;
  let failCount = 0;
  let cantTellCount = 0;

  for (const check of checks) {
    if (check.status === 'PASS') passCount++;
    else if (check.status === 'FAIL') failCount++;
    else cantTellCount++;
  }

  const judgedCount = passCount + failCount;
  const scorePercent =
    judgedCount > 0 ? Math.round((passCount / judgedCount) * 100) : null;

  return {
    passCount,
    failCount,
    cantTellCount,
    judgedCount,
    scorePercent,
  };
}

export function formatPunchListReport(
  sheets: SheetEntry[],
  context: ReviewContext,
  t: Dict
): string {
  const reviewedSheets = sheets.filter((s) => s.status === 'done' && s.review);
  const errorSheets = sheets.filter((s) => s.status === 'error');

  const lines: string[] = [];
  lines.push(t.punchTitle);

  const metaParts: string[] = [];
  if (context.projectName.trim()) {
    metaParts.push(`${t.plProject}: ${context.projectName.trim()}`);
  }
  if (context.discipline) {
    metaParts.push(`${t.plDiscipline}: ${t.disciplines[context.discipline]}`);
  }
  if (context.sheetSize) {
    metaParts.push(`${t.plSize}: ${context.sheetSize}`);
  }
  metaParts.push(`${t.plDate}: ${new Date().toISOString().slice(0, 10)}`);
  lines.push(metaParts.join(' | '));
  lines.push('----------------------------------------');

  let totalFailures = 0;

  for (const sheet of reviewedSheets) {
    const failedChecks = (sheet.review?.checks ?? []).filter(
      (c) => c.status === 'FAIL'
    );
    if (failedChecks.length === 0) continue;

    totalFailures += failedChecks.length;
    const detectedId = sheet.review?.detectedSheetNumber
      ? ` [${sheet.review.detectedSheetNumber}]`
      : '';
    lines.push('');
    lines.push(`${sheet.sheetLabel}${detectedId} (${failedChecks.length} FAIL)`);

    for (const check of failedChecks) {
      const loc = check.location?.trim() ? ` [${check.location.trim()}]` : '';
      lines.push(`- ${t.checks[check.id]}${loc}: ${check.reason}`);
      if (check.fix) lines.push(`    ${t.fixLabel} ${check.fix}`);
    }
  }

  if (totalFailures === 0) {
    lines.push('');
    if (reviewedSheets.length > 0) {
      lines.push(t.plNoFails(reviewedSheets.length));
    } else {
      lines.push(t.plNoReviewed);
    }
  }

  if (errorSheets.length > 0) {
    lines.push('');
    lines.push(t.plErrors(errorSheets.length));
    for (const errSheet of errorSheets) {
      lines.push(`- ${errSheet.sheetLabel}`);
    }
  }

  return lines.join('\n');
}

export interface Readiness {
  state: 'pending' | 'running' | 'blocked' | 'manual' | 'ready';
  headline: string;
  done: number;
  fails: number;
  unsure: number;
  score: number | null;
}

/** Set-level verdict across all sheets. */
export function computeReadiness(sheets: SheetEntry[], t: Dict): Readiness {
  let fails = 0;
  let unsure = 0;
  let pass = 0;
  let done = 0;
  for (const s of sheets) {
    if (s.status !== 'done' || !s.review) continue;
    done++;
    const st = computeSheetStats(s.review.checks);
    fails += st.failCount;
    unsure += st.cantTellCount;
    pass += st.passCount;
  }
  const score = pass + fails > 0 ? Math.round((pass / (pass + fails)) * 100) : null;
  const running = sheets.some((s) => s.status === 'analyzing');
  const queued = sheets.some((s) => s.status === 'queued');
  const base = { done, fails, unsure, score };
  if (running) return { ...base, state: 'running', headline: t.hReviewing(done + 1, sheets.length) };
  if (fails > 0)
    return { ...base, state: 'blocked', headline: t.hBlocked(fails) };
  if (queued) return { ...base, state: 'pending', headline: t.hQueued };
  if (done === 0) return { ...base, state: 'pending', headline: t.hNothing };
  if (unsure > 0) return { ...base, state: 'manual', headline: t.hManual(unsure) };
  return { ...base, state: 'ready', headline: t.hReady };
}
