import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import {
  hashPassword,
  requireAuth,
  requireRole,
  sanitizeAdminUser,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { calculateOrderPricing } from './src/server/pricing.ts';
import {
  getStorageStatus,
  readStore,
  syncToSupabaseNow,
  updateStore,
  UPLOADS_DIR,
  VIDEO_UPLOADS_DIR,
} from './src/server/store.ts';
import type {
  AdminRole,
  Appointment,
  AppointmentStatus,
  AuditLog,
  Branch,
  Category,
  CustomerType,
  DiscountRule,
  Doctor,
  Inquiry,
  Language,
  NewsPost,
  OrderStatus,
  OrderType,
  Product,
  StoreData,
  Testimonial,
  VideoItem,
  WholesalePartner,
} from './src/types.ts';

const ADMIN_PANEL_ROLES: AdminRole[] = [
  'Super Administrator',
  'Administrator',
  'Staff',
  'Doctor',
  'Branch Manager',
  'Sales Staff',
  'Inventory Manager',
];

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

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

function appendAudit(
  draft: StoreData,
  actor: { userId: string; name: string; role: AdminRole },
  action: string,
  entityType: string,
  entityId: string,
  details: string
) {
  const entry: AuditLog = {
    id: `aud-${crypto.randomUUID()}`,
    actorId: actor.userId,
    actorName: actor.name,
    actorRole: actor.role,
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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '32mb' }));

  // Serve uploaded images safely
  app.get('/uploads/:filename', async (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!rawName || rawName.includes('..')) {
      return res.status(400).send('Invalid filename');
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(403).send('Forbidden');
    }
    try {
      await fs.access(resolved);
      res.sendFile(resolved);
    } catch {
      res.status(404).send('Not found');
    }
  });

  // Serve uploaded videos safely
  app.get('/uploads/videos/:filename', async (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!rawName || rawName.includes('..')) {
      return res.status(400).send('Invalid filename');
    }
    const resolved = path.resolve(VIDEO_UPLOADS_DIR, rawName);
    if (!resolved.startsWith(VIDEO_UPLOADS_DIR + path.sep)) {
      return res.status(403).send('Forbidden');
    }
    try {
      await fs.access(resolved);
      res.sendFile(resolved);
    } catch {
      res.status(404).send('Not found');
    }
  });

  // SEO: Dynamic robots.txt and sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/admin/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const store = await readStore();
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const publishedProducts = store.products.filter((p) => p.status === 'published');
    const urls = [
      `${baseUrl}/`,
      `${baseUrl}/#products`,
      `${baseUrl}/#wholesale`,
      `${baseUrl}/#locations`,
      `${baseUrl}/#about`,
      ...publishedProducts.map((p) => `${baseUrl}/#product/${encodeURIComponent(p.slug)}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc><changefreq>weekly</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // =========================================================================
  // PUBLIC API ENDPOINTS
  // =========================================================================

  app.get('/api/bootstrap', async (_req, res) => {
    try {
      const store = await readStore();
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
      const publishedVideos = store.videos.filter((v) => v.status === 'published');
      const publishedNews = store.news.filter((n) => n.status === 'published');

      res.json({
        categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
        products: publishedProducts,
        discountRules: activeRules,
        branches: activeBranches,
        inventory: store.inventory,
        doctors: activeDoctors,
        videos: publishedVideos,
        news: publishedNews,
        testimonials: publishedTestimonials,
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
    });
  });

  app.post('/api/auth/claim-admin', rateLimit('auth', 60_000, 10), async (req, res) => {
    try {
      const name = cleanString(req.body?.name, 100) || 'Dr. Twiringiyimana Victor';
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

  app.post('/api/auth/login', rateLimit('auth', 60_000, 15), async (req, res) => {
    try {
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        return res.status(400).json({ error: 'Password is required.' });
      }

      const store = await readStore();

      if (!email) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const matched = store.users.find((u) => u.email.toLowerCase() === email);
      if (!matched || !matched.active || !verifyPassword(password, matched.passwordHash, matched.passwordSalt)) {
        return res.status(401).json({ error: 'Invalid credentials or inactive account.' });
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
      console.error('Login error:', err);
      res.status(500).json({ error: 'Authentication failed.' });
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
    const orders = store.orders.filter((o) => o.email.toLowerCase() === userEmail);
    const wholesaleStatus =
      store.wholesalePartners.find((w) => w.email.toLowerCase() === userEmail) ?? null;
    res.json({ orders, wholesaleStatus });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.adminUser });
  });

  // =========================================================================
  // PROTECTED ADMIN ENDPOINTS
  // =========================================================================

  app.get('/api/admin/overview', requireAuth, requireRole(...ADMIN_PANEL_ROLES), async (_req, res) => {
    const [store, storageStatus] = await Promise.all([readStore(), getStorageStatus()]);
    const stockByProduct: Record<string, number> = {};
    for (const product of store.products) {
      stockByProduct[product.id] = computeProductTotalStock(store, product.id);
    }

    const lowStockAlerts = store.products
      .filter((p) => (stockByProduct[p.id] ?? 0) <= p.lowStockThreshold)
      .map((p) => ({
        productId: p.id,
        sku: p.sku,
        name: p.name.en,
        totalStock: stockByProduct[p.id] ?? 0,
        threshold: p.lowStockThreshold,
      }));

    const completedRevenueRwf = store.orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + o.totalAmountRwf, 0);

    const uniqueCustomerPhones = new Set(store.orders.map((o) => o.phone));
    const registeredCustomers = store.users.filter(
      (u) => u.role === 'Customer' || u.role === 'Wholesale Customer'
    ).length;

    res.json({
      storageStatus,
      stats: {
        totalProducts: store.products.length,
        activeProducts: store.products.filter((p) => p.status === 'published' && p.available).length,
        totalOrders: store.orders.length,
        pendingOrders: store.orders.filter((o) => o.status === 'Pending').length,
        completedOrders: store.orders.filter(
          (o) => o.status === 'Completed' || o.status === 'Delivered'
        ).length,
        wholesaleOrders: store.orders.filter(
          (o) =>
            o.orderType === 'wholesale' ||
            o.customerType === 'wholesale' ||
            o.customerType === 'distributor' ||
            o.customerType === 'pharmacy'
        ).length,
        totalCustomers: Math.max(uniqueCustomerPhones.size, registeredCustomers),
        totalDoctors: store.doctors.length,
        totalAppointments: store.appointments.length,
        pendingAppointments: store.appointments.filter((a) => a.status === 'Pending').length,
        totalVideos: store.videos.length,
        totalNews: store.news.length,
        totalWholesalePartners: store.wholesalePartners.length,
        totalInquiries: store.inquiries.length,
        openInquiries: store.inquiries.filter((i) => i.status === 'new' || i.status === 'in_review').length,
        totalBranches: store.branches.length,
        activeBranches: store.branches.filter((b) => b.status === 'active').length,
        completedRevenueRwf,
        newsletterCount: store.newsletter.length,
      },
      lowStockAlerts,
      products: store.products.map((p) => ({
        ...p,
        totalStock: stockByProduct[p.id] ?? 0,
      })),
      categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      orders: store.orders,
      doctors: store.doctors,
      appointments: store.appointments,
      wholesalePartners: store.wholesalePartners,
      videos: store.videos,
      news: store.news,
      inquiries: store.inquiries,
      branches: store.branches,
      inventory: store.inventory,
      stockMovements: store.stockMovements.slice(0, 120),
      discountRules: store.discountRules,
      testimonials: store.testimonials,
      siteContent: store.siteContent,
      users: store.users.map(sanitizeAdminUser),
      auditLogs: store.auditLogs.slice(0, 120),
      newsletter: store.newsletter,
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
    requireRole('Super Administrator', 'Administrator', 'Staff', 'Branch Manager'),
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
    requireRole('Super Administrator', 'Administrator', 'Staff'),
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
    requireRole('Super Administrator', 'Administrator', 'Inventory Manager'),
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
          .filter((img: unknown) => typeof img === 'string' && isValidSafeUrl(img))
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
            images: images.length > 0 ? images : ['/src/assets/images/product_herbal_tonic_1795306366198.jpg'],
            status: (b.status === 'draft' || b.status === 'archived' ? b.status : 'published') as Product['status'],
            featured: Boolean(b.featured),
            available: b.available !== false,
            lowStockThreshold: Math.max(0, Number(b.lowStockThreshold) || 10),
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
    requireRole('Super Administrator', 'Administrator', 'Inventory Manager'),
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
            const safeImages = b.images.filter((i: unknown) => typeof i === 'string' && isValidSafeUrl(i));
            if (safeImages.length > 0) existing.images = safeImages.slice(0, 8);
          }
          if (b.status) existing.status = b.status;
          if (b.featured !== undefined) existing.featured = Boolean(b.featured);
          if (b.available !== undefined) existing.available = Boolean(b.available);
          if (b.lowStockThreshold !== undefined) existing.lowStockThreshold = Math.max(0, Number(b.lowStockThreshold) || 0);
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator'),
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

  // Orders management
  app.patch(
    '/api/admin/orders/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Staff', 'Branch Manager', 'Sales Staff'),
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
    requireRole('Super Administrator', 'Administrator'),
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
            typeof b.photoUrl === 'string' && isValidSafeUrl(b.photoUrl) && b.photoUrl
              ? b.photoUrl
              : '/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg',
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
    requireRole('Super Administrator', 'Administrator', 'Doctor'),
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
        if (typeof b.photoUrl === 'string' && isValidSafeUrl(b.photoUrl) && b.photoUrl) {
          doc.photoUrl = b.photoUrl;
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator', 'Staff', 'Doctor'),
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
    requireRole('Super Administrator', 'Administrator', 'Staff'),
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
    requireRole('Super Administrator', 'Administrator', 'Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleRwOrEn = cleanString(b.title?.rw || b.title?.en, 180);
      const videoUrl = cleanString(b.videoUrl, 500);
      if (!titleRwOrEn || !videoUrl || !isValidSafeUrl(videoUrl)) {
        return res.status(400).json({ error: 'Video title and valid URL or uploaded file are required.' });
      }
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
          thumbnailUrl: isValidSafeUrl(cleanString(b.thumbnailUrl, 500))
            ? cleanString(b.thumbnailUrl, 500) || '/src/assets/images/hero_botanical_wellness_1795306366749.jpg'
            : '/src/assets/images/hero_botanical_wellness_1795306366749.jpg',
          featured: Boolean(b.featured),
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
    requireRole('Super Administrator', 'Administrator', 'Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const v = draft.videos.find((item) => item.id === req.params.id);
        if (!v) return null;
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
        if (b.thumbnailUrl !== undefined && isValidSafeUrl(b.thumbnailUrl)) {
          v.thumbnailUrl = cleanString(b.thumbnailUrl, 500);
        }
        if (b.featured !== undefined) v.featured = Boolean(b.featured);
        if (b.status === 'published' || b.status === 'draft') v.status = b.status;
        if (b.publishedAt) v.publishedAt = cleanString(b.publishedAt, 20);
        appendAudit(draft, req.adminUser!, 'UPDATE_VIDEO', 'video', v.id, `Updated video ${v.title.en}`);
        return v;
      });
      if (!updated) return res.status(404).json({ error: 'Video not found.' });
      res.json({ video: updated });
    }
  );

  app.delete(
    '/api/admin/videos/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.videos.findIndex((v) => v.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.videos.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_VIDEO', 'video', removed.id, `Deleted video ${removed.title.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'Video not found.' });
      res.json({ deleted: true });
    }
  );

  // News CRUD
  app.post(
    '/api/admin/news',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en, 180);
      if (!titleText) return res.status(400).json({ error: 'News title is required.' });
      const created = await updateStore((draft) => {
        const post: NewsPost = {
          id: `news-${crypto.randomUUID()}`,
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
            en: cleanString(b.content?.en, 4000),
            rw: cleanString(b.content?.rw, 4000) || cleanString(b.content?.en, 4000),
            fr: cleanString(b.content?.fr, 4000) || cleanString(b.content?.en, 4000),
          },
          category: cleanString(b.category, 60) || 'Healthcare',
          imageUrl: isValidSafeUrl(cleanString(b.imageUrl, 500))
            ? cleanString(b.imageUrl, 500) || '/src/assets/images/about_botanical_craft_1795306366548.jpg'
            : '/src/assets/images/about_botanical_craft_1795306366548.jpg',
          status: b.status === 'draft' ? 'draft' : 'published',
          publishedAt: cleanString(b.publishedAt, 20) || new Date().toISOString().slice(0, 10),
          createdAt: new Date().toISOString(),
        };
        draft.news.unshift(post);
        appendAudit(draft, req.adminUser!, 'CREATE_NEWS', 'news', post.id, `Published news ${titleText}`);
        return post;
      });
      res.status(201).json({ post: created });
    }
  );

  app.delete(
    '/api/admin/news/:id',
    requireAuth,
    requireRole('Super Administrator', 'Administrator'),
    async (req: AuthenticatedRequest, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.news.findIndex((n) => n.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.news.splice(idx, 1);
        appendAudit(draft, req.adminUser!, 'DELETE_NEWS', 'news', removed.id, `Deleted news ${removed.title.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: 'News item not found.' });
      res.json({ deleted: true });
    }
  );

  // Branches CRUD
  app.post(
    '/api/admin/branches',
    requireAuth,
    requireRole('Super Administrator', 'Administrator', 'Branch Manager'),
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
          image:
            typeof b.image === 'string' && isValidSafeUrl(b.image) && b.image
              ? b.image
              : '/src/assets/images/about_botanical_craft_1795306366548.jpg',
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
    requireRole('Super Administrator', 'Administrator', 'Branch Manager'),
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
        if (typeof b.image === 'string' && isValidSafeUrl(b.image) && b.image) {
          br.image = b.image;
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator', 'Branch Manager', 'Inventory Manager'),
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
    requireRole('Super Administrator', 'Administrator', 'Branch Manager', 'Inventory Manager'),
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator', 'Sales Staff'),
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
          imageUrl: isValidSafeUrl(cleanString(b.imageUrl, 400)) ? cleanString(b.imageUrl, 400) : '',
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
    requireRole('Super Administrator', 'Administrator', 'Sales Staff'),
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
        if (b.imageUrl !== undefined && isValidSafeUrl(b.imageUrl)) t.imageUrl = cleanString(b.imageUrl, 400);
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
    requireRole('Super Administrator', 'Administrator'),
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
    requireRole('Super Administrator', 'Administrator', 'Branch Manager', 'Sales Staff'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const inq = draft.inquiries.find((i) => i.id === req.params.id);
        if (!inq) return null;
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
    }
  );

  // Website CMS content update
  app.put(
    '/api/admin/content',
    requireAuth,
    requireRole('Super Administrator', 'Administrator'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        draft.siteContent = {
          ...draft.siteContent,
          ...b,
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

  // Users & RBAC management
  app.post(
    '/api/admin/users',
    requireAuth,
    requireRole('Super Administrator', 'Administrator'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const name = cleanString(b.name, 100);
      const email = cleanString(b.email, 140).toLowerCase();
      const password = typeof b.password === 'string' ? b.password : '';
      const role = cleanString(b.role, 40) as AdminRole;
      const validRoles: AdminRole[] = [
        'Super Administrator',
        'Administrator',
        'Staff',
        'Doctor',
        'Branch Manager',
        'Sales Staff',
        'Inventory Manager',
      ];
      if (!name || !email || password.length < 8 || !validRoles.includes(role)) {
        return res.status(400).json({ error: 'Valid name, email, role, and 8+ char password required.' });
      }
      if (role === 'Super Administrator' && req.adminUser!.role !== 'Super Administrator') {
        return res.status(403).json({ error: 'Only a Super Administrator can create another Super Administrator.' });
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
            branchId: b.branchId ? cleanString(b.branchId, 80) : null,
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
    requireRole('Super Administrator', 'Administrator'),
    async (req: AuthenticatedRequest, res) => {
      const b = req.body ?? {};
      const validRoles: AdminRole[] = [
        'Super Administrator',
        'Administrator',
        'Staff',
        'Doctor',
        'Branch Manager',
        'Sales Staff',
        'Inventory Manager',
        'Customer',
        'Wholesale Customer',
      ];
      if (b.role && !validRoles.includes(b.role)) {
        return res.status(400).json({ error: 'Invalid role.' });
      }
      if (b.role === 'Super Administrator' && req.adminUser!.role !== 'Super Administrator') {
        return res.status(403).json({ error: 'Only a Super Administrator can assign Super Administrator.' });
      }
      const updated = await updateStore((draft) => {
        const user = draft.users.find((u) => u.id === req.params.id);
        if (!user) return null;
        if (b.active !== undefined) user.active = Boolean(b.active);
        if (b.role) user.role = b.role;
        if (b.branchId !== undefined) user.branchId = b.branchId ? cleanString(b.branchId, 80) : null;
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
    }
  );

  // CSV Exports
  app.get('/api/admin/export/:type', requireAuth, async (req, res) => {
    const type = req.params.type;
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
      const rows = store.inquiries.map((i) =>
        [i.createdAt, i.fullName, i.phone, i.email, i.category, i.status, i.message]
          .map(escapeCsvCell)
          .join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ishangi-inquiries.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    res.status(400).json({ error: 'Unknown export type.' });
  });

  // =========================================================================
  // VITE / STATIC SERVING
  // =========================================================================

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ISHANGI COMPANY LTD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
