/**
 * MVC View — Color-Shifting Top Bar, Search Autocomplete & Navigation
 * Controls active category theme switching, instant search dropdown, alerts, and cart drawer trigger.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronRight,
  FilePlus2,
  PackageCheck,
  Search,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  BRAND_LOGO_URL,
  CATEGORY_NAV_ITEMS,
  CATEGORY_THEMES,
} from '../models/catalogModel';
import { formatKES } from '../models/pricingModel';
import {
  AppView,
  AuthUserSummary,
  NavCategory,
  NotificationItem,
  Product,
} from '../models/types';

interface NavbarViewProps {
  activeCategory: NavCategory;
  onSelectCategory: (cat: NavCategory) => void;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  autocompleteMatches: Product[];
  onSelectProduct: (product: Product) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  cartSubtotal: number;
  onOpenCart: () => void;
  user: AuthUserSummary | null;
  isAdmin: boolean;
  onSignIn: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
}

export const NavbarView: React.FC<NavbarViewProps> = ({
  activeCategory,
  onSelectCategory,
  activeView,
  onSelectView,
  autocompleteMatches,
  onSelectProduct,
  searchQuery,
  onSearchChange,
  cartCount,
  cartSubtotal,
  onOpenCart,
  user,
  isAdmin,
  onSignIn,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) => {
  const theme = CATEGORY_THEMES[activeCategory];
  const [searchFocused, setSearchFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCategoryClick = (cat: NavCategory) => {
    if (searchQuery.trim().length > 0) {
      onSearchChange('');
    }
    onSelectCategory(cat);
    onSelectView('storefront');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!autocompleteMatches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        prev < autocompleteMatches.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        prev > 0 ? prev - 1 : autocompleteMatches.length - 1,
      );
    } else if (e.key === 'Enter' && highlightedIdx >= 0) {
      e.preventDefault();
      const chosen = autocompleteMatches[highlightedIdx];
      if (chosen) {
        onSelectProduct(chosen);
        setSearchFocused(false);
        setHighlightedIdx(-1);
      }
    } else if (e.key === 'Escape') {
      setSearchFocused(false);
    }
  };

  return (
    <>
      <div className="sticky top-0 z-40">
        {/* Zone-Strict Color-Shifting Top Bar */}
        <header
          className={`${theme.navBg} ${theme.navBorder} border-b text-white transition-colors duration-300 ease-out`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 lg:gap-6">
            {/* Zone 1: Brand Mark + Single-line Wordmark */}
            <button
              type="button"
              onClick={() => handleCategoryClick('all')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded"
            >
              <img
                src={BRAND_LOGO_URL}
                alt="Nourish & Bloom Pharmacy"
                className="w-8 h-8 rounded-lg bg-white p-0.5 object-contain shrink-0"
              />
              <span className="font-display text-sm sm:text-base xl:text-lg font-semibold tracking-tight text-white">
                Nourish &amp; Bloom{' '}
                <span className="hidden lg:inline">Pharmacy</span>
              </span>
            </button>

            {/* Zone 2: Category Navigation Links (No scrollbars, single clean strip) */}
            <nav
              aria-label="Pharmacy categories"
              className="hidden md:flex items-center justify-center gap-2.5 lg:gap-5"
            >
              <button
                type="button"
                onClick={() => handleCategoryClick('all')}
                className={`relative py-2 text-xs lg:text-sm font-medium whitespace-nowrap shrink-0 transition-opacity ${
                  activeView === 'storefront' && activeCategory === 'all'
                    ? 'text-white opacity-100'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                All
                {activeView === 'storefront' && activeCategory === 'all' && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white rounded-full" />
                )}
              </button>
              {CATEGORY_NAV_ITEMS.map((catId) => {
                const cat = CATEGORY_THEMES[catId];
                const isActive =
                  activeView === 'storefront' && activeCategory === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => handleCategoryClick(catId)}
                    className={`relative py-2 text-xs lg:text-sm font-medium whitespace-nowrap shrink-0 transition-opacity ${
                      isActive
                        ? 'text-white opacity-100'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {cat.shortLabel}
                    {isActive && (
                      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white rounded-full" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => onSelectView('account')}
                  className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span className="max-w-[110px] truncate">
                    {user.displayName?.split(' ')[0] || 'My Account'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Sub-Toolbar: Search Autocomplete, App Views, Notifications & Bag */}
        <div className="bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
            {/* Mobile category horizontal strip */}
            <div className="flex md:hidden items-center gap-1.5 w-full overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => handleCategoryClick('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  activeCategory === 'all' && activeView === 'storefront'
                    ? `${theme.accentBg} text-white`
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                All
              </button>
              {CATEGORY_NAV_ITEMS.map((catId) => {
                const cat = CATEGORY_THEMES[catId];
                const active =
                  activeCategory === catId && activeView === 'storefront';
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => handleCategoryClick(catId)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? `${cat.accentBg} text-white`
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Autocomplete Search Bar */}
            <div
              ref={searchContainerRef}
              className="relative w-full md:w-auto md:flex-1 md:min-w-[220px] md:max-w-md"
            >
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setSearchFocused(true);
                    setHighlightedIdx(-1);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search skincare, ibuprofen, kids vitamins, Rx..."
                  aria-label="Search pharmacy products"
                  className={`w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${theme.ringColor} transition-all`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      setHighlightedIdx(-1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Autocomplete Dropdown */}
              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
                  {autocompleteMatches.length > 0 ? (
                    <ul role="listbox" aria-label="Search suggestions">
                      {autocompleteMatches.map((item, idx) => {
                        const catTheme = CATEGORY_THEMES[item.category];
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectProduct(item);
                                setSearchFocused(false);
                              }}
                              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                                idx === highlightedIdx
                                  ? 'bg-slate-100'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {item.name}
                                </p>
                                <p className="text-xs text-slate-500 truncate">
                                  {item.brand} · {catTheme.shortLabel}
                                  {item.requiresPrescription ? ' · Rx Required' : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-sm font-semibold text-slate-900 tabular-nums">
                                  {formatKES(item.price)}
                                </span>
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="px-4 py-4 text-sm text-slate-500">
                      No matching pharmacy items found for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Workspace View Switcher + Notifications + Bag */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'storefront', label: 'Shop' },
                    { id: 'prescriptions', label: 'Upload Rx' },
                    { id: 'orders', label: 'Orders' },
                    { id: 'loyalty', label: 'Rewards' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectView(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      activeView === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onSelectView('admin')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      activeView === 'admin'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Admin Panel
                  </button>
                )}
              </div>

              {/* Notification Center */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Notifications"
                  className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 text-[10px] font-semibold bg-rose-600 text-white rounded-full flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        Alerts &amp; Offers
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllNotificationsRead}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          {user
                            ? 'You are all caught up on order and promo updates.'
                            : 'Sign in to receive real-time order updates and loyalty alerts.'}
                        </div>
                      ) : (
                        notifications.slice(0, 10).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.read) onMarkNotificationRead(n.id);
                              if (n.relatedOrderId) onSelectView('orders');
                              setNotifOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                              n.read ? 'bg-white' : 'bg-slate-50/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900">
                                {n.title}
                              </p>
                              {!n.read && (
                                <span className="text-[11px] font-medium text-indigo-700 shrink-0">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Shopping Bag Button */}
              <button
                type="button"
                onClick={onOpenCart}
                className={`px-3.5 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${theme.accentBg} ${theme.accentHover}`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="tabular-nums">
                  Bag ({cartCount}) · {formatKES(cartSubtotal)}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around"
      >
        <button
          type="button"
          onClick={() => onSelectView('storefront')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
            activeView === 'storefront' ? theme.accentText : 'text-slate-500'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Shop</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('prescriptions')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
            activeView === 'prescriptions' ? theme.accentText : 'text-slate-500'
          }`}
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Rx Upload</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('orders')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
            activeView === 'orders' ? theme.accentText : 'text-slate-500'
          }`}
        >
          <PackageCheck className="w-4 h-4" />
          <span>Orders</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView(isAdmin ? 'admin' : 'loyalty')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
            activeView === 'admin' || activeView === 'loyalty'
              ? theme.accentText
              : 'text-slate-500'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>{isAdmin ? 'Admin' : 'Rewards'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenCart}
          className="flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-semibold text-slate-900"
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="tabular-nums">Bag ({cartCount})</span>
        </button>
      </nav>
    </>
  );
};
