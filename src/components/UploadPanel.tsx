import { RefObject, useState } from 'react';
import { AlertTriangle, FileUp, Loader2, MapPin, ScanLine, Sparkles, X } from 'lucide-react';
import { Discipline, ReviewContext, SheetSize } from '../types/review';

const DISCIPLINES: Discipline[] = ['Architecture', 'Structural', 'Electrical', 'Plumbing', 'HVAC', 'Other'];
const SHEET_SIZES: SheetSize[] = ['A0', 'A1', 'A2', 'A3', 'A4'];

interface UploadPanelProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  context: ReviewContext;
  onChangeContext: (ctx: ReviewContext) => void;
  onFilesSelected: (files: FileList | File[]) => void;
  preparingMessage: string | null;
  uploadError: string | null;
  onDismissUploadError: () => void;
  hasSheets: boolean;
  onLoadSample: () => void;
  sampleBusy: boolean;
  benchHeadline: string | null;
}

/** Shared hidden input + context fields; the big landing only shows before the first upload. */
export function UploadPanel(props: UploadPanelProps) {
  const {
    fileInputRef,
    context,
    onChangeContext,
    onFilesSelected,
    preparingMessage,
    uploadError,
    onDismissUploadError,
    hasSheets,
    onLoadSample,
    sampleBusy,
    benchHeadline,
  } = props;
  const [dragging, setDragging] = useState(false);

  const input = (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
      className="hidden"
      onChange={(e) => {
        if (e.target.files) onFilesSelected(e.target.files);
        e.target.value = '';
      }}
    />
  );

  const banners = (
    <>
      {preparingMessage && (
        <div className="no-print mt-4 flex items-center gap-2 rounded-lg border border-[#D9CDB2] bg-white/70 px-4 py-3 text-sm text-[#5C4416]">
          <Loader2 className="h-4 w-4 animate-spin" /> {preparingMessage}
        </div>
      )}
      {uploadError && (
        <div className="no-print mt-4 flex items-start gap-2 rounded-lg border border-[#E7B7AC] bg-[#FBEDEA] px-4 py-3 text-sm text-[#8A2B1A]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{uploadError}</span>
          <button onClick={onDismissUploadError} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );

  if (hasSheets) {
    return (
      <>
        {input}
        {banners}
      </>
    );
  }

  const field =
    'w-full rounded-lg border border-[#D9CDB2] bg-white/80 px-3 py-2.5 text-sm outline-none transition focus:border-[#7A5820] focus:ring-2 focus:ring-[#7A5820]/15';

  return (
    <section id="review" className="no-print">
      {input}
      <div className="grid items-center gap-10 py-6 lg:grid-cols-[1.05fr_1fr] lg:py-10">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D9CDB2] bg-white/60 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#7A5820]">
            <ScanLine className="h-3.5 w-3.5" /> AI pre-delivery QC
          </div>
          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight text-[#1E2023] sm:text-[56px]">
            Catch drawing errors <span className="text-[#7A5820]">before your client does.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-[#4A4D52]">
            Drop your construction sheets. SheetCheck runs the nine checks a senior engineer does before issuing a set
            (title block, collisions, scale and north, dimensions, legibility, legend, revisions, NBR 6492) and pins
            every problem on the sheet, with the fix.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E2023] px-5 py-3 text-[15px] font-semibold text-white shadow-lg shadow-black/10 transition hover:bg-[#33363B]"
            >
              <FileUp className="h-4.5 w-4.5" /> Upload sheets
            </button>
            <button
              onClick={onLoadSample}
              disabled={sampleBusy}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CDBF9F] bg-white/70 px-5 py-3 text-[15px] font-semibold text-[#5C4416] transition hover:bg-white disabled:opacity-60"
            >
              {sampleBusy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Sparkles className="h-4.5 w-4.5" />}
              Try a sample sheet
            </button>
          </div>
          <p className="mt-3 text-xs text-[#767980]">
            No drawing at hand? The sample is a real A3 sheet with planted errors. PDF (multi-page), PNG or JPG.
          </p>

          {benchHeadline && (
            <a
              href="#accuracy"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#EAF3EC] px-3 py-2 text-sm text-[#21583B] ring-1 ring-[#BFDCC9] transition hover:bg-[#DFEEE3]"
            >
              <span className="h-2 w-2 rounded-full bg-[#2F7D55]" /> {benchHeadline}
            </a>
          )}
        </div>

        <SheetMock />
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) onFilesSelected(e.dataTransfer.files);
        }}
        className={`rounded-2xl border bg-white/60 p-5 transition sm:p-6 ${
          dragging ? 'border-[#7A5820] ring-4 ring-[#7A5820]/10' : 'border-[#E2DACB]'
        }`}
      >
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <label className="text-xs font-medium text-[#4A4D52]">
            Project <span className="text-[#9A9DA3]">(optional)</span>
            <input
              className={`${field} mt-1.5`}
              placeholder="e.g. Steel warehouse 20 × 40 m"
              value={context.projectName}
              onChange={(e) => onChangeContext({ ...context, projectName: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium text-[#4A4D52]">
            Discipline <span className="text-[#9A9DA3]">(optional)</span>
            <select
              className={`${field} mt-1.5`}
              value={context.discipline}
              onChange={(e) => onChangeContext({ ...context, discipline: e.target.value as Discipline | '' })}
            >
              <option value="">Detect from sheet</option>
              {DISCIPLINES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-[#4A4D52]">
            Plot size <span className="text-[#9A9DA3]">(sets the text-height rule)</span>
            <select
              className={`${field} mt-1.5`}
              value={context.sheetSize}
              onChange={(e) => onChangeContext({ ...context, sheetSize: e.target.value as SheetSize | '' })}
            >
              <option value="">Unknown</option>
              {SHEET_SIZES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-[42px] items-center justify-center gap-2 rounded-lg border border-dashed border-[#B9A57C] px-5 text-sm font-semibold text-[#5C4416] transition hover:bg-[#F3EBDA]"
          >
            <FileUp className="h-4 w-4" /> Choose files or drop here
          </button>
        </div>
        {banners}
      </div>
    </section>
  );
}

/** Decorative drawing sheet with a scan line and pinned findings. Pure SVG + CSS, no assets. */
function SheetMock() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="absolute -inset-4 rounded-[28px] bg-[radial-gradient(ellipse_at_top_right,#E8D9B8_0%,transparent_60%)]" />
      <div className="relative overflow-hidden rounded-2xl bg-[#1E2023] p-3 shadow-2xl shadow-black/25 ring-1 ring-black/10">
        <div className="relative aspect-[1.414] overflow-hidden rounded-lg bg-[#FBFAF6]">
          <svg viewBox="0 0 420 297" className="absolute inset-0 h-full w-full">
            <defs>
              <pattern id="g" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M10 0H0V10" fill="none" stroke="#EEE9DD" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="420" height="297" fill="url(#g)" />
            <rect x="12" y="10" width="398" height="277" fill="none" stroke="#2A2C30" strokeWidth="1.2" />
            {/* plan */}
            <rect x="40" y="48" width="200" height="120" fill="none" stroke="#2A2C30" strokeWidth="2.2" />
            <path d="M40 108h120M160 48v60M110 108v60" stroke="#2A2C30" strokeWidth="1.2" />
            <path d="M40 186h200M40 182v8M240 182v8" stroke="#7A7D83" strokeWidth="0.7" />
            <text x="132" y="183" fontSize="6" fill="#4A4D52" fontFamily="monospace">20,00</text>
            <text x="40" y="36" fontSize="9" fontWeight="700" fill="#2A2C30" fontFamily="sans-serif">PLANTA BAIXA</text>
            <text x="40" y="42" fontSize="5" fill="#6B6E74" fontFamily="sans-serif">ESCALA 1:100</text>
            <text x="70" y="85" fontSize="6" fill="#4A4D52" fontFamily="sans-serif">GALPÃO</text>
            <text x="74" y="88" fontSize="6" fill="#4A4D52" fontFamily="sans-serif">VER DETALHE</text>
            {/* notes */}
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <rect key={i} x="290" y={40 + i * 9} width={90 - (i % 3) * 18} height="3" fill="#D8D2C5" />
            ))}
            {/* title block */}
            <rect x="290" y="215" width="120" height="72" fill="#F3EEE3" stroke="#2A2C30" strokeWidth="1" />
            <path d="M290 235h120M290 255h120M350 255v32" stroke="#2A2C30" strokeWidth="0.6" />
            <text x="296" y="229" fontSize="8" fontWeight="700" fill="#7A5820" fontFamily="serif">CARIMBO</text>
            <text x="296" y="248" fontSize="5" fill="#4A4D52" fontFamily="sans-serif">ARQ-01 · PLANTA BAIXA</text>
            <text x="356" y="268" fontSize="5" fill="#4A4D52" fontFamily="sans-serif">REV. R02</text>
          </svg>
          {/* scan line */}
          <div className="sc-scan pointer-events-none absolute inset-x-0 h-24" />
          {/* pinned findings */}
          <Pin n={1} style={{ left: '15.5%', top: '26%', width: '17%', height: '6.5%' }} delay="0.2s" />
          <Pin n={2} style={{ left: '82%', top: '86%', width: '15.5%', height: '7%' }} delay="0.8s" />
          <Pin n={3} style={{ left: '61%', top: '9%', width: '11%', height: '10%' }} delay="1.4s" />
        </div>
      </div>
      <div className="relative mt-3 grid grid-cols-3 gap-2 text-[11px]">
        {[
          ['1', 'Text collision', 'Move label clear of wall'],
          ['2', 'Revision R02, no table', 'Add revision table'],
          ['3', 'No north arrow', 'Add north arrow'],
        ].map(([n, t, f]) => (
          <div key={n} className="rounded-lg border border-[#E2DACB] bg-white/80 p-2">
            <div className="flex items-center gap-1.5 font-semibold text-[#1E2023]">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-[#C2412D] text-[9px] text-white">{n}</span>
              {t}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[#6B6E74]">
              <MapPin className="h-3 w-3" /> {f}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Pin({ n, style, delay }: { n: number; style: React.CSSProperties; delay: string }) {
  return (
    <div className="sc-pin absolute rounded-[3px] border-2 border-[#C2412D] bg-[#C2412D]/10" style={{ ...style, animationDelay: delay }}>
      <span className="absolute -left-2.5 -top-2.5 grid h-5 w-5 place-items-center rounded-full bg-[#C2412D] text-[10px] font-bold text-white shadow">
        {n}
      </span>
    </div>
  );
}
