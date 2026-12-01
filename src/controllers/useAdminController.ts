/**
 * MVC Controller — Pharmacy Admin Inventory, Bulk Import & Operations
 * Connects the Admin Dashboard UI to the SQLite/Django inventory backend and Firestore Rx/Order workflows.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  computeNourishPricePositioning,
  PricePositioningInput,
} from '../models/pricingModel';
import {
  ImportedProductInput,
  InternalPricingRecord,
  Order,
  OrderStatus,
  Prescription,
  PrescriptionStatus,
  Product,
} from '../models/types';
import {
  adjustBackendStock,
  bulkImportSpreadsheetToBackend,
  clearBackendBulkImport,
  createAdminProductOnBackend,
  fetchAdminInventoryPage,
  fetchBackendExportCatalog,
  toggleBackendVisibility,
} from '../services/inventoryApiService';
import {
  adjustProductStockInFirestore,
  createProductInFirestore,
  publishPromoNotification,
  reviewPrescriptionAsAdmin,
  seedDefaultCatalog,
  seedDefaultCatalogIfEmpty,
  syncProductBatchToFirestore,
  toggleProductVisibilityInFirestore,
  updateOrderStatusAsAdmin,
} from '../services/pharmacyService';
import {
  exportCatalogToExcel,
  ParsedSpreadsheetResult,
  parseMedicationSpreadsheet,
} from '../services/spreadsheetService';

const ADMIN_PAGE_SIZE = 30;

export function useAdminController(params: {
  userId?: string;
  authReady: boolean;
  isAdmin: boolean;
  firestoreProductIds: Set<string>;
  onCatalogMutated: () => void;
  onNotify: (msg: string) => void;
}) {
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminPricingMap, setAdminPricingMap] = useState<
    Record<string, InternalPricingRecord>
  >({});
  const [invSearch, setInvSearchState] = useState('');
  const [onlyMarginRisk, setOnlyMarginRiskState] = useState(false);
  const [invPage, setInvPage] = useState(1);
  const [invTotalPages, setInvTotalPages] = useState(1);
  const [invFilteredTotal, setInvFilteredTotal] = useState(0);
  const [totalAllSkus, setTotalAllSkus] = useState(0);
  const [importedCount, setImportedCount] = useState(0);
  const [marginRiskCount, setMarginRiskCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [adminRefreshTick, setAdminRefreshTick] = useState(0);

  // Auto-seed default Firestore catalog if empty when primary admin logs in
  useEffect(() => {
    if (!params.authReady || !params.userId || !params.isAdmin) return;
    seedDefaultCatalogIfEmpty(params.userId)
      .then((seeded) => {
        if (seeded) {
          params.onNotify('Live pharmacy catalog initialized in Firestore.');
        }
      })
      .catch(() => {
        // Handled by real-time listener if needed
      });
  }, [params.authReady, params.userId, params.isAdmin]);

  const reloadAdminInventory = useCallback(() => {
    setAdminRefreshTick((t) => t + 1);
    params.onCatalogMutated();
  }, [params.onCatalogMutated]);

  useEffect(() => {
    if (!params.authReady || !params.userId || !params.isAdmin) return;
    let cancelled = false;
    fetchAdminInventoryPage({
      q: invSearch,
      onlyMarginRisk,
      page: invPage,
      pageSize: ADMIN_PAGE_SIZE,
    })
      .then((res) => {
        if (cancelled) return;
        setAdminProducts(res.products);
        setAdminPricingMap(res.pricingMap);
        setInvFilteredTotal(res.total);
        setInvTotalPages(res.totalPages);
        setTotalAllSkus(res.totalAll);
        setImportedCount(res.importedCount);
        setMarginRiskCount(res.marginRiskCount);
        setLowStockCount(res.lowStockCount);
      })
      .catch(() => {
        // Ignore transient network errors
      });

    return () => {
      cancelled = true;
    };
  }, [
    params.authReady,
    params.userId,
    params.isAdmin,
    invSearch,
    onlyMarginRisk,
    invPage,
    adminRefreshTick,
  ]);

  const setInvSearch = useCallback((q: string) => {
    setInvSearchState(q);
    setInvPage(1);
  }, []);

  const setOnlyMarginRisk = useCallback((val: boolean) => {
    setOnlyMarginRiskState(val);
    setInvPage(1);
  }, []);

  const seedCatalog = async () => {
    if (!params.userId || !params.isAdmin) return;
    await seedDefaultCatalog(params.userId);
    reloadAdminInventory();
    params.onNotify('Default KES dispensary catalog synced to Firestore.');
  };

  const addProduct = async (payload: ImportedProductInput) => {
    const created = await createAdminProductOnBackend(payload);
    await createProductInFirestore({ ...payload, id: created.id }).catch(() => {
      // Optional Firestore sync
    });
    reloadAdminInventory();
    params.onNotify(`Added ${payload.name} to backend SQLite inventory.`);
  };

  const parseSpreadsheet = async (
    file: File,
    onProgress?: (processed: number, total: number) => void,
  ): Promise<ParsedSpreadsheetResult> => {
    return parseMedicationSpreadsheet(file, onProgress);
  };

  const commitSpreadsheetImport = async (
    parsed: ParsedSpreadsheetResult,
    syncSampleToFirestore: boolean,
    onUploadProgress?: (uploaded: number, total: number) => void,
  ) => {
    const result = await bulkImportSpreadsheetToBackend(
      parsed.items,
      onUploadProgress,
    );

    if (syncSampleToFirestore && parsed.items.length > 0) {
      await syncProductBatchToFirestore(parsed.items.slice(0, 200));
    }

    reloadAdminInventory();
    params.onNotify(
      `Saved ${result.totalInserted.toLocaleString('en-KE')} SKUs to SQLite backend (${result.totalMarginRisk.toLocaleString('en-KE')} flagged Margin risk).`,
    );
  };

  const clearBulkImport = async () => {
    const deleted = await clearBackendBulkImport();
    reloadAdminInventory();
    params.onNotify(
      `Cleared ${deleted.toLocaleString('en-KE')} bulk-imported SKUs from SQLite backend.`,
    );
  };

  const exportExcel = async () => {
    const items = await fetchBackendExportCatalog();
    exportCatalogToExcel(items);
  };

  const adjustStock = async (product: Product, delta: number) => {
    const updated = await adjustBackendStock(product.id, delta);
    if (params.firestoreProductIds.has(product.id)) {
      await adjustProductStockInFirestore(product.id, updated.stock).catch(
        () => {},
      );
    }
    reloadAdminInventory();
  };

  const toggleProductActive = async (product: Product) => {
    const updated = await toggleBackendVisibility(product.id, !product.active);
    if (params.firestoreProductIds.has(product.id)) {
      await toggleProductVisibilityInFirestore(
        product.id,
        updated.active,
      ).catch(() => {});
    }
    reloadAdminInventory();
  };

  const updateOrderStatus = async (order: Order, status: OrderStatus) => {
    await updateOrderStatusAsAdmin(order, status);
    params.onNotify(`Order ${order.id} updated to ${status}.`);
  };

  const reviewPrescription = async (
    rx: Prescription,
    status: PrescriptionStatus,
    notes: string,
  ) => {
    await reviewPrescriptionAsAdmin(rx, status, notes);
    params.onNotify(`Prescription ${status}.`);
  };

  const publishPromo = async (title: string, message: string) => {
    await publishPromoNotification(title, message);
    params.onNotify('Promotional offer published to all customers.');
  };

  const simulatePricePositioning = (
    input: PricePositioningInput,
  ): Omit<InternalPricingRecord, 'productId'> => {
    return computeNourishPricePositioning(input);
  };

  return {
    adminProducts,
    adminPricingMap,
    invSearch,
    setInvSearch,
    onlyMarginRisk,
    setOnlyMarginRisk,
    invPage: Math.min(invPage, invTotalPages),
    setInvPage,
    invTotalPages,
    invFilteredTotal,
    totalAllSkus,
    importedCount,
    marginRiskCount,
    lowStockCount,
    seedCatalog,
    addProduct,
    parseSpreadsheet,
    commitSpreadsheetImport,
    clearBulkImport,
    exportExcel,
    adjustStock,
    toggleProductActive,
    updateOrderStatus,
    reviewPrescription,
    publishPromo,
    simulatePricePositioning,
  };
}
