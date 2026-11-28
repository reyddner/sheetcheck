export type Discipline =
  | 'Architecture'
  | 'Structural'
  | 'Electrical'
  | 'Plumbing'
  | 'HVAC'
  | 'Other';

export type SheetSize = 'A0' | 'A1' | 'A2' | 'A3' | 'A4';

export type CheckStatus = 'PASS' | 'FAIL' | "CAN'T TELL";

export type CheckId =
  | 'title_block'
  | 'text_overlap'
  | 'outside_border'
  | 'scale_north'
  | 'missing_dimensions'
  | 'text_legibility'
  | 'legend_symbols'
  | 'revision_consistency'
  | 'nbr_6492';

export interface CheckDefinition {
  id: CheckId;
  shortTitle: string;
  description: string;
}

export const CHECK_DEFINITIONS: CheckDefinition[] = [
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
    description: 'Text legibility (too small for the sheet size; aim for at least 2.5 mm on A1).',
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

/** Normalised box on the sheet, 0–1000, Gemini convention: [ymin, xmin, ymax, xmax]. */
export type Box2D = [number, number, number, number];

export interface CheckItem {
  id: CheckId;
  shortTitle: string;
  description: string;
  status: CheckStatus;
  reason: string;
  location: string | null;
  /** Where the problem is on the sheet (FAIL only, when the model could place it). */
  box: Box2D | null;
  /** One-line fix suggestion (FAIL only). */
  fix: string | null;
}

export interface SheetReviewResult {
  detectedSheetNumber: string | null;
  detectedSheetTitle: string | null;
  checks: CheckItem[];
  elapsedMs?: number;
}

export interface ReviewContext {
  projectName: string;
  discipline: Discipline | '';
  sheetSize: SheetSize | '';
}

export interface SheetEntry {
  id: string;
  fileName: string;
  sheetLabel: string;
  pageNumber: number | null;
  totalPages: number | null;
  imageDataUrl: string;
  /** Full-resolution crop of the bottom-right corner, where Brazilian title blocks sit. */
  titleCropDataUrl: string | null;
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  contextSnapshot: ReviewContext;
  status: 'queued' | 'analyzing' | 'done' | 'error';
  errorMessage: string | null;
  review: SheetReviewResult | null;
  isSample?: boolean;
}
