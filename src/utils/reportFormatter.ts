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
  context: ReviewContext
): string {
  const reviewedSheets = sheets.filter((s) => s.status === 'done' && s.review);
  const errorSheets = sheets.filter((s) => s.status === 'error');

  const lines: string[] = [];
  lines.push('SHEETCHECK PRE-DELIVERY PUNCH LIST');

  const metaParts: string[] = [];
  if (context.projectName.trim()) {
    metaParts.push(`Project: ${context.projectName.trim()}`);
  }
  if (context.discipline) {
    metaParts.push(`Discipline: ${context.discipline}`);
  }
  if (context.sheetSize) {
    metaParts.push(`Sheet Size: ${context.sheetSize}`);
  }
  metaParts.push(`Date: ${new Date().toISOString().slice(0, 10)}`);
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
      lines.push(`- ${check.shortTitle}${loc}: ${check.reason}`);
      if (check.fix) lines.push(`    Fix: ${check.fix}`);
    }
  }

  if (totalFailures === 0) {
    lines.push('');
    if (reviewedSheets.length > 0) {
      lines.push(
        `No FAIL items found across ${reviewedSheets.length} reviewed ${
          reviewedSheets.length === 1 ? 'sheet' : 'sheets'
        }.`
      );
    } else {
      lines.push('No reviewed sheets with FAIL items.');
    }
  }

  if (errorSheets.length > 0) {
    lines.push('');
    lines.push(
      `Note: ${errorSheets.length} ${
        errorSheets.length === 1 ? 'sheet' : 'sheets'
      } could not be analyzed and may need re-check:`
    );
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
export function computeReadiness(sheets: SheetEntry[]): Readiness {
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
  if (running) return { ...base, state: 'running', headline: `Reviewing ${done + 1} of ${sheets.length}…` };
  if (fails > 0)
    return { ...base, state: 'blocked', headline: `Not ready to issue · ${fails} item${fails > 1 ? 's' : ''} to fix` };
  if (queued) return { ...base, state: 'pending', headline: 'Sheets ready for review' };
  if (done === 0) return { ...base, state: 'pending', headline: 'Nothing reviewed yet' };
  if (unsure > 0) return { ...base, state: 'manual', headline: `No blockers · ${unsure} to check by eye` };
  return { ...base, state: 'ready', headline: 'Ready to issue' };
}
