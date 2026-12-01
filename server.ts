/**
 * Express + SQLite Backend Entrypoint (Port 3000)
 * Serves public storefront inventory pagination, verifies Firebase ID tokens for admin routes,
 * and mounts Vite in development or static `dist/` in production.
 */
import fs from 'node:fs';
import path from 'node:path';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  adjustProductStockInDb,
  bulkImportChunkToDb,
  clearBulkImportedProductsInDb,
  createAdminProductInDb,
  decrementStockBatchInDb,
  exportCatalogRowsFromDb,
  getInventoryHealthCount,
  queryAdminInventory,
  queryPublicProducts,
  queryRxProducts,
  autocompletePublicProducts,
  toggleProductVisibilityInDb,
} from './server/inventoryDb.ts';
import type { ImportedProductInput, NavCategory } from './src/models/types.ts';

const PRIMARY_ADMIN_EMAIL = 'nwangeci016@gmail.com';
const PORT = Number(process.env.PORT || 3000);

// Initialize Firebase Admin solely for stateless ID token verification (no IAM needed)
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(configPath)
  ? (JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
    })
  : {};

const adminApp = getApps().length
  ? getApp()
  : initializeApp(
      firebaseConfig.projectId &&
        firebaseConfig.projectId !== 'remixed-project-id'
        ? { projectId: firebaseConfig.projectId }
        : undefined,
    );

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

/** Verifies the Bearer Firebase ID token on protected endpoints. */
async function requireFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty ID token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

/** Restricts admin inventory & internal pricing routes to the verified admin account. */
function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const user = req.authUser;
  if (
    !user ||
    user.email !== PRIMARY_ADMIN_EMAIL ||
    user.email_verified !== true
  ) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Strict origin allowlist if cross-origin local dev is configured (never wildcard * with auth)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigin = process.env.ALLOWED_ORIGIN;
    if (origin && allowedOrigin && origin === allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization',
      );
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PATCH, DELETE, OPTIONS',
      );
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use('/api', express.json({ limit: '15mb' }));

  // ---------------------------------------------------------
  // Public Storefront Inventory Endpoints (Strictly NO competitor/cost fields)
  // ---------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: 'sqlite',
      activeProducts: getInventoryHealthCount(),
    });
  });

  app.get('/api/inventory', (req, res) => {
    const category = (req.query.category as NavCategory) || 'all';
    const q = String(req.query.q || '');
    const page = Number(req.query.page || 1);
    const pageSize = Number(req.query.pageSize || 24);
    const result = queryPublicProducts({ category, q, page, pageSize });
    res.json(result);
  });

  app.get('/api/inventory/autocomplete', (req, res) => {
    const q = String(req.query.q || '');
    res.json({ items: autocompletePublicProducts(q) });
  });

  app.get('/api/inventory/rx', (req, res) => {
    const q = String(req.query.q || '');
    res.json({ items: queryRxProducts(q) });
  });

  // Authenticated customer stock decrement on checkout
  app.post(
    '/api/inventory/decrement',
    requireFirebaseUser,
    (req: AuthenticatedRequest, res) => {
      const items = Array.isArray(req.body?.items)
        ? (req.body.items as Array<{ productId?: unknown; quantity?: unknown }>)
        : [];
      const sanitized = items
        .filter(
          (i) =>
            typeof i.productId === 'string' &&
            /^[a-zA-Z0-9_-]{1,128}$/.test(i.productId) &&
            typeof i.quantity === 'number' &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0,
        )
        .slice(0, 25)
        .map((i) => ({
          productId: String(i.productId),
          quantity: Math.min(1000, Math.round(Number(i.quantity))),
        }));

      decrementStockBatchInDb(sanitized);
      res.json({ ok: true, updated: sanitized.length });
    },
  );

  // ---------------------------------------------------------
  // Admin-Only Inventory & Confidential Price Positioning Endpoints
  // ---------------------------------------------------------
  app.get(
    '/api/admin/inventory',
    requireFirebaseUser,
    requireAdmin,
    (req, res) => {
      const q = String(req.query.q || '');
      const onlyMarginRisk = req.query.onlyMarginRisk === 'true';
      const page = Number(req.query.page || 1);
      const pageSize = Number(req.query.pageSize || 30);
      res.json(queryAdminInventory({ q, onlyMarginRisk, page, pageSize }));
    },
  );

  app.post(
    '/api/admin/inventory/item',
    requireFirebaseUser,
    requireAdmin,
    (req, res) => {
      const body = req.body as ImportedProductInput | undefined;
      if (!body || typeof body.name !== 'string' || body.name.trim().length < 2) {
        res.status(400).json({ error: 'Valid product name is required.' });
        return;
      }
      const created = createAdminProductInDb(body);
      res.status(201).json({ product: created });
    },
  );

  app.post(
    '/api/admin/inventory/import',
    requireFirebaseUser,
    requireAdmin,
    (req, res) => {
      const items = Array.isArray(req.body?.items)
        ? (req.body.items as ImportedProductInput[])
        : null;
      if (!items || items.length === 0) {
        res.status(400).json({ error: 'Import chunk must contain items.' });
        return;
      }
      if (items.length > 10000) {
        res.status(400).json({ error: 'Chunk size exceeds 10,000 rows.' });
        return;
      }
      const replaceExisting = req.body?.replaceExisting === true;
      const result = bulkImportChunkToDb({ items, replaceExisting });
      res.json({ ok: true, ...result });
    },
  );

  app.patch(
    '/api/admin/inventory/:id/stock',
    requireFirebaseUser,
    requireAdmin,
    (req, res) => {
      const id = String(req.params.id || '');
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const delta = Number(req.body?.delta ?? 0);
      if (!Number.isFinite(delta)) {
        res.status(400).json({ error: 'Invalid stock delta.' });
        return;
      }
      const updated = adjustProductStockInDb(id, delta);
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    },
  );

  app.patch(
    '/api/admin/inventory/:id/visibility',
    requireFirebaseUser,
    requireAdmin,
    (req, res) => {
      const id = String(req.params.id || '');
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const active =
        typeof req.body?.active === 'boolean' ? req.body.active : undefined;
      const updated = toggleProductVisibilityInDb(id, active);
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    },
  );

  app.delete(
    '/api/admin/inventory/bulk',
    requireFirebaseUser,
    requireAdmin,
    (_req, res) => {
      const deleted = clearBulkImportedProductsInDb();
      res.json({ ok: true, deleted });
    },
  );

  app.get(
    '/api/admin/inventory/export',
    requireFirebaseUser,
    requireAdmin,
    (_req, res) => {
      const items = exportCatalogRowsFromDb(100000);
      res.json({ items });
    },
  );

  // Mount Vite middleware in dev or serve built SPA in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Nourish & Bloom Pharmacy server running on http://0.0.0.0:${PORT}`,
    );
  });
}

void startServer();
