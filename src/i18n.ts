import { createContext, useContext } from 'react';
import type { CheckId, Discipline } from './types/review';

export type Lang = 'en' | 'pt-BR';

const en = {
  langName: 'English',
  // header
  tagline: 'Drawing QC · NBR 6492',
  navReview: 'Review',
  navAccuracy: 'Accuracy',
  navHow: 'How it works',
  loading: 'Loading…',
  trySample: 'Try a sample',
  addSheets: 'Add sheets',
  pdfReport: 'PDF report',
  copied: 'Copied',
  copyPunch: 'Copy punch list',
  // landing
  kicker: 'AI pre-delivery QC',
  heroA: 'Catch drawing errors ',
  heroB: 'before your client does.',
  heroP:
    'Drop your construction sheets. SheetCheck runs the nine checks a senior engineer does before issuing a set (title block, collisions, scale and north, dimensions, legibility, legend, revisions, NBR 6492) and pins every problem on the sheet, with the fix.',
  uploadSheets: 'Upload sheets',
  trySampleSheet: 'Try a sample sheet',
  sampleHint: 'No drawing at hand? The sample is a real A3 sheet with planted errors. PDF (multi-page), PNG or JPG.',
  project: 'Project',
  optional: '(optional)',
  projectPlaceholder: 'e.g. Steel warehouse 20 × 40 m',
  discipline: 'Discipline',
  detectFromSheet: 'Detect from sheet',
  plotSize: 'Plot size',
  plotSizeHint: '(sets the text-height rule)',
  unknown: 'Unknown',
  chooseFiles: 'Choose files or drop here',
  dismiss: 'Dismiss',
  mockFindings: [
    ['Text collision', 'Move label clear of wall'],
    ['Revision R02, no table', 'Add revision table'],
    ['No north arrow', 'Add north arrow'],
  ] as [string, string][],
  // upload / review flow
  unsupported: (name: string) => `Unsupported file type: ${name} (use PNG, JPG, or PDF).`,
  rendering: (name: string, n: number, total: number) => `Rendering ${name}, page ${n} of ${total}…`,
  preparing: (label: string) => `Preparing ${label}…`,
  couldNotProcess: 'could not be processed.',
  pageWord: 'Page',
  unreadable: (status: number) => `Server returned an unreadable response (HTTP ${status}).`,
  requestFailed: (status: number) => `Review request failed (HTTP ${status}).`,
  invalidChecklist: 'Review response did not contain a valid checklist.',
  unableToReview: 'Unable to complete review for this sheet.',
  sampleFileName: 'Sample — ARQ-01 floor plan (A3, planted errors).jpg',
  sampleProject: 'Sample: steel warehouse 20 × 40 m',
  sampleError: (m: string) => `Could not load the sample sheet (${m}).`,
  networkError: 'network error',
  // readiness bar + rail
  issueStatus: 'Issue status',
  sheets: 'Sheets',
  toFix: 'To fix',
  checkByEye: 'Check by eye',
  passScore: 'Pass score',
  reviewN: (n: number) => `Review ${n} sheet${n > 1 ? 's' : ''}`,
  newReview: 'New review',
  queued: 'Queued',
  reviewing: 'Reviewing',
  errorRetry: 'Error, retry',
  nToFix: (n: number) => `${n} to fix`,
  clean: 'clean',
  nByEye: (n: number) => `${n} by eye`,
  removeSheet: 'Remove sheet',
  hReviewing: (i: number, total: number) => `Reviewing ${i} of ${total}…`,
  hBlocked: (n: number) => `Not ready to issue · ${n} item${n > 1 ? 's' : ''} to fix`,
  hQueued: 'Sheets ready for review',
  hNothing: 'Nothing reviewed yet',
  hManual: (n: number) => `No blockers · ${n} to check by eye`,
  hReady: 'Ready to issue',
  // viewer
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  fitSheet: 'Fit sheet',
  viewerHint: 'scroll to zoom · drag to pan · double-click to fit',
  reviewingSheet: 'Reviewing sheet…',
  // checklist panel
  waitingQueue: 'Waiting in queue',
  reviewingTitle: 'Reviewing sheet',
  waitingP: 'Reading the title block at full resolution and checking nine pre-delivery rules. Usually 20–60 s per sheet.',
  couldNotReview: 'This sheet could not be reviewed',
  tryAgain: 'Try again',
  noSheetNum: 'No sheet #',
  statsLine: (f: number, u: number, p: number) => `${f} to fix · ${u} to check by eye · ${p} passed`,
  runAgain: 'Run the review again',
  noBlocking: 'No blocking issues on this sheet.',
  notPlaced: 'not placed',
  nPassed: (n: number) => `${n} checks passed`,
  statusUnsure: 'CHECK BY EYE',
  // accuracy + how it works
  accKicker: 'Accuracy, measured',
  accTitle: 'Tested against errors we planted ourselves.',
  accP1:
    'An AI reviewer is only useful if you know how often it misses. We took real A3 sheets produced by a deterministic drawing engine (architecture, structure, electrical, plumbing) and re-rendered each one with exactly one defect: north arrow deleted, revision bumped with no revision table, scale removed, dimensions removed, a label dropped on top of other text, a note pushed over the title block, and more. The right answer is known before SheetCheck sees the sheet.',
  accP2: [
    'When the model cannot read something it answers ',
    ' instead of guessing PASS. Treat the result as a second reviewer, not a signature: the engineer of record still signs the set.',
  ] as [string, string],
  bigCaught: 'Planted errors caught',
  bigPinned: 'Caught and pinned on the sheet',
  bigSheets: 'Sheets × disciplines',
  thCheck: 'Check',
  thCaught: 'Caught',
  thFalse: 'False alarms on clean sheets',
  runOn: (d: string) => `Run ${d}.`,
  benchEmpty: 'Benchmark results will appear here after the first run.',
  benchHeadline: (c: number, n: number) => `Benchmarked: caught ${c} of ${n} planted drawing errors`,
  steps: [
    {
      t: 'Drop the set',
      d: 'Multi-page PDF, PNG or JPG. Each page is rendered at 4,000–6,000 px in your browser, and the title-block corner is cropped at full resolution.',
    },
    {
      t: 'Nine senior-engineer checks',
      d: 'Gemini reads the sheet at ultra-high resolution and answers PASS, FAIL or CHECK BY EYE for each check. It is told never to guess a PASS.',
    },
    {
      t: 'Every problem pinned',
      d: 'Each failure comes with a box on the sheet, the reason and a one-line fix. Copy the punch list or save a PDF report for the drafter.',
    },
  ],
  // footer + print report
  footerA: 'SheetCheck · AI pre-delivery review for construction drawings · NBR 6492',
  footerB: 'Built with Gemini in Google AI Studio. A second reviewer, not a signature.',
  reportTitle: 'SheetCheck review report',
  untitled: 'Untitled project',
  nSheets: (n: number) => `${n} sheet(s)`,
  sheetLine: (f: number, u: number, s: string) => `${f} to fix · ${u} to check by eye · score ${s}%`,
  fixLabel: 'Fix:',
  byEyeLabel: 'Check by eye:',
  // punch list (plain text)
  punchTitle: 'SHEETCHECK PRE-DELIVERY PUNCH LIST',
  plProject: 'Project',
  plDiscipline: 'Discipline',
  plSize: 'Sheet Size',
  plDate: 'Date',
  plNoFails: (n: number) => `No FAIL items found across ${n} reviewed ${n === 1 ? 'sheet' : 'sheets'}.`,
  plNoReviewed: 'No reviewed sheets with FAIL items.',
  plErrors: (n: number) => `Note: ${n} ${n === 1 ? 'sheet' : 'sheets'} could not be analyzed and may need re-check:`,
  // names
  checks: {
    title_block: 'Title block completeness',
    text_overlap: 'Text & linework collisions',
    outside_border: 'Border & title block clearance',
    scale_north: 'Scale & north arrow',
    missing_dimensions: 'Main element dimensions',
    text_legibility: 'Text legibility',
    legend_symbols: 'Legend, notes & symbols',
    revision_consistency: 'Revision table consistency',
    nbr_6492: 'NBR 6492 conventions',
  } as Record<CheckId, string>,
  disciplines: {
    Architecture: 'Architecture',
    Structural: 'Structural',
    Electrical: 'Electrical',
    Plumbing: 'Plumbing',
    HVAC: 'HVAC',
    Other: 'Other',
  } as Record<Discipline, string>,
};

export type Dict = typeof en;

const pt: Dict = {
  langName: 'Português',
  tagline: 'Conferência de pranchas · NBR 6492',
  navReview: 'Revisar',
  navAccuracy: 'Precisão',
  navHow: 'Como funciona',
  loading: 'Carregando…',
  trySample: 'Testar com exemplo',
  addSheets: 'Adicionar pranchas',
  pdfReport: 'Relatório PDF',
  copied: 'Copiado',
  copyPunch: 'Copiar pendências',
  kicker: 'Conferência com IA antes da entrega',
  heroA: 'Encontre os erros da prancha ',
  heroB: 'antes do seu cliente.',
  heroP:
    'Envie as pranchas do projeto. O SheetCheck faz as nove conferências que um engenheiro sênior faz antes de emitir um jogo (carimbo, sobreposições, escala e norte, cotas, legibilidade, legenda, revisões, NBR 6492) e marca cada problema na prancha, com a correção.',
  uploadSheets: 'Enviar pranchas',
  trySampleSheet: 'Testar com uma prancha de exemplo',
  sampleHint: 'Sem desenho à mão? O exemplo é uma prancha A3 real com erros plantados. PDF (várias páginas), PNG ou JPG.',
  project: 'Projeto',
  optional: '(opcional)',
  projectPlaceholder: 'ex.: Galpão metálico 20 × 40 m',
  discipline: 'Disciplina',
  detectFromSheet: 'Identificar pela prancha',
  plotSize: 'Formato de impressão',
  plotSizeHint: '(define a altura mínima do texto)',
  unknown: 'Não sei',
  chooseFiles: 'Escolher arquivos ou soltar aqui',
  dismiss: 'Fechar',
  mockFindings: [
    ['Texto sobreposto', 'Afastar o texto da parede'],
    ['Revisão R02 sem tabela', 'Incluir tabela de revisões'],
    ['Sem indicação de norte', 'Incluir o norte'],
  ],
  unsupported: (name) => `Tipo de arquivo não aceito: ${name} (use PNG, JPG ou PDF).`,
  rendering: (name, n, total) => `Renderizando ${name}, página ${n} de ${total}…`,
  preparing: (label) => `Preparando ${label}…`,
  couldNotProcess: 'não pôde ser processado.',
  pageWord: 'Página',
  unreadable: (status) => `O servidor devolveu uma resposta ilegível (HTTP ${status}).`,
  requestFailed: (status) => `A revisão falhou (HTTP ${status}).`,
  invalidChecklist: 'A resposta da revisão não trouxe uma lista de verificações válida.',
  unableToReview: 'Não foi possível concluir a revisão desta prancha.',
  sampleFileName: 'Exemplo — ARQ-01 planta baixa (A3, erros plantados).jpg',
  sampleProject: 'Exemplo: galpão metálico 20 × 40 m',
  sampleError: (m) => `Não foi possível carregar a prancha de exemplo (${m}).`,
  networkError: 'erro de rede',
  issueStatus: 'Situação para emissão',
  sheets: 'Pranchas',
  toFix: 'A corrigir',
  checkByEye: 'Conferir a olho',
  passScore: 'Aprovação',
  reviewN: (n) => `Revisar ${n} prancha${n > 1 ? 's' : ''}`,
  newReview: 'Nova revisão',
  queued: 'Na fila',
  reviewing: 'Revisando',
  errorRetry: 'Erro, tente de novo',
  nToFix: (n) => `${n} a corrigir`,
  clean: 'sem erros',
  nByEye: (n) => `${n} a olho`,
  removeSheet: 'Remover prancha',
  hReviewing: (i, total) => `Revisando ${i} de ${total}…`,
  hBlocked: (n) => `Não pronto para emitir · ${n} ${n > 1 ? 'itens' : 'item'} a corrigir`,
  hQueued: 'Pranchas prontas para revisão',
  hNothing: 'Nada revisado ainda',
  hManual: (n) => `Sem impedimentos · ${n} a conferir a olho`,
  hReady: 'Pronto para emitir',
  zoomOut: 'Diminuir zoom',
  zoomIn: 'Aumentar zoom',
  fitSheet: 'Ajustar à tela',
  viewerHint: 'role para zoom · arraste para mover · clique duplo para ajustar',
  reviewingSheet: 'Revisando a prancha…',
  waitingQueue: 'Aguardando na fila',
  reviewingTitle: 'Revisando a prancha',
  waitingP: 'Lendo o carimbo em resolução total e conferindo nove regras de entrega. Costuma levar de 20 a 60 s por prancha.',
  couldNotReview: 'Não foi possível revisar esta prancha',
  tryAgain: 'Tentar de novo',
  noSheetNum: 'Sem nº',
  statsLine: (f, u, p) => `${f} a corrigir · ${u} a conferir a olho · ${p} aprovadas`,
  runAgain: 'Revisar de novo',
  noBlocking: 'Nenhum impedimento nesta prancha.',
  notPlaced: 'sem posição',
  nPassed: (n) => `${n} verificações aprovadas`,
  statusUnsure: 'CONFERIR A OLHO',
  accKicker: 'Precisão medida',
  accTitle: 'Testado contra erros que nós mesmos plantamos.',
  accP1:
    'Um revisor com IA só serve se você souber quanto ele deixa passar. Pegamos pranchas A3 reais geradas por um motor de desenho determinístico (arquitetura, estrutura, elétrica, hidrossanitário) e geramos cada uma de novo com exatamente um defeito: norte apagado, revisão aumentada sem tabela de revisões, escala removida, cotas removidas, um texto jogado sobre outro, uma nota empurrada sobre o carimbo, entre outros. A resposta certa é conhecida antes de o SheetCheck ver a prancha.',
  accP2: [
    'Quando o modelo não consegue ler algo, ele responde ',
    ' em vez de chutar um APROVADO. Use o resultado como um segundo revisor, não como assinatura: quem assina o jogo continua sendo o responsável técnico.',
  ],
  bigCaught: 'Erros plantados encontrados',
  bigPinned: 'Encontrados e marcados na prancha',
  bigSheets: 'Pranchas × disciplinas',
  thCheck: 'Verificação',
  thCaught: 'Encontrados',
  thFalse: 'Alarmes falsos em pranchas limpas',
  runOn: (d) => `Rodado em ${d}.`,
  benchEmpty: 'Os resultados do teste aparecem aqui depois da primeira rodada.',
  benchHeadline: (c, n) => `Testado: encontrou ${c} de ${n} erros plantados`,
  steps: [
    {
      t: 'Envie o jogo',
      d: 'PDF de várias páginas, PNG ou JPG. Cada página é renderizada com 4.000 a 6.000 px no seu navegador, e o canto do carimbo é recortado em resolução total.',
    },
    {
      t: 'Nove conferências de engenheiro sênior',
      d: 'O Gemini lê a prancha em altíssima resolução e responde APROVADO, REPROVADO ou CONFERIR A OLHO em cada item. Ele é instruído a nunca chutar um APROVADO.',
    },
    {
      t: 'Cada problema marcado',
      d: 'Cada falha vem com uma caixa na prancha, o motivo e a correção em uma linha. Copie a lista de pendências ou salve um relatório em PDF para o desenhista.',
    },
  ],
  footerA: 'SheetCheck · conferência de pranchas com IA antes da entrega · NBR 6492',
  footerB: 'Feito com Gemini no Google AI Studio. Um segundo revisor, não uma assinatura.',
  reportTitle: 'Relatório de revisão SheetCheck',
  untitled: 'Projeto sem nome',
  nSheets: (n) => `${n} prancha(s)`,
  sheetLine: (f, u, s) => `${f} a corrigir · ${u} a conferir a olho · nota ${s}%`,
  fixLabel: 'Correção:',
  byEyeLabel: 'Conferir a olho:',
  punchTitle: 'SHEETCHECK: LISTA DE PENDÊNCIAS ANTES DA ENTREGA',
  plProject: 'Projeto',
  plDiscipline: 'Disciplina',
  plSize: 'Formato',
  plDate: 'Data',
  plNoFails: (n) => `Nenhuma reprovação em ${n} ${n === 1 ? 'prancha revisada' : 'pranchas revisadas'}.`,
  plNoReviewed: 'Nenhuma prancha revisada com reprovações.',
  plErrors: (n) => `Obs.: ${n} ${n === 1 ? 'prancha não pôde ser analisada' : 'pranchas não puderam ser analisadas'} e ${n === 1 ? 'precisa' : 'precisam'} ser conferida${n === 1 ? '' : 's'} de novo:`,
  checks: {
    title_block: 'Carimbo completo',
    text_overlap: 'Sobreposição de textos e linhas',
    outside_border: 'Margem e carimbo livres',
    scale_north: 'Escala e norte',
    missing_dimensions: 'Cotas dos elementos principais',
    text_legibility: 'Legibilidade do texto',
    legend_symbols: 'Legenda, notas e símbolos',
    revision_consistency: 'Tabela de revisões coerente',
    nbr_6492: 'Convenções da NBR 6492',
  },
  disciplines: {
    Architecture: 'Arquitetura',
    Structural: 'Estrutura',
    Electrical: 'Elétrica',
    Plumbing: 'Hidrossanitário',
    HVAC: 'Climatização',
    Other: 'Outra',
  },
};

export const DICTS: Record<Lang, Dict> = { en, 'pt-BR': pt };

const STORE_KEY = 'sheetcheck.lang';

/** Saved choice first; otherwise Portuguese for pt-* browsers, English for everyone else. */
export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === 'en' || saved === 'pt-BR') return saved;
  } catch {
    /* storage blocked */
  }
  return typeof navigator !== 'undefined' && /^pt\b/i.test(navigator.language || '') ? 'pt-BR' : 'en';
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(STORE_KEY, lang);
  } catch {
    /* storage blocked */
  }
}

export const LangContext = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({
  lang: 'en',
  t: en,
  setLang: () => {},
});

export const useI18n = () => useContext(LangContext);
