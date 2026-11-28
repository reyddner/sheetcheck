import { useCallback, useMemo, useRef, useState } from 'react';
import { Header, Logo } from './components/Header';
import { AccuracySection, HowItWorks, benchHeadline } from './components/HowToUseNote';
import { Marker, SheetViewer, SheetViewerHandle } from './components/ImageInspectModal';
import { ChecklistPanel, failKey } from './components/SheetCard';
import { ReadinessBar, SheetRail } from './components/SummaryBar';
import { UploadPanel } from './components/UploadPanel';
import { CheckItem, ReviewContext, SheetEntry, SheetReviewResult } from './types/review';
import { makeTitleBlockCrop, processImageFile, renderPdfToSheetImages } from './utils/pdfRenderer';
import { computeReadiness, computeSheetStats, formatPunchListReport } from './utils/reportFormatter';

const SAMPLE_URL = '/src/assets/sample-sheet.jpg';
const CONCURRENCY = 2;

function createSheetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function markersFor(sheet: SheetEntry): Marker[] {
  const fails = sheet.review?.checks.filter((c) => c.status === 'FAIL') ?? [];
  return fails.flatMap((c, i) => (c.box ? [{ n: i + 1, key: failKey(sheet.id, c.id), box: c.box, label: c.shortTitle }] : []));
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewerRef = useRef<SheetViewerHandle | null>(null);

  const [context, setContext] = useState<ReviewContext>({ projectName: '', discipline: '', sheetSize: '' });
  const [sheets, setSheets] = useState<SheetEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [preparingMessage, setPreparingMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isRunningBatch, setIsRunningBatch] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);

  const patch = (id: string, p: Partial<SheetEntry>) =>
    setSheets((prev) => prev.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const analyzeSingleSheet = useCallback(async (sheet: SheetEntry, ctx: ReviewContext) => {
    patch(sheet.id, { status: 'analyzing', errorMessage: null, contextSnapshot: { ...ctx } });
    try {
      const response = await fetch('/api/review-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: sheet.imageDataUrl,
          mimeType: sheet.mimeType,
          titleCropBase64: sheet.titleCropDataUrl,
          sheetLabel: sheet.sheetLabel,
          projectName: ctx.projectName,
          discipline: ctx.discipline,
          sheetSize: ctx.sheetSize,
        }),
      });
      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        throw new Error(`Server returned an unreadable response (HTTP ${response.status}).`);
      }
      if (!response.ok) {
        const msg =
          payload && typeof payload === 'object' && typeof (payload as { error?: unknown }).error === 'string'
            ? (payload as { error: string }).error
            : `Review request failed (HTTP ${response.status}).`;
        throw new Error(msg);
      }
      const review = payload as SheetReviewResult;
      if (!review || !Array.isArray(review.checks)) throw new Error('Review response did not contain a valid checklist.');
      patch(sheet.id, { status: 'done', errorMessage: null, review });
    } catch (err) {
      patch(sheet.id, {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Unable to complete review for this sheet.',
      });
    }
  }, []);

  const runQueue = useCallback(
    async (queue: SheetEntry[], ctx: ReviewContext) => {
      if (queue.length === 0) return;
      setIsRunningBatch(true);
      let index = 0;
      const worker = async () => {
        while (index < queue.length) {
          const current = queue[index++];
          await analyzeSingleSheet(current, ctx);
        }
      };
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
      setIsRunningBatch(false);
    },
    [analyzeSingleSheet]
  );

  /** Prepare files into sheets, then start reviewing right away. */
  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[], ctxOverride?: ReviewContext, isSample = false) => {
      const ctx = ctxOverride ?? context;
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setUploadError(null);
      const added: SheetEntry[] = [];
      const errors: string[] = [];

      for (const file of files) {
        const lower = file.name.toLowerCase();
        const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
        const isImage = /image\/(png|jpeg)/.test(file.type) || /\.(png|jpe?g)$/.test(lower);
        if (!isPdf && !isImage) {
          errors.push(`Unsupported file type: ${file.name} (use PNG, JPG, or PDF).`);
          continue;
        }
        try {
          const pages = isPdf
            ? await renderPdfToSheetImages(file, (n, t) => setPreparingMessage(`Rendering ${file.name}, page ${n} of ${t}…`))
            : [await processImageFile(file)];
          for (const page of pages) {
            setPreparingMessage(`Preparing ${page.sheetLabel}…`);
            added.push({
              id: createSheetId(),
              fileName: file.name,
              sheetLabel: page.sheetLabel,
              pageNumber: page.pageNumber,
              totalPages: page.totalPages,
              imageDataUrl: page.imageDataUrl,
              titleCropDataUrl: await makeTitleBlockCrop(page.imageDataUrl, page.width, page.height),
              mimeType: page.mimeType,
              width: page.width,
              height: page.height,
              contextSnapshot: { ...ctx },
              status: 'queued',
              errorMessage: null,
              review: null,
              isSample,
            });
          }
        } catch (err) {
          errors.push(`${file.name}: ${err instanceof Error ? err.message : 'could not be processed.'}`);
        }
      }

      setPreparingMessage(null);
      if (errors.length > 0) setUploadError(errors.join(' '));
      if (added.length > 0) {
        setSheets((prev) => [...prev, ...added]);
        setSelectedId((cur) => cur ?? added[0].id);
        setTimeout(() => document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
        await runQueue(added, ctx);
      }
    },
    [context, runQueue]
  );

  const handleLoadSample = useCallback(async () => {
    setSampleBusy(true);
    try {
      const res = await fetch(SAMPLE_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const file = new File([blob], 'Sample — ARQ-01 floor plan (A3, planted errors).jpg', { type: 'image/jpeg' });
      const ctx: ReviewContext = { projectName: 'Sample: steel warehouse 20 × 40 m', discipline: 'Architecture', sheetSize: 'A3' };
      setContext(ctx);
      await handleFilesSelected([file], ctx, true);
    } catch (err) {
      setUploadError(`Could not load the sample sheet (${err instanceof Error ? err.message : 'network error'}).`);
    } finally {
      setSampleBusy(false);
    }
  }, [handleFilesSelected]);

  const handleRunReview = useCallback(() => {
    if (isRunningBatch) return;
    runQueue(
      sheets.filter((s) => s.status === 'queued'),
      { ...context }
    );
  }, [sheets, isRunningBatch, context, runQueue]);

  const handleRetrySheet = useCallback(
    (id: string) => {
      const target = sheets.find((s) => s.id === id);
      if (target) analyzeSingleSheet(target, { ...context });
    },
    [sheets, context, analyzeSingleSheet]
  );

  const handleRemoveSheet = useCallback((id: string) => {
    setSheets((prev) => {
      const next = prev.filter((s) => s.id !== id);
      setSelectedId((cur) => (cur === id ? next[0]?.id ?? null : cur));
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setSheets([]);
    setSelectedId(null);
    setUploadError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const hasReviewedSheets = useMemo(() => sheets.some((s) => s.status === 'done' && s.review), [sheets]);

  const handleCopyReport = useCallback(async () => {
    const text = formatPunchListReport(sheets, context);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedReport(true);
    window.setTimeout(() => setCopiedReport(false), 2500);
  }, [sheets, context]);

  const selected = sheets.find((s) => s.id === selectedId) ?? sheets[0] ?? null;
  const markers = selected ? markersFor(selected) : [];

  const locate = (c: CheckItem) => {
    if (!selected) return;
    setActiveKey(failKey(selected.id, c.id));
    if (c.box) viewerRef.current?.zoomTo(c.box);
  };

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[#F4F0E8] text-[#1E2023]">
      <Header
        hasReviewedSheets={hasReviewedSheets}
        hasSheets={sheets.length > 0}
        copiedReport={copiedReport}
        onCopyReport={handleCopyReport}
        onPrintReport={() => window.print()}
        onTriggerUpload={() => fileInputRef.current?.click()}
        onLoadSample={handleLoadSample}
        sampleBusy={sampleBusy}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-14 px-4 py-6 sm:px-6 lg:px-8">
        <UploadPanel
          fileInputRef={fileInputRef}
          context={context}
          onChangeContext={setContext}
          onFilesSelected={(f) => handleFilesSelected(f)}
          preparingMessage={preparingMessage}
          uploadError={uploadError}
          onDismissUploadError={() => setUploadError(null)}
          hasSheets={sheets.length > 0}
          onLoadSample={handleLoadSample}
          sampleBusy={sampleBusy}
          benchHeadline={benchHeadline()}
        />

        {selected && (
          <section id="workspace" className="no-print scroll-mt-20 space-y-4">
            <ReadinessBar sheets={sheets} isRunningBatch={isRunningBatch} onRunReview={handleRunReview} onClearAll={handleClearAll} />
            <div className="grid gap-4 lg:h-[calc(100vh-220px)] lg:min-h-[620px] lg:grid-cols-[260px_1fr_380px]">
              <SheetRail sheets={sheets} selectedId={selected.id} onSelect={setSelectedId} onRemove={handleRemoveSheet} />
              <div className="h-[62vh] lg:h-full">
                <SheetViewer
                  ref={viewerRef}
                  sheet={selected}
                  markers={markers}
                  activeKey={activeKey}
                  onHoverMarker={setActiveKey}
                  onClickMarker={(key) => {
                    setActiveKey(key);
                    const c = selected.review?.checks.find((x) => failKey(selected.id, x.id) === key);
                    if (c?.box) viewerRef.current?.zoomTo(c.box);
                    document.getElementById(`chk-${key}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                  }}
                />
              </div>
              <div className="overflow-hidden rounded-xl border border-[#E2DACB] bg-[#FBF9F4] lg:h-full">
                <ChecklistPanel sheet={selected} activeKey={activeKey} onHover={setActiveKey} onLocate={locate} onRetry={handleRetrySheet} />
              </div>
            </div>
          </section>
        )}

        <HowItWorks />
        <AccuracySection />
      </main>

      <footer className="no-print border-t border-[#E2DACB] py-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 text-xs text-[#767980] sm:px-6 lg:px-8">
          <Logo className="h-5 w-5" />
          <span>SheetCheck · AI pre-delivery review for construction drawings · NBR 6492</span>
          <span className="ml-auto">Built with Gemini in Google AI Studio. A second reviewer, not a signature.</span>
        </div>
      </footer>

      <PrintReport sheets={sheets} context={context} />
    </div>
  );
}

/** Print-only report: verdict, then each sheet with its pinned issues and fixes. Saved via the browser's "Save as PDF". */
function PrintReport({ sheets, context }: { sheets: SheetEntry[]; context: ReviewContext }) {
  const reviewed = sheets.filter((s) => s.status === 'done' && s.review);
  if (reviewed.length === 0) return null;
  const r = computeReadiness(sheets);
  return (
    <div className="print-only text-[#1E2023]">
      <div className="flex items-center gap-3 border-b-2 border-[#1E2023] pb-3">
        <Logo className="h-9 w-9" />
        <div>
          <div className="font-display text-xl font-bold">SheetCheck review report</div>
          <div className="text-xs text-[#4A4D52]">
            {context.projectName || 'Untitled project'} · {new Date().toISOString().slice(0, 10)} · {reviewed.length} sheet(s)
          </div>
        </div>
        <div className="ml-auto text-right font-display text-lg font-bold">{r.headline}</div>
      </div>
      {reviewed.map((s) => {
        const fails = s.review!.checks.filter((c) => c.status === 'FAIL');
        const st = computeSheetStats(s.review!.checks);
        return (
          <div key={s.id} className="print-sheet mt-5">
            <div className="text-sm font-bold">
              {s.review!.detectedSheetNumber ?? ''} {s.review!.detectedSheetTitle ?? s.sheetLabel}
              <span className="ml-2 font-normal text-[#4A4D52]">
                {st.failCount} to fix · {st.cantTellCount} to check by eye · score {st.scorePercent ?? '–'}%
              </span>
            </div>
            <div className="relative mt-2 w-full" style={{ aspectRatio: `${s.width} / ${s.height}` }}>
              <img src={s.imageDataUrl} alt="" className="absolute inset-0 h-full w-full border border-[#999]" />
              {fails.map(
                (c, i) =>
                  c.box && (
                    <div
                      key={c.id}
                      className="absolute border-2 border-[#D9442B]"
                      style={{
                        top: `${c.box[0] / 10}%`,
                        left: `${c.box[1] / 10}%`,
                        height: `${(c.box[2] - c.box[0]) / 10}%`,
                        width: `${(c.box[3] - c.box[1]) / 10}%`,
                      }}
                    >
                      <span className="absolute -left-2 -top-2 grid h-4 w-4 place-items-center rounded-full bg-[#D9442B] text-[9px] font-bold text-white">
                        {i + 1}
                      </span>
                    </div>
                  )
              )}
            </div>
            <ol className="mt-2 space-y-1 text-[11px]">
              {fails.map((c, i) => (
                <li key={c.id}>
                  <b>
                    {i + 1}. {c.shortTitle}:
                  </b>{' '}
                  {c.reason} {c.fix && <i>Fix: {c.fix}</i>}
                </li>
              ))}
              {s.review!.checks
                .filter((c) => c.status === "CAN'T TELL")
                .map((c) => (
                  <li key={c.id} className="text-[#6B6E74]">
                    Check by eye: {c.shortTitle}: {c.reason}
                  </li>
                ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
