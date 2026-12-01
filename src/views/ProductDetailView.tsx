import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Minus,
  Pill,
  Plus,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { CATEGORY_THEMES } from '../models/catalogModel';
import {
  calculateOrderPointsEarned,
  computeInStoreListPrice,
  formatKES,
} from '../models/pricingModel';
import { Prescription, Product, Review } from '../models/types';

interface ProductDetailViewProps {
  product: Product | null;
  reviews: Review[];
  prescriptions: Prescription[];
  isSignedIn: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number, prescriptionId?: string) => void;
  onGoToUploadRx: (product: Product) => void;
  onSubmitReview: (
    product: Product,
    rating: number,
    title: string,
    comment: string,
  ) => Promise<void>;
  onRequireSignIn: () => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  reviews,
  prescriptions,
  isSignedIn,
  onClose,
  onAddToCart,
  onGoToUploadRx,
  onSubmitReview,
  onRequireSignIn,
}) => {
  const [qty, setQty] = useState(1);
  const [selectedRxId, setSelectedRxId] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  const productReviews = useMemo(
    () => (product ? reviews.filter((r) => r.productId === product.id) : []),
    [product, reviews],
  );

  const usablePrescriptions = useMemo(
    () =>
      prescriptions.filter(
        (rx) => rx.status === 'approved' || rx.status === 'pending_review',
      ),
    [prescriptions],
  );

  React.useEffect(() => {
    setQty(1);
    setSelectedRxId('');
    setReviewError('');
    setReviewSuccess('');
  }, [product?.id]);

  React.useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const catTheme = CATEGORY_THEMES[product.category];
  const outOfStock = product.stock <= 0;
  const inStoreList = computeInStoreListPrice(product.price);
  const pointsEarned = calculateOrderPointsEarned(product.price * qty, 'Bronze');

  const handleAdd = () => {
    if (product.requiresPrescription) {
      if (!selectedRxId) {
        onGoToUploadRx(product);
        onClose();
        return;
      }
      onAddToCart(product, qty, selectedRxId);
    } else {
      onAddToCart(product, qty);
    }
    onClose();
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (reviewTitle.trim().length < 2 || reviewComment.trim().length < 4) {
      setReviewError(
        'Please add a brief headline and at least a short review comment.',
      );
      return;
    }
    setSubmittingReview(true);
    try {
      await onSubmitReview(
        product,
        rating,
        reviewTitle.trim(),
        reviewComment.trim(),
      );
      setReviewTitle('');
      setReviewComment('');
      setRating(5);
      setReviewSuccess('Thank you! Your review has been published.');
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Unable to submit review.',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span className="font-medium text-slate-700">{product.brand}</span>
            <span>/</span>
            <span>{catTheme.label}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Purchase Module */}
        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8 border-b border-slate-100">
          <div className="aspect-[4/3] bg-slate-100 rounded-xl overflow-hidden">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className={`w-full h-full ${catTheme.softSurface} flex items-center justify-center`}
              >
                <Pill className={`w-12 h-12 ${catTheme.accentText}`} />
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 leading-tight">
                {product.name}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600 tabular-nums">
                <span className="text-xl font-semibold text-slate-900">
                  {formatKES(product.price)}
                </span>
                {inStoreList > product.price && (
                  <span className="text-xs text-slate-400 line-through">
                    {formatKES(inStoreList)} in-store
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span>{product.dosageOrSize}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {product.ratingAvg.toFixed(1)} ({productReviews.length} reviews)
                </span>
              </div>

              <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                {product.description}
              </p>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Earn{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {pointsEarned} loyalty points
                  </strong>{' '}
                  (10% online member pricing applied) ·{' '}
                  {outOfStock
                    ? 'Currently out of stock'
                    : `${product.stock} units in dispensary`}
                </span>
              </div>

              {product.requiresPrescription && (
                <div className="mt-5 p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
                  <p className="text-xs font-semibold text-indigo-950 mb-2 flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-indigo-700" />
                    Prescription Verification Required
                  </p>
                  {usablePrescriptions.length > 0 ? (
                    <div className="space-y-2">
                      <select
                        value={selectedRxId}
                        onChange={(e) => setSelectedRxId(e.target.value)}
                        aria-label="Select prescription"
                        className="w-full px-3 py-2 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                      >
                        <option value="">
                          Select an uploaded prescription...
                        </option>
                        {usablePrescriptions.map((rx) => (
                          <option key={rx.id} value={rx.id}>
                            {rx.medicationName} ({rx.dosage}) —{' '}
                            {rx.status === 'approved'
                              ? 'Verified'
                              : 'Pending Pharmacist Review'}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          onGoToUploadRx(product);
                          onClose();
                        }}
                        className="text-xs font-medium text-indigo-800 hover:underline"
                      >
                        Or upload a new prescription document
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-indigo-900">
                        Upload your physician&rsquo;s prescription so our
                        licensed pharmacist can verify and dispense this
                        medication.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onGoToUploadRx(product);
                          onClose();
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 transition-colors"
                      >
                        Upload Prescription Now
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quantity Stepper + Primary CTA */}
            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-slate-600 hover:text-slate-900"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-3 text-sm font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQty((q) => Math.min(Math.max(1, product.stock), q + 1))
                  }
                  aria-label="Increase quantity"
                  className="p-2.5 text-slate-600 hover:text-slate-900"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAdd}
                className={`flex-1 py-3 px-5 text-sm font-semibold text-white rounded-lg transition-colors ${
                  outOfStock
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : `${catTheme.accentBg} ${catTheme.accentHover}`
                }`}
              >
                {product.requiresPrescription && !selectedRxId
                  ? 'Upload Prescription to Order'
                  : `Add to Bag · ${formatKES(product.price * qty)}`}
              </button>
            </div>
          </div>
        </div>

        {/* Customer Reviews & Ratings Section */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">
              Customer Reviews ({productReviews.length})
            </h3>

            {productReviews.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 border border-dashed border-slate-200 rounded-xl text-center">
                No reviews yet for this product. Be the first to share your
                experience.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {productReviews.map((rev) => (
                  <div key={rev.id} className="py-4 first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-slate-500">
                        {rev.authorName}
                        {rev.verifiedPurchase ? ' · Verified Buyer' : ''}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 mt-1.5">
                      {rev.title}
                    </h4>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleReviewSubmit}
              className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4"
            >
              <h4 className="text-sm font-semibold text-slate-900">
                Rate &amp; Review This Item
              </h4>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Your Rating
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1"
                    >
                      <Star
                        className={`w-5 h-5 transition-colors ${
                          star <= rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="rev-title"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Review Headline
                </label>
                <input
                  id="rev-title"
                  type="text"
                  maxLength={120}
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Effective and gentle"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="rev-comment"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Share Your Experience
                </label>
                <textarea
                  id="rev-comment"
                  rows={3}
                  maxLength={800}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How did this product work for you?"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {reviewError && (
                <p className="text-xs text-rose-700 font-medium">
                  {reviewError}
                </p>
              )}
              {reviewSuccess && (
                <p className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {reviewSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingReview}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {submittingReview
                  ? 'Publishing Review...'
                  : isSignedIn
                    ? 'Submit Review'
                    : 'Sign In to Review'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
