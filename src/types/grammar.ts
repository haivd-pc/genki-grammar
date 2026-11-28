export type SectionTab = 'overview' | 'grammarA' | 'grammarB' | 'contrastC' | 'bookmarks';

export type ReadingFontScale = 'sm' | 'md' | 'lg';

export type StudyStatus = 'none' | 'review' | 'mastered';

export type GrammarBook = 'GENKI I' | 'GENKI II';

export type GrammarKind = 'Nền tảng' | 'Mẫu chính' | 'Ứng dụng';

export type BCategory = 'E' | 'U' | 'C';

export interface ScopeSummaryRow {
  scope: string;
  content: string;
  status: string;
}

export interface FunctionalGroup {
  id: string; // "01" .. "12"
  title: string;
  guidingQuestion: string;
  clusters: string;
  aCountNote: string;
  contrastRefs: string[];
}

export interface CrossGroupTag {
  id: string;
  label: string;
  aRefs: string[];
  note: string;
}

export interface TableBlock {
  headers: string[];
  rows: string[][];
}

export interface MorphologySection {
  id: string;
  code: string;
  title: string;
  intro?: string;
  table?: TableBlock;
  note?: string;
}

export interface LessonIndexRow {
  book: GrammarBook;
  lesson: number;
  label: string; // "GENKI I — L01"
  count: number;
  codeRange: string;
}

export interface SourceEntry {
  code: string;
  title: string;
  description: string;
}

export interface GrammarAItem {
  id: string; // e.g. "A-L01-01"
  title: string;
  book: GrammarBook;
  lesson: number;
  sectionNum: number;
  citation: string; // "GENKI I 3e, L1 §1"
  groupId: string; // "01" .. "12"
  kind: GrammarKind;
  difficulty: 1 | 2 | 3;
  formation: string;
  functionAndNuance: string;
  conditionsAndLimits: string;
  exampleJp: string;
  exampleVi: string;
  easilyConfusedWith: string;
  contrastRefs: string[]; // ["C23", "C24"]
}

export interface GrammarBItem {
  id: string; // e.g. "B-L01-E01"
  title: string;
  lesson: number;
  book: GrammarBook;
  category: BCategory; // E, U, C
  location: string;
  verificationStatus: string;
  formation: string;
  functionDesc: string;
  nuanceAndLimits: string;
  exampleJp: string;
  exampleVi: string;
  linkedA: string[];
  linkedB: string[];
  linkedC: string[];
  sources: string;
  extendedFromSecondary?: boolean;
}

export interface BelongsToARow {
  point: string;
  location: string;
  meaning: string;
}

export interface CoverageRow {
  lessonLabel: string;
  lessonNum: number | null;
  expressionNotes: string;
  usefulExpressions: string;
  cultureNotes: string;
}

export interface ContrastExample {
  jp: string;
  vi: string;
  note: string;
}

export interface ContrastSubSection {
  title: string;
  howToChoose: string;
  formation: string;
  conditionsAndLimits: string;
  examples: ContrastExample[];
  interchangeable: string;
  mistakeWrong: string;
  mistakeFix: string;
  mistakeWhy: string;
}

export interface ContrastCItem {
  id: string; // "C01" .. "C30"
  title: string;
  genkiAnchors: string[]; // ["A-L06-01", ...]
  patterns: string;
  howToChoose: string;
  comparisonTable?: TableBlock;
  formation: string;
  conditionsAndLimits: string;
  examples: ContrastExample[];
  interchangeable: string;
  mistakeWrong: string;
  mistakeFix: string;
  mistakeWhy: string;
  scopeNote?: string;
  subSection?: ContrastSubSection;
  sources: string;
}

export interface GenkiDataset {
  meta: {
    title: string;
    subtitle: string;
    compiledDate: string;
    goal: string;
    scopeIntro: string;
    scopeFooter: string;
  };
  scopeRows: ScopeSummaryRow[];
  quickGuideIntro: string;
  quickGuideSteps: string[];
  quickGuideTip: string;
  functionalGroups: FunctionalGroup[];
  functionalGroupsNote: string;
  crossGroupTags: CrossGroupTag[];
  morphologySections: MorphologySection[];
  fiveSentenceTable: TableBlock;
  updatesAndCorrections: string[];
  lessonIndex: LessonIndexRow[];
  difficultyNote: string;
  overviewSources: SourceEntry[];
  overviewSourcesNote: string;
  grammarA: GrammarAItem[];
  grammarBIntro: string;
  grammarBNote: string;
  grammarBVerificationLevels: { label: string; description: string }[];
  grammarB: GrammarBItem[];
  belongsToA: BelongsToARow[];
  coverageLegend: string;
  coverageRows: CoverageRow[];
  coverageFooter: string;
  bVerificationConditions: string[];
  bSources: SourceEntry[];
  contrastCIntro: string;
  contrastCNote: string;
  contrastC: ContrastCItem[];
  cSources: SourceEntry[];
}

export interface ItemStudyRecord {
  id: string;
  section: 'A' | 'B' | 'C';
  bookmarked: boolean;
  status: StudyStatus;
  note: string;
  updatedAt: number;
  completedAt?: number;
  srsLevel?: number;
}

export interface DailyFocusEntry {
  seconds: number;
  sessions: number;
}

export interface StudyStoreState {
  records: Record<string, ItemStudyRecord>;
  recentIds: Array<{ id: string; section: 'A' | 'B' | 'C'; visitedAt: number }>;
  fontScale: ReadingFontScale;
  dailyGoal: number;
  dailyActivity: Record<string, string[]>;
  dailyCompletions: Record<string, string[]>;
  focusHistory: Record<string, DailyFocusEntry>;
}

export interface NavTarget {
  tab: SectionTab;
  itemId?: string;
  lessonFilter?: number | null;
  groupFilter?: string | null;
  tagFilter?: string | null;
}

export interface SearchHit {
  id: string;
  section: 'A' | 'B' | 'C' | 'GROUP';
  title: string;
  subtitle: string;
  snippet: string;
  score: number;
}
