import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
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
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  AdminRole,
  AuditLog,
  Branch,
  Category,
  DiscountRule,
  Inquiry,
  Order,
  OrderStatus,
  Product,
  PublicAdminUser,
  SiteContent,
  StockMovement,
  Testimonial,
} from '../types.ts';
import { api, getAuthToken, setAuthToken } from '../lib/api.ts';
import { formatMoney } from '../i18n.ts';
import { BranchMap } from './BranchMap.tsx';
import { BrandMark } from './BrandMark.tsx';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'inventory'
  | 'branches'
  | 'discounts'
  | 'testimonials'
  | 'inquiries'
  | 'content'
  | 'users';

interface AdminDashboardProps {
  onExitAdmin: () => void;
  onStoreUpdated: () => Promise<void>;
}

interface AdminOverviewData {
  stats: {
    totalProducts: number;
    activeProducts: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    wholesaleOrders: number;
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
  'Ready for pickup',
  'Out for delivery',
  'Completed',
  'Cancelled',
];

const ROLES: AdminRole[] = [
  'Super Administrator',
  'Administrator',
  'Branch Manager',
  'Sales Staff',
  'Inventory Manager',
];

export function AdminDashboard({ onExitAdmin, onStoreUpdated }: AdminDashboardProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicAdminUser | null>(null);

  // Auth form states
  const [authName, setAuthName] = useState('Tugirimana Victor');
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
  const [editingProduct, setEditingProduct] = useState<Partial<Product> & { initialStock?: number } | null>(null);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [editingBranch, setEditingBranch] = useState<Partial<Branch> | null>(null);
  const [editingDiscount, setEditingDiscount] = useState<Partial<DiscountRule> | null>(null);
  const [editingTestimonial, setEditingTestimonial] = useState<Partial<Testimonial> | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState('');
  const [orderSearch, setOrderSearch] = useState('');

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

  // CMS state
  const [cmsDraft, setCmsDraft] = useState<SiteContent | null>(null);

  // New staff user state
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<AdminRole>('Sales Staff');
  const [newUserBranchId, setNewUserBranchId] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');

  const notify = (kind: 'ok' | 'err', msg: string) => {
    setToast({ kind, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const loadOverview = async () => {
    setLoadingData(true);
    try {
      const overview = (await api.getAdminOverview()) as AdminOverviewData;
      setData(overview);
      setCmsDraft(structuredClone(overview.siteContent));
      if (!invBranchId && overview.branches[0]) setInvBranchId(overview.branches[0].id);
      if (!invProductId && overview.products[0]) setInvProductId(overview.products[0].id);
      if (!txFromBranch && overview.branches[0]) setTxFromBranch(overview.branches[0].id);
      if (!txProductId && overview.products[0]) setTxProductId(overview.products[0].id);
    } catch (err: any) {
      notify('err', err.message || 'Failed to load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const status = await api.getAuthStatus();
        setNeedsSetup(status.needsSetup);
        setHasEnvPasscode(status.hasEnvPasscode);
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
      setAuthError(err.message || 'Authentication failed.');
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
        notify('ok', 'Image uploaded securely.');
      } catch (err: any) {
        notify('err', err.message || 'Upload failed.');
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
        Verifying administrator session...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#FAFBF9] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#DCE6DF] rounded-xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <BrandMark size={44} />
            <div>
              <h1 className="text-xl font-semibold text-[#112419]">ISHANGI Admin Portal</h1>
              <p className="text-xs text-[#4C6255]">
                {needsSetup
                  ? 'First-Run Super Administrator Setup'
                  : 'Authorized Staff & Business Management'}
              </p>
            </div>
          </div>

          {needsSetup && (
            <div className="p-3.5 rounded-lg bg-[#ECF2EE] border border-[#BFD3C5] text-xs text-[#14532D] leading-relaxed">
              Claim the initial Super Administrator account for ISHANGI COMPANY LTD RWANDA. Once claimed, this setup locks automatically.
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
                <label className="block text-xs font-medium text-[#4C6255] mb-1">Full Name</label>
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
              <label className="block text-xs font-medium text-[#4C6255] mb-1">
                {hasEnvPasscode ? 'Admin Email (Optional with Passcode)' : 'Administrator Email'}
              </label>
              <input
                required={!hasEnvPasscode}
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4C6255] mb-1">
                {needsSetup ? 'Create Strong Password (min 8 chars)' : 'Password / Passcode'}
              </label>
              <input
                required
                type="password"
                minLength={needsSetup ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full rounded-lg border border-[#CBD8CE] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              <span>{authBusy ? 'Authenticating...' : needsSetup ? 'Claim Super Admin' : 'Sign In'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full text-center text-xs text-[#4C6255] hover:text-[#112419] underline"
          >
            Return to Public Website
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'products', label: 'Products Catalog', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders & Invoices', icon: ClipboardList },
    { id: 'inventory', label: 'Inventory & Transfers', icon: ArrowLeftRight },
    { id: 'branches', label: 'Branches & Map', icon: MapPin },
    { id: 'discounts', label: 'Wholesale Discounts', icon: Percent },
    { id: 'testimonials', label: 'Testimonials & Videos', icon: Quote },
    { id: 'inquiries', label: 'Customer Inquiries', icon: MessageSquare },
    { id: 'content', label: 'Website CMS & FAQs', icon: FileText },
    { id: 'users', label: 'Users, Roles & Audit', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7F5] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#112419] text-white flex flex-col shrink-0 no-print">
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={32} />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">ISHANGI Admin</div>
              <div className="text-[11px] text-emerald-200/80 truncate">{currentUser.role}</div>
            </div>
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
            Public Site
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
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
          <div className="p-12 text-center text-sm text-[#4C6255]">Loading business workspace...</div>
        ) : !data ? null : (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-semibold text-[#112419]">Business Operations Overview</h1>
                    <p className="text-sm text-[#4C6255]">
                      Signed in as {currentUser.name} ({currentUser.role})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('orders')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-medium hover:bg-[#F3F6F4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Orders CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inventory')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-medium hover:bg-[#F3F6F4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Inventory CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => api.downloadCsv('inquiries')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8CE] bg-white text-xs font-medium hover:bg-[#F3F6F4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Inquiries CSV</span>
                    </button>
                  </div>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Total / Active Products', val: `${data.stats.totalProducts} / ${data.stats.activeProducts}` },
                    { label: 'Total Orders', val: String(data.stats.totalOrders) },
                    { label: 'Pending / Completed Orders', val: `${data.stats.pendingOrders} / ${data.stats.completedOrders}` },
                    { label: 'Wholesale & B2B Orders', val: String(data.stats.wholesaleOrders) },
                    { label: 'Sales Summary (Active)', val: formatMoney(data.stats.completedRevenueRwf, 'RWF') },
                    { label: 'Total / Open Inquiries', val: `${data.stats.totalInquiries} / ${data.stats.openInquiries}` },
                    { label: 'Active Branches', val: `${data.stats.activeBranches} / ${data.stats.totalBranches}` },
                    { label: 'Newsletter Subscribers', val: String(data.stats.newsletterCount) },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white border border-[#DCE6DF] rounded-xl p-4">
                      <div className="text-xs text-[#4C6255]">{kpi.label}</div>
                      <div className="text-xl font-bold font-mono-num text-[#112419] mt-1">{kpi.val}</div>
                    </div>
                  ))}
                </div>

                {/* Low Stock Alerts */}
                {data.lowStockAlerts.length > 0 && (
                  <div className="bg-[#FEFCE8] border border-[#FDE68A] rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#92400E]">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Low-Stock Alerts ({data.lowStockAlerts.length})</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {data.lowStockAlerts.map((alert) => (
                        <div key={alert.productId} className="bg-white border border-[#FDE68A] rounded-lg px-3 py-2 flex justify-between">
                          <span className="font-medium text-[#112419] truncate">{alert.name}</span>
                          <span className="font-mono-num text-[#B45309] shrink-0">
                            {alert.totalStock} / min {alert.threshold}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recent Orders & Inquiries */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
                    <h3 className="text-base font-semibold text-[#112419] mb-3">Recent Orders</h3>
                    {data.orders.length === 0 ? (
                      <p className="text-sm text-[#4C6255]">No customer orders submitted yet.</p>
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
                              <div className="text-xs text-[#166534]">{o.status}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
                    <h3 className="text-base font-semibold text-[#112419] mb-3">Recent Inquiries</h3>
                    {data.inquiries.length === 0 ? (
                      <p className="text-sm text-[#4C6255]">No customer inquiries submitted yet.</p>
                    ) : (
                      <div className="divide-y divide-[#E6EDE8] text-sm">
                        {data.inquiries.slice(0, 6).map((inq) => (
                          <div key={inq.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-[#112419] truncate">{inq.fullName}</div>
                              <div className="text-xs text-[#4C6255] truncate">{inq.message}</div>
                            </div>
                            <span className="text-xs font-medium text-[#1D4ED8] shrink-0">{inq.status}</span>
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
                  <h2 className="text-2xl font-semibold text-[#112419]">Product Catalog Manager</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        sku: '',
                        name: { en: '', rw: '', fr: '' },
                        categoryId: data.categories[0]?.id || '',
                        shortSummary: { en: '', rw: '', fr: '' },
                        description: { en: '', rw: '', fr: '' },
                        retailPriceRwf: 5000,
                        wholesalePriceRwf: 3500,
                        packaging: { en: 'Sealed bottle', rw: '', fr: '' },
                        packageSize: '200 ml',
                        ingredients: { en: '', rw: '', fr: '' },
                        usageInfo: { en: '', rw: '', fr: '' },
                        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA',
                        registrationInfo: '',
                        warnings: {
                          en: 'Not intended to diagnose, treat, cure, or prevent any disease.',
                          rw: '',
                          fr: '',
                        },
                        storageInstructions: { en: 'Store in a cool, dry place.', rw: '', fr: '' },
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
                    <span>Add Product</span>
                  </button>
                </div>

                {editingProduct && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
                    <div className="flex justify-between items-center border-b border-[#E6EDE8] pb-3">
                      <h3 className="text-lg font-semibold">
                        {editingProduct.id ? 'Edit Product' : 'New Herbal Product'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        className="text-xs text-[#4C6255] hover:underline"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Name (EN) *</label>
                        <input
                          type="text"
                          value={editingProduct.name?.en || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              name: { ...editingProduct.name!, en: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Name (RW)</label>
                        <input
                          type="text"
                          value={editingProduct.name?.rw || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              name: { ...editingProduct.name!, rw: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Name (FR)</label>
                        <input
                          type="text"
                          value={editingProduct.name?.fr || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              name: { ...editingProduct.name!, fr: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">SKU</label>
                        <input
                          type="text"
                          value={editingProduct.sku || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Category</label>
                        <select
                          value={editingProduct.categoryId || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                        >
                          {data.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name.en}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Package Size</label>
                        <input
                          type="text"
                          value={editingProduct.packageSize || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, packageSize: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Retail Price (RWF)</label>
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
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Wholesale Price (RWF)</label>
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
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Status</label>
                        <select
                          value={editingProduct.status || 'published'}
                          onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value as any })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Short Summary (EN)</label>
                        <textarea
                          rows={2}
                          value={editingProduct.shortSummary?.en || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              shortSummary: { ...editingProduct.shortSummary!, en: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Full Description (EN)</label>
                        <textarea
                          rows={2}
                          value={editingProduct.description?.en || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              description: { ...editingProduct.description!, en: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Ingredients / Herbs (EN)</label>
                        <textarea
                          rows={2}
                          value={editingProduct.ingredients?.en || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              ingredients: { ...editingProduct.ingredients!, en: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Usage Information (EN)</label>
                        <textarea
                          rows={2}
                          value={editingProduct.usageInfo?.en || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              usageInfo: { ...editingProduct.usageInfo!, en: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Warnings & Precautions (EN)</label>
                        <textarea
                          rows={2}
                          value={editingProduct.warnings?.en || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              warnings: { ...editingProduct.warnings!, en: e.target.value },
                            })
                          }
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4C6255] mb-1">Registration / Authorization Info</label>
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
                      <label className="block text-xs font-medium text-[#4C6255]">Product Images</label>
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
                          <span>Upload Image</span>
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
                        <span>Featured Product</span>
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editingProduct.available !== false}
                          onChange={(e) => setEditingProduct({ ...editingProduct, available: e.target.checked })}
                        />
                        <span>Available for Order</span>
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.isDemoEntry)}
                          onChange={(e) => setEditingProduct({ ...editingProduct, isDemoEntry: e.target.checked })}
                        />
                        <span>Mark as Sample/Demo Entry</span>
                      </label>
                      {!editingProduct.id && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#4C6255]">Initial HQ Stock:</span>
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
                              notify('ok', 'Product updated.');
                            } else {
                              await api.createProduct(editingProduct);
                              notify('ok', 'Product created.');
                            }
                            setEditingProduct(null);
                            await syncAll();
                          } catch (err: any) {
                            notify('err', err.message);
                          }
                        }}
                        className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        Save Product
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">SKU</th>
                        <th className="py-3 px-4 text-right">Retail RWF</th>
                        <th className="py-3 px-4 text-right">Wholesale</th>
                        <th className="py-3 px-4 text-right">Stock</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAFBF9]">
                          <td className="py-3 px-4 font-medium text-[#112419]">
                            {p.name.en}
                            {p.featured && <span className="ml-2 text-xs text-[#1D4ED8]">(Featured)</span>}
                          </td>
                          <td className="py-3 px-4 font-mono-num text-xs text-[#4C6255]">{p.sku}</td>
                          <td className="py-3 px-4 text-right font-mono-num">{p.retailPriceRwf.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-mono-num">
                            {p.wholesalePriceRwf !== null ? p.wholesalePriceRwf.toLocaleString() : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num">{p.totalStock}</td>
                          <td className="py-3 px-4 text-xs">{p.status}</td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(structuredClone(p))}
                              className="text-xs font-medium text-[#14532D] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.deleteProduct(p.id);
                                  notify('ok', 'Product deleted.');
                                  await syncAll();
                                } catch (err: any) {
                                  notify('err', err.message);
                                }
                              }}
                              className="text-xs font-medium text-[#991B1B] hover:underline"
                            >
                              Delete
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
                  <h2 className="text-2xl font-semibold text-[#112419]">Product Categories</h2>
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
                    <span>Add Category</span>
                  </button>
                </div>

                {editingCategory && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <input
                        placeholder="Name (EN)"
                        value={editingCategory.name?.en || ''}
                        onChange={(e) =>
                          setEditingCategory({
                            ...editingCategory,
                            name: { ...editingCategory.name!, en: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder="Name (RW)"
                        value={editingCategory.name?.rw || ''}
                        onChange={(e) =>
                          setEditingCategory({
                            ...editingCategory,
                            name: { ...editingCategory.name!, rw: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder="Name (FR)"
                        value={editingCategory.name?.fr || ''}
                        onChange={(e) =>
                          setEditingCategory({
                            ...editingCategory,
                            name: { ...editingCategory.name!, fr: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <textarea
                      placeholder="Description (EN)"
                      rows={2}
                      value={editingCategory.description?.en || ''}
                      onChange={(e) =>
                        setEditingCategory({
                          ...editingCategory,
                          description: { ...editingCategory.description!, en: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2 text-sm"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        Cancel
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
                            notify('ok', 'Category saved.');
                            await syncAll();
                          } catch (err: any) {
                            notify('err', err.message);
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        Save Category
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.categories.map((cat) => (
                    <div key={cat.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-[#112419]">{cat.name.en}</h3>
                        <p className="text-xs text-[#4C6255] mt-1">{cat.description.en}</p>
                      </div>
                      <div className="flex items-start gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingCategory(structuredClone(cat))}
                          className="text-xs text-[#14532D] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.deleteCategory(cat.id);
                              notify('ok', 'Category deleted.');
                              await syncAll();
                            } catch (err: any) {
                              notify('err', err.message);
                            }
                          }}
                          className="text-xs text-[#991B1B] hover:underline"
                        >
                          Delete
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
                  <h2 className="text-2xl font-semibold text-[#112419]">Orders Management</h2>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Search ref, customer, district..."
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                    />
                    <select
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value)}
                      className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                    >
                      <option value="">All Statuses</option>
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      value={orderTypeFilter}
                      onChange={(e) => setOrderTypeFilter(e.target.value)}
                      className="border border-[#CBD8CE] bg-white rounded-lg px-3 py-1.5 text-xs"
                    >
                      <option value="">All Types</option>
                      <option value="retail">Retail</option>
                      <option value="wholesale">Wholesale</option>
                      <option value="distributor_inquiry">Distributor</option>
                      <option value="consultation_request">Consultation</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">Total RWF</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Invoice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#4C6255]">
                            No orders match current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="py-3 px-4 font-mono-num font-semibold text-[#112419]">
                              {order.referenceNumber}
                              <div className="text-[11px] font-normal text-[#5B7063]">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium">{order.customerName}</div>
                              <div className="text-xs text-[#4C6255]">
                                {order.phone} · {order.district}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs capitalize">
                              {order.orderType.replace('_', ' ')} ({order.customerType})
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num font-semibold">
                              {order.totalAmountRwf.toLocaleString()}
                            </td>
                            <td className="py-3 px-4">
                              <select
                                value={order.status}
                                onChange={async (e) => {
                                  try {
                                    await api.updateOrder(order.id, { status: e.target.value });
                                    notify('ok', `Order ${order.referenceNumber} updated.`);
                                    await syncAll();
                                  } catch (err: any) {
                                    notify('err', err.message);
                                  }
                                }}
                                className="border border-[#CBD8CE] rounded px-2 py-1 text-xs bg-white"
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setInvoiceOrder(order)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Invoice</span>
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
                          <h3 className="text-xl font-bold text-[#112419]">ISHANGI COMPANY LTD RWANDA</h3>
                          <p className="text-xs text-[#4C6255]">
                            Ruhango Head Office · +250 785 402 252 · ishangicompony@gmail.com
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-[#4C6255]">INVOICE / ORDER</div>
                          <div className="font-mono-num font-bold text-[#14532D]">
                            {invoiceOrder.referenceNumber}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-xs text-[#4C6255]">Customer</div>
                          <div className="font-semibold">{invoiceOrder.customerName}</div>
                          <div>{invoiceOrder.phone}</div>
                        </div>
                        <div>
                          <div className="text-xs text-[#4C6255]">Delivery</div>
                          <div>
                            {invoiceOrder.district} {invoiceOrder.sector ? `· ${invoiceOrder.sector}` : ''}
                          </div>
                          <div>{invoiceOrder.deliveryLocation}</div>
                        </div>
                      </div>
                      <table className="w-full text-sm border-t border-b border-[#DCE6DF]">
                        <thead>
                          <tr className="text-xs text-[#4C6255] border-b border-[#E6EDE8]">
                            <th className="py-2 text-left">Item</th>
                            <th className="py-2 text-right">Qty</th>
                            <th className="py-2 text-right">Disc</th>
                            <th className="py-2 text-right">Total RWF</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6EDE8]">
                          {invoiceOrder.items.map((it) => (
                            <tr key={it.productId}>
                              <td className="py-2">{it.productName}</td>
                              <td className="py-2 text-right font-mono-num">{it.quantity}</td>
                              <td className="py-2 text-right font-mono-num">{it.discountPercent}%</td>
                              <td className="py-2 text-right font-mono-num">{it.lineTotalRwf.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex justify-between font-bold text-base">
                        <span>Total Payable</span>
                        <span className="font-mono-num">{formatMoney(invoiceOrder.totalAmountRwf, 'RWF')}</span>
                      </div>
                      <div className="flex justify-end gap-3 no-print">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(null)}
                          className="px-4 py-2 rounded-lg border border-[#CBD8CE] text-xs"
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                        >
                          Print Invoice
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
                <h2 className="text-2xl font-semibold text-[#112419]">Branch Inventory & Stock Transfers</h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Adjust Stock */}
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-semibold text-[#112419]">Adjust Branch Stock</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <select
                        value={invBranchId}
                        onChange={(e) => setInvBranchId(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.branches.map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                      <select
                        value={invProductId}
                        onChange={(e) => setInvProductId(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name.en}</option>
                        ))}
                      </select>
                      <select
                        value={invMode}
                        onChange={(e) => setInvMode(e.target.value as any)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="addition">Add Stock (+)</option>
                        <option value="reduction">Reduce Stock (-)</option>
                        <option value="adjustment">Set Exact Quantity (=)</option>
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
                      placeholder="Movement reason / batch note..."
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
                          notify('ok', 'Inventory updated.');
                          await syncAll();
                        } catch (err: any) {
                          notify('err', err.message);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                    >
                      Apply Stock Update
                    </button>
                  </div>

                  {/* Transfer Stock */}
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-semibold text-[#112419]">Transfer Stock Between Branches</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <select
                        value={txFromBranch}
                        onChange={(e) => setTxFromBranch(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.branches.map((b) => (
                          <option key={b.id} value={b.id}>From: {b.name}</option>
                        ))}
                      </select>
                      <select
                        value={txToBranch}
                        onChange={(e) => setTxToBranch(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="">Select destination branch...</option>
                        {data.branches.map((b) => (
                          <option key={b.id} value={b.id}>To: {b.name}</option>
                        ))}
                      </select>
                      <select
                        value={txProductId}
                        onChange={(e) => setTxProductId(e.target.value)}
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        {data.products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name.en}</option>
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
                      placeholder="Transfer note..."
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
                          notify('ok', 'Stock transferred.');
                          await syncAll();
                        } catch (err: any) {
                          notify('err', err.message);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
                    >
                      Execute Branch Transfer
                    </button>
                  </div>
                </div>

                {/* Movement History */}
                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[#E6EDE8] font-semibold text-sm text-[#112419]">
                    Recent Stock Movement History
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F6F9F7] text-[#4C6255]">
                      <tr>
                        <th className="py-2.5 px-4">Time</th>
                        <th className="py-2.5 px-4">Product</th>
                        <th className="py-2.5 px-4">Branch</th>
                        <th className="py-2.5 px-4">Type</th>
                        <th className="py-2.5 px-4 text-right">Delta</th>
                        <th className="py-2.5 px-4 text-right">New Qty</th>
                        <th className="py-2.5 px-4">Note</th>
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
                            <td className="py-2 px-4 font-medium">{prod?.name.en || m.productId}</td>
                            <td className="py-2 px-4">{br?.name || m.branchId}</td>
                            <td className="py-2 px-4">{m.type}</td>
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
                  <h2 className="text-2xl font-semibold text-[#112419]">Branches & Regional Locations</h2>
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
                    <span>Add Branch Location</span>
                  </button>
                </div>

                {editingBranch && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5">
                    <h3 className="text-lg font-semibold">
                      {editingBranch.id ? `Edit ${editingBranch.name}` : 'New Branch Location'}
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-6 space-y-3 text-sm">
                        <input
                          placeholder="Branch Name *"
                          value={editingBranch.name || ''}
                          onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                          className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder="District *"
                            value={editingBranch.district || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, district: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                          <input
                            placeholder="Sector"
                            value={editingBranch.sector || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, sector: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                        </div>
                        <input
                          placeholder="Street / Address Description"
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
                            placeholder="Latitude"
                            value={editingBranch.latitude ?? ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, latitude: Number(e.target.value) })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                          />
                          <input
                            type="number"
                            step="0.000001"
                            placeholder="Longitude"
                            value={editingBranch.longitude ?? ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, longitude: Number(e.target.value) })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder="Phone"
                            value={editingBranch.phone || ''}
                            onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                          <input
                            placeholder="Branch Manager"
                            value={editingBranch.managerName || ''}
                            onChange={(e) =>
                              setEditingBranch({ ...editingBranch, managerName: e.target.value })
                            }
                            className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            placeholder="Opening Hours"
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
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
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
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingBranch(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        Cancel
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
                            notify('ok', 'Branch saved.');
                            await syncAll();
                          } catch (err: any) {
                            notify('err', err.message);
                          }
                        }}
                        className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        Save Branch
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
                            {b.district} {b.sector ? `· ${b.sector}` : ''} · {b.status}
                          </div>
                        </div>
                        <div className="flex gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingBranch(structuredClone(b))}
                            className="text-[#14532D] hover:underline"
                          >
                            Edit
                          </button>
                          {!b.isHeadquarters && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.deleteBranch(b.id);
                                  notify('ok', 'Branch deleted.');
                                  await syncAll();
                                } catch (err: any) {
                                  notify('err', err.message);
                                }
                              }}
                              className="text-[#991B1B] hover:underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="text-xs text-[#364A3E]">{b.addressDescription}</div>
                      <div className="text-xs font-mono-num text-[#5B7063]">
                        GPS: {b.latitude}, {b.longitude} · Manager: {b.managerName}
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
                  <h2 className="text-2xl font-semibold text-[#112419]">Configurable Wholesale & Discount Rules</h2>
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
                    <span>Add Discount Rule</span>
                  </button>
                </div>

                {editingDiscount && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4 text-sm">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        placeholder="Rule Name (EN) *"
                        value={editingDiscount.name?.en || ''}
                        onChange={(e) =>
                          setEditingDiscount({
                            ...editingDiscount,
                            name: { ...editingDiscount.name!, en: e.target.value },
                          })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        type="number"
                        placeholder="Min Quantity"
                        value={editingDiscount.minQuantity ?? 1}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, minQuantity: Number(e.target.value) })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 font-mono-num"
                      />
                      <input
                        type="number"
                        placeholder="Max Qty (blank = unlimited)"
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
                        placeholder="Discount %"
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
                        <option value="all">All Customer Types</option>
                        <option value="retail">Retail Customer</option>
                        <option value="wholesale">Wholesale Customer</option>
                        <option value="distributor">Distributor</option>
                        <option value="pharmacy">Pharmacy / Business</option>
                      </select>
                      <select
                        value={editingDiscount.categoryId || ''}
                        onChange={(e) =>
                          setEditingDiscount({ ...editingDiscount, categoryId: e.target.value || null })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="">All Categories</option>
                        {data.categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name.en}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingDiscount(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        Cancel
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
                            notify('ok', 'Discount rule saved.');
                            await syncAll();
                          } catch (err: any) {
                            notify('err', err.message);
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        Save Rule
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#DCE6DF] rounded-xl divide-y divide-[#E6EDE8]">
                  {data.discountRules.map((rule) => (
                    <div key={rule.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                      <div>
                        <div className="font-semibold text-[#112419]">{rule.name.en}</div>
                        <div className="text-xs text-[#4C6255] font-mono-num">
                          Qty: {rule.minQuantity}–{rule.maxQuantity ?? '∞'} · {rule.discountPercent}% off · Target:{' '}
                          {rule.customerType} · {rule.active ? 'Active' : 'Paused'}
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
                          {rule.active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDiscount(structuredClone(rule))}
                          className="text-[#14532D] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteDiscount(rule.id);
                            notify('ok', 'Rule removed.');
                            await syncAll();
                          }}
                          className="text-[#991B1B] hover:underline"
                        >
                          Delete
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
                  <h2 className="text-2xl font-semibold text-[#112419]">Customer Testimonials & Video Stories</h2>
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
                    <span>Add Testimonial</span>
                  </button>
                </div>

                {editingTestimonial && (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4 text-sm">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        placeholder="Customer Display Name *"
                        value={editingTestimonial.customerName || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, customerName: e.target.value })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder="Title (EN)"
                        value={editingTestimonial.title?.en || ''}
                        onChange={(e) =>
                          setEditingTestimonial({
                            ...editingTestimonial,
                            title: { ...editingTestimonial.title!, en: e.target.value },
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
                        <option value="written">Written Testimonial</option>
                        <option value="photo">Photo Story</option>
                        <option value="video">Video Testimonial</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Customer story (EN)..."
                      value={editingTestimonial.content?.en || ''}
                      onChange={(e) =>
                        setEditingTestimonial({
                          ...editingTestimonial,
                          content: { ...editingTestimonial.content!, en: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        placeholder="YouTube Embed URL or Video URL"
                        value={editingTestimonial.videoUrl || ''}
                        onChange={(e) =>
                          setEditingTestimonial({ ...editingTestimonial, videoUrl: e.target.value })
                        }
                        className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                      <input
                        placeholder="Location (e.g. Ruhango, Rwanda)"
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
                      <span>Customer publication consent verified (required for photos/videos)</span>
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTestimonial(null)}
                        className="px-4 py-2 text-xs text-[#4C6255]"
                      >
                        Cancel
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
                            notify('ok', 'Testimonial saved.');
                            await syncAll();
                          } catch (err: any) {
                            notify('err', err.message);
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        Save Testimonial
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.testimonials.map((item) => (
                    <div key={item.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-2">
                      <div className="flex justify-between">
                        <div className="font-semibold text-[#112419]">{item.title.en || item.customerName}</div>
                        <div className="flex gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingTestimonial(structuredClone(item))}
                            className="text-[#14532D] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteTestimonial(item.id);
                              notify('ok', 'Deleted testimonial.');
                              await syncAll();
                            }}
                            className="text-[#991B1B] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#4C6255]">{item.content.en}</p>
                      <div className="text-[11px] text-[#5B7063]">
                        {item.customerName} · {item.type} · {item.location} · {item.status}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 9: INQUIRIES */}
            {activeTab === 'inquiries' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#112419]">Customer Inquiries & Consultations</h2>
                {data.inquiries.length === 0 ? (
                  <div className="bg-white border border-[#DCE6DF] rounded-xl p-10 text-center text-sm text-[#4C6255]">
                    No customer inquiries received yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.inquiries.map((inq) => (
                      <div key={inq.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap justify-between gap-2">
                          <div>
                            <div className="font-semibold text-[#112419]">{inq.fullName}</div>
                            <div className="text-xs text-[#4C6255]">
                              {inq.phone} {inq.email ? `· ${inq.email}` : ''} · {inq.category} · Prefer:{' '}
                              {inq.preferredResponse}
                            </div>
                          </div>
                          <select
                            value={inq.status}
                            onChange={async (e) => {
                              await api.updateInquiry(inq.id, { status: e.target.value });
                              notify('ok', 'Inquiry status updated.');
                              await syncAll();
                            }}
                            className="border border-[#CBD8CE] rounded-lg px-2.5 py-1 text-xs bg-white"
                          >
                            <option value="new">New</option>
                            <option value="in_review">In Review</option>
                            <option value="responded">Responded</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>
                        <p className="text-sm text-[#364A3E] bg-[#FAFBF9] p-3 rounded-lg border border-[#E6EDE8]">
                          {inq.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 10: WEBSITE CMS */}
            {activeTab === 'content' && cmsDraft && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-[#112419]">Website Content & Multilingual CMS</h2>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.updateSiteContent(cmsDraft);
                        notify('ok', 'Website content published immediately.');
                        await syncAll();
                      } catch (err: any) {
                        notify('err', err.message);
                      }
                    }}
                    className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    Publish CMS Changes
                  </button>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Director Name</label>
                      <input
                        value={cmsDraft.directorName}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, directorName: e.target.value })}
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Phone / WhatsApp</label>
                      <input
                        value={cmsDraft.phone}
                        onChange={(e) =>
                          setCmsDraft({ ...cmsDraft, phone: e.target.value, whatsapp: e.target.value })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Email</label>
                      <input
                        value={cmsDraft.email}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, email: e.target.value })}
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4C6255] mb-1">
                      Top Announcement Bar (EN)
                    </label>
                    <input
                      value={cmsDraft.announcement.en}
                      onChange={(e) =>
                        setCmsDraft({
                          ...cmsDraft,
                          announcement: { ...cmsDraft.announcement, en: e.target.value },
                        })
                      }
                      className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Hero Headline (EN)</label>
                      <textarea
                        rows={2}
                        value={cmsDraft.heroHeadline.en}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            heroHeadline: { ...cmsDraft.heroHeadline, en: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Hero Headline (RW)</label>
                      <textarea
                        rows={2}
                        value={cmsDraft.heroHeadline.rw}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            heroHeadline: { ...cmsDraft.heroHeadline, rw: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Hero Headline (FR)</label>
                      <textarea
                        rows={2}
                        value={cmsDraft.heroHeadline.fr}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            heroHeadline: { ...cmsDraft.heroHeadline, fr: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Mission (EN)</label>
                      <textarea
                        rows={3}
                        value={cmsDraft.aboutMission.en}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutMission: { ...cmsDraft.aboutMission, en: e.target.value },
                          })
                        }
                        className="w-full border border-[#CBD8CE] rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4C6255] mb-1">Vision (EN)</label>
                      <textarea
                        rows={3}
                        value={cmsDraft.aboutVision.en}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            aboutVision: { ...cmsDraft.aboutVision, en: e.target.value },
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
              </div>
            )}

            {/* TAB 11: USERS, RBAC & AUDIT LOGS */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold text-[#112419]">Staff Users, Roles & Security Audit Logs</h2>

                <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#112419]">
                    <Shield className="w-4 h-4 text-[#14532D]" />
                    <span>Add Staff User (Role-Based Access Control)</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-sm">
                    <input
                      placeholder="Full Name"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2"
                    />
                    <input
                      placeholder="Email"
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
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <select
                      value={newUserBranchId}
                      onChange={(e) => setNewUserBranchId(e.target.value)}
                      className="border border-[#CBD8CE] rounded-lg px-3 py-2 bg-white"
                    >
                      <option value="">All Branches</option>
                      {data.branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                    <input
                      placeholder="Password (min 8)"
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
                        notify('ok', 'Staff user created.');
                        await syncAll();
                      } catch (err: any) {
                        notify('err', err.message);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    Create Staff Account
                  </button>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F6F9F7] border-b border-[#DCE6DF] text-xs text-[#4C6255]">
                      <tr>
                        <th className="py-2.5 px-4">Name</th>
                        <th className="py-2.5 px-4">Email</th>
                        <th className="py-2.5 px-4">Role</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 px-4 font-medium">{u.name}</td>
                          <td className="py-2.5 px-4 text-xs text-[#4C6255]">{u.email}</td>
                          <td className="py-2.5 px-4 text-xs">{u.role}</td>
                          <td className="py-2.5 px-4 text-xs">{u.active ? 'Active' : 'Suspended'}</td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await api.updateAdminUser(u.id, { active: !u.active });
                                await syncAll();
                              }}
                              className="text-xs text-[#1D4ED8] hover:underline"
                            >
                              {u.active ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white border border-[#DCE6DF] rounded-xl overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[#E6EDE8] font-semibold text-sm text-[#112419]">
                    Administrative Audit Log
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F6F9F7] text-[#4C6255]">
                      <tr>
                        <th className="py-2 px-4">Timestamp</th>
                        <th className="py-2 px-4">Actor</th>
                        <th className="py-2 px-4">Action</th>
                        <th className="py-2 px-4">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDE8]">
                      {data.auditLogs.slice(0, 30).map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 px-4 font-mono-num text-[#5B7063]">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2 px-4 font-medium">
                            {log.actorName} ({log.actorRole})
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
