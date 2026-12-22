import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  FolderTree,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Newspaper,
  Package,
  Percent,
  Plus,
  Printer,
  Quote,
  Radio,
  Search,
  Shield,
  Stethoscope,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  AdminRole,
  Appointment,
  AppointmentStatus,
  AuditLog,
  Branch,
  Category,
  CertificateRecord,
  DiscountRule,
  Doctor,
  GalleryItem,
  GroupActivityItem,
  GroupMediaProgram,
  Inquiry,
  Language,
  NewsPost,
  Order,
  OrderStatus,
  Product,
  Promotion,
  PublicAdminUser,
  SiteContent,
  StockMovement,
  Testimonial,
  TrainingProgram,
  TrainingRegistration,
  TrainingSchedule,
  VideoItem,
  WholesalePartner,
} from '../types.ts';
import { api, getAuthToken, setAuthToken } from '../lib/api.ts';
import { getGroupWebsiteHref } from '../lib/siteUrls.ts';
import { ADMIN_TRANSLATIONS } from '../adminI18n.ts';
import {
  formatMoney,
  getStrictText,
  localizeAdminRole,
  localizeAppointmentStatus,
  localizeBusinessType,
  localizeCertificateStatus,
  localizeContactMethod,
  localizeCustomerType,
  localizeError,
  localizeGalleryCategory,
  localizeGroupSection,
  localizeInquiryCategory,
  localizeInquiryStatus,
  localizeLocationType,
  localizeOrderStatus,
  localizeOrderType,
  localizePartnerStatus,
  localizePaymentMethod,
  localizePaymentStatus,
  localizePromotionStatus,
  localizeProvince,
  localizePublishStatus,
  localizeServiceName,
  localizeTrainingTrack,
  localizeVideoCategory,
} from '../i18n.ts';
import { downloadCertificatePdf } from '../lib/certificatePdf.ts';
import { BranchMap } from './BranchMap.tsx';
import { BrandMark } from './BrandMark.tsx';
import { CmsPostEditor } from './CmsPostEditor.tsx';
import { GroupMonitoringView, type GroupMonitoringPayload } from './GroupMonitoringView.tsx';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'promotions'
  | 'doctors'
  | 'appointments'
  | 'training'
  | 'certificates'
  | 'posts'
  | 'group_media'
  | 'group_activities'
  | 'group_monitoring'
  | 'group_reports'
  | 'wholesale'
  | 'media'
  | 'customers'
  | 'inventory'
  | 'branches'
  | 'discounts'
  | 'testimonials'
  | 'inquiries'
  | 'reports'
  | 'content'
  | 'users';

const COMPANY_TAB_SLUGS: Partial<Record<AdminTab, string>> = {
  overview: '',
  products: 'medicines',
  categories: 'categories',
  orders: 'orders',
  promotions: 'promotions',
  doctors: 'doctors',
  appointments: 'appointments',
  training: 'training',
  certificates: 'certificates',
  posts: 'posts',
  media: 'media',
  wholesale: 'wholesale',
  customers: 'customers',
  inventory: 'inventory',
  branches: 'branches',
  discounts: 'discounts',
  testimonials: 'testimonials',
  inquiries: 'inquiries',
  reports: 'reports',
  group_media: 'radio-tv',
  group_activities: 'activities',
  group_monitoring: 'group-monitoring',
  group_reports: 'activity-logs',
  content: 'settings',
  users: 'users',
};

const GROUP_TAB_SLUGS: Partial<Record<AdminTab, string>> = {
  overview: '',
  posts: 'posts',
  group_media: 'radio-tv',
  group_activities: 'activities',
  media: 'gallery',
  inquiries: 'inquiries',
  content: 'settings',
  users: 'users',
};

function parseAdminRouteIntent(pathname: string): {
  area: 'login' | 'company' | 'group' | 'root';
  tab: AdminTab;
} {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/admin/login') return { area: 'login', tab: 'overview' };
  if (clean.startsWith('/admin/group')) {
    const sub = clean.slice('/admin/group'.length).replace(/^\//, '');
    const map: Record<string, AdminTab> = {
      '': 'overview',
      overview: 'overview',
      news: 'posts',
      posts: 'posts',
      'radio-tv': 'group_media',
      entertainment: 'group_activities',
      sports: 'group_activities',
      'talent-shows': 'group_activities',
      films: 'group_activities',
      outreach: 'group_activities',
      activities: 'group_activities',
      gallery: 'media',
      media: 'media',
      analytics: 'overview',
      'activity-logs': 'overview',
      settings: 'content',
      inquiries: 'inquiries',
      users: 'users',
    };
    return { area: 'group', tab: map[sub] || 'overview' };
  }
  if (clean.startsWith('/admin/company')) {
    const sub = clean.slice('/admin/company'.length).replace(/^\//, '');
    const map: Record<string, AdminTab> = {
      '': 'overview',
      overview: 'overview',
      medicines: 'products',
      products: 'products',
      categories: 'categories',
      orders: 'orders',
      promotions: 'promotions',
      news: 'posts',
      posts: 'posts',
      doctors: 'doctors',
      appointments: 'appointments',
      training: 'training',
      certificates: 'certificates',
      media: 'media',
      wholesale: 'wholesale',
      customers: 'customers',
      inventory: 'inventory',
      branches: 'branches',
      discounts: 'discounts',
      testimonials: 'testimonials',
      inquiries: 'inquiries',
      reports: 'reports',
      'group-monitoring': 'group_monitoring',
      'activity-logs': 'group_reports',
      settings: 'content',
      users: 'users',
    };
    return { area: 'company', tab: map[sub] || 'overview' };
  }
  return { area: 'root', tab: 'overview' };
}

function getAdminUrlFor(role: AdminRole, tab: AdminTab): string {
  const isGroup = role === 'Group Admin' || role === 'Media Manager';
  if (isGroup) {
    const slug = GROUP_TAB_SLUGS[tab] ?? '';
    return slug ? `/admin/group/${slug}` : '/admin/group';
  }
  const slug = COMPANY_TAB_SLUGS[tab] ?? '';
  return slug ? `/admin/company/${slug}` : '/admin/company';
}

interface AdminDashboardProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onExitAdmin: () => void;
  onNavigateGroup?: () => void;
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
    totalPromotions?: number;
    activePromotions?: number;
    totalTrainingRegistrations?: number;
    paidRegistrations?: number;
    completedTrainingParticipants?: number;
    totalCertificatesIssued?: number;
    totalGroupMedia?: number;
    totalGroupActivities?: number;
    totalGalleryItems?: number;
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
  promotions: Promotion[];
  trainingPrograms: TrainingProgram[];
  trainingSchedules: TrainingSchedule[];
  trainingRegistrations: TrainingRegistration[];
  certificates: CertificateRecord[];
  groupMediaPrograms: GroupMediaProgram[];
  groupActivities: GroupActivityItem[];
  galleryItems: GalleryItem[];
  groupMonitoring?: GroupMonitoringPayload | null;
  companyAuditLogs?: AuditLog[];
  groupAuditLogs?: AuditLog[];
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

const FULL_ADMIN_ROLES: AdminRole[] = ['Super Administrator', 'Administrator'];

const COMPANY_ROLES: AdminRole[] = [
  'Company Admin',
  'Doctor',
  'Pharmacist',
  'Trainer',
  'Branch Manager',
  'Sales Staff',
  'Inventory Manager',
  'Staff',
];

const GROUP_ROLES: AdminRole[] = ['Group Admin', 'Media Manager'];

const ROLES: AdminRole[] = [...FULL_ADMIN_ROLES, ...COMPANY_ROLES, ...GROUP_ROLES];

function getAdminOrg(role: string | undefined): 'all' | 'company' | 'group' | 'customer' {
  if (!role) return 'customer';
  if (FULL_ADMIN_ROLES.includes(role as AdminRole)) return 'all';
  if (COMPANY_ROLES.includes(role as AdminRole)) return 'company';
  if (GROUP_ROLES.includes(role as AdminRole)) return 'group';
  return 'customer';
}

function LanguageSegmented({
  value,
  onChange,
  variant = 'light',
}: {
  value: Language;
  onChange: (lang: Language) => void;
  variant?: 'light' | 'dark';
}) {
  const isDark = variant === 'dark';
  return (
    <div
      className={`inline-flex rounded-full border p-0.5 text-[11px] font-semibold ${
        isDark ? 'border-white/20 bg-[#001631]' : 'border-slate-200 bg-[#F8FAFC]'
      }`}
    >
      {(['rw', 'en', 'fr'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          className={`px-2.5 py-1 rounded-full uppercase transition-colors ${
            value === lang
              ? isDark
                ? 'bg-[#EDA100] text-[#001631]'
                : 'bg-[#002F56] text-white'
              : isDark
                ? 'text-slate-200 hover:text-white'
                : 'text-[#475569] hover:text-[#002F56]'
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
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F1F5F9] border border-slate-200 px-3 py-2">
      <span className="text-xs font-medium text-[#475569]">{label}</span>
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

const ROLE_ALLOWED_TABS: Record<string, AdminTab[]> = {
  'Super Administrator': [
    'overview', 'products', 'categories', 'orders', 'promotions', 'doctors', 'appointments',
    'training', 'certificates', 'posts', 'group_media', 'group_activities', 'media', 'wholesale',
    'customers', 'inventory', 'branches', 'discounts', 'testimonials', 'inquiries', 'reports',
    'group_monitoring', 'group_reports', 'content', 'users',
  ],
  Administrator: [
    'overview', 'products', 'categories', 'orders', 'promotions', 'doctors', 'appointments',
    'training', 'certificates', 'posts', 'group_media', 'group_activities', 'media', 'wholesale',
    'customers', 'inventory', 'branches', 'discounts', 'testimonials', 'inquiries', 'reports',
    'group_monitoring', 'group_reports', 'content', 'users',
  ],
  'Company Admin': [
    'overview', 'products', 'categories', 'orders', 'promotions', 'doctors', 'appointments',
    'training', 'certificates', 'posts', 'media', 'wholesale', 'customers', 'inventory',
    'branches', 'discounts', 'testimonials', 'inquiries', 'reports',
    'group_monitoring', 'group_reports', 'content', 'users',
  ],
  'Group Admin': [
    'overview', 'posts', 'group_media', 'group_activities', 'media', 'inquiries', 'content', 'users',
  ],
  'Media Manager': ['overview', 'posts', 'group_media', 'group_activities', 'media', 'content'],
  Pharmacist: ['overview', 'products', 'categories', 'orders', 'inventory', 'branches', 'reports'],
  Doctor: ['overview', 'doctors', 'appointments', 'promotions', 'inquiries'],
  Trainer: ['overview', 'training', 'certificates', 'inquiries', 'reports'],
  'Branch Manager': ['overview', 'orders', 'inventory', 'branches', 'customers', 'inquiries', 'reports'],
  'Inventory Manager': ['overview', 'products', 'categories', 'inventory', 'branches', 'reports'],
  'Sales Staff': ['overview', 'products', 'orders', 'wholesale', 'customers', 'discounts', 'inquiries'],
  Staff: ['overview', 'orders', 'appointments', 'inquiries'],
};

function canAccessTab(role: string | undefined, tab: AdminTab): boolean {
  if (!role) return false;
  const list = ROLE_ALLOWED_TABS[role] || ['overview'];
  return list.includes(tab);
}

function localizeTargetSiteLabel(target: string | undefined, language: Language): string {
  if (target === 'group') {
    return 'ISHANGI GROUP';
  }
  if (target === 'company') {
    return 'ISHANGI COMPANY LTD';
  }
  return language === 'rw' ? 'Ibice Byombi' : language === 'fr' ? 'Les Deux Sections' : 'Both Sections';
}

export function AdminDashboard({
  language,
  onLanguageChange,
  onExitAdmin,
  onNavigateGroup,
  onStoreUpdated,
}: AdminDashboardProps) {
  const a = ADMIN_TRANSLATIONS[language];

  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicAdminUser | null>(null);

  // Auth form states
  const [authName, setAuthName] = useState('Dr. Tugirimana Victor');
  const [authEmail, setAuthEmail] = useState('ishangicompony@gmail.com');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<{
    challengeId: string;
    maskedEmail: string;
    expiresInSeconds: number;
  } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [otpResendBusy, setOtpResendBusy] = useState(false);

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
  const [editingPromotion, setEditingPromotion] = useState<Partial<Promotion> | null>(null);
  const [editingProgram, setEditingProgram] = useState<TrainingProgram | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<Partial<TrainingSchedule> | null>(null);
  const [newGroupMedia, setNewGroupMedia] = useState<Partial<GroupMediaProgram>>({
    kind: 'radio',
    title: { en: '', rw: '', fr: '' },
    description: { en: '', rw: '', fr: '' },
    hostName: '',
    scheduleDayTime: '',
    streamOrVideoUrl: '',
    thumbnailUrl: '',
    isLive: false,
    status: 'published',
  });
  const [newGroupActivity, setNewGroupActivity] = useState<Partial<GroupActivityItem>>({
    section: 'entertainment',
    title: { en: '', rw: '', fr: '' },
    description: { en: '', rw: '', fr: '' },
    eventDate: new Date().toISOString().slice(0, 10),
    location: '',
    statusLabel: 'upcoming',
    matchTeams: '',
    matchScore: '',
    participantsInfo: '',
    winnerInfo: '',
    castInfo: '',
    beneficiariesInfo: '',
    impactSummary: { en: '', rw: '', fr: '' },
    imageUrl: '',
    videoUrl: '',
    publishedStatus: 'published',
  });
  const [newGalleryItem, setNewGalleryItem] = useState<Partial<GalleryItem>>({
    category: 'events',
    mediaType: 'photo',
    title: { en: '', rw: '', fr: '' },
    caption: { en: '', rw: '', fr: '' },
    mediaUrl: '',
    thumbnailUrl: '',
    eventDate: new Date().toISOString().slice(0, 10),
    status: 'published',
  });
  const [videoUploading, setVideoUploading] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState('');
  const [regSearch, setRegSearch] = useState('');
  const [certFilterStatus, setCertFilterStatus] = useState('');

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

  // Login portal theme selector (defaults to group if /admin/group or ?portal=group)
  const [loginPortal, setLoginPortal] = useState<'company' | 'group'>(() => {
    try {
      const intent = parseAdminRouteIntent(window.location.pathname);
      if (intent.area === 'group') return 'group';
      const p = new URLSearchParams(window.location.search).get('portal');
      return p === 'group' ? 'group' : 'company';
    } catch {
      return 'company';
    }
  });

  // New staff user state
  const [newUserOrg, setNewUserOrg] = useState<'company' | 'group'>('company');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<AdminRole>('Company Admin');
  const [newUserBranchId, setNewUserBranchId] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');

  // Users dashboard filter & password reset state
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [userOrgFilter, setUserOrgFilter] = useState<'all' | 'super' | 'company' | 'group' | 'customers'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [passwordResetUser, setPasswordResetUser] = useState<PublicAdminUser | null>(null);
  const [passwordResetValue, setPasswordResetValue] = useState('');
  const [passwordResetBusy, setPasswordResetBusy] = useState(false);

  useEffect(() => {
    setCmsLang(language);
    setFormLang(language);
  }, [language]);

  useEffect(() => {
    if (!currentUser) return;
    const org = getAdminOrg(currentUser.role);
    if (org === 'group') {
      setNewUserOrg('group');
      if (!GROUP_ROLES.includes(newUserRole)) setNewUserRole('Group Admin');
    } else if (org === 'company') {
      setNewUserOrg('company');
      if (!COMPANY_ROLES.includes(newUserRole)) setNewUserRole('Company Admin');
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser && !canAccessTab(currentUser.role, activeTab)) {
      setActiveTab('overview');
    }
  }, [currentUser, activeTab]);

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
          if (me.user.role === 'Customer' || me.user.role === 'Wholesale Customer') {
            setAuthToken(null);
            setAuthError(
              language === 'rw'
                ? 'Iyi konti ni iy’umukiriya. Injira ukoresheje konti y’Umuyobozi (Admin) cyangwa usubire ku rubuga rusange.'
                : language === 'fr'
                  ? 'Ce compte est un compte client. Connectez-vous avec un compte administrateur ou retournez sur le site public.'
                  : 'This is a customer account. Please sign in with an administrator account or return to the main website.'
            );
          } else {
            setCurrentUser(me.user);
            if (typeof window !== 'undefined') {
              const intent = parseAdminRouteIntent(window.location.pathname);
              const isGroupUser = me.user.role === 'Group Admin' || me.user.role === 'Media Manager';
              if (intent.area === 'company' && isGroupUser) {
                setActiveTab('overview');
                window.history.replaceState(null, '', '/admin/group');
                notify('err', 'Group Admin cannot access ISHANGI COMPANY LTD administration.');
              } else if (intent.area === 'group' && !isGroupUser) {
                setActiveTab('group_monitoring');
                window.history.replaceState(null, '', '/admin/company/group-monitoring');
              } else if (canAccessTab(me.user.role, intent.tab)) {
                setActiveTab(intent.tab);
                window.history.replaceState(null, '', getAdminUrlFor(me.user.role, intent.tab));
              } else {
                setActiveTab('overview');
                window.history.replaceState(null, '', getAdminUrlFor(me.user.role, 'overview'));
              }
            }
            await loadOverview();
          }
        }
      } catch {
        setAuthToken(null);
      } finally {
        setAuthLoading(false);
      }
    };
    init();
  }, []);

  const finishAdminLogin = async (token: string, user: PublicAdminUser) => {
    if (user.role === 'Customer' || user.role === 'Wholesale Customer') {
      setAuthToken(null);
      setAuthPassword('');
      setOtpChallenge(null);
      setOtpCode('');
      setAuthError(
        language === 'rw'
          ? 'Iyi konti ni iy’umukiriya (ntiyemerewe kwinjira muri Admin). Subira ku rubuga rusange ukande kuri Konti Yanjye.'
          : language === 'fr'
            ? 'Ce compte est un compte client (accès admin refusé). Retournez sur le site public pour accéder à votre espace client.'
            : 'This is a customer account and cannot access the Admin Portal. Return to the main website to use your customer dashboard.'
      );
      return;
    }
    setAuthToken(token);
    setCurrentUser(user);
    setNeedsSetup(false);
    setAuthPassword('');
    setOtpChallenge(null);
    setOtpCode('');
    setOtpNotice('');
    const targetTab: AdminTab = 'overview';
    setActiveTab(targetTab);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', getAdminUrlFor(user.role, targetTab));
    }
    await loadOverview();
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setOtpNotice('');
    setAuthBusy(true);
    try {
      if (needsSetup) {
        const claimed = await api.claimAdmin({
          name: authName,
          email: authEmail,
          password: authPassword,
        });
        await finishAdminLogin(claimed.token, claimed.user);
        return;
      }
      const res = await api.login({
        email: authEmail.trim(),
        password: authPassword,
        portal: loginPortal,
      });
      if (res.otpRequired && res.challengeId && res.maskedEmail) {
        setOtpChallenge({
          challengeId: res.challengeId,
          maskedEmail: res.maskedEmail,
          expiresInSeconds: res.expiresInSeconds ?? 600,
        });
        setOtpCode('');
        setAuthPassword('');
        setOtpNotice(
          language === 'rw'
            ? `Koherejwe kode ya OTP y’imibare 6 kuri ${res.maskedEmail}.`
            : language === 'fr'
              ? `Un code OTP à 6 chiffres a été envoyé à ${res.maskedEmail}.`
              : `A 6-digit verification code has been sent to ${res.maskedEmail}.`
        );
        return;
      }
      if (!res.token || !res.user) {
        setAuthError('Authentication failed. Please try again.');
        return;
      }
      await finishAdminLogin(res.token, res.user);
    } catch (err: any) {
      setAuthError(localizeError(err?.message, language));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      const verified = await api.verifyOtp({
        challengeId: otpChallenge.challengeId,
        code: otpCode.trim(),
      });
      await finishAdminLogin(verified.token, verified.user);
    } catch (err: any) {
      setAuthError(localizeError(err?.message, language));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge) return;
    setAuthError('');
    setOtpNotice('');
    setOtpResendBusy(true);
    try {
      const res = await api.resendOtp({ challengeId: otpChallenge.challengeId });
      setOtpNotice(
        language === 'rw'
          ? `Kode nshya yoherejwe kuri ${res.maskedEmail}.`
          : language === 'fr'
            ? `Un nouveau code a été envoyé à ${res.maskedEmail}.`
            : `A new verification code was sent to ${res.maskedEmail}.`
      );
    } catch (err: any) {
      setAuthError(localizeError(err?.message, language));
    } finally {
      setOtpResendBusy(false);
    }
  };

  const handleLogout = () => {
    void api.logout().catch(() => undefined);
    setAuthToken(null);
    setCurrentUser(null);
    setData(null);
    setAuthPassword('');
    setAuthError('');
    setOtpChallenge(null);
    setOtpCode('');
    setOtpNotice('');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/admin/login');
    }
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
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] text-sm text-[#475569]">
        {a.verifyingSession}
      </div>
    );
  }

  if (!currentUser) {
    const isGroupLogin = loginPortal === 'group';
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center px-4 py-12 transition-colors ${
          isGroupLogin ? 'bg-[#f4f7fc] text-[#041b4d]' : 'bg-[#F1F5F9] text-[#002F56]'
        }`}
      >
        <div className="w-full max-w-4xl bg-white text-[#002F56] border border-slate-200 rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12">
          <div
            className={`md:col-span-6 border-b md:border-b-0 md:border-r p-5 sm:p-7 flex flex-col justify-center gap-4 text-white transition-colors ${
              isGroupLogin
                ? 'bg-gradient-to-br from-[#041b4d] via-[#0038a8] to-[#0055cc] border-[#002a80]'
                : 'bg-[#002F56] border-[#002244]'
            }`}
          >
            <div className="rounded-xl overflow-hidden border border-white/20 bg-white p-2 shadow-sm">
              <img
                src={
                  isGroupLogin
                    ? '/assets/aistudio/Ishangi_Group_Corporate_Media_Logo_6e063145.png'
                    : '/assets/aistudio/Ishangi_Company_Rwanda_Corporate_Banner_21aa1439.png'
                }
                alt={
                  isGroupLogin
                    ? 'ISHANGI GROUP — Media, Sports & Community'
                    : 'Dr. Tugirimana Victor — CEO of ISHANGI COMPANY LTD RWANDA'
                }
                referrerPolicy="no-referrer"
                className="w-full aspect-[4/3] object-contain rounded-lg"
              />
            </div>
            <div className="text-center space-y-1">
              <div className="font-display text-base font-semibold text-white">
                {isGroupLogin ? 'ISHANGI GROUP' : 'Dr. Tugirimana Victor'}
              </div>
              <div
                className={`text-[11px] font-bold uppercase tracking-[0.14em] ${
                  isGroupLogin ? 'text-[#fbbf24]' : 'text-[#FCD34D]'
                }`}
              >
                {isGroupLogin ? 'TV · RADIO · SPORTS · MOVIE · IMPANO' : 'ISHANGI COMPANY LTD RWANDA'}
              </div>
            </div>
          </div>

          <div className="md:col-span-6 p-6 sm:p-8 space-y-5 flex flex-col justify-center bg-white">
            {/* Portal switcher: Company Ltd vs ISHANGI GROUP */}
            {!needsSetup && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setLoginPortal('company');
                    setAuthError('');
                  }}
                  className={`py-2 px-2.5 rounded-lg transition-all cursor-pointer ${
                    !isGroupLogin
                      ? 'bg-[#002F56] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#002F56]'
                  }`}
                >
                  ISHANGI COMPANY LTD (Super Admin)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginPortal('group');
                    setAuthError('');
                  }}
                  className={`py-2 px-2.5 rounded-lg transition-all cursor-pointer ${
                    isGroupLogin
                      ? 'bg-[#0038a8] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0038a8]'
                  }`}
                >
                  ISHANGI GROUP Admin
                </button>
              </div>
            )}

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {isGroupLogin ? (
                  <img
                    src="/assets/aistudio/Glossy_Blue_and_Gold_Ishangi_Group_Logo_8c46cf69.png"
                    alt="ISHANGI GROUP"
                    className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                  />
                ) : (
                  <BrandMark size={40} />
                )}
                <div className="min-w-0">
                  <h1 className={`font-display text-lg sm:text-xl leading-tight font-semibold ${isGroupLogin ? 'text-[#041b4d]' : 'text-[#002F56]'}`}>
                    {isGroupLogin ? 'ISHANGI GROUP Admin' : a.portalTitle}
                  </h1>
                  <p className="text-xs text-[#475569]">
                    {needsSetup
                      ? a.portalSetupSubtitle
                      : isGroupLogin
                        ? language === 'rw'
                          ? 'Igenzura ISHANGI GROUP gusa (TV, Radio, Siporo, Movie, Impano)'
                          : language === 'fr'
                            ? 'Contrôle ISHANGI GROUP uniquement (TV, Radio, Sports, Films, Talents)'
                            : 'Controls ISHANGI GROUP only (TV, Radio, Sports, Movies, Talent)'
                        : language === 'rw'
                          ? 'Super Admin igenzura ISHANGI COMPANY LTD na ISHANGI GROUP'
                          : language === 'fr'
                            ? 'Super Admin contrôlant ISHANGI COMPANY LTD et ISHANGI GROUP'
                            : 'Super Admin controlling ISHANGI COMPANY LTD & ISHANGI GROUP'}
                  </p>
                </div>
              </div>
              <LanguageSegmented value={language} onChange={onLanguageChange} />
            </div>

            {needsSetup && (
              <div className="p-3.5 rounded-xl bg-[#F1F5F9] border border-[#002F56]/25 text-xs text-[#A16207] leading-relaxed">
                {a.setupNotice}
              </div>
            )}

            {otpNotice && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0038a8]">
                {otpNotice}
              </div>
            )}

            {authError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {authError}
              </div>
            )}

            {otpChallenge ? (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1">
                    {language === 'rw'
                      ? 'Kode ya OTP (Imibare 6)'
                      : language === 'fr'
                        ? 'Code OTP (6 chiffres)'
                        : 'Email Verification Code (6-Digit OTP)'}
                  </label>
                  <input
                    required
                    autoFocus
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-3 text-center text-xl font-bold tracking-[0.5em] font-mono-num text-[#002F56] focus:outline-none focus:border-[#002F56]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#64748B]">
                    {language === 'rw'
                      ? `Kode irangira mu minota ${Math.round(otpChallenge.expiresInSeconds / 60)}.`
                      : language === 'fr'
                        ? `Le code expire dans ${Math.round(otpChallenge.expiresInSeconds / 60)} minutes.`
                        : `Code expires in ${Math.round(otpChallenge.expiresInSeconds / 60)} minutes and can only be used once.`}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={authBusy || otpCode.length !== 6}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-bold hover:brightness-105 disabled:opacity-50 transition-all shadow-sm cursor-pointer ${
                    isGroupLogin ? 'bg-[#f59e0b] text-[#041b4d]' : 'bg-[#EDA100] text-[#001631]'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {authBusy
                      ? a.authenticating
                      : language === 'rw'
                        ? 'Emeza OTP & Injira'
                        : language === 'fr'
                          ? 'Vérifier & Se connecter'
                          : 'Verify & Sign In'}
                  </span>
                </button>
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={otpResendBusy}
                    onClick={handleResendOtp}
                    className="font-semibold text-[#0038a8] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {otpResendBusy
                      ? '...'
                      : language === 'rw'
                        ? 'Ongera wohereze kode'
                        : language === 'fr'
                          ? 'Renvoyer le code'
                          : 'Resend code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpChallenge(null);
                      setOtpCode('');
                      setOtpNotice('');
                      setAuthError('');
                    }}
                    className="font-semibold text-[#64748B] hover:text-[#002F56] cursor-pointer"
                  >
                    {language === 'rw' ? 'Subira inyuma' : language === 'fr' ? 'Retour' : 'Back to Login'}
                  </button>
                </div>
              </form>
            ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {needsSetup && (
                <div>
                  <label className="block text-xs font-semibold text-[#002F56] mb-1">{a.fullName}</label>
                  <input
                    required
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#002F56] focus:outline-none focus:border-[#002F56] placeholder:text-slate-400"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#002F56] mb-1">{a.adminEmail}</label>
                <input
                  required
                  type="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#002F56] focus:outline-none focus:border-[#002F56] placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#002F56] mb-1">
                  {needsSetup ? a.createStrongPass : a.password}
                </label>
                <input
                  required
                  type="password"
                  minLength={needsSetup ? 8 : 1}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={a.enterPassword}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-bold hover:brightness-105 disabled:opacity-50 transition-all shadow-sm cursor-pointer ${
                  isGroupLogin ? 'bg-[#f59e0b] text-[#041b4d]' : 'bg-[#EDA100] text-[#001631]'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>
                  {authBusy ? a.authenticating : needsSetup ? a.claimSuperAdmin : a.signIn}
                </span>
              </button>
            </form>
            )}

            <button
              type="button"
              onClick={onExitAdmin}
              className={`w-full text-center text-xs font-semibold hover:underline ${
                isGroupLogin ? 'text-[#0038a8]' : 'text-[#A16207] hover:text-[#00447B]'
              }`}
            >
              {a.returnPublic}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allNavItems: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: 'overview', label: a.tabOverview, icon: LayoutDashboard },
    { id: 'products', label: a.tabProducts, icon: Package },
    { id: 'categories', label: a.tabCategories, icon: FolderTree },
    { id: 'orders', label: a.tabOrders, icon: ClipboardList },
    { id: 'promotions', label: a.tabPromotions, icon: Megaphone },
    { id: 'doctors', label: a.tabDoctors, icon: Stethoscope },
    { id: 'appointments', label: a.tabAppointments, icon: Calendar },
    { id: 'training', label: a.tabTraining, icon: GraduationCap },
    { id: 'certificates', label: a.tabCertificates, icon: Award },
    {
      id: 'posts',
      label:
        currentUser.role === 'Group Admin' || currentUser.role === 'Media Manager'
          ? language === 'rw'
            ? 'Inkuru & Posts (Group)'
            : 'Group Posts & News'
          : language === 'rw'
            ? 'Inkuru & Posts (Company)'
            : 'Company Posts & News',
      icon: Newspaper,
    },
    { id: 'group_media', label: a.tabGroupMedia, icon: Radio },
    { id: 'group_activities', label: a.tabGroupActivities, icon: Trophy },
    { id: 'wholesale', label: a.tabWholesale, icon: Building2 },
    { id: 'media', label: currentUser.role === 'Group Admin' || currentUser.role === 'Media Manager' ? 'Gallery & Media' : a.tabMedia, icon: Video },
    { id: 'customers', label: a.tabCustomers, icon: UserCheck },
    { id: 'inventory', label: a.tabInventory, icon: ArrowLeftRight },
    { id: 'branches', label: a.tabBranches, icon: MapPin },
    { id: 'discounts', label: a.tabDiscounts, icon: Percent },
    { id: 'testimonials', label: a.tabTestimonials, icon: Quote },
    { id: 'inquiries', label: a.tabInquiries, icon: MessageSquare },
    { id: 'reports', label: a.tabReports, icon: BarChart3 },
    {
      id: 'group_monitoring',
      label: language === 'rw' ? 'Genzura ISHANGI GROUP' : 'ISHANGI GROUP Monitoring',
      icon: Eye,
    },
    {
      id: 'group_reports',
      label: language === 'rw' ? 'Raporo za Group' : 'Group Activity Reports',
      icon: Activity,
    },
    { id: 'content', label: currentUser.role === 'Group Admin' || currentUser.role === 'Media Manager' ? 'Group Settings' : a.tabContent, icon: FileText },
    { id: 'users', label: a.tabUsers, icon: Users },
  ];

  const navItems = allNavItems.filter((item) => canAccessTab(currentUser.role, item.id));
  const currentOrg = getAdminOrg(currentUser.role);
  const isFullAdmin = currentOrg === 'all';
  const isGroupWorkspace = currentOrg === 'group';
  const isCompanyOnlyAdmin = currentOrg === 'company';

  const langTag = formLang.toUpperCase();

  return (
    <div className={`min-h-screen flex flex-col lg:flex-row ${isGroupWorkspace ? 'bg-[#f4f7fc] text-[#041b4d]' : 'bg-[#F8FAFC] text-[#002F56]'}`}>
      {/* Sidebar */}
      <aside
        className={`w-full lg:w-68 border-b lg:border-b-0 lg:border-r text-white flex flex-col shrink-0 no-print ${
          isGroupWorkspace
            ? 'bg-gradient-to-b from-[#041b4d] to-[#0038a8] border-[#002a80]'
            : 'bg-[#002F56] border-[#002244]'
        }`}
      >
        <div className="p-5 border-b border-white/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {isGroupWorkspace ? (
                <img
                  src="/assets/aistudio/Glossy_Blue_and_Gold_Ishangi_Group_Logo_8c46cf69.png"
                  alt="ISHANGI GROUP"
                  className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
                />
              ) : (
                <BrandMark size={32} />
              )}
              <div className="min-w-0">
                <div className="font-display text-sm font-semibold text-white truncate">
                  {isGroupWorkspace
                    ? 'ISHANGI GROUP Admin'
                    : isCompanyOnlyAdmin
                      ? 'ISHANGI COMPANY Admin'
                      : a.portalTitle}
                </div>
                <div className={`text-[11px] font-medium truncate ${isGroupWorkspace ? 'text-[#fbbf24]' : 'text-[#FCD34D]'}`}>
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
                onClick={() => {
                  setActiveTab(item.id);
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', getAdminUrlFor(currentUser.role, item.id));
                  }
                }}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? isGroupWorkspace
                      ? 'bg-[#f59e0b] text-[#041b4d] font-bold shadow-xs'
                      : 'bg-[#EDA100] text-[#001631] font-bold shadow-xs'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="text-white font-semibold hover:text-[#FCD34D] hover:underline truncate"
            >
              {a.publicSite}
            </button>
            <a
              href={getGroupWebsiteHref(data?.siteContent)}
              onClick={(e) => {
                if (onNavigateGroup && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigateGroup();
                }
              }}
              className="text-[#FCD34D] font-semibold hover:underline truncate"
            >
              ISHANGI GROUP ↗
            </a>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full bg-[#001631] border border-white/15 hover:bg-[#002244] text-white font-semibold transition-colors"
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
                ? 'bg-[#F1F5F9] border-[#002F56] text-[#002F56]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {loadingData && !data ? (
          <div className="p-12 text-center text-sm text-[#475569]">{a.loadingWorkspace}</div>
        ) : !data ? null : (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-[#002F56]">{a.overviewTitle}</h1>
                    <p className="text-sm text-[#475569]">
                      {a.signedInAs} {currentUser.name} ({localizeAdminRole(currentUser.role, language)})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isGroupWorkspace && (
                      <>
                        <button
                          type="button"
                          onClick={() => api.downloadCsv('orders')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium hover:bg-[#F1F5F9]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{a.exportOrders}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => api.downloadCsv('inventory')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium hover:bg-[#F1F5F9]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{a.exportInventory}</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inquiries')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportInquiries}</span>
                    </button>
                  </div>
                </div>

                {data.storageStatus?.configured && !data.storageStatus?.schemaReady && (
                  <div className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#002F56] leading-relaxed">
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
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#002F56] font-semibold hover:bg-[#F1F5F9]"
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
                        className="px-3 py-1.5 rounded-lg bg-[#EDA100] text-[#001631] font-semibold hover:bg-[#FCD34D]"
                      >
                        {supabaseBusy ? a.checking : a.verifySyncSupa}
                      </button>
                    </div>
                  </div>
                )}

                {data.storageStatus?.engine === 'supabase' && (
                  <div className="bg-[#F1F5F9] border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-[#002F56] flex items-center justify-between gap-3">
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

                {isFullAdmin &&
                  !data.users.some((u) => u.role === 'Group Admin' && u.active) && (
                    <div className="bg-gradient-to-r from-[#041b4d] to-[#0038a8] text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                      <div className="text-xs leading-relaxed">
                        <div className="font-bold text-[#fbbf24] text-sm">
                          {language === 'rw'
                            ? 'Kora Admin ya ISHANGI GROUP'
                            : language === 'fr'
                              ? 'Créer l’Admin ISHANGI GROUP'
                              : 'Create ISHANGI GROUP Admin Account'}
                        </div>
                        <p className="text-white/90 mt-0.5">
                          {language === 'rw'
                            ? 'Konti yawe ya Super Admin igenzura ISHANGI COMPANY LTD na ISHANGI GROUP byombi. Kora konti ya Group Admin igenzura ISHANGI GROUP gusa.'
                            : language === 'fr'
                              ? 'Votre compte Super Admin contrôle les deux organisations. Créez un compte Group Admin dédié à ISHANGI GROUP uniquement.'
                              : 'Your Super Admin account controls both ISHANGI COMPANY LTD and ISHANGI GROUP. Create a dedicated Group Admin account that controls ISHANGI GROUP only.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewUserOrg('group');
                          setNewUserRole('Group Admin');
                          setNewUserBranchId('');
                          setActiveTab('users');
                        }}
                        className="shrink-0 px-4 py-2 rounded-lg bg-[#f59e0b] text-[#041b4d] text-xs font-bold hover:brightness-105 transition-all cursor-pointer"
                      >
                        {language === 'rw'
                          ? 'Kora Group Admin →'
                          : language === 'fr'
                            ? 'Créer Group Admin →'
                            : 'Create Group Admin →'}
                      </button>
                    </div>
                  )}

                {/* KPI Grid */}
                {isGroupWorkspace ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {[
                      {
                        label: language === 'rw' ? 'TV & Radio Programs' : language === 'fr' ? 'Programmes TV & Radio' : 'TV & Radio Programs',
                        val: String(data.stats.totalGroupMedia ?? data.groupMediaPrograms.length),
                      },
                      {
                        label: language === 'rw' ? 'Ibikorwa bya Group' : language === 'fr' ? 'Activités du Groupe' : 'Group Activities',
                        val: String(data.stats.totalGroupActivities ?? data.groupActivities.length),
                      },
                      {
                        label: language === 'rw' ? 'Gallery (Amafoto & Videwo)' : language === 'fr' ? 'Galerie Médias' : 'Gallery Items',
                        val: String(data.stats.totalGalleryItems ?? data.galleryItems.length),
                      },
                      {
                        label: language === 'rw' ? 'Inkuru (Published / Draft)' : 'Group Posts (Pub / Draft)',
                        val: `${data.news.filter((n) => n.status === 'published').length} / ${data.news.filter((n) => n.status === 'draft').length}`,
                      },
                      {
                        label: language === 'rw' ? 'Ubutumwa bwa Group' : language === 'fr' ? 'Demandes Groupe' : 'Group Inquiries',
                        val: `${data.stats.totalInquiries} (${data.stats.openInquiries} ${a.openLabel})`,
                      },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white border border-blue-200 rounded-xl p-4">
                        <div className="text-xs text-[#475569]">{kpi.label}</div>
                        <div className="text-lg font-bold font-mono-num text-[#0038a8] mt-1">{kpi.val}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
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
                      {
                        label: language === 'rw' ? 'Inkuru (Pub / Draft)' : 'Company Posts (Pub/Draft)',
                        val: `${data.news.filter((n) => n.status === 'published').length} / ${data.news.filter((n) => n.status === 'draft').length}`,
                      },
                      {
                        label: a.kpiLocInq,
                        val: `${data.stats.activeBranches} ${a.locsLabel} · ${data.stats.openInquiries} ${a.openLabel}`,
                      },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
                        <div className="text-xs text-[#475569]">{kpi.label}</div>
                        <div className="text-lg font-bold font-mono-num text-[#002F56] mt-1">{kpi.val}</div>
                      </div>
                    ))}
                  </div>
                  {(isFullAdmin || isCompanyOnlyAdmin) && data.groupMonitoring && (
                    <div className="rounded-xl border border-[#0038a8]/25 bg-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#0038a8] flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5" />
                          <span>ISHANGI GROUP Monitoring (Read-Only)</span>
                        </div>
                        <p className="text-xs text-[#475569]">
                          {data.groupMonitoring.posts.length} posts · {data.groupMonitoring.mediaPrograms.length} Radio/TV programs · {data.groupMonitoring.activities.length} activities · {data.groupMonitoring.auditLogs.length} tracked Group actions
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('group_monitoring');
                          if (typeof window !== 'undefined') {
                            window.history.pushState(null, '', '/admin/company/group-monitoring');
                          }
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#0038a8] text-white text-xs font-semibold hover:bg-[#002d8a] cursor-pointer"
                      >
                        Open Monitoring →
                      </button>
                    </div>
                  )}
                  </div>
                )}

                {/* Sales & Distribution Analytics (Company & Full Admin only) */}
                {!isGroupWorkspace && (
                <>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#002F56]">{a.salesBySegment}</h3>
                    {(['retail', 'wholesale', 'distributor', 'pharmacy'] as const).map((seg) => {
                      const segOrders = data.orders.filter(
                        (o) => o.status !== 'Cancelled' && o.customerType === seg
                      );
                      const segTotal = segOrders.reduce((sum, o) => sum + o.totalAmountRwf, 0);
                      return (
                        <div
                          key={seg}
                          className="flex items-center justify-between text-xs border-b border-slate-200 pb-2 last:border-0"
                        >
                          <span className="text-[#475569]">
                            {localizeCustomerType(seg, language)} ({segOrders.length})
                          </span>
                          <span className="font-mono-num font-semibold text-[#002F56]">
                            {formatMoney(segTotal, 'RWF')}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#002F56]">{a.ordersByBranch}</h3>
                    {data.branches.map((br) => {
                      const brOrders = data.orders.filter((o) => o.branchId === br.id && o.status !== 'Cancelled');
                      const brTotal = brOrders.reduce((sum, o) => sum + o.totalAmountRwf, 0);
                      return (
                        <div
                          key={br.id}
                          className="flex items-center justify-between text-xs border-b border-slate-200 pb-2 last:border-0"
                        >
                          <span className="text-[#475569] truncate pr-2">
                            {br.name} ({brOrders.length})
                          </span>
                          <span className="font-mono-num font-semibold text-[#002F56] shrink-0">
                            {formatMoney(brTotal, 'RWF')}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#002F56]">{a.topOrdered}</h3>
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
                        return <p className="text-xs text-[#475569]">{a.topOrderedEmpty}</p>;
                      }
                      return top.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between text-xs border-b border-slate-200 pb-2 last:border-0"
                        >
                          <span className="text-[#475569] truncate pr-2">
                            {item.name} ({item.qty} {a.unitsWord})
                          </span>
                          <span className="font-mono-num font-semibold text-[#002F56] shrink-0">
                            {formatMoney(item.rev, 'RWF')}
                          </span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                {/* Low Stock Alerts */}
                {data.lowStockAlerts.length > 0 && (
                  <div className="bg-[#F1F5F9] border border-[#002F56]/25 rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#A16207]">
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
                            className="bg-white border border-[#002F56]/25 rounded-lg px-3 py-2 flex justify-between"
                          >
                            <span className="font-medium text-[#002F56] truncate">{label}</span>
                            <span className="font-mono-num text-[#A16207] shrink-0">
                              {alert.totalStock} / {a.minLabel} {alert.threshold}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                </>
                )}

                {/* Recent Orders & Inquiries */}
                <div className={`grid grid-cols-1 gap-6 ${isGroupWorkspace ? '' : 'lg:grid-cols-2'}`}>
                  {!isGroupWorkspace && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h3 className="text-base font-semibold text-[#002F56] mb-3">{a.recentOrders}</h3>
                    {data.orders.length === 0 ? (
                      <p className="text-sm text-[#475569]">{a.noOrdersYet}</p>
                    ) : (
                      <div className="divide-y divide-slate-200 text-sm">
                        {data.orders.slice(0, 6).map((o) => (
                          <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-mono-num font-semibold text-[#002F56]">{o.referenceNumber}</div>
                              <div className="text-xs text-[#475569]">
                                {o.customerName} · {o.district}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono-num font-semibold">{formatMoney(o.totalAmountRwf, 'RWF')}</div>
                              <div className="text-xs text-[#002F56]">{localizeOrderStatus(o.status, language)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  )}

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h3 className="text-base font-semibold text-[#002F56] mb-3">{a.recentInquiries}</h3>
                    {data.inquiries.length === 0 ? (
                      <p className="text-sm text-[#475569]">{a.noInquiriesYet}</p>
                    ) : (
                      <div className="divide-y divide-slate-200 text-sm">
                        {data.inquiries.slice(0, 6).map((inq) => (
                          <div key={inq.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-[#002F56] truncate">{inq.fullName}</div>
                              <div className="text-xs text-[#475569] truncate">{inq.message}</div>
                            </div>
                            <span className="text-xs font-medium text-[#002F56] shrink-0">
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.catalogManagerTitle}</h2>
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
                        images: [],
                        status: 'published',
                        featured: false,
                        available: true,
                        requiresPrescription: false,
                        lowStockThreshold: 10,
                        isDemoEntry: false,
                        initialStock: 25,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addProduct}</span>
                  </button>
                </div>

                {editingProduct && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                      <h3 className="text-lg font-semibold">
                        {editingProduct.id ? a.editProduct : a.newProduct}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        className="text-xs text-[#475569] hover:underline"
                      >
                        {a.cancel}
                      </button>
                    </div>

                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.sku}</label>
                        <input
                          type="text"
                          value={editingProduct.sku || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.categoryLabel}</label>
                        <select
                          value={editingProduct.categoryId || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          {data.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {getStrictText(c.name, language, true)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.packageSizeLabel}</label>
                        <input
                          type="text"
                          value={editingProduct.packageSize || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, packageSize: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.status}</label>
                        <select
                          value={editingProduct.status || 'published'}
                          onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value as any })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="published">{localizePublishStatus('published', language)}</option>
                          <option value="draft">{localizePublishStatus('draft', language)}</option>
                          <option value="archived">{localizePublishStatus('archived', language)}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.retailPriceLabel}</label>
                        <input
                          type="number"
                          value={editingProduct.retailPriceRwf ?? 0}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, retailPriceRwf: Number(e.target.value) })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.wholesalePriceLabel}</label>
                        <input
                          type="number"
                          value={editingProduct.wholesalePriceRwf ?? ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              wholesalePriceRwf: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          {a.lowStockThresholdLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editingProduct.lowStockThreshold ?? 10}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, lowStockThreshold: Number(e.target.value) })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.originLabel}</label>
                        <input
                          type="text"
                          value={editingProduct.productOrigin || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, productOrigin: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.registrationLabel}</label>
                        <input
                          type="text"
                          value={editingProduct.registrationInfo || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, registrationInfo: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>

                    {/* Image Gallery Upload */}
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[#475569]">{a.productImagesLabel}</label>
                      <div className="flex flex-wrap items-center gap-3">
                        {(editingProduct.images || []).map((img, i) => (
                          <div key={`${img}-${i}`} className="relative w-20 h-16 rounded border border-slate-200 overflow-hidden bg-white">
                            <img
                              src={img}
                              alt=""
                              className={`w-full h-full ${
                                img.startsWith('/assets/pdf-products/') || img.startsWith('/assets/aistudio/')
                                  ? 'object-contain p-0.5'
                                  : 'object-cover'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  images: (editingProduct.images || []).filter((_, idx) => idx !== i),
                                })
                              }
                              className="absolute top-0.5 right-0.5 bg-black/75 text-white hover:bg-red-600 rounded px-1.5 py-0.5 text-[10px] font-bold leading-none cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-200 text-xs cursor-pointer hover:bg-[#F1F5F9]">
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
                      <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F1F5F9] border border-[#002F56]/25 text-[#A16207] font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.requiresPrescription)}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, requiresPrescription: e.target.checked })
                          }
                        />
                        <span>{a.rxRequiredCheck}</span>
                      </label>
                      {!editingProduct.id && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#475569]">{a.initialStockLabel}</span>
                          <input
                            type="number"
                            value={editingProduct.initialStock ?? 0}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, initialStock: Number(e.target.value) })
                            }
                            className="w-20 border border-slate-200 rounded px-2 py-1 font-mono-num"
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
                        className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveProduct}
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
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
                    <tbody className="divide-y divide-slate-200">
                      {data.products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-4 font-medium text-[#002F56]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{getStrictText(p.name, language, true)}</span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                  p.requiresPrescription
                                    ? 'bg-[#F1F5F9] text-[#A16207] border border-[#002F56]/25'
                                    : 'bg-[#F1F5F9] text-[#002F56] border border-slate-200'
                                }`}
                              >
                                {p.requiresPrescription ? a.rxBadgeShort : a.otcBadgeShort}
                              </span>
                              {p.featured && (
                                <span className="text-xs text-[#002F56]">({a.featured})</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono-num text-xs text-[#475569]">{p.sku}</td>
                          <td className="py-3 px-4 text-right font-mono-num">
                            {p.retailPriceRwf > 0 ? (
                              p.retailPriceRwf.toLocaleString()
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded bg-[#F1F5F9] text-[#A16207] text-[11px] font-semibold">
                                {a.priceNotSetBadge}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num">
                            {p.wholesalePriceRwf !== null && p.wholesalePriceRwf > 0
                              ? p.wholesalePriceRwf.toLocaleString()
                              : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num">{p.totalStock}</td>
                          <td className="py-3 px-4 text-xs">{localizePublishStatus(p.status, language)}</td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(structuredClone(p))}
                              className="text-xs font-medium text-[#002F56] hover:underline"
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
                              className="text-xs font-medium text-red-700 hover:underline"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.categoriesTitle}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCategory({
                        name: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        sortOrder: data.categories.length + 1,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addCategory}</span>
                  </button>
                </div>

                {editingCategory && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="space-y-3 text-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        className="px-4 py-2 text-xs text-[#475569]"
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
                        className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveCategory}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.categories.map((cat) => (
                    <div key={cat.id} className="bg-white border border-slate-200 rounded-xl p-5 flex justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-[#002F56]">{getStrictText(cat.name, language, true)}</h3>
                        <p className="text-xs text-[#475569] mt-1">{getStrictText(cat.description, language)}</p>
                      </div>
                      <div className="flex items-start gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingCategory(structuredClone(cat))}
                          className="text-xs text-[#002F56] hover:underline"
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
                          className="text-xs text-red-700 hover:underline"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.ordersTitle}</h2>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder={a.searchOrdersPlaceholder}
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-1.5 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <select
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value)}
                      className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-1.5 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                      className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-1.5 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    >
                      <option value="">{a.allTypes}</option>
                      <option value="retail">{a.retailLabel}</option>
                      <option value="wholesale">{a.wholesaleLabel}</option>
                      <option value="distributor_inquiry">{a.distributorLabel}</option>
                      <option value="consultation_request">{a.consultationLabel}</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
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
                    <tbody className="divide-y divide-slate-200">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-[#475569]">
                            {a.noOrdersFilter}
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="py-3 px-4 font-mono-num font-semibold text-[#002F56] align-top">
                              {order.referenceNumber}
                              <div className="text-[11px] font-normal text-[#475569]">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top">
                              <div className="font-medium">{order.customerName}</div>
                              <div className="text-xs text-[#475569]">
                                {order.phone} · {order.district}
                              </div>
                              <div className="text-[11px] text-[#475569] mt-0.5">
                                {order.deliveryLocation} ·{' '}
                                <span className="font-semibold text-[#002F56]">
                                  {localizePaymentMethod(order.paymentMethod, language)}
                                </span>
                              </div>
                              {order.prescriptionInfo && (
                                <div className="mt-2 p-2.5 rounded-lg bg-[#F1F5F9] border border-[#002F56]/25 text-[11px] text-[#A16207] space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold">{a.rxVerificationDetails}</span>
                                    {order.prescriptionVerified && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#002F56] font-semibold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        {a.rxVerifiedBadge}
                                      </span>
                                    )}
                                  </div>
                                  <div>
                                    {a.prescriberLabel}: <span className="font-semibold">{order.prescriptionInfo.prescriberName}</span>
                                  </div>
                                  {order.prescriptionInfo.clinicName && (
                                    <div>
                                      {a.clinicLabel}: {order.prescriptionInfo.clinicName}
                                    </div>
                                  )}
                                  {order.prescriptionInfo.referenceCode && (
                                    <div className="font-mono-num">Rx #{order.prescriptionInfo.referenceCode}</div>
                                  )}
                                  {order.prescriptionInfo.slipImageUrl && (
                                    <div>
                                      <a
                                        href={order.prescriptionInfo.slipImageUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="underline font-semibold hover:text-[#00447B]"
                                      >
                                        {a.prescriptionSlipLink}
                                      </a>
                                    </div>
                                  )}
                                  <div className="pt-1">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await api.updateOrder(order.id, {
                                            prescriptionVerified: !order.prescriptionVerified,
                                          });
                                          notify('ok', a.toastOrderUpdated);
                                          await syncAll();
                                        } catch (err: any) {
                                          notify('err', localizeError(err?.message, language));
                                        }
                                      }}
                                      className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                                        order.prescriptionVerified
                                          ? 'bg-white border border-[#002F56] text-[#A16207]'
                                          : 'bg-[#EDA100] text-[#001631] hover:bg-[#FCD34D]'
                                      }`}
                                    >
                                      {order.prescriptionVerified ? a.cancel : a.verifyRxBtn}
                                    </button>
                                  </div>
                                </div>
                              )}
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
                                className="border border-slate-200 rounded px-2 py-1 text-xs bg-white max-w-[170px]"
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
                                className="border border-slate-200 rounded px-2 py-1 text-xs bg-white w-full"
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
                                className="border border-slate-200 rounded px-2 py-1 text-[11px] bg-white w-full"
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
                                  className="border border-slate-200 rounded px-2 py-1 text-[11px] flex-1 min-w-[110px]"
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
                                  className="px-2 py-1 rounded bg-[#F1F5F9] text-[#002F56] text-[11px] font-semibold"
                                >
                                  {a.save}
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right align-top">
                              <button
                                type="button"
                                onClick={() => setInvoiceOrder(order)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#002F56] hover:underline"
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
                    <div className="bg-white text-[#002F56] border border-slate-200 print:bg-white print:text-black print:border-slate-300 rounded-xl max-w-2xl w-full p-8 space-y-5">
                      <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                        <div>
                          <h3 className="text-xl font-bold text-[#002F56]">ISHANGI COMPANY LTD</h3>
                          <p className="text-xs text-[#475569]">
                            Ruhango, Rwanda · +250 785 408 252 · ishangicompony@gmail.com
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-[#475569]">{a.invoiceTitle}</div>
                          <div className="font-mono-num font-bold text-[#002F56]">
                            {invoiceOrder.referenceNumber}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-xs text-[#475569]">{a.invoiceCustomer}</div>
                          <div className="font-semibold">{invoiceOrder.customerName}</div>
                          <div>{invoiceOrder.phone}</div>
                        </div>
                        <div>
                          <div className="text-xs text-[#475569]">{a.invoiceDelivery}</div>
                          <div>
                            {invoiceOrder.district} {invoiceOrder.sector ? `· ${invoiceOrder.sector}` : ''}
                          </div>
                          <div>{invoiceOrder.deliveryLocation}</div>
                        </div>
                      </div>
                      {invoiceOrder.prescriptionInfo && (
                        <div className="p-3 rounded-lg bg-[#F1F5F9] border border-[#002F56]/25 text-xs text-[#A16207] space-y-1">
                          <div className="font-bold">{a.rxVerificationDetails}</div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1">
                            <span>
                              {a.prescriberLabel}: <strong>{invoiceOrder.prescriptionInfo.prescriberName}</strong>
                            </span>
                            {invoiceOrder.prescriptionInfo.clinicName && (
                              <span>
                                {a.clinicLabel}: {invoiceOrder.prescriptionInfo.clinicName}
                              </span>
                            )}
                            {invoiceOrder.prescriptionInfo.referenceCode && (
                              <span className="font-mono-num">Rx #{invoiceOrder.prescriptionInfo.referenceCode}</span>
                            )}
                            {invoiceOrder.prescriptionInfo.slipImageUrl && (
                              <a
                                href={invoiceOrder.prescriptionInfo.slipImageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline font-semibold no-print"
                              >
                                {a.prescriptionSlipLink}
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                      <table className="w-full text-sm border-t border-b border-slate-200">
                        <thead>
                          <tr className="text-xs text-[#475569] border-b border-slate-200">
                            <th className="py-2 text-left">{a.invoiceItem}</th>
                            <th className="py-2 text-right">{a.invoiceQty}</th>
                            <th className="py-2 text-right">{a.invoiceDisc}</th>
                            <th className="py-2 text-right">{a.thTotalRwf}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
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
                          className="px-4 py-2 rounded-lg border border-slate-200 text-xs"
                        >
                          {a.close}
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.inventoryTitle}</h2>
                  <select
                    value={invFilterBranchId}
                    onChange={(e) => setInvFilterBranchId(e.target.value)}
                    className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-1.5 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-slate-200 font-semibold text-sm text-[#002F56]">
                    {a.liveStockLevels}
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F1F5F9] text-[#475569]">
                      <tr>
                        <th className="py-2.5 px-4">{a.sku}</th>
                        <th className="py-2.5 px-4">{a.thProduct}</th>
                        <th className="py-2.5 px-4">{a.thBranch}</th>
                        <th className="py-2.5 px-4 text-right">{a.thOnHand}</th>
                        <th className="py-2.5 px-4 text-right">{a.thMinAlert}</th>
                        <th className="py-2.5 px-4">{a.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.inventory
                        .filter((inv) => !invFilterBranchId || inv.branchId === invFilterBranchId)
                        .map((inv) => {
                          const prod = data.products.find((p) => p.id === inv.productId);
                          const br = data.branches.find((b) => b.id === inv.branchId);
                          const threshold = prod?.lowStockThreshold ?? 10;
                          const isOut = inv.quantity <= 0;
                          const isLow = inv.quantity > 0 && inv.quantity <= threshold;
                          return (
                            <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                              <td className="py-2 px-4 font-mono-num text-[#475569]">{prod?.sku || '—'}</td>
                              <td className="py-2 px-4 font-medium text-[#002F56]">
                                {prod ? getStrictText(prod.name, language, true) : inv.productId}
                              </td>
                              <td className="py-2 px-4">{br?.name || inv.branchId}</td>
                              <td className="py-2 px-4 text-right font-mono-num font-bold text-[#002F56]">
                                {inv.quantity}
                              </td>
                              <td className="py-2 px-4 text-right font-mono-num text-[#475569]">{threshold}</td>
                              <td className="py-2 px-4">
                                {isOut ? (
                                  <span className="text-red-700 font-semibold">{a.stockOut}</span>
                                ) : isLow ? (
                                  <span className="text-[#A16207] font-semibold">{a.stockLow}</span>
                                ) : (
                                  <span className="text-[#002F56] font-semibold">{a.stockOk}</span>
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
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-semibold text-[#002F56]">{a.adjustStockTitle}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <select
                        value={invBranchId}
                        onChange={(e) => setInvBranchId(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder={a.movementNotePlaceholder}
                      value={invNote}
                      onChange={(e) => setInvNote(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                      className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                    >
                      {a.applyStockUpdate}
                    </button>
                  </div>

                  {/* Transfer Stock */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-semibold text-[#002F56]">{a.transferStockTitle}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <select
                        value={txFromBranch}
                        onChange={(e) => setTxFromBranch(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder={a.transferNotePlaceholder}
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                      className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                    >
                      {a.executeTransfer}
                    </button>
                  </div>
                </div>

                {/* Movement History */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-slate-200 font-semibold text-sm text-[#002F56]">
                    {a.movementHistoryTitle}
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F1F5F9] text-[#475569]">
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
                    <tbody className="divide-y divide-slate-200">
                      {data.stockMovements.slice(0, 25).map((m) => {
                        const prod = data.products.find((p) => p.id === m.productId);
                        const br = data.branches.find((b) => b.id === m.branchId);
                        return (
                          <tr key={m.id}>
                            <td className="py-2 px-4 font-mono-num text-[#475569]">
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
                            <td className="py-2 px-4 text-[#475569]">{m.note}</td>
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.branchesTitle}</h2>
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
                        phone: '+250 785 408 252',
                        managerName: '',
                        openingHours: 'Mon – Sat: 08:00 – 18:00',
                        description: { en: '', rw: '', fr: '' },
                        image: '',
                        status: 'active',
                        services: ['Retail Counter', 'Order Pickup'],
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addBranch}</span>
                  </button>
                </div>

                {editingBranch && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <h3 className="text-lg font-semibold">
                      {editingBranch.id ? `${a.edit}: ${editingBranch.name}` : a.newBranch}
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-6 space-y-3 text-sm">
                        <input
                          placeholder={a.branchNamePlaceholder}
                          value={editingBranch.name || ''}
                          onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.provincePlaceholder}
                            value={editingBranch.province || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, province: e.target.value })}
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <select
                            value={editingBranch.locationType || 'branch'}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, locationType: e.target.value as any })
                            }
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <input
                            placeholder={a.sectorPlaceholder}
                            value={editingBranch.sector || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, sector: e.target.value })}
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                        </div>
                        <input
                          placeholder={a.addressPlaceholder}
                          value={editingBranch.addressDescription || ''}
                          onChange={(e) =>
                            setEditingBranch({ ...editingBranch, addressDescription: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                            className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <input
                            type="number"
                            step="0.000001"
                            placeholder={a.lngPlaceholder}
                            value={editingBranch.longitude ?? ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, longitude: Number(e.target.value) })
                            }
                            className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.phonePlaceholder}
                            value={editingBranch.phone || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <input
                            placeholder={a.managerPlaceholder}
                            value={editingBranch.managerName || ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, managerName: e.target.value })
                            }
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder={a.hoursPlaceholder}
                            value={editingBranch.openingHours || ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, openingHours: e.target.value })
                            }
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <select
                            value={editingBranch.status || 'active'}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, status: e.target.value as any })
                            }
                            className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          >
                            <option value="active">{a.active}</option>
                            <option value="inactive">{a.inactive}</option>
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {editingBranch.image && (
                            <img
                              src={editingBranch.image}
                              alt={editingBranch.name || ''}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                            />
                          )}
                          <label className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-[#F8FAFC]">
                            <Upload className="w-4 h-4 text-[#002F56]" />
                            <span className="text-xs">{a.uploadBranchPhoto}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  handleFileUpload(f, (url) =>
                                    setEditingBranch((prev) => (prev ? { ...prev, image: url } : prev))
                                  );
                                }
                              }}
                            />
                          </label>
                          {editingBranch.image && (
                            <button
                              type="button"
                              onClick={() => setEditingBranch({ ...editingBranch, image: '' })}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{a.removeImageLabel}</span>
                            </button>
                          )}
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
                        className="px-4 py-2 text-xs text-[#475569]"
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
                        className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveBranch}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.branches.map((b) => (
                    <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-[#002F56] flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#002F56]" />
                            <span>{b.name}</span>
                          </div>
                          <div className="text-xs text-[#475569]">
                            {b.district} {b.sector ? `· ${b.sector}` : ''} · {localizePublishStatus(b.status, language)}
                          </div>
                        </div>
                        <div className="flex gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingBranch(structuredClone(b))}
                            className="text-[#002F56] hover:underline"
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
                              className="text-red-700 hover:underline"
                            >
                              {a.del}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="text-xs text-[#475569]">{b.addressDescription}</div>
                      <div className="text-xs font-mono-num text-[#475569]">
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.discountsTitle}</h2>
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
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addDiscountRule}</span>
                  </button>
                </div>

                {editingDiscount && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-sm">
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        type="number"
                        placeholder={a.minQtyPlaceholder}
                        value={editingDiscount.minQuantity ?? 1}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, minQuantity: Number(e.target.value) })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        type="number"
                        placeholder={a.discountPctPlaceholder}
                        value={editingDiscount.discountPercent ?? 0}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, discountPercent: Number(e.target.value) })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <select
                        value={editingDiscount.customerType || 'all'}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, customerType: e.target.value as any })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="px-4 py-2 text-xs text-[#475569]"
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
                        className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveRule}
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {data.discountRules.map((rule) => (
                    <div key={rule.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                      <div>
                        <div className="font-semibold text-[#002F56]">{getStrictText(rule.name, language, true)}</div>
                        <div className="text-xs text-[#475569] font-mono-num">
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
                          className="text-[#002F56] hover:underline"
                        >
                          {rule.active ? a.pause : a.activate}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDiscount(structuredClone(rule))}
                          className="text-[#002F56] hover:underline"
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
                          className="text-red-700 hover:underline"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.testimonialsTitle}</h2>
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
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addTestimonial}</span>
                  </button>
                </div>

                {editingTestimonial && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-sm">
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        placeholder={a.customerDisplayName}
                        value={editingTestimonial.customerName || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, customerName: e.target.value })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <select
                        value={editingTestimonial.type || 'written'}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, type: e.target.value as any })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        placeholder={a.videoUrlPlaceholder}
                        value={editingTestimonial.videoUrl || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, videoUrl: e.target.value })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        placeholder={a.locationPlaceholder}
                        value={editingTestimonial.location || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, location: e.target.value })
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {editingTestimonial.imageUrl && (
                        <img
                          src={editingTestimonial.imageUrl}
                          alt={editingTestimonial.customerName || ''}
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                        />
                      )}
                      <label className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-[#F8FAFC]">
                        <Upload className="w-4 h-4 text-[#002F56]" />
                        <span className="text-xs">{a.uploadTestimonialPhoto}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) =>
                                setEditingTestimonial((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                              );
                            }
                          }}
                        />
                      </label>
                      {editingTestimonial.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingTestimonial({ ...editingTestimonial, imageUrl: '' })}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{a.removeImageLabel}</span>
                        </button>
                      )}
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
                        className="px-4 py-2 text-xs text-[#475569]"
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
                        className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveTestimonial}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.testimonials.map((item) => (
                    <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                      <div className="flex justify-between">
                        <div className="font-semibold text-[#002F56]">
                          {item.title[language]?.trim() || item.customerName}
                        </div>
                        <div className="flex gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingTestimonial(structuredClone(item))}
                            className="text-[#002F56] hover:underline"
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
                            className="text-red-700 hover:underline"
                          >
                            {a.del}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#475569]">{getStrictText(item.content, language)}</p>
                      <div className="text-[11px] text-[#475569]">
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
                <h2 className="text-2xl font-semibold text-[#002F56]">{a.inquiriesTitle}</h2>
                {data.inquiries.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-[#475569]">
                    {a.noInquiriesYet}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.inquiries.map((inq) => {
                      const replyVal = inquiryReplies[inq.id] ?? inq.adminReply ?? '';
                      return (
                        <div key={inq.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                          <div className="flex flex-wrap justify-between gap-2">
                            <div>
                              <div className="font-semibold text-[#002F56]">{inq.fullName}</div>
                              <div className="text-xs text-[#475569]">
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
                              className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                            >
                              <option value="new">{localizeInquiryStatus('new', language)}</option>
                              <option value="in_review">{localizeInquiryStatus('in_review', language)}</option>
                              <option value="responded">{localizeInquiryStatus('responded', language)}</option>
                              <option value="closed">{localizeInquiryStatus('closed', language)}</option>
                            </select>
                          </div>
                          <p className="text-sm text-[#475569] bg-[#F8FAFC] p-3 rounded-lg border border-slate-200">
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
                              className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                              className="px-3.5 py-1.5 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold shrink-0"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">
                    {isFullAdmin || isCompanyOnlyAdmin ? a.cmsTitle : 'ISHANGI GROUP Profile & Live Streams'}
                  </h2>
                  <div className="flex items-center gap-3">
                    <LanguageSegmented value={cmsLang} onChange={setCmsLang} />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (isFullAdmin || isCompanyOnlyAdmin) {
                            await api.updateSiteContent(cmsDraft);
                          } else {
                            await api.updateGroupSiteContent({
                              groupIntro: cmsDraft.groupIntro,
                              groupHistory: cmsDraft.groupHistory,
                              groupMission: cmsDraft.groupMission,
                              groupVision: cmsDraft.groupVision,
                              groupObjectives: cmsDraft.groupObjectives,
                              groupImpact: cmsDraft.groupImpact,
                              radioShowTitle: cmsDraft.radioShowTitle,
                              radioStreamUrl: cmsDraft.radioStreamUrl,
                              tvShowTitle: cmsDraft.tvShowTitle,
                              tvStreamUrl: cmsDraft.tvStreamUrl,
                            });
                          }
                          notify('ok', a.toastCmsPublished);
                          await syncAll();
                        } catch (err: any) {
                          notify('err', localizeError(err?.message, language));
                        }
                      }}
                      className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                    >
                      {a.publishCms}
                    </button>
                  </div>
                </div>

                {/* Integrated Website Sections & Announcement Routing (Full Admin Only) */}
                {(isFullAdmin || isCompanyOnlyAdmin) && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
                    <div>
                      <h3 className="text-base font-semibold text-[#002F56]">
                        Integrated Website Sections &amp; Routing
                      </h3>
                      <p className="text-xs text-[#475569] mt-0.5">
                        ISHANGI COMPANY LTD (<span className="font-mono-num">/</span>) and ISHANGI GROUP (<span className="font-mono-num">/group</span>) operate inside one unified website application, one domain, and one shared database.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs space-y-1">
                        <div className="font-semibold text-[#002F56]">ISHANGI COMPANY LTD</div>
                        <div className="text-[#475569] font-mono-num">/, /about, /pharmacy, /appointments, /promotions, /products-training, /certificates</div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs space-y-1">
                        <div className="font-semibold text-[#A16207]">ISHANGI GROUP</div>
                        <div className="text-[#475569] font-mono-num">/group, /group/about, /group/radio-tv, /group/entertainment, /group/sports, /group/talent-shows, /group/films, /group/outreach, /group/gallery</div>
                      </div>
                    </div>
                    <div className="max-w-md">
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Announcement Bar Target Section
                      </label>
                      <select
                        value={cmsDraft.announcementTarget || 'both'}
                        onChange={(e) =>
                          setCmsDraft({ ...cmsDraft, announcementTarget: e.target.value as any })
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      >
                        <option value="both">{localizeTargetSiteLabel('both', language)}</option>
                        <option value="company">{localizeTargetSiteLabel('company', language)}</option>
                        <option value="group">{localizeTargetSiteLabel('group', language)}</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Homepage Hero Background Image Manager */}
                {(isFullAdmin || isCompanyOnlyAdmin) && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-[#002F56]">{a.heroBgSectionTitle}</h3>
                      <p className="text-xs text-[#475569] mt-0.5">{a.heroBgSectionDesc}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#002F56] text-[#002F56] text-xs font-semibold cursor-pointer hover:bg-[#F1F5F9]">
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
                      {cmsDraft.heroImage && (
                        <button
                          type="button"
                          onClick={() => setCmsDraft({ ...cmsDraft, heroImage: '' })}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{a.removeImageLabel}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    {cmsDraft.heroImage && (
                      <div className="md:col-span-5 relative h-36 rounded-xl overflow-hidden border border-slate-200 bg-[#F8FAFC]">
                        <img
                          src={cmsDraft.heroImage}
                          alt={a.heroBgSectionTitle}
                          className="w-full h-full object-contain p-1"
                        />
                      </div>
                    )}
                    <div className={cmsDraft.heroImage ? 'md:col-span-7' : 'md:col-span-12'}>
                      <label className="block text-xs font-medium text-[#475569] mb-1">{a.heroBgUrlLabel}</label>
                      <input
                        type="text"
                        readOnly
                        value={cmsDraft.heroImage || ''}
                        placeholder="—"
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono-num bg-[#F8FAFC] text-[#475569] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                  </div>
                </div>
                )}

                {/* Company Contact & Multilingual Copy */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-sm">
                  {(isFullAdmin || isCompanyOnlyAdmin) && (
                  <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">{a.directorNameLabel}</label>
                      <input
                        value={cmsDraft.directorName}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, directorName: e.target.value })}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">{a.phoneWhatsappLabel}</label>
                      <input
                        value={cmsDraft.phone}
                        onChange={(e) =>
                          setCmsDraft({ ...cmsDraft, phone: e.target.value, whatsapp: e.target.value })
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">{a.emailLabel}</label>
                      <input
                        value={cmsDraft.email}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, email: e.target.value })}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[#475569]">
                        {a.announcementBarLabel} ({cmsLang.toUpperCase()})
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs text-[#002F56]">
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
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
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Company Objectives ({cmsLang.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={cmsDraft.aboutObjectives?.[cmsLang] || ''}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutObjectives: {
                              ...(cmsDraft.aboutObjectives || { rw: '', en: '', fr: '' }),
                              [cmsLang]: e.target.value,
                            },
                          })
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Training Registration Fee (RWF)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={cmsDraft.trainingRegistrationFeeRwf ?? 30000}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            trainingRegistrationFeeRwf: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                  </div>
                  </>
                  )}

                  {/* ISHANGI GROUP Subsidiary & Live Radio/TV CMS Settings */}
                  <div className="pt-4 border-t border-slate-200 space-y-4">
                    <h4 className="text-sm font-semibold text-[#002F56]">
                      ISHANGI GROUP Subsidiary Content & Live Radio / TV Settings ({cmsLang.toUpperCase()})
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI GROUP Intro ({cmsLang.toUpperCase()})
                        </label>
                        <textarea
                          rows={2}
                          value={cmsDraft.groupIntro?.[cmsLang] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              groupIntro: { ...(cmsDraft.groupIntro || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI GROUP History ({cmsLang.toUpperCase()})
                        </label>
                        <textarea
                          rows={2}
                          value={cmsDraft.groupHistory?.[cmsLang] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              groupHistory: { ...(cmsDraft.groupHistory || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI GROUP Mission ({cmsLang.toUpperCase()})
                        </label>
                        <textarea
                          rows={2}
                          value={cmsDraft.groupMission?.[cmsLang] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              groupMission: { ...(cmsDraft.groupMission || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI GROUP Vision ({cmsLang.toUpperCase()})
                        </label>
                        <textarea
                          rows={2}
                          value={cmsDraft.groupVision?.[cmsLang] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              groupVision: { ...(cmsDraft.groupVision || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI GROUP Objectives ({cmsLang.toUpperCase()})
                        </label>
                        <textarea
                          rows={2}
                          value={cmsDraft.groupObjectives?.[cmsLang] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              groupObjectives: { ...(cmsDraft.groupObjectives || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI GROUP Community Impact ({cmsLang.toUpperCase()})
                        </label>
                        <textarea
                          rows={2}
                          value={cmsDraft.groupImpact?.[cmsLang] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              groupImpact: { ...(cmsDraft.groupImpact || { rw: '', en: '', fr: '' }), [cmsLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          Radio Online Show Title
                        </label>
                        <input
                          value={cmsDraft.radioShowTitle || ''}
                          onChange={(e) => setCmsDraft({ ...cmsDraft, radioShowTitle: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          Radio Online Stream URL (MP3/AAC/Stream)
                        </label>
                        <input
                          value={cmsDraft.radioStreamUrl || ''}
                          onChange={(e) => setCmsDraft({ ...cmsDraft, radioStreamUrl: e.target.value })}
                          placeholder="https://..."
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI TV Show Title
                        </label>
                        <input
                          value={cmsDraft.tvShowTitle || ''}
                          onChange={(e) => setCmsDraft({ ...cmsDraft, tvShowTitle: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          ISHANGI TV Stream / Video URL (YouTube/MP4)
                        </label>
                        <input
                          value={cmsDraft.tvStreamUrl || ''}
                          onChange={(e) => setCmsDraft({ ...cmsDraft, tvStreamUrl: e.target.value })}
                          placeholder="https://..."
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>
                  </div>

                  {(isFullAdmin || isCompanyOnlyAdmin) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {(['facebook', 'instagram', 'x', 'youtube'] as const).map((net) => (
                      <div key={net}>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          {net === 'x' ? 'Twitter / X URL' : `${net.charAt(0).toUpperCase()}${net.slice(1)} URL`}
                        </label>
                        <input
                          value={cmsDraft.socialLinks[net] || ''}
                          onChange={(e) =>
                            setCmsDraft({
                              ...cmsDraft,
                              socialLinks: { ...cmsDraft.socialLinks, [net]: e.target.value },
                            })
                          }
                          placeholder="https://..."
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    ))}
                  </div>
                  )}
                </div>

                {/* FAQ Editor */}
                {(isFullAdmin || isCompanyOnlyAdmin) && (
                <>
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-[#002F56]">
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F1F5F9] text-[#002F56] text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{a.addFaq}</span>
                    </button>
                  </div>
                  <div className="space-y-3">
                    {cmsDraft.faqs.map((faq, idx) => (
                      <div key={faq.id} className="p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] space-y-2">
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
                            className="flex-1 border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-1.5 font-medium placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCmsDraft({
                                ...cmsDraft,
                                faqs: cmsDraft.faqs.filter((f) => f.id !== faq.id),
                              })
                            }
                            className="text-xs text-red-700 hover:underline px-2"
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
                          className="w-full border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-1.5 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Policies & Medical Disclaimer */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
                  <h3 className="text-base font-semibold text-[#002F56]">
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
                        <label className="block text-xs font-medium text-[#475569] mb-1">{label}</label>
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
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                </>
                )}
              </div>
            )}

            {/* TAB: DOCTORS DIRECTORY */}
            {activeTab === 'doctors' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.doctorsTitle}</h2>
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
                        phone: '+250 785 408 252',
                        email: 'ishangicompony@gmail.com',
                        photoUrl: '',
                        status: 'active',
                        featured: true,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addDoctor}</span>
                  </button>
                </div>

                {editingDoctor && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
                    <h3 className="text-lg font-semibold">
                      {editingDoctor.id ? `${a.editDoctor}: ${editingDoctor.fullName}` : a.addDoctorProfile}
                    </h3>
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        placeholder={a.doctorFullName}
                        value={editingDoctor.fullName || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, fullName: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        placeholder={a.qualificationsLabel}
                        value={editingDoctor.qualifications || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, qualifications: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        placeholder={a.phonePlaceholder}
                        value={editingDoctor.phone || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, phone: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        placeholder={a.availabilityLabel}
                        value={editingDoctor.availability || ''}
                        onChange={(e) => setEditingDoctor({ ...editingDoctor, availability: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 font-mono-num bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                        {editingDoctor.photoUrl && (
                          <img
                            src={editingDoctor.photoUrl}
                            alt={editingDoctor.fullName || ''}
                            className="w-14 h-14 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                          />
                        )}
                        <label className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-[#F8FAFC]">
                          <Upload className="w-4 h-4 text-[#002F56]" />
                          <span className="text-xs">{a.uploadDoctorPhoto}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                handleFileUpload(f, (url) => setEditingDoctor({ ...editingDoctor, photoUrl: url }));
                              }
                            }}
                          />
                        </label>
                        {editingDoctor.photoUrl && (
                          <button
                            type="button"
                            onClick={() => setEditingDoctor({ ...editingDoctor, photoUrl: '' })}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{a.removeImageLabel}</span>
                          </button>
                        )}
                      </div>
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveDoctor}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDoctor(null)}
                        className="px-4 py-2 rounded-lg border border-slate-200 text-xs"
                      >
                        {a.cancel}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.doctors.map((doc) => (
                    <div key={doc.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {doc.photoUrl && (
                            <img
                              src={doc.photoUrl}
                              alt={doc.fullName}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div>
                            <div className="font-semibold text-[#002F56]">{doc.fullName}</div>
                            <div className="text-xs text-[#002F56]">{getStrictText(doc.specialty, language, true)}</div>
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
                      <div className="text-xs text-[#475569]">
                        {doc.availability} · {doc.phone}
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingDoctor(structuredClone(doc))}
                        className="text-xs font-semibold text-[#002F56] hover:underline"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.appointmentsTitle}</h2>
                  <select
                    value={appointmentStatusFilter}
                    onChange={(e) => setAppointmentStatusFilter(e.target.value)}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                  >
                    <option value="">{a.allStatuses}</option>
                    {APPOINTMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {localizeAppointmentStatus(s, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
                      <tr>
                        <th className="py-3 px-4">{a.thReference}</th>
                        <th className="py-3 px-4">{a.thPatient}</th>
                        <th className="py-3 px-4">{a.thDoctorService}</th>
                        <th className="py-3 px-4">{a.thDateTime}</th>
                        <th className="py-3 px-4">{a.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.appointments
                        .filter((apt) => !appointmentStatusFilter || apt.status === appointmentStatusFilter)
                        .map((apt) => (
                          <tr key={apt.id}>
                            <td className="py-3 px-4 font-mono-num font-semibold text-[#002F56]">
                              {apt.referenceNumber}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#002F56]">{apt.patientName}</div>
                              <div className="text-xs text-[#475569] font-mono-num">{apt.phone}</div>
                              {apt.concern && <div className="text-xs text-[#475569] mt-1">{apt.concern}</div>}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <div className="font-semibold">{apt.doctorName}</div>
                              <div className="text-[#475569]">{localizeServiceName(apt.serviceName, language)}</div>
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
                                className="border border-slate-200 rounded px-2 py-1 text-xs bg-white"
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
                <h2 className="text-2xl font-semibold text-[#002F56]">{a.wholesaleTitle}</h2>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
                      <tr>
                        <th className="py-3 px-4">{a.thBusiness}</th>
                        <th className="py-3 px-4">{a.thContact}</th>
                        <th className="py-3 px-4">{a.thLocation}</th>
                        <th className="py-3 px-4">{a.thDiscountPct}</th>
                        <th className="py-3 px-4">{a.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.wholesalePartners.map((wp) => (
                        <tr key={wp.id}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#002F56]">{wp.businessName}</div>
                            <div className="text-xs text-[#002F56]">{localizeBusinessType(wp.businessType, language)}</div>
                            {wp.notes && (
                              <div className="text-[11px] text-[#475569] mt-1 max-w-xs line-clamp-2">{wp.notes}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-medium text-[#002F56]">{wp.contactPerson}</div>
                            <div className="font-mono-num text-[#475569]">{wp.phone}</div>
                            {wp.email && <div className="text-[#475569]">{wp.email}</div>}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div>
                              {wp.province && wp.province !== 'Rwanda'
                                ? `${localizeProvince(wp.province, language)} · ${wp.district}`
                                : wp.district}
                            </div>
                            {wp.businessLocation && wp.businessLocation !== wp.district && (
                              <div className="text-[11px] text-[#64748B]">{wp.businessLocation}</div>
                            )}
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
                              className="w-20 border border-slate-200 rounded px-2 py-1 text-xs font-mono-num"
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
                              className="border border-slate-200 rounded px-2 py-1 text-xs bg-white"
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
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.mediaTitle}</h2>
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
                          thumbnailUrl: '',
                          targetSite: 'both',
                          featured: true,
                          status: 'published',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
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
                          imageUrl: '',
                          targetSite: 'both',
                          status: 'published',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{a.publishNews}</span>
                    </button>
                  </div>
                </div>

                {editingVideo && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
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
                        className="border border-slate-200 rounded-lg px-3 py-2 md:col-span-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <select
                        value={editingVideo.category || 'healthcare_education'}
                        onChange={(e) => setEditingVideo({ ...editingVideo, category: e.target.value as any })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      >
                        <option value="youtube">{a.srcYoutube}</option>
                        <option value="vimeo">{a.srcVimeo}</option>
                        <option value="upload">{a.srcUpload}</option>
                      </select>
                      <input
                        placeholder={a.videoUrlLabel}
                        value={editingVideo.videoUrl || ''}
                        onChange={(e) => setEditingVideo({ ...editingVideo, videoUrl: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <label className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
                        <Upload className="w-4 h-4 text-[#002F56]" />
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
                      {isFullAdmin && (
                        <select
                          value={editingVideo.targetSite || 'both'}
                          onChange={(e) => setEditingVideo({ ...editingVideo, targetSite: e.target.value as any })}
                          className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="both">{localizeTargetSiteLabel('both', language)}</option>
                          <option value="company">{localizeTargetSiteLabel('company', language)}</option>
                          <option value="group">{localizeTargetSiteLabel('group', language)}</option>
                        </select>
                      )}
                      <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                        {editingVideo.thumbnailUrl && (
                          <img
                            src={editingVideo.thumbnailUrl}
                            alt=""
                            className="w-16 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                          />
                        )}
                        <label className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-[#F8FAFC]">
                          <Upload className="w-4 h-4 text-[#002F56]" />
                          <span className="text-xs">{a.uploadVideoThumb}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                handleFileUpload(f, (url) =>
                                  setEditingVideo((prev) => (prev ? { ...prev, thumbnailUrl: url } : prev))
                                );
                              }
                            }}
                          />
                        </label>
                        {editingVideo.thumbnailUrl && (
                          <button
                            type="button"
                            onClick={() => setEditingVideo({ ...editingVideo, thumbnailUrl: '' })}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{a.removeImageLabel}</span>
                          </button>
                        )}
                      </div>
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingVideo.id) {
                              await api.updateVideo(editingVideo.id, editingVideo);
                            } else {
                              await api.createVideo(editingVideo);
                            }
                            setEditingVideo(null);
                            notify('ok', a.toastVideoPublished);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.saveVideo}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingVideo(null)}
                        className="px-4 py-2 rounded-lg border border-slate-200 text-xs"
                      >
                        {a.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {editingNews && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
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
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      {editingNews.imageUrl && (
                        <img
                          src={editingNews.imageUrl}
                          alt=""
                          className="w-16 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                        />
                      )}
                      <label className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-[#F8FAFC]">
                        <Upload className="w-4 h-4 text-[#002F56]" />
                        <span className="text-xs">{a.uploadNewsImage}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) =>
                                setEditingNews((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                              );
                            }
                          }}
                        />
                      </label>
                      {editingNews.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingNews({ ...editingNews, imageUrl: '' })}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{a.removeImageLabel}</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <select
                        value={editingNews.category || 'Healthcare'}
                        onChange={(e) => setEditingNews({ ...editingNews, category: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      >
                        <option value="Healthcare">Healthcare / Pharmacy</option>
                        <option value="Training">Training &amp; Certificates</option>
                        <option value="Media">ISHANGI GROUP Media</option>
                        <option value="Sports">Sports &amp; Football</option>
                        <option value="Outreach">Community Outreach</option>
                      </select>
                      {isFullAdmin && (
                        <select
                          value={editingNews.targetSite || 'both'}
                          onChange={(e) => setEditingNews({ ...editingNews, targetSite: e.target.value as any })}
                          className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="both">{localizeTargetSiteLabel('both', language)}</option>
                          <option value="company">{localizeTargetSiteLabel('company', language)}</option>
                          <option value="group">{localizeTargetSiteLabel('group', language)}</option>
                        </select>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editingNews.id) {
                              await api.updateNews(editingNews.id, editingNews);
                            } else {
                              await api.createNews(editingNews);
                            }
                            setEditingNews(null);
                            notify('ok', a.toastNewsPublished);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', localizeError(err?.message, language));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.publishArticle}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNews(null)}
                        className="px-4 py-2 rounded-lg border border-slate-200 text-xs"
                      >
                        {a.cancel}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.videos.map((v) => (
                    <div key={v.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-semibold text-sm text-[#002F56]">
                          {getStrictText(v.title, language, true)}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingVideo(v)}
                            className="text-xs font-semibold text-[#002F56] hover:underline"
                          >
                            {a.edit}
                          </button>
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
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#002F56]">
                        <span>{v.sourceType.toUpperCase()} · {localizeVideoCategory(v.category, language)}</span>
                        <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[10px] font-semibold">
                          {localizeTargetSiteLabel(v.targetSite, language)}
                        </span>
                      </div>
                    </div>
                  ))}
                  {data.news.map((n) => (
                    <div key={n.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-semibold text-sm text-[#002F56]">
                          {getStrictText(n.title, language, true)}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingNews(n)}
                            className="text-xs font-semibold text-[#002F56] hover:underline"
                          >
                            {a.edit}
                          </button>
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
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                        <span>{a.newsLabel} · {n.publishedAt}</span>
                        <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#002F56] text-[10px] font-semibold">
                          {localizeTargetSiteLabel(n.targetSite, language)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: CUSTOMERS DIRECTORY */}
            {activeTab === 'customers' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#002F56]">{a.customersTitle}</h2>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
                      <tr>
                        <th className="py-3 px-4">{a.thCustomer}</th>
                        <th className="py-3 px-4">{a.thContact}</th>
                        <th className="py-3 px-4">{a.thAccountType}</th>
                        <th className="py-3 px-4">{a.thJoined}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.users
                        .filter((u) => u.role === 'Customer' || u.role === 'Wholesale Customer')
                        .map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 px-4 font-semibold">{u.name}</td>
                            <td className="py-3 px-4 text-xs text-[#475569]">
                              {u.email} {u.phone ? `· ${u.phone}` : ''}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#002F56] font-semibold">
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

            {/* TAB 11: USERS & ADMIN DASHBOARD, RBAC & AUDIT LOGS (SPLIT BY ORGANIZATION) */}
            {activeTab === 'users' && (() => {
              const allUsers = data.users;
              const staffUsers = allUsers.filter(
                (u) => u.role !== 'Customer' && u.role !== 'Wholesale Customer'
              );
              const customerUsers = allUsers.filter(
                (u) => u.role === 'Customer' || u.role === 'Wholesale Customer'
              );
              const fullAdminUsers = staffUsers.filter((u) => FULL_ADMIN_ROLES.includes(u.role));
              const companyUsers = staffUsers.filter((u) => COMPANY_ROLES.includes(u.role));
              const groupUsers = staffUsers.filter((u) => GROUP_ROLES.includes(u.role));
              const activeStaffCount = staffUsers.filter((u) => u.active).length;
              const suspendedStaffCount = staffUsers.length - activeStaffCount;
              const activeCompanyAdmins = companyUsers.filter((u) => u.role === 'Company Admin' && u.active).length;
              const activeGroupAdmins = groupUsers.filter((u) => u.role === 'Group Admin' && u.active).length;

              const q = userSearch.trim().toLowerCase();
              const matchesUserFilter = (u: PublicAdminUser) => {
                if (userStatusFilter === 'active' && !u.active) return false;
                if (userStatusFilter === 'suspended' && u.active) return false;
                if (q) {
                  const hay = `${u.name} ${u.email} ${u.role} ${localizeAdminRole(u.role, language)}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              };

              const filteredFullAdmins = fullAdminUsers.filter(matchesUserFilter);
              const filteredCompanyUsers = companyUsers.filter(matchesUserFilter);
              const filteredGroupUsers = groupUsers.filter(matchesUserFilter);
              const filteredCustomerUsers = customerUsers.filter(matchesUserFilter);

              const aq = auditSearch.trim().toLowerCase();
              const filteredAuditLogs = data.auditLogs.filter((log) => {
                if (!aq) return true;
                return `${log.actorName} ${log.actorRole} ${log.action} ${log.details}`.toLowerCase().includes(aq);
              });

              const effectiveOrg: 'company' | 'group' = isGroupWorkspace
                ? 'group'
                : isCompanyOnlyAdmin
                  ? 'company'
                  : newUserOrg;
              const assignableRoles =
                effectiveOrg === 'group' ? GROUP_ROLES : COMPANY_ROLES;
              const selectedCreateRole = assignableRoles.includes(newUserRole)
                ? newUserRole
                : assignableRoles[0];

              const roleScopeSummary = (() => {
                if (selectedCreateRole === 'Group Admin') {
                  return language === 'rw'
                    ? 'Igenzura ISHANGI GROUP gusa: TV, Radio, Siporo, Movie, Impano, Amakuru n’abakozi ba Group.'
                    : language === 'fr'
                      ? 'Contrôle ISHANGI GROUP uniquement : TV, Radio, Sports, Films, Talents, Actualités et staff Groupe.'
                      : 'Controls ISHANGI GROUP only: TV, Radio, Sports, Movies, Talent, News & Group staff accounts.';
                }
                if (selectedCreateRole === 'Media Manager') {
                  return language === 'rw'
                    ? 'Ikora kuri TV, Radio, Siporo, Movie, Impano n’ibikorwa bya ISHANGI GROUP gusa.'
                    : language === 'fr'
                      ? 'Gère les médias, vidéos et activités ISHANGI GROUP uniquement.'
                      : 'Manages TV, Radio, Sports, Movies, Talent & Group content only.';
                }
                if (selectedCreateRole === 'Company Admin') {
                  return language === 'rw'
                    ? 'Igenzura ISHANGI COMPANY LTD gusa: Farumasi, Abaganga, Amahugurwa, Amashami, Ububiko n’abakozi.'
                    : language === 'fr'
                      ? 'Contrôle ISHANGI COMPANY LTD uniquement : Pharmacie, Médecins, Formations, Agences, Stock et staff.'
                      : 'Controls ISHANGI COMPANY LTD only: Pharmacy, Doctors, Training, Branches, Inventory & Company staff.';
                }
                return language === 'rw'
                  ? `Uruhare rwa ${localizeAdminRole(selectedCreateRole, language)} muri ISHANGI COMPANY LTD gusa.`
                  : language === 'fr'
                    ? `Accès limité au rôle ${localizeAdminRole(selectedCreateRole, language)} dans ISHANGI COMPANY LTD.`
                    : `Scoped access for ${localizeAdminRole(selectedCreateRole, language)} inside ISHANGI COMPANY LTD.`;
              })();

              const formatLastLogin = (iso?: string | null) => {
                if (!iso) {
                  return language === 'rw' ? 'Ntiyigeze yinjira' : language === 'fr' ? 'Jamais' : 'Never';
                }
                try {
                  return new Date(iso).toLocaleString();
                } catch {
                  return '—';
                }
              };

              const renderUserTable = (
                title: string,
                subtitle: string,
                usersList: PublicAdminUser[],
                allowedRowRoles: AdminRole[],
                accent: 'navy' | 'royal' | 'amber',
                showBranchColumn: boolean
              ) => {
                const headerBg =
                  accent === 'royal'
                    ? 'bg-[#0038a8] text-white'
                    : accent === 'amber'
                      ? 'bg-slate-800 text-white'
                      : 'bg-[#002F56] text-white';
                const badgeClass =
                  accent === 'royal'
                    ? 'bg-blue-50 text-[#0038a8] border-blue-200'
                    : accent === 'amber'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-[#002F56] border-slate-200';
                return (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                    <div className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 ${headerBg}`}>
                      <div>
                        <h3 className="text-sm font-bold">{title}</h3>
                        <p className="text-[11px] text-white/80">{subtitle}</p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold font-mono-num">
                        {usersList.length}
                      </span>
                    </div>
                    {usersList.length === 0 ? (
                      <div className="p-6 text-xs text-[#475569]">
                        {q || userStatusFilter !== 'all'
                          ? language === 'rw'
                            ? 'Nta konti ihuye n’ibyo washakishije.'
                            : language === 'fr'
                              ? 'Aucun compte ne correspond à vos filtres.'
                              : 'No accounts match your current search or filter.'
                          : language === 'rw'
                            ? 'Nta bakozi barandikwa muri iki gice. Koresha ifishi iri hejuru ubongeremo.'
                            : language === 'fr'
                              ? 'Aucun compte dans cette section. Utilisez le formulaire ci-dessus pour en ajouter.'
                              : 'No accounts yet in this section. Use the form above to add one.'}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
                            <tr>
                              <th className="py-2.5 px-4">{a.thName}</th>
                              <th className="py-2.5 px-4">{a.thEmail}</th>
                              <th className="py-2.5 px-4">{a.thRole}</th>
                              {showBranchColumn && <th className="py-2.5 px-4">{a.thAssignedBranch}</th>}
                              <th className="py-2.5 px-4">
                                {language === 'rw' ? 'Yinjiriye bwa nyuma' : language === 'fr' ? 'Dernière connexion' : 'Last Login'}
                              </th>
                              <th className="py-2.5 px-4">{a.status}</th>
                              <th className="py-2.5 px-4 text-right">{a.thAction}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {usersList.map((u) => {
                              const isSelf = u.id === currentUser.id;
                              const isSuperTarget = u.role === 'Super Administrator';
                              const canEditTarget =
                                !isSuperTarget || currentUser.role === 'Super Administrator';
                              return (
                                <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                                  <td className="py-2.5 px-4 font-medium">
                                    <div className="flex items-center gap-2">
                                      <span>{u.name}</span>
                                      {isSelf && (
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${badgeClass}`}>
                                          {language === 'rw' ? 'Wowe' : language === 'fr' ? 'Vous' : 'You'}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-4 text-xs text-[#475569]">{u.email}</td>
                                  <td className="py-2.5 px-4 text-xs">
                                    {canEditTarget ? (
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
                                        className="border border-slate-200 rounded px-2 py-1 text-xs bg-white"
                                      >
                                        {allowedRowRoles.map((r) => (
                                          <option key={r} value={r}>
                                            {localizeAdminRole(r, language)}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <span className={`text-xs px-2 py-0.5 rounded border font-semibold ${badgeClass}`}>
                                        {localizeAdminRole(u.role, language)}
                                      </span>
                                    )}
                                  </td>
                                  {showBranchColumn && (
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
                                        className="border border-slate-200 rounded px-2 py-1 text-xs bg-white"
                                      >
                                        <option value="">{a.allBranches}</option>
                                        {data.branches.map((b) => (
                                          <option key={b.id} value={b.id}>
                                            {b.name}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  )}
                                  <td className="py-2.5 px-4 text-[11px] font-mono-num text-[#64748B] whitespace-nowrap">
                                    {formatLastLogin(u.lastLoginAt)}
                                  </td>
                                  <td className="py-2.5 px-4 text-xs">
                                    <span
                                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                        u.active
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : 'bg-red-50 text-red-700 border border-red-200'
                                      }`}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full ${u.active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                                      {u.active ? a.active : a.suspended}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-2.5">
                                      {canEditTarget && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setPasswordResetUser(u);
                                            setPasswordResetValue('');
                                          }}
                                          className="inline-flex items-center gap-1 text-xs text-[#0038a8] hover:underline font-medium cursor-pointer"
                                        >
                                          <KeyRound className="w-3 h-3" />
                                          <span>
                                            {language === 'rw' ? 'Ijambo ry’ibanga' : language === 'fr' ? 'Mot de passe' : 'Password'}
                                          </span>
                                        </button>
                                      )}
                                      {!isSelf && canEditTarget ? (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            try {
                                              await api.updateAdminUser(u.id, { active: !u.active });
                                              notify('ok', a.toastUserUpdated);
                                              await syncAll();
                                            } catch (err: any) {
                                              notify('err', localizeError(err?.message, language));
                                            }
                                          }}
                                          className={`text-xs hover:underline font-medium cursor-pointer ${
                                            u.active ? 'text-red-600' : 'text-emerald-700'
                                          }`}
                                        >
                                          {u.active ? a.suspend : a.activate}
                                        </button>
                                      ) : !canEditTarget ? (
                                        <span className="text-[11px] text-slate-400">—</span>
                                      ) : null}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              };

              const showCompanySection =
                !isGroupWorkspace && (userOrgFilter === 'all' || userOrgFilter === 'company');
              const showGroupSection =
                !isCompanyOnlyAdmin && (userOrgFilter === 'all' || userOrgFilter === 'group');
              const showSuperSection =
                isFullAdmin && (userOrgFilter === 'all' || userOrgFilter === 'super');
              const showCustomerSection =
                !isGroupWorkspace && (userOrgFilter === 'all' || userOrgFilter === 'customers');

              return (
                <div className="space-y-6">
                  {/* Dashboard Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-semibold text-[#002F56]">{a.usersTitle}</h2>
                      <p className="text-xs text-[#475569] mt-0.5">
                        {language === 'rw'
                          ? 'Ikibaho cyo gucunga abayobozi, abakozi n’abakiriya. Inshingano za ISHANGI COMPANY LTD na ISHANGI GROUP ziratandukanye.'
                          : language === 'fr'
                            ? 'Tableau de bord de gestion des administrateurs, du staff et des clients.'
                            : 'User & Admin dashboard for managing roles, access boundaries, and account activity across organizations.'}
                      </p>
                    </div>
                    {isFullAdmin && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setNewUserOrg('company');
                            setNewUserRole('Company Admin');
                            document.getElementById('admin-create-user-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#002F56] text-white text-xs font-semibold hover:bg-[#002244] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Company Admin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewUserOrg('group');
                            setNewUserRole('Group Admin');
                            setNewUserBranchId('');
                            document.getElementById('admin-create-user-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0038a8] text-white text-xs font-semibold hover:bg-[#002d8a] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Group Admin</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* KPI Summary Dashboard Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                        <span>{language === 'rw' ? 'Abakozi & Admins' : language === 'fr' ? 'Staff & Admins' : 'Admin & Staff'}</span>
                        <Users className="w-4 h-4 text-[#002F56]" />
                      </div>
                      <div className="mt-2 text-2xl font-bold font-mono-num text-[#002F56]">{staffUsers.length}</div>
                      <div className="mt-1 text-[11px] text-[#64748B]">
                        <span className="text-emerald-700 font-semibold">{activeStaffCount} {a.active}</span>
                        {suspendedStaffCount > 0 && (
                          <span> · <span className="text-red-600 font-semibold">{suspendedStaffCount} {a.suspended}</span></span>
                        )}
                      </div>
                    </div>

                    {!isGroupWorkspace && (
                      <div className="bg-white border border-[#002F56]/20 rounded-xl p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#002F56]">
                          <span>ISHANGI COMPANY</span>
                          <Building2 className="w-4 h-4 text-[#002F56]" />
                        </div>
                        <div className="mt-2 text-2xl font-bold font-mono-num text-[#002F56]">{companyUsers.length + (isFullAdmin ? fullAdminUsers.length : 0)}</div>
                        <div className="mt-1 text-[11px] text-[#64748B]">
                          {isFullAdmin
                            ? `${fullAdminUsers.length} Super · ${activeCompanyAdmins} Company Admin`
                            : `${activeCompanyAdmins} Company Admin ${a.active}`}
                        </div>
                      </div>
                    )}

                    {!isCompanyOnlyAdmin && (
                      <div className="bg-white border border-[#0038a8]/25 rounded-xl p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#0038a8]">
                          <span>ISHANGI GROUP</span>
                          <Radio className="w-4 h-4 text-[#0038a8]" />
                        </div>
                        <div className="mt-2 text-2xl font-bold font-mono-num text-[#0038a8]">{groupUsers.length}</div>
                        <div className="mt-1 text-[11px] text-[#64748B]">
                          {activeGroupAdmins > 0
                            ? `${activeGroupAdmins} Group Admin ${a.active}`
                            : language === 'rw'
                              ? 'Nta Group Admin urashyirwaho'
                              : language === 'fr'
                                ? 'Aucun Group Admin configuré'
                                : 'No Group Admin yet'}
                        </div>
                      </div>
                    )}

                    {!isGroupWorkspace ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                          <span>{language === 'rw' ? 'Abakiriya biyandikishije' : language === 'fr' ? 'Comptes clients' : 'Customer Accounts'}</span>
                          <UserCheck className="w-4 h-4 text-[#EDA100]" />
                        </div>
                        <div className="mt-2 text-2xl font-bold font-mono-num text-[#002F56]">{customerUsers.length}</div>
                        <div className="mt-1 text-[11px] text-[#64748B]">
                          {customerUsers.filter((u) => u.role === 'Wholesale Customer').length}{' '}
                          {language === 'rw' ? 'abarangura' : language === 'fr' ? 'grossistes' : 'wholesale'} ·{' '}
                          {customerUsers.filter((u) => u.role === 'Customer').length}{' '}
                          {language === 'rw' ? 'basanzwe' : language === 'fr' ? 'standards' : 'retail'}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                          <span>{language === 'rw' ? 'Ibikorwa byanditswe' : language === 'fr' ? 'Journal d’audit' : 'Audit Events'}</span>
                          <Shield className="w-4 h-4 text-[#0038a8]" />
                        </div>
                        <div className="mt-2 text-2xl font-bold font-mono-num text-[#0038a8]">{data.auditLogs.length}</div>
                        <div className="mt-1 text-[11px] text-[#64748B]">
                          {language === 'rw' ? 'Ibyakozwe muri Group' : language === 'fr' ? 'Activité Groupe' : 'Tracked Group actions'}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Two-Admin Overview Banner */}
                  {isFullAdmin && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#002F56]/25 bg-white p-4 space-y-2 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#002F56]">
                            1. ISHANGI COMPANY LTD · Super Admin
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EDA100]/20 text-[#002F56]">
                            {fullAdminUsers.length} active
                          </span>
                        </div>
                        <p className="text-xs text-[#475569]">
                          {language === 'rw'
                            ? 'Igenzura ISHANGI COMPANY LTD na ISHANGI GROUP byombi.'
                            : language === 'fr'
                              ? 'Contrôle ISHANGI COMPANY LTD et ISHANGI GROUP.'
                              : 'Controls both ISHANGI COMPANY LTD and ISHANGI GROUP.'}
                        </p>
                        <div className="text-xs font-medium text-[#002F56]">
                          {fullAdminUsers.map((u) => `${u.name} (${u.email})`).join(', ') || '—'}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#0038a8]/30 bg-white p-4 space-y-2 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#0038a8]">
                            2. ISHANGI GROUP · Group Admin
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-[#0038a8]">
                            {activeGroupAdmins} active
                          </span>
                        </div>
                        <p className="text-xs text-[#475569]">
                          {language === 'rw'
                            ? 'Igenzura ISHANGI GROUP gusa (TV, Radio, Siporo, Movie, Impano).'
                            : language === 'fr'
                              ? 'Contrôle ISHANGI GROUP uniquement (TV, Radio, Sports, Films, Talents).'
                              : 'Controls ISHANGI GROUP only (TV, Radio, Sports, Movies, Talent).'}
                        </p>
                        {groupUsers.filter((u) => u.role === 'Group Admin').length > 0 ? (
                          <div className="text-xs font-medium text-[#0038a8]">
                            {groupUsers
                              .filter((u) => u.role === 'Group Admin')
                              .map((u) => `${u.name} (${u.email})`)
                              .join(', ')}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setNewUserOrg('group');
                              setNewUserRole('Group Admin');
                              setNewUserBranchId('');
                              document.getElementById('admin-create-user-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0038a8] text-white text-xs font-semibold hover:bg-[#002d8a] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {language === 'rw'
                                ? 'Kora Group Admin Ubu'
                                : language === 'fr'
                                  ? 'Créer Group Admin'
                                  : 'Create Group Admin Now'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Search & Filter Toolbar */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center gap-3 shadow-xs">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder={
                          language === 'rw'
                            ? 'Shakisha izina, imeri cyangwa uruhare...'
                            : language === 'fr'
                              ? 'Rechercher nom, email ou rôle...'
                              : 'Search by name, email, or role...'
                        }
                        className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <select
                      value={userOrgFilter}
                      onChange={(e) => setUserOrgFilter(e.target.value as any)}
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
                    >
                      <option value="all">{language === 'rw' ? 'Ibice byose' : language === 'fr' ? 'Tous les groupes' : 'All Groups'}</option>
                      {isFullAdmin && <option value="super">Super Administrators</option>}
                      {!isGroupWorkspace && <option value="company">ISHANGI COMPANY LTD</option>}
                      {!isCompanyOnlyAdmin && <option value="group">ISHANGI GROUP</option>}
                      {!isGroupWorkspace && (
                        <option value="customers">
                          {language === 'rw' ? 'Abakiriya' : language === 'fr' ? 'Clients' : 'Customers'}
                        </option>
                      )}
                    </select>
                    <select
                      value={userStatusFilter}
                      onChange={(e) => setUserStatusFilter(e.target.value as any)}
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
                    >
                      <option value="all">{language === 'rw' ? 'Imimerere yose' : language === 'fr' ? 'Tous les statuts' : 'All Statuses'}</option>
                      <option value="active">{a.active}</option>
                      <option value="suspended">{a.suspended}</option>
                    </select>
                    {(userSearch || userOrgFilter !== 'all' || userStatusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserSearch('');
                          setUserOrgFilter('all');
                          setUserStatusFilter('all');
                        }}
                        className="text-xs font-semibold text-[#002F56] hover:underline px-2 cursor-pointer"
                      >
                        {language === 'rw' ? 'Siba' : language === 'fr' ? 'Réinitialiser' : 'Reset'}
                      </button>
                    )}
                  </div>

                  {/* Create Admin / Staff User */}
                  <div id="admin-create-user-card" className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#002F56]">
                        <Shield className="w-4 h-4 text-[#002F56]" />
                        <span>{a.addStaffTitle}</span>
                      </div>
                      {isFullAdmin && (
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setNewUserOrg('company');
                              setNewUserRole('Company Admin');
                            }}
                            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                              effectiveOrg === 'company'
                                ? 'bg-[#002F56] text-white shadow-xs'
                                : 'text-slate-600 hover:text-[#002F56]'
                            }`}
                          >
                            ISHANGI COMPANY LTD
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNewUserOrg('group');
                              setNewUserRole('Group Admin');
                              setNewUserBranchId('');
                            }}
                            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                              effectiveOrg === 'group'
                                ? 'bg-[#0038a8] text-white shadow-xs'
                                : 'text-slate-600 hover:text-[#0038a8]'
                            }`}
                          >
                            ISHANGI GROUP
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className={`rounded-lg border px-3.5 py-2 text-xs ${
                        effectiveOrg === 'group'
                          ? 'bg-blue-50/70 border-blue-200 text-[#0038a8]'
                          : 'bg-[#F8FAFC] border-slate-200 text-[#002F56]'
                      }`}
                    >
                      <span className="font-semibold">
                        {language === 'rw' ? 'Uburenganzira:' : language === 'fr' ? 'Portée :' : 'Access scope:'}
                      </span>{' '}
                      {roleScopeSummary}
                    </div>

                    <div className={`grid grid-cols-1 gap-3 text-sm ${effectiveOrg === 'company' ? 'md:grid-cols-5' : 'md:grid-cols-4'}`}>
                      <input
                        placeholder={a.fullName}
                        value={newUserName}
                        onChange={(e) => setNewUserName(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <input
                        placeholder={a.emailLabel}
                        type="email"
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <select
                        value={selectedCreateRole}
                        onChange={(e) => setNewUserRole(e.target.value as AdminRole)}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] focus:outline-none focus:border-[#002F56]"
                      >
                        {assignableRoles.map((r) => (
                          <option key={r} value={r}>
                            {localizeAdminRole(r, language)}
                          </option>
                        ))}
                      </select>
                      {effectiveOrg === 'company' && (
                        <select
                          value={newUserBranchId}
                          onChange={(e) => setNewUserBranchId(e.target.value)}
                          className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="">{a.allBranches}</option>
                          {data.branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        placeholder={a.passwordMin8}
                        type="password"
                        value={newUserPassword}
                        onChange={(e) => setNewUserPassword(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.createAdminUser({
                            name: newUserName,
                            email: newUserEmail,
                            role: selectedCreateRole,
                            branchId: effectiveOrg === 'company' ? newUserBranchId || null : null,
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
                      className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        effectiveOrg === 'group'
                          ? 'bg-[#f59e0b] text-[#041b4d]'
                          : 'bg-[#EDA100] text-[#001631]'
                      }`}
                    >
                      {effectiveOrg === 'group'
                        ? language === 'rw'
                          ? 'Ongeramo Umukozi wa ISHANGI GROUP'
                          : language === 'fr'
                            ? 'Créer un compte ISHANGI GROUP'
                            : 'Create ISHANGI GROUP User'
                        : language === 'rw'
                          ? 'Ongeramo Umukozi wa ISHANGI COMPANY LTD'
                          : language === 'fr'
                            ? 'Créer un compte ISHANGI COMPANY LTD'
                            : 'Create ISHANGI COMPANY LTD User'}
                    </button>
                  </div>

                  {/* Separated Organization Tables */}
                  {showSuperSection &&
                    renderUserTable(
                      'Super Administrators',
                      language === 'rw'
                        ? 'Abayobozi bakuru bagenzura ibigo byombi (Company Ltd & Group)'
                        : language === 'fr'
                          ? 'Administrateurs complets gérant les deux organisations'
                          : 'Full administrators overseeing both ISHANGI COMPANY LTD and ISHANGI GROUP',
                      filteredFullAdmins,
                      FULL_ADMIN_ROLES,
                      'amber',
                      false
                    )}

                  {showCompanySection &&
                    renderUserTable(
                      'ISHANGI COMPANY LTD Users',
                      language === 'rw'
                        ? 'Farumasi, Abaganga, Amahugurwa, Amashami, Ububiko na Company Admin'
                        : language === 'fr'
                          ? 'Pharmacie, Médecins, Formations, Agences, Stock et Admin Entreprise'
                          : 'Pharmacy, Doctors, Training, Branches, Inventory & Company Admin',
                      filteredCompanyUsers,
                      COMPANY_ROLES,
                      'navy',
                      true
                    )}

                  {showGroupSection &&
                    renderUserTable(
                      'ISHANGI GROUP Users',
                      language === 'rw'
                        ? 'TV, Radio, Siporo, Movie, Impano, Amakuru na Group Admin'
                        : language === 'fr'
                          ? 'TV, Radio, Sports, Films, Talents, Actualités et Admin Groupe'
                          : 'TV, Radio, Sports, Movies, Talent, News & Group Admin',
                      filteredGroupUsers,
                      GROUP_ROLES,
                      'royal',
                      false
                    )}

                  {/* Registered Customers & Wholesale Accounts Table */}
                  {showCustomerSection && (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                      <div className="px-5 py-3.5 bg-slate-700 text-white flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold">
                            {language === 'rw'
                              ? 'Konti z’Abakiriya n’Abarangura'
                              : language === 'fr'
                                ? 'Comptes Clients & Grossistes'
                                : 'Registered Customer & Wholesale Accounts'}
                          </h3>
                          <p className="text-[11px] text-white/80">
                            {language === 'rw'
                              ? 'Bafite uburenganzira ku rubuga rusange gusa (ntibagera muri Admin).'
                              : language === 'fr'
                                ? 'Accès espace client uniquement (sans accès administrateur).'
                                : 'Public customer portal accounts only (no admin panel access).'}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold font-mono-num">
                          {filteredCustomerUsers.length}
                        </span>
                      </div>
                      {filteredCustomerUsers.length === 0 ? (
                        <div className="p-6 text-xs text-[#475569]">
                          {language === 'rw' ? 'Nta mukiriya ugaragara.' : language === 'fr' ? 'Aucun compte client trouvé.' : 'No customer accounts match your filter.'}
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
                              <tr>
                                <th className="py-2.5 px-4">{a.thName}</th>
                                <th className="py-2.5 px-4">{a.thEmail}</th>
                                <th className="py-2.5 px-4">{a.thRole}</th>
                                <th className="py-2.5 px-4">
                                  {language === 'rw' ? 'Yinjiriye bwa nyuma' : language === 'fr' ? 'Dernière connexion' : 'Last Login'}
                                </th>
                                <th className="py-2.5 px-4">{a.status}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {filteredCustomerUsers.map((u) => (
                                <tr key={u.id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-4 font-medium">{u.name}</td>
                                  <td className="py-2.5 px-4 text-xs text-[#475569]">{u.email}</td>
                                  <td className="py-2.5 px-4 text-xs">
                                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[#002F56] font-medium">
                                      {localizeAdminRole(u.role, language)}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-4 text-[11px] font-mono-num text-[#64748B] whitespace-nowrap">
                                    {formatLastLogin(u.lastLoginAt)}
                                  </td>
                                  <td className="py-2.5 px-4 text-xs">
                                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${u.active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${u.active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                                      {u.active ? a.active : a.suspended}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Password Reset Modal */}
                  {passwordResetUser && (
                    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-[#002F56] flex items-center gap-2">
                              <KeyRound className="w-4 h-4 text-[#0038a8]" />
                              <span>
                                {language === 'rw'
                                  ? 'Hindura Ijambo ry’Ibanga'
                                  : language === 'fr'
                                    ? 'Réinitialiser le mot de passe'
                                    : 'Reset Password'}
                              </span>
                            </h3>
                            <p className="text-xs text-[#64748B] mt-1">
                              {passwordResetUser.name} ({passwordResetUser.email})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPasswordResetUser(null);
                              setPasswordResetValue('');
                            }}
                            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <input
                          type="password"
                          autoFocus
                          value={passwordResetValue}
                          onChange={(e) => setPasswordResetValue(e.target.value)}
                          placeholder={a.passwordMin8}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#002F56] focus:outline-none focus:border-[#002F56]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPasswordResetUser(null);
                              setPasswordResetValue('');
                            }}
                            className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#475569] hover:bg-slate-50 cursor-pointer"
                          >
                            {a.cancel || 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={passwordResetBusy || passwordResetValue.length < 8}
                            onClick={async () => {
                              setPasswordResetBusy(true);
                              try {
                                await api.updateAdminUser(passwordResetUser.id, { password: passwordResetValue });
                                notify(
                                  'ok',
                                  language === 'rw'
                                    ? 'Ijambo ry’ibanga ryahinduwe neza.'
                                    : language === 'fr'
                                      ? 'Mot de passe mis à jour.'
                                      : 'Password updated successfully.'
                                );
                                setPasswordResetUser(null);
                                setPasswordResetValue('');
                                await syncAll();
                              } catch (err: any) {
                                notify('err', localizeError(err?.message, language));
                              } finally {
                                setPasswordResetBusy(false);
                              }
                            }}
                            className="px-4 py-2 rounded-lg bg-[#002F56] text-white text-xs font-bold hover:bg-[#002244] disabled:opacity-50 cursor-pointer"
                          >
                            {passwordResetBusy
                              ? '...'
                              : language === 'rw'
                                ? 'Bika Ijambo ry’Ibanga'
                                : language === 'fr'
                                  ? 'Enregistrer'
                                  : 'Save Password'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Searchable Activity Audit Log */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                    <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 font-semibold text-sm text-[#002F56]">
                        <span>{a.auditLogTitle}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-mono-num text-[#475569]">
                          {filteredAuditLogs.length}
                        </span>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder={
                            language === 'rw'
                              ? 'Shakisha ibyakozwe...'
                              : language === 'fr'
                                ? 'Filtrer le journal...'
                                : 'Filter activity log...'
                          }
                          className="w-full border border-slate-200 rounded-lg pl-8 pr-2.5 py-1 text-xs bg-[#F8FAFC] text-[#002F56] focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#F1F5F9] text-[#475569]">
                          <tr>
                            <th className="py-2 px-4">{a.thTimestamp}</th>
                            <th className="py-2 px-4">{a.thActor}</th>
                            <th className="py-2 px-4">{a.thAction}</th>
                            <th className="py-2 px-4">{a.thDetails}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredAuditLogs.slice(0, 30).map((log) => (
                            <tr key={log.id} className="hover:bg-slate-50/70">
                              <td className="py-2 px-4 font-mono-num text-[#475569] whitespace-nowrap">
                                {new Date(log.createdAt).toLocaleString()}
                              </td>
                              <td className="py-2 px-4 font-medium">
                                {log.actorName} ({localizeAdminRole(log.actorRole, language)})
                              </td>
                              <td className="py-2 px-4 font-mono-num">{log.action}</td>
                              <td className="py-2 px-4 text-[#475569]">{log.details}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* TAB: PROMOTIONS & DOCTOR ANNOUNCEMENTS */}
            {activeTab === 'promotions' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.tabPromotions}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPromotion({
                        title: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        discountText: '',
                        startDate: new Date().toISOString().slice(0, 10),
                        endDate: '',
                        relatedProductId: null,
                        relatedService: '',
                        announcedBy: currentUser.name,
                        imageUrl: '',
                        targetSite: 'company',
                        status: 'active',
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{a.addProduct.replace('Product', 'Promotion').replace('Umuti', 'Poromosiyo')}</span>
                  </button>
                </div>

                {editingPromotion && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        if (editingPromotion.id) {
                          await api.updatePromotion(editingPromotion.id, editingPromotion);
                        } else {
                          await api.createPromotion(editingPromotion);
                        }
                        setEditingPromotion(null);
                        notify('ok', a.toastCmsPublished);
                        await syncAll();
                      } catch (err: any) {
                        notify('err', localizeError(err?.message, language));
                      }
                    }}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm"
                  >
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          Title ({langTag}) *
                        </label>
                        <input
                          required
                          value={editingPromotion.title?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              title: { ...(editingPromotion.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Discount / Offer Badge</label>
                        <input
                          value={editingPromotion.discountText || ''}
                          onChange={(e) => setEditingPromotion({ ...editingPromotion, discountText: e.target.value })}
                          placeholder="e.g. -15% / Free Doctor Follow-up"
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Announced By (Doctor/Admin)</label>
                        <input
                          value={editingPromotion.announcedBy || ''}
                          onChange={(e) => setEditingPromotion({ ...editingPromotion, announcedBy: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Related Medicine</label>
                        <select
                          value={editingPromotion.relatedProductId || ''}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              relatedProductId: e.target.value || null,
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="">—</option>
                          {data.products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {getStrictText(p.name, language, true)} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Start Date</label>
                        <input
                          type="date"
                          value={editingPromotion.startDate || ''}
                          onChange={(e) => setEditingPromotion({ ...editingPromotion, startDate: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">End Date</label>
                        <input
                          type="date"
                          value={editingPromotion.endDate || ''}
                          onChange={(e) => setEditingPromotion({ ...editingPromotion, endDate: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">{a.status}</label>
                        <select
                          value={editingPromotion.status || 'active'}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              status: e.target.value as Promotion['status'],
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          {(['active', 'upcoming', 'ended', 'draft'] as const).map((s) => (
                            <option key={s} value={s}>
                              {localizePromotionStatus(s, language)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Related Service</label>
                        <input
                          value={editingPromotion.relatedService || ''}
                          onChange={(e) => setEditingPromotion({ ...editingPromotion, relatedService: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          Display on Website
                        </label>
                        <select
                          value={editingPromotion.targetSite || 'company'}
                          onChange={(e) =>
                            setEditingPromotion({
                              ...editingPromotion,
                              targetSite: e.target.value as Promotion['targetSite'],
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="company">{localizeTargetSiteLabel('company', language)}</option>
                          <option value="group">{localizeTargetSiteLabel('group', language)}</option>
                          <option value="both">{localizeTargetSiteLabel('both', language)}</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Description ({langTag})
                      </label>
                      <textarea
                        rows={3}
                        value={editingPromotion.description?.[formLang] || ''}
                        onChange={(e) =>
                          setEditingPromotion({
                            ...editingPromotion,
                            description: {
                              ...(editingPromotion.description || { en: '', rw: '', fr: '' }),
                              [formLang]: e.target.value,
                            },
                          })
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-[#F1F5F9]">
                        <Upload className="w-4 h-4 text-[#002F56]" />
                        <span>{a.uploadImage}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) =>
                                setEditingPromotion((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                              );
                            }
                          }}
                        />
                      </label>
                      {editingPromotion.imageUrl && (
                        <img
                          src={editingPromotion.imageUrl}
                          alt=""
                          className="h-14 w-20 object-contain rounded border border-slate-200"
                        />
                      )}
                    </div>

                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingPromotion(null)}
                        className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
                      >
                        {a.cancel}
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.promotions.map((promo) => (
                    <div key={promo.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#002F56] font-semibold">
                              {localizePromotionStatus(promo.status, language)}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569] text-[10px] font-semibold">
                              {localizeTargetSiteLabel(promo.targetSite || 'company', language)}
                            </span>
                          </div>
                          {promo.discountText && (
                            <span className="font-mono-num font-bold text-[#A16207]">{promo.discountText}</span>
                          )}
                        </div>
                        {promo.imageUrl && (
                          <img
                            src={promo.imageUrl}
                            alt={getStrictText(promo.title, language, true)}
                            className="w-full h-36 object-contain rounded-lg border border-slate-200 bg-[#F8FAFC]"
                          />
                        )}
                        <h3 className="font-semibold text-[#002F56]">{getStrictText(promo.title, language, true)}</h3>
                        <p className="text-xs text-[#475569] line-clamp-3">
                          {getStrictText(promo.description, language)}
                        </p>
                        <div className="text-[11px] text-[#475569]">
                          {promo.announcedBy} · {promo.startDate} → {promo.endDate || '—'}
                        </div>
                      </div>
                      <div className="flex gap-2 pt-2 border-t border-slate-200 text-xs">
                        <button
                          type="button"
                          onClick={() => setEditingPromotion(promo)}
                          className="text-[#002F56] font-semibold hover:underline"
                        >
                          {a.edit}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deletePromotion(promo.id);
                            notify('ok', a.toastProductDeleted);
                            await syncAll();
                          }}
                          className="text-red-700 font-semibold hover:underline"
                        >
                          {a.del}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: PRACTICAL TRAINING PROGRAMS & SCHEDULES */}
            {activeTab === 'training' && (
              <div className="space-y-8">
                <h2 className="text-2xl font-semibold text-[#002F56]">{a.tabTraining}</h2>

                {/* 3 Mandatory Practical Programs */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {data.trainingPrograms.map((prog) => (
                    <div key={prog.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#002F56]">{localizeTrainingTrack(prog.key, language)}</span>
                          <span className="text-[#A16207] font-mono-num">{prog.durationText}</span>
                        </div>
                        <h3 className="font-semibold text-base text-[#002F56]">
                          {getStrictText(prog.title, language, true)}
                        </h3>
                        <p className="text-xs text-[#475569] line-clamp-3">
                          {getStrictText(prog.shortSummary, language)}
                        </p>
                        {prog.images[0] && (
                          <img
                            src={prog.images[0]}
                            alt={getStrictText(prog.title, language, true)}
                            className="w-full h-32 object-contain rounded-lg border border-slate-200 bg-[#F8FAFC]"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingProgram(structuredClone(prog))}
                        className="w-full py-2 rounded-lg bg-[#F1F5F9] text-[#002F56] text-xs font-semibold hover:bg-[#E2E8F0]"
                      >
                        {a.edit}
                      </button>
                    </div>
                  ))}
                </div>

                {editingProgram && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await api.updateTrainingProgram(editingProgram.id, editingProgram);
                        setEditingProgram(null);
                        notify('ok', a.toastCmsPublished);
                        await syncAll();
                      } catch (err: any) {
                        notify('err', localizeError(err?.message, language));
                      }
                    }}
                    className="bg-white border border-[#002F56] rounded-xl p-6 space-y-4 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-[#002F56]">
                        {a.edit}: {localizeTrainingTrack(editingProgram.key, language)}
                      </h3>
                      <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Title ({langTag})</label>
                        <input
                          value={editingProgram.title[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              title: { ...editingProgram.title, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Duration</label>
                        <input
                          value={editingProgram.durationText}
                          onChange={(e) => setEditingProgram({ ...editingProgram, durationText: e.target.value })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Short Summary ({langTag})</label>
                        <textarea
                          rows={2}
                          value={editingProgram.shortSummary[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              shortSummary: { ...editingProgram.shortSummary, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Full Description ({langTag})</label>
                        <textarea
                          rows={2}
                          value={editingProgram.description[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              description: { ...editingProgram.description, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Benefits ({langTag})</label>
                        <textarea
                          rows={2}
                          value={editingProgram.benefits[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              benefits: { ...editingProgram.benefits, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Training Process ({langTag})</label>
                        <textarea
                          rows={2}
                          value={editingProgram.trainingProcess[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              trainingProcess: { ...editingProgram.trainingProcess, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Requirements ({langTag})</label>
                        <textarea
                          rows={2}
                          value={editingProgram.requirements[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              requirements: { ...editingProgram.requirements, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">Trainer Announcement ({langTag})</label>
                        <textarea
                          rows={2}
                          value={editingProgram.announcement[formLang]}
                          onChange={(e) =>
                            setEditingProgram({
                              ...editingProgram,
                              announcement: { ...editingProgram.announcement, [formLang]: e.target.value },
                            })
                          }
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-[#F1F5F9]">
                        <Upload className="w-4 h-4 text-[#002F56]" />
                        <span>{a.uploadImage}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) =>
                                setEditingProgram((prev) =>
                                  prev ? { ...prev, images: [...prev.images, url] } : prev
                                )
                              );
                            }
                          }}
                        />
                      </label>
                      {editingProgram.images.map((img, i) => (
                        <div key={img + i} className="relative">
                          <img src={img} alt="" className="h-14 w-16 object-contain rounded border border-slate-200" />
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProgram({
                                ...editingProgram,
                                images: editingProgram.images.filter((_, idx) => idx !== i),
                              })
                            }
                            className="absolute -top-1 -right-1 bg-[#EDA100] text-[#001631] rounded-full w-4 h-4 text-[10px]"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingProgram(null)}
                        className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
                      >
                        {a.cancel}
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                      >
                        {a.save}
                      </button>
                    </div>
                  </form>
                )}

                {/* Training Schedules */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-[#002F56]">Training Cohort Schedules</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSchedule({
                          programKey: 'all_programs',
                          title: { en: '', rw: '', fr: '' },
                          startDate: new Date().toISOString().slice(0, 10),
                          endDate: '',
                          location: 'Ruhango Headquarters',
                          trainerName: currentUser.name,
                          announcement: { en: '', rw: '', fr: '' },
                          capacity: 30,
                          status: 'upcoming',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Schedule</span>
                    </button>
                  </div>

                  {editingSchedule && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          if (editingSchedule.id) {
                            await api.updateTrainingSchedule(editingSchedule.id, editingSchedule);
                          } else {
                            await api.createTrainingSchedule(editingSchedule);
                          }
                          setEditingSchedule(null);
                          notify('ok', a.toastCmsPublished);
                          await syncAll();
                        } catch (err: any) {
                          notify('err', localizeError(err?.message, language));
                        }
                      }}
                      className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3 text-sm"
                    >
                      <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <input
                          required
                          placeholder={`Cohort Title (${langTag}) *`}
                          value={editingSchedule.title?.[formLang] || ''}
                          onChange={(e) =>
                            setEditingSchedule({
                              ...editingSchedule,
                              title: { ...(editingSchedule.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                            })
                          }
                          className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                        <select
                          value={editingSchedule.programKey || 'all_programs'}
                          onChange={(e) =>
                            setEditingSchedule({
                              ...editingSchedule,
                              programKey: e.target.value as TrainingSchedule['programKey'],
                            })
                          }
                          className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        >
                          <option value="all_programs">{localizeTrainingTrack('all_programs', language)}</option>
                          <option value="soap_making">{localizeTrainingTrack('soap_making', language)}</option>
                          <option value="mushroom_cultivation">{localizeTrainingTrack('mushroom_cultivation', language)}</option>
                          <option value="juice_making">{localizeTrainingTrack('juice_making', language)}</option>
                        </select>
                        <input
                          placeholder="Location"
                          value={editingSchedule.location || ''}
                          onChange={(e) => setEditingSchedule({ ...editingSchedule, location: e.target.value })}
                          className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                        <input
                          type="date"
                          value={editingSchedule.startDate || ''}
                          onChange={(e) => setEditingSchedule({ ...editingSchedule, startDate: e.target.value })}
                          className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                        <input
                          type="date"
                          value={editingSchedule.endDate || ''}
                          onChange={(e) => setEditingSchedule({ ...editingSchedule, endDate: e.target.value })}
                          className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                        <input
                          placeholder="Trainer Name"
                          value={editingSchedule.trainerName || ''}
                          onChange={(e) => setEditingSchedule({ ...editingSchedule, trainerName: e.target.value })}
                          className="border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder={`Schedule Notice (${langTag})`}
                        value={editingSchedule.announcement?.[formLang] || ''}
                        onChange={(e) =>
                          setEditingSchedule({
                            ...editingSchedule,
                            announcement: {
                              ...(editingSchedule.announcement || { en: '', rw: '', fr: '' }),
                              [formLang]: e.target.value,
                            },
                          })
                        }
                        className="w-full border border-slate-200 bg-[#F8FAFC] text-[#002F56] rounded-lg px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingSchedule(null)}
                          className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                        >
                          {a.cancel}
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold"
                        >
                          {a.save}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="divide-y divide-slate-200">
                    {data.trainingSchedules.map((sched) => (
                      <div key={sched.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div>
                          <div className="font-semibold text-[#002F56]">
                            {getStrictText(sched.title, language, true)}
                          </div>
                          <div className="text-xs text-[#475569]">
                            {localizeTrainingTrack(sched.programKey, language)} · {sched.startDate} → {sched.endDate || '—'} · {sched.location} ({sched.trainerName})
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingSchedule(sched)}
                            className="text-[#002F56] font-semibold hover:underline"
                          >
                            {a.edit}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteTrainingSchedule(sched.id);
                              await syncAll();
                            }}
                            className="text-red-700 font-semibold hover:underline"
                          >
                            {a.del}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: TRAINING REGISTRATIONS & STRICT 3-PROGRAM CERTIFICATES */}
            {activeTab === 'certificates' && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-semibold text-[#002F56]">{a.tabCertificates}</h2>
                    <p className="text-xs text-[#475569]">
                      Certificate issuance is strictly locked until all 3 mandatory tracks (Soap Making, Mushroom Cultivation, Juice Making) are checked as completed.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('registrations')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportRegistrations}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('certificates')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportCertificates}</span>
                    </button>
                  </div>
                </div>

                {/* Participant Progress & Strict 3/3 Certificate Lock Table */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-[#002F56] text-sm">
                      Training Registrations ({data.trainingRegistrations.length})
                    </h3>
                    <input
                      type="text"
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                      placeholder="Search TRN code, name, phone..."
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-64 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F1F5F9] text-[#475569]">
                      <tr>
                        <th className="py-2.5 px-4">Code / Participant</th>
                        <th className="py-2.5 px-4">30,000 RWF Fee</th>
                        <th className="py-2.5 px-4">1. Soap Making</th>
                        <th className="py-2.5 px-4">2. Mushrooms</th>
                        <th className="py-2.5 px-4">3. Juice Making</th>
                        <th className="py-2.5 px-4 text-right">Certificate Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.trainingRegistrations
                        .filter((r) => {
                          const q = regSearch.trim().toLowerCase();
                          if (!q) return true;
                          return `${r.registrationCode} ${r.fullName} ${r.phone} ${r.district}`.toLowerCase().includes(q);
                        })
                        .map((reg) => {
                          const completedCount = [reg.soapCompleted, reg.mushroomCompleted, reg.juiceCompleted].filter(Boolean).length;
                          const allThreeDone = completedCount === 3;
                          return (
                            <tr key={reg.id}>
                              <td className="py-3 px-4">
                                <div className="font-mono-num font-bold text-[#002F56]">{reg.registrationCode}</div>
                                <div className="font-semibold text-[#002F56]">{reg.fullName}</div>
                                <div className="text-[#475569]">{reg.phone} · {reg.district}</div>
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  value={reg.paymentStatus}
                                  onChange={async (e) => {
                                    await api.updateTrainingRegistration(reg.id, { paymentStatus: e.target.value });
                                    await syncAll();
                                  }}
                                  className="border border-slate-200 rounded px-2 py-1 bg-white font-semibold"
                                >
                                  <option value="pending">Pending ({reg.feeRwf.toLocaleString()} RWF)</option>
                                  <option value="paid">Paid ({reg.feeRwf.toLocaleString()} RWF)</option>
                                  <option value="waived">Waived</option>
                                </select>
                              </td>
                              <td className="py-3 px-4">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={reg.soapCompleted}
                                    onChange={async (e) => {
                                      await api.updateTrainingRegistration(reg.id, { soapCompleted: e.target.checked });
                                      await syncAll();
                                    }}
                                  />
                                  <span>{reg.soapCompleted ? 'Done' : 'Pending'}</span>
                                </label>
                              </td>
                              <td className="py-3 px-4">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={reg.mushroomCompleted}
                                    onChange={async (e) => {
                                      await api.updateTrainingRegistration(reg.id, { mushroomCompleted: e.target.checked });
                                      await syncAll();
                                    }}
                                  />
                                  <span>{reg.mushroomCompleted ? 'Done' : 'Pending'}</span>
                                </label>
                              </td>
                              <td className="py-3 px-4">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={reg.juiceCompleted}
                                    onChange={async (e) => {
                                      await api.updateTrainingRegistration(reg.id, { juiceCompleted: e.target.checked });
                                      await syncAll();
                                    }}
                                  />
                                  <span>{reg.juiceCompleted ? 'Done' : 'Pending'}</span>
                                </label>
                              </td>
                              <td className="py-3 px-4 text-right">
                                {reg.certificateNumber ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#002F56] font-mono-num font-bold">
                                    <Award className="w-3.5 h-3.5" />
                                    {reg.certificateNumber}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!allThreeDone}
                                    onClick={async () => {
                                      try {
                                        await api.issueCertificate(reg.id);
                                        notify('ok', a.toastCmsPublished);
                                        await syncAll();
                                      } catch (err: any) {
                                        notify('err', localizeError(err?.message, language));
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                                      allThreeDone
                                        ? 'bg-[#EDA100] text-[#001631] hover:bg-[#FCD34D]'
                                        : 'bg-[#F1F5F9] text-[#475569] border border-slate-200 cursor-not-allowed'
                                    }`}
                                  >
                                    {!allThreeDone && <Lock className="w-3 h-3" />}
                                    <span>{allThreeDone ? a.issueCertBtn : `Locked (${completedCount}/3)`}</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                {/* Issued Certificates Registry */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-[#002F56] text-sm">
                      Issued Certificates Registry ({data.certificates.length})
                    </h3>
                    <select
                      value={certFilterStatus}
                      onChange={(e) => setCertFilterStatus(e.target.value)}
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    >
                      <option value="">{a.allStatuses}</option>
                      <option value="valid">{localizeCertificateStatus('valid', language)}</option>
                      <option value="revoked">{localizeCertificateStatus('revoked', language)}</option>
                    </select>
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F1F5F9] text-[#475569]">
                      <tr>
                        <th className="py-2.5 px-4">Certificate #</th>
                        <th className="py-2.5 px-4">Participant</th>
                        <th className="py-2.5 px-4">Issued Date</th>
                        <th className="py-2.5 px-4">{a.status}</th>
                        <th className="py-2.5 px-4 text-right">{a.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.certificates
                        .filter((c) => !certFilterStatus || c.status === certFilterStatus)
                        .map((cert) => (
                          <tr key={cert.id}>
                            <td className="py-2.5 px-4 font-mono-num font-bold text-[#002F56]">{cert.certificateNumber}</td>
                            <td className="py-2.5 px-4">
                              <div className="font-semibold text-[#002F56]">{cert.participantName}</div>
                              <div className="text-[#475569]">{cert.district}</div>
                            </td>
                            <td className="py-2.5 px-4 font-mono-num">{new Date(cert.issuedAt).toLocaleDateString()}</td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded font-semibold ${
                                  cert.status === 'valid'
                                    ? 'bg-[#F1F5F9] text-[#002F56]'
                                    : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {localizeCertificateStatus(cert.status, language)}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right space-x-3">
                              <button
                                type="button"
                                onClick={() => downloadCertificatePdf(cert, language)}
                                className="text-[#002F56] font-semibold hover:underline"
                              >
                                PDF
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.updateCertificateStatus(cert.id, {
                                    status: cert.status === 'valid' ? 'revoked' : 'valid',
                                  });
                                  await syncAll();
                                }}
                                className="text-[#A16207] font-semibold hover:underline"
                              >
                                {cert.status === 'valid' ? a.revokeCertBtn : a.activate}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB: ISHANGI GROUP RADIO & TV MEDIA PROGRAMS */}
            {activeTab === 'group_media' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#002F56]">{a.tabGroupMedia}</h2>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api.createGroupMedia(newGroupMedia);
                      setNewGroupMedia({
                        kind: 'radio',
                        title: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        hostName: '',
                        scheduleDayTime: '',
                        streamOrVideoUrl: '',
                        thumbnailUrl: '',
                        isLive: false,
                        status: 'published',
                      });
                      notify('ok', a.toastVideoPublished);
                      await syncAll();
                    } catch (err: any) {
                      notify('err', localizeError(err?.message, language));
                    }
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm"
                >
                  <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <select
                      value={newGroupMedia.kind || 'radio'}
                      onChange={(e) =>
                        setNewGroupMedia({ ...newGroupMedia, kind: e.target.value as GroupMediaProgram['kind'] })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    >
                      <option value="radio">Radio Online</option>
                      <option value="tv">ISHANGI TV</option>
                      <option value="interview">Interview</option>
                      <option value="recorded">Recorded Episode</option>
                    </select>
                    <input
                      required
                      placeholder={`Program Title (${langTag}) *`}
                      value={newGroupMedia.title?.[formLang] || ''}
                      onChange={(e) =>
                        setNewGroupMedia({
                          ...newGroupMedia,
                          title: { ...(newGroupMedia.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                        })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      placeholder="Host / Presenter Name"
                      value={newGroupMedia.hostName || ''}
                      onChange={(e) => setNewGroupMedia({ ...newGroupMedia, hostName: e.target.value })}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      placeholder="Schedule (e.g. Mon & Thu · 18:00)"
                      value={newGroupMedia.scheduleDayTime || ''}
                      onChange={(e) => setNewGroupMedia({ ...newGroupMedia, scheduleDayTime: e.target.value })}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      placeholder="Stream, Audio, YouTube, or Uploaded Video URL"
                      value={newGroupMedia.streamOrVideoUrl || ''}
                      onChange={(e) => setNewGroupMedia({ ...newGroupMedia, streamOrVideoUrl: e.target.value })}
                      className="md:col-span-2 border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder={`Description (${langTag})`}
                    value={newGroupMedia.description?.[formLang] || ''}
                    onChange={(e) =>
                      setNewGroupMedia({
                        ...newGroupMedia,
                        description: {
                          ...(newGroupMedia.description || { en: '', rw: '', fr: '' }),
                          [formLang]: e.target.value,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={Boolean(newGroupMedia.isLive)}
                        onChange={(e) => setNewGroupMedia({ ...newGroupMedia, isLive: e.target.checked })}
                      />
                      <span>Mark as Live Broadcast</span>
                    </label>
                    <button type="submit" className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold">
                      {a.save}
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.groupMediaPrograms.map((gm) => (
                    <div key={gm.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="uppercase font-bold text-[#002F56]">{gm.kind}</span>
                          {gm.isLive && <span className="px-2 py-0.5 rounded bg-[#EDA100] text-[#001631] font-bold">LIVE</span>}
                        </div>
                        <h3 className="font-semibold text-[#002F56]">{getStrictText(gm.title, language, true)}</h3>
                        <p className="text-xs text-[#475569] line-clamp-2">{getStrictText(gm.description, language)}</p>
                        <div className="text-[11px] text-[#475569]">{gm.hostName} · {gm.scheduleDayTime}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteGroupMedia(gm.id);
                          await syncAll();
                        }}
                        className="text-left text-xs text-red-700 font-semibold hover:underline"
                      >
                        {a.del}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: ISHANGI GROUP ACTIVITIES & GALLERY */}
            {activeTab === 'group_activities' && (
              <div className="space-y-8">
                <h2 className="text-2xl font-semibold text-[#002F56]">{a.tabGroupActivities}</h2>

                {/* Create Group Activity */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api.createGroupActivity(newGroupActivity);
                      setNewGroupActivity({
                        section: 'entertainment',
                        title: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        eventDate: new Date().toISOString().slice(0, 10),
                        location: '',
                        statusLabel: 'upcoming',
                        matchTeams: '',
                        matchScore: '',
                        participantsInfo: '',
                        winnerInfo: '',
                        castInfo: '',
                        beneficiariesInfo: '',
                        impactSummary: { en: '', rw: '', fr: '' },
                        imageUrl: '',
                        videoUrl: '',
                        publishedStatus: 'published',
                      });
                      notify('ok', a.toastCmsPublished);
                      await syncAll();
                    } catch (err: any) {
                      notify('err', localizeError(err?.message, language));
                    }
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-[#002F56]">Add ISHANGI GROUP Activity / Event</h3>
                    <FormLanguageSelector label={a.langTabHint} value={formLang} onChange={setFormLang} />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <select
                      value={newGroupActivity.section || 'entertainment'}
                      onChange={(e) =>
                        setNewGroupActivity({
                          ...newGroupActivity,
                          section: e.target.value as GroupActivityItem['section'],
                        })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    >
                      {(['entertainment', 'sports', 'talent_show', 'film', 'outreach'] as const).map((sec) => (
                        <option key={sec} value={sec}>
                          {localizeGroupSection(sec, language)}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder={`Activity Title (${langTag}) *`}
                      value={newGroupActivity.title?.[formLang] || ''}
                      onChange={(e) =>
                        setNewGroupActivity({
                          ...newGroupActivity,
                          title: {
                            ...(newGroupActivity.title || { en: '', rw: '', fr: '' }),
                            [formLang]: e.target.value,
                          },
                        })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      type="date"
                      value={newGroupActivity.eventDate || ''}
                      onChange={(e) => setNewGroupActivity({ ...newGroupActivity, eventDate: e.target.value })}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      placeholder="Location"
                      value={newGroupActivity.location || ''}
                      onChange={(e) => setNewGroupActivity({ ...newGroupActivity, location: e.target.value })}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      placeholder="Teams / Cast / Beneficiaries / Participants"
                      value={newGroupActivity.matchTeams || ''}
                      onChange={(e) => setNewGroupActivity({ ...newGroupActivity, matchTeams: e.target.value })}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                    <input
                      placeholder="Match Score / Winners (optional)"
                      value={newGroupActivity.matchScore || ''}
                      onChange={(e) => setNewGroupActivity({ ...newGroupActivity, matchScore: e.target.value })}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder={`Description (${langTag})`}
                    value={newGroupActivity.description?.[formLang] || ''}
                    onChange={(e) =>
                      setNewGroupActivity({
                        ...newGroupActivity,
                        description: {
                          ...(newGroupActivity.description || { en: '', rw: '', fr: '' }),
                          [formLang]: e.target.value,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-[#F1F5F9]">
                        <Upload className="w-4 h-4 text-[#002F56]" />
                        <span>{a.uploadImage}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload(f, (url) => setNewGroupActivity((p) => ({ ...p, imageUrl: url })));
                          }}
                        />
                      </label>
                      {newGroupActivity.imageUrl && (
                        <img src={newGroupActivity.imageUrl} alt="" className="h-12 w-16 object-contain rounded border" />
                      )}
                    </div>
                    <button type="submit" className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold">
                      {a.save}
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.groupActivities.map((act) => (
                    <div key={act.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-[#002F56]">{localizeGroupSection(act.section, language)}</div>
                        <h4 className="font-semibold text-[#002F56]">{getStrictText(act.title, language, true)}</h4>
                        <p className="text-xs text-[#475569] line-clamp-2">{getStrictText(act.description, language)}</p>
                        <div className="text-[11px] text-[#475569]">{act.eventDate} · {act.location}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteGroupActivity(act.id);
                          await syncAll();
                        }}
                        className="text-left text-xs text-red-700 font-semibold hover:underline"
                      >
                        {a.del}
                      </button>
                    </div>
                  ))}
                </div>

                {/* ISHANGI GROUP Photo & Video Gallery Manager */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api.createGalleryItem(newGalleryItem);
                      setNewGalleryItem({
                        category: 'events',
                        mediaType: 'photo',
                        title: { en: '', rw: '', fr: '' },
                        caption: { en: '', rw: '', fr: '' },
                        mediaUrl: '',
                        thumbnailUrl: '',
                        eventDate: new Date().toISOString().slice(0, 10),
                        status: 'published',
                      });
                      notify('ok', a.toastImageUploaded);
                      await syncAll();
                    } catch (err: any) {
                      notify('err', localizeError(err?.message, language));
                    }
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm"
                >
                  <h3 className="font-semibold text-[#002F56]">Add Photo or Video to ISHANGI GROUP Gallery</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <select
                      value={newGalleryItem.category || 'events'}
                      onChange={(e) =>
                        setNewGalleryItem({
                          ...newGalleryItem,
                          category: e.target.value as GalleryItem['category'],
                        })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    >
                      {(['entertainment', 'football', 'talent_shows', 'films', 'outreach', 'events', 'other'] as const).map(
                        (c) => (
                          <option key={c} value={c}>
                            {localizeGalleryCategory(c, language)}
                          </option>
                        )
                      )}
                    </select>
                    <select
                      value={newGalleryItem.mediaType || 'photo'}
                      onChange={(e) =>
                        setNewGalleryItem({ ...newGalleryItem, mediaType: e.target.value as 'photo' | 'video' })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    >
                      <option value="photo">Photo</option>
                      <option value="video">Video</option>
                    </select>
                    <input
                      required
                      placeholder={`Gallery Title (${langTag}) *`}
                      value={newGalleryItem.title?.[formLang] || ''}
                      onChange={(e) =>
                        setNewGalleryItem({
                          ...newGalleryItem,
                          title: { ...(newGalleryItem.title || { en: '', rw: '', fr: '' }), [formLang]: e.target.value },
                        })
                      }
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-[#F1F5F9]">
                        <Upload className="w-4 h-4 text-[#002F56]" />
                        <span>{a.uploadImage}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload(f, (url) => setNewGalleryItem((p) => ({ ...p, mediaUrl: url })));
                          }}
                        />
                      </label>
                      <input
                        required
                        placeholder="Media URL or uploaded file path *"
                        value={newGalleryItem.mediaUrl || ''}
                        onChange={(e) => setNewGalleryItem({ ...newGalleryItem, mediaUrl: e.target.value })}
                        className="border border-slate-200 rounded-lg px-3 py-2 w-72 bg-[#F8FAFC] text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
                      />
                    </div>
                    <button type="submit" className="px-5 py-2 rounded-lg bg-[#EDA100] text-[#001631] text-xs font-semibold">
                      {a.save}
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {data.galleryItems.map((g) => (
                    <div key={g.id} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                      {g.mediaType === 'photo' && g.mediaUrl && (
                        <img
                          src={g.mediaUrl}
                          alt={getStrictText(g.title, language, true)}
                          className="w-full h-32 object-cover rounded-lg"
                        />
                      )}
                      <div className="text-xs font-semibold text-[#002F56] truncate">
                        {getStrictText(g.title, language, true)}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#475569]">
                        <span>{localizeGalleryCategory(g.category, language)}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteGalleryItem(g.id);
                            await syncAll();
                          }}
                          className="text-red-700 font-semibold hover:underline"
                        >
                          {a.del}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: REPORTS & ANALYTICS */}
            {activeTab === 'reports' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold text-[#002F56]">{a.tabReports}</h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('orders')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportOrders}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inventory')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportInventory}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inquiries')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportInquiries}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('registrations')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportRegistrations}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('certificates')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-[#F1F5F9]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{a.exportCertificates}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Active Promotions', val: `${data.stats.activePromotions ?? 0} / ${data.stats.totalPromotions ?? data.promotions.length}` },
                    { label: 'Training Registrations (Paid)', val: `${data.stats.paidRegistrations ?? 0} / ${data.stats.totalTrainingRegistrations ?? data.trainingRegistrations.length}` },
                    { label: '3/3 Graduates / Certificates', val: `${data.stats.completedTrainingParticipants ?? 0} / ${data.stats.totalCertificatesIssued ?? data.certificates.length}` },
                    { label: 'ISHANGI GROUP Activities & Gallery', val: `${data.stats.totalGroupActivities ?? data.groupActivities.length} · ${data.stats.totalGalleryItems ?? data.galleryItems.length}` },
                  ].map((card) => (
                    <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-[#475569]">{card.label}</div>
                      <div className="text-xl font-bold font-mono-num text-[#002F56] mt-1">{card.val}</div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h3 className="font-semibold text-sm text-[#002F56]">Training Completion Funnel</h3>
                    {[
                      {
                        label: localizeTrainingTrack('soap_making', language),
                        count: data.trainingRegistrations.filter((r) => r.soapCompleted).length,
                      },
                      {
                        label: localizeTrainingTrack('mushroom_cultivation', language),
                        count: data.trainingRegistrations.filter((r) => r.mushroomCompleted).length,
                      },
                      {
                        label: localizeTrainingTrack('juice_making', language),
                        count: data.trainingRegistrations.filter((r) => r.juiceCompleted).length,
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between text-xs border-b border-slate-200 pb-2 last:border-0">
                        <span className="text-[#475569]">{row.label}</span>
                        <span className="font-mono-num font-bold text-[#002F56]">
                          {row.count} / {data.trainingRegistrations.length}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h3 className="font-semibold text-sm text-[#002F56]">Payment Methods Breakdown</h3>
                    {(['mtn_momo', 'airtel_money', 'cash_on_delivery', 'bank_transfer'] as const).map((pm) => {
                      const matches = data.orders.filter((o) => (o.paymentMethod || 'mtn_momo') === pm && o.status !== 'Cancelled');
                      const sum = matches.reduce((acc, o) => acc + o.totalAmountRwf, 0);
                      return (
                        <div key={pm} className="flex items-center justify-between text-xs border-b border-slate-200 pb-2 last:border-0">
                          <span className="text-[#475569]">{localizePaymentMethod(pm, language)} ({matches.length})</span>
                          <span className="font-mono-num font-bold text-[#002F56]">{formatMoney(sum, 'RWF')}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: CMS POST MANAGER (SCOPED TO COMPANY OR GROUP) */}
            {activeTab === 'posts' && (
              <CmsPostEditor
                organization={isGroupWorkspace ? 'GROUP' : 'COMPANY'}
                posts={data.news}
                language={language}
                title={
                  isGroupWorkspace
                    ? language === 'rw'
                      ? 'Inkuru & Posts za ISHANGI GROUP'
                      : 'ISHANGI GROUP Posts & News'
                    : language === 'rw'
                      ? 'Inkuru & Posts za ISHANGI COMPANY LTD'
                      : 'ISHANGI COMPANY LTD Posts & News'
                }
                subtitle={
                  isGroupWorkspace
                    ? 'Create, preview, publish, unpublish, and delete posts owned strictly by ISHANGI GROUP.'
                    : 'Create, preview, publish, unpublish, and delete posts & announcements owned strictly by ISHANGI COMPANY LTD.'
                }
                categoryOptions={
                  isGroupWorkspace
                    ? ['Group News', 'Radio & TV', 'Entertainment', 'Sports', 'Talent Shows', 'Films', 'Outreach']
                    : ['Healthcare', 'ISHANGI NEWS', 'Products', 'Medicines', 'Training', 'Promotions', 'Company Announcement']
                }
                onNotify={notify}
                onSync={syncAll}
                onUploadImage={handleFileUpload}
              />
            )}

            {/* TAB: READ-ONLY ISHANGI GROUP MONITORING (COMPANY ADMIN ONLY) */}
            {activeTab === 'group_monitoring' && !isGroupWorkspace && (
              <GroupMonitoringView
                mode="monitoring"
                monitoring={data.groupMonitoring}
                language={language}
              />
            )}

            {/* TAB: READ-ONLY GROUP ACTIVITY REPORTS (COMPANY ADMIN ONLY) */}
            {activeTab === 'group_reports' && !isGroupWorkspace && (
              <GroupMonitoringView
                mode="reports"
                monitoring={data.groupMonitoring}
                language={language}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
