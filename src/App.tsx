/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  HeartPulse,
  Laptop,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Navigation,
  Phone,
  Pill,
  Radio,
  Search,
  ShoppingBag,
  Stethoscope,
  Truck,
  User,
  Video,
  X,
} from 'lucide-react';
import type {
  Currency,
  CustomerType,
  Language,
  Order,
  PublicAdminUser,
  TrainingTrackKey,
} from './types.ts';
import { api, getAuthToken, type BootstrapPayload, type PublicProduct } from './lib/api.ts';
import { DEFAULT_BOOTSTRAP_PAYLOAD } from './lib/defaultBootstrap.ts';
import { getGroupWebsiteHref } from './lib/siteUrls.ts';
import {
  buildWhatsAppUrl,
  formatMoney,
  getStrictText,
  localizeAppointmentStatus,
  localizeError,
  localizeLocationType,
  localizeOrderStatus,
  localizeProvince,
  localizeTrainingTrack,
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
import { PromotionsSection } from './components/PromotionsSection.tsx';
import { TrainingAndCertificatesSection } from './components/TrainingAndCertificatesSection.tsx';
import { AccountModal } from './components/AccountModal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { ServerUnavailableNotice } from './components/ServerUnavailableNotice.tsx';
import { AnimatedStat, RevealSection } from './components/MotionPrimitives.tsx';
import GroupApp, {
  GROUP_SECTION_PATHS,
  parseGroupSectionFromLocation,
  type GroupSectionKey,
} from './GroupApp.tsx';

type ViewMode =
  | 'home'
  | 'services'
  | 'catalog'
  | 'product'
  | 'doctors'
  | 'virtual-care'
  | 'promotions'
  | 'training'
  | 'certificates'
  | 'wholesale'
  | 'locations'
  | 'news'
  | 'about'
  | 'contact'
  | 'track'
  | 'group'
  | 'admin';

const VIEW_TO_PATH: Record<Exclude<ViewMode, 'product' | 'group'>, string> = {
  home: '/',
  about: '/about',
  catalog: '/pharmacy',
  doctors: '/appointments',
  'virtual-care': '/virtual-care',
  services: '/services',
  promotions: '/promotions',
  training: '/products-training',
  certificates: '/certificates',
  wholesale: '/wholesale',
  locations: '/locations',
  news: '/news',
  contact: '/contact',
  track: '/track',
  admin: '/admin',
};

function parseAppRoute(
  pathname: string,
  hash = ''
): { view: ViewMode; groupSection?: GroupSectionKey; productSlug?: string } {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const lower = cleanPath.toLowerCase();

  if (lower === '/group' || lower.startsWith('/group/')) {
    return { view: 'group', groupSection: parseGroupSectionFromLocation(lower, hash) };
  }
  if (hash === '#ishangi-group') {
    return { view: 'group', groupSection: 'home' };
  }
  if (lower === '/admin' || lower.startsWith('/admin/') || hash === '#admin') {
    return { view: 'admin' };
  }
  if (lower.startsWith('/products/')) {
    const slug = decodeURIComponent(cleanPath.slice('/products/'.length));
    if (slug) return { view: 'product', productSlug: slug };
  }
  if (lower === '/about') return { view: 'about' };
  if (lower === '/pharmacy' || lower === '/catalog') return { view: 'catalog' };
  if (lower === '/appointments' || lower === '/doctors') return { view: 'doctors' };
  if (lower === '/virtual-care') return { view: 'virtual-care' };
  if (lower === '/services') return { view: 'services' };
  if (lower === '/promotions') return { view: 'promotions' };
  if (lower === '/products-training' || lower === '/training') return { view: 'training' };
  if (lower === '/certificates') return { view: 'certificates' };
  if (lower === '/wholesale') return { view: 'wholesale' };
  if (lower === '/locations') return { view: 'locations' };
  if (lower === '/news') return { view: 'news' };
  if (lower === '/contact') return { view: 'contact' };
  if (lower === '/track') return { view: 'track' };
  return { view: 'home' };
}

export default function App() {
  const [data, setData] = useState<BootstrapPayload>(DEFAULT_BOOTSTRAP_PAYLOAD);
  const [hasLiveData, setHasLiveData] = useState(false);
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

  const initialRoute =
    typeof window !== 'undefined'
      ? parseAppRoute(window.location.pathname, window.location.hash)
      : { view: 'home' as ViewMode };

  // Navigation & View state
  const [view, setView] = useState<ViewMode>(initialRoute.view);
  const [groupSection, setGroupSection] = useState<GroupSectionKey>(initialRoute.groupSection || 'home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trainingDropdownOpen, setTrainingDropdownOpen] = useState(false);
  const [selectedTrainingTrack, setSelectedTrainingTrack] = useState<TrainingTrackKey | undefined>(undefined);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [homeCategoryId, setHomeCategoryId] = useState('');
  const [homeShowcaseTab, setHomeShowcaseTab] = useState<'popular' | 'formulas'>('popular');
  const [activeProductSlug, setActiveProductSlug] = useState<string | null>(initialRoute.productSlug ?? null);
  const [inquiryProductId, setInquiryProductId] = useState<string | null>(null);

  // Account & Auth state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountModalMode, setAccountModalMode] = useState<'login' | 'register'>('login');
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedBranchImages, setFailedBranchImages] = useState<Record<string, boolean>>({});

  const t = TRANSLATIONS[language];

  const loadBootstrap = async () => {
    setLoading(true);
    try {
      const payload = await api.getBootstrap('company');
      setData(payload);
      setHasLiveData(true);
      if (!selectedBranchId && payload.branches[0]) {
        setSelectedBranchId(payload.branches[0].id);
      }
      setLoadError('');
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to connect to server');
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
    const onPopState = () => {
      const next = parseAppRoute(window.location.pathname, window.location.hash);
      setView(next.view);
      if (next.groupSection) setGroupSection(next.groupSection);
      if (next.productSlug !== undefined) setActiveProductSlug(next.productSlug);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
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

  useEffect(() => {
    setHeroImgFailed(false);
  }, [data?.siteContent.heroImage]);

  const openAccountModal = (mode: 'login' | 'register') => {
    setAccountModalMode(mode);
    setAccountModalOpen(true);
    setMobileMenuOpen(false);
  };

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
    if (typeof window !== 'undefined') {
      const targetPath = `/products/${encodeURIComponent(product.slug)}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPath = (path: string) => {
    const parsed = parseAppRoute(path);
    setView(parsed.view);
    if (parsed.groupSection) setGroupSection(parsed.groupSection);
    if (parsed.productSlug !== undefined) setActiveProductSlug(parsed.productSlug);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateSection = (targetView: ViewMode, anchorId?: string) => {
    setView(targetView);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      const targetPath =
        targetView === 'group'
          ? GROUP_SECTION_PATHS[groupSection]
          : targetView === 'product'
            ? activeProductSlug
              ? `/products/${encodeURIComponent(activeProductSlug)}`
              : '/pharmacy'
            : VIEW_TO_PATH[targetView];
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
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
    return [...data.products].sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.sku.localeCompare(b.sku);
    });
  }, [data]);

  const homeShowcaseProducts = useMemo(() => {
    let list = featuredProducts;
    if (homeShowcaseTab === 'formulas') {
      list = list.filter(
        (p) =>
          !p.isDemoEntry ||
          p.images.some((img) => img.startsWith('/assets/pdf-products/') || img.startsWith('/uploads/'))
      );
    }
    if (!homeCategoryId) return list;
    return list.filter((p) => p.categoryId === homeCategoryId);
  }, [featuredProducts, homeCategoryId, homeShowcaseTab]);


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

  if (view === 'group') {
    return (
      <GroupApp
        activeSection={groupSection}
        onNavigateSection={(sec) => {
          setGroupSection(sec);
          const nextPath = GROUP_SECTION_PATHS[sec];
          if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
            window.history.pushState(null, '', nextPath);
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateCompany={(path = '/') => navigateToPath(path)}
        language={language}
        onLanguageChange={setLanguage}
      />
    );
  }

  if (view === 'admin') {
    return (
      <AdminDashboard
        onExitAdmin={() => navigateToPath('/')}
        onNavigateGroup={() => navigateToPath('/group')}
        onStoreUpdated={loadBootstrap}
        language={language}
        onLanguageChange={setLanguage}
      />
    );
  }

  const serverUnavailable = Boolean(loadError) && !hasLiveData;
  const { siteContent, categories, products, discountRules, testimonials, doctors, videos, news } = data;
  // Strictly show genuine, non-demo customer stories when published
  const writtenTestimonials = testimonials.filter((item) => item.type !== 'video' && !item.isDemoEntry);
  const documentedFormulasCount = products.filter(
    (p) => !p.isDemoEntry || p.images.some((img) => img.startsWith('/assets/pdf-products/'))
  ).length;

  const servicesList = [
    {
      icon: Stethoscope,
      title: t.srv1Title,
      desc: t.srv1Desc,
      targetView: 'doctors' as ViewMode,
    },
    {
      icon: Calendar,
      title: t.srv2Title,
      desc: t.srv2Desc,
      targetView: 'doctors' as ViewMode,
    },
    {
      icon: HeartPulse,
      title: t.srv3Title,
      desc: t.srv3Desc,
      targetView: 'virtual-care' as ViewMode,
    },
    {
      icon: Pill,
      title: t.srv4Title,
      desc: t.srv4Desc,
      targetView: 'catalog' as ViewMode,
    },
    {
      icon: Truck,
      title: t.srv5Title,
      desc: t.srv5Desc,
      targetView: 'locations' as ViewMode,
    },
    {
      icon: Building2,
      title: t.srv6Title,
      desc: t.srv6Desc,
      targetView: 'wholesale' as ViewMode,
    },
  ];

  const renderServicesGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
      {servicesList.map((srv, idx) => {
        const Icon = srv.icon;
        const num = String(idx + 1).padStart(2, '0');
        return (
          <button
            key={idx}
            type="button"
            onClick={() => navigateSection(srv.targetView)}
            className="text-left p-5 sm:p-6 flex flex-col justify-between gap-4 bg-white hover:bg-[#f1f5f9] transition-colors duration-200 group cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-[#f1f5f9] border border-slate-200 text-[#002F56] flex items-center justify-center transition-colors group-hover:bg-[#002F56] group-hover:text-white group-hover:border-[#002F56]">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono-num font-semibold text-[#a16207]">{num}</span>
              </div>
              <h3 className="font-semibold text-[#002F56] text-base leading-snug group-hover:text-[#00447B] transition-colors">
                {srv.title}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">{srv.desc}</p>
            </div>
            <div className="pt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#00447B] group-hover:text-[#002F56]">
              <span>{srv.targetView === 'catalog' ? t.heroShopCta : t.bookAppointment}</span>
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </button>
        );
      })}
    </div>
  );

  const renderVirtualCareModule = (standalone = false) => (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-3">
        <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
          <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
          <Laptop className="w-4 h-4" />
          <span>{t.virtualKicker}</span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-semibold text-[#002F56] leading-tight"
          style={{ textWrap: 'balance' }}
        >
          {t.virtualTitle}
        </h2>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed line-clamp-2">{t.virtualSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { n: '01', title: t.virtualStep1Title, desc: t.virtualStep1Desc },
          { n: '02', title: t.virtualStep2Title, desc: t.virtualStep2Desc },
          { n: '03', title: t.virtualStep3Title, desc: t.virtualStep3Desc },
        ].map((step) => (
          <div
            key={step.n}
            className="bg-white border border-slate-200 rounded-2xl p-5 flex items-start gap-4 shadow-xs"
          >
            <span className="w-9 h-9 rounded-full bg-[#002F56] text-[#fcd34d] font-mono-num text-xs font-bold flex items-center justify-center shrink-0">
              {step.n}
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#002F56]">{step.title}</h3>
              <p className="text-xs sm:text-sm text-[#475569] mt-1 leading-relaxed line-clamp-2">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigateSection('doctors')}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#002F56] text-white text-sm font-semibold hover:bg-[#00447B] transition-colors shadow-xs cursor-pointer"
        >
          <Video className="w-4 h-4" />
          <span>{standalone ? t.bookAppointment : t.virtualCta}</span>
        </button>
        <a
          href={buildWhatsAppUrl(siteContent.whatsapp, t.consultationGreeting)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-slate-300 bg-white text-[#002F56] text-sm font-semibold hover:bg-[#f1f5f9] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-[#002F56]" />
          <span>{t.whatsappUs}</span>
        </a>
      </div>
    </div>
  );

  const renderLocationsContent = () => (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
          <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
          <span>{t.navLocations}</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
          {t.locationsTitle}
        </h2>
        <p className="text-sm sm:text-base text-[#475569] mt-1 max-w-2xl line-clamp-2">{t.locationsSubtitle}</p>
      </div>

      {serverUnavailable && data.branches.length === 0 ? (
        <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
      ) : (
        <>
      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={branchSearch}
            onChange={(e) => setBranchSearch(e.target.value)}
            placeholder={t.searchBranchesPlaceholder}
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-[#f8fafc] text-sm text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
          />
        </div>
        <select
          value={branchProvince}
          onChange={(e) => {
            setBranchProvince(e.target.value);
            setBranchDistrict('');
          }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-[#f8fafc] text-[#0f172a] focus:outline-none focus:border-[#002F56]"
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
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-[#f8fafc] text-[#0f172a] focus:outline-none focus:border-[#002F56]"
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
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-[#f8fafc] text-[#0f172a] focus:outline-none focus:border-[#002F56]"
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
                className={`cursor-pointer rounded-2xl border p-5 transition-all bg-white ${
                  isSelected
                    ? 'border-[#002F56] ring-2 ring-[#002F56]/15 shadow-md'
                    : 'border-slate-200 hover:border-[#002F56]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {br.image && !failedBranchImages[br.id] && (
                      <img
                        src={br.image}
                        alt={br.name}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedBranchImages((prev) => ({ ...prev, [br.id]: true }))}
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-[#f8fafc]"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold mb-1">
                        <span className="text-[#a16207]">
                          {localizeLocationType(br.locationType || 'branch', language)}
                        </span>
                        {br.isHeadquarters && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-white bg-[#002F56] px-2.5 py-0.5 rounded-full">{t.hqBadge}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-semibold text-[#002F56]">{br.name}</h3>
                      <p className="text-xs text-[#64748b] mt-0.5">
                        {localizeProvince(br.province || 'Southern Province', language)} · {br.district}
                        {br.sector ? ` · ${br.sector}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#475569] mt-2 line-clamp-2">{br.addressDescription}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-200 text-xs">
                  <span className="font-mono-num text-[#002F56] font-semibold">{br.phone}</span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${br.latitude},${br.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[#00447B] font-semibold hover:text-[#002F56] hover:underline"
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
        </>
      )}
    </div>
  );

  const renderAboutContent = () => (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
            <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
            <span>{getStrictText(siteContent.slogan, language, true)}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
            {t.aboutTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed line-clamp-3">
            {getStrictText(siteContent.aboutHistory, language)}
          </p>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center gap-4 shadow-xs">
            <BrandMark size={48} />
            <div>
              <div className="text-xs text-[#a16207] font-semibold uppercase tracking-wider">{t.aboutDirectorLabel}</div>
              <div className="text-base font-semibold text-[#002F56]">{siteContent.directorName}</div>
              <div className="text-xs text-[#475569] font-medium">
                {getStrictText(siteContent.directorRole, language, true)}
              </div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg"
              alt={`ISHANGI COMPANY L.T.D RWANDA — ${t.brandName}`}
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-contain rounded-xl bg-[#f8fafc] p-4"
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden shadow-xs">
        <div className="p-5 space-y-1.5 bg-white">
          <h3 className="font-semibold text-[#002F56] text-base">{t.missionLabel}</h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed line-clamp-3">
            {getStrictText(siteContent.aboutMission, language)}
          </p>
        </div>
        <div className="p-5 space-y-1.5 bg-[#f1f5f9]">
          <h3 className="font-semibold text-[#002F56] text-base">{t.visionLabel}</h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed line-clamp-3">
            {getStrictText(siteContent.aboutVision, language)}
          </p>
        </div>
        <div className="p-5 space-y-1.5 bg-white">
          <h3 className="font-semibold text-[#002F56] text-base">{t.valuesLabel}</h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed line-clamp-3">
            {getStrictText(siteContent.aboutValues, language)}
          </p>
        </div>
        <div className="p-5 space-y-1.5 bg-[#f1f5f9]">
          <h3 className="font-semibold text-[#002F56] text-base">{t.qualityLabel}</h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed line-clamp-3">
            {getStrictText(siteContent.qualityCommitment, language)}
          </p>
        </div>
      </div>
    </div>
  );

  const groupWebsiteHref = getGroupWebsiteHref(siteContent);
  const rawHeroHeadline = getStrictText(siteContent.heroHeadline, language, true);
  const heroWords = rawHeroHeadline.trim().split(/\s+/);
  const heroSplitIdx = heroWords.length >= 4 ? Math.ceil(heroWords.length / 2) : heroWords.length;
  const heroLead = heroWords.slice(0, heroSplitIdx).join(' ');
  const heroAccent = heroWords.slice(heroSplitIdx).join(' ');

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#0f172a]">
      {/* TOP UTILITY STRIP (2-tier institutional header) */}
      <div className="bg-[#001631] text-white/90 border-b border-white/10 text-xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0 truncate">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 font-mono-num hover:text-[#fcd34d] transition-colors shrink-0"
            >
              <Phone className="w-3.5 h-3.5 text-[#eda100]" />
              <span>{siteContent.phone}</span>
            </a>
            <span className="hidden md:inline-flex items-center gap-1.5 text-slate-300 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#eda100] shrink-0" />
              <span className="truncate">{t.locationLabelShort}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateSection('track')}
              className="hidden sm:inline text-slate-300 hover:text-[#fcd34d] font-medium whitespace-nowrap cursor-pointer"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('certificates')}
              className="hidden md:inline text-slate-300 hover:text-[#fcd34d] font-medium whitespace-nowrap cursor-pointer"
            >
              {t.navCertificates}
            </button>
            <button
              type="button"
              onClick={() => navigateSection('wholesale')}
              className="hidden lg:inline text-slate-300 hover:text-[#fcd34d] font-medium whitespace-nowrap cursor-pointer"
            >
              {t.navWholesale}
            </button>
            <span aria-hidden="true" className="hidden sm:inline h-3.5 w-px bg-white/15" />

            <div className="inline-flex items-center rounded-md bg-[#002244] border border-white/15 p-0.5 text-[11px] font-semibold">
              {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-0.5 rounded uppercase transition-colors cursor-pointer ${
                    language === lang ? 'bg-[#eda100] text-[#001631]' : 'text-slate-300 hover:text-white'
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
              className="bg-[#002244] border border-white/15 rounded-md px-2 py-0.5 text-white text-[11px] font-mono-num font-semibold focus:outline-none focus:border-[#eda100] cursor-pointer"
            >
              <option value="RWF" className="bg-[#001631] text-white">RWF</option>
              <option value="USD" className="bg-[#001631] text-white">USD</option>
              <option value="EUR" className="bg-[#001631] text-white">EUR</option>
            </select>

            <button
              type="button"
              onClick={() => openAccountModal('login')}
              className="inline-flex items-center gap-1 text-white hover:text-[#fcd34d] font-semibold whitespace-nowrap cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#eda100]" />
              <span>{currentUser ? currentUser.name.split(' ')[0] : t.navLogin}</span>
            </button>
          </div>
        </div>
      </div>

      {/* FLOATING FROSTED-GLASS INSTITUTIONAL HEADER */}
      <header className="sticky top-3 z-40 px-4 sm:px-6 no-print pointer-events-none">
        <div className="max-w-7xl mx-auto pointer-events-auto">
          <nav
            aria-label="Main"
            className="relative flex h-16 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/95 pl-3 pr-2.5 backdrop-blur-xl backdrop-saturate-150 shadow-[0_12px_36px_-16px_rgba(0,47,86,0.18)]"
          >
            {/* Official Logo & Wordmark */}
            <button
              type="button"
              onClick={() => navigateSection('home')}
              className="flex shrink-0 items-center gap-3 rounded-xl pr-2 text-left cursor-pointer focus-visible:outline-none"
            >
              <BrandMark size={40} />
              <span className="flex flex-col leading-none">
                <span className="font-display text-[1.0625rem] font-semibold tracking-tight text-[#002F56]">
                  ISHANGI
                </span>
                <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[#a16207]">
                  Company Ltd Rwanda
                </span>
              </span>
            </button>

            {/* Primary Links */}
            <ul className="hidden xl:flex min-w-0 items-center gap-1">
              {[
                { id: 'home' as ViewMode, label: t.navHome },
                { id: 'about' as ViewMode, label: t.navAbout },
                { id: 'catalog' as ViewMode, label: t.navPharmacy },
                { id: 'doctors' as ViewMode, label: t.navDoctors },
              ].map((item) => {
                const isActive = view === item.id || (item.id === 'catalog' && view === 'product');
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.id === 'catalog') setSelectedCategoryId('');
                        navigateSection(item.id);
                      }}
                      className={`h-10 rounded-xl px-3 text-[0.875rem] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#002F56] text-white font-semibold'
                          : 'text-[#002F56]/80 hover:text-[#002F56] hover:bg-[#f1f5f9]'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}

              {/* Products & Training Dropdown */}
              <li
                className="relative"
                onMouseEnter={() => setTrainingDropdownOpen(true)}
                onMouseLeave={() => setTrainingDropdownOpen(false)}
              >
                <button
                  type="button"
                  aria-expanded={trainingDropdownOpen}
                  onClick={() => {
                    setSelectedTrainingTrack(undefined);
                    setTrainingDropdownOpen(false);
                    navigateSection('training');
                  }}
                  className={`inline-flex h-10 items-center gap-1 rounded-xl px-3 text-[0.875rem] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    view === 'training' || view === 'certificates' || view === 'promotions'
                      ? 'bg-[#002F56] text-white font-semibold'
                      : 'text-[#002F56]/80 hover:text-[#002F56] hover:bg-[#f1f5f9]'
                  }`}
                >
                  <span>{t.navTraining}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                </button>
                {trainingDropdownOpen && (
                  <div className="absolute left-0 top-full pt-2 w-60 z-50">
                    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl p-1.5 space-y-0.5 text-xs font-medium text-[#0f172a]">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTrainingTrack(undefined);
                          setTrainingDropdownOpen(false);
                          navigateSection('training');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f1f5f9] font-semibold text-[#002F56]"
                      >
                        {t.navTraining}
                      </button>
                      {(['soap_making', 'mushroom_cultivation', 'juice_making'] as TrainingTrackKey[]).map(
                        (track) => (
                          <button
                            key={track}
                            type="button"
                            onClick={() => {
                              setSelectedTrainingTrack(track);
                              setTrainingDropdownOpen(false);
                              navigateSection('training');
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f1f5f9] text-[#475569] hover:text-[#002F56]"
                          >
                            {localizeTrainingTrack(track, language)}
                          </button>
                        )
                      )}
                      <div className="border-t border-slate-200 my-1" />
                      <button
                        type="button"
                        onClick={() => {
                          setTrainingDropdownOpen(false);
                          navigateSection('certificates');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f1f5f9] text-[#a16207] font-semibold"
                      >
                        {t.navCertificates}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTrainingDropdownOpen(false);
                          navigateSection('promotions');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f1f5f9] text-[#475569] hover:text-[#002F56]"
                      >
                        {t.navPromotions}
                      </button>
                    </div>
                  </div>
                )}
              </li>

              <li>
                <button
                  type="button"
                  onClick={() => navigateSection('locations')}
                  className={`h-10 rounded-xl px-3 text-[0.875rem] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    view === 'locations'
                      ? 'bg-[#002F56] text-white font-semibold'
                      : 'text-[#002F56]/80 hover:text-[#002F56] hover:bg-[#f1f5f9]'
                  }`}
                >
                  {t.navLocations}
                </button>
              </li>

              <li>
                <a
                  href={groupWebsiteHref}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      navigateToPath('/group');
                    }
                  }}
                  className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-[0.875rem] font-semibold text-[#00447B] hover:bg-[#f1f5f9] whitespace-nowrap transition-colors"
                >
                  <span>{t.navGroup}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#eda100]" />
                </a>
              </li>
            </ul>

            {/* Right Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setOrderDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-slate-200 bg-[#f8fafc] text-xs font-semibold text-[#002F56] hover:border-[#002F56] transition-colors whitespace-nowrap cursor-pointer"
                aria-label={t.orderBag}
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#002F56]" />
                <span className="hidden sm:inline">{t.orderBag}</span>
                {cartCount > 0 && (
                  <span className="font-mono-num text-[#a16207] font-bold">({cartCount})</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateSection('doctors')}
                className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#eda100] text-[#001631] text-xs font-semibold hover:bg-[#fcd34d] transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              >
                <span>{t.heroDoctorCta}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="xl:hidden p-2 rounded-xl border border-slate-200 text-[#002F56] hover:bg-[#f1f5f9]"
                aria-label={t.menuToggleAria}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </nav>

          {/* Mobile / Tablet Navigation Drawer */}
          {mobileMenuOpen && (
            <div className="xl:hidden mt-2 rounded-2xl border border-slate-200 bg-white text-[#0f172a] p-4 space-y-4 text-sm shadow-xl">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: 'home' as ViewMode, label: t.navHome },
                  { id: 'about' as ViewMode, label: t.navAbout },
                  { id: 'catalog' as ViewMode, label: t.navPharmacy },
                  { id: 'doctors' as ViewMode, label: t.navDoctors },
                  { id: 'training' as ViewMode, label: t.navTraining },
                  { id: 'certificates' as ViewMode, label: t.navCertificates },
                  { id: 'promotions' as ViewMode, label: t.navPromotions },
                  { id: 'services' as ViewMode, label: t.navServices },
                  { id: 'wholesale' as ViewMode, label: t.navWholesale },
                  { id: 'locations' as ViewMode, label: t.navLocations },
                  { id: 'news' as ViewMode, label: t.navNews },
                  { id: 'track' as ViewMode, label: t.navTrack },
                  { id: 'contact' as ViewMode, label: t.navContact },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateSection(item.id)}
                    className={`text-left py-2 px-3 rounded-xl font-medium ${
                      view === item.id || (item.id === 'catalog' && view === 'product')
                        ? 'bg-[#002F56] text-white font-semibold'
                        : 'hover:bg-[#f1f5f9] text-[#475569] hover:text-[#002F56]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <a
                  href={groupWebsiteHref}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      navigateToPath('/group');
                    }
                  }}
                  className="text-left py-2 px-3 rounded-xl border border-[#002F56]/30 text-[#002F56] font-semibold inline-flex items-center justify-between"
                >
                  <span>{t.navGroup}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => openAccountModal('login')}
                  className="text-xs font-semibold text-[#00447B] hover:underline"
                >
                  {currentUser ? currentUser.name.split(' ')[0] : t.navLogin}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateSection('admin');
                  }}
                  className="text-xs font-semibold text-[#a16207] hover:underline"
                >
                  {t.navAdmin}
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {announcementVisible &&
        siteContent.announcementEnabled &&
        siteContent.announcementTarget !== 'group' &&
        getStrictText(siteContent.announcement, language).trim() && (
        <div className="bg-[#002244] text-white border-b border-white/10 text-xs py-2 px-4 mt-2 no-print">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <p className="truncate flex-1 text-[#fcd34d] font-medium">
              {getStrictText(siteContent.announcement, language)}
            </p>
            <button
              type="button"
              onClick={() => setAnnouncementVisible(false)}
              aria-label={t.dismissLabel}
              className="text-slate-300 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT VIEWS */}
      <main className="flex-1 bg-[#f8fafc] -mt-16 pt-16">
        {view === 'services' && (
          <div className="bg-[#f8fafc]">
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
              <div className="max-w-3xl space-y-2.5">
                <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                  <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                  <span>{t.navServices}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
                  {t.servicesTitle}
                </h1>
                <p className="text-base text-[#475569] leading-relaxed line-clamp-2">{t.servicesPageIntro}</p>
              </div>
              {renderServicesGrid()}
              <div className="rounded-2xl bg-[#002F56] text-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-1">
                  <h2 className="text-2xl font-semibold text-white">{t.ctaBannerTitle}</h2>
                  <p className="text-sm text-slate-200">{t.ctaBannerDesc}</p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateSection('doctors')}
                    className="px-6 py-3 rounded-full bg-[#eda100] text-[#001631] text-sm font-semibold hover:bg-[#fcd34d] transition-colors"
                  >
                    {t.bookAppointment}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateSection('virtual-care')}
                    className="px-6 py-3 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
                  >
                    {t.navVirtualCare}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {view === 'virtual-care' && (
          <div className="bg-[#f8fafc]">
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
              {renderVirtualCareModule(true)}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs">
                {serverUnavailable && doctors.length === 0 ? (
                  <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
                ) : (
                  <DoctorsSection doctors={doctors} language={language} currency={currency} />
                )}
              </div>
            </section>
          </div>
        )}

        {view === 'catalog' && (
          serverUnavailable && products.length === 0 ? (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
              <div className="space-y-1.5">
                <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                  <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                  <span>{t.navPharmacy}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-semibold text-[#002F56]">{t.featuredTitle}</h1>
                <p className="text-sm sm:text-base text-[#475569]">{t.featuredSubtitle}</p>
              </div>
              <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
            </section>
          ) : (
            <CatalogSection
              products={products}
              categories={categories}
              whatsappNumber={siteContent.whatsapp}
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
          )
        )}

        {view === 'product' && (
          activeProduct ? (
            <ProductDetailView
              product={activeProduct}
              allProducts={products}
              categories={categories}
              branches={data.branches}
              doctors={doctors}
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
              onOrderCreated={() => {
                loadBootstrap();
              }}
              onInquireProduct={(prod) => {
                setInquiryProductId(prod.id);
                navigateSection('contact');
              }}
            />
          ) : (
            <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
              <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
            </section>
          )
        )}

        {view === 'promotions' && (
          <div className="bg-[#f8fafc]">
            {serverUnavailable && data.promotions.length === 0 ? (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
                <h1 className="text-3xl sm:text-4xl font-semibold text-[#002F56]">{t.promotionsTitle}</h1>
                <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
              </section>
            ) : (
              <PromotionsSection
                promotions={data.promotions}
                products={products}
                language={language}
                onSelectProduct={openProductDetail}
                onBookDoctor={() => navigateSection('doctors')}
              />
            )}
          </div>
        )}

        {view === 'training' && (
          <>
            {serverUnavailable && data.trainingPrograms.length === 0 && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
                <ServerUnavailableNotice compact language={language} onRetry={loadBootstrap} retrying={loading} />
              </div>
            )}
            <TrainingAndCertificatesSection
              mode="training"
              trainingPrograms={data.trainingPrograms}
              trainingSchedules={data.trainingSchedules}
              feeRwf={siteContent.trainingRegistrationFeeRwf || 30000}
              language={language}
              initialTrack={selectedTrainingTrack}
              onNavigateTab={(tab) => navigateSection(tab)}
            />
          </>
        )}

        {view === 'certificates' && (
          <>
            {serverUnavailable && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
                <ServerUnavailableNotice compact language={language} onRetry={loadBootstrap} retrying={loading} />
              </div>
            )}
            <TrainingAndCertificatesSection
              mode="certificates"
              trainingPrograms={data.trainingPrograms}
              trainingSchedules={data.trainingSchedules}
              feeRwf={siteContent.trainingRegistrationFeeRwf || 30000}
              language={language}
              initialTrack={selectedTrainingTrack}
              onNavigateTab={(tab) => navigateSection(tab)}
            />
          </>
        )}

        {view === 'doctors' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <div className="rounded-2xl bg-[#002F56] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="eyebrow text-[#fcd34d]">
                  {t.navFindDoctor}
                </div>
                <h1 className="text-3xl font-semibold text-white mt-1.5">{t.bookPageTitle}</h1>
                <p className="text-sm text-slate-200 mt-1 line-clamp-2">{t.bookPageSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => navigateSection('virtual-care')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#eda100] text-[#001631] text-xs font-semibold hover:bg-[#fcd34d] self-start md:self-auto"
              >
                <Video className="w-4 h-4" />
                <span>{t.navVirtualCare}</span>
              </button>
            </div>
            {serverUnavailable && doctors.length === 0 ? (
              <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
            ) : (
              <DoctorsSection doctors={doctors} language={language} currency={currency} />
            )}
          </section>
        )}

        {view === 'wholesale' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
            {serverUnavailable && products.length === 0 && (
              <ServerUnavailableNotice compact language={language} onRetry={loadBootstrap} retrying={loading} />
            )}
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            {renderLocationsContent()}
          </section>
        )}

        {view === 'news' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
            {serverUnavailable && news.length === 0 && videos.length === 0 ? (
              <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
            ) : (
              <NewsVideosSection videos={videos} news={news} language={language} />
            )}
            {siteContent.faqs.length > 0 && (
              <div className="space-y-4 pt-6 border-t border-slate-200">
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#002F56]">{t.faqTitle}</h2>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white shadow-xs">
                  {siteContent.faqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id} className="p-4 sm:p-5">
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="w-full flex items-center justify-between gap-4 text-left font-semibold text-sm text-[#002F56]"
                        >
                          <span>{getStrictText(faq.question, language, true)}</span>
                          <ChevronDown className={`w-4 h-4 shrink-0 text-[#00447B] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isOpen && (
                          <p className="text-sm text-[#475569] mt-2.5 leading-relaxed">
                            {getStrictText(faq.answer, language)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {view === 'about' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            {renderAboutContent()}
          </section>
        )}

        {view === 'contact' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
            <div className="space-y-1.5">
              <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                <span>{t.navContact}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#002F56]">{t.contactTitle}</h1>
              <p className="text-base text-[#475569] max-w-2xl line-clamp-2">{t.contactSubtitle}</p>
            </div>
            <InquiryContactSection
              siteContent={siteContent}
              products={products}
              language={language}
              preselectedProductId={inquiryProductId}
            />
          </section>
        )}

        {view === 'track' && (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div className="space-y-1.5">
              <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                <span>{t.navTrack}</span>
              </div>
              <h1 className="text-3xl font-semibold text-[#002F56]">{t.trackOrderTitle}</h1>
              <p className="text-sm text-[#475569]">{t.trackOrderHint}</p>
            </div>
            <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                required
                type="text"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder={t.trackOrderPlaceholder}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-mono-num text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
              />
              <button
                type="submit"
                disabled={trackBusy}
                className="px-6 py-3 rounded-full bg-[#002F56] text-white text-sm font-semibold hover:bg-[#00447B] transition-colors"
              >
                {trackBusy ? '...' : t.trackBtn}
              </button>
            </form>

            {trackError && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
                {localizeError(trackError, language)}
              </div>
            )}

            {trackResult && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-xs text-[#64748b]">{t.orderRefLabel}</div>
                    <div className="text-xl font-bold font-mono-num text-[#002F56]">
                      {trackResult.referenceNumber}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#64748b]">{t.statusLabel}</div>
                    <div className="text-base font-semibold text-[#a16207]">
                      {trackResult.kind === 'appointment'
                        ? localizeAppointmentStatus(trackResult.status, language)
                        : localizeOrderStatus(trackResult.status, language)}
                    </div>
                  </div>
                </div>
                {trackResult.kind === 'appointment' ? (
                  <div className="text-sm text-[#475569] space-y-1">
                    <div>
                      {t.doctorLabel}: <strong className="text-[#002F56]">{trackResult.doctorName}</strong>
                    </div>
                    <div>
                      {t.serviceLabel}: {trackResult.serviceName}
                    </div>
                    <div>
                      {t.dateTimeLabel}: <span className="font-mono-num">{trackResult.preferredDate} · {trackResult.preferredTime}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[#475569] space-y-1">
                    <div>
                      {t.branchLabel}: <strong className="text-[#002F56]">{trackResult.branchName}</strong>
                    </div>
                    <div>
                      {t.district}: {trackResult.district}
                    </div>
                    <div>
                      {t.totalLabel}:{' '}
                      <span className="font-mono-num font-semibold text-[#002F56]">
                        {trackResult.totalAmountRwf > 0
                          ? formatMoney(trackResult.totalAmountRwf, currency)
                          : t.quoteOrderNote}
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
            {/* SECTION 1: TOPOGRAPHIC AUCA NAVY HERO (#002F56 swatch) */}
            <section className="relative isolate flex flex-col overflow-hidden bg-gradient-to-br from-[#001631] via-[#002F56] to-[#002244] text-white pt-10 pb-14 lg:pb-16 border-b border-white/15">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10"
                style={{
                  background:
                    'radial-gradient(ellipse 80% 60% at 75% 20%, rgba(237, 161, 0, 0.14) 0%, transparent 65%), radial-gradient(ellipse 60% 50% at 15% 85%, rgba(96, 165, 250, 0.14) 0%, transparent 60%)',
                }}
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 1440 420"
                fill="none"
                className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-48 sm:h-64 -z-10 opacity-15 text-white"
                preserveAspectRatio="none"
              >
                <path d="M-40 310 Q 320 220 680 285 T 1480 245" stroke="currentColor" strokeWidth="1.2" />
                <path d="M-40 345 Q 340 255 720 320 T 1480 280" stroke="currentColor" strokeWidth="1" />
                <path d="M-40 380 Q 380 290 760 355 T 1480 315" stroke="currentColor" strokeWidth="0.9" />
              </svg>

              <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-4 sm:pt-8 animate-fade-up">
                <div className="grid grid-cols-1 lg:grid-cols-12 items-end gap-8 lg:gap-10">
                  <div className={siteContent.heroImage && !heroImgFailed ? 'lg:col-span-7 space-y-5' : 'lg:col-span-10 space-y-5'}>
                    <p className="eyebrow inline-flex items-center gap-3 text-[#fcd34d]">
                      <span aria-hidden="true" className="h-px w-10 bg-[#eda100]" />
                      <span>{getStrictText(siteContent.slogan, language, true)} · {t.heroHqNote}</span>
                    </p>

                    <h1 className="font-display font-semibold text-[2.25rem] sm:text-5xl lg:text-[3.85rem] leading-[1.04] tracking-[-0.03em] text-white">
                      <span className="block">{heroLead}</span>
                      {heroAccent && (
                        <em className="block font-normal italic text-[#fcd34d] mt-1">{heroAccent}</em>
                      )}
                    </h1>

                    <p className="max-w-xl text-base leading-relaxed text-slate-200 line-clamp-2">
                      {getStrictText(siteContent.heroSubheadline, language)}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateSection('catalog')}
                        className="group/btn inline-flex items-center justify-center gap-2 rounded-full bg-[#eda100] text-[#001631] hover:bg-[#fcd34d] h-12 px-6 text-sm sm:text-base font-semibold transition-colors shadow-[0_8px_24px_-8px_rgba(237,161,0,0.45)] whitespace-nowrap cursor-pointer"
                      >
                        <span>{t.navPharmacy}</span>
                        <ArrowUpRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateSection('doctors')}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-white/35 text-white hover:bg-white/10 h-12 px-5 text-sm sm:text-base font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>{t.heroDoctorCta}</span>
                      </button>

                      <a
                        href={buildWhatsAppUrl(siteContent.whatsapp, t.consultationGreeting)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white/90 hover:text-[#fcd34d] transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4 text-[#eda100]" />
                        <span>{t.consultPharmacist}</span>
                      </a>
                    </div>
                  </div>

                  {/* Quick-Access & Official Company Logo Card */}
                  {siteContent.heroImage && !heroImgFailed && (
                    <div className="lg:col-span-5">
                      <div className="rounded-2xl border border-white/20 bg-white text-[#0f172a] overflow-hidden shadow-2xl">
                        <div className="p-3">
                          <div className="w-full aspect-[4/3] rounded-xl bg-[#f8fafc] border border-slate-100 p-4 sm:p-5 flex items-center justify-center">
                            <img
                              src={siteContent.heroImage}
                              alt={`${t.brandName} official logo`}
                              referrerPolicy="no-referrer"
                              onError={() => setHeroImgFailed(true)}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        </div>

                        <div className="border-t border-slate-200 divide-y divide-slate-200 text-sm">
                          <button
                            type="button"
                            onClick={() => navigateSection('training')}
                            className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#f1f5f9] transition-colors cursor-pointer"
                          >
                            <div>
                              <div className="text-[11px] uppercase tracking-wider text-[#a16207] font-semibold">
                                {t.navTraining}
                              </div>
                              <div className="font-medium text-[#002F56]">
                                {formatMoney(siteContent.trainingRegistrationFeeRwf || 30000, currency)} · {t.registerTrainingBtn}
                              </div>
                            </div>
                            <span className="grid size-8 place-items-center rounded-full border border-[#002F56]/25 text-[#002F56] shrink-0">
                              <ArrowUpRight className="w-4 h-4" />
                            </span>
                          </button>

                          <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#f1f5f9]">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#002F56] truncate">
                                {siteContent.directorName}
                              </div>
                              <div className="text-xs text-[#475569]">
                                {getStrictText(siteContent.directorRole, language, true)} ·{' '}
                                <a
                                  href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
                                  className="font-mono-num font-semibold text-[#00447B] hover:underline"
                                >
                                  {siteContent.phone}
                                </a>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setOrderDrawerOpen(true)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>{t.heroOrderCta}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* SECTION 2: STORY, METRICS & CORE SERVICES */}
            <section id="services" className="bg-[#f8fafc] py-10 sm:py-14 border-b border-slate-200">
              <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                      <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                      <span>{t.aboutPlatformKicker}</span>
                    </div>
                    <h2
                      className="text-3xl sm:text-4xl font-semibold text-[#002F56]"
                      style={{ textWrap: 'balance' }}
                    >
                      {t.servicesTitle}
                    </h2>
                    <p className="text-sm sm:text-base text-[#475569] leading-relaxed line-clamp-2">{t.aboutPlatformDesc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateSection('about')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#00447B] hover:text-[#002F56] whitespace-nowrap self-start md:self-auto cursor-pointer"
                  >
                    <span>{t.aboutLearnMore}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Hairline Metrics Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
                  {[
                    { target: products.length, suffix: '', label: t.stat1Label },
                    { target: categories.length, suffix: '', label: t.statCategoriesLabel },
                    { target: documentedFormulasCount, suffix: '', label: t.statPdfFormulasLabel },
                    { target: data.branches.length, suffix: '', label: t.statBranchesLabel },
                  ].map((stat, idx) => (
                    <div key={idx} className="bg-white p-5 text-center space-y-1">
                      <div className="font-display text-3xl sm:text-4xl font-semibold text-[#002F56] tabular-nums">
                        {serverUnavailable ? '—' : <AnimatedStat target={stat.target} suffix={stat.suffix} />}
                      </div>
                      <p className="text-xs font-medium text-[#475569]">{stat.label}</p>
                    </div>
                  ))}
                </div>

                {renderServicesGrid()}
              </RevealSection>
            </section>

            {/* SECTION 3: #002F56 NAVY SPOTLIGHT BAND — TRAINING & PROMOTIONS */}
            <section id="spotlight" className="bg-[#002F56] text-white py-10 sm:py-14 border-b border-white/15">
              <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div className="eyebrow inline-flex items-center gap-3 text-[#fcd34d]">
                      <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                      <span>{t.navTraining} &amp; {t.navPromotions}</span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-semibold text-white">
                      {t.trainingHeroTitle}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed line-clamp-2">
                      {t.trainingHeroSubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateSection('certificates')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/30 bg-white/10 text-white text-xs font-semibold hover:bg-white/20 self-start md:self-auto whitespace-nowrap cursor-pointer"
                  >
                    <Award className="w-4 h-4 text-[#fcd34d]" />
                    <span>{t.navCertificates}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Main Spotlight Card */}
                  <div className="lg:col-span-7 rounded-2xl border border-white/15 bg-white text-[#0f172a] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xl">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#002F56]">
                          <GraduationCap className="w-4 h-4 text-[#a16207]" />
                          <span>{t.navTraining}</span>
                        </span>
                        <span className="font-mono-num text-sm font-bold text-[#a16207]">
                          {formatMoney(siteContent.trainingRegistrationFeeRwf || 30000, currency)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        {(['soap_making', 'mushroom_cultivation', 'juice_making'] as TrainingTrackKey[]).map((track, idx) => (
                          <button
                            key={track}
                            type="button"
                            onClick={() => {
                              setSelectedTrainingTrack(track);
                              navigateSection('training');
                            }}
                            className="text-left rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 hover:border-[#002F56] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-mono-num text-[#a16207] mb-0.5">0{idx + 1}</div>
                            <div className="text-sm font-semibold text-[#002F56]">{localizeTrainingTrack(track, language)}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => navigateSection('training')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#eda100] text-[#001631] text-xs sm:text-sm font-semibold hover:bg-[#fcd34d] transition-colors cursor-pointer"
                      >
                        <span>{t.registerTrainingBtn}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection('certificates')}
                        className="px-5 py-2.5 rounded-full border border-slate-300 text-[#002F56] text-xs sm:text-sm font-semibold hover:bg-[#f1f5f9] transition-colors cursor-pointer"
                      >
                        {t.verifyCertificateBtn}
                      </button>
                    </div>
                  </div>

                  {/* Secondary Spotlight: Active Promotions or Wholesale Partnerships */}
                  <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-white text-[#0f172a] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xl">
                    {data.promotions.some((p) => p.status === 'active' || p.status === 'upcoming') ? (
                      <>
                        <div className="space-y-3">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#a16207]">
                            <Award className="w-4 h-4" />
                            <span>{t.navPromotions}</span>
                          </div>
                          <h3 className="text-xl font-semibold text-[#002F56] leading-snug">
                            {t.promotionsTitle}
                          </h3>
                          <div className="space-y-2">
                            {data.promotions
                              .filter((p) => p.status === 'active' || p.status === 'upcoming')
                              .slice(0, 2)
                              .map((promo) => (
                                <div
                                  key={promo.id}
                                  className="rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-2.5 flex items-center justify-between gap-3"
                                >
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-[#002F56] truncate">
                                      {getStrictText(promo.title, language, true)}
                                    </div>
                                    <div className="text-xs text-[#475569] truncate">
                                      {getStrictText(promo.description, language)}
                                    </div>
                                  </div>
                                  {promo.discountText && (
                                    <span className="font-mono-num text-xs font-bold text-[#a16207] shrink-0">
                                      {promo.discountText}
                                    </span>
                                  )}
                                </div>
                              ))}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => navigateSection('promotions')}
                            className="px-5 py-2.5 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] cursor-pointer"
                          >
                            {t.navPromotions} →
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateSection('wholesale')}
                            className="px-4 py-2.5 rounded-full border border-slate-300 text-[#002F56] text-xs font-semibold hover:bg-[#f1f5f9] cursor-pointer"
                          >
                            {t.navWholesale}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2.5">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#a16207]">
                            <Building2 className="w-4 h-4" />
                            <span>{t.partnersKicker}</span>
                          </div>
                          <h3 className="text-xl font-semibold text-[#002F56] leading-snug">
                            {t.wholesaleTitle}
                          </h3>
                          <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">{t.wholesaleSubtitle}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => navigateSection('wholesale')}
                            className="px-5 py-2.5 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] cursor-pointer"
                          >
                            {t.openWholesaleOrder}
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateSection('locations')}
                            className="px-4 py-2.5 rounded-full border border-slate-300 text-[#002F56] text-xs font-semibold hover:bg-[#f1f5f9] cursor-pointer"
                          >
                            {t.navLocations}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </RevealSection>
            </section>

            {/* SECTION 4: FEATURED PHARMACY DIRECTORY */}
            <section id="pharmacy" className="bg-[#f8fafc] py-10 sm:py-14 border-b border-slate-200">
              <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                      <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                      <span>{t.navPharmacy}</span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
                      {t.featuredTitle}
                    </h2>
                    <p className="text-sm sm:text-base text-[#475569] line-clamp-2">{t.featuredSubtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateSection('catalog')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#002F56] text-white text-xs sm:text-sm font-semibold hover:bg-[#00447B] transition-colors whitespace-nowrap self-start md:self-auto shrink-0 cursor-pointer"
                  >
                    <span>{t.viewAllProducts}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                {serverUnavailable && products.length === 0 ? (
                  <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
                ) : (
                  <>
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-5 border-b border-slate-200 pb-2">
                        <button
                          type="button"
                          onClick={() => setHomeShowcaseTab('popular')}
                          className={`pb-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                            homeShowcaseTab === 'popular'
                              ? 'border-[#002F56] text-[#002F56]'
                              : 'border-transparent text-[#64748b] hover:text-[#002F56]'
                          }`}
                        >
                          {t.showcaseTabPopular}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHomeShowcaseTab('formulas')}
                          className={`pb-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                            homeShowcaseTab === 'formulas'
                              ? 'border-[#002F56] text-[#002F56]'
                              : 'border-transparent text-[#64748b] hover:text-[#002F56]'
                          }`}
                        >
                          {t.showcaseTabNew} ({documentedFormulasCount})
                        </button>
                      </div>

                      <div className="shelf-scroll flex items-center gap-2 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => setHomeCategoryId('')}
                          className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            homeCategoryId === ''
                              ? 'bg-[#002F56] text-white border-[#002F56]'
                              : 'bg-white text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
                          }`}
                        >
                          {t.allCategories} ({featuredProducts.length})
                        </button>
                        {categories.map((cat) => {
                          const count = featuredProducts.filter((p) => p.categoryId === cat.id).length;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setHomeCategoryId(cat.id)}
                              className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                homeCategoryId === cat.id
                                  ? 'bg-[#002F56] text-white border-[#002F56]'
                                  : 'bg-white text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
                              }`}
                            >
                              {getStrictText(cat.name, language, true)} ({count})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {homeShowcaseProducts.slice(0, 6).map((prod) => (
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
                  </>
                )}
              </RevealSection>
            </section>

            {/* SECTION 5: MEDICAL SPECIALISTS */}
            <section id="doctors" className="bg-[#f1f5f9] py-10 sm:py-14 border-b border-slate-200">
              <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6">
                {serverUnavailable && doctors.length === 0 ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                        <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                        <span>{t.navDoctors}</span>
                      </div>
                      <h2 className="text-3xl sm:text-4xl font-semibold text-[#002F56]">{t.doctorsTitle}</h2>
                    </div>
                    <ServerUnavailableNotice language={language} onRetry={loadBootstrap} retrying={loading} />
                  </div>
                ) : (
                  <DoctorsSection
                    doctors={doctors}
                    language={language}
                    currency={currency}
                    embedded
                    onOpenFullDoctors={() => navigateSection('doctors')}
                  />
                )}
              </RevealSection>
            </section>

            {/* SECTION 6: ISHANGI GROUP SUBSIDIARY SPOTLIGHT */}
            <section id="ishangi-group" className="bg-[#f8fafc] border-b border-slate-200 py-10 sm:py-14">
              <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-7 space-y-3">
                      <span className="eyebrow inline-flex items-center gap-2 text-[#a16207]">
                        <Radio className="w-4 h-4 text-[#002F56]" />
                        <span>{t.groupSubtitleTag}</span>
                      </span>
                      <h2 className="text-2xl sm:text-4xl font-semibold text-[#002F56]" style={{ textWrap: 'balance' }}>
                        ISHANGI GROUP · Radio, TV, Sports &amp; Outreach
                      </h2>
                      <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-2xl line-clamp-2">
                        {siteContent.groupIntro
                          ? getStrictText(siteContent.groupIntro, language)
                          : t.aboutPlatformDesc}
                      </p>
                      <div className="pt-1">
                        <a
                          href={groupWebsiteHref}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              navigateToPath('/group');
                            }
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#eda100] text-[#001631] text-sm font-semibold hover:bg-[#fcd34d] transition-colors shadow-xs"
                        >
                          <span>{t.navGroup}</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </a>
                      </div>
                    </div>

                    <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs">
                      {[
                        {
                          icon: Radio,
                          path: '/group/radio-tv',
                          title:
                            language === 'rw'
                              ? 'Radiyo & TV Online'
                              : language === 'fr'
                                ? 'Radio & TV en Ligne'
                                : 'Radio & TV Online',
                          count: `${data.groupMediaPrograms.filter((m) => m.status === 'published').length} ${language === 'rw' ? 'Ibiganiro' : language === 'fr' ? 'Émissions' : 'Programs'}`,
                        },
                        {
                          icon: Megaphone,
                          path: '/group/entertainment',
                          title:
                            language === 'rw'
                              ? 'Imyidagaduro & Siporo'
                              : language === 'fr'
                                ? 'Sport & Divertissement'
                                : 'Sports & Entertainment',
                          count: `${data.groupActivities.filter((a) => a.publishedStatus === 'published').length} ${language === 'rw' ? 'Ibikorwa' : language === 'fr' ? 'Activités' : 'Activities'}`,
                        },
                        {
                          icon: GraduationCap,
                          path: '/group/films',
                          title:
                            language === 'rw'
                              ? 'Amarushanwa & Filime'
                              : language === 'fr'
                                ? 'Talents & Cinéma'
                                : 'Talents & Films',
                          count: `${data.galleryItems.filter((g) => g.status === 'published').length} ${language === 'rw' ? 'Amafoto/Video' : language === 'fr' ? 'Médias' : 'Gallery Items'}`,
                        },
                        {
                          icon: Award,
                          path: '/group/outreach',
                          title:
                            language === 'rw'
                              ? 'Gufasha Abaturage'
                              : language === 'fr'
                                ? 'Actions Sociales'
                                : 'Community Outreach',
                          count: 'ISHANGI COMPANY LTD',
                        },
                      ].map((card) => {
                        const Icon = card.icon;
                        return (
                          <a
                            key={card.title}
                            href={card.path}
                            onClick={(e) => {
                              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                                e.preventDefault();
                                navigateToPath(card.path);
                              }
                            }}
                            className="text-left bg-[#f8fafc] hover:bg-[#f1f5f9] border border-slate-200 hover:border-[#002F56] rounded-2xl p-4 space-y-1.5 transition-colors block shadow-2xs"
                          >
                            <Icon className="w-4 h-4 text-[#002F56]" />
                            <div className="font-semibold text-[#002F56]">{card.title}</div>
                            <div className="text-[11px] font-mono-num text-[#a16207] font-medium">{card.count}</div>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </RevealSection>
            </section>

            {/* SECTION 7: TESTIMONIALS, LOCATIONS & NEWSLETTER HUB */}
            <section id="contact" className="bg-[#f1f5f9] py-10 sm:py-14">
              <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
                {writtenTestimonials.length > 0 && (
                  <div className="space-y-4">
                    <div>
                      <div className="eyebrow inline-flex items-center gap-3 text-[#a16207]">
                        <span aria-hidden="true" className="h-px w-8 bg-[#eda100]" />
                        <span>{t.testimonialsTitle}</span>
                      </div>
                      <p className="text-sm text-[#475569] mt-1">{t.testimonialsSubtitle}</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {writtenTestimonials.slice(0, 3).map((item) => (
                        <article
                          key={item.id}
                          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 flex flex-col justify-between shadow-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2 text-xs text-[#a16207] font-semibold mb-1.5">
                              <CheckCircle2 className="w-4 h-4 text-[#002F56]" />
                              <span>{item.location}</span>
                            </div>
                            <h3 className="font-semibold text-[#002F56] text-base mb-1">
                              {getStrictText(item.title, language, true)}
                            </h3>
                            <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">
                              “{getStrictText(item.content, language)}”
                            </p>
                          </div>
                          <div className="pt-2.5 border-t border-slate-200 text-xs font-semibold text-[#002F56]">
                            {item.customerName}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Locations & Wholesale Hub */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs">
                    <div className="space-y-2">
                      <div className="eyebrow text-[#a16207]">
                        {t.locationsTitle}
                      </div>
                      <h3 className="text-2xl font-semibold text-[#002F56]">{t.locationLabelShort}</h3>
                      <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">{t.locationsSubtitle}</p>
                    </div>
                    <div className="flex flex-wrap gap-3 pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => navigateSection('locations')}
                        className="px-5 py-2.5 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] cursor-pointer"
                      >
                        {t.navLocations} →
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection('wholesale')}
                        className="px-4 py-2.5 rounded-full border border-slate-300 text-[#002F56] text-xs font-semibold hover:bg-[#f1f5f9] cursor-pointer"
                      >
                        {t.navWholesale}
                      </button>
                    </div>
                  </div>

                  {/* Direct Contact & Newsletter Hub */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs">
                    <div className="space-y-2">
                      <div className="eyebrow text-[#a16207]">
                        {t.contactTitle}
                      </div>
                      <h3 className="text-2xl font-semibold text-[#002F56]">{t.newsletterTitle}</h3>
                      <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">{t.contactSubtitle}</p>
                      {newsletterDone ? (
                        <p className="text-sm font-semibold text-[#002F56]">{t.subscribedSuccess}</p>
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
                          className="flex flex-col sm:flex-row gap-2.5 pt-1"
                        >
                          <input
                            required
                            type="email"
                            value={newsletterEmail}
                            onChange={(e) => setNewsletterEmail(e.target.value)}
                            placeholder={t.newsletterPlaceholder}
                            className="flex-1 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-2.5 text-sm text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <button
                            type="submit"
                            className="px-5 py-2.5 rounded-full bg-[#eda100] text-[#001631] text-xs font-semibold hover:bg-[#fcd34d] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {t.subscribeBtn}
                          </button>
                        </form>
                      )}
                      {newsletterErr && <p className="text-xs text-red-700">{newsletterErr}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-200 text-xs">
                      <button
                        type="button"
                        onClick={() => navigateSection('contact')}
                        className="font-semibold text-[#00447B] hover:underline cursor-pointer"
                      >
                        {t.sendInquiry} →
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection('track')}
                        className="font-semibold text-[#a16207] hover:underline cursor-pointer"
                      >
                        {t.navTrack}
                      </button>
                      <a
                        href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
                        className="font-mono-num text-[#475569] hover:text-[#002F56]"
                      >
                        {siteContent.phone}
                      </a>
                    </div>
                  </div>
                </div>
              </RevealSection>
            </section>
          </>
        )}
      </main>

      {/* #002F56 INSTITUTIONAL FOOTER */}
      <footer className="relative overflow-hidden bg-[#002F56] text-white border-t border-white/15 no-print">
        {/* Top 3-Item Quick Contact Bar with Circular Gold Icons */}
        <div className="border-b border-white/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <ul className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/15">
              <li className="sm:pr-6">
                <a
                  href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
                  className="group flex min-h-11 items-center gap-4 py-5 transition-colors"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#fcd34d]/40 text-[#fcd34d] transition-colors duration-200 group-hover:border-[#eda100] group-hover:bg-[#eda100] group-hover:text-[#001631]">
                    <Phone className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs uppercase tracking-[0.16em] text-slate-300">{t.callUs}</span>
                    <span className="mt-0.5 block font-mono-num font-medium text-white group-hover:text-[#fcd34d] truncate">
                      {siteContent.phone}
                    </span>
                  </span>
                </a>
              </li>
              <li className="sm:px-6">
                <a
                  href={`mailto:${siteContent.email}`}
                  className="group flex min-h-11 items-center gap-4 py-5 transition-colors"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#fcd34d]/40 text-[#fcd34d] transition-colors duration-200 group-hover:border-[#eda100] group-hover:bg-[#eda100] group-hover:text-[#001631]">
                    <Mail className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs uppercase tracking-[0.16em] text-slate-300">{t.contactTitle}</span>
                    <span className="mt-0.5 block font-medium text-white group-hover:text-[#fcd34d] truncate">
                      {siteContent.email}
                    </span>
                  </span>
                </a>
              </li>
              <li className="sm:pl-6">
                <button
                  type="button"
                  onClick={() => navigateSection('locations')}
                  className="w-full text-left group flex min-h-11 items-center gap-4 py-5 transition-colors cursor-pointer"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#fcd34d]/40 text-[#fcd34d] transition-colors duration-200 group-hover:border-[#eda100] group-hover:bg-[#eda100] group-hover:text-[#001631]">
                    <Navigation className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs uppercase tracking-[0.16em] text-slate-300">{t.navLocations}</span>
                    <span className="mt-0.5 flex items-center gap-1 font-medium text-white group-hover:text-[#fcd34d] truncate">
                      <span>{t.locationLabelShort}</span>
                      <ArrowUpRight className="size-3.5 opacity-70 shrink-0" />
                    </span>
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-3">
                <BrandMark size={40} />
                <span className="leading-tight">
                  <span className="block font-display text-lg text-white">ISHANGI COMPANY LTD</span>
                  <span className="block text-xs uppercase tracking-[0.18em] text-[#fcd34d]">{t.slogan}</span>
                </span>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-slate-300 line-clamp-3">
                {getStrictText(siteContent.companyProfile, language)}
              </p>
              <p className="text-xs text-white/90 font-medium">
                {siteContent.directorName} · {getStrictText(siteContent.directorRole, language, true)}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-3 gap-6 text-sm">
              <nav className="space-y-2.5">
                <h3 className="eyebrow text-[0.6875rem] tracking-[0.2em] text-[#fcd34d]">{t.footerNavHeading}</h3>
                <ul className="space-y-2 text-slate-300">
                  <li><button type="button" onClick={() => navigateSection('home')} className="hover:text-white cursor-pointer">{t.navHome}</button></li>
                  <li><button type="button" onClick={() => navigateSection('about')} className="hover:text-white cursor-pointer">{t.navAbout}</button></li>
                  <li><button type="button" onClick={() => navigateSection('catalog')} className="hover:text-white cursor-pointer">{t.navPharmacy}</button></li>
                  <li><button type="button" onClick={() => navigateSection('doctors')} className="hover:text-white cursor-pointer">{t.navDoctors}</button></li>
                  <li><button type="button" onClick={() => navigateSection('services')} className="hover:text-white cursor-pointer">{t.navServices}</button></li>
                  <li><button type="button" onClick={() => navigateSection('locations')} className="hover:text-white cursor-pointer">{t.navLocations}</button></li>
                </ul>
              </nav>

              <nav className="space-y-2.5">
                <h3 className="eyebrow text-[0.6875rem] tracking-[0.2em] text-[#fcd34d]">{t.navTraining} &amp; {t.navGroup}</h3>
                <ul className="space-y-2 text-slate-300">
                  <li><button type="button" onClick={() => navigateSection('training')} className="hover:text-white cursor-pointer">{t.navTraining}</button></li>
                  <li><button type="button" onClick={() => navigateSection('certificates')} className="hover:text-white cursor-pointer">{t.navCertificates}</button></li>
                  <li><button type="button" onClick={() => navigateSection('promotions')} className="hover:text-white cursor-pointer">{t.navPromotions}</button></li>
                  <li><button type="button" onClick={() => navigateSection('wholesale')} className="hover:text-white cursor-pointer">{t.navWholesale}</button></li>
                  <li><button type="button" onClick={() => navigateSection('news')} className="hover:text-white cursor-pointer">{t.navNews}</button></li>
                  <li>
                    <a
                      href={groupWebsiteHref}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          navigateToPath('/group');
                        }
                      }}
                      className="text-[#fcd34d] font-semibold hover:text-[#eda100] hover:underline"
                    >
                      {t.navGroup} ↗
                    </a>
                  </li>
                </ul>
              </nav>

              <nav className="space-y-2.5">
                <h3 className="eyebrow text-[0.6875rem] tracking-[0.2em] text-[#fcd34d]">{t.footerPoliciesHeading}</h3>
                <ul className="space-y-2 text-slate-300">
                  <li><button type="button" onClick={() => setActivePolicyKey('privacy')} className="hover:text-white cursor-pointer">{t.legalPrivacy}</button></li>
                  <li><button type="button" onClick={() => setActivePolicyKey('terms')} className="hover:text-white cursor-pointer">{t.legalTerms}</button></li>
                  <li><button type="button" onClick={() => setActivePolicyKey('shipping')} className="hover:text-white cursor-pointer">{t.legalShipping}</button></li>
                  <li><button type="button" onClick={() => setActivePolicyKey('returns')} className="hover:text-white cursor-pointer">{t.legalReturns}</button></li>
                  <li><button type="button" onClick={() => setActivePolicyKey('medicalDisclaimer')} className="text-[#fcd34d] hover:underline cursor-pointer">{t.legalMedical}</button></li>
                  <li><button type="button" onClick={() => openAccountModal('login')} className="hover:text-white cursor-pointer">{t.navLogin} / {t.navRegister}</button></li>
                  <li><button type="button" onClick={() => navigateSection('admin')} className="font-semibold text-white hover:text-[#fcd34d] cursor-pointer">{t.navAdmin}</button></li>
                </ul>
              </nav>
            </div>
          </div>

          <div className="pt-5 border-t border-white/15 text-xs leading-relaxed text-slate-300 space-y-2">
            <p className="line-clamp-2">{getStrictText(siteContent.policies.medicalDisclaimer, language)}</p>
            <div className="flex flex-wrap justify-between gap-2 pt-1">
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
                      className="capitalize text-[#fcd34d] hover:text-[#eda100] hover:underline"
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

      {/* PATIENT, PARTNER & ACCOUNT MODAL (Login / Register / Patient Dashboard) */}
      <AccountModal
        open={accountModalOpen}
        initialMode={accountModalMode}
        onClose={() => setAccountModalOpen(false)}
        language={language}
        currency={currency}
        currentUser={currentUser}
        onUserChange={setCurrentUser}
        onOpenAdminPortal={() => setView('admin')}
      />

      {/* LEGAL POLICY MODAL */}
      {activePolicyKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-semibold text-[#002F56]">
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
                className="p-1.5 rounded-full hover:bg-[#f1f5f9] text-[#475569] hover:text-[#002F56]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#475569] leading-relaxed">
              {getStrictText(siteContent.policies[activePolicyKey], language)}
            </p>
          </div>
        </div>
      )}

      {/* ESSENTIAL PREFERENCE BANNER */}
      {!cookieAccepted && (
        <div className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-20 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 flex items-center justify-between gap-4 text-xs no-print">
          <p className="text-[#475569]">{t.cookieMessage}</p>
          <button
            type="button"
            onClick={() => {
              window.localStorage.setItem('ishangi_cookie', '1');
              setCookieAccepted(true);
            }}
            className="px-4 py-2 rounded-full bg-[#002F56] text-white font-semibold hover:bg-[#00447B] shrink-0"
          >
            {t.cookieAccept}
          </button>
        </div>
      )}
    </div>
  );
}
