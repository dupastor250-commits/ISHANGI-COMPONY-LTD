import type {
  Appointment,
  Branch,
  Category,
  CertificateRecord,
  CustomerType,
  DiscountRule,
  Doctor,
  GalleryItem,
  GroupActivityItem,
  GroupMediaProgram,
  Inquiry,
  Language,
  NewsPost,
  Order,
  Product,
  Promotion,
  PublicAdminUser,
  SiteContent,
  Testimonial,
  TrainingProgram,
  TrainingRegistration,
  TrainingSchedule,
  VideoItem,
  WholesalePartner,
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
  doctors: Doctor[];
  videos: VideoItem[];
  news: NewsPost[];
  testimonials: Testimonial[];
  promotions: Promotion[];
  trainingPrograms: TrainingProgram[];
  trainingSchedules: TrainingSchedule[];
  groupMediaPrograms: GroupMediaProgram[];
  groupActivities: GroupActivityItem[];
  galleryItems: GalleryItem[];
  siteContent: SiteContent;
}

// Keep session token strictly in memory (never localStorage/sessionStorage)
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
  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('Unable to connect to server');
  }
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.toLowerCase().includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    if (data && typeof data === 'object' && typeof (data as any).error === 'string' && (data as any).error.trim()) {
      throw new Error((data as any).error);
    }
    throw new Error('Unable to connect to server');
  }
  if (data === null) {
    throw new Error('Unable to connect to server');
  }
  return data as T;
}

export const api = {
  getBootstrap: (site?: 'company' | 'group' | 'all') =>
    request<BootstrapPayload>(site ? `/api/bootstrap?site=${encodeURIComponent(site)}` : '/api/bootstrap'),
  calculatePricing: (payload: {
    items: Array<{ productId: string; quantity: number }>;
    customerType: CustomerType;
    language: Language;
  }) => request<any>('/api/pricing/calculate', { method: 'POST', body: JSON.stringify(payload) }),
  submitOrder: (payload: any) =>
    request<{ order: Order }>('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
  uploadPrescriptionSlip: (dataUrl: string) =>
    request<{ url: string }>('/api/orders/upload-prescription', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),
  trackOrder: (reference: string) =>
    request<any>(`/api/orders/track/${encodeURIComponent(reference)}`),
  submitInquiry: (payload: any) =>
    request<{ inquiry: Inquiry }>('/api/inquiries', { method: 'POST', body: JSON.stringify(payload) }),
  submitAppointment: (payload: any) =>
    request<{ appointment: Appointment }>('/api/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackAppointment: (reference: string) =>
    request<any>(`/api/appointments/track/${encodeURIComponent(reference)}`),
  registerWholesalePartner: (payload: any) =>
    request<{ partner: WholesalePartner }>('/api/wholesale/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  subscribeNewsletter: (email: string, language: Language) =>
    request<{ subscribed: boolean }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email, language }),
    }),

  // Training & Certificates (Public)
  registerTraining: (payload: any) =>
    request<{ registration: TrainingRegistration }>('/api/training/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  lookupTrainingParticipant: (query: string) =>
    request<{
      registration: TrainingRegistration;
      certificate: CertificateRecord | null;
      schedules: TrainingSchedule[];
    }>(`/api/training/lookup/${encodeURIComponent(query)}`),
  verifyCertificate: (certNumber: string) =>
    request<{ certificate: CertificateRecord }>(`/api/certificates/verify/${encodeURIComponent(certNumber)}`),

  // Auth & Accounts
  getAuthStatus: () =>
    request<{ needsSetup: boolean; supabaseAuthConfigured?: boolean }>('/api/auth/status'),
  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: PublicAdminUser }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string; portal?: 'company' | 'group' }) =>
    request<{
      token?: string;
      user?: PublicAdminUser;
      authProvider?: 'supabase' | 'local';
      otpRequired?: boolean;
      challengeId?: string;
      maskedEmail?: string;
      expiresInSeconds?: number;
      otpEmailConfigured?: boolean;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  verifyOtp: (payload: { challengeId: string; code: string }) =>
    request<{ token: string; user: PublicAdminUser }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resendOtp: (payload: { challengeId: string }) =>
    request<{ sent: boolean; maskedEmail: string; expiresInSeconds: number }>('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  registerAccount: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role?: 'Customer' | 'Wholesale Customer';
  }) =>
    request<{ token: string; user: PublicAdminUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCustomerOrders: () =>
    request<{
      orders: Order[];
      appointments?: Appointment[];
      inquiries?: Inquiry[];
      wholesaleStatus: WholesalePartner | null;
    }>('/api/customer/orders'),
  me: () => request<{ user: any }>('/api/auth/me'),

  // Admin
  getAdminOverview: () => request<any>('/api/admin/overview'),
  getSupabaseSchema: () => request<{ sql: string }>('/api/admin/supabase/schema'),
  syncSupabase: () =>
    request<{ configured: boolean; schemaReady: boolean; synced: boolean }>('/api/admin/supabase/sync', {
      method: 'POST',
    }),
  uploadImage: (dataUrl: string) =>
    request<{ url: string }>('/api/admin/upload', { method: 'POST', body: JSON.stringify({ dataUrl }) }),
  uploadVideo: (dataUrl: string) =>
    request<{ url: string }>('/api/admin/upload-video', { method: 'POST', body: JSON.stringify({ dataUrl }) }),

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

  // Promotions Admin
  createPromotion: (payload: any) =>
    request<{ promotion: Promotion }>('/api/admin/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePromotion: (id: string, payload: any) =>
    request<{ promotion: Promotion }>(`/api/admin/promotions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePromotion: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/promotions/${id}`, { method: 'DELETE' }),

  // Training & Certificates Admin
  updateTrainingProgram: (id: string, payload: any) =>
    request<{ program: TrainingProgram }>(`/api/admin/training/programs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  createTrainingSchedule: (payload: any) =>
    request<{ schedule: TrainingSchedule }>('/api/admin/training/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTrainingSchedule: (id: string, payload: any) =>
    request<{ schedule: TrainingSchedule }>(`/api/admin/training/schedules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTrainingSchedule: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/training/schedules/${id}`, { method: 'DELETE' }),
  updateTrainingRegistration: (id: string, payload: any) =>
    request<{ registration: TrainingRegistration }>(`/api/admin/training/registrations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  issueCertificate: (registrationId: string) =>
    request<{ certificate: CertificateRecord; registration: TrainingRegistration }>(
      '/api/admin/certificates/issue',
      {
        method: 'POST',
        body: JSON.stringify({ registrationId }),
      }
    ),
  updateCertificateStatus: (id: string, payload: { status: 'valid' | 'revoked'; revokedReason?: string }) =>
    request<{ certificate: CertificateRecord }>(`/api/admin/certificates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // ISHANGI GROUP Admin
  createGroupMedia: (payload: any) =>
    request<{ program: GroupMediaProgram }>('/api/admin/group/media', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGroupMedia: (id: string, payload: any) =>
    request<{ program: GroupMediaProgram }>(`/api/admin/group/media/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteGroupMedia: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/group/media/${id}`, { method: 'DELETE' }),
  createGroupActivity: (payload: any) =>
    request<{ activity: GroupActivityItem }>('/api/admin/group/activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGroupActivity: (id: string, payload: any) =>
    request<{ activity: GroupActivityItem }>(`/api/admin/group/activities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteGroupActivity: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/group/activities/${id}`, { method: 'DELETE' }),
  createGalleryItem: (payload: any) =>
    request<{ item: GalleryItem }>('/api/admin/group/gallery', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGalleryItem: (id: string, payload: any) =>
    request<{ item: GalleryItem }>(`/api/admin/group/gallery/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteGalleryItem: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/group/gallery/${id}`, { method: 'DELETE' }),

  // Doctors & Appointments Admin
  createDoctor: (payload: any) =>
    request<{ doctor: Doctor }>('/api/admin/doctors', { method: 'POST', body: JSON.stringify(payload) }),
  updateDoctor: (id: string, payload: any) =>
    request<{ doctor: Doctor }>(`/api/admin/doctors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteDoctor: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/doctors/${id}`, { method: 'DELETE' }),
  updateAppointment: (id: string, payload: any) =>
    request<{ appointment: Appointment }>(`/api/admin/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Wholesale Partners Admin
  updateWholesalePartner: (id: string, payload: any) =>
    request<{ partner: WholesalePartner }>(`/api/admin/wholesale-partners/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // News & Videos Admin
  createVideo: (payload: any) =>
    request<{ video: VideoItem }>('/api/admin/videos', { method: 'POST', body: JSON.stringify(payload) }),
  updateVideo: (id: string, payload: any) =>
    request<{ video: VideoItem }>(`/api/admin/videos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteVideo: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/videos/${id}`, { method: 'DELETE' }),
  createNews: (payload: any) =>
    request<{ post: NewsPost }>('/api/admin/news', { method: 'POST', body: JSON.stringify(payload) }),
  updateNews: (id: string, payload: any) =>
    request<{ post: NewsPost }>(`/api/admin/news/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteNews: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/news/${id}`, { method: 'DELETE' }),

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
  updateGroupSiteContent: (payload: Partial<SiteContent>) =>
    request<{ siteContent: SiteContent }>('/api/admin/content/group', {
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
  downloadCsv: async (
    type: 'orders' | 'inventory' | 'inquiries' | 'registrations' | 'certificates'
  ) => {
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
