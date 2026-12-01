import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  Megaphone,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { CATEGORY_THEMES } from '../models/catalogModel';
import { formatKES, PricePositioningInput } from '../models/pricingModel';
import {
  ImportedProductInput,
  InternalPricingRecord,
  Order,
  OrderStatus,
  Prescription,
  PrescriptionStatus,
  Product,
  ProductCategory,
  UserProfile,
} from '../models/types';
import { ParsedSpreadsheetResult } from '../services/spreadsheetService';

interface AdminDashboardViewProps {
  products: Product[];
  internalPricingMap: Record<string, InternalPricingRecord>;
  totalAllSkus: number;
  importedCount: number;
  marginRiskCount: number;
  lowStockCount: number;
  invSearch: string;
  onInvSearchChange: (q: string) => void;
  onlyMarginRisk: boolean;
  onOnlyMarginRiskChange: (val: boolean) => void;
  invPage: number;
  invTotalPages: number;
  invFilteredTotal: number;
  onInvPageChange: (page: number) => void;
  orders: Order[];
  prescriptions: Prescription[];
  customers: UserProfile[];
  onSeedCatalog: () => Promise<void>;
  onAddProduct: (payload: ImportedProductInput) => Promise<void>;
  onParseSpreadsheet: (
    file: File,
    onProgress?: (processed: number, total: number) => void,
  ) => Promise<ParsedSpreadsheetResult>;
  onCommitSpreadsheet: (
    parsed: ParsedSpreadsheetResult,
    syncSampleToFirestore: boolean,
    onUploadProgress?: (uploaded: number, total: number) => void,
  ) => Promise<void>;
  onClearBulkImport: () => Promise<void>;
  onExportExcel: () => Promise<void>;
  onAdjustStock: (product: Product, delta: number) => Promise<void>;
  onToggleProductActive: (product: Product) => Promise<void>;
  onUpdateOrderStatus: (order: Order, status: OrderStatus) => Promise<void>;
  onReviewPrescription: (
    rx: Prescription,
    status: PrescriptionStatus,
    notes: string,
  ) => Promise<void>;
  onPublishPromo: (title: string, message: string) => Promise<void>;
  onSimulatePricePositioning: (
    input: PricePositioningInput,
  ) => Omit<InternalPricingRecord, 'productId'>;
}

type AdminTab =
  | 'analytics'
  | 'inventory'
  | 'pricing'
  | 'fulfillment'
  | 'customers';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  products,
  internalPricingMap,
  totalAllSkus,
  importedCount,
  marginRiskCount,
  lowStockCount,
  invSearch,
  onInvSearchChange,
  onlyMarginRisk,
  onOnlyMarginRiskChange,
  invPage,
  invTotalPages,
  invFilteredTotal,
  onInvPageChange,
  orders,
  prescriptions,
  customers,
  onSeedCatalog,
  onAddProduct,
  onParseSpreadsheet,
  onCommitSpreadsheet,
  onClearBulkImport,
  onExportExcel,
  onAdjustStock,
  onToggleProductActive,
  onUpdateOrderStatus,
  onReviewPrescription,
  onPublishPromo,
  onSimulatePricePositioning,
}) => {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [seeding, setSeeding] = useState(false);

  // Add product state
  const [showAddForm, setShowAddForm] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodCategory, setProdCategory] =
    useState<ProductCategory>('medication');
  const [prodDosage, setProdDosage] = useState('');
  const [prodPrice, setProdPrice] = useState('1200');
  const [prodStock, setProdStock] = useState('40');
  const [prodRx, setProdRx] = useState(false);
  const [prodDesc, setProdDesc] = useState('');
  const [savingProd, setSavingProd] = useState(false);

  // 200k-capable Excel/CSV spreadsheet importer state
  const [showExcelImporter, setShowExcelImporter] = useState(false);
  const [excelFileName, setExcelFileName] = useState('');
  const [parsedResult, setParsedResult] =
    useState<ParsedSpreadsheetResult | null>(null);
  const [parseProgress, setParseProgress] = useState<{
    processed: number;
    total: number;
  } | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    uploaded: number;
    total: number;
  } | null>(null);
  const [excelError, setExcelError] = useState('');
  const [importingExcel, setImportingExcel] = useState(false);
  const [syncTopToFirestore, setSyncTopToFirestore] = useState(true);

  // Internal Price Positioning Simulator state
  const [simRegPrice, setSimRegPrice] = useState('950');
  const [simRegCost, setSimRegCost] = useState('820');
  const [simGoodlife, setSimGoodlife] = useState('1450');
  const [simPharmaplus, setSimPharmaplus] = useState('1320');

  // Rx review notes & Promo broadcast
  const [rxNotesMap, setRxNotesMap] = useState<Record<string, string>>({});
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoSent, setPromoSent] = useState('');

  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
    const avgOrder =
      validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
    const pendingRx = prescriptions.filter(
      (r) => r.status === 'pending_review',
    ).length;

    const categoryTotals: Record<ProductCategory, number> = {
      beauty: 0,
      medication: 0,
      kids: 0,
      supplements: 0,
      prescription: 0,
    };
    validOrders.forEach((o) => {
      o.items.forEach((i) => {
        categoryTotals[i.category] =
          (categoryTotals[i.category] || 0) + i.price * i.quantity;
      });
    });

    const maxCatRev = Math.max(1, ...Object.values(categoryTotals));
    return {
      totalRevenue,
      orderCount: validOrders.length,
      avgOrder,
      pendingRx,
      categoryTotals,
      maxCatRev,
    };
  }, [orders, prescriptions]);

  const simulatorOutput = useMemo(
    () =>
      onSimulatePricePositioning({
        registerPrice: Number(simRegPrice) || undefined,
        registerCost: Number(simRegCost) || undefined,
        goodlifePrice: Number(simGoodlife) || undefined,
        pharmaplusPrice: Number(simPharmaplus) || undefined,
      }),
    [
      onSimulatePricePositioning,
      simRegPrice,
      simRegCost,
      simGoodlife,
      simPharmaplus,
    ],
  );

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCatalog();
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProd(true);
    try {
      await onAddProduct({
        name: prodName.trim(),
        brand: prodBrand.trim(),
        category: prodCategory,
        dosageOrSize: prodDosage.trim(),
        price: Math.max(1, Number(prodPrice) || 500),
        stock: Math.max(0, Math.round(Number(prodStock) || 0)),
        requiresPrescription: prodRx || prodCategory === 'prescription',
        description: prodDesc.trim() || 'Clinical pharmacy product.',
      });
      setProdName('');
      setProdBrand('');
      setProdDosage('');
      setProdDesc('');
      setShowAddForm(false);
    } finally {
      setSavingProd(false);
    }
  };

  const handleExcelFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setExcelError('');
    setParsedResult(null);
    setParseProgress(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFileName(file.name);

    try {
      const result = await onParseSpreadsheet(file, (processed, total) => {
        setParseProgress({ processed, total });
      });
      setParsedResult(result);
    } catch (err) {
      setExcelError(
        err instanceof Error
          ? err.message
          : 'Unable to parse spreadsheet. Please upload a valid .xlsx, .xls, or .csv file.',
      );
    } finally {
      setParseProgress(null);
    }
  };

  const handleConfirmExcelImport = async () => {
    if (!parsedResult) return;
    setImportingExcel(true);
    setUploadProgress({ uploaded: 0, total: parsedResult.items.length });
    try {
      await onCommitSpreadsheet(
        parsedResult,
        syncTopToFirestore,
        (uploaded, total) => {
          setUploadProgress({ uploaded, total });
        },
      );
      setParsedResult(null);
      setExcelFileName('');
      setShowExcelImporter(false);
    } finally {
      setImportingExcel(false);
      setUploadProgress(null);
    }
  };

  const handleSendPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoTitle.trim() || !promoMessage.trim()) return;
    await onPublishPromo(promoTitle.trim(), promoMessage.trim());
    setPromoTitle('');
    setPromoMessage('');
    setPromoSent('Promotional alert broadcast to all customers.');
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Admin Header & Sub-Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Nourish &amp; Bloom Pharmacy Operations Console
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-0.5">
            Store Administration &amp; Clinical Oversight
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                { id: 'inventory', label: 'Inventory', icon: Package },
                {
                  id: 'pricing',
                  label: 'Internal Pricing',
                  icon: Calculator,
                },
                {
                  id: 'fulfillment',
                  label: `Orders & Rx (${analytics.pendingRx})`,
                  icon: ShieldCheck,
                },
                { id: 'customers', label: 'Users & Promos', icon: Users },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    tab === t.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Gross Revenue
              </p>
              <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                {formatKES(analytics.totalRevenue)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Across {analytics.orderCount} active orders
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Average Order Value
              </p>
              <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                {formatKES(analytics.avgOrder)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Including Rx &amp; retail items
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Pending Rx Reviews
              </p>
              <p className="text-2xl font-semibold text-indigo-700 mt-1 tabular-nums">
                {analytics.pendingRx}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Awaiting pharmacist check
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Low-Stock / Margin Risk
              </p>
              <p className="text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
                {lowStockCount.toLocaleString('en-KE')} /{' '}
                {marginRiskCount.toLocaleString('en-KE')}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Low stock (&le;15) &amp; &lt;20% margin SKUs
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <h2 className="text-base font-semibold text-slate-900">
                Revenue by Pharmacy Department
              </h2>
              <div className="space-y-4">
                {(
                  [
                    'beauty',
                    'medication',
                    'kids',
                    'supplements',
                    'prescription',
                  ] as ProductCategory[]
                ).map((catId) => {
                  const theme = CATEGORY_THEMES[catId];
                  const rev = analytics.categoryTotals[catId] || 0;
                  const pct = Math.round((rev / analytics.maxCatRev) * 100);
                  return (
                    <div key={catId} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {theme.label}
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatKES(rev)}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${theme.accentBg} transition-all duration-300`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Customer Orders
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No orders recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {orders.slice(0, 5).map((o) => (
                    <div
                      key={o.id}
                      className="py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {o.customerName}
                        </p>
                        <p className="text-slate-500 font-mono truncate">
                          {o.id} · {o.status}
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatKES(o.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INVENTORY MANAGEMENT (SQLite Server-Backed 200k+ SKUs) */}
      {tab === 'inventory' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 tabular-nums flex items-center gap-2">
                <Database className="w-4 h-4 text-sky-700" />
                SQLite Backend Inventory ({totalAllSkus.toLocaleString('en-KE')}{' '}
                SKUs)
              </h2>
              {importedCount > 0 && (
                <p className="text-xs text-sky-700 mt-0.5 tabular-nums">
                  Includes {importedCount.toLocaleString('en-KE')} imported
                  spreadsheet SKUs indexed on the backend
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {importedCount > 0 && (
                <button
                  type="button"
                  onClick={onClearBulkImport}
                  className="px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Bulk Import
                </button>
              )}
              <button
                type="button"
                onClick={onExportExcel}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => setShowExcelImporter((s) => !s)}
                className="px-3.5 py-2 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Import Excel / CSV (200k+ Ready)
              </button>
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`}
                />
                {seeding ? 'Syncing...' : 'Sync Default Catalog'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((s) => !s)}
                className="px-4 py-2 text-xs font-semibold text-white bg-pink-600 rounded-lg hover:bg-pink-700 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            </div>
          </div>

          {showExcelImporter && (
            <div className="bg-white border border-sky-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Bulk Import Medications &amp; Price Positioning (.xlsx /
                    .xls / .csv)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Streams 200,000+ rows in chunks to the backend SQLite
                    database (`data/inventory.db`), keeping competitor benchmarks
                    strictly server-side.
                  </p>
                </div>
                <label className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer inline-flex items-center gap-2">
                  <Upload className="w-3.5 h-3.5" />
                  {excelFileName
                    ? 'Choose Another Sheet'
                    : 'Select Excel / CSV File'}
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleExcelFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              {parseProgress && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                    <span>Parsing spreadsheet rows...</span>
                    <span>
                      {parseProgress.processed.toLocaleString('en-KE')} /{' '}
                      {parseProgress.total.toLocaleString('en-KE')}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-600 transition-all"
                      style={{
                        width: `${Math.round((parseProgress.processed / Math.max(1, parseProgress.total)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {uploadProgress && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-pink-700 font-medium tabular-nums">
                    <span>Persisting chunks to SQLite backend...</span>
                    <span>
                      {uploadProgress.uploaded.toLocaleString('en-KE')} /{' '}
                      {uploadProgress.total.toLocaleString('en-KE')}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-pink-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-pink-600 transition-all"
                      style={{
                        width: `${Math.round((uploadProgress.uploaded / Math.max(1, uploadProgress.total)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {excelError && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                  {excelError}
                </p>
              )}

              {parsedResult && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-900 tabular-nums">
                        Parsed{' '}
                        {parsedResult.products.length.toLocaleString('en-KE')}{' '}
                        SKUs from {excelFileName}
                        {parsedResult.sheetsMatched.length > 0 &&
                          ` (${parsedResult.sheetsMatched.join(', ')})`}
                      </p>
                      <p className="text-slate-600 tabular-nums">
                        Aligned categories: Beauty{' '}
                        {parsedResult.categoryCounts.beauty.toLocaleString('en-KE')}{' '}
                        · Medication{' '}
                        {parsedResult.categoryCounts.medication.toLocaleString('en-KE')}{' '}
                        · Kids{' '}
                        {parsedResult.categoryCounts.kids.toLocaleString('en-KE')}{' '}
                        · Supplements{' '}
                        {parsedResult.categoryCounts.supplements.toLocaleString('en-KE')}{' '}
                        · Prescriptions{' '}
                        {parsedResult.categoryCounts.prescription.toLocaleString('en-KE')}
                      </p>
                      <p className="text-slate-600 tabular-nums">
                        Internal check:{' '}
                        {parsedResult.marginRiskCount.toLocaleString('en-KE')}{' '}
                        SKUs flagged &ldquo;Margin risk&rdquo; (&lt;20%
                        indicative margin on register cost)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={syncTopToFirestore}
                          onChange={(e) =>
                            setSyncTopToFirestore(e.target.checked)
                          }
                          className="w-4 h-4 accent-slate-900 rounded"
                        />
                        Sync top 200 SKUs to Firestore
                      </label>
                      <button
                        type="button"
                        onClick={handleConfirmExcelImport}
                        disabled={importingExcel}
                        className="px-4 py-2 text-xs font-semibold text-white bg-pink-600 hover:bg-pink-700 rounded-lg disabled:opacity-60"
                      >
                        {importingExcel
                          ? 'Uploading to Backend...'
                          : `Save All ${parsedResult.products.length.toLocaleString('en-KE')} SKUs`}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <th className="py-2 px-3">Medication</th>
                          <th className="py-2 px-3">Department</th>
                          <th className="py-2 px-3">System Price</th>
                          <th className="py-2 px-3">In-Store List</th>
                          <th className="py-2 px-3">Indicative Margin</th>
                          <th className="py-2 px-3">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedResult.products.slice(0, 50).map((row, i) => {
                          const pr = parsedResult.pricingRecords[i];
                          return (
                            <tr key={row.id}>
                              <td className="py-2 px-3 font-medium text-slate-900">
                                {row.name}
                              </td>
                              <td className="py-2 px-3 text-slate-600">
                                {CATEGORY_THEMES[row.category].shortLabel}
                              </td>
                              <td className="py-2 px-3 font-semibold tabular-nums">
                                {formatKES(row.price)}
                              </td>
                              <td className="py-2 px-3 tabular-nums text-slate-600">
                                {formatKES(pr?.inStoreListPrice || row.price)}
                              </td>
                              <td className="py-2 px-3 tabular-nums">
                                {pr?.indicativeMarginPct !== undefined ? (
                                  <span
                                    className={
                                      pr.marginRisk
                                        ? 'text-rose-700 font-semibold'
                                        : 'text-emerald-700'
                                    }
                                  >
                                    {pr.indicativeMarginPct}%
                                    {pr.marginRisk ? ' · Margin risk' : ''}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-2 px-3 tabular-nums">
                                {row.stock}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {showAddForm && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-white border border-slate-200 rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Brand
                </label>
                <input
                  type="text"
                  required
                  value={prodBrand}
                  onChange={(e) => setProdBrand(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={prodCategory}
                  onChange={(e) =>
                    setProdCategory(e.target.value as ProductCategory)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  <option value="beauty">Beauty Products</option>
                  <option value="medication">Medication</option>
                  <option value="kids">Kids</option>
                  <option value="supplements">Health &amp; Nutrition</option>
                  <option value="prescription">Prescription Medication</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dosage / Size
                </label>
                <input
                  type="text"
                  required
                  value={prodDosage}
                  onChange={(e) => setProdDosage(e.target.value)}
                  placeholder="30 Tablets"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  System Price (KES)
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Stock
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Clinical Description
                </label>
                <input
                  type="text"
                  required
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex items-end justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 pb-2">
                  <input
                    type="checkbox"
                    checked={prodRx || prodCategory === 'prescription'}
                    onChange={(e) => setProdRx(e.target.checked)}
                    className="w-4 h-4 accent-slate-900"
                  />
                  Requires Rx
                </label>
                <button
                  type="submit"
                  disabled={savingProd}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                >
                  {savingProd ? 'Saving...' : 'Save SKU'}
                </button>
              </div>
            </form>
          )}

          {/* Inventory Search & Margin Risk Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={invSearch}
              onChange={(e) => onInvSearchChange(e.target.value)}
              placeholder="Search SQLite inventory by name, brand, dosage..."
              className="w-full sm:w-80 px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMarginRisk}
                onChange={(e) => onOnlyMarginRiskChange(e.target.checked)}
                className="w-4 h-4 accent-rose-600 rounded"
              />
              Show only Margin risk (&lt;20%)
            </label>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">System Price</th>
                  <th className="py-3 px-4">Internal Cost / Margin</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4 text-right">Stock Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {products.map((p) => {
                  const internal = internalPricingMap[p.id];
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.brand} · {p.dosageOrSize}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {CATEGORY_THEMES[p.category].shortLabel}
                        {p.requiresPrescription ? ' · Rx' : ''}
                      </td>
                      <td className="py-3 px-4 font-medium tabular-nums">
                        {formatKES(p.price)}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        {internal ? (
                          <div>
                            <span className="text-slate-600">
                              Cost:{' '}
                              {internal.registerCost
                                ? formatKES(internal.registerCost)
                                : '—'}
                            </span>
                            {internal.indicativeMarginPct !== undefined && (
                              <span
                                className={`block font-medium ${
                                  internal.marginRisk
                                    ? 'text-rose-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {internal.indicativeMarginPct}% margin
                                {internal.marginRisk ? ' (Margin risk)' : ''}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Manual</span>
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span
                          className={`font-semibold ${
                            p.stock <= 15 ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onToggleProductActive(p)}
                          className={`text-xs font-medium ${
                            p.active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {p.active ? 'Active' : 'Hidden'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p, -1)}
                          disabled={p.stock <= 0}
                          className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p, 10)}
                          className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-100"
                        >
                          +10
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {invTotalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="tabular-nums">
                Page {invPage} of {invTotalPages.toLocaleString('en-KE')} (
                {invFilteredTotal.toLocaleString('en-KE')} matching SKUs)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={invPage <= 1}
                  onClick={() => onInvPageChange(invPage - 1)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={invPage >= invTotalPages}
                  onClick={() => onInvPageChange(invPage + 1)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STRICTLY INTERNAL PRICE POSITIONING ENGINE */}
      {tab === 'pricing' && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 space-y-1">
              <p className="font-semibold">
                INTERNAL CONFIDENTIAL — Nourish &amp; Bloom Price Positioning
                Rulebook
              </p>
              <p>
                Competitor benchmarks (GoodLife &amp; Pharmaplus) and register
                cost margin flags are stored exclusively in the protected
                server-side `internal_pricing` table and are never returned to
                public storefront endpoints. Register cost is modelled, not
                invoiced; lines flagged Margin risk need an invoice-cost check.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                KES Price Positioning Simulator
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Chain Register Price (KES)
                  </label>
                  <input
                    type="number"
                    value={simRegPrice}
                    onChange={(e) => setSimRegPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Register Cost (KES)
                  </label>
                  <input
                    type="number"
                    value={simRegCost}
                    onChange={(e) => setSimRegCost(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    GoodLife Price (KES, optional)
                  </label>
                  <input
                    type="number"
                    value={simGoodlife}
                    onChange={(e) => setSimGoodlife(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Pharmaplus Price (KES, optional)
                  </label>
                  <input
                    type="number"
                    value={simPharmaplus}
                    onChange={(e) => setSimPharmaplus(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-slate-900 text-white rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Recommended Positioning Output
                </span>
                <span className="text-xs font-mono text-sky-300">
                  {simulatorOutput.source}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <p className="text-xs text-slate-400">System Price (Net)</p>
                  <p className="text-2xl font-semibold tabular-nums mt-0.5">
                    {formatKES(simulatorOutput.systemPrice)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">
                    In-Store List (10% disc returns to System)
                  </p>
                  <p className="text-2xl font-semibold text-sky-300 tabular-nums mt-0.5">
                    {formatKES(simulatorOutput.inStoreListPrice)}
                  </p>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-300">
                  Indicative Margin on Register Cost:
                </span>
                <span
                  className={`font-semibold tabular-nums inline-flex items-center gap-1 ${
                    simulatorOutput.marginRisk
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {simulatorOutput.marginRisk && (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  {simulatorOutput.indicativeMarginPct !== undefined
                    ? `${simulatorOutput.indicativeMarginPct}%${
                        simulatorOutput.marginRisk ? ' · Margin risk' : ''
                      }`
                    : 'N/A'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {simulatorOutput.guidanceNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & PRESCRIPTION VERIFICATION */}
      {tab === 'fulfillment' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Pharmacist Prescription Verification Queue ({prescriptions.length}
              )
            </h2>
            {prescriptions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                No prescriptions uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {rx.medicationName} ({rx.dosage})
                        </p>
                        <p className="text-xs text-slate-500">
                          Patient: {rx.patientName} · Dr. {rx.doctorName}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          rx.status === 'approved'
                            ? 'text-emerald-700'
                            : rx.status === 'rejected'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {rx.status === 'approved'
                          ? 'Approved'
                          : rx.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending Review'}
                      </span>
                    </div>

                    {rx.previewDataUrl && (
                      <img
                        src={rx.previewDataUrl}
                        alt={`Prescription for ${rx.patientName}`}
                        className="w-full max-h-40 object-contain bg-slate-50 rounded-lg border border-slate-200"
                      />
                    )}

                    <input
                      type="text"
                      placeholder="Pharmacist verification notes..."
                      value={rxNotesMap[rx.id] ?? rx.pharmacistNotes ?? ''}
                      onChange={(e) =>
                        setRxNotesMap((m) => ({
                          ...m,
                          [rx.id]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onReviewPrescription(
                            rx,
                            'approved',
                            rxNotesMap[rx.id] ||
                              'Verified by clinical pharmacist.',
                          )
                        }
                        className="flex-1 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve Rx
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onReviewPrescription(
                            rx,
                            'rejected',
                            rxNotesMap[rx.id] ||
                              'Unclear signature or dosage — please re-upload.',
                          )
                        }
                        className="flex-1 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg inline-flex items-center justify-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Customer Order Fulfillment ({orders.length})
            </h2>
            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {o.id}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">
                          {o.customerName}
                        </p>
                        <p className="text-slate-500">{o.customerEmail}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {o.items
                          .map((i) => `${i.quantity}x ${i.name}`)
                          .join(', ')}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 tabular-nums">
                        {formatKES(o.total)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          onChange={(e) =>
                            onUpdateOrderStatus(
                              o,
                              e.target.value as OrderStatus,
                            )
                          }
                          aria-label={`Order status for ${o.id}`}
                          className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium"
                        >
                          <option value="placed">Placed</option>
                          <option value="verified">Rx Verified</option>
                          <option value="preparing">Preparing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOMERS & PROMOTIONAL OFFERS */}
      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Registered Customer Accounts ({customers.length})
              </h2>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Tier</th>
                  <th className="py-3 px-4">Points</th>
                  <th className="py-3 px-4">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {customers.map((c) => (
                  <tr key={c.uid}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">
                        {c.displayName}
                      </p>
                      <p className="text-slate-500">{c.email}</p>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">
                      {c.loyaltyTier}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold">
                      {c.loyaltyPoints}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      {formatKES(c.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSendPromo}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-slate-900" />
              <h2 className="text-base font-semibold text-slate-900">
                Broadcast Promotional Offer
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Send a real-time notification alert to all signed-in pharmacy
              customers.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Offer Headline
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="Double Loyalty Points on Supplements"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Notification Message
              </label>
              <textarea
                rows={3}
                required
                maxLength={400}
                value={promoMessage}
                onChange={(e) => setPromoMessage(e.target.value)}
                placeholder="Enjoy 2x loyalty rewards on all Omega-3, Magnesium, and Probiotic formulations through Sunday."
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            {promoSent && (
              <p className="text-xs text-emerald-700 font-medium">
                {promoSent}
              </p>
            )}
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              Publish Offer Notification
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
