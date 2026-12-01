import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  LogOut,
  Package,
  ShieldCheck,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import {
  formatKES,
  getTierMultiplier,
  getTierThresholdInfo,
} from '../models/pricingModel';
import {
  AuthUserSummary,
  Order,
  OrderStatus,
  UserProfile,
} from '../models/types';

interface CustomerDashboardViewProps {
  mode: 'orders' | 'loyalty' | 'account';
  user: AuthUserSummary | null;
  profile: UserProfile | null;
  orders: Order[];
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateProfile: (updates: {
    displayName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    allergies: string;
    emailNotifications: boolean;
  }) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onBrowseShop: () => void;
}

const TRACKING_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'placed', label: 'Placed' },
  { key: 'verified', label: 'Rx Verified' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

export const CustomerDashboardView: React.FC<CustomerDashboardViewProps> = ({
  mode,
  user,
  profile,
  orders,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onCancelOrder,
  onBrowseShop,
}) => {
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || '',
  );
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || '');
  const [postalCode, setPostalCode] = useState(profile?.postalCode || '');
  const [allergies, setAllergies] = useState(profile?.allergies || '');
  const [emailNotifications, setEmailNotifications] = useState(
    profile?.emailNotifications ?? true,
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  React.useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || user?.displayName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCity(profile.city || '');
      setPostalCode(profile.postalCode || '');
      setAllergies(profile.allergies || '');
      setEmailNotifications(profile.emailNotifications ?? true);
    }
  }, [profile, user]);

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
          <UserIcon className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-slate-900">
          Sign In to Access Your Pharmacy Portal
        </h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Track real-time medication deliveries, manage personal allergy
          records, and earn Nourish &amp; Bloom loyalty points on every purchase.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
        >
          Sign In with Google
        </button>
      </section>
    );
  }

  const points = profile?.loyaltyPoints || 0;
  const tierInfo = getTierThresholdInfo(points);
  const multiplier = getTierMultiplier(tierInfo.currentTier);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    try {
      await onUpdateProfile({
        displayName: displayName.trim() || user.displayName || 'Customer',
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        allergies: allergies.trim(),
        emailNotifications,
      });
      setSavedNotice('Personal profile and clinical preferences saved.');
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'loyalty') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-3">
            <p className="text-xs font-medium text-emerald-300">
              Nourish &amp; Bloom Loyalty Rewards · {tierInfo.currentTier} Member
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tabular-nums">
              {points.toLocaleString('en-KE')} Points Available
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              You earn 1 point per KES 10 spent ({multiplier}x tier multiplier).
              Redeem 1 point for KES 1.00 off at checkout (50 pts minimum).
            </p>
          </div>

          <div className="md:col-span-5 bg-slate-800/80 border border-slate-700 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">
                {tierInfo.nextTier
                  ? `Progress to ${tierInfo.nextTier}`
                  : 'Highest Tier Unlocked'}
              </span>
              <span className="font-mono text-white tabular-nums">
                {points} / {tierInfo.nextTarget} pts
              </span>
            </div>
            <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${tierInfo.progressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-300">
              Redeemable value today:{' '}
              <strong className="text-white tabular-nums">
                {formatKES(points)}
              </strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              tier: 'Bronze',
              range: '0 – 999 pts',
              benefit: '1 pt per KES 10 spent across all pharmacy departments',
            },
            {
              tier: 'Silver',
              range: '1,000 – 2,499 pts',
              benefit: '1.25x points multiplier & priority Rx review',
            },
            {
              tier: 'Gold',
              range: '2,500 – 4,999 pts',
              benefit: '1.5x points multiplier & same-day express courier',
            },
            {
              tier: 'Platinum',
              range: '5,000+ pts',
              benefit: '2x points multiplier & complimentary pharmacist consults',
            },
          ].map((t) => {
            const active = tierInfo.currentTier === t.tier;
            return (
              <div
                key={t.tier}
                className={`p-5 rounded-xl border ${
                  active
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {t.tier}
                  </span>
                  <Award
                    className={`w-4 h-4 ${
                      active ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                </div>
                <p className="text-xs font-mono text-slate-500 mb-2">
                  {t.range}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {t.benefit}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (mode === 'account') {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
              Customer Profile &amp; Clinical Preferences
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {user.email} · {profile?.loyaltyTier || 'Bronze'} Member ·{' '}
              <span className="tabular-nums">
                {profile?.loyaltyPoints || 0} pts
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone Number (Courier &amp; M-Pesa Alerts)
              </label>
              <input
                type="tel"
                maxLength={32}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254 712 345 678"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Delivery Street Address
              </label>
              <input
                type="text"
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Kilimani Ring Rd, Apt 4B"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                City / County
              </label>
              <input
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Nairobi"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Postal Code
              </label>
              <input
                type="text"
                maxLength={24}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="00100"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Known Drug Allergies &amp; Sensitivities (Shared with
                Pharmacist)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin sensitivity, lactose intolerance, or None"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="w-4 h-4 accent-slate-900 rounded"
            />
            Receive order status notifications and seasonal pharmacy offers
          </label>

          {savedNotice && (
            <p className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {savedNotice}
            </p>
          )}

          <div>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving Changes...' : 'Save Profile Settings'}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Order History &amp; Live Tracking
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time dispensary status from pharmacist verification to
            doorstep delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseShop}
          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
        >
          Shop Pharmacy
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">
            No orders placed yet
          </h2>
          <p className="text-sm text-slate-500">
            When you check out, your live tracking timeline and digital receipt
            will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const currentStepIdx = TRACKING_STEPS.findIndex(
              (s) => s.key === order.status,
            );
            const isCancelled = order.status === 'cancelled';

            return (
              <div
                key={order.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span>{order.id}</span>
                      {order.trackingNumber && (
                        <>
                          <span>·</span>
                          <span>Tracking: {order.trackingNumber}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1">
                      {order.items
                        .map((i) => `${i.quantity}x ${i.name}`)
                        .join(', ')}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Ship to: {order.shippingAddress} · Paid via{' '}
                      {order.paymentLast4 || order.paymentMethod}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-semibold text-slate-900 tabular-nums">
                      {formatKES(order.total)}
                    </p>
                    <p className="text-xs text-emerald-700 tabular-nums">
                      +{order.pointsEarned} loyalty pts
                    </p>
                    {order.status === 'placed' && (
                      <button
                        type="button"
                        onClick={() => onCancelOrder(order.id)}
                        className="mt-2 text-xs font-medium text-rose-700 hover:underline"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>

                {isCancelled ? (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs font-medium text-rose-800">
                    Order Cancelled — No further fulfillment will occur.
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-2">
                    {TRACKING_STEPS.map((step, idx) => {
                      const reached = currentStepIdx >= idx;
                      return (
                        <div key={step.key} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached ? 'bg-emerald-600' : 'bg-slate-200'
                            }`}
                          />
                          <div className="flex items-center gap-1 text-[11px] font-medium">
                            {step.key === 'shipped' ? (
                              <Truck
                                className={`w-3 h-3 ${
                                  reached
                                    ? 'text-emerald-700'
                                    : 'text-slate-400'
                                }`}
                              />
                            ) : (
                              <ShieldCheck
                                className={`w-3 h-3 ${
                                  reached
                                    ? 'text-emerald-700'
                                    : 'text-slate-400'
                                }`}
                              />
                            )}
                            <span
                              className={
                                reached ? 'text-slate-900' : 'text-slate-400'
                              }
                            >
                              {step.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
