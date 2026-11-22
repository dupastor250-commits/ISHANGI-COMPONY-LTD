/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Globe,
  HeartPulse,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Phone,
  Pill,
  PlayCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Truck,
  User,
  X,
} from 'lucide-react';
import type {
  Currency,
  CustomerType,
  Language,
  Order,
  PublicAdminUser,
} from './types.ts';
import { api, getAuthToken, type BootstrapPayload, type PublicProduct } from './lib/api.ts';
import {
  buildWhatsAppUrl,
  formatMoney,
  getStrictText,
  localizeAppointmentStatus,
  localizeError,
  localizeLocationType,
  localizeOrderStatus,
  localizeProvince,
  TRANSLATIONS,
} from './i18n.ts';
import { BrandMark } from './components/BrandMark.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { CatalogSection } from './components/CatalogSection.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { OrderDrawer, type CartEntry } from './components/OrderDrawer.tsx';
import { BranchMap } from './components/BranchMap.tsx';
import { InquiryContactSection } from './components/InquiryContactSection.tsx';
import { DoctorsSection } from './components/DoctorsSection.tsx';
import { NewsVideosSection } from './components/NewsVideosSection.tsx';
import { WholesaleSection } from './components/WholesaleSection.tsx';
import { AccountModal } from './components/AccountModal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';

type ViewMode =
  | 'home'
  | 'catalog'
  | 'product'
  | 'doctors'
  | 'wholesale'
  | 'locations'
  | 'news'
  | 'about'
  | 'track'
  | 'admin';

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

  // Primary language defaults to Kinyarwanda ('rw')
  const [language, setLanguage] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ishangi_lang') : null;
    return saved === 'en' || saved === 'fr' ? saved : 'rw';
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
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');

  // Account & Auth state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicAdminUser | null>(null);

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

  // Branch locator filters
  const [branchSearch, setBranchSearch] = useState('');
  const [branchProvince, setBranchProvince] = useState('');
  const [branchDistrict, setBranchDistrict] = useState('');
  const [branchTypeFilter, setBranchTypeFilter] = useState('');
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
    if (getAuthToken()) {
      api
        .me()
        .then((res) => setCurrentUser(res.user))
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem('ishangi_lang', language);
    document.documentElement.lang = language;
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
    setQuickSearchOpen(false);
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

  const quickSearchResults = useMemo(() => {
    if (!data || !quickSearchQuery.trim()) return [];
    const q = quickSearchQuery.trim().toLowerCase();
    return data.products
      .filter((p) =>
        `${p.name[language] || ''} ${p.sku} ${p.medicalUse?.[language] || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [data, quickSearchQuery, language]);

  const provinces = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.branches.map((b) => b.province || 'Southern Province'))).sort();
  }, [data]);

  const districts = useMemo(() => {
    if (!data) return [];
    return Array.from(
      new Set(
        data.branches
          .filter((b) => !branchProvince || b.province === branchProvince)
          .map((b) => b.district)
      )
    ).sort();
  }, [data, branchProvince]);

  const filteredBranches = useMemo(() => {
    if (!data) return [];
    const q = branchSearch.trim().toLowerCase();
    return data.branches.filter((b) => {
      if (branchProvince && (b.province || 'Southern Province') !== branchProvince) return false;
      if (branchDistrict && b.district !== branchDistrict) return false;
      if (branchTypeFilter && b.locationType !== branchTypeFilter) return false;
      if (q) {
        const hay = `${b.name} ${b.province} ${b.district} ${b.sector} ${b.locationName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, branchSearch, branchProvince, branchDistrict, branchTypeFilter]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = trackRef.trim().toUpperCase();
    setTrackError('');
    setTrackResult(null);
    setTrackBusy(true);
    try {
      if (ref.startsWith('APT-')) {
        const res = await api.trackAppointment(ref);
        setTrackResult({ kind: 'appointment', ...res });
      } else {
        const res = await api.trackOrder(ref);
        setTrackResult({ kind: 'order', ...res });
      }
    } catch (err: any) {
      setTrackError(err?.message || 'not found');
    } finally {
      setTrackBusy(false);
    }
  };

  if (view === 'admin') {
    return (
      <AdminDashboard
        onExitAdmin={() => setView('home')}
        onStoreUpdated={loadBootstrap}
        language={language}
        onLanguageChange={setLanguage}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFBF9] gap-3">
        <BrandMark size={56} />
        <p className="text-sm text-[#4C6255]">ISHANGI COMPANY LTD — {t.slogan}</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFBF9] p-6 text-center space-y-4">
        <BrandMark size={56} />
        <h1 className="text-xl font-semibold text-[#112419]">{t.unableToConnect}</h1>
        <p className="text-sm text-[#4C6255] max-w-md">{localizeError(loadError, language)}</p>
        <button
          type="button"
          onClick={loadBootstrap}
          className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
        >
          {t.retryLabel}
        </button>
      </div>
    );
  }

  const { siteContent, categories, products, discountRules, testimonials, doctors, videos, news } = data;
  const writtenTestimonials = testimonials.filter((item) => item.type !== 'video');
  const videoTestimonials = testimonials.filter((item) => item.type === 'video');

  const servicesList = [
    { icon: Stethoscope, title: t.srv1Title, desc: t.srv1Desc, accent: 'text-[#0284C7] bg-[#EFF6FF]' },
    { icon: Calendar, title: t.srv2Title, desc: t.srv2Desc, accent: 'text-[#14532D] bg-[#ECF2EE]' },
    { icon: HeartPulse, title: t.srv3Title, desc: t.srv3Desc, accent: 'text-[#0284C7] bg-[#EFF6FF]' },
    { icon: Pill, title: t.srv4Title, desc: t.srv4Desc, accent: 'text-[#14532D] bg-[#ECF2EE]' },
    { icon: Truck, title: t.srv5Title, desc: t.srv5Desc, accent: 'text-[#0284C7] bg-[#EFF6FF]' },
    { icon: Building2, title: t.srv6Title, desc: t.srv6Desc, accent: 'text-[#14532D] bg-[#ECF2EE]' },
  ];

  const renderLocationsContent = () => (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.locationsTitle}</h2>
        <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.locationsSubtitle}</p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={branchSearch}
            onChange={(e) => setBranchSearch(e.target.value)}
            placeholder={t.searchBranchesPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD8CE] text-sm"
          />
        </div>
        <select
          value={branchProvince}
          onChange={(e) => {
            setBranchProvince(e.target.value);
            setBranchDistrict('');
          }}
          className="rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
        >
          <option value="">{t.allProvinces}</option>
          {provinces.map((p) => (
            <option key={p} value={p}>
              {localizeProvince(p, language)}
            </option>
          ))}
        </select>
        <select
          value={branchDistrict}
          onChange={(e) => setBranchDistrict(e.target.value)}
          className="rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
        >
          <option value="">{t.allDistricts}</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={branchTypeFilter}
          onChange={(e) => setBranchTypeFilter(e.target.value)}
          className="rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm bg-white"
        >
          <option value="">{t.allLocationTypes}</option>
          <option value="branch">{localizeLocationType('branch', language)}</option>
          <option value="distribution">{localizeLocationType('distribution', language)}</option>
          <option value="partner_pharmacy">{localizeLocationType('partner_pharmacy', language)}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4 max-h-[460px] overflow-y-auto pr-1">
          {filteredBranches.map((br) => {
            const isSelected = br.id === selectedBranchId;
            return (
              <div
                key={br.id}
                onClick={() => setSelectedBranchId(br.id)}
                className={`cursor-pointer rounded-xl border p-5 transition-all bg-white ${
                  isSelected
                    ? 'border-[#14532D] ring-2 ring-[#14532D]/15 shadow-sm'
                    : 'border-[#DCE6DF] hover:border-[#14532D]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold mb-1">
                      <span className="text-[#0284C7]">
                        {localizeLocationType(br.locationType || 'branch', language)}
                      </span>
                      {br.isHeadquarters && (
                        <>
                          <span aria-hidden="true" className="text-[#5B7063]">·</span>
                          <span className="text-[#14532D]">{t.hqBadge}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-semibold text-[#112419]">{br.name}</h3>
                    <p className="text-xs text-[#4C6255] mt-0.5">
                      {localizeProvince(br.province || 'Southern Province', language)} · {br.district}
                      {br.sector ? ` · ${br.sector}` : ''}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#364A3E] mt-2">{br.addressDescription}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-[#E6EDE8] text-xs">
                  <span className="font-mono-num text-[#14532D] font-semibold">{br.phone}</span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${br.latitude},${br.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[#0284C7] font-semibold hover:underline"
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
            heightClass="h-[460px]"
            language={language}
          />
        </div>
      </div>
    </div>
  );

  const renderAboutContent = () => (
    <div className="space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="text-xs font-semibold text-[#0284C7]">
            {getStrictText(siteContent.slogan, language, true)}
          </div>
          <h2 className="text-3xl font-semibold text-[#112419]">{t.aboutTitle}</h2>
          <p className="text-sm sm:text-base text-[#364A3E] leading-relaxed">
            {getStrictText(siteContent.aboutHistory, language)}
          </p>
          <div className="p-4 rounded-xl bg-[#ECF2EE] border border-[#BFD3C5] flex items-center gap-4">
            <BrandMark size={44} />
            <div>
              <div className="text-xs text-[#4C6255]">{t.aboutDirectorLabel}</div>
              <div className="text-base font-semibold text-[#112419]">{siteContent.directorName}</div>
              <div className="text-xs text-[#0284C7]">
                {getStrictText(siteContent.directorRole, language, true)}
              </div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-6">
          <img
            src="/src/assets/images/about_botanical_craft_1795306366548.jpg"
            alt={t.brandName}
            referrerPolicy="no-referrer"
            className="w-full h-80 object-cover rounded-xl border border-[#DCE6DF]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
          <h3 className="font-semibold text-[#14532D] text-sm">{t.missionLabel}</h3>
          <p className="text-xs sm:text-sm text-[#4C6255] leading-relaxed">
            {getStrictText(siteContent.aboutMission, language)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
          <h3 className="font-semibold text-[#0284C7] text-sm">{t.visionLabel}</h3>
          <p className="text-xs sm:text-sm text-[#4C6255] leading-relaxed">
            {getStrictText(siteContent.aboutVision, language)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
          <h3 className="font-semibold text-[#14532D] text-sm">{t.valuesLabel}</h3>
          <p className="text-xs sm:text-sm text-[#4C6255] leading-relaxed">
            {getStrictText(siteContent.aboutValues, language)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
          <h3 className="font-semibold text-[#0284C7] text-sm">{t.qualityLabel}</h3>
          <p className="text-xs sm:text-sm text-[#4C6255] leading-relaxed">
            {getStrictText(siteContent.qualityCommitment, language)}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#112419]">
      {/* 1. TOP ANNOUNCEMENT BAR */}
      {announcementVisible && siteContent.announcementEnabled && (
        <div className="bg-[#112419] text-emerald-50 text-xs py-2 px-4 no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <p className="truncate flex-1 min-w-[200px]">
              {getStrictText(siteContent.announcement, language)}
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1 border-r border-white/20 pr-3">
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-1.5 py-0.5 rounded uppercase font-semibold transition-colors ${
                      language === lang ? 'bg-[#0284C7] text-white' : 'text-emerald-100/80 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <select
                aria-label={t.currencyAria}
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
                className="hidden sm:inline hover:underline text-sky-300 font-semibold whitespace-nowrap"
              >
                {t.navAdmin}
              </button>
              <button
                type="button"
                onClick={() => setAnnouncementVisible(false)}
                aria-label={t.dismissLabel}
                className="text-emerald-200 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN NAVIGATION BAR */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DCE6DF] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigateSection('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <BrandMark size={38} />
            <div className="hidden sm:block">
              <div className="font-display text-sm xl:text-base font-bold tracking-tight text-[#112419] leading-none">
                ISHANGI COMPANY LTD
              </div>
              <div className="text-[11px] font-semibold text-[#0284C7] mt-0.5">{t.slogan}</div>
            </div>
          </button>

          {/* 9 Navigation Items on Desktop */}
          <nav className="hidden xl:flex items-center gap-4 text-xs font-medium text-[#364A3E]">
            <button
              type="button"
              onClick={() => navigateSection('home')}
              className={`hover:text-[#14532D] whitespace-nowrap shrink-0 ${
                view === 'home' ? 'text-[#14532D] font-semibold underline underline-offset-4' : ''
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
              className={`hover:text-[#14532D] whitespace-nowrap shrink-0 ${
                view === 'catalog' || view === 'product' ? 'text-[#14532D] font-semibold underline underline-offset-4' : ''
              }`}
            >
              {t.navProducts}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('home', 'services')}
              className="hover:text-[#14532D] whitespace-nowrap shrink-0"
            >
              {t.navServices}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('doctors')}
              className={`hover:text-[#14532D] whitespace-nowrap shrink-0 ${
                view === 'doctors' ? 'text-[#14532D] font-semibold underline underline-offset-4' : ''
              }`}
            >
              {t.navDoctors}
            </button>
            <button
              type="button"
              onClick={() => setOrderDrawerOpen(true)}
              className="hover:text-[#14532D] whitespace-nowrap shrink-0"
            >
              {t.navOrders}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('wholesale')}
              className={`hover:text-[#14532D] whitespace-nowrap shrink-0 ${
                view === 'wholesale' ? 'text-[#14532D] font-semibold underline underline-offset-4' : ''
              }`}
            >
              {t.navWholesale}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('news')}
              className={`hover:text-[#14532D] whitespace-nowrap shrink-0 ${
                view === 'news' ? 'text-[#14532D] font-semibold underline underline-offset-4' : ''
              }`}
            >
              {t.navNews}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('about')}
              className={`hover:text-[#14532D] whitespace-nowrap shrink-0 ${
                view === 'about' ? 'text-[#14532D] font-semibold underline underline-offset-4' : ''
              }`}
            >
              {t.navAbout}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('home', 'contact')}
              className="hover:text-[#14532D] whitespace-nowrap shrink-0"
            >
              {t.navContact}
            </button>
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickSearchOpen((v) => !v)}
              className="p-2 rounded-lg border border-[#DCE6DF] text-[#364A3E] hover:border-[#14532D] hover:text-[#14532D]"
              aria-label={t.searchAria}
              title={t.searchAria}
            >
              <Search className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center rounded-lg border border-[#DCE6DF] bg-[#FAFBF9] p-0.5 text-[11px] font-semibold">
              {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-1 rounded uppercase transition-colors ${
                    language === lang
                      ? 'bg-[#0284C7] text-white'
                      : 'text-[#364A3E] hover:text-[#14532D]'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE6DF] text-xs font-semibold text-[#112419] hover:border-[#0284C7] whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="hidden sm:inline">{currentUser ? currentUser.name.split(' ')[0] : t.navAccount}</span>
            </button>

            <button
              type="button"
              onClick={() => setOrderDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {t.orderBag} ({cartCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden p-2 rounded-lg border border-[#DCE6DF] text-[#112419]"
              aria-label={t.menuToggleAria}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Quick Search Bar Dropdown */}
        {quickSearchOpen && (
          <div className="border-t border-[#DCE6DF] bg-[#FAFBF9] px-4 py-3">
            <div className="max-w-3xl mx-auto space-y-2">
              <div className="flex gap-2">
                <input
                  autoFocus
                  type="text"
                  value={quickSearchQuery}
                  onChange={(e) => setQuickSearchQuery(e.target.value)}
                  placeholder={t.searchProductsPlaceholder}
                  className="flex-1 rounded-lg border border-[#CBD8CE] bg-white px-4 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQuickSearchOpen(false);
                    navigateSection('catalog');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                >
                  {t.viewAllProducts}
                </button>
              </div>
              {quickSearchResults.length > 0 && (
                <div className="bg-white border border-[#DCE6DF] rounded-lg divide-y divide-[#E6EDE8]">
                  {quickSearchResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openProductDetail(p)}
                      className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-[#F3F6F4] text-sm"
                    >
                      <span>{getStrictText(p.name, language, true)}</span>
                      <span className="font-mono-num text-xs font-semibold text-[#14532D]">
                        {formatMoney(p.retailPriceRwf, currency)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-[#DCE6DF] bg-white px-4 py-4 space-y-3 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button type="button" onClick={() => navigateSection('home')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navHome}
              </button>
              <button type="button" onClick={() => navigateSection('catalog')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navProducts}
              </button>
              <button type="button" onClick={() => navigateSection('home', 'services')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navServices}
              </button>
              <button type="button" onClick={() => navigateSection('doctors')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navDoctors}
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); setOrderDrawerOpen(true); }} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navOrders}
              </button>
              <button type="button" onClick={() => navigateSection('wholesale')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navWholesale}
              </button>
              <button type="button" onClick={() => navigateSection('news')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navNews}
              </button>
              <button type="button" onClick={() => navigateSection('locations')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navLocations}
              </button>
              <button type="button" onClick={() => navigateSection('about')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navAbout}
              </button>
              <button type="button" onClick={() => navigateSection('track')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navTrack}
              </button>
              <button type="button" onClick={() => navigateSection('home', 'contact')} className="text-left py-2 px-3 rounded-lg hover:bg-[#F3F6F4] font-medium">
                {t.navContact}
              </button>
            </div>
            <div className="pt-2 border-t border-[#E6EDE8] flex items-center justify-between">
              <div className="flex gap-2">
                {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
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
                className="text-xs font-semibold text-[#0284C7] underline"
              >
                {t.navAdmin}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MAIN CONTENT VIEWS */}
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

        {view === 'doctors' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <DoctorsSection doctors={doctors} language={language} currency={currency} />
          </section>
        )}

        {view === 'wholesale' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <WholesaleSection
              products={products}
              discountRules={discountRules}
              language={language}
              currency={currency}
              customerType={customerType}
              onChangeCustomerType={setCustomerType}
              onBuildWholesaleOrder={() => {
                setCustomerType('wholesale');
                setOrderDrawerOpen(true);
              }}
            />
          </section>
        )}

        {view === 'locations' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            {renderLocationsContent()}
          </section>
        )}

        {view === 'news' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <NewsVideosSection videos={videos} news={news} language={language} />
          </section>
        )}

        {view === 'about' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
            {renderAboutContent()}
          </section>
        )}

        {view === 'track' && (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-6">
            <h1 className="text-3xl font-semibold text-[#112419]">{t.trackOrderTitle}</h1>
            <p className="text-sm text-[#4C6255]">{t.trackOrderHint}</p>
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
                {localizeError(trackError, language)}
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
                    <div className="text-xs text-[#4C6255]">{t.statusLabel}</div>
                    <div className="text-base font-semibold text-[#0284C7]">
                      {trackResult.kind === 'appointment'
                        ? localizeAppointmentStatus(trackResult.status, language)
                        : localizeOrderStatus(trackResult.status, language)}
                    </div>
                  </div>
                </div>
                {trackResult.kind === 'appointment' ? (
                  <div className="text-sm text-[#364A3E] space-y-1">
                    <div>
                      {t.doctorLabel}: {trackResult.doctorName}
                    </div>
                    <div>
                      {t.serviceLabel}: {trackResult.serviceName}
                    </div>
                    <div>
                      {t.dateTimeLabel}: {trackResult.preferredDate} · {trackResult.preferredTime}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[#364A3E] space-y-1">
                    <div>
                      {t.branchLabel}: {trackResult.branchName}
                    </div>
                    <div>
                      {t.district}: {trackResult.district}
                    </div>
                    <div>
                      {t.totalLabel}:{' '}
                      <span className="font-mono-num font-semibold">
                        {formatMoney(trackResult.totalAmountRwf, currency)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {view === 'home' && (
          <>
            {/* 3. HERO SECTION WITH SOFT BLURRED / FOGGY LOGO-MATCHED BACKGROUND */}
            <section className="relative overflow-hidden bg-[#FAFBF9] border-b border-[#DCE6DF]">
              {siteContent.heroImage && (
                <img
                  src={siteContent.heroImage}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover blur-[5px] scale-105 opacity-35 select-none pointer-events-none"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-white/92 via-[#ECF2EE]/84 to-[#EFF6FF]/86 backdrop-blur-[2px]"
              />

              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-6 space-y-6">
                    <div className="flex items-center gap-4">
                      <BrandMark size={64} />
                      <div>
                        <div className="text-sm font-bold tracking-wide text-[#0284C7]">
                          {getStrictText(siteContent.slogan, language, true)}
                        </div>
                        <div className="text-xs text-[#4C6255] mt-0.5">{t.heroKicker}</div>
                      </div>
                    </div>

                    <h1
                      className="text-4xl sm:text-5xl font-semibold text-[#112419] leading-[1.12] tracking-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      {getStrictText(siteContent.heroHeadline, language, true)}
                    </h1>

                    <p className="text-base sm:text-lg text-[#243B2E] leading-relaxed max-w-xl">
                      {getStrictText(siteContent.heroSubheadline, language)}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateSection('catalog')}
                        className="px-5 py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.heroShopCta}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderDrawerOpen(true)}
                        className="px-5 py-3 rounded-lg bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.heroOrderCta}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection('doctors')}
                        className="px-5 py-3 rounded-lg border border-[#14532D] bg-white/80 text-[#14532D] text-sm font-semibold hover:bg-[#ECF2EE] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.heroDoctorCta}
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="relative rounded-2xl overflow-hidden border border-[#DCE6DF] bg-[#F3F6F4] aspect-[4/3] shadow-sm">
                      <img
                        src={siteContent.heroImage}
                        alt={t.brandName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-xs border border-[#DCE6DF] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <BrandMark size={36} />
                          <div>
                            <div className="text-xs font-semibold text-[#112419]">{siteContent.directorName}</div>
                            <div className="text-[11px] text-[#4C6255]">
                              {t.heroHqNote} · {siteContent.phone}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateSection('doctors')}
                          className="text-xs font-semibold text-[#0284C7] hover:underline"
                        >
                          {t.bookAppointment} →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 4. FEATURED MEDICINES */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.featuredTitle}</h2>
                  <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.featuredSubtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateSection('catalog')}
                  className="text-sm font-semibold text-[#0284C7] hover:text-[#14532D] self-start md:self-auto"
                >
                  {t.viewAllProducts} →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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

              {/* Categories Bar */}
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      navigateSection('catalog');
                    }}
                    className="text-left p-5 rounded-xl bg-white border border-[#DCE6DF] hover:border-[#14532D] transition-colors space-y-1.5"
                  >
                    <div className="font-semibold text-[#112419] text-sm">
                      {getStrictText(cat.name, language, true)}
                    </div>
                    <p className="text-xs text-[#4C6255] line-clamp-2">
                      {getStrictText(cat.description, language)}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* 5. MEDICAL SERVICES */}
            <section id="services" className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.servicesTitle}</h2>
                  <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.servicesSubtitle}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {servicesList.map((srv, idx) => {
                    const Icon = srv.icon;
                    return (
                      <div
                        key={idx}
                        className="p-6 rounded-xl border border-[#DCE6DF] bg-[#FAFBF9] space-y-3 hover:border-[#14532D] transition-colors"
                      >
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${srv.accent}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="font-semibold text-[#112419] text-base">{srv.title}</h3>
                        <p className="text-sm text-[#4C6255] leading-relaxed">{srv.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 6. WHY CHOOSE ISHANGI */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.whyChooseTitle}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { title: t.why1Title, desc: t.why1Desc, color: 'text-[#14532D]' },
                  { title: t.why2Title, desc: t.why2Desc, color: 'text-[#0284C7]' },
                  { title: t.why3Title, desc: t.why3Desc, color: 'text-[#14532D]' },
                  { title: t.why4Title, desc: t.why4Desc, color: 'text-[#0284C7]' },
                ].map((item, idx) => (
                  <div key={idx} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
                    <ShieldCheck className={`w-6 h-6 ${item.color}`} />
                    <h3 className="font-semibold text-[#112419] text-base">{item.title}</h3>
                    <p className="text-sm text-[#4C6255] leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* 7. FEATURED DOCTORS */}
            <section id="doctors" className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <DoctorsSection
                  doctors={doctors}
                  language={language}
                  currency={currency}
                  embedded
                  onOpenFullDoctors={() => navigateSection('doctors')}
                />
              </div>
            </section>

            {/* 8. WHOLESALE & PARTNERS */}
            <section id="wholesale" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <WholesaleSection
                products={products}
                discountRules={discountRules}
                language={language}
                currency={currency}
                customerType={customerType}
                onChangeCustomerType={setCustomerType}
                onBuildWholesaleOrder={() => {
                  setCustomerType('wholesale');
                  setOrderDrawerOpen(true);
                }}
              />
            </section>

            {/* 9. LOCATIONS ACROSS RWANDA */}
            <section id="locations" className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {renderLocationsContent()}
              </div>
            </section>

            {/* 10. TESTIMONIALS */}
            {(writtenTestimonials.length > 0 || videoTestimonials.length > 0) && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.testimonialsTitle}</h2>
                  <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.testimonialsSubtitle}</p>
                </div>

                {writtenTestimonials.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {writtenTestimonials.map((item) => (
                      <article
                        key={item.id}
                        className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-3 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#0284C7] font-semibold mb-2">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{item.location}</span>
                          </div>
                          <h3 className="font-semibold text-[#112419] text-base mb-1.5">
                            {getStrictText(item.title, language, true)}
                          </h3>
                          <p className="text-sm text-[#4C6255] leading-relaxed">
                            “{getStrictText(item.content, language)}”
                          </p>
                        </div>
                        <div className="pt-3 border-t border-[#E6EDE8] text-xs font-semibold text-[#14532D]">
                          {item.customerName}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {videoTestimonials.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {videoTestimonials.map((vid) => (
                      <button
                        key={vid.id}
                        type="button"
                        onClick={() => setActiveVideoUrl(vid.videoUrl)}
                        className="text-left bg-white border border-[#DCE6DF] rounded-xl p-5 flex items-center gap-4 hover:border-[#14532D]"
                      >
                        <PlayCircle className="w-10 h-10 text-[#14532D] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#112419] text-sm">
                            {getStrictText(vid.title, language, true)}
                          </div>
                          <div className="text-xs text-[#4C6255] mt-1">
                            {vid.customerName} · {vid.location}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* 11. NEWS & FEATURED VIDEOS */}
            <section id="news" className="bg-white border-y border-[#DCE6DF] py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <NewsVideosSection
                  videos={videos}
                  news={news}
                  language={language}
                  embedded
                  onOpenFullNews={() => navigateSection('news')}
                />
              </div>
            </section>

            {/* 12. CALL TO ACTION BANNER */}
            <section className="bg-[#14532D] text-white py-14 px-4 sm:px-6 lg:px-8">
              <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-2 text-center md:text-left">
                  <h2 className="text-2xl sm:text-3xl font-semibold">{t.ctaBannerTitle}</h2>
                  <p className="text-sm sm:text-base text-emerald-100">{t.ctaBannerDesc}</p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateSection('catalog')}
                    className="px-5 py-3 rounded-lg bg-white text-[#14532D] text-sm font-semibold hover:bg-emerald-50"
                  >
                    {t.heroShopCta}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateSection('doctors')}
                    className="px-5 py-3 rounded-lg bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1]"
                  >
                    {t.heroDoctorCta}
                  </button>
                </div>
              </div>
            </section>

            {/* 13. ABOUT US */}
            <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              {renderAboutContent()}
            </section>

            {/* 14. FAQ */}
            {siteContent.faqs.length > 0 && (
              <section className="bg-white border-y border-[#DCE6DF] py-14">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
                  <h2 className="text-2xl font-semibold text-[#112419]">{t.faqTitle}</h2>
                  <div className="divide-y divide-[#E6EDE8] border border-[#DCE6DF] rounded-xl bg-[#FAFBF9]">
                    {siteContent.faqs.map((faq) => {
                      const isOpen = openFaqId === faq.id;
                      return (
                        <div key={faq.id} className="p-5">
                          <button
                            type="button"
                            onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                            className="w-full flex items-center justify-between gap-4 text-left font-semibold text-sm text-[#112419]"
                          >
                            <span>{getStrictText(faq.question, language, true)}</span>
                            <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </button>
                          {isOpen && (
                            <p className="text-sm text-[#4C6255] mt-3 leading-relaxed">
                              {getStrictText(faq.answer, language)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* 15. CONTACT & CONSULTATION */}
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

            {/* 16. NEWSLETTER */}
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
                        setNewsletterErr(localizeError(err?.message, language));
                      }
                    }}
                    className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
                  >
                    <input
                      required
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder={t.newsletterPlaceholder}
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

      {/* FOOTER */}
      <footer className="bg-[#112419] text-emerald-100/80 py-12 px-4 sm:px-6 lg:px-8 no-print">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-white font-display font-bold text-lg">
                <BrandMark size={36} />
                <span>ISHANGI COMPANY LTD</span>
              </div>
              <p className="text-xs text-sky-300 font-semibold">{t.slogan}</p>
              <p className="text-xs leading-relaxed">
                {getStrictText(siteContent.companyProfile, language)}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-white font-semibold mb-2">{t.footerNavHeading}</div>
              <div>
                <button type="button" onClick={() => navigateSection('catalog')} className="hover:text-white">
                  {t.navProducts}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => navigateSection('doctors')} className="hover:text-white">
                  {t.navDoctors}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => navigateSection('wholesale')} className="hover:text-white">
                  {t.navWholesale}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => navigateSection('news')} className="hover:text-white">
                  {t.navNews}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => navigateSection('track')} className="hover:text-white">
                  {t.navTrack}
                </button>
              </div>
              <div>
                <button type="button" onClick={() => setView('admin')} className="hover:text-white text-sky-300">
                  {t.navAdmin}
                </button>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-white font-semibold mb-2">{t.footerHeadOfficeHeading}</div>
              <div className="font-semibold text-white">{siteContent.directorName}</div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{t.locationLabelShort}</span>
              </div>
              <div className="flex items-center gap-2 font-mono-num">
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>{siteContent.phone}</span>
              </div>
              <div>{siteContent.email}</div>
              <a
                href={buildWhatsAppUrl(siteContent.whatsapp, t.whatsappGreeting)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline pt-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{t.footerWhatsappSupport}</span>
              </a>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-white font-semibold mb-2">{t.footerPoliciesHeading}</div>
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
            <p>{getStrictText(siteContent.policies.medicalDisclaimer, language)}</p>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <span>
                © {new Date().getFullYear()} ISHANGI COMPANY LTD. {t.footerRights}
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

      {/* CUSTOMER & PARTNER ACCOUNT MODAL */}
      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        language={language}
        currency={currency}
        currentUser={currentUser}
        onUserChange={setCurrentUser}
        onOpenAdminPortal={() => setView('admin')}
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
              {getStrictText(siteContent.policies[activePolicyKey], language)}
            </p>
          </div>
        </div>
      )}

      {/* ESSENTIAL PREFERENCE BANNER */}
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
