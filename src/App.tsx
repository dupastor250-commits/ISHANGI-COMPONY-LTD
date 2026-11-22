/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Globe,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Phone,
  PlayCircle,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type {
  Currency,
  CustomerType,
  Language,
  Order,
} from './types.ts';
import { api, type BootstrapPayload, type PublicProduct } from './lib/api.ts';
import { buildWhatsAppUrl, formatMoney, TRANSLATIONS } from './i18n.ts';
import { calculateOrderPricing } from './server/pricing.ts';
import { BrandMark } from './components/BrandMark.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { CatalogSection } from './components/CatalogSection.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { OrderDrawer, type CartEntry } from './components/OrderDrawer.tsx';
import { BranchMap } from './components/BranchMap.tsx';
import { InquiryContactSection } from './components/InquiryContactSection.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';

type ViewMode = 'home' | 'catalog' | 'product' | 'about' | 'locations' | 'track' | 'admin';

function parseYouTubeEmbed(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return url;
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Persisted UX preferences (non-auth)
  const [language, setLanguage] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ishangi_lang') : null;
    return saved === 'rw' || saved === 'fr' ? saved : 'en';
  });
  const [currency, setCurrency] = useState<Currency>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ishangi_curr') : null;
    return saved === 'USD' || saved === 'EUR' ? saved : 'RWF';
  });
  const [cookieAccepted, setCookieAccepted] = useState(() => {
    return typeof window !== 'undefined' && window.localStorage.getItem('ishangi_cookie') === '1';
  });

  // Navigation & View state
  const [view, setView] = useState<ViewMode>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [activeProductSlug, setActiveProductSlug] = useState<string | null>(null);
  const [inquiryProductId, setInquiryProductId] = useState<string | null>(null);

  // Commerce & Wholesale state
  const [customerType, setCustomerType] = useState<CustomerType>('retail');
  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem('ishangi_cart');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [orderDrawerOpen, setOrderDrawerOpen] = useState(false);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);

  // Wholesale quick estimator
  const [simProductId, setSimProductId] = useState('');
  const [simQty, setSimQty] = useState(10);

  // Branch locator filter
  const [branchSearch, setBranchSearch] = useState('');
  const [branchDistrict, setBranchDistrict] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  // FAQ & Video & Policy modals
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-1');
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const [activePolicyKey, setActivePolicyKey] = useState<
    'privacy' | 'terms' | 'shipping' | 'returns' | 'medicalDisclaimer' | null
  >(null);

  // Order tracking
  const [trackRef, setTrackRef] = useState('');
  const [trackResult, setTrackResult] = useState<any | null>(null);
  const [trackError, setTrackError] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);

  // Newsletter
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterErr, setNewsletterErr] = useState('');

  const t = TRANSLATIONS[language];

  const loadBootstrap = async () => {
    try {
      const payload = await api.getBootstrap();
      setData(payload);
      if (!simProductId && payload.products[0]) {
        setSimProductId(payload.products[0].id);
      }
      if (!selectedBranchId && payload.branches[0]) {
        setSelectedBranchId(payload.branches[0].id);
      }
      setLoadError('');
    } catch (err: any) {
      setLoadError(err.message || 'Unable to load storefront.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  useEffect(() => {
    window.localStorage.setItem('ishangi_lang', language);
  }, [language]);

  useEffect(() => {
    window.localStorage.setItem('ishangi_curr', currency);
  }, [currency]);

  useEffect(() => {
    window.localStorage.setItem('ishangi_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product: PublicProduct, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.productId === product.id);
      if (idx === -1) return [...prev, { productId: product.id, quantity: qty }];
      const copy = [...prev];
      copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + qty };
      return copy;
    });
    setOrderDrawerOpen(true);
  };

  const updateCartQty = (productId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) => (i.productId === productId ? { ...i, quantity: qty } : i));
    });
  };

  const toggleCompare = (productId: string) => {
    setComparedIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 3) return [...prev.slice(1), productId];
      return [...prev, productId];
    });
  };

  const openProductDetail = (product: PublicProduct) => {
    setActiveProductSlug(product.slug);
    setRecentlyViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 4));
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateSection = (targetView: ViewMode, anchorId?: string) => {
    setView(targetView);
    setMobileMenuOpen(false);
    if (anchorId) {
      setTimeout(() => {
        const el = document.getElementById(anchorId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const activeProduct = useMemo(
    () => data?.products.find((p) => p.slug === activeProductSlug) ?? null,
    [data, activeProductSlug]
  );

  const featuredProducts = useMemo(() => {
    if (!data) return [];
    const feat = data.products.filter((p) => p.featured);
    return (feat.length > 0 ? feat : data.products).slice(0, 3);
  }, [data]);

  const simPricing = useMemo(() => {
    if (!data || !simProductId) return null;
    return calculateOrderPricing(
      { items: [{ productId: simProductId, quantity: simQty }], customerType, language },
      data.products,
      data.discountRules
    );
  }, [data, simProductId, simQty, customerType, language]);

  const districts = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.branches.map((b) => b.district))).sort();
  }, [data]);

  const filteredBranches = useMemo(() => {
    if (!data) return [];
    const q = branchSearch.trim().toLowerCase();
    return data.branches.filter((b) => {
      if (branchDistrict && b.district !== branchDistrict) return false;
      if (q) {
        const hay = `${b.name} ${b.district} ${b.sector} ${b.locationName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, branchSearch, branchDistrict]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    setTrackBusy(true);
    try {
      const res = await api.trackOrder(trackRef.trim());
      setTrackResult(res);
    } catch (err: any) {
      setTrackError(err.message || 'Order not found.');
    } finally {
      setTrackBusy(false);
    }
  };

  if (view === 'admin') {
    return (
      <AdminDashboard
        onExitAdmin={() => setView('home')}
        onStoreUpdated={loadBootstrap}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFBF9] gap-3">
        <BrandMark size={48} />
        <p className="text-sm text-[#4C6255]">Loading ISHANGI COMPANY LTD RWANDA...</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFBF9] p-6 text-center space-y-4">
        <BrandMark size={48} />
        <h1 className="text-xl font-semibold text-[#112419]">Unable to Connect to Storefront</h1>
        <p className="text-sm text-[#4C6255] max-w-md">{loadError}</p>
        <button
          type="button"
          onClick={loadBootstrap}
          className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { siteContent, categories, products, discountRules, testimonials } = data;
  const writtenTestimonials = testimonials.filter((item) => item.type !== 'video');
  const videoTestimonials = testimonials.filter((item) => item.type === 'video');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#112419]">
      {/* 1. TOP ANNOUNCEMENT BAR & UTILITY CONTROLS (non-sticky, <= 40px) */}
      {announcementVisible && siteContent.announcementEnabled && (
        <div className="bg-[#112419] text-emerald-50 text-xs py-2 px-4 no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <p className="truncate flex-1 min-w-[200px]">
              {siteContent.announcement[language] || siteContent.announcement.en}
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1 border-r border-white/20 pr-3">
                <Globe className="w-3.5 h-3.5 text-emerald-300" />
                {(['en', 'rw', 'fr'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-1.5 py-0.5 rounded uppercase font-medium transition-colors ${
                      language === lang ? 'bg-[#166534] text-white' : 'text-emerald-100/80 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="bg-transparent text-emerald-50 text-xs font-mono-num focus:outline-none cursor-pointer"
              >
                <option value="RWF" className="text-black">RWF</option>
                <option value="USD" className="text-black">USD</option>
                <option value="EUR" className="text-black">EUR</option>
              </select>
              <button
                type="button"
                onClick={() => navigateSection('track')}
                className="hidden sm:inline hover:underline whitespace-nowrap"
              >
                {t.navTrack}
              </button>
              <button
                type="button"
                onClick={() => setView('admin')}
                className="hidden sm:inline hover:underline text-emerald-200 whitespace-nowrap"
              >
                {t.navAdmin}
              </button>
              <button
                type="button"
                onClick={() => setAnnouncementVisible(false)}
                aria-label="Dismiss announcement"
                className="text-emerald-200 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN NAVIGATION (3-zone Top Bar Contract) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DCE6DF] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateSection('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <BrandMark size={34} />
            <span className="font-display text-lg font-bold tracking-tight text-[#112419]">
              {t.brandName}
            </span>
          </button>

          {/* Zone 2: 5 Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#364A3E]">
            <button
              type="button"
              onClick={() => navigateSection('home')}
              className={`hover:text-[#14532D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 ${
                view === 'home' ? 'text-[#14532D] font-semibold' : ''
              }`}
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('');
                navigateSection('catalog');
              }}
              className={`hover:text-[#14532D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 ${
                view === 'catalog' || view === 'product' ? 'text-[#14532D] font-semibold' : ''
              }`}
            >
              {t.navProducts}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('home', 'wholesale')}
              className="hover:text-[#14532D] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t.navWholesale}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('home', 'locations')}
              className="hover:text-[#14532D] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t.navLocations}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('home', 'about')}
              className="hover:text-[#14532D] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t.navAbout}
            </button>
          </nav>

          {/* Zone 3: Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setOrderDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {t.orderBag} ({cartCount})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-[#DCE6DF] text-[#112419]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DCE6DF] bg-white px-4 py-4 space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigateSection('home')}
                className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium"
              >
                {t.navHome}
              </button>
              <button
                type="button"
                onClick={() => navigateSection('catalog')}
                className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium"
              >
                {t.navProducts}
              </button>
              <button
                type="button"
                onClick={() => navigateSection('home', 'wholesale')}
                className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium"
              >
                {t.navWholesale}
              </button>
              <button
                type="button"
                onClick={() => navigateSection('home', 'locations')}
                className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium"
              >
                {t.navLocations}
              </button>
              <button
                type="button"
                onClick={() => navigateSection('home', 'contact')}
                className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium"
              >
                {t.navContact}
              </button>
              <button
                type="button"
                onClick={() => navigateSection('track')}
                className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium"
              >
                {t.navTrack}
              </button>
            </div>
            <div className="pt-2 border-t border-[#E6EDE8] flex items-center justify-between">
              <div className="flex gap-2">
                {(['en', 'rw', 'fr'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-2.5 py-1 rounded text-xs uppercase font-semibold ${
                      language === lang ? 'bg-[#14532D] text-white' : 'bg-[#ECF2EE] text-[#112419]'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setView('admin');
                }}
                className="text-xs font-semibold text-[#1D4ED8] underline"
              >
                {t.navAdmin}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MAIN VIEWS */}
      <main className="flex-1">
        {view === 'catalog' && (
          <CatalogSection
            products={products}
            categories={categories}
            language={language}
            currency={currency}
            selectedCategoryId={selectedCategoryId}
            onSelectCategoryId={setSelectedCategoryId}
            comparedIds={comparedIds}
            onToggleCompare={toggleCompare}
            recentlyViewedIds={recentlyViewedIds}
            onOpenDetail={openProductDetail}
            onAddToCart={(prod) => addToCart(prod, 1)}
          />
        )}

        {view === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            allProducts={products}
            categories={categories}
            branches={data.branches}
            inventory={data.inventory}
            discountRules={discountRules}
            whatsappNumber={siteContent.whatsapp}
            language={language}
            currency={currency}
            customerType={customerType}
            onChangeCustomerType={setCustomerType}
            onBack={() => navigateSection('catalog')}
            onSelectProduct={openProductDetail}
            onAddToOrder={(prod, qty) => addToCart(prod, qty)}
            onInquireProduct={(prod) => {
              setInquiryProductId(prod.id);
              navigateSection('home', 'contact');
            }}
          />
        )}

        {view === 'track' && (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-6">
            <h1 className="text-3xl font-semibold text-[#112419]">{t.trackOrderTitle}</h1>
            <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                required
                type="text"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder={t.trackOrderPlaceholder}
                className="flex-1 rounded-lg border border-[#CBD8CE] bg-white px-4 py-3 text-sm font-mono-num"
              />
              <button
                type="submit"
                disabled={trackBusy}
                className="px-6 py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22]"
              >
                {trackBusy ? '...' : t.trackBtn}
              </button>
            </form>

            {trackError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                {trackError}
              </div>
            )}

            {trackResult && (
              <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDE8] pb-3">
                  <div>
                    <div className="text-xs text-[#4C6255]">{t.orderRefLabel}</div>
                    <div className="text-xl font-bold font-mono-num text-[#14532D]">
                      {trackResult.referenceNumber}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#4C6255]">Status</div>
                    <div className="text-base font-semibold text-[#112419]">{trackResult.status}</div>
                  </div>
                </div>
                <div className="text-sm text-[#364A3E] space-y-1">
                  <div>Branch: {trackResult.branchName}</div>
                  <div>District: {trackResult.district}</div>
                  <div>Total: <span className="font-mono-num font-semibold">{formatMoney(trackResult.totalAmountRwf, currency)}</span></div>
                </div>
              </div>
            )}
          </section>
        )}

        {view === 'home' && (
          <>
            {/* 3. HERO SECTION */}
            <section className="bg-white border-b border-[#DCE6DF]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                    <div className="flex items-center gap-3">
                      <BrandMark size={48} />
                      <div>
                        <div className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
                          {t.slogan}
                        </div>
                        <div className="text-xs text-[#4C6255]">{t.heroKicker}</div>
                      </div>
                    </div>

                    <h1
                      className="text-4xl sm:text-5xl font-semibold text-[#112419] leading-[1.12] tracking-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      {siteContent.heroHeadline[language] || siteContent.heroHeadline.en}
                    </h1>

                    <p className="text-base sm:text-lg text-[#364A3E] leading-relaxed max-w-xl">
                      {siteContent.heroSubheadline[language] || siteContent.heroSubheadline.en}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => navigateSection('catalog')}
                        className="px-6 py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.heroShopCta}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection('home', 'contact')}
                        className="px-6 py-3 rounded-lg border border-[#14532D] text-[#14532D] text-sm font-semibold hover:bg-[#ECF2EE] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.heroConsultCta}
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="h-full min-h-[300px] rounded-xl overflow-hidden border border-[#DCE6DF] bg-[#ECF2EE]">
                      <img
                        src={siteContent.heroImage}
                        alt="ISHANGI COMPANY LTD herbal wellness formulations"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {/* Full-width 4-column Company Trust Strip below hero */}
                <div className="mt-10 pt-8 border-t border-[#E6EDE8] grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
                  <div>
                    <div className="text-xs text-[#5B7063]">Head Office</div>
                    <div className="font-semibold text-[#112419] mt-0.5">Ruhango, Rwanda</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5B7063]">Director</div>
                    <div className="font-semibold text-[#112419] mt-0.5">{siteContent.directorName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5B7063]">Phone & WhatsApp</div>
                    <div className="font-semibold font-mono-num text-[#112419] mt-0.5">
                      {siteContent.phone}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5B7063]">Supply Channels</div>
                    <div className="font-semibold text-[#112419] mt-0.5">Retail · Wholesale · Distributors</div>
                  </div>
                </div>
              </div>
            </section>

            {/* 4. FEATURED PRODUCTS */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-semibold text-[#112419]">{t.featuredTitle}</h2>
                  <p className="text-base text-[#4C6255] mt-2 max-w-2xl">{t.featuredSubtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateSection('catalog')}
                  className="text-sm font-semibold text-[#14532D] hover:underline whitespace-nowrap shrink-0"
                >
                  {t.viewAllProducts} →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {featuredProducts.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    category={categories.find((c) => c.id === prod.categoryId)}
                    language={language}
                    currency={currency}
                    isCompared={comparedIds.includes(prod.id)}
                    onToggleCompare={toggleCompare}
                    onOpenDetail={openProductDetail}
                    onAddToCart={(p) => addToCart(p, 1)}
                  />
                ))}
              </div>
            </section>

            {/* 5. PRODUCT CATEGORIES */}
            <section className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                <div>
                  <h2 className="text-3xl font-semibold text-[#112419]">{t.categoriesTitle}</h2>
                  <p className="text-base text-[#4C6255] mt-2 max-w-2xl">{t.categoriesSubtitle}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {categories.map((cat, idx) => {
                    const count = products.filter((p) => p.categoryId === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategoryId(cat.id);
                          navigateSection('catalog');
                        }}
                        className="text-left p-6 rounded-xl border border-[#DCE6DF] bg-[#FAFBF9] hover:border-[#14532D] hover:bg-white transition-colors space-y-2"
                      >
                        <div className="text-xs font-mono-num text-[#4C6255]">
                          0{idx + 1}. {count} items
                        </div>
                        <h3 className="text-lg font-semibold text-[#112419]">
                          {cat.name[language] || cat.name.en}
                        </h3>
                        <p className="text-sm text-[#4C6255]">
                          {cat.description[language] || cat.description.en}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 6. ABOUT ISHANGI */}
            <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
                  <div className="text-xs font-semibold text-[#1D4ED8]">{t.aboutDirectorLabel}</div>
                  <h2 className="text-3xl font-semibold text-[#112419]">{t.aboutTitle}</h2>
                  <p className="text-base text-[#364A3E] leading-relaxed">
                    {siteContent.aboutHistory[language] || siteContent.aboutHistory.en}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                    <div className="border-t border-[#DCE6DF] pt-4">
                      <h3 className="text-sm font-semibold text-[#112419] mb-1">{t.missionLabel}</h3>
                      <p className="text-sm text-[#4C6255]">
                        {siteContent.aboutMission[language] || siteContent.aboutMission.en}
                      </p>
                    </div>
                    <div className="border-t border-[#DCE6DF] pt-4">
                      <h3 className="text-sm font-semibold text-[#112419] mb-1">{t.visionLabel}</h3>
                      <p className="text-sm text-[#4C6255]">
                        {siteContent.aboutVision[language] || siteContent.aboutVision.en}
                      </p>
                    </div>
                    <div className="border-t border-[#DCE6DF] pt-4">
                      <h3 className="text-sm font-semibold text-[#112419] mb-1">{t.valuesLabel}</h3>
                      <p className="text-sm text-[#4C6255]">
                        {siteContent.aboutValues[language] || siteContent.aboutValues.en}
                      </p>
                    </div>
                    <div className="border-t border-[#DCE6DF] pt-4">
                      <h3 className="text-sm font-semibold text-[#112419] mb-1">{t.qualityLabel}</h3>
                      <p className="text-sm text-[#4C6255]">
                        {siteContent.qualityCommitment[language] || siteContent.qualityCommitment.en}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-[#DCE6DF] bg-[#ECF2EE]">
                    <img
                      src="/src/assets/images/about_botanical_craft_1795306366548.jpg"
                      alt="ISHANGI botanical stewardship and quality assurance"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 7. WHY CHOOSE US */}
            <section className="bg-[#112419] text-white py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                <h2 className="text-3xl font-semibold text-white">{t.whyChooseTitle}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[
                    { num: '01.', title: t.why1Title, desc: t.why1Desc },
                    { num: '02.', title: t.why2Title, desc: t.why2Desc },
                    { num: '03.', title: t.why3Title, desc: t.why3Desc },
                    { num: '04.', title: t.why4Title, desc: t.why4Desc },
                  ].map((item) => (
                    <div key={item.num} className="border border-white/15 rounded-xl p-6 space-y-2">
                      <div className="text-xs font-mono-num text-emerald-300">{item.num}</div>
                      <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                      <p className="text-sm text-emerald-100/80 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 8. WHOLESALE & DISTRIBUTOR SECTION */}
            <section id="wholesale" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-6 space-y-5">
                  <h2 className="text-3xl font-semibold text-[#112419]">{t.wholesaleTitle}</h2>
                  <p className="text-base text-[#4C6255]">{t.wholesaleSubtitle}</p>

                  <div className="divide-y divide-[#E6EDE8] border border-[#DCE6DF] rounded-xl">
                    <div className="p-3.5 flex justify-between text-sm">
                      <span className="text-[#364A3E]">1–4 packages</span>
                      <span className="font-mono-num font-semibold text-[#112419]">Regular Retail Price</span>
                    </div>
                    {discountRules.map((rule) => (
                      <div key={rule.id} className="p-3.5 flex justify-between text-sm">
                        <span className="text-[#364A3E]">
                          {rule.name[language] || rule.name.en} ({rule.minQuantity}–{rule.maxQuantity ?? '+'} pkg)
                        </span>
                        <span className="font-mono-num font-semibold text-[#166534]">
                          {rule.discountPercent}% OFF
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Discount Estimator */}
                <div className="lg:col-span-6 bg-[#F6F9F7] border border-[#DCE6DF] rounded-xl p-6 space-y-4">
                  <h3 className="text-lg font-semibold text-[#112419]">Live Volume & Wholesale Calculator</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {t.customerTypeLabel}
                      </label>
                      <select
                        value={customerType}
                        onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                        className="w-full rounded-lg border border-[#CBD8CE] bg-white px-3 py-2"
                      >
                        <option value="retail">{t.typeRetail}</option>
                        <option value="wholesale">{t.typeWholesale}</option>
                        <option value="distributor">{t.typeDistributor}</option>
                        <option value="pharmacy">{t.typePharmacy}</option>
                        <option value="individual">{t.typeIndividual}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Product</label>
                      <select
                        value={simProductId}
                        onChange={(e) => setSimProductId(e.target.value)}
                        className="w-full rounded-lg border border-[#CBD8CE] bg-white px-3 py-2"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name[language] || p.name.en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-[#4C6255] mb-1">
                      <span>Quantity</span>
                      <span className="font-mono-num font-semibold text-[#112419]">{simQty} packages</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={simQty}
                      onChange={(e) => setSimQty(Number(e.target.value))}
                      className="w-full accent-[#14532D]"
                    />
                  </div>

                  {simPricing && simPricing.items[0] && (
                    <div className="bg-white border border-[#DCE6DF] rounded-lg p-4 space-y-1.5 text-sm">
                      <div className="flex justify-between text-[#4C6255]">
                        <span>{t.originalPrice}</span>
                        <span className="font-mono-num">
                          {formatMoney(simPricing.subtotalRwf, currency)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#166534] font-medium">
                        <span>
                          {t.discount} ({simPricing.items[0].discountPercent}%)
                        </span>
                        <span className="font-mono-num">
                          -{formatMoney(simPricing.totalDiscountRwf, currency)}
                        </span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-[#112419] pt-2 border-t border-[#E6EDE8]">
                        <span>{t.finalTotal}</span>
                        <span className="font-mono-num">
                          {formatMoney(simPricing.totalAmountRwf, currency)}
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const prod = products.find((p) => p.id === simProductId);
                      if (prod) addToCart(prod, simQty);
                    }}
                    className="w-full py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22]"
                  >
                    {t.openWholesaleOrder}
                  </button>
                </div>
              </div>
            </section>

            {/* 9. COMPANY LOCATIONS MAP */}
            <section id="locations" className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-semibold text-[#112419]">{t.locationsTitle}</h2>
                    <p className="text-base text-[#4C6255] mt-2">{t.locationsSubtitle}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={branchSearch}
                        onChange={(e) => setBranchSearch(e.target.value)}
                        placeholder={t.searchBranchesPlaceholder}
                        className="pl-9 pr-3 py-2 rounded-lg border border-[#CBD8CE] text-sm"
                      />
                    </div>
                    <select
                      value={branchDistrict}
                      onChange={(e) => setBranchDistrict(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#CBD8CE] text-sm bg-white"
                    >
                      <option value="">{t.allDistricts}</option>
                      {districts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5 space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {filteredBranches.map((branch) => {
                      const active = branch.id === selectedBranchId;
                      return (
                        <div
                          key={branch.id}
                          onClick={() => setSelectedBranchId(branch.id)}
                          className={`cursor-pointer p-5 rounded-xl border transition-colors space-y-2 ${
                            active
                              ? 'border-[#14532D] bg-[#F6F9F7]'
                              : 'border-[#DCE6DF] bg-white hover:border-[#14532D]/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-semibold text-[#112419]">{branch.name}</h3>
                              <div className="text-xs text-[#4C6255]">
                                {branch.district} {branch.sector ? `· ${branch.sector}` : ''}
                              </div>
                            </div>
                            {branch.isHeadquarters && (
                              <span className="text-[11px] font-semibold text-[#1D4ED8]">Head Office</span>
                            )}
                          </div>
                          <p className="text-xs text-[#364A3E]">{branch.addressDescription}</p>
                          <div className="text-xs text-[#4C6255] space-y-0.5">
                            <div>Hours: {branch.openingHours}</div>
                            <div>Manager: {branch.managerName}</div>
                            <div className="font-mono-num">Tel: {branch.phone}</div>
                          </div>
                          <div className="pt-2 flex items-center justify-between text-xs">
                            <span className="text-[#166534]">{branch.services.join(' · ')}</span>
                            <a
                              href={`https://www.openstreetmap.org/?mlat=${branch.latitude}&mlon=${branch.longitude}#map=15/${branch.latitude}/${branch.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline shrink-0"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>{t.getDirections}</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-7">
                    <BranchMap
                      branches={filteredBranches}
                      selectedBranchId={selectedBranchId}
                      onSelectBranch={setSelectedBranchId}
                      heightClass="h-[420px]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 10. TESTIMONIALS & 11. VIDEO STORIES */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-semibold text-[#112419]">{t.testimonialsTitle}</h2>
                  <p className="text-sm text-[#4C6255] mt-2 max-w-3xl">{t.testimonialsSubtitle}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {writtenTestimonials.map((item) => (
                    <article key={item.id} className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-3">
                      <div className="text-xs text-[#4C6255]">
                        {item.location} · {item.date}
                        {item.isDemoEntry ? ' · Demo Story' : ''}
                      </div>
                      <h3 className="text-lg font-semibold text-[#112419]">
                        {item.title[language] || item.title.en}
                      </h3>
                      <p className="text-sm text-[#364A3E] leading-relaxed">
                        {item.content[language] || item.content.en}
                      </p>
                      <div className="text-xs font-semibold text-[#14532D] pt-1">
                        — {item.customerName}
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              {videoTestimonials.length > 0 && (
                <div className="space-y-6 pt-4 border-t border-[#DCE6DF]">
                  <h2 className="text-2xl font-semibold text-[#112419]">{t.videoStoriesTitle}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {videoTestimonials.map((vid) => (
                      <div
                        key={vid.id}
                        className="bg-white border border-[#DCE6DF] rounded-xl overflow-hidden flex flex-col sm:flex-row"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveVideoUrl(vid.videoUrl)}
                          className="relative sm:w-52 aspect-video sm:aspect-auto bg-[#112419] shrink-0 group"
                        >
                          {vid.imageUrl && (
                            <img
                              src={vid.imageUrl}
                              alt={vid.title[language] || vid.title.en}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover opacity-75 group-hover:opacity-90 transition-opacity"
                            />
                          )}
                          <div className="absolute inset-0 flex items-center justify-center">
                            <PlayCircle className="w-12 h-12 text-white drop-shadow" />
                          </div>
                        </button>
                        <div className="p-5 space-y-2">
                          <div className="text-xs text-[#4C6255]">
                            {vid.location} · {vid.date}
                          </div>
                          <h3 className="font-semibold text-[#112419]">
                            {vid.title[language] || vid.title.en}
                          </h3>
                          <p className="text-xs text-[#4C6255]">
                            {vid.content[language] || vid.content.en}
                          </p>
                          <div className="text-xs font-semibold text-[#14532D]">{vid.customerName}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* 12. FREQUENTLY ASKED QUESTIONS */}
            <section className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                <h2 className="text-3xl font-semibold text-[#112419]">{t.faqTitle}</h2>
                <div className="divide-y divide-[#DCE6DF] border border-[#DCE6DF] rounded-xl bg-[#FAFBF9]">
                  {siteContent.faqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id} className="p-5">
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="w-full flex items-center justify-between gap-4 text-left font-semibold text-[#112419]"
                        >
                          <span>{faq.question[language] || faq.question.en}</span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="mt-3 text-sm text-[#4C6255] leading-relaxed">
                            {faq.answer[language] || faq.answer.en}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 13. CONTACT & CONSULTATION SECTION */}
            <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
              <div>
                <h2 className="text-3xl font-semibold text-[#112419]">{t.contactTitle}</h2>
                <p className="text-base text-[#4C6255] mt-2 max-w-2xl">{t.contactSubtitle}</p>
              </div>
              <InquiryContactSection
                siteContent={siteContent}
                products={products}
                language={language}
                preselectedProductId={inquiryProductId}
              />
            </section>

            {/* 14. NEWSLETTER */}
            <section className="bg-[#ECF2EE] border-t border-[#DCE6DF] py-12">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-4">
                <h2 className="text-2xl font-semibold text-[#112419]">{t.newsletterTitle}</h2>
                <p className="text-sm text-[#4C6255]">{t.newsletterSubtitle}</p>
                {newsletterDone ? (
                  <p className="text-sm font-semibold text-[#14532D]">{t.subscribedSuccess}</p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setNewsletterErr('');
                      try {
                        await api.subscribeNewsletter(newsletterEmail, language);
                        setNewsletterDone(true);
                        setNewsletterEmail('');
                      } catch (err: any) {
                        setNewsletterErr(err.message || 'Unable to subscribe.');
                      }
                    }}
                    className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
                  >
                    <input
                      required
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 rounded-lg border border-[#CBD8CE] bg-white px-4 py-2.5 text-sm"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22]"
                    >
                      {t.subscribeBtn}
                    </button>
                  </form>
                )}
                {newsletterErr && <p className="text-xs text-red-700">{newsletterErr}</p>}
              </div>
            </section>
          </>
        )}
      </main>

      {/* 15. PROFESSIONAL FOOTER */}
      <footer className="bg-[#112419] text-emerald-100/80 py-12 px-4 sm:px-6 lg:px-8 no-print">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-white font-display font-bold text-lg">
                <BrandMark size={30} />
                <span>ISHANGI COMPANY LTD</span>
              </div>
              <p className="text-xs text-emerald-300 font-semibold">{t.slogan}</p>
              <p className="text-xs leading-relaxed">
                {siteContent.companyProfile[language] || siteContent.companyProfile.en}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-white font-semibold mb-2">Navigation</div>
              <div>
                <button type="button" onClick={() => navigateSection('catalog')} className="hover:text-white">
                  {t.navProducts}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => navigateSection('home', 'wholesale')} className="hover:text-white">
                  {t.navWholesale}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => navigateSection('track')} className="hover:text-white">
                  {t.navTrack}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => setView('admin')} className="hover:text-white">
                  {t.navAdmin}
                </button>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-white font-semibold mb-2">Head Office</div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>Ruhango, Rwanda</span>
              </div>
              <div className="flex items-center gap-2 font-mono-num">
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>{siteContent.phone}</span>
              </div>
              <div>{siteContent.email}</div>
              <a
                href={buildWhatsAppUrl(siteContent.whatsapp, 'Hello ISHANGI COMPANY LTD RWANDA')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline pt-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Support</span>
              </a>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-white font-semibold mb-2">Policies & Compliance</div>
              <div>
                <button type="button" onClick={() => setActivePolicyKey('privacy')} className="hover:text-white">
                  {t.legalPrivacy}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => setActivePolicyKey('terms')} className="hover:text-white">
                  {t.legalTerms}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => setActivePolicyKey('shipping')} className="hover:text-white">
                  {t.legalShipping}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => setActivePolicyKey('returns')} className="hover:text-white">
                  {t.legalReturns}
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setActivePolicyKey('medicalDisclaimer')}
                  className="hover:text-white text-amber-200"
                >
                  {t.legalMedical}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 text-[11px] leading-relaxed text-emerald-100/70 space-y-2">
            <p>{siteContent.policies.medicalDisclaimer[language] || siteContent.policies.medicalDisclaimer.en}</p>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <span>
                © {new Date().getFullYear()} ISHANGI COMPANY LTD RWANDA. {t.footerRights}
              </span>
              <div className="flex gap-4">
                {Object.entries(siteContent.socialLinks)
                  .filter(([, url]) => Boolean(url))
                  .map(([name, url]) => (
                    <a
                      key={name}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="capitalize hover:text-white"
                    >
                      {name}
                    </a>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* ORDER DRAWER */}
      <OrderDrawer
        open={orderDrawerOpen}
        onClose={() => setOrderDrawerOpen(false)}
        cart={cart}
        products={products}
        branches={data.branches}
        discountRules={discountRules}
        whatsappNumber={siteContent.whatsapp}
        language={language}
        currency={currency}
        customerType={customerType}
        onChangeCustomerType={setCustomerType}
        onUpdateQty={updateCartQty}
        onClearCart={() => setCart([])}
        onOrderCreated={(_ord: Order) => {
          loadBootstrap();
        }}
      />

      {/* VIDEO PLAYER MODAL */}
      {activeVideoUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-black rounded-xl overflow-hidden max-w-3xl w-full relative">
            <button
              type="button"
              onClick={() => setActiveVideoUrl(null)}
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/70 text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="aspect-video w-full">
              {parseYouTubeEmbed(activeVideoUrl) ? (
                <iframe
                  src={parseYouTubeEmbed(activeVideoUrl)!}
                  title="Customer video story"
                  className="w-full h-full"
                  allowFullScreen
                />
              ) : (
                <video src={activeVideoUrl} controls className="w-full h-full" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* LEGAL POLICY MODAL */}
      {activePolicyKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-[#DCE6DF] max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6EDE8] pb-3">
              <h3 className="text-lg font-semibold text-[#112419]">
                {activePolicyKey === 'privacy'
                  ? t.legalPrivacy
                  : activePolicyKey === 'terms'
                    ? t.legalTerms
                    : activePolicyKey === 'shipping'
                      ? t.legalShipping
                      : activePolicyKey === 'returns'
                        ? t.legalReturns
                        : t.legalMedical}
              </h3>
              <button
                type="button"
                onClick={() => setActivePolicyKey(null)}
                className="p-1.5 rounded-lg hover:bg-[#F3F6F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#364A3E] leading-relaxed">
              {siteContent.policies[activePolicyKey][language] || siteContent.policies[activePolicyKey].en}
            </p>
          </div>
        </div>
      )}

      {/* ESSENTIAL COOKIE / PREFERENCE CONSENT */}
      {!cookieAccepted && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:max-w-md z-40 bg-white border border-[#DCE6DF] rounded-xl shadow-lg p-4 flex items-center justify-between gap-4 text-xs no-print">
          <p className="text-[#364A3E]">{t.cookieMessage}</p>
          <button
            type="button"
            onClick={() => {
              window.localStorage.setItem('ishangi_cookie', '1');
              setCookieAccepted(true);
            }}
            className="px-3.5 py-2 rounded-lg bg-[#14532D] text-white font-semibold shrink-0"
          >
            {t.cookieAccept}
          </button>
        </div>
      )}
    </div>
  );
}
