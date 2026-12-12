export const PDF_IMPORT_MAX_BYTES = 10 * 1024 * 1024;
export const PDF_IMPORT_MAX_PAGES = 50;
export const PDF_IMPORT_MAX_ROWS = 1000;

export interface PdfProductRow {
  rowId: string;
  sourcePage: number;
  name: string;
  sku: string;
  barcode: string;
  price: string;
  quantity: string;
  category: string;
}

interface PdfTextItem {
  str?: string;
  width?: number;
  height?: number;
  transform?: number[];
}

interface PositionedText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

type Field = keyof Omit<PdfProductRow, 'rowId' | 'sourcePage'>;

const FIELD_PATTERNS: Array<[Field, RegExp]> = [
  ['barcode', /\bbar\s*code\b|بار\s*كود|الباركود|باركود/i],
  ['sku', /\bsku\b|كود\s*(?:المنتج|الصنف)|رقم\s*الصنف|رمز\s*المنتج/i],
  ['quantity', /\bqty\b|\bquantity\b|\bstock\b|الكمية|كمية|المخزون|رصيد/i],
  ['price', /\bprice\b|\bsell\b|سعر\s*(?:البيع)?|السعر|القيمة/i],
  ['category', /\bcategory\b|التصنيف|الفئة|القسم/i],
  ['name', /\bproduct\b|\bname\b|المنتج|اسم\s*المنتج|الصنف|الوصف/i],
];

export function normalizePdfDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
}

export function normalizeProductCode(value: string) {
  return normalizePdfDigits(value).normalize('NFKC').trim().replace(/\s+/g, '').toLocaleUpperCase('en');
}

function normalizedText(value: string) {
  return normalizePdfDigits(value)
    .normalize('NFKC')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('ar');
}

function getField(value: string): Field | undefined {
  const text = normalizedText(value);
  return FIELD_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0];
}

export function parsePdfNumber(value: string) {
  let normalized = normalizePdfDigits(value).replace(/[٬،]/g, ',').replace(/٫/g, '.').trim();
  normalized = normalized.replace(/[^0-9.,+\-]/g, '');
  if (!normalized) return '';

  const comma = normalized.lastIndexOf(',');
  const dot = normalized.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    normalized = comma > dot
      ? normalized.replace(/\./g, '').replace(',', '.')
      : normalized.replace(/,/g, '');
  } else if (comma >= 0) {
    const decimals = normalized.length - comma - 1;
    normalized = decimals > 0 && decimals <= 2
      ? normalized.replace(',', '.')
      : normalized.replace(/,/g, '');
  }

  const number = Number(normalized);
  return Number.isFinite(number) ? String(number) : '';
}

function positionItems(items: PdfTextItem[]): PositionedText[] {
  return items
    .map((item) => ({
      // PDF text extractors can return Arabic presentation-form glyphs. NFKC
      // restores their logical Unicode characters for matching and storage.
      text: (item.str || '').normalize('NFKC').trim(),
      x: Number(item.transform?.[4] || 0),
      y: Number(item.transform?.[5] || 0),
      width: Number(item.width || 0),
      height: Number(item.height || 0),
    }))
    .filter((item) => item.text.length > 0);
}

function groupLines(items: PositionedText[]) {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Array<{ y: number; items: PositionedText[] }> = [];

  for (const item of sorted) {
    const tolerance = Math.max(2.5, item.height * 0.3);
    let line = lines.find((candidate) => Math.abs(candidate.y - item.y) <= tolerance);
    if (!line) {
      line = { y: item.y, items: [] };
      lines.push(line);
    }
    line.items.push(item);
  }

  return lines
    .map((line) => ({ ...line, items: line.items.sort((a, b) => a.x - b.x) }))
    .sort((a, b) => b.y - a.y);
}

function detectColumns(items: PositionedText[]) {
  const columns = new Map<Field, number[]>();
  for (const item of items) {
    const field = getField(item.text);
    if (!field) continue;
    const centers = columns.get(field) || [];
    centers.push(item.x + item.width / 2);
    columns.set(field, centers);
  }
  return new Map<Field, number>(
    Array.from(columns, ([field, centers]) => [field, centers.reduce((sum, value) => sum + value, 0) / centers.length]),
  );
}

function parseRowWithColumns(items: PositionedText[], columns: Map<Field, number>): Omit<PdfProductRow, 'rowId' | 'sourcePage'> {
  const cells: Record<Field, string[]> = {
    name: [], sku: [], barcode: [], price: [], quantity: [], category: [],
  };
  const centers = Array.from(columns.entries());

  for (const item of items) {
    if (getField(item.text)) continue;
    const center = item.x + item.width / 2;
    const closest = centers.reduce<{ field: Field; distance: number } | null>((best, [field, columnCenter]) => {
      const distance = Math.abs(center - columnCenter);
      return !best || distance < best.distance ? { field, distance } : best;
    }, null);
    if (closest) cells[closest.field].push(item.text);
  }

  const joined = (field: Field) => cells[field].join(' ').replace(/\s+/g, ' ').trim();
  return {
    name: joined('name'),
    sku: joined('sku'),
    barcode: joined('barcode'),
    price: parsePdfNumber(joined('price')),
    quantity: parsePdfNumber(joined('quantity')),
    category: joined('category'),
  };
}

function parseRowWithoutColumns(items: PositionedText[]): Omit<PdfProductRow, 'rowId' | 'sourcePage'> {
  const numericItems = items
    .map((item) => ({ item, value: parsePdfNumber(item.text) }))
    .filter((entry) => entry.value !== '' && /^(?:[\s$€£¥ر.ججنيه]*)[+-]?[0-9][0-9.,٫٬]*(?:[\s$€£¥ر.ججنيه]*)$/i.test(normalizePdfDigits(entry.item.text)));
  const barcodeItem = numericItems.find((entry) => normalizePdfDigits(entry.item.text).replace(/\D/g, '').length >= 8);
  const valueItems = numericItems.filter((entry) => entry !== barcodeItem);
  const textItems = items.filter((item) => !numericItems.some((entry) => entry.item === item));
  let name = textItems.map((item) => item.text).join(' ').trim();
  let price = '';
  let quantity = '';
  const barcode = barcodeItem ? normalizePdfDigits(barcodeItem.item.text).replace(/\D/g, '') : '';

  if (valueItems.length >= 2) {
    const numericByPosition = [...valueItems].sort((a, b) => a.item.x - b.item.x);
    const quantityCandidate = normalizePdfDigits(numericByPosition[0].item.text).replace(/[^0-9]/g, '');
    const priceCandidate = numericByPosition[1].value;
    if (quantityCandidate && Number.isSafeInteger(Number(quantityCandidate))) quantity = quantityCandidate;
    price = priceCandidate;
    const lastNumericX = numericByPosition[numericByPosition.length - 1].item.x;
    const rightSideName = textItems.filter((item) => item.x > lastNumericX).map((item) => item.text).join(' ').trim();
    if (rightSideName) name = rightSideName;
  } else if (valueItems.length === 1 && /[.,٫٬،]|[$€£¥]|جنيه|ر\.ج/i.test(valueItems[0].item.text)) {
    price = valueItems[0].value;
  }

  const cleanedName = name
    .replace(/\b(?:page|صفحة)\s*\d+\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return { name: cleanedName, sku: '', barcode, price, quantity, category: '' };
}

function isLikelyHeader(items: PositionedText[]) {
  const fields = new Set(items.map((item) => getField(item.text)).filter(Boolean));
  return fields.has('name') && (fields.has('quantity') || fields.has('price') || fields.has('sku') || fields.has('barcode'));
}

export function extractProductsFromPageText(items: PdfTextItem[], page: number, idPrefix: string): PdfProductRow[] {
  const positioned = positionItems(items);
  const lines = groupLines(positioned);
  const rows: PdfProductRow[] = [];
  let columns = new Map<Field, number>();
  let headerFound = false;

  for (const line of lines) {
    if (isLikelyHeader(line.items)) {
      columns = detectColumns(line.items);
      headerFound = true;
      continue;
    }

    const containsText = line.items.some((item) => /[A-Za-z\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/.test(item.text));
    const hasCodes = line.items.some((item) => /[A-Z0-9]{4,}/i.test(item.text));
    if (!containsText && !hasCodes) continue;

    const extracted = headerFound && columns.size > 0
      ? parseRowWithColumns(line.items, columns)
      : parseRowWithoutColumns(line.items);
    const name = extracted.name.trim();
    if (!name || normalizedText(name).length < 2) continue;

    const isOnlyHeadingOrFooter = FIELD_PATTERNS.some(([, pattern]) => pattern.test(normalizedText(name)))
      || /^(?:page|صفحة)\s*\d+$/i.test(name);
    if (isOnlyHeadingOrFooter) continue;

    rows.push({
      rowId: `${idPrefix}-${page}-${rows.length + 1}`,
      sourcePage: page,
      ...extracted,
      name,
    });
  }

  return rows;
}
