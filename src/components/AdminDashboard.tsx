import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Calendar,
  ClipboardList,
  Download,
  FileText,
  FolderTree,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Percent,
  Plus,
  Printer,
  Quote,
  Shield,
  Stethoscope,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import type {
  AdminRole,
  Appointment,
  AppointmentStatus,
  AuditLog,
  Branch,
  Category,
  DiscountRule,
  Doctor,
  Inquiry,
  Language,
  NewsPost,
  Order,
  OrderStatus,
  Product,
  PublicAdminUser,
  SiteContent,
  StockMovement,
  Testimonial,
  VideoItem,
  WholesalePartner,
} from '../types.ts';
import { api, getAuthToken, setAuthToken } from '../lib/api.ts';
import { ADMIN_TRANSLATIONS } from '../adminI18n.ts';
import {
  formatMoney,
  getStrictText,
  localizeAdminRole,
  localizeAppointmentStatus,
  localizeBusinessType,
  localizeContactMethod,
  localizeCustomerType,
  localizeError,
  localizeInquiryCategory,
  localizeInquiryStatus,
  localizeLocationType,
  localizeOrderStatus,
  localizeOrderType,
  localizePartnerStatus,
  localizePaymentStatus,
  localizeProvince,
  localizePublishStatus,
  localizeServiceName,
  localizeVideoCategory,
} from '../i18n.ts';
import { BranchMap } from './BranchMap.tsx';
import { BrandMark } from './BrandMark.tsx';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'doctors'
  | 'appointments'
  | 'wholesale'
  | 'media'
  | 'customers'
  | 'inventory'
  | 'branches'
  | 'discounts'
  | 'testimonials'
  | 'inquiries'
  | 'content'
  | 'users';

interface AdminDashboardProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onExitAdmin: () => void;
  onStoreUpdated: () => Promise<void>;
}

interface AdminOverviewData {
  storageStatus?: {
    configured: boolean;
    schemaReady: boolean;
    engine: 'supabase' | 'local-file';
  };
  stats: {
    totalProducts: number;
    activeProducts: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    wholesaleOrders: number;
    totalCustomers: number;
    totalDoctors: number;
    totalAppointments: number;
    pendingAppointments: number;
    totalVideos: number;
    totalNews: number;
    totalWholesalePartners: number;
    totalInquiries: number;
    openInquiries: number;
    totalBranches: number;
    activeBranches: number;
    completedRevenueRwf: number;
    newsletterCount: number;
  };
  lowStockAlerts: Array<{
    productId: string;
    sku: string;
    name: string;
    totalStock: number;
    threshold: number;
  }>;
  products: Array<Product & { totalStock: number }>;
  categories: Category[];
  orders: Order[];
  doctors: Doctor[];
  appointments: Appointment[];
  wholesalePartners: WholesalePartner[];
  videos: VideoItem[];
  news: NewsPost[];
  inquiries: Inquiry[];
  branches: Branch[];
  inventory: Array<{ id: string; branchId: string; productId: string; quantity: number; updatedAt: string }>;
  stockMovements: StockMovement[];
  discountRules: DiscountRule[];
  testimonials: Testimonial[];
  siteContent: SiteContent;
  users: PublicAdminUser[];
  auditLogs: AuditLog[];
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready',
  'Dispatched',
  'Delivered',
  'Ready for pickup',
  'Out for delivery',
  'Completed',
  'Cancelled',
];

const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Pending',
  'Approved',
  'Confirmed',
  'Completed',
  'Cancelled',
];

const ROLES: AdminRole[] = [
  'Super Administrator',
  'Administrator',
  'Staff',
  'Doctor',
  'Branch Manager',
  'Sales Staff',
  'Inventory Manager',
];

function LanguageSegmented({
  value,
  onChange,
  variant = 'light',
}: {
  value: Language;
  onChange: (lang: Language) => void;
  variant?: 'light' | 'dark';
}) {
  return (
    <div
      className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
        variant === 'dark'
          ? 'border-white/20 bg-white/10'
          : 'border-[#CBD8CE] bg-white'
      }`}
    >
      {(['rw', 'en', 'fr'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          className={`px-2 py-1 rounded-md uppercase transition-colors ${
            value === lang
              ? variant === 'dark'
                ? 'bg-emerald-500 text-white'
                : 'bg-[#14532D] text-white'
              : variant === 'dark'
                ? 'text-emerald-100/80 hover:text-white'
                : 'text-[#4C6255] hover:text-[#112419]'
          }`}
        >
          {lang}
        </button>
      ))}
    </div>
  );
}

function FormLanguageSelector({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Language;
  onChange: (lang: Language) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F6F9F7] border border-[#DCE6DF] px-3 py-2">
      <span className="text-xs font-medium text-[#364A3E]">{label}</span>
      <LanguageSegmented value={value} onChange={onChange} />
    </div>
  );
}

function localizeMovementType(type: StockMovement['type'], a: Record<string, string>): string {
  switch (type) {
    case 'addition':
      return a.movAddition;
    case 'reduction':
      return a.movReduction;
    case 'adjustment':
      return a.movAdjustment;
    case 'transfer_in':
      return a.movTransferIn;
    case 'transfer_out':
      return a.movTransferOut;
    case 'order_reserved':
      return a.movOrderReserved;
    default:
      return type;
  }
}

export function AdminDashboard({
  language,
  onLanguageChange,
  onExitAdmin,
  onStoreUpdated,
}: AdminDashboardProps) {
  const a = ADMIN_TRANSLATIONS[language];

  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicAdminUser | null>(null);

  // Auth form states
  const [authName, setAuthName] = useState('Dr. Twiringiyimana Victor');
  const [authEmail, setAuthEmail] = useState('ishangicompony@gmail.com');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard data
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  // Modal / Form states
  const [formLang, setFormLang] = useState<Language>(language);
  const [editingProduct, setEditingProduct] = useState<(Partial<Product> & { initialStock?: number }) | null>(null);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [editingBranch, setEditingBranch] = useState<Partial<Branch> | null>(null);
  const [editingDiscount, setEditingDiscount] = useState<Partial<DiscountRule> | null>(null);
  const [editingTestimonial, setEditingTestimonial] = useState<Partial<Testimonial> | null>(null);
  const [editingDoctor, setEditingDoctor] = useState<Partial<Doctor> | null>(null);
  const [editingVideo, setEditingVideo] = useState<Partial<VideoItem> | null>(null);
  const [editingNews, setEditingNews] = useState<Partial<NewsPost> | null>(null);
  const [videoUploading, setVideoUploading] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState('');

  // Inventory form
  const [invBranchId, setInvBranchId] = useState('');
  const [invProductId, setInvProductId] = useState('');
  const [invMode, setInvMode] = useState<'addition' | 'reduction' | 'adjustment'>('addition');
  const [invAmount, setInvAmount] = useState(10);
  const [invNote, setInvNote] = useState('');

  // Transfer form
  const [txFromBranch, setTxFromBranch] = useState('');
  const [txToBranch, setTxToBranch] = useState('');
  const [txProductId, setTxProductId] = useState('');
  const [txQty, setTxQty] = useState(5);
  const [txNote, setTxNote] = useState('');

  // CMS & Operational states
  const [cmsDraft, setCmsDraft] = useState<SiteContent | null>(null);
  const [cmsLang, setCmsLang] = useState<Language>(language);
  const [inquiryReplies, setInquiryReplies] = useState<Record<string, string>>({});
  const [orderNotesDraft, setOrderNotesDraft] = useState<Record<string, string>>({});
  const [invFilterBranchId, setInvFilterBranchId] = useState('');
  const [supabaseBusy, setSupabaseBusy] = useState(false);

  // New staff user state
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<AdminRole>('Sales Staff');
  const [newUserBranchId, setNewUserBranchId] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');

  useEffect(() => {
    setCmsLang(language);
    setFormLang(language);
  }, [language]);

  const notify = (kind: 'ok' | 'err', msg: string) => {
    setToast({ kind, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const loadOverview = async () => {
    setLoadingData(true);
    try {
      const overview = (await api.getAdminOverview()) as AdminOverviewData;
      setData(overview);
      const cloned = structuredClone(overview.siteContent);
      if (!cloned.slogan) {
        cloned.slogan = { rw: 'Ubuvuzi bufite ireme.', en: 'Quality Healthcare You Can Trust.', fr: 'Des Soins de Qualité et de Confiance.' };
      }
      setCmsDraft(cloned);
      if (!invBranchId && overview.branches[0]) setInvBranchId(overview.branches[0].id);
      if (!invProductId && overview.products[0]) setInvProductId(overview.products[0].id);
      if (!txFromBranch && overview.branches[0]) setTxFromBranch(overview.branches[0].id);
      if (!txProductId && overview.products[0]) setTxProductId(overview.products[0].id);
    } catch (err: any) {
      notify('err', localizeError(err?.message, language));
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const status = await api.getAuthStatus();
        setNeedsSetup(status.needsSetup);
        if (getAuthToken()) {
          const me = await api.me();
          setCurrentUser(me.user);
          await loadOverview();
        }
      } catch {
        setAuthToken(null);
      } finally {
        setAuthLoading(false);
      }
    };
    init();
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = needsSetup
        ? await api.claimAdmin({ name: authName, email: authEmail, password: authPassword })
        : await api.login({ email: authEmail, password: authPassword });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      setNeedsSetup(false);
      setAuthPassword('');
      await loadOverview();
    } catch (err: any) {
      setAuthError(localizeError(err?.message, language));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setData(null);
  };

  const syncAll = async () => {
    await loadOverview();
    await onStoreUpdated();
  };

  const handleFileUpload = async (file: File, onSuccess: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const res = await api.uploadImage(dataUrl);
        onSuccess(res.url);
        notify('ok', a.toastImageUploaded);
      } catch (err: any) {
        notify('err', localizeError(err?.message, language));
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter((o) => {
      if (orderStatusFilter && o.status !== orderStatusFilter) return false;
      if (orderTypeFilter && o.orderType !== orderTypeFilter) return false;
      if (q) {
        const hay = `${o.referenceNumber} ${o.customerName} ${o.phone} ${o.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, orderStatusFilter, orderTypeFilter, orderSearch]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFBF9] text-sm text-[#4C6255]">
        {a.verifyingSession}
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#FAFBF9] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#DCE6DF] rounded-xl p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <BrandMark size={44} />
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-[#112419] truncate">{a.portalTitle}</h1>
                <p className="text-xs text-[#4C6255]">
                  {needsSetup ? a.portalSetupSubtitle : a.portalSubtitle}
                </p>
              </div>
            </div>
            <LanguageSegmented value={language} onChange={onLanguageChange} />
          </div>

          {needsSetup && (
            <div className="p-3.5 rounded-lg bg-[#ECF2EE] border border-[#BFD3C5] text-xs text-[#14532D] leading-relaxed">
              {a.setupNotice}
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {needsSetup && (
              <div>
                <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.fullName}</label>
                <input
                  required
                  type="text"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.adminEmail}</label>
              <input
                required
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">
                {needsSetup ? a.createStrongPass : a.password}
              </label>
              <input
                required
                type="password"
                minLength={needsSetup ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder={a.enterPassword}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              <span>
                {authBusy ? a.authenticating : needsSetup ? a.claimSuperAdmin : a.signIn}
              </span>
            </button>
          </form>

          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full text-center text-xs text-[#4C6255] hover:text-[#112419] underline"
          >
            {a.returnPublic}
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: 'overview', label: a.tabOverview, icon: LayoutDashboard },
    { id: 'products', label: a.tabProducts, icon: Package },
    { id: 'categories', label: a.tabCategories, icon: FolderTree },
    { id: 'orders', label: a.tabOrders, icon: ClipboardList },
    { id: 'doctors', label: a.tabDoctors, icon: Stethoscope },
    { id: 'appointments', label: a.tabAppointments, icon: Calendar },
    { id: 'wholesale', label: a.tabWholesale, icon: Building2 },
    { id: 'media', label: a.tabMedia, icon: Video },
    { id: 'customers', label: a.tabCustomers, icon: UserCheck },
    { id: 'inventory', label: a.tabInventory, icon: ArrowLeftRight },
    { id: 'branches', label: a.tabBranches, icon: MapPin },
    { id: 'discounts', label: a.tabDiscounts, icon: Percent },
    { id: 'testimonials', label: a.tabTestimonials, icon: Quote },
    { id: 'inquiries', label: a.tabInquiries, icon: MessageSquare },
    { id: 'content', label: a.tabContent, icon: FileText },
    { id: 'users', label: a.tabUsers, icon: Users },
  ];

  const langTag = formLang.toUpperCase();

  return (
    <div className="min-h-screen bg-[#F5F7F5] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-68 bg-[#112419] text-white flex flex-col shrink-0 no-print">
        <div className="p-5 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandMark size={32} />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{a.portalTitle}</div>
                <div className="text-[11px] text-emerald-200/80 truncate">
                  {localizeAdminRole(currentUser.role, language)}
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <LanguageSegmented value={language} onChange={onLanguageChange} variant="dark" />
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-y-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#166534] text-white'
                    : 'text-emerald-100/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onExitAdmin}
            className="text-emerald-100 hover:underline truncate"
          >
            {a.publicSite}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{a.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-8 overflow-y-auto">
        {toast && (
          <div
            className={`mb-4 px-4 py-3 rounded-lg border text-sm font-medium no-print ${
              toast.kind === 'ok'
                ? 'bg-[#ECF2EE] border-[#166534] text-[#14532D]'
                : 'bg-red-50 border-red-300 text-red-900'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {loadingData && !data ? (
          <div className="p-12 text-center text-sm text-[#4C6255]">{a.loadingWorkspace}</div>
        ) : !data ? null : (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-semibold text-[#112419]">{a.overviewTitle}</h1>
                    <p className="text-sm text-[#4C6255]">
                      {a.signedInAs} {currentUser.name} ({localizeAdminRole(currentUser.role, language)})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('orders')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-medium hover:bg-[#F3F6F4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportOrders}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inventory')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-medium hover:bg-[#F3F6F4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportInventory}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inquiries')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-medium hover:bg-[#F3F6F4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportInquiries}</span>
                    </button>
                  </div>
                </div>

                {data.storageStatus?.configured && !data.storageStatus?.schemaReady && (
                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#1E3A8A] leading-relaxed">
                    <div>
                      <span className="font-semibold">{a.supaSchemaTitle}</span> {a.supaSchemaDesc}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={supabaseBusy}
                        onClick={async () => {
                          setSupabaseBusy(true);
                          try {
                            const { sql } = await api.getSupabaseSchema();
                            await navigator.clipboard.writeText(sql);
                            notify('ok', a.toastSchemaCopied);
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          } finally {
                            setSupabaseBusy(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#93C5FD] bg-white text-[#1E3A8A] font-semibold hover:bg-[#DBEAFE]"
                      >
                        {a.copySqlSchema}
                      </button>
                      <button
                        type="button"
                        disabled={supabaseBusy}
                        onClick={async () => {
                          setSupabaseBusy(true);
                          try {
                            const res = await api.syncSupabase();
                            if (res.synced) {
                              notify('ok', a.toastSupaSynced);
                              await syncAll();
                            } else {
                              notify('err', a.toastSupaNotReady);
                            }
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          } finally {
                            setSupabaseBusy(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF]"
                      >
                        {supabaseBusy ? a.checking : a.verifySyncSupa}
                      </button>
                    </div>
                  </div>
                )}

                {data.storageStatus?.engine === 'supabase' && (
                  <div className="bg-[#ECF2EE] border border-[#BFD3C5] rounded-xl px-4 py-2.5 text-xs text-[#14532D] flex items-center justify-between gap-3">
                    <span>{a.supaActiveNotice}</span>
                    <button
                      type="button"
                      disabled={supabaseBusy}
                      onClick={async () => {
                        setSupabaseBusy(true);
                        try {
                          await api.syncSupabase();
                          notify('ok', a.toastSupaSynced);
                        } finally {
                          setSupabaseBusy(false);
                        }
                      }}
                      className="font-semibold underline"
                    >
                      {a.syncNow}
                    </button>
                  </div>
                )}

                {/* KPI Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {[
                    { label: a.kpiProducts, val: `${data.stats.totalProducts} / ${data.stats.activeProducts}` },
                    { label: a.kpiOrders, val: String(data.stats.totalOrders) },
                    { label: a.kpiOrderStatus, val: `${data.stats.pendingOrders} / ${data.stats.completedOrders}` },
                    { label: a.kpiCustomers, val: String(data.stats.totalCustomers) },
                    { label: a.kpiSales, val: formatMoney(data.stats.completedRevenueRwf, 'RWF') },
                    { label: a.kpiDoctors, val: String(data.stats.totalDoctors) },
                    { label: a.kpiAppointments, val: `${data.stats.totalAppointments} / ${data.stats.pendingAppointments}` },
                    { label: a.kpiWholesale, val: String(data.stats.totalWholesalePartners) },
                    { label: a.kpiMedia, val: `${data.stats.totalVideos} / ${data.stats.totalNews}` },
                    {
                      label: a.kpiLocInq,
                      val: `${data.stats.activeBranches} ${a.locsLabel} · ${data.stats.openInquiries} ${a.openLabel}`,
                    },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white border border-[#DCE6DF] rounded-xl p-4">
                      <div className="text-xs text-[#4C6255]">{kpi.label}</div>
                      <div className="text-lg font-bold font-mono-num text-[#112419] mt-1">{kpi.val}</div>
                    </div>
                  ))}
                </div>

                {/* Sales & Distribution Analytics */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#112419]">{a.salesBySegment}</h3>
                    {(['retail', 'wholesale', 'distributor', 'pharmacy'] as const).map((seg) => {
                      const segOrders = data.orders.filter(
                        (o) => o.status !== 'Cancelled' && o.customerType === seg
                      );
                      const segTotal = segOrders.reduce((sum, o) => sum + o.totalAmountRwf, 0);
                      return (
                        <div
                          key={seg}
                          className="flex items-center justify-between text-xs border-b border-[#E6EDE8] pb-2 last:border-0"
                        >
                          <span className="text-[#364A3E]">
                            {localizeCustomerType(seg, language)} ({segOrders.length})
                          </span>
                          <span className="font-mono-num font-semibold text-[#112419]">
                            {formatMoney(segTotal, 'RWF')}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#112419]">{a.ordersByBranch}</h3>
                    {data.branches.map((br) => {
                      const brOrders = data.orders.filter((o) => o.branchId === br.id && o.status !== 'Cancelled');
                      const brTotal = brOrders.reduce((sum, o) => sum + o.totalAmountRwf, 0);
                      return (
                        <div
                          key={br.id}
                          className="flex items-center justify-between text-xs border-b border-[#E6EDE8] pb-2 last:border-0"
                        >
                          <span className="text-[#364A3E] truncate pr-2">
                            {br.name} ({brOrders.length})
                          </span>
                          <span className="font-mono-num font-semibold text-[#112419] shrink-0">
                            {formatMoney(brTotal, 'RWF')}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#112419]">{a.topOrdered}</h3>
                    {(() => {
                      const counts = new Map<string, { name: string; qty: number; rev: number }>();
                      for (const o of data.orders) {
                        if (o.status === 'Cancelled') continue;
                        for (const it of o.items) {
                          const prod = data.products.find((p) => p.id === it.productId);
                          const displayName = prod ? getStrictText(prod.name, language, true) : it.productName;
                          const prev = counts.get(it.productId) || { name: displayName, qty: 0, rev: 0 };
                          prev.qty += it.quantity;
                          prev.rev += it.lineTotalRwf;
                          counts.set(it.productId, prev);
                        }
                      }
                      const top = Array.from(counts.values())
                        .sort((x, y) => y.qty - x.qty)
                        .slice(0, 4);
                      if (top.length === 0) {
                        return <p className="text-xs text-[#4C6255]">{a.topOrderedEmpty}</p>;
                      }
                      return top.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between text-xs border-b border-[#E6EDE8] pb-2 last:border-0"
                        >
                          <span className="text-[#364A3E] truncate pr-2">
                            {item.name} ({item.qty} {a.unitsWord})
                          </span>
                          <span className="font-mono-num font-semibold text-[#112419] shrink-0">
                            {formatMoney(item.rev, 'RWF')}
                          </span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                {/* Low Stock Alerts */}
                {data.lowStockAlerts.length > 0 && (
                  <div className="bg-[#FEFCE8] border border-[#FDE68A] rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#92400E]">
                      <AlertTriangle className="w-4 h-4" />
                      <span>
                        {a.lowStockTitle} ({data.lowStockAlerts.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {data.lowStockAlerts.map((alert) => {
                        const prod = data.products.find((p) => p.id === alert.productId);
                        const label = prod ? getStrictText(prod.name, language, true) : alert.name;
                        return (
                          <div
                            key={alert.productId}
                            className="bg-white border border-[#FDE68A] rounded-lg px-3 py-2 flex justify-between"
                          >
                            <span className="font-medium text-[#112419] truncate">{label}</span>
                            <span className="font-mono-num text-[#B45309] shrink-0">
                              {alert.totalStock} / {a.minLabel} {alert.threshold}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recent Orders & Inquiries */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
                    <h3 className="text-base font-semibold text-[#112419] mb-3">{a.recentOrders}</h3>
                    {data.orders.length === 0 ? (
                      <p className="text-sm text-[#4C6255]">{a.noOrdersYet}</p>
                    ) : (
                      <div className="divide-y divide-[#E6EDE8] text-sm">
                        {data.orders.slice(0, 6).map((o) => (
                          <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-mono-num font-semibold text-[#112419]">{o.referenceNumber}</div>
                              <div className="text-xs text-[#4C6255]">
                                {o.customerName} · {o.district}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono-num font-semibold">{formatMoney(o.totalAmountRwf, 'RWF')}</div>
                              <div className="text-xs text-[#166534]">{localizeOrderStatus(o.status, language)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
                    <h3 className="text-base font-semibold text-[#112419] mb-3">{a.recentInquiries}</h3>
                    {data.inquiries.length === 0 ? (
                      <p className="text-sm text-[#4C6255]">{a.noInquiriesYet}</p>
                    ) : (
                      <div className="divide-y divide-[#E6EDE8] text-sm">
                        {data.inquiries.slice(0, 6).map((inq) => (
                          <div key={inq.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-[#112419] truncate">{inq.fullName}</div>
                              <div className="text-xs text-[#4C6255] truncate">{inq.message}</div>
                            </div>
                            <span className="text-xs font-medium text-[#1D4ED8] shrink-0">
                              {localizeInquiryStatus(inq.status, language)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PRODUCTS */}
            {activeTab === 'products' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.catalogManagerTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        sku: '',
                        name: { en: '', rw: '', fr: '' },
                        categoryId: data.categories[0]?.id || '',
                        shortSummary: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        medicalUse: { en: '', rw: '', fr: '' },
                        retailPriceRwf: 5000,
                        wholesalePriceRwf: 3500,
                        packaging: {
                          rw: 'Icupa rifunze neza',
                          en: 'Sealed bottle',
                          fr: 'Flacon scellé',
                        },
                        packageSize: '200 ml',
                        ingredients: { en: '', rw: '', fr: '' },
                        usageInfo: { en: '', rw: '', fr: '' },
                        manufacturerInfo: 'ISHANGI COMPANY LTD',
                        productOrigin: 'Rwanda',
                        registrationInfo: '',
                        warnings: {
                          rw: 'Koresha ukurikije amabwiriza yatanzwe n’abaganga ba ISHANGI.',
                          en: 'Use only as directed by ISHANGI healthcare specialists.',
                          fr: 'Utiliser conformément aux conseils des spécialistes ISHANGI.',
                        },
                        storageInstructions: {
                          rw: 'Bika ahantu humutse kandi hadashyuha.',
                          en: 'Store in a cool, dry place.',
                          fr: 'Conserver dans un endroit frais et sec.',
                        },
                        images: ['/src/assets/images/product_herbal_tonic_1795306366198.jpg'],
                        status: 'published',
                        featured: false,
                        available: true,
                        lowStockThreshold: 10,
                        isDemoEntry: false,
                        initialStock: 25,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addProduct}</span>
                  </button>
                </div>

                {editingProduct && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
                    <div className="flex justify-between items-center border-b border-[#E6EDE8] pb-3">
                      <h3 className="text-lg font-semibold">
                        {editingProduct.id ? a.editProduct : a.newProduct}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        className="text-xs text-[#4C6255] hover:underline"
                      >
                        {a.cancel}
                      </button>
                    </div>

                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.productNameLabel} ({langTag}) *
                        </label>
                        <input
                          type="text"
                          value={editingProduct.name?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              name: { ...(editingProduct.name || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.sku}</label>
                        <input
                          type="text"
                          value={editingProduct.sku || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.categoryLabel}</label>
                        <select
                          value={editingProduct.categoryId || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                        >
                          {data.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {getStrictText(c.name, language, true)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.packageSizeLabel}</label>
                        <input
                          type="text"
                          value={editingProduct.packageSize || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, packageSize: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.status}</label>
                        <select
                          value={editingProduct.status || 'published'}
                          onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value as any })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                        >
                          <option value="published">{localizePublishStatus('published', language)}</option>
                          <option value="draft">{localizePublishStatus('draft', language)}</option>
                          <option value="archived">{localizePublishStatus('archived', language)}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.retailPriceLabel}</label>
                        <input
                          type="number"
                          value={editingProduct.retailPriceRwf ?? 0}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, retailPriceRwf: Number(e.target.value) })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.wholesalePriceLabel}</label>
                        <input
                          type="number"
                          value={editingProduct.wholesalePriceRwf ?? ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              wholesalePriceRwf: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.lowStockThresholdLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editingProduct.lowStockThreshold ?? 10}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, lowStockThreshold: Number(e.target.value) })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.shortSummaryLabel} ({langTag})
                        </label>
                        <textarea
                          rows={2}
                          value={editingProduct.shortSummary?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              shortSummary: {
                                ...(editingProduct.shortSummary || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.fullDescriptionLabel} ({langTag})
                        </label>
                        <textarea
                          rows={2}
                          value={editingProduct.description?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              description: {
                                ...(editingProduct.description || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.ingredientsLabel} ({langTag})
                        </label>
                        <textarea
                          rows={2}
                          value={editingProduct.ingredients?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              ingredients: {
                                ...(editingProduct.ingredients || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.usageInfoLabel} ({langTag})
                        </label>
                        <textarea
                          rows={2}
                          value={editingProduct.usageInfo?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              usageInfo: {
                                ...(editingProduct.usageInfo || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.warningsLabel} ({langTag})
                        </label>
                        <textarea
                          rows={2}
                          value={editingProduct.warnings?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              warnings: {
                                ...(editingProduct.warnings || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.medicalUseLabel} ({langTag})
                        </label>
                        <input
                          type="text"
                          value={editingProduct.medicalUse?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              medicalUse: {
                                ...(editingProduct.medicalUse || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.packagingLabel} ({langTag})
                        </label>
                        <input
                          type="text"
                          value={editingProduct.packaging?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              packaging: {
                                ...(editingProduct.packaging || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.storageLabel} ({langTag})
                        </label>
                        <input
                          type="text"
                          value={editingProduct.storageInstructions?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              storageInstructions: {
                                ...(editingProduct.storageInstructions || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.originLabel}</label>
                        <input
                          type="text"
                          value={editingProduct.productOrigin || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, productOrigin: e.target.value })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.registrationLabel}</label>
                        <input
                          type="text"
                          value={editingProduct.registrationInfo || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, registrationInfo: e.target.value })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                    </div>

                    {/* Image Gallery Upload */}
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[#4C6255]">{a.productImagesLabel}</label>
                      <div className="flex flex-wrap items-center gap-3">
                        {(editingProduct.images || []).map((img, i) => (
                          <div key={`${img}-${i}`} className="relative w-20 h-16 rounded border border-[#CBD8CE] overflow-hidden">
                            <img src={img} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  images: (editingProduct.images || []).filter((_, idx) => idx !== i),
                                })
                              }
                              className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded px-1 text-[10px]"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#CBD8CE] text-xs cursor-pointer hover:bg-[#F3F6F4]">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{a.uploadImage}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleFileUpload(file, (url) =>
                                  setEditingProduct((prev) =>
                                    prev ? { ...prev, images: [...(prev.images || []), url] } : prev
                                  )
                                );
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-6 text-sm">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.featured)}
                          onChange={(e) => setEditingProduct({ ...editingProduct, featured: e.target.checked })}
                        />
                        <span>{a.featuredProductCheck}</span>
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editingProduct.available !== false}
                          onChange={(e) => setEditingProduct({ ...editingProduct, available: e.target.checked })}
                        />
                        <span>{a.availableOrderCheck}</span>
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.isDemoEntry)}
                          onChange={(e) => setEditingProduct({ ...editingProduct, isDemoEntry: e.target.checked })}
                        />
                        <span>{a.demoEntryCheck}</span>
                      </label>
                      {!editingProduct.id && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#4C6255]">{a.initialStockLabel}</span>
                          <input
                            type="number"
                            value={editingProduct.initialStock ?? 0}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, initialStock: Number(e.target.value) })
                            }
                            className="w-20 border border-[#CBD8CE] rounded px-2 py-1 font-mono-num"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingProduct.id) {
                              await api.updateProduct(editingProduct.id, editingProduct);
                              notify('ok', a.toastProductUpdated);
                            } else {
                              await api.createProduct(editingProduct);
                              notify('ok', a.toastProductCreated);
                            }
                            setEditingProduct(null);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveProduct}
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">{a.thProduct}</th>
                        <th className="py-3 px-4">{a.sku}</th>
                        <th className="py-3 px-4 text-right">{a.thRetail}</th>
                        <th className="py-3 px-4 text-right">{a.thWholesale}</th>
                        <th className="py-3 px-4 text-right">{a.thStock}</th>
                        <th className="py-3 px-4">{a.status}</th>
                        <th className="py-3 px-4 text-right">{a.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAFBF9]">
                          <td className="py-3 px-4 font-medium text-[#112419]">
                            {getStrictText(p.name, language, true)}
                            {p.featured && (
                              <span className="ml-2 text-xs text-[#1D4ED8]">({a.featured})</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-num text-xs text-[#4C6255]">{p.sku}</td>
                          <td className="py-3 px-4 text-right font-mono-num">{p.retailPriceRwf.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-mono-num">
                            {p.wholesalePriceRwf !== null ? p.wholesalePriceRwf.toLocaleString() : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num">{p.totalStock}</td>
                          <td className="py-3 px-4 text-xs">{localizePublishStatus(p.status, language)}</td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(structuredClone(p))}
                              className="text-xs font-medium text-[#14532D] hover:underline"
                            >
                              {a.edit}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.deleteProduct(p.id);
                                  notify('ok', a.toastProductDeleted);
                                  await syncAll();
                                } catch (err: any) {
                                  notify('err', localizeError(err?.message, language));
                                }
                              }}
                              className="text-xs font-medium text-[#991B1B] hover:underline"
                            >
                              {a.del}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: CATEGORIES */}
            {activeTab === 'categories' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.categoriesTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCategory({
                        name: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        sortOrder: data.categories.length + 1,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addCategory}</span>
                  </button>
                </div>

                {editingCategory && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="space-y-3 text-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.categoryNameLabel} ({langTag})
                        </label>
                        <input
                          value={editingCategory.name?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingCategory({
                              ...editingCategory,
                              name: { ...(editingCategory.name || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">
                          {a.categoryDescLabel} ({langTag})
                        </label>
                        <textarea
                          rows={2}
                          value={editingCategory.description?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingCategory({
                              ...editingCategory,
                              description: {
                                ...(editingCategory.description || { en: '', rw: '', fr: '' }),
                                [formLang]: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        {a.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingCategory.id) {
                              await api.updateCategory(editingCategory.id, editingCategory);
                            } else {
                              await api.createCategory(editingCategory);
                            }
                            setEditingCategory(null);
                            notify('ok', a.toastCategorySaved);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveCategory}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.categories.map((cat) => (
                    <div key={cat.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-[#112419]">{getStrictText(cat.name, language, true)}</h3>
                        <p className="text-xs text-[#4C6255] mt-1">{getStrictText(cat.description, language)}</p>
                      </div>
                      <div className="flex items-start gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingCategory(structuredClone(cat))}
                          className="text-xs text-[#14532D] hover:underline"
                        >
                          {a.edit}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.deleteCategory(cat.id);
                              notify('ok', a.toastCategoryDeleted);
                              await syncAll();
                            } catch (err: any) {
                              notify('err', localizeError(err?.message, language));
                            }
                          }}
                          className="text-xs text-[#991B1B] hover:underline"
                        >
                          {a.del}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: ORDERS & INVOICES */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.ordersTitle}</h2>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder={a.searchOrdersPlaceholder}
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                    />
                    <select
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value)}
                      className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                    >
                      <option value="">{a.allStatuses}</option>
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {localizeOrderStatus(s, language)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={orderTypeFilter}
                      onChange={(e) => setOrderTypeFilter(e.target.value)}
                      className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                    >
                      <option value="">{a.allTypes}</option>
                      <option value="retail">{a.retailLabel}</option>
                      <option value="wholesale">{a.wholesaleLabel}</option>
                      <option value="distributor_inquiry">{a.distributorLabel}</option>
                      <option value="consultation_request">{a.consultationLabel}</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">{a.thReference}</th>
                        <th className="py-3 px-4">{a.thCustomerDelivery}</th>
                        <th className="py-3 px-4">{a.thType}</th>
                        <th className="py-3 px-4">{a.thBranch}</th>
                        <th className="py-3 px-4 text-right">{a.thTotalRwf}</th>
                        <th className="py-3 px-4">{a.thStatusNotes}</th>
                        <th className="py-3 px-4 text-right">{a.thInvoice}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-[#4C6255]">
                            {a.noOrdersFilter}
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="py-3 px-4 font-mono-num font-semibold text-[#112419] align-top">
                              {order.referenceNumber}
                              <div className="text-[11px] font-normal text-[#5B7063]">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top">
                              <div className="font-medium">{order.customerName}</div>
                              <div className="text-xs text-[#4C6255]">
                                {order.phone} · {order.district}
                              </div>
                              <div className="text-[11px] text-[#5B7063] mt-0.5">{order.deliveryLocation}</div>
                            </td>
                            <td className="py-3 px-4 text-xs align-top">
                              {localizeOrderType(order.orderType, language)} (
                              {localizeCustomerType(order.customerType, language)})
                            </td>
                            <td className="py-3 px-4 align-top">
                              <select
                                value={order.branchId}
                                onChange={async (e) => {
                                  try {
                                    await api.updateOrder(order.id, { branchId: e.target.value });
                                    notify('ok', a.toastOrderUpdated);
                                    await syncAll();
                                  } catch (err: any) {
                                    notify('err', localizeError(err?.message, language));
                                  }
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white max-w-[170px]"
                              >
                                {data.branches.map((br) => (
                                  <option key={br.id} value={br.id}>
                                    {br.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num font-semibold align-top">
                              {order.totalAmountRwf.toLocaleString()}
                            </td>
                            <td className="py-3 px-4 align-top space-y-1.5">
                              <select
                                value={order.status}
                                onChange={async (e) => {
                                  try {
                                    await api.updateOrder(order.id, { status: e.target.value });
                                    notify('ok', a.toastOrderUpdated);
                                    await syncAll();
                                  } catch (err: any) {
                                    notify('err', localizeError(err?.message, language));
                                  }
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white w-full"
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {localizeOrderStatus(s, language)}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={order.paymentStatus || 'pending'}
                                onChange={async (e) => {
                                  try {
                                    await api.updateOrder(order.id, { paymentStatus: e.target.value });
                                    notify('ok', a.toastOrderUpdated);
                                    await syncAll();
                                  } catch (err: any) {
                                    notify('err', localizeError(err?.message, language));
                                  }
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-[11px] bg-white w-full"
                              >
                                <option value="pending">{localizePaymentStatus('pending', language)}</option>
                                <option value="paid">{localizePaymentStatus('paid', language)}</option>
                                <option value="unpaid">{localizePaymentStatus('unpaid', language)}</option>
                              </select>
                              <div className="flex gap-1">
                                <input
                                  type="text"
                                  placeholder={a.internalNotePlaceholder}
                                  value={orderNotesDraft[order.id] ?? order.adminNotes ?? ''}
                                  onChange={(e) =>
                                    setOrderNotesDraft({ ...orderNotesDraft, [order.id]: e.target.value })
                                  }
                                  className="border border-[#CBD8CE] rounded px-2 py-1 text-[11px] flex-1 min-w-[110px]"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await api.updateOrder(order.id, {
                                        adminNotes: orderNotesDraft[order.id] ?? order.adminNotes ?? '',
                                      });
                                      notify('ok', a.toastOrderNoteSaved);
                                      await syncAll();
                                    } catch (err: any) {
                                      notify('err', localizeError(err?.message, language));
                                    }
                                  }}
                                  className="px-2 py-1 rounded bg-[#ECF2EE] text-[#14532D] text-[11px] font-semibold"
                                >
                                  {a.save}
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right align-top">
                              <button
                                type="button"
                                onClick={() => setInvoiceOrder(order)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>{a.thInvoice}</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {invoiceOrder && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-xl max-w-2xl w-full p-8 space-y-5">
                      <div className="flex justify-between items-start border-b border-[#DCE6DF] pb-4">
                        <div>
                          <h3 className="text-xl font-bold text-[#112419]">ISHANGI COMPANY LTD</h3>
                          <p className="text-xs text-[#4C6255]">
                            Ruhango, Rwanda · +250 785 402 252 · ishangicompony@gmail.com
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-[#4C6255]">{a.invoiceTitle}</div>
                          <div className="font-mono-num font-bold text-[#14532D]">
                            {invoiceOrder.referenceNumber}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-xs text-[#4C6255]">{a.invoiceCustomer}</div>
                          <div className="font-semibold">{invoiceOrder.customerName}</div>
                          <div>{invoiceOrder.phone}</div>
                        </div>
                        <div>
                          <div className="text-xs text-[#4C6255]">{a.invoiceDelivery}</div>
                          <div>
                            {invoiceOrder.district} {invoiceOrder.sector ? `· ${invoiceOrder.sector}` : ''}
                          </div>
                          <div>{invoiceOrder.deliveryLocation}</div>
                        </div>
                      </div>
                      <table className="w-full text-sm border-t border-b border-[#DCE6DF]">
                        <thead>
                          <tr className="text-xs text-[#4C6255] border-b border-[#E6EDE8]">
                            <th className="py-2 text-left">{a.invoiceItem}</th>
                            <th className="py-2 text-right">{a.invoiceQty}</th>
                            <th className="py-2 text-right">{a.invoiceDisc}</th>
                            <th className="py-2 text-right">{a.thTotalRwf}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6EDE8]">
                          {invoiceOrder.items.map((it) => {
                            const prod = data.products.find((p) => p.id === it.productId);
                            const label = prod ? getStrictText(prod.name, language, true) : it.productName;
                            return (
                              <tr key={it.productId}>
                                <td className="py-2">{label}</td>
                                <td className="py-2 text-right font-mono-num">{it.quantity}</td>
                                <td className="py-2 text-right font-mono-num">{it.discountPercent}%</td>
                                <td className="py-2 text-right font-mono-num">{it.lineTotalRwf.toLocaleString()}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="flex justify-between font-bold text-base">
                        <span>{a.invoiceTotalPayable}</span>
                        <span className="font-mono-num">{formatMoney(invoiceOrder.totalAmountRwf, 'RWF')}</span>
                      </div>
                      <div className="flex justify-end gap-3 no-print">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(null)}
                          className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs"
                        >
                          {a.close}
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                        >
                          {a.printInvoice}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: INVENTORY & TRANSFERS */}
            {activeTab === 'inventory' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.inventoryTitle}</h2>
                  <select
                    value={invFilterBranchId}
                    onChange={(e) => setInvFilterBranchId(e.target.value)}
                    className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                  >
                    <option value="">{a.allBranches}</option>
                    {data.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Current Per-Branch Stock Matrix */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[#E6EDE8] font-semibold text-sm text-[#112419]">
                    {a.liveStockLevels}
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F6F9F7] text-[#4C6255]">
                      <tr>
                        <th className="py-2.5 px-4">{a.sku}</th>
                        <th className="py-2.5 px-4">{a.thProduct}</th>
                        <th className="py-2.5 px-4">{a.thBranch}</th>
                        <th className="py-2.5 px-4 text-right">{a.thOnHand}</th>
                        <th className="py-2.5 px-4 text-right">{a.thMinAlert}</th>
                        <th className="py-2.5 px-4">{a.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.inventory
                        .filter((inv) => !invFilterBranchId || inv.branchId === invFilterBranchId)
                        .map((inv) => {
                          const prod = data.products.find((p) => p.id === inv.productId);
                          const br = data.branches.find((b) => b.id === inv.branchId);
                          const threshold = prod?.lowStockThreshold ?? 10;
                          const isOut = inv.quantity <= 0;
                          const isLow = inv.quantity > 0 && inv.quantity <= threshold;
                          return (
                            <tr key={inv.id} className="hover:bg-[#FAFBF9]">
                              <td className="py-2 px-4 font-mono-num text-[#5B7063]">{prod?.sku || '—'}</td>
                              <td className="py-2 px-4 font-medium text-[#112419]">
                                {prod ? getStrictText(prod.name, language, true) : inv.productId}
                              </td>
                              <td className="py-2 px-4">{br?.name || inv.branchId}</td>
                              <td className="py-2 px-4 text-right font-mono-num font-bold text-[#112419]">
                                {inv.quantity}
                              </td>
                              <td className="py-2 px-4 text-right font-mono-num text-[#5B7063]">{threshold}</td>
                              <td className="py-2 px-4">
                                {isOut ? (
                                  <span className="text-[#991B1B] font-semibold">{a.stockOut}</span>
                                ) : isLow ? (
                                  <span className="text-[#B45309] font-semibold">{a.stockLow}</span>
                                ) : (
                                  <span className="text-[#166534] font-semibold">{a.stockOk}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Adjust Stock */}
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-semibold text-[#112419]">{a.adjustStockTitle}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <select
                        value={invBranchId}
                        onChange={(e) => setInvBranchId(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={invProductId}
                        onChange={(e) => setInvProductId(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {getStrictText(p.name, language, true)}
                          </option>
                        ))}
                      </select>
                      <select
                        value={invMode}
                        onChange={(e) => setInvMode(e.target.value as any)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="addition">{a.addStockOption}</option>
                        <option value="reduction">{a.reduceStockOption}</option>
                        <option value="adjustment">{a.exactStockOption}</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={invAmount}
                        onChange={(e) => setInvAmount(Number(e.target.value))}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder={a.movementNotePlaceholder}
                      value={invNote}
                      onChange={(e) => setInvNote(e.target.value)}
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.adjustInventory({
                            branchId: invBranchId,
                            productId: invProductId,
                            mode: invMode,
                            amount: invAmount,
                            note: invNote,
                          });
                          setInvNote('');
                          notify('ok', a.toastInventoryUpdated);
                          await syncAll();
                        } catch (err: any) {
                          notify('err', localizeError(err?.message, language));
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                    >
                      {a.applyStockUpdate}
                    </button>
                  </div>

                  {/* Transfer Stock */}
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-semibold text-[#112419]">{a.transferStockTitle}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <select
                        value={txFromBranch}
                        onChange={(e) => setTxFromBranch(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {a.fromPrefix} {b.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={txToBranch}
                        onChange={(e) => setTxToBranch(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="">{a.selectDestBranch}</option>
                        {data.branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {a.toPrefix} {b.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={txProductId}
                        onChange={(e) => setTxProductId(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {getStrictText(p.name, language, true)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={txQty}
                        onChange={(e) => setTxQty(Number(e.target.value))}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder={a.transferNotePlaceholder}
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.transferInventory({
                            fromBranchId: txFromBranch,
                            toBranchId: txToBranch,
                            productId: txProductId,
                            quantity: txQty,
                            note: txNote,
                          });
                          setTxNote('');
                          notify('ok', a.toastStockTransferred);
                          await syncAll();
                        } catch (err: any) {
                          notify('err', localizeError(err?.message, language));
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
                    >
                      {a.executeTransfer}
                    </button>
                  </div>
                </div>

                {/* Movement History */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[#E6EDE8] font-semibold text-sm text-[#112419]">
                    {a.movementHistoryTitle}
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F6F9F7] text-[#4C6255]">
                      <tr>
                        <th className="py-2.5 px-4">{a.thTime}</th>
                        <th className="py-2.5 px-4">{a.thProduct}</th>
                        <th className="py-2.5 px-4">{a.thBranch}</th>
                        <th className="py-2.5 px-4">{a.thType}</th>
                        <th className="py-2.5 px-4 text-right">{a.thDelta}</th>
                        <th className="py-2.5 px-4 text-right">{a.thNewQty}</th>
                        <th className="py-2.5 px-4">{a.thNote}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.stockMovements.slice(0, 25).map((m) => {
                        const prod = data.products.find((p) => p.id === m.productId);
                        const br = data.branches.find((b) => b.id === m.branchId);
                        return (
                          <tr key={m.id}>
                            <td className="py-2 px-4 font-mono-num text-[#5B7063]">
                              {new Date(m.createdAt).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 font-medium">
                              {prod ? getStrictText(prod.name, language, true) : m.productId}
                            </td>
                            <td className="py-2 px-4">{br?.name || m.branchId}</td>
                            <td className="py-2 px-4">{localizeMovementType(m.type, a)}</td>
                            <td className="py-2 px-4 text-right font-mono-num">
                              {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                            </td>
                            <td className="py-2 px-4 text-right font-mono-num font-semibold">{m.newQty}</td>
                            <td className="py-2 px-4 text-[#4C6255]">{m.note}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 6: BRANCHES & MAP */}
            {activeTab === 'branches' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.branchesTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingBranch({
                        name: '',
                        locationName: '',
                        district: '',
                        sector: '',
                        addressDescription: '',
                        latitude: -1.9441,
                        longitude: 30.0619,
                        phone: '+250 785 402 252',
                        managerName: '',
                        openingHours: 'Mon – Sat: 08:00 – 18:00',
                        description: { en: '', rw: '', fr: '' },
                        status: 'active',
                        services: ['Retail Counter', 'Order Pickup'],
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addBranch}</span>
                  </button>
                </div>

                {editingBranch && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5">
                    <h3 className="text-lg font-semibold">
                      {editingBranch.id ? `${a.edit}: ${editingBranch.name}` : a.newBranch}
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-6 space-y-3 text-sm">
                        <input
                          placeholder={a.branchNamePlaceholder}
                          value={editingBranch.name || ''}
                          onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.provincePlaceholder}
                            value={editingBranch.province || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, province: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                          <select
                            value={editingBranch.locationType || 'branch'}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, locationType: e.target.value as any })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                          >
                            <option value="branch">{localizeLocationType('branch', language)}</option>
                            <option value="distribution">{localizeLocationType('distribution', language)}</option>
                            <option value="partner_pharmacy">{localizeLocationType('partner_pharmacy', language)}</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.districtPlaceholder}
                            value={editingBranch.district || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, district: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                          <input
                            placeholder={a.sectorPlaceholder}
                            value={editingBranch.sector || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, sector: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                        </div>
                        <input
                          placeholder={a.addressPlaceholder}
                          value={editingBranch.addressDescription || ''}
                          onChange={(e) =>
                            setEditingBranch({ ...editingBranch, addressDescription: e.target.value })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            type="number"
                            step="0.000001"
                            placeholder={a.latPlaceholder}
                            value={editingBranch.latitude ?? ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, latitude: Number(e.target.value) })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                          />
                          <input
                            type="number"
                            step="0.000001"
                            placeholder={a.lngPlaceholder}
                            value={editingBranch.longitude ?? ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, longitude: Number(e.target.value) })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.phonePlaceholder}
                            value={editingBranch.phone || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                          <input
                            placeholder={a.managerPlaceholder}
                            value={editingBranch.managerName || ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, managerName: e.target.value })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.hoursPlaceholder}
                            value={editingBranch.openingHours || ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, openingHours: e.target.value })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                          <select
                            value={editingBranch.status || 'active'}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, status: e.target.value as any })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                          >
                            <option value="active">{a.active}</option>
                            <option value="inactive">{a.inactive}</option>
                          </select>
                        </div>
                      </div>

                      <div className="lg:col-span-6">
                        <BranchMap
                          branches={data.branches}
                          selectedBranchId={editingBranch.id || null}
                          pickerMode
                          pickedCoords={
                            editingBranch.latitude !== undefined && editingBranch.longitude !== undefined
                              ? { lat: editingBranch.latitude, lng: editingBranch.longitude }
                              : null
                          }
                          onPickCoords={(lat, lng) =>
                            setEditingBranch({ ...editingBranch, latitude: lat, longitude: lng })
                          }
                          heightClass="h-[300px]"
                          language={language}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingBranch(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        {a.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingBranch.id) {
                              await api.updateBranch(editingBranch.id, editingBranch);
                            } else {
                              await api.createBranch(editingBranch);
                            }
                            setEditingBranch(null);
                            notify('ok', a.toastBranchSaved);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveBranch}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.branches.map((b) => (
                    <div key={b.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-[#112419] flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#14532D]" />
                            <span>{b.name}</span>
                          </div>
                          <div className="text-xs text-[#4C6255]">
                            {b.district} {b.sector ? `· ${b.sector}` : ''} · {localizePublishStatus(b.status, language)}
                          </div>
                        </div>
                        <div className="flex gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingBranch(structuredClone(b))}
                            className="text-[#14532D] hover:underline"
                          >
                            {a.edit}
                          </button>
                          {!b.isHeadquarters && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.deleteBranch(b.id);
                                  notify('ok', a.toastBranchDeleted);
                                  await syncAll();
                                } catch (err: any) {
                                  notify('err', localizeError(err?.message, language));
                                }
                              }}
                              className="text-[#991B1B] hover:underline"
                            >
                              {a.del}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="text-xs text-[#364A3E]">{b.addressDescription}</div>
                      <div className="text-xs font-mono-num text-[#5B7063]">
                        GPS: {b.latitude}, {b.longitude} · {a.managerPrefix} {b.managerName}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 7: WHOLESALE DISCOUNTS */}
            {activeTab === 'discounts' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.discountsTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDiscount({
                        name: { en: '', rw: '', fr: '' },
                        active: true,
                        minQuantity: 5,
                        maxQuantity: null,
                        discountPercent: 20,
                        productId: null,
                        categoryId: null,
                        customerType: 'all',
                        minOrderAmountRwf: 0,
                        startDate: null,
                        endDate: null,
                        priority: 15,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addDiscountRule}</span>
                  </button>
                </div>

                {editingDiscount && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4 text-sm">
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        placeholder={`${a.ruleNamePlaceholder} (${langTag}) *`}
                        value={editingDiscount.name?.[formLang] || ''}
                        onChange={(e) =>
                          setEditingDiscount({
                            ...editingDiscount,
                            name: { ...(editingDiscount.name || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        type="number"
                        placeholder={a.minQtyPlaceholder}
                        value={editingDiscount.minQuantity ?? 1}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, minQuantity: Number(e.target.value) })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                      <input
                        type="number"
                        placeholder={a.maxQtyPlaceholder}
                        value={editingDiscount.maxQuantity ?? ''}
                        onChange={(e) =>
                          setEditingDiscount({
                            ...editingDiscount,
                            maxQuantity: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                      <input
                        type="number"
                        placeholder={a.discountPctPlaceholder}
                        value={editingDiscount.discountPercent ?? 0}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, discountPercent: Number(e.target.value) })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                      <select
                        value={editingDiscount.customerType || 'all'}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, customerType: e.target.value as any })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="all">{localizeCustomerType('all', language)}</option>
                        <option value="retail">{localizeCustomerType('retail', language)}</option>
                        <option value="wholesale">{localizeCustomerType('wholesale', language)}</option>
                        <option value="distributor">{localizeCustomerType('distributor', language)}</option>
                        <option value="pharmacy">{localizeCustomerType('pharmacy', language)}</option>
                      </select>
                      <select
                        value={editingDiscount.categoryId || ''}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, categoryId: e.target.value || null })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="">{a.allCategories}</option>
                        {data.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getStrictText(c.name, language, true)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingDiscount(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        {a.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingDiscount.id) {
                              await api.updateDiscount(editingDiscount.id, editingDiscount);
                            } else {
                              await api.createDiscount(editingDiscount);
                            }
                            setEditingDiscount(null);
                            notify('ok', a.toastDiscountSaved);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveRule}
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#DCE6DF] rounded-xl divide-y divide-[#E6EDE8]">
                  {data.discountRules.map((rule) => (
                    <div key={rule.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                      <div>
                        <div className="font-semibold text-[#112419]">{getStrictText(rule.name, language, true)}</div>
                        <div className="text-xs text-[#4C6255] font-mono-num">
                          {a.qtyLabel} {rule.minQuantity}–{rule.maxQuantity ?? '∞'} · {rule.discountPercent}% {a.offLabel}{' '}
                          · {a.targetLabel} {localizeCustomerType(rule.customerType, language)} ·{' '}
                          {rule.active ? a.active : a.paused}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.updateDiscount(rule.id, { active: !rule.active });
                            await syncAll();
                          }}
                          className="text-[#1D4ED8] hover:underline"
                        >
                          {rule.active ? a.pause : a.activate}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDiscount(structuredClone(rule))}
                          className="text-[#14532D] hover:underline"
                        >
                          {a.edit}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteDiscount(rule.id);
                            notify('ok', a.toastDiscountDeleted);
                            await syncAll();
                          }}
                          className="text-[#991B1B] hover:underline"
                        >
                          {a.del}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 8: TESTIMONIALS */}
            {activeTab === 'testimonials' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.testimonialsTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingTestimonial({
                        customerName: '',
                        title: { en: '', rw: '', fr: '' },
                        content: { en: '', rw: '', fr: '' },
                        type: 'written',
                        videoUrl: '',
                        imageUrl: '',
                        location: 'Ruhango, Rwanda',
                        date: new Date().toISOString().slice(0, 10),
                        status: 'published',
                        consentVerified: true,
                        isDemoEntry: false,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addTestimonial}</span>
                  </button>
                </div>

                {editingTestimonial && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4 text-sm">
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        placeholder={a.customerDisplayName}
                        value={editingTestimonial.customerName || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, customerName: e.target.value })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder={`${a.testimonialTitleLabel} (${langTag})`}
                        value={editingTestimonial.title?.[formLang] || ''}
                        onChange={(e) =>
                          setEditingTestimonial({
                            ...editingTestimonial,
                            title: { ...(editingTestimonial.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <select
                        value={editingTestimonial.type || 'written'}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, type: e.target.value as any })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="written">{a.typeWritten}</option>
                        <option value="photo">{a.typePhoto}</option>
                        <option value="video">{a.typeVideo}</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      placeholder={`${a.testimonialContentLabel} (${langTag})`}
                      value={editingTestimonial.content?.[formLang] || ''}
                      onChange={(e) =>
                        setEditingTestimonial({
                          ...editingTestimonial,
                          content: {
                            ...(editingTestimonial.content || { en: '', rw: '', fr: '' }),
                            [formLang]: e.target.value,
                          },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        placeholder={a.videoUrlPlaceholder}
                        value={editingTestimonial.videoUrl || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, videoUrl: e.target.value })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder={a.locationPlaceholder}
                        value={editingTestimonial.location || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, location: e.target.value })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(editingTestimonial.consentVerified)}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, consentVerified: e.target.checked })
                        }
                      />
                      <span>{a.consentVerifiedLabel}</span>
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTestimonial(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        {a.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingTestimonial.id) {
                              await api.updateTestimonial(editingTestimonial.id, editingTestimonial);
                            } else {
                              await api.createTestimonial(editingTestimonial);
                            }
                            setEditingTestimonial(null);
                            notify('ok', a.toastTestimonialSaved);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveTestimonial}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.testimonials.map((item) => (
                    <div key={item.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
                      <div className="flex justify-between">
                        <div className="font-semibold text-[#112419]">
                          {item.title[language]?.trim() || item.customerName}
                        </div>
                        <div className="flex gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingTestimonial(structuredClone(item))}
                            className="text-[#14532D] hover:underline"
                          >
                            {a.edit}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteTestimonial(item.id);
                              notify('ok', a.toastTestimonialDeleted);
                              await syncAll();
                            }}
                            className="text-[#991B1B] hover:underline"
                          >
                            {a.del}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#4C6255]">{getStrictText(item.content, language)}</p>
                      <div className="text-[11px] text-[#5B7063]">
                        {item.customerName} · {item.location} · {localizePublishStatus(item.status, language)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 9: INQUIRIES */}
            {activeTab === 'inquiries' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#112419]">{a.inquiriesTitle}</h2>
                {data.inquiries.length === 0 ? (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-10 text-center text-sm text-[#4C6255]">
                    {a.noInquiriesYet}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.inquiries.map((inq) => {
                      const replyVal = inquiryReplies[inq.id] ?? inq.adminReply ?? '';
                      return (
                        <div key={inq.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3">
                          <div className="flex flex-wrap justify-between gap-2">
                            <div>
                              <div className="font-semibold text-[#112419]">{inq.fullName}</div>
                              <div className="text-xs text-[#4C6255]">
                                {inq.phone} {inq.email ? `· ${inq.email}` : ''} ·{' '}
                                {localizeInquiryCategory(inq.category, language)} · {a.preferLabel}{' '}
                                {localizeContactMethod(inq.preferredResponse, language)}
                              </div>
                            </div>
                            <select
                              value={inq.status}
                              onChange={async (e) => {
                                await api.updateInquiry(inq.id, { status: e.target.value });
                                notify('ok', a.toastInquiryUpdated);
                                await syncAll();
                              }}
                              className="border border-[#CBD8CE] rounded-lg px-2.5 py-1 text-xs bg-white"
                            >
                              <option value="new">{localizeInquiryStatus('new', language)}</option>
                              <option value="in_review">{localizeInquiryStatus('in_review', language)}</option>
                              <option value="responded">{localizeInquiryStatus('responded', language)}</option>
                              <option value="closed">{localizeInquiryStatus('closed', language)}</option>
                            </select>
                          </div>
                          <p className="text-sm text-[#364A3E] bg-[#FAFBF9] p-3 rounded-lg border border-[#E6EDE8]">
                            {inq.message}
                          </p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              placeholder={a.replyPlaceholder}
                              value={replyVal}
                              onChange={(e) =>
                                setInquiryReplies({ ...inquiryReplies, [inq.id]: e.target.value })
                              }
                              className="flex-1 border border-[#CBD8CE] rounded-lg px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.updateInquiry(inq.id, {
                                    adminReply: replyVal,
                                    status: inq.status === 'new' ? 'responded' : inq.status,
                                  });
                                  notify('ok', a.toastInquiryReplySaved);
                                  await syncAll();
                                } catch (err: any) {
                                  notify('err', localizeError(err?.message, language));
                                }
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold shrink-0"
                            >
                              {a.saveReply}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 10: WEBSITE CMS */}
            {activeTab === 'content' && cmsDraft && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.cmsTitle}</h2>
                  <div className="flex items-center gap-3">
                    <LanguageSegmented value={cmsLang} onChange={setCmsLang} />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.updateSiteContent(cmsDraft);
                          notify('ok', a.toastCmsPublished);
                          await syncAll();
                        } catch (err: any) {
                          notify('err', localizeError(err?.message, language));
                        }
                      }}
                      className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                    >
                      {a.publishCms}
                    </button>
                  </div>
                </div>

                {/* Homepage Hero Background Image Manager */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4 text-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-[#112419]">{a.heroBgSectionTitle}</h3>
                      <p className="text-xs text-[#4C6255] mt-0.5">{a.heroBgSectionDesc}</p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#14532D] text-[#14532D] text-xs font-semibold cursor-pointer hover:bg-[#ECF2EE] shrink-0">
                      <Upload className="w-4 h-4" />
                      <span>{a.uploadHeroBg}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            handleFileUpload(f, (url) => setCmsDraft({ ...cmsDraft, heroImage: url }));
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-5 relative h-36 rounded-xl overflow-hidden border border-[#DCE6DF] bg-[#ECF2EE]">
                      {cmsDraft.heroImage && (
                        <img
                          src={cmsDraft.heroImage}
                          alt={a.heroBgSectionTitle}
                          className="w-full h-full object-cover blur-[4px] scale-105 opacity-45"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-br from-white/85 via-[#ECF2EE]/75 to-[#EFF6FF]/85 flex items-center justify-center p-3 text-center">
                        <span className="text-xs font-semibold text-[#14532D]">ISHANGI COMPANY LTD</span>
                      </div>
                    </div>
                    <div className="md:col-span-7">
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.heroBgUrlLabel}</label>
                      <input
                        type="text"
                        value={cmsDraft.heroImage || ''}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, heroImage: e.target.value })}
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                  </div>
                </div>

                {/* Company Contact & Multilingual Copy */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.directorNameLabel}</label>
                      <input
                        value={cmsDraft.directorName}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, directorName: e.target.value })}
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.phoneWhatsappLabel}</label>
                      <input
                        value={cmsDraft.phone}
                        onChange={(e) =>
                          setCmsDraft({ ...cmsDraft, phone: e.target.value, whatsapp: e.target.value })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">{a.emailLabel}</label>
                      <input
                        value={cmsDraft.email}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, email: e.target.value })}
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      {a.sloganLabel} ({cmsLang.toUpperCase()})
                    </label>
                    <input
                      value={cmsDraft.slogan?.[cmsLang] || ''}
                      onChange={(e) =>
                        setCmsDraft({
                          ...cmsDraft,
                          slogan: { ...(cmsDraft.slogan || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[#4C6255]">
                        {a.announcementBarLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs text-[#112419]">
                        <input
                          type="checkbox"
                          checked={cmsDraft.announcementEnabled}
                          onChange={(e) =>
                            setCmsDraft({ ...cmsDraft, announcementEnabled: e.target.checked })
                          }
                        />
                        <span>{a.showAnnouncementBar}</span>
                      </label>
                    </div>
                    <input
                      value={cmsDraft.announcement[cmsLang]}
                      onChange={(e) =>
                        setCmsDraft({
                          ...cmsDraft,
                          announcement: { ...cmsDraft.announcement, [cmsLang]: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.heroHeadlineLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.heroHeadline[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            heroHeadline: { ...cmsDraft.heroHeadline, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.heroSubheadlineLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.heroSubheadline[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            heroSubheadline: { ...cmsDraft.heroSubheadline, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.aboutHistoryLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={3}
                        value={cmsDraft.aboutHistory[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutHistory: { ...cmsDraft.aboutHistory, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.companyProfileLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={3}
                        value={cmsDraft.companyProfile[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            companyProfile: { ...cmsDraft.companyProfile, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.missionLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={3}
                        value={cmsDraft.aboutMission[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutMission: { ...cmsDraft.aboutMission, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.visionLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={3}
                        value={cmsDraft.aboutVision[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutVision: { ...cmsDraft.aboutVision, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.valuesLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.aboutValues[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutValues: { ...cmsDraft.aboutValues, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.qualityLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.qualityCommitment[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            qualityCommitment: { ...cmsDraft.qualityCommitment, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.herbalApproachLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.herbalApproach[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            herbalApproach: { ...cmsDraft.herbalApproach, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">
                        {a.distributionLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.distributionNetwork[cmsLang]}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            distributionNetwork: { ...cmsDraft.distributionNetwork, [cmsLang]: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(['facebook', 'instagram', 'youtube'] as const).map((net) => (
                      <div key={net}>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1 capitalize">
                          {net} URL
                        </label>
                        <input
                          value={cmsDraft.socialLinks[net]}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              socialLinks: { ...cmsDraft.socialLinks, [net]: e.target.value },
                            })
                          }
                          placeholder="https://..."
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* FAQ Editor */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4 text-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-[#112419]">
                      {a.faqHeading} ({cmsLang.toUpperCase()})
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setCmsDraft({
                          ...cmsDraft,
                          faqs: [
                            ...cmsDraft.faqs,
                            {
                              id: `faq-${Date.now()}`,
                              question: { en: '', rw: '', fr: '' },
                              answer: { en: '', rw: '', fr: '' },
                              sortOrder: cmsDraft.faqs.length + 1,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECF2EE] text-[#14532D] text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{a.addFaq}</span>
                    </button>
                  </div>
                  <div className="space-y-3">
                    {cmsDraft.faqs.map((faq, idx) => (
                      <div key={faq.id} className="p-4 rounded-lg border border-[#E6EDE8] bg-[#FAFBF9] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            placeholder={`${a.questionPlaceholder} (${cmsLang.toUpperCase()})`}
                            value={faq.question[cmsLang]}
                            onChange={(e) => {
                              const next = [...cmsDraft.faqs];
                              next[idx] = {
                                ...faq,
                                question: { ...faq.question, [cmsLang]: e.target.value },
                              };
                              setCmsDraft({ ...cmsDraft, faqs: next });
                            }}
                            className="flex-1 border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 font-medium"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCmsDraft({
                                ...cmsDraft,
                                faqs: cmsDraft.faqs.filter((f) => f.id !== faq.id),
                              })
                            }
                            className="text-xs text-[#991B1B] hover:underline px-2"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          placeholder={`${a.answerPlaceholder} (${cmsLang.toUpperCase()})`}
                          value={faq.answer[cmsLang]}
                          onChange={(e) => {
                            const next = [...cmsDraft.faqs];
                            next[idx] = {
                              ...faq,
                              answer: { ...faq.answer, [cmsLang]: e.target.value },
                            };
                            setCmsDraft({ ...cmsDraft, faqs: next });
                          }}
                          className="w-full border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Policies & Medical Disclaimer */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4 text-sm">
                  <h3 className="text-base font-semibold text-[#112419]">
                    {a.policiesHeading} ({cmsLang.toUpperCase()})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(
                      [
                        ['privacy', a.policyPrivacy],
                        ['terms', a.policyTerms],
                        ['shipping', a.policyShipping],
                        ['returns', a.policyReturns],
                        ['medicalDisclaimer', a.policyMedical],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key} className={key === 'medicalDisclaimer' ? 'md:col-span-2' : ''}>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">{label}</label>
                        <textarea
                          rows={3}
                          value={cmsDraft.policies[key][cmsLang]}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              policies: {
                                ...cmsDraft.policies,
                                [key]: { ...cmsDraft.policies[key], [cmsLang]: e.target.value },
                              },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: DOCTORS DIRECTORY */}
            {activeTab === 'doctors' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.doctorsTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDoctor({
                        fullName: '',
                        specialty: { en: '', rw: '', fr: '' },
                        qualifications: '',
                        bio: { en: '', rw: '', fr: '' },
                        services: ['Medical Consultation', 'Herbal Guidance'],
                        consultationFeeRwf: 0,
                        availability: 'Mon – Sat · 08:30 – 17:00',
                        phone: '+250 785 402 252',
                        email: 'ishangicompony@gmail.com',
                        photoUrl: '/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg',
                        status: 'active',
                        featured: true,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addDoctor}</span>
                  </button>
                </div>

                {editingDoctor && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4 text-sm">
                    <h3 className="text-lg font-semibold">
                      {editingDoctor.id ? `${a.editDoctor}: ${editingDoctor.fullName}` : a.addDoctorProfile}
                    </h3>
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        placeholder={a.doctorFullName}
                        value={editingDoctor.fullName || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, fullName: e.target.value })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder={a.qualificationsLabel}
                        value={editingDoctor.qualifications || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, qualifications: e.target.value })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder={`${a.specialtyLabel} (${langTag})`}
                        value={editingDoctor.specialty?.[formLang] || ''}
                        onChange={(e) =>
                          setEditingDoctor({
                            ...editingDoctor,
                            specialty: {
                              ...(editingDoctor.specialty || { en: '', rw: '', fr: '' }),
                              [formLang]: e.target.value,
                            },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder={a.phonePlaceholder}
                        value={editingDoctor.phone || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, phone: e.target.value })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder={a.availabilityLabel}
                        value={editingDoctor.availability || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, availability: e.target.value })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        type="number"
                        placeholder={a.feePlaceholder}
                        value={editingDoctor.consultationFeeRwf ?? ''}
                        onChange={(e) =>
                          setEditingDoctor({
                            ...editingDoctor,
                            consultationFeeRwf: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                      <label className="inline-flex items-center gap-2 border border-[#CBD8CE] rounded-lg px-3 py-2 cursor-pointer md:col-span-2">
                        <Upload className="w-4 h-4 text-[#14532D]" />
                        <span className="text-xs">{a.uploadDoctorPhoto}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) => setEditingDoctor({ ...editingDoctor, photoUrl: url }));
                            }
                          }}
                        />
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      placeholder={`${a.bioLabel} (${langTag})`}
                      value={editingDoctor.bio?.[formLang] || ''}
                      onChange={(e) =>
                        setEditingDoctor({
                          ...editingDoctor,
                          bio: { ...(editingDoctor.bio || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingDoctor.id) {
                              await api.updateDoctor(editingDoctor.id, editingDoctor);
                            } else {
                              await api.createDoctor(editingDoctor);
                            }
                            setEditingDoctor(null);
                            notify('ok', a.toastDoctorSaved);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveDoctor}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDoctor(null)}
                        className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs"
                      >
                        {a.cancel}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.doctors.map((doc) => (
                    <div key={doc.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img src={doc.photoUrl} alt={doc.fullName} className="w-12 h-12 rounded-lg object-cover border" />
                          <div>
                            <div className="font-semibold text-[#112419]">{doc.fullName}</div>
                            <div className="text-xs text-[#0284C7]">{getStrictText(doc.specialty, language, true)}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteDoctor(doc.id);
                            await syncAll();
                          }}
                          className="text-red-700 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-xs text-[#4C6255]">
                        {doc.availability} · {doc.phone}
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingDoctor(structuredClone(doc))}
                        className="text-xs font-semibold text-[#14532D] hover:underline"
                      >
                        {a.editDoctor}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: APPOINTMENTS */}
            {activeTab === 'appointments' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.appointmentsTitle}</h2>
                  <select
                    value={appointmentStatusFilter}
                    onChange={(e) => setAppointmentStatusFilter(e.target.value)}
                    className="border border-[#CBD8CE] rounded-lg px-3 py-2 text-xs bg-white"
                  >
                    <option value="">{a.allStatuses}</option>
                    {APPOINTMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {localizeAppointmentStatus(s, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">{a.thReference}</th>
                        <th className="py-3 px-4">{a.thPatient}</th>
                        <th className="py-3 px-4">{a.thDoctorService}</th>
                        <th className="py-3 px-4">{a.thDateTime}</th>
                        <th className="py-3 px-4">{a.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.appointments
                        .filter((apt) => !appointmentStatusFilter || apt.status === appointmentStatusFilter)
                        .map((apt) => (
                          <tr key={apt.id}>
                            <td className="py-3 px-4 font-mono-num font-semibold text-[#14532D]">
                              {apt.referenceNumber}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#112419]">{apt.patientName}</div>
                              <div className="text-xs text-[#4C6255] font-mono-num">{apt.phone}</div>
                              {apt.concern && <div className="text-xs text-[#364A3E] mt-1">{apt.concern}</div>}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <div className="font-semibold">{apt.doctorName}</div>
                              <div className="text-[#4C6255]">{localizeServiceName(apt.serviceName, language)}</div>
                            </td>
                            <td className="py-3 px-4 text-xs font-mono-num">
                              {apt.preferredDate} · {apt.preferredTime}
                            </td>
                            <td className="py-3 px-4">
                              <select
                                value={apt.status}
                                onChange={async (e) => {
                                  await api.updateAppointment(apt.id, { status: e.target.value });
                                  notify('ok', a.toastAppointmentUpdated);
                                  await syncAll();
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white"
                              >
                                {APPOINTMENT_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {localizeAppointmentStatus(s, language)}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB: WHOLESALE PARTNERS */}
            {activeTab === 'wholesale' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#112419]">{a.wholesaleTitle}</h2>
                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">{a.thBusiness}</th>
                        <th className="py-3 px-4">{a.thContact}</th>
                        <th className="py-3 px-4">{a.thLocation}</th>
                        <th className="py-3 px-4">{a.thDiscountPct}</th>
                        <th className="py-3 px-4">{a.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.wholesalePartners.map((wp) => (
                        <tr key={wp.id}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#112419]">{wp.businessName}</div>
                            <div className="text-xs text-[#0284C7]">{localizeBusinessType(wp.businessType, language)}</div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div>{wp.contactPerson}</div>
                            <div className="font-mono-num text-[#4C6255]">{wp.phone}</div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {localizeProvince(wp.province, language)} · {wp.district}
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              min={0}
                              max={80}
                              defaultValue={wp.customDiscountPercent}
                              onBlur={async (e) => {
                                await api.updateWholesalePartner(wp.id, {
                                  customDiscountPercent: Number(e.target.value) || 0,
                                });
                                notify('ok', a.toastPartnerUpdated);
                                await syncAll();
                              }}
                              className="w-20 border border-[#CBD8CE] rounded px-2 py-1 text-xs font-mono-num"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={wp.status}
                              onChange={async (e) => {
                                await api.updateWholesalePartner(wp.id, { status: e.target.value });
                                notify('ok', a.toastPartnerUpdated);
                                await syncAll();
                              }}
                              className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white"
                            >
                              <option value="pending">{localizePartnerStatus('pending', language)}</option>
                              <option value="approved">{localizePartnerStatus('approved', language)}</option>
                              <option value="suspended">{localizePartnerStatus('suspended', language)}</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB: NEWS & UNLIMITED VIDEOS */}
            {activeTab === 'media' && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-semibold text-[#112419]">{a.mediaTitle}</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingVideo({
                          title: { rw: '', en: '', fr: '' },
                          description: { rw: '', en: '', fr: '' },
                          category: 'healthcare_education',
                          sourceType: 'youtube',
                          videoUrl: '',
                          thumbnailUrl: '/src/assets/images/hero_botanical_wellness_1795306366749.jpg',
                          featured: true,
                          status: 'published',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{a.addVideo}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingNews({
                          title: { rw: '', en: '', fr: '' },
                          summary: { rw: '', en: '', fr: '' },
                          content: { rw: '', en: '', fr: '' },
                          category: 'Healthcare',
                          imageUrl: '/src/assets/images/about_botanical_craft_1795306366548.jpg',
                          status: 'published',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{a.publishNews}</span>
                    </button>
                  </div>
                </div>

                {editingVideo && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4 text-sm">
                    <h3 className="text-lg font-semibold">{a.addEditVideoHeading}</h3>
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        placeholder={`${a.videoTitleLabel} (${langTag}) *`}
                        value={editingVideo.title?.[formLang] || ''}
                        onChange={(e) =>
                          setEditingVideo({
                            ...editingVideo,
                            title: { ...(editingVideo.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 md:col-span-2"
                      />
                      <select
                        value={editingVideo.category || 'healthcare_education'}
                        onChange={(e) => setEditingVideo({ ...editingVideo, category: e.target.value as any })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="healthcare_education">{localizeVideoCategory('healthcare_education', language)}</option>
                        <option value="medicine_info">{localizeVideoCategory('medicine_info', language)}</option>
                        <option value="doctor_interview">{localizeVideoCategory('doctor_interview', language)}</option>
                        <option value="medical_advice">{localizeVideoCategory('medical_advice', language)}</option>
                        <option value="herbal_info">{localizeVideoCategory('herbal_info', language)}</option>
                        <option value="company_activity">{localizeVideoCategory('company_activity', language)}</option>
                      </select>
                      <select
                        value={editingVideo.sourceType || 'youtube'}
                        onChange={(e) => setEditingVideo({ ...editingVideo, sourceType: e.target.value as any })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="youtube">{a.srcYoutube}</option>
                        <option value="vimeo">{a.srcVimeo}</option>
                        <option value="upload">{a.srcUpload}</option>
                      </select>
                      <input
                        placeholder={a.videoUrlLabel}
                        value={editingVideo.videoUrl || ''}
                        onChange={(e) => setEditingVideo({ ...editingVideo, videoUrl: e.target.value })}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <label className="inline-flex items-center gap-2 border border-[#CBD8CE] rounded-lg px-3 py-2 cursor-pointer">
                        <Upload className="w-4 h-4 text-[#0284C7]" />
                        <span className="text-xs">{videoUploading ? a.uploadingVideo : a.uploadVideoFile}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setVideoUploading(true);
                            const r = new FileReader();
                            r.onload = async () => {
                              try {
                                const res = await api.uploadVideo(String(r.result || ''));
                                setEditingVideo((prev) =>
                                  prev ? { ...prev, sourceType: 'upload', videoUrl: res.url } : prev
                                );
                                notify('ok', a.toastVideoUploaded);
                              } catch (err: any) {
                                notify('err', localizeError(err?.message, language));
                              } finally {
                                setVideoUploading(false);
                              }
                            };
                            r.readAsDataURL(f);
                          }}
                        />
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      placeholder={`${a.videoDescLabel} (${langTag})`}
                      value={editingVideo.description?.[formLang] || ''}
                      onChange={(e) =>
                        setEditingVideo({
                          ...editingVideo,
                          description: {
                            ...(editingVideo.description || { en: '', rw: '', fr: '' }),
                            [formLang]: e.target.value,
                          },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.createVideo(editingVideo);
                            setEditingVideo(null);
                            notify('ok', a.toastVideoPublished);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        {a.saveVideo}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingVideo(null)}
                        className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs"
                      >
                        {a.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {editingNews && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4 text-sm">
                    <h3 className="text-lg font-semibold">{a.publishNewsHeading}</h3>
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <input
                      placeholder={`${a.newsTitleLabel} (${langTag}) *`}
                      value={editingNews.title?.[formLang] || ''}
                      onChange={(e) =>
                        setEditingNews({
                          ...editingNews,
                          title: { ...(editingNews.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <textarea
                      rows={2}
                      placeholder={`${a.newsSummaryLabel} (${langTag})`}
                      value={editingNews.summary?.[formLang] || ''}
                      onChange={(e) =>
                        setEditingNews({
                          ...editingNews,
                          summary: { ...(editingNews.summary || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <textarea
                      rows={4}
                      placeholder={`${a.newsContentLabel} (${langTag})`}
                      value={editingNews.content?.[formLang] || ''}
                      onChange={(e) =>
                        setEditingNews({
                          ...editingNews,
                          content: { ...(editingNews.content || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.createNews(editingNews);
                            setEditingNews(null);
                            notify('ok', a.toastNewsPublished);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold"
                      >
                        {a.publishArticle}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNews(null)}
                        className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs"
                      >
                        {a.cancel}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.videos.map((v) => (
                    <div key={v.id} className="bg-white border border-[#DCE6DF] rounded-xl p-4 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-semibold text-sm text-[#112419]">
                          {getStrictText(v.title, language, true)}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteVideo(v.id);
                            await syncAll();
                          }}
                          className="text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-xs text-[#0284C7]">
                        {v.sourceType.toUpperCase()} · {localizeVideoCategory(v.category, language)}
                      </div>
                    </div>
                  ))}
                  {data.news.map((n) => (
                    <div key={n.id} className="bg-white border border-[#DCE6DF] rounded-xl p-4 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-semibold text-sm text-[#112419]">
                          {getStrictText(n.title, language, true)}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteNews(n.id);
                            await syncAll();
                          }}
                          className="text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-xs text-[#4C6255]">
                        {a.newsLabel} · {n.publishedAt}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: CUSTOMERS DIRECTORY */}
            {activeTab === 'customers' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#112419]">{a.customersTitle}</h2>
                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">{a.thCustomer}</th>
                        <th className="py-3 px-4">{a.thContact}</th>
                        <th className="py-3 px-4">{a.thAccountType}</th>
                        <th className="py-3 px-4">{a.thJoined}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.users
                        .filter((u) => u.role === 'Customer' || u.role === 'Wholesale Customer')
                        .map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 px-4 font-semibold">{u.name}</td>
                            <td className="py-3 px-4 text-xs text-[#4C6255]">
                              {u.email} {u.phone ? `· ${u.phone}` : ''}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#0284C7] font-semibold">
                              {localizeAdminRole(u.role, language)}
                            </td>
                            <td className="py-3 px-4 text-xs font-mono-num">{u.createdAt.slice(0, 10)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 11: USERS, RBAC & AUDIT LOGS */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#112419]">{a.usersTitle}</h2>

                <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#112419]">
                    <Shield className="w-4 h-4 text-[#14532D]" />
                    <span>{a.addStaffTitle}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-sm">
                    <input
                      placeholder={a.fullName}
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <input
                      placeholder={a.emailLabel}
                      type="email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value as AdminRole)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {localizeAdminRole(r, language)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newUserBranchId}
                      onChange={(e) => setNewUserBranchId(e.target.value)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                    >
                      <option value="">{a.allBranches}</option>
                      {data.branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder={a.passwordMin8}
                      type="password"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.createAdminUser({
                          name: newUserName,
                          email: newUserEmail,
                          role: newUserRole,
                          branchId: newUserBranchId || null,
                          password: newUserPassword,
                        });
                        setNewUserName('');
                        setNewUserEmail('');
                        setNewUserPassword('');
                        notify('ok', a.toastUserCreated);
                        await syncAll();
                      } catch (err: any) {
                        notify('err', localizeError(err?.message, language));
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    {a.createStaffAccount}
                  </button>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-2.5 px-4">{a.thName}</th>
                        <th className="py-2.5 px-4">{a.thEmail}</th>
                        <th className="py-2.5 px-4">{a.thRole}</th>
                        <th className="py-2.5 px-4">{a.thAssignedBranch}</th>
                        <th className="py-2.5 px-4">{a.status}</th>
                        <th className="py-2.5 px-4 text-right">{a.thAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.users
                        .filter((u) => u.role !== 'Customer' && u.role !== 'Wholesale Customer')
                        .map((u) => (
                          <tr key={u.id}>
                            <td className="py-2.5 px-4 font-medium">{u.name}</td>
                            <td className="py-2.5 px-4 text-xs text-[#4C6255]">{u.email}</td>
                            <td className="py-2.5 px-4 text-xs">
                              <select
                                value={u.role}
                                onChange={async (e) => {
                                  try {
                                    await api.updateAdminUser(u.id, { role: e.target.value });
                                    notify('ok', a.toastUserUpdated);
                                    await syncAll();
                                  } catch (err: any) {
                                    notify('err', localizeError(err?.message, language));
                                  }
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white"
                              >
                                {ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {localizeAdminRole(r, language)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <select
                                value={u.branchId || ''}
                                onChange={async (e) => {
                                  try {
                                    await api.updateAdminUser(u.id, { branchId: e.target.value || null });
                                    notify('ok', a.toastUserUpdated);
                                    await syncAll();
                                  } catch (err: any) {
                                    notify('err', localizeError(err?.message, language));
                                  }
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white"
                              >
                                <option value="">{a.allBranches}</option>
                                {data.branches.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-4 text-xs">{u.active ? a.active : a.suspended}</td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.updateAdminUser(u.id, { active: !u.active });
                                  await syncAll();
                                }}
                                className="text-xs text-[#1D4ED8] hover:underline"
                              >
                                {u.active ? a.suspend : a.activate}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[#E6EDE8] font-semibold text-sm text-[#112419]">
                    {a.auditLogTitle}
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F6F9F7] text-[#4C6255]">
                      <tr>
                        <th className="py-2 px-4">{a.thTimestamp}</th>
                        <th className="py-2 px-4">{a.thActor}</th>
                        <th className="py-2 px-4">{a.thAction}</th>
                        <th className="py-2 px-4">{a.thDetails}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.auditLogs.slice(0, 30).map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 px-4 font-mono-num text-[#5B7063]">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2 px-4 font-medium">
                            {log.actorName} ({localizeAdminRole(log.actorRole, language)})
                          </td>
                          <td className="py-2 px-4 font-mono-num">{log.action}</td>
                          <td className="py-2 px-4 text-[#4C6255]">{log.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
