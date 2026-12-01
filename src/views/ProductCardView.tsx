/**
 * MVC View — Individual Storefront SKU Card
 * Displays KES price, in-store list price, rating, stock count, and Kid-Friendly styling.
 */
import React, { useState } from 'react';
import { FileCheck2, Pill, Plus, Star } from 'lucide-react';
import { CATEGORY_THEMES } from '../models/catalogModel';
import { computeInStoreListPrice, formatKES } from '../models/pricingModel';
import { Product } from '../models/types';
import { KidsMiniRainbowIcon, KidsRainbowCloudCartoon } from './KidsDecorations';

interface ProductCardViewProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCardView: React.FC<ProductCardViewProps> = ({
  product,
  onOpenDetail,
  onQuickAdd,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const catTheme = CATEGORY_THEMES[product.category];
  const isKidItem = product.category === 'kids';
  const outOfStock = product.stock <= 0;
  const inStoreList = computeInStoreListPrice(product.price);

  return (
    <article
      className={`group overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isKidItem
          ? 'bg-gradient-to-b from-white via-white to-sky-50/40 border-2 border-sky-200/80 hover:border-amber-300 rounded-2xl'
          : 'bg-white border border-slate-200 rounded-xl'
      }`}
    >
      {/* 4:3 Studio Image Container */}
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
      >
        {product.imageUrl && !imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div
            className={`w-full h-full ${catTheme.softSurface} flex flex-col items-center justify-center p-6 text-center`}
          >
            {isKidItem ? (
              <KidsRainbowCloudCartoon className="w-28 h-20 mb-1" />
            ) : (
              <Pill className={`w-8 h-8 mb-2 ${catTheme.accentText}`} />
            )}
            <span className="text-xs font-medium text-slate-600">
              {product.brand}
            </span>
          </div>
        )}

        {isKidItem && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100/95 border border-amber-200 text-[11px] font-semibold text-amber-900 shadow-xs">
            <KidsMiniRainbowIcon className="w-4 h-3.5" />
            Kid-Friendly
          </span>
        )}
      </button>

      {/* Product Details */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 truncate">
            <span className="font-medium text-slate-700">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span className={isKidItem ? 'text-cyan-700 font-medium' : ''}>
              {catTheme.shortLabel}
            </span>
            {product.requiresPrescription && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-indigo-700">Rx Required</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="text-left cursor-pointer focus-visible:outline-none"
          >
            <h3 className="text-base font-semibold text-slate-900 leading-snug group-hover:underline decoration-slate-300 underline-offset-4">
              {product.name}
            </h3>
          </button>

          <p className="text-xs text-slate-500 mt-1">{product.dosageOrSize}</p>
        </div>

        {/* Rating, KES Price & Action Row */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="flex items-baseline gap-2">
              <p className="text-base font-semibold text-slate-900 tabular-nums">
                {formatKES(product.price)}
              </p>
              {inStoreList > product.price && (
                <span className="text-xs text-slate-400 line-through tabular-nums">
                  {formatKES(inStoreList)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-medium text-slate-700">
                {product.ratingAvg.toFixed(1)}
              </span>
              <span>({product.reviewCount})</span>
              <span aria-hidden="true">·</span>
              <span className={outOfStock ? 'text-rose-600 font-medium' : ''}>
                {outOfStock ? 'Out of stock' : `${product.stock} left`}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() =>
              product.requiresPrescription
                ? onOpenDetail(product)
                : onQuickAdd(product)
            }
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              outOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : `${catTheme.accentBg} ${catTheme.accentHover} text-white cursor-pointer`
            }`}
          >
            {product.requiresPrescription ? (
              <>
                <FileCheck2 className="w-3.5 h-3.5" />
                Attach Rx
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Add to Bag
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
