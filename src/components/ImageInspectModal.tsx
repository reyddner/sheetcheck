import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useI18n } from '../i18n';
import { Box2D, SheetEntry } from '../types/review';

export interface Marker {
  n: number;
  key: string;
  box: Box2D;
  label: string;
}

export interface SheetViewerHandle {
  zoomTo: (box: Box2D) => void;
  fit: () => void;
}

interface SheetViewerProps {
  sheet: SheetEntry;
  markers: Marker[];
  activeKey: string | null;
  onHoverMarker: (key: string | null) => void;
  onClickMarker: (key: string) => void;
}

interface View {
  s: number;
  x: number;
  y: number;
}

/** Pan/zoom drawing viewer with numbered issue markers. Boxes are Gemini [ymin,xmin,ymax,xmax] in 0–1000. */
export const SheetViewer = forwardRef<SheetViewerHandle, SheetViewerProps>(function SheetViewer(
  { sheet, markers, activeKey, onHoverMarker, onClickMarker },
  ref
) {
  const { t } = useI18n();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<View>({ s: 0.1, x: 0, y: 0 });
  const [animate, setAnimate] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const iw = sheet.width;
  const ih = sheet.height;

  const size = () => {
    const el = wrapRef.current;
    return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 800, h: 560 };
  };
  const fitScale = () => {
    const { w, h } = size();
    return Math.min(w / iw, h / ih) * 0.96;
  };

  const fit = useCallback(() => {
    const { w, h } = size();
    const s = fitScale();
    setAnimate(true);
    setView({ s, x: (w - iw * s) / 2, y: (h - ih * s) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iw, ih]);

  const zoomTo = useCallback(
    (box: Box2D) => {
      const { w, h } = size();
      const bx = (box[1] / 1000) * iw;
      const by = (box[0] / 1000) * ih;
      const bw = Math.max(((box[3] - box[1]) / 1000) * iw, iw * 0.04);
      const bh = Math.max(((box[2] - box[0]) / 1000) * ih, ih * 0.04);
      const s = Math.min(w / (bw * 2.6), h / (bh * 2.6), fitScale() * 7);
      setAnimate(true);
      setView({ s, x: w / 2 - (bx + bw / 2) * s, y: h / 2 - (by + bh / 2) * s });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [iw, ih]
  );

  useImperativeHandle(ref, () => ({ zoomTo, fit }), [zoomTo, fit]);

  useEffect(() => {
    fit();
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [sheet.id, fit]);

  // Wheel zoom around the cursor (non-passive so the page does not scroll).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      setAnimate(false);
      setView((v) => {
        const min = fitScale() * 0.6;
        const max = fitScale() * 12;
        const s = Math.min(max, Math.max(min, v.s * Math.exp(-e.deltaY * 0.0015)));
        return { s, x: px - ((px - v.x) * s) / v.s, y: py - ((py - v.y) * s) / v.s };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iw, ih]);

  const step = (k: number) => {
    const { w, h } = size();
    setAnimate(true);
    setView((v) => {
      const s = Math.min(fitScale() * 12, Math.max(fitScale() * 0.6, v.s * k));
      return { s, x: w / 2 - ((w / 2 - v.x) * s) / v.s, y: h / 2 - ((h / 2 - v.y) * s) / v.s };
    });
  };

  const analyzing = sheet.status === 'analyzing';

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#17191C]">
      <div className="absolute inset-0 bg-[linear-gradient(#22252a_1px,transparent_1px),linear-gradient(90deg,#22252a_1px,transparent_1px)] bg-[size:28px_28px] opacity-60" />
      <div
        ref={wrapRef}
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
          setAnimate(false);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={fit}
      >
        <div
          className="absolute left-0 top-0 origin-top-left shadow-2xl shadow-black/50"
          style={{
            width: iw,
            height: ih,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
            transition: animate ? 'transform 450ms cubic-bezier(.2,.8,.2,1)' : 'none',
          }}
        >
          <img src={sheet.imageDataUrl} alt={sheet.sheetLabel} draggable={false} className="h-full w-full select-none bg-white" />
          {analyzing && <div className="sc-scan pointer-events-none absolute inset-x-0" style={{ height: ih * 0.12 }} />}
          {markers.map((m) => {
            const active = m.key === activeKey;
            return (
              <button
                key={m.key}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onClickMarker(m.key)}
                onMouseEnter={() => onHoverMarker(m.key)}
                onMouseLeave={() => onHoverMarker(null)}
                title={m.label}
                className="absolute"
                style={{
                  top: `${m.box[0] / 10}%`,
                  left: `${m.box[1] / 10}%`,
                  height: `${(m.box[2] - m.box[0]) / 10}%`,
                  width: `${(m.box[3] - m.box[1]) / 10}%`,
                }}
              >
                <span
                  className="absolute inset-0 rounded-[2px] transition"
                  style={{
                    border: `${Math.max(2, 3 / view.s)}px solid ${active ? '#FF5A3C' : '#D9442B'}`,
                    background: active ? 'rgba(255,90,60,.16)' : 'rgba(217,68,43,.07)',
                    boxShadow: active ? `0 0 0 ${6 / view.s}px rgba(255,90,60,.25)` : 'none',
                  }}
                />
                <span
                  className="absolute grid place-items-center rounded-full bg-[#D9442B] font-bold text-white shadow-lg"
                  style={{
                    width: 26 / view.s,
                    height: 26 / view.s,
                    fontSize: 13 / view.s,
                    left: -13 / view.s,
                    top: -13 / view.s,
                    outline: active ? `${3 / view.s}px solid #fff` : 'none',
                  }}
                >
                  {m.n}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/55 p-1 text-white backdrop-blur">
        <button className="rounded-md p-1.5 hover:bg-white/15" onClick={() => step(1 / 1.5)} aria-label={t.zoomOut}>
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-12 text-center font-mono text-[11px]">{Math.round((view.s / fitScale()) * 100)}%</span>
        <button className="rounded-md p-1.5 hover:bg-white/15" onClick={() => step(1.5)} aria-label={t.zoomIn}>
          <Plus className="h-4 w-4" />
        </button>
        <button className="rounded-md p-1.5 hover:bg-white/15" onClick={fit} aria-label={t.fitSheet}>
          <Maximize className="h-4 w-4" />
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/45 px-2 py-1 font-mono text-[10.5px] text-white/75">
        {t.viewerHint}
      </div>
      {analyzing && (
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-md bg-[#A8792E] px-2.5 py-1 text-xs font-semibold text-white shadow">
          <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> {t.reviewingSheet}
        </div>
      )}
    </div>
  );
});
