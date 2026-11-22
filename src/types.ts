export type Language = 'rw' | 'en' | 'fr';
export type Currency = 'RWF' | 'USD' | 'EUR';
export type CustomerType = 'retail' | 'wholesale' | 'distributor' | 'pharmacy' | 'individual';
export type OrderType = 'retail' | 'wholesale' | 'distributor_inquiry' | 'consultation_request';
export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Ready'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled'
  | 'Ready for pickup'
  | 'Out for delivery'
  | 'Completed';

export type AdminRole =
  | 'Super Administrator'
  | 'Administrator'
  | 'Staff'
  | 'Doctor'
  | 'Branch Manager'
  | 'Sales Staff'
  | 'Inventory Manager'
  | 'Customer'
  | 'Wholesale Customer';

export interface LocalizedText {
  en: string;
  rw: string;
  fr: string;
}

export interface Category {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: LocalizedText;
  categoryId: string;
  shortSummary: LocalizedText;
  description: LocalizedText;
  medicalUse: LocalizedText;
  retailPriceRwf: number;
  wholesalePriceRwf: number | null;
  packaging: LocalizedText;
  packageSize: string;
  ingredients: LocalizedText;
  usageInfo: LocalizedText;
  manufacturerInfo: string;
  productOrigin: string;
  registrationInfo: string;
  warnings: LocalizedText;
  storageInstructions: LocalizedText;
  images: string[];
  status: 'published' | 'draft' | 'archived';
  featured: boolean;
  available: boolean;
  lowStockThreshold: number;
  isDemoEntry: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DiscountRule {
  id: string;
  name: LocalizedText;
  active: boolean;
  minQuantity: number;
  maxQuantity: number | null;
  discountPercent: number;
  productId: string | null;
  categoryId: string | null;
  customerType: CustomerType | 'all';
  minOrderAmountRwf: number;
  startDate: string | null;
  endDate: string | null;
  priority: number;
}

export interface Branch {
  id: string;
  name: string;
  locationName: string;
  province: string;
  district: string;
  sector: string;
  addressDescription: string;
  locationType: 'branch' | 'distribution' | 'partner_pharmacy';
  latitude: number;
  longitude: number;
  phone: string;
  managerName: string;
  openingHours: string;
  description: LocalizedText;
  image: string;
  status: 'active' | 'inactive';
  services: string[];
  isHeadquarters: boolean;
  createdAt: string;
}

export interface BranchInventory {
  id: string;
  branchId: string;
  productId: string;
  quantity: number;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  branchId: string;
  productId: string;
  type: 'addition' | 'reduction' | 'adjustment' | 'transfer_in' | 'transfer_out' | 'order_reserved';
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  note: string;
  targetBranchId: string | null;
  actorName: string;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPriceRwf: number;
  discountPercent: number;
  discountAmountRwf: number;
  finalUnitPriceRwf: number;
  lineTotalRwf: number;
  appliedRuleName: string | null;
}

export interface Order {
  id: string;
  referenceNumber: string;
  customerName: string;
  phone: string;
  email: string;
  district: string;
  sector: string;
  deliveryLocation: string;
  fulfillmentMethod?: 'delivery' | 'pickup';
  customerType: CustomerType;
  orderType: OrderType;
  preferredContact: 'phone' | 'whatsapp' | 'email';
  branchId: string;
  items: OrderItem[];
  subtotalRwf: number;
  totalDiscountRwf: number;
  totalAmountRwf: number;
  status: OrderStatus;
  paymentStatus?: 'unpaid' | 'pending' | 'paid';
  notes: string;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Doctor {
  id: string;
  fullName: string;
  specialty: LocalizedText;
  qualifications: string;
  bio: LocalizedText;
  services: string[];
  consultationFeeRwf: number | null;
  availability: string;
  phone: string;
  email: string;
  photoUrl: string;
  status: 'active' | 'inactive';
  featured: boolean;
  isDemoEntry: boolean;
  createdAt: string;
}

export type AppointmentStatus = 'Pending' | 'Approved' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface Appointment {
  id: string;
  referenceNumber: string;
  doctorId: string;
  doctorName: string;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  patientName: string;
  phone: string;
  email: string;
  concern: string;
  status: AppointmentStatus;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WholesalePartner {
  id: string;
  businessName: string;
  businessType: 'pharmacy' | 'clinic' | 'hospital' | 'medical_business' | 'retailer' | 'organization' | 'other';
  contactPerson: string;
  phone: string;
  email: string;
  province: string;
  district: string;
  businessLocation: string;
  requestedProducts: Array<{ productId: string; productName: string; quantity: number }>;
  minOrderQuantity: number;
  customDiscountPercent: number;
  status: 'pending' | 'approved' | 'suspended';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoItem {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  category:
    | 'healthcare_education'
    | 'medicine_info'
    | 'doctor_interview'
    | 'medical_advice'
    | 'herbal_info'
    | 'company_activity'
    | 'testimonial'
    | 'demonstration'
    | 'campaign';
  sourceType: 'youtube' | 'vimeo' | 'upload';
  videoUrl: string;
  thumbnailUrl: string;
  featured: boolean;
  status: 'published' | 'draft';
  publishedAt: string;
  createdAt: string;
}

export interface NewsPost {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  content: LocalizedText;
  category: string;
  imageUrl: string;
  status: 'published' | 'draft';
  publishedAt: string;
  createdAt: string;
}

export interface Inquiry {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  subject?: string;
  category: 'product_question' | 'health_inquiry' | 'wholesale' | 'distributor' | 'complaint' | 'general';
  preferredResponse: 'phone' | 'whatsapp' | 'email';
  productId: string | null;
  message: string;
  status: 'new' | 'in_review' | 'responded' | 'closed';
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface Testimonial {
  id: string;
  customerName: string;
  title: LocalizedText;
  content: LocalizedText;
  type: 'written' | 'photo' | 'video';
  videoUrl: string;
  imageUrl: string;
  location: string;
  date: string;
  status: 'published' | 'draft';
  consentVerified: boolean;
  isDemoEntry: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
  sortOrder: number;
}

export interface SiteContent {
  slogan: LocalizedText;
  announcementEnabled: boolean;
  announcement: LocalizedText;
  heroHeadline: LocalizedText;
  heroSubheadline: LocalizedText;
  heroImage: string;
  aboutHistory: LocalizedText;
  aboutMission: LocalizedText;
  aboutVision: LocalizedText;
  aboutValues: LocalizedText;
  qualityCommitment: LocalizedText;
  herbalApproach: LocalizedText;
  distributionNetwork: LocalizedText;
  companyProfile: LocalizedText;
  directorName: string;
  directorRole: LocalizedText;
  phone: string;
  whatsapp: string;
  email: string;
  headOfficeAddress: LocalizedText;
  openingHours: string;
  socialLinks: {
    facebook: string;
    instagram: string;
    youtube: string;
    x: string;
    linkedin: string;
  };
  faqs: FaqItem[];
  policies: {
    privacy: LocalizedText;
    terms: LocalizedText;
    shipping: LocalizedText;
    returns: LocalizedText;
    medicalDisclaimer: LocalizedText;
  };
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: AdminRole;
  branchId: string | null;
  active: boolean;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface PublicAdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: AdminRole;
  branchId: string | null;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: AdminRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  language: Language;
  createdAt: string;
}

export interface StoreData {
  categories: Category[];
  products: Product[];
  discountRules: DiscountRule[];
  branches: Branch[];
  inventory: BranchInventory[];
  stockMovements: StockMovement[];
  orders: Order[];
  doctors: Doctor[];
  appointments: Appointment[];
  wholesalePartners: WholesalePartner[];
  videos: VideoItem[];
  news: NewsPost[];
  inquiries: Inquiry[];
  testimonials: Testimonial[];
  siteContent: SiteContent;
  users: AdminUser[];
  auditLogs: AuditLog[];
  newsletter: NewsletterSubscriber[];
}
