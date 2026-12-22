import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminUser,
  Appointment,
  AuditLog,
  Branch,
  BranchInventory,
  Category,
  CertificateRecord,
  DiscountRule,
  Doctor,
  GalleryItem,
  GroupActivityItem,
  GroupMediaProgram,
  Inquiry,
  NewsPost,
  NewsletterSubscriber,
  Order,
  Product,
  Promotion,
  SiteContent,
  StockMovement,
  StoreData,
  Testimonial,
  TrainingProgram,
  TrainingRegistration,
  TrainingSchedule,
  VideoItem,
  WholesalePartner,
} from '../types.ts';

let cachedClient: SupabaseClient | null | undefined;

function isPlaceholderValue(value: string): boolean {
  const upper = value.toUpperCase();
  return (
    upper.startsWith('YOUR_') ||
    upper.startsWith('CHANGE_ME') ||
    upper.includes('YOUR_SUPABASE_')
  );
}

function resolveSupabaseCredentials(): { url: string; secretKey: string; anonKey: string } {
  const url = (
    process.env.SUPABASE_PROJECT_URL ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const secretKey = (
    process.env.SUPABASE_SCRETKEYS ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return { url, secretKey, anonKey };
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;
  const { url, secretKey } = resolveSupabaseCredentials();

  if (
    !url ||
    !secretKey ||
    isPlaceholderValue(url) ||
    isPlaceholderValue(secretKey) ||
    (!url.startsWith('https://') && !url.startsWith('http://'))
  ) {
    cachedClient = null;
    return null;
  }

  try {
    cachedClient = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.error('Invalid Supabase configuration; falling back to local store:', err);
    cachedClient = null;
  }
  return cachedClient;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseAdminClient());
}

export type SupabaseAdminDbRole = 'super_admin' | 'group_admin';

export interface SupabaseAuthSignInResult {
  ok: boolean;
  userId?: string;
  email?: string;
  fullName?: string;
  dbRole?: SupabaseAdminDbRole | null;
  error?: string;
}

function normalizeDbAdminRole(raw: unknown): SupabaseAdminDbRole | null {
  if (typeof raw !== 'string') return null;
  const val = raw.trim().toLowerCase();
  if (val === 'super_admin' || val === 'super administrator' || val === 'superadmin' || val === 'administrator') {
    return 'super_admin';
  }
  if (val === 'group_admin' || val === 'group admin' || val === 'groupadmin') {
    return 'group_admin';
  }
  return null;
}

export async function lookupSupabaseAdminRole(
  email: string,
  userId?: string
): Promise<SupabaseAdminDbRole | null> {
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) return null;
  const normalizedEmail = email.trim().toLowerCase();
  try {
    let roleVal: unknown = null;
    if (userId) {
      const byId = await adminClient
        .from('admin_users')
        .select('id, email, role')
        .eq('id', userId)
        .maybeSingle();
      roleVal = byId.data?.role;
    }
    if (!roleVal && normalizedEmail) {
      const byEmail = await adminClient
        .from('admin_users')
        .select('id, email, role')
        .ilike('email', normalizedEmail)
        .maybeSingle();
      roleVal = byEmail.data?.role;
    }
    const normalized = normalizeDbAdminRole(roleVal);
    if (normalized) return normalized;
  } catch {
    // admin_users table may not exist yet; continue to live ishangi_admin_users check
  }

  // Fresh live lookup against ishangi_admin_users so role changes run directly
  // in Supabase SQL Editor work immediately without waiting for a server restart.
  if (normalizedEmail) {
    try {
      const liveRow = await adminClient
        .from('ishangi_admin_users')
        .select('role, active')
        .ilike('email', normalizedEmail)
        .maybeSingle();
      if (liveRow.data && liveRow.data.active !== false) {
        const normalized = normalizeDbAdminRole(liveRow.data.role);
        if (normalized) return normalized;
      }
    } catch {
      // ignore and return null
    }
  }
  return null;
}

/**
 * Performs Supabase Auth signInWithPassword() strictly on the server using a
 * fresh transient client so the cached admin client is never mutated and the
 * service role key is never exposed to the browser.
 */
export async function signInWithSupabasePassword(
  email: string,
  password: string
): Promise<SupabaseAuthSignInResult> {
  const { url, secretKey, anonKey } = resolveSupabaseCredentials();
  const authKey = anonKey && !isPlaceholderValue(anonKey) ? anonKey : secretKey;
  if (
    !url ||
    !authKey ||
    isPlaceholderValue(url) ||
    isPlaceholderValue(authKey) ||
    (!url.startsWith('https://') && !url.startsWith('http://'))
  ) {
    return { ok: false, error: 'Supabase Auth is not configured.' };
  }

  try {
    const authClient = createClient(url, authKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) {
      return {
        ok: false,
        error: error?.message || 'Invalid email address or password.',
      };
    }

    const userId = data.user.id;
    const normalizedEmail = (data.user.email || email).toLowerCase();
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const fullName =
      typeof meta.full_name === 'string' && meta.full_name.trim()
        ? meta.full_name.trim()
        : typeof meta.name === 'string' && meta.name.trim()
          ? meta.name.trim()
          : '';

    const dbRole = await lookupSupabaseAdminRole(normalizedEmail, userId);

    // Never keep the transient Supabase session alive in memory
    await authClient.auth.signOut().catch(() => undefined);

    return {
      ok: true,
      userId,
      email: normalizedEmail,
      fullName,
      dbRole,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Supabase Auth sign-in failed.',
    };
  }
}

export async function checkSupabaseSchemaReady(): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client) return false;
  try {
    const { error } = await client.from('ishangi_categories').select('id').limit(1);
    return !error;
  } catch {
    return false;
  }
}

export async function readStoreFromSupabase(fallbackInitial: StoreData): Promise<StoreData | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  let probe;
  try {
    probe = await client.from('ishangi_categories').select('id').limit(1);
  } catch {
    return null;
  }
  if (probe.error) {
    return null;
  }

  const [
    catRes,
    prodRes,
    ruleRes,
    branchRes,
    invRes,
    movRes,
    ordRes,
    docRes,
    aptRes,
    wsRes,
    vidRes,
    newsPostRes,
    inqRes,
    testRes,
    siteRes,
    userRes,
    auditRes,
    newsRes,
    promoRes,
    trainProgRes,
    trainSchedRes,
    trainRegRes,
    certRes,
    groupMediaRes,
    groupActRes,
    galleryRes,
  ] = await Promise.all([
    client.from('ishangi_categories').select('*').order('sort_order', { ascending: true }),
    client.from('ishangi_products').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_discount_rules').select('*').order('priority', { ascending: true }),
    client.from('ishangi_branches').select('*').order('created_at', { ascending: true }),
    client.from('ishangi_inventory').select('*'),
    client.from('ishangi_stock_movements').select('*').order('created_at', { ascending: false }).limit(200),
    client.from('ishangi_orders').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_doctors').select('*').order('created_at', { ascending: true }),
    client.from('ishangi_appointments').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_wholesale_partners').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_videos').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_news').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_inquiries').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_testimonials').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_site_content').select('*').eq('id', 'global').maybeSingle(),
    client.from('ishangi_admin_users').select('*').order('created_at', { ascending: true }),
    client.from('ishangi_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
    client.from('ishangi_newsletter').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_promotions').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_training_programs').select('*').order('created_at', { ascending: true }),
    client.from('ishangi_training_schedules').select('*').order('start_date', { ascending: true }),
    client.from('ishangi_training_registrations').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_certificates').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_group_media_programs').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_group_activities').select('*').order('created_at', { ascending: false }),
    client.from('ishangi_gallery_items').select('*').order('created_at', { ascending: false }),
  ]);

  const isEmpty =
    (catRes.data?.length ?? 0) === 0 &&
    (branchRes.data?.length ?? 0) === 0 &&
    !siteRes.data;

  if (isEmpty) {
    await writeStoreToSupabase(fallbackInitial);
    return fallbackInitial;
  }

  const categories: Category[] = (catRes.data ?? []).map((r: any) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    sortOrder: r.sort_order,
  }));

  const products: Product[] = (prodRes.data ?? []).map((r: any) => ({
    id: r.id,
    slug: r.slug,
    sku: r.sku,
    name: r.name,
    categoryId: r.category_id,
    shortSummary: r.short_summary,
    description: r.description,
    medicalUse: r.medical_use ?? { en: '', rw: '', fr: '' },
    retailPriceRwf: r.retail_price_rwf,
    wholesalePriceRwf: r.wholesale_price_rwf,
    packaging: r.packaging,
    packageSize: r.package_size,
    ingredients: r.ingredients,
    usageInfo: r.usage_info,
    manufacturerInfo: r.manufacturer_info,
    productOrigin: r.product_origin ?? 'Rwanda',
    registrationInfo: r.registration_info,
    warnings: r.warnings,
    storageInstructions: r.storage_instructions,
    images: r.images ?? [],
    status: r.status,
    featured: r.featured,
    available: r.available,
    lowStockThreshold: r.low_stock_threshold,
    isDemoEntry: r.is_demo_entry,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const discountRules: DiscountRule[] = (ruleRes.data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    active: r.active,
    minQuantity: r.min_quantity,
    maxQuantity: r.max_quantity,
    discountPercent: Number(r.discount_percent),
    productId: r.product_id,
    categoryId: r.category_id,
    customerType: r.customer_type,
    minOrderAmountRwf: r.min_order_amount_rwf,
    startDate: r.start_date,
    endDate: r.end_date,
    priority: r.priority,
  }));

  const branches: Branch[] = (branchRes.data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    locationName: r.location_name,
    province: r.province ?? 'Southern Province',
    district: r.district,
    sector: r.sector,
    addressDescription: r.address_description,
    locationType: r.location_type ?? 'branch',
    latitude: r.latitude,
    longitude: r.longitude,
    phone: r.phone,
    managerName: r.manager_name,
    openingHours: r.opening_hours,
    description: r.description,
    image: r.image,
    status: r.status,
    services: r.services ?? [],
    isHeadquarters: r.is_headquarters,
    createdAt: r.created_at,
  }));

  const inventory: BranchInventory[] = (invRes.data ?? []).map((r: any) => ({
    id: r.id,
    branchId: r.branch_id,
    productId: r.product_id,
    quantity: r.quantity,
    updatedAt: r.updated_at,
  }));

  const stockMovements: StockMovement[] = (movRes.data ?? []).map((r: any) => ({
    id: r.id,
    branchId: r.branch_id,
    productId: r.product_id,
    type: r.type,
    quantityDelta: r.quantity_delta,
    previousQty: r.previous_qty,
    newQty: r.new_qty,
    note: r.note,
    targetBranchId: r.target_branch_id,
    actorName: r.actor_name,
    createdAt: r.created_at,
  }));

  const orders: Order[] = (ordRes.data ?? []).map((r: any) => ({
    id: r.id,
    referenceNumber: r.reference_number,
    customerName: r.customer_name,
    phone: r.phone,
    email: r.email,
    district: r.district,
    sector: r.sector,
    deliveryLocation: r.delivery_location,
    fulfillmentMethod: r.fulfillment_method ?? 'delivery',
    customerType: r.customer_type,
    orderType: r.order_type,
    preferredContact: r.preferred_contact,
    branchId: r.branch_id,
    items: r.items ?? [],
    subtotalRwf: r.subtotal_rwf,
    totalDiscountRwf: r.total_discount_rwf,
    totalAmountRwf: r.total_amount_rwf,
    status: r.status,
    paymentStatus: r.payment_status ?? 'pending',
    notes: r.notes,
    adminNotes: r.admin_notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const doctors: Doctor[] = (docRes.data ?? []).map((r: any) => ({
    id: r.id,
    fullName: r.full_name,
    specialty: r.specialty,
    qualifications: r.qualifications,
    bio: r.bio,
    services: r.services ?? [],
    consultationFeeRwf: r.consultation_fee_rwf,
    availability: r.availability,
    phone: r.phone,
    email: r.email,
    photoUrl: r.photo_url,
    status: r.status,
    featured: r.featured,
    isDemoEntry: r.is_demo_entry,
    createdAt: r.created_at,
  }));

  const appointments: Appointment[] = (aptRes.data ?? []).map((r: any) => ({
    id: r.id,
    referenceNumber: r.reference_number,
    doctorId: r.doctor_id,
    doctorName: r.doctor_name,
    serviceName: r.service_name,
    preferredDate: r.preferred_date,
    preferredTime: r.preferred_time,
    patientName: r.patient_name,
    phone: r.phone,
    email: r.email,
    concern: r.concern,
    status: r.status,
    adminNotes: r.admin_notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const wholesalePartners: WholesalePartner[] = (wsRes.data ?? []).map((r: any) => ({
    id: r.id,
    businessName: r.business_name,
    businessType: r.business_type,
    contactPerson: r.contact_person,
    phone: r.phone,
    email: r.email,
    province: r.province,
    district: r.district,
    businessLocation: r.business_location,
    requestedProducts: r.requested_products ?? [],
    minOrderQuantity: r.min_order_quantity,
    customDiscountPercent: Number(r.custom_discount_percent),
    status: r.status,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const videos: VideoItem[] = (vidRes.data ?? []).map((r: any) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    sourceType: r.source_type,
    videoUrl: r.video_url,
    thumbnailUrl: r.thumbnail_url,
    targetSite: r.target_site === 'group' || r.target_site === 'both' ? r.target_site : 'company',
    featured: r.featured,
    status: r.status,
    publishedAt: r.published_at,
    createdAt: r.created_at,
  }));

  const news: NewsPost[] = (newsPostRes.data ?? []).map((r: any) => ({
    id: r.id,
    title: r.title,
    summary: r.summary,
    content: r.content,
    category: r.category,
    imageUrl: r.image_url,
    targetSite: r.target_site === 'group' || r.target_site === 'both' ? r.target_site : 'company',
    status: r.status,
    publishedAt: r.published_at,
    createdAt: r.created_at,
  }));

  const inquiries: Inquiry[] = (inqRes.data ?? []).map((r: any) => ({
    id: r.id,
    fullName: r.full_name,
    phone: r.phone,
    email: r.email,
    subject: r.subject ?? '',
    category: r.category,
    preferredResponse: r.preferred_response,
    productId: r.product_id,
    message: r.message,
    status: r.status,
    adminReply: r.admin_reply,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const testimonials: Testimonial[] = (testRes.data ?? []).map((r: any) => ({
    id: r.id,
    customerName: r.customer_name,
    title: r.title,
    content: r.content,
    type: r.type,
    videoUrl: r.video_url,
    imageUrl: r.image_url,
    location: r.location,
    date: r.date,
    status: r.status,
    consentVerified: r.consent_verified,
    isDemoEntry: r.is_demo_entry,
    createdAt: r.created_at,
  }));

  const siteContent: SiteContent = siteRes.data?.content ?? fallbackInitial.siteContent;

  const users: AdminUser[] = (userRes.data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone ?? '',
    role: r.role,
    branchId: r.branch_id,
    active: r.active,
    passwordHash: r.password_hash,
    passwordSalt: r.password_salt,
    createdAt: r.created_at,
    lastLoginAt: r.last_login_at,
  }));

  const auditLogs: AuditLog[] = (auditRes.data ?? []).map((r: any) => ({
    id: r.id,
    actorId: r.actor_id,
    actorName: r.actor_name,
    actorRole: r.actor_role,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    details: r.details,
    createdAt: r.created_at,
  }));

  const newsletter: NewsletterSubscriber[] = (newsRes.data ?? []).map((r: any) => ({
    id: r.id,
    email: r.email,
    language: r.language,
    createdAt: r.created_at,
  }));

  const promotions: Promotion[] | null = !promoRes.error
    ? (promoRes.data ?? []).map((r: any) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        discountText: r.discount_text,
        startDate: r.start_date,
        endDate: r.end_date,
        relatedProductId: r.related_product_id ?? null,
        relatedService: r.related_service ?? '',
        announcedBy: r.announced_by ?? '',
        imageUrl: r.image_url,
        targetSite: r.target_site === 'group' || r.target_site === 'both' ? r.target_site : 'company',
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at ?? r.created_at,
      }))
    : null;

  const trainingPrograms: TrainingProgram[] | null = !trainProgRes.error
    ? (trainProgRes.data ?? []).map((r: any) => ({
        id: r.id,
        key: r.key,
        title: r.title,
        shortSummary: r.short_summary,
        description: r.description,
        benefits: r.benefits,
        trainingProcess: r.training_process,
        requirements: r.requirements,
        announcement: r.announcement,
        durationText: r.duration_text ?? '',
        images: r.images ?? [],
        status: r.status,
        updatedAt: r.updated_at,
      }))
    : null;

  const trainingSchedules: TrainingSchedule[] | null = !trainSchedRes.error
    ? (trainSchedRes.data ?? []).map((r: any) => ({
        id: r.id,
        programKey: r.program_key,
        title: r.title,
        startDate: r.start_date,
        endDate: r.end_date,
        location: r.location,
        trainerName: r.trainer_name,
        announcement: r.announcement,
        capacity: r.capacity ?? null,
        status: r.status,
        createdAt: r.created_at,
      }))
    : null;

  const trainingRegistrations: TrainingRegistration[] | null = !trainRegRes.error
    ? (trainRegRes.data ?? []).map((r: any) => ({
        id: r.id,
        registrationCode: r.registration_code,
        fullName: r.full_name,
        phone: r.phone,
        email: r.email,
        district: r.district,
        sector: r.sector,
        nationalId: r.national_id ?? '',
        feeRwf: r.fee_rwf,
        paymentMethod: r.payment_method ?? 'mtn_momo',
        paymentStatus: r.payment_status,
        paymentReference: r.payment_reference ?? '',
        soapCompleted: r.soap_completed,
        mushroomCompleted: r.mushroom_completed,
        juiceCompleted: r.juice_completed,
        soapCompletedAt: r.soap_completed_at ?? null,
        mushroomCompletedAt: r.mushroom_completed_at ?? null,
        juiceCompletedAt: r.juice_completed_at ?? null,
        certificateId: r.certificate_id ?? null,
        certificateNumber: r.certificate_number ?? null,
        trainerNotes: r.trainer_notes ?? '',
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }))
    : null;

  const certificates: CertificateRecord[] | null = !certRes.error
    ? (certRes.data ?? []).map((r: any) => ({
        id: r.id,
        certificateNumber: r.certificate_number,
        registrationId: r.registration_id,
        participantName: r.participant_name,
        phone: r.phone,
        email: r.email ?? '',
        district: r.district,
        completedPrograms: r.completed_programs ?? [],
        issuedAt: r.issued_at,
        issuedBy: r.issued_by,
        status: r.status,
        revokedReason: r.revoked_reason ?? '',
      }))
    : null;

  const groupMediaPrograms: GroupMediaProgram[] | null = !groupMediaRes.error
    ? (groupMediaRes.data ?? []).map((r: any) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        description: r.description,
        hostName: r.host_name,
        scheduleDayTime: r.schedule_day_time,
        streamOrVideoUrl: r.stream_or_video_url,
        thumbnailUrl: r.thumbnail_url,
        isLive: r.is_live,
        status: r.status,
        publishedAt: r.published_at ?? '',
        createdAt: r.created_at,
      }))
    : null;

  const groupActivities: GroupActivityItem[] | null = !groupActRes.error
    ? (groupActRes.data ?? []).map((r: any) => ({
        id: r.id,
        section: r.section,
        title: r.title,
        description: r.description,
        eventDate: r.event_date,
        location: r.location,
        statusLabel: r.status_label,
        imageUrl: r.image_url,
        videoUrl: r.video_url,
        matchTeams: r.match_teams,
        matchScore: r.match_score,
        participantsInfo: r.participants_info,
        winnerInfo: r.winner_info,
        castInfo: r.cast_info,
        beneficiariesInfo: r.beneficiaries_info,
        impactSummary: r.impact_summary,
        publishedStatus: r.published_status,
        createdAt: r.created_at,
      }))
    : null;

  const galleryItems: GalleryItem[] | null = !galleryRes.error
    ? (galleryRes.data ?? []).map((r: any) => ({
        id: r.id,
        title: r.title,
        caption: r.caption,
        category: r.category,
        mediaType: r.media_type,
        mediaUrl: r.media_url,
        thumbnailUrl: r.thumbnail_url,
        eventDate: r.event_date,
        status: r.status,
        createdAt: r.created_at,
      }))
    : null;

  return {
    categories,
    products,
    discountRules,
    branches,
    inventory,
    stockMovements,
    orders,
    doctors: doctors.length > 0 ? doctors : fallbackInitial.doctors,
    appointments,
    promotions: promotions && promotions.length > 0 ? promotions : fallbackInitial.promotions,
    trainingPrograms:
      trainingPrograms && trainingPrograms.length > 0 ? trainingPrograms : fallbackInitial.trainingPrograms,
    trainingSchedules:
      trainingSchedules && trainingSchedules.length > 0 ? trainingSchedules : fallbackInitial.trainingSchedules,
    trainingRegistrations: trainingRegistrations ?? fallbackInitial.trainingRegistrations,
    certificates: certificates ?? fallbackInitial.certificates,
    groupMediaPrograms: groupMediaPrograms ?? fallbackInitial.groupMediaPrograms,
    groupActivities: groupActivities ?? fallbackInitial.groupActivities,
    galleryItems: galleryItems ?? fallbackInitial.galleryItems,
    wholesalePartners,
    videos: videos.length > 0 ? videos : fallbackInitial.videos,
    news: news.length > 0 ? news : fallbackInitial.news,
    inquiries,
    testimonials,
    siteContent,
    users,
    auditLogs,
    newsletter,
  };
}

async function syncTableById(
  client: SupabaseClient,
  table: string,
  rows: Array<{ id: string; [key: string]: any }>
): Promise<void> {
  if (rows.length > 0) {
    const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(`Supabase upsert error on ${table}: ${error.message}`);
  }
  const { data: existingIds, error: listErr } = await client.from(table).select('id');
  if (listErr) throw new Error(`Supabase list error on ${table}: ${listErr.message}`);
  const keepSet = new Set(rows.map((r) => r.id));
  const staleIds = (existingIds ?? []).map((x: any) => x.id).filter((id: string) => !keepSet.has(id));
  if (staleIds.length > 0) {
    const { error: delErr } = await client.from(table).delete().in('id', staleIds);
    if (delErr) throw new Error(`Supabase delete error on ${table}: ${delErr.message}`);
  }
}

export async function writeStoreToSupabase(data: StoreData): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client) return false;
  const ready = await checkSupabaseSchemaReady();
  if (!ready) return false;

  await syncTableById(
    client,
    'ishangi_categories',
    data.categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      sort_order: c.sortOrder,
    }))
  );

  await syncTableById(
    client,
    'ishangi_products',
    data.products.map((p) => ({
      id: p.id,
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      category_id: p.categoryId,
      short_summary: p.shortSummary,
      description: p.description,
      medical_use: p.medicalUse,
      retail_price_rwf: p.retailPriceRwf,
      wholesale_price_rwf: p.wholesalePriceRwf,
      packaging: p.packaging,
      package_size: p.packageSize,
      ingredients: p.ingredients,
      usage_info: p.usageInfo,
      manufacturer_info: p.manufacturerInfo,
      product_origin: p.productOrigin,
      registration_info: p.registrationInfo,
      warnings: p.warnings,
      storage_instructions: p.storageInstructions,
      images: p.images,
      status: p.status,
      featured: p.featured,
      available: p.available,
      low_stock_threshold: p.lowStockThreshold,
      is_demo_entry: p.isDemoEntry,
      created_at: p.createdAt,
      updated_at: p.updatedAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_discount_rules',
    data.discountRules.map((r) => ({
      id: r.id,
      name: r.name,
      active: r.active,
      min_quantity: r.minQuantity,
      max_quantity: r.maxQuantity,
      discount_percent: r.discountPercent,
      product_id: r.productId,
      category_id: r.categoryId,
      customer_type: r.customerType,
      min_order_amount_rwf: r.minOrderAmountRwf,
      start_date: r.startDate,
      end_date: r.endDate,
      priority: r.priority,
    }))
  );

  await syncTableById(
    client,
    'ishangi_branches',
    data.branches.map((b) => ({
      id: b.id,
      name: b.name,
      location_name: b.locationName,
      province: b.province,
      district: b.district,
      sector: b.sector,
      address_description: b.addressDescription,
      location_type: b.locationType,
      latitude: b.latitude,
      longitude: b.longitude,
      phone: b.phone,
      manager_name: b.managerName,
      opening_hours: b.openingHours,
      description: b.description,
      image: b.image,
      status: b.status,
      services: b.services,
      is_headquarters: b.isHeadquarters,
      created_at: b.createdAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_inventory',
    data.inventory.map((i) => ({
      id: i.id,
      branch_id: i.branchId,
      product_id: i.productId,
      quantity: i.quantity,
      updated_at: i.updatedAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_stock_movements',
    data.stockMovements.slice(0, 200).map((m) => ({
      id: m.id,
      branch_id: m.branchId,
      product_id: m.productId,
      type: m.type,
      quantity_delta: m.quantityDelta,
      previous_qty: m.previousQty,
      new_qty: m.newQty,
      note: m.note,
      target_branch_id: m.targetBranchId,
      actor_name: m.actorName,
      created_at: m.createdAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_orders',
    data.orders.map((o) => ({
      id: o.id,
      reference_number: o.referenceNumber,
      customer_name: o.customerName,
      phone: o.phone,
      email: o.email,
      district: o.district,
      sector: o.sector,
      delivery_location: o.deliveryLocation,
      fulfillment_method: o.fulfillmentMethod ?? 'delivery',
      customer_type: o.customerType,
      order_type: o.orderType,
      preferred_contact: o.preferredContact,
      branch_id: o.branchId,
      items: o.items,
      subtotal_rwf: o.subtotalRwf,
      total_discount_rwf: o.totalDiscountRwf,
      total_amount_rwf: o.totalAmountRwf,
      status: o.status,
      payment_status: o.paymentStatus ?? 'pending',
      notes: o.notes,
      admin_notes: o.adminNotes,
      created_at: o.createdAt,
      updated_at: o.updatedAt,
    }))
  );

  // Sync new clinical / partner / media tables safely if created
  const optionalSyncs = [
    syncTableById(
      client,
      'ishangi_doctors',
      data.doctors.map((d) => ({
        id: d.id,
        full_name: d.fullName,
        specialty: d.specialty,
        qualifications: d.qualifications,
        bio: d.bio,
        services: d.services,
        consultation_fee_rwf: d.consultationFeeRwf,
        availability: d.availability,
        phone: d.phone,
        email: d.email,
        photo_url: d.photoUrl,
        status: d.status,
        featured: d.featured,
        is_demo_entry: d.isDemoEntry,
        created_at: d.createdAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_appointments',
      data.appointments.map((a) => ({
        id: a.id,
        reference_number: a.referenceNumber,
        doctor_id: a.doctorId,
        doctor_name: a.doctorName,
        service_name: a.serviceName,
        preferred_date: a.preferredDate,
        preferred_time: a.preferredTime,
        patient_name: a.patientName,
        phone: a.phone,
        email: a.email,
        concern: a.concern,
        status: a.status,
        admin_notes: a.adminNotes,
        created_at: a.createdAt,
        updated_at: a.updatedAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_wholesale_partners',
      data.wholesalePartners.map((w) => ({
        id: w.id,
        business_name: w.businessName,
        business_type: w.businessType,
        contact_person: w.contactPerson,
        phone: w.phone,
        email: w.email,
        province: w.province,
        district: w.district,
        business_location: w.businessLocation,
        requested_products: w.requestedProducts,
        min_order_quantity: w.minOrderQuantity,
        custom_discount_percent: w.customDiscountPercent,
        status: w.status,
        notes: w.notes,
        created_at: w.createdAt,
        updated_at: w.updatedAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_videos',
      data.videos.map((v) => ({
        id: v.id,
        title: v.title,
        description: v.description,
        category: v.category,
        source_type: v.sourceType,
        video_url: v.videoUrl,
        thumbnail_url: v.thumbnailUrl,
        target_site: v.targetSite ?? 'company',
        featured: v.featured,
        status: v.status,
        published_at: v.publishedAt,
        created_at: v.createdAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_news',
      data.news.map((n) => ({
        id: n.id,
        title: n.title,
        summary: n.summary,
        content: n.content,
        category: n.category,
        image_url: n.imageUrl,
        target_site: n.targetSite ?? 'company',
        status: n.status,
        published_at: n.publishedAt,
        created_at: n.createdAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_promotions',
      data.promotions.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        discount_text: p.discountText,
        start_date: p.startDate,
        end_date: p.endDate,
        related_product_id: p.relatedProductId ?? null,
        related_service: p.relatedService ?? '',
        announced_by: p.announcedBy ?? '',
        image_url: p.imageUrl,
        target_site: p.targetSite ?? 'company',
        status: p.status,
        created_at: p.createdAt,
        updated_at: p.updatedAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_training_programs',
      data.trainingPrograms.map((tp) => ({
        id: tp.id,
        key: tp.key,
        title: tp.title,
        short_summary: tp.shortSummary,
        description: tp.description,
        benefits: tp.benefits,
        training_process: tp.trainingProcess,
        requirements: tp.requirements,
        announcement: tp.announcement,
        duration_text: tp.durationText,
        images: tp.images,
        status: tp.status,
        updated_at: tp.updatedAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_training_schedules',
      data.trainingSchedules.map((ts) => ({
        id: ts.id,
        program_key: ts.programKey,
        title: ts.title,
        start_date: ts.startDate,
        end_date: ts.endDate,
        location: ts.location,
        trainer_name: ts.trainerName,
        announcement: ts.announcement,
        capacity: ts.capacity,
        status: ts.status,
        created_at: ts.createdAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_training_registrations',
      data.trainingRegistrations.map((r) => ({
        id: r.id,
        registration_code: r.registrationCode,
        full_name: r.fullName,
        phone: r.phone,
        email: r.email,
        district: r.district,
        sector: r.sector,
        national_id: r.nationalId,
        fee_rwf: r.feeRwf,
        payment_method: r.paymentMethod,
        payment_status: r.paymentStatus,
        payment_reference: r.paymentReference,
        soap_completed: r.soapCompleted,
        mushroom_completed: r.mushroomCompleted,
        juice_completed: r.juiceCompleted,
        soap_completed_at: r.soapCompletedAt,
        mushroom_completed_at: r.mushroomCompletedAt,
        juice_completed_at: r.juiceCompletedAt,
        certificate_id: r.certificateId,
        certificate_number: r.certificateNumber,
        trainer_notes: r.trainerNotes,
        status: r.status,
        created_at: r.createdAt,
        updated_at: r.updatedAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_certificates',
      data.certificates.map((c) => ({
        id: c.id,
        certificate_number: c.certificateNumber,
        registration_id: c.registrationId,
        participant_name: c.participantName,
        phone: c.phone,
        email: c.email,
        district: c.district,
        completed_programs: c.completedPrograms,
        issued_at: c.issuedAt,
        issued_by: c.issuedBy,
        status: c.status,
        revoked_reason: c.revokedReason,
      }))
    ),
    syncTableById(
      client,
      'ishangi_group_media_programs',
      data.groupMediaPrograms.map((gm) => ({
        id: gm.id,
        kind: gm.kind,
        title: gm.title,
        description: gm.description,
        host_name: gm.hostName,
        schedule_day_time: gm.scheduleDayTime,
        stream_or_video_url: gm.streamOrVideoUrl,
        thumbnail_url: gm.thumbnailUrl,
        is_live: gm.isLive,
        status: gm.status,
        published_at: gm.publishedAt,
        created_at: gm.createdAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_group_activities',
      data.groupActivities.map((ga) => ({
        id: ga.id,
        section: ga.section,
        title: ga.title,
        description: ga.description,
        event_date: ga.eventDate,
        location: ga.location,
        status_label: ga.statusLabel,
        image_url: ga.imageUrl,
        video_url: ga.videoUrl,
        match_teams: ga.matchTeams ?? '',
        match_score: ga.matchScore ?? '',
        participants_info: ga.participantsInfo ?? '',
        winner_info: ga.winnerInfo ?? '',
        cast_info: ga.castInfo ?? '',
        beneficiaries_info: ga.beneficiariesInfo ?? '',
        impact_summary: ga.impactSummary ?? { en: '', rw: '', fr: '' },
        published_status: ga.publishedStatus,
        created_at: ga.createdAt,
      }))
    ),
    syncTableById(
      client,
      'ishangi_gallery_items',
      data.galleryItems.map((g) => ({
        id: g.id,
        title: g.title,
        caption: g.caption,
        category: g.category,
        media_type: g.mediaType,
        media_url: g.mediaUrl,
        thumbnail_url: g.thumbnailUrl,
        event_date: g.eventDate,
        status: g.status,
        created_at: g.createdAt,
      }))
    ),
  ];
  await Promise.allSettled(optionalSyncs);

  await syncTableById(
    client,
    'ishangi_inquiries',
    data.inquiries.map((inq) => ({
      id: inq.id,
      full_name: inq.fullName,
      phone: inq.phone,
      email: inq.email,
      subject: inq.subject ?? '',
      category: inq.category,
      preferred_response: inq.preferredResponse,
      product_id: inq.productId,
      message: inq.message,
      status: inq.status,
      admin_reply: inq.adminReply,
      created_at: inq.createdAt,
      updated_at: inq.updatedAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_testimonials',
    data.testimonials.map((t) => ({
      id: t.id,
      customer_name: t.customerName,
      title: t.title,
      content: t.content,
      type: t.type,
      video_url: t.videoUrl,
      image_url: t.imageUrl,
      location: t.location,
      date: t.date,
      status: t.status,
      consent_verified: t.consentVerified,
      is_demo_entry: t.isDemoEntry,
      created_at: t.createdAt,
    }))
  );

  await client.from('ishangi_site_content').upsert(
    {
      id: 'global',
      content: data.siteContent,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  await syncTableById(
    client,
    'ishangi_admin_users',
    data.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone ?? '',
      role: u.role,
      branch_id: u.branchId,
      active: u.active,
      password_hash: u.passwordHash,
      password_salt: u.passwordSalt,
      created_at: u.createdAt,
      last_login_at: u.lastLoginAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_audit_logs',
    data.auditLogs.slice(0, 200).map((l) => ({
      id: l.id,
      actor_id: l.actorId,
      actor_name: l.actorName,
      actor_role: l.actorRole,
      action: l.action,
      entity_type: l.entityType,
      entity_id: l.entityId,
      details: l.details,
      created_at: l.createdAt,
    }))
  );

  await syncTableById(
    client,
    'ishangi_newsletter',
    data.newsletter.map((n) => ({
      id: n.id,
      email: n.email,
      language: n.language,
      created_at: n.createdAt,
    }))
  );

  return true;
}
