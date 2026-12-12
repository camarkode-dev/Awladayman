'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { createClient } from '@/lib/supabase/client';
import { notificationsApi } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useShopStore } from '@/stores/shop.store';
import { CheckoutModal } from '@/components/shop/checkout-modal';
import { AuthModal } from '@/components/shop/auth-modal';
import { StoreMenu } from '@/components/shop/store-menu';
import { cn, formatCurrency } from '@/lib/utils';
import { BrandMark } from '@/components/common/BrandMark';
import { StoreSocialLinks } from '@/components/common/StoreSocialLinks';
import { ProductImage } from '@/components/shop/product-image';
import { StoreLoading } from '@/components/common/StoreLoading';
import { useScrollLock } from '@/components/common/use-scroll-lock';
import { DEFAULT_PROMO_CODE } from '@/lib/shop-discount-codes';
import {
  ArrowUpDown,
  Bell,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Filter,
  Images,
  LayoutDashboard,
  Menu,
  Minus,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  ShoppingBag,
  ShoppingCart,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

type CatalogCategory = {
  id: string;
  name: string;
  nameAr?: string | null;
  color?: string | null;
  icon?: string | null;
  image?: string | null;
  _count?: { products: number };
};

type CatalogProduct = {
  id: string;
  name: string;
  nameAr?: string | null;
  sku?: string | null;
  barcode?: string | null;
  price: number;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
  taxRate?: number | null;
  image?: string | null;
  galleryImages?: Array<string | { url?: string; src?: string }> | null;
  description?: string | null;

  categoryId?: string | null;
  category?: CatalogCategory | null;
  createdAt: string;
};

type CatalogResponse = {
  categories: CatalogCategory[];
  products: CatalogProduct[];
  topProductIds?: string[];
  banners?: Array<{ id: string; title: string; description?: string | null; buttonText?: string | null; buttonUrl?: string | null; desktopImage: string; mobileImage?: string | null }>;
  inlineBanners?: Array<{ id: string; title: string; description?: string | null; buttonText?: string | null; buttonUrl?: string | null; desktopImage: string; mobileImage?: string | null }>;
  shop?: {
    id: string;
    name: string;
    nameAr?: string | null;
    phone?: string | null;
    currency?: string | null;
    taxRate?: number | null;
    logo?: string | null;
    invoiceSettings?: {
      address?: string | null;
      addressAr?: string | null;
      paymentName?: string | null;
      paymentPhone?: string | null;
      paymentEmail?: string | null;
      qrOneLabel?: string | null;
      qrOneValue?: string | null;
      qrTwoLabel?: string | null;
      qrTwoValue?: string | null;
      footerNote?: string | null;
      footerNoteAr?: string | null;
    } | null;
  } | null;
};

function normalizeCatalog(value: unknown): CatalogResponse {
  const outer = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const data = outer.data && typeof outer.data === 'object' ? (outer.data as Record<string, unknown>) : outer;

  return {
    categories: Array.isArray(data.categories) ? data.categories.filter(Boolean) as CatalogCategory[] : [],
    products: Array.isArray(data.products) ? data.products.filter(Boolean) as CatalogProduct[] : [],
    topProductIds: Array.isArray(data.topProductIds)
      ? data.topProductIds.filter((id): id is string => typeof id === 'string')
      : [],
    banners: Array.isArray(data.banners) ? data.banners.filter(Boolean) as CatalogResponse['banners'] : [],
    inlineBanners: Array.isArray(data.inlineBanners) ? data.inlineBanners.filter(Boolean) as CatalogResponse['inlineBanners'] : [],
    shop: data.shop && typeof data.shop === 'object' ? data.shop as CatalogResponse['shop'] : null,
  };
}

const SORT_OPTIONS = [
  { value: 'latest', label: 'الأحدث' },
  { value: 'price', label: 'السعر' },
  { value: 'top', label: 'الأكثر مبيعاً' },
  { value: 'name', label: 'الاسم' },
] as const;

const DASHBOARD_ROLES = new Set(['OWNER', 'ADMIN', 'CASHIER']);

function normalizeImages(product: CatalogProduct) {
  const gallery = Array.isArray(product.galleryImages) ? product.galleryImages : [];
  const images = gallery
    .map((image) => {
      if (typeof image === 'string') return image;
      if (image && typeof image === 'object') return image.url || image.src || '';
      return '';
    })
    .filter((image) => typeof image === 'string' && image.trim().length > 0);
  return [product.image, ...images].filter((image): image is string => typeof image === 'string' && image.trim().length > 0);
}

function productTitle(product: CatalogProduct) {
  return product.nameAr || product.name;
}

function priceInfo(product: CatalogProduct) {
  const current = product.price;
  const original = product.compareAtPrice && product.compareAtPrice > current ? product.compareAtPrice : null;
  return { current, original };
}

export function ShopStorefront({ initialCategoryId, pageTitle, pageDescription }: { initialCategoryId?: string; pageTitle?: string; pageDescription?: string } = {}) {
  const { theme, setTheme } = useTheme();
  const { user, initialize, isInitialized } = useAuthStore();
  const { currency } = useSettingsStore();
  const { cart, addItem, updateQuantity, removeItem, clearCart } = useShopStore();
  const [catalog, setCatalog] = useState<CatalogResponse>({ categories: [], products: [], topProductIds: [], inlineBanners: [], shop: null });
  const [activeBanner, setActiveBanner] = useState(0);
  const [loading, setLoading] = useState(true);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId || '');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<'latest' | 'price' | 'top' | 'name'>('latest');
  const [searchOpen, setSearchOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [catalogUnavailable, setCatalogUnavailable] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [shopNotifications, setShopNotifications] = useState<any[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const loadCatalogRef = useRef<(withSpinner?: boolean) => void>(() => {});
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const promoCode = DEFAULT_PROMO_CODE;

  const loadCatalog = useCallback(async (withSpinner = false) => {
    try {
      if (withSpinner) setLoading(true);
      else setRefreshing(true);
      setCatalogError('');
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryId) params.set('categoryId', categoryId);
      if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
      if (sort) params.set('sort', sort);
      params.set('limit', '200');
      const res = await fetch(`/api/shop/catalog?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          setCatalogUnavailable(true);
          setCatalogError('المتجر غير متاح مؤقتًا. تحقق من اتصال قاعدة البيانات ثم أعد المحاولة.');
          setCatalog({ categories: [], products: [], topProductIds: [], inlineBanners: [], shop: null });
          return;
        }
        throw new Error(json?.error || 'تعذر تحميل المتجر');
      }
      setCatalogUnavailable(false);
      setCatalog(normalizeCatalog(json));
    } catch (error: any) {
      const message = error?.message || 'تعذر الاتصال بالمتجر. تحقق من اتصال الإنترنت وحاول مجددًا.';
      setCatalogError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setInitialLoadComplete(true);
      setRefreshing(false);
    }
  }, [categoryId, maxPrice, search, sort]);

  useEffect(() => {
    setMounted(true);
    initialize();
  }, [initialize]);

  useEffect(() => {
    const handleOpenCart = () => setCartOpen(true);
    window.addEventListener('awlad:shop-open-cart', handleOpenCart);
    return () => window.removeEventListener('awlad:shop-open-cart', handleOpenCart);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('openCart') !== '1') return;
    params.delete('openCart');
    const query = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
    setCartOpen(true);
  }, [mounted]);

  useEffect(() => {
    if (!mounted || !isInitialized) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('assistantCheckout') !== '1') return;
    params.delete('assistantCheckout');
    const query = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
    if (cart.length === 0) {
      setPendingCheckout(false);
      toast.error('السلة فارغة. أضف منتجًا يدويًا قبل متابعة الشراء.');
      return;
    }
    if (user) setCheckoutOpen(true);
    else { setPendingCheckout(true); setAuthOpen(true); }
  }, [mounted, isInitialized, user, cart.length]);

  useEffect(() => {
    if (!searchOpen) return;
    const trigger = searchButtonRef.current;
    searchInputRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      trigger?.focus();
    };
  }, [searchOpen]);

  useEffect(() => {
    loadCatalogRef.current = loadCatalog;
  }, [loadCatalog]);

  useEffect(() => {
    if (!user || user.role === 'CUSTOMER') {
      setShopNotifications([]);
      setUnreadNotifications(0);
      return;
    }

    let active = true;
    const loadShopNotifications = async () => {
      try {
        setNotificationsLoading(true);
        const res = await fetch('/api/notifications?limit=6', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;

        const items = (json?.data || []).filter((item: any) => {
          const text = `${item.titleAr || ''} ${item.messageAr || ''} ${item.title || ''} ${item.message || ''}`.toLowerCase();
          return item.data?.event === 'SHOP_ORDER_STATUS_CHANGED' || text.includes('عرض') || text.includes('خصم') || text.includes('تخفيض') || text.includes('تحديث');
        });

        setShopNotifications(items.slice(0, 6));
      } catch {
        if (active) setShopNotifications([]);
      } finally {
        if (active) setNotificationsLoading(false);
      }
    };

    loadShopNotifications();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'CUSTOMER') {
      setUnreadNotifications(0);
      return;
    }

    let active = true;
    const loadUnread = async () => {
      try {
        const res: any = await notificationsApi.unreadCount();
        if (!active) return;
        setUnreadNotifications(res?.data?.unreadCount ?? res?.unreadCount ?? 0);
      } catch {
        if (active) setUnreadNotifications(0);
      }
    };

    loadUnread();
    const interval = window.setInterval(loadUnread, 15000);
    const onFocus = () => loadUnread();
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadUnread();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user]);

  useEffect(() => {
    if (!mounted) return;
    loadCatalog(true);
  }, [loadCatalog, mounted]);

  useEffect(() => {
    if (!search.trim() && !categoryId && !maxPrice.trim()) return;
    const timer = window.setTimeout(() => {
      loadCatalog(false);
    }, search.trim() || categoryId ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [categoryId, loadCatalog, maxPrice, search]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('shop-catalog')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Product' }, () => loadCatalogRef.current(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Category' }, () => loadCatalogRef.current(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Inventory' }, () => loadCatalogRef.current(false))
      .subscribe();

    const interval = window.setInterval(() => loadCatalogRef.current(false), 30000);

    return () => {
      channel.unsubscribe();
      window.clearInterval(interval);
    };
  }, [loadCatalog]);

  useScrollLock({ enabled: !!selectedProduct || menuOpen || cartOpen || searchOpen || authOpen || checkoutOpen });

  const visibleProducts = useMemo(() => catalog.products, [catalog.products]);
  const renderedCart = mounted ? cart : [];
  const renderedCurrency = mounted ? currency : 'EGP';
  const cartCount = renderedCart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = renderedCart.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
  const canAccessDashboard = !!user?.isActive && user.isStaff !== false && DASHBOARD_ROLES.has(user.role);
  const isDark = theme === 'dark';
  const selectedImages = selectedProduct ? normalizeImages(selectedProduct) : [];
  const selectedPrice = selectedProduct ? priceInfo(selectedProduct) : null;

  const onAddToCart = (product: CatalogProduct) => {
    addItem(
      {
        productId: product.id,
        name: product.name,
        nameAr: product.nameAr || null,
        image: normalizeImages(product)[0] || null,
        price: product.price,
        compareAtPrice: product.compareAtPrice || null,
        taxRate: product.taxRate || 0,
      },
      1,
    );
    toast.success('تمت الإضافة إلى السلة', { duration: 1200 });
  };

  const onBuyNow = (product: CatalogProduct) => {
    onAddToCart(product);
    if (!user) {
      setPendingCheckout(true);
      setAuthOpen(true);
      return;
    }
    setCheckoutOpen(true);
  };

  const openProductDetails = (product: CatalogProduct) => {
    setSelectedProduct(product);
    setSelectedImageIndex(0);
  };

  const handleCheckoutClick = () => {
    if (!cart.length) {
      toast.error('السلة فارغة');
      return;
    }
    if (!user) {
      setPendingCheckout(true);
      setAuthOpen(true);
      return;
    }
    setCheckoutOpen(true);
  };

  const handleAuthSuccess = () => {
    if (pendingCheckout) {
      setCheckoutOpen(true);
      setPendingCheckout(false);
    }
  };

  const copyPromoCode = async () => {
    try {
      await navigator.clipboard.writeText(promoCode);
      toast.success('تم نسخ كود الخصم');
    } catch {
      toast.error('تعذر النسخ');
    }
  };

  const goToDashboard = () => {
    window.location.assign('/dashboard');
  };

  const topRank = new Map((catalog.topProductIds || []).map((productId, index) => [productId, index + 1]));

  useEffect(() => {
    if ((catalog.banners?.length || 0) < 2) return;
    const timer = window.setInterval(() => setActiveBanner((index) => (index + 1) % (catalog.banners?.length || 1)), 6000);
    return () => window.clearInterval(timer);
  }, [catalog.banners]);
  const offerProducts = useMemo(
    () =>
      catalog.products.filter(
        (product) =>
          (typeof product.discountPercent === 'number' && product.discountPercent > 0) ||
          (typeof product.compareAtPrice === 'number' && product.compareAtPrice > product.price),
      ),
    [catalog.products],
  );
  const latestProducts = useMemo(
    () => [...catalog.products].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 10),
    [catalog.products],
  );
  const bestSellingProducts = useMemo(
    () => (catalog.topProductIds || []).map((id) => catalog.products.find((product) => product.id === id)).filter((product): product is CatalogProduct => !!product).slice(0, 10),
    [catalog.products, catalog.topProductIds],
  );
  const categoryCollections = useMemo(
    () => catalog.categories
      .map((category) => ({ category, products: catalog.products.filter((product) => product.categoryId === category.id).slice(0, 6) }))
      .filter((collection) => collection.products.length > 0),
    [catalog.categories, catalog.products],
  );
  const hasCatalogFilters = !!search.trim() || !!categoryId || !!maxPrice.trim() || sort !== 'latest';
  const activeFilterCount = Number(!!search.trim()) + Number(!!categoryId) + Number(!!maxPrice.trim()) + Number(sort !== 'latest');

  const renderProductCard = (product: CatalogProduct) => {
    const { current, original } = priceInfo(product);
    const images = normalizeImages(product);
    const discountPercent = product.discountPercent && product.discountPercent > 0
      ? Math.round(product.discountPercent)
      : original ? Math.round(((original - current) / original) * 100) : 0;
    return (
      <article key={product.id} className="min-w-0 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-800 dark:bg-gray-900">
        <div className="relative aspect-[4/3] bg-gray-50 dark:bg-gray-800">
          <button type="button" onClick={() => openProductDetails(product)} aria-label={`تفاصيل ${productTitle(product)}`} className="absolute inset-0 h-full w-full">
            <ProductImage src={images[0]} alt={productTitle(product)} className="h-full w-full object-contain p-2 sm:p-3" />
          </button>
          {discountPercent > 0 ? <span className="absolute start-2 top-2 rounded-full bg-red-500 px-2 py-1 text-[10px] font-black text-white sm:start-3 sm:top-3 sm:text-xs">خصم {discountPercent}%</span> : null}
        </div>
        <div className="space-y-2 p-2.5 sm:space-y-3 sm:p-4">
          <button type="button" onClick={() => openProductDetails(product)} className="block w-full truncate text-start text-xs font-black text-gray-900 hover:text-brand-600 dark:text-white sm:text-sm">{productTitle(product)}</button>
          {product.description ? <p className="hidden line-clamp-2 min-h-9 text-xs leading-5 text-gray-500 sm:block">{product.description}</p> : <div className="hidden min-h-9 sm:block" />}
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-sm font-black text-brand-600 dark:text-brand-300 sm:text-base">{formatCurrency(current, renderedCurrency)}</span>
            {original ? <del className="text-[11px] text-gray-400 sm:text-xs">{formatCurrency(original, renderedCurrency)}</del> : null}
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button type="button" onClick={() => onAddToCart(product)} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl bg-brand-600 px-2 py-2 text-[11px] font-bold text-white transition hover:bg-brand-700 sm:min-h-10 sm:gap-2 sm:px-3 sm:text-xs"><Plus size={14}/>إضافة للسلة</button>
            <button type="button" onClick={() => openProductDetails(product)} className="inline-flex min-h-9 items-center justify-center rounded-xl border border-gray-200 px-2 py-2 text-[11px] font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800 sm:min-h-10 sm:px-3 sm:text-xs">التفاصيل</button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <>
      {!initialLoadComplete && <StoreLoading />}

      <main id="main-content">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 pb-28 xl:pb-10">
        <header className="rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <BrandMark size={48} title="أولاد أيمن" />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black text-gray-900 dark:text-white sm:text-xl">{pageTitle || catalog.shop?.nameAr || catalog.shop?.name || 'أولاد أيمن للأدوات المنزلية'}</h1>
                <p className="hidden text-xs text-gray-500 sm:block">{pageDescription || 'تسوق أدوات منزلية مختارة بعناية لتلبية احتياجات منزلك اليومية.'}</p>
              </div>
            </div>
            <nav aria-label="روابط المتجر" className="hidden items-center gap-5 text-sm font-bold text-gray-600 dark:text-gray-300 lg:flex">
              <Link href="/" className="hover:text-brand-600">الرئيسية</Link>
              <Link href="/categories" className="hover:text-brand-600">الأقسام</Link>
              <Link href="/offers" className="hover:text-brand-600">العروض</Link>
              <Link href="/contact" className="hover:text-brand-600">تواصل معنا</Link>
            </nav>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setMenuOpen(true)} className="rounded-xl border border-gray-200 p-2.5 text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800" aria-label="فتح القائمة"><Menu size={18} /></button>
              {canAccessDashboard ? <button type="button" onClick={goToDashboard} className="hidden items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 sm:flex"><LayoutDashboard size={16} />لوحة التحكم</button> : null}
              <button type="button" onClick={() => setTheme(isDark ? 'light' : 'dark')} className="rounded-xl border border-gray-200 p-2.5 text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800" aria-label={isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
              <button ref={searchButtonRef} type="button" onClick={() => setSearchOpen(true)} className="relative rounded-xl border border-gray-200 p-2.5 text-gray-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-800 dark:text-gray-300 dark:hover:border-brand-700 dark:hover:bg-gray-800" aria-label="فتح البحث والتصفية" aria-haspopup="dialog" aria-expanded={searchOpen}>
                <Search size={18} />
                {activeFilterCount > 0 ? <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-black text-white">{activeFilterCount}</span> : null}
              </button>
              <Link href="/notifications" className="relative rounded-xl border border-gray-200 p-2.5 text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800" aria-label="الإشعارات"><Bell size={18} />{unreadNotifications > 0 ? <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span> : null}</Link>
              <button type="button" onClick={() => setCartOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-sm font-black text-brand-700 hover:bg-brand-100 dark:bg-brand-950 dark:text-brand-300"><ShoppingCart size={17} /><span className="hidden sm:inline">السلة</span><span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] text-white">{cartCount}</span></button>
            </div>
          </div>
        </header>

        {!initialLoadComplete ? (
          <div aria-hidden="true" className="space-y-6 animate-pulse">
            <div className="aspect-[1.25/1] max-h-[420px] rounded-3xl bg-gray-100 dark:bg-gray-800 sm:aspect-[2.25/1] lg:aspect-[3.2/1]" />
            <div className="h-40 rounded-2xl bg-gray-50 px-3 py-5 dark:bg-gray-900/50 sm:h-44" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-2xl border border-gray-100 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
                  <div className="aspect-[4/3] rounded-xl bg-gray-100 dark:bg-gray-800" />
                  <div className="mt-3 h-4 rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="mt-2 h-4 w-2/3 rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="mt-4 h-9 rounded-xl bg-gray-100 dark:bg-gray-800" />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {!hasCatalogFilters && catalog.banners?.length ? (() => {
          const banner = catalog.banners[Math.min(activeBanner, catalog.banners.length - 1)];
          const visual = <>
            <picture className="absolute inset-0">
              <source media="(max-width: 639px)" srcSet={banner.mobileImage || banner.desktopImage} />
              <img src={banner.desktopImage} alt={banner.title} fetchPriority={activeBanner === 0 ? 'high' : 'auto'} className="h-full w-full object-cover" />
            </picture>
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent sm:bg-gradient-to-r sm:from-black/85 sm:via-black/40 sm:to-transparent" />
            <div className="absolute inset-0 flex flex-col items-center justify-end px-5 pb-12 text-center text-white sm:inset-y-0 sm:end-0 sm:w-[56%] sm:items-start sm:justify-center sm:p-8 sm:text-start lg:w-1/2 lg:p-12">
              <span className="rounded-full border border-white/30 bg-black/25 px-3 py-1 text-[11px] font-bold backdrop-blur sm:text-xs">عرض مميز</span>
              <h2 className="mt-2 line-clamp-2 max-w-full text-xl font-black leading-tight sm:mt-3 sm:text-2xl md:text-4xl lg:text-5xl">{banner.title}</h2>
              {banner.description ? <p className="mt-2 line-clamp-2 max-w-xl text-xs leading-5 text-white/90 sm:mt-3 sm:text-xs sm:leading-5 md:text-sm md:leading-6 lg:text-base lg:leading-7">{banner.description}</p> : null}
              {banner.buttonText ? <span className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-black text-white shadow-lg sm:mt-5 sm:min-h-11 sm:py-3 sm:text-sm">{banner.buttonText}</span> : null}
            </div>
          </>;
          return <section aria-label="عروض المتجر" className="relative isolate aspect-[1.25/1] max-h-[420px] overflow-hidden rounded-3xl bg-gray-900 shadow-md sm:aspect-[2.25/1] lg:aspect-[3.2/1]">{banner.buttonUrl ? <Link href={banner.buttonUrl} aria-label={banner.title} className="absolute inset-0">{visual}</Link> : <div className="absolute inset-0">{visual}</div>}{catalog.banners!.length > 1 ? <><button type="button" onClick={() => setActiveBanner((index) => (index - 1 + catalog.banners!.length) % catalog.banners!.length)} aria-label="البنر السابق" className="absolute start-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow transition hover:bg-white sm:start-5 sm:h-12 sm:w-12"><ChevronRight size={18}/></button><button type="button" onClick={() => setActiveBanner((index) => (index + 1) % catalog.banners!.length)} aria-label="البنر التالي" className="absolute end-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow transition hover:bg-white sm:end-5 sm:h-12 sm:w-12"><ChevronLeft size={18}/></button><div className="absolute bottom-3 start-1/2 z-10 flex -translate-x-1/2 gap-2 rounded-full bg-black/35 p-2 backdrop-blur">{catalog.banners!.map((item, index) => <button key={item.id} type="button" aria-label={'الانتقال إلى البنر ' + (index + 1)} aria-current={index === activeBanner} onClick={() => setActiveBanner(index)} className={cn('h-2.5 rounded-full transition-all', index === activeBanner ? 'w-7 bg-white' : 'w-2.5 bg-white/60')} />)}</div></> : null}</section>;
        })() : null}

        {searchOpen ? <div className="fixed inset-0 z-[110] flex items-end justify-center bg-gray-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-5" onClick={() => setSearchOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="store-search-title" onClick={(event) => event.stopPropagation()} className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 sm:rounded-3xl">
            <header className="flex shrink-0 items-start justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800 sm:px-6">
              <div>
                <h2 id="store-search-title" className="flex items-center gap-2 text-lg font-black text-gray-900 dark:text-white"><SlidersHorizontal size={19} className="text-brand-600" />البحث والتصفية</h2>
                <p className="mt-1 text-sm text-gray-500">اعثر على المنتج المناسب باستخدام الكلمات والفلاتر.</p>
              </div>
              <button type="button" onClick={() => setSearchOpen(false)} className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white" aria-label="إغلاق البحث"><X size={20} /></button>
            </header>
            <form onSubmit={(event) => { event.preventDefault(); setSearchOpen(false); window.requestAnimationFrame(() => document.getElementById('shop-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 [touch-action:pan-y] sm:p-6">
              <label htmlFor="store-product-search" className="block text-sm font-bold text-gray-700 dark:text-gray-200">ابحث عن منتج</label>
              <div className="relative -mt-3">
                <Search size={18} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input ref={searchInputRef} id="store-product-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="اسم المنتج أو القسم أو وصفه" className="input h-12 pe-11 text-base" dir="rtl" autoComplete="off" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm font-bold text-gray-700 dark:text-gray-200">القسم
                  <span className="relative block"><Filter size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" /><select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="input h-11 pe-10 text-sm"><option value="">كل الأقسام</option>{catalog.categories.map((category) => <option key={category.id} value={category.id}>{category.nameAr || category.name}</option>)}</select></span>
                </label>
                <label className="space-y-2 text-sm font-bold text-gray-700 dark:text-gray-200">السعر حتى
                  <span className="relative block"><input type="number" inputMode="decimal" min="0" step="any" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="أي سعر" className="input h-11 ps-14 text-sm" dir="ltr" /><span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400">{renderedCurrency}</span></span>
                </label>
              </div>
              <label className="block space-y-2 text-sm font-bold text-gray-700 dark:text-gray-200">ترتيب النتائج
                <span className="relative block"><ArrowUpDown size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" /><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="input h-11 pe-10 text-sm">{SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></span>
              </label>
              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 dark:border-gray-800 sm:flex-row sm:justify-between">
                <button type="button" onClick={() => { setSearch(''); setCategoryId(''); setMaxPrice(''); setSort('latest'); setShowAllProducts(false); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 text-sm font-bold text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"><X size={16} />مسح الفلاتر</button>
                <button type="submit" className="btn-brand inline-flex min-h-11 items-center justify-center gap-2"><Search size={17} />عرض النتائج{refreshing ? <span className="ms-1 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : null}</button>
              </div>
            </form>
          </section>
        </div> : null}

        {catalogError ? <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"><div className="flex flex-wrap items-center justify-between gap-3"><span>{catalogError}</span><button type="button" onClick={() => void loadCatalog(true)} className="rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white">إعادة المحاولة</button></div></div> : null}
        {shopNotifications.length ? <section aria-label="إشعارات المتجر" className="space-y-2">{shopNotifications.map((item) => <div key={item.id} className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm dark:border-blue-900 dark:bg-blue-950/40"><span className="font-bold">{item.titleAr || item.title || 'إشعار جديد'}</span><p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{item.messageAr || item.message || ''}</p></div>)}</section> : null}

        {!hasCatalogFilters && offerProducts.length ? <section aria-labelledby="store-offers-title" className="space-y-4"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold text-brand-600">اكتشف التخفيضات المتاحة</p><h2 id="store-offers-title" className="mt-1 text-xl font-black text-gray-900 dark:text-white sm:text-2xl">عروض الأدوات المنزلية</h2></div><Link href="/offers" className="shrink-0 text-sm font-bold text-brand-600 hover:underline">كل العروض</Link></div><div className="grid grid-flow-col auto-cols-[minmax(190px,1fr)] gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:auto-cols-[minmax(220px,1fr)]">{offerProducts.slice(0, 8).map((product) => renderProductCard(product))}</div><div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-100 bg-brand-50 px-3 py-2 text-xs text-brand-800 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-200"><span className="font-bold">رمز الخصم</span><code className="rounded bg-white px-2 py-1 font-black dark:bg-gray-900">{promoCode}</code><button type="button" onClick={copyPromoCode} className="rounded-lg p-1.5 hover:bg-white dark:hover:bg-gray-900" aria-label="نسخ رمز الخصم"><Copy size={14}/></button></div></section> : null}

        {!hasCatalogFilters && categoryCollections.length ? <section aria-labelledby="store-categories-title" className="space-y-4 rounded-2xl bg-gray-50/80 px-3 py-5 dark:bg-gray-900/50 sm:px-5"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold text-gray-500">اختر القسم المناسب لاحتياجاتك</p><h2 id="store-categories-title" className="mt-1 text-xl font-black text-gray-900 dark:text-white sm:text-2xl">تصفح الأقسام</h2></div><Link href="/categories" className="shrink-0 text-sm font-bold text-brand-600 hover:underline">كل الأقسام</Link></div><div className="grid grid-flow-col auto-cols-[88px] gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:grid-flow-row sm:grid-cols-4 sm:auto-cols-auto lg:grid-cols-6 2xl:grid-cols-8">{categoryCollections.map(({ category, products }) => <Link key={category.id} href={'/category/' + category.id} className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl p-2 text-center transition hover:bg-white dark:hover:bg-gray-800"><span className="flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-full border border-gray-100 bg-white shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-md dark:border-gray-700 dark:bg-gray-800 sm:h-20 sm:w-20">{category.image ? <ProductImage src={category.image} alt={category.nameAr || category.name} className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-3xl" style={{ backgroundColor: (category.color || '#f97316') + '20' }}>{category.icon || '🧺'}</span>}</span><span className="line-clamp-2 text-xs font-black text-gray-800 dark:text-gray-100 sm:text-sm">{category.nameAr || category.name}</span><span className="text-[10px] text-gray-400">{products.length} منتج</span></Link>)}</div></section> : null}

        {!hasCatalogFilters && catalog.inlineBanners?.length ? <section aria-label="عروض مميزة" className="grid gap-3 md:grid-cols-2">{catalog.inlineBanners.map((banner) => { const content = <><picture className="relative block h-32 w-full shrink-0 sm:h-40 md:h-full md:min-h-40"><source media="(max-width: 639px)" srcSet={banner.mobileImage || banner.desktopImage} /><img src={banner.desktopImage} alt={banner.title} loading="lazy" className="h-full w-full object-cover" /></picture><div className="flex min-w-0 flex-1 flex-col justify-center p-4 sm:p-5"><h2 className="line-clamp-2 text-lg font-black text-gray-900 dark:text-white">{banner.title}</h2>{banner.description ? <p className="mt-1 line-clamp-2 text-sm leading-6 text-gray-500">{banner.description}</p> : null}{banner.buttonText ? <span className="mt-3 inline-flex min-h-9 w-fit items-center rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white">{banner.buttonText}</span> : null}</div></>; return <article key={banner.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">{banner.buttonUrl ? <Link href={banner.buttonUrl} className="flex h-full flex-col md:flex-row">{content}</Link> : <div className="flex h-full flex-col md:flex-row">{content}</div>}</article>; })}</section> : null}

        {!hasCatalogFilters && categoryCollections.length ? <div className="space-y-7">{categoryCollections.map(({ category, products }) => <section key={category.id} aria-labelledby={'category-title-' + category.id} className="space-y-3"><div className="flex items-end justify-between gap-3"><h2 id={'category-title-' + category.id} className="text-lg font-black text-gray-900 dark:text-white sm:text-xl">{category.nameAr || category.name}</h2><Link href={'/category/' + category.id} className="shrink-0 text-xs font-bold text-brand-600 hover:underline sm:text-sm">عرض المنتجات</Link></div><div className="grid grid-flow-col auto-cols-[minmax(190px,1fr)] gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:auto-cols-[minmax(220px,1fr)]">{products.map((product) => renderProductCard(product))}</div></section>)}</div> : null}

        {!hasCatalogFilters && bestSellingProducts.length ? <section aria-labelledby="best-selling-title" className="space-y-4"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold text-gray-500">منتجات يفضلها العملاء</p><h2 id="best-selling-title" className="mt-1 text-xl font-black text-gray-900 dark:text-white sm:text-2xl">الأكثر مبيعًا</h2></div><button type="button" onClick={() => setSort('top')} className="shrink-0 text-sm font-bold text-brand-600 hover:underline">عرض الأكثر مبيعًا</button></div><div className="grid grid-flow-col auto-cols-[minmax(190px,1fr)] gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:auto-cols-[minmax(220px,1fr)]">{bestSellingProducts.map((product) => renderProductCard(product))}</div></section> : null}

        {!hasCatalogFilters && latestProducts.length ? <section aria-labelledby="new-products-title" className="space-y-4"><div><p className="text-xs font-bold text-gray-500">وصلت حديثًا إلى المتجر</p><h2 id="new-products-title" className="mt-1 text-xl font-black text-gray-900 dark:text-white sm:text-2xl">أحدث المنتجات</h2></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">{latestProducts.map((product) => renderProductCard(product))}</div></section> : null}

        {(hasCatalogFilters || showAllProducts) ? <section id="shop-catalog" aria-labelledby="catalog-title" className="space-y-4 scroll-mt-24"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold text-gray-500">تصفح جميع المنتجات</p><h2 id="catalog-title" className="mt-1 text-xl font-black text-gray-900 dark:text-white sm:text-2xl">{categoryId ? catalog.categories.find((category) => category.id === categoryId)?.nameAr || 'القسم المحدد' : search ? 'نتائج البحث' : 'كل المنتجات'}</h2></div>{refreshing ? <span className="text-xs text-gray-400">جارٍ تحديث المنتجات</span> : null}</div>{loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">{Array.from({ length: 10 }).map((_, index) => <div key={index} className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800"><div className="aspect-[4/3] animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800" /><div className="mt-3 h-4 animate-pulse rounded bg-gray-100 dark:bg-gray-800" /></div>)}</div> : visibleProducts.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">{visibleProducts.map((product) => renderProductCard(product))}</div> : <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-16 text-center dark:border-gray-800 dark:bg-gray-900"><ShoppingBag size={34} className="mx-auto text-gray-300"/><p className="mt-4 font-bold text-gray-900 dark:text-white">لا توجد منتجات مطابقة</p><p className="mt-1 text-sm text-gray-500">جرّب البحث بكلمات أخرى أو اختر قسمًا مختلفًا.</p></div>}</section> : null}
        {!loading && catalog.products.length === 0 && !categoryCollections.length && !offerProducts.length && !catalog.banners?.length ? <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-16 text-center dark:border-gray-800 dark:bg-gray-900"><ShoppingBag size={34} className="mx-auto text-gray-300"/><p className="mt-4 font-bold text-gray-900 dark:text-white">لا توجد منتجات في المتجر حاليًا</p></div> : null}
        {!hasCatalogFilters && !showAllProducts && catalog.products.length > 0 ? <div className="flex justify-center"><button type="button" onClick={() => { setShowAllProducts(true); window.requestAnimationFrame(() => document.getElementById('shop-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }} className="rounded-xl border border-gray-200 bg-white px-6 py-3 text-sm font-black text-gray-700 shadow-sm transition hover:border-brand-300 hover:text-brand-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">عرض كل المنتجات ({catalog.products.length})</button></div> : null}
      </div>

      {cartOpen ? <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setCartOpen(false)}><section role="dialog" aria-modal="true" aria-label="سلة التسوق" onClick={(event) => event.stopPropagation()} className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 sm:rounded-3xl"><header className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800"><div className="flex items-center gap-2"><ShoppingCart size={19} className="text-brand-600"/><h2 className="text-lg font-black text-gray-900 dark:text-white">سلة التسوق</h2><span className="text-xs text-gray-400">({cartCount})</span></div><div className="flex items-center gap-2">{renderedCart.length ? <button type="button" onClick={clearCart} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-500" aria-label="إفراغ السلة"><Trash2 size={17}/></button> : null}<button type="button" onClick={() => setCartOpen(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="إغلاق السلة"><X size={19}/></button></div></header><div className="min-h-36 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">{renderedCart.length ? renderedCart.map((item) => <article key={item.productId} className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800"><div className="flex gap-3"><ProductImage src={item.image} alt={item.nameAr || item.name} className="h-16 w-16 rounded-xl object-cover"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-gray-900 dark:text-white">{item.nameAr || item.name}</p><p className="mt-1 text-xs text-gray-500">{formatCurrency(item.price, renderedCurrency)}</p></div><button type="button" onClick={() => removeItem(item.productId)} className="self-start rounded-lg p-2 text-gray-400 hover:text-red-500" aria-label="إزالة المنتج من السلة"><X size={16}/></button></div><div className="mt-3 flex items-center gap-2"><button type="button" onClick={() => updateQuantity(item.productId, item.quantity - 1)} className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800" aria-label="تقليل الكمية"><Minus size={14}/></button><span className="min-w-7 text-center text-sm font-black">{item.quantity}</span><button type="button" onClick={() => updateQuantity(item.productId, item.quantity + 1)} className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800" aria-label="زيادة الكمية"><Plus size={14}/></button><span className="ms-auto text-sm font-black text-brand-600 dark:text-brand-300">{formatCurrency(item.price * item.quantity, renderedCurrency)}</span></div></article>) : <div className="py-10 text-center"><ShoppingCart size={34} className="mx-auto text-gray-300"/><p className="mt-3 font-bold text-gray-700 dark:text-gray-200">السلة فارغة</p><button type="button" onClick={() => setCartOpen(false)} className="mt-3 text-sm font-bold text-brand-600">متابعة التسوق</button></div>}</div><footer className="space-y-3 border-t border-gray-100 p-4 dark:border-gray-800"><div className="flex items-center justify-between text-sm"><span className="text-gray-500">الإجمالي</span><strong className="text-gray-900 dark:text-white">{formatCurrency(cartSubtotal, renderedCurrency)}</strong></div><button type="button" onClick={handleCheckoutClick} disabled={!renderedCart.length} className="btn-brand flex min-h-12 w-full items-center justify-center gap-2 disabled:opacity-50"><ShoppingCart size={17}/>إتمام الطلب</button></footer></section></div> : null}
        </main>

      <footer className="mt-8 rounded-[24px] border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-7">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size={48} title="أولاد أيمن للأدوات المنزلية" />
            <div>
              <p className="font-black text-gray-900 dark:text-white">أولاد أيمن للأدوات المنزلية</p>
              <p className="mt-1 text-sm text-gray-500">تابعوا أحدث المنتجات والعروض عبر حساباتنا الرسمية.</p>
            </div>
          </div>
          <StoreSocialLinks />
        </div>
        <div className="mt-6 flex flex-col gap-3 border-t border-gray-100 pt-4 text-sm dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="روابط المتجر" className="flex flex-wrap gap-x-5 gap-y-2 text-gray-500">
            <Link href="/terms" className="transition-colors hover:text-brand-600">الشروط والأحكام</Link>
            <Link href="/privacy" className="transition-colors hover:text-brand-600">الخصوصية</Link>
            <Link href="/returns" className="transition-colors hover:text-brand-600">الاستبدال والاسترجاع</Link>
            <Link href="/contact" className="transition-colors hover:text-brand-600">تواصل معنا</Link>
          </nav>
          <span className="text-xs text-gray-400">© {new Date().getFullYear()} أولاد أيمن</span>
        </div>
      </footer>

      <div className="fixed bottom-4 start-4 end-4 z-20 flex items-center justify-between gap-2 rounded-[18px] border border-gray-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur xl:hidden dark:border-gray-800 dark:bg-gray-900/95">
        <div className="min-w-0">
          <p className="text-xs text-gray-500">السلة</p>
          <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{formatCurrency(cartSubtotal, renderedCurrency)}</p>
        </div>
        <button onClick={() => setCartOpen(true)} className="btn-brand flex items-center gap-2">
          <ShoppingCart size={16} />
          إتمام الطلب
        </button>
      </div>

      {selectedProduct ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm touch-pan-y"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={productTitle(selectedProduct)}
            className="my-4 flex max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[20px] border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 touch-pan-y"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4 dark:border-gray-800 dark:bg-gray-900">
              <div className="min-w-0">
                <p className="text-xs font-bold text-brand-600 dark:text-brand-300">تفاصيل المنتج</p>
                <h2 className="truncate text-xl font-black text-gray-900 dark:text-white">{productTitle(selectedProduct)}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1.08fr_0.92fr]">
              <div className="space-y-3 bg-gray-50 p-4 dark:bg-gray-950/40">
                <div className="overflow-hidden rounded-[18px] border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
                  <div className="relative aspect-[4/3] bg-gray-100 dark:bg-gray-800">
                    <ProductImage
                      src={selectedImages[selectedImageIndex] || selectedProduct.image}
                      alt={productTitle(selectedProduct)}
                      className="h-full w-full object-cover"
                    />
                    {selectedPrice?.original ? (
                      <div className="absolute start-4 top-4 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">
                        خصم متاح
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {(selectedImages.length ? selectedImages : [null]).map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setSelectedImageIndex(index)}
                      className={cn(
                        'aspect-square overflow-hidden rounded-xl border-2 bg-white transition-colors dark:bg-gray-900',
                        selectedImageIndex === index ? 'border-brand-500' : 'border-transparent hover:border-gray-300 dark:hover:border-gray-700',
                      )}
                    >
                      <ProductImage src={image} alt={`${productTitle(selectedProduct)} ${index + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex min-h-full flex-col">
                <div className="flex-1 space-y-5 p-5 pb-3">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                      {selectedProduct.category?.nameAr || selectedProduct.category?.name || 'عام'}
                    </span>
                  </div>
                  <h3 className="text-2xl font-black text-gray-900 dark:text-white">{productTitle(selectedProduct)}</h3>
                  <p className="mt-3 text-sm leading-7 text-gray-500">
                    {selectedProduct.description || 'لا يوجد وصف تفصيلي لهذا المنتج حالياً.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-brand-50 p-4 dark:bg-brand-950/40">
                  <span className="text-3xl font-black text-brand-600 dark:text-brand-300">
                    {formatCurrency(selectedPrice?.current || 0, renderedCurrency)}
                  </span>
                  {selectedPrice?.original ? (
                    <span className="text-base text-gray-400 line-through">
                      {formatCurrency(selectedPrice.original, renderedCurrency)}
                    </span>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800">
                    <p className="text-xs font-semibold text-gray-400">رمز المنتج</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">{selectedProduct.sku || 'غير محدد'}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800">
                    <p className="text-xs font-semibold text-gray-400">الباركود</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">{selectedProduct.barcode || 'غير محدد'}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800">
                    <p className="text-xs font-semibold text-gray-400">الضريبة</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">{selectedProduct.taxRate || 0}%</p>
                  </div>
                  <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800">
                    <p className="text-xs font-semibold text-gray-400">الخصم</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">
                      {selectedProduct.discountPercent ? `${selectedProduct.discountPercent}%` : selectedPrice?.original ? 'سعر مخفض' : 'لا يوجد'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-800">
                    <p className="text-xs font-semibold text-gray-400">تاريخ الإضافة</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">
                      {new Date(selectedProduct.createdAt).toLocaleDateString('ar-EG')}
                    </p>
                  </div>
                </div>

                </div>

                <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-gray-100 bg-white/95 p-5 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
                  <button
                    type="button"
                    onClick={() => onAddToCart(selectedProduct)}
                    className="btn-ghost flex items-center gap-2 border border-gray-200 dark:border-gray-800"
                  >
                    <Plus size={16} />
                    إضافة للسلة
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuyNow(selectedProduct)}
                    className="btn-brand flex items-center gap-2"
                  >
                    <ShoppingCart size={16} />
                    شراء الآن
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <StoreMenu open={menuOpen} onClose={() => setMenuOpen(false)} canAccessDashboard={canAccessDashboard} onLogin={() => setAuthOpen(true)} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={handleAuthSuccess} />
      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        currency={renderedCurrency}
        shopSettings={catalog.shop || undefined}
      />
    </>
  );
}
