# SheetCheck

AI pre-delivery review for construction drawings. Drop a set of sheets (multi-page PDF, PNG or JPG) and SheetCheck
runs the nine checks a senior engineer does before issuing a set, then pins every problem on the sheet with a
one-line fix:

1. Title block completeness (project, sheet title and number, scale, date, revision, responsible engineer)
2. Text and linework collisions
3. Anything outside the border or over the title block
4. Scale and north arrow
5. Dimensions on main elements
6. Text legibility for the plot size
7. Legend, notes and symbols
8. Revision table vs. title-block revision
9. Brazilian standard NBR 6492 conventions

Each check returns PASS, FAIL or CHECK BY EYE. The model is told never to guess a PASS on something it cannot read.

Built with Gemini in Google AI Studio (React + Vite + Express).

The interface is bilingual: an EN / PT-BR switch sits in the header. Browsers set to Portuguese open in PT-BR,
everyone else in English, and the choice is remembered. In PT-BR the model writes the reasons and fixes in
Portuguese, and the punch list and PDF report come out in Portuguese too (strings live in `src/i18n.ts`).

## Run locally

```bash
npm install
cp .env.example .env   # put your GEMINI_API_KEY in .env
npm run dev            # http://localhost:3000
```

## How it works

- Each page is rendered at 4,000–6,000 px in the browser. The bottom-right corner, where Brazilian title blocks
  sit, is cropped and sent as a second image so the model gets more pixels per millimetre on the small text.
- `server.ts` calls Gemini with ultra-high media resolution and a strict JSON schema. Each FAIL carries a bounding box
  (`[ymin, xmin, ymax, xmax]`, 0–1000) and a fix.
- The UI shows a set-level verdict ("ready / not ready to issue"), a pan/zoom viewer with numbered markers, the
  checklist, a copyable punch list and a printable PDF report.

## Benchmark (`bench/`)

An AI reviewer is only useful if you know how often it misses, so the benchmark plants defects with a known answer.

- `bench/fonte/`: four real A3 sheets (architecture, structure, electrical, plumbing) from a deterministic
  steel-warehouse drawing engine, as DXF.
- `bench/make_cases.py`: edits each DXF with ezdxf to plant exactly one defect per case (responsible engineer removed,
  revision bumped with no revision table, scale removed, dimensions removed, legend removed, level marks and section
  cuts removed, a label dropped on other text, a note pushed over the title block) and renders 4,000 px PNGs plus
  `cases/gabarito.json` (the expected answers).
- `bench/run_bench.mjs`: sends every case through the running app's `/api/review-sheet`, the same way the UI does.
- `bench/pontuar.py`: scores a run against the expected answers. A case only counts when the clean sheet did not
  already fail that check.

**Status: partial run, 14 of 33 sheets** (the rest hit the free-tier API quota). All 8 scorable planted defects were
caught and boxed on the sheet. Open points: on the clean sheets the model also flagged "no north arrow" (correct:
these sheets have none) and "text collisions" on 3 of 4 (not yet checked), and it missed the real undersized text
(< 1.8 mm on A3) on all 4. Results: `bench/resultados/`.

## Limits

SheetCheck is a second reviewer, not a signature. The engineer of record still checks and signs the set.
