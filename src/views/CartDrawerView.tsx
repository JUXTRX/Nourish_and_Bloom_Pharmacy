import React from 'react';
import {
  FileCheck2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_THEMES } from '../models/catalogModel';
import {
  calculateOrderPointsEarned,
  formatKES,
} from '../models/pricingModel';
import { CartItem, NavCategory } from '../models/types';

interface CartDrawerViewProps {
  open: boolean;
  items: CartItem[];
  activeCategory: NavCategory;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => void;
}

export const CartDrawerView: React.FC<CartDrawerViewProps> = ({
  open,
  items,
  activeCategory,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const theme = CATEGORY_THEMES[activeCategory];
  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );
  const potentialPoints = calculateOrderPointsEarned(subtotal, 'Bronze');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex justify-end"
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-slate-900" />
            <h2 className="text-base font-semibold text-slate-900">
              Your Pharmacy Bag
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                Your pharmacy bag is empty
              </p>
              <p className="text-xs text-slate-500">
                Add beauty essentials, OTC remedies, vitamins, or upload a
                prescription to get started.
              </p>
            </div>
          ) : (
            items.map(({ product, quantity, prescriptionId }) => (
              <div key={product.id} className="py-4 flex gap-4">
                <div className="w-20 h-16 bg-slate-100 rounded-lg overflow-hidden shrink-0">
                  {product.imageUrl && (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">
                      {product.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(product.id)}
                      aria-label={`Remove ${product.name}`}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 mt-0.5">
                    {product.brand} · {product.dosageOrSize}
                  </p>

                  {product.requiresPrescription && (
                    <p className="text-xs text-indigo-700 font-medium mt-1 inline-flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5" />
                      {prescriptionId
                        ? `Rx attached (${prescriptionId.slice(0, 10)})`
                        : 'Rx verification required'}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-slate-200 rounded-md">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, quantity - 1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-slate-600 hover:text-slate-900"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQty(
                            product.id,
                            Math.min(product.stock, quantity + 1),
                          )
                        }
                        aria-label="Increase quantity"
                        className="p-1.5 text-slate-600 hover:text-slate-900"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {formatKES(product.price * quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 bg-slate-50 border-t border-slate-200 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatKES(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-emerald-700">
                <span>Loyalty Rewards</span>
                <span className="font-medium tabular-nums">
                  +{potentialPoints} pts earned on purchase
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className={`w-full py-3 px-4 text-sm font-semibold text-white rounded-lg transition-colors ${theme.accentBg} ${theme.accentHover}`}
            >
              Proceed to Secure Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
