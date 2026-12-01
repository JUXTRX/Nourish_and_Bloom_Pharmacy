/**
 * Application Entry Coordinator (MVC Root)
 * Wires domain controllers (Auth, Customer, Catalog, Cart, Admin) into pure view components.
 */
import React, { useCallback, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAdminController } from './controllers/useAdminController';
import { useAuthController } from './controllers/useAuthController';
import { useCartController } from './controllers/useCartController';
import { useCatalogController } from './controllers/useCatalogController';
import { useCustomerController } from './controllers/useCustomerController';
import { BRAND_LOGO_URL } from './models/catalogModel';
import { AppView, Product } from './models/types';
import { AdminDashboardView } from './views/AdminDashboardView';
import { CartDrawerView } from './views/CartDrawerView';
import { CheckoutModalView } from './views/CheckoutModalView';
import { CustomerDashboardView } from './views/CustomerDashboardView';
import { ErrorBoundary } from './views/ErrorBoundary';
import { NavbarView } from './views/NavbarView';
import { PrescriptionStudioView } from './views/PrescriptionStudioView';
import { ProductDetailView } from './views/ProductDetailView';
import { StorefrontView } from './views/StorefrontView';

function PharmacyApp() {
  const [activeView, setActiveView] = useState<AppView>('storefront');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [preselectedRxProduct, setPreselectedRxProduct] =
    useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  // Auto-dismissing transient notification banner shown at bottom-right
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? '' : curr));
    }, 3200);
  }, []);

  // 1. Authentication & Admin Role Controller
  const authCtrl = useAuthController();

  // 2. Customer Profile, Orders, Prescriptions & Loyalty Notifications Controller
  const customerCtrl = useCustomerController({
    userId: authCtrl.user?.uid,
    authReady: authCtrl.authReady,
    isAdmin: authCtrl.isAdmin,
    onNotify: showToast,
  });

  // 3. Storefront Catalog Pagination, Search Autocomplete & Reviews Controller
  const catalogCtrl = useCatalogController({
    isAdmin: authCtrl.isAdmin,
    userId: authCtrl.user?.uid,
    authorName:
      customerCtrl.profile?.displayName ||
      authCtrl.user?.displayName ||
      'Verified Customer',
    hasPurchasedProduct: customerCtrl.hasPurchasedProduct,
  });

  // 4. Shopping Bag & Checkout Controller
  const cartCtrl = useCartController({
    userId: authCtrl.user?.uid,
    userEmail: authCtrl.user?.email,
    profile: customerCtrl.profile,
    firestoreProductIds: catalogCtrl.firestoreProductIds,
    onStockUpdated: catalogCtrl.reloadCatalog,
    onNotify: showToast,
  });

  // 5. Admin Operations & Bulk Spreadsheet Import Controller
  const adminCtrl = useAdminController({
    userId: authCtrl.user?.uid,
    authReady: authCtrl.authReady,
    isAdmin: authCtrl.isAdmin,
    firestoreProductIds: catalogCtrl.firestoreProductIds,
    onCatalogMutated: catalogCtrl.reloadCatalog,
    onNotify: showToast,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 pb-16 md:pb-0">
      <NavbarView
        activeCategory={catalogCtrl.activeCategory}
        onSelectCategory={catalogCtrl.setActiveCategory}
        activeView={activeView}
        onSelectView={setActiveView}
        autocompleteMatches={catalogCtrl.autocompleteMatches}
        onSelectProduct={(p) => setSelectedProduct(p)}
        searchQuery={catalogCtrl.searchQuery}
        onSearchChange={catalogCtrl.setSearchQuery}
        cartCount={cartCtrl.cartCount}
        cartSubtotal={cartCtrl.cartSubtotal}
        onOpenCart={() => cartCtrl.setCartOpen(true)}
        user={authCtrl.user}
        isAdmin={authCtrl.isAdmin}
        onSignIn={authCtrl.signIn}
        notifications={customerCtrl.notifications}
        onMarkNotificationRead={customerCtrl.markNotificationRead}
        onMarkAllNotificationsRead={customerCtrl.markAllNotificationsRead}
      />

      <main className="flex-1">
        {activeView === 'storefront' && (
          <StorefrontView
            activeCategory={catalogCtrl.activeCategory}
            searchQuery={catalogCtrl.searchQuery}
            onQuickSearch={catalogCtrl.setSearchQuery}
            onResetFilters={() => {
              catalogCtrl.setSearchQuery('');
              catalogCtrl.setActiveCategory('all');
            }}
            paginatedProducts={catalogCtrl.paginatedProducts}
            isCatalogLoading={catalogCtrl.isCatalogLoading}
            totalFilteredCount={catalogCtrl.totalFilteredCount}
            page={catalogCtrl.page}
            totalPages={catalogCtrl.totalPages}
            onPageChange={(nextPage) => {
              catalogCtrl.setPage(nextPage);
              document
                .getElementById('catalog-grid')
                ?.scrollIntoView({ behavior: 'smooth' });
            }}
            onOpenDetail={(p) => setSelectedProduct(p)}
            onQuickAdd={(p) => cartCtrl.addToCart(p, 1)}
            onOpenPrescriptions={() => setActiveView('prescriptions')}
          />
        )}

        {activeView === 'prescriptions' && (
          <PrescriptionStudioView
            rxProducts={catalogCtrl.rxProducts}
            prescriptions={customerCtrl.prescriptions}
            preselectedProduct={preselectedRxProduct}
            isSignedIn={Boolean(authCtrl.user)}
            defaultPatientName={
              customerCtrl.profile?.displayName ||
              authCtrl.user?.displayName ||
              ''
            }
            onRequireSignIn={authCtrl.signIn}
            onSubmitPrescription={customerCtrl.submitPrescription}
            onAddToCartWithRx={(prod, rxId) => {
              cartCtrl.addToCart(prod, 1, rxId);
              cartCtrl.setCartOpen(true);
            }}
          />
        )}

        {(activeView === 'orders' ||
          activeView === 'loyalty' ||
          activeView === 'account') && (
          <CustomerDashboardView
            mode={activeView}
            user={authCtrl.user}
            profile={customerCtrl.profile}
            orders={customerCtrl.orders}
            onSignIn={authCtrl.signIn}
            onSignOut={authCtrl.signOut}
            onUpdateProfile={customerCtrl.updateProfile}
            onCancelOrder={customerCtrl.cancelOrder}
            onBrowseShop={() => setActiveView('storefront')}
          />
        )}

        {activeView === 'admin' && authCtrl.isAdmin && (
          <AdminDashboardView
            products={adminCtrl.adminProducts}
            internalPricingMap={adminCtrl.adminPricingMap}
            totalAllSkus={adminCtrl.totalAllSkus}
            importedCount={adminCtrl.importedCount}
            marginRiskCount={adminCtrl.marginRiskCount}
            lowStockCount={adminCtrl.lowStockCount}
            invSearch={adminCtrl.invSearch}
            onInvSearchChange={adminCtrl.setInvSearch}
            onlyMarginRisk={adminCtrl.onlyMarginRisk}
            onOnlyMarginRiskChange={adminCtrl.setOnlyMarginRisk}
            invPage={adminCtrl.invPage}
            invTotalPages={adminCtrl.invTotalPages}
            invFilteredTotal={adminCtrl.invFilteredTotal}
            onInvPageChange={adminCtrl.setInvPage}
            orders={customerCtrl.orders}
            prescriptions={customerCtrl.prescriptions}
            customers={customerCtrl.allCustomers}
            onSeedCatalog={adminCtrl.seedCatalog}
            onAddProduct={adminCtrl.addProduct}
            onParseSpreadsheet={adminCtrl.parseSpreadsheet}
            onCommitSpreadsheet={adminCtrl.commitSpreadsheetImport}
            onClearBulkImport={adminCtrl.clearBulkImport}
            onExportExcel={adminCtrl.exportExcel}
            onAdjustStock={adminCtrl.adjustStock}
            onToggleProductActive={adminCtrl.toggleProductActive}
            onUpdateOrderStatus={adminCtrl.updateOrderStatus}
            onReviewPrescription={adminCtrl.reviewPrescription}
            onPublishPromo={adminCtrl.publishPromo}
            onSimulatePricePositioning={adminCtrl.simulatePricePositioning}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGO_URL}
              alt="Nourish & Bloom Pharmacy"
              className="w-8 h-8 object-contain rounded"
            />
            <p>
              Nourish &amp; Bloom Pharmacy · Licensed Digital Apothecary &amp;
              Clinical Dispensary
            </p>
          </div>
          <p>
            Pharmacist Oversight · 10% Online Advantage · Encrypted Checkout
          </p>
        </div>
      </footer>

      <ProductDetailView
        product={selectedProduct}
        reviews={catalogCtrl.reviews}
        prescriptions={customerCtrl.prescriptions}
        isSignedIn={Boolean(authCtrl.user)}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={cartCtrl.addToCart}
        onGoToUploadRx={(prod) => {
          setPreselectedRxProduct(prod);
          setActiveView('prescriptions');
        }}
        onSubmitReview={catalogCtrl.submitReview}
        onRequireSignIn={authCtrl.signIn}
      />

      <CartDrawerView
        open={cartCtrl.cartOpen}
        items={cartCtrl.cart}
        activeCategory={catalogCtrl.activeCategory}
        onClose={() => cartCtrl.setCartOpen(false)}
        onUpdateQty={cartCtrl.updateCartQty}
        onRemoveItem={cartCtrl.removeCartItem}
        onCheckout={() => {
          cartCtrl.setCartOpen(false);
          cartCtrl.setCheckoutOpen(true);
        }}
      />

      <CheckoutModalView
        open={cartCtrl.checkoutOpen}
        items={cartCtrl.cart}
        profile={customerCtrl.profile}
        prescriptions={customerCtrl.prescriptions}
        isSignedIn={Boolean(authCtrl.user)}
        onClose={() => cartCtrl.setCheckoutOpen(false)}
        onRequireSignIn={authCtrl.signIn}
        onGoToUploadRx={() => setActiveView('prescriptions')}
        onPlaceOrder={cartCtrl.placeOrder}
        onViewOrders={() => setActiveView('orders')}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PharmacyApp />
    </ErrorBoundary>
  );
}
