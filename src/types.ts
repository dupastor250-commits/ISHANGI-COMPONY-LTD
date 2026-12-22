export type Language = 'rw' | 'en' | 'fr';
export type Currency = 'RWF' | 'USD' | 'EUR';
export type CustomerType = 'retail' | 'wholesale' | 'distributor' | 'pharmacy' | 'individual';
export type OrderType = 'retail' | 'wholesale' | 'distributor_inquiry' | 'consultation_request';
export type PaymentMethod = 'mtn_momo' | 'airtel_money' | 'cash_on_delivery' | 'bank_transfer';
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
  | 'Company Admin'
  | 'Group Admin'
  | 'Doctor'
  | 'Pharmacist'
  | 'Trainer'
  | 'Media Manager'
  | 'Staff'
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
  requiresPrescription?: boolean;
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
  paymentMethod?: PaymentMethod;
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
  prescriptionVerified?: boolean;
  prescriptionVerifiedBy?: string;
  prescriptionVerifiedAt?: string;
  prescriptionInfo?: {
    prescriberName: string;
    clinicName: string;
    referenceCode: string;
    slipImageUrl?: string;
  };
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

export type TargetSite = 'company' | 'group' | 'both';

export interface Promotion {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  discountText: string;
  startDate: string;
  endDate: string;
  relatedProductId: string | null;
  relatedService: string;
  announcedBy: string;
  imageUrl: string;
  targetSite?: TargetSite;
  status: 'active' | 'upcoming' | 'ended' | 'draft';
  createdAt: string;
  updatedAt: string;
}

export type TrainingTrackKey = 'soap_making' | 'mushroom_cultivation' | 'juice_making';

export interface TrainingProgram {
  id: string;
  key: TrainingTrackKey;
  title: LocalizedText;
  shortSummary: LocalizedText;
  description: LocalizedText;
  benefits: LocalizedText;
  trainingProcess: LocalizedText;
  requirements: LocalizedText;
  announcement: LocalizedText;
  durationText: string;
  images: string[];
  status: 'active' | 'draft';
  updatedAt: string;
}

export interface TrainingSchedule {
  id: string;
  programKey: TrainingTrackKey | 'all_programs';
  title: LocalizedText;
  startDate: string;
  endDate: string;
  location: string;
  trainerName: string;
  announcement: LocalizedText;
  capacity: number | null;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface TrainingRegistration {
  id: string;
  registrationCode: string;
  fullName: string;
  phone: string;
  email: string;
  district: string;
  sector: string;
  nationalId: string;
  feeRwf: number;
  paymentMethod: 'mtn_momo' | 'airtel_money' | 'cash' | 'bank_transfer';
  paymentStatus: 'pending' | 'paid' | 'waived';
  paymentReference: string;
  soapCompleted: boolean;
  mushroomCompleted: boolean;
  juiceCompleted: boolean;
  soapCompletedAt: string | null;
  mushroomCompletedAt: string | null;
  juiceCompletedAt: string | null;
  certificateId: string | null;
  certificateNumber: string | null;
  trainerNotes: string;
  status: 'registered' | 'in_training' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface CertificateRecord {
  id: string;
  certificateNumber: string;
  registrationId: string;
  participantName: string;
  phone: string;
  email: string;
  district: string;
  completedPrograms: TrainingTrackKey[];
  issuedAt: string;
  issuedBy: string;
  status: 'valid' | 'revoked';
  revokedReason: string;
}

export interface GroupMediaProgram {
  id: string;
  kind: 'radio' | 'tv' | 'interview' | 'recorded';
  title: LocalizedText;
  description: LocalizedText;
  hostName: string;
  scheduleDayTime: string;
  streamOrVideoUrl: string;
  thumbnailUrl: string;
  isLive: boolean;
  status: 'published' | 'draft';
  publishedAt: string;
  createdAt: string;
}

export interface GroupActivityItem {
  id: string;
  section: 'entertainment' | 'sports' | 'talent_show' | 'film' | 'outreach';
  title: LocalizedText;
  description: LocalizedText;
  eventDate: string;
  location: string;
  statusLabel: 'upcoming' | 'past' | 'ongoing' | 'released';
  matchTeams: string;
  matchScore: string;
  participantsInfo: string;
  winnerInfo: string;
  castInfo: string;
  beneficiariesInfo: string;
  impactSummary: LocalizedText;
  imageUrl: string;
  videoUrl: string;
  publishedStatus: 'published' | 'draft';
  createdAt: string;
}

export interface GalleryItem {
  id: string;
  category: 'entertainment' | 'football' | 'talent_shows' | 'films' | 'outreach' | 'events' | 'other';
  mediaType: 'photo' | 'video';
  title: LocalizedText;
  caption: LocalizedText;
  mediaUrl: string;
  thumbnailUrl: string;
  eventDate: string;
  status: 'published' | 'draft';
  createdAt: string;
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
  targetSite?: TargetSite;
  status: 'published' | 'draft';
  publishedAt: string;
  createdAt: string;
}

export interface NewsPost {
  id: string;
  organizationId?: 'COMPANY' | 'GROUP';
  title: LocalizedText;
  summary: LocalizedText;
  content: LocalizedText;
  category: string;
  tags?: string[];
  imageUrl: string;
  additionalImages?: string[];
  videoUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  targetSite?: TargetSite;
  status: 'published' | 'draft';
  createdBy?: string;
  updatedBy?: string;
  publishedAt: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Inquiry {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  subject?: string;
  category:
    | 'product_question'
    | 'health_inquiry'
    | 'wholesale'
    | 'distributor'
    | 'complaint'
    | 'general'
    | 'training'
    | 'ishangi_group';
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
  aboutObjectives?: LocalizedText;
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
  // ISHANGI GROUP subsidiary content & media settings
  groupIntro?: LocalizedText;
  groupHistory?: LocalizedText;
  groupMission?: LocalizedText;
  groupVision?: LocalizedText;
  groupObjectives?: LocalizedText;
  groupImpact?: LocalizedText;
  radioStreamUrl?: string;
  radioShowTitle?: string;
  tvStreamUrl?: string;
  tvShowTitle?: string;
  trainingRegistrationFeeRwf?: number;
  // Interconnected Two-Website Domain & Visibility Configuration
  companyDomain?: string;
  groupDomain?: string;
  useExternalDomainLinks?: boolean;
  announcementTarget?: TargetSite;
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
  organization?: 'COMPANY' | 'GROUP';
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
  promotions: Promotion[];
  trainingPrograms: TrainingProgram[];
  trainingSchedules: TrainingSchedule[];
  trainingRegistrations: TrainingRegistration[];
  certificates: CertificateRecord[];
  groupMediaPrograms: GroupMediaProgram[];
  groupActivities: GroupActivityItem[];
  galleryItems: GalleryItem[];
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
