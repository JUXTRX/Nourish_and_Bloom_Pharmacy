/**
 * Node.js SQLite Inventory Store (`data/inventory.db`)
 * Uses Node 22 built-in `node:sqlite` in WAL mode for fast 200k+ SKU queries and chunked imports.
 * Public storefront products and confidential competitor/cost pricing live in separate tables.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  buildDefaultInternalPricingMap,
  HERO_IMAGE_URL,
  INITIAL_PRODUCTS,
} from '../src/models/catalogModel.ts';
import {
  computeNourishPricePositioning,
  generateSafeId,
  sanitizeText,
} from '../src/models/pricingModel.ts';
import type {
  ImportedProductInput,
  InternalPricingRecord,
  NavCategory,
  Product,
  ProductCategory,
} from '../src/models/types.ts';

const VALID_CATEGORIES = new Set<ProductCategory>([
  'beauty',
  'medication',
  'kids',
  'supplements',
  'prescription',
]);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'inventory.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

// Open persistent SQLite DB with Write-Ahead Logging for high-throughput reads & transactional bulk writes
const sqlite = new DatabaseSync(DB_PATH);
sqlite.exec('PRAGMA journal_mode = WAL;');
sqlite.exec('PRAGMA synchronous = NORMAL;');

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    dosage_or_size TEXT NOT NULL,
    price REAL NOT NULL,
    stock INTEGER NOT NULL,
    requires_prescription INTEGER NOT NULL DEFAULT 0,
    rating_avg REAL NOT NULL DEFAULT 5.0,
    review_count INTEGER NOT NULL DEFAULT 0,
    image_url TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    featured INTEGER NOT NULL DEFAULT 0,
    origin TEXT NOT NULL DEFAULT 'seed',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS internal_pricing (
    product_id TEXT PRIMARY KEY,
    register_price REAL,
    register_cost REAL,
    goodlife_price REAL,
    pharmaplus_price REAL,
    system_price REAL NOT NULL,
    in_store_list_price REAL NOT NULL,
    band_uplift REAL,
    indicative_margin_pct REAL,
    margin_risk INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL,
    guidance_note TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products(active, category);
  CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
  CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
  CREATE INDEX IF NOT EXISTS idx_products_origin ON products(origin);
  CREATE INDEX IF NOT EXISTS idx_pricing_margin_risk ON internal_pricing(margin_risk);
`);

interface ProductDbRow {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  dosage_or_size: string;
  price: number;
  stock: number;
  requires_prescription: number;
  rating_avg: number;
  review_count: number;
  image_url: string | null;
  active: number;
  featured: number;
  origin: string;
}

interface InternalPricingDbRow {
  product_id: string;
  register_price: number | null;
  register_cost: number | null;
  goodlife_price: number | null;
  pharmaplus_price: number | null;
  system_price: number;
  in_store_list_price: number;
  band_uplift: number | null;
  indicative_margin_pct: number | null;
  margin_risk: number;
  source: string;
  guidance_note: string;
}

function mapRowToProduct(row: ProductDbRow): Product {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: (VALID_CATEGORIES.has(row.category as ProductCategory)
      ? row.category
      : 'medication') as ProductCategory,
    description: row.description,
    dosageOrSize: row.dosage_or_size,
    price: Number(row.price),
    stock: Number(row.stock),
    requiresPrescription: Boolean(row.requires_prescription),
    ratingAvg: Number(row.rating_avg),
    reviewCount: Number(row.review_count),
    imageUrl: row.image_url || undefined,
    active: Boolean(row.active),
    featured: Boolean(row.featured),
  };
}

function mapRowToInternalPricing(
  row: InternalPricingDbRow,
): InternalPricingRecord {
  return {
    productId: row.product_id,
    registerPrice: row.register_price ?? undefined,
    registerCost: row.register_cost ?? undefined,
    goodlifePrice: row.goodlife_price ?? undefined,
    pharmaplusPrice: row.pharmaplus_price ?? undefined,
    systemPrice: Number(row.system_price),
    inStoreListPrice: Number(row.in_store_list_price),
    bandUplift: row.band_uplift ?? undefined,
    indicativeMarginPct:
      row.indicative_margin_pct !== null
        ? Number(row.indicative_margin_pct)
        : undefined,
    marginRisk: Boolean(row.margin_risk),
    source: row.source as InternalPricingRecord['source'],
    guidanceNote: row.guidance_note,
  };
}

const insertProductStmt = sqlite.prepare(`
  INSERT INTO products (
    id, name, brand, category, description, dosage_or_size, price, stock,
    requires_prescription, rating_avg, review_count, image_url, active,
    featured, origin, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    brand = excluded.brand,
    category = excluded.category,
    description = excluded.description,
    dosage_or_size = excluded.dosage_or_size,
    price = excluded.price,
    stock = excluded.stock,
    requires_prescription = excluded.requires_prescription,
    image_url = excluded.image_url,
    active = excluded.active,
    origin = excluded.origin,
    updated_at = excluded.updated_at
`);

const insertPricingStmt = sqlite.prepare(`
  INSERT INTO internal_pricing (
    product_id, register_price, register_cost, goodlife_price, pharmaplus_price,
    system_price, in_store_list_price, band_uplift, indicative_margin_pct,
    margin_risk, source, guidance_note
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(product_id) DO UPDATE SET
    register_price = excluded.register_price,
    register_cost = excluded.register_cost,
    goodlife_price = excluded.goodlife_price,
    pharmaplus_price = excluded.pharmaplus_price,
    system_price = excluded.system_price,
    in_store_list_price = excluded.in_store_list_price,
    band_uplift = excluded.band_uplift,
    indicative_margin_pct = excluded.indicative_margin_pct,
    margin_risk = excluded.margin_risk,
    source = excluded.source,
    guidance_note = excluded.guidance_note
`);

function seedIfEmpty(): void {
  const countRow = sqlite
    .prepare('SELECT COUNT(*) AS cnt FROM products')
    .get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const pricingMap = buildDefaultInternalPricingMap();
  const now = Date.now();

  sqlite.exec('BEGIN IMMEDIATE');
  try {
    for (const p of INITIAL_PRODUCTS) {
      insertProductStmt.run(
        p.id,
        p.name,
        p.brand,
        p.category,
        p.description,
        p.dosageOrSize,
        p.price,
        p.stock,
        p.requiresPrescription ? 1 : 0,
        p.ratingAvg,
        p.reviewCount,
        p.imageUrl ?? null,
        p.active ? 1 : 0,
        p.featured ? 1 : 0,
        'seed',
        now,
        now,
      );
      const pr = pricingMap[p.id];
      if (pr) {
        insertPricingStmt.run(
          p.id,
          pr.registerPrice ?? null,
          pr.registerCost ?? null,
          pr.goodlifePrice ?? null,
          pr.pharmaplusPrice ?? null,
          pr.systemPrice,
          pr.inStoreListPrice,
          pr.bandUplift ?? null,
          pr.indicativeMarginPct ?? null,
          pr.marginRisk ? 1 : 0,
          pr.source,
          pr.guidanceNote,
        );
      }
    }
    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }
}

seedIfEmpty();

export function getInventoryHealthCount(): number {
  const row = sqlite
    .prepare('SELECT COUNT(*) AS cnt FROM products WHERE active = 1')
    .get() as { cnt: number };
  return Number(row.cnt);
}

export function queryPublicProducts(params: {
  category?: NavCategory;
  q?: string;
  page?: number;
  pageSize?: number;
}): {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const pageSize = Math.min(60, Math.max(1, Math.round(params.pageSize || 24)));
  const requestedPage = Math.max(1, Math.round(params.page || 1));

  const conditions: string[] = ['active = 1'];
  const bindValues: Array<string | number> = [];

  if (
    params.category &&
    params.category !== 'all' &&
    VALID_CATEGORIES.has(params.category)
  ) {
    conditions.push('category = ?');
    bindValues.push(params.category);
  }

  const trimmedQ = (params.q || '').trim().toLowerCase();
  if (trimmedQ) {
    const likePattern = `%${trimmedQ}%`;
    conditions.push(
      '(LOWER(name) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(dosage_or_size) LIKE ? OR LOWER(description) LIKE ?)',
    );
    bindValues.push(likePattern, likePattern, likePattern, likePattern);
  }

  const whereSql = conditions.join(' AND ');
  const countRow = sqlite
    .prepare(`SELECT COUNT(*) AS cnt FROM products WHERE ${whereSql}`)
    .get(...bindValues) as { cnt: number };
  const total = Number(countRow.cnt);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const rows = sqlite
    .prepare(
      `SELECT id, name, brand, category, description, dosage_or_size, price, stock,
              requires_prescription, rating_avg, review_count, image_url, active, featured, origin
       FROM products
       WHERE ${whereSql}
       ORDER BY featured DESC, created_at ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...bindValues, pageSize, offset) as unknown as ProductDbRow[];

  return {
    products: rows.map(mapRowToProduct),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export function autocompletePublicProducts(q: string): Product[] {
  const trimmed = q.trim().toLowerCase();
  if (!trimmed) return [];
  const like = `%${trimmed}%`;
  const prefixLike = `${trimmed}%`;
  const rows = sqlite
    .prepare(
      `SELECT id, name, brand, category, description, dosage_or_size, price, stock,
              requires_prescription, rating_avg, review_count, image_url, active, featured, origin
       FROM products
       WHERE active = 1
         AND (LOWER(name) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(dosage_or_size) LIKE ? OR LOWER(category) LIKE ?)
       ORDER BY CASE WHEN LOWER(name) LIKE ? THEN 0 ELSE 1 END, featured DESC, name ASC
       LIMIT 6`,
    )
    .all(like, like, like, like, prefixLike) as unknown as ProductDbRow[];

  return rows.map(mapRowToProduct);
}

export function queryRxProducts(q?: string): Product[] {
  const trimmed = (q || '').trim().toLowerCase();
  if (trimmed) {
    const like = `%${trimmed}%`;
    const rows = sqlite
      .prepare(
        `SELECT id, name, brand, category, description, dosage_or_size, price, stock,
                requires_prescription, rating_avg, review_count, image_url, active, featured, origin
         FROM products
         WHERE active = 1 AND requires_prescription = 1
           AND (LOWER(name) LIKE ? OR LOWER(brand) LIKE ?)
         ORDER BY featured DESC, name ASC
         LIMIT 100`,
      )
      .all(like, like) as unknown as ProductDbRow[];
    return rows.map(mapRowToProduct);
  }

  const rows = sqlite
    .prepare(
      `SELECT id, name, brand, category, description, dosage_or_size, price, stock,
              requires_prescription, rating_avg, review_count, image_url, active, featured, origin
       FROM products
       WHERE active = 1 AND requires_prescription = 1
       ORDER BY featured DESC, name ASC
       LIMIT 100`,
    )
    .all() as unknown as ProductDbRow[];
  return rows.map(mapRowToProduct);
}

export function queryAdminInventory(params: {
  q?: string;
  onlyMarginRisk?: boolean;
  page?: number;
  pageSize?: number;
}): {
  products: Product[];
  pricingMap: Record<string, InternalPricingRecord>;
  total: number;
  totalAll: number;
  importedCount: number;
  marginRiskCount: number;
  lowStockCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const pageSize = Math.min(100, Math.max(1, Math.round(params.pageSize || 30)));
  const requestedPage = Math.max(1, Math.round(params.page || 1));

  const stats = sqlite
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM products) AS totalAll,
        (SELECT COUNT(*) FROM products WHERE origin = 'import') AS importedCount,
        (SELECT COUNT(*) FROM products WHERE stock <= 15) AS lowStockCount,
        (SELECT COUNT(*) FROM internal_pricing WHERE margin_risk = 1) AS marginRiskCount`,
    )
    .get() as {
    totalAll: number;
    importedCount: number;
    lowStockCount: number;
    marginRiskCount: number;
  };

  const conditions: string[] = ['1 = 1'];
  const bindValues: Array<string | number> = [];

  if (params.onlyMarginRisk) {
    conditions.push('ip.margin_risk = 1');
  }

  const trimmedQ = (params.q || '').trim().toLowerCase();
  if (trimmedQ) {
    const like = `%${trimmedQ}%`;
    conditions.push(
      '(LOWER(p.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.dosage_or_size) LIKE ?)',
    );
    bindValues.push(like, like, like);
  }

  const whereSql = conditions.join(' AND ');
  const countRow = sqlite
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM products p
       LEFT JOIN internal_pricing ip ON ip.product_id = p.id
       WHERE ${whereSql}`,
    )
    .get(...bindValues) as { cnt: number };

  const total = Number(countRow.cnt);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const prodRows = sqlite
    .prepare(
      `SELECT p.id, p.name, p.brand, p.category, p.description, p.dosage_or_size, p.price, p.stock,
              p.requires_prescription, p.rating_avg, p.review_count, p.image_url, p.active, p.featured, p.origin
       FROM products p
       LEFT JOIN internal_pricing ip ON ip.product_id = p.id
       WHERE ${whereSql}
       ORDER BY p.featured DESC, p.created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...bindValues, pageSize, offset) as unknown as ProductDbRow[];

  const pricingMap: Record<string, InternalPricingRecord> = {};
  if (prodRows.length > 0) {
    const placeholders = prodRows.map(() => '?').join(',');
    const ids = prodRows.map((r) => r.id);
    const priceRows = sqlite
      .prepare(
        `SELECT product_id, register_price, register_cost, goodlife_price, pharmaplus_price,
                system_price, in_store_list_price, band_uplift, indicative_margin_pct,
                margin_risk, source, guidance_note
         FROM internal_pricing
         WHERE product_id IN (${placeholders})`,
      )
      .all(...ids) as unknown as InternalPricingDbRow[];

    for (const pr of priceRows) {
      pricingMap[pr.product_id] = mapRowToInternalPricing(pr);
    }
  }

  return {
    products: prodRows.map(mapRowToProduct),
    pricingMap,
    total,
    totalAll: Number(stats.totalAll),
    importedCount: Number(stats.importedCount),
    marginRiskCount: Number(stats.marginRiskCount),
    lowStockCount: Number(stats.lowStockCount),
    page,
    pageSize,
    totalPages,
  };
}

export function createAdminProductInDb(input: ImportedProductInput): Product {
  const category = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'medication';
  const id =
    input.id && /^[a-zA-Z0-9_-]{1,128}$/.test(input.id)
      ? input.id
      : generateSafeId('prod');
  const fallbackImg =
    INITIAL_PRODUCTS.find((p) => p.category === category)?.imageUrl ||
    HERO_IMAGE_URL;
  const pricing =
    input.internalPricing ||
    computeNourishPricePositioning({
      fallbackPrice: input.price,
    });
  const now = Date.now();
  const cleanName = sanitizeText(input.name || 'Pharmacy Item', 120);
  const cleanBrand = sanitizeText(input.brand || 'Nourish & Bloom', 80);
  const cleanDosage = sanitizeText(input.dosageOrSize || 'Standard Pack', 80);
  const cleanDesc = sanitizeText(
    input.description || `${cleanName} (${cleanDosage}) supplied by ${cleanBrand}.`,
    1000,
  );
  const cleanStock = Math.max(0, Math.min(100000, Math.round(input.stock || 0)));

  sqlite.exec('BEGIN IMMEDIATE');
  try {
    insertProductStmt.run(
      id,
      cleanName,
      cleanBrand,
      category,
      cleanDesc,
      cleanDosage,
      pricing.systemPrice,
      cleanStock,
      input.requiresPrescription || category === 'prescription' ? 1 : 0,
      5.0,
      0,
      fallbackImg,
      1,
      0,
      'manual',
      now,
      now,
    );
    insertPricingStmt.run(
      id,
      pricing.registerPrice ?? null,
      pricing.registerCost ?? null,
      pricing.goodlifePrice ?? null,
      pricing.pharmaplusPrice ?? null,
      pricing.systemPrice,
      pricing.inStoreListPrice,
      pricing.bandUplift ?? null,
      pricing.indicativeMarginPct ?? null,
      pricing.marginRisk ? 1 : 0,
      pricing.source,
      pricing.guidanceNote,
    );
    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }

  return {
    id,
    name: cleanName,
    brand: cleanBrand,
    category,
    description: cleanDesc,
    dosageOrSize: cleanDosage,
    price: pricing.systemPrice,
    stock: cleanStock,
    requiresPrescription:
      Boolean(input.requiresPrescription) || category === 'prescription',
    ratingAvg: 5.0,
    reviewCount: 0,
    imageUrl: fallbackImg,
    active: true,
    featured: false,
  };
}

export function bulkImportChunkToDb(params: {
  items: ImportedProductInput[];
  replaceExisting?: boolean;
}): { inserted: number; marginRiskCount: number } {
  const now = Date.now();
  let inserted = 0;
  let marginRiskCount = 0;

  sqlite.exec('BEGIN IMMEDIATE');
  try {
    if (params.replaceExisting) {
      sqlite.exec("DELETE FROM internal_pricing WHERE product_id IN (SELECT id FROM products WHERE origin = 'import')");
      sqlite.exec("DELETE FROM products WHERE origin = 'import'");
    }

    for (const raw of params.items) {
      if (!raw || typeof raw.name !== 'string' || raw.name.trim().length < 2) {
        continue;
      }
      const category = VALID_CATEGORIES.has(raw.category)
        ? raw.category
        : 'medication';
      const id =
        raw.id && /^[a-zA-Z0-9_-]{1,128}$/.test(raw.id)
          ? raw.id
          : generateSafeId('sku');
      const fallbackImg =
        INITIAL_PRODUCTS.find((p) => p.category === category)?.imageUrl ||
        HERO_IMAGE_URL;
      const pricing =
        raw.internalPricing ||
        computeNourishPricePositioning({ fallbackPrice: raw.price });

      if (pricing.marginRisk) marginRiskCount++;

      const cleanName = sanitizeText(raw.name, 120);
      const cleanBrand = sanitizeText(raw.brand || 'Nourish & Bloom', 80);
      const cleanDosage = sanitizeText(raw.dosageOrSize || 'Standard Pack', 80);
      const cleanDesc = sanitizeText(
        raw.description || `${cleanName} (${cleanDosage}) supplied by ${cleanBrand}.`,
        1000,
      );
      const cleanStock = Math.max(
        0,
        Math.min(100000, Math.round(Number(raw.stock) || 0)),
      );

      insertProductStmt.run(
        id,
        cleanName,
        cleanBrand,
        category,
        cleanDesc,
        cleanDosage,
        Math.max(1, Number(pricing.systemPrice) || Number(raw.price) || 100),
        cleanStock,
        raw.requiresPrescription || category === 'prescription' ? 1 : 0,
        5.0,
        0,
        fallbackImg,
        1,
        0,
        'import',
        now,
        now,
      );

      insertPricingStmt.run(
        id,
        pricing.registerPrice ?? null,
        pricing.registerCost ?? null,
        pricing.goodlifePrice ?? null,
        pricing.pharmaplusPrice ?? null,
        pricing.systemPrice,
        pricing.inStoreListPrice,
        pricing.bandUplift ?? null,
        pricing.indicativeMarginPct ?? null,
        pricing.marginRisk ? 1 : 0,
        pricing.source,
        pricing.guidanceNote,
      );

      inserted++;
    }

    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }

  return { inserted, marginRiskCount };
}

export function adjustProductStockInDb(
  productId: string,
  delta: number,
): Product | null {
  const existing = sqlite
    .prepare(
      'SELECT id, name, brand, category, description, dosage_or_size, price, stock, requires_prescription, rating_avg, review_count, image_url, active, featured, origin FROM products WHERE id = ?',
    )
    .get(productId) as ProductDbRow | undefined;

  if (!existing) return null;
  const nextStock = Math.max(0, Math.min(100000, existing.stock + Math.round(delta)));
  sqlite
    .prepare('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?')
    .run(nextStock, Date.now(), productId);

  return mapRowToProduct({ ...existing, stock: nextStock });
}

export function toggleProductVisibilityInDb(
  productId: string,
  active?: boolean,
): Product | null {
  const existing = sqlite
    .prepare(
      'SELECT id, name, brand, category, description, dosage_or_size, price, stock, requires_prescription, rating_avg, review_count, image_url, active, featured, origin FROM products WHERE id = ?',
    )
    .get(productId) as ProductDbRow | undefined;

  if (!existing) return null;
  const nextActive = active !== undefined ? (active ? 1 : 0) : existing.active ? 0 : 1;
  sqlite
    .prepare('UPDATE products SET active = ?, updated_at = ? WHERE id = ?')
    .run(nextActive, Date.now(), productId);

  return mapRowToProduct({ ...existing, active: nextActive });
}

export function decrementStockBatchInDb(
  items: Array<{ productId: string; quantity: number }>,
): void {
  const stmt = sqlite.prepare(
    'UPDATE products SET stock = MAX(0, stock - ?), updated_at = ? WHERE id = ?',
  );
  const now = Date.now();
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    for (const item of items) {
      if (!item.productId || item.quantity <= 0) continue;
      stmt.run(Math.round(item.quantity), now, item.productId);
    }
    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }
}

export function clearBulkImportedProductsInDb(): number {
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    sqlite.exec(
      "DELETE FROM internal_pricing WHERE product_id IN (SELECT id FROM products WHERE origin = 'import')",
    );
    const res = sqlite
      .prepare("DELETE FROM products WHERE origin = 'import'")
      .run();
    sqlite.exec('COMMIT');
    return Number(res.changes || 0);
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }
}

export function exportCatalogRowsFromDb(limit = 100000): Product[] {
  const rows = sqlite
    .prepare(
      `SELECT id, name, brand, category, description, dosage_or_size, price, stock,
              requires_prescription, rating_avg, review_count, image_url, active, featured, origin
       FROM products
       ORDER BY featured DESC, created_at ASC
       LIMIT ?`,
    )
    .all(limit) as unknown as ProductDbRow[];

  return rows.map(mapRowToProduct);
}
