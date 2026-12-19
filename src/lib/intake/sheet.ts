import Papa from 'papaparse';
import { normalizeCurrency, resolveCurrency } from '@/lib/currency';
import { MAX_INTAKE_ITEMS, supplierPriceWarning, type IntakeRow } from '@/lib/draft-intake';
import { publicSource } from './feed';
import { readWorkbook } from './workbook';

export const MAX_SHEET_BYTES = 2 * 1024 * 1024;
export interface SheetItem {
  title: string;
  description: string;
  price: string;
  currency: string;
  key: string;
  sku?: string;
  price_review?: IntakeRow['price_review'];
  fieldWarnings?: IntakeRow['fieldWarnings'];
  photos: string[];
  warnings: string[];
}

const aliases = {
  sku: ['sku', 'code', 'kod', 'kodproduktu'],
  id: ['id', 'productid', 'idproduktu'],
  folder: ['folder', 'photofolder', 'folderzdjec'],
  title: ['title', 'name', 'productname', 'product', 'tytul', 'nazwa', 'nazwaproduktu', 'produkt'],
  description: ['description', 'opis', 'opisproduktu'],
  notes: ['notes', 'note', 'details', 'uwagi', 'notatki', 'szczegoly'],
  condition: ['condition', 'stan', 'stanproduktu'],
  parts: ['parts', 'accessories', 'czesci', 'akcesoria'],
  variant: ['variant', 'variation', 'wariant', 'wersja'],
  color: ['color', 'colour', 'kolor'],
  size: ['size', 'rozmiar'],
  price: ['price', 'unitprice', 'saleprice', 'cena', 'cenajednostkowa', 'cenasprzedazy'],
  currency: ['currency', 'currencycode', 'waluta'],
  updated: ['updatedat', 'updated', 'lastupdated', 'priceupdatedat', 'pricedate', 'dataaktualizacji', 'dataceny'],
  stale: ['stale', 'pricestale', 'staleprice', 'nieaktualna', 'nieaktualnacena'],
  photos: ['photos', 'photo', 'image', 'images', 'photourl', 'photourls', 'imageurl', 'imageurls',
    'imagelink', 'imagesrc', 'zdjecie', 'zdjecia', 'urlzdjecia', 'linkdozdjecia'],
};
type Field = keyof typeof aliases;
type Row = [string, unknown][];
const fields = new Map<string, Field>();
for (const [field, names] of Object.entries(aliases)) {
  for (const name of names) fields.set(name, field as Field);
}

function mapRow(row: Row, fallback: string, pl: boolean): SheetItem {
  const data: Partial<Record<Field, string>> = {};
  const warnings = new Set<string>();
  const photos: string[] = [];
  for (const [name, raw] of row) {
    const header = name.toLowerCase().normalize('NFD').replace(/ł/g, 'l').replace(/[^a-z0-9]/g, '');
    const field = fields.get(header) || (fields.get(header.replace(/\d{1,2}$/, '')) === 'photos' ? 'photos' : undefined);
    if (!field || raw == null || raw === '') continue;
    if (field === 'photos') {
      const refs = typeof raw === 'string' ? raw.split(/[|;\n]/, 11) : Array.isArray(raw) ? raw : [raw];
      if (refs.length + photos.length > 10) throw new Error(pl
        ? 'Maksymalnie 10 zdjęć na przedmiot.' : 'Use up to 10 photos per item.');
      for (const ref of refs) {
        const path = typeof ref === 'string' ? ref.trim().replace(/\\/g, '/') : '';
        const relative = !/^[/=]/.test(path) && !path.includes(':') && !path.split('/').includes('..');
        if (path && path.length <= 2048 && (relative || publicSource(path))) photos.push(path);
        else warnings.add(pl ? 'Sprawdź ścieżki i linki do zdjęć.' : 'Check photo paths and links.');
      }
      continue;
    }
    if (typeof raw === 'object' || String(raw).trim().startsWith('=')) {
      warnings.add(pl ? 'Pominięto formułę lub złożoną wartość.' : 'Skipped a formula or a nested value.');
      continue;
    }
    if (data[field]) throw new Error(pl
      ? 'Kilka kolumn pasuje do tego samego pola. Zostaw jedną.'
      : 'Multiple columns match the same field. Keep one of them.');
    data[field] = String(raw).trim();
  }
  const title = data.title || '';
  const description = [
    data.description,
    data.variant && (pl ? 'Wariant: ' : 'Variant: ') + data.variant,
    data.color && (pl ? 'Kolor: ' : 'Color: ') + data.color,
    data.size && (pl ? 'Rozmiar: ' : 'Size: ') + data.size,
    data.condition && (pl ? 'Stan: ' : 'Condition: ') + data.condition,
    data.parts && (pl ? 'Części: ' : 'Parts: ') + data.parts,
    data.notes,
  ].filter(Boolean).join('\n');
  const fieldWarnings: SheetItem['fieldWarnings'] = {};
  if (!title || title.length > 255) fieldWarnings.title = pl ? 'Sprawdź tytuł (1–255 znaków).' : 'Check title (1–255 characters).';
  if (!description || description.length > 10000) fieldWarnings.description = pl ? 'Sprawdź opis (1–10 000 znaków).' : 'Check details (1–10,000 characters).';

  const currency = normalizeCurrency(data.currency);
  let price = (data.price || '').replace(',', '.');
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(price)) {
    price = '';
    fieldWarnings.price = pl ? 'Brak ceny lub błędna cena.' : 'Missing or invalid price.';
  }
  if (!currency) {
    if (data.currency) price = '';
    fieldWarnings.currency = pl ? 'Brak lub nieobsługiwana waluta. Sprawdź cenę i walutę.' : 'Missing or unsupported currency. Check price and currency.';
  }
  let price_review: SheetItem['price_review'];
  if (price) {
    const updated = Date.parse(data.updated || '');
    if (/^(1|true|yes|tak|stale)$/i.test(data.stale || '')
      || (data.updated && (!Number.isFinite(updated) || updated > Date.now() || Date.now() - updated > 30 * 86400000))) {
      price_review = { as_of: Number.isFinite(updated) ? new Date(updated).toISOString().slice(0, 10) : null };
      fieldWarnings.price = supplierPriceWarning(price_review, pl ? 'pl' : 'en');
    }
  }
  return {
    title, description, price, currency: currency || fallback,
    key: data.folder || data.sku || data.id || '', sku: data.sku,
    photos, price_review, fieldWarnings, warnings: [...warnings, ...Object.values(fieldWarnings)],
  };
}

export async function readSheet(file: File, currency: string, language: string): Promise<SheetItem[]> {
  const pl = language === 'pl';
  const invalid = new Error(pl
    ? 'Sprawdź nagłówki i wiersze pliku CSV, XLSX lub tablicy JSON.'
    : 'Check the headers and rows in your CSV, XLSX or JSON array.');
  const limit = new Error(pl ? 'Podziel plik na grupy do 10 przedmiotów.' : 'Split the file into groups of up to 10 items.');
  if (file.size > MAX_SHEET_BYTES) throw new Error(pl ? 'Plik może mieć do 2 MiB.' : 'The maximum file size is 2 MiB.');
  if (!file.size) throw invalid;
  const ext = file.name.split('.').pop()?.toLowerCase();
  const rows: Row[] = [];
  if (ext === 'json') {
    let items: unknown;
    try { items = JSON.parse(await file.text()); } catch { throw invalid; }
    if (!Array.isArray(items)) throw invalid;
    if (items.length > MAX_INTAKE_ITEMS) throw limit;
    for (const item of items) {
      if (!item || Array.isArray(item) || typeof item !== 'object') throw invalid;
      rows.push(Object.entries(item));
    }
  } else {
    let table: string[][] = [];
    if (ext === 'xlsx') {
      table = await readWorkbook(file, language);
    } else if (ext === 'csv' || ext === 'tsv') {
      // Papa's preview limit counts blank lines and can silently omit later items.
      Papa.parse<string[]>(await file.text(), {
        delimitersToGuess: [',', ';', '\t'], skipEmptyLines: true,
        step: ({ data, errors }) => {
          if (errors.some(error => error.type !== 'Delimiter') || data.length > 16384) throw invalid;
          if (table.length > MAX_INTAKE_ITEMS) throw limit;
          table.push(data);
        },
      });
    } else throw invalid;
    const [headers, ...records] = table;
    if (records.length > MAX_INTAKE_ITEMS) throw limit;
    for (const record of records) {
      if (record.some((value, i) => value && !headers[i]?.trim())) throw invalid;
      rows.push(Object.entries(record).map(([i, value]) => [headers[Number(i)] || '', value]));
    }
  }
  if (!rows.length) throw invalid;
  const items = rows.map(row => mapRow(row, resolveCurrency(currency, language), pl));
  if (!items.some(item => item.title || item.description || item.key || item.price || item.photos.length)) throw invalid;
  return items;
}
