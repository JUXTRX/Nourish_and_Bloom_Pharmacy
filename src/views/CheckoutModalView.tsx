import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Lock,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import {
  calculateOrderPointsEarned,
  formatKES,
  getTierMultiplier,
} from '../models/pricingModel';
import {
  CartItem,
  Order,
  PaymentMethod,
  Prescription,
  UserProfile,
} from '../models/types';

interface CheckoutModalViewProps {
  open: boolean;
  items: CartItem[];
  profile: UserProfile | null;
  prescriptions: Prescription[];
  isSignedIn: boolean;
  onClose: () => void;
  onRequireSignIn: () => void;
  onGoToUploadRx: () => void;
  onPlaceOrder: (payload: {
    customerName: string;
    shippingAddress: string;
    paymentMethod: PaymentMethod;
    paymentLast4: string;
    pointsRedeemed: number;
    prescriptionId?: string;
  }) => Promise<Order>;
  onViewOrders: () => void;
}

export const CheckoutModalView: React.FC<CheckoutModalViewProps> = ({
  open,
  items,
  profile,
  prescriptions,
  isSignedIn,
  onClose,
  onRequireSignIn,
  onGoToUploadRx,
  onPlaceOrder,
  onViewOrders,
}) => {
  const [customerName, setCustomerName] = useState(
    profile?.displayName || '',
  );
  const [shippingAddress, setShippingAddress] = useState(
    [profile?.address, profile?.city, profile?.postalCode]
      .filter(Boolean)
      .join(', '),
  );
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('credit_card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [walletProvider, setWalletProvider] = useState('Apple Pay');
  const [bankName, setBankName] = useState('M-Pesa Express PayBill');
  const [bankAccountLast4, setBankAccountLast4] = useState('');
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [selectedRxId, setSelectedRxId] = useState(
    items.find((i) => i.prescriptionId)?.prescriptionId ||
      prescriptions[0]?.id ||
      '',
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  React.useEffect(() => {
    if (open) {
      if (profile?.displayName) setCustomerName(profile.displayName);
      const addr = [profile?.address, profile?.city, profile?.postalCode]
        .filter(Boolean)
        .join(', ');
      if (addr) setShippingAddress(addr);
      const itemRx = items.find((i) => i.prescriptionId)?.prescriptionId;
      if (itemRx) setSelectedRxId(itemRx);
      else if (prescriptions[0]?.id && !selectedRxId) {
        setSelectedRxId(prescriptions[0].id);
      }
    }
  }, [open, profile, items, prescriptions, selectedRxId]);

  const needsRx = useMemo(
    () => items.some((i) => i.product.requiresPrescription),
    [items],
  );

  const subtotal = useMemo(
    () =>
      Math.round(items.reduce((s, i) => s + i.product.price * i.quantity, 0)),
    [items],
  );

  // KES loyalty redemption: 1 point = KES 1.00 discount, min 50 pts, max 50% of subtotal
  const availablePoints = profile?.loyaltyPoints || 0;
  const maxRedeemablePoints = Math.min(
    availablePoints,
    Math.floor(subtotal * 0.5),
  );
  const usablePointsToRedeem =
    redeemPoints && maxRedeemablePoints >= 50 ? maxRedeemablePoints : 0;
  const discountAmount = usablePointsToRedeem;
  const total = Math.max(0, subtotal - discountAmount);
  const tierMultiplier = getTierMultiplier(profile?.loyaltyTier || 'Bronze');
  const pointsEarned = calculateOrderPointsEarned(
    total,
    profile?.loyaltyTier || 'Bronze',
  );

  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmedOrder(null);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const formatCardInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    if (customerName.trim().length < 2 || shippingAddress.trim().length < 5) {
      setErrorMsg('Please provide your full name and delivery address.');
      return;
    }

    if (needsRx && !selectedRxId) {
      setErrorMsg(
        'Your bag contains a prescription medication. Please select or upload a prescription first.',
      );
      return;
    }

    let paymentLast4 = '';
    if (paymentMethod === 'credit_card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (
        digits.length < 12 ||
        cardExpiry.trim().length < 4 ||
        cardCvc.trim().length < 3
      ) {
        setErrorMsg('Please enter valid card details (number, MM/YY, CVC).');
        return;
      }
      paymentLast4 = `Card •••• ${digits.slice(-4)}`;
    } else if (paymentMethod === 'digital_wallet') {
      paymentLast4 = walletProvider;
    } else {
      const acctDigits = bankAccountLast4.replace(/\D/g, '');
      if (acctDigits.length < 4) {
        setErrorMsg(
          'Please enter the last 4 digits of your local bank or mobile account.',
        );
        return;
      }
      paymentLast4 = `${bankName} •••• ${acctDigits.slice(-4)}`;
    }

    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        customerName: customerName.trim(),
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        paymentLast4,
        pointsRedeemed: usablePointsToRedeem,
        prescriptionId: needsRx ? selectedRxId : undefined,
      });
      setConfirmedOrder(order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete checkout.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Secure Pharmacy Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setConfirmedOrder(null);
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-semibold text-slate-900">
              {confirmedOrder ? 'Order Confirmed' : 'Secure Pharmacy Checkout'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close checkout"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-8 text-center space-y-6">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <p className="font-mono text-xs text-slate-500">
                Order {confirmedOrder.id} · Tracking{' '}
                {confirmedOrder.trackingNumber}
              </p>
              <h3 className="font-display text-2xl font-semibold text-slate-900">
                Order Confirmed — Preparing Shipment
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Thank you, {confirmedOrder.customerName}. You earned{' '}
                <strong className="text-slate-900 tabular-nums">
                  +{confirmedOrder.pointsEarned} loyalty points
                </strong>{' '}
                on this purchase.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-left max-w-md mx-auto space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method</span>
                <span className="font-medium text-slate-900">
                  {confirmedOrder.paymentLast4}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Delivery Address</span>
                <span className="font-medium text-slate-900 text-right max-w-[220px] truncate">
                  {confirmedOrder.shippingAddress}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-semibold">
                <span>Total Paid</span>
                <span className="tabular-nums">
                  {formatKES(confirmedOrder.total)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                  onViewOrders();
                }}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                Track Order Status
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            {!isSignedIn && (
              <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs">
                  Sign in with your Google account to complete encrypted
                  checkout, track delivery, and earn loyalty points.
                </p>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg shrink-0"
                >
                  Sign In Now
                </button>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Delivery Verification
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="chk-name"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Recipient Name
                  </label>
                  <input
                    id="chk-name"
                    type="text"
                    required
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="chk-address"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Delivery Street, Estate / City &amp; Postal Code
                  </label>
                  <input
                    id="chk-address"
                    type="text"
                    required
                    maxLength={300}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Kilimani Ring Rd, Apt 4B, Nairobi"
                    className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            </div>

            {needsRx && (
              <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-indigo-700" />
                    2. Linked Prescription Document
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToUploadRx();
                    }}
                    className="text-xs font-medium text-indigo-700 hover:underline"
                  >
                    Upload New Rx
                  </button>
                </div>
                {prescriptions.length > 0 ? (
                  <select
                    value={selectedRxId}
                    onChange={(e) => setSelectedRxId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                  >
                    <option value="">Select prescription on file...</option>
                    {prescriptions.map((rx) => (
                      <option key={rx.id} value={rx.id}>
                        {rx.medicationName} ({rx.dosage}) — Dr. {rx.doctorName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-indigo-900">
                    No prescription uploaded yet. Click &ldquo;Upload New
                    Rx&rdquo; to attach your doctor&rsquo;s script.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {needsRx ? '3.' : '2.'} Payment Method
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'credit_card',
                      label: 'Credit / Debit Card',
                      icon: CreditCard,
                    },
                    {
                      id: 'digital_wallet',
                      label: 'Digital Wallet',
                      icon: Smartphone,
                    },
                    {
                      id: 'local_bank',
                      label: 'M-Pesa & Local Bank',
                      icon: Building2,
                    },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-semibold">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'credit_card' && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-6 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Card Number
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) =>
                        setCardNumber(formatCardInput(e.target.value))
                      }
                      placeholder="4242 4242 4242 4242"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Expiry (MM/YY)
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="09/28"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      CVC
                    </label>
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvc}
                      onChange={(e) =>
                        setCardCvc(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="123"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'digital_wallet' && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Select Express Wallet
                  </label>
                  <select
                    value={walletProvider}
                    onChange={(e) => setWalletProvider(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="Apple Pay">Apple Pay (One-Tap Token)</option>
                    <option value="Google Pay">Google Pay (Express)</option>
                    <option value="PayPal Wallet">PayPal Digital Wallet</option>
                  </select>
                </div>
              )}

              {paymentMethod === 'local_bank' && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Mobile Money / Local Bank
                    </label>
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="M-Pesa Express PayBill">
                        M-Pesa Express PayBill
                      </option>
                      <option value="KCB / Equity Direct">
                        KCB / Equity Bank Direct
                      </option>
                      <option value="Airtel Money Direct">
                        Airtel Money Direct
                      </option>
                      <option value="PesaLink Instant Transfer">
                        PesaLink Instant Transfer
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Phone / Account Last 4 Digits
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={bankAccountLast4}
                      onChange={(e) =>
                        setBankAccountLast4(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="4821"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Award className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-emerald-950">
                    Loyalty Balance:{' '}
                    <span className="tabular-nums">{availablePoints} pts</span> (
                    {profile?.loyaltyTier || 'Bronze'} Tier · {tierMultiplier}x
                    earn)
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {maxRedeemablePoints >= 50
                      ? `Redeem ${maxRedeemablePoints} pts to save ${formatKES(maxRedeemablePoints)} (1 pt = KES 1)`
                      : 'Earn 50+ points to unlock instant KES checkout discounts.'}
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-950 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  disabled={maxRedeemablePoints < 50}
                  checked={redeemPoints}
                  onChange={(e) => setRedeemPoints(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700 rounded"
                />
                Redeem
              </label>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>
                  Subtotal ({items.reduce((s, i) => s + i.quantity, 0)} items)
                </span>
                <span className="tabular-nums">{formatKES(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Loyalty Redemption ({usablePointsToRedeem} pts)</span>
                  <span className="tabular-nums">
                    -{formatKES(discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Dispensary Courier Shipping</span>
                <span>Complimentary</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-100">
                <span>Total Due</span>
                <span className="tabular-nums">{formatKES(total)}</span>
              </div>
              <p className="text-xs text-slate-500 text-right tabular-nums">
                You will earn +{pointsEarned} loyalty points upon confirmation
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Authorizing & Syncing Order...'
                : `Pay ${formatKES(total)} & Place Order`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
