/**
 * MVC Service Layer — Multi-Sheet Excel & CSV Parser
 * Reads 200k-row workbooks in chunks, auto-detects header rows across tabs,
 * aligns items into pharmacy categories, and computes KES price positioning.
 */
import * as XLSX from 'xlsx';
import {
  HERO_IMAGE_URL,
  INITIAL_PRODUCTS,
} from '../models/catalogModel';
import {
  computeNourishPricePositioning,
  generateSafeId,
  sanitizeText,
} from '../models/pricingModel';
import {
  ImportedProductInput,
  InternalPricingRecord,
  Product,
  ProductCategory,
} from '../models/types';

/** Maps raw category labels, sheet names, or product keywords to storefront categories. */
function matchCategoryKeyword(text: string): ProductCategory | null {
  const val = text.toLowerCase();
  if (!val.trim()) return null;

  if (
    /\b(kid|kids|child|children|baby|infant|toddler|pediatric|paediatric|junior|gripe|teething|diaper|nappy|pampers|huggies|calpol|infacol)\b/.test(
      val,
    )
  ) {
    return 'kids';
  }

  if (
    /\b(beauty|skin|skincare|cosmetic|derma|serum|cleanser|moisturizer|moisturiser|sunscreen|spf|lotion|toner|micellar|niacinamide|retinol|hyaluronic|ceramide|shampoo|conditioner|deodorant|perfume|makeup|lip balm|body butter|facial|acne|soap|wash|shower gel)\b/.test(
      val,
    )
  ) {
    return 'beauty';
  }

  if (
    /\b(supp|supplement|supplements|vitamin|vitamins|multivitamin|omega|fish oil|magnesium|zinc|probiotic|collagen|calcium|iron|folate|folic|b12|d3|ashwagandha|elderberry|nutrition|wellness|protein|biotin|coq10|glucosamine|turmeric)\b/.test(
      val,
    )
  ) {
    return 'supplements';
  }

  if (
    /\b(rx|prescription|pom|schedule\s*[234]|amoxicillin|augmentin|azithromycin|ciprofloxacin|metronidazole|doxycycline|cefixime|ceftriaxone|cefuroxime|atorvastatin|rosuvastatin|simvastatin|lisinopril|amlodipine|losartan|enalapril|metformin|glimepiride|insulin|salbutamol|prednisolone|omeprazole\s*40|pantoprazole|fluoxetine|sertraline|amitriptyline|warfarin|levothyroxine)\b/.test(
      val,
    )
  ) {
    return 'prescription';
  }

  if (
    /\b(medication|medicine|otc|tablet|capsule|syrup|pain|fever|headache|allergy|ibuprofen|paracetamol|panadol|cetirizine|loratadine|antacid|cough|flu|cold|nasal|antihistamine|ors|rehydration|antiseptic|bandage|plaster|first aid|lozenge)\b/.test(
      val,
    )
  ) {
    return 'medication';
  }

  return null;
}

export function classifyProductCategory(params: {
  rawCategory: string;
  sheetName: string;
  name: string;
  description: string;
  requiresRx: boolean;
}): ProductCategory {
  if (params.requiresRx) {
    const rawCatCheck = matchCategoryKeyword(params.rawCategory);
    if (rawCatCheck === 'kids') return 'kids';
    return 'prescription';
  }

  const fromCell = matchCategoryKeyword(params.rawCategory);
  if (fromCell) return fromCell;

  const fromSheet = matchCategoryKeyword(params.sheetName);
  if (fromSheet) return fromSheet;

  const fromName = matchCategoryKeyword(`${params.name} ${params.description}`);
  if (fromName) return fromName;

  return 'medication';
}

function parseNumericCell(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const cleaned = String(val ?? '').replace(/[^0-9.]/g, '');
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

interface ColumnIndexMap {
  headerRowIdx: number;
  nameIdx: number;
  brandIdx: number;
  catIdx: number;
  dosageIdx: number;
  priceIdx: number;
  regPriceIdx: number;
  regCostIdx: number;
  compAIdx: number;
  compBIdx: number;
  stockIdx: number;
  rxIdx: number;
  descIdx: number;
}

function detectHeaderRow(rows: unknown[][]): ColumnIndexMap | null {
  const maxScan = Math.min(rows.length, 15);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const headers = row.map((cell) => String(cell ?? '').trim().toLowerCase());
    const nonEmptyCount = headers.filter(Boolean).length;
    if (nonEmptyCount < 2) continue;

    const findIdx = (candidates: string[]): number => {
      for (const cand of candidates) {
        const idx = headers.findIndex((h) => h.includes(cand));
        if (idx !== -1) return idx;
      }
      return -1;
    };

    const nameIdx = findIdx([
      'medication',
      'product name',
      'item name',
      'drug',
      'product',
      'item',
      'name',
      'sku',
    ]);
    const priceIdx = findIdx([
      'system price',
      'selling price',
      'nourish price',
      'price',
      'retail',
    ]);
    const regPriceIdx = findIdx([
      'register price',
      'chain price',
      'chain register',
      'pos price',
    ]);
    const compAIdx = findIdx(['goodlife', 'competitor a', 'comp a']);
    const compBIdx = findIdx(['pharmaplus', 'competitor b', 'comp b']);
    const catIdx = findIdx([
      'category',
      'department',
      'sub-category',
      'subcategory',
      'group',
      'classification',
      'type',
    ]);

    // Ensure we didn't accidentally match a narrative notes/rules row
    if (
      nameIdx !== -1 &&
      (priceIdx !== -1 ||
        regPriceIdx !== -1 ||
        compAIdx !== -1 ||
        compBIdx !== -1 ||
        catIdx !== -1)
    ) {
      return {
        headerRowIdx: r,
        nameIdx,
        brandIdx: findIdx(['brand', 'manufacturer', 'supplier', 'lab', 'make']),
        catIdx,
        dosageIdx: findIdx(['dosage', 'strength', 'size', 'pack', 'unit']),
        priceIdx,
        regPriceIdx,
        regCostIdx: findIdx(['register cost', 'unit cost', 'cost']),
        compAIdx,
        compBIdx,
        stockIdx: findIdx(['stock', 'quantity', 'qty', 'inventory', 'soh']),
        rxIdx: findIdx(['rx', 'prescription', 'requiresrx', 'schedule', 'pom']),
        descIdx: findIdx(['description', 'notes', 'indication', 'details']),
      };
    }
  }
  return null;
}

export interface ParsedSpreadsheetResult {
  items: ImportedProductInput[];
  products: Product[];
  pricingRecords: InternalPricingRecord[];
  categoryCounts: Record<ProductCategory, number>;
  sheetsMatched: string[];
  marginRiskCount: number;
  totalRowsScanned: number;
}

/**
 * Parses multi-sheet .xlsx, .xls, or .csv pharmacy spreadsheets (including 200k-row sheets)
 * in non-blocking chunks, automatically aligning items into storefront categories and
 * applying Nourish & Bloom KES price positioning rules.
 */
export async function parseMedicationSpreadsheet(
  file: File,
  onProgress?: (processed: number, total: number) => void,
): Promise<ParsedSpreadsheetResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (workbook.SheetNames.length === 0) {
    throw new Error('The uploaded spreadsheet contains no sheets.');
  }

  const items: ImportedProductInput[] = [];
  const products: Product[] = [];
  const pricingRecords: InternalPricingRecord[] = [];
  const categoryCounts: Record<ProductCategory, number> = {
    beauty: 0,
    medication: 0,
    kids: 0,
    supplements: 0,
    prescription: 0,
  };
  const sheetsMatched: string[] = [];
  let marginRiskCount = 0;
  let totalRowsScanned = 0;

  const sheetWorkloads: Array<{
    sheetName: string;
    rows: unknown[][];
    cols: ColumnIndexMap;
  }> = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: '',
    });
    const cols = detectHeaderRow(rows);
    if (!cols) continue;
    sheetsMatched.push(sheetName);
    totalRowsScanned += Math.max(0, rows.length - cols.headerRowIdx - 1);
    sheetWorkloads.push({ sheetName, rows, cols });
  }

  if (sheetWorkloads.length === 0) {
    throw new Error(
      'Could not detect a Medication/Product table with Name and Price/Category columns in any sheet.',
    );
  }

  let processedCount = 0;
  const chunkSize = 2500;

  for (const { sheetName, rows, cols } of sheetWorkloads) {
    for (let i = cols.headerRowIdx + 1; i < rows.length; i++) {
      processedCount++;
      const row = rows[i];
      if (!Array.isArray(row)) continue;

      const rawName = String(row[cols.nameIdx] ?? '').trim();
      if (rawName.length < 2) continue;

      const name = sanitizeText(rawName, 120);
      const brand = sanitizeText(
        (cols.brandIdx !== -1 ? String(row[cols.brandIdx] ?? '').trim() : '') ||
          'Nourish & Bloom',
        80,
      );
      const dosageOrSize = sanitizeText(
        (cols.dosageIdx !== -1
          ? String(row[cols.dosageIdx] ?? '').trim()
          : '') || 'Standard Pack',
        80,
      );
      const rawCategory =
        cols.catIdx !== -1 ? String(row[cols.catIdx] ?? '').trim() : '';

      const rxRaw =
        cols.rxIdx !== -1
          ? String(row[cols.rxIdx] ?? '').trim().toLowerCase()
          : '';
      const explicitRx =
        rxRaw === 'yes' ||
        rxRaw === 'true' ||
        rxRaw === '1' ||
        rxRaw === 'rx' ||
        rxRaw === 'pom';

      const rawDesc =
        cols.descIdx !== -1 && cols.descIdx !== cols.nameIdx
          ? String(row[cols.descIdx] ?? '').trim()
          : '';

      const category = classifyProductCategory({
        rawCategory,
        sheetName,
        name,
        description: rawDesc,
        requiresRx: explicitRx,
      });

      const directPrice =
        cols.priceIdx !== -1 ? parseNumericCell(row[cols.priceIdx]) : undefined;
      const registerPrice =
        cols.regPriceIdx !== -1
          ? parseNumericCell(row[cols.regPriceIdx])
          : undefined;
      const registerCost =
        cols.regCostIdx !== -1
          ? parseNumericCell(row[cols.regCostIdx])
          : undefined;
      const goodlifePrice =
        cols.compAIdx !== -1 ? parseNumericCell(row[cols.compAIdx]) : undefined;
      const pharmaplusPrice =
        cols.compBIdx !== -1 ? parseNumericCell(row[cols.compBIdx]) : undefined;

      const pricing = computeNourishPricePositioning({
        registerPrice,
        registerCost,
        goodlifePrice,
        pharmaplusPrice,
        fallbackPrice: directPrice,
      });

      if (pricing.marginRisk) marginRiskCount++;

      const rawStock =
        cols.stockIdx !== -1 ? parseNumericCell(row[cols.stockIdx]) : undefined;
      const stock = Math.max(0, Math.min(100000, Math.round(rawStock ?? 25)));
      const requiresPrescription = explicitRx || category === 'prescription';

      const description = sanitizeText(
        rawDesc || `${name} (${dosageOrSize}) supplied by ${brand}.`,
        1000,
      );

      const id = generateSafeId('sku');
      const fallbackImg =
        INITIAL_PRODUCTS.find((p) => p.category === category)?.imageUrl ||
        HERO_IMAGE_URL;

      categoryCounts[category]++;

      items.push({
        id,
        name,
        brand,
        category,
        dosageOrSize,
        price: pricing.systemPrice,
        stock,
        requiresPrescription,
        description,
        internalPricing: pricing,
      });

      products.push({
        id,
        name,
        brand,
        category,
        dosageOrSize,
        description,
        price: pricing.systemPrice,
        stock,
        requiresPrescription,
        ratingAvg: 5.0,
        reviewCount: 0,
        imageUrl: fallbackImg,
        active: true,
        featured: false,
      });

      pricingRecords.push({
        productId: id,
        ...pricing,
      });

      if (processedCount % chunkSize === 0) {
        onProgress?.(processedCount, totalRowsScanned);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  }

  onProgress?.(totalRowsScanned, totalRowsScanned);

  if (products.length === 0) {
    throw new Error('No valid medication rows were found after parsing.');
  }

  return {
    items,
    products,
    pricingRecords,
    categoryCounts,
    sheetsMatched,
    marginRiskCount,
    totalRowsScanned,
  };
}

export function exportCatalogToExcel(products: Product[]): void {
  const rows = products.slice(0, 50000).map((p) => ({
    Name: p.name,
    Brand: p.brand,
    Category: p.category,
    Dosage: p.dosageOrSize,
    SystemPriceKES: p.price,
    Stock: p.stock,
    RequiresRx: p.requiresPrescription ? 'Yes' : 'No',
    Description: p.description,
  }));
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Medications');
  XLSX.writeFile(workbook, 'nourish_bloom_medications.xlsx');
}
