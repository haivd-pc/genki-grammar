import fs from 'fs';
import path from 'path';
import type {
  BelongsToARow,
  ContrastCItem,
  ContrastExample,
  ContrastSubSection,
  CoverageRow,
  CrossGroupTag,
  FunctionalGroup,
  GenkiDataset,
  GrammarAItem,
  GrammarBItem,
  GrammarBook,
  GrammarKind,
  LessonIndexRow,
  MorphologySection,
  ScopeSummaryRow,
  SourceEntry,
  TableBlock,
} from '../src/types/grammar';

const FILE1 = path.resolve(
  process.cwd(),
  'public/assets/aistudio/GENKI_I___II___MASTER_GRAMMAR_MAP___CONTRAST_REFERENCE__3rd_Edition__5ce3723d'
);
const FILE2 = path.resolve(
  process.cwd(),
  'public/assets/aistudio/GENKI_MASTER_GRAMMAR_MAP_822e7f61'
);

function readLines(filePath: string): string[] {
  return fs
    .readFileSync(filePath, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split('\n');
}

/**
 * Parses Word/Docs-exported tables where each cell starts on a new line
 * and subsequent columns in a row start with `\t`.
 */
function parseTabTable(lines: string[], numCols: number): TableBlock {
  const cells: string[] = [];
  let current = '';

  for (const raw of lines) {
    const line = raw.replace(/\r/g, '');
    if (line.trim() === '') {
      continue;
    }
    if (line.startsWith('\t')) {
      if (current !== '') cells.push(current.trim());
      current = line.replace(/^\t+/, '');
    } else {
      // Check if we're starting a new row (cells.length % numCols === 0 when previous row completed)
      if (current !== '') {
        cells.push(current.trim());
        current = line;
      } else {
        current = line;
      }
    }
  }
  if (current !== '') cells.push(current.trim());

  const headers = cells.slice(0, numCols);
  const rows: string[][] = [];
  for (let i = numCols; i < cells.length; i += numCols) {
    const slice = cells.slice(i, i + numCols);
    if (slice.length === numCols) {
      rows.push(slice);
    }
  }
  return { headers, rows };
}

function parseSourceLine(line: string): SourceEntry | null {
  const m = line.match(/^([A-Z0-9-]+)\s+—\s+(.+)$/);
  if (!m) return null;
  const code = m[1].trim();
  const rest = m[2].trim();
  const dotIdx = rest.indexOf('. ');
  if (dotIdx > 0) {
    return {
      code,
      title: rest.slice(0, dotIdx),
      description: rest.slice(dotIdx + 2),
    };
  }
  return { code, title: rest, description: '' };
}

function extractCodes(text: string, regex: RegExp): string[] {
  const matches = text.match(regex) || [];
  return Array.from(new Set(matches));
}

function parseGrammarASection(lines: string[]): GrammarAItem[] {
  const items: GrammarAItem[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    const headerMatch = line.match(/^(A-L(\d{2})-(\d{2}))\s+—\s+(.+)$/);
    if (!headerMatch) {
      i++;
      continue;
    }

    const id = headerMatch[1];
    const lesson = parseInt(headerMatch[2], 10);
    const sectionNum = parseInt(headerMatch[3], 10);
    const title = headerMatch[4].trim();
    const book: GrammarBook = lesson <= 12 ? 'GENKI I' : 'GENKI II';

    // Collect block lines until next A-Lxx-yy or Lesson header or section end
    i++;
    const block: string[] = [];
    while (
      i < lines.length &&
      !/^A-L\d{2}-\d{2}\s+—\s+/.test(lines[i].trim()) &&
      !/^Lesson\s+\d+/.test(lines[i].trim()) &&
      !/^A2 — GENKI II/.test(lines[i].trim()) &&
      !/^B — SUPPLEMENTARY/.test(lines[i].trim())
    ) {
      if (lines[i].trim() !== '') {
        block.push(lines[i].trim());
      }
      i++;
    }

    // Parse meta line: e.g. "GENKI I 3e, L1 §1 | Nhóm 01 | Nền tảng | Mức khó 1/3"
    const metaLine = block[0] || '';
    const metaParts = metaLine.split('|').map((s) => s.trim());
    const citation = metaParts[0] || `${book} 3e, L${lesson} §${sectionNum}`;
    const groupMatch = (metaParts[1] || '').match(/Nhóm\s+(\d{2})/);
    const groupId = groupMatch ? groupMatch[1] : '01';
    const rawKind = metaParts[2] || 'Mẫu chính';
    const kind: GrammarKind =
      rawKind === 'Nền tảng' || rawKind === 'Ứng dụng' ? rawKind : 'Mẫu chính';
    const diffMatch = (metaParts[3] || '').match(/(\d)\/3/);
    const difficulty = (diffMatch ? parseInt(diffMatch[1], 10) : 1) as 1 | 2 | 3;

    let formation = '';
    let functionAndNuance = '';
    let conditionsAndLimits = '';
    let exampleJp = '';
    let exampleVi = '';
    let easilyConfusedWith = '';
    let contrastRefs: string[] = [];

    for (let j = 1; j < block.length; j++) {
      const l = block[j];
      if (l.startsWith('Cách tạo:')) {
        formation = l.replace(/^Cách tạo:\s*/, '').trim();
      } else if (l.startsWith('Chức năng và sắc thái:')) {
        functionAndNuance = l.replace(/^Chức năng và sắc thái:\s*/, '').trim();
      } else if (l.startsWith('Điều kiện và giới hạn:')) {
        conditionsAndLimits = l.replace(/^Điều kiện và giới hạn:\s*/, '').trim();
      } else if (l.startsWith('Ví dụ:')) {
        exampleJp = l.replace(/^Ví dụ:\s*/, '').trim();
        if (
          j + 1 < block.length &&
          !block[j + 1].startsWith('Dễ nhầm với:') &&
          !block[j + 1].startsWith('Đối chiếu:')
        ) {
          exampleVi = block[j + 1];
          j++;
        }
      } else if (l.startsWith('Dễ nhầm với:')) {
        easilyConfusedWith = l.replace(/^Dễ nhầm với:\s*/, '').replace(/\.$/, '').trim();
      } else if (l.startsWith('Đối chiếu:')) {
        contrastRefs = extractCodes(l, /C\d{2}/g);
      }
    }

    items.push({
      id,
      title,
      book,
      lesson,
      sectionNum,
      citation,
      groupId,
      kind,
      difficulty,
      formation,
      functionAndNuance,
      conditionsAndLimits,
      exampleJp,
      exampleVi,
      easilyConfusedWith,
      contrastRefs,
    });
  }

  return items;
}

function parseGrammarBProfiles(lines: string[]): GrammarBItem[] {
  const items: GrammarBItem[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    const headerMatch = line.match(/^(B-L(\d{2})-([EUC])(\d{2}))\s+—\s+(.+)$/);
    if (!headerMatch) {
      i++;
      continue;
    }

    const id = headerMatch[1];
    const lesson = parseInt(headerMatch[2], 10);
    const category = headerMatch[3] as 'E' | 'U' | 'C';
    const title = headerMatch[5].trim();
    const book: GrammarBook = lesson <= 12 ? 'GENKI I' : 'GENKI II';

    i++;
    const block: string[] = [];
    while (
      i < lines.length &&
      !/^B-L\d{2}-[EUC]\d{2}\s+—\s+/.test(lines[i].trim()) &&
      !/^4\.\s+Các chi tiết thuộc A/.test(lines[i].trim())
    ) {
      if (lines[i].trim() !== '') block.push(lines[i].trim());
      i++;
    }

    let location = '';
    let verificationStatus = '';
    let formation = '';
    let functionDesc = '';
    let nuanceAndLimits = '';
    let exampleJp = '';
    let exampleVi = '';
    let linkedA: string[] = [];
    let linkedB: string[] = [];
    let linkedC: string[] = [];
    let sources = '';

    for (let j = 0; j < block.length; j++) {
      const l = block[j];
      if (l.startsWith('Vị trí:')) {
        location = l.replace(/^Vị trí:\s*/, '').trim();
      } else if (l.startsWith('Mức xác nhận:')) {
        verificationStatus = l.replace(/^Mức xác nhận:\s*/, '').trim();
      } else if (l.startsWith('Cách tạo/nhận diện:')) {
        formation = l.replace(/^Cách tạo\/nhận diện:\s*/, '').trim();
      } else if (l.startsWith('Chức năng:')) {
        functionDesc = l.replace(/^Chức năng:\s*/, '').trim();
      } else if (l.startsWith('Sắc thái và giới hạn:')) {
        nuanceAndLimits = l.replace(/^Sắc thái và giới hạn:\s*/, '').trim();
      } else if (l.startsWith('Ví dụ:')) {
        exampleJp = l.replace(/^Ví dụ:\s*/, '').trim();
        if (
          j + 1 < block.length &&
          !block[j + 1].startsWith('Liên kết:') &&
          !block[j + 1].startsWith('Nguồn:')
        ) {
          exampleVi = block[j + 1];
          j++;
        }
      } else if (l.startsWith('Liên kết:')) {
        linkedA = extractCodes(l, /A-L\d{2}-\d{2}/g);
        linkedB = extractCodes(l, /B-L\d{2}-[EUC]\d{2}/g);
        linkedC = extractCodes(l, /C\d{2}/g);
      } else if (l.startsWith('Nguồn:')) {
        sources = l.replace(/^Nguồn:\s*/, '').trim();
      }
    }

    items.push({
      id,
      title,
      lesson,
      book,
      category,
      location,
      verificationStatus,
      formation,
      functionDesc,
      nuanceAndLimits,
      exampleJp,
      exampleVi,
      linkedA,
      linkedB,
      linkedC,
      sources,
    });
  }

  return items;
}

/**
 * Also parse verified Lesson 08 B items from File 2 (which File 1 hadn't yet transcribed)
 * so learners get full verified L08 supplementary notes as well!
 */
function parseFile2Lesson08B(lines2: string[]): GrammarBItem[] {
  const sec5Idx = lines2.findIndex((l) => l.trim().startsWith('Mức xác minh 22 hồ sơ'));
  if (sec5Idx < 0) return [];
  const startIdx = lines2.findIndex((l, idx) => idx > sec5Idx && l.trim().startsWith('B-L08-E-01 '));
  const endIdx = lines2.findIndex((l, idx) => idx > startIdx && l.trim().startsWith('B-L10-E-01 '));
  if (startIdx < 0 || endIdx < 0) return [];

  const slice = lines2.slice(startIdx, endIdx);
  const items: GrammarBItem[] = [];
  let i = 0;

  while (i < slice.length) {
    const line = slice[i].trim();
    const m = line.match(/^B-L(08)-([EUC])-(\d{2})\s+(.+)$/);
    if (!m) {
      i++;
      continue;
    }
    const lesson = parseInt(m[1], 10);
    const category = m[2] as 'E' | 'U' | 'C';
    const num = m[3];
    const id = `B-L${m[1]}-${category}${num}`;
    const title = m[4].trim();

    i++;
    const block: string[] = [];
    while (i < slice.length && !/^B-L\d{2}-[EUC]-\d{2}\s+/.test(slice[i].trim())) {
      if (slice[i].trim() !== '') block.push(slice[i].trim());
      i++;
    }

    let functionDesc = '';
    let formation = '';
    let nuance = '';
    let avoid = '';
    let exampleJp = '';
    let exampleVi = '';
    let location = '';
    let verificationStatus = 'Đã xác minh nội dung (Bản đồ đối chiếu bổ sung)';
    let linkedA: string[] = [];
    let sources = 'GENKI I, bài 8 — trang mẫu chính thức (nhà xuất bản).';

    for (const l of block) {
      if (l.startsWith('Chức năng ')) functionDesc = l.replace(/^Chức năng\s+/, '').trim();
      else if (l.startsWith('Cách ghép ')) formation = l.replace(/^Cách ghép\s+/, '').trim();
      else if (l.startsWith('Sắc thái ')) nuance = l.replace(/^Sắc thái\s+/, '').trim();
      else if (l.startsWith('Cần tránh ')) avoid = l.replace(/^Cần tránh\s+/, '').trim();
      else if (l.startsWith('Ví dụ ')) {
        const ex = l.replace(/^Ví dụ\s+/, '').trim();
        const parts = ex.split(/\s+—\s+/);
        exampleJp = parts[0] || ex;
        exampleVi = parts[1] || '';
      } else if (l.startsWith('Vị trí và trạng thái ')) {
        location = l.replace(/^Vị trí và trạng thái\s+/, '').trim();
      } else if (l.startsWith('Liên kết A ')) {
        linkedA = extractCodes(l, /A-L\d{2}-\d{2}/g);
      } else if (l.startsWith('Căn cứ xác minh ')) {
        sources = l.replace(/^Căn cứ xác minh\s+/, '').trim();
      }
    }

    items.push({
      id,
      title,
      lesson,
      book: 'GENKI I',
      category,
      location,
      verificationStatus,
      formation,
      functionDesc,
      nuanceAndLimits: [nuance, avoid].filter(Boolean).join(' '),
      exampleJp,
      exampleVi,
      linkedA,
      linkedB: [],
      linkedC: [],
      sources,
      extendedFromSecondary: true,
    });
  }

  return items;
}

function parseContrastCBody(lines: string[]): ContrastCItem[] {
  const items: ContrastCItem[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i].trim();
    const headerMatch = rawLine.match(/^(C\d{2})\s+—\s+(.+)$/);
    if (!headerMatch) {
      i++;
      continue;
    }

    const id = headerMatch[1];
    const title = headerMatch[2].trim();

    i++;
    const rawBlock: string[] = [];
    while (
      i < lines.length &&
      !/^C\d{2}\s+—\s+/.test(lines[i].trim()) &&
      !/^Nguồn tham khảo của phần C/.test(lines[i].trim())
    ) {
      rawBlock.push(lines[i]);
      i++;
    }

    let genkiAnchors: string[] = [];
    let patterns = '';
    let howToChoose = '';
    let comparisonTable: TableBlock | undefined;
    let formation = '';
    let conditionsAndLimits = '';
    let examples: ContrastExample[] = [];
    let interchangeable = '';
    let mistakeWrong = '';
    let mistakeFix = '';
    let mistakeWhy = '';
    let scopeNote: string | undefined;
    let sources = '';
    let subSection: ContrastSubSection | undefined;

    // Split off C22 sub-section if present ("Câu hỏi lồng: か, かどうか khác trích dẫn と")
    const subIdx = rawBlock.findIndex((l) => l.trim().startsWith('Câu hỏi lồng:'));
    const mainBlock = subIdx >= 0 ? rawBlock.slice(0, subIdx) : rawBlock;
    const subBlock = subIdx >= 0 ? rawBlock.slice(subIdx) : [];

    // Extract optional comparison table in mainBlock (starts with "Mẫu" followed by "\tCách tạo")
    const tableStart = mainBlock.findIndex(
      (l, idx) =>
        l.trim() === 'Mẫu' &&
        idx + 1 < mainBlock.length &&
        mainBlock[idx + 1].includes('Cách tạo')
    );
    let tableEnd = -1;
    if (tableStart >= 0) {
      tableEnd = mainBlock.findIndex(
        (l, idx) => idx > tableStart && l.trim().startsWith('Cách kết hợp:')
      );
      if (tableEnd > tableStart) {
        comparisonTable = parseTabTable(mainBlock.slice(tableStart, tableEnd), 3);
      }
    }

    const parseSectionLines = (secLines: string[], skipRange?: [number, number]) => {
      const cleaned: string[] = [];
      for (let k = 0; k < secLines.length; k++) {
        if (skipRange && k >= skipRange[0] && k < skipRange[1]) continue;
        const t = secLines[k].trim();
        if (t !== '') cleaned.push(t);
      }

      const result = {
        genkiAnchors: [] as string[],
        patterns: '',
        howToChoose: '',
        formation: '',
        conditionsAndLimits: '',
        examples: [] as ContrastExample[],
        interchangeable: '',
        mistakeWrong: '',
        mistakeFix: '',
        mistakeWhy: '',
        scopeNote: undefined as string | undefined,
        sources: '',
      };

      let inExamples = false;
      const exBuffer: string[] = [];

      const flushExamples = () => {
        // Examples come in triplets: [jp, vi, note]
        for (let e = 0; e + 2 < exBuffer.length; e += 3) {
          result.examples.push({
            jp: exBuffer[e],
            vi: exBuffer[e + 1],
            note: exBuffer[e + 2],
          });
        }
        exBuffer.length = 0;
        inExamples = false;
      };

      for (const l of cleaned) {
        if (l.startsWith('Mốc trong GENKI:')) {
          result.genkiAnchors = extractCodes(l, /A-L\d{2}-\d{2}/g);
        } else if (l.startsWith('Các mẫu:')) {
          result.patterns = l.replace(/^Các mẫu:\s*/, '').replace(/\.$/, '').trim();
        } else if (l.startsWith('Cách chọn:')) {
          result.howToChoose = l.replace(/^Cách chọn:\s*/, '').trim();
        } else if (l.startsWith('Cách kết hợp:')) {
          result.formation = l.replace(/^Cách kết hợp:\s*/, '').trim();
        } else if (l.startsWith('Điều kiện và giới hạn:')) {
          result.conditionsAndLimits = l.replace(/^Điều kiện và giới hạn:\s*/, '').trim();
          // In C22 subsection, examples follow directly after "Điều kiện và giới hạn:" without "Ví dụ đối chiếu" header
          inExamples = true;
        } else if (l === 'Ví dụ đối chiếu') {
          inExamples = true;
        } else if (l.startsWith('Có thay được không?')) {
          if (inExamples) flushExamples();
          result.interchangeable = l.replace(/^Có thay được không\?\s*/, '').trim();
        } else if (l.startsWith('Cần sửa:')) {
          if (inExamples) flushExamples();
          result.mistakeWrong = l.replace(/^Cần sửa:\s*/, '').trim();
        } else if (l.startsWith('Cách sửa:')) {
          result.mistakeFix = l.replace(/^Cách sửa:\s*/, '').trim();
        } else if (l.startsWith('Vì sao:')) {
          result.mistakeWhy = l.replace(/^Vì sao:\s*/, '').trim();
        } else if (l.startsWith('Phạm vi:')) {
          result.scopeNote = l.replace(/^Phạm vi:\s*/, '').trim();
        } else if (l.startsWith('Nguồn đối chiếu:')) {
          result.sources = l.replace(/^Nguồn đối chiếu:\s*/, '').trim();
        } else if (inExamples) {
          exBuffer.push(l);
        }
      }
      if (inExamples) flushExamples();
      return result;
    };

    const mainParsed = parseSectionLines(
      mainBlock,
      tableStart >= 0 && tableEnd > tableStart ? [tableStart, tableEnd] : undefined
    );
    genkiAnchors = mainParsed.genkiAnchors;
    patterns = mainParsed.patterns;
    howToChoose = mainParsed.howToChoose;
    formation = mainParsed.formation;
    conditionsAndLimits = mainParsed.conditionsAndLimits;
    examples = mainParsed.examples;
    interchangeable = mainParsed.interchangeable;
    mistakeWrong = mainParsed.mistakeWrong;
    mistakeFix = mainParsed.mistakeFix;
    mistakeWhy = mainParsed.mistakeWhy;
    scopeNote = mainParsed.scopeNote;
    sources = mainParsed.sources;

    if (subBlock.length > 0) {
      const subTitle = subBlock[0].trim();
      const subParsed = parseSectionLines(subBlock.slice(1));
      if (subParsed.sources && !sources) {
        sources = subParsed.sources;
      }
      subSection = {
        title: subTitle,
        howToChoose: subParsed.howToChoose,
        formation: subParsed.formation,
        conditionsAndLimits: subParsed.conditionsAndLimits,
        examples: subParsed.examples,
        interchangeable: subParsed.interchangeable,
        mistakeWrong: subParsed.mistakeWrong,
        mistakeFix: subParsed.mistakeFix,
        mistakeWhy: subParsed.mistakeWhy,
      };
    }

    items.push({
      id,
      title,
      genkiAnchors,
      patterns,
      howToChoose,
      comparisonTable,
      formation,
      conditionsAndLimits,
      examples,
      interchangeable,
      mistakeWrong,
      mistakeFix,
      mistakeWhy,
      scopeNote,
      subSection,
      sources,
    });
  }

  return items;
}

function buildDataset(): GenkiDataset {
  const lines1 = readLines(FILE1);
  const lines2 = readLines(FILE2);

  // Locate major section anchors in File 1
  const idxSec1 = lines1.findIndex((l) => l.startsWith('1. Phạm vi'));
  const idxSec2 = lines1.findIndex((l) => l.startsWith('2. Cách tra nhanh'));
  const idxSec3 = lines1.findIndex((l) => l.startsWith('3. Bản đồ 12 nhóm'));
  const idxSec4 = lines1.findIndex((l) => l.startsWith('4. Tầng 1'));
  const idxSec42 = lines1.findIndex((l) => l.startsWith('4.2. '));
  const idxSec43 = lines1.findIndex((l) => l.startsWith('4.3. '));
  const idxSec44 = lines1.findIndex((l) => l.startsWith('4.4. '));
  const idxSec45 = lines1.findIndex((l) => l.startsWith('4.5. '));
  const idxSec5 = lines1.findIndex((l) => l.startsWith('5. Những điểm sửa'));
  const idxSec6 = lines1.findIndex((l) => l.startsWith('6. Sổ tra theo bài'));
  const idxSec7 = lines1.findIndex((l) => l.startsWith('7. Nguồn và quy ước'));
  const idxA1 = lines1.findIndex((l) => l.startsWith('A1 — GENKI I'));
  const idxA2 = lines1.findIndex((l) => l.startsWith('A2 — GENKI II'));
  const idxB = lines1.findIndex((l) => l.startsWith('B — SUPPLEMENTARY GRAMMAR'));
  const idxB1 = lines1.findIndex((l, i) => i > idxB && l.startsWith('1. Các mức xác nhận'));
  const idxB2 = lines1.findIndex((l, i) => i > idxB && l.startsWith('2. Danh mục và đường dẫn nhanh'));
  const idxB3 = lines1.findIndex((l, i) => i > idxB && l.startsWith('3. Hồ sơ bổ sung'));
  const idxB4 = lines1.findIndex((l, i) => i > idxB && l.startsWith('4. Các chi tiết thuộc A'));
  const idxB5 = lines1.findIndex((l, i) => i > idxB && l.startsWith('5. Bảng phủ nguồn E/U/C'));
  const idxB6 = lines1.findIndex((l, i) => i > idxB && l.startsWith('6. Điều kiện để xác nhận B'));
  const idxB7 = lines1.findIndex((l, i) => i > idxB && l.startsWith('7. Nguồn tham chiếu của B'));
  const idxC = lines1.findIndex((l) => l.startsWith('C — CROSS-REFERENCE & CONTRAST'));
  const idxCList = lines1.findIndex((l, i) => i > idxC && l.startsWith('Danh mục nhóm đối chiếu'));
  const idxCSrc = lines1.findIndex((l, i) => i > idxC && l.startsWith('Nguồn tham khảo của phần C'));

  // 1. Scope table
  const scopeTableStart = lines1.findIndex((l, i) => i > idxSec1 && l.trim() === 'Phạm vi');
  const scopeTableEnd = lines1.findIndex(
    (l, i) => i > scopeTableStart && l.startsWith('Nhà xuất bản xác nhận')
  );
  const scopeTable = parseTabTable(lines1.slice(scopeTableStart, scopeTableEnd), 3);
  const scopeRows: ScopeSummaryRow[] = scopeTable.rows.map((r) => ({
    scope: r[0],
    content: r[1],
    status: r[2],
  }));

  // 2. Quick guide
  const quickGuideLines = lines1
    .slice(idxSec2 + 1, idxSec3)
    .map((l) => l.trim())
    .filter(Boolean);
  const quickGuideIntro = quickGuideLines[0] || '';
  const quickGuideSteps = quickGuideLines.filter((l) => /^\d+\.\s+/.test(l)).map((l) => l.replace(/^\d+\.\s+/, ''));
  const quickGuideTip = quickGuideLines[quickGuideLines.length - 1] || '';

  // 3. 12 Functional Groups
  const fgTableStart = lines1.findIndex((l, i) => i > idxSec3 && l.startsWith('Nhóm và câu hỏi'));
  const fgTableEnd = lines1.findIndex((l, i) => i > fgTableStart && l.startsWith('Mỗi mục A có một nhóm chính'));
  const fgRawLines = lines1.slice(fgTableStart, fgTableEnd);
  // Group rows in this table have a second line inside col 1 (question) and col 3 (C refs)
  const functionalGroups: FunctionalGroup[] = [];
  {
    const cells: string[] = [];
    let cur = '';
    for (const raw of fgRawLines) {
      if (raw.trim() === '') continue;
      if (raw.startsWith('\t')) {
        if (cur) cells.push(cur.trim());
        cur = raw.replace(/^\t+/, '');
      } else if (/^\d{2}\s+—\s+/.test(raw.trim()) || raw.trim() === 'Nhóm và câu hỏi định hướng') {
        if (cur) cells.push(cur.trim());
        cur = raw.trim();
      } else {
        cur = cur ? `${cur}\n${raw.trim()}` : raw.trim();
      }
    }
    if (cur) cells.push(cur.trim());
    // cells[0..2] are headers; then triplets
    for (let k = 3; k + 2 < cells.length; k += 3) {
      const col1Lines = cells[k].split('\n');
      const titleLine = col1Lines[0] || '';
      const tm = titleLine.match(/^(\d{2})\s+—\s+(.+)$/);
      const id = tm ? tm[1] : String(functionalGroups.length + 1).padStart(2, '0');
      const title = tm ? tm[2] : titleLine;
      const guidingQuestion = col1Lines.slice(1).join(' ');
      const clusters = cells[k + 1];
      const col3Lines = cells[k + 2].split('\n');
      const aCountNote = col3Lines[0] || '';
      const contrastRefs = extractCodes(cells[k + 2], /C\d{2}/g);
      functionalGroups.push({
        id,
        title,
        guidingQuestion,
        clusters,
        aCountNote,
        contrastRefs,
      });
    }
  }
  const functionalGroupsNote = lines1
    .slice(fgTableEnd, idxSec4)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');

  // Cross-group tags from File 2
  const crossGroupTags: CrossGroupTag[] = [];
  {
    const tagStart = lines2.findIndex((l) => l.trim() === 'Các nhãn chạy xuyên nhóm');
    const tagEnd = lines2.findIndex((l, i) => i > tagStart && l.startsWith('4 Phạm vi A'));
    if (tagStart >= 0 && tagEnd > tagStart) {
      const tTable = parseTabTable(lines2.slice(tagStart + 1, tagEnd), 3);
      tTable.rows.forEach((r, idx) => {
        crossGroupTags.push({
          id: `tag-${idx + 1}`,
          label: r[0],
          aRefs: extractCodes(r[1], /A-L\d{2}-\d{2}/g),
          note: r[2],
        });
      });
    }
  }

  // 4. Tier 1 Morphology Tables
  const sec41Lines = lines1.slice(idxSec4 + 2, idxSec42).map((l) => l.trim()).filter(Boolean);
  const parseMorphBlock = (
    id: string,
    code: string,
    startIdx: number,
    endIdx: number,
    numCols: number,
    headerFirstCol: string,
    noteStarter: string
  ): MorphologySection => {
    const title = lines1[startIdx].replace(/^4\.\d+\.\s*/, '').trim();
    const tblStart = lines1.findIndex((l, i) => i > startIdx && i < endIdx && l.trim() === headerFirstCol);
    const noteStart = lines1.findIndex((l, i) => i > tblStart && i < endIdx && l.trim().startsWith(noteStarter));
    const table = parseTabTable(lines1.slice(tblStart, noteStart), numCols);
    const note = lines1
      .slice(noteStart, endIdx)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ');
    return { id, code, title, table, note };
  };

  const morphologySections: MorphologySection[] = [
    {
      id: 'morph-4-1',
      code: '4.1',
      title: 'Ký hiệu và thuật ngữ',
      intro: sec41Lines[0] || '',
      note: sec41Lines.slice(1).join(' '),
    },
    parseMorphBlock('morph-4-2', '4.2', idxSec42, idxSec43, 5, 'Loại', 'Dạng lịch sự'),
    parseMorphBlock('morph-4-3', '4.3', idxSec43, idxSec44, 4, 'Nhóm/đuôi từ điển', 'Không đoán nhóm'),
    parseMorphBlock('morph-4-4', '4.4', idxSec44, idxSec45, 5, 'Từ gốc', 'Với N/Aな'),
    parseMorphBlock('morph-4-5', '4.5', idxSec45, idxSec5, 4, 'Mẫu phía sau', 'Hai cột cuối'),
  ];

  // 5-sentence table from File 2
  let fiveSentenceTable: TableBlock = { headers: [], rows: [] };
  {
    const fsStart = lines2.findIndex((l) => l.trim() === 'Đọc năm câu trước khi nhìn đuôi');
    const fsEnd = lines2.findIndex((l, i) => i > fsStart && l.startsWith('Nguồn đối chiếu:'));
    if (fsStart >= 0 && fsEnd > fsStart) {
      fiveSentenceTable = parseTabTable(lines2.slice(fsStart + 1, fsEnd), 3);
    }
  }

  // 5. Updates and corrections
  const updatesAndCorrections = lines1
    .slice(idxSec5 + 1, idxSec6)
    .map((l) => l.trim())
    .filter(Boolean);

  // 6. Lesson Index
  const lTblStart = lines1.findIndex((l, i) => i > idxSec6 && l.trim() === 'Bài');
  const lTblEnd = lines1.findIndex((l, i) => i > lTblStart && l.startsWith('Mức khó 1/2/3'));
  const lTable = parseTabTable(lines1.slice(lTblStart, lTblEnd), 3);
  const lessonIndex: LessonIndexRow[] = lTable.rows.map((r) => {
    const lm = r[0].match(/^(GENKI I{1,2})\s+—\s+L(\d{2})$/);
    return {
      book: (lm ? lm[1] : 'GENKI I') as GrammarBook,
      lesson: lm ? parseInt(lm[2], 10) : 1,
      label: r[0],
      count: parseInt(r[1], 10) || 0,
      codeRange: r[2],
    };
  });
  const difficultyNote = lines1
    .slice(lTblEnd, idxSec7)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');

  // 7. Overview sources
  const sec7Lines = lines1.slice(idxSec7 + 1, idxA1).map((l) => l.trim()).filter(Boolean);
  const overviewSources: SourceEntry[] = [];
  const overviewSourceNotes: string[] = [];
  for (const l of sec7Lines) {
    const parsed = parseSourceLine(l);
    if (parsed) overviewSources.push(parsed);
    else overviewSourceNotes.push(l);
  }

  // A1 & A2
  const grammarA = [
    ...parseGrammarASection(lines1.slice(idxA1, idxA2)),
    ...parseGrammarASection(lines1.slice(idxA2, idxB)),
  ];

  // B Section
  const bIntroLines = lines1.slice(idxB + 2, idxB1).map((l) => l.trim()).filter(Boolean);
  const grammarBVerificationLevels = lines1
    .slice(idxB1 + 1, idxB2)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('* '))
    .map((l) => {
      const clean = l.replace(/^\*\s+/, '');
      const colonIdx = clean.indexOf(':');
      return {
        label: colonIdx > 0 ? clean.slice(0, colonIdx).trim() : clean,
        description: colonIdx > 0 ? clean.slice(colonIdx + 1).trim() : '',
      };
    });

  const canonicalB = parseGrammarBProfiles(lines1.slice(idxB3, idxB4));
  const extraL08B = parseFile2Lesson08B(lines2);
  // Merge and sort by lesson then id
  const grammarB = [...canonicalB, ...extraL08B].sort((a, b) => {
    if (a.lesson !== b.lesson) return a.lesson - b.lesson;
    return a.id.localeCompare(b.id);
  });

  // B Section 4: Belongs to A
  const b4Table = parseTabTable(lines1.slice(idxB4 + 1, idxB5), 3);
  const belongsToA: BelongsToARow[] = b4Table.rows.map((r) => ({
    point: r[0],
    location: r[1],
    meaning: r[2],
  }));

  // B Section 5: Coverage matrix
  const covTblStart = lines1.findIndex((l, i) => i > idxB5 && l.trim() === 'Bài');
  const covTblEnd = lines1.findIndex((l, i) => i > covTblStart && l.startsWith('Nguồn của bảng:'));
  const coverageLegend = lines1
    .slice(idxB5 + 1, covTblStart)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');
  const covTable = parseTabTable(lines1.slice(covTblStart, covTblEnd), 4);
  const coverageRows: CoverageRow[] = covTable.rows.map((r) => {
    const lm = r[0].match(/^L(\d{2})$/);
    return {
      lessonLabel: r[0],
      lessonNum: lm ? parseInt(lm[1], 10) : null,
      expressionNotes: r[1],
      usefulExpressions: r[2],
      cultureNotes: r[3],
    };
  });
  const coverageFooter = lines1
    .slice(covTblEnd, idxB6)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');

  // B Section 6 & 7
  const bVerificationConditions = lines1
    .slice(idxB6 + 1, idxB7)
    .map((l) => l.trim())
    .filter(Boolean);
  const bSources = lines1
    .slice(idxB7 + 1, idxC)
    .map((l) => parseSourceLine(l.trim()))
    .filter((x): x is SourceEntry => x !== null);

  // C Section
  const cHeaderLines = lines1.slice(idxC + 2, idxCList).map((l) => l.trim()).filter(Boolean);
  const contrastCIntro = cHeaderLines.slice(0, 2).join(' ');
  const contrastCNote = cHeaderLines.slice(2).join(' ');

  // C body starts after the 30-line TOC list
  const cBodyStart = idxCList + 31;
  const contrastC = parseContrastCBody(lines1.slice(cBodyStart, idxCSrc));

  const cSources = lines1
    .slice(idxCSrc + 1)
    .map((l) => parseSourceLine(l.trim()))
    .filter((x): x is SourceEntry => x !== null);

  return {
    meta: {
      title: 'GENKI I & II — Master Grammar Map & Contrast Reference',
      subtitle: 'Third Edition · Tài liệu tra cứu và đối chiếu ngữ pháp tiếng Nhật',
      compiledDate: '29/11/2026',
      goal: lines1[3]?.trim() || '',
      scopeIntro: lines1[5]?.trim() || '',
      scopeFooter: lines1[scopeTableEnd]?.trim() || '',
    },
    scopeRows,
    quickGuideIntro,
    quickGuideSteps,
    quickGuideTip,
    functionalGroups,
    functionalGroupsNote,
    crossGroupTags,
    morphologySections,
    fiveSentenceTable,
    updatesAndCorrections,
    lessonIndex,
    difficultyNote,
    overviewSources,
    overviewSourcesNote: overviewSourceNotes.join(' '),
    grammarA,
    grammarBIntro: bIntroLines[0] || '',
    grammarBNote: bIntroLines.slice(1).join(' '),
    grammarBVerificationLevels,
    grammarB,
    belongsToA,
    coverageLegend,
    coverageRows,
    coverageFooter,
    bVerificationConditions,
    bSources,
    contrastCIntro,
    contrastCNote,
    contrastC,
    cSources,
  };
}

const dataset = buildDataset();

// Strict integrity checks before writing JSON
if (dataset.grammarA.length !== 137) {
  throw new Error(`Expected 137 A items, got ${dataset.grammarA.length}`);
}
if (dataset.contrastC.length !== 30) {
  throw new Error(`Expected 30 C items, got ${dataset.contrastC.length}`);
}
if (dataset.functionalGroups.length !== 12) {
  throw new Error(`Expected 12 functional groups, got ${dataset.functionalGroups.length}`);
}
if (dataset.lessonIndex.length !== 23) {
  throw new Error(`Expected 23 lesson index rows, got ${dataset.lessonIndex.length}`);
}
if (dataset.coverageRows.length !== 24) {
  throw new Error(`Expected 24 coverage rows, got ${dataset.coverageRows.length}`);
}

const outPath = path.resolve(process.cwd(), 'src/data/genkiDataset.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2), 'utf8');

console.log('Generated src/data/genkiDataset.json successfully:');
console.log({
  grammarA: dataset.grammarA.length,
  genkiI: dataset.grammarA.filter((x) => x.book === 'GENKI I').length,
  genkiII: dataset.grammarA.filter((x) => x.book === 'GENKI II').length,
  grammarB: dataset.grammarB.length,
  canonicalB: dataset.grammarB.filter((x) => !x.extendedFromSecondary).length,
  extendedL08B: dataset.grammarB.filter((x) => x.extendedFromSecondary).length,
  contrastC: dataset.contrastC.length,
  cWithTable: dataset.contrastC.filter((x) => x.comparisonTable).length,
  c22SubSection: Boolean(dataset.contrastC.find((x) => x.id === 'C22')?.subSection),
  functionalGroups: dataset.functionalGroups.length,
  crossGroupTags: dataset.crossGroupTags.length,
  morphologySections: dataset.morphologySections.length,
  coverageRows: dataset.coverageRows.length,
  cSources: dataset.cSources.length,
});
