/**
 * MVC Controller — Storefront Catalog, Search Autocomplete & Product Reviews
 * Paginates 200k+ SKUs from the SQLite/Django REST backend with Firestore fallback.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_PRODUCTS, INITIAL_REVIEWS } from '../models/catalogModel';
import { NavCategory, Product, Review } from '../models/types';
import {
  fetchAutocompleteSuggestions,
  fetchPublicInventoryPage,
  fetchRxInventory,
} from '../services/inventoryApiService';
import {
  subscribePublicProducts,
  subscribePublicReviews,
  submitProductReviewToFirestore,
} from '../services/pharmacyService';

// Keep each catalog page to 12 items (roughly 2-3 scrolls on desktop)
const PAGE_SIZE = 12;

export function useCatalogController(params: {
  isAdmin: boolean;
  userId?: string;
  authorName?: string;
  hasPurchasedProduct: (productId: string) => boolean;
}) {
  const [activeCategory, setActiveCategoryState] = useState<NavCategory>('all');
  const [searchQuery, setSearchQueryState] = useState('');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [firestoreReviews, setFirestoreReviews] = useState<Review[]>([]);

  // Backend-paginated storefront state (SQLite / Express or Django / Flask)
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [backendPageProducts, setBackendPageProducts] = useState<Product[]>([]);
  const [loadedCategory, setLoadedCategory] = useState<NavCategory>('all');
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [backendTotalCount, setBackendTotalCount] = useState(0);
  const [backendTotalPages, setBackendTotalPages] = useState(1);
  const [autocompleteSuggestions, setAutocompleteSuggestions] = useState<
    Product[]
  >([]);
  const [backendRxProducts, setBackendRxProducts] = useState<Product[]>([]);

  useEffect(() => {
    const unsubProducts = subscribePublicProducts(params.isAdmin, (list) => {
      setFirestoreProducts(list);
    });
    const unsubReviews = subscribePublicReviews((list) => {
      setFirestoreReviews(list);
    });
    return () => {
      unsubProducts();
      unsubReviews();
    };
  }, [params.isAdmin]);

  const reloadCatalog = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  // Load paginated storefront products from backend SQLite database
  useEffect(() => {
    const controller = new AbortController();
    setIsCatalogLoading(true);
    fetchPublicInventoryPage({
      category: activeCategory,
      q: searchQuery,
      page,
      pageSize: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setBackendAvailable(true);
        setBackendPageProducts(res.products);
        setLoadedCategory(activeCategory);
        setBackendTotalCount(res.total);
        setBackendTotalPages(res.totalPages);
        setIsCatalogLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setBackendAvailable(false);
        setLoadedCategory(activeCategory);
        setIsCatalogLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [activeCategory, searchQuery, page, refreshTick]);

  // Load autocomplete suggestions from backend when searching
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setAutocompleteSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchAutocompleteSuggestions(q)
        .then((items) => {
          if (!cancelled) setAutocompleteSuggestions(items);
        })
        .catch(() => {
          // Fallback handled below
        });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, refreshTick]);

  // Load Rx dispensary items from backend
  useEffect(() => {
    let cancelled = false;
    fetchRxInventory()
      .then((items) => {
        if (!cancelled && items.length > 0) setBackendRxProducts(items);
      })
      .catch(() => {
        // Fallback handled below
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const firestoreProductIds = useMemo(
    () => new Set(firestoreProducts.map((p) => p.id)),
    [firestoreProducts],
  );

  // Fallback local list when static-only
  const fallbackCatalog = useMemo(
    () => (firestoreProducts.length > 0 ? firestoreProducts : INITIAL_PRODUCTS),
    [firestoreProducts],
  );

  const fallbackFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fallbackCatalog.filter((p) => {
      if (!p.active) return false;
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.dosageOrSize.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [fallbackCatalog, activeCategory, searchQuery]);

  const isCategorySwitching =
    backendAvailable && (isCatalogLoading || loadedCategory !== activeCategory);

  const paginatedProducts = backendAvailable
    ? loadedCategory === activeCategory
      ? backendPageProducts
      : []
    : fallbackFiltered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totalFilteredCount = backendAvailable
    ? loadedCategory === activeCategory
      ? backendTotalCount
      : 0
    : fallbackFiltered.length;

  const totalPages = backendAvailable
    ? backendTotalPages
    : Math.max(1, Math.ceil(fallbackFiltered.length / PAGE_SIZE));

  const autocompleteMatches = useMemo(() => {
    if (backendAvailable && searchQuery.trim()) {
      return autocompleteSuggestions;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return fallbackCatalog
      .filter(
        (p) =>
          p.active &&
          (p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.dosageOrSize.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [
    backendAvailable,
    searchQuery,
    autocompleteSuggestions,
    fallbackCatalog,
  ]);

  const rxProducts = useMemo(() => {
    if (backendAvailable && backendRxProducts.length > 0) {
      return backendRxProducts;
    }
    return fallbackCatalog.filter((p) => p.requiresPrescription && p.active);
  }, [backendAvailable, backendRxProducts, fallbackCatalog]);

  const reviews = useMemo(
    () => (firestoreReviews.length > 0 ? firestoreReviews : INITIAL_REVIEWS),
    [firestoreReviews],
  );

  const setActiveCategory = useCallback((cat: NavCategory) => {
    setActiveCategoryState(cat);
    setPage(1);
  }, []);

  const setSearchQuery = useCallback((q: string) => {
    setSearchQueryState(q);
    setPage(1);
  }, []);

  const submitReview = async (
    product: Product,
    rating: number,
    title: string,
    comment: string,
  ) => {
    if (!params.userId) {
      throw new Error('Sign in required.');
    }
    if (!firestoreProductIds.has(product.id)) {
      throw new Error(
        'This item is currently served from the bulk SQLite catalog. Sync top items or seed Firestore to enable verified customer reviews on this SKU.',
      );
    }
    await submitProductReviewToFirestore({
      userId: params.userId,
      authorName: params.authorName || 'Verified Customer',
      product,
      rating,
      title,
      comment,
      verifiedPurchase: params.hasPurchasedProduct(product.id),
      updateProductInFirestore: true,
    });
  };

  return {
    products: paginatedProducts,
    firestoreProductIds,
    reviews,
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
    autocompleteMatches,
    totalFilteredCount,
    paginatedProducts,
    isCatalogLoading: isCategorySwitching,
    page: Math.min(page, totalPages),
    setPage,
    pageSize: PAGE_SIZE,
    totalPages,
    rxProducts,
    submitReview,
    reloadCatalog,
  };
}
