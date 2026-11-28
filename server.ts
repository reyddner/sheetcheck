import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, PartMediaResolutionLevel, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ChecklistSpec {
  id: string;
  shortTitle: string;
  description: string;
}

const CHECKLIST_SPECS: ChecklistSpec[] = [
  {
    id: 'title_block',
    shortTitle: 'Title block completeness',
    description:
      'Title block present and complete: project, sheet title, sheet number, scale, date, revision, responsible engineer.',
  },
  {
    id: 'text_overlap',
    shortTitle: 'Text & linework collisions',
    description: 'Text overlapping other text, dimensions or linework.',
  },
  {
    id: 'outside_border',
    shortTitle: 'Border & title block clearance',
    description: 'Anything drawn outside the border or over the title block.',
  },
  {
    id: 'scale_north',
    shortTitle: 'Scale & north arrow',
    description: 'Scale stated and graphic scale/north arrow where it applies.',
  },
  {
    id: 'missing_dimensions',
    shortTitle: 'Main element dimensions',
    description: 'Dimensions present on main elements; no obviously missing dimensions.',
  },
  {
    id: 'text_legibility',
    shortTitle: 'Text legibility',
    description:
      'Text legibility (too small for the sheet size; aim for at least 2.5 mm on A1).',
  },
  {
    id: 'legend_symbols',
    shortTitle: 'Legend, notes & symbols',
    description: 'Legend/notes present and matching symbols used.',
  },
  {
    id: 'revision_consistency',
    shortTitle: 'Revision table consistency',
    description: 'Revision table consistent with the revision in the title block.',
  },
  {
    id: 'nbr_6492',
    shortTitle: 'NBR 6492 conventions',
    description:
      'Brazilian standard NBR 6492 drawing conventions (line weights, section/elevation markers, level marks).',
  },
];

interface RawModelCheck {
  id?: string;
  status?: string;
  reason?: string;
  location?: string | null;
  box?: number[] | null;
  fix?: string | null;
}

/** Accepts [ymin, xmin, ymax, xmax] in 0–1000; returns a clamped, ordered box or null. */
function normalizeBox(raw: unknown): [number, number, number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const n = raw.map((v) => Number(v));
  if (n.some((v) => !Number.isFinite(v))) return null;
  const c = n.map((v) => Math.max(0, Math.min(1000, Math.round(v))));
  const [y0, x0, y1, x1] = [Math.min(c[0], c[2]), Math.min(c[1], c[3]), Math.max(c[0], c[2]), Math.max(c[1], c[3])];
  if (y1 - y0 < 2 || x1 - x0 < 2) return null;
  return [y0, x0, y1, x1];
}

interface RawModelResponse {
  detectedSheetNumber?: string | null;
  detectedSheetTitle?: string | null;
  checks?: RawModelCheck[];
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeStatus(raw: string | undefined): 'PASS' | 'FAIL' | "CAN'T TELL" {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === 'PASS') return 'PASS';
  if (upper === 'FAIL') return 'FAIL';
  return "CAN'T TELL";
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('504') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/review-sheet', async (req, res) => {
    try {
      const {
        imageBase64,
        mimeType,
        sheetLabel,
        projectName,
        discipline,
        sheetSize,
        titleCropBase64,
        lang,
      } = req.body ?? {};
      const startedAt = Date.now();
      const pt = lang === 'pt-BR';
      const L = (en: string, ptText: string) => (pt ? ptText : en);
      const outLang = pt ? 'Brazilian Portuguese (pt-BR)' : 'English';

      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: L('Missing drawing image data.', 'Imagem da prancha não recebida.') });
        return;
      }

      const validMime =
        mimeType === 'image/png' || mimeType === 'image/jpeg'
          ? mimeType
          : 'image/jpeg';

      // Strip data URL prefix if accidentally sent
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
      const cleanCrop =
        typeof titleCropBase64 === 'string' && titleCropBase64.trim()
          ? titleCropBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '')
          : null;

      const ai = getAiClient();

      const contextLines: string[] = [];
      if (typeof projectName === 'string' && projectName.trim()) {
        contextLines.push(`- Project name provided by engineer: ${projectName.trim()}`);
      }
      if (typeof discipline === 'string' && discipline.trim()) {
        contextLines.push(`- Discipline: ${discipline.trim()}`);
      }
      if (typeof sheetSize === 'string' && sheetSize.trim()) {
        contextLines.push(`- Target plot sheet size: ${sheetSize.trim()}`);
      }
      if (typeof sheetLabel === 'string' && sheetLabel.trim()) {
        contextLines.push(`- Uploaded sheet label: ${sheetLabel.trim()}`);
      }

      const checklistPrompt = CHECKLIST_SPECS.map(
        (spec, idx) => `${idx + 1}. id="${spec.id}": ${spec.description}`
      ).join('\n');

      const systemInstruction = `You are a senior Brazilian civil and structural engineer performing a pre-delivery quality control (QC) review of a construction drawing sheet before it is issued to the client.

CRITICAL RULES:
1. NEVER invent, assume, or hallucinate text, symbols, dimensions, title block fields, or drawing elements that are not clearly visible in the provided image.
2. If the image is too small, cropped, low-resolution, compressed, or blurry to verify a specific check with confidence, you MUST mark that check as "CAN'T TELL" — NEVER mark an unverifiable check as "PASS".
3. Evaluate ALL 9 checks listed in the prompt using their exact "id" values.
4. For every check:
   - "status" must be strictly one of: "PASS", "FAIL", or "CAN'T TELL".
   - "reason" must be a single concise, specific line in ${outLang} describing what is directly visible on the sheet (or stating clearly why the image does not allow judging it).
   - "location": when status is "FAIL", provide the approximate location on the sheet, in ${outLang} (e.g., "bottom-right title block", "top-right quadrant", "center floor plan", "left margin", "upper-middle section A-A"). When status is "PASS" or "CAN'T TELL", set "location" to "".
   - "box": when status is "FAIL" and the problem is at a specific place on the sheet, give its bounding box on the FULL SHEET image (image 1) as [ymin, xmin, ymax, xmax] normalised to 0-1000. Draw it tight around the offending element (or around the area where the missing item is expected, e.g. the title block field). Otherwise return [].
   - "fix": when status is "FAIL", one short imperative line in ${outLang} telling the drafter how to fix it (e.g. "Add a north arrow next to the floor plan title."). Otherwise "".
4b. Image 1 is the full sheet. Image 2, when present, is a full-resolution crop of the bottom-right corner of the same sheet (where Brazilian title blocks sit): use it to read title block fields and small text. All boxes refer to image 1.
5. Be practical and honest about Brazilian engineering drawing conventions (ABNT NBR 6492 / NBR 16861 / NBR 10068): title blocks (carimbo) in Brazil usually sit in the bottom-right corner and require project, sheet title, sheet/prancha number, scale (escala), date, revision (revisão), and responsible engineer (responsável técnico / CREA or CAU).
6. REVISION CHECK RULE ("revision_consistency"):
   - First read the revision value in the title block (e.g., "R00", "00", "0", "R01", "01", "1", "R02", etc.).
   - On a first issue (revision "R00", "00", or "0") with no revision table on the sheet, you MUST mark "revision_consistency" as "PASS" with the exact reason "${L('first issue, no revision history needed', 'primeira emissão, sem histórico de revisões')}".
   - If the revision in the title block is later than R00 (e.g., "R01", "01", "1", "R02", "A", "B", etc.) and there is no revision table on the sheet, you MUST mark "revision_consistency" as "FAIL" and set "location" to the title block / revision area (e.g., "bottom-right title block").
   - If a revision table is present, check whether its latest entry matches the revision in the title block ("PASS" if consistent, "FAIL" if inconsistent).
   - ONLY use "CAN'T TELL" for "revision_consistency" when the revision indicator in the title block itself cannot be read.
7. LANGUAGE: write "reason", "location" and "fix" in ${outLang}. Keep "id" and "status" values exactly as specified (English tokens).`;

      const userPrompt = `Review this construction drawing sheet against the 9 pre-delivery checks below.

Sheet context:
${contextLines.length > 0 ? contextLines.join('\n') : '- No optional metadata provided.'}

Required checks (return all 9 in the "checks" array with these exact "id" values):
${checklistPrompt}

Also extract "detectedSheetNumber" (e.g. "EST-04", "ARQ-02", or "" if unreadable) and "detectedSheetTitle" (e.g. "Fôrma Pavimento Tipo", or "" if unreadable) ONLY if visibly legible in the title block.`;

      // Ultra-high tokenisation reads 1.5 mm text on an A3 sheet; fall back to HIGH if the model refuses it.
      let mediaLevel = PartMediaResolutionLevel.MEDIA_RESOLUTION_ULTRA_HIGH;
      const callModel = () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: validMime,
                  data: cleanBase64,
                },
                mediaResolution: { level: mediaLevel },
              },
              ...(cleanCrop
                ? [
                    {
                      inlineData: { mimeType: 'image/jpeg', data: cleanCrop },
                      mediaResolution: { level: mediaLevel },
                    },
                  ]
                : []),
              {
                text: userPrompt,
              },
            ],
          },
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedSheetNumber: {
                  type: Type.STRING,
                  description:
                    'Sheet number visible in the title block, or empty string if not legible.',
                },
                detectedSheetTitle: {
                  type: Type.STRING,
                  description:
                    'Sheet title visible in the title block, or empty string if not legible.',
                },
                checks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: {
                        type: Type.STRING,
                        description: 'Exact check identifier from the prompt.',
                      },
                      status: {
                        type: Type.STRING,
                        description: "Must be PASS, FAIL, or CAN'T TELL.",
                      },
                      reason: {
                        type: Type.STRING,
                        description:
                          'One concise line explaining what is visible or why it cannot be judged.',
                      },
                      location: {
                        type: Type.STRING,
                        description:
                          'Approximate location on the sheet when status is FAIL, otherwise empty string.',
                      },
                      box: {
                        type: Type.ARRAY,
                        items: { type: Type.NUMBER },
                        description:
                          'FAIL only: [ymin, xmin, ymax, xmax] on the full sheet, 0-1000. Empty array otherwise.',
                      },
                      fix: {
                        type: Type.STRING,
                        description: 'FAIL only: one-line fix instruction. Empty string otherwise.',
                      },
                    },
                    required: ['id', 'status', 'reason', 'location', 'box', 'fix'],
                  },
                },
              },
              required: ['detectedSheetNumber', 'detectedSheetTitle', 'checks'],
            },
          },
        });
      let response;
      try {
        response = await generateWithRetry(callModel);
      } catch (err) {
        const m = err instanceof Error ? err.message : String(err);
        if (!/INVALID_ARGUMENT|media_resolution|mediaResolution|400/i.test(m)) throw err;
        mediaLevel = PartMediaResolutionLevel.MEDIA_RESOLUTION_HIGH;
        response = await generateWithRetry(callModel);
      }

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({
          error: L('The vision model returned an empty response for this sheet.', 'O modelo devolveu uma resposta vazia para esta prancha.'),
        });
        return;
      }

      let parsed: RawModelResponse;
      try {
        parsed = JSON.parse(stripJsonFences(rawText)) as RawModelResponse;
      } catch {
        res.status(502).json({
          error: L(
            'Could not parse a valid JSON checklist from the model response. Please retry this sheet.',
            'Não foi possível ler a resposta do modelo. Revise esta prancha de novo.'
          ),
        });
        return;
      }

      if (!parsed || !Array.isArray(parsed.checks)) {
        res.status(502).json({
          error: L(
            'The model response was missing the structured checklist array. Please retry this sheet.',
            'A resposta do modelo veio sem a lista de verificações. Revise esta prancha de novo.'
          ),
        });
        return;
      }

      const returnedById = new Map<string, RawModelCheck>();
      for (const item of parsed.checks) {
        if (item && typeof item.id === 'string') {
          returnedById.set(item.id.trim(), item);
        }
      }

      const normalizedChecks = CHECKLIST_SPECS.map((spec) => {
        const match = returnedById.get(spec.id);
        if (!match) {
          return {
            id: spec.id,
            shortTitle: spec.shortTitle,
            description: spec.description,
            status: "CAN'T TELL" as const,
            reason: L('Check was not returned clearly enough to judge.', 'O modelo não devolveu este item com clareza.'),
            location: null,
            box: null,
            fix: null,
          };
        }
        const status = normalizeStatus(match.status);
        const reason =
          typeof match.reason === 'string' && match.reason.trim()
            ? match.reason.trim()
            : status === "CAN'T TELL"
              ? L('Not clearly legible in this image.', 'Não está legível nesta imagem.')
              : L('Observed on drawing sheet.', 'Observado na prancha.');
        const rawLocation =
          typeof match.location === 'string' ? match.location.trim() : '';

        return {
          id: spec.id,
          shortTitle: spec.shortTitle,
          description: spec.description,
          status,
          reason,
          location:
            status === 'FAIL'
              ? rawLocation || L('Location not pinpointed', 'Local não identificado')
              : null,
          box: status === 'FAIL' ? normalizeBox(match.box) : null,
          fix:
            status === 'FAIL' && typeof match.fix === 'string' && match.fix.trim()
              ? match.fix.trim()
              : null,
        };
      });

      const detectedSheetNumber =
        typeof parsed.detectedSheetNumber === 'string' &&
        parsed.detectedSheetNumber.trim()
          ? parsed.detectedSheetNumber.trim()
          : null;
      const detectedSheetTitle =
        typeof parsed.detectedSheetTitle === 'string' &&
        parsed.detectedSheetTitle.trim()
          ? parsed.detectedSheetTitle.trim()
          : null;

      res.json({
        detectedSheetNumber,
        detectedSheetTitle,
        checks: normalizedChecks,
        elapsedMs: Date.now() - startedAt,
      });
    } catch (err: unknown) {
      const ptErr = req.body?.lang === 'pt-BR';
      const message = err instanceof Error ? err.message : 'Unexpected server error.';
      console.error('Error in /api/review-sheet:', message);

      if (
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error: ptErr
            ? 'Chave da API do Gemini ausente ou inválida. Confira em Settings > Secrets.'
            : 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: ptErr
            ? 'Limite de uso do Gemini atingido. Aguarde um pouco e revise esta prancha de novo.'
            : 'Gemini API rate limit reached. Please wait a moment and retry this sheet.',
        });
        return;
      }

      res.status(500).json({
        error: message || (ptErr ? 'Falha ao analisar esta prancha.' : 'Failed to analyze this sheet.'),
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SheetCheck server listening on http://localhost:${PORT}`);
  });
}

startServer();
