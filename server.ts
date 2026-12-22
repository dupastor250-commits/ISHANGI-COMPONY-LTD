import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  COMPANY_SCOPED_ROLES,
  FULL_ADMIN_ROLES,
  GROUP_SCOPED_ROLES,
  getAdminOrgScope,
  hashPassword,
  isCompanyScopedRole,
  isGroupScopedRole,
  requireAuth,
  requireRole,
  sanitizeAdminUser,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import {
  createAndSendOtpChallenge,
  isOtpEmailConfigured,
  resendOtpChallenge,
  verifyOtpChallenge,
} from './src/server/emailOtp.ts';
import { calculateOrderPricing } from './src/server/pricing.ts';
import { isSupabaseConfigured, lookupSupabaseAdminRole, signInWithSupabasePassword } from './src/server/supabase.ts';
import {
  BUNDLED_UPLOADS_DIR,
  BUNDLED_VIDEO_UPLOADS_DIR,
  getStorageStatus,
  readStore,
  syncToSupabaseNow,
  updateStore,
  UPLOADS_DIR,
  VIDEO_UPLOADS_DIR,
} from './src/server/store.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  getPreferredCanonicalOrigin,
  injectSeoIntoHtml,
  isLocalHost,
  resolveCanonicalBaseUrl,
  resolveRouteSeo,
} from './src/server/seo.ts';
import type {
  AdminRole,
  Appointment,
  AppointmentStatus,
  AuditLog,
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
  OrderStatus,
  OrderType,
  PaymentMethod,
  Product,
  Promotion,
  StoreData,
  TargetSite,
  Testimonial,
  TrainingProgram,
  TrainingRegistration,
  TrainingSchedule,
  TrainingTrackKey,
  VideoItem,
  WholesalePartner,
} from './src/types.ts';

const ADMIN_PANEL_ROLES: AdminRole[] = [
  'Super Administrator',
  'Administrator',
  'Company Admin',
  'Group Admin',
  'Staff',
  'Doctor',
  'Pharmacist',
  'Trainer',
  'Media Manager',
  'Branch Manager',
  'Sales Staff',
  'Inventory Manager',
];

const PORT = Number(process.env.PORT || 3000);

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(keyPrefix: string, windowMs: number, maxRequests: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

function cleanString(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function parseTargetSite(value: unknown, fallback: TargetSite = 'company'): TargetSite {
  if (value === 'company' || value === 'group' || value === 'both') return value;
  return fallback;
}

function matchesSiteTarget(targetSite: TargetSite | undefined, site: string, defaultSite: TargetSite = 'company'): boolean {
  if (!site || site === 'all') return true;
  const effective = targetSite ?? defaultSite;
  if (effective === 'both') return true;
  return effective === site;
}

function isValidSafeUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isAllowedImageInput(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/uploads/videos/')) return false;
  return (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/pdf-products/') ||
    trimmed.startsWith('/assets/aistudio/')
  );
}

function appendAudit(
  draft: StoreData,
  actor: { userId: string; name: string; role: AdminRole },
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  explicitOrg?: 'COMPANY' | 'GROUP'
) {
  const organization: 'COMPANY' | 'GROUP' =
    explicitOrg ?? (isGroupScopedRole(actor.role) ? 'GROUP' : 'COMPANY');
  const entry: AuditLog = {
    id: `aud-${crypto.randomUUID()}`,
    actorId: actor.userId,
    actorName: actor.name,
    actorRole: actor.role,
    organization,
    action,
    entityType,
    entityId,
    details: details.slice(0, 500),
    createdAt: new Date().toISOString(),
  };
  draft.auditLogs.unshift(entry);
  if (draft.auditLogs.length > 500) {
    draft.auditLogs = draft.auditLogs.slice(0, 500);
  }
}

function getLogOrg(log: AuditLog): 'COMPANY' | 'GROUP' {
  if (log.organization === 'GROUP' || log.organization === 'COMPANY') return log.organization;
  return isGroupScopedRole(log.actorRole) ? 'GROUP' : 'COMPANY';
}

function computeProductTotalStock(store: StoreData, productId: string): number {
  return store.inventory
    .filter((inv) => inv.productId === productId)
    .reduce((sum, inv) => sum + inv.quantity, 0);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function resolveSafeUploadFile(
  filename: string,
  primaryDir: string,
  fallbackDir: string
): Promise<string | null> {
  const dirs = primaryDir === fallbackDir ? [primaryDir] : [primaryDir, fallbackDir];
  for (const dir of dirs) {
    const resolved = path.resolve(dir, filename);
    if (!resolved.startsWith(dir + path.sep)) {
      return null;
    }
    try {
      await fs.access(resolved);
      return resolved;
    } catch {
      // try next directory
    }
  }
  return null;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers + HTTPS / preferred canonical domain redirect when SITE_URL/APP_URL is configured
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');

    // Enforce HTTPS & canonical host only on GET/HEAD document requests when an explicit non-local canonical URL is set
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/uploads/')
    ) {
      const preferred = getPreferredCanonicalOrigin();
      const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
        .split(',')[0]
        .trim();
      const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
        .split(',')[0]
        .trim()
        .toLowerCase();

      if (preferred && rawHost && !isLocalHost(rawHost)) {
        const hostMatches = rawHost.toLowerCase() === preferred.host.toLowerCase();
        const protoMatches = rawProto === preferred.protocol.replace(':', '');
        if (!hostMatches || !protoMatches) {
          return res.redirect(301, `${preferred.origin}${req.originalUrl}`);
        }
      }
    }
    next();
  });

  app.use(express.json({ limit: '32mb' }));

  // Serve uploaded images safely
  app.get('/uploads/:filename', async (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!rawName || rawName.includes('..')) {
      return res.status(400).send('Invalid filename');
    }
    const resolved = await resolveSafeUploadFile(rawName, UPLOADS_DIR, BUNDLED_UPLOADS_DIR);
    if (!resolved) {
      return res.status(404).send('Not found');
    }
    res.sendFile(resolved);
  });

  // Serve uploaded videos safely
  app.get('/uploads/videos/:filename', async (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!rawName || rawName.includes('..')) {
      return res.status(400).send('Invalid filename');
    }
    const resolved = await resolveSafeUploadFile(rawName, VIDEO_UPLOADS_DIR, BUNDLED_VIDEO_UPLOADS_DIR);
    if (!resolved) {
      return res.status(404).send('Not found');
    }
    res.sendFile(resolved);
  });

  // SEO: Dynamic robots.txt and sitemap.xml (auto-updates whenever products or news are published)
  app.get('/robots.txt', async (req, res) => {
    const store = await readStore().catch(() => undefined);
    const baseUrl = resolveCanonicalBaseUrl(req, store);
    res
      .setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400')
      .type('text/plain; charset=utf-8')
      .send(buildRobotsTxt(baseUrl));
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const store = await readStore();
      const baseUrl = resolveCanonicalBaseUrl(req, store);
      res
        .setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
        .type('application/xml; charset=utf-8')
        .send(buildSitemapXml(baseUrl, store));
    } catch (err) {
      console.error('Sitemap generation error:', err);
      res.status(500).type('text/plain').send('Failed to generate sitemap.');
    }
  });

  // =========================================================================
  // PUBLIC API ENDPOINTS
  // =========================================================================

  app.get('/api/bootstrap', async (req, res) => {
    try {
      const store = await readStore();
      const siteParam = cleanString(req.query.site, 20).toLowerCase();
      const siteFilter = siteParam === 'company' || siteParam === 'group' ? siteParam : 'all';

      const stockByProduct: Record<string, number> = {};
      for (const product of store.products) {
        stockByProduct[product.id] = computeProductTotalStock(store, product.id);
      }

      const publishedProducts = store.products
        .filter((p) => p.status === 'published')
        .map((p) => ({
          ...p,
          totalStock: stockByProduct[p.id] ?? 0,
        }));

      const activeBranches = store.branches.filter((b) => b.status === 'active');
      const publishedTestimonials = store.testimonials.filter((t) => t.status === 'published');
      const activeRules = store.discountRules.filter((r) => r.active);
      const activeDoctors = store.doctors.filter((d) => d.status === 'active');
      const publishedVideos = store.videos.filter(
        (v) => v.status === 'published' && matchesSiteTarget(v.targetSite, siteFilter, 'company')
      );
      const publishedNews = store.news.filter(
        (n) => n.status === 'published' && matchesSiteTarget(n.targetSite, siteFilter, 'company')
      );
      const activePromotions = store.promotions.filter(
        (p) =>
          (p.status === 'active' || p.status === 'upcoming') &&
          matchesSiteTarget(p.targetSite, siteFilter, 'company')
      );
      const activeTrainingPrograms = store.trainingPrograms.filter((tp) => tp.status === 'active');
      const activeTrainingSchedules = store.trainingSchedules.filter(
        (ts) => ts.status !== 'cancelled'
      );
      const publishedGroupMedia = store.groupMediaPrograms.filter(
        (gm) => gm.status === 'published'
      );
      const publishedGroupActivities = store.groupActivities.filter(
        (ga) => ga.publishedStatus === 'published'
      );
      const publishedGalleryItems = store.galleryItems.filter((g) => g.status === 'published');

      res.json({
        site: siteFilter,
        categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
        products: publishedProducts,
        discountRules: activeRules,
        branches: activeBranches,
        inventory: store.inventory,
        doctors: activeDoctors,
        videos: publishedVideos,
        news: publishedNews,
        testimonials: publishedTestimonials,
        promotions: activePromotions,
        trainingPrograms: activeTrainingPrograms,
        trainingSchedules: activeTrainingSchedules,
        groupMediaPrograms: publishedGroupMedia,
        groupActivities: publishedGroupActivities,
        galleryItems: publishedGalleryItems,
        siteContent: store.siteContent,
      });
    } catch (err) {
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'Failed to load storefront data.' });
    }
  });

  app.post('/api/pricing/calculate', async (req, res) => {
    try {
      const store = await readStore();
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      const customerType = (cleanString(req.body?.customerType, 32) || 'retail') as CustomerType;
      const language = (cleanString(req.body?.language, 8) || 'en') as Language;

      const result = calculateOrderPricing(
        { items, customerType, language },
        store.products.filter((p) => p.status === 'published'),
        store.discountRules
      );
      res.json(result);
    } catch (err) {
      console.error('Pricing calc error:', err);
      res.status(400).json({ error: 'Unable to calculate order pricing.' });
    }
  });

  app.post('/api/orders/upload-prescription', rateLimit('rx-upload', 60_000, 12), async (req, res) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return res.status(400).json({ error: 'Only PNG, JPEG, and WebP prescription images are supported.' });
      }
      const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
      const buffer = Buffer.from(match[3], 'base64');
      if (buffer.byteLength > 4 * 1024 * 1024) {
        return res.status(400).json({ error: 'Prescription image must be 4 MB or smaller.' });
      }
      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      const filename = `rx-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const target = path.resolve(UPLOADS_DIR, filename);
      if (!target.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(403).json({ error: 'Invalid upload path.' });
      }
      await fs.writeFile(target, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (err) {
      console.error('Prescription upload error:', err);
      res.status(500).json({ error: 'Prescription upload failed.' });
    }
  });

  app.post('/api/orders', rateLimit('orders', 60_000, 12), async (req, res) => {
    try {
      const body = req.body ?? {};
      // Honeypot spam field
      if (body.website_hp) {
        return res.status(400).json({ error: 'Invalid submission.' });
      }

      const customerName = cleanString(body.customerName, 120);
      const phone = cleanString(body.phone, 40);
      const email = cleanString(body.email, 120);
      const district = cleanString(body.district, 80);
      const sector = cleanString(body.sector, 80);
      const deliveryLocation = cleanString(body.deliveryLocation, 240);
      const customerType = (cleanString(body.customerType, 32) || 'retail') as CustomerType;
      const orderType = (cleanString(body.orderType, 32) || 'retail') as OrderType;
      const preferredContact = (cleanString(body.preferredContact, 20) || 'whatsapp') as
        | 'phone'
        | 'whatsapp'
        | 'email';
      const notes = cleanString(body.notes, 800);
      const language = (cleanString(body.language, 8) || 'en') as Language;
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (!customerName || !phone || !district || !deliveryLocation) {
        return res.status(400).json({
          error: 'Full name, phone number, district, and delivery location are required.',
        });
      }
      if (rawItems.length === 0 && orderType !== 'consultation_request' && orderType !== 'distributor_inquiry') {
        return res.status(400).json({ error: 'Please add at least one product to your order.' });
      }

      const createdOrder = await updateStore((draft) => {
        const published = draft.products.filter((p) => p.status === 'published' && p.available);
        const pricing = calculateOrderPricing(
          { items: rawItems, customerType, language },
          published,
          draft.discountRules
        );

        if (
          pricing.items.length === 0 &&
          orderType !== 'consultation_request' &&
          orderType !== 'distributor_inquiry'
        ) {
          throw new Error('NO_VALID_ITEMS');
        }

        const containsRxMedicine = pricing.items.some((item) => {
          const matchedProd = published.find((p) => p.id === item.productId);
          return Boolean(matchedProd?.requiresPrescription);
        });

        const rawRx = body.prescriptionInfo ?? {};
        const prescriberName = cleanString(rawRx.prescriberName, 140);
        const clinicName = cleanString(rawRx.clinicName, 160);
        const referenceCode = cleanString(rawRx.referenceCode, 80);
        const rawSlipUrl = cleanString(rawRx.slipImageUrl, 300);
        const slipImageUrl = rawSlipUrl && rawSlipUrl.startsWith('/uploads/') && isValidSafeUrl(rawSlipUrl) ? rawSlipUrl : '';

        if (containsRxMedicine && (!prescriberName || (!referenceCode && !slipImageUrl))) {
          throw new Error('PRESCRIPTION_REQUIRED');
        }

        const requestedBranchId = cleanString(body.branchId, 80);
        const defaultBranch =
          draft.branches.find((b) => b.id === requestedBranchId && b.status === 'active') ??
          draft.branches.find((b) => b.isHeadquarters) ??
          draft.branches[0];

        if (!defaultBranch) {
          throw new Error('NO_BRANCH');
        }

        const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const randomCode = crypto.randomBytes(2).toString('hex').toUpperCase();
        const referenceNumber = `ISH-${dateStamp}-${randomCode}`;
        const now = new Date().toISOString();

        // Deduct stock from chosen branch (never below 0; if partial stock, deduct available & note)
        for (const item of pricing.items) {
          const inv = draft.inventory.find(
            (i) => i.branchId === defaultBranch.id && i.productId === item.productId
          );
          if (inv && inv.quantity > 0) {
            const deduct = Math.min(inv.quantity, item.quantity);
            const prev = inv.quantity;
            inv.quantity = prev - deduct;
            inv.updatedAt = now;
            draft.stockMovements.unshift({
              id: `mov-${crypto.randomUUID()}`,
              branchId: defaultBranch.id,
              productId: item.productId,
              type: 'order_reserved',
              quantityDelta: -deduct,
              previousQty: prev,
              newQty: inv.quantity,
              note: `Reserved for order ${referenceNumber}`,
              targetBranchId: null,
              actorName: customerName,
              createdAt: now,
            });
          }
        }

        const fulfillmentMethod = body.fulfillmentMethod === 'pickup' ? 'pickup' : 'delivery';
        const validPaymentMethods: PaymentMethod[] = [
          'mtn_momo',
          'airtel_money',
          'cash_on_delivery',
          'bank_transfer',
        ];
        const paymentMethod: PaymentMethod = validPaymentMethods.includes(body.paymentMethod)
          ? body.paymentMethod
          : 'mtn_momo';

        const newOrder = {
          id: `ord-${crypto.randomUUID()}`,
          referenceNumber,
          customerName,
          phone,
          email,
          district,
          sector,
          deliveryLocation,
          fulfillmentMethod: fulfillmentMethod as 'delivery' | 'pickup',
          paymentMethod,
          customerType,
          orderType,
          preferredContact,
          branchId: defaultBranch.id,
          items: pricing.items,
          subtotalRwf: pricing.subtotalRwf,
          totalDiscountRwf: pricing.totalDiscountRwf,
          totalAmountRwf: pricing.totalAmountRwf,
          status: 'Pending' as OrderStatus,
          paymentStatus: 'pending' as const,
          ...(containsRxMedicine ? { prescriptionVerified: false } : {}),
          ...(containsRxMedicine || prescriberName || referenceCode || slipImageUrl
            ? {
                prescriptionInfo: {
                  prescriberName,
                  clinicName,
                  referenceCode,
                  ...(slipImageUrl ? { slipImageUrl } : {}),
                },
              }
            : {}),
          notes,
          adminNotes: '',
          createdAt: now,
          updatedAt: now,
        };

        draft.orders.unshift(newOrder);
        return newOrder;
      });

      res.status(201).json({ order: createdOrder });
    } catch (err: any) {
      if (err?.message === 'NO_VALID_ITEMS') {
        return res.status(400).json({ error: 'Selected products are unavailable.' });
      }
      if (err?.message === 'PRESCRIPTION_REQUIRED') {
        return res.status(400).json({
          error: 'Prescription verification is required for prescription-only medicines.',
        });
      }
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'Unable to submit order right now.' });
    }
  });

  app.get('/api/orders/track/:reference', rateLimit('track', 60_000, 30), async (req, res) => {
    const ref = cleanString(req.params.reference, 40).toUpperCase();
    if (!ref) return res.status(400).json({ error: 'Order reference number is required.' });

    const store = await readStore();
    const order = store.orders.find((o) => o.referenceNumber.toUpperCase() === ref);
    if (!order) {
      return res.status(404).json({ error: 'No order found with that reference number.' });
    }
    const branch = store.branches.find((b) => b.id === order.branchId);
    res.json({
      referenceNumber: order.referenceNumber,
      status: order.status,
      orderType: order.orderType,
      customerType: order.customerType,
      district: order.district,
      branchName: branch?.name || 'Ruhango Head Office',
      items: order.items,
      subtotalRwf: order.subtotalRwf,
      totalDiscountRwf: order.totalDiscountRwf,
      totalAmountRwf: order.totalAmountRwf,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    });
  });

  app.post('/api/inquiries', rateLimit('inquiries', 60_000, 10), async (req, res) => {
    try {
      const body = req.body ?? {};
      if (body.website_hp) {
        return res.status(400).json({ error: 'Invalid submission.' });
      }
      const fullName = cleanString(body.fullName, 120);
      const phone = cleanString(body.phone, 40);
      const email = cleanString(body.email, 120);
      const subject = cleanString(body.subject, 160);
      const category = (cleanString(body.category, 32) || 'general') as Inquiry['category'];
      const preferredResponse = (cleanString(body.preferredResponse, 20) || 'whatsapp') as
        | 'phone'
        | 'whatsapp'
        | 'email';
      const productId = body.productId ? cleanString(body.productId, 80) : null;
      const message = cleanString(body.message, 2000);

      if (!fullName || !phone || !message) {
        return res.status(400).json({
          error: 'Full name, phone number, and message are required.',
        });
      }

      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const inquiry: Inquiry = {
          id: `inq-${crypto.randomUUID()}`,
          fullName,
          phone,
          email,
          subject,
          category,
          preferredResponse,
          productId,
          message,
          status: 'new',
          adminReply: '',
          createdAt: now,
          updatedAt: now,
        };
        draft.inquiries.unshift(inquiry);
        return inquiry;
      });

      res.status(201).json({ inquiry: created });
    } catch (err) {
      console.error('Inquiry error:', err);
      res.status(500).json({ error: 'Unable to submit inquiry.' });
    }
  });

  // Public Doctor Appointments
  app.post('/api/appointments', rateLimit('appointments', 60_000, 12), async (req, res) => {
    try {
      const b = req.body ?? {};
      if (b.website_hp) return res.status(400).json({ error: 'Invalid submission.' });
      const doctorId = cleanString(b.doctorId, 80);
      const serviceName = cleanString(b.serviceName, 140) || 'Medical Consultation';
      const preferredDate = cleanString(b.preferredDate, 30);
      const preferredTime = cleanString(b.preferredTime, 30);
      const patientName = cleanString(b.patientName, 120);
      const phone = cleanString(b.phone, 40);
      const email = cleanString(b.email, 140);
      const concern = cleanString(b.concern, 1500);

      if (!doctorId || !preferredDate || !preferredTime || !patientName || !phone) {
        return res.status(400).json({
          error: 'Doctor, date, time, full name, and phone number are required.',
        });
      }

      const created = await updateStore((draft) => {
        const doc = draft.doctors.find((d) => d.id === doctorId && d.status === 'active');
        if (!doc) throw new Error('DOCTOR_NOT_FOUND');
        const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const code = crypto.randomBytes(2).toString('hex').toUpperCase();
        const now = new Date().toISOString();
        const apt: Appointment = {
          id: `apt-${crypto.randomUUID()}`,
          referenceNumber: `APT-${dateStamp}-${code}`,
          doctorId: doc.id,
          doctorName: doc.fullName,
          serviceName,
          preferredDate,
          preferredTime,
          patientName,
          phone,
          email,
          concern,
          status: 'Pending',
          adminNotes: '',
          createdAt: now,
          updatedAt: now,
        };
        draft.appointments.unshift(apt);
        return apt;
      });
      res.status(201).json({ appointment: created });
    } catch (err: any) {
      if (err?.message === 'DOCTOR_NOT_FOUND') {
        return res.status(404).json({ error: 'Selected doctor is unavailable.' });
      }
      console.error('Appointment error:', err);
      res.status(500).json({ error: 'Unable to submit appointment request.' });
    }
  });

  app.get('/api/appointments/track/:reference', rateLimit('track', 60_000, 30), async (req, res) => {
    const ref = cleanString(req.params.reference, 40).toUpperCase();
    const store = await readStore();
    const apt = store.appointments.find((a) => a.referenceNumber.toUpperCase() === ref);
    if (!apt) return res.status(404).json({ error: 'Appointment reference not found.' });
    res.json({
      referenceNumber: apt.referenceNumber,
      doctorName: apt.doctorName,
      serviceName: apt.serviceName,
      preferredDate: apt.preferredDate,
      preferredTime: apt.preferredTime,
      status: apt.status,
      updatedAt: apt.updatedAt,
    });
  });

  // Public Wholesale Partner Registration & Quotation Request
  app.post('/api/wholesale/register', rateLimit('wholesale', 60_000, 10), async (req, res) => {
    try {
      const b = req.body ?? {};
      if (b.website_hp) return res.status(400).json({ error: 'Invalid submission.' });
      const businessName = cleanString(b.businessName, 160);
      const businessType = (cleanString(b.businessType, 40) || 'pharmacy') as WholesalePartner['businessType'];
      const contactPerson = cleanString(b.contactPerson, 120);
      const phone = cleanString(b.phone, 40);
      const email = cleanString(b.email, 140);
      const province = cleanString(b.province, 80);
      const district = cleanString(b.district, 80);
      const businessLocation = cleanString(b.businessLocation, 240);
      const notes = cleanString(b.notes, 1500);
      const rawProducts = Array.isArray(b.requestedProducts) ? b.requestedProducts : [];

      if (!businessName || !contactPerson || !phone || !district) {
        return res.status(400).json({
          error: 'Business name, contact person, phone, and district are required.',
        });
      }

      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const partner: WholesalePartner = {
          id: `ws-${crypto.randomUUID()}`,
          businessName,
          businessType,
          contactPerson,
          phone,
          email,
          province,
          district,
          businessLocation,
          requestedProducts: rawProducts
            .map((rp: any) => {
              const p = draft.products.find((item) => item.id === rp?.productId);
              return p
                ? {
                    productId: p.id,
                    productName: p.name.rw || p.name.en,
                    quantity: Math.max(1, Number(rp?.quantity) || 1),
                  }
                : null;
            })
            .filter(Boolean) as WholesalePartner['requestedProducts'],
          minOrderQuantity: 10,
          customDiscountPercent: 0,
          status: 'pending',
          notes,
          createdAt: now,
          updatedAt: now,
        };
        draft.wholesalePartners.unshift(partner);
        return partner;
      });
      res.status(201).json({ partner: created });
    } catch (err) {
      console.error('Wholesale registration error:', err);
      res.status(500).json({ error: 'Unable to submit wholesale registration.' });
    }
  });

  app.post('/api/newsletter', rateLimit('newsletter', 60_000, 10), async (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const language = (cleanString(req.body?.language, 8) || 'en') as Language;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    await updateStore((draft) => {
      const exists = draft.newsletter.some((n) => n.email === email);
      if (!exists) {
        draft.newsletter.unshift({
          id: `news-${crypto.randomUUID()}`,
          email,
          language,
          createdAt: new Date().toISOString(),
        });
      }
    });
    res.status(201).json({ subscribed: true });
  });

  // Public Training Registration, Participant Lookup & Certificate Verification
  app.post('/api/training/register', rateLimit('training-reg', 60_000, 12), async (req, res) => {
    try {
      const b = req.body ?? {};
      if (b.website_hp) return res.status(400).json({ error: 'Invalid submission.' });
      const fullName = cleanString(b.fullName, 140);
      const phone = cleanString(b.phone, 40);
      const email = cleanString(b.email, 140);
      const district = cleanString(b.district, 80);
      const sector = cleanString(b.sector, 80);
      const nationalId = cleanString(b.nationalId, 40);
      const paymentReference = cleanString(b.paymentReference, 80);
      const validPay: TrainingRegistration['paymentMethod'][] = [
        'mtn_momo',
        'airtel_money',
        'cash',
        'bank_transfer',
      ];
      const paymentMethod: TrainingRegistration['paymentMethod'] = validPay.includes(b.paymentMethod)
        ? b.paymentMethod
        : 'mtn_momo';

      if (!fullName || !phone || !district) {
        return res.status(400).json({
          error: 'Full name, phone number, and district are required to register for training.',
        });
      }

      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const year = now.slice(0, 4);
        const code = crypto.randomBytes(2).toString('hex').toUpperCase();
        const feeRwf = draft.siteContent.trainingRegistrationFeeRwf || 30000;
        const reg: TrainingRegistration = {
          id: `treg-${crypto.randomUUID()}`,
          registrationCode: `TRN-${year}-${code}`,
          fullName,
          phone,
          email,
          district,
          sector,
          nationalId,
          feeRwf,
          paymentMethod,
          paymentStatus: 'pending',
          paymentReference,
          soapCompleted: false,
          mushroomCompleted: false,
          juiceCompleted: false,
          soapCompletedAt: null,
          mushroomCompletedAt: null,
          juiceCompletedAt: null,
          certificateId: null,
          certificateNumber: null,
          trainerNotes: '',
          status: 'registered',
          createdAt: now,
          updatedAt: now,
        };
        draft.trainingRegistrations.unshift(reg);
        return reg;
      });

      res.status(201).json({ registration: created });
    } catch (err) {
      console.error('Training registration error:', err);
      res.status(500).json({ error: 'Unable to submit training registration.' });
    }
  });

  app.get('/api/training/lookup/:query', rateLimit('training-lookup', 60_000, 30), async (req, res) => {
    const rawQ = cleanString(req.params.query, 60);
    if (!rawQ) return res.status(400).json({ error: 'Registration code or phone number is required.' });

    const qUpper = rawQ.toUpperCase();
    const qDigits = rawQ.replace(/[^\d]/g, '');
    const store = await readStore();

    const matched = store.trainingRegistrations.find((r) => {
      if (r.registrationCode.toUpperCase() === qUpper) return true;
      const phoneDigits = r.phone.replace(/[^\d]/g, '');
      return qDigits.length >= 8 && phoneDigits.endsWith(qDigits.slice(-9));
    });

    if (!matched) {
      return res.status(404).json({ error: 'No training registration found matching that code or phone.' });
    }

    const certificate = matched.certificateId
      ? store.certificates.find((c) => c.id === matched.certificateId) ?? null
      : null;

    res.json({
      registration: {
        id: matched.id,
        registrationCode: matched.registrationCode,
        fullName: matched.fullName,
        district: matched.district,
        sector: matched.sector,
        feeRwf: matched.feeRwf,
        paymentMethod: matched.paymentMethod,
        paymentStatus: matched.paymentStatus,
        soapCompleted: matched.soapCompleted,
        mushroomCompleted: matched.mushroomCompleted,
        juiceCompleted: matched.juiceCompleted,
        soapCompletedAt: matched.soapCompletedAt,
        mushroomCompletedAt: matched.mushroomCompletedAt,
        juiceCompletedAt: matched.juiceCompletedAt,
        certificateId: matched.certificateId,
        certificateNumber: matched.certificateNumber,
        trainerNotes: matched.trainerNotes,
        status: matched.status,
        createdAt: matched.createdAt,
        updatedAt: matched.updatedAt,
      },
      certificate,
      schedules: store.trainingSchedules.filter((s) => s.status !== 'cancelled'),
    });
  });

  app.get('/api/certificates/verify/:certNumber', rateLimit('cert-verify', 60_000, 40), async (req, res) => {
    const certNumber = cleanString(req.params.certNumber, 60).toUpperCase();
    if (!certNumber) {
      return res.status(400).json({ error: 'Certificate number is required.' });
    }
    const store = await readStore();
    const cert = store.certificates.find((c) => c.certificateNumber.toUpperCase() === certNumber);
    if (!cert) {
      return res.status(404).json({ error: 'No certificate found with that verification number.' });
    }
    res.json({
      certificate: {
        id: cert.id,
        certificateNumber: cert.certificateNumber,
        participantName: cert.participantName,
        district: cert.district,
        completedPrograms: cert.completedPrograms,
        issuedAt: cert.issuedAt,
        issuedBy: cert.issuedBy,
        status: cert.status,
        revokedReason: cert.revokedReason,
      },
    });
  });

  // =========================================================================
  // AUTHENTICATION ENDPOINTS (First-Run Claim + Scrypt)
  // =========================================================================

  app.get('/api/auth/status', async (_req, res) => {
    const store = await readStore();
    const hasStaffAdmin = store.users.some(
      (u) => u.role !== 'Customer' && u.role !== 'Wholesale Customer'
    );
    res.json({
      needsSetup: !hasStaffAdmin,
      supabaseAuthConfigured: isSupabaseConfigured(),
    });
  });

  app.post('/api/auth/claim-admin', rateLimit('auth', 60_000, 10), async (req, res) => {
    try {
      const name = cleanString(req.body?.name, 100) || 'Dr. Tugirimana Victor';
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Valid administrator email is required.' });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      }

      const result = await updateStore((draft) => {
        const hasStaffAdmin = draft.users.some(
          (u) => u.role !== 'Customer' && u.role !== 'Wholesale Customer'
        );
        if (hasStaffAdmin) {
          throw new Error('ALREADY_CLAIMED');
        }
        const { hash, salt } = hashPassword(password);
        const now = new Date().toISOString();
        const user = {
          id: `usr-${crypto.randomUUID()}`,
          name,
          email,
          role: 'Super Administrator' as AdminRole,
          branchId: null,
          active: true,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: now,
          lastLoginAt: now,
        };
        draft.users.push(user);
        appendAudit(
          draft,
          { userId: user.id, name: user.name, role: user.role },
          'CLAIM_SUPER_ADMIN',
          'user',
          user.id,
          `Initial Super Administrator claimed for ${email}`
        );
        return user;
      });

      const token = signSessionToken({
        userId: result.id,
        email: result.email,
        name: result.name,
        role: result.role,
        branchId: result.branchId,
      });
      res.status(201).json({ token, user: sanitizeAdminUser(result) });
    } catch (err: any) {
      if (err?.message === 'ALREADY_CLAIMED') {
        return res.status(409).json({
          error: 'Administrator account is already configured. Please sign in.',
        });
      }
      console.error('Claim admin error:', err);
      res.status(500).json({ error: 'Failed to claim administrator account.' });
    }
  });

  function checkPortalTabAccess(
    portal: 'company' | 'group' | null,
    role: AdminRole
  ): string | null {
    if (!portal) return null;
    const isGroupRole = role === 'Group Admin' || role === 'Media Manager';
    const isSuperRole = role === 'Super Administrator' || role === 'Administrator';
    if (portal === 'company' && isGroupRole) {
      return 'This account belongs to ISHANGI GROUP Admin. Please select the ISHANGI GROUP Admin tab to sign in.';
    }
    if (portal === 'group' && isSuperRole) {
      return 'This account is a Super Admin account. Please select the ISHANGI COMPANY LTD (Super Admin) tab to sign in.';
    }
    return null;
  }

  app.post('/api/auth/login', rateLimit('auth', 60_000, 15), async (req, res) => {
    try {
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const rawPortal = req.body?.portal;
      const portal: 'company' | 'group' | null =
        rawPortal === 'company' || rawPortal === 'group' ? rawPortal : null;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const store = await readStore();
      const existingLocal = store.users.find((u) => u.email.toLowerCase() === email);

      // 1. Primary path: Supabase Email & Password authentication (signInWithPassword)
      let supaError: string | undefined;
      if (isSupabaseConfigured()) {
        const supaAuth = await signInWithSupabasePassword(email, password);
        if (supaAuth.ok && supaAuth.userId) {
          let resolvedRole: AdminRole | null = null;
          if (supaAuth.dbRole === 'super_admin') {
            resolvedRole = 'Super Administrator';
          } else if (supaAuth.dbRole === 'group_admin') {
            resolvedRole = 'Group Admin';
          } else if (
            existingLocal &&
            existingLocal.active &&
            existingLocal.role !== 'Customer' &&
            existingLocal.role !== 'Wholesale Customer'
          ) {
            resolvedRole = existingLocal.role;
          } else if (!portal && existingLocal && existingLocal.active) {
            resolvedRole = existingLocal.role;
          }

          if (!resolvedRole) {
            return res.status(403).json({
              error: 'This account does not have an administrator role assigned in admin_users.',
            });
          }

          const portalError = checkPortalTabAccess(portal, resolvedRole);
          if (portalError) {
            return res.status(403).json({ error: portalError });
          }

          const displayName =
            supaAuth.fullName ||
            existingLocal?.name ||
            (resolvedRole === 'Super Administrator'
              ? 'ISHANGI Super Admin'
              : resolvedRole === 'Group Admin'
                ? 'ISHANGI Group Admin'
                : email.split('@')[0]);

          const userId = existingLocal?.id || supaAuth.userId;
          const branchId = existingLocal?.branchId ?? null;

          const isStaffAccount =
            resolvedRole !== 'Customer' && resolvedRole !== 'Wholesale Customer';

          if (isStaffAccount) {
            const challenge = await createAndSendOtpChallenge({
              id: userId,
              email: supaAuth.email || email,
              name: displayName,
              role: resolvedRole,
              branchId,
            });
            return res.json({
              otpRequired: true,
              challengeId: challenge.challengeId,
              maskedEmail: challenge.maskedEmail,
              expiresInSeconds: challenge.expiresInSeconds,
            });
          }

          const now = new Date().toISOString();
          if (existingLocal) {
            await updateStore((draft) => {
              const u = draft.users.find((item) => item.id === existingLocal.id);
              if (u) {
                u.lastLoginAt = now;
                if (supaAuth.dbRole && (u.role === 'Customer' || u.role === 'Wholesale Customer')) {
                  u.role = resolvedRole!;
                }
              }
            }).catch(() => undefined);
          }

          const token = signSessionToken({
            userId,
            email: supaAuth.email || email,
            name: displayName,
            role: resolvedRole,
            branchId,
          });

          return res.json({
            token,
            authProvider: 'supabase',
            user: {
              id: userId,
              name: displayName,
              email: supaAuth.email || email,
              role: resolvedRole,
              branchId,
              active: true,
              createdAt: existingLocal?.createdAt || now,
              lastLoginAt: now,
            },
          });
        }
        supaError = supaAuth.error;
      }

      // If Supabase specifically rejected due to unconfirmed email, report that clearly
      if (supaError && supaError.toLowerCase().includes('not confirmed')) {
        return res.status(401).json({
          error: 'Email not confirmed in Supabase Authentication. Enable Auto Confirm User or confirm your email first.',
        });
      }

      // 2. Fallback path: existing accounts stored in ishangi_admin_users (scrypt)
      if (!existingLocal || !existingLocal.active || !verifyPassword(password, existingLocal.passwordHash, existingLocal.passwordSalt)) {
        return res.status(401).json({ error: 'Invalid email address or password.' });
      }

      // Check if this email has been granted super_admin / group_admin in public.admin_users
      const supaDbRole = isSupabaseConfigured()
        ? await lookupSupabaseAdminRole(email)
        : null;
      const effectiveRole: AdminRole =
        supaDbRole === 'super_admin'
          ? 'Super Administrator'
          : supaDbRole === 'group_admin'
            ? 'Group Admin'
            : existingLocal.role;

      if (portal && (effectiveRole === 'Customer' || effectiveRole === 'Wholesale Customer')) {
        return res.status(403).json({
          error: 'This account does not have an administrator role assigned in admin_users.',
        });
      }

      const portalError = checkPortalTabAccess(portal, effectiveRole);
      if (portalError) {
        return res.status(403).json({ error: portalError });
      }

      const isStaffAccount =
        effectiveRole !== 'Customer' && effectiveRole !== 'Wholesale Customer';

      if (isStaffAccount) {
        const challenge = await createAndSendOtpChallenge({
          id: existingLocal.id,
          email: existingLocal.email,
          name: existingLocal.name,
          role: effectiveRole,
          branchId: existingLocal.branchId,
        });
        return res.json({
          otpRequired: true,
          challengeId: challenge.challengeId,
          maskedEmail: challenge.maskedEmail,
          expiresInSeconds: challenge.expiresInSeconds,
        });
      }

      const now = new Date().toISOString();
      await updateStore((draft) => {
        const u = draft.users.find((item) => item.id === existingLocal.id);
        if (u) {
          u.lastLoginAt = now;
          if (supaDbRole && (u.role === 'Customer' || u.role === 'Wholesale Customer')) {
            u.role = effectiveRole;
          }
        }
      });

      const token = signSessionToken({
        userId: existingLocal.id,
        email: existingLocal.email,
        name: existingLocal.name,
        role: effectiveRole,
        branchId: existingLocal.branchId,
      });
      res.json({
        token,
        authProvider: 'local',
        user: {
          ...sanitizeAdminUser(existingLocal),
          role: effectiveRole,
          lastLoginAt: now,
        },
      });
    } catch (err: any) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/verify-otp', rateLimit('auth', 60_000, 15), async (req, res) => {
    try {
      const challengeId = cleanString(req.body?.challengeId, 120);
      const code = cleanString(req.body?.code, 12);
      if (!challengeId || !code) {
        return res.status(400).json({ error: 'Challenge ID and 6-digit code are required.' });
      }
      const check = verifyOtpChallenge(challengeId, code);
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }
      const store = await readStore();
      const matched = store.users.find((u) => u.id === check.challenge.userId);
      if (!matched || !matched.active) {
        return res.status(401).json({ error: 'Account is no longer active.' });
      }
      await updateStore((draft) => {
        const u = draft.users.find((item) => item.id === matched.id);
        if (u) u.lastLoginAt = new Date().toISOString();
      });
      const token = signSessionToken({
        userId: matched.id,
        email: matched.email,
        name: matched.name,
        role: matched.role,
        branchId: matched.branchId,
      });
      res.json({ token, user: sanitizeAdminUser(matched) });
    } catch (err) {
      console.error('OTP verify error:', err);
      res.status(500).json({ error: 'OTP verification failed.' });
    }
  });

  app.post('/api/auth/resend-otp', rateLimit('auth', 60_000, 6), async (req, res) => {
    try {
      const challengeId = cleanString(req.body?.challengeId, 120);
      if (!challengeId) {
        return res.status(400).json({ error: 'Challenge ID is required.' });
      }
      const result = await resendOtpChallenge(challengeId);
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({
        sent: true,
        maskedEmail: result.maskedEmail,
        expiresInSeconds: result.expiresInSeconds,
      });
    } catch (err) {
      console.error('OTP resend error:', err);
      res.status(500).json({ error: 'Failed to resend verification code.' });
    }
  });

  app.post('/api/auth/register', rateLimit('auth', 60_000, 10), async (req, res) => {
    try {
      const name = cleanString(req.body?.name, 120);
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const phone = cleanString(req.body?.phone, 40);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const accountType =
        req.body?.role === 'Wholesale Customer' ? 'Wholesale Customer' : 'Customer';

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        return res.status(400).json({
          error: 'Name, valid email, and password (min 8 chars) are required.',
        });
      }

      const user = await updateStore((draft) => {
        if (draft.users.some((u) => u.email.toLowerCase() === email)) {
          throw new Error('DUPLICATE_EMAIL');
        }
        const { hash, salt } = hashPassword(password);
        const now = new Date().toISOString();
        const created = {
          id: `usr-${crypto.randomUUID()}`,
          name,
          email,
          phone,
          role: accountType as AdminRole,
          branchId: null,
          active: true,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: now,
          lastLoginAt: now,
        };
        draft.users.push(created);
        return created;
      });

      const token = signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        branchId: user.branchId,
      });
      res.status(201).json({ token, user: sanitizeAdminUser(user) });
    } catch (err: any) {
      if (err?.message === 'DUPLICATE_EMAIL') {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      res.status(500).json({ error: 'Registration failed.' });
    }
  });

  app.get('/api/customer/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
    const store = await readStore();
    const userEmail = req.adminUser!.email.toLowerCase();
    const orders = store.orders.filter((o) => (o.email || '').toLowerCase() === userEmail);
    const appointments = store.appointments.filter((a) => (a.email || '').toLowerCase() === userEmail);
    const inquiries = store.inquiries.filter((i) => (i.email || '').toLowerCase() === userEmail);
    const wholesaleStatus =
      store.wholesalePartners.find((w) => (w.email || '').toLowerCase() === userEmail) ?? null;
    res.json({ orders, appointments, inquiries, wholesaleStatus });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.adminUser });
  });

  // =========================================================================
  // PROTECTED ADMIN ENDPOINTS
  // =========================================================================

  app.get('/api/admin/overview', requireAuth, requireRole(...ADMIN_PANEL_ROLES), async (req: AuthenticatedRequest, res) => {
    const [store, storageStatus] = await Promise.all([readStore(), getStorageStatus()]);
    const scope = getAdminOrgScope(req.adminUser?.role);
    const isGroupScope = scope === 'group';
    const isCompanyScope = scope === 'company';

    const scopedVideos = isGroupScope
      ? store.videos.filter((v) => v.targetSite === 'group' || v.targetSite === 'both')
      : store.videos.filter((v) => v.targetSite !== 'group');

    const scopedNews = isGroupScope
      ? store.news.filter((n) => n.targetSite === 'group' || n.targetSite === 'both' || n.organizationId === 'GROUP')
      : store.news.filter((n) => n.targetSite !== 'group' && n.organizationId !== 'GROUP');

    const scopedInquiries = isGroupScope
      ? store.inquiries.filter((i) => i.category === 'ishangi_group')
      : isCompanyScope
        ? store.inquiries.filter((i) => i.category !== 'ishangi_group')
        : store.inquiries;

    const scopedUsers = isGroupScope
      ? store.users.filter((u) => isGroupScopedRole(u.role)).map(sanitizeAdminUser)
      : isCompanyScope
        ? store.users
            .filter(
              (u) =>
                isCompanyScopedRole(u.role) ||
                u.role === 'Customer' ||
                u.role === 'Wholesale Customer'
            )
            .map(sanitizeAdminUser)
        : store.users.map(sanitizeAdminUser);

    const groupAuditLogs = store.auditLogs.filter((l) => getLogOrg(l) === 'GROUP').slice(0, 150);
    const companyAuditLogs = store.auditLogs.filter((l) => getLogOrg(l) === 'COMPANY').slice(0, 150);

    const scopedAuditLogs = isGroupScope ? groupAuditLogs : companyAuditLogs;

    const groupMonitoring = isGroupScope
      ? null
      : {
          mediaPrograms: store.groupMediaPrograms,
          activities: store.groupActivities,
          galleryItems: store.galleryItems,
          posts: store.news.filter(
            (n) => n.targetSite === 'group' || n.organizationId === 'GROUP'
          ),
          videos: store.videos.filter((v) => v.targetSite === 'group'),
          auditLogs: groupAuditLogs,
        };

    const stockByProduct: Record<string, number> = {};
    if (!isGroupScope) {
      for (const product of store.products) {
        stockByProduct[product.id] = computeProductTotalStock(store, product.id);
      }
    }

    const lowStockAlerts = isGroupScope
      ? []
      : store.products
          .filter((p) => (stockByProduct[p.id] ?? 0) <= p.lowStockThreshold)
          .map((p) => ({
            productId: p.id,
            sku: p.sku,
            name: p.name.en,
            totalStock: stockByProduct[p.id] ?? 0,
            threshold: p.lowStockThreshold,
          }));

    const completedRevenueRwf = isGroupScope
      ? 0
      : store.orders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((sum, o) => sum + o.totalAmountRwf, 0);

    const uniqueCustomerPhones = new Set(isGroupScope ? [] : store.orders.map((o) => o.phone));
    const registeredCustomers = isGroupScope
      ? 0
      : store.users.filter((u) => u.role === 'Customer' || u.role === 'Wholesale Customer').length;

    res.json({
      storageStatus,
      stats: {
        totalProducts: isGroupScope ? 0 : store.products.length,
        activeProducts: isGroupScope
          ? 0
          : store.products.filter((p) => p.status === 'published' && p.available).length,
        totalOrders: isGroupScope ? 0 : store.orders.length,
        pendingOrders: isGroupScope ? 0 : store.orders.filter((o) => o.status === 'Pending').length,
        completedOrders: isGroupScope
          ? 0
          : store.orders.filter((o) => o.status === 'Completed' || o.status === 'Delivered').length,
        wholesaleOrders: isGroupScope
          ? 0
          : store.orders.filter(
              (o) =>
                o.orderType === 'wholesale' ||
                o.customerType === 'wholesale' ||
                o.customerType === 'distributor' ||
                o.customerType === 'pharmacy'
            ).length,
        totalCustomers: isGroupScope ? 0 : Math.max(uniqueCustomerPhones.size, registeredCustomers),
        totalDoctors: isGroupScope ? 0 : store.doctors.length,
        totalAppointments: isGroupScope ? 0 : store.appointments.length,
        pendingAppointments: isGroupScope ? 0 : store.appointments.filter((a) => a.status === 'Pending').length,
        totalVideos: scopedVideos.length,
        totalNews: scopedNews.length,
        totalWholesalePartners: isGroupScope ? 0 : store.wholesalePartners.length,
        totalInquiries: scopedInquiries.length,
        openInquiries: scopedInquiries.filter((i) => i.status === 'new' || i.status === 'in_review').length,
        totalBranches: isGroupScope ? 0 : store.branches.length,
        activeBranches: isGroupScope ? 0 : store.branches.filter((b) => b.status === 'active').length,
        completedRevenueRwf,
        newsletterCount: isGroupScope ? 0 : store.newsletter.length,
        totalPromotions: isGroupScope ? 0 : store.promotions.length,
        activePromotions: isGroupScope ? 0 : store.promotions.filter((p) => p.status === 'active').length,
        totalTrainingRegistrations: isGroupScope ? 0 : store.trainingRegistrations.length,
        paidRegistrations: isGroupScope
          ? 0
          : store.trainingRegistrations.filter((r) => r.paymentStatus === 'paid' || r.paymentStatus === 'waived').length,
        completedTrainingParticipants: isGroupScope
          ? 0
          : store.trainingRegistrations.filter((r) => r.soapCompleted && r.mushroomCompleted && r.juiceCompleted).length,
        totalCertificatesIssued: isGroupScope
          ? 0
          : store.certificates.filter((c) => c.status === 'valid').length,
        totalGroupMedia: isCompanyScope ? 0 : store.groupMediaPrograms.length,
        totalGroupActivities: isCompanyScope ? 0 : store.groupActivities.length,
        totalGalleryItems: isCompanyScope ? 0 : store.galleryItems.length,
      },
      lowStockAlerts,
      products: isGroupScope
        ? []
        : store.products.map((p) => ({
            ...p,
            totalStock: stockByProduct[p.id] ?? 0,
          })),
      categories: isGroupScope ? [] : [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      orders: isGroupScope ? [] : store.orders,
      doctors: isGroupScope ? [] : store.doctors,
      appointments: isGroupScope ? [] : store.appointments,
      promotions: isGroupScope ? [] : store.promotions,
      trainingPrograms: isGroupScope ? [] : store.trainingPrograms,
      trainingSchedules: isGroupScope ? [] : store.trainingSchedules,
      trainingRegistrations: isGroupScope ? [] : store.trainingRegistrations,
      certificates: isGroupScope ? [] : store.certificates,
      groupMediaPrograms: isGroupScope ? store.groupMediaPrograms : [],
      groupActivities: isGroupScope ? store.groupActivities : [],
      galleryItems: isGroupScope ? store.galleryItems : [],
      groupMonitoring,
      companyAuditLogs: isGroupScope ? [] : companyAuditLogs,
      groupAuditLogs,
      wholesalePartners: isGroupScope ? [] : store.wholesalePartners,
      videos: scopedVideos,
      news: scopedNews,
      inquiries: scopedInquiries,
      branches: isGroupScope ? [] : store.branches,
      inventory: isGroupScope ? [] : store.inventory,
      stockMovements: isGroupScope ? [] : store.stockMovements.slice(0, 120),
      discountRules: isGroupScope ? [] : store.discountRules,
      testimonials: isGroupScope ? [] : store.testimonials,
      siteContent: store.siteContent,
      users: scopedUsers,
      auditLogs: scopedAuditLogs,
      newsletter: isGroupScope ? [] : store.newsletter,
    });
  });

  app.get(
    '/api/admin/supabase/schema',
    requireAuth,
    requireRole('Super Administrator', 'Administrator'),
    async (_req, res) => {
      try {
        const schemaPath = path.resolve(process.cwd(), 'supabase-schema.sql');
        const sql = await fs.readFile(schemaPath, 'utf8');
        res.json({ sql });
      } catch {
        res.status(404).json({ error: 'supabase-schema.sql not found.' });
      }
    }
  );

  app.post(
    '/api/admin/supabase/sync',
    requireAuth,
    requireRole('Super Administrator', 'Administrator'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const result = await syncToSupabaseNow();
        if (result.synced) {
          await updateStore((draft) => {
            appendAudit(
              draft,
              req.adminUser!,
              'SYNC_SUPABASE',
              'database',
              'supabase',
              'Verified schema and synchronized store to Supabase PostgreSQL'
            );
          });
        }
        res.json(result);
      } catch (err: any) {
        console.error('Supabase sync error:', err);
        res.status(500).json({ error: err?.message || 'Supabase synchronization failed.' });
      }
    }
  );

  // Upload image safely (base64 data URL -> validated disk file in data/uploads/)
  app.post(
    '/api/admin/upload',
    requireAuth,
    requireRole(
      'Super Administrator',
      'Administrator',
      'Company Admin',
      'Group Admin',
      'Staff',
      'Branch Manager',
      'Inventory Manager',
      'Doctor',
      'Pharmacist',
      'Trainer',
      'Media Manager'
    ),
    async (req: AuthenticatedRequest, res) => {
      try {
        const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
        const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({ error: 'Only PNG, JPEG, and WebP images are supported.' });
        }
        const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
        const buffer = Buffer.from(match[3], 'base64');
        if (buffer.byteLength > 4 * 1024 * 1024) {
          return res.status(400).json({ error: 'Image must be 4 MB or smaller.' });
        }

        await fs.mkdir(UPLOADS_DIR, { recursive: true });
        const filename = `ishangi-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
        const target = path.resolve(UPLOADS_DIR, filename);
        if (!target.startsWith(UPLOADS_DIR + path.sep)) {
          return res.status(403).json({ error: 'Invalid upload path.' });
        }
        await fs.writeFile(target, buffer);

        await updateStore((draft) => {
          appendAudit(
            draft,
            req.adminUser!,
            'UPLOAD_MEDIA',
            'media',
            filename,
            `Uploaded image ${filename} (${Math.round(buffer.byteLength / 1024)} KB)`
          );
        });

        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: 'Image upload failed.' });
      }
    }
  );

  // Upload video file safely (base64 mp4/webm data URL -> data/videos/)
  app.post(
    '/api/admin/upload-video',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Staff', 'Media Manager', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
        const match = dataUrl.match(/^data:(video\/(mp4|webm));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({ error: 'Only MP4 and WebM video files are supported.' });
        }
        const ext = match[2];
        const buffer = Buffer.from(match[3], 'base64');
        if (buffer.byteLength > 24 * 1024 * 1024) {
          return res.status(400).json({ error: 'Video file must be 24 MB or smaller.' });
        }

        await fs.mkdir(VIDEO_UPLOADS_DIR, { recursive: true });
        const filename = `ishangi-vid-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
        const target = path.resolve(VIDEO_UPLOADS_DIR, filename);
        if (!target.startsWith(VIDEO_UPLOADS_DIR + path.sep)) {
          return res.status(403).json({ error: 'Invalid video upload path.' });
        }
        await fs.writeFile(target, buffer);

        await updateStore((draft) => {
          appendAudit(
            draft,
            req.adminUser!,
            'UPLOAD_VIDEO',
            'video',
            filename,
            `Uploaded video ${filename} (${Math.round(buffer.byteLength / 1024)} KB)`
          );
        });

        res.status(201).json({ url: `/uploads/videos/${filename}` });
      } catch (err) {
        console.error('Video upload error:', err);
        res.status(500).json({ error: 'Video upload failed.' });
      }
    }
  );

  // Products CRUD
  app.post(
    '/api/admin/products',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Inventory Manager', 'Pharmacist'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const b = req.body ?? {};
        const nameEn = cleanString(b.name?.en, 160);
        if (!nameEn) return res.status(400).json({ error: 'Product name (English) is required.' });

        const retailPriceRwf = Math.max(0, Number(b.retailPriceRwf) || 0);
        const wholesalePriceRwf =
          b.wholesalePriceRwf !== null && b.wholesalePriceRwf !== '' && b.wholesalePriceRwf !== undefined
            ? Math.max(0, Number(b.wholesalePriceRwf) || 0)
            : null;
        const images = (Array.isArray(b.images) ? b.images : [])
          .filter((img: unknown): img is string => isAllowedImageInput(img) && img.trim().length > 0)
          .map((img: string) => img.trim())
          .slice(0, 8);

        const created = await updateStore((draft) => {
          const now = new Date().toISOString();
          const baseSlug =
            cleanString(b.slug, 120) ||
            nameEn
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '');
          const product: Product = {
            id: `prod-${crypto.randomUUID()}`,
            slug: `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`,
            sku: cleanString(b.sku, 40) || `ISH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
            name: {
              en: nameEn,
              rw: cleanString(b.name?.rw, 160) || nameEn,
              fr: cleanString(b.name?.fr, 160) || nameEn,
            },
            categoryId: cleanString(b.categoryId, 80) || draft.categories[0]?.id || 'cat-herbal-wellness',
            shortSummary: {
              en: cleanString(b.shortSummary?.en, 400),
              rw: cleanString(b.shortSummary?.rw, 400) || cleanString(b.shortSummary?.en, 400),
              fr: cleanString(b.shortSummary?.fr, 400) || cleanString(b.shortSummary?.en, 400),
            },
            description: {
              en: cleanString(b.description?.en, 2500),
              rw: cleanString(b.description?.rw, 2500) || cleanString(b.description?.en, 2500),
              fr: cleanString(b.description?.fr, 2500) || cleanString(b.description?.en, 2500),
            },
            medicalUse: {
              en: cleanString(b.medicalUse?.en, 1000),
              rw: cleanString(b.medicalUse?.rw, 1000) || cleanString(b.medicalUse?.en, 1000),
              fr: cleanString(b.medicalUse?.fr, 1000) || cleanString(b.medicalUse?.en, 1000),
            },
            retailPriceRwf,
            wholesalePriceRwf,
            packaging: {
              en: cleanString(b.packaging?.en, 200),
              rw: cleanString(b.packaging?.rw, 200) || cleanString(b.packaging?.en, 200),
              fr: cleanString(b.packaging?.fr, 200) || cleanString(b.packaging?.en, 200),
            },
            packageSize: cleanString(b.packageSize, 60) || '100 ml',
            ingredients: {
              en: cleanString(b.ingredients?.en, 1000),
              rw: cleanString(b.ingredients?.rw, 1000) || cleanString(b.ingredients?.en, 1000),
              fr: cleanString(b.ingredients?.fr, 1000) || cleanString(b.ingredients?.en, 1000),
            },
            usageInfo: {
              en: cleanString(b.usageInfo?.en, 1000),
              rw: cleanString(b.usageInfo?.rw, 1000) || cleanString(b.usageInfo?.en, 1000),
              fr: cleanString(b.usageInfo?.fr, 1000) || cleanString(b.usageInfo?.en, 1000),
            },
            manufacturerInfo: cleanString(b.manufacturerInfo, 200) || 'ISHANGI COMPANY LTD',
            productOrigin: cleanString(b.productOrigin, 120) || 'Rwanda',
            registrationInfo: cleanString(b.registrationInfo, 200),
            warnings: {
              en: cleanString(b.warnings?.en, 1000),
              rw: cleanString(b.warnings?.rw, 1000) || cleanString(b.warnings?.en, 1000),
              fr: cleanString(b.warnings?.fr, 1000) || cleanString(b.warnings?.en, 1000),
            },
            storageInstructions: {
              en: cleanString(b.storageInstructions?.en, 600),
              rw: cleanString(b.storageInstructions?.rw, 600) || cleanString(b.storageInstructions?.en, 600),
              fr: cleanString(b.storageInstructions?.fr, 600) || cleanString(b.storageInstructions?.en, 600),
            },
            images,
            status: (b.status === 'draft' || b.status === 'archived' ? b.status : 'published') as Product['status'],
            featured: Boolean(b.featured),
            available: b.available !== false,
            lowStockThreshold: Math.max(0, Number(b.lowStockThreshold) || 10),
            requiresPrescription: Boolean(b.requiresPrescription),
            isDemoEntry: Boolean(b.isDemoEntry),
            createdAt: now,
            updatedAt: now,
          };
          draft.products.unshift(product);

          const initialQty = Math.max(0, Math.floor(Number(b.initialStock) || 0));
          const hq = draft.branches.find((br) => br.isHeadquarters) ?? draft.branches[0];
          if (hq) {
            draft.inventory.push({
              id: `inv-${crypto.randomUUID()}`,
              branchId: hq.id,
              productId: product.id,
              quantity: initialQty,
              updatedAt: now,
            });
            if (initialQty > 0) {
              draft.stockMovements.unshift({
                id: `mov-${crypto.randomUUID()}`,
                branchId: hq.id,
                productId: product.id,
                type: 'addition',
                quantityDelta: initialQty,
                previousQty: 0,
                newQty: initialQty,
                note: 'Initial product creation stock',
                targetBranchId: null,
                actorName: req.adminUser!.name,
                createdAt: now,
              });
            }
          }

          appendAudit(
            draft,
            req.adminUser!,
            'CREATE_PRODUCT',
            'product',
            product.id,
            `Created product ${product.name.en} (${product.sku})`
          );
          return product;
        });

        res.status(201).json({ product: created });
      } catch (err) {
        console.error('Create product error:', err);
        res.status(500).json({ error: 'Failed to create product.' });
      }
    }
  );

  app.put(
    '/api/admin/products/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Inventory Manager', 'Pharmacist'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const b = req.body ?? {};
        const updated = await updateStore((draft) => {
          const existing = draft.products.find((p) => p.id === req.params.id);
          if (!existing) return null;

          if (b.name?.en) existing.name.en = cleanString(b.name.en, 160);
          if (b.name?.rw !== undefined) existing.name.rw = cleanString(b.name.rw, 160);
          if (b.name?.fr !== undefined) existing.name.fr = cleanString(b.name.fr, 160);
          if (b.sku) existing.sku = cleanString(b.sku, 40);
          if (b.categoryId) existing.categoryId = cleanString(b.categoryId, 80);
          if (b.shortSummary) {
            existing.shortSummary = {
              en: cleanString(b.shortSummary.en, 400),
              rw: cleanString(b.shortSummary.rw, 400),
              fr: cleanString(b.shortSummary.fr, 400),
            };
          }
          if (b.description) {
            existing.description = {
              en: cleanString(b.description.en, 2500),
              rw: cleanString(b.description.rw, 2500),
              fr: cleanString(b.description.fr, 2500),
            };
          }
          if (b.medicalUse) {
            existing.medicalUse = {
              en: cleanString(b.medicalUse.en, 1000),
              rw: cleanString(b.medicalUse.rw, 1000),
              fr: cleanString(b.medicalUse.fr, 1000),
            };
          }
          if (b.retailPriceRwf !== undefined) existing.retailPriceRwf = Math.max(0, Number(b.retailPriceRwf) || 0);
          if (b.wholesalePriceRwf !== undefined) {
            existing.wholesalePriceRwf =
              b.wholesalePriceRwf === null || b.wholesalePriceRwf === ''
                ? null
                : Math.max(0, Number(b.wholesalePriceRwf) || 0);
          }
          if (b.packaging) {
            existing.packaging = {
              en: cleanString(b.packaging.en, 200),
              rw: cleanString(b.packaging.rw, 200),
              fr: cleanString(b.packaging.fr, 200),
            };
          }
          if (b.packageSize !== undefined) existing.packageSize = cleanString(b.packageSize, 60);
          if (b.ingredients) {
            existing.ingredients = {
              en: cleanString(b.ingredients.en, 1000),
              rw: cleanString(b.ingredients.rw, 1000),
              fr: cleanString(b.ingredients.fr, 1000),
            };
          }
          if (b.usageInfo) {
            existing.usageInfo = {
              en: cleanString(b.usageInfo.en, 1000),
              rw: cleanString(b.usageInfo.rw, 1000),
              fr: cleanString(b.usageInfo.fr, 1000),
            };
          }
          if (b.manufacturerInfo !== undefined) existing.manufacturerInfo = cleanString(b.manufacturerInfo, 200);
          if (b.productOrigin !== undefined) existing.productOrigin = cleanString(b.productOrigin, 120);
          if (b.registrationInfo !== undefined) existing.registrationInfo = cleanString(b.registrationInfo, 200);
          if (b.warnings) {
            existing.warnings = {
              en: cleanString(b.warnings.en, 1000),
              rw: cleanString(b.warnings.rw, 1000),
              fr: cleanString(b.warnings.fr, 1000),
            };
          }
          if (b.storageInstructions) {
            existing.storageInstructions = {
              en: cleanString(b.storageInstructions.en, 600),
              rw: cleanString(b.storageInstructions.rw, 600),
              fr: cleanString(b.storageInstructions.fr, 600),
            };
          }
          if (Array.isArray(b.images)) {
            const safeImages = b.images
              .filter((i: unknown): i is string => isAllowedImageInput(i) && i.trim().length > 0)
              .map((i: string) => i.trim());
            existing.images = safeImages.slice(0, 8);
          }
          if (b.status) existing.status = b.status;
          if (b.featured !== undefined) existing.featured = Boolean(b.featured);
          if (b.available !== undefined) existing.available = Boolean(b.available);
          if (b.lowStockThreshold !== undefined) existing.lowStockThreshold = Math.max(0, Number(b.lowStockThreshold) || 0);
          if (b.requiresPrescription !== undefined) existing.requiresPrescription = Boolean(b.requiresPrescription);
          if (b.isDemoEntry !== undefined) existing.isDemoEntry = Boolean(b.isDemoEntry);
          existing.updatedAt = new Date().toISOString();

          appendAudit(
            draft,
            req.adminUser!,
            'UPDATE_PRODUCT',
            'product',
            existing.id,
            `Updated product ${existing.name.en}`
          );
          return existing;
        });
        if (!updated) return res.status(404).json({ error: 'Product not found.' });
        res.json({ product: updated });
      } catch (err) {
        console.error('Update product error:', err);
        res.status(500).json({ error: 'Failed to update product.' });
      }
    }
  );

  app.delete(
    '/api/admin/products/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const removed = await updateStore((draft) => {
        const idx = draft.products.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return null;
        const [prod] = draft.products.splice(idx, 1);
        draft.inventory = draft.inventory.filter((inv) => inv.productId !== prod.id);
        appendAudit(
          draft,
          req.adminUser!,
          'DELETE_PRODUCT',
          'product',
          prod.id,
          `Deleted product ${prod.name.en}`
        );
        return prod;
      });
      if (!removed) return res.status(404).json({ error: 'Product not found.' });
      res.json({ deleted: true });
    }
  );

  // Categories CRUD
  app.post(
    '/api/admin/categories',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const nameEn = cleanString(b.name?.en, 100);
      if (!nameEn) return res.status(400).json({ error: 'Category name is required.' });
      const created = await updateStore((draft) => {
        const cat: Category = {
          id: `cat-${crypto.randomUUID()}`,
          slug:
            cleanString(b.slug, 80) ||
            nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          name: {
            en: nameEn,
            rw: cleanString(b.name?.rw, 100) || nameEn,
            fr: cleanString(b.name?.fr, 100) || nameEn,
          },
          description: {
            en: cleanString(b.description?.en, 400),
            rw: cleanString(b.description?.rw, 400) || cleanString(b.description?.en, 400),
            fr: cleanString(b.description?.fr, 400) || cleanString(b.description?.en, 400),
          },
          sortOrder: Number(b.sortOrder) || draft.categories.length + 1,
        };
        draft.categories.push(cat);
        appendAudit(draft, req.adminUser!, 'CREATE_CATEGORY', 'category', cat.id, `Created ${nameEn}`);
        return cat;
      });
      res.status(201).json({ category: created });
    }
  );

  app.put(
    '/api/admin/categories/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const cat = draft.categories.find((c) => c.id === req.params.id);
        if (!cat) return null;
        if (b.name) {
          cat.name = {
            en: cleanString(b.name.en, 100) || cat.name.en,
            rw: cleanString(b.name.rw, 100) || cat.name.rw,
            fr: cleanString(b.name.fr, 100) || cat.name.fr,
          };
        }
        if (b.description) {
          cat.description = {
            en: cleanString(b.description.en, 400),
            rw: cleanString(b.description.rw, 400),
            fr: cleanString(b.description.fr, 400),
          };
        }
        if (b.sortOrder !== undefined) cat.sortOrder = Number(b.sortOrder) || cat.sortOrder;
        appendAudit(draft, req.adminUser!, 'UPDATE_CATEGORY', 'category', cat.id, `Updated ${cat.name.en}`);
        return cat;
      });
      if (!updated) return res.status(404).json({ error: 'Category not found.' });
      res.json({ category: updated });
    }
  );

  app.delete(
    '/api/admin/categories/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const result = await updateStore((draft) => {
        const inUse = draft.products.some((p) => p.categoryId === req.params.id);
        if (inUse) return 'IN_USE';
        const idx = draft.categories.findIndex((c) => c.id === req.params.id);
        if (idx === -1) return 'NOT_FOUND';
        const [removed] = draft.categories.splice(idx, 1);
        appendAudit(
          draft,
          req.adminUser!,
          'DELETE_CATEGORY',
          'category',
          removed.id,
          `Deleted ${removed.name.en}`
        );
        return 'OK';
      });
      if (result === 'IN_USE') {
        return res.status(400).json({ error: 'Cannot delete a category that still contains products.' });
      }
      if (result === 'NOT_FOUND') return res.status(404).json({ error: 'Category not found.' });
      res.json({ deleted: true });
    }
  );

  // Orders management (supports pharmacist Rx verification)
  app.patch(
    '/api/admin/orders/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Staff', 'Branch Manager', 'Sales Staff', 'Pharmacist'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const validStatuses: OrderStatus[] = [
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
      const updated = await updateStore((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.id);
        if (!order) return null;
        if (b.status && validStatuses.includes(b.status)) {
          order.status = b.status;
        }
        if (b.paymentStatus && ['unpaid', 'pending', 'paid'].includes(b.paymentStatus)) {
          order.paymentStatus = b.paymentStatus;
        }
        if (b.prescriptionVerified !== undefined) {
          order.prescriptionVerified = Boolean(b.prescriptionVerified);
          if (order.prescriptionVerified) {
            order.prescriptionVerifiedBy = req.adminUser!.name;
            order.prescriptionVerifiedAt = new Date().toISOString();
          } else {
            order.prescriptionVerifiedBy = undefined;
            order.prescriptionVerifiedAt = undefined;
          }
        }
        if (b.branchId) order.branchId = cleanString(b.branchId, 80);
        if (b.adminNotes !== undefined) order.adminNotes = cleanString(b.adminNotes, 1000);
        order.updatedAt = new Date().toISOString();
        appendAudit(
          draft,
          req.adminUser!,
          'UPDATE_ORDER',
          'order',
          order.id,
          `Updated ${order.referenceNumber} status=${order.status}`
        );
        return order;
      });
      if (!updated) return res.status(404).json({ error: 'Order not found.' });
      res.json({ order: updated });
    }
  );

  // Doctors CRUD & Appointments Management
  app.post(
    '/api/admin/doctors',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const fullName = cleanString(b.fullName, 140);
      if (!fullName) return res.status(400).json({ error: 'Doctor full name is required.' });
      const created = await updateStore((draft) => {
        const doc: Doctor = {
          id: `doc-${crypto.randomUUID()}`,
          fullName,
          specialty: {
            en: cleanString(b.specialty?.en, 160),
            rw: cleanString(b.specialty?.rw, 160) || cleanString(b.specialty?.en, 160),
            fr: cleanString(b.specialty?.fr, 160) || cleanString(b.specialty?.en, 160),
          },
          qualifications: cleanString(b.qualifications, 200),
          bio: {
            en: cleanString(b.bio?.en, 1000),
            rw: cleanString(b.bio?.rw, 1000) || cleanString(b.bio?.en, 1000),
            fr: cleanString(b.bio?.fr, 1000) || cleanString(b.bio?.en, 1000),
          },
          services: Array.isArray(b.services)
            ? b.services.map((s: unknown) => cleanString(s, 80)).filter(Boolean)
            : ['Medical Consultation'],
          consultationFeeRwf:
            b.consultationFeeRwf !== null && b.consultationFeeRwf !== '' && b.consultationFeeRwf !== undefined
              ? Math.max(0, Number(b.consultationFeeRwf) || 0)
              : null,
          availability: cleanString(b.availability, 120) || 'Mon – Sat · 08:30 – 17:00',
          phone: cleanString(b.phone, 40) || '+250 785 402 252',
          email: cleanString(b.email, 140) || 'ishangicompony@gmail.com',
          photoUrl:
            isAllowedImageInput(b.photoUrl) ? cleanString(b.photoUrl, 500) : '',
          status: b.status === 'inactive' ? 'inactive' : 'active',
          featured: b.featured !== false,
          isDemoEntry: Boolean(b.isDemoEntry),
          createdAt: new Date().toISOString(),
        };
        draft.doctors.push(doc);
        appendAudit(draft, req.adminUser!, 'CREATE_DOCTOR', 'doctor', doc.id, `Added doctor ${fullName}`);
        return doc;
      });
      res.status(201).json({ doctor: created });
    }
  );

  app.put(
    '/api/admin/doctors/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Doctor'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const doc = draft.doctors.find((d) => d.id === req.params.id);
        if (!doc) return null;
        if (b.fullName) doc.fullName = cleanString(b.fullName, 140);
        if (b.specialty) {
          doc.specialty = {
            en: cleanString(b.specialty.en, 160),
            rw: cleanString(b.specialty.rw, 160),
            fr: cleanString(b.specialty.fr, 160),
          };
        }
        if (b.qualifications !== undefined) doc.qualifications = cleanString(b.qualifications, 200);
        if (b.bio) {
          doc.bio = {
            en: cleanString(b.bio.en, 1000),
            rw: cleanString(b.bio.rw, 1000),
            fr: cleanString(b.bio.fr, 1000),
          };
        }
        if (Array.isArray(b.services)) {
          doc.services = b.services.map((s: unknown) => cleanString(s, 80)).filter(Boolean);
        }
        if (b.consultationFeeRwf !== undefined) {
          doc.consultationFeeRwf =
            b.consultationFeeRwf === null || b.consultationFeeRwf === ''
              ? null
              : Math.max(0, Number(b.consultationFeeRwf) || 0);
        }
        if (b.availability !== undefined) doc.availability = cleanString(b.availability, 120);
        if (b.phone !== undefined) doc.phone = cleanString(b.phone, 40);
        if (b.email !== undefined) doc.email = cleanString(b.email, 140);
        if (b.photoUrl !== undefined && isAllowedImageInput(b.photoUrl)) {
          doc.photoUrl = cleanString(b.photoUrl, 500);
        }
        if (b.status === 'active' || b.status === 'inactive') doc.status = b.status;
        if (b.featured !== undefined) doc.featured = Boolean(b.featured);
        appendAudit(draft, req.adminUser!, 'UPDATE_DOCTOR', 'doctor', doc.id, `Updated doctor ${doc.fullName}`);
        return doc;
      });
      if (!updated) return res.status(404).json({ error: 'Doctor not found.' });
      res.json({ doctor: updated });
    }
  );

  app.delete(
    '/api/admin/doctors/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.doctors.findIndex((d) => d.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.doctors.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_DOCTOR', 'doctor', removed.id, `Deleted ${removed.fullName}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Doctor not found.' });
      res.json({ deleted: true });
    }
  );

  app.patch(
    '/api/admin/appointments/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Staff', 'Doctor'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const validStatuses: AppointmentStatus[] = ['Pending', 'Approved', 'Confirmed', 'Completed', 'Cancelled'];
      const updated = await updateStore((draft) => {
        const apt = draft.appointments.find((a) => a.id === req.params.id);
        if (!apt) return null;
        if (b.status && validStatuses.includes(b.status)) apt.status = b.status;
        if (b.preferredDate) apt.preferredDate = cleanString(b.preferredDate, 30);
        if (b.preferredTime) apt.preferredTime = cleanString(b.preferredTime, 30);
        if (b.adminNotes !== undefined) apt.adminNotes = cleanString(b.adminNotes, 1000);
        apt.updatedAt = new Date().toISOString();
        appendAudit(
          draft,
          req.adminUser!,
          'UPDATE_APPOINTMENT',
          'appointment',
          apt.id,
          `Updated ${apt.referenceNumber} status=${apt.status}`
        );
        return apt;
      });
      if (!updated) return res.status(404).json({ error: 'Appointment not found.' });
      res.json({ appointment: updated });
    }
  );

  // Wholesale Partners Management
  app.patch(
    '/api/admin/wholesale-partners/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const partner = draft.wholesalePartners.find((w) => w.id === req.params.id);
        if (!partner) return null;
        if (b.status && ['pending', 'approved', 'suspended'].includes(b.status)) {
          partner.status = b.status;
        }
        if (b.customDiscountPercent !== undefined) {
          partner.customDiscountPercent = Math.min(80, Math.max(0, Number(b.customDiscountPercent) || 0));
        }
        if (b.minOrderQuantity !== undefined) {
          partner.minOrderQuantity = Math.max(1, Number(b.minOrderQuantity) || 1);
        }
        if (b.notes !== undefined) partner.notes = cleanString(b.notes, 1000);
        partner.updatedAt = new Date().toISOString();
        appendAudit(
          draft,
          req.adminUser!,
          'UPDATE_WHOLESALE_PARTNER',
          'wholesale',
          partner.id,
          `Updated ${partner.businessName} status=${partner.status}`
        );
        return partner;
      });
      if (!updated) return res.status(404).json({ error: 'Wholesale partner not found.' });
      res.json({ partner: updated });
    }
  );

  // Unlimited Videos CRUD
  app.post(
    '/api/admin/videos',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Staff', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleRwOrEn = cleanString(b.title?.rw || b.title?.en, 180);
      const videoUrl = cleanString(b.videoUrl, 500);
      if (!titleRwOrEn || !videoUrl || !isValidSafeUrl(videoUrl)) {
        return res.status(400).json({ error: 'Video title and valid URL or uploaded file are required.' });
      }
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const resolvedTargetSite: TargetSite =
        callerScope === 'group'
          ? 'group'
          : callerScope === 'company'
            ? 'company'
            : parseTargetSite(b.targetSite, 'company');
      const created = await updateStore((draft) => {
        const video: VideoItem = {
          id: `vid-${crypto.randomUUID()}`,
          title: {
            en: cleanString(b.title?.en, 180) || titleRwOrEn,
            rw: cleanString(b.title?.rw, 180) || titleRwOrEn,
            fr: cleanString(b.title?.fr, 180) || titleRwOrEn,
          },
          description: {
            en: cleanString(b.description?.en, 1500),
            rw: cleanString(b.description?.rw, 1500) || cleanString(b.description?.en, 1500),
            fr: cleanString(b.description?.fr, 1500) || cleanString(b.description?.en, 1500),
          },
          category: (cleanString(b.category, 40) || 'healthcare_education') as VideoItem['category'],
          sourceType:
            b.sourceType === 'vimeo' || b.sourceType === 'upload' ? b.sourceType : 'youtube',
          videoUrl,
          thumbnailUrl: isAllowedImageInput(b.thumbnailUrl) ? cleanString(b.thumbnailUrl, 500) : '',
          featured: Boolean(b.featured),
          targetSite: resolvedTargetSite,
          status: b.status === 'draft' ? 'draft' : 'published',
          publishedAt: cleanString(b.publishedAt, 20) || new Date().toISOString().slice(0, 10),
          createdAt: new Date().toISOString(),
        };
        draft.videos.unshift(video);
        appendAudit(draft, req.adminUser!, 'CREATE_VIDEO', 'video', video.id, `Added video ${titleRwOrEn}`);
        return video;
      });
      res.status(201).json({ video: created });
    }
  );

  app.put(
    '/api/admin/videos/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Staff', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      try {
        const updated = await updateStore((draft) => {
          const v = draft.videos.find((item) => item.id === req.params.id);
          if (!v) return null;
          if (callerScope === 'group' && v.targetSite === 'company') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (callerScope !== 'group' && v.targetSite === 'group') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (b.title) {
            v.title = {
              en: cleanString(b.title.en, 180) || v.title.en,
              rw: cleanString(b.title.rw, 180) || v.title.rw,
              fr: cleanString(b.title.fr, 180) || v.title.fr,
            };
          }
          if (b.description) {
            v.description = {
              en: cleanString(b.description.en, 1500),
              rw: cleanString(b.description.rw, 1500),
              fr: cleanString(b.description.fr, 1500),
            };
          }
          if (b.category) v.category = b.category;
          if (b.sourceType) v.sourceType = b.sourceType;
          if (b.videoUrl && isValidSafeUrl(b.videoUrl)) v.videoUrl = cleanString(b.videoUrl, 500);
          if (b.thumbnailUrl !== undefined && isAllowedImageInput(b.thumbnailUrl)) {
            v.thumbnailUrl = cleanString(b.thumbnailUrl, 500);
          }
          if (b.featured !== undefined) v.featured = Boolean(b.featured);
          if (callerScope === 'all' && b.targetSite !== undefined) {
            v.targetSite = parseTargetSite(b.targetSite, v.targetSite || 'company');
          }
          if (b.status === 'published' || b.status === 'draft') v.status = b.status;
          if (b.publishedAt) v.publishedAt = cleanString(b.publishedAt, 20);
          appendAudit(draft, req.adminUser!, 'UPDATE_VIDEO', 'video', v.id, `Updated video ${v.title.en}`);
          return v;
        });
        if (!updated) return res.status(404).json({ error: 'Video not found.' });
        res.json({ video: updated });
      } catch (err: any) {
        if (err?.message === 'FORBIDDEN_SCOPE') {
          return res.status(403).json({ error: 'You cannot modify videos belonging to the other organization.' });
        }
        res.status(500).json({ error: 'Failed to update video.' });
      }
    }
  );

  app.delete(
    '/api/admin/videos/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      try {
        const ok = await updateStore((draft) => {
          const idx = draft.videos.findIndex((v) => v.id === req.params.id);
          if (idx === -1) return false;
          const target = draft.videos[idx];
          if (callerScope === 'group' && target.targetSite === 'company') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (callerScope !== 'group' && target.targetSite === 'group') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          const [removed] = draft.videos.splice(idx, 1);
          appendAudit(draft, req.adminUser!, 'DELETE_VIDEO', 'video', removed.id, `Deleted video ${removed.title.en}`);
          return true;
        });
        if (!ok) return res.status(404).json({ error: 'Video not found.' });
        res.json({ deleted: true });
      } catch (err: any) {
        if (err?.message === 'FORBIDDEN_SCOPE') {
          return res.status(403).json({ error: 'You cannot delete videos belonging to the other organization.' });
        }
        res.status(500).json({ error: 'Failed to delete video.' });
      }
    }
  );

  // News / CMS Posts CRUD (Strictly owned by organization: COMPANY vs GROUP)
  app.post(
    '/api/admin/news',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Staff', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      if (!titleText) return res.status(400).json({ error: 'Post title is required.' });
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const isGroupOwner = callerScope === 'group';
      const resolvedTargetSite: TargetSite = isGroupOwner ? 'group' : 'company';
      const resolvedOrg: 'COMPANY' | 'GROUP' = isGroupOwner ? 'GROUP' : 'COMPANY';
      const tags = Array.isArray(b.tags)
        ? b.tags.map((t: unknown) => cleanString(t, 40)).filter(Boolean).slice(0, 12)
        : typeof b.tags === 'string'
          ? b.tags.split(',').map((t: string) => cleanString(t, 40)).filter(Boolean).slice(0, 12)
          : [];
      const additionalImages = Array.isArray(b.additionalImages)
        ? b.additionalImages
            .filter((img: unknown) => typeof img === 'string' && isAllowedImageInput(img))
            .map((img: string) => cleanString(img, 500))
            .filter(Boolean)
            .slice(0, 10)
        : [];
      const videoUrlRaw = cleanString(b.videoUrl, 500);
      const videoUrl = videoUrlRaw && isValidSafeUrl(videoUrlRaw) ? videoUrlRaw : '';

      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const post: NewsPost = {
          id: `news-${crypto.randomUUID()}`,
          organizationId: resolvedOrg,
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText,
          },
          summary: {
            en: cleanString(b.summary?.en, 500),
            rw: cleanString(b.summary?.rw, 500) || cleanString(b.summary?.en, 500),
            fr: cleanString(b.summary?.fr, 500) || cleanString(b.summary?.en, 500),
          },
          content: {
            en: cleanString(b.content?.en, 8000),
            rw: cleanString(b.content?.rw, 8000) || cleanString(b.content?.en, 8000),
            fr: cleanString(b.content?.fr, 8000) || cleanString(b.content?.en, 8000),
          },
          category: cleanString(b.category, 60) || (isGroupOwner ? 'Group News' : 'Healthcare'),
          tags,
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 500) : '',
          additionalImages,
          videoUrl,
          seoTitle: cleanString(b.seoTitle, 180),
          seoDescription: cleanString(b.seoDescription, 320),
          targetSite: resolvedTargetSite,
          status: b.status === 'draft' ? 'draft' : 'published',
          createdBy: req.adminUser!.name,
          updatedBy: req.adminUser!.name,
          publishedAt: cleanString(b.publishedAt, 20) || now.slice(0, 10),
          createdAt: now,
          updatedAt: now,
        };
        draft.news.unshift(post);
        appendAudit(
          draft,
          req.adminUser!,
          post.status === 'published' ? 'PUBLISH_POST' : 'CREATE_POST',
          'post',
          post.id,
          `${post.status === 'published' ? 'Published' : 'Created draft'} ${resolvedOrg} post: ${titleText}`,
          resolvedOrg
        );
        return post;
      });
      res.status(201).json({ post: created });
    }
  );

  app.put(
    '/api/admin/news/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Staff', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const isGroupOwner = callerScope === 'group';
      try {
        const updated = await updateStore((draft) => {
          const post = draft.news.find((n) => n.id === req.params.id);
          if (!post) return null;
          const postOrg =
            post.organizationId ?? (post.targetSite === 'group' ? 'GROUP' : 'COMPANY');
          if (isGroupOwner && postOrg === 'COMPANY') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (callerScope === 'company' && postOrg === 'GROUP') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          const prevStatus = post.status;
          if (b.title) {
            post.title = {
              en: cleanString(b.title.en, 180) || post.title.en,
              rw: cleanString(b.title.rw, 180) || post.title.rw,
              fr: cleanString(b.title.fr, 180) || post.title.fr,
            };
          }
          if (b.summary) {
            post.summary = {
              en: cleanString(b.summary.en, 500),
              rw: cleanString(b.summary.rw, 500),
              fr: cleanString(b.summary.fr, 500),
            };
          }
          if (b.content) {
            post.content = {
              en: cleanString(b.content.en, 8000),
              rw: cleanString(b.content.rw, 8000),
              fr: cleanString(b.content.fr, 8000),
            };
          }
          if (b.category !== undefined) post.category = cleanString(b.category, 60) || post.category;
          if (b.tags !== undefined) {
            post.tags = Array.isArray(b.tags)
              ? b.tags.map((t: unknown) => cleanString(t, 40)).filter(Boolean).slice(0, 12)
              : typeof b.tags === 'string'
                ? b.tags.split(',').map((t: string) => cleanString(t, 40)).filter(Boolean).slice(0, 12)
                : post.tags;
          }
          if (b.imageUrl !== undefined && isAllowedImageInput(b.imageUrl)) {
            post.imageUrl = cleanString(b.imageUrl, 500);
          }
          if (Array.isArray(b.additionalImages)) {
            post.additionalImages = b.additionalImages
              .filter((img: unknown) => typeof img === 'string' && isAllowedImageInput(img))
              .map((img: string) => cleanString(img, 500))
              .filter(Boolean)
              .slice(0, 10);
          }
          if (b.videoUrl !== undefined) {
            const raw = cleanString(b.videoUrl, 500);
            post.videoUrl = raw && isValidSafeUrl(raw) ? raw : '';
          }
          if (b.seoTitle !== undefined) post.seoTitle = cleanString(b.seoTitle, 180);
          if (b.seoDescription !== undefined) post.seoDescription = cleanString(b.seoDescription, 320);
          if (b.status === 'published' || b.status === 'draft') post.status = b.status;
          if (b.publishedAt) post.publishedAt = cleanString(b.publishedAt, 20);
          post.organizationId = postOrg;
          post.updatedBy = req.adminUser!.name;
          post.updatedAt = new Date().toISOString();

          const action =
            prevStatus !== post.status
              ? post.status === 'published'
                ? 'PUBLISH_POST'
                : 'UNPUBLISH_POST'
              : 'UPDATE_POST';
          appendAudit(
            draft,
            req.adminUser!,
            action,
            'post',
            post.id,
            `${action === 'PUBLISH_POST' ? 'Published' : action === 'UNPUBLISH_POST' ? 'Unpublished' : 'Updated'} ${postOrg} post: ${post.title.rw || post.title.en}`,
            postOrg
          );
          return post;
        });
        if (!updated) return res.status(404).json({ error: 'Post not found.' });
        res.json({ post: updated });
      } catch (err: any) {
        if (err?.message === 'FORBIDDEN_SCOPE') {
          return res.status(403).json({
            error: 'You cannot edit posts belonging to the other organization. Company monitoring of Group content is read-only.',
          });
        }
        res.status(500).json({ error: 'Failed to update post.' });
      }
    }
  );

  app.delete(
    '/api/admin/news/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const isGroupOwner = callerScope === 'group';
      try {
        const ok = await updateStore((draft) => {
          const idx = draft.news.findIndex((n) => n.id === req.params.id);
          if (idx === -1) return false;
          const target = draft.news[idx];
          const postOrg =
            target.organizationId ?? (target.targetSite === 'group' ? 'GROUP' : 'COMPANY');
          if (isGroupOwner && postOrg === 'COMPANY') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (callerScope === 'company' && postOrg === 'GROUP') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          const [removed] = draft.news.splice(idx, 1);
          appendAudit(
            draft,
            req.adminUser!,
            'DELETE_POST',
            'post',
            removed.id,
            `Deleted ${postOrg} post: ${removed.title.rw || removed.title.en}`,
            postOrg
          );
          return true;
        });
        if (!ok) return res.status(404).json({ error: 'Post not found.' });
        res.json({ deleted: true });
      } catch (err: any) {
        if (err?.message === 'FORBIDDEN_SCOPE') {
          return res.status(403).json({
            error: 'You cannot delete posts belonging to the other organization. Company monitoring of Group content is read-only.',
          });
        }
        res.status(500).json({ error: 'Failed to delete post.' });
      }
    }
  );

  // Promotions CRUD (Doctors / Healthcare Announcements)
  app.post(
    '/api/admin/promotions',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Doctor', 'Sales Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en, 180);
      if (!titleText) return res.status(400).json({ error: 'Promotion title is required.' });
      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const promo: Promotion = {
          id: `promo-${crypto.randomUUID()}`,
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText,
          },
          description: {
            en: cleanString(b.description?.en, 2000),
            rw: cleanString(b.description?.rw, 2000) || cleanString(b.description?.en, 2000),
            fr: cleanString(b.description?.fr, 2000) || cleanString(b.description?.en, 2000),
          },
          discountText: cleanString(b.discountText, 120),
          startDate: cleanString(b.startDate, 30) || now.slice(0, 10),
          endDate: cleanString(b.endDate, 30),
          relatedProductId: b.relatedProductId ? cleanString(b.relatedProductId, 80) : null,
          relatedService: cleanString(b.relatedService, 140),
          announcedBy: cleanString(b.announcedBy, 120) || req.adminUser!.name,
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 500) : '',
          targetSite: parseTargetSite(b.targetSite, 'company'),
          status:
            b.status === 'upcoming' || b.status === 'ended' || b.status === 'draft'
              ? b.status
              : 'active',
          createdAt: now,
          updatedAt: now,
        };
        draft.promotions.unshift(promo);
        appendAudit(draft, req.adminUser!, 'CREATE_PROMOTION', 'promotion', promo.id, `Created promotion ${titleText}`);
        return promo;
      });
      res.status(201).json({ promotion: created });
    }
  );

  app.put(
    '/api/admin/promotions/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Doctor', 'Sales Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const p = draft.promotions.find((item) => item.id === req.params.id);
        if (!p) return null;
        if (b.title) {
          p.title = {
            en: cleanString(b.title.en, 180) || p.title.en,
            rw: cleanString(b.title.rw, 180) || p.title.rw,
            fr: cleanString(b.title.fr, 180) || p.title.fr,
          };
        }
        if (b.description) {
          p.description = {
            en: cleanString(b.description.en, 2000),
            rw: cleanString(b.description.rw, 2000),
            fr: cleanString(b.description.fr, 2000),
          };
        }
        if (b.discountText !== undefined) p.discountText = cleanString(b.discountText, 120);
        if (b.startDate !== undefined) p.startDate = cleanString(b.startDate, 30);
        if (b.endDate !== undefined) p.endDate = cleanString(b.endDate, 30);
        if (b.relatedProductId !== undefined) {
          p.relatedProductId = b.relatedProductId ? cleanString(b.relatedProductId, 80) : null;
        }
        if (b.relatedService !== undefined) p.relatedService = cleanString(b.relatedService, 140);
        if (b.announcedBy !== undefined) p.announcedBy = cleanString(b.announcedBy, 120);
        if (b.imageUrl !== undefined && isAllowedImageInput(b.imageUrl)) {
          p.imageUrl = cleanString(b.imageUrl, 500);
        }
        if (b.targetSite !== undefined) p.targetSite = parseTargetSite(b.targetSite, p.targetSite || 'company');
        if (['active', 'upcoming', 'ended', 'draft'].includes(b.status)) p.status = b.status;
        p.updatedAt = new Date().toISOString();
        appendAudit(draft, req.adminUser!, 'UPDATE_PROMOTION', 'promotion', p.id, `Updated ${p.title.en}`);
        return p;
      });
      if (!updated) return res.status(404).json({ error: 'Promotion not found.' });
      res.json({ promotion: updated });
    }
  );

  app.delete(
    '/api/admin/promotions/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.promotions.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.promotions.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_PROMOTION', 'promotion', removed.id, `Deleted ${removed.title.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Promotion not found.' });
      res.json({ deleted: true });
    }
  );

  // Training Programs, Schedules, Registrations & Strict Certificate Issuance
  app.put(
    '/api/admin/training/programs/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const tp = draft.trainingPrograms.find((p) => p.id === req.params.id);
        if (!tp) return null;
        if (b.title) {
          tp.title = {
            en: cleanString(b.title.en, 160) || tp.title.en,
            rw: cleanString(b.title.rw, 160) || tp.title.rw,
            fr: cleanString(b.title.fr, 160) || tp.title.fr,
          };
        }
        if (b.shortSummary) tp.shortSummary = b.shortSummary;
        if (b.description) tp.description = b.description;
        if (b.benefits) tp.benefits = b.benefits;
        if (b.trainingProcess) tp.trainingProcess = b.trainingProcess;
        if (b.requirements) tp.requirements = b.requirements;
        if (b.announcement) tp.announcement = b.announcement;
        if (b.durationText !== undefined) tp.durationText = cleanString(b.durationText, 120);
        if (Array.isArray(b.images)) {
          tp.images = b.images
            .filter((img: unknown): img is string => isAllowedImageInput(img) && img.trim().length > 0)
            .slice(0, 6);
        }
        if (b.status === 'active' || b.status === 'draft') tp.status = b.status;
        tp.updatedAt = new Date().toISOString();
        appendAudit(draft, req.adminUser!, 'UPDATE_TRAINING_PROGRAM', 'training_program', tp.id, `Updated ${tp.key}`);
        return tp;
      });
      if (!updated) return res.status(404).json({ error: 'Training program not found.' });
      res.json({ program: updated });
    }
  );

  app.post(
    '/api/admin/training/schedules',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en, 160);
      if (!titleText) return res.status(400).json({ error: 'Schedule title is required.' });
      const created = await updateStore((draft) => {
        const sched: TrainingSchedule = {
          id: `tsched-${crypto.randomUUID()}`,
          programKey: ['soap_making', 'mushroom_cultivation', 'juice_making', 'all_programs'].includes(
            b.programKey
          )
            ? b.programKey
            : 'all_programs',
          title: {
            en: cleanString(b.title?.en, 160) || titleText,
            rw: cleanString(b.title?.rw, 160) || titleText,
            fr: cleanString(b.title?.fr, 160) || titleText,
          },
          startDate: cleanString(b.startDate, 30),
          endDate: cleanString(b.endDate, 30),
          location: cleanString(b.location, 160) || 'Rurango / Ruhango Headquarters',
          trainerName: cleanString(b.trainerName, 120) || req.adminUser!.name,
          announcement: {
            en: cleanString(b.announcement?.en, 1000),
            rw: cleanString(b.announcement?.rw, 1000) || cleanString(b.announcement?.en, 1000),
            fr: cleanString(b.announcement?.fr, 1000) || cleanString(b.announcement?.en, 1000),
          },
          capacity: b.capacity ? Math.max(1, Number(b.capacity) || 1) : null,
          status: ['upcoming', 'ongoing', 'completed', 'cancelled'].includes(b.status)
            ? b.status
            : 'upcoming',
          createdAt: new Date().toISOString(),
        };
        draft.trainingSchedules.unshift(sched);
        appendAudit(draft, req.adminUser!, 'CREATE_TRAINING_SCHEDULE', 'training_schedule', sched.id, `Created schedule ${titleText}`);
        return sched;
      });
      res.status(201).json({ schedule: created });
    }
  );

  app.put(
    '/api/admin/training/schedules/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const s = draft.trainingSchedules.find((item) => item.id === req.params.id);
        if (!s) return null;
        if (b.title) s.title = b.title;
        if (b.programKey) s.programKey = b.programKey;
        if (b.startDate !== undefined) s.startDate = cleanString(b.startDate, 30);
        if (b.endDate !== undefined) s.endDate = cleanString(b.endDate, 30);
        if (b.location !== undefined) s.location = cleanString(b.location, 160);
        if (b.trainerName !== undefined) s.trainerName = cleanString(b.trainerName, 120);
        if (b.announcement) s.announcement = b.announcement;
        if (b.capacity !== undefined) s.capacity = b.capacity ? Math.max(1, Number(b.capacity)) : null;
        if (['upcoming', 'ongoing', 'completed', 'cancelled'].includes(b.status)) s.status = b.status;
        appendAudit(draft, req.adminUser!, 'UPDATE_TRAINING_SCHEDULE', 'training_schedule', s.id, `Updated ${s.title.en}`);
        return s;
      });
      if (!updated) return res.status(404).json({ error: 'Schedule not found.' });
      res.json({ schedule: updated });
    }
  );

  app.delete(
    '/api/admin/training/schedules/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.trainingSchedules.findIndex((s) => s.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.trainingSchedules.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_TRAINING_SCHEDULE', 'training_schedule', removed.id, `Deleted ${removed.title.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Schedule not found.' });
      res.json({ deleted: true });
    }
  );

  app.patch(
    '/api/admin/training/registrations/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const reg = draft.trainingRegistrations.find((r) => r.id === req.params.id);
        if (!reg) return null;
        const now = new Date().toISOString();
        if (b.paymentStatus && ['pending', 'paid', 'waived'].includes(b.paymentStatus)) {
          reg.paymentStatus = b.paymentStatus;
        }
        if (b.paymentReference !== undefined) reg.paymentReference = cleanString(b.paymentReference, 80);
        if (b.trainerNotes !== undefined) reg.trainerNotes = cleanString(b.trainerNotes, 1000);
        if (b.soapCompleted !== undefined) {
          const val = Boolean(b.soapCompleted);
          reg.soapCompleted = val;
          reg.soapCompletedAt = val ? reg.soapCompletedAt || now : null;
        }
        if (b.mushroomCompleted !== undefined) {
          const val = Boolean(b.mushroomCompleted);
          reg.mushroomCompleted = val;
          reg.mushroomCompletedAt = val ? reg.mushroomCompletedAt || now : null;
        }
        if (b.juiceCompleted !== undefined) {
          const val = Boolean(b.juiceCompleted);
          reg.juiceCompleted = val;
          reg.juiceCompletedAt = val ? reg.juiceCompletedAt || now : null;
        }
        if (b.status && ['registered', 'in_training', 'completed', 'cancelled'].includes(b.status)) {
          reg.status = b.status;
        } else if (reg.soapCompleted && reg.mushroomCompleted && reg.juiceCompleted) {
          reg.status = 'completed';
        } else if (
          reg.paymentStatus === 'paid' ||
          reg.soapCompleted ||
          reg.mushroomCompleted ||
          reg.juiceCompleted
        ) {
          reg.status = 'in_training';
        }
        reg.updatedAt = now;
        appendAudit(
          draft,
          req.adminUser!,
          'UPDATE_TRAINING_REGISTRATION',
          'training_registration',
          reg.id,
          `Updated ${reg.registrationCode} (pay=${reg.paymentStatus}, tracks=${[
            reg.soapCompleted,
            reg.mushroomCompleted,
            reg.juiceCompleted,
          ]
            .filter(Boolean)
            .length}/3)`
        );
        return reg;
      });
      if (!updated) return res.status(404).json({ error: 'Training registration not found.' });
      res.json({ registration: updated });
    }
  );

  // Strict Certificate Issuance: requires all 3 programs completed!
  app.post(
    '/api/admin/certificates/issue',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Trainer'),
    async (req: AuthenticatedRequest, res) => {
      const registrationId = cleanString(req.body?.registrationId, 80);
      if (!registrationId) {
        return res.status(400).json({ error: 'Registration ID is required.' });
      }
      try {
        const result = await updateStore((draft) => {
          const reg = draft.trainingRegistrations.find((r) => r.id === registrationId);
          if (!reg) throw new Error('NOT_FOUND');

          if (!(reg.soapCompleted && reg.mushroomCompleted && reg.juiceCompleted)) {
            throw new Error('INCOMPLETE_PROGRAMS');
          }

          if (reg.certificateId) {
            const existingCert = draft.certificates.find((c) => c.id === reg.certificateId);
            if (existingCert && existingCert.status === 'valid') {
              return { certificate: existingCert, registration: reg };
            }
          }

          const now = new Date().toISOString();
          const year = now.slice(0, 4);
          const hex = crypto.randomBytes(2).toString('hex').toUpperCase();
          const certificateNumber = `ISH-CERT-${year}-${hex}`;
          const completedPrograms: TrainingTrackKey[] = [
            'soap_making',
            'mushroom_cultivation',
            'juice_making',
          ];

          const cert: CertificateRecord = {
            id: `cert-${crypto.randomUUID()}`,
            certificateNumber,
            registrationId: reg.id,
            participantName: reg.fullName,
            phone: reg.phone,
            email: reg.email,
            district: reg.district,
            completedPrograms,
            issuedAt: now,
            issuedBy: draft.siteContent.directorName || 'Dr. Tugirimana Victor',
            status: 'valid',
            revokedReason: '',
          };
          draft.certificates.unshift(cert);
          reg.certificateId = cert.id;
          reg.certificateNumber = cert.certificateNumber;
          reg.status = 'completed';
          reg.updatedAt = now;

          appendAudit(
            draft,
            req.adminUser!,
            'ISSUE_CERTIFICATE',
            'certificate',
            cert.id,
            `Issued certificate ${cert.certificateNumber} to ${reg.fullName}`
          );
          return { certificate: cert, registration: reg };
        });

        res.status(201).json(result);
      } catch (err: any) {
        if (err?.message === 'NOT_FOUND') {
          return res.status(404).json({ error: 'Training registration not found.' });
        }
        if (err?.message === 'INCOMPLETE_PROGRAMS') {
          return res.status(400).json({
            error:
              'Certificate cannot be issued yet. Participant must complete all 3 mandatory programs: Soap Making, Mushroom Cultivation, and Juice Making.',
          });
        }
        console.error('Issue certificate error:', err);
        res.status(500).json({ error: 'Unable to issue certificate.' });
      }
    }
  );

  app.patch(
    '/api/admin/certificates/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const cert = draft.certificates.find((c) => c.id === req.params.id);
        if (!cert) return null;
        if (b.status === 'valid' || b.status === 'revoked') cert.status = b.status;
        if (b.revokedReason !== undefined) cert.revokedReason = cleanString(b.revokedReason, 400);
        appendAudit(
          draft,
          req.adminUser!,
          'UPDATE_CERTIFICATE',
          'certificate',
          cert.id,
          `Certificate ${cert.certificateNumber} status=${cert.status}`
        );
        return cert;
      });
      if (!updated) return res.status(404).json({ error: 'Certificate not found.' });
      res.json({ certificate: updated });
    }
  );

  // ISHANGI GROUP Subsidiary CRUD (Super Admin / Admin have full control; Group Admin / Media Manager manage Group only)
  app.post(
    '/api/admin/group/media',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      if (!titleText) return res.status(400).json({ error: 'Program title is required.' });
      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const prog: GroupMediaProgram = {
          id: `gm-${crypto.randomUUID()}`,
          kind: ['radio', 'tv', 'interview', 'recorded'].includes(b.kind) ? b.kind : 'radio',
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText,
          },
          description: {
            en: cleanString(b.description?.en, 1500),
            rw: cleanString(b.description?.rw, 1500) || cleanString(b.description?.en, 1500),
            fr: cleanString(b.description?.fr, 1500) || cleanString(b.description?.en, 1500),
          },
          hostName: cleanString(b.hostName, 120),
          scheduleDayTime: cleanString(b.scheduleDayTime, 120),
          streamOrVideoUrl: isValidSafeUrl(cleanString(b.streamOrVideoUrl, 500))
            ? cleanString(b.streamOrVideoUrl, 500)
            : '',
          thumbnailUrl: isAllowedImageInput(b.thumbnailUrl) ? cleanString(b.thumbnailUrl, 500) : '',
          isLive: Boolean(b.isLive),
          status: b.status === 'draft' ? 'draft' : 'published',
          publishedAt: cleanString(b.publishedAt, 30) || now.slice(0, 10),
          createdAt: now,
        };
        draft.groupMediaPrograms.unshift(prog);
        appendAudit(draft, req.adminUser!, 'CREATE_GROUP_MEDIA', 'group_media', prog.id, `Created Radio/TV program: ${titleText}`, 'GROUP');
        return prog;
      });
      res.status(201).json({ program: created });
    }
  );

  app.put(
    '/api/admin/group/media/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const prog = draft.groupMediaPrograms.find((p) => p.id === req.params.id);
        if (!prog) return null;
        if (b.kind && ['radio', 'tv', 'interview', 'recorded'].includes(b.kind)) prog.kind = b.kind;
        if (b.title) {
          prog.title = {
            en: cleanString(b.title.en, 180) || prog.title.en,
            rw: cleanString(b.title.rw, 180) || prog.title.rw,
            fr: cleanString(b.title.fr, 180) || prog.title.fr,
          };
        }
        if (b.description) {
          prog.description = {
            en: cleanString(b.description.en, 1500),
            rw: cleanString(b.description.rw, 1500),
            fr: cleanString(b.description.fr, 1500),
          };
        }
        if (b.hostName !== undefined) prog.hostName = cleanString(b.hostName, 120);
        if (b.scheduleDayTime !== undefined) prog.scheduleDayTime = cleanString(b.scheduleDayTime, 120);
        if (b.streamOrVideoUrl !== undefined && isValidSafeUrl(cleanString(b.streamOrVideoUrl, 500))) {
          prog.streamOrVideoUrl = cleanString(b.streamOrVideoUrl, 500);
        }
        if (b.thumbnailUrl !== undefined && isAllowedImageInput(b.thumbnailUrl)) {
          prog.thumbnailUrl = cleanString(b.thumbnailUrl, 500);
        }
        if (b.isLive !== undefined) prog.isLive = Boolean(b.isLive);
        if (b.status === 'published' || b.status === 'draft') prog.status = b.status;
        if (b.publishedAt) prog.publishedAt = cleanString(b.publishedAt, 30);
        appendAudit(draft, req.adminUser!, 'UPDATE_GROUP_MEDIA', 'group_media', prog.id, `Updated Radio/TV program: ${prog.title.rw || prog.title.en}`, 'GROUP');
        return prog;
      });
      if (!updated) return res.status(404).json({ error: 'Program not found.' });
      res.json({ program: updated });
    }
  );

  app.delete(
    '/api/admin/group/media/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.groupMediaPrograms.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.groupMediaPrograms.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_GROUP_MEDIA', 'group_media', removed.id, `Deleted Radio/TV program: ${removed.title.rw || removed.title.en}`, 'GROUP');
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Program not found.' });
      res.json({ deleted: true });
    }
  );

  app.post(
    '/api/admin/group/activities',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      if (!titleText) return res.status(400).json({ error: 'Activity title is required.' });
      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const item: GroupActivityItem = {
          id: `ga-${crypto.randomUUID()}`,
          section: ['entertainment', 'sports', 'talent_show', 'film', 'outreach'].includes(b.section)
            ? b.section
            : 'entertainment',
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText,
          },
          description: {
            en: cleanString(b.description?.en, 2000),
            rw: cleanString(b.description?.rw, 2000) || cleanString(b.description?.en, 2000),
            fr: cleanString(b.description?.fr, 2000) || cleanString(b.description?.en, 2000),
          },
          eventDate: cleanString(b.eventDate, 30) || now.slice(0, 10),
          location: cleanString(b.location, 140),
          statusLabel: ['upcoming', 'past', 'ongoing', 'released'].includes(b.statusLabel)
            ? b.statusLabel
            : 'upcoming',
          matchTeams: cleanString(b.matchTeams, 160),
          matchScore: cleanString(b.matchScore, 60),
          participantsInfo: cleanString(b.participantsInfo, 300),
          winnerInfo: cleanString(b.winnerInfo, 200),
          castInfo: cleanString(b.castInfo, 300),
          beneficiariesInfo: cleanString(b.beneficiariesInfo, 300),
          impactSummary: {
            en: cleanString(b.impactSummary?.en, 600),
            rw: cleanString(b.impactSummary?.rw, 600) || cleanString(b.impactSummary?.en, 600),
            fr: cleanString(b.impactSummary?.fr, 600) || cleanString(b.impactSummary?.en, 600),
          },
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 500) : '',
          videoUrl: isValidSafeUrl(cleanString(b.videoUrl, 500)) ? cleanString(b.videoUrl, 500) : '',
          publishedStatus: b.publishedStatus === 'draft' ? 'draft' : 'published',
          createdAt: now,
        };
        draft.groupActivities.unshift(item);
        appendAudit(draft, req.adminUser!, 'CREATE_GROUP_ACTIVITY', 'group_activity', item.id, `Created ${item.section} item: ${titleText}`, 'GROUP');
        return item;
      });
      res.status(201).json({ activity: created });
    }
  );

  app.put(
    '/api/admin/group/activities/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const item = draft.groupActivities.find((a) => a.id === req.params.id);
        if (!item) return null;
        if (b.section && ['entertainment', 'sports', 'talent_show', 'film', 'outreach'].includes(b.section)) {
          item.section = b.section;
        }
        if (b.title) {
          item.title = {
            en: cleanString(b.title.en, 180) || item.title.en,
            rw: cleanString(b.title.rw, 180) || item.title.rw,
            fr: cleanString(b.title.fr, 180) || item.title.fr,
          };
        }
        if (b.description) {
          item.description = {
            en: cleanString(b.description.en, 2000),
            rw: cleanString(b.description.rw, 2000),
            fr: cleanString(b.description.fr, 2000),
          };
        }
        if (b.eventDate !== undefined) item.eventDate = cleanString(b.eventDate, 30) || item.eventDate;
        if (b.location !== undefined) item.location = cleanString(b.location, 140);
        if (b.statusLabel && ['upcoming', 'past', 'ongoing', 'released'].includes(b.statusLabel)) {
          item.statusLabel = b.statusLabel;
        }
        if (b.matchTeams !== undefined) item.matchTeams = cleanString(b.matchTeams, 160);
        if (b.matchScore !== undefined) item.matchScore = cleanString(b.matchScore, 60);
        if (b.participantsInfo !== undefined) item.participantsInfo = cleanString(b.participantsInfo, 300);
        if (b.winnerInfo !== undefined) item.winnerInfo = cleanString(b.winnerInfo, 200);
        if (b.castInfo !== undefined) item.castInfo = cleanString(b.castInfo, 300);
        if (b.beneficiariesInfo !== undefined) item.beneficiariesInfo = cleanString(b.beneficiariesInfo, 300);
        if (b.impactSummary) {
          item.impactSummary = {
            en: cleanString(b.impactSummary.en, 600),
            rw: cleanString(b.impactSummary.rw, 600),
            fr: cleanString(b.impactSummary.fr, 600),
          };
        }
        if (b.imageUrl !== undefined && isAllowedImageInput(b.imageUrl)) {
          item.imageUrl = cleanString(b.imageUrl, 500);
        }
        if (b.videoUrl !== undefined && isValidSafeUrl(cleanString(b.videoUrl, 500))) {
          item.videoUrl = cleanString(b.videoUrl, 500);
        }
        if (b.publishedStatus === 'published' || b.publishedStatus === 'draft') {
          item.publishedStatus = b.publishedStatus;
        }
        appendAudit(draft, req.adminUser!, 'UPDATE_GROUP_ACTIVITY', 'group_activity', item.id, `Updated ${item.section} item: ${item.title.rw || item.title.en}`, 'GROUP');
        return item;
      });
      if (!updated) return res.status(404).json({ error: 'Activity not found.' });
      res.json({ activity: updated });
    }
  );

  app.delete(
    '/api/admin/group/activities/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.groupActivities.findIndex((a) => a.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.groupActivities.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_GROUP_ACTIVITY', 'group_activity', removed.id, `Deleted ${removed.section} item: ${removed.title.rw || removed.title.en}`, 'GROUP');
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Activity not found.' });
      res.json({ deleted: true });
    }
  );

  app.post(
    '/api/admin/group/gallery',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      const mediaUrl = cleanString(b.mediaUrl, 500);
      if (!titleText || !mediaUrl) {
        return res.status(400).json({ error: 'Gallery title and uploaded photo/video URL are required.' });
      }
      const mediaType: GalleryItem['mediaType'] = b.mediaType === 'video' ? 'video' : 'photo';
      if (mediaType === 'photo' && !isAllowedImageInput(mediaUrl)) {
        return res.status(400).json({ error: 'Invalid photo path.' });
      }
      if (mediaType === 'video' && !isValidSafeUrl(mediaUrl)) {
        return res.status(400).json({ error: 'Invalid video URL.' });
      }
      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const item: GalleryItem = {
          id: `gal-${crypto.randomUUID()}`,
          category: [
            'entertainment',
            'football',
            'talent_shows',
            'films',
            'outreach',
            'events',
            'other',
          ].includes(b.category)
            ? b.category
            : 'events',
          mediaType,
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText,
          },
          caption: {
            en: cleanString(b.caption?.en, 500),
            rw: cleanString(b.caption?.rw, 500) || cleanString(b.caption?.en, 500),
            fr: cleanString(b.caption?.fr, 500) || cleanString(b.caption?.en, 500),
          },
          mediaUrl,
          thumbnailUrl: isAllowedImageInput(b.thumbnailUrl) ? cleanString(b.thumbnailUrl, 500) : '',
          eventDate: cleanString(b.eventDate, 30) || now.slice(0, 10),
          status: b.status === 'draft' ? 'draft' : 'published',
          createdAt: now,
        };
        draft.galleryItems.unshift(item);
        appendAudit(draft, req.adminUser!, 'CREATE_GALLERY_ITEM', 'gallery', item.id, `Uploaded gallery ${mediaType}: ${titleText}`, 'GROUP');
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  app.put(
    '/api/admin/group/gallery/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const item = draft.galleryItems.find((g) => g.id === req.params.id);
        if (!item) return null;
        if (b.category && ['entertainment', 'football', 'talent_shows', 'films', 'outreach', 'events', 'other'].includes(b.category)) {
          item.category = b.category;
        }
        if (b.title) {
          item.title = {
            en: cleanString(b.title.en, 180) || item.title.en,
            rw: cleanString(b.title.rw, 180) || item.title.rw,
            fr: cleanString(b.title.fr, 180) || item.title.fr,
          };
        }
        if (b.caption) {
          item.caption = {
            en: cleanString(b.caption.en, 500),
            rw: cleanString(b.caption.rw, 500),
            fr: cleanString(b.caption.fr, 500),
          };
        }
        if (b.status === 'published' || b.status === 'draft') item.status = b.status;
        if (b.eventDate) item.eventDate = cleanString(b.eventDate, 30);
        appendAudit(draft, req.adminUser!, 'UPDATE_GALLERY_ITEM', 'gallery', item.id, `Updated gallery item: ${item.title.rw || item.title.en}`, 'GROUP');
        return item;
      });
      if (!updated) return res.status(404).json({ error: 'Gallery item not found.' });
      res.json({ item: updated });
    }
  );

  app.delete(
    '/api/admin/group/gallery/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.galleryItems.findIndex((g) => g.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.galleryItems.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_GALLERY_ITEM', 'gallery', removed.id, `Deleted gallery item: ${removed.title.rw || removed.title.en}`, 'GROUP');
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Gallery item not found.' });
      res.json({ deleted: true });
    }
  );

  // Branches CRUD
  app.post(
    '/api/admin/branches',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Branch Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const name = cleanString(b.name, 140);
      const district = cleanString(b.district, 80);
      if (!name || !district) {
        return res.status(400).json({ error: 'Branch name and district are required.' });
      }
      const created = await updateStore((draft) => {
        const now = new Date().toISOString();
        const branch: Branch = {
          id: `branch-${crypto.randomUUID()}`,
          name,
          locationName: cleanString(b.locationName, 120) || district,
          province: cleanString(b.province, 80) || 'Southern Province',
          district,
          sector: cleanString(b.sector, 80),
          addressDescription: cleanString(b.addressDescription, 300),
          locationType:
            b.locationType === 'distribution' || b.locationType === 'partner_pharmacy'
              ? b.locationType
              : 'branch',
          latitude: Number(b.latitude) || -1.9441,
          longitude: Number(b.longitude) || 30.0619,
          phone: cleanString(b.phone, 40) || '+250 785 402 252',
          managerName: cleanString(b.managerName, 100),
          openingHours: cleanString(b.openingHours, 120) || 'Mon – Sat: 08:00 – 18:00',
          description: {
            en: cleanString(b.description?.en, 600),
            rw: cleanString(b.description?.rw, 600) || cleanString(b.description?.en, 600),
            fr: cleanString(b.description?.fr, 600) || cleanString(b.description?.en, 600),
          },
          image: isAllowedImageInput(b.image) ? cleanString(b.image, 500) : '',
          status: b.status === 'inactive' ? 'inactive' : 'active',
          services: Array.isArray(b.services)
            ? b.services.map((s: unknown) => cleanString(s, 60)).filter(Boolean)
            : ['Retail Counter', 'Order Pickup'],
          isHeadquarters: false,
          createdAt: now,
        };
        draft.branches.push(branch);
        // Initialize 0 inventory rows for existing products at this new branch
        for (const p of draft.products) {
          draft.inventory.push({
            id: `inv-${crypto.randomUUID()}`,
            branchId: branch.id,
            productId: p.id,
            quantity: 0,
            updatedAt: now,
          });
        }
        appendAudit(draft, req.adminUser!, 'CREATE_BRANCH', 'branch', branch.id, `Created branch ${name}`);
        return branch;
      });
      res.status(201).json({ branch: created });
    }
  );

  app.put(
    '/api/admin/branches/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Branch Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const br = draft.branches.find((item) => item.id === req.params.id);
        if (!br) return null;
        if (b.name) br.name = cleanString(b.name, 140);
        if (b.locationName !== undefined) br.locationName = cleanString(b.locationName, 120);
        if (b.province !== undefined) br.province = cleanString(b.province, 80);
        if (b.district) br.district = cleanString(b.district, 80);
        if (b.sector !== undefined) br.sector = cleanString(b.sector, 80);
        if (b.addressDescription !== undefined) br.addressDescription = cleanString(b.addressDescription, 300);
        if (b.locationType === 'branch' || b.locationType === 'distribution' || b.locationType === 'partner_pharmacy') {
          br.locationType = b.locationType;
        }
        if (b.latitude !== undefined) br.latitude = Number(b.latitude);
        if (b.longitude !== undefined) br.longitude = Number(b.longitude);
        if (b.phone !== undefined) br.phone = cleanString(b.phone, 40);
        if (b.managerName !== undefined) br.managerName = cleanString(b.managerName, 100);
        if (b.openingHours !== undefined) br.openingHours = cleanString(b.openingHours, 120);
        if (b.description) {
          br.description = {
            en: cleanString(b.description.en, 600),
            rw: cleanString(b.description.rw, 600),
            fr: cleanString(b.description.fr, 600),
          };
        }
        if (b.status === 'active' || b.status === 'inactive') br.status = b.status;
        if (Array.isArray(b.services)) {
          br.services = b.services.map((s: unknown) => cleanString(s, 60)).filter(Boolean);
        }
        if (b.image !== undefined && isAllowedImageInput(b.image)) {
          br.image = cleanString(b.image, 500);
        }
        appendAudit(draft, req.adminUser!, 'UPDATE_BRANCH', 'branch', br.id, `Updated branch ${br.name}`);
        return br;
      });
      if (!updated) return res.status(404).json({ error: 'Branch not found.' });
      res.json({ branch: updated });
    }
  );

  app.delete(
    '/api/admin/branches/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const result = await updateStore((draft) => {
        const target = draft.branches.find((b) => b.id === req.params.id);
        if (!target) return 'NOT_FOUND';
        if (target.isHeadquarters) return 'HQ_LOCKED';
        draft.branches = draft.branches.filter((b) => b.id !== target.id);
        draft.inventory = draft.inventory.filter((inv) => inv.branchId !== target.id);
        appendAudit(draft, req.adminUser!, 'DELETE_BRANCH', 'branch', target.id, `Deleted ${target.name}`);
        return 'OK';
      });
      if (result === 'HQ_LOCKED') {
        return res.status(400).json({ error: 'Ruhango Headquarters cannot be deleted.' });
      }
      if (result === 'NOT_FOUND') return res.status(404).json({ error: 'Branch not found.' });
      res.json({ deleted: true });
    }
  );

  // Inventory adjustments and transfers
  app.post(
    '/api/admin/inventory/adjust',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Branch Manager', 'Inventory Manager', 'Pharmacist'),
    async (req: AuthenticatedRequest, res) => {
      const branchId = cleanString(req.body?.branchId, 80);
      const productId = cleanString(req.body?.productId, 80);
      const mode = cleanString(req.body?.mode, 20) as 'addition' | 'reduction' | 'adjustment';
      const amount = Math.floor(Number(req.body?.amount) || 0);
      const note = cleanString(req.body?.note, 250) || 'Manual inventory update';

      if (!branchId || !productId || amount < 0) {
        return res.status(400).json({ error: 'Branch, product, and valid quantity are required.' });
      }

      const result = await updateStore((draft) => {
        const now = new Date().toISOString();
        let inv = draft.inventory.find((i) => i.branchId === branchId && i.productId === productId);
        if (!inv) {
          inv = {
            id: `inv-${crypto.randomUUID()}`,
            branchId,
            productId,
            quantity: 0,
            updatedAt: now,
          };
          draft.inventory.push(inv);
        }
        const prev = inv.quantity;
        let nextQty = prev;
        if (mode === 'addition') nextQty = prev + amount;
        else if (mode === 'reduction') nextQty = Math.max(0, prev - amount);
        else nextQty = Math.max(0, amount);

        inv.quantity = nextQty;
        inv.updatedAt = now;

        draft.stockMovements.unshift({
          id: `mov-${crypto.randomUUID()}`,
          branchId,
          productId,
          type: mode || 'adjustment',
          quantityDelta: nextQty - prev,
          previousQty: prev,
          newQty: nextQty,
          note,
          targetBranchId: null,
          actorName: req.adminUser!.name,
          createdAt: now,
        });

        appendAudit(
          draft,
          req.adminUser!,
          'ADJUST_INVENTORY',
          'inventory',
          productId,
          `Branch ${branchId}: ${prev} -> ${nextQty} (${note})`
        );
        return inv;
      });
      res.json({ inventory: result });
    }
  );

  app.post(
    '/api/admin/inventory/transfer',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Branch Manager', 'Inventory Manager', 'Pharmacist'),
    async (req: AuthenticatedRequest, res) => {
      const fromBranchId = cleanString(req.body?.fromBranchId, 80);
      const toBranchId = cleanString(req.body?.toBranchId, 80);
      const productId = cleanString(req.body?.productId, 80);
      const quantity = Math.floor(Number(req.body?.quantity) || 0);
      const note = cleanString(req.body?.note, 250) || 'Inter-branch stock transfer';

      if (!fromBranchId || !toBranchId || fromBranchId === toBranchId || !productId || quantity <= 0) {
        return res.status(400).json({ error: 'Valid source branch, destination branch, product, and quantity required.' });
      }

      try {
        await updateStore((draft) => {
          const now = new Date().toISOString();
          const source = draft.inventory.find(
            (i) => i.branchId === fromBranchId && i.productId === productId
          );
          if (!source || source.quantity < quantity) {
            throw new Error('INSUFFICIENT_STOCK');
          }
          let dest = draft.inventory.find(
            (i) => i.branchId === toBranchId && i.productId === productId
          );
          if (!dest) {
            dest = {
              id: `inv-${crypto.randomUUID()}`,
              branchId: toBranchId,
              productId,
              quantity: 0,
              updatedAt: now,
            };
            draft.inventory.push(dest);
          }

          const srcPrev = source.quantity;
          const dstPrev = dest.quantity;
          source.quantity -= quantity;
          source.updatedAt = now;
          dest.quantity += quantity;
          dest.updatedAt = now;

          draft.stockMovements.unshift(
            {
              id: `mov-${crypto.randomUUID()}`,
              branchId: fromBranchId,
              productId,
              type: 'transfer_out',
              quantityDelta: -quantity,
              previousQty: srcPrev,
              newQty: source.quantity,
              note,
              targetBranchId: toBranchId,
              actorName: req.adminUser!.name,
              createdAt: now,
            },
            {
              id: `mov-${crypto.randomUUID()}`,
              branchId: toBranchId,
              productId,
              type: 'transfer_in',
              quantityDelta: quantity,
              previousQty: dstPrev,
              newQty: dest.quantity,
              note,
              targetBranchId: fromBranchId,
              actorName: req.adminUser!.name,
              createdAt: now,
            }
          );

          appendAudit(
            draft,
            req.adminUser!,
            'TRANSFER_INVENTORY',
            'inventory',
            productId,
            `Transferred ${quantity} units from ${fromBranchId} to ${toBranchId}`
          );
        });
        res.json({ transferred: true });
      } catch (err: any) {
        if (err?.message === 'INSUFFICIENT_STOCK') {
          return res.status(400).json({ error: 'Insufficient stock in source branch for transfer.' });
        }
        res.status(500).json({ error: 'Transfer failed.' });
      }
    }
  );

  // Discount Rules CRUD
  app.post(
    '/api/admin/discounts',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const nameEn = cleanString(b.name?.en, 120);
      if (!nameEn) return res.status(400).json({ error: 'Rule name is required.' });
      const created = await updateStore((draft) => {
        const rule: DiscountRule = {
          id: `rule-${crypto.randomUUID()}`,
          name: {
            en: nameEn,
            rw: cleanString(b.name?.rw, 120) || nameEn,
            fr: cleanString(b.name?.fr, 120) || nameEn,
          },
          active: b.active !== false,
          minQuantity: Math.max(1, Number(b.minQuantity) || 1),
          maxQuantity:
            b.maxQuantity === null || b.maxQuantity === '' || b.maxQuantity === undefined
              ? null
              : Math.max(1, Number(b.maxQuantity)),
          discountPercent: Math.min(90, Math.max(0, Number(b.discountPercent) || 0)),
          productId: b.productId ? cleanString(b.productId, 80) : null,
          categoryId: b.categoryId ? cleanString(b.categoryId, 80) : null,
          customerType: (cleanString(b.customerType, 32) || 'all') as DiscountRule['customerType'],
          minOrderAmountRwf: Math.max(0, Number(b.minOrderAmountRwf) || 0),
          startDate: b.startDate ? cleanString(b.startDate, 30) : null,
          endDate: b.endDate ? cleanString(b.endDate, 30) : null,
          priority: Number(b.priority) || 10,
        };
        draft.discountRules.push(rule);
        appendAudit(draft, req.adminUser!, 'CREATE_DISCOUNT', 'discount', rule.id, `Created ${nameEn}`);
        return rule;
      });
      res.status(201).json({ rule: created });
    }
  );

  app.put(
    '/api/admin/discounts/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const rule = draft.discountRules.find((r) => r.id === req.params.id);
        if (!rule) return null;
        if (b.name) {
          rule.name = {
            en: cleanString(b.name.en, 120) || rule.name.en,
            rw: cleanString(b.name.rw, 120) || rule.name.rw,
            fr: cleanString(b.name.fr, 120) || rule.name.fr,
          };
        }
        if (b.active !== undefined) rule.active = Boolean(b.active);
        if (b.minQuantity !== undefined) rule.minQuantity = Math.max(1, Number(b.minQuantity) || 1);
        if (b.maxQuantity !== undefined) {
          rule.maxQuantity = b.maxQuantity === null || b.maxQuantity === '' ? null : Math.max(1, Number(b.maxQuantity));
        }
        if (b.discountPercent !== undefined) {
          rule.discountPercent = Math.min(90, Math.max(0, Number(b.discountPercent) || 0));
        }
        if (b.productId !== undefined) rule.productId = b.productId ? cleanString(b.productId, 80) : null;
        if (b.categoryId !== undefined) rule.categoryId = b.categoryId ? cleanString(b.categoryId, 80) : null;
        if (b.customerType) rule.customerType = cleanString(b.customerType, 32) as DiscountRule['customerType'];
        if (b.minOrderAmountRwf !== undefined) rule.minOrderAmountRwf = Math.max(0, Number(b.minOrderAmountRwf) || 0);
        if (b.startDate !== undefined) rule.startDate = b.startDate ? cleanString(b.startDate, 30) : null;
        if (b.endDate !== undefined) rule.endDate = b.endDate ? cleanString(b.endDate, 30) : null;
        if (b.priority !== undefined) rule.priority = Number(b.priority) || 10;
        appendAudit(draft, req.adminUser!, 'UPDATE_DISCOUNT', 'discount', rule.id, `Updated ${rule.name.en}`);
        return rule;
      });
      if (!updated) return res.status(404).json({ error: 'Discount rule not found.' });
      res.json({ rule: updated });
    }
  );

  app.delete(
    '/api/admin/discounts/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.discountRules.findIndex((r) => r.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.discountRules.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_DISCOUNT', 'discount', removed.id, `Deleted ${removed.name.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Discount rule not found.' });
      res.json({ deleted: true });
    }
  );

  // Testimonials CRUD
  app.post(
    '/api/admin/testimonials',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Sales Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const customerName = cleanString(b.customerName, 120);
      if (!customerName) return res.status(400).json({ error: 'Customer display name is required.' });
      const created = await updateStore((draft) => {
        const item: Testimonial = {
          id: `test-${crypto.randomUUID()}`,
          customerName,
          title: {
            en: cleanString(b.title?.en, 160),
            rw: cleanString(b.title?.rw, 160) || cleanString(b.title?.en, 160),
            fr: cleanString(b.title?.fr, 160) || cleanString(b.title?.en, 160),
          },
          content: {
            en: cleanString(b.content?.en, 1200),
            rw: cleanString(b.content?.rw, 1200) || cleanString(b.content?.en, 1200),
            fr: cleanString(b.content?.fr, 1200) || cleanString(b.content?.en, 1200),
          },
          type: (b.type === 'photo' || b.type === 'video' ? b.type : 'written') as Testimonial['type'],
          videoUrl: isValidSafeUrl(cleanString(b.videoUrl, 400)) ? cleanString(b.videoUrl, 400) : '',
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 400) : '',
          location: cleanString(b.location, 100) || 'Rwanda',
          date: cleanString(b.date, 20) || new Date().toISOString().slice(0, 10),
          status: b.status === 'draft' ? 'draft' : 'published',
          consentVerified: Boolean(b.consentVerified),
          isDemoEntry: Boolean(b.isDemoEntry),
          createdAt: new Date().toISOString(),
        };
        draft.testimonials.unshift(item);
        appendAudit(draft, req.adminUser!, 'CREATE_TESTIMONIAL', 'testimonial', item.id, `Added ${customerName}`);
        return item;
      });
      res.status(201).json({ testimonial: created });
    }
  );

  app.put(
    '/api/admin/testimonials/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Sales Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const t = draft.testimonials.find((item) => item.id === req.params.id);
        if (!t) return null;
        if (b.customerName) t.customerName = cleanString(b.customerName, 120);
        if (b.title) {
          t.title = {
            en: cleanString(b.title.en, 160),
            rw: cleanString(b.title.rw, 160),
            fr: cleanString(b.title.fr, 160),
          };
        }
        if (b.content) {
          t.content = {
            en: cleanString(b.content.en, 1200),
            rw: cleanString(b.content.rw, 1200),
            fr: cleanString(b.content.fr, 1200),
          };
        }
        if (b.type) t.type = b.type;
        if (b.videoUrl !== undefined && isValidSafeUrl(b.videoUrl)) t.videoUrl = cleanString(b.videoUrl, 400);
        if (b.imageUrl !== undefined && isAllowedImageInput(b.imageUrl)) t.imageUrl = cleanString(b.imageUrl, 400);
        if (b.location !== undefined) t.location = cleanString(b.location, 100);
        if (b.date !== undefined) t.date = cleanString(b.date, 20);
        if (b.status === 'published' || b.status === 'draft') t.status = b.status;
        if (b.consentVerified !== undefined) t.consentVerified = Boolean(b.consentVerified);
        if (b.isDemoEntry !== undefined) t.isDemoEntry = Boolean(b.isDemoEntry);
        appendAudit(draft, req.adminUser!, 'UPDATE_TESTIMONIAL', 'testimonial', t.id, `Updated ${t.customerName}`);
        return t;
      });
      if (!updated) return res.status(404).json({ error: 'Testimonial not found.' });
      res.json({ testimonial: updated });
    }
  );

  app.delete(
    '/api/admin/testimonials/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.testimonials.findIndex((t) => t.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.testimonials.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_TESTIMONIAL', 'testimonial', removed.id, `Deleted ${removed.customerName}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Testimonial not found.' });
      res.json({ deleted: true });
    }
  );

  // Inquiries management
  app.patch(
    '/api/admin/inquiries/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin', 'Branch Manager', 'Sales Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      try {
        const updated = await updateStore((draft) => {
          const inq = draft.inquiries.find((i) => i.id === req.params.id);
          if (!inq) return null;
          if (callerScope === 'group' && inq.category !== 'ishangi_group') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (callerScope === 'company' && inq.category === 'ishangi_group') {
            throw new Error('FORBIDDEN_SCOPE');
          }
          if (b.status && ['new', 'in_review', 'responded', 'closed'].includes(b.status)) {
            inq.status = b.status;
          }
          if (b.adminReply !== undefined) inq.adminReply = cleanString(b.adminReply, 2000);
          inq.updatedAt = new Date().toISOString();
          appendAudit(draft, req.adminUser!, 'UPDATE_INQUIRY', 'inquiry', inq.id, `Updated inquiry status=${inq.status}`);
          return inq;
        });
        if (!updated) return res.status(404).json({ error: 'Inquiry not found.' });
        res.json({ inquiry: updated });
      } catch (err: any) {
        if (err?.message === 'FORBIDDEN_SCOPE') {
          return res.status(403).json({ error: 'You cannot update inquiries belonging to the other organization.' });
        }
        res.status(500).json({ error: 'Failed to update inquiry.' });
      }
    }
  );

  // Website CMS content update
  app.put(
    '/api/admin/content',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const updated = await updateStore((draft) => {
        const nextHeroImage =
          b.heroImage !== undefined
            ? isAllowedImageInput(b.heroImage)
              ? cleanString(b.heroImage, 500)
              : draft.siteContent.heroImage
            : draft.siteContent.heroImage;
        const prevGroupFields = {
          groupIntro: draft.siteContent.groupIntro,
          groupHistory: draft.siteContent.groupHistory,
          groupMission: draft.siteContent.groupMission,
          groupVision: draft.siteContent.groupVision,
          groupObjectives: draft.siteContent.groupObjectives,
          groupImpact: draft.siteContent.groupImpact,
          radioShowTitle: draft.siteContent.radioShowTitle,
          radioStreamUrl: draft.siteContent.radioStreamUrl,
          tvShowTitle: draft.siteContent.tvShowTitle,
          tvStreamUrl: draft.siteContent.tvStreamUrl,
        };
        draft.siteContent = {
          ...draft.siteContent,
          ...b,
          ...(callerScope === 'company' ? prevGroupFields : {}),
          heroImage: nextHeroImage,
          companyDomain:
            b.companyDomain !== undefined
              ? cleanString(b.companyDomain, 160)
              : draft.siteContent.companyDomain,
          groupDomain:
            b.groupDomain !== undefined
              ? cleanString(b.groupDomain, 160)
              : draft.siteContent.groupDomain,
          useExternalDomainLinks:
            b.useExternalDomainLinks !== undefined
              ? Boolean(b.useExternalDomainLinks)
              : draft.siteContent.useExternalDomainLinks,
          announcementTarget:
            b.announcementTarget !== undefined
              ? parseTargetSite(b.announcementTarget, 'both')
              : draft.siteContent.announcementTarget || 'both',
          socialLinks: {
            ...draft.siteContent.socialLinks,
            ...(b.socialLinks || {}),
          },
          policies: {
            ...draft.siteContent.policies,
            ...(b.policies || {}),
          },
        };
        appendAudit(draft, req.adminUser!, 'UPDATE_SITE_CONTENT', 'siteContent', 'global', 'Updated website CMS content');
        return draft.siteContent;
      });
      res.json({ siteContent: updated });
    }
  );

  // Scoped ISHANGI GROUP content & stream settings update (Super Admin, Admin, Group Admin & Media Manager)
  app.put(
    '/api/admin/content/group',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Group Admin', 'Media Manager'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        draft.siteContent = {
          ...draft.siteContent,
          groupIntro: b.groupIntro ?? draft.siteContent.groupIntro,
          groupHistory: b.groupHistory ?? draft.siteContent.groupHistory,
          groupMission: b.groupMission ?? draft.siteContent.groupMission,
          groupVision: b.groupVision ?? draft.siteContent.groupVision,
          groupObjectives: b.groupObjectives ?? draft.siteContent.groupObjectives,
          groupImpact: b.groupImpact ?? draft.siteContent.groupImpact,
          radioShowTitle:
            b.radioShowTitle !== undefined
              ? cleanString(b.radioShowTitle, 160)
              : draft.siteContent.radioShowTitle,
          radioStreamUrl:
            b.radioStreamUrl !== undefined && isValidSafeUrl(cleanString(b.radioStreamUrl, 500))
              ? cleanString(b.radioStreamUrl, 500)
              : draft.siteContent.radioStreamUrl,
          tvShowTitle:
            b.tvShowTitle !== undefined
              ? cleanString(b.tvShowTitle, 160)
              : draft.siteContent.tvShowTitle,
          tvStreamUrl:
            b.tvStreamUrl !== undefined && isValidSafeUrl(cleanString(b.tvStreamUrl, 500))
              ? cleanString(b.tvStreamUrl, 500)
              : draft.siteContent.tvStreamUrl,
        };
        appendAudit(
          draft,
          req.adminUser!,
          'UPDATE_GROUP_CONTENT',
          'siteContent',
          'group',
          'Updated ISHANGI GROUP profile and broadcast settings'
        );
        return draft.siteContent;
      });
      res.json({ siteContent: updated });
    }
  );

  // Users & RBAC management (Organization-scoped for Company Admin and Group Admin)
  app.post(
    '/api/admin/users',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const name = cleanString(b.name, 100);
      const email = cleanString(b.email, 140).toLowerCase();
      const password = typeof b.password === 'string' ? b.password : '';
      const role = cleanString(b.role, 40) as AdminRole;
      const validRoles: AdminRole[] = [
        ...FULL_ADMIN_ROLES,
        ...COMPANY_SCOPED_ROLES,
        ...GROUP_SCOPED_ROLES,
      ];
      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || !validRoles.includes(role)) {
        return res.status(400).json({ error: 'Valid name, email, role, and 8+ char password required.' });
      }

      const actorRole = req.adminUser!.role;
      const actorScope = getAdminOrgScope(actorRole);
      if (role === 'Super Administrator' && actorRole !== 'Super Administrator') {
        return res.status(403).json({ error: 'Only a Super Administrator can create another Super Administrator.' });
      }
      if (actorScope === 'company' && !isCompanyScopedRole(role)) {
        return res.status(403).json({
          error: 'Company Admin can only create ISHANGI COMPANY LTD user accounts.',
        });
      }
      if (actorScope === 'group' && !isGroupScopedRole(role)) {
        return res.status(403).json({
          error: 'Group Admin can only create ISHANGI GROUP user accounts.',
        });
      }

      try {
        const created = await updateStore((draft) => {
          if (draft.users.some((u) => u.email.toLowerCase() === email)) {
            throw new Error('DUPLICATE_EMAIL');
          }
          const { hash, salt } = hashPassword(password);
          const user = {
            id: `usr-${crypto.randomUUID()}`,
            name,
            email,
            role,
            branchId: isGroupScopedRole(role) ? null : b.branchId ? cleanString(b.branchId, 80) : null,
            active: true,
            passwordHash: hash,
            passwordSalt: salt,
            createdAt: new Date().toISOString(),
            lastLoginAt: null,
          };
          draft.users.push(user);
          appendAudit(draft, req.adminUser!, 'CREATE_USER', 'user', user.id, `Created ${email} (${role})`);
          return sanitizeAdminUser(user);
        });
        res.status(201).json({ user: created });
      } catch (err: any) {
        if (err?.message === 'DUPLICATE_EMAIL') {
          return res.status(409).json({ error: 'An account with this email already exists.' });
        }
        res.status(500).json({ error: 'Failed to create user.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Company Admin', 'Group Admin'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const validRoles: AdminRole[] = [
        ...FULL_ADMIN_ROLES,
        ...COMPANY_SCOPED_ROLES,
        ...GROUP_SCOPED_ROLES,
        'Customer',
        'Wholesale Customer',
      ];
      if (b.role && !validRoles.includes(b.role)) {
        return res.status(400).json({ error: 'Invalid role.' });
      }

      const actorRole = req.adminUser!.role;
      const actorScope = getAdminOrgScope(actorRole);
      if (b.role === 'Super Administrator' && actorRole !== 'Super Administrator') {
        return res.status(403).json({ error: 'Only a Super Administrator can assign Super Administrator.' });
      }
      if (actorScope === 'company' && b.role && !isCompanyScopedRole(b.role)) {
        return res.status(403).json({ error: 'Company Admin can only assign ISHANGI COMPANY LTD roles.' });
      }
      if (actorScope === 'group' && b.role && !isGroupScopedRole(b.role)) {
        return res.status(403).json({ error: 'Group Admin can only assign ISHANGI GROUP roles.' });
      }
      if (req.params.id === req.adminUser!.userId && b.active === false) {
        return res.status(400).json({ error: 'You cannot suspend your own active admin account.' });
      }

      try {
        const updated = await updateStore((draft) => {
          const user = draft.users.find((u) => u.id === req.params.id);
          if (!user) return null;
          if (actorScope === 'company' && !isCompanyScopedRole(user.role)) {
            throw new Error('FORBIDDEN_TARGET_USER');
          }
          if (actorScope === 'group' && !isGroupScopedRole(user.role)) {
            throw new Error('FORBIDDEN_TARGET_USER');
          }
          if (user.role === 'Super Administrator' && actorRole !== 'Super Administrator') {
            throw new Error('FORBIDDEN_TARGET_USER');
          }
          if (b.active !== undefined) user.active = Boolean(b.active);
          if (b.role) user.role = b.role;
          if (b.branchId !== undefined) {
            user.branchId = isGroupScopedRole(user.role) ? null : b.branchId ? cleanString(b.branchId, 80) : null;
          }
          if (typeof b.password === 'string' && b.password.length >= 8) {
            const { hash, salt } = hashPassword(b.password);
            user.passwordHash = hash;
            user.passwordSalt = salt;
          }
          appendAudit(draft, req.adminUser!, 'UPDATE_USER', 'user', user.id, `Updated ${user.email}`);
          return sanitizeAdminUser(user);
        });
        if (!updated) return res.status(404).json({ error: 'User not found.' });
        res.json({ user: updated });
      } catch (err: any) {
        if (err?.message === 'FORBIDDEN_TARGET_USER') {
          return res.status(403).json({ error: 'You cannot modify accounts outside your organization scope.' });
        }
        res.status(500).json({ error: 'Failed to update user.' });
      }
    }
  );

  // CSV Exports
  app.get('/api/admin/export/:type', requireAuth, requireRole(...ADMIN_PANEL_ROLES), async (req: AuthenticatedRequest, res) => {
    const type = req.params.type;
    const callerScope = getAdminOrgScope(req.adminUser?.role);
    if (callerScope === 'group' && type !== 'inquiries') {
      return res.status(403).json({ error: 'This export is restricted to ISHANGI COMPANY LTD administrators.' });
    }
    const store = await readStore();
    if (type === 'orders') {
      const header = [
        'Reference',
        'Date',
        'Customer',
        'Phone',
        'District',
        'Customer Type',
        'Order Type',
        'Status',
        'Subtotal RWF',
        'Discount RWF',
        'Total RWF',
      ].join(',');
      const rows = store.orders.map((o) =>
        [
          o.referenceNumber,
          o.createdAt,
          o.customerName,
          o.phone,
          o.district,
          o.customerType,
          o.orderType,
          o.status,
          o.subtotalRwf,
          o.totalDiscountRwf,
          o.totalAmountRwf,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ishangi-orders.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    if (type === 'inventory') {
      const header = ['SKU', 'Product', 'Branch', 'Quantity', 'Low Stock Threshold', 'Updated At'].join(',');
      const rows = store.inventory.map((inv) => {
        const prod = store.products.find((p) => p.id === inv.productId);
        const branch = store.branches.find((b) => b.id === inv.branchId);
        return [
          prod?.sku ?? '',
          prod?.name.en ?? '',
          branch?.name ?? '',
          inv.quantity,
          prod?.lowStockThreshold ?? 0,
          inv.updatedAt,
        ]
          .map(escapeCsvCell)
          .join(',');
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ishangi-inventory.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    if (type === 'inquiries') {
      const header = ['Date', 'Name', 'Phone', 'Email', 'Category', 'Status', 'Message'].join(',');
      const scopedInquiries =
        callerScope === 'group'
          ? store.inquiries.filter((i) => i.category === 'ishangi_group')
          : callerScope === 'company'
            ? store.inquiries.filter((i) => i.category !== 'ishangi_group')
            : store.inquiries;
      const rows = scopedInquiries.map((i) =>
        [i.createdAt, i.fullName, i.phone, i.email, i.category, i.status, i.message]
          .map(escapeCsvCell)
          .join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ishangi-inquiries.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    if (type === 'registrations') {
      const header = [
        'Code',
        'Name',
        'Phone',
        'District',
        'Fee RWF',
        'Payment Status',
        'Soap',
        'Mushroom',
        'Juice',
        'Certificate Number',
        'Created At',
      ].join(',');
      const rows = store.trainingRegistrations.map((r) =>
        [
          r.registrationCode,
          r.fullName,
          r.phone,
          r.district,
          r.feeRwf,
          r.paymentStatus,
          r.soapCompleted ? 'Yes' : 'No',
          r.mushroomCompleted ? 'Yes' : 'No',
          r.juiceCompleted ? 'Yes' : 'No',
          r.certificateNumber || '',
          r.createdAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ishangi-training-registrations.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    if (type === 'certificates') {
      const header = ['Certificate Number', 'Participant', 'District', 'Issued At', 'Issued By', 'Status'].join(',');
      const rows = store.certificates.map((c) =>
        [c.certificateNumber, c.participantName, c.district, c.issuedAt, c.issuedBy, c.status]
          .map(escapeCsvCell)
          .join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ishangi-certificates.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    res.status(400).json({ error: 'Unknown export type.' });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  // =========================================================================
  // SINGLE INTEGRATED APPLICATION SERVING
  // One unified website application covering ISHANGI COMPANY LTD (/)
  // and ISHANGI GROUP (/group/*) with one shared backend & database.
  // =========================================================================

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  let hasDistBuild = false;
  try {
    await fs.access(distIndexPath);
    hasDistBuild = true;
  } catch {
    hasDistBuild = false;
  }

  const isDevLifecycle = process.env.npm_lifecycle_event === 'dev';
  const useStaticDist =
    hasDistBuild &&
    !isDevLifecycle &&
    (process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE));

  if (!useStaticDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api/') ||
        req.path.startsWith('/uploads/') ||
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/@') ||
        req.path.includes('.')
      ) {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const [rawHtml, store] = await Promise.all([
          fs.readFile(templatePath, 'utf8'),
          readStore(),
        ]);
        const baseUrl = resolveCanonicalBaseUrl(req, store);
        const seo = resolveRouteSeo(req.path, store, baseUrl);
        const enriched = injectSeoIntoHtml(rawHtml, seo);
        const transformed = await vite.transformIndexHtml(req.originalUrl, enriched);
        return res
          .status(seo.statusCode)
          .set({ 'Content-Type': 'text/html; charset=utf-8' })
          .end(transformed);
      } catch (err) {
        return next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return next();
      }
      try {
        const [rawHtml, store] = await Promise.all([
          fs.readFile(distIndexPath, 'utf8'),
          readStore(),
        ]);
        const baseUrl = resolveCanonicalBaseUrl(req, store);
        const seo = resolveRouteSeo(req.path, store, baseUrl);
        const enriched = injectSeoIntoHtml(rawHtml, seo);
        return res
          .status(seo.statusCode)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': seo.statusCode === 404 ? 'no-cache' : 'public, max-age=120, stale-while-revalidate=300',
          })
          .end(enriched);
      } catch {
        return res.sendFile(distIndexPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ISHANGI COMPANY LTD + ISHANGI GROUP server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
  if (entryFile === currentFile) {
    startServer().catch((err) => {
      console.error('Server startup failed:', err);
      process.exit(1);
    });
  }
}
