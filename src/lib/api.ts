import type {
  Branch,
  Category,
  CustomerType,
  DiscountRule,
  Inquiry,
  Language,
  Order,
  Product,
  PublicAdminUser,
  SiteContent,
  Testimonial,
} from '../types.ts';

export interface PublicProduct extends Product {
  totalStock: number;
}

export interface BootstrapPayload {
  categories: Category[];
  products: PublicProduct[];
  discountRules: DiscountRule[];
  branches: Branch[];
  inventory: Array<{ id: string; branchId: string; productId: string; quantity: number; updatedAt: string }>;
  testimonials: Testimonial[];
  siteContent: SiteContent;
}

// Keep admin session token strictly in memory (never localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getBootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  calculatePricing: (payload: {
    items: Array<{ productId: string; quantity: number }>;
    customerType: CustomerType;
    language: Language;
  }) => request<any>('/api/pricing/calculate', { method: 'POST', body: JSON.stringify(payload) }),
  submitOrder: (payload: any) =>
    request<{ order: Order }>('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
  trackOrder: (reference: string) =>
    request<any>(`/api/orders/track/${encodeURIComponent(reference)}`),
  submitInquiry: (payload: any) =>
    request<{ inquiry: Inquiry }>('/api/inquiries', { method: 'POST', body: JSON.stringify(payload) }),
  subscribeNewsletter: (email: string, language: Language) =>
    request<{ subscribed: boolean }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email, language }),
    }),

  // Auth
  getAuthStatus: () => request<{ needsSetup: boolean; hasEnvPasscode: boolean }>('/api/auth/status'),
  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: PublicAdminUser }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: PublicAdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<{ user: any }>('/api/auth/me'),

  // Admin
  getAdminOverview: () => request<any>('/api/admin/overview'),
  uploadImage: (dataUrl: string) =>
    request<{ url: string }>('/api/admin/upload', { method: 'POST', body: JSON.stringify({ dataUrl }) }),
  createProduct: (payload: any) =>
    request<{ product: Product }>('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id: string, payload: any) =>
    request<{ product: Product }>(`/api/admin/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/products/${id}`, { method: 'DELETE' }),
  createCategory: (payload: any) =>
    request<{ category: Category }>('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: string, payload: any) =>
    request<{ category: Category }>(`/api/admin/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/categories/${id}`, { method: 'DELETE' }),
  updateOrder: (id: string, payload: any) =>
    request<{ order: Order }>(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createBranch: (payload: any) =>
    request<{ branch: Branch }>('/api/admin/branches', { method: 'POST', body: JSON.stringify(payload) }),
  updateBranch: (id: string, payload: any) =>
    request<{ branch: Branch }>(`/api/admin/branches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteBranch: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/branches/${id}`, { method: 'DELETE' }),
  adjustInventory: (payload: any) =>
    request<any>('/api/admin/inventory/adjust', { method: 'POST', body: JSON.stringify(payload) }),
  transferInventory: (payload: any) =>
    request<any>('/api/admin/inventory/transfer', { method: 'POST', body: JSON.stringify(payload) }),
  createDiscount: (payload: any) =>
    request<{ rule: DiscountRule }>('/api/admin/discounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDiscount: (id: string, payload: any) =>
    request<{ rule: DiscountRule }>(`/api/admin/discounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteDiscount: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/discounts/${id}`, { method: 'DELETE' }),
  createTestimonial: (payload: any) =>
    request<{ testimonial: Testimonial }>('/api/admin/testimonials', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTestimonial: (id: string, payload: any) =>
    request<{ testimonial: Testimonial }>(`/api/admin/testimonials/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTestimonial: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/testimonials/${id}`, { method: 'DELETE' }),
  updateInquiry: (id: string, payload: any) =>
    request<{ inquiry: Inquiry }>(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateSiteContent: (payload: SiteContent) =>
    request<{ siteContent: SiteContent }>('/api/admin/content', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  createAdminUser: (payload: any) =>
    request<{ user: PublicAdminUser }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminUser: (id: string, payload: any) =>
    request<{ user: PublicAdminUser }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  downloadCsv: async (type: 'orders' | 'inventory' | 'inquiries') => {
    const headers: Record<string, string> = {};
    if (inMemoryToken) headers.Authorization = `Bearer ${inMemoryToken}`;
    const res = await fetch(`/api/admin/export/${type}`, { headers });
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ishangi-${type}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
