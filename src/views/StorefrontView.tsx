/**
 * MVC View — Storefront Landing, Kids Theme & Paginated Catalog Grid
 * Renders the department hero, Little Bloomers kids experience, and 12-item paginated SKU grid.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Baby,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
} from 'lucide-react';
import {
  BRAND_LOGO_URL,
  CATEGORY_HERO_IMAGES,
  CATEGORY_THEMES,
} from '../models/catalogModel';
import { NavCategory, Product } from '../models/types';
import {
  KidsMiniRainbowIcon,
  KidsPageWatermarkLayer,
} from './KidsDecorations';
import { ProductCardView } from './ProductCardView';

interface StorefrontViewProps {
  activeCategory: NavCategory;
  searchQuery: string;
  onQuickSearch: (q: string) => void;
  onResetFilters: () => void;
  paginatedProducts: Product[];
  isCatalogLoading: boolean;
  totalFilteredCount: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenPrescriptions: () => void;
}

const KIDS_STAGE_FILTERS = [
  { id: 'all', label: 'All Kids Care', keyword: '' },
  { id: 'drops', label: 'Infant Drops (0–2 yrs)', keyword: 'drop' },
  { id: 'gummies', label: 'Immune Gummies (2+ yrs)', keyword: 'gumm' },
  { id: 'fever', label: 'Gentle Fever Relief', keyword: 'fever' },
] as const;

type KidsStageId = (typeof KIDS_STAGE_FILTERS)[number]['id'];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  activeCategory,
  searchQuery,
  onQuickSearch,
  onResetFilters,
  paginatedProducts,
  isCatalogLoading,
  totalFilteredCount,
  page,
  totalPages,
  onPageChange,
  onOpenDetail,
  onQuickAdd,
  onOpenPrescriptions,
}) => {
  const activeTheme = CATEGORY_THEMES[activeCategory];
  const isKids = activeCategory === 'kids';
  const heroImg = CATEGORY_HERO_IMAGES[activeCategory];
  const [kidsStage, setKidsStage] = useState<KidsStageId>('all');

  // Reset stage chip when switching away from Kids or when search is cleared externally
  useEffect(() => {
    if (!isKids || searchQuery.trim() === '') {
      setKidsStage('all');
    }
  }, [isKids, searchQuery]);

  const handleKidsStageSelect = (stageId: KidsStageId, keyword: string) => {
    setKidsStage(stageId);
    // For huge 200k-row datasets, push keyword to backend pagination; for <=12 items, filter locally in 0ms
    if (totalFilteredCount > 12 || searchQuery.trim().length > 0) {
      onQuickSearch(keyword);
    }
  };

  const scrollToCatalog = () => {
    if (isKids) {
      setKidsStage('all');
      if (searchQuery.trim().length > 0) {
        onQuickSearch('');
      }
    }
    const gridEl = document.getElementById('catalog-grid');
    if (gridEl) {
      gridEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      gridEl.focus({ preventScroll: true });
    }
  };

  const visibleProducts = useMemo(() => {
    if (!isKids || kidsStage === 'all' || totalFilteredCount > 12) {
      return paginatedProducts;
    }
    const stageDef = KIDS_STAGE_FILTERS.find((s) => s.id === kidsStage);
    const kw = stageDef?.keyword.toLowerCase() || '';
    if (!kw) return paginatedProducts;
    return paginatedProducts.filter((p) =>
      `${p.name} ${p.description} ${p.dosageOrSize}`.toLowerCase().includes(kw),
    );
  }, [isKids, kidsStage, paginatedProducts, totalFilteredCount]);

  return (
    /* Relative canvas container so the Kids watermark stays anchored behind all storefront sections */
    <div className="relative overflow-x-clip">
      {/* Subtle animated rainbow & cartoon watermark placed in page whitespace (z-0, non-interactive) */}
      {isKids && <KidsPageWatermarkLayer />}

      {/* Storefront Hero (sits cleanly above the background watermark at z-10) */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-8 sm:pb-10">
        {isKids ? (
          /* Playful, Warm, Mobile-Responsive Kids Hero (slight translucency lets the z-0 watermark peek subtly behind margins without blocking text or photo) */
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-sky-50/85 via-amber-50/75 to-pink-50/85 backdrop-blur-[1px] grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
            <div className="lg:col-span-6 min-w-0 p-5 sm:p-8 lg:p-11 flex flex-col justify-center gap-4 sm:gap-5 relative z-10">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white border-2 border-amber-200 p-1.5 shrink-0 flex items-center justify-center shadow-xs">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="Nourish & Bloom Pharmacy Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-800">
                    <KidsMiniRainbowIcon className="w-5 h-4" />
                    <span className="truncate">
                      Little Bloomers · Ages 0–12
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    Nourish &amp; Bloom Family Pharmacy
                  </p>
                </div>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-semibold text-slate-900 tracking-tight leading-[1.12] text-balance">
                Gentle Care for Happy, Healthy Kids
              </h1>

              <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-xl">
                {activeTheme.description}
              </p>

              {/* Inline kid-care highlights (unboxed text so users aren't misled) */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-cyan-900">
                <span className="inline-flex items-center gap-1.5">
                  <Sun className="w-4 h-4 text-orange-500 shrink-0" />
                  Kid-Loved Berry &amp; Citrus Flavors
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Baby className="w-4 h-4 text-pink-500 shrink-0" />
                  Dye-Free &amp; Precision Dropper Dosing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <HeartHandshake className="w-4 h-4 text-cyan-700 shrink-0" />
                  Pediatrician-Checked Formulas
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-colors inline-flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  Shop Kids Essentials
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenPrescriptions}
                  className="px-5 py-2.5 text-sm font-semibold text-cyan-900 bg-white border border-sky-200 rounded-xl hover:bg-sky-50 transition-colors cursor-pointer"
                >
                  Submit Pediatric Rx
                </button>
              </div>
            </div>

            {/* Clean unobstructed pediatric hero photo */}
            <div className="lg:col-span-6 min-w-0 relative h-56 sm:h-72 lg:h-auto lg:min-h-[380px] bg-sky-100 overflow-hidden">
              <img
                src={heroImg}
                alt="Little Bloomers pediatric vitamins, gentle infant drops, and elderberry gummies"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        ) : (
          /* Standard Department Hero */
          <div
            className={`${activeTheme.softSurface} border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch transition-colors duration-300`}
          >
            <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-4 sm:gap-5 bg-white/85">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white border border-pink-100 p-1.5 shrink-0 flex items-center justify-center">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="Nourish & Bloom Pharmacy Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-pink-700 truncate">
                    Nourish &amp; Bloom Pharmacy
                  </p>
                  <p className="text-xs text-sky-700 font-medium truncate">
                    {activeTheme.label}
                  </p>
                </div>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-semibold text-slate-900 tracking-tight leading-[1.12] text-balance">
                {activeCategory === 'all'
                  ? 'Gentle Clinical Care, Built Around Your Wellness'
                  : activeTheme.label}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                {activeTheme.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeCategory === 'prescription') {
                      onOpenPrescriptions();
                    } else {
                      document
                        .getElementById('catalog-grid')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className={`px-5 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors inline-flex items-center gap-2 ${activeTheme.accentBg} ${activeTheme.accentHover}`}
                >
                  {activeCategory === 'prescription' ? (
                    <>
                      <FilePlus2 className="w-4 h-4" />
                      Upload Prescription
                    </>
                  ) : (
                    <>
                      Browse Collection
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenPrescriptions}
                  className="px-5 py-2.5 text-sm font-medium text-sky-800 bg-white border border-sky-200 rounded-lg hover:bg-sky-50 transition-colors"
                >
                  Submit Rx Script
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 h-56 sm:h-72 lg:h-auto lg:min-h-[380px] bg-slate-200">
              <img
                src={heroImg}
                alt={`${activeTheme.label} at Nourish & Bloom Pharmacy`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        {/* 4-Column Trust & Benefit Strip */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              icon: isKids ? Baby : ShieldCheck,
              title: isKids ? 'Pediatrician Trusted' : 'Pharmacist Verified',
              sub: isKids
                ? 'Gentle dosages sized for infants & kids'
                : 'Licensed review on every Rx script',
            },
            {
              icon: Truck,
              title: 'Live Order Tracking',
              sub: '5-step real-time courier milestones',
            },
            {
              icon: Award,
              title: '10% Online Advantage',
              sub: 'Plus loyalty rewards on every KES spent',
            },
            {
              icon: isKids ? Sun : Sparkles,
              title: isKids ? 'Sugar-Smart & Dye-Free' : '3 Payment Gateways',
              sub: isKids
                ? 'Zero artificial dyes or harsh fillers'
                : 'Cards, wallets & M-Pesa / local bank',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className={`${
                  isKids
                    ? 'bg-gradient-to-br from-white/90 to-sky-50/70 backdrop-blur-[1px] border-sky-200 rounded-2xl'
                    : 'bg-white border-slate-200 rounded-xl'
                } border p-4 flex items-start gap-3`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    isKids ? 'text-orange-500' : 'text-slate-700'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Single Unified Dispensary Catalog Section (z-10 keeps cards above the watermark) */}
      <section
        id="catalog-grid"
        tabIndex={-1}
        className="relative z-10 scroll-mt-44 md:scroll-mt-32 max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 focus:outline-none"
      >
        <div
          className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b pb-4 ${
            isKids ? 'border-sky-200' : 'border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              {isKids && <KidsMiniRainbowIcon className="w-5 h-4" />}
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                {activeCategory === 'all'
                  ? 'Dispensary & Wellness Catalog'
                  : activeTheme.label}
              </h2>
            </div>
            <p className="text-sm text-slate-500 mt-1 tabular-nums">
              {isCatalogLoading
                ? 'Loading verified formulations...'
                : `Showing ${visibleProducts.length} of ${totalFilteredCount.toLocaleString('en-KE')} verified formulations${
                    searchQuery ? ` matching "${searchQuery}"` : ''
                  }`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isKids &&
              KIDS_STAGE_FILTERS.map((stage) => {
                const activeStage = kidsStage === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() =>
                      handleKidsStageSelect(stage.id, stage.keyword)
                    }
                    className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${
                      activeStage
                        ? 'bg-cyan-700 text-white shadow-xs'
                        : 'bg-sky-50 border border-sky-200 text-cyan-900 hover:bg-sky-100'
                    }`}
                  >
                    {stage.label}
                  </button>
                );
              })}

            {(activeCategory !== 'all' ||
              searchQuery.trim().length > 0 ||
              kidsStage !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setKidsStage('all');
                  onResetFilters();
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                View Full Catalog
              </button>
            )}
          </div>
        </div>

        {activeCategory === 'prescription' && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-indigo-950">
                Prescription Upload Required for Rx Medications
              </h3>
              <p className="text-xs text-indigo-900 mt-1">
                Select an Rx item below to attach an existing script or upload a
                fresh photo/PDF for our pharmacist.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPrescriptions}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap shrink-0"
            >
              Open Prescription Upload Studio
            </button>
          </div>
        )}

        {isCatalogLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-100" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-slate-100 rounded" />
                  <div className="h-5 w-3/4 bg-slate-100 rounded" />
                  <div className="h-3 w-1/2 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center space-y-3">
            <p className="text-base font-semibold text-slate-900">
              No matching products found
            </p>
            <p className="text-sm text-slate-500">
              Try clearing your filter or switching pharmacy categories.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isKids && (kidsStage !== 'all' || searchQuery.trim().length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setKidsStage('all');
                    onQuickSearch('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg cursor-pointer"
                >
                  Show All Kids Care
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setKidsStage('all');
                  onResetFilters();
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                View Full Catalog
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {visibleProducts.map((product) => (
                <ProductCardView
                  key={product.id}
                  product={product}
                  onOpenDetail={onOpenDetail}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
                <p className="text-xs text-slate-500 tabular-nums">
                  Page {page} of {totalPages.toLocaleString('en-KE')}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Previous
                  </button>

                  {Array.from(
                    { length: Math.min(5, totalPages) },
                    (_, idx) => {
                      const startPage = Math.max(
                        1,
                        Math.min(page - 2, totalPages - 4),
                      );
                      const pNum = startPage + idx;
                      return (
                        <button
                          key={pNum}
                          type="button"
                          onClick={() => onPageChange(pNum)}
                          className={`min-w-[32px] px-2.5 py-1.5 text-xs font-semibold rounded-lg tabular-nums transition-colors ${
                            pNum === page
                              ? `${activeTheme.accentBg} text-white`
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {pNum}
                        </button>
                      );
                    },
                  )}

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
