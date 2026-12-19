import { MAX_INTAKE_ITEMS } from '@/lib/draft-intake';
import { readArchive } from './archive';

function elements(node: Document | Element, name: string) {
  return Array.from(node.getElementsByTagNameNS('*', name));
}

function cellText(node: Element) {
  return elements(node, 't').map(part => part.textContent).join('');
}

export async function readWorkbook(file: File, language: string): Promise<string[][]> {
  const pl = language === 'pl';
  const invalid = new Error(pl
    ? 'Nie można odczytać pierwszego arkusza XLSX. Zapisz go jako CSV.'
    : 'Cannot read the first XLSX worksheet. Save it as CSV.');
  const valuesOnly = new Error(pl
    ? 'Zapisz arkusz bez makr i zastąp formuły wartościami.'
    : 'Save the workbook without macros and replace formulas with values.');
  const files = await readArchive(file, 'workbook').catch(() => { throw invalid; });
  if (/macroEnabled/i.test(new TextDecoder().decode(files.get('[Content_Types].xml')))) throw valuesOnly;
  const xml = (path: string) => {
    const bytes = files.get(path);
    if (!bytes) throw invalid;
    const source = new TextDecoder().decode(bytes);
    if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw invalid;
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (doc.querySelector('parsererror')) throw invalid;
    return doc;
  };

  // The first tab need not be sheet1.xml when tabs have been moved or deleted.
  const first = elements(xml('xl/workbook.xml'), 'sheet')[0]?.getAttribute('r:id');
  const rels = elements(xml('xl/_rels/workbook.xml.rels'), 'Relationship');
  const target = rels.find(rel => first && rel.getAttribute('Id') === first)?.getAttribute('Target');
  if (!target || !/^(?:\/xl\/)?worksheets\/[\w.-]+\.xml$/i.test(target)) throw invalid;
  const sheet = xml(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
  const shared = files.has('xl/sharedStrings.xml')
    ? elements(xml('xl/sharedStrings.xml'), 'si').map(cellText) : [];
  const rows: string[][] = [];
  let characters = 0;
  for (const row of elements(sheet, 'row')) {
    const values: string[] = [];
    for (const cell of elements(row, 'c')) {
      if (elements(cell, 'f').length || cell.getAttribute('t') === 'e') throw valuesOnly;
      const type = cell.getAttribute('t');
      const raw = elements(cell, 'v')[0]?.textContent ?? '';
      const text = type === 'inlineStr' ? cellText(cell) : type === 's' && raw ? shared[Number(raw)] : raw;
      if (text === undefined) throw invalid;
      // A tiny worksheet can reference the same large shared string many times.
      characters += text.length;
      if (characters > 2 * 1024 * 1024) throw invalid;
      const ref = cell.getAttribute('r');
      const letters = ref?.match(/^([A-Z]{1,3})\d+$/)?.[1];
      if (ref && !letters) throw invalid;
      const column = letters
        ? [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1
        : values.length;
      if (column >= 16384 || values[column] !== undefined) throw invalid;
      values[column] = text.trim();
    }
    if (values.some(Boolean)) rows.push(values);
    if (rows.length > MAX_INTAKE_ITEMS + 1) break;
  }
  return rows;
}
