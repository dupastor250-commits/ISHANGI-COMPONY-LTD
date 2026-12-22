// server.ts
import "dotenv/config";
import crypto3 from "node:crypto";
import fs2 from "node:fs/promises";
import path2 from "node:path";
import express from "express";

// src/server/auth.ts
import crypto from "node:crypto";
function isPlaceholderSecret(value) {
  const upper = value.trim().toUpperCase();
  return !upper || upper.startsWith("CHANGE_ME") || upper.startsWith("YOUR_") || upper === "SECRET" || upper === "DEFAULT";
}
function resolveSessionSecret() {
  const explicit = (process.env.ADMIN_SESSION_SECRET || "").trim();
  if (explicit.length >= 16 && !isPlaceholderSecret(explicit)) {
    return explicit;
  }
  const serverDbKey = (process.env.SUPABASE_SCRETKEYS || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (serverDbKey.length >= 16 && !isPlaceholderSecret(serverDbKey)) {
    return crypto.createHmac("sha256", serverDbKey).update("ishangi-admin-session-secret-v1").digest("hex");
  }
  return crypto.randomBytes(32).toString("hex");
}
var SESSION_SECRET = resolveSessionSecret();
var TOKEN_TTL_MS = 12 * 60 * 60 * 1e3;
function hashPassword(password, salt) {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { hash: derived, salt: actualSalt };
}
function verifyPassword(password, expectedHash, salt) {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuffer = Buffer.from(expectedHash, "hex");
    if (derived.length !== expectedBuffer.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuffer);
  } catch {
    return false;
  }
}
function signSessionToken(payload) {
  const fullPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
function sanitizeAdminUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    branchId: user.branchId,
    active: user.active,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt
  };
}
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required." });
  }
  const token = header.slice("Bearer ".length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
  }
  req.adminUser = payload;
  next();
}
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.adminUser) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!allowedRoles.includes(req.adminUser.role)) {
      return res.status(403).json({
        error: "Insufficient permissions for this administrative action."
      });
    }
    next();
  };
}
var FULL_ADMIN_ROLES = ["Super Administrator", "Administrator"];
var COMPANY_SCOPED_ROLES = [
  "Company Admin",
  "Doctor",
  "Pharmacist",
  "Trainer",
  "Branch Manager",
  "Sales Staff",
  "Inventory Manager",
  "Staff"
];
var GROUP_SCOPED_ROLES = ["Group Admin", "Media Manager"];
function isFullAdminRole(role) {
  return role === "Super Administrator" || role === "Administrator";
}
function isCompanyScopedRole(role) {
  return Boolean(role && COMPANY_SCOPED_ROLES.includes(role));
}
function isGroupScopedRole(role) {
  return Boolean(role && GROUP_SCOPED_ROLES.includes(role));
}
function getAdminOrgScope(role) {
  if (isFullAdminRole(role)) return "all";
  if (isCompanyScopedRole(role)) return "company";
  if (isGroupScopedRole(role)) return "group";
  return "customer";
}

// src/server/emailOtp.ts
import crypto2 from "node:crypto";
var OTP_TTL_MS = 10 * 60 * 1e3;
var OTP_RESEND_COOLDOWN_MS = 60 * 1e3;
var OTP_MAX_ATTEMPTS = 5;
var OTP_SECRET = crypto2.randomBytes(32).toString("hex");
var challenges = /* @__PURE__ */ new Map();
function pruneExpired() {
  const now = Date.now();
  for (const [id, item] of challenges.entries()) {
    if (now > item.expiresAt) {
      challenges.delete(id);
    }
  }
}
function hashOtpCode(challengeId, code) {
  return crypto2.createHmac("sha256", OTP_SECRET).update(`${challengeId}:${code}`).digest("hex");
}
function maskEmail(email) {
  const parts = email.split("@");
  if (parts.length !== 2) return "***";
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local[0]}${"*".repeat(Math.min(5, local.length - 2))}${local[local.length - 1]}@${domain}`;
}
async function sendOtpEmail(toEmail, name, code) {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("Email OTP service is not configured.");
  }
  const from = (process.env.OTP_EMAIL_FROM || "ISHANGI Security <onboarding@resend.dev>").trim();
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #002F56; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">ISHANGI Admin Verification</h2>
      </div>
      <div style="padding: 24px; color: #1e293b;">
        <p style="margin-top: 0;">Hello <strong>${escapeHtml(name)}</strong>,</p>
        <p>Use the one-time verification code below to complete your sign-in:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; text-align: center; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; color: #002F56; margin: 20px 0;">
          ${escapeHtml(code)}
        </div>
        <p style="font-size: 13px; color: #64748b;">
          This code expires in <strong>10 minutes</strong> and can only be used once. If you did not try to sign in, ignore this email and change your password.
        </p>
      </div>
    </div>
  `;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: "ISHANGI Admin Login Verification Code (OTP)",
      html
    })
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error("OTP email delivery failed:", response.status, errText);
    throw new Error("Failed to send verification code email. Please try again.");
  }
}
function escapeHtml(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
async function createAndSendOtpChallenge(user) {
  pruneExpired();
  const challengeId = `otp-${crypto2.randomUUID()}`;
  const code = crypto2.randomInt(1e5, 1e6).toString();
  const now = Date.now();
  await sendOtpEmail(user.email, user.name, code);
  challenges.set(challengeId, {
    id: challengeId,
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    branchId: user.branchId,
    codeHash: hashOtpCode(challengeId, code),
    attempts: 0,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now
  });
  return {
    challengeId,
    maskedEmail: maskEmail(user.email),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1e3)
  };
}
async function resendOtpChallenge(challengeId) {
  pruneExpired();
  const challenge = challenges.get(challengeId);
  if (!challenge) {
    return { ok: false, status: 404, error: "Verification session expired. Please sign in again." };
  }
  const now = Date.now();
  if (now - challenge.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - challenge.lastSentAt)) / 1e3);
    return { ok: false, status: 429, error: `Please wait ${waitSec}s before requesting another code.` };
  }
  const code = crypto2.randomInt(1e5, 1e6).toString();
  await sendOtpEmail(challenge.email, challenge.name, code);
  challenge.codeHash = hashOtpCode(challengeId, code);
  challenge.attempts = 0;
  challenge.expiresAt = now + OTP_TTL_MS;
  challenge.lastSentAt = now;
  return {
    ok: true,
    maskedEmail: maskEmail(challenge.email),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1e3)
  };
}
function verifyOtpChallenge(challengeId, submittedCode) {
  pruneExpired();
  const challenge = challenges.get(challengeId);
  if (!challenge) {
    return { ok: false, status: 401, error: "Verification code expired or invalid. Please sign in again." };
  }
  if (Date.now() > challenge.expiresAt) {
    challenges.delete(challengeId);
    return { ok: false, status: 401, error: "Verification code expired. Please sign in again." };
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    challenges.delete(challengeId);
    return { ok: false, status: 429, error: "Too many invalid attempts. Please sign in again." };
  }
  const cleanCode = submittedCode.replace(/\D/g, "").slice(0, 6);
  if (cleanCode.length !== 6) {
    challenge.attempts += 1;
    return { ok: false, status: 400, error: "Please enter the 6-digit verification code." };
  }
  const expectedBuf = Buffer.from(challenge.codeHash, "hex");
  const actualBuf = Buffer.from(hashOtpCode(challengeId, cleanCode), "hex");
  if (expectedBuf.length !== actualBuf.length || !crypto2.timingSafeEqual(expectedBuf, actualBuf)) {
    challenge.attempts += 1;
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      challenges.delete(challengeId);
      return { ok: false, status: 429, error: "Too many invalid attempts. Please sign in again." };
    }
    return { ok: false, status: 401, error: "Incorrect verification code. Please try again." };
  }
  challenges.delete(challengeId);
  return { ok: true, challenge };
}

// src/i18n.ts
var CURRENCY_RATES = {
  RWF: { symbol: "RWF", rateFromRwf: 1, decimals: 0 },
  USD: { symbol: "USD", rateFromRwf: 1 / 1380, decimals: 2 },
  EUR: { symbol: "EUR", rateFromRwf: 1 / 1490, decimals: 2 }
};
function getStrictText(text, language, compact = false) {
  const value = text?.[language]?.trim();
  if (value) return value;
  if (compact) {
    if (language === "rw") return "Ntibirasobanurwa mu Kinyarwanda";
    if (language === "fr") return "Indisponible en fran\xE7ais";
    return "Unavailable in English";
  }
  if (language === "rw") return "Ibisobanuro muri uru rurimi ntibirashyirwaho.";
  if (language === "fr") return "Traduction non disponible en fran\xE7ais.";
  return "Translation unavailable in English.";
}

// src/server/pricing.ts
function calculateOrderPricing(input, products, rules) {
  const now = input.now ?? /* @__PURE__ */ new Date();
  const lang = input.language ?? "en";
  const productMap = new Map(products.map((p) => [p.id, p]));
  let rawSubtotal = 0;
  let totalPackages = 0;
  const validRequests = [];
  for (const item of input.items) {
    const product = productMap.get(item.productId);
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (!product || qty <= 0) continue;
    rawSubtotal += product.retailPriceRwf * qty;
    totalPackages += qty;
    validRequests.push({ product, quantity: qty });
  }
  const activeRules = rules.filter((rule) => {
    if (!rule.active) return false;
    if (rule.startDate) {
      const start = new Date(rule.startDate);
      if (!Number.isNaN(start.getTime()) && now < start) return false;
    }
    if (rule.endDate) {
      const end = new Date(rule.endDate);
      if (!Number.isNaN(end.getTime()) && now > end) return false;
    }
    if (rule.minOrderAmountRwf > 0 && rawSubtotal < rule.minOrderAmountRwf) {
      return false;
    }
    if (rule.customerType !== "all" && rule.customerType !== input.customerType) {
      return false;
    }
    return true;
  });
  const computedItems = [];
  let subtotalRwf = 0;
  let totalDiscountRwf = 0;
  let totalAmountRwf = 0;
  for (const { product, quantity } of validRequests) {
    const matchingRules = activeRules.filter((rule) => {
      if (rule.productId && rule.productId !== product.id) return false;
      if (rule.categoryId && rule.categoryId !== product.categoryId) return false;
      if (quantity < rule.minQuantity) return false;
      if (rule.maxQuantity !== null && quantity > rule.maxQuantity) return false;
      return true;
    });
    matchingRules.sort((a, b) => {
      if (b.discountPercent !== a.discountPercent) {
        return b.discountPercent - a.discountPercent;
      }
      return b.priority - a.priority;
    });
    const bestRule = matchingRules[0] ?? null;
    const baseUnitPrice = product.retailPriceRwf;
    let discountPercent = bestRule ? bestRule.discountPercent : 0;
    let appliedRuleName = bestRule ? getStrictText(bestRule.name, lang, true) : null;
    if ((input.customerType === "wholesale" || input.customerType === "distributor" || input.customerType === "pharmacy") && product.wholesalePriceRwf !== null && product.wholesalePriceRwf < baseUnitPrice && quantity >= 5) {
      const wholesaleEquivalentPct = Math.round(
        (baseUnitPrice - product.wholesalePriceRwf) / baseUnitPrice * 100
      );
      if (wholesaleEquivalentPct > discountPercent) {
        discountPercent = wholesaleEquivalentPct;
        appliedRuleName = lang === "rw" ? "Igiciro cy\u2019ubucuruzi bunini" : lang === "fr" ? "Tarif Grossiste" : "Wholesale Catalog Rate";
      }
    }
    const lineOriginal = baseUnitPrice * quantity;
    const discountAmountRwf = Math.round(lineOriginal * discountPercent / 100);
    const lineTotalRwf = lineOriginal - discountAmountRwf;
    const finalUnitPriceRwf = Math.round(lineTotalRwf / quantity);
    subtotalRwf += lineOriginal;
    totalDiscountRwf += discountAmountRwf;
    totalAmountRwf += lineTotalRwf;
    computedItems.push({
      productId: product.id,
      productName: getStrictText(product.name, lang, true),
      sku: product.sku,
      quantity,
      unitPriceRwf: baseUnitPrice,
      discountPercent,
      discountAmountRwf,
      finalUnitPriceRwf,
      lineTotalRwf,
      appliedRuleName
    });
  }
  return {
    items: computedItems,
    subtotalRwf,
    totalDiscountRwf,
    totalAmountRwf,
    totalPackages
  };
}

// src/server/supabase.ts
import { createClient } from "@supabase/supabase-js";
var cachedClient;
function isPlaceholderValue(value) {
  const upper = value.toUpperCase();
  return upper.startsWith("YOUR_") || upper.startsWith("CHANGE_ME") || upper.includes("YOUR_SUPABASE_");
}
function resolveSupabaseCredentials() {
  const url = (process.env.SUPABASE_PROJECT_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const secretKey = (process.env.SUPABASE_SCRETKEYS || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  return { url, secretKey, anonKey };
}
function getSupabaseAdminClient() {
  if (cachedClient !== void 0) return cachedClient;
  const { url, secretKey } = resolveSupabaseCredentials();
  if (!url || !secretKey || isPlaceholderValue(url) || isPlaceholderValue(secretKey) || !url.startsWith("https://") && !url.startsWith("http://")) {
    cachedClient = null;
    return null;
  }
  try {
    cachedClient = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  } catch (err) {
    console.error("Invalid Supabase configuration; falling back to local store:", err);
    cachedClient = null;
  }
  return cachedClient;
}
function isSupabaseConfigured() {
  return Boolean(getSupabaseAdminClient());
}
function normalizeDbAdminRole(raw) {
  if (typeof raw !== "string") return null;
  const val = raw.trim().toLowerCase();
  if (val === "super_admin" || val === "super administrator" || val === "superadmin" || val === "administrator") {
    return "super_admin";
  }
  if (val === "group_admin" || val === "group admin" || val === "groupadmin") {
    return "group_admin";
  }
  return null;
}
async function lookupSupabaseAdminRole(email, userId) {
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) return null;
  const normalizedEmail = email.trim().toLowerCase();
  try {
    let roleVal = null;
    if (userId) {
      const byId = await adminClient.from("admin_users").select("id, email, role").eq("id", userId).maybeSingle();
      roleVal = byId.data?.role;
    }
    if (!roleVal && normalizedEmail) {
      const byEmail = await adminClient.from("admin_users").select("id, email, role").ilike("email", normalizedEmail).maybeSingle();
      roleVal = byEmail.data?.role;
    }
    const normalized = normalizeDbAdminRole(roleVal);
    if (normalized) return normalized;
  } catch {
  }
  if (normalizedEmail) {
    try {
      const liveRow = await adminClient.from("ishangi_admin_users").select("role, active").ilike("email", normalizedEmail).maybeSingle();
      if (liveRow.data && liveRow.data.active !== false) {
        const normalized = normalizeDbAdminRole(liveRow.data.role);
        if (normalized) return normalized;
      }
    } catch {
    }
  }
  return null;
}
async function signInWithSupabasePassword(email, password) {
  const { url, secretKey, anonKey } = resolveSupabaseCredentials();
  const authKey = anonKey && !isPlaceholderValue(anonKey) ? anonKey : secretKey;
  if (!url || !authKey || isPlaceholderValue(url) || isPlaceholderValue(authKey) || !url.startsWith("https://") && !url.startsWith("http://")) {
    return { ok: false, error: "Supabase Auth is not configured." };
  }
  try {
    const authClient = createClient(url, authKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password
    });
    if (error || !data.user) {
      return {
        ok: false,
        error: error?.message || "Invalid email address or password."
      };
    }
    const userId = data.user.id;
    const normalizedEmail = (data.user.email || email).toLowerCase();
    const meta = data.user.user_metadata || {};
    const fullName = typeof meta.full_name === "string" && meta.full_name.trim() ? meta.full_name.trim() : typeof meta.name === "string" && meta.name.trim() ? meta.name.trim() : "";
    const dbRole = await lookupSupabaseAdminRole(normalizedEmail, userId);
    await authClient.auth.signOut().catch(() => void 0);
    return {
      ok: true,
      userId,
      email: normalizedEmail,
      fullName,
      dbRole
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Supabase Auth sign-in failed."
    };
  }
}
async function checkSupabaseSchemaReady() {
  const client = getSupabaseAdminClient();
  if (!client) return false;
  try {
    const { error } = await client.from("ishangi_categories").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}
async function readStoreFromSupabase(fallbackInitial) {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  let probe;
  try {
    probe = await client.from("ishangi_categories").select("id").limit(1);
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
    galleryRes
  ] = await Promise.all([
    client.from("ishangi_categories").select("*").order("sort_order", { ascending: true }),
    client.from("ishangi_products").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_discount_rules").select("*").order("priority", { ascending: true }),
    client.from("ishangi_branches").select("*").order("created_at", { ascending: true }),
    client.from("ishangi_inventory").select("*"),
    client.from("ishangi_stock_movements").select("*").order("created_at", { ascending: false }).limit(200),
    client.from("ishangi_orders").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_doctors").select("*").order("created_at", { ascending: true }),
    client.from("ishangi_appointments").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_wholesale_partners").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_videos").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_news").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_inquiries").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_testimonials").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_site_content").select("*").eq("id", "global").maybeSingle(),
    client.from("ishangi_admin_users").select("*").order("created_at", { ascending: true }),
    client.from("ishangi_audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
    client.from("ishangi_newsletter").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_promotions").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_training_programs").select("*").order("created_at", { ascending: true }),
    client.from("ishangi_training_schedules").select("*").order("start_date", { ascending: true }),
    client.from("ishangi_training_registrations").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_certificates").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_group_media_programs").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_group_activities").select("*").order("created_at", { ascending: false }),
    client.from("ishangi_gallery_items").select("*").order("created_at", { ascending: false })
  ]);
  const isEmpty = (catRes.data?.length ?? 0) === 0 && (branchRes.data?.length ?? 0) === 0 && !siteRes.data;
  if (isEmpty) {
    await writeStoreToSupabase(fallbackInitial);
    return fallbackInitial;
  }
  const categories = (catRes.data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    sortOrder: r.sort_order
  }));
  const products = (prodRes.data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    sku: r.sku,
    name: r.name,
    categoryId: r.category_id,
    shortSummary: r.short_summary,
    description: r.description,
    medicalUse: r.medical_use ?? { en: "", rw: "", fr: "" },
    retailPriceRwf: r.retail_price_rwf,
    wholesalePriceRwf: r.wholesale_price_rwf,
    packaging: r.packaging,
    packageSize: r.package_size,
    ingredients: r.ingredients,
    usageInfo: r.usage_info,
    manufacturerInfo: r.manufacturer_info,
    productOrigin: r.product_origin ?? "Rwanda",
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
    updatedAt: r.updated_at
  }));
  const discountRules = (ruleRes.data ?? []).map((r) => ({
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
    priority: r.priority
  }));
  const branches = (branchRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    locationName: r.location_name,
    province: r.province ?? "Southern Province",
    district: r.district,
    sector: r.sector,
    addressDescription: r.address_description,
    locationType: r.location_type ?? "branch",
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
    createdAt: r.created_at
  }));
  const inventory = (invRes.data ?? []).map((r) => ({
    id: r.id,
    branchId: r.branch_id,
    productId: r.product_id,
    quantity: r.quantity,
    updatedAt: r.updated_at
  }));
  const stockMovements = (movRes.data ?? []).map((r) => ({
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
    createdAt: r.created_at
  }));
  const orders = (ordRes.data ?? []).map((r) => ({
    id: r.id,
    referenceNumber: r.reference_number,
    customerName: r.customer_name,
    phone: r.phone,
    email: r.email,
    district: r.district,
    sector: r.sector,
    deliveryLocation: r.delivery_location,
    fulfillmentMethod: r.fulfillment_method ?? "delivery",
    customerType: r.customer_type,
    orderType: r.order_type,
    preferredContact: r.preferred_contact,
    branchId: r.branch_id,
    items: r.items ?? [],
    subtotalRwf: r.subtotal_rwf,
    totalDiscountRwf: r.total_discount_rwf,
    totalAmountRwf: r.total_amount_rwf,
    status: r.status,
    paymentStatus: r.payment_status ?? "pending",
    notes: r.notes,
    adminNotes: r.admin_notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
  const doctors = (docRes.data ?? []).map((r) => ({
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
    createdAt: r.created_at
  }));
  const appointments = (aptRes.data ?? []).map((r) => ({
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
    updatedAt: r.updated_at
  }));
  const wholesalePartners = (wsRes.data ?? []).map((r) => ({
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
    updatedAt: r.updated_at
  }));
  const videos = (vidRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    sourceType: r.source_type,
    videoUrl: r.video_url,
    thumbnailUrl: r.thumbnail_url,
    targetSite: r.target_site === "group" || r.target_site === "both" ? r.target_site : "company",
    featured: r.featured,
    status: r.status,
    publishedAt: r.published_at,
    createdAt: r.created_at
  }));
  const news = (newsPostRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    summary: r.summary,
    content: r.content,
    category: r.category,
    imageUrl: r.image_url,
    targetSite: r.target_site === "group" || r.target_site === "both" ? r.target_site : "company",
    status: r.status,
    publishedAt: r.published_at,
    createdAt: r.created_at
  }));
  const inquiries = (inqRes.data ?? []).map((r) => ({
    id: r.id,
    fullName: r.full_name,
    phone: r.phone,
    email: r.email,
    subject: r.subject ?? "",
    category: r.category,
    preferredResponse: r.preferred_response,
    productId: r.product_id,
    message: r.message,
    status: r.status,
    adminReply: r.admin_reply,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
  const testimonials = (testRes.data ?? []).map((r) => ({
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
    createdAt: r.created_at
  }));
  const siteContent = siteRes.data?.content ?? fallbackInitial.siteContent;
  const users = (userRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone ?? "",
    role: r.role,
    branchId: r.branch_id,
    active: r.active,
    passwordHash: r.password_hash,
    passwordSalt: r.password_salt,
    createdAt: r.created_at,
    lastLoginAt: r.last_login_at
  }));
  const auditLogs = (auditRes.data ?? []).map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    actorName: r.actor_name,
    actorRole: r.actor_role,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    details: r.details,
    createdAt: r.created_at
  }));
  const newsletter = (newsRes.data ?? []).map((r) => ({
    id: r.id,
    email: r.email,
    language: r.language,
    createdAt: r.created_at
  }));
  const promotions = !promoRes.error ? (promoRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    discountText: r.discount_text,
    startDate: r.start_date,
    endDate: r.end_date,
    relatedProductId: r.related_product_id ?? null,
    relatedService: r.related_service ?? "",
    announcedBy: r.announced_by ?? "",
    imageUrl: r.image_url,
    targetSite: r.target_site === "group" || r.target_site === "both" ? r.target_site : "company",
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? r.created_at
  })) : null;
  const trainingPrograms = !trainProgRes.error ? (trainProgRes.data ?? []).map((r) => ({
    id: r.id,
    key: r.key,
    title: r.title,
    shortSummary: r.short_summary,
    description: r.description,
    benefits: r.benefits,
    trainingProcess: r.training_process,
    requirements: r.requirements,
    announcement: r.announcement,
    durationText: r.duration_text ?? "",
    images: r.images ?? [],
    status: r.status,
    updatedAt: r.updated_at
  })) : null;
  const trainingSchedules = !trainSchedRes.error ? (trainSchedRes.data ?? []).map((r) => ({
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
    createdAt: r.created_at
  })) : null;
  const trainingRegistrations = !trainRegRes.error ? (trainRegRes.data ?? []).map((r) => ({
    id: r.id,
    registrationCode: r.registration_code,
    fullName: r.full_name,
    phone: r.phone,
    email: r.email,
    district: r.district,
    sector: r.sector,
    nationalId: r.national_id ?? "",
    feeRwf: r.fee_rwf,
    paymentMethod: r.payment_method ?? "mtn_momo",
    paymentStatus: r.payment_status,
    paymentReference: r.payment_reference ?? "",
    soapCompleted: r.soap_completed,
    mushroomCompleted: r.mushroom_completed,
    juiceCompleted: r.juice_completed,
    soapCompletedAt: r.soap_completed_at ?? null,
    mushroomCompletedAt: r.mushroom_completed_at ?? null,
    juiceCompletedAt: r.juice_completed_at ?? null,
    certificateId: r.certificate_id ?? null,
    certificateNumber: r.certificate_number ?? null,
    trainerNotes: r.trainer_notes ?? "",
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  })) : null;
  const certificates = !certRes.error ? (certRes.data ?? []).map((r) => ({
    id: r.id,
    certificateNumber: r.certificate_number,
    registrationId: r.registration_id,
    participantName: r.participant_name,
    phone: r.phone,
    email: r.email ?? "",
    district: r.district,
    completedPrograms: r.completed_programs ?? [],
    issuedAt: r.issued_at,
    issuedBy: r.issued_by,
    status: r.status,
    revokedReason: r.revoked_reason ?? ""
  })) : null;
  const groupMediaPrograms = !groupMediaRes.error ? (groupMediaRes.data ?? []).map((r) => ({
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
    publishedAt: r.published_at ?? "",
    createdAt: r.created_at
  })) : null;
  const groupActivities = !groupActRes.error ? (groupActRes.data ?? []).map((r) => ({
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
    createdAt: r.created_at
  })) : null;
  const galleryItems = !galleryRes.error ? (galleryRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    caption: r.caption,
    category: r.category,
    mediaType: r.media_type,
    mediaUrl: r.media_url,
    thumbnailUrl: r.thumbnail_url,
    eventDate: r.event_date,
    status: r.status,
    createdAt: r.created_at
  })) : null;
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
    trainingPrograms: trainingPrograms && trainingPrograms.length > 0 ? trainingPrograms : fallbackInitial.trainingPrograms,
    trainingSchedules: trainingSchedules && trainingSchedules.length > 0 ? trainingSchedules : fallbackInitial.trainingSchedules,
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
    newsletter
  };
}
async function syncTableById(client, table, rows) {
  if (rows.length > 0) {
    const { error } = await client.from(table).upsert(rows, { onConflict: "id" });
    if (error) throw new Error(`Supabase upsert error on ${table}: ${error.message}`);
  }
  const { data: existingIds, error: listErr } = await client.from(table).select("id");
  if (listErr) throw new Error(`Supabase list error on ${table}: ${listErr.message}`);
  const keepSet = new Set(rows.map((r) => r.id));
  const staleIds = (existingIds ?? []).map((x) => x.id).filter((id) => !keepSet.has(id));
  if (staleIds.length > 0) {
    const { error: delErr } = await client.from(table).delete().in("id", staleIds);
    if (delErr) throw new Error(`Supabase delete error on ${table}: ${delErr.message}`);
  }
}
async function writeStoreToSupabase(data) {
  const client = getSupabaseAdminClient();
  if (!client) return false;
  const ready = await checkSupabaseSchemaReady();
  if (!ready) return false;
  await syncTableById(
    client,
    "ishangi_categories",
    data.categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      sort_order: c.sortOrder
    }))
  );
  await syncTableById(
    client,
    "ishangi_products",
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
      updated_at: p.updatedAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_discount_rules",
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
      priority: r.priority
    }))
  );
  await syncTableById(
    client,
    "ishangi_branches",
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
      created_at: b.createdAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_inventory",
    data.inventory.map((i) => ({
      id: i.id,
      branch_id: i.branchId,
      product_id: i.productId,
      quantity: i.quantity,
      updated_at: i.updatedAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_stock_movements",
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
      created_at: m.createdAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_orders",
    data.orders.map((o) => ({
      id: o.id,
      reference_number: o.referenceNumber,
      customer_name: o.customerName,
      phone: o.phone,
      email: o.email,
      district: o.district,
      sector: o.sector,
      delivery_location: o.deliveryLocation,
      fulfillment_method: o.fulfillmentMethod ?? "delivery",
      customer_type: o.customerType,
      order_type: o.orderType,
      preferred_contact: o.preferredContact,
      branch_id: o.branchId,
      items: o.items,
      subtotal_rwf: o.subtotalRwf,
      total_discount_rwf: o.totalDiscountRwf,
      total_amount_rwf: o.totalAmountRwf,
      status: o.status,
      payment_status: o.paymentStatus ?? "pending",
      notes: o.notes,
      admin_notes: o.adminNotes,
      created_at: o.createdAt,
      updated_at: o.updatedAt
    }))
  );
  const optionalSyncs = [
    syncTableById(
      client,
      "ishangi_doctors",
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
        created_at: d.createdAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_appointments",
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
        updated_at: a.updatedAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_wholesale_partners",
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
        updated_at: w.updatedAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_videos",
      data.videos.map((v) => ({
        id: v.id,
        title: v.title,
        description: v.description,
        category: v.category,
        source_type: v.sourceType,
        video_url: v.videoUrl,
        thumbnail_url: v.thumbnailUrl,
        target_site: v.targetSite ?? "company",
        featured: v.featured,
        status: v.status,
        published_at: v.publishedAt,
        created_at: v.createdAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_news",
      data.news.map((n) => ({
        id: n.id,
        title: n.title,
        summary: n.summary,
        content: n.content,
        category: n.category,
        image_url: n.imageUrl,
        target_site: n.targetSite ?? "company",
        status: n.status,
        published_at: n.publishedAt,
        created_at: n.createdAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_promotions",
      data.promotions.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        discount_text: p.discountText,
        start_date: p.startDate,
        end_date: p.endDate,
        related_product_id: p.relatedProductId ?? null,
        related_service: p.relatedService ?? "",
        announced_by: p.announcedBy ?? "",
        image_url: p.imageUrl,
        target_site: p.targetSite ?? "company",
        status: p.status,
        created_at: p.createdAt,
        updated_at: p.updatedAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_training_programs",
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
        updated_at: tp.updatedAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_training_schedules",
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
        created_at: ts.createdAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_training_registrations",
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
        updated_at: r.updatedAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_certificates",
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
        revoked_reason: c.revokedReason
      }))
    ),
    syncTableById(
      client,
      "ishangi_group_media_programs",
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
        created_at: gm.createdAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_group_activities",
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
        match_teams: ga.matchTeams ?? "",
        match_score: ga.matchScore ?? "",
        participants_info: ga.participantsInfo ?? "",
        winner_info: ga.winnerInfo ?? "",
        cast_info: ga.castInfo ?? "",
        beneficiaries_info: ga.beneficiariesInfo ?? "",
        impact_summary: ga.impactSummary ?? { en: "", rw: "", fr: "" },
        published_status: ga.publishedStatus,
        created_at: ga.createdAt
      }))
    ),
    syncTableById(
      client,
      "ishangi_gallery_items",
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
        created_at: g.createdAt
      }))
    )
  ];
  await Promise.allSettled(optionalSyncs);
  await syncTableById(
    client,
    "ishangi_inquiries",
    data.inquiries.map((inq) => ({
      id: inq.id,
      full_name: inq.fullName,
      phone: inq.phone,
      email: inq.email,
      subject: inq.subject ?? "",
      category: inq.category,
      preferred_response: inq.preferredResponse,
      product_id: inq.productId,
      message: inq.message,
      status: inq.status,
      admin_reply: inq.adminReply,
      created_at: inq.createdAt,
      updated_at: inq.updatedAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_testimonials",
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
      created_at: t.createdAt
    }))
  );
  await client.from("ishangi_site_content").upsert(
    {
      id: "global",
      content: data.siteContent,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    },
    { onConflict: "id" }
  );
  await syncTableById(
    client,
    "ishangi_admin_users",
    data.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone ?? "",
      role: u.role,
      branch_id: u.branchId,
      active: u.active,
      password_hash: u.passwordHash,
      password_salt: u.passwordSalt,
      created_at: u.createdAt,
      last_login_at: u.lastLoginAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_audit_logs",
    data.auditLogs.slice(0, 200).map((l) => ({
      id: l.id,
      actor_id: l.actorId,
      actor_name: l.actorName,
      actor_role: l.actorRole,
      action: l.action,
      entity_type: l.entityType,
      entity_id: l.entityId,
      details: l.details,
      created_at: l.createdAt
    }))
  );
  await syncTableById(
    client,
    "ishangi_newsletter",
    data.newsletter.map((n) => ({
      id: n.id,
      email: n.email,
      language: n.language,
      created_at: n.createdAt
    }))
  );
  return true;
}

// src/server/store.ts
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// src/server/ishangiCatalogSeed.ts
var ISHANGI_CATEGORIES_SEED = [
  {
    id: "cat-herbal-wellness",
    slug: "herbal-wellness",
    name: {
      rw: "Ubuzima Bwiza mu Bimera",
      en: "Herbal Wellness",
      fr: "Bien-\xEAtre par les Plantes"
    },
    description: {
      rw: "Ibinyobwa n\u2019imiti y\u2019ibimera itegurirwa gufasha ubuzima bwa buri munsi.",
      en: "Botanical tonics and liquid formulations prepared for daily natural wellness support.",
      fr: "Toniques botaniques et formulations liquides pr\xE9par\xE9es pour le bien-\xEAtre quotidien."
    },
    sortOrder: 1
  },
  {
    id: "cat-herbal-teas",
    slug: "herbal-teas",
    name: {
      rw: "Icyayi cy\u2019Ibyatsi",
      en: "Herbal Teas",
      fr: "Tisanes & Infusions"
    },
    description: {
      rw: "Icyayi gitunganyijwe mu mababi y\u2019ibimera byatoranyijwe.",
      en: "Whole-leaf dried botanical infusions crafted from selected Rwandan and regional herbs.",
      fr: "Infusions de feuilles s\xE9ch\xE9es issues de plantes s\xE9lectionn\xE9es au Rwanda et dans la r\xE9gion."
    },
    sortOrder: 2
  },
  {
    id: "cat-natural-oils",
    slug: "natural-oils",
    name: {
      rw: "Amavuta y\u2019Umwimerere",
      en: "Natural Oils",
      fr: "Huiles Naturelles"
    },
    description: {
      rw: "Amavuta y\u2019ibimera y\u2019umwimerere yo kwisiga no kuruhura umubiri.",
      en: "Concentrated botanical and aromatic oil blends for external wellness and relaxation care.",
      fr: "M\xE9langes d\u2019huiles botaniques concentr\xE9es pour les soins externes et la relaxation."
    },
    sortOrder: 3
  },
  {
    id: "cat-herbal-supplements",
    slug: "herbal-supplements",
    name: {
      rw: "Inyongeramirire z\u2019Ibyatsi",
      en: "Herbal Supplements",
      fr: "Compl\xE9ments \xE0 Base de Plantes"
    },
    description: {
      rw: "Inyongeramirire z\u2019ibimera zikungahaye ku intungamubiri zifasha umubiri.",
      en: "Botanical powders, capsules, and concentrated supplements designed for balanced wellness.",
      fr: "Poudres v\xE9g\xE9tales, g\xE9lules et compl\xE9ments botaniques con\xE7us pour l\u2019\xE9quilibre du corps."
    },
    sortOrder: 4
  },
  {
    id: "cat-traditional-herbal",
    slug: "traditional-herbal-products",
    name: {
      rw: "Imiti Gakondo y\u2019Ibimera",
      en: "Traditional Herbal Products",
      fr: "Produits Botaniques Traditionnels"
    },
    description: {
      rw: "Ibimera gakondo biteguwe mu buryo bunoze kandi bufite isuku.",
      en: "Heritage Rwandan botanical preparations packaged with modern hygiene and labeling standards.",
      fr: "Pr\xE9parations botaniques rwandaises conditionn\xE9es selon des normes d\u2019hygi\xE8ne modernes."
    },
    sortOrder: 5
  },
  {
    id: "cat-general-wellness",
    slug: "general-wellness",
    name: {
      rw: "Ubuzima Rusange",
      en: "General Wellness",
      fr: "Bien-\xEAtre G\xE9n\xE9ral"
    },
    description: {
      rw: "Ibikoresho by\u2019ubuzima rusange bigenewe imiryango n\u2019abaranguzi.",
      en: "Everyday natural care essentials for households, clinics, and wholesale partners.",
      fr: "Essentiels naturels quotidiens pour les foyers et nos partenaires distributeurs."
    },
    sortOrder: 6
  },
  {
    id: "cat-pain-relief",
    slug: "pain-relief",
    name: {
      rw: "Kugabanya Ububabare & Umuriro",
      en: "Pain Relief",
      fr: "Antidouleurs & Fi\xE8vre"
    },
    description: {
      rw: "Imiti igabanya umutwe, ububabare bw\u2019umubiri, ububyimbirwe n\u2019umuriro.",
      en: "Over-the-counter and prescription analgesics and fever relief treatments.",
      fr: "Analg\xE9siques et antipyr\xE9tiques pour soulager la douleur et la fi\xE8vre."
    },
    sortOrder: 7
  },
  {
    id: "cat-vitamins-supplements",
    slug: "vitamins-supplements",
    name: {
      rw: "Vitamini & Inyunganirimirire",
      en: "Vitamins & Supplements",
      fr: "Vitamines & Compl\xE9ments"
    },
    description: {
      rw: "Vitamini zongera ubudahangarwa bw\u2019umubiri n\u2019imbaraga za buri munsi.",
      en: "Essential vitamins, antioxidants, and nutritional supplements for daily resilience.",
      fr: "Vitamines essentielles, antioxydants et compl\xE9ments nutritionnels quotidiens."
    },
    sortOrder: 8
  },
  {
    id: "cat-cold-flu",
    slug: "cold-flu",
    name: {
      rw: "Ibicurane & Inkorora",
      en: "Cold & Flu",
      fr: "Rhume & Grippe"
    },
    description: {
      rw: "Imiti n\u2019ibikoresho birinda kandi bigafasha ku bicurane, inkorora n\u2019imyuka mibi.",
      en: "Respiratory protection masks, cold care, and prescribed infection treatments.",
      fr: "Masques m\xE9dicaux, soins contre le rhume et traitements respiratoires."
    },
    sortOrder: 9
  },
  {
    id: "cat-first-aid",
    slug: "first-aid",
    name: {
      rw: "Ubutabazi bw\u2019Ibanze",
      en: "First Aid",
      fr: "Premiers Secours"
    },
    description: {
      rw: "Imiti yoza ibisebe, isukura ahakomeretse n\u2019ibikoresho by\u2019ubutabazi bw\u2019ibanze.",
      en: "Antiseptic solutions, wound care supplies, and home emergency essentials.",
      fr: "Solutions antiseptiques, soins des plaies et mat\xE9riel de premiers secours."
    },
    sortOrder: 10
  },
  {
    id: "cat-skin-care",
    slug: "skin-care",
    name: {
      rw: "Kwita ku Ruhu",
      en: "Skin Care",
      fr: "Soins de la Peau"
    },
    description: {
      rw: "Amavuta y\u2019ubuvuzi arinda kandi akomora uruhu rwakomeretse cyangwa rwumagaye.",
      en: "Dermatological soothing creams and protective topical skin formulations.",
      fr: "Cr\xE8mes dermatologiques apaisantes et soins protecteurs pour la peau."
    },
    sortOrder: 11
  },
  {
    id: "cat-digestive-health",
    slug: "digestive-health",
    name: {
      rw: "Ubuzima bw\u2019Igifu & Amara",
      en: "Digestive Health",
      fr: "Sant\xE9 Digestive"
    },
    description: {
      rw: "Amashashi yongera amazi n\u2019umunyu mu mubiri n\u2019imiti ifasha igogora.",
      en: "Oral rehydration salts and digestive balance treatments for adults and children.",
      fr: "Sels de r\xE9hydratation orale et solutions pour l\u2019\xE9quilibre digestif."
    },
    sortOrder: 12
  },
  {
    id: "cat-medical-equipment",
    slug: "medical-equipment",
    name: {
      rw: "Ibikoresho by\u2019Ubuvuzi",
      en: "Medical Equipment",
      fr: "\xC9quipement M\xE9dical"
    },
    description: {
      rw: "Ibipimo by\u2019ubushyuhe n\u2019ibindi bikoresho byizewe mu rugo no kwa muganga.",
      en: "Digital thermometers and reliable home and clinic diagnostic devices.",
      fr: "Thermom\xE8tres num\xE9riques et appareils de mesure m\xE9dicale fiables."
    },
    sortOrder: 13
  },
  {
    id: "cat-personal-care",
    slug: "personal-care",
    name: {
      rw: "Isuku y\u2019Umubiri",
      en: "Personal Care",
      fr: "Hygi\xE8ne Personnelle"
    },
    description: {
      rw: "Imiti yo gusukura intoki no kwirinda mikorobe mu rugo no mu ngendo.",
      en: "Daily hygiene sanitizers and protective personal care essentials.",
      fr: "Gels antiseptiques pour les mains et produits d\u2019hygi\xE8ne quotidienne."
    },
    sortOrder: 14
  }
];
function buildIshangiCatalogSeed(now, branchId) {
  const entries = [
    // Page 1: SINNAMON from ISHANGI
    {
      initialStock: 80,
      product: {
        id: "prod-ishangi-sinnamon",
        slug: "sinnamon-from-ishangi",
        sku: "ISH-HW-007",
        name: {
          rw: "Sinamoni",
          en: "Sinamoni",
          fr: "Sinamoni"
        },
        categoryId: "cat-herbal-wellness",
        shortSummary: {
          rw: "Uko bigaragara muri broshire, ni inyunganirimirire ya 300ml ikoze mu bimera by\u2019iwacu (Giseng, Nem, Tangawise, Shubilli, Tongkat, Cappuccino) igenewe abasaza, abagabo bagira umunaniro, abana bato, abagira isereri n\u2019ababuze app\xE9tit.",
          en: "According to the product brochure, this 300ml herbal food supplement is made from local herbs (Giseng, Nem, Tangawise, Shubilli, Tongkat, Cappuccino) with no foreign industrial ingredients, noted for seniors, fatigued men, young children, dizziness, and appetite support.",
          fr: "Selon la brochure, ce compl\xE9ment alimentaire de 300ml est pr\xE9par\xE9 \xE0 base de plantes locales (Giseng, Nem, Tangawise, Shubilli, Tongkat, Cappuccino) sans ingr\xE9dients industriels \xE9trangers, destin\xE9 aux personnes \xE2g\xE9es, aux hommes fatigu\xE9s, aux enfants et en cas de vertiges ou perte d\u2019app\xE9tit."
        },
        description: {
          rw: 'SINNAMON from ISHANGI ("N\u2019IGISUBIZO CY\u2019UMURYANGO", 300ml) ni inyunganirimirire ivugwa muri broshire ko ikoze mu bimera by\u2019iwacu nka Giseng, Nem, Tangawise, Shubilli, Tongkat na Cappuccino kandi nta bikoresho byo mu nganda z\u2019amahanga birimo. Broshire ivuga kandi ko ari nziza ku basaza n\u2019abacyecuru, ku bagabo bakunda kugira umunaniro, ku bana bato bakunda guhindurwa cyane no ku bagira isereri no kubura app\xE9tit, ikanasobanura akamaro ka Calcium, Fer (Fe) na Zinc (Zi).',
          en: 'SINNAMON from ISHANGI ("N\u2019IGISUBIZO CY\u2019UMURYANGO", 300ml Food Supplement) is described in the product brochure as prepared from local herbs without foreign industrial ingredients. The brochure notes it for elderly men and women, men experiencing fatigue, young children, dizziness, and loss of appetite, and includes nutritional information on Calcium, Iron (Fe), and Zinc (Zn).',
          fr: "SINNAMON from ISHANGI (compl\xE9ment alimentaire 300ml) est d\xE9crit dans la brochure comme \xE9labor\xE9 \xE0 partir de plantes locales sans ingr\xE9dients industriels \xE9trangers. La brochure le mentionne pour les seniors, les hommes fatigu\xE9s, les jeunes enfants, les vertiges et la perte d\u2019app\xE9tit, avec des notes nutritionnelles sur le Calcium, le Fer (Fe) et le Zinc (Zn)."
        },
        medicalUse: {
          rw: "Isereri, kubura app\xE9tit, umunaniro, abana bato n\u2019abakuze (uko bigaragara muri broshire).",
          en: "Dizziness, appetite, fatigue, and family wellness support (per brochure).",
          fr: "Vertiges, app\xE9tit, fatigue et soutien familial (selon la brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "Icupa rya 300ml",
          en: "300ml bottle",
          fr: "Flacon de 300ml"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "Giseng, Nem, Tangawise, Shubilli, Tongkat, Cappuccino (broshire ivuga kandi imikorere ya Calcium, Fe na Zi).",
          en: "Giseng, Nem, Tangawise, Shubilli, Tongkat, Cappuccino (brochure also notes Calcium, Fe, and Zi mineral functions).",
          fr: "Giseng, Nem, Tangawise, Shubilli, Tongkat, Cappuccino (la brochure mentionne aussi Calcium, Fe et Zi)."
        },
        usageInfo: {
          rw: "Umukuru: utuyiko 4-4-4 ku munsi. Umwana kuva ku myaka 7\u201315: anywa 2-2-2 ku munsi. Imyaka 2\u20136: anywa 1-1-1=3 ku munsi.",
          en: "Adults: 4 teaspoons three times daily (4-4-4). Ages 7\u201315: 2-2-2 daily. Ages 2\u20136: 1-1-1 = 3 daily.",
          fr: "Adultes : 4 cuill\xE8res \xE0 caf\xE9 3 fois/jour (4-4-4). 7\u201315 ans : 2-2-2/jour. 2\u20136 ans : 1-1-1 = 3/jour."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD \u2014 Ruhango office",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 1)",
        warnings: {
          rw: "Koresha ukurikije igipimo cy\u2019imyaka yagenwe. ISHANGI itanga amahugurwa ku buntu ku bashaka kumenya uko ikoreshwa.",
          en: "Follow age-based serving recommendations. Guidance on dosage and usage is offered by ISHANGI COMPANY LTD.",
          fr: "Respecter les doses par \xE2ge. Conseils d\u2019utilisation propos\xE9s par ISHANGI COMPANY LTD."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba.",
          en: "Keep tightly closed in a cool, dry place.",
          fr: "Conserver bien ferm\xE9 dans un endroit frais et sec."
        },
        images: ["/assets/pdf-products/page-01.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 2: ISHANGI PRODUCTS [Name Unclear - Needs Review]
    {
      initialStock: 65,
      product: {
        id: "prod-ishangi-balanced-care",
        slug: "ishangi-balanced-care-formula",
        sku: "ISH-HS-006",
        name: {
          rw: "Ishangi Product",
          en: "Ishangi Product",
          fr: "Ishangi Product"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml), ni inyunganirimirire ivugwa ku misemburo ikora nabi, imyororokere, imyanda yo mu ruhago n\u2019impyiko, umugongo, umunaniro, kubura ibitotsi, gususumira no kwibagirwa.",
          en: "According to the product brochure (300ml Food Supplement), described for hormonal imbalance, reproductive and bladder/kidney waste support, back and fatigue relief, sleep comfort, ringing ears, joint discomfort, and stomach/pancreas wellness.",
          fr: "Selon la brochure (compl\xE9ment alimentaire 300ml), d\xE9crit pour l\u2019\xE9quilibre hormonal, le confort reproductif, r\xE9nal et v\xE9sical, le dos, la fatigue, le sommeil, les articulations et l\u2019estomac."
        },
        description: {
          rw: 'Broshire ya ISHANGI PRODUCTS ("Ibimera n\u2019Umwami w\u2019imbaraga uhindura ubuzima bwawe", 300ml) ivuga ko iyi nyunganirimirire ifasha ku misemburo ikora nabi, ibibazo by\u2019imyororokere, gukura imyanda mu ruhago no mu mpyiko, umunaniro, kubura ibitotsi, gusamira mu matwi, guhekenwa ingingo, gususumira, igifu n\u2019urwagashya. Ibimera bigize uyu muti ntibigaragara mu nyandiko ya paji.',
          en: 'Listed under the header "ISHANGI PRODUCTS" (300ml Food Supplement), this brochure page describes support for hormonal imbalance, reproductive health, bladder and kidney waste clearance, fatigue, sleep issues, ringing ears, joint discomfort, trembling, and stomach/pancreas wellness. Specific herb ingredients are not itemized on this page.',
          fr: "Pr\xE9sent\xE9 sous l\u2019intitul\xE9 \xAB ISHANGI PRODUCTS \xBB (compl\xE9ment alimentaire 300ml), ce document d\xE9crit un soutien pour les d\xE9s\xE9quilibres hormonaux, les reins et la vessie, la fatigue, le sommeil, les articulations et la sph\xE8re digestive. Les ingr\xE9dients pr\xE9cis ne figurent pas sur la page."
        },
        medicalUse: {
          rw: "Imisemburo, impyiko, uruhago, umugongo, ingingo, umunaniro n\u2019igifu (uko bigaragara muri broshire).",
          en: "Hormonal, kidney/bladder, joint, fatigue, and digestive support (per brochure).",
          fr: "\xC9quilibre hormonal, reins/vessie, articulations, fatigue et digestion (selon brochure)."
        },
        retailPriceRwf: 9500,
        wholesalePriceRwf: 7e3,
        packaging: {
          rw: "Icupa rya 300ml",
          en: "300ml",
          fr: "300ml"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Umukuru: ibiyiko 3-3-3=9 ku munsi. Imyaka 7\u201315: birebwa na muganga. Koresha ku rugero wahawe na muganga wibuke kunywa amazi.",
          en: "Adults: 3-3-3 = 9 spoons daily. Ages 7\u201315: per doctor guidance. Use at the dose given by your doctor and remember to drink water.",
          fr: "Adultes : 3-3-3 = 9 cuill\xE8res par jour. 7\u201315 ans : selon avis m\xE9dical. Respecter la dose recommand\xE9e et boire de l\u2019eau."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD \u2014 Ruhango office",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 2 \u2014 Title Unclear)",
        warnings: {
          rw: "Mu gihe cy\u2019ibyumweru 3, kwirinda inzoga, itabi, ibinure, ikivuguto, amasukari yo mu nganda, ibiryo bitera ubumara no kugabanya amagi.",
          en: "Advises avoiding alcohol, tobacco, heavy fats, fermented milk, industrial sugars, toxic foods, and minimizing eggs for 3 weeks.",
          fr: "Pendant 3 semaines : \xE9viter alcool, tabac, graisses lourdes, lait ferment\xE9, sucres industriels et r\xE9duire les \u0153ufs."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba.",
          en: "Store in a cool, dry place out of reach of children.",
          fr: "Conserver dans un endroit frais et sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-02.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 3: INEZA from ISHANGI
    {
      initialStock: 75,
      product: {
        id: "prod-ishangi-ineza",
        slug: "ineza-from-ishangi",
        sku: "ISH-HW-008",
        name: {
          rw: "Ineza",
          en: "Ineza",
          fr: "Ineza"
        },
        categoryId: "cat-herbal-wellness",
        shortSummary: {
          rw: 'Uko bigaragara muri broshire, ni inyunganirimirire ya 300ml ikorerwa mu Rwanda ("Ikimera gitangaje") ivugwa ku mihango iryana, kuringaniza imisemburo, umuvuduko w\u2019amaraso, umutima, impyiko, umwijima, kolesteroli n\u2019ubudahangarwa.',
          en: 'Made in Rwanda 300ml Food Supplement ("Ikimera gitangaje"). According to the brochure, described for menstrual comfort, uterine and hormonal balance, cardiovascular wellness, normal cholesterol & triglycerides, mental clarity, and immune rebuilding.',
          fr: "Compl\xE9ment alimentaire de 300ml fabriqu\xE9 au Rwanda. Selon la brochure, d\xE9crit pour le confort menstruel, l\u2019\xE9quilibre hormonal, la sant\xE9 cardiovasculaire, le cholest\xE9rol normal, la clart\xE9 mentale et l\u2019immunit\xE9."
        },
        description: {
          rw: "INEZA from ISHANGI (300ml, Made in Rwanda) ni inyunganirimirire ivugwa muri broshire ko ifasha ku mihango iryana, kuringaniza imisemburo yabaye myinshi cyangwa micye, kongera ububobere, ibibazo by\u2019umutima, impyiko, umwijima, umuvuduko w\u2019amaraso, gushikama kw\u2019ubwonko n\u2019ubudahangarwa. Ibimera biyigize ntibigaragara mu nyandiko ya paji.",
          en: "INEZA from ISHANGI is a 300ml Made-in-Rwanda Food Supplement. The brochure describes it for painful menstruation, hormonal balance, cardiovascular and blood-fat wellness, normal cholesterol and triglyceride levels, kidney/liver support, mental clarity, and immune rebuilding. Specific ingredients are not listed in the brochure.",
          fr: "INEZA from ISHANGI est un compl\xE9ment alimentaire de 300ml fabriqu\xE9 au Rwanda. La brochure le d\xE9crit pour l\u2019\xE9quilibre menstruel et hormonal, le syst\xE8me cardiovasculaire, le cholest\xE9rol, les reins, le foie et l\u2019immunit\xE9. Les ingr\xE9dients ne sont pas d\xE9taill\xE9s sur la fiche."
        },
        medicalUse: {
          rw: "Imihango iryana, imisemburo, umutima, umuvuduko, kolesteroli n\u2019ubudahangarwa (uko bigaragara muri broshire).",
          en: "Menstrual & hormonal balance, cardiovascular, cholesterol, and immune support (per brochure).",
          fr: "\xC9quilibre menstruel et hormonal, soutien cardiovasculaire et immunitaire (selon brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "Icupa rya 300ml",
          en: "300ml",
          fr: "300ml"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Akayiko gato mu kirahuri cy\u2019amazi ashyushye, igikoma cyangwa icyayi kabiri ku munsi (cyangwa uw\u2019amazi ibiyiko 3-3-3=9 ku munsi). Ntikoreshwa uri mu mihango.",
          en: "One small spoon in a cup of warm water, porridge, or tea twice daily; or 3-3-3 = 9 spoons daily for liquid. Do not take during menstruation.",
          fr: "Une petite cuill\xE8re dans une tasse d\u2019eau ti\xE8de, bouillie ou th\xE9 2 fois/jour (ou 3-3-3 = 9 cuill\xE8res/jour en liquide). Ne pas prendre pendant les r\xE8gles."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD \u2014 Made in Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 3)",
        warnings: {
          rw: "Ntukayinywe mu gihe uri mu mihango. Niba uyikoresheje igahindura igihe cy\u2019imihango baza muganga wawe.",
          en: "Do not take during active menstruation. Consult your doctor if menstrual timing changes.",
          fr: "Ne pas utiliser pendant les menstruations. Consultez un m\xE9decin en cas de modification du cycle."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba.",
          en: "Store in a cool, dry place away from sunlight.",
          fr: "Conserver dans un endroit frais et sec, \xE0 l\u2019abri du soleil."
        },
        images: ["/assets/pdf-products/page-03.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 4: "UMUNYAGASOZI AND RUKOGOTA"
    {
      initialStock: 75,
      product: {
        id: "prod-ishangi-umunyagasozi-rukogota",
        slug: "umunyagasozi-and-rukogota",
        sku: "ISH-TH-004",
        name: {
          rw: "Umunyagasozi",
          en: "Umunyagasozi",
          fr: "Umunyagasozi"
        },
        categoryId: "cat-traditional-herbal",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml, uruvange rw\u2019ibimera 4 birimo Umunyagasozi na Rukogota), ni inyunganirimirire ivugwa ku bwonko, imitsi, ibibazo by\u2019igifu n\u2019amara, kurinda umutima, kugabanya umunaniro no kongera ubudahangarwa.",
          en: "According to the product brochure, a 300ml four-herb blend including Umunyagasozi and Rukogota (also noted as powder) described for relieving hectic-lifestyle stress, nervous wellness, gastrointestinal support, cardiovascular protection, and immunity.",
          fr: "Selon la brochure, m\xE9lange de quatre plantes dont Umunyagasozi et Rukogota (300ml, aussi en poudre) d\xE9crit pour le soulagement du stress, le calme nerveux, le soutien gastro-intestinal, cardiovasculaire et immunitaire."
        },
        description: {
          rw: '"UMUNYAGASOZI AND RUKOGOTA" (300ml, "Akira umusanzu ku buzima") ni inyunganirimirire ivugwa muri broshire ko ari uruvange rw\u2019ibimera bine harimo Umunyagasozi na Rukogota, ikaboneka ari amazi cyangwa ifu. Broshire ivuga ko ikoreshwa ku bibazo bifata ubwonko, imitsi, umugongo n\u2019amara, igafasha umutima, ubudahangarwa n\u2019umunaniro.',
          en: '"UMUNYAGASOZI AND RUKOGOTA" (300ml Food Supplement) is described in the brochure as a blend of four herbs including Umunyagasozi and Rukogota, available in liquid or powder form, noted to relieve stress from hectic lifestyles, support nervous balance, against gastrointestinal issues, cardiovascular protection, and immune vitality.',
          fr: "\xAB UMUNYAGASOZI AND RUKOGOTA \xBB (300ml) est d\xE9crit dans la brochure comme une synergie de quatre plantes incluant Umunyagasozi et Rukogota (liquide ou poudre) pour r\xE9duire le stress, soutenir la sph\xE8re nerveuse, digestive, cardiovasculaire et immunitaire."
        },
        medicalUse: {
          rw: "Ubwonko, umunaniro, igifu n\u2019amara, umutima n\u2019ubudahangarwa (uko bigaragara muri broshire).",
          en: "Stress calm, nervous wellness, gastrointestinal, cardiovascular, and immune support (per brochure).",
          fr: "Gestion du stress, \xE9quilibre nerveux, digestion, c\u0153ur et immunit\xE9 (selon brochure)."
        },
        retailPriceRwf: 8500,
        wholesalePriceRwf: 6e3,
        packaging: {
          rw: "300ml (cyangwa ifu)",
          en: "300ml (powder or liquid)",
          fr: "300ml (poudre ou liquide)"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "Umunyagasozi, Rukogota (uruvange rw\u2019ibimera bine).",
          en: "Umunyagasozi, Rukogota (blend of 4 herbs; other two not named on brochure).",
          fr: "Umunyagasozi, Rukogota (m\xE9lange de 4 plantes)."
        },
        usageInfo: {
          rw: "Amazi: umukuru ibiyiko 4-4-4=12 ku munsi; imyaka 7\u201313: 2-2=6; imyaka 3\u20136: 1-1-1=3; imyaka 1\u20132: 1-1=2. Ifu: ikiyiko 1 mu mazi ashyushye ikirahure cyangwa kuvanga mu mavuta yo kwisiga.",
          en: "Liquid: Adults 4-4-4=12 spoons/day; ages 7\u201313: 2-2=6; ages 3\u20136: 1-1-1=3; ages 1\u20132: 1-1=2. Powder: 1 spoon daily in warm water glass or blended into oil for body massage.",
          fr: "Liquide : Adultes 4-4-4=12/jour ; 7\u201313 ans : 2-2=6 ; 3\u20136 ans : 1-1-1=3 ; 1\u20132 ans : 1-1=2. Poudre : 1 cuill\xE8re par jour dans un verre d\u2019eau ti\xE8de ou m\xE9lang\xE9e \xE0 une huile corporelle."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 4)",
        warnings: {
          rw: "Koresha ukurikije igipimo cy\u2019imyaka yagenwe.",
          en: "Follow age-appropriate servings shown on the brochure.",
          fr: "Respecter les doses selon l\u2019\xE2ge indiqu\xE9es sur la brochure."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse hatagera izuba kandi kure y\u2019abana.",
          en: "Keep sealed in a cool, dry place away from sunlight and children.",
          fr: "Conserver ferm\xE9 au frais et au sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-04.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 5: LIONS SLAGHTER from ISHANGI
    {
      initialStock: 60,
      product: {
        id: "prod-ishangi-lions-slaughter",
        slug: "lions-slaughter-from-ishangi",
        sku: "ISH-HS-014",
        name: {
          rw: "Lion Seragati",
          en: "Lion Seragati",
          fr: "Lion Seragati"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml), ni inyunganirimirire y\u2019ibimera 6 irimo Tangawise, Shubilli, Karungu na Giseng ivugwa ku gusukura ubumara mu mubiri, igifu, umwijima, porositate, app\xE9tit no kugabanya ibiro.",
          en: "According to the product brochure, a 300ml six-herb supplement featuring Tangawise, Shubilli, Karungu, and Giseng (also noted in tablets) described for detoxification, weight control, appetite/digestion, liver & stomach mucosa care, and prostate wellness.",
          fr: "Selon la brochure, compl\xE9ment de 300ml aux six plantes dont Tangawise, Shubilli, Karungu et Giseng (aussi en comprim\xE9s) d\xE9crit pour la d\xE9toxification, la gestion du poids, la digestion, le foie et la prostate."
        },
        description: {
          rw: "LIONS SLAGHTER from ISHANGI (300ml, amazi n\u2019ibinini) ivugwa muri broshire ko ikozwe mu bimera 6 birimo Tangawise, Shubilli, Karungu na Giseng. Broshire iyivuga ku kuvana ubumara mu mubiri no ku mwijima, kugabanya ibiro birenze, gusana agahu k\u2019igifu, app\xE9tit, imitsi, umuvuduko na porositate. Ntabwo yemerewe umugore utwite.",
          en: "LIONS SLAGHTER from ISHANGI (300ml Food Supplement, liquid and tablets) is described in the brochure as a blend of six herbs including Tangawise, Shubilli, Karungu, and Giseng for detoxification, gastrointestinal comfort, stomach mucosa support, weight balance, liver care, and prostate wellness. Not for pregnant women.",
          fr: "LIONS SLAGHTER from ISHANGI (300ml, liquide et comprim\xE9s) est d\xE9crit dans la brochure comme un m\xE9lange de six plantes dont Tangawise, Shubilli, Karungu et Giseng pour la d\xE9toxification, l\u2019estomac, le foie, la gestion du poids et la prostate. Contre-indiqu\xE9 chez la femme enceinte."
        },
        medicalUse: {
          rw: "Gusukura ubumara, igifu, umwijima, porositate, app\xE9tit n\u2019ibiro (uko bigaragara muri broshire).",
          en: "Detoxification, digestive/stomach mucosa, liver, prostate, and weight wellness (per brochure).",
          fr: "D\xE9toxification, confort gastrique, foie, prostate et contr\xF4le du poids (selon brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "300ml (amazi cyangwa ibinini)",
          en: "300ml (liquid or tablets)",
          fr: "300ml (liquide ou comprim\xE9s)"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "Uruvange rw\u2019ibimera 6 birimo Tangawise, Shubilli, Karungu, Giseng.",
          en: "Blend of 6 herbs including Tangawise, Shubilli, Karungu, Giseng.",
          fr: "M\xE9lange de 6 plantes incluant Tangawise, Shubilli, Karungu, Giseng."
        },
        usageInfo: {
          rw: "Umukuru: ibiyiko 4-4-4 ku munsi (ibinini 1-1-1=3). Imyaka 7\u201314: 2-2-2=6 (ibinini 1-1=2). Imyaka 3\u20136: 2-2=4 (ikinini 1).",
          en: "Liquid: Adults 4-4-4 spoons/day; ages 7\u201314: 2-2-2 (6/day); ages 3\u20136: 2-2 (4/day). Tablets: Adults 1-1-1 (3/day); ages 7\u201314: 1-1 (2/day); ages 3\u20136: 1/day.",
          fr: "Liquide : Adultes 4-4-4/jour ; 7\u201314 ans : 2-2-2 (6/jour) ; 3\u20136 ans : 2-2 (4/jour). Comprim\xE9s : Adultes 1-1-1 (3) ; 7\u201314 ans : 1-1 (2) ; 3\u20136 ans : 1."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 5)",
        warnings: {
          rw: "ICYITONDERWA: Umugore utwite ntawunwa.",
          en: "WARNING: Not for pregnant women (Umugore utwite ntawunwa).",
          fr: "AVERTISSEMENT : Interdit aux femmes enceintes."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba n\u2019abana.",
          en: "Store in a cool, dry place away from sunlight and children.",
          fr: "Conserver au frais et au sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-05.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 6: HABTU NEM AND MUKOROKOMBE
    {
      initialStock: 80,
      product: {
        id: "prod-ishangi-habtu-nem",
        slug: "habtu-nem-and-mukorokombe",
        sku: "ISH-TH-012",
        name: {
          rw: "Habatunemu",
          en: "Habatunemu",
          fr: "Habatunemu"
        },
        categoryId: "cat-traditional-herbal",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml), ni inyunganirimirire irimo Zinc, Fer, Calcium, Potassium, Chlorophyll, Vitamin C & B, Magnesium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat na Shubilli ivugwa ku nkorora, igifu, umugongo, isukari no kurinda umutima.",
          en: "According to the brochure, a 300ml mineral and botanical food supplement (also noted in tablets & powder) with Zinc, Fer, Calcium, Potassium, Chlorophyll, Vitamins B & C, Magnesium, and 7 herbs for respiratory, digestive, detoxification, weight, blood-sugar, and cardiovascular support.",
          fr: "Selon la brochure, compl\xE9ment de 300ml riche en min\xE9raux, vitamines B & C et 7 plantes pour le confort respiratoire, digestif, la d\xE9toxification, l\u2019\xE9quilibre glyc\xE9mique et cardiovasculaire."
        },
        description: {
          rw: "HABTU NEM AND MUKOROKOMBE (300ml; haboneka n\u2019ibinini n\u2019ifu) ni inyunganirimirire ikubiyemo imyunyu, vitamini n\u2019ibimera birimo Zinc, Fer, Calcium, Potassium, Chlorophyll, Vitamin C, B, Magnesium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat na Shubilli. Broshire iyivuga ku nkorora, umugongo, hemoroyide, igifu n\u2019amara, kugabanya ibinure n\u2019ibiro, kurinda umutima no kuringaniza isukari. Ntabwo inyobwa n\u2019umugore utwite.",
          en: "HABTU NEM AND MUKOROKOMBE (300ml Food Supplement; tablets and powder also noted) lists Zinc, Iron (Fer), Calcium, Potassium, Chlorophyll, Vitamins C & B, Magnesium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat, and Shubilli. Described in the brochure for cough, gastrointestinal wellness, detoxification, weight control, cardiovascular protection, normal cholesterol/triglycerides, and balanced blood sugar. Not for pregnant women.",
          fr: "HABTU NEM AND MUKOROKOMBE (300ml ; comprim\xE9s et poudre aussi mentionn\xE9s) associe Zinc, Fer, Calcium, Potassium, Chlorophylle, Vitamines C et B, Magn\xE9sium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat et Shubilli pour la toux, la digestion, la d\xE9toxification, la glyc\xE9mie et le c\u0153ur. Interdit pendant la grossesse."
        },
        medicalUse: {
          rw: "Inkorora, igifu n\u2019amara, umugongo, isukari, kolesteroli n\u2019umutima (uko bigaragara muri broshire).",
          en: "Respiratory, gastrointestinal, detoxification, blood-sugar & cardiovascular wellness (per brochure).",
          fr: "Soutien respiratoire, digestif, d\xE9toxification, glyc\xE9mie et c\u0153ur (selon brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "300ml (cyangwa ibinini n\u2019ifu)",
          en: "300ml (tablets & powder also noted)",
          fr: "300ml (comprim\xE9s et poudre mentionn\xE9s)"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "Zinc, Fer, Calcium, Potassium, Chlorophyll, Vitamin C, B, Magnesium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat, Shubilli.",
          en: "Zinc, Fer, Calcium, Potassium, Chlorophyll, Vitamin C, B, Magnesium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat, Shubilli.",
          fr: "Zinc, Fer, Calcium, Potassium, Chlorophylle, Vitamine C, B, Magn\xE9sium, Tangawise, Tungurusum, Rukogota, Nem, Umwiha, Tongkat, Shubilli."
        },
        usageInfo: {
          rw: "Umukuru: ibiyiko 4-4-4=12 ku munsi. Imyaka 7\u201314: 2-2-2=6. Imyaka 3\u20136: 1-1-1=3. Imyaka 1\u20132: 1-1=2. Umugore utwite ntawunywa.",
          en: "Adults: 4-4-4 = 12 spoons/day. Ages 7\u201314: 2-2-2 = 6. Ages 3\u20136: 1-1-1 = 3. Ages 1\u20132: 1-1 = 2. Not for pregnant women.",
          fr: "Adultes : 4-4-4 = 12 cuill\xE8res/jour. 7\u201314 ans : 2-2-2 = 6. 3\u20136 ans : 1-1-1 = 3. 1\u20132 ans : 1-1 = 2. Interdit aux femmes enceintes."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 6)",
        warnings: {
          rw: "ICYITONDERWA: Umugore utwite ntawunywa.",
          en: "WARNING: Do NOT take during pregnancy (Umugore utwite ntawunywa).",
          fr: "AVERTISSEMENT : Ne pas consommer pendant la grossesse."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba n\u2019abana.",
          en: "Store in a cool, dry place out of reach of children.",
          fr: "Conserver au frais et au sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-06.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 7: IBANGA POUDER
    {
      initialStock: 60,
      product: {
        id: "prod-ishangi-ibanga-powder",
        slug: "ibanga-powder",
        sku: "ISH-GW-009",
        name: {
          rw: "IBANGA POUDER",
          en: "IBANGA POUDER",
          fr: "IBANGA POUDER"
        },
        categoryId: "cat-general-wellness",
        shortSummary: {
          rw: "Uko bigaragara muri broshire, ni ifu ikoreshwa mu mazi ashyushye mu kwicaramo ku bagore n\u2019abakobwa ku isuku y\u2019imyanya myibarukiro, nyababyeyi, imihango, nyuma yo kubyara no kuruhuka.",
          en: "According to the product brochure, an external warm-water sitz-bath powder for women\u2019s intimate hygiene, pelvic/menstrual comfort, postpartum soothing, detoxification, and relaxation.",
          fr: "Selon la brochure, poudre externe pour bain de si\xE8ge \xE0 l\u2019eau ti\xE8de destin\xE9e \xE0 l\u2019hygi\xE8ne intime f\xE9minine, au confort menstruel et post-partum, \xE0 la d\xE9toxification et \xE0 la d\xE9tente."
        },
        description: {
          rw: 'IBANGA POUDER ivugwa muri broshire nk\u2019ifu y\u2019ubwiza bw\u2019umwimerere ("IBANGA RY\u2019UBWIZA BW\u2019UMWIMERERE") yagenewe abagore n\u2019abakobwa yo kwicaramo mu mazi ashyushye (ibiyiko 2 muri litiro 5 z\u2019amazi ashyushye iminota 10 kabiri ku munsi; bibaye byiza hiyongeramo cerelli 6). Ingano y\u2019igipfunyika ntiyanditswe muri broshire.',
          en: "IBANGA POUDER is presented in the brochure for women\u2019s external warm-water sitz baths (mix 2 spoons into 5L warm water, optionally adding 6 celery stalks, and sit for 10 minutes twice daily) to support intimate hygiene, pelvic and postpartum comfort, detoxification, and relaxation. Package weight/size is not specified in the PDF.",
          fr: "IBANGA POUDER est pr\xE9sent\xE9e dans la brochure comme une poudre pour bain de si\xE8ge f\xE9minin \xE0 l\u2019eau ti\xE8de (2 cuill\xE8res dans 5L d\u2019eau ti\xE8de, s\u2019asseoir 10 minutes deux fois par jour) pour l\u2019hygi\xE8ne intime, le confort post-partum et la d\xE9tente. Le format n\u2019est pas pr\xE9cis\xE9 dans le PDF."
        },
        medicalUse: {
          rw: "Isuku y\u2019imyanya myibarukiro y\u2019abagore n\u2019abakobwa, nyababyeyi no gutuza (uko bigaragara muri broshire).",
          en: "Women\u2019s intimate sitz-bath hygiene, postpartum and menstrual comfort (per brochure).",
          fr: "Hygi\xE8ne intime f\xE9minine en bain de si\xE8ge, confort post-partum et d\xE9tente (selon brochure)."
        },
        retailPriceRwf: 0,
        wholesalePriceRwf: null,
        packaging: {
          rw: "Ifu yabugenewe",
          en: "Botanical soak powder",
          fr: "Poudre de bain botanique"
        },
        packageSize: "",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Shyira ibiyiko 2 muri litiro 5 z\u2019amazi ashyushye wicaremo iminota 10 kabiri ku munsi (bibaye byiza ufate cerelli 6 uyitekane na ya fu).",
          en: "Mix 2 spoons in 5 liters of warm water (optionally boiled with 6 celery stalks) and soak for 10 minutes twice daily.",
          fr: "Dissoudre 2 cuill\xE8res dans 5 litres d\u2019eau ti\xE8de (\xE9ventuellement avec 6 branches de c\xE9leri) et s\u2019asseoir 10 minutes deux fois par jour."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 7)",
        warnings: {
          rw: "Koresha nk\u2019uko byasobanuwe mu mazi ashyushye. Baza muganga niba utwite cyangwa umaze kubagwa.",
          en: "For external sitz-bath use as directed. Consult a clinician during pregnancy or post-surgery.",
          fr: "Usage externe en bain de si\xE8ge. Demandez conseil en cas de grossesse ou suite op\xE9ratoire."
        },
        storageInstructions: {
          rw: "Funga neza nyuma yo gukoresha ubike ahantu humutse hatagera amazi.",
          en: "Keep lid tightly closed in a cool, dry place away from moisture.",
          fr: "Refermer herm\xE9tiquement et conserver au sec, \xE0 l\u2019abri de l\u2019humidit\xE9."
        },
        images: ["/assets/pdf-products/page-07.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 10,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 8: BLAIN the TOOTH
    {
      initialStock: 110,
      product: {
        id: "prod-ishangi-blain-the-tooth",
        slug: "blain-the-tooth",
        sku: "ISH-GW-005",
        name: {
          rw: "BLAIN the TOOTH",
          en: "BLAIN the TOOTH",
          fr: "BLAIN the TOOTH"
        },
        categoryId: "cat-general-wellness",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml, Made in Rwanda), ni umuti wo koza amenyo n\u2019ishinya ivugwa ku ishinya ibyimba, amenyo acukuka cyangwa ahindura ibara, udusonga mu matwi no kuvana impumuro mbi mu kanwa.",
          en: "Made in Rwanda 300ml oral care preparation. According to the brochure, used for brushing teeth and gums, soothing swollen gums, tooth/ear discomfort, and eliminating bad breath.",
          fr: "Pr\xE9paration bucco-dentaire de 300ml fabriqu\xE9e au Rwanda. Selon la brochure, utilis\xE9e pour nettoyer dents et gencives, apaiser les gencives enfl\xE9es, les douleurs dentaires et \xE9liminer la mauvaise haleine."
        },
        description: {
          rw: "BLAIN the TOOTH (300ml, MADE IN RWANDA) ivugwa muri broshire yo koza amenyo n\u2019imisaya, kurinda ishinya ibyimba, udusonga mu matwi, amenyo acukuka n\u2019ahindura ibara, imitsi ikorana n\u2019ubwonko no kuvana impumuro mbi mu kanwa. Ibimera bigize uyu muti ntibigaragara mu nyandiko ya paji.",
          en: "BLAIN the TOOTH (300ml, Made in Rwanda by ISHANGI COMPANY LTD) is described in the brochure for cleansing teeth and gums, soothing swollen gums, ear/tooth discomfort, sensitive or discolored teeth, and eliminating bad breath. Specific ingredients are not itemized in the PDF.",
          fr: "BLAIN the TOOTH (300ml, Made in Rwanda) est d\xE9crit dans la brochure pour l\u2019hygi\xE8ne des dents et gencives, l\u2019apaisement des gencives gonfl\xE9es et des douleurs d\u2019oreille/dent, et l\u2019\xE9limination de la mauvaise haleine. Les ingr\xE9dients ne sont pas d\xE9taill\xE9s sur la fiche."
        },
        medicalUse: {
          rw: "Isuku y\u2019amenyo n\u2019ishinya, udusonga mu matwi n\u2019impumuro nziza mu kanwa (uko bigaragara muri broshire).",
          en: "Oral hygiene, gum & tooth care, and fresh breath support (per brochure).",
          fr: "Hygi\xE8ne dentaire, soin des gencives et haleine fra\xEEche (selon brochure)."
        },
        retailPriceRwf: 0,
        wholesalePriceRwf: null,
        packaging: {
          rw: "Icupa rya 300ml",
          en: "300ml",
          fr: "300ml"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Koza ukoresheje uburoso bworoshye gatatu ku munsi uwujundike iminota 5 mu minsi 3 ya mbere; nyuma ukoze 2 ku munsi umaze kurya. Woze no mu matwi neza.",
          en: "Brush softly 3 times daily holding in mouth for 5 minutes for 3 days, then brush twice daily after meals; also cleanse ears gently.",
          fr: "Brosser doucement 3 fois/jour en gardant 5 minutes pendant 3 jours, puis 2 fois/jour apr\xE8s les repas."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 8)",
        warnings: {
          rw: "Ntimuwumire. Ibuka koza umaze kurya.",
          en: "Do not swallow. Remember to brush after meals.",
          fr: "Ne pas avaler. Pensez \xE0 vous brosser les dents apr\xE8s les repas."
        },
        storageInstructions: {
          rw: "Funga neza nyuma yo gukoresha ubike ahantu hafutse.",
          en: "Close cap tightly after use and store in a cool, dry place.",
          fr: "Bien refermer apr\xE8s utilisation et conserver au frais et au sec."
        },
        images: ["/assets/pdf-products/page-08.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 15,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 9: Giseng from Ishangi
    {
      initialStock: 70,
      product: {
        id: "prod-ishangi-giseng",
        slug: "giseng-from-ishangi",
        sku: "ISH-HS-015",
        name: {
          rw: "Gisenge CPS",
          en: "Gisenge CPS",
          fr: "Gisenge CPS"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (150 gr), ni inyunganirimirire irimo Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate na Sodium Benzuat ivugwa ku kuruhura ubwonko, isukari, umuvuduko, ubuhumekero, impyiko, igifu n\u2019imbaraga.",
          en: "According to the brochure, a 150 gr food supplement (also noted in tablets) containing Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate, and Sodium Benzuat, described for mental relaxation, blood sugar & circulation wellness, respiratory & kidney support, digestion, and adult vitality.",
          fr: "Selon la brochure, compl\xE9ment de 150 gr (aussi en comprim\xE9s) \xE0 base de Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate et Sodium Benzuat pour la d\xE9tente c\xE9r\xE9brale, la glyc\xE9mie, la respiration, les reins, la digestion et le tonus."
        },
        description: {
          rw: "Giseng from Ishangi (150 gr Food Supplement; haboneka n\u2019ibinini) ivugwa muri broshire ko irimo Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate na Sodium Benzuat. Ikoreshwa ku ndwara z\u2019ubwonko no kuburuhura ku bakunda gusoma cyane, diyabete, umuvuduko w\u2019amaraso, ubuhumekero, impyiko, urwagashya, ibisebe byo mu gifu, umunaniro n\u2019imbaraga.",
          en: "Giseng from Ishangi (150 gr; tablet form also mentioned) lists Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate, and Sodium Benzuat on the brochure. Described for brain relaxation for heavy readers, blood-sugar and circulation support, respiratory and kidney wellness, stomach comfort, fatigue recovery, and adult vitality.",
          fr: "Giseng from Ishangi (150 gr ; comprim\xE9s \xE9galement mentionn\xE9s) indique : Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate, Sodium Benzuat. D\xE9crit pour la relaxation c\xE9r\xE9brale, l\u2019\xE9quilibre glyc\xE9mique, la respiration, les reins, l\u2019estomac et la r\xE9cup\xE9ration contre la fatigue."
        },
        medicalUse: {
          rw: "Kuruhura ubwonko, isukari, umuvuduko, ubuhumekero, impyiko, igifu n\u2019umunaniro (uko bigaragara muri broshire).",
          en: "Mental relaxation, blood-sugar, respiratory, kidney, stomach & anti-fatigue support (per brochure).",
          fr: "D\xE9tente c\xE9r\xE9brale, glyc\xE9mie, respiration, reins, estomac et fatigue (selon brochure)."
        },
        retailPriceRwf: 3e4,
        wholesalePriceRwf: 26e3,
        packaging: {
          rw: "150 gr (haboneka n\u2019ibinini)",
          en: "150 gr (tablets also noted)",
          fr: "150 gr (comprim\xE9s mentionn\xE9s)"
        },
        packageSize: "150 gr",
        ingredients: {
          rw: "Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate, Sodium Benzuat.",
          en: "Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate, Sodium Benzuat.",
          fr: "Tongkat, karungu, giseng, Nem, sinamon, strick acid, potatium Sorbate, Sodium Benzuat."
        },
        usageInfo: {
          rw: "Akayiko gato mu kirahure cy\u2019amazi ashyushye 200ml, icyayi cyangwa igikoma kabiri ku munsi (cyangwa ibinini).",
          en: "One small spoon in 200ml warm water, tea, or porridge twice daily (tablets also available).",
          fr: "Une petite cuill\xE8re dans 200ml d\u2019eau ti\xE8de, de th\xE9 ou de bouillie deux fois par jour."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 9)",
        warnings: {
          rw: "Ntukarenze igipimo cyateganijwe. Baza muganga mbere yo gukoresha niba utwite cyangwa ufata indi miti.",
          en: "Do not exceed recommended serving. Consult a doctor before use if pregnant or under treatment.",
          fr: "Ne pas d\xE9passer la dose recommand\xE9e. Consultez un m\xE9decin en cas de grossesse ou de traitement."
        },
        storageInstructions: {
          rw: "Funga neza nyuma yo gukoresha ubike ahantu humutse hatagera izuba.",
          en: "Keep tightly sealed in a cool, dry place.",
          fr: "Refermer herm\xE9tiquement et conserver au frais et au sec."
        },
        images: ["/assets/pdf-products/page-09.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 10,
        requiresPrescription: false,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 10: LUCENDNE MUKORK — IGISU BIZO CY'UBUZIMA
    {
      initialStock: 90,
      product: {
        id: "prod-ishangi-lucendne-mukork",
        slug: "lucendne-mukork-igisubizo-cyubuzima",
        sku: "ISH-HW-003",
        name: {
          rw: "Rusendina",
          en: "Rusendina",
          fr: "Rusendina"
        },
        categoryId: "cat-herbal-wellness",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml), ni inyunganirimirire ikozwe mu buryo bw\u2019umwuka uhumura ivugwa ku nkorora, asima, senesite, boroshite, imitsi, ibinya, umunaniro, impyiko n\u2019ubudahangarwa.",
          en: "According to the brochure, a 300ml aromatic/vapor food supplement described for respiratory comfort (cough, sinus, asthma, bronchitis), nerve/fatigue recovery, kidney/bladder wellness, and immune support. Keep away from heat.",
          fr: "Selon la brochure, compl\xE9ment de 300ml pr\xE9par\xE9 sous forme aromatique/vapeur pour le confort respiratoire (toux, sinus, asthme, bronchite), les nerfs, la fatigue, les reins et l\u2019immunit\xE9. Ne pas exposer \xE0 la chaleur."
        },
        description: {
          rw: "LUCENDNE MUKORK \u2014 IGISU BIZO CY\u2019UBUZIMA (300ml Food Supplement) ivugwa muri broshire nk\u2019umuti ukozwe mu buryo bw\u2019umwuka w\u2019ubuhumekero, ukavugwa ku nkorora, boroshite, asima, senesite, isereri, umutwe, amatwi, igiculi, ibinya, imitsi, umugongo, uruhago, umwijima, igifu n\u2019impyiko. Ntabwo ushyirwa ahashyushye.",
          en: "LUCENDNE MUKORK \u2014 IGISU BIZO CY\u2019UBUZIMA (300ml Food Supplement) is described in the brochure as prepared in aromatic/vapor form to support respiratory comfort (cough, bronchitis, asthma, sinus), nerve & fatigue recovery, kidney & bladder care, and stress relief. Ingredients are not itemized in the PDF. Do not store in hot places.",
          fr: "LUCENDNE MUKORK \u2014 IGISU BIZO CY\u2019UBUZIMA (300ml) est d\xE9crit dans la brochure comme une pr\xE9paration en vapeur pour les voies respiratoires (toux, bronchite, asthme, sinus), la fatigue, les nerfs, les reins et la vessie. Les ingr\xE9dients ne sont pas d\xE9taill\xE9s dans le PDF."
        },
        medicalUse: {
          rw: "Ubuhumekero (inkorora, asima, senesite, boroshite), imitsi, umunaniro n\u2019impyiko (uko bigaragara muri broshire).",
          en: "Respiratory, nerve/anti-fatigue, kidney, and immune wellness (per brochure).",
          fr: "Confort respiratoire, nerfs, anti-fatigue, reins et immunit\xE9 (selon brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3500,
        packaging: {
          rw: "Icupa rya 300ml",
          en: "300ml",
          fr: "300ml"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Umukuru: utuyiko 3-3-3=6 ku munsi. Umwana kuva 7\u201314: afata 2-2=4 ku munsi. Kuva 2\u20136: afata 1-1=2 ku munsi.",
          en: "Adults: 3 teaspoons three times daily (brochure prints 3-3-3=6). Ages 7\u201314: 2-2=4 daily. Ages 2\u20136: 1-1=2 daily.",
          fr: "Adultes : 3 cuill\xE8res \xE0 caf\xE9 3 fois/jour. 7\u201314 ans : 2-2=4/jour. 2\u20136 ans : 1-1=2/jour."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 10)",
        warnings: {
          rw: "ICYITONDERWA: Ntabwo ushyirwa ahashyushye.",
          en: "WARNING: Do NOT store in warm/hot places (Ntabwo ushyirwa ahashyushye).",
          fr: "AVERTISSEMENT : Ne pas exposer ni conserver \xE0 la chaleur."
        },
        storageInstructions: {
          rw: "Ntabwo ushyirwa ahashyushye; bika ahantu hafutse.",
          en: "Do NOT keep in hot places; store strictly in a cool area.",
          fr: "Ne pas entreposer dans un endroit chaud ; conserver au frais."
        },
        images: ["/assets/pdf-products/page-10.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 11: DETOX & CPS+SILUO
    {
      initialStock: 95,
      product: {
        id: "prod-ishangi-detox-cps-siluo",
        slug: "detox-and-cps-siluo",
        sku: "ISH-HS-010",
        name: {
          rw: "Detocs",
          en: "Detocs",
          fr: "Detocs"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (3cps), ni inyunganirimirire yo kuvana imyanda n\u2019ubumara mu mubiri, igafasha impyiko, uruhago, ibinure n\u2019ibiro, hemoroyide, amibe, igifu, umwijima, porositate n\u2019ubudahangarwa.",
          en: "According to the brochure, a 3cps food supplement described for internal cleansing/detoxification, gastrointestinal comfort, stomach mucosa support, weight control, liver/kidney/prostate wellness, and immune rebuilding.",
          fr: "Selon la brochure, compl\xE9ment alimentaire (3cps) d\xE9crit pour le nettoyage interne et la d\xE9toxification, le confort gastrique et digestif, le contr\xF4le du poids, le foie, les reins, la prostate et l\u2019immunit\xE9."
        },
        description: {
          rw: "DETOX & CPS+SILUO (3cps Food Supplement) ivugwa muri broshire ko ikura imyanda n\u2019ubumara mu mubiri, igafasha impyiko n\u2019uruhago, kugabanya ibinure n\u2019ibiro, hemoroyide, amibe n\u2019izindi nzoka, igifu, umwijima, porositate n\u2019ubudahangarwa. Ibimera biyigize ntibigaragara mu nyandiko ya paji.",
          en: "DETOX & CPS+SILUO (3cps Food Supplement) is described in the brochure for detoxification and cleansing internal toxins, kidney and bladder support, regulating fats/weight, gastric mucosa comfort, liver and prostate wellness, and immune support. Ingredients are not itemized on the brochure page.",
          fr: "DETOX & CPS+SILUO (3cps) est d\xE9crit dans la brochure pour l\u2019\xE9limination des toxines, le soutien r\xE9nal et v\xE9sical, l\u2019\xE9quilibre pond\xE9ral, la muqueuse gastrique, le foie, la prostate et les d\xE9fenses immunitaires. Les ingr\xE9dients ne sont pas d\xE9taill\xE9s sur la fiche."
        },
        medicalUse: {
          rw: "Gusukura ubumara mu mubiri, igifu, umwijima, impyiko, porositate n\u2019ibiro (uko bigaragara muri broshire).",
          en: "Detoxification, digestive/stomach mucosa, weight, liver, kidney & prostate support (per brochure).",
          fr: "D\xE9toxification, confort gastrique, poids, foie, reins et prostate (selon brochure)."
        },
        retailPriceRwf: 7e3,
        wholesalePriceRwf: 4600,
        packaging: {
          rw: "Ibinini 3 (3cps)",
          en: "3cps",
          fr: "3cps"
        },
        packageSize: "3cps",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Umukuru: anywa 2 mu kwezi (cyangwa 3 mu mwaka); ibinini 2 mu kwezi. Imyaka 6\u201314: \xBD. Imyaka 3\u20136: \xBC mu kwezi. Kurikiza amabwiriza wahawe na muganga.",
          en: "Adults: 2 per month or 3 per year (capsules: 2 per month). Ages 6\u201314: 1/2. Ages 3\u20136: 1/4 per month. Follow instructions given by your doctor.",
          fr: "Adultes : 2 par mois ou 3 par an (g\xE9lules : 2/mois). 6\u201314 ans : 1/2. 3\u20136 ans : 1/4 par mois. Suivre les instructions du m\xE9decin."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 11)",
        warnings: {
          rw: "Kurikiza amabwiriza wahawe na muganga.",
          en: "Follow the medical directions provided by your doctor.",
          fr: "Suivre les consignes donn\xE9es par votre m\xE9decin."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019abana.",
          en: "Store in a cool, dry place out of reach of children.",
          fr: "Conserver dans un endroit frais et sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-11.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 12: RUDAHUSHA from ISHANGI COMPANY LTD RWANDA
    {
      initialStock: 65,
      product: {
        id: "prod-ishangi-rudahusha",
        slug: "rudahusha-from-ishangi",
        sku: "ISH-TH-013",
        name: {
          rw: "Mudahusha",
          en: "Mudahusha",
          fr: "Mudahusha"
        },
        categoryId: "cat-traditional-herbal",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (200gl / 300ml), ni inyunganirimirire ivugwa ku gukiza amagaburano n\u2019umunaniro w\u2019ubwonko, kugabanya ibyago by\u2019umunaniro w\u2019imihangayiko, igifu n\u2019amara, kurinda umutima n\u2019ubudahangarwa.",
          en: "According to the brochure (200gl / 300ml Food Supplement), described for calming heavy mental tension/stress, gastrointestinal support, cardiovascular protection, and immune vitality. Advises avoiding milk, sugar, alcohol, and tobacco.",
          fr: "Selon la brochure (200gl / 300ml), compl\xE9ment d\xE9crit pour apaiser le stress et les tensions mentales, soutenir le tube digestif, le syst\xE8me cardiovasculaire et l\u2019immunit\xE9. \xC9viter lait, sucre, alcool et tabac."
        },
        description: {
          rw: "RUDAHUSHA from ISHANGI COMPANY LTD RWANDA (200gl / 300ml) ivugwa muri broshire ku bantu bagira amagaburano, amategano n\u2019indwara zifata ubwonko, kugabanya umunaniro, gufasha igifu n\u2019amara, kurinda umutima n\u2019ubudahangarwa. Ibimera biyigize ntibigaragara mu nyandiko ya paji.",
          en: "RUDAHUSHA from ISHANGI COMPANY LTD RWANDA (200gl / 300ml Food Supplement) is described in the brochure for heavy mental worry/stress relief, gastrointestinal wellness, cardiovascular protection, and immune vitality while advising avoidance of milk, sugar, alcohol, and tobacco. Specific ingredients are not itemized in the PDF.",
          fr: "RUDAHUSHA from ISHANGI COMPANY LTD RWANDA (200gl / 300ml) est d\xE9crit dans la brochure pour l\u2019apaisement du stress nerveux, le soutien gastro-intestinal, la protection cardiovasculaire et la vitalit\xE9 immunitaire, en \xE9vitant lait, sucre, alcool et tabac. Ingr\xE9dients non list\xE9s dans le PDF."
        },
        medicalUse: {
          rw: "Ubwonko, umunaniro, igifu n\u2019amara, umutima n\u2019ubudahangarwa (uko bigaragara muri broshire).",
          en: "Stress calm, neurological, gastrointestinal, cardiovascular, and immune support (per brochure).",
          fr: "Gestion du stress, sph\xE8re digestive, cardiovasculaire et immunit\xE9 (selon brochure)."
        },
        retailPriceRwf: 8500,
        wholesalePriceRwf: 6e3,
        packaging: {
          rw: "200gl / 300ml",
          en: "200gl / 300ml",
          fr: "200gl / 300ml"
        },
        packageSize: "200gl / 300ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Uw\u2019ifu: akayiko gato mu kirahuri cy\u2019igikoma inshuro 2 ku munsi, cyangwa guhumekerera gacye. Amazi: ibiyiko 4-4-4=12 ku munsi.",
          en: "Powder: 1 small spoon in warm porridge twice daily, or light inhalation. Liquid: 4-4-4=12 spoons daily.",
          fr: "Poudre : 1 petite cuill\xE8re dans de la bouillie 2 fois/jour ou l\xE9g\xE8re inhalation. Liquide : 4-4-4=12 cuill\xE8res/jour."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD RWANDA",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 12)",
        warnings: {
          rw: "KWIRINDA: Amata, isukali, inzoga, itabi.",
          en: "AVOID: Milk, sugar, alcohol, and tobacco (Kwirinda: Amata, isukali, inzoga, itabi).",
          fr: "\xC0 \xC9VITER : Lait, sucre, alcool et tabac."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba.",
          en: "Store in a cool, dry place out of reach of children.",
          fr: "Conserver dans un endroit frais et sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-12.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 13: Cordy Prodect combine
    {
      initialStock: 55,
      product: {
        id: "prod-ishangi-cordy-combine",
        slug: "cordy-product-combine",
        sku: "ISH-HS-011",
        name: {
          rw: "Colodey Combine",
          en: "Colodey Combine",
          fr: "Colodey Combine"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (350ml / 125ml), ni inyunganirimirire ivugwa ku mitsi, impyiko, igisyo, uruhago, amara, umuvuduko w\u2019amaraso, umwijima n\u2019ubuhumekero (asima, boroshite, senesite, inkorora), ikanongera imbaraga n\u2019ubudahangarwa.",
          en: "According to the brochure, a 350ml / 125ml food supplement described for nerve, kidney, pancreas (igisyo), bladder, intestinal, blood pressure, liver, and respiratory comfort (asthma, bronchitis, sinus, chronic cough), plus immune and anti-fatigue support.",
          fr: "Selon la brochure, compl\xE9ment alimentaire (350ml / 125ml) d\xE9crit pour le confort des nerfs, des reins, du pancr\xE9as, de la vessie, du foie et des voies respiratoires (asthme, bronchite, sinus, toux), ainsi que l\u2019immunit\xE9 et la vitalit\xE9."
        },
        description: {
          rw: "Cordy Prodect combine (350ml / 125ml) ivugwa muri broshire ku bibazo by\u2019imitsi, impyiko, igisyo, uruhago, amara, umuvuduko, umwijima n\u2019ubuhumekero (asima, boroshite, senesite n\u2019inkorora y\u2019akarande), hamwe no kongera imbaraga n\u2019ubudahangarwa. Ibimera biyigize ntibigaragara mu nyandiko ya paji.",
          en: "Cordy Prodect combine (350ml / 125ml Food Supplement) is described in the brochure for nerve, kidney, pancreas (igisyo), bladder, intestinal, blood pressure, liver, and respiratory support (chronic cough, asthma, bronchitis, emphysema, nephritis), plus immune strength and energy restoration. Ingredients are not specified on the brochure page.",
          fr: "Cordy Prodect combine (350ml / 125ml) est d\xE9crit dans la brochure pour le soutien nerveux, r\xE9nal, pancr\xE9atique, v\xE9sical, h\xE9patique et respiratoire (toux chronique, asthme, bronchite), l\u2019immunit\xE9 et l\u2019\xE9nergie. Les ingr\xE9dients ne figurent pas sur la fiche."
        },
        medicalUse: {
          rw: "Imitsi, impyiko, igisyo, uruhago, umwijima, ubuhumekero n\u2019ubudahangarwa (uko bigaragara muri broshire).",
          en: "Nerve, kidney, pancreas, bladder, liver, respiratory & immune support (per brochure).",
          fr: "Soutien nerveux, r\xE9nal, v\xE9sical, h\xE9patique, respiratoire et immunitaire (selon brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "350ml / 125ml",
          en: "350ml / 125ml",
          fr: "350ml / 125ml"
        },
        packageSize: "350ml / 125ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Umukuru: ibiyiko 3-3-3 ku munsi. Imyaka 7\u201312: 2-2-2 ku munsi. Imyaka 3\u20137: 1-1-1 ku munsi. Imyaka 1\u20132: 1-1 ku munsi.",
          en: "Adults: 3 spoons three times daily (3-3-3). Ages 7\u201312: 2-2-2 daily. Ages 3\u20137: 1-1-1 daily. Ages 1\u20132: 1-1 daily.",
          fr: "Adultes : 3 cuill\xE8res 3 fois/jour (3-3-3). 7\u201312 ans : 2-2-2/jour. 3\u20137 ans : 1-1-1/jour. 1\u20132 ans : 1-1/jour."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 13)",
        warnings: {
          rw: "Baza muganga mbere yo guha abana bato cyane cyangwa niba utwite.",
          en: "Consult a clinician before use during pregnancy, nursing, or for infants.",
          fr: "Consultez un m\xE9decin en cas de grossesse, d\u2019allaitement ou pour les jeunes enfants."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse hatagera izuba kandi kure y\u2019abana.",
          en: "Store in a cool, dry place away from direct sunlight.",
          fr: "Conserver dans un endroit frais et sec, \xE0 l\u2019abri du soleil."
        },
        images: ["/assets/pdf-products/page-13.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 10,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 14: INSTANT MIXTURE WITH TONGKAT ALI
    {
      initialStock: 70,
      product: {
        id: "prod-ishangi-tongkat-ali",
        slug: "instant-mixture-with-tongkat-ali",
        sku: "ISH-HS-002",
        name: {
          rw: "Tongakati CPS",
          en: "Tongakati CPS",
          fr: "Tongakati CPS"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml), ni inyunganirimirire irimo Tongkat Ali ivugwa ku mitemberere y\u2019amaraso, impyiko, uruhago, porositate, umugongo, isukari n\u2019imbaraga z\u2019imyororokere n\u2019iz\u2019ubukuru.",
          en: "According to the brochure, a 300ml Food Supplement with Tongkat Ali (also noted in powder tea form) described for blood circulation, kidney/bladder cleansing, prostate comfort, waist/back wellness, fertility/adult vitality, and blood-sugar fatigue support.",
          fr: "Selon la brochure, compl\xE9ment de 300ml au Tongkat Ali (aussi en poudre pour infusion) d\xE9crit pour la circulation sanguine, les reins et la vessie, la prostate, le dos, la fertilit\xE9 et l\u2019\xE9nergie."
        },
        description: {
          rw: "INSTANT MIXTURE WITH TONGKAT ALI (300ml Food Supplement) ivugwa muri broshire ku mitemberere y\u2019amaraso, gufasha impyiko no kuvana imyanda mu ruhago, porositate, umugongo, imbaraga z\u2019imyororokere no kongera imbaraga n\u2019ubuzima bw\u2019abakuze. Ishobora no gukoreshwa ari ifu nk\u2019icyayi hamwe n\u2019amazi litiro 1\u20132 ku munsi.",
          en: "INSTANT MIXTURE WITH TONGKAT ALI (300ml Food Supplement) highlights Tongkat Ali and is described in the brochure for blood circulation, kidney & bladder cleansing, prostate wellness, back/waist comfort, reproductive vitality, and diabetic fatigue support when taken with 1\u20132 liters of water daily (powder also brewable as tea).",
          fr: "INSTANT MIXTURE WITH TONGKAT ALI (300ml) met en avant le Tongkat Ali et est d\xE9crit dans la brochure pour la circulation sanguine, les reins, la vessie, la prostate, les douleurs lombaires, la vitalit\xE9 intime et le soutien contre la fatigue (avec 1 \xE0 2L d\u2019eau par jour)."
        },
        medicalUse: {
          rw: "Imitemberere y\u2019amaraso, impyiko, uruhago, porositate, umugongo n\u2019imbaraga (uko bigaragara muri broshire).",
          en: "Circulation, kidney, bladder, prostate, back & vitality support (per brochure).",
          fr: "Circulation, reins, vessie, prostate, dos et vitalit\xE9 (selon brochure)."
        },
        retailPriceRwf: 15e3,
        wholesalePriceRwf: 11500,
        packaging: {
          rw: "Icupa rya 300ml (cyangwa ifu nk\u2019icyayi)",
          en: "300ml (or powder as tea)",
          fr: "300ml (ou poudre en infusion)"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "Tongkat Ali",
          en: "Tongkat Ali",
          fr: "Tongkat Ali"
        },
        usageInfo: {
          rw: "Umukuru: ibiyiko 3-3-3=9 ku munsi. Imyaka 6\u201314: anywa ibiyiko 2-2-2=6. Koresha amazi hagati ya litiro 1 kugeza kuri 2 ku munsi; uw\u2019ifu ushobora kunyobwa nk\u2019icyayi.",
          en: "Adults: 3-3-3 = 9 spoons/day. Ages 6\u201314: 2-2-2 = 6 spoons/day. Drink 1 to 2 liters of water daily; powder may also be taken as tea.",
          fr: "Adultes : 3-3-3 = 9 cuill\xE8res/jour. 6\u201314 ans : 2-2-2 = 6/jour. Boire 1 \xE0 2 L d\u2019eau/jour ; poudre utilisable en infusion."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 14)",
        warnings: {
          rw: "Ntukarenze igipimo cyateganijwe. Baza muganga niba ufite ikibazo cy\u2019umutima cyangwa umuvuduko ukabije w\u2019amaraso.",
          en: "Do not exceed recommended dosage. Consult a clinician if you have cardiovascular conditions.",
          fr: "Ne pas d\xE9passer la dose recommand\xE9e. Consultez un m\xE9decin en cas de troubles cardiaques."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba n\u2019abana.",
          en: "Store in a cool, dry place out of reach of children.",
          fr: "Conserver au frais et au sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-14.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    // Page 15: Ishangi Lowgar
    {
      initialStock: 85,
      product: {
        id: "prod-ishangi-lowgar",
        slug: "ishangi-lowgar",
        sku: "ISH-HW-001",
        name: {
          rw: "Ishangi Rowaga",
          en: "Ishangi Rowaga",
          fr: "Ishangi Rowaga"
        },
        categoryId: "cat-herbal-wellness",
        shortSummary: {
          rw: "Uko bigaragara muri broshire (300ml), ni igicuruzwa kivugwa ko gifasha abafite diyabete y\u2019ubwoko bwa II n\u2019isukari ikora nabi, abatakaje abasirikare b\u2019umubiri, intege nke, gususumira, abahekenwa ingingo n\u2019abanyaraga buri mwanya.",
          en: "According to the brochure, a 300ml preparation (powder & tablets also noted) described as intended for individuals managing Type II diabetes symptoms such as blood-sugar imbalance, immune weakness, fatigue, trembling, joint soreness, and frequent urination.",
          fr: "Selon la brochure, pr\xE9paration de 300ml (poudre et comprim\xE9s aussi mentionn\xE9s) d\xE9crite pour accompagner les personnes confront\xE9es aux sympt\xF4mes du diab\xE8te de type II : d\xE9s\xE9quilibre glyc\xE9mique, fatigue, tremblements, douleurs articulaires et mictions fr\xE9quentes."
        },
        description: {
          rw: 'Ishangi Lowgar (300ml, "From Ishangi company ltd Rwanda") ivugwa muri broshire nk\u2019igenewe abafite diyabete y\u2019ubwoko bwa II, isukari ikora nabi, intege nke, gususumira, kubabara ingingo no kunyaragara kenshi. Uboneka mu mazi (300ml), ifu n\u2019ibinini hamwe n\u2019inama yo gukoresha amazi menshi. Ibimera biwugize ntibigaragara mu nyandiko ya paji.',
          en: "Ishangi Lowgar (300ml, from Ishangi company ltd Rwanda) is described in the brochure for managing Type II diabetes complications including blood-sugar imbalance, fatigue, lowered immunity, trembling, joint discomfort, and frequent urination, with directions for liquid, powder, and tablet use alongside plenty of water. Ingredients are not listed on the brochure.",
          fr: "Ishangi Lowgar (300ml, Ishangi company ltd Rwanda) est d\xE9crit dans la brochure pour l\u2019accompagnement du diab\xE8te de type II (d\xE9s\xE9quilibre glyc\xE9mique, fatigue, tremblements, inconfort articulaire et besoins fr\xE9quents d\u2019uriner), avec beaucoup d\u2019eau. Les ingr\xE9dients ne sont pas d\xE9taill\xE9s sur la fiche."
        },
        medicalUse: {
          rw: "Diyabete y\u2019ubwoko bwa II, isukari ikora nabi, intege nke n\u2019abasirikare b\u2019umubiri (uko bigaragara muri broshire).",
          en: "Type II diabetes symptom wellness, blood-sugar & energy support (per brochure).",
          fr: "Accompagnement du diab\xE8te de type II, glyc\xE9mie et vitalit\xE9 (selon brochure)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "Icupa rya 300ml (haboneka n\u2019ifu n\u2019ibinini)",
          en: "300ml (powder & tablets also noted)",
          fr: "300ml (poudre et comprim\xE9s mentionn\xE9s)"
        },
        packageSize: "300ml",
        ingredients: {
          rw: "",
          en: "",
          fr: ""
        },
        usageInfo: {
          rw: "Amazi: ibiyiko 3-3-3 ku munsi. Uw\u2019ifu: ikiyiko 1-1=2. Ibinini: 1-1-1=3. NB: Koresha amazi menshi.",
          en: "Liquid: 3-3-3 spoons daily. Powder: 1-1 = 2 spoons. Tablets: 1-1-1 = 3. Note: Drink plenty of water.",
          fr: "Liquide : 3-3-3 cuill\xE8res/jour. Poudre : 1-1 = 2. Comprim\xE9s : 1-1-1 = 3. Boire beaucoup d\u2019eau."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Extracted from ISHANGI PRODUCTS PDF (Page 15)",
        warnings: {
          rw: "Koresha amazi menshi. Baza muganga mbere yo gukoresha niba utwite, wonsa cyangwa ufata indi miti ya diyabete.",
          en: "Drink plenty of water. Consult a doctor before use if pregnant, nursing, or taking diabetes medication.",
          fr: "Boire abondamment. Consultez un m\xE9decin en cas de grossesse ou de traitement antidiab\xE9tique."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse, kure y\u2019izuba n\u2019abana.",
          en: "Store in a cool, dry place away from direct sunlight and out of reach of children.",
          fr: "Conserver dans un endroit frais et sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/pdf-products/page-15.png"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 140,
      product: {
        id: "prod-demo-paracetamol-500",
        slug: "paracetamol-500mg",
        sku: "PHM-PR-016",
        name: {
          rw: "Paracetamol 500mg",
          en: "Paracetamol 500mg",
          fr: "Parac\xE9tamol 500mg"
        },
        categoryId: "cat-pain-relief",
        shortSummary: {
          rw: "Ibinini 20 bya 500mg bigabanya umutwe, ububabare bworoheje n\u2019umuriro (Igiciro cy\u2019icyitegererezo).",
          en: "20 tablets (500mg) for gentle fever reduction, headaches, and everyday mild pain relief (Sample price).",
          fr: "Bo\xEEte de 20 comprim\xE9s (500mg) contre la fi\xE8vre, les maux de t\xEAte et les douleurs l\xE9g\xE8res (Tarif indicatif)."
        },
        description: {
          rw: "Paracetamol 500mg ni umuti utangwa hatagombye urwandiko rwa muganga (OTC) ufasha kugabanya umuriro n\u2019ububabare bw\u2019umutwe, amenyo cyangwa imitsi. Igiciro kigaragara hano ni icyitegererezo kandi gishobora guhindurwa n\u2019umuyobozi wa farumasi.",
          en: "Paracetamol 500mg is an over-the-counter analgesic and antipyretic used to relieve headaches, fever, muscle aches, and mild discomfort. Displayed RWF price is a demonstration sample editable by pharmacy administrators.",
          fr: "Le Parac\xE9tamol 500mg est un m\xE9dicament sans ordonnance efficace contre la fi\xE8vre et les douleurs l\xE9g\xE8res \xE0 mod\xE9r\xE9es. Le tarif affich\xE9 est un exemple modifiable par l\u2019administrateur."
        },
        medicalUse: {
          rw: "Kugabanya umuriro, umutwe n\u2019ububabare bworoheje.",
          en: "Fever reduction, headache relief, and mild body aches.",
          fr: "R\xE9duction de la fi\xE8vre, maux de t\xEAte et douleurs l\xE9g\xE8res."
        },
        retailPriceRwf: 1500,
        wholesalePriceRwf: 1100,
        packaging: {
          rw: "Agakarito k\u2019ibinini 20 (500mg)",
          en: "Sealed box of 20 tablets (500mg)",
          fr: "Bo\xEEte scell\xE9e de 20 comprim\xE9s (500mg)"
        },
        packageSize: "20 Tablets \xB7 500mg",
        ingredients: {
          rw: "Paracetamol 500mg muri buri kinini.",
          en: "Paracetamol BP 500mg per tablet.",
          fr: "Parac\xE9tamol 500mg par comprim\xE9."
        },
        usageInfo: {
          rw: "Abantu bakuru: ibinini 1 kugeza kuri 2 buri masaha 6 ku gihe bibaye ngombwa. Ntugomba kurenza ibinini 8 mu masaha 24.",
          en: "Adults: 1\u20132 tablets every 6 hours as needed with water. Do not exceed 8 tablets in 24 hours.",
          fr: "Adultes : 1 \xE0 2 comprim\xE9s toutes les 6 heures si n\xE9cessaire. Ne pas d\xE9passer 8 comprim\xE9s par 24 h."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Pharmacy Product \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Ntukarenze igipimo cyemewe mu masaha 24. Irinde gufata indi miti irimo paracetamol icyarimwe kandi ubaze farumasiye niba ufite ikibazo cy\u2019umwijima.",
          en: "Do not exceed maximum daily dose or combine with other paracetamol medicines. Consult a pharmacist if you have liver conditions.",
          fr: "Ne pas d\xE9passer la dose journali\xE8re maximale ni associer \xE0 un autre produit contenant du parac\xE9tamol."
        },
        storageInstructions: {
          rw: "Bika munsi ya 25\xB0C ahantu humutse kandi kure y\u2019abana.",
          en: "Store below 25\xB0C in a dry place out of reach of children.",
          fr: "Conserver en dessous de 25\xB0C au sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/generated/paracetamol-500mg.jpg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 20,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 110,
      product: {
        id: "prod-demo-ibuprofen-200",
        slug: "ibuprofen-200mg",
        sku: "PHM-PR-017",
        name: {
          rw: "Ibuprofen 200mg",
          en: "Ibuprofen 200mg",
          fr: "Ibuprof\xE8ne 200mg"
        },
        categoryId: "cat-pain-relief",
        shortSummary: {
          rw: "Ibinini 24 bya 200mg bigabanya ububabare bw\u2019amenyo, umugongo, ingingo n\u2019ububyimbirwe (Igiciro cy\u2019icyitegererezo).",
          en: "24 coated tablets (200mg) for joint inflammation, dental pain, cramps, and fever (Sample price).",
          fr: "24 comprim\xE9s enrob\xE9s (200mg) contre l\u2019inflammation, douleurs dentaires et articulaires (Tarif indicatif)."
        },
        description: {
          rw: "Ibuprofen 200mg ni umuti utangwa nta rwandiko (OTC) ugabanya ububyimbirwe n\u2019ububabare bw\u2019ingingo, umutwe, amenyo n\u2019imihango iryana. Igiciro ni icy\u2019icyitegererezo.",
          en: "Ibuprofen 200mg coated tablets provide targeted anti-inflammatory pain and fever relief. Sample demonstration pricing editable by administrators.",
          fr: "Les comprim\xE9s d\u2019Ibuprof\xE8ne 200mg assurent un soulagement anti-inflammatoire cibl\xE9. Tarif indicatif modifiable par l\u2019administration."
        },
        medicalUse: {
          rw: "Ububabare bw\u2019ingingo, amenyo, imitsi n\u2019ububyimbirwe.",
          en: "Anti-inflammatory relief for joints, dental aches, cramps, and fever.",
          fr: "Anti-inflammatoire pour douleurs articulaires, dentaires et fi\xE8vre."
        },
        retailPriceRwf: 2500,
        wholesalePriceRwf: 1850,
        packaging: {
          rw: "Agakarito k\u2019ibinini 24 (200mg)",
          en: "Box of 24 coated tablets (200mg)",
          fr: "Bo\xEEte de 24 comprim\xE9s (200mg)"
        },
        packageSize: "24 Tablets \xB7 200mg",
        ingredients: {
          rw: "Ibuprofen 200mg muri buri kinini.",
          en: "Ibuprofen BP 200mg per coated tablet.",
          fr: "Ibuprof\xE8ne 200mg par comprim\xE9."
        },
        usageInfo: {
          rw: "Abantu bakuru: ibinini 1 kugeza kuri 2 nyuma yo kurya buri masaha 6 kugeza kuri 8.",
          en: "Adults: 1\u20132 tablets every 6 to 8 hours after food with a full glass of water.",
          fr: "Adultes : 1 \xE0 2 comprim\xE9s toutes les 6 \xE0 8 heures apr\xE8s un repas."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Pharmacy Product \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Nywa umaze kurya. Baza farumasiye cyangwa muganga niba ufite ibisebe mu gifu, ikibazo cy\u2019impyiko cyangwa utwite.",
          en: "Take with food. Consult a pharmacist or doctor if you have stomach ulcers, kidney disease, or during pregnancy.",
          fr: "\xC0 prendre pendant un repas. Demandez conseil en cas d\u2019ulc\xE8re gastrique, de trouble r\xE9nal ou de grossesse."
        },
        storageInstructions: {
          rw: "Bika ahantu humutse munsi ya 25\xB0C kure y\u2019abana.",
          en: "Store in a dry place below 25\xB0C away from children.",
          fr: "Conserver au sec en dessous de 25\xB0C, hors de port\xE9e des enfants."
        },
        images: ["/assets/generated/ibuprofen-200mg.svg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 20,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 95,
      product: {
        id: "prod-demo-vitamin-c",
        slug: "vitamin-c-1000mg",
        sku: "PHM-VS-018",
        name: {
          rw: "Vitamin C",
          en: "Vitamin C",
          fr: "Vitamine C"
        },
        categoryId: "cat-vitamins-supplements",
        shortSummary: {
          rw: "Vitamini C (1000mg, ibinini 120) yongera ubudahangarwa bw\u2019umubiri n\u2019imbaraga za buri munsi (Igiciro cy\u2019icyitegererezo).",
          en: "Vitamin C 1000mg immune support & antioxidant supplement bottle (120 tablets, Sample price).",
          fr: "Compl\xE9ment Vitamine C 1000mg pour l\u2019immunit\xE9 et la vitalit\xE9 quotidienne (120 comprim\xE9s, Tarif indicatif)."
        },
        description: {
          rw: "Vitamin C 1000mg ifasha kongera abasirikare b\u2019umubiri, gukira vuba umunaniro no kurinda uturemangingo. Ni igicuruzwa cy\u2019icyitegererezo gifite igiciro gihindurwa mu buyobozi.",
          en: "Daily Vitamin C 1000mg antioxidant supplement supporting immune defense, iron absorption, and collagen synthesis. Demonstration pricing editable in Admin.",
          fr: "Compl\xE9ment quotidien de Vitamine C 1000mg favorisant les d\xE9fenses immunitaires et l\u2019absorption du fer. Tarif indicatif modifiable."
        },
        medicalUse: {
          rw: "Kongera ubudahangarwa bw\u2019umubiri, imbaraga no kurinda umunaniro.",
          en: "Immune system support, antioxidant protection, and daily energy.",
          fr: "Soutien immunitaire, antioxydant et vitalit\xE9 quotidienne."
        },
        retailPriceRwf: 4e3,
        wholesalePriceRwf: 2900,
        packaging: {
          rw: "Icupa ry\u2019ibinini 120 (1000mg)",
          en: "Bottle of 120 tablets (1000mg)",
          fr: "Flacon de 120 comprim\xE9s (1000mg)"
        },
        packageSize: "120 Tablets \xB7 1000mg",
        ingredients: {
          rw: "Ascorbic Acid (Vitamin C) 1000mg.",
          en: "Ascorbic Acid (Vitamin C) 1000mg.",
          fr: "Acide Ascorbique (Vitamine C) 1000mg."
        },
        usageInfo: {
          rw: "Ikinini 1 ku munsi hamwe n\u2019amazi nyuma yo kurya.",
          en: "Take 1 tablet daily with water preferably after a meal.",
          fr: "1 comprim\xE9 par jour avec un verre d\u2019eau, de pr\xE9f\xE9rence apr\xE8s le repas."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Supplement \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Ntukarenze igipimo cy\u2019ikinini 1 ku munsi utabigiriwemo inama na muganga.",
          en: "Do not exceed the recommended daily dose unless advised by a healthcare professional.",
          fr: "Ne pas d\xE9passer la dose journali\xE8re recommand\xE9e sans avis m\xE9dical."
        },
        storageInstructions: {
          rw: "Funga neza umufuniko ubike ahantu humutse.",
          en: "Keep tightly capped in a cool, dry location.",
          fr: "Bien refermer et conserver au frais et au sec."
        },
        images: ["/assets/generated/vitamin-c-1000mg.jpg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 15,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 180,
      product: {
        id: "prod-demo-ors-sachets",
        slug: "ors-sachets",
        sku: "PHM-DH-019",
        name: {
          rw: "ORS Sachets",
          en: "ORS Sachets",
          fr: "Sachets SRO (ORS)"
        },
        categoryId: "cat-digestive-health",
        shortSummary: {
          rw: "Amashashi 20 ya ORS yongera amazi n\u2019imyunyu ngugu mu mubiri igihe cy\u2019impiswi cyangwa umwuma (Igiciro cy\u2019icyitegererezo).",
          en: "Oral Rehydration Salts (20 sachets) for rapid fluid and electrolyte replenishment (Sample price).",
          fr: "Sels de R\xE9hydratation Orale (20 sachets) pour compenser rapidement la d\xE9shydratation (Tarif indicatif)."
        },
        description: {
          rw: "ORS Sachets yifashishwa mu gusubiza amazi n\u2019imyunyu mu mubiri ku bana n\u2019abakuru igihe cy\u2019impiswi cyangwa kuruka.",
          en: "WHO-formula Oral Rehydration Salts sachets designed for fast fluid and electrolyte recovery during dehydration, diarrhea, or heat exhaustion.",
          fr: "Sachets de sels de r\xE9hydratation orale pour restaurer rapidement l\u2019\xE9quilibre hydrique et \xE9lectrolytique."
        },
        medicalUse: {
          rw: "Kongera amazi n\u2019imyunyu mu mubiri igihe cy\u2019impiswi, kuruka cyangwa umwuma.",
          en: "Oral rehydration therapy for diarrhea, vomiting, and fluid loss.",
          fr: "R\xE9hydratation orale en cas de diarrh\xE9e, vomissements ou perte hydrique."
        },
        retailPriceRwf: 1e3,
        wholesalePriceRwf: 750,
        packaging: {
          rw: "Agasanduku k\u2019amashashi 20 (20.5g)",
          en: "Box of 20 sealed sachets (20.5g)",
          fr: "Bo\xEEte de 20 sachets scell\xE9s (20,5g)"
        },
        packageSize: "20 Sachets",
        ingredients: {
          rw: "Glucose, Sodium Chloride, Potassium Chloride, Trisodium Citrate.",
          en: "Anhydrous Glucose, Sodium Chloride, Potassium Chloride, Trisodium Citrate.",
          fr: "Glucose anhydre, chlorure de sodium, chlorure de potassium, citrate trisodique."
        },
        usageInfo: {
          rw: "Shyira agashashi 1 muri litiro 1 y\u2019amazi meza yatetse kandi yahozwe, unywe mu masaha 24.",
          en: "Dissolve 1 full sachet in 1 liter of clean drinking water. Consume within 24 hours.",
          fr: "Dissoudre 1 sachet entier dans 1 litre d\u2019eau potable. Consommer dans les 24 heures."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Digestive Health \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Ntukateke ORS imaze kuvangwa n\u2019amazi. Gana muganga vuba niba impiswi ikomeje iminsi irenga 2.",
          en: "Do not boil solution after mixing. Seek prompt medical attention if diarrhea persists beyond 48 hours.",
          fr: "Ne pas faire bouillir apr\xE8s dilution. Consultez un m\xE9decin si les sympt\xF4mes persistent plus de 48h."
        },
        storageInstructions: {
          rw: "Bika ahantu humutse hadashyuha.",
          en: "Store sachets unopened in a cool, dry place.",
          fr: "Conserver les sachets non ouverts au frais et au sec."
        },
        images: ["/assets/generated/ors-sachets.svg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 25,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 85,
      product: {
        id: "prod-demo-antiseptic-solution",
        slug: "antiseptic-solution",
        sku: "PHM-FA-020",
        name: {
          rw: "Antiseptic Solution",
          en: "Antiseptic Solution",
          fr: "Solution Antiseptique"
        },
        categoryId: "cat-first-aid",
        shortSummary: {
          rw: "Umuti wa 500ml wo gusukura ibisebe no kwica mikorobe ku ruhu mu butabazi bw\u2019ibanze (Igiciro cy\u2019icyitegererezo).",
          en: "500ml medical disinfectant solution for external wound cleansing and germ protection (Sample price).",
          fr: "Solution antiseptique de 500ml pour le nettoyage des plaies et la d\xE9sinfection cutan\xE9e (Tarif indicatif)."
        },
        description: {
          rw: "Antiseptic Solution (500ml) yica mikorobe ku bisebe byoroheje n\u2019ahantu hakomerekejwe. Ikoreshwa inyuma ku ruhu gusa.",
          en: "Broad-spectrum 500ml antiseptic solution formulated for external wound hygiene, skin preparation, and household first-aid kits.",
          fr: "Solution antiseptique \xE0 large spectre de 500ml pour les soins externes des plaies et trousses de premiers secours."
        },
        medicalUse: {
          rw: "Gusukura ibisebe no kurinda mikorobe ku ruhu.",
          en: "External wound cleansing and skin germ antisepsis.",
          fr: "D\xE9sinfection cutan\xE9e et nettoyage externe des plaies."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3600,
        packaging: {
          rw: "Icupa rya 500ml rifunze neza",
          en: "500ml sealed amber safety bottle",
          fr: "Flacon s\xE9curis\xE9 ambr\xE9 de 500ml"
        },
        packageSize: "500 ml",
        ingredients: {
          rw: "Chlorhexidine Gluconate 0.5% & Isopropyl Alcohol Solution.",
          en: "Chlorhexidine Gluconate & Isopropyl Alcohol external antiseptic formula.",
          fr: "Gluconate de chlorhexidine et alcool isopropylique \xE0 usage externe."
        },
        usageInfo: {
          rw: "Sukura igisebe gusa inyuma ukoresheje ipamba ifite isuku. Ntimunywe.",
          en: "Apply gently to affected external skin using sterile gauze or cotton swab.",
          fr: "Appliquer d\xE9licatement sur la zone externe \xE0 l\u2019aide d\u2019une compresse st\xE9rile."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC First Aid \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "IKORESHWA INYUMA GUSA. Irinde mu maso no mu kanwa. Ntikoreshwa hafi y\u2019umuriro.",
          en: "FOR EXTERNAL USE ONLY. Avoid contact with eyes or inner ears. Keep away from open flame.",
          fr: "USAGE EXTERNE UNIQUEMENT. \xC9viter tout contact avec les yeux. Produit inflammable."
        },
        storageInstructions: {
          rw: "Funga neza ubike kure y\u2019umuriro, izuba n\u2019abana.",
          en: "Keep tightly sealed in a cool area away from heat and sparks.",
          fr: "Conserver bien ferm\xE9 au frais, loin des sources de chaleur."
        },
        images: ["/assets/generated/antiseptic-solution.svg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 50,
      product: {
        id: "prod-demo-digital-thermometer",
        slug: "digital-thermometer",
        sku: "PHM-ME-021",
        name: {
          rw: "Digital Thermometer",
          en: "Digital Thermometer",
          fr: "Thermom\xE8tre Num\xE9rique"
        },
        categoryId: "cat-medical-equipment",
        shortSummary: {
          rw: "Igipimo cy\u2019ubushyuhe cya elegitoroniki gitanga igisubizo cyihuse kandi cyizewe (Igiciro cy\u2019icyitegererezo).",
          en: "Clinical LCD digital fever thermometer with fast accurate reading and memory alert (Sample price).",
          fr: "Thermom\xE8tre m\xE9dical num\xE9rique \xE0 \xE9cran LCD offrant une lecture rapide et pr\xE9cise (Tarif indicatif)."
        },
        description: {
          rw: "Digital Thermometer ni igikoresho cyizewe cyo gupima ubushyuhe bw\u2019umubiri mu rugo no ku ivuriro mu buryo bwihuse.",
          en: "Precision medical digital thermometer featuring an easy-to-read LCD screen, fever alarm indicator, and hygienic probe tip.",
          fr: "Thermom\xE8tre m\xE9dical de pr\xE9cision dot\xE9 d\u2019un \xE9cran LCD lisible, d\u2019une alarme de fi\xE8vre et d\u2019un embout hygi\xE9nique."
        },
        medicalUse: {
          rw: "Gupima ubushyuhe bw\u2019umubiri n\u2019umuriro ku bana n\u2019abakuru.",
          en: "Body temperature measurement and fever monitoring for all ages.",
          fr: "Mesure de la temp\xE9rature corporelle et suivi de la fi\xE8vre."
        },
        retailPriceRwf: 8e3,
        wholesalePriceRwf: 6e3,
        packaging: {
          rw: "Agasanduku karimo igipimo n\u2019agakingirizo k\u2019isuku",
          en: "Protective storage case + digital unit",
          fr: "\xC9tui de protection et thermom\xE8tre num\xE9rique"
        },
        packageSize: "1 Unit \xB7 LCD",
        ingredients: {
          rw: "Igikoresho cy\u2019ubuvuzi (ntikirimo merikire / Mercury-free).",
          en: "Mercury-free stainless sensor probe with clinical LCD housing.",
          fr: "Sonde clinique sans mercure et bo\xEEtier hygi\xE9nique avec \xE9cran LCD."
        },
        usageInfo: {
          rw: "Kanda buto ya O/I utegereze igipimo cyereke 0.0\xB0C, ugishyire mu kwaha cyangwa munsi y\u2019ururimi kugeza kivuze.",
          en: "Press O/I button to power on, place cleanly under tongue or underarm, and wait for the completion beep.",
          fr: "Appuyer sur O/I, placer proprement sous le bras ou la langue et attendre le signal sonore."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Medical Equipment \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Hanagura neza umutwe w\u2019igipimo na alcool mbere na nyuma yo kugikoresha.",
          en: "Sanitize sensor tip with antiseptic alcohol wipe before and after each patient use.",
          fr: "D\xE9sinfecter l\u2019embout avec de l\u2019alcool m\xE9dical avant et apr\xE8s chaque utilisation."
        },
        storageInstructions: {
          rw: "Bika mu gasanduku kayo ahantu humutse hadakubitwa n\u2019izuba.",
          en: "Keep inside protective case away from moisture and drops.",
          fr: "Ranger dans son \xE9tui protecteur \xE0 l\u2019abri de l\u2019humidit\xE9."
        },
        images: ["/assets/generated/digital-thermometer.svg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 10,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 120,
      product: {
        id: "prod-demo-hand-sanitizer",
        slug: "hand-sanitizer-500ml",
        sku: "PHM-PC-022",
        name: {
          rw: "Hand Sanitizer",
          en: "Hand Sanitizer",
          fr: "Gel Hydroalcoolique (Hand Sanitizer)"
        },
        categoryId: "cat-personal-care",
        shortSummary: {
          rw: "Umuti w\u2019amazi afatanye wa 500ml wo gusukura intoki wica mikorobe ku kigero cya 99.9% (Igiciro cy\u2019icyitegererezo).",
          en: "500ml 75% alcohol clinical hand sanitizer pump gel with gentle skin moisture protection (Sample price).",
          fr: "Flacon pompe 500ml de gel hydroalcoolique \xE0 75% \xE9liminant 99,9% des germes (Tarif indicatif)."
        },
        description: {
          rw: "Hand Sanitizer (500ml) irinda intoki mikorobe nta mazi akenewe kandi ntishishimure uruhu.",
          en: "Fast-drying 75% alcohol clinical hand hygiene gel in a 500ml dispenser pump for home, clinic, and office desks.",
          fr: "Gel antiseptique pour les mains \xE0 75% d\u2019alcool en flacon pompe 500ml, s\xE9chage rapide sans rin\xE7age."
        },
        medicalUse: {
          rw: "Isuku y\u2019intoki no kwirinda indwara zandurira mu ntoki.",
          en: "Instant hand antisepsis and cross-contamination prevention.",
          fr: "D\xE9sinfection instantan\xE9e des mains sans eau."
        },
        retailPriceRwf: 3e3,
        wholesalePriceRwf: 2200,
        packaging: {
          rw: "Icupa rya pompe ya 500ml",
          en: "500ml dispenser pump bottle",
          fr: "Flacon pompe de 500ml"
        },
        packageSize: "500 ml",
        ingredients: {
          rw: "Alcohol 75%, Aloe Vera Extract, Glycerin, Purified Water.",
          en: "Ethyl Alcohol 75% v/v, Glycerin moisturizers, soothing botanical extract.",
          fr: "Alcool \xE9thylique 75%, glyc\xE9rine hydratante, extrait botanique apaisant."
        },
        usageInfo: {
          rw: "Shyira agatonyanga mu biganza uvugute intoki zose amasegonda 20 kugeza zumutse.",
          en: "Pump a small amount into dry palms and rub thoroughly across hands and fingers for 20 seconds until dry.",
          fr: "D\xE9poser une noisette dans la paume et frotter les mains pendant 20 secondes jusqu\u2019au s\xE9chage."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Personal Care \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "IKORESHWA INYUMA GUSA. Birashobora kwaka umuriro. Irinde mu maso.",
          en: "External use only. Flammable liquid. Keep out of eyes and away from open flames.",
          fr: "Usage externe uniquement. Liquide inflammable. \xC9viter tout contact avec les yeux."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kure y\u2019umuriro n\u2019abana bato.",
          en: "Store in a cool ventilated place away from flames.",
          fr: "Conserver dans un endroit frais et ventil\xE9."
        },
        images: ["/assets/generated/hand-sanitizer.svg"],
        status: "published",
        featured: false,
        available: true,
        lowStockThreshold: 15,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 160,
      product: {
        id: "prod-demo-medical-face-masks",
        slug: "medical-face-masks",
        sku: "PHM-CF-023",
        name: {
          rw: "Medical Face Masks",
          en: "Medical Face Masks",
          fr: "Masques M\xE9dicaux (Bo\xEEte de 50)"
        },
        categoryId: "cat-cold-flu",
        shortSummary: {
          rw: "Agakarito k\u2019udupfukamunwa 50 dufite ibice 3 turinda umukungugu n\u2019indwara zandurira mu mwuka (Igiciro cy\u2019icyitegererezo).",
          en: "Box of 50 breathable 3-ply sterile surgical face masks for respiratory & clinic hygiene (Sample price).",
          fr: "Bo\xEEte de 50 masques m\xE9dicaux 3 plis respirants pour la protection respiratoire (Tarif indicatif)."
        },
        description: {
          rw: "Medical Face Masks (udupfukamunwa 50) dufite isuku n\u2019ibice 3 byo kuyungurura umwuka no kurinda ibicurane n\u2019inkorora.",
          en: "Hygienic dispenser box of 50 disposable 3-ply light green medical face masks designed for comfortable earloop wear and high filtration.",
          fr: "Bo\xEEte distributrice hygi\xE9nique de 50 masques chirurgicaux 3 plis offrant une haute filtration et un port confortable."
        },
        medicalUse: {
          rw: "Kwirinda umukungugu, ibicurane n\u2019indwara z\u2019ubuhumekero.",
          en: "Respiratory barrier protection in clinics, pharmacies, and daily transit.",
          fr: "Protection barri\xE8re respiratoire en clinique et au quotidien."
        },
        retailPriceRwf: 2e3,
        wholesalePriceRwf: 1450,
        packaging: {
          rw: "Agakarito k\u2019udupfukamunwa 50",
          en: "Hygienic box of 50 masks (3-ply)",
          fr: "Bo\xEEte distributrice de 50 masques"
        },
        packageSize: "Box of 50",
        ingredients: {
          rw: "Non-woven polypropylene 3-ply meltblown filtration fabric.",
          en: "Hypoallergenic 3-ply non-woven meltblown filtration layers.",
          fr: "Tissu non tiss\xE9 hypoallerg\xE9nique 3 plis haute filtration."
        },
        usageInfo: {
          rw: "Karaba intoki neza mbere yo kwambara agapfukamunwa ufunge neza ku zuru no ku kananwa. Simbura nyuma y\u2019amasaha 4.",
          en: "Wash hands before placing loop straps over ears, press nose strip firmly, and replace every 4 hours or if damp.",
          fr: "Se laver les mains avant de poser le masque sur le nez et le menton. Remplacer toutes les 4 heures."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Cold & Flu Hygiene \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Koresha inshuro imwe gusa; jugunya ahabugenewe nyuma yo gukoresha.",
          en: "Single use only; dispose of safely in a closed waste bin after wear.",
          fr: "Usage unique uniquement ; jeter dans une poubelle ferm\xE9e apr\xE8s utilisation."
        },
        storageInstructions: {
          rw: "Bika mu gakarito gafunze ahantu humutse.",
          en: "Keep dispenser box clean and dry.",
          fr: "Conserver dans sa bo\xEEte ferm\xE9e au sec."
        },
        images: ["/assets/generated/medical-face-masks.svg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 20,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 75,
      product: {
        id: "prod-demo-skin-cream",
        slug: "antiseptic-skin-care-cream",
        sku: "PHM-SK-024",
        name: {
          rw: "Amavuta yo Kwita ku Ruhu (Aloe & Tea Tree)",
          en: "Soothing Antiseptic Skin Care Cream",
          fr: "Cr\xE8me Dermatologique Apaisante"
        },
        categoryId: "cat-skin-care",
        shortSummary: {
          rw: "Amavuta ya 100ml arimo Aloe Vera na Tea Tree yoroshya uruhu rwakomeretse, rwishimagura cyangwa rwumagaye (Igiciro cy\u2019icyitegererezo).",
          en: "100ml soothing dermatological skin care cream with Aloe Vera & Tea Tree for minor skin irritation (Sample price).",
          fr: "Tube de 100ml \xE0 l\u2019Aloe Vera et Tea Tree pour apaiser et prot\xE9ger les irritations cutan\xE9es (Tarif indicatif)."
        },
        description: {
          rw: "Amavuta y\u2019uruhu ya 100ml afasha komora no kurinda uruhu rwishimagura, urwavutseho ibishishi cyangwa rwakobokaguritse.",
          en: "Protective 100ml dermatological antiseptic cream enriched with Aloe Vera and Tea Tree botanicals to soothe dry, chafed, or mildly irritated skin.",
          fr: "Cr\xE8me dermatologique protectrice de 100ml enrichie en Aloe Vera et arbre \xE0 th\xE9 pour calmer les rougeurs et irritations l\xE9g\xE8res."
        },
        medicalUse: {
          rw: "Koroshya kwishimagura, udusebe tworoheje no kurinda uruhu.",
          en: "Skin soothing, minor chafing relief, and protective dermal barrier.",
          fr: "Apaisement cutan\xE9, protection des petites irritations et hydratation."
        },
        retailPriceRwf: 3500,
        wholesalePriceRwf: 2500,
        packaging: {
          rw: "Agacupa ka 100ml gafunze neza",
          en: "Sealed 100ml dermatological squeeze tube",
          fr: "Tube scell\xE9 de 100ml"
        },
        packageSize: "100 ml",
        ingredients: {
          rw: "Aloe Vera, Tea Tree Oil, Zinc Oxide, Moisturizing Emollient Base.",
          en: "Aloe Vera Extract, Tea Tree Oil, Zinc Oxide, gentle skin emollients.",
          fr: "Extrait d\u2019Aloe Vera, huile essentielle d\u2019arbre \xE0 th\xE9, oxyde de zinc."
        },
        usageInfo: {
          rw: "Wisige ku ruhu rwasukuwe inshuro 2 cyangwa 3 ku munsi.",
          en: "Apply a thin layer to clean, dry affected skin 2\u20133 times daily.",
          fr: "Appliquer en couche fine sur une peau propre et s\xE8che 2 \xE0 3 fois par jour."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "OTC Skin Care \xB7 Sample Demonstration Pricing",
        warnings: {
          rw: "Koresha inyuma ku ruhu gusa. Hagarika niba hari ubwivumbure bukabije kandi ubaze muganga.",
          en: "External use only. Discontinue and consult a clinician if skin irritation persists.",
          fr: "Usage externe uniquement. Cesser l\u2019usage et consulter un m\xE9decin si l\u2019irritation persiste."
        },
        storageInstructions: {
          rw: "Bika munsi ya 25\xB0C kure y\u2019izuba.",
          en: "Store tightly closed below 25\xB0C.",
          fr: "Conserver ferm\xE9 en dessous de 25\xB0C."
        },
        images: ["/assets/generated/skin-care-cream.svg"],
        status: "published",
        featured: false,
        available: true,
        lowStockThreshold: 12,
        requiresPrescription: false,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 60,
      product: {
        id: "prod-rx-amoxicillin-500",
        slug: "amoxicillin-500mg-capsules-rx",
        sku: "PHM-RX-025",
        name: {
          rw: "Amoxicillin 500mg (Umuti wa Muganga - Rx)",
          en: "Amoxicillin 500mg Capsules (Prescription Only)",
          fr: "Amoxicilline 500mg G\xE9lules (Sur Ordonnance)"
        },
        categoryId: "cat-cold-flu",
        shortSummary: {
          rw: "Antibiyotike y\u2019ibinini 20 (500mg) ITANGWA GUSA igihe ufite urwandiko rwa muganga rwemewe.",
          en: "Prescription-only 500mg antibiotic capsules (20 pcs). Valid clinician prescription verification required before purchase.",
          fr: "Antibiotique 500mg en bo\xEEte de 20 g\xE9lules. Ordonnance m\xE9dicale valide obligatoire avant toute commande."
        },
        description: {
          rw: "Amoxicillin 500mg ni antibiyotike ikoreshwa ku ndwara z\u2019ubuhumekero, amatwi, imiyoboro y\u2019inkari n\u2019izindi ziterwa na bagiteri. Ntabwo yemerewe kugurwa hatagaragajwe urwandiko rwa muganga rwemewe.",
          en: "Amoxicillin 500mg capsules are a prescription-only penicillin-class antibiotic dispensed exclusively upon verification of a valid doctor prescription.",
          fr: "L\u2019Amoxicilline 500mg est un antibiotique soumis \xE0 prescription m\xE9dicale obligatoire. Aucune d\xE9livrance sans v\xE9rification d\u2019ordonnance."
        },
        medicalUse: {
          rw: "Indwara ziterwa na bagiteri (bisuzumwa kandi bikandikwa na muganga gusa).",
          en: "Clinician-prescribed bacterial infections (respiratory, ENT, urinary).",
          fr: "Infections bact\xE9riennes diagnostiqu\xE9es et prescrites par un m\xE9decin."
        },
        retailPriceRwf: 3500,
        wholesalePriceRwf: 2600,
        packaging: {
          rw: "Agakarito k\u2019ibinini 20 (2\xD710 blister)",
          en: "Rx-sealed carton of 20 capsules (2\xD710 blister)",
          fr: "Bo\xEEte scell\xE9e Rx de 20 g\xE9lules (2\xD710 blisters)"
        },
        packageSize: "20 Capsules \xB7 500mg Rx",
        ingredients: {
          rw: "Amoxicillin Trihydrate ihwanye na Amoxicillin 500mg.",
          en: "Amoxicillin Trihydrate equivalent to 500mg Amoxicillin.",
          fr: "Amoxicilline trihydrat\xE9e \xE9quivalent \xE0 500mg d\u2019amoxicilline."
        },
        usageInfo: {
          rw: "Fata neza ukurikije uko muganga yabiguteganyirije kandi urangize igihe cyose wandikiwe.",
          en: "Take strictly at the interval and full duration prescribed by your licensed physician.",
          fr: "Respecter strictement la posologie et la dur\xE9e prescrites par votre m\xE9decin."
        },
        manufacturerInfo: "ISHANGI Pharmacy Demo Catalog",
        productOrigin: "Rwanda",
        registrationInfo: "PRESCRIPTION ONLY (Rx) \xB7 Verification Enforced",
        warnings: {
          rw: "UMUTI UTANGWA NA MUGANGA GUSA: Banza werekane urwandiko rwa muganga rwemewe. Ntuyifate niba ugira aleriji kuri penisiline.",
          en: "PRESCRIPTION REQUIRED: Valid medical prescription required prior to checkout. Contraindicated in penicillin allergy.",
          fr: "ORDONNANCE OBLIGATOIRE : Prescription m\xE9dicale requise avant achat. Contre-indiqu\xE9 en cas d\u2019allergie aux p\xE9nicillines."
        },
        storageInstructions: {
          rw: "Bika munsi ya 25\xB0C ahantu humutse kure y\u2019abana.",
          en: "Store below 25\xB0C in a dry place out of reach of children.",
          fr: "Conserver en dessous de 25\xB0C au sec, hors de port\xE9e des enfants."
        },
        images: ["/assets/generated/amoxicillin-500mg-rx.svg"],
        status: "published",
        featured: false,
        available: true,
        lowStockThreshold: 12,
        requiresPrescription: true,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 80,
      product: {
        id: "prod-ishangi-green-cps",
        slug: "green-cps",
        sku: "ISH-HS-016",
        name: {
          rw: "Green CPS",
          en: "Green CPS",
          fr: "Green CPS"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Inyunganirimirire y\u2019ibimera bya ISHANGI COMPANY LTD iboneka ku giciro gisanzwe n\u2019icyo kurangura.",
          en: "ISHANGI COMPANY LTD herbal capsule supplement available at retail and wholesale prices.",
          fr: "Compl\xE9ment alimentaire naturel ISHANGI COMPANY LTD disponible au d\xE9tail et en gros."
        },
        description: {
          rw: "Green CPS ni igicuruzwa cya ISHANGI COMPANY LTD gitangwa ku giciro cy\u2019ubucuruzi gisanzwe (15,000 RWF) n\u2019icyo kurangura (13,500 RWF). Baza muganga cyangwa umuhanga mu miti mbere yo gukoresha.",
          en: "Green CPS is an ISHANGI COMPANY LTD herbal supplement offered at 15,000 RWF retail and 13,500 RWF wholesale. Consult our pharmacist or doctor for usage guidance.",
          fr: "Green CPS est un compl\xE9ment ISHANGI COMPANY LTD propos\xE9 \xE0 15 000 RWF au d\xE9tail et 13 500 RWF en gros. Consultez notre pharmacien pour la posologie."
        },
        medicalUse: {
          rw: "Inyunganirimirire y\u2019ubuzima bwa buri munsi (baza muganga).",
          en: "Daily herbal wellness support (consult a specialist).",
          fr: "Soutien quotidien naturel (demandez conseil)."
        },
        retailPriceRwf: 15e3,
        wholesalePriceRwf: 13500,
        packaging: {
          rw: "Igifuniko cya CPS",
          en: "Capsule pack (CPS)",
          fr: "Bo\xEEte de g\xE9lules (CPS)"
        },
        packageSize: "CPS",
        ingredients: { rw: "", en: "", fr: "" },
        usageInfo: {
          rw: "Koresha ukurikije inama za muganga cyangwa umuhanga mu miti wa ISHANGI.",
          en: "Use as directed by an ISHANGI doctor or pharmacist.",
          fr: "Utiliser selon les conseils d\u2019un m\xE9decin ou pharmacien ISHANGI."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Official ISHANGI COMPANY LTD price list",
        warnings: {
          rw: "Bika kure y\u2019abana. Baza muganga niba utwite cyangwa wonsa.",
          en: "Keep out of reach of children. Consult a doctor if pregnant or nursing.",
          fr: "Tenir hors de port\xE9e des enfants. Consultez un m\xE9decin en cas de grossesse."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse.",
          en: "Store in a cool, dry place away from sunlight.",
          fr: "Conserver dans un endroit frais et sec."
        },
        images: ["/assets/generated/green-cps.jpg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 60,
      product: {
        id: "prod-ishangi-redical",
        slug: "redical",
        sku: "ISH-HS-017",
        name: {
          rw: "Redical",
          en: "Redical",
          fr: "Redical"
        },
        categoryId: "cat-herbal-supplements",
        shortSummary: {
          rw: "Igicuruzwa cy\u2019umwimerere cya ISHANGI COMPANY LTD kiboneka ku giciro gisanzwe n\u2019icyo kurangura.",
          en: "ISHANGI COMPANY LTD natural supplement available at retail and wholesale prices.",
          fr: "Compl\xE9ment naturel ISHANGI COMPANY LTD disponible au d\xE9tail et en gros."
        },
        description: {
          rw: "Redical ni igicuruzwa cya ISHANGI COMPANY LTD gitangwa ku giciro gisanzwe (30,000 RWF) n\u2019icyo kurangura (26,000 RWF). Vugana n\u2019umuhanga mu miti kugira ngo akugire inama.",
          en: "Redical is an ISHANGI COMPANY LTD herbal product offered at 30,000 RWF retail and 26,000 RWF wholesale. Contact our pharmacy desk for dosage guidance.",
          fr: "Redical est un produit ISHANGI COMPANY LTD propos\xE9 \xE0 30 000 RWF au d\xE9tail et 26 000 RWF en gros. Contactez notre pharmacie pour des conseils."
        },
        medicalUse: {
          rw: "Inyunganirimirire y\u2019ubuzima (baza muganga).",
          en: "Natural health supplement (consult a specialist).",
          fr: "Compl\xE9ment de sant\xE9 naturel (demandez conseil)."
        },
        retailPriceRwf: 3e4,
        wholesalePriceRwf: 26e3,
        packaging: {
          rw: "Igifuniko cy\u2019umwimerere",
          en: "Standard pack",
          fr: "Emballage standard"
        },
        packageSize: "Standard",
        ingredients: { rw: "", en: "", fr: "" },
        usageInfo: {
          rw: "Koresha ukurikije inama za muganga cyangwa umuhanga mu miti wa ISHANGI.",
          en: "Use as directed by an ISHANGI doctor or pharmacist.",
          fr: "Utiliser selon les conseils d\u2019un m\xE9decin ou pharmacien ISHANGI."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Official ISHANGI COMPANY LTD price list",
        warnings: {
          rw: "Bika kure y\u2019abana. Baza muganga mbere yo gukoresha niba ufite indi miti ufata.",
          en: "Keep out of reach of children. Consult a clinician before combining with other medicines.",
          fr: "Tenir hors de port\xE9e des enfants. Consultez un m\xE9decin avant toute association."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse.",
          en: "Store in a cool, dry place away from sunlight.",
          fr: "Conserver dans un endroit frais et sec."
        },
        images: ["/assets/generated/redical.jpg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 10,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 100,
      product: {
        id: "prod-ishangi-totolpest",
        slug: "totolpest",
        sku: "ISH-GW-018",
        name: {
          rw: "Totolpest",
          en: "Totolpest",
          fr: "Totolpest"
        },
        categoryId: "cat-general-wellness",
        shortSummary: {
          rw: "Igicuruzwa cya ISHANGI COMPANY LTD kiboneka ku giciro gisanzwe n\u2019icyo kurangura.",
          en: "ISHANGI COMPANY LTD wellness product available at retail and wholesale prices.",
          fr: "Produit de bien-\xEAtre ISHANGI COMPANY LTD disponible au d\xE9tail et en gros."
        },
        description: {
          rw: "Totolpest ni igicuruzwa cya ISHANGI COMPANY LTD gitangwa ku giciro gisanzwe (5,000 RWF) n\u2019icyo kurangura (3,000 RWF). Baza ikipe yacu y\u2019isuku n\u2019ubuzima uko gikoreshwa.",
          en: "Totolpest is an ISHANGI COMPANY LTD product offered at 5,000 RWF retail and 3,000 RWF wholesale. Contact our pharmacy team for usage instructions.",
          fr: "Totolpest est un produit ISHANGI COMPANY LTD propos\xE9 \xE0 5 000 RWF au d\xE9tail et 3 000 RWF en gros. Contactez notre \xE9quipe pour les conseils d\u2019usage."
        },
        medicalUse: {
          rw: "Ubuzima n\u2019isuku ya buri munsi (baza umuhanga mu miti).",
          en: "Daily care and wellness support (ask our pharmacist).",
          fr: "Soin quotidien et bien-\xEAtre (demandez conseil)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "Igifuniko gisanzwe",
          en: "Standard pack",
          fr: "Emballage standard"
        },
        packageSize: "Standard",
        ingredients: { rw: "", en: "", fr: "" },
        usageInfo: {
          rw: "Koresha ukurikije amabwiriza atangwa na ISHANGI COMPANY LTD.",
          en: "Follow usage instructions provided by ISHANGI COMPANY LTD.",
          fr: "Suivre les instructions fournies par ISHANGI COMPANY LTD."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Official ISHANGI COMPANY LTD price list",
        warnings: {
          rw: "Bika kure y\u2019abana. Koresha gusa uko wabigiriwemo inama.",
          en: "Keep out of reach of children. Use only as directed.",
          fr: "Tenir hors de port\xE9e des enfants. Utiliser conform\xE9ment aux conseils."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse.",
          en: "Store in a cool, dry place.",
          fr: "Conserver dans un endroit frais et sec."
        },
        images: ["/assets/generated/totolpest.jpg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    },
    {
      initialStock: 100,
      product: {
        id: "prod-ishangi-terimbere-mugabo",
        slug: "terimbere-mugabo",
        sku: "ISH-HW-019",
        name: {
          rw: "Terimbere Mugabo",
          en: "Terimbere Mugabo",
          fr: "Terimbere Mugabo"
        },
        categoryId: "cat-herbal-wellness",
        shortSummary: {
          rw: "Igicuruzwa cy\u2019ibimera cya ISHANGI COMPANY LTD kiboneka ku giciro gisanzwe n\u2019icyo kurangura.",
          en: "ISHANGI COMPANY LTD herbal wellness formula available at retail and wholesale prices.",
          fr: "Formule bien-\xEAtre ISHANGI COMPANY LTD disponible au d\xE9tail et en gros."
        },
        description: {
          rw: "Terimbere Mugabo ni igicuruzwa cya ISHANGI COMPANY LTD gitangwa ku giciro gisanzwe (5,000 RWF) n\u2019icyo kurangura (3,000 RWF). Baza muganga cyangwa umuhanga mu miti mbere yo gukoresha.",
          en: "Terimbere Mugabo is an ISHANGI COMPANY LTD herbal wellness formula offered at 5,000 RWF retail and 3,000 RWF wholesale. Speak with our medical team for usage guidance.",
          fr: "Terimbere Mugabo est une formule ISHANGI COMPANY LTD propos\xE9e \xE0 5 000 RWF au d\xE9tail et 3 000 RWF en gros. Consultez notre \xE9quipe m\xE9dicale pour la posologie."
        },
        medicalUse: {
          rw: "Ubuzima bw\u2019imbaraga n\u2019ubuziranenge (baza muganga).",
          en: "Men\u2019s vitality and herbal wellness support (consult a specialist).",
          fr: "Vitalit\xE9 masculine et bien-\xEAtre naturel (demandez conseil)."
        },
        retailPriceRwf: 5e3,
        wholesalePriceRwf: 3e3,
        packaging: {
          rw: "Igifuniko gisanzwe",
          en: "Standard pack",
          fr: "Emballage standard"
        },
        packageSize: "Standard",
        ingredients: { rw: "", en: "", fr: "" },
        usageInfo: {
          rw: "Koresha ukurikije inama za muganga cyangwa umuhanga mu miti wa ISHANGI.",
          en: "Use as directed by an ISHANGI doctor or pharmacist.",
          fr: "Utiliser selon les conseils d\u2019un m\xE9decin ou pharmacien ISHANGI."
        },
        manufacturerInfo: "ISHANGI COMPANY LTD Rwanda",
        productOrigin: "Rwanda",
        registrationInfo: "Official ISHANGI COMPANY LTD price list",
        warnings: {
          rw: "Bika kure y\u2019abana. Baza muganga mbere yo gukoresha niba ufite uburwayi bukomeye.",
          en: "Keep out of reach of children. Consult a doctor if managing chronic conditions.",
          fr: "Tenir hors de port\xE9e des enfants. Consultez un m\xE9decin en cas de traitement en cours."
        },
        storageInstructions: {
          rw: "Bika ahantu hafutse kandi humutse.",
          en: "Store in a cool, dry place away from sunlight.",
          fr: "Conserver dans un endroit frais et sec."
        },
        images: ["/assets/generated/terimbere-mugabo.jpg"],
        status: "published",
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: false,
        createdAt: now,
        updatedAt: now
      }
    }
  ];
  const products = entries.map((e) => e.product);
  const inventory = entries.map((e, index) => ({
    id: `inv-ish-${index + 1}`,
    branchId,
    productId: e.product.id,
    quantity: e.initialStock,
    updatedAt: now
  }));
  return { products, inventory };
}

// src/server/store.ts
var IS_SERVERLESS = Boolean("1");
var BUNDLED_DATA_DIR = path.resolve(process.cwd(), "data");
var BUNDLED_STORE_PATH = path.join(BUNDLED_DATA_DIR, "ishangi-store.json");
var BUNDLED_UPLOADS_DIR = path.join(BUNDLED_DATA_DIR, "uploads");
var BUNDLED_VIDEO_UPLOADS_DIR = path.join(BUNDLED_DATA_DIR, "videos");
var DATA_DIR = IS_SERVERLESS ? path.join(os.tmpdir(), "ishangi-data") : BUNDLED_DATA_DIR;
var STORE_PATH = path.join(DATA_DIR, "ishangi-store.json");
var UPLOADS_DIR = path.join(DATA_DIR, "uploads");
var VIDEO_UPLOADS_DIR = path.join(DATA_DIR, "videos");
function isAuthorizedImagePath(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/uploads/videos/")) return false;
  return trimmed.startsWith("/uploads/") || trimmed.startsWith("/assets/pdf-products/") || trimmed.startsWith("/assets/aistudio/") || trimmed.startsWith("/assets/generated/");
}
var OFFICIAL_COMPANY_LOGO = "/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg";
var UPLOADED_CEO_HERO_IMAGE = OFFICIAL_COMPANY_LOGO;
var LEGACY_CEO_BANNER_IMAGE = "/assets/aistudio/Ishangi_Company_Rwanda_Corporate_Banner_21aa1439.png";
var PREVIOUS_CEO_SCREENSHOT = "/assets/aistudio/Screenshot_2026-11-25_171935_cc522dc8.png";
function sanitizeAuthorizedImage(value) {
  return isAuthorizedImagePath(value) ? value.trim() : "";
}
function fixLegacyDirectorString(value) {
  return value.replace(/Twiringiyimana\s+Victor/gi, "Tugirimana Victor");
}
function normalizeDirectorName(value) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "Dr. Tugirimana Victor";
  if (/^Tugirimana\s+Victor$/i.test(trimmed)) return "Dr. Tugirimana Victor";
  return fixLegacyDirectorString(trimmed);
}
function createInitialStoreData() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const ruhangoBranchId = "branch-ruhango-hq";
  const seededCatalog = buildIshangiCatalogSeed(now, ruhangoBranchId);
  return {
    categories: ISHANGI_CATEGORIES_SEED,
    products: seededCatalog.products,
    discountRules: [
      {
        id: "rule-tier-5-9",
        name: {
          rw: "Igabanyirizwa ry\u2019Ubunini (Amakarito 5\u20139)",
          en: "Volume Saver (5\u20139 Packages)",
          fr: "Remise Volume (5\u20139 Unit\xE9s)"
        },
        active: true,
        minQuantity: 5,
        maxQuantity: 9,
        discountPercent: 15,
        productId: null,
        categoryId: null,
        customerType: "all",
        minOrderAmountRwf: 0,
        startDate: null,
        endDate: null,
        priority: 10
      },
      {
        id: "rule-tier-10",
        name: {
          rw: "Igiciro cy\u2019Abaranguzi ku Makarito 10 (30%)",
          en: "Standard Wholesale 10-Pack (30% Off)",
          fr: "Tarif Grossiste 10 Unit\xE9s (-30%)"
        },
        active: true,
        minQuantity: 10,
        maxQuantity: 10,
        discountPercent: 30,
        productId: null,
        categoryId: null,
        customerType: "all",
        minOrderAmountRwf: 0,
        startDate: null,
        endDate: null,
        priority: 20
      },
      {
        id: "rule-tier-11-plus",
        name: {
          rw: "Igabanyirizwa ry\u2019Abafatanyabikorwa (11+)",
          en: "Distributor & Pharmacy Bulk Tier (11+)",
          fr: "Tarif Distributeur Grand Volume (11+)"
        },
        active: true,
        minQuantity: 11,
        maxQuantity: null,
        discountPercent: 35,
        productId: null,
        categoryId: null,
        customerType: "all",
        minOrderAmountRwf: 0,
        startDate: null,
        endDate: null,
        priority: 30
      }
    ],
    branches: [
      {
        id: ruhangoBranchId,
        name: "ISHANGI Head Office \u2014 Rurango / Ruhango",
        locationName: "Rurango / Ruhango Headquarters",
        province: "Southern Province",
        district: "Ruhango",
        sector: "Rurango",
        addressDescription: "Headquarters (Rurango) \u2014 Contact office for exact directions",
        locationType: "branch",
        latitude: -2.2356,
        longitude: 29.7805,
        phone: "+250 785 408 252",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 18:00",
        description: {
          rw: "Icyicaro gikuru cya ISHANGI COMPANY LTD (Rurango / Ruhango), gitanga serivisi z\u2019ubuvuzi, farumasi, amahugurwa yo gukora isabune, ibihumyo n\u2019umutobe, n\u2019ibikorwa bya ISHANGI GROUP.",
          en: "Headquarters of ISHANGI COMPANY LTD (Rurango / Ruhango), housing medical consultations, online & retail pharmacy, production training center, and ISHANGI GROUP coordination.",
          fr: "Si\xE8ge social d\u2019ISHANGI COMPANY LTD (Rurango / Ruhango) : consultations m\xE9dicales, pharmacie, centre de formation et coordination d\u2019ISHANGI GROUP."
        },
        image: "",
        status: "active",
        services: ["Medical Consultations", "Doctor Appointments", "Retail & Wholesale Pharmacy", "Training & Certification Center"],
        isHeadquarters: true,
        createdAt: now
      },
      {
        id: "branch-bugesera-gashora",
        name: "ISHANGI \u2014 Bugesera \u2013 Gashora",
        locationName: "Bugesera \u2013 Gashora",
        province: "Eastern Province",
        district: "Bugesera",
        sector: "Gashora",
        addressDescription: "Bugesera \u2013 Gashora operational area (contact office for exact directions)",
        locationType: "branch",
        latitude: -2.203,
        longitude: 30.228,
        phone: "+250 781 968 980",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 17:30",
        description: {
          rw: "Ishami rya ISHANGI COMPANY LTD muri Bugesera \u2013 Gashora ritanga ubuvuzi, imiti yizewe, n\u2019ubufasha mu buhinzi bw\u2019ibihumyo n\u2019amahugurwa.",
          en: "ISHANGI COMPANY LTD operational center in Bugesera \u2013 Gashora providing pharmacy access, community health support, and local product distribution.",
          fr: "Centre op\xE9rationnel ISHANGI COMPANY LTD \xE0 Bugesera \u2013 Gashora pour la pharmacie et la distribution locale."
        },
        image: "",
        status: "active",
        services: ["Pharmacy Counter", "Community Outreach", "Order Pickup"],
        isHeadquarters: false,
        createdAt: now
      },
      {
        id: "branch-ngororero-gatega",
        name: "ISHANGI \u2014 Ngororero \u2013 Gatega",
        locationName: "Ngororero \u2013 Gatega",
        province: "Western Province",
        district: "Ngororero",
        sector: "Gatega",
        addressDescription: "Ngororero \u2013 Gatega operational area (contact office for exact directions)",
        locationType: "branch",
        latitude: -1.867,
        longitude: 29.625,
        phone: "+250 722 508 252",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 17:30",
        description: {
          rw: "Ishami rya Ngororero \u2013 Gatega ritanga serivisi za farumasi, kugura imiti no kwakira abifuza amahugurwa ya ISHANGI.",
          en: "ISHANGI COMPANY LTD branch in Ngororero \u2013 Gatega supporting regional medicine access, consultation referrals, and training outreach.",
          fr: "Antenne d\u2019ISHANGI COMPANY LTD \xE0 Ngororero \u2013 Gatega pour l\u2019acc\xE8s aux m\xE9dicaments et les formations."
        },
        image: "",
        status: "active",
        services: ["Pharmacy Access", "Training Registration Desk", "Order Pickup"],
        isHeadquarters: false,
        createdAt: now
      },
      {
        id: "branch-nyamagabe-gasarenda",
        name: "ISHANGI \u2014 Nyamagabe \u2013 Gasarenda",
        locationName: "Nyamagabe \u2013 Gasarenda",
        province: "Southern Province",
        district: "Nyamagabe",
        sector: "Gasarenda",
        addressDescription: "Nyamagabe \u2013 Gasarenda operational area (contact office for exact directions)",
        locationType: "distribution",
        latitude: -2.468,
        longitude: 29.471,
        phone: "+250 736 406 274",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 17:30",
        description: {
          rw: "Ikigo cya ISHANGI i Nyamagabe \u2013 Gasarenda gishinzwe ikwirakwiza ry\u2019imiti, umusaruro n\u2019ubufasha ku baturage.",
          en: "ISHANGI operational presence in Nyamagabe \u2013 Gasarenda supporting medicine distribution, herbal supply, and community workshops.",
          fr: "Pr\xE9sence op\xE9rationnelle \xE0 Nyamagabe \u2013 Gasarenda pour la distribution m\xE9dicale et les ateliers communautaires."
        },
        image: "",
        status: "active",
        services: ["Regional Distribution", "Medicine Supply", "Production Coordination"],
        isHeadquarters: false,
        createdAt: now
      },
      {
        id: "branch-burera",
        name: "ISHANGI \u2014 Burera",
        locationName: "Burera",
        province: "Northern Province",
        district: "Burera",
        sector: "",
        addressDescription: "Burera operational area (contact office for exact directions)",
        locationType: "distribution",
        latitude: -1.483,
        longitude: 29.833,
        phone: "+250 785 408 252",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 17:30",
        description: {
          rw: "Ibikorwa bya ISHANGI COMPANY LTD mu Karere ka Burera byibanda ku ikwirakwiza ry\u2019imiti n\u2019ubukangurambaga ku buzima.",
          en: "ISHANGI COMPANY LTD operations in Burera serving Northern Province communities with trusted medicines and health outreach.",
          fr: "Op\xE9rations d\u2019ISHANGI COMPANY LTD dans le district de Burera au service de la Province du Nord."
        },
        image: "",
        status: "active",
        services: ["Regional Medicine Supply", "Community Support", "Wholesale Delivery"],
        isHeadquarters: false,
        createdAt: now
      },
      {
        id: "branch-nagasabo",
        name: "ISHANGI \u2014 Gasabo",
        locationName: "Gasabo",
        province: "Kigali City",
        district: "Gasabo",
        sector: "",
        addressDescription: "Gasabo operational area (contact office for exact directions)",
        locationType: "distribution",
        latitude: -1.944,
        longitude: 30.088,
        phone: "+250 725 787 468",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 18:00",
        description: {
          rw: "Ibikorwa bya ISHANGI i Gasabo bifasha mu kugeza imiti ku bakiriya n\u2019ibikorwa bya ISHANGI GROUP.",
          en: "ISHANGI operational presence in Gasabo supporting product distribution, customer pickups, and ISHANGI GROUP media coordination.",
          fr: "Pr\xE9sence d\u2019ISHANGI \xE0 Gasabo pour la distribution et la coordination d\u2019ISHANGI GROUP."
        },
        image: "",
        status: "active",
        services: ["Distribution Hub", "Order Pickup", "ISHANGI GROUP Desk"],
        isHeadquarters: false,
        createdAt: now
      },
      {
        id: "branch-rusizi",
        name: "ISHANGI \u2014 Rusizi",
        locationName: "Rusizi",
        province: "Western Province",
        district: "Rusizi",
        sector: "",
        addressDescription: "Rusizi operational area (contact office for exact directions)",
        locationType: "branch",
        latitude: -2.4846,
        longitude: 28.9075,
        phone: "+250 729 627 702",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 17:30",
        description: {
          rw: "Ishami rya ISHANGI COMPANY LTD mu Karere ka Rusizi ritanga imiti yizewe, inama z\u2019ubuzima n\u2019ubufasha ku bakiriya.",
          en: "ISHANGI COMPANY LTD branch in Rusizi supporting medicine access, customer orders, and community health outreach.",
          fr: "Antenne d\u2019ISHANGI COMPANY LTD \xE0 Rusizi pour l\u2019acc\xE8s aux m\xE9dicaments et le suivi des commandes."
        },
        image: "",
        status: "active",
        services: ["Pharmacy Counter", "Order Pickup", "Community Outreach"],
        isHeadquarters: false,
        createdAt: now
      },
      {
        id: "branch-huye",
        name: "ISHANGI \u2014 Huye",
        locationName: "Huye",
        province: "Southern Province",
        district: "Huye",
        sector: "",
        addressDescription: "Huye operational area (contact office for exact directions)",
        locationType: "branch",
        latitude: -2.5967,
        longitude: 29.7394,
        phone: "+250 785 408 252",
        managerName: "Dr. Tugirimana Victor",
        openingHours: "Mon \u2013 Sat: 08:00 \u2013 17:30",
        description: {
          rw: "Ishami rya ISHANGI COMPANY LTD mu Karere ka Huye ritanga serivisi za farumasi, kugura imiti n\u2019ubufasha bw\u2019ubuzima.",
          en: "ISHANGI COMPANY LTD branch in Huye serving Southern Province customers with medicines and health guidance.",
          fr: "Antenne d\u2019ISHANGI COMPANY LTD \xE0 Huye pour les m\xE9dicaments et l\u2019accompagnement sant\xE9."
        },
        image: "",
        status: "active",
        services: ["Pharmacy Counter", "Order Pickup", "Consultation Support"],
        isHeadquarters: false,
        createdAt: now
      }
    ],
    inventory: seededCatalog.inventory,
    stockMovements: [
      {
        id: "mov-init-1",
        branchId: ruhangoBranchId,
        productId: seededCatalog.products[0].id,
        type: "addition",
        quantityDelta: seededCatalog.inventory[0].quantity,
        previousQty: 0,
        newQty: seededCatalog.inventory[0].quantity,
        note: "Initial Ruhango HQ stock",
        targetBranchId: null,
        actorName: "System Seed",
        createdAt: now
      }
    ],
    orders: [],
    doctors: [
      {
        id: "doc-victor",
        fullName: "Dr. Tugirimana Victor",
        specialty: {
          rw: "Umuyobozi w\u2019Ikigo & Inzobere mu Buvuzi bw\u2019Ibimera n\u2019Ubuvuzi Rusange",
          en: "Company Director & Medical / Herbal Healthcare Specialist",
          fr: "Directeur & Sp\xE9cialiste en Soins et M\xE9decine par les Plantes"
        },
        qualifications: "Administrator-managed qualifications",
        bio: {
          rw: "Umuyobozi wa ISHANGI COMPANY LTD i Ruhango. Uyobora serivisi z\u2019ubuvuzi, inama z\u2019ubuzima n\u2019ikwirakwiza ry\u2019imiti yizewe mu Rwanda.",
          en: "Director of ISHANGI COMPANY LTD in Ruhango, overseeing clinical consultations, patient guidance, and quality medicine distribution.",
          fr: "Directeur d\u2019ISHANGI COMPANY LTD \xE0 Ruhango, supervisant les consultations et la distribution m\xE9dicale."
        },
        services: ["Medical Consultations", "Herbal Medicine Guidance", "Healthcare Advice"],
        consultationFeeRwf: 5e3,
        availability: "Mon \u2013 Sat \xB7 08:30 \u2013 17:00",
        phone: "+250 785 408 252",
        email: "ishangicompony@gmail.com",
        photoUrl: "/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg",
        status: "active",
        featured: true,
        isDemoEntry: false,
        createdAt: now
      }
    ],
    appointments: [],
    promotions: [
      {
        id: "promo-seasonal-wellness",
        title: {
          rw: "Gahunda y\u2019Ubuvuzi n\u2019Igabanyirizwa ry\u2019Imiti y\u2019Ibimera",
          en: "Seasonal Natural Wellness & Consultation Promotion",
          fr: "Offre Sant\xE9 Naturelle & Accompagnement M\xE9dical"
        },
        description: {
          rw: "Abakiriya n\u2019amafarumasi babona inama za muganga w\u2019ibimera ndetse n\u2019igabanyirizwa ku makarito 5+ yo mu bubiko bwa ISHANGI.",
          en: "Patients and partner clinics benefit from volume savings (from 15% on 5+ packages) and priority pharmacist guidance across ISHANGI herbal formulas.",
          fr: "Patients et cliniques partenaires b\xE9n\xE9ficient de remises de volume d\xE8s 5 unit\xE9s et de conseils pharmaceutiques personnalis\xE9s."
        },
        discountText: "15% \u2013 35% Volume Savings",
        startDate: now.slice(0, 10),
        endDate: "2026-12-31",
        relatedProductId: seededCatalog.products[0]?.id ?? null,
        relatedService: "Pharmacy & Medical Consultation",
        announcedBy: "Dr. Tugirimana Victor",
        imageUrl: "",
        status: "active",
        createdAt: now,
        updatedAt: now
      }
    ],
    trainingPrograms: [
      {
        id: "trn-prog-soap",
        key: "soap_making",
        title: {
          rw: "Gukora Isabune (Soap Making)",
          en: "Soap Making",
          fr: "Fabrication de Savon"
        },
        shortSummary: {
          rw: "Kwiga gukora isabune y\u2019isuku n\u2019iy\u2019ubuvuzi mu buryo bw\u2019umwimerere n\u2019ubuziranenge.",
          en: "Practical training in formulating natural, hygienic liquid and bar soaps using safe production standards.",
          fr: "Formation pratique \xE0 la formulation de savons naturels et hygi\xE9niques selon les normes de qualit\xE9."
        },
        description: {
          rw: "Iki cyiciro cyigisha intambwe ku ntambwe uko bapima ibikoresho, uburyo bwo kuvanga amavuta n\u2019ibimera bikora isabune ifite isuku, kuyifunga no kuyigeza ku isoko.",
          en: "Participants learn raw material measurement, saponification safety, botanical infusion, curing, packaging, and small-enterprise hygiene standards.",
          fr: "Les participants apprennent le dosage des mati\xE8res premi\xE8res, la saponification s\xE9curis\xE9e, l\u2019infusion botanique et le conditionnement."
        },
        benefits: {
          rw: "Ubumenyi ngiro bwo kwihangira imirimo, kugabanya ibishingwe n\u2019ubushobozi bwo gukora ibicuruzwa bikenewe buri munsi.",
          en: "Hands-on entrepreneurship skill, local market readiness, and foundational hygiene formulation knowledge.",
          fr: "Comp\xE9tence entrepreneuriale pratique, ma\xEEtrise de l\u2019hygi\xE8ne et autonomie de production locale."
        },
        trainingProcess: {
          rw: "1. Amasomo y\u2019ubuziranenge n\u2019umutekano \xB7 2. Gupima no kuvanga ibikoresho \xB7 3. Kuyitunganya no kuyifunga neza.",
          en: "1. Safety & hygiene orientation \xB7 2. Ingredient measurement & mixing \xB7 3. Molding, curing, and commercial packaging.",
          fr: "1. S\xE9curit\xE9 et hygi\xE8ne \xB7 2. Dosage et m\xE9lange \xB7 3. Moulage, s\xE9chage et emballage."
        },
        requirements: {
          rw: "Kwiyandikisha mu mahugurwa ya ISHANGI (30,000 RWF ku mahugurwa yose uko ari atatu) no kwitabira imyitozo ngiro.",
          en: "Active ISHANGI training registration (30,000 RWF covers all three certification tracks) and full practical attendance.",
          fr: "Inscription active au programme ISHANGI (30 000 RWF couvrant les 3 volets) et pr\xE9sence aux travaux pratiques."
        },
        announcement: {
          rw: "Amatariki y\u2019icyiciro gishya atangazwa n\u2019abarimu ba ISHANGI nyuma yo kwiyandikisha.",
          en: "Upcoming cohort dates and workshop instructions are published by ISHANGI trainers in the schedule below.",
          fr: "Les dates de session sont publi\xE9es par nos formateurs ci-dessous."
        },
        durationText: "Module 1 of 3",
        images: [],
        status: "active",
        updatedAt: now
      },
      {
        id: "trn-prog-mushroom",
        key: "mushroom_cultivation",
        title: {
          rw: "Guhinga Ibihumyo (Mushroom Cultivation)",
          en: "Mushroom Cultivation",
          fr: "Culture des Champignons"
        },
        shortSummary: {
          rw: "Amahugurwa yo guhinga ibihumyo bitanga umusaruro mwiza mu mwanya muto.",
          en: "Comprehensive practical instruction in substrate preparation, spawning, humidity control, and harvesting.",
          fr: "Formation pratique \xE0 la pr\xE9paration des substrats, l\u2019ensemencement, la gestion de l\u2019humidit\xE9 et la r\xE9colte."
        },
        description: {
          rw: "Abanyeshuri biga gutegura imifuka y\u2019ibihumyo, gukoresha imbuto nziza, kugenzura ubuhehere n\u2019umwuka, kurwanya indwara n\u2019uburyo bwo gusarura no kubika ibihumyo.",
          en: "Trainees master clean substrate sterilization, spawn inoculation, fruiting house climate care, contamination prevention, and post-harvest handling.",
          fr: "Ma\xEEtrise de la st\xE9rilisation des substrats, de l\u2019inoculation, du contr\xF4le climatique et de la r\xE9colte."
        },
        benefits: {
          rw: "Umusaruro wihuse wuzuye intungamubiri n\u2019amahirwe y\u2019ubucuruzi mu miryango n\u2019amasoko y\u2019akarere.",
          en: "High-nutrition crop production on compact space with fast turnaround and reliable household income potential.",
          fr: "Production rapide \xE0 haute valeur nutritive sur surface r\xE9duite avec d\xE9bouch\xE9s locaux."
        },
        trainingProcess: {
          rw: "1. Gutegura ibikoresho n\u2019imifuka \xB7 2. Gutera imbuto mu isuku \xB7 3. Kwita ku kazu k\u2019ibihumyo no gusarura.",
          en: "1. Substrate prep & sterilization \xB7 2. Clean inoculation & incubation \xB7 3. Fruiting management & clean harvest.",
          fr: "1. Pr\xE9paration des substrats \xB7 2. Ensemencement propre \xB7 3. Gestion de fructification et r\xE9colte."
        },
        requirements: {
          rw: "Kuba wariyandikishije muri gahunda ya ISHANGI (30,000 RWF) no gukora umukoro ngiro.",
          en: "Registered participant in the ISHANGI 3-track certification program and completion of practical farm assessment.",
          fr: "Participant inscrit au programme ISHANGI et validation pratique."
        },
        announcement: {
          rw: "Imyitozo ikorerwa mu mabwiriza y\u2019isuku mu kigo cy\u2019amahugurwa.",
          en: "Trainers announce practical lab and greenhouse sessions directly in your participant portal.",
          fr: "Les s\xE9ances pratiques sont annonc\xE9es par les formateurs dans l\u2019espace participant."
        },
        durationText: "Module 2 of 3",
        images: [],
        status: "active",
        updatedAt: now
      },
      {
        id: "trn-prog-juice",
        key: "juice_making",
        title: {
          rw: "Gukora Umutobe (Juice Making)",
          en: "Juice Making",
          fr: "Production de Jus Naturels"
        },
        shortSummary: {
          rw: "Kwiga gutunganya imitobe y\u2019imbuto z\u2019umwimerere mu isuku n\u2019ubuziranenge.",
          en: "Practical beverage processing covering fruit selection, hygienic extraction, preservation, and bottling.",
          fr: "Transformation des fruits : s\xE9lection, extraction hygi\xE9nique, conservation et mise en bouteille."
        },
        description: {
          rw: "Amahugurwa yigisha gutoranya imbuto nziza, isuku y\u2019ibikoresho, gukora umutobe utangiza ubuzima, kuwubika igihe kirekire mu buryo bwizewe no kuwufunga neza.",
          en: "Learners practice safe fruit sorting, food-grade sanitization, natural extraction, pasteurization and preservation methods, labeling, and shelf-life quality.",
          fr: "Tri des fruits, d\xE9sinfection alimentaire, extraction naturelle, pasteurisation et mise en bouteille."
        },
        benefits: {
          rw: "Kugabanya kwangirika kw\u2019imbuto no guhanga ibinyobwa bifite agaciro n\u2019ubuziranenge.",
          en: "Value addition to local Rwandan fruit harvests and safe production skills for food & beverage entrepreneurs.",
          fr: "Valorisation des r\xE9coltes locales et comp\xE9tences professionnelles en transformation alimentaire."
        },
        trainingProcess: {
          rw: "1. Isuku n\u2019amabwiriza y\u2019ibiribwa \xB7 2. Gutoranya no gukamura imbuto \xB7 3. Guteka, gupfunyika no kuringaniza igiciro.",
          en: "1. Food safety & hygiene \xB7 2. Extraction & blending \xB7 3. Safe preservation, bottling & quality check.",
          fr: "1. Hygi\xE8ne alimentaire \xB7 2. Extraction \xB7 3. Conservation et mise en bouteille."
        },
        requirements: {
          rw: "Kwitabira amasomo yose n\u2019isuzuma ngiro kugira ngo uhabwe impamyabumenyi ya ISHANGI.",
          en: "Full attendance and practical demonstration; completion alongside Soap Making and Mushroom Cultivation unlocks certification.",
          fr: "Pr\xE9sence compl\xE8te et validation pratique pour l\u2019obtention du certificat ISHANGI."
        },
        announcement: {
          rw: "Urangije ibyiciro byose uko ari bitatu ni we uhabwa Impamyabumenyi yemewe ya ISHANGI COMPANY LTD.",
          en: "Completing all three modules (Soap Making, Mushroom Cultivation, and Juice Making) qualifies you for the official ISHANGI Certificate.",
          fr: "La r\xE9ussite des trois modules donne droit au certificat officiel ISHANGI COMPANY LTD."
        },
        durationText: "Module 3 of 3",
        images: [],
        status: "active",
        updatedAt: now
      }
    ],
    trainingSchedules: [
      {
        id: "trn-sched-next",
        programKey: "all_programs",
        title: {
          rw: "Icyiciro Gishya cy\u2019Amahugurwa Yuzuye (Ibice 3)",
          en: "Upcoming Complete 3-Program Certification Intake",
          fr: "Prochaine Session Compl\xE8te (3 Programmes)"
        },
        startDate: "2027-01-15",
        endDate: "2027-02-15",
        location: "Rurango / Ruhango Headquarters",
        trainerName: "ISHANGI Training Department",
        announcement: {
          rw: "Kwiyandikisha birakinguye (30,000 RWF). Abarimu bazamenyesha abiyandikishije igihe amasomo atangira.",
          en: "Registration is open (30,000 RWF fee). Registered participants receive exact session timetables from ISHANGI trainers.",
          fr: "Les inscriptions sont ouvertes (30 000 RWF). Les formateurs confirmeront l\u2019horaire exact aux inscrits."
        },
        capacity: 30,
        status: "upcoming",
        createdAt: now
      }
    ],
    trainingRegistrations: [],
    certificates: [],
    groupMediaPrograms: [],
    groupActivities: [],
    galleryItems: [],
    wholesalePartners: [],
    videos: [
      {
        id: "vid-sample-1",
        title: {
          rw: "Uko ISHANGI COMPANY LTD Itanga Ubuvuzi Bufite Ireme",
          en: "How ISHANGI COMPANY LTD Delivers Quality Healthcare & Trusted Medicines",
          fr: "Comment ISHANGI COMPANY LTD Offre des Soins de Qualit\xE9"
        },
        description: {
          rw: "Icyitegererezo cy\u2019amashusho: umuyobozi ashobora kongeramo amashusho menshi avuye kuri YouTube, Vimeo cyangwa akohereza dosiye ya video.",
          en: "Sample video item: administrators can add unlimited videos from YouTube, Vimeo, or upload video files directly from the Admin Dashboard.",
          fr: "Vid\xE9o de d\xE9monstration : ajoutez un nombre illimit\xE9 de vid\xE9os via YouTube, Vimeo ou t\xE9l\xE9versement direct."
        },
        category: "healthcare_education",
        sourceType: "youtube",
        videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
        thumbnailUrl: "",
        featured: true,
        status: "published",
        publishedAt: now.slice(0, 10),
        createdAt: now
      }
    ],
    news: [
      {
        id: "news-sample-1",
        title: {
          rw: "ISHANGI COMPANY LTD Ikomeje Serivisi z\u2019Ubuvuzi n\u2019Imiti i Ruhango",
          en: "ISHANGI COMPANY LTD Expands Healthcare Consultations & Wholesale Supply from Ruhango",
          fr: "ISHANGI COMPANY LTD D\xE9veloppe ses Consultations et son Approvisionnement depuis Ruhango"
        },
        summary: {
          rw: "Abakiriya ku giti cyabo, amafarumasi n\u2019amavuriro bashobora gutumiza imiti cyangwa gusaba gahunda yo kubonana na muganga.",
          en: "Patients, pharmacies, clinics, and hospitals can now order medicines online, apply as wholesale partners, and book doctor appointments.",
          fr: "Commandes en ligne, partenariats grossistes et prise de rendez-vous m\xE9dicaux d\xE9sormais disponibles."
        },
        content: {
          rw: "Iri tangazo ry\u2019icyitegererezo rishobora guhindurwa cyangwa kongerwaho andi makuru menshi mu buyobozi bwa ISHANGI COMPANY LTD.",
          en: "Sample announcement article editable in the Admin Dashboard News & Videos manager.",
          fr: "Article de d\xE9monstration modifiable depuis le panneau d\u2019administration."
        },
        category: "Company News",
        imageUrl: "",
        status: "published",
        publishedAt: now.slice(0, 10),
        createdAt: now
      }
    ],
    inquiries: [],
    testimonials: [
      {
        id: "test-demo-1",
        customerName: "Umukiriya i Ruhango",
        title: {
          rw: "Serivisi Yihuse n\u2019Imiti Ifunze Neza",
          en: "Responsive Healthcare Guidance & Reliable Packaging",
          fr: "Accompagnement attentif et emballage soign\xE9"
        },
        content: {
          rw: "Iki ni icyitegererezo cy\u2019ubuhamya. Umuyobozi ashyiraho ubuhamya bw\u2019ukuri bwemejwe n\u2019abakiriya.",
          en: "Demonstration placeholder testimonial. Replace with verified, consented customer feedback in the Admin Dashboard.",
          fr: "T\xE9moignage de d\xE9monstration modifiable depuis l\u2019administration."
        },
        type: "written",
        videoUrl: "",
        imageUrl: "",
        location: "Ruhango, Rwanda",
        date: "2026-11-10",
        status: "published",
        consentVerified: true,
        isDemoEntry: true,
        createdAt: now
      }
    ],
    siteContent: {
      slogan: {
        rw: "Ubuvuzi bufite ireme.",
        en: "Quality Healthcare You Can Trust.",
        fr: "Des soins de sant\xE9 de qualit\xE9."
      },
      announcementEnabled: true,
      announcement: {
        rw: "Icyicaro gikuru i Ruhango, Rwanda \xB7 Serivisi z\u2019ubuvuzi, imiti n\u2019ubufasha bw\u2019abaganga \xB7 Telefoni: +250 785 408 252",
        en: "Head Office in Ruhango, Rwanda \xB7 Healthcare Services, Medicines & Wholesale Supply \xB7 Phone: +250 785 408 252",
        fr: "Si\xE8ge \xE0 Ruhango, Rwanda \xB7 Soins de sant\xE9, m\xE9dicaments et vente en gros \xB7 T\xE9l : +250 785 408 252"
      },
      heroHeadline: {
        rw: "Ubuvuzi bufite ireme.",
        en: "Quality Healthcare & Trusted Medicines.",
        fr: "Des Soins de Qualit\xE9 et des M\xE9dicaments Fiables."
      },
      heroSubheadline: {
        rw: "Turaguha serivisi z\u2019ubuvuzi, imiti yizewe, n\u2019ubufasha bw\u2019abaganga. Tugufasha kubona ubuvuzi n\u2019imiti bikwiye mu buryo bworoshye kandi bwizewe.",
        en: "We provide healthcare services, reliable herbal and general medicines, wholesale distribution, and doctor consultation support across Rwanda.",
        fr: "Nous offrons des services de sant\xE9, des m\xE9dicaments fiables, une distribution en gros et un accompagnement m\xE9dical au Rwanda."
      },
      heroImage: UPLOADED_CEO_HERO_IMAGE,
      aboutHistory: {
        rw: "ISHANGI COMPANY LTD iyoborwa na Dr. Tugirimana Victor i Ruhango mu Rwanda. Ikigo gitanga serivisi z\u2019ubuvuzi, imiti y\u2019ibimera n\u2019imiti rusange, ubufasha bw\u2019abaganga, n\u2019ikwirakwiza ry\u2019imiti ku mafarumasi, amavuriro n\u2019abakiriya ku giti cyabo.",
        en: "Led by Dr. Tugirimana Victor in Ruhango, Rwanda, ISHANGI COMPANY LTD delivers healthcare services, herbal and general medicines, medical consultations, and reliable distribution to pharmacies, clinics, hospitals, and individuals.",
        fr: "Dirig\xE9e par le Dr Tugirimana Victor \xE0 Ruhango au Rwanda, ISHANGI COMPANY LTD fournit des services m\xE9dicaux, des m\xE9dicaments et une distribution fiable."
      },
      aboutMission: {
        rw: "Kugeza ku baturarwanda ubuvuzi bufite ireme, imiti yizewe n\u2019ubufasha bw\u2019abaganga mu buryo bworoshye, bwubaha ubuzima kandi bufite isuku.",
        en: "To deliver accessible, quality healthcare services, reliable medicines, and professional medical consultations across Rwanda.",
        fr: "Offrir des services de sant\xE9 accessibles et de qualit\xE9 ainsi que des m\xE9dicaments fiables partout au Rwanda."
      },
      aboutVision: {
        rw: "Kuba ikigo cy\u2019icyitegererezo mu Rwanda mu gutanga ubuvuzi bufite ireme, imiti yizewe n\u2019imikoranire ihamye n\u2019amavuriro n\u2019amafarumasi.",
        en: "To be a trusted national leader in accessible healthcare services, natural and general medicines, and institutional medical distribution.",
        fr: "Devenir une r\xE9f\xE9rence nationale reconnue pour la qualit\xE9 des soins et la distribution m\xE9dicale."
      },
      aboutValues: {
        rw: "Icyizere, Ubuziranenge mu Buvuzi, Ubunyamwuga, Ubudahemuka, no Kwita ku Bakiriya.",
        en: "Trust, Clinical Integrity, Quality Assurance, Accessibility, and Patient Care.",
        fr: "Confiance, Int\xE9grit\xE9 Clinique, Assurance Qualit\xE9, Accessibilit\xE9 et \xC9coute."
      },
      qualityCommitment: {
        rw: "Buri muti ugaragaza uburyo bwo kuwukoresha, uko ubikwa, icyitonderwa n\u2019amakuru yemejwe n\u2019ubuyobozi bw\u2019ikigo.",
        en: "Every medicine entry maintains administrator-verified composition, storage guidance, warnings, and clear supply availability.",
        fr: "Chaque fiche m\xE9dicament pr\xE9sente des informations v\xE9rifi\xE9es, des conseils de conservation et des pr\xE9cautions d\u2019emploi."
      },
      herbalApproach: {
        rw: "Duhuza ubumenyi bw\u2019ibimera gakondo n\u2019amabwiriza y\u2019isuku n\u2019ubuziranenge mu buvuzi bwa none.",
        en: "We unite responsible herbal preparation with structured medical consultation and modern hygiene oversight.",
        fr: "Nous associons pr\xE9paration botanique rigoureuse et encadrement m\xE9dical moderne."
      },
      distributionNetwork: {
        rw: "Dutanga imiti ku giti cyabo no mu buryo bw\u2019abaranguzi ku mafarumasi, amavuriro, ibitaro n\u2019ibigo mu turere twose tw\u2019u Rwanda.",
        en: "Supplying individuals, pharmacies, clinics, hospitals, and medical organizations across Rwanda from our Ruhango headquarters.",
        fr: "Approvisionnement des particuliers, pharmacies, cliniques et h\xF4pitaux dans tout le Rwanda depuis Ruhango."
      },
      companyProfile: {
        rw: "ISHANGI COMPANY LTD \xB7 Intego: Ubuvuzi bufite ireme. \xB7 Umuyobozi: Dr. Tugirimana Victor \xB7 Ruhango, Rwanda.",
        en: "ISHANGI COMPANY LTD \xB7 Quality Healthcare You Can Trust. \xB7 Director: Dr. Tugirimana Victor \xB7 Ruhango, Rwanda.",
        fr: "ISHANGI COMPANY LTD \xB7 Des soins de sant\xE9 de qualit\xE9. \xB7 Directeur : Dr Tugirimana Victor \xB7 Ruhango, Rwanda."
      },
      directorName: "Dr. Tugirimana Victor",
      directorRole: {
        rw: "Umuyobozi Mukuru wa ISHANGI COMPANY LTD",
        en: "Company Director",
        fr: "Directeur G\xE9n\xE9ral"
      },
      phone: "+250 785 408 252",
      whatsapp: "+250785408252",
      email: "ishangicompony@gmail.com",
      headOfficeAddress: {
        rw: "Ruhango, Intara y\u2019Amajyepfo, Rwanda",
        en: "Ruhango, Southern Province, Rwanda",
        fr: "Ruhango, Province du Sud, Rwanda"
      },
      openingHours: "Mon \u2013 Sat: 08:00 \u2013 18:00",
      socialLinks: {
        facebook: "",
        instagram: "",
        youtube: "",
        x: "",
        linkedin: ""
      },
      faqs: [
        {
          id: "faq-1",
          question: {
            rw: "Nashobora gutumiza imiti cyangwa gusaba gahunda ya muganga ntafite konti?",
            en: "Can I order medicines or book a doctor appointment without creating an account?",
            fr: "Puis-je commander des m\xE9dicaments ou prendre rendez-vous sans compte ?"
          },
          answer: {
            rw: "Yego. Ushobora gutumiza imiti cyangwa gusaba kubonana na muganga ako kanya ugahabwa nimero yo gukurikirana. Abakiriya n\u2019abaranguzi bashobora no gufungura konti kugira ngo barebe amateka y\u2019ibyo batumije.",
            en: "Yes. You can place retail/wholesale orders or request a doctor appointment immediately and receive a tracking reference, or optionally sign in to manage your account history.",
            fr: "Oui. Vous pouvez commander ou r\xE9server une consultation imm\xE9diatement avec un num\xE9ro de suivi, ou cr\xE9er un compte pour consulter votre historique."
          },
          sortOrder: 1
        },
        {
          id: "faq-2",
          question: {
            rw: "Amafarumasi, amavuriro n\u2019ibitaro babona bate igiciro cy\u2019abaranguzi?",
            en: "How do pharmacies, clinics, and hospitals apply for wholesale pricing?",
            fr: "Comment les pharmacies, cliniques et h\xF4pitaux obtiennent-ils les tarifs grossistes ?"
          },
          answer: {
            rw: "Jya mu gice cy\u2019Abafatanyabikorwa wuzuze urupapuro rwo kwiyandikisha nk\u2019umuranguzi cyangwa usabe devis. Ubuyobozi bwa ISHANGI buhita bugenzura ubusabe bwawe.",
            en: "Visit the Partners & Wholesale section to submit your business registration and quotation request. Our Ruhango team reviews and approves custom wholesale pricing.",
            fr: "Rendez-vous dans la section Partenaires pour soumettre votre inscription professionnelle et demander un devis."
          },
          sortOrder: 2
        }
      ],
      policies: {
        privacy: {
          rw: "ISHANGI COMPANY LTD ikoresha amakuru y\u2019abakiriya n\u2019abarwayi mu ibanga rikomeye hagamijwe gutanga serivisi z\u2019ubuvuzi, gahunda z\u2019abaganga n\u2019amakomandishi gusa.",
          en: "ISHANGI COMPANY LTD safeguards patient and customer details strictly for healthcare coordination, appointments, and medicine fulfillment.",
          fr: "ISHANGI COMPANY LTD prot\xE8ge les donn\xE9es des patients et clients exclusivement pour les soins et commandes."
        },
        terms: {
          rw: "Amakomandishi n\u2019amasezerano y\u2019abaranguzi yemezwa nyuma yo kugenzurwa n\u2019ikipe ya ISHANGI COMPANY LTD i Ruhango.",
          en: "Orders and wholesale allocations are confirmed subject to stock verification and company guidelines.",
          fr: "Les commandes sont confirm\xE9es sous r\xE9serve de disponibilit\xE9 et des conditions de l\u2019entreprise."
        },
        shipping: {
          rw: "Imiti ishobora gufatirwa ku mashami cyangwa ikagezwa mu turere twose tw\u2019u Rwanda.",
          en: "Medicines can be picked up at active ISHANGI branches or dispatched nationwide across Rwanda.",
          fr: "Retrait en agence ou livraison coordonn\xE9e dans tous les districts du Rwanda."
        },
        returns: {
          rw: "Imiti itafunguwe kandi ifite umufuniko utangiritse igenzurwa mu minsi 7 hifashishijwe +250 785 408 252.",
          en: "Unopened medicines with intact tamper-evident seals may be reviewed within 7 days via +250 785 408 252.",
          fr: "Les produits non ouverts avec sceau intact peuvent \xEAtre examin\xE9s sous 7 jours au +250 785 408 252."
        },
        medicalDisclaimer: {
          rw: "ITANGAZO RY\u2019UMUTEKANO W\u2019UBUZIMA: Amakuru yo ku rubuga ntasimbura isuzuma rya muganga. Buri muti utangwa hakurikijwe amabwiriza yemejwe n\u2019ubuyobozi bw\u2019ikigo kandi ubuhamya bw\u2019abakiriya bugaragaza ibyababayeho ku giti cyabo gusa.",
          en: "MEDICAL NOTICE: Website content does not replace an in-person clinical diagnosis. Medicine information is verified by ISHANGI administrators, and customer testimonials represent individual experiences only.",
          fr: "AVERTISSEMENT M\xC9DICAL : Le contenu informatif ne remplace pas un diagnostic clinique en personne."
        }
      },
      aboutObjectives: {
        rw: "1. Gutanga serivisi z\u2019ubuvuzi n\u2019imiti yizewe ku barwayi n\u2019ibigo by\u2019ubuzima. 2. Guteza imbere ubumenyi ngiro mu gukora isabune, guhinga ibihumyo no gutunganya umutobe. 3. Gushyigikira urubyiruko n\u2019umuryango binyuze muri ISHANGI GROUP.",
        en: "1. Deliver trustworthy healthcare consultations and reliable retail/wholesale medicines. 2. Equip citizens with certified practical skills in soap making, mushroom cultivation, and juice processing. 3. Advance youth media, sports, arts, and community outreach through ISHANGI GROUP.",
        fr: "1. Fournir des soins de sant\xE9 fiables et des m\xE9dicaments de qualit\xE9. 2. Former aux m\xE9tiers pratiques (savon, champignons, jus). 3. Promouvoir les m\xE9dias, le sport et l\u2019action sociale via ISHANGI GROUP."
      },
      groupIntro: {
        rw: "ISHANGI GROUP ni ishami rikorera munsi ya ISHANGI COMPANY LTD ryita ku itangazamakuru (Ishangi Radio & TV Online), imyidagaduro, siporo, amarushanwa y\u2019impano, sinema n\u2019ibikorwa byo gufasha abaturage.",
        en: "ISHANGI GROUP is the creative, media, sports, and social-impact subsidiary department operating under ISHANGI COMPANY LTD\u2014uniting Ishangi Radio & TV Online, entertainment, football, talent discovery, film production, and community outreach.",
        fr: "ISHANGI GROUP est la filiale de m\xE9dias, sport, culture et impact social op\xE9rant sous ISHANGI COMPANY LTD."
      },
      groupHistory: {
        rw: "ISHANGI GROUP yashinzwe na ISHANGI COMPANY LTD kugira ngo igire uruhare mu guteza imbere imyidagaduro, impano z\u2019urubyiruko, umupira w\u2019amaguru no kugeza amakuru meza ku baturage.",
        en: "Established as a subsidiary of ISHANGI COMPANY LTD to extend community connection beyond healthcare\u2014supporting youth talent, community sports, broadcasting, and social outreach.",
        fr: "Cr\xE9\xE9e en tant que filiale d\u2019ISHANGI COMPANY LTD pour soutenir la jeunesse, le sport, la diffusion m\xE9diatique et l\u2019action sociale."
      },
      groupMission: {
        rw: "Guhanga udushya mu itangazamakuru, gufasha impano z\u2019urubyiruko, guteza imbere siporo no gushyigikira imibereho myiza y\u2019abaturage.",
        en: "To inform, inspire, and unite communities through broadcasting, cultural arts, youth football, film, and transparent community support.",
        fr: "Informer, inspirer et rassembler les communaut\xE9s par les m\xE9dias, les arts, le sport et l\u2019entraide."
      },
      groupVision: {
        rw: "Kuba urubuga rw\u2019icyitegererezo mu myidagaduro ifite indangagaciro, itangazamakuru ryubaka n\u2019iterambere ry\u2019impano mu Rwanda.",
        en: "To become a respected regional platform for uplifting media, sports development, talent cultivation, and meaningful social impact under ISHANGI COMPANY LTD.",
        fr: "Devenir une r\xE9f\xE9rence r\xE9gionale en m\xE9dias positifs, d\xE9veloppement sportif et soutien communautaire."
      },
      groupObjectives: {
        rw: "Gukora ibiganiro byubaka kuri Radio & TV Online, gutegura amarushanwa y\u2019umupira w\u2019amaguru n\u2019impano, gukina no gutunganya filime, no gufasha imiryango ikeneye ubufasha.",
        en: "Operate Ishangi Radio & TV Online programs, organize structured football and talent events, produce inspiring cinema, and coordinate community outreach.",
        fr: "Animer Ishangi Radio & TV Online, organiser des tournois et concours de talents, produire des films et soutenir la communaut\xE9."
      },
      groupImpact: {
        rw: "Ibikorwa byose bya ISHANGI GROUP bitangazwa n\u2019ubuyobozi nyuma y\u2019ibikorwa nyakuri byabaye mu baturage.",
        en: "Published outreach activities, media broadcasts, sports events, and talent milestones are documented directly by ISHANGI administrators.",
        fr: "Les activit\xE9s, diffusions et initiatives communautaires sont document\xE9es directement par l\u2019\xE9quipe ISHANGI."
      },
      radioStreamUrl: "",
      radioShowTitle: "Ishangi Radio Online",
      tvStreamUrl: "",
      tvShowTitle: "Ishangi TV Online",
      trainingRegistrationFeeRwf: 3e4,
      companyDomain: process.env.COMPANY_DOMAIN || "www.ishangicompany.com",
      groupDomain: process.env.GROUP_DOMAIN || "group.ishangicompany.com",
      useExternalDomainLinks: false,
      announcementTarget: "both"
    },
    users: [],
    auditLogs: [],
    newsletter: []
  };
}
var LEGACY_INVENTED_PRICES = {
  "ISH-HW-001": 15e3,
  "ISH-HS-002": 18e3,
  "ISH-HW-003": 14e3,
  "ISH-TH-004": 12e3,
  "ISH-GW-005": 1e4,
  "ISH-HS-006": 15e3,
  "ISH-HW-007": 13500,
  "ISH-HW-008": 16e3,
  "ISH-GW-009": 12500,
  "ISH-HS-010": 16500,
  "ISH-HS-011": 2e4,
  "ISH-TH-012": 13e3,
  "ISH-TH-013": 14500,
  "ISH-HS-014": 17500,
  "ISH-HS-015": 16e3
};
var OFFICIAL_ISHANGI_PRICE_LIST = {
  "ISH-TH-004": { name: "Umunyagasozi", retailPriceRwf: 8500, wholesalePriceRwf: 6e3 },
  "ISH-TH-013": { name: "Mudahusha", retailPriceRwf: 8500, wholesalePriceRwf: 6e3 },
  "ISH-HW-007": { name: "Sinamoni", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-TH-012": { name: "Habatunemu", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-HS-014": { name: "Lion Seragati", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-HW-003": { name: "Rusendina", retailPriceRwf: 5e3, wholesalePriceRwf: 3500 },
  "ISH-HW-008": { name: "Ineza", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-HS-002": { name: "Tongakati CPS", retailPriceRwf: 15e3, wholesalePriceRwf: 11500 },
  "ISH-HS-016": { name: "Green CPS", retailPriceRwf: 15e3, wholesalePriceRwf: 13500 },
  "ISH-HW-001": { name: "Ishangi Rowaga", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-HS-015": { name: "Gisenge CPS", retailPriceRwf: 3e4, wholesalePriceRwf: 26e3 },
  "ISH-HS-017": { name: "Redical", retailPriceRwf: 3e4, wholesalePriceRwf: 26e3 },
  "ISH-GW-018": { name: "Totolpest", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-HW-019": { name: "Terimbere Mugabo", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 },
  "ISH-HS-010": { name: "Detocs", retailPriceRwf: 7e3, wholesalePriceRwf: 4600 },
  "ISH-HS-006": { name: "Ishangi Product", retailPriceRwf: 9500, wholesalePriceRwf: 7e3 },
  "ISH-HS-011": { name: "Colodey Combine", retailPriceRwf: 5e3, wholesalePriceRwf: 3e3 }
};
function hydrateStoreData(raw, localFallback) {
  const initial = createInitialStoreData();
  const existingCategories = raw.categories && raw.categories.length > 0 ? [...raw.categories] : [...initial.categories];
  const existingCatIds = new Set(existingCategories.map((c) => c.id));
  for (const seedCat of initial.categories) {
    if (!existingCatIds.has(seedCat.id)) {
      existingCategories.push(seedCat);
    }
  }
  const localProductsById = new Map((localFallback?.products ?? []).map((p) => [p.id, p]));
  const localProductsBySku = new Map((localFallback?.products ?? []).map((p) => [p.sku, p]));
  const seedProductsById = new Map(initial.products.map((p) => [p.id, p]));
  const seedProductsBySku = new Map(initial.products.map((p) => [p.sku, p]));
  const rawInventory = raw.inventory && raw.inventory.length > 0 ? [...raw.inventory] : [...initial.inventory];
  const mappedBaseProducts = (raw.products && raw.products.length > 0 ? raw.products : initial.products).map((p) => {
    const localMatch = localProductsById.get(p.id) ?? localProductsBySku.get(p.sku);
    const seedMatch = seedProductsById.get(p.id) ?? seedProductsBySku.get(p.sku);
    const currentImages = Array.isArray(p.images) ? p.images.filter((img) => isAuthorizedImagePath(img)) : [];
    const shouldUpgradePdf = Boolean(
      seedMatch && seedMatch.images?.[0]?.startsWith("/assets/pdf-products/") && !currentImages[0]?.startsWith("/assets/pdf-products/")
    );
    const legacyPrice = LEGACY_INVENTED_PRICES[p.sku];
    const shouldResetLegacyPrice = shouldUpgradePdf && typeof legacyPrice === "number" && p.retailPriceRwf === legacyPrice;
    const officialEntry = OFFICIAL_ISHANGI_PRICE_LIST[p.sku];
    const isUnpricedLegacy = !p.retailPriceRwf || p.retailPriceRwf <= 0 || p.wholesalePriceRwf === null || p.wholesalePriceRwf === void 0 || shouldResetLegacyPrice;
    const shouldApplyOfficialPrice = Boolean(officialEntry && isUnpricedLegacy);
    const hasPlaceholderName = typeof p.name?.en === "string" && p.name.en.includes("Name Unclear");
    const resolvedName = shouldApplyOfficialPrice && officialEntry ? {
      en: officialEntry.name,
      rw: officialEntry.name,
      fr: officialEntry.name
    } : shouldUpgradePdf && seedMatch ? seedMatch.name : {
      ...p.name || { en: "", rw: "", fr: "" },
      en: hasPlaceholderName && officialEntry ? officialEntry.name : p.name?.en ?? "",
      fr: hasPlaceholderName && officialEntry ? officialEntry.name : p.name?.fr ?? "",
      rw: hasPlaceholderName && officialEntry ? officialEntry.name : p.name?.rw === "Igipfunyika cy\u2019Imiti Rusange (Clinic/Pharmacy)" ? "Igipfunyika cy\u2019Imiti Rusange y\u2019Amavuriro n\u2019Amafarumasi" : p.name?.rw ?? ""
    };
    return {
      ...p,
      name: resolvedName,
      shortSummary: shouldUpgradePdf && seedMatch ? seedMatch.shortSummary : p.shortSummary,
      description: shouldUpgradePdf && seedMatch ? seedMatch.description : p.description,
      medicalUse: shouldUpgradePdf && seedMatch ? seedMatch.medicalUse : p.medicalUse ?? { en: "", rw: "", fr: "" },
      packaging: shouldUpgradePdf && seedMatch ? seedMatch.packaging : p.packaging,
      packageSize: shouldUpgradePdf && seedMatch ? seedMatch.packageSize : p.packageSize,
      ingredients: shouldUpgradePdf && seedMatch ? seedMatch.ingredients : p.ingredients,
      usageInfo: shouldUpgradePdf && seedMatch ? seedMatch.usageInfo : p.usageInfo,
      manufacturerInfo: shouldUpgradePdf && seedMatch ? seedMatch.manufacturerInfo : p.manufacturerInfo,
      registrationInfo: shouldUpgradePdf && seedMatch ? seedMatch.registrationInfo : p.registrationInfo,
      warnings: shouldUpgradePdf && seedMatch ? seedMatch.warnings : p.warnings,
      storageInstructions: shouldUpgradePdf && seedMatch ? seedMatch.storageInstructions : p.storageInstructions,
      images: shouldUpgradePdf && seedMatch ? seedMatch.images : currentImages.length === 0 && seedMatch && seedMatch.images.length > 0 ? seedMatch.images : currentImages,
      retailPriceRwf: shouldApplyOfficialPrice && officialEntry ? officialEntry.retailPriceRwf : shouldResetLegacyPrice ? 0 : p.retailPriceRwf,
      wholesalePriceRwf: shouldApplyOfficialPrice && officialEntry ? officialEntry.wholesalePriceRwf : shouldResetLegacyPrice ? null : p.wholesalePriceRwf,
      featured: shouldUpgradePdf ? true : p.featured,
      productOrigin: p.productOrigin ?? "Rwanda",
      requiresPrescription: typeof p.requiresPrescription === "boolean" ? p.requiresPrescription : Boolean(localMatch?.requiresPrescription ?? seedMatch?.requiresPrescription)
    };
  });
  const keptBySku = /* @__PURE__ */ new Map();
  const idRemap = /* @__PURE__ */ new Map();
  const invCountByProd = /* @__PURE__ */ new Map();
  for (const inv of rawInventory) {
    invCountByProd.set(inv.productId, (invCountByProd.get(inv.productId) ?? 0) + 1);
  }
  for (const prod of mappedBaseProducts) {
    const skuKey = (prod.sku || prod.id).trim();
    const existing = keptBySku.get(skuKey);
    if (!existing) {
      keptBySku.set(skuKey, prod);
    } else {
      const existingHasInv = (invCountByProd.get(existing.id) ?? 0) > 0;
      const candidateHasInv = (invCountByProd.get(prod.id) ?? 0) > 0;
      const candidatePreferLocal = !existingHasInv && candidateHasInv;
      if (candidatePreferLocal) {
        idRemap.set(existing.id, prod.id);
        keptBySku.set(skuKey, {
          ...prod,
          requiresPrescription: prod.requiresPrescription || existing.requiresPrescription,
          images: prod.images.length >= existing.images.length ? prod.images : existing.images
        });
      } else {
        idRemap.set(prod.id, existing.id);
        keptBySku.set(skuKey, {
          ...existing,
          requiresPrescription: existing.requiresPrescription || prod.requiresPrescription,
          images: existing.images.length >= prod.images.length ? existing.images : prod.images
        });
      }
    }
  }
  const baseProducts = Array.from(keptBySku.values());
  const existingProdIds = new Set(baseProducts.map((p) => p.id));
  const existingProdSkus = new Set(baseProducts.map((p) => p.sku));
  const mergedProducts = [...baseProducts];
  const invMap = /* @__PURE__ */ new Map();
  for (const inv of rawInventory) {
    const targetProductId = idRemap.get(inv.productId) ?? inv.productId;
    const key = `${inv.branchId}::${targetProductId}`;
    const prev = invMap.get(key);
    if (!prev) {
      invMap.set(key, { ...inv, productId: targetProductId });
    } else {
      invMap.set(key, {
        ...prev,
        quantity: Math.max(prev.quantity, inv.quantity)
      });
    }
  }
  const existingInventory = Array.from(invMap.values());
  for (const seedProd of initial.products) {
    if (!existingProdIds.has(seedProd.id) && !existingProdSkus.has(seedProd.sku)) {
      mergedProducts.push(seedProd);
      const seedInv = initial.inventory.find((i) => i.productId === seedProd.id);
      if (seedInv) {
        const targetBranchId = raw.branches?.find((b) => b.isHeadquarters)?.id ?? raw.branches?.[0]?.id ?? seedInv.branchId;
        existingInventory.push({
          ...seedInv,
          branchId: targetBranchId
        });
      }
    }
  }
  const officialBranchPhoneById = /* @__PURE__ */ new Map([
    ["branch-ruhango-hq", "+250 785 408 252"],
    ["branch-bugesera-gashora", "+250 781 968 980"],
    ["branch-ngororero-gatega", "+250 722 508 252"],
    ["branch-nyamagabe-gasarenda", "+250 736 406 274"],
    ["branch-nagasabo", "+250 725 787 468"],
    ["branch-rusizi", "+250 729 627 702"],
    ["branch-huye", "+250 785 408 252"],
    ["branch-burera", "+250 785 408 252"]
  ]);
  const existingBranches = (raw.branches && raw.branches.length > 0 ? raw.branches : initial.branches).map((b) => {
    const rawPhone = typeof b.phone === "string" ? b.phone.trim() : "";
    const isLegacyPhone = !rawPhone || rawPhone.replace(/\s+/g, "") === "+250785402252";
    const resolvedPhone = isLegacyPhone ? officialBranchPhoneById.get(b.id) ?? rawPhone : rawPhone;
    const isGasabo = b.id === "branch-nagasabo";
    return {
      ...b,
      name: isGasabo && typeof b.name === "string" ? b.name.replace(/Nagasabo/gi, "Gasabo") : b.name,
      locationName: isGasabo && typeof b.locationName === "string" ? b.locationName.replace(/Nagasabo/gi, "Gasabo") : b.locationName,
      district: isGasabo && typeof b.district === "string" ? b.district.replace(/Nagasabo/gi, "Gasabo") : b.district,
      addressDescription: isGasabo && typeof b.addressDescription === "string" ? b.addressDescription.replace(/Nagasabo/gi, "Gasabo") : b.addressDescription,
      phone: resolvedPhone,
      image: sanitizeAuthorizedImage(b.image),
      province: b.province ?? "Southern Province",
      locationType: b.locationType ?? "branch",
      managerName: normalizeDirectorName(b.managerName)
    };
  });
  const existingBranchIds = new Set(existingBranches.map((b) => b.id));
  const branches = [...existingBranches];
  for (const seedBranch of initial.branches) {
    if (!existingBranchIds.has(seedBranch.id)) {
      branches.push(seedBranch);
    }
  }
  const rawSlogan = raw.siteContent?.slogan ?? initial.siteContent.slogan;
  const normalizedSlogan = {
    rw: rawSlogan.rw || initial.siteContent.slogan.rw,
    en: rawSlogan.en === "Ubuvuzi bufite ireme. \u2014 Quality Healthcare You Can Trust." ? "Quality Healthcare You Can Trust." : rawSlogan.en ?? "",
    fr: rawSlogan.fr === "Ubuvuzi bufite ireme. \u2014 Des soins de sant\xE9 de qualit\xE9." ? "Des soins de sant\xE9 de qualit\xE9." : rawSlogan.fr ?? ""
  };
  const rawProfile = raw.siteContent?.companyProfile ?? initial.siteContent.companyProfile;
  const normalizedProfile = {
    rw: fixLegacyDirectorString(rawProfile.rw || initial.siteContent.companyProfile.rw),
    en: fixLegacyDirectorString(
      rawProfile.en?.includes("Slogan: Ubuvuzi bufite ireme.") ? initial.siteContent.companyProfile.en : rawProfile.en ?? ""
    ),
    fr: fixLegacyDirectorString(
      rawProfile.fr?.includes("Slogan : Ubuvuzi bufite ireme.") ? initial.siteContent.companyProfile.fr : rawProfile.fr ?? ""
    )
  };
  const rawAboutHistory = raw.siteContent?.aboutHistory ?? initial.siteContent.aboutHistory;
  const normalizedAboutHistory = {
    rw: fixLegacyDirectorString(rawAboutHistory.rw || initial.siteContent.aboutHistory.rw),
    en: fixLegacyDirectorString(rawAboutHistory.en || initial.siteContent.aboutHistory.en),
    fr: fixLegacyDirectorString(rawAboutHistory.fr || initial.siteContent.aboutHistory.fr)
  };
  const hasLegacyDirectorError = Boolean(
    raw.siteContent?.directorName && /Twiringiyimana/i.test(raw.siteContent.directorName)
  );
  const rawHero = sanitizeAuthorizedImage(raw.siteContent?.heroImage);
  const normalizedHeroImage = raw.siteContent?.heroImage === void 0 || !rawHero && hasLegacyDirectorError || rawHero === PREVIOUS_CEO_SCREENSHOT || rawHero === LEGACY_CEO_BANNER_IMAGE ? OFFICIAL_COMPANY_LOGO : rawHero;
  const fixLegacyPhoneText = (text) => text.replace(/\+250\s*785\s*402\s*252/g, "+250 785 408 252");
  const rawMainPhone = typeof raw.siteContent?.phone === "string" ? raw.siteContent.phone.trim() : "";
  const normalizedPhone = !rawMainPhone || rawMainPhone.replace(/\s+/g, "") === "+250785402252" ? initial.siteContent.phone : rawMainPhone;
  const rawWhatsapp = typeof raw.siteContent?.whatsapp === "string" ? raw.siteContent.whatsapp.trim() : "";
  const normalizedWhatsapp = !rawWhatsapp || rawWhatsapp.replace(/\s+/g, "") === "+250785402252" ? initial.siteContent.whatsapp : rawWhatsapp;
  const rawPolicies = {
    ...initial.siteContent.policies,
    ...raw.siteContent?.policies || {}
  };
  const normalizedPolicies = Object.fromEntries(
    Object.entries(rawPolicies).map(([k, val]) => [
      k,
      val && typeof val === "object" ? {
        rw: fixLegacyPhoneText(val.rw || ""),
        en: fixLegacyPhoneText(val.en || ""),
        fr: fixLegacyPhoneText(val.fr || "")
      } : val
    ])
  );
  const normalizedFaqs = (raw.siteContent?.faqs ?? initial.siteContent.faqs).map((faq) => ({
    ...faq,
    answer: faq.answer ? {
      rw: fixLegacyPhoneText(faq.answer.rw || ""),
      en: fixLegacyPhoneText(faq.answer.en || ""),
      fr: fixLegacyPhoneText(faq.answer.fr || "")
    } : faq.answer
  }));
  const rawAnnouncement = raw.siteContent?.announcement ?? initial.siteContent.announcement;
  const normalizedAnnouncement = rawAnnouncement ? {
    rw: fixLegacyPhoneText(rawAnnouncement.rw || ""),
    en: fixLegacyPhoneText(rawAnnouncement.en || ""),
    fr: fixLegacyPhoneText(rawAnnouncement.fr || "")
  } : rawAnnouncement;
  const siteContent = {
    ...initial.siteContent,
    ...raw.siteContent || {},
    phone: normalizedPhone,
    whatsapp: normalizedWhatsapp,
    announcement: normalizedAnnouncement,
    faqs: normalizedFaqs,
    heroImage: normalizedHeroImage,
    slogan: normalizedSlogan,
    aboutHistory: normalizedAboutHistory,
    companyProfile: normalizedProfile,
    openingHours: raw.siteContent?.openingHours ?? initial.siteContent.openingHours,
    directorName: normalizeDirectorName(raw.siteContent?.directorName),
    socialLinks: {
      ...initial.siteContent.socialLinks,
      ...raw.siteContent?.socialLinks || {}
    },
    policies: normalizedPolicies
  };
  const testimonials = (raw.testimonials && raw.testimonials.length > 0 ? raw.testimonials : initial.testimonials).map(
    (t) => ({
      ...t,
      imageUrl: sanitizeAuthorizedImage(t.imageUrl),
      customerName: t.customerName === "Demo \u2014 Umukiriya i Ruhango" ? "Umukiriya i Ruhango" : t.customerName
    })
  );
  const doctors = (raw.doctors && raw.doctors.length > 0 ? raw.doctors : initial.doctors).map((d) => ({
    ...d,
    fullName: fixLegacyDirectorString(d.fullName ?? ""),
    phone: typeof d.phone === "string" && d.phone.replace(/\s+/g, "") === "+250785402252" ? "+250 785 408 252" : d.phone,
    photoUrl: sanitizeAuthorizedImage(d.photoUrl)
  }));
  const videos = (raw.videos && raw.videos.length > 0 ? raw.videos : initial.videos).map((v) => ({
    ...v,
    thumbnailUrl: sanitizeAuthorizedImage(v.thumbnailUrl),
    targetSite: v.targetSite === "group" || v.targetSite === "both" ? v.targetSite : "company"
  }));
  const news = (raw.news && raw.news.length > 0 ? raw.news : initial.news).map((n) => ({
    ...n,
    imageUrl: sanitizeAuthorizedImage(n.imageUrl),
    targetSite: n.targetSite === "group" || n.targetSite === "both" ? n.targetSite : "company"
  }));
  const localOrdersById = new Map((localFallback?.orders ?? []).map((o) => [o.id, o]));
  const orders = (raw.orders ?? []).map((o) => ({
    ...o,
    paymentMethod: o.paymentMethod ?? localOrdersById.get(o.id)?.paymentMethod,
    prescriptionVerified: o.prescriptionVerified ?? localOrdersById.get(o.id)?.prescriptionVerified,
    prescriptionVerifiedBy: o.prescriptionVerifiedBy ?? localOrdersById.get(o.id)?.prescriptionVerifiedBy,
    prescriptionVerifiedAt: o.prescriptionVerifiedAt ?? localOrdersById.get(o.id)?.prescriptionVerifiedAt,
    prescriptionInfo: o.prescriptionInfo ?? localOrdersById.get(o.id)?.prescriptionInfo
  }));
  const stockMovements = (raw.stockMovements ?? initial.stockMovements).map((m) => ({
    ...m,
    productId: idRemap.get(m.productId) ?? m.productId,
    actorName: fixLegacyDirectorString(m.actorName ?? "")
  }));
  const rawPromotions = raw.promotions && raw.promotions.length > 0 ? raw.promotions : localFallback?.promotions && localFallback.promotions.length > 0 ? localFallback.promotions : initial.promotions;
  const promotions = rawPromotions.map((p) => ({
    ...p,
    imageUrl: sanitizeAuthorizedImage(p.imageUrl),
    targetSite: p.targetSite === "group" || p.targetSite === "both" ? p.targetSite : "company"
  }));
  const rawTrainingPrograms = raw.trainingPrograms && raw.trainingPrograms.length > 0 ? raw.trainingPrograms : localFallback?.trainingPrograms && localFallback.trainingPrograms.length > 0 ? localFallback.trainingPrograms : initial.trainingPrograms;
  const trainingPrograms = rawTrainingPrograms.map((tp) => ({
    ...tp,
    images: Array.isArray(tp.images) ? tp.images.filter((img) => isAuthorizedImagePath(img)) : []
  }));
  const trainingSchedules = raw.trainingSchedules && raw.trainingSchedules.length > 0 ? raw.trainingSchedules : localFallback?.trainingSchedules && localFallback.trainingSchedules.length > 0 ? localFallback.trainingSchedules : initial.trainingSchedules;
  const trainingRegistrations = raw.trainingRegistrations ?? localFallback?.trainingRegistrations ?? [];
  const certificates = raw.certificates ?? localFallback?.certificates ?? [];
  const groupMediaPrograms = (raw.groupMediaPrograms ?? localFallback?.groupMediaPrograms ?? []).map((gm) => ({
    ...gm,
    thumbnailUrl: sanitizeAuthorizedImage(gm.thumbnailUrl)
  }));
  const groupActivities = (raw.groupActivities ?? localFallback?.groupActivities ?? []).map((ga) => ({
    ...ga,
    imageUrl: sanitizeAuthorizedImage(ga.imageUrl)
  }));
  const galleryItems = (raw.galleryItems ?? localFallback?.galleryItems ?? []).map((g) => ({
    ...g,
    mediaUrl: g.mediaType === "photo" ? sanitizeAuthorizedImage(g.mediaUrl) : typeof g.mediaUrl === "string" ? g.mediaUrl.trim() : "",
    thumbnailUrl: sanitizeAuthorizedImage(g.thumbnailUrl)
  }));
  return {
    categories: existingCategories,
    products: mergedProducts,
    discountRules: raw.discountRules && raw.discountRules.length > 0 ? raw.discountRules : initial.discountRules,
    branches,
    inventory: existingInventory,
    stockMovements,
    orders,
    doctors,
    appointments: raw.appointments ?? [],
    promotions,
    trainingPrograms,
    trainingSchedules,
    trainingRegistrations,
    certificates,
    groupMediaPrograms,
    groupActivities,
    galleryItems,
    wholesalePartners: raw.wholesalePartners ?? [],
    videos,
    news,
    inquiries: raw.inquiries ?? [],
    testimonials,
    siteContent,
    users: (raw.users ?? []).map((u) => ({
      ...u,
      name: fixLegacyDirectorString(u.name ?? "")
    })),
    auditLogs: (raw.auditLogs ?? []).map((l) => ({
      ...l,
      actorName: fixLegacyDirectorString(l.actorName ?? "")
    })),
    newsletter: raw.newsletter ?? []
  };
}
var writeQueue = Promise.resolve();
var memoryCache = null;
var supabaseActive = false;
async function ensureDirectories() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(VIDEO_UPLOADS_DIR, { recursive: true });
}
async function getStorageStatus() {
  const configured = Boolean(getSupabaseAdminClient());
  const schemaReady = configured ? await checkSupabaseSchemaReady() : false;
  return {
    configured,
    schemaReady,
    engine: schemaReady ? "supabase" : "local-file"
  };
}
async function readStoreFileIfExists(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
async function readLocalStoreFallback() {
  try {
    await ensureDirectories();
  } catch (err) {
    if (!IS_SERVERLESS) throw err;
  }
  let parsed = await readStoreFileIfExists(STORE_PATH);
  let loadedFromBundled = false;
  if (!parsed && IS_SERVERLESS && BUNDLED_STORE_PATH !== STORE_PATH) {
    parsed = await readStoreFileIfExists(BUNDLED_STORE_PATH);
    loadedFromBundled = Boolean(parsed);
  }
  if (parsed) {
    const hydrated = hydrateStoreData(parsed);
    const changed = loadedFromBundled || (parsed.products?.length ?? 0) !== hydrated.products.length || JSON.stringify(parsed.products) !== JSON.stringify(hydrated.products) || JSON.stringify(parsed.branches) !== JSON.stringify(hydrated.branches) || JSON.stringify(parsed.doctors) !== JSON.stringify(hydrated.doctors) || JSON.stringify(parsed.promotions) !== JSON.stringify(hydrated.promotions) || JSON.stringify(parsed.trainingPrograms) !== JSON.stringify(hydrated.trainingPrograms) || JSON.stringify(parsed.trainingSchedules) !== JSON.stringify(hydrated.trainingSchedules) || JSON.stringify(parsed.videos) !== JSON.stringify(hydrated.videos) || JSON.stringify(parsed.news) !== JSON.stringify(hydrated.news) || JSON.stringify(parsed.testimonials) !== JSON.stringify(hydrated.testimonials) || JSON.stringify(parsed.siteContent) !== JSON.stringify(hydrated.siteContent) || JSON.stringify(parsed.stockMovements) !== JSON.stringify(hydrated.stockMovements) || JSON.stringify(parsed.users) !== JSON.stringify(hydrated.users) || JSON.stringify(parsed.auditLogs) !== JSON.stringify(hydrated.auditLogs);
    if (changed) {
      await persistLocalStore(hydrated);
    }
    return hydrated;
  }
  const initial = createInitialStoreData();
  await persistLocalStore(initial);
  return initial;
}
async function persistLocalStore(data) {
  try {
    await ensureDirectories();
    const tmpPath = `${STORE_PATH}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmpPath, STORE_PATH);
  } catch (err) {
    if (IS_SERVERLESS) {
      console.warn("Serverless local cache write skipped:", err);
      return;
    }
    throw err;
  }
}
async function readStore() {
  if (memoryCache && (supabaseActive || IS_SERVERLESS)) return memoryCache;
  const localOrSeed = await readLocalStoreFallback();
  try {
    const supa = await readStoreFromSupabase(localOrSeed);
    if (supa) {
      const hydrated = hydrateStoreData(supa, localOrSeed);
      const needsSync = hydrated.products.length !== supa.products.length || JSON.stringify(hydrated.siteContent) !== JSON.stringify(supa.siteContent) || JSON.stringify(hydrated.branches) !== JSON.stringify(supa.branches) || JSON.stringify(hydrated.doctors) !== JSON.stringify(supa.doctors) || JSON.stringify(hydrated.videos) !== JSON.stringify(supa.videos) || JSON.stringify(hydrated.news) !== JSON.stringify(supa.news) || JSON.stringify(hydrated.testimonials) !== JSON.stringify(supa.testimonials) || JSON.stringify(hydrated.stockMovements) !== JSON.stringify(supa.stockMovements) || JSON.stringify(hydrated.users) !== JSON.stringify(supa.users) || JSON.stringify(hydrated.auditLogs) !== JSON.stringify(supa.auditLogs) || hydrated.products.some((p) => {
        const orig = supa.products.find((sp) => sp.id === p.id);
        return !orig || JSON.stringify(orig.images) !== JSON.stringify(p.images) || orig.retailPriceRwf !== p.retailPriceRwf || orig.wholesalePriceRwf !== p.wholesalePriceRwf || JSON.stringify(orig.name) !== JSON.stringify(p.name);
      });
      if (needsSync) {
        await persistLocalStore(hydrated);
        await writeStoreToSupabase(hydrated).catch(
          (err) => console.error("Migration sync to Supabase failed:", err)
        );
      }
      supabaseActive = true;
      memoryCache = hydrated;
      return hydrated;
    }
  } catch (err) {
    console.error("Supabase read fallback to local store:", err);
  }
  supabaseActive = false;
  memoryCache = localOrSeed;
  return localOrSeed;
}
async function persistStore(data) {
  await persistLocalStore(data);
  try {
    const synced = await writeStoreToSupabase(data);
    supabaseActive = synced;
  } catch (err) {
    console.error("Supabase write failed (kept local copy):", err);
  }
  memoryCache = data;
}
async function updateStore(mutator) {
  let result;
  const task = writeQueue.then(async () => {
    const current = await readStore();
    const cloned = structuredClone(current);
    result = await mutator(cloned);
    await persistStore(cloned);
  });
  writeQueue = task.catch(() => {
  });
  await task;
  return result;
}
async function syncToSupabaseNow() {
  const configured = Boolean(getSupabaseAdminClient());
  if (!configured) {
    return { configured: false, schemaReady: false, synced: false };
  }
  const schemaReady = await checkSupabaseSchemaReady();
  if (!schemaReady) {
    return { configured: true, schemaReady: false, synced: false };
  }
  const current = memoryCache ?? await readLocalStoreFallback();
  const synced = await writeStoreToSupabase(current);
  supabaseActive = synced;
  memoryCache = current;
  return { configured: true, schemaReady, synced };
}

// src/lib/seoShared.ts
var DEFAULT_LOGO_PATH = "/assets/aistudio/ishangi-logo-transparent.png";
function slugifySeo(input, maxLen = 72) {
  return String(input || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, maxLen).replace(/-+$/g, "");
}
function getNewsSlug(post) {
  const rawTitle = post.title?.rw || post.title?.en || post.title?.fr || "news";
  const baseSlug = slugifySeo(rawTitle, 64) || "article";
  const idToken = slugifySeo(post.id, 32);
  if (!idToken) return baseSlug;
  if (baseSlug.endsWith(idToken)) return baseSlug;
  return `${baseSlug}-${idToken}`;
}
function pickLocalized(text, lang = "rw") {
  if (!text) return "";
  if (lang === "en") return (text.en || text.rw || text.fr || "").trim();
  if (lang === "fr") return (text.fr || text.rw || text.en || "").trim();
  return (text.rw || text.en || text.fr || "").trim();
}
function toAbsoluteUrl(baseUrl, maybeRelative) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (!maybeRelative || !maybeRelative.trim()) {
    return `${cleanBase}${DEFAULT_LOGO_PATH}`;
  }
  const value = maybeRelative.trim();
  if (/^https?:\/\//i.test(value)) return value;
  return `${cleanBase}${value.startsWith("/") ? value : `/${value}`}`;
}

// src/server/seo.ts
var KNOWN_STATIC_ROUTES = {
  "/": {
    title: "ISHANGI COMPANY LTD \u2014 Medicinal Plants & Herbal Products in Rwanda",
    description: "ISHANGI COMPANY LTD Rwanda offers medicinal plants in Rwanda, herbal products, natural plant products, medical consultations, medicine shop, and ISHANGI NEWS from Ruhango.",
    heading: "ISHANGI COMPANY LTD \u2014 Medicinal Plants & Herbal Products in Rwanda",
    summary: "Trusted herbal and natural plant products, medicinal products, pharmacy distribution, doctor consultations, training, and ISHANGI NEWS serving Ruhango and all of Rwanda.",
    changefreq: "daily",
    priority: "1.0"
  },
  "/about": {
    title: "About ISHANGI COMPANY LTD \u2014 Herbal Medicine & Healthcare in Rwanda",
    description: "Learn about ISHANGI COMPANY LTD, our mission, leadership under Dr. Tugirimana Victor, and our natural plant products and healthcare distribution network in Rwanda.",
    heading: "About ISHANGI COMPANY LTD",
    summary: "Discover our mission, vision, values, and commitment to safe medicinal plants and herbal products in Rwanda.",
    breadcrumb: "About Us",
    changefreq: "monthly",
    priority: "0.8"
  },
  "/pharmacy": {
    title: "Medicine Shop & Herbal Products in Rwanda | ISHANGI COMPANY LTD",
    description: "Browse medicinal products, herbal supplements, and natural plant products in Rwanda with transparent RWF prices, ICYO UVURA usage details, and direct ordering.",
    heading: "Medicine Shop \u2014 Herbal & Medicinal Products in Rwanda",
    summary: "Explore verified medicines, herbal formulas, and natural plant products available for retail and wholesale order from ISHANGI COMPANY LTD.",
    breadcrumb: "Pharmacy & Medicine Shop",
    changefreq: "daily",
    priority: "0.9"
  },
  "/services": {
    title: "Medical Services & Distribution | ISHANGI COMPANY LTD Rwanda",
    description: "Explore medical consultations, herbal medicine guidance, pharmacy retail, and wholesale distribution of medicinal products across Rwanda.",
    heading: "Healthcare & Distribution Services",
    summary: "Consultations, medication guidance, herbal product supply, and wholesale pharmacy distribution across Rwanda.",
    breadcrumb: "Services",
    changefreq: "monthly",
    priority: "0.7"
  },
  "/appointments": {
    title: "Book Doctor Consultation | ISHANGI COMPANY LTD Rwanda",
    description: "Schedule a consultation with ISHANGI COMPANY LTD doctors and herbal medicine specialists in Ruhango or online across Rwanda.",
    heading: "Doctors & Appointments",
    summary: "Connect with our doctors for guidance on medicinal products and natural plant remedies.",
    breadcrumb: "Doctors & Appointments",
    changefreq: "weekly",
    priority: "0.8"
  },
  "/virtual-care": {
    title: "Virtual Healthcare Guidance | ISHANGI COMPANY LTD Rwanda",
    description: "Access remote consultations and medicine guidance from ISHANGI COMPANY LTD healthcare specialists anywhere in Rwanda.",
    heading: "Virtual Care & Remote Guidance",
    summary: "Speak with our specialists remotely about medicinal plants and herbal product usage.",
    breadcrumb: "Virtual Care",
    changefreq: "monthly",
    priority: "0.7"
  },
  "/promotions": {
    title: "Promotions & Offers | ISHANGI COMPANY LTD Rwanda",
    description: "View current offers, seasonal promotions, and discounts on herbal products and natural plant medicines at ISHANGI COMPANY LTD.",
    heading: "Promotions & Featured Offers",
    summary: "Latest verified discounts and seasonal campaigns on ISHANGI medicinal products.",
    breadcrumb: "Promotions",
    changefreq: "weekly",
    priority: "0.7"
  },
  "/products-training": {
    title: "Herbal & Practical Skills Training | ISHANGI COMPANY LTD Rwanda",
    description: "Register for hands-on training in soap making, mushroom cultivation, and natural juice production with ISHANGI COMPANY LTD in Rwanda.",
    heading: "ISHANGI Products & Practical Training",
    summary: "Hands-on workshops covering practical production skills with official completion certificates.",
    breadcrumb: "Training",
    changefreq: "weekly",
    priority: "0.8"
  },
  "/certificates": {
    title: "Verify Training Certificate | ISHANGI COMPANY LTD Rwanda",
    description: "Verify official ISHANGI COMPANY LTD training certificates using a participant certificate number.",
    heading: "Certificate Verification",
    summary: "Confirm authenticity of issued ISHANGI COMPANY LTD training certificates.",
    breadcrumb: "Certificates",
    changefreq: "monthly",
    priority: "0.5"
  },
  "/wholesale": {
    title: "Wholesale Herbal & Medicinal Supply | ISHANGI COMPANY LTD Rwanda",
    description: "Partner with ISHANGI COMPANY LTD for wholesale supply of medicinal plants, herbal supplements, and pharmacy products in Rwanda.",
    heading: "Wholesale & Distribution Partners",
    summary: "Bulk supply partnerships for pharmacies, clinics, hospitals, and health retailers in Rwanda.",
    breadcrumb: "Wholesale",
    changefreq: "monthly",
    priority: "0.8"
  },
  "/locations": {
    title: "Branches & Locations in Rwanda | ISHANGI COMPANY LTD",
    description: "Find ISHANGI COMPANY LTD head office in Ruhango, branches, and partner pharmacies distributing herbal and medicinal products across Rwanda.",
    heading: "Branches & Distribution Locations",
    summary: "Visit our Ruhango headquarters and partner locations throughout Rwanda.",
    breadcrumb: "Locations",
    changefreq: "monthly",
    priority: "0.7"
  },
  "/news": {
    title: "ISHANGI NEWS \u2014 Herbal Health Updates & Videos in Rwanda",
    description: "Read ISHANGI NEWS articles, healthcare announcements, medicinal plant updates, and educational videos from ISHANGI COMPANY LTD Rwanda.",
    heading: "ISHANGI NEWS & Health Videos",
    summary: "Latest announcements, medicinal plant insights, and educational media from ISHANGI Rwanda.",
    breadcrumb: "ISHANGI NEWS",
    changefreq: "daily",
    priority: "0.9"
  },
  "/contact": {
    title: "Contact ISHANGI COMPANY LTD | Ruhango, Rwanda",
    description: "Contact ISHANGI COMPANY LTD in Ruhango, Rwanda for medicine orders, herbal product questions, consultations, and partnerships.",
    heading: "Contact ISHANGI COMPANY LTD",
    summary: "Reach our team via phone, WhatsApp, email, or inquiry form in Ruhango, Rwanda.",
    breadcrumb: "Contact",
    changefreq: "monthly",
    priority: "0.7"
  },
  "/group": {
    title: "ISHANGI GROUP \u2014 Radio, TV, Sports & Outreach in Rwanda",
    description: "Explore ISHANGI GROUP, the media, entertainment, sports, talent shows, films, and community outreach division of ISHANGI COMPANY LTD in Rwanda.",
    heading: "ISHANGI GROUP",
    summary: "ISHANGI Radio & TV Online, community outreach, sports, films, and talent programs.",
    breadcrumb: "ISHANGI GROUP",
    changefreq: "weekly",
    priority: "0.7"
  },
  "/group/about": {
    title: "About ISHANGI GROUP | ISHANGI COMPANY LTD Rwanda",
    description: "History, mission, vision, and community impact of ISHANGI GROUP in Rwanda.",
    heading: "About ISHANGI GROUP",
    summary: "Our media, sports, entertainment, and outreach mission across Rwanda.",
    breadcrumb: "About ISHANGI GROUP",
    changefreq: "monthly",
    priority: "0.6"
  },
  "/group/radio-tv": {
    title: "ISHANGI Radio & TV Online | ISHANGI GROUP Rwanda",
    description: "Listen to ISHANGI Radio and watch TV programs, interviews, and recorded broadcasts.",
    heading: "ISHANGI Radio & TV Online",
    summary: "Live broadcasts, health interviews, and recorded programs.",
    breadcrumb: "Radio & TV",
    changefreq: "weekly",
    priority: "0.6"
  },
  "/group/entertainment": {
    title: "Entertainment Events | ISHANGI GROUP Rwanda",
    description: "Discover entertainment activities and cultural events organized by ISHANGI GROUP.",
    heading: "Entertainment Events",
    summary: "Community entertainment and cultural programs across Rwanda.",
    breadcrumb: "Entertainment",
    changefreq: "weekly",
    priority: "0.5"
  },
  "/group/sports": {
    title: "Sports & Community Football | ISHANGI GROUP Rwanda",
    description: "Follow sports tournaments and community football activities by ISHANGI GROUP.",
    heading: "Sports & Football",
    summary: "Youth sports and community football events.",
    breadcrumb: "Sports",
    changefreq: "weekly",
    priority: "0.5"
  },
  "/group/talent-shows": {
    title: "Talent Shows | ISHANGI GROUP Rwanda",
    description: "Explore talent discovery programs and competitions hosted by ISHANGI GROUP.",
    heading: "Talent Shows",
    summary: "Supporting creative youth talent across Rwanda.",
    breadcrumb: "Talent Shows",
    changefreq: "weekly",
    priority: "0.5"
  },
  "/group/films": {
    title: "Films & Media Productions | ISHANGI GROUP Rwanda",
    description: "View films, educational productions, and cast details from ISHANGI GROUP.",
    heading: "Films & Productions",
    summary: "Educational and community media productions.",
    breadcrumb: "Films",
    changefreq: "monthly",
    priority: "0.5"
  },
  "/group/outreach": {
    title: "Community Outreach | ISHANGI GROUP Rwanda",
    description: "Learn how ISHANGI GROUP supports communities across Rwanda through outreach.",
    heading: "Community Outreach",
    summary: "Community impact initiatives led by ISHANGI GROUP.",
    breadcrumb: "Outreach",
    changefreq: "monthly",
    priority: "0.6"
  },
  "/group/gallery": {
    title: "Photo & Video Gallery | ISHANGI GROUP Rwanda",
    description: "Browse photos and videos from ISHANGI GROUP events, sports, films, and outreach.",
    heading: "ISHANGI GROUP Gallery",
    summary: "Photos and videos from community activities and events.",
    breadcrumb: "Gallery",
    changefreq: "weekly",
    priority: "0.5"
  }
};
function isLocalHost(host) {
  const lower = host.toLowerCase();
  return lower.startsWith("localhost") || lower.startsWith("127.0.0.1") || lower.startsWith("0.0.0.0") || lower.endsWith(".local");
}
function isPlaceholderUrlOrToken(value) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const upper = trimmed.toUpperCase();
  return upper === "MY_APP_URL" || upper.includes("YOUR_REAL_DOMAIN") || upper.includes("YOUR_DOMAIN") || upper.startsWith("CHANGE_ME") || upper.startsWith("YOUR_");
}
function normalizeCandidateOrigin(raw) {
  const trimmed = raw.trim();
  if (!trimmed || isPlaceholderUrlOrToken(trimmed)) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.host) return null;
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}
function detectExplicitSiteOrigin() {
  const candidates = [process.env.SITE_URL || "", process.env.APP_URL || ""];
  for (const candidate of candidates) {
    const normalized = normalizeCandidateOrigin(candidate);
    if (normalized) return normalized;
  }
  return null;
}
function detectHostingPlatformOrigin() {
  const candidates = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL || "",
    process.env.VERCEL_URL || "",
    process.env.URL || "",
    process.env.RENDER_EXTERNAL_URL || "",
    process.env.RAILWAY_PUBLIC_DOMAIN || ""
  ];
  for (const candidate of candidates) {
    const normalized = normalizeCandidateOrigin(candidate);
    if (normalized) return normalized;
  }
  return null;
}
function resolveCanonicalBaseUrl(req, store) {
  const explicitOrigin = detectExplicitSiteOrigin();
  if (explicitOrigin) {
    return explicitOrigin;
  }
  const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
  const host = (forwardedHost || req.get("host") || "").trim();
  if (host) {
    const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    const proto = isLocalHost(host) ? forwardedProto || req.protocol || "http" : "https";
    return `${proto}://${host}`.replace(/\/+$/, "");
  }
  const platformOrigin = detectHostingPlatformOrigin();
  if (platformOrigin) {
    return platformOrigin;
  }
  const configuredDomain = normalizeCandidateOrigin(store?.siteContent?.companyDomain || "");
  if (configuredDomain) {
    return configuredDomain;
  }
  return "http://localhost:3000";
}
function getPreferredCanonicalOrigin() {
  const explicitOrigin = detectExplicitSiteOrigin();
  if (!explicitOrigin) {
    return null;
  }
  try {
    const parsed = new URL(explicitOrigin);
    if (isLocalHost(parsed.host)) return null;
    return parsed;
  } catch {
    return null;
  }
}
function escapeXml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function buildRobotsTxt(baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /admin/",
    "Disallow: /api/",
    "Disallow: /api/admin/",
    "Disallow: /track",
    "",
    `Sitemap: ${cleanBase}/sitemap.xml`,
    ""
  ].join("\n");
}
function buildSitemapXml(baseUrl, store) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const nowDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const entries = Object.entries(KNOWN_STATIC_ROUTES).map(([route, meta]) => ({
    loc: `${cleanBase}${route}`,
    lastmod: nowDate,
    changefreq: meta.changefreq || "weekly",
    priority: meta.priority || "0.7"
  }));
  const publishedProducts = store.products.filter((p) => p.status === "published");
  for (const product of publishedProducts) {
    const loc = `${cleanBase}/products/${encodeURIComponent(product.slug)}`;
    const lastmod = (product.updatedAt || product.createdAt || nowDate).slice(0, 10);
    const title = pickLocalized(product.name, "rw") || product.sku;
    const images = (product.images || []).filter(Boolean).slice(0, 3).map((img) => ({
      loc: toAbsoluteUrl(cleanBase, img),
      title
    }));
    entries.push({
      loc,
      lastmod,
      changefreq: "weekly",
      priority: product.featured ? "0.9" : "0.8",
      images: images.length > 0 ? images : void 0
    });
  }
  const publishedNews = store.news.filter((n) => n.status === "published");
  for (const post of publishedNews) {
    const slug = getNewsSlug(post);
    const loc = `${cleanBase}/news/${encodeURIComponent(slug)}`;
    const lastmod = (/^\d{4}-\d{2}-\d{2}/.test(post.publishedAt || "") ? post.publishedAt : post.createdAt || nowDate).slice(0, 10);
    const title = pickLocalized(post.title, "rw") || "ISHANGI NEWS";
    const images = post.imageUrl ? [{ loc: toAbsoluteUrl(cleanBase, post.imageUrl), title }] : void 0;
    entries.push({
      loc,
      lastmod,
      changefreq: "monthly",
      priority: "0.8",
      images
    });
  }
  const urlNodes = entries.map((entry) => {
    const imageXml = (entry.images || []).map(
      (img) => `
    <image:image><image:loc>${escapeXml(img.loc)}</image:loc>${img.title ? `<image:title>${escapeXml(img.title)}</image:title>` : ""}</image:image>`
    ).join("");
    return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ""}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>${imageXml}
  </url>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlNodes}
</urlset>
`;
}

// server.ts
var ADMIN_PANEL_ROLES = [
  "Super Administrator",
  "Administrator",
  "Company Admin",
  "Group Admin",
  "Staff",
  "Doctor",
  "Pharmacist",
  "Trainer",
  "Media Manager",
  "Branch Manager",
  "Sales Staff",
  "Inventory Manager"
];
var PORT = Number(process.env.PORT || 3e3);
var rateBuckets = /* @__PURE__ */ new Map();
function rateLimit(keyPrefix, windowMs, maxRequests) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      return res.status(429).json({
        error: "Too many requests. Please wait a moment and try again."
      });
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}
function cleanString(value, maxLen = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}
function parseTargetSite(value, fallback = "company") {
  if (value === "company" || value === "group" || value === "both") return value;
  return fallback;
}
function matchesSiteTarget(targetSite, site, defaultSite = "company") {
  if (!site || site === "all") return true;
  const effective = targetSite ?? defaultSite;
  if (effective === "both") return true;
  return effective === site;
}
function isValidSafeUrl(value) {
  if (!value) return true;
  if (value.startsWith("/")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function isAllowedImageInput(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/uploads/videos/")) return false;
  return trimmed.startsWith("/uploads/") || trimmed.startsWith("/assets/pdf-products/") || trimmed.startsWith("/assets/aistudio/");
}
function appendAudit(draft, actor, action, entityType, entityId, details, explicitOrg) {
  const organization = explicitOrg ?? (isGroupScopedRole(actor.role) ? "GROUP" : "COMPANY");
  const entry = {
    id: `aud-${crypto3.randomUUID()}`,
    actorId: actor.userId,
    actorName: actor.name,
    actorRole: actor.role,
    organization,
    action,
    entityType,
    entityId,
    details: details.slice(0, 500),
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  draft.auditLogs.unshift(entry);
  if (draft.auditLogs.length > 500) {
    draft.auditLogs = draft.auditLogs.slice(0, 500);
  }
}
function getLogOrg(log) {
  if (log.organization === "GROUP" || log.organization === "COMPANY") return log.organization;
  return isGroupScopedRole(log.actorRole) ? "GROUP" : "COMPANY";
}
function computeProductTotalStock(store, productId) {
  return store.inventory.filter((inv) => inv.productId === productId).reduce((sum, inv) => sum + inv.quantity, 0);
}
function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
async function resolveSafeUploadFile(filename, primaryDir, fallbackDir) {
  const dirs = primaryDir === fallbackDir ? [primaryDir] : [primaryDir, fallbackDir];
  for (const dir of dirs) {
    const resolved = path2.resolve(dir, filename);
    if (!resolved.startsWith(dir + path2.sep)) {
      return null;
    }
    try {
      await fs2.access(resolved);
      return resolved;
    } catch {
    }
  }
  return null;
}
function createApiApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    if ((req.method === "GET" || req.method === "HEAD") && !req.path.startsWith("/api/") && !req.path.startsWith("/uploads/")) {
      const preferred = getPreferredCanonicalOrigin();
      const rawHost = String(req.headers["x-forwarded-host"] || req.get("host") || "").split(",")[0].trim();
      const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim().toLowerCase();
      if (preferred && rawHost && !isLocalHost(rawHost)) {
        const hostMatches = rawHost.toLowerCase() === preferred.host.toLowerCase();
        const protoMatches = rawProto === preferred.protocol.replace(":", "");
        if (!hostMatches || !protoMatches) {
          return res.redirect(301, `${preferred.origin}${req.originalUrl}`);
        }
      }
    }
    next();
  });
  app2.use(express.json({ limit: "32mb" }));
  app2.get("/uploads/:filename", async (req, res) => {
    const rawName = path2.basename(req.params.filename || "");
    if (!rawName || rawName.includes("..")) {
      return res.status(400).send("Invalid filename");
    }
    const resolved = await resolveSafeUploadFile(rawName, UPLOADS_DIR, BUNDLED_UPLOADS_DIR);
    if (!resolved) {
      return res.status(404).send("Not found");
    }
    res.sendFile(resolved);
  });
  app2.get("/uploads/videos/:filename", async (req, res) => {
    const rawName = path2.basename(req.params.filename || "");
    if (!rawName || rawName.includes("..")) {
      return res.status(400).send("Invalid filename");
    }
    const resolved = await resolveSafeUploadFile(rawName, VIDEO_UPLOADS_DIR, BUNDLED_VIDEO_UPLOADS_DIR);
    if (!resolved) {
      return res.status(404).send("Not found");
    }
    res.sendFile(resolved);
  });
  app2.get("/robots.txt", async (req, res) => {
    const store = await readStore().catch(() => void 0);
    const baseUrl = resolveCanonicalBaseUrl(req, store);
    res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400").type("text/plain; charset=utf-8").send(buildRobotsTxt(baseUrl));
  });
  app2.get("/sitemap.xml", async (req, res) => {
    try {
      const store = await readStore();
      const baseUrl = resolveCanonicalBaseUrl(req, store);
      res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600").type("application/xml; charset=utf-8").send(buildSitemapXml(baseUrl, store));
    } catch (err) {
      console.error("Sitemap generation error:", err);
      res.status(500).type("text/plain").send("Failed to generate sitemap.");
    }
  });
  app2.get("/api/bootstrap", async (req, res) => {
    try {
      const store = await readStore();
      const siteParam = cleanString(req.query.site, 20).toLowerCase();
      const siteFilter = siteParam === "company" || siteParam === "group" ? siteParam : "all";
      const stockByProduct = {};
      for (const product of store.products) {
        stockByProduct[product.id] = computeProductTotalStock(store, product.id);
      }
      const publishedProducts = store.products.filter((p) => p.status === "published").map((p) => ({
        ...p,
        totalStock: stockByProduct[p.id] ?? 0
      }));
      const activeBranches = store.branches.filter((b) => b.status === "active");
      const publishedTestimonials = store.testimonials.filter((t) => t.status === "published");
      const activeRules = store.discountRules.filter((r) => r.active);
      const activeDoctors = store.doctors.filter((d) => d.status === "active");
      const publishedVideos = store.videos.filter(
        (v) => v.status === "published" && matchesSiteTarget(v.targetSite, siteFilter, "company")
      );
      const publishedNews = store.news.filter(
        (n) => n.status === "published" && matchesSiteTarget(n.targetSite, siteFilter, "company")
      );
      const activePromotions = store.promotions.filter(
        (p) => (p.status === "active" || p.status === "upcoming") && matchesSiteTarget(p.targetSite, siteFilter, "company")
      );
      const activeTrainingPrograms = store.trainingPrograms.filter((tp) => tp.status === "active");
      const activeTrainingSchedules = store.trainingSchedules.filter(
        (ts) => ts.status !== "cancelled"
      );
      const publishedGroupMedia = store.groupMediaPrograms.filter(
        (gm) => gm.status === "published"
      );
      const publishedGroupActivities = store.groupActivities.filter(
        (ga) => ga.publishedStatus === "published"
      );
      const publishedGalleryItems = store.galleryItems.filter((g) => g.status === "published");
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
        siteContent: store.siteContent
      });
    } catch (err) {
      console.error("Bootstrap error:", err);
      res.status(500).json({ error: "Failed to load storefront data." });
    }
  });
  app2.post("/api/pricing/calculate", async (req, res) => {
    try {
      const store = await readStore();
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      const customerType = cleanString(req.body?.customerType, 32) || "retail";
      const language = cleanString(req.body?.language, 8) || "en";
      const result = calculateOrderPricing(
        { items, customerType, language },
        store.products.filter((p) => p.status === "published"),
        store.discountRules
      );
      res.json(result);
    } catch (err) {
      console.error("Pricing calc error:", err);
      res.status(400).json({ error: "Unable to calculate order pricing." });
    }
  });
  app2.post("/api/orders/upload-prescription", rateLimit("rx-upload", 6e4, 12), async (req, res) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
      const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return res.status(400).json({ error: "Only PNG, JPEG, and WebP prescription images are supported." });
      }
      const ext = match[2] === "jpeg" ? "jpg" : match[2];
      const buffer = Buffer.from(match[3], "base64");
      if (buffer.byteLength > 4 * 1024 * 1024) {
        return res.status(400).json({ error: "Prescription image must be 4 MB or smaller." });
      }
      await fs2.mkdir(UPLOADS_DIR, { recursive: true });
      const filename = `rx-${Date.now()}-${crypto3.randomBytes(4).toString("hex")}.${ext}`;
      const target = path2.resolve(UPLOADS_DIR, filename);
      if (!target.startsWith(UPLOADS_DIR + path2.sep)) {
        return res.status(403).json({ error: "Invalid upload path." });
      }
      await fs2.writeFile(target, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (err) {
      console.error("Prescription upload error:", err);
      res.status(500).json({ error: "Prescription upload failed." });
    }
  });
  app2.post("/api/orders", rateLimit("orders", 6e4, 12), async (req, res) => {
    try {
      const body = req.body ?? {};
      if (body.website_hp) {
        return res.status(400).json({ error: "Invalid submission." });
      }
      const customerName = cleanString(body.customerName, 120);
      const phone = cleanString(body.phone, 40);
      const email = cleanString(body.email, 120);
      const district = cleanString(body.district, 80);
      const sector = cleanString(body.sector, 80);
      const deliveryLocation = cleanString(body.deliveryLocation, 240);
      const customerType = cleanString(body.customerType, 32) || "retail";
      const orderType = cleanString(body.orderType, 32) || "retail";
      const preferredContact = cleanString(body.preferredContact, 20) || "whatsapp";
      const notes = cleanString(body.notes, 800);
      const language = cleanString(body.language, 8) || "en";
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!customerName || !phone || !district || !deliveryLocation) {
        return res.status(400).json({
          error: "Full name, phone number, district, and delivery location are required."
        });
      }
      if (rawItems.length === 0 && orderType !== "consultation_request" && orderType !== "distributor_inquiry") {
        return res.status(400).json({ error: "Please add at least one product to your order." });
      }
      const createdOrder = await updateStore((draft) => {
        const published = draft.products.filter((p) => p.status === "published" && p.available);
        const pricing = calculateOrderPricing(
          { items: rawItems, customerType, language },
          published,
          draft.discountRules
        );
        if (pricing.items.length === 0 && orderType !== "consultation_request" && orderType !== "distributor_inquiry") {
          throw new Error("NO_VALID_ITEMS");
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
        const slipImageUrl = rawSlipUrl && rawSlipUrl.startsWith("/uploads/") && isValidSafeUrl(rawSlipUrl) ? rawSlipUrl : "";
        if (containsRxMedicine && (!prescriberName || !referenceCode && !slipImageUrl)) {
          throw new Error("PRESCRIPTION_REQUIRED");
        }
        const requestedBranchId = cleanString(body.branchId, 80);
        const defaultBranch = draft.branches.find((b) => b.id === requestedBranchId && b.status === "active") ?? draft.branches.find((b) => b.isHeadquarters) ?? draft.branches[0];
        if (!defaultBranch) {
          throw new Error("NO_BRANCH");
        }
        const dateStamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10).replace(/-/g, "");
        const randomCode = crypto3.randomBytes(2).toString("hex").toUpperCase();
        const referenceNumber = `ISH-${dateStamp}-${randomCode}`;
        const now = (/* @__PURE__ */ new Date()).toISOString();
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
              id: `mov-${crypto3.randomUUID()}`,
              branchId: defaultBranch.id,
              productId: item.productId,
              type: "order_reserved",
              quantityDelta: -deduct,
              previousQty: prev,
              newQty: inv.quantity,
              note: `Reserved for order ${referenceNumber}`,
              targetBranchId: null,
              actorName: customerName,
              createdAt: now
            });
          }
        }
        const fulfillmentMethod = body.fulfillmentMethod === "pickup" ? "pickup" : "delivery";
        const validPaymentMethods = [
          "mtn_momo",
          "airtel_money",
          "cash_on_delivery",
          "bank_transfer"
        ];
        const paymentMethod = validPaymentMethods.includes(body.paymentMethod) ? body.paymentMethod : "mtn_momo";
        const newOrder = {
          id: `ord-${crypto3.randomUUID()}`,
          referenceNumber,
          customerName,
          phone,
          email,
          district,
          sector,
          deliveryLocation,
          fulfillmentMethod,
          paymentMethod,
          customerType,
          orderType,
          preferredContact,
          branchId: defaultBranch.id,
          items: pricing.items,
          subtotalRwf: pricing.subtotalRwf,
          totalDiscountRwf: pricing.totalDiscountRwf,
          totalAmountRwf: pricing.totalAmountRwf,
          status: "Pending",
          paymentStatus: "pending",
          ...containsRxMedicine ? { prescriptionVerified: false } : {},
          ...containsRxMedicine || prescriberName || referenceCode || slipImageUrl ? {
            prescriptionInfo: {
              prescriberName,
              clinicName,
              referenceCode,
              ...slipImageUrl ? { slipImageUrl } : {}
            }
          } : {},
          notes,
          adminNotes: "",
          createdAt: now,
          updatedAt: now
        };
        draft.orders.unshift(newOrder);
        return newOrder;
      });
      res.status(201).json({ order: createdOrder });
    } catch (err) {
      if (err?.message === "NO_VALID_ITEMS") {
        return res.status(400).json({ error: "Selected products are unavailable." });
      }
      if (err?.message === "PRESCRIPTION_REQUIRED") {
        return res.status(400).json({
          error: "Prescription verification is required for prescription-only medicines."
        });
      }
      console.error("Order creation error:", err);
      res.status(500).json({ error: "Unable to submit order right now." });
    }
  });
  app2.get("/api/orders/track/:reference", rateLimit("track", 6e4, 30), async (req, res) => {
    const ref = cleanString(req.params.reference, 40).toUpperCase();
    if (!ref) return res.status(400).json({ error: "Order reference number is required." });
    const store = await readStore();
    const order = store.orders.find((o) => o.referenceNumber.toUpperCase() === ref);
    if (!order) {
      return res.status(404).json({ error: "No order found with that reference number." });
    }
    const branch = store.branches.find((b) => b.id === order.branchId);
    res.json({
      referenceNumber: order.referenceNumber,
      status: order.status,
      orderType: order.orderType,
      customerType: order.customerType,
      district: order.district,
      branchName: branch?.name || "Ruhango Head Office",
      items: order.items,
      subtotalRwf: order.subtotalRwf,
      totalDiscountRwf: order.totalDiscountRwf,
      totalAmountRwf: order.totalAmountRwf,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt
    });
  });
  app2.post("/api/inquiries", rateLimit("inquiries", 6e4, 10), async (req, res) => {
    try {
      const body = req.body ?? {};
      if (body.website_hp) {
        return res.status(400).json({ error: "Invalid submission." });
      }
      const fullName = cleanString(body.fullName, 120);
      const phone = cleanString(body.phone, 40);
      const email = cleanString(body.email, 120);
      const subject = cleanString(body.subject, 160);
      const category = cleanString(body.category, 32) || "general";
      const preferredResponse = cleanString(body.preferredResponse, 20) || "whatsapp";
      const productId = body.productId ? cleanString(body.productId, 80) : null;
      const message = cleanString(body.message, 2e3);
      if (!fullName || !phone || !message) {
        return res.status(400).json({
          error: "Full name, phone number, and message are required."
        });
      }
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const inquiry = {
          id: `inq-${crypto3.randomUUID()}`,
          fullName,
          phone,
          email,
          subject,
          category,
          preferredResponse,
          productId,
          message,
          status: "new",
          adminReply: "",
          createdAt: now,
          updatedAt: now
        };
        draft.inquiries.unshift(inquiry);
        return inquiry;
      });
      res.status(201).json({ inquiry: created });
    } catch (err) {
      console.error("Inquiry error:", err);
      res.status(500).json({ error: "Unable to submit inquiry." });
    }
  });
  app2.post("/api/appointments", rateLimit("appointments", 6e4, 12), async (req, res) => {
    try {
      const b = req.body ?? {};
      if (b.website_hp) return res.status(400).json({ error: "Invalid submission." });
      const doctorId = cleanString(b.doctorId, 80);
      const serviceName = cleanString(b.serviceName, 140) || "Medical Consultation";
      const preferredDate = cleanString(b.preferredDate, 30);
      const preferredTime = cleanString(b.preferredTime, 30);
      const patientName = cleanString(b.patientName, 120);
      const phone = cleanString(b.phone, 40);
      const email = cleanString(b.email, 140);
      const concern = cleanString(b.concern, 1500);
      if (!doctorId || !preferredDate || !preferredTime || !patientName || !phone) {
        return res.status(400).json({
          error: "Doctor, date, time, full name, and phone number are required."
        });
      }
      const created = await updateStore((draft) => {
        const doc = draft.doctors.find((d) => d.id === doctorId && d.status === "active");
        if (!doc) throw new Error("DOCTOR_NOT_FOUND");
        const dateStamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10).replace(/-/g, "");
        const code = crypto3.randomBytes(2).toString("hex").toUpperCase();
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const apt = {
          id: `apt-${crypto3.randomUUID()}`,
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
          status: "Pending",
          adminNotes: "",
          createdAt: now,
          updatedAt: now
        };
        draft.appointments.unshift(apt);
        return apt;
      });
      res.status(201).json({ appointment: created });
    } catch (err) {
      if (err?.message === "DOCTOR_NOT_FOUND") {
        return res.status(404).json({ error: "Selected doctor is unavailable." });
      }
      console.error("Appointment error:", err);
      res.status(500).json({ error: "Unable to submit appointment request." });
    }
  });
  app2.get("/api/appointments/track/:reference", rateLimit("track", 6e4, 30), async (req, res) => {
    const ref = cleanString(req.params.reference, 40).toUpperCase();
    const store = await readStore();
    const apt = store.appointments.find((a) => a.referenceNumber.toUpperCase() === ref);
    if (!apt) return res.status(404).json({ error: "Appointment reference not found." });
    res.json({
      referenceNumber: apt.referenceNumber,
      doctorName: apt.doctorName,
      serviceName: apt.serviceName,
      preferredDate: apt.preferredDate,
      preferredTime: apt.preferredTime,
      status: apt.status,
      updatedAt: apt.updatedAt
    });
  });
  app2.post("/api/wholesale/register", rateLimit("wholesale", 6e4, 10), async (req, res) => {
    try {
      const b = req.body ?? {};
      if (b.website_hp) return res.status(400).json({ error: "Invalid submission." });
      const businessName = cleanString(b.businessName, 160);
      const businessType = cleanString(b.businessType, 40) || "pharmacy";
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
          error: "Business name, contact person, phone, and district are required."
        });
      }
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const partner = {
          id: `ws-${crypto3.randomUUID()}`,
          businessName,
          businessType,
          contactPerson,
          phone,
          email,
          province,
          district,
          businessLocation,
          requestedProducts: rawProducts.map((rp) => {
            const p = draft.products.find((item) => item.id === rp?.productId);
            return p ? {
              productId: p.id,
              productName: p.name.rw || p.name.en,
              quantity: Math.max(1, Number(rp?.quantity) || 1)
            } : null;
          }).filter(Boolean),
          minOrderQuantity: 10,
          customDiscountPercent: 0,
          status: "pending",
          notes,
          createdAt: now,
          updatedAt: now
        };
        draft.wholesalePartners.unshift(partner);
        return partner;
      });
      res.status(201).json({ partner: created });
    } catch (err) {
      console.error("Wholesale registration error:", err);
      res.status(500).json({ error: "Unable to submit wholesale registration." });
    }
  });
  app2.post("/api/newsletter", rateLimit("newsletter", 6e4, 10), async (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const language = cleanString(req.body?.language, 8) || "en";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }
    await updateStore((draft) => {
      const exists = draft.newsletter.some((n) => n.email === email);
      if (!exists) {
        draft.newsletter.unshift({
          id: `news-${crypto3.randomUUID()}`,
          email,
          language,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    });
    res.status(201).json({ subscribed: true });
  });
  app2.post("/api/training/register", rateLimit("training-reg", 6e4, 12), async (req, res) => {
    try {
      const b = req.body ?? {};
      if (b.website_hp) return res.status(400).json({ error: "Invalid submission." });
      const fullName = cleanString(b.fullName, 140);
      const phone = cleanString(b.phone, 40);
      const email = cleanString(b.email, 140);
      const district = cleanString(b.district, 80);
      const sector = cleanString(b.sector, 80);
      const nationalId = cleanString(b.nationalId, 40);
      const paymentReference = cleanString(b.paymentReference, 80);
      const validPay = [
        "mtn_momo",
        "airtel_money",
        "cash",
        "bank_transfer"
      ];
      const paymentMethod = validPay.includes(b.paymentMethod) ? b.paymentMethod : "mtn_momo";
      if (!fullName || !phone || !district) {
        return res.status(400).json({
          error: "Full name, phone number, and district are required to register for training."
        });
      }
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const year = now.slice(0, 4);
        const code = crypto3.randomBytes(2).toString("hex").toUpperCase();
        const feeRwf = draft.siteContent.trainingRegistrationFeeRwf || 3e4;
        const reg = {
          id: `treg-${crypto3.randomUUID()}`,
          registrationCode: `TRN-${year}-${code}`,
          fullName,
          phone,
          email,
          district,
          sector,
          nationalId,
          feeRwf,
          paymentMethod,
          paymentStatus: "pending",
          paymentReference,
          soapCompleted: false,
          mushroomCompleted: false,
          juiceCompleted: false,
          soapCompletedAt: null,
          mushroomCompletedAt: null,
          juiceCompletedAt: null,
          certificateId: null,
          certificateNumber: null,
          trainerNotes: "",
          status: "registered",
          createdAt: now,
          updatedAt: now
        };
        draft.trainingRegistrations.unshift(reg);
        return reg;
      });
      res.status(201).json({ registration: created });
    } catch (err) {
      console.error("Training registration error:", err);
      res.status(500).json({ error: "Unable to submit training registration." });
    }
  });
  app2.get("/api/training/lookup/:query", rateLimit("training-lookup", 6e4, 30), async (req, res) => {
    const rawQ = cleanString(req.params.query, 60);
    if (!rawQ) return res.status(400).json({ error: "Registration code or phone number is required." });
    const qUpper = rawQ.toUpperCase();
    const qDigits = rawQ.replace(/[^\d]/g, "");
    const store = await readStore();
    const matched = store.trainingRegistrations.find((r) => {
      if (r.registrationCode.toUpperCase() === qUpper) return true;
      const phoneDigits = r.phone.replace(/[^\d]/g, "");
      return qDigits.length >= 8 && phoneDigits.endsWith(qDigits.slice(-9));
    });
    if (!matched) {
      return res.status(404).json({ error: "No training registration found matching that code or phone." });
    }
    const certificate = matched.certificateId ? store.certificates.find((c) => c.id === matched.certificateId) ?? null : null;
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
        updatedAt: matched.updatedAt
      },
      certificate,
      schedules: store.trainingSchedules.filter((s) => s.status !== "cancelled")
    });
  });
  app2.get("/api/certificates/verify/:certNumber", rateLimit("cert-verify", 6e4, 40), async (req, res) => {
    const certNumber = cleanString(req.params.certNumber, 60).toUpperCase();
    if (!certNumber) {
      return res.status(400).json({ error: "Certificate number is required." });
    }
    const store = await readStore();
    const cert = store.certificates.find((c) => c.certificateNumber.toUpperCase() === certNumber);
    if (!cert) {
      return res.status(404).json({ error: "No certificate found with that verification number." });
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
        revokedReason: cert.revokedReason
      }
    });
  });
  app2.get("/api/auth/status", async (_req, res) => {
    const store = await readStore();
    const hasStaffAdmin = store.users.some(
      (u) => u.role !== "Customer" && u.role !== "Wholesale Customer"
    );
    res.json({
      needsSetup: !hasStaffAdmin,
      supabaseAuthConfigured: isSupabaseConfigured()
    });
  });
  app2.post("/api/auth/claim-admin", rateLimit("auth", 6e4, 10), async (req, res) => {
    try {
      const name = cleanString(req.body?.name, 100) || "Dr. Tugirimana Victor";
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "Valid administrator email is required." });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters long." });
      }
      const result = await updateStore((draft) => {
        const hasStaffAdmin = draft.users.some(
          (u) => u.role !== "Customer" && u.role !== "Wholesale Customer"
        );
        if (hasStaffAdmin) {
          throw new Error("ALREADY_CLAIMED");
        }
        const { hash, salt } = hashPassword(password);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const user = {
          id: `usr-${crypto3.randomUUID()}`,
          name,
          email,
          role: "Super Administrator",
          branchId: null,
          active: true,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: now,
          lastLoginAt: now
        };
        draft.users.push(user);
        appendAudit(
          draft,
          { userId: user.id, name: user.name, role: user.role },
          "CLAIM_SUPER_ADMIN",
          "user",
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
        branchId: result.branchId
      });
      res.status(201).json({ token, user: sanitizeAdminUser(result) });
    } catch (err) {
      if (err?.message === "ALREADY_CLAIMED") {
        return res.status(409).json({
          error: "Administrator account is already configured. Please sign in."
        });
      }
      console.error("Claim admin error:", err);
      res.status(500).json({ error: "Failed to claim administrator account." });
    }
  });
  function checkPortalTabAccess(portal, role) {
    if (!portal) return null;
    const isGroupRole = role === "Group Admin" || role === "Media Manager";
    const isSuperRole = role === "Super Administrator" || role === "Administrator";
    if (portal === "company" && isGroupRole) {
      return "This account belongs to ISHANGI GROUP Admin. Please select the ISHANGI GROUP Admin tab to sign in.";
    }
    if (portal === "group" && isSuperRole) {
      return "This account is a Super Admin account. Please select the ISHANGI COMPANY LTD (Super Admin) tab to sign in.";
    }
    return null;
  }
  app2.post("/api/auth/login", rateLimit("auth", 6e4, 15), async (req, res) => {
    try {
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const rawPortal = req.body?.portal;
      const portal = rawPortal === "company" || rawPortal === "group" ? rawPortal : null;
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required." });
      }
      const store = await readStore();
      const existingLocal = store.users.find((u) => u.email.toLowerCase() === email);
      let supaError;
      if (isSupabaseConfigured()) {
        const supaAuth = await signInWithSupabasePassword(email, password);
        if (supaAuth.ok && supaAuth.userId) {
          let resolvedRole = null;
          if (supaAuth.dbRole === "super_admin") {
            resolvedRole = "Super Administrator";
          } else if (supaAuth.dbRole === "group_admin") {
            resolvedRole = "Group Admin";
          } else if (existingLocal && existingLocal.active && existingLocal.role !== "Customer" && existingLocal.role !== "Wholesale Customer") {
            resolvedRole = existingLocal.role;
          } else if (!portal && existingLocal && existingLocal.active) {
            resolvedRole = existingLocal.role;
          }
          if (!resolvedRole) {
            return res.status(403).json({
              error: "This account does not have an administrator role assigned in admin_users."
            });
          }
          const portalError2 = checkPortalTabAccess(portal, resolvedRole);
          if (portalError2) {
            return res.status(403).json({ error: portalError2 });
          }
          const displayName = supaAuth.fullName || existingLocal?.name || (resolvedRole === "Super Administrator" ? "ISHANGI Super Admin" : resolvedRole === "Group Admin" ? "ISHANGI Group Admin" : email.split("@")[0]);
          const userId = existingLocal?.id || supaAuth.userId;
          const branchId = existingLocal?.branchId ?? null;
          const isStaffAccount2 = resolvedRole !== "Customer" && resolvedRole !== "Wholesale Customer";
          if (isStaffAccount2) {
            const challenge = await createAndSendOtpChallenge({
              id: userId,
              email: supaAuth.email || email,
              name: displayName,
              role: resolvedRole,
              branchId
            });
            return res.json({
              otpRequired: true,
              challengeId: challenge.challengeId,
              maskedEmail: challenge.maskedEmail,
              expiresInSeconds: challenge.expiresInSeconds
            });
          }
          const now2 = (/* @__PURE__ */ new Date()).toISOString();
          if (existingLocal) {
            await updateStore((draft) => {
              const u = draft.users.find((item) => item.id === existingLocal.id);
              if (u) {
                u.lastLoginAt = now2;
                if (supaAuth.dbRole && (u.role === "Customer" || u.role === "Wholesale Customer")) {
                  u.role = resolvedRole;
                }
              }
            }).catch(() => void 0);
          }
          const token2 = signSessionToken({
            userId,
            email: supaAuth.email || email,
            name: displayName,
            role: resolvedRole,
            branchId
          });
          return res.json({
            token: token2,
            authProvider: "supabase",
            user: {
              id: userId,
              name: displayName,
              email: supaAuth.email || email,
              role: resolvedRole,
              branchId,
              active: true,
              createdAt: existingLocal?.createdAt || now2,
              lastLoginAt: now2
            }
          });
        }
        supaError = supaAuth.error;
      }
      if (supaError && supaError.toLowerCase().includes("not confirmed")) {
        return res.status(401).json({
          error: "Email not confirmed in Supabase Authentication. Enable Auto Confirm User or confirm your email first."
        });
      }
      if (!existingLocal || !existingLocal.active || !verifyPassword(password, existingLocal.passwordHash, existingLocal.passwordSalt)) {
        return res.status(401).json({ error: "Invalid email address or password." });
      }
      const supaDbRole = isSupabaseConfigured() ? await lookupSupabaseAdminRole(email) : null;
      const effectiveRole = supaDbRole === "super_admin" ? "Super Administrator" : supaDbRole === "group_admin" ? "Group Admin" : existingLocal.role;
      if (portal && (effectiveRole === "Customer" || effectiveRole === "Wholesale Customer")) {
        return res.status(403).json({
          error: "This account does not have an administrator role assigned in admin_users."
        });
      }
      const portalError = checkPortalTabAccess(portal, effectiveRole);
      if (portalError) {
        return res.status(403).json({ error: portalError });
      }
      const isStaffAccount = effectiveRole !== "Customer" && effectiveRole !== "Wholesale Customer";
      if (isStaffAccount) {
        const challenge = await createAndSendOtpChallenge({
          id: existingLocal.id,
          email: existingLocal.email,
          name: existingLocal.name,
          role: effectiveRole,
          branchId: existingLocal.branchId
        });
        return res.json({
          otpRequired: true,
          challengeId: challenge.challengeId,
          maskedEmail: challenge.maskedEmail,
          expiresInSeconds: challenge.expiresInSeconds
        });
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      await updateStore((draft) => {
        const u = draft.users.find((item) => item.id === existingLocal.id);
        if (u) {
          u.lastLoginAt = now;
          if (supaDbRole && (u.role === "Customer" || u.role === "Wholesale Customer")) {
            u.role = effectiveRole;
          }
        }
      });
      const token = signSessionToken({
        userId: existingLocal.id,
        email: existingLocal.email,
        name: existingLocal.name,
        role: effectiveRole,
        branchId: existingLocal.branchId
      });
      res.json({
        token,
        authProvider: "local",
        user: {
          ...sanitizeAdminUser(existingLocal),
          role: effectiveRole,
          lastLoginAt: now
        }
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ error: "Authentication failed." });
    }
  });
  app2.post("/api/auth/logout", (_req, res) => {
    res.json({ ok: true });
  });
  app2.post("/api/auth/verify-otp", rateLimit("auth", 6e4, 15), async (req, res) => {
    try {
      const challengeId = cleanString(req.body?.challengeId, 120);
      const code = cleanString(req.body?.code, 12);
      if (!challengeId || !code) {
        return res.status(400).json({ error: "Challenge ID and 6-digit code are required." });
      }
      const check = verifyOtpChallenge(challengeId, code);
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }
      const store = await readStore();
      const matched = store.users.find((u) => u.id === check.challenge.userId);
      if (!matched || !matched.active) {
        return res.status(401).json({ error: "Account is no longer active." });
      }
      await updateStore((draft) => {
        const u = draft.users.find((item) => item.id === matched.id);
        if (u) u.lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
      });
      const token = signSessionToken({
        userId: matched.id,
        email: matched.email,
        name: matched.name,
        role: matched.role,
        branchId: matched.branchId
      });
      res.json({ token, user: sanitizeAdminUser(matched) });
    } catch (err) {
      console.error("OTP verify error:", err);
      res.status(500).json({ error: "OTP verification failed." });
    }
  });
  app2.post("/api/auth/resend-otp", rateLimit("auth", 6e4, 6), async (req, res) => {
    try {
      const challengeId = cleanString(req.body?.challengeId, 120);
      if (!challengeId) {
        return res.status(400).json({ error: "Challenge ID is required." });
      }
      const result = await resendOtpChallenge(challengeId);
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({
        sent: true,
        maskedEmail: result.maskedEmail,
        expiresInSeconds: result.expiresInSeconds
      });
    } catch (err) {
      console.error("OTP resend error:", err);
      res.status(500).json({ error: "Failed to resend verification code." });
    }
  });
  app2.post("/api/auth/register", rateLimit("auth", 6e4, 10), async (req, res) => {
    try {
      const name = cleanString(req.body?.name, 120);
      const email = cleanString(req.body?.email, 140).toLowerCase();
      const phone = cleanString(req.body?.phone, 40);
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const accountType = req.body?.role === "Wholesale Customer" ? "Wholesale Customer" : "Customer";
      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        return res.status(400).json({
          error: "Name, valid email, and password (min 8 chars) are required."
        });
      }
      const user = await updateStore((draft) => {
        if (draft.users.some((u) => u.email.toLowerCase() === email)) {
          throw new Error("DUPLICATE_EMAIL");
        }
        const { hash, salt } = hashPassword(password);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const created = {
          id: `usr-${crypto3.randomUUID()}`,
          name,
          email,
          phone,
          role: accountType,
          branchId: null,
          active: true,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: now,
          lastLoginAt: now
        };
        draft.users.push(created);
        return created;
      });
      const token = signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        branchId: user.branchId
      });
      res.status(201).json({ token, user: sanitizeAdminUser(user) });
    } catch (err) {
      if (err?.message === "DUPLICATE_EMAIL") {
        return res.status(409).json({ error: "An account with this email already exists." });
      }
      res.status(500).json({ error: "Registration failed." });
    }
  });
  app2.get("/api/customer/orders", requireAuth, async (req, res) => {
    const store = await readStore();
    const userEmail = req.adminUser.email.toLowerCase();
    const orders = store.orders.filter((o) => (o.email || "").toLowerCase() === userEmail);
    const appointments = store.appointments.filter((a) => (a.email || "").toLowerCase() === userEmail);
    const inquiries = store.inquiries.filter((i) => (i.email || "").toLowerCase() === userEmail);
    const wholesaleStatus = store.wholesalePartners.find((w) => (w.email || "").toLowerCase() === userEmail) ?? null;
    res.json({ orders, appointments, inquiries, wholesaleStatus });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ user: req.adminUser });
  });
  app2.get("/api/admin/overview", requireAuth, requireRole(...ADMIN_PANEL_ROLES), async (req, res) => {
    const [store, storageStatus] = await Promise.all([readStore(), getStorageStatus()]);
    const scope = getAdminOrgScope(req.adminUser?.role);
    const isGroupScope = scope === "group";
    const isCompanyScope = scope === "company";
    const scopedVideos = isGroupScope ? store.videos.filter((v) => v.targetSite === "group" || v.targetSite === "both") : store.videos.filter((v) => v.targetSite !== "group");
    const scopedNews = isGroupScope ? store.news.filter((n) => n.targetSite === "group" || n.targetSite === "both" || n.organizationId === "GROUP") : store.news.filter((n) => n.targetSite !== "group" && n.organizationId !== "GROUP");
    const scopedInquiries = isGroupScope ? store.inquiries.filter((i) => i.category === "ishangi_group") : isCompanyScope ? store.inquiries.filter((i) => i.category !== "ishangi_group") : store.inquiries;
    const scopedUsers = isGroupScope ? store.users.filter((u) => isGroupScopedRole(u.role)).map(sanitizeAdminUser) : isCompanyScope ? store.users.filter(
      (u) => isCompanyScopedRole(u.role) || u.role === "Customer" || u.role === "Wholesale Customer"
    ).map(sanitizeAdminUser) : store.users.map(sanitizeAdminUser);
    const groupAuditLogs = store.auditLogs.filter((l) => getLogOrg(l) === "GROUP").slice(0, 150);
    const companyAuditLogs = store.auditLogs.filter((l) => getLogOrg(l) === "COMPANY").slice(0, 150);
    const scopedAuditLogs = isGroupScope ? groupAuditLogs : companyAuditLogs;
    const groupMonitoring = isGroupScope ? null : {
      mediaPrograms: store.groupMediaPrograms,
      activities: store.groupActivities,
      galleryItems: store.galleryItems,
      posts: store.news.filter(
        (n) => n.targetSite === "group" || n.organizationId === "GROUP"
      ),
      videos: store.videos.filter((v) => v.targetSite === "group"),
      auditLogs: groupAuditLogs
    };
    const stockByProduct = {};
    if (!isGroupScope) {
      for (const product of store.products) {
        stockByProduct[product.id] = computeProductTotalStock(store, product.id);
      }
    }
    const lowStockAlerts = isGroupScope ? [] : store.products.filter((p) => (stockByProduct[p.id] ?? 0) <= p.lowStockThreshold).map((p) => ({
      productId: p.id,
      sku: p.sku,
      name: p.name.en,
      totalStock: stockByProduct[p.id] ?? 0,
      threshold: p.lowStockThreshold
    }));
    const completedRevenueRwf = isGroupScope ? 0 : store.orders.filter((o) => o.status !== "Cancelled").reduce((sum, o) => sum + o.totalAmountRwf, 0);
    const uniqueCustomerPhones = new Set(isGroupScope ? [] : store.orders.map((o) => o.phone));
    const registeredCustomers = isGroupScope ? 0 : store.users.filter((u) => u.role === "Customer" || u.role === "Wholesale Customer").length;
    res.json({
      storageStatus,
      stats: {
        totalProducts: isGroupScope ? 0 : store.products.length,
        activeProducts: isGroupScope ? 0 : store.products.filter((p) => p.status === "published" && p.available).length,
        totalOrders: isGroupScope ? 0 : store.orders.length,
        pendingOrders: isGroupScope ? 0 : store.orders.filter((o) => o.status === "Pending").length,
        completedOrders: isGroupScope ? 0 : store.orders.filter((o) => o.status === "Completed" || o.status === "Delivered").length,
        wholesaleOrders: isGroupScope ? 0 : store.orders.filter(
          (o) => o.orderType === "wholesale" || o.customerType === "wholesale" || o.customerType === "distributor" || o.customerType === "pharmacy"
        ).length,
        totalCustomers: isGroupScope ? 0 : Math.max(uniqueCustomerPhones.size, registeredCustomers),
        totalDoctors: isGroupScope ? 0 : store.doctors.length,
        totalAppointments: isGroupScope ? 0 : store.appointments.length,
        pendingAppointments: isGroupScope ? 0 : store.appointments.filter((a) => a.status === "Pending").length,
        totalVideos: scopedVideos.length,
        totalNews: scopedNews.length,
        totalWholesalePartners: isGroupScope ? 0 : store.wholesalePartners.length,
        totalInquiries: scopedInquiries.length,
        openInquiries: scopedInquiries.filter((i) => i.status === "new" || i.status === "in_review").length,
        totalBranches: isGroupScope ? 0 : store.branches.length,
        activeBranches: isGroupScope ? 0 : store.branches.filter((b) => b.status === "active").length,
        completedRevenueRwf,
        newsletterCount: isGroupScope ? 0 : store.newsletter.length,
        totalPromotions: isGroupScope ? 0 : store.promotions.length,
        activePromotions: isGroupScope ? 0 : store.promotions.filter((p) => p.status === "active").length,
        totalTrainingRegistrations: isGroupScope ? 0 : store.trainingRegistrations.length,
        paidRegistrations: isGroupScope ? 0 : store.trainingRegistrations.filter((r) => r.paymentStatus === "paid" || r.paymentStatus === "waived").length,
        completedTrainingParticipants: isGroupScope ? 0 : store.trainingRegistrations.filter((r) => r.soapCompleted && r.mushroomCompleted && r.juiceCompleted).length,
        totalCertificatesIssued: isGroupScope ? 0 : store.certificates.filter((c) => c.status === "valid").length,
        totalGroupMedia: isCompanyScope ? 0 : store.groupMediaPrograms.length,
        totalGroupActivities: isCompanyScope ? 0 : store.groupActivities.length,
        totalGalleryItems: isCompanyScope ? 0 : store.galleryItems.length
      },
      lowStockAlerts,
      products: isGroupScope ? [] : store.products.map((p) => ({
        ...p,
        totalStock: stockByProduct[p.id] ?? 0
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
      newsletter: isGroupScope ? [] : store.newsletter
    });
  });
  app2.get(
    "/api/admin/supabase/schema",
    requireAuth,
    requireRole("Super Administrator", "Administrator"),
    async (_req, res) => {
      try {
        const schemaPath = path2.resolve(process.cwd(), "supabase-schema.sql");
        const sql = await fs2.readFile(schemaPath, "utf8");
        res.json({ sql });
      } catch {
        res.status(404).json({ error: "supabase-schema.sql not found." });
      }
    }
  );
  app2.post(
    "/api/admin/supabase/sync",
    requireAuth,
    requireRole("Super Administrator", "Administrator"),
    async (req, res) => {
      try {
        const result = await syncToSupabaseNow();
        if (result.synced) {
          await updateStore((draft) => {
            appendAudit(
              draft,
              req.adminUser,
              "SYNC_SUPABASE",
              "database",
              "supabase",
              "Verified schema and synchronized store to Supabase PostgreSQL"
            );
          });
        }
        res.json(result);
      } catch (err) {
        console.error("Supabase sync error:", err);
        res.status(500).json({ error: err?.message || "Supabase synchronization failed." });
      }
    }
  );
  app2.post(
    "/api/admin/upload",
    requireAuth,
    requireRole(
      "Super Administrator",
      "Administrator",
      "Company Admin",
      "Group Admin",
      "Staff",
      "Branch Manager",
      "Inventory Manager",
      "Doctor",
      "Pharmacist",
      "Trainer",
      "Media Manager"
    ),
    async (req, res) => {
      try {
        const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
        const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({ error: "Only PNG, JPEG, and WebP images are supported." });
        }
        const ext = match[2] === "jpeg" ? "jpg" : match[2];
        const buffer = Buffer.from(match[3], "base64");
        if (buffer.byteLength > 4 * 1024 * 1024) {
          return res.status(400).json({ error: "Image must be 4 MB or smaller." });
        }
        await fs2.mkdir(UPLOADS_DIR, { recursive: true });
        const filename = `ishangi-${Date.now()}-${crypto3.randomBytes(4).toString("hex")}.${ext}`;
        const target = path2.resolve(UPLOADS_DIR, filename);
        if (!target.startsWith(UPLOADS_DIR + path2.sep)) {
          return res.status(403).json({ error: "Invalid upload path." });
        }
        await fs2.writeFile(target, buffer);
        await updateStore((draft) => {
          appendAudit(
            draft,
            req.adminUser,
            "UPLOAD_MEDIA",
            "media",
            filename,
            `Uploaded image ${filename} (${Math.round(buffer.byteLength / 1024)} KB)`
          );
        });
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (err) {
        console.error("Upload error:", err);
        res.status(500).json({ error: "Image upload failed." });
      }
    }
  );
  app2.post(
    "/api/admin/upload-video",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Staff", "Media Manager", "Trainer"),
    async (req, res) => {
      try {
        const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
        const match = dataUrl.match(/^data:(video\/(mp4|webm));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({ error: "Only MP4 and WebM video files are supported." });
        }
        const ext = match[2];
        const buffer = Buffer.from(match[3], "base64");
        if (buffer.byteLength > 24 * 1024 * 1024) {
          return res.status(400).json({ error: "Video file must be 24 MB or smaller." });
        }
        await fs2.mkdir(VIDEO_UPLOADS_DIR, { recursive: true });
        const filename = `ishangi-vid-${Date.now()}-${crypto3.randomBytes(4).toString("hex")}.${ext}`;
        const target = path2.resolve(VIDEO_UPLOADS_DIR, filename);
        if (!target.startsWith(VIDEO_UPLOADS_DIR + path2.sep)) {
          return res.status(403).json({ error: "Invalid video upload path." });
        }
        await fs2.writeFile(target, buffer);
        await updateStore((draft) => {
          appendAudit(
            draft,
            req.adminUser,
            "UPLOAD_VIDEO",
            "video",
            filename,
            `Uploaded video ${filename} (${Math.round(buffer.byteLength / 1024)} KB)`
          );
        });
        res.status(201).json({ url: `/uploads/videos/${filename}` });
      } catch (err) {
        console.error("Video upload error:", err);
        res.status(500).json({ error: "Video upload failed." });
      }
    }
  );
  app2.post(
    "/api/admin/products",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Inventory Manager", "Pharmacist"),
    async (req, res) => {
      try {
        const b = req.body ?? {};
        const nameEn = cleanString(b.name?.en, 160);
        if (!nameEn) return res.status(400).json({ error: "Product name (English) is required." });
        const retailPriceRwf = Math.max(0, Number(b.retailPriceRwf) || 0);
        const wholesalePriceRwf = b.wholesalePriceRwf !== null && b.wholesalePriceRwf !== "" && b.wholesalePriceRwf !== void 0 ? Math.max(0, Number(b.wholesalePriceRwf) || 0) : null;
        const images = (Array.isArray(b.images) ? b.images : []).filter((img) => isAllowedImageInput(img) && img.trim().length > 0).map((img) => img.trim()).slice(0, 8);
        const created = await updateStore((draft) => {
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const baseSlug = cleanString(b.slug, 120) || nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
          const product = {
            id: `prod-${crypto3.randomUUID()}`,
            slug: `${baseSlug}-${crypto3.randomBytes(2).toString("hex")}`,
            sku: cleanString(b.sku, 40) || `ISH-${crypto3.randomBytes(3).toString("hex").toUpperCase()}`,
            name: {
              en: nameEn,
              rw: cleanString(b.name?.rw, 160) || nameEn,
              fr: cleanString(b.name?.fr, 160) || nameEn
            },
            categoryId: cleanString(b.categoryId, 80) || draft.categories[0]?.id || "cat-herbal-wellness",
            shortSummary: {
              en: cleanString(b.shortSummary?.en, 400),
              rw: cleanString(b.shortSummary?.rw, 400) || cleanString(b.shortSummary?.en, 400),
              fr: cleanString(b.shortSummary?.fr, 400) || cleanString(b.shortSummary?.en, 400)
            },
            description: {
              en: cleanString(b.description?.en, 2500),
              rw: cleanString(b.description?.rw, 2500) || cleanString(b.description?.en, 2500),
              fr: cleanString(b.description?.fr, 2500) || cleanString(b.description?.en, 2500)
            },
            medicalUse: {
              en: cleanString(b.medicalUse?.en, 1e3),
              rw: cleanString(b.medicalUse?.rw, 1e3) || cleanString(b.medicalUse?.en, 1e3),
              fr: cleanString(b.medicalUse?.fr, 1e3) || cleanString(b.medicalUse?.en, 1e3)
            },
            retailPriceRwf,
            wholesalePriceRwf,
            packaging: {
              en: cleanString(b.packaging?.en, 200),
              rw: cleanString(b.packaging?.rw, 200) || cleanString(b.packaging?.en, 200),
              fr: cleanString(b.packaging?.fr, 200) || cleanString(b.packaging?.en, 200)
            },
            packageSize: cleanString(b.packageSize, 60) || "100 ml",
            ingredients: {
              en: cleanString(b.ingredients?.en, 1e3),
              rw: cleanString(b.ingredients?.rw, 1e3) || cleanString(b.ingredients?.en, 1e3),
              fr: cleanString(b.ingredients?.fr, 1e3) || cleanString(b.ingredients?.en, 1e3)
            },
            usageInfo: {
              en: cleanString(b.usageInfo?.en, 1e3),
              rw: cleanString(b.usageInfo?.rw, 1e3) || cleanString(b.usageInfo?.en, 1e3),
              fr: cleanString(b.usageInfo?.fr, 1e3) || cleanString(b.usageInfo?.en, 1e3)
            },
            manufacturerInfo: cleanString(b.manufacturerInfo, 200) || "ISHANGI COMPANY LTD",
            productOrigin: cleanString(b.productOrigin, 120) || "Rwanda",
            registrationInfo: cleanString(b.registrationInfo, 200),
            warnings: {
              en: cleanString(b.warnings?.en, 1e3),
              rw: cleanString(b.warnings?.rw, 1e3) || cleanString(b.warnings?.en, 1e3),
              fr: cleanString(b.warnings?.fr, 1e3) || cleanString(b.warnings?.en, 1e3)
            },
            storageInstructions: {
              en: cleanString(b.storageInstructions?.en, 600),
              rw: cleanString(b.storageInstructions?.rw, 600) || cleanString(b.storageInstructions?.en, 600),
              fr: cleanString(b.storageInstructions?.fr, 600) || cleanString(b.storageInstructions?.en, 600)
            },
            images,
            status: b.status === "draft" || b.status === "archived" ? b.status : "published",
            featured: Boolean(b.featured),
            available: b.available !== false,
            lowStockThreshold: Math.max(0, Number(b.lowStockThreshold) || 10),
            requiresPrescription: Boolean(b.requiresPrescription),
            isDemoEntry: Boolean(b.isDemoEntry),
            createdAt: now,
            updatedAt: now
          };
          draft.products.unshift(product);
          const initialQty = Math.max(0, Math.floor(Number(b.initialStock) || 0));
          const hq = draft.branches.find((br) => br.isHeadquarters) ?? draft.branches[0];
          if (hq) {
            draft.inventory.push({
              id: `inv-${crypto3.randomUUID()}`,
              branchId: hq.id,
              productId: product.id,
              quantity: initialQty,
              updatedAt: now
            });
            if (initialQty > 0) {
              draft.stockMovements.unshift({
                id: `mov-${crypto3.randomUUID()}`,
                branchId: hq.id,
                productId: product.id,
                type: "addition",
                quantityDelta: initialQty,
                previousQty: 0,
                newQty: initialQty,
                note: "Initial product creation stock",
                targetBranchId: null,
                actorName: req.adminUser.name,
                createdAt: now
              });
            }
          }
          appendAudit(
            draft,
            req.adminUser,
            "CREATE_PRODUCT",
            "product",
            product.id,
            `Created product ${product.name.en} (${product.sku})`
          );
          return product;
        });
        res.status(201).json({ product: created });
      } catch (err) {
        console.error("Create product error:", err);
        res.status(500).json({ error: "Failed to create product." });
      }
    }
  );
  app2.put(
    "/api/admin/products/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Inventory Manager", "Pharmacist"),
    async (req, res) => {
      try {
        const b = req.body ?? {};
        const updated = await updateStore((draft) => {
          const existing = draft.products.find((p) => p.id === req.params.id);
          if (!existing) return null;
          if (b.name?.en) existing.name.en = cleanString(b.name.en, 160);
          if (b.name?.rw !== void 0) existing.name.rw = cleanString(b.name.rw, 160);
          if (b.name?.fr !== void 0) existing.name.fr = cleanString(b.name.fr, 160);
          if (b.sku) existing.sku = cleanString(b.sku, 40);
          if (b.categoryId) existing.categoryId = cleanString(b.categoryId, 80);
          if (b.shortSummary) {
            existing.shortSummary = {
              en: cleanString(b.shortSummary.en, 400),
              rw: cleanString(b.shortSummary.rw, 400),
              fr: cleanString(b.shortSummary.fr, 400)
            };
          }
          if (b.description) {
            existing.description = {
              en: cleanString(b.description.en, 2500),
              rw: cleanString(b.description.rw, 2500),
              fr: cleanString(b.description.fr, 2500)
            };
          }
          if (b.medicalUse) {
            existing.medicalUse = {
              en: cleanString(b.medicalUse.en, 1e3),
              rw: cleanString(b.medicalUse.rw, 1e3),
              fr: cleanString(b.medicalUse.fr, 1e3)
            };
          }
          if (b.retailPriceRwf !== void 0) existing.retailPriceRwf = Math.max(0, Number(b.retailPriceRwf) || 0);
          if (b.wholesalePriceRwf !== void 0) {
            existing.wholesalePriceRwf = b.wholesalePriceRwf === null || b.wholesalePriceRwf === "" ? null : Math.max(0, Number(b.wholesalePriceRwf) || 0);
          }
          if (b.packaging) {
            existing.packaging = {
              en: cleanString(b.packaging.en, 200),
              rw: cleanString(b.packaging.rw, 200),
              fr: cleanString(b.packaging.fr, 200)
            };
          }
          if (b.packageSize !== void 0) existing.packageSize = cleanString(b.packageSize, 60);
          if (b.ingredients) {
            existing.ingredients = {
              en: cleanString(b.ingredients.en, 1e3),
              rw: cleanString(b.ingredients.rw, 1e3),
              fr: cleanString(b.ingredients.fr, 1e3)
            };
          }
          if (b.usageInfo) {
            existing.usageInfo = {
              en: cleanString(b.usageInfo.en, 1e3),
              rw: cleanString(b.usageInfo.rw, 1e3),
              fr: cleanString(b.usageInfo.fr, 1e3)
            };
          }
          if (b.manufacturerInfo !== void 0) existing.manufacturerInfo = cleanString(b.manufacturerInfo, 200);
          if (b.productOrigin !== void 0) existing.productOrigin = cleanString(b.productOrigin, 120);
          if (b.registrationInfo !== void 0) existing.registrationInfo = cleanString(b.registrationInfo, 200);
          if (b.warnings) {
            existing.warnings = {
              en: cleanString(b.warnings.en, 1e3),
              rw: cleanString(b.warnings.rw, 1e3),
              fr: cleanString(b.warnings.fr, 1e3)
            };
          }
          if (b.storageInstructions) {
            existing.storageInstructions = {
              en: cleanString(b.storageInstructions.en, 600),
              rw: cleanString(b.storageInstructions.rw, 600),
              fr: cleanString(b.storageInstructions.fr, 600)
            };
          }
          if (Array.isArray(b.images)) {
            const safeImages = b.images.filter((i) => isAllowedImageInput(i) && i.trim().length > 0).map((i) => i.trim());
            existing.images = safeImages.slice(0, 8);
          }
          if (b.status) existing.status = b.status;
          if (b.featured !== void 0) existing.featured = Boolean(b.featured);
          if (b.available !== void 0) existing.available = Boolean(b.available);
          if (b.lowStockThreshold !== void 0) existing.lowStockThreshold = Math.max(0, Number(b.lowStockThreshold) || 0);
          if (b.requiresPrescription !== void 0) existing.requiresPrescription = Boolean(b.requiresPrescription);
          if (b.isDemoEntry !== void 0) existing.isDemoEntry = Boolean(b.isDemoEntry);
          existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          appendAudit(
            draft,
            req.adminUser,
            "UPDATE_PRODUCT",
            "product",
            existing.id,
            `Updated product ${existing.name.en}`
          );
          return existing;
        });
        if (!updated) return res.status(404).json({ error: "Product not found." });
        res.json({ product: updated });
      } catch (err) {
        console.error("Update product error:", err);
        res.status(500).json({ error: "Failed to update product." });
      }
    }
  );
  app2.delete(
    "/api/admin/products/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const removed = await updateStore((draft) => {
        const idx = draft.products.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return null;
        const [prod] = draft.products.splice(idx, 1);
        draft.inventory = draft.inventory.filter((inv) => inv.productId !== prod.id);
        appendAudit(
          draft,
          req.adminUser,
          "DELETE_PRODUCT",
          "product",
          prod.id,
          `Deleted product ${prod.name.en}`
        );
        return prod;
      });
      if (!removed) return res.status(404).json({ error: "Product not found." });
      res.json({ deleted: true });
    }
  );
  app2.post(
    "/api/admin/categories",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const nameEn = cleanString(b.name?.en, 100);
      if (!nameEn) return res.status(400).json({ error: "Category name is required." });
      const created = await updateStore((draft) => {
        const cat = {
          id: `cat-${crypto3.randomUUID()}`,
          slug: cleanString(b.slug, 80) || nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          name: {
            en: nameEn,
            rw: cleanString(b.name?.rw, 100) || nameEn,
            fr: cleanString(b.name?.fr, 100) || nameEn
          },
          description: {
            en: cleanString(b.description?.en, 400),
            rw: cleanString(b.description?.rw, 400) || cleanString(b.description?.en, 400),
            fr: cleanString(b.description?.fr, 400) || cleanString(b.description?.en, 400)
          },
          sortOrder: Number(b.sortOrder) || draft.categories.length + 1
        };
        draft.categories.push(cat);
        appendAudit(draft, req.adminUser, "CREATE_CATEGORY", "category", cat.id, `Created ${nameEn}`);
        return cat;
      });
      res.status(201).json({ category: created });
    }
  );
  app2.put(
    "/api/admin/categories/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const cat = draft.categories.find((c) => c.id === req.params.id);
        if (!cat) return null;
        if (b.name) {
          cat.name = {
            en: cleanString(b.name.en, 100) || cat.name.en,
            rw: cleanString(b.name.rw, 100) || cat.name.rw,
            fr: cleanString(b.name.fr, 100) || cat.name.fr
          };
        }
        if (b.description) {
          cat.description = {
            en: cleanString(b.description.en, 400),
            rw: cleanString(b.description.rw, 400),
            fr: cleanString(b.description.fr, 400)
          };
        }
        if (b.sortOrder !== void 0) cat.sortOrder = Number(b.sortOrder) || cat.sortOrder;
        appendAudit(draft, req.adminUser, "UPDATE_CATEGORY", "category", cat.id, `Updated ${cat.name.en}`);
        return cat;
      });
      if (!updated) return res.status(404).json({ error: "Category not found." });
      res.json({ category: updated });
    }
  );
  app2.delete(
    "/api/admin/categories/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const result = await updateStore((draft) => {
        const inUse = draft.products.some((p) => p.categoryId === req.params.id);
        if (inUse) return "IN_USE";
        const idx = draft.categories.findIndex((c) => c.id === req.params.id);
        if (idx === -1) return "NOT_FOUND";
        const [removed] = draft.categories.splice(idx, 1);
        appendAudit(
          draft,
          req.adminUser,
          "DELETE_CATEGORY",
          "category",
          removed.id,
          `Deleted ${removed.name.en}`
        );
        return "OK";
      });
      if (result === "IN_USE") {
        return res.status(400).json({ error: "Cannot delete a category that still contains products." });
      }
      if (result === "NOT_FOUND") return res.status(404).json({ error: "Category not found." });
      res.json({ deleted: true });
    }
  );
  app2.patch(
    "/api/admin/orders/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Staff", "Branch Manager", "Sales Staff", "Pharmacist"),
    async (req, res) => {
      const b = req.body ?? {};
      const validStatuses = [
        "Pending",
        "Confirmed",
        "Processing",
        "Ready",
        "Dispatched",
        "Delivered",
        "Ready for pickup",
        "Out for delivery",
        "Completed",
        "Cancelled"
      ];
      const updated = await updateStore((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.id);
        if (!order) return null;
        if (b.status && validStatuses.includes(b.status)) {
          order.status = b.status;
        }
        if (b.paymentStatus && ["unpaid", "pending", "paid"].includes(b.paymentStatus)) {
          order.paymentStatus = b.paymentStatus;
        }
        if (b.prescriptionVerified !== void 0) {
          order.prescriptionVerified = Boolean(b.prescriptionVerified);
          if (order.prescriptionVerified) {
            order.prescriptionVerifiedBy = req.adminUser.name;
            order.prescriptionVerifiedAt = (/* @__PURE__ */ new Date()).toISOString();
          } else {
            order.prescriptionVerifiedBy = void 0;
            order.prescriptionVerifiedAt = void 0;
          }
        }
        if (b.branchId) order.branchId = cleanString(b.branchId, 80);
        if (b.adminNotes !== void 0) order.adminNotes = cleanString(b.adminNotes, 1e3);
        order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        appendAudit(
          draft,
          req.adminUser,
          "UPDATE_ORDER",
          "order",
          order.id,
          `Updated ${order.referenceNumber} status=${order.status}`
        );
        return order;
      });
      if (!updated) return res.status(404).json({ error: "Order not found." });
      res.json({ order: updated });
    }
  );
  app2.post(
    "/api/admin/doctors",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const fullName = cleanString(b.fullName, 140);
      if (!fullName) return res.status(400).json({ error: "Doctor full name is required." });
      const created = await updateStore((draft) => {
        const doc = {
          id: `doc-${crypto3.randomUUID()}`,
          fullName,
          specialty: {
            en: cleanString(b.specialty?.en, 160),
            rw: cleanString(b.specialty?.rw, 160) || cleanString(b.specialty?.en, 160),
            fr: cleanString(b.specialty?.fr, 160) || cleanString(b.specialty?.en, 160)
          },
          qualifications: cleanString(b.qualifications, 200),
          bio: {
            en: cleanString(b.bio?.en, 1e3),
            rw: cleanString(b.bio?.rw, 1e3) || cleanString(b.bio?.en, 1e3),
            fr: cleanString(b.bio?.fr, 1e3) || cleanString(b.bio?.en, 1e3)
          },
          services: Array.isArray(b.services) ? b.services.map((s) => cleanString(s, 80)).filter(Boolean) : ["Medical Consultation"],
          consultationFeeRwf: b.consultationFeeRwf !== null && b.consultationFeeRwf !== "" && b.consultationFeeRwf !== void 0 ? Math.max(0, Number(b.consultationFeeRwf) || 0) : null,
          availability: cleanString(b.availability, 120) || "Mon \u2013 Sat \xB7 08:30 \u2013 17:00",
          phone: cleanString(b.phone, 40) || "+250 785 402 252",
          email: cleanString(b.email, 140) || "ishangicompony@gmail.com",
          photoUrl: isAllowedImageInput(b.photoUrl) ? cleanString(b.photoUrl, 500) : "",
          status: b.status === "inactive" ? "inactive" : "active",
          featured: b.featured !== false,
          isDemoEntry: Boolean(b.isDemoEntry),
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        draft.doctors.push(doc);
        appendAudit(draft, req.adminUser, "CREATE_DOCTOR", "doctor", doc.id, `Added doctor ${fullName}`);
        return doc;
      });
      res.status(201).json({ doctor: created });
    }
  );
  app2.put(
    "/api/admin/doctors/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Doctor"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const doc = draft.doctors.find((d) => d.id === req.params.id);
        if (!doc) return null;
        if (b.fullName) doc.fullName = cleanString(b.fullName, 140);
        if (b.specialty) {
          doc.specialty = {
            en: cleanString(b.specialty.en, 160),
            rw: cleanString(b.specialty.rw, 160),
            fr: cleanString(b.specialty.fr, 160)
          };
        }
        if (b.qualifications !== void 0) doc.qualifications = cleanString(b.qualifications, 200);
        if (b.bio) {
          doc.bio = {
            en: cleanString(b.bio.en, 1e3),
            rw: cleanString(b.bio.rw, 1e3),
            fr: cleanString(b.bio.fr, 1e3)
          };
        }
        if (Array.isArray(b.services)) {
          doc.services = b.services.map((s) => cleanString(s, 80)).filter(Boolean);
        }
        if (b.consultationFeeRwf !== void 0) {
          doc.consultationFeeRwf = b.consultationFeeRwf === null || b.consultationFeeRwf === "" ? null : Math.max(0, Number(b.consultationFeeRwf) || 0);
        }
        if (b.availability !== void 0) doc.availability = cleanString(b.availability, 120);
        if (b.phone !== void 0) doc.phone = cleanString(b.phone, 40);
        if (b.email !== void 0) doc.email = cleanString(b.email, 140);
        if (b.photoUrl !== void 0 && isAllowedImageInput(b.photoUrl)) {
          doc.photoUrl = cleanString(b.photoUrl, 500);
        }
        if (b.status === "active" || b.status === "inactive") doc.status = b.status;
        if (b.featured !== void 0) doc.featured = Boolean(b.featured);
        appendAudit(draft, req.adminUser, "UPDATE_DOCTOR", "doctor", doc.id, `Updated doctor ${doc.fullName}`);
        return doc;
      });
      if (!updated) return res.status(404).json({ error: "Doctor not found." });
      res.json({ doctor: updated });
    }
  );
  app2.delete(
    "/api/admin/doctors/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.doctors.findIndex((d) => d.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.doctors.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_DOCTOR", "doctor", removed.id, `Deleted ${removed.fullName}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Doctor not found." });
      res.json({ deleted: true });
    }
  );
  app2.patch(
    "/api/admin/appointments/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Staff", "Doctor"),
    async (req, res) => {
      const b = req.body ?? {};
      const validStatuses = ["Pending", "Approved", "Confirmed", "Completed", "Cancelled"];
      const updated = await updateStore((draft) => {
        const apt = draft.appointments.find((a) => a.id === req.params.id);
        if (!apt) return null;
        if (b.status && validStatuses.includes(b.status)) apt.status = b.status;
        if (b.preferredDate) apt.preferredDate = cleanString(b.preferredDate, 30);
        if (b.preferredTime) apt.preferredTime = cleanString(b.preferredTime, 30);
        if (b.adminNotes !== void 0) apt.adminNotes = cleanString(b.adminNotes, 1e3);
        apt.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        appendAudit(
          draft,
          req.adminUser,
          "UPDATE_APPOINTMENT",
          "appointment",
          apt.id,
          `Updated ${apt.referenceNumber} status=${apt.status}`
        );
        return apt;
      });
      if (!updated) return res.status(404).json({ error: "Appointment not found." });
      res.json({ appointment: updated });
    }
  );
  app2.patch(
    "/api/admin/wholesale-partners/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Staff"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const partner = draft.wholesalePartners.find((w) => w.id === req.params.id);
        if (!partner) return null;
        if (b.status && ["pending", "approved", "suspended"].includes(b.status)) {
          partner.status = b.status;
        }
        if (b.customDiscountPercent !== void 0) {
          partner.customDiscountPercent = Math.min(80, Math.max(0, Number(b.customDiscountPercent) || 0));
        }
        if (b.minOrderQuantity !== void 0) {
          partner.minOrderQuantity = Math.max(1, Number(b.minOrderQuantity) || 1);
        }
        if (b.notes !== void 0) partner.notes = cleanString(b.notes, 1e3);
        partner.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        appendAudit(
          draft,
          req.adminUser,
          "UPDATE_WHOLESALE_PARTNER",
          "wholesale",
          partner.id,
          `Updated ${partner.businessName} status=${partner.status}`
        );
        return partner;
      });
      if (!updated) return res.status(404).json({ error: "Wholesale partner not found." });
      res.json({ partner: updated });
    }
  );
  app2.post(
    "/api/admin/videos",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Staff", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleRwOrEn = cleanString(b.title?.rw || b.title?.en, 180);
      const videoUrl = cleanString(b.videoUrl, 500);
      if (!titleRwOrEn || !videoUrl || !isValidSafeUrl(videoUrl)) {
        return res.status(400).json({ error: "Video title and valid URL or uploaded file are required." });
      }
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const resolvedTargetSite = callerScope === "group" ? "group" : callerScope === "company" ? "company" : parseTargetSite(b.targetSite, "company");
      const created = await updateStore((draft) => {
        const video = {
          id: `vid-${crypto3.randomUUID()}`,
          title: {
            en: cleanString(b.title?.en, 180) || titleRwOrEn,
            rw: cleanString(b.title?.rw, 180) || titleRwOrEn,
            fr: cleanString(b.title?.fr, 180) || titleRwOrEn
          },
          description: {
            en: cleanString(b.description?.en, 1500),
            rw: cleanString(b.description?.rw, 1500) || cleanString(b.description?.en, 1500),
            fr: cleanString(b.description?.fr, 1500) || cleanString(b.description?.en, 1500)
          },
          category: cleanString(b.category, 40) || "healthcare_education",
          sourceType: b.sourceType === "vimeo" || b.sourceType === "upload" ? b.sourceType : "youtube",
          videoUrl,
          thumbnailUrl: isAllowedImageInput(b.thumbnailUrl) ? cleanString(b.thumbnailUrl, 500) : "",
          featured: Boolean(b.featured),
          targetSite: resolvedTargetSite,
          status: b.status === "draft" ? "draft" : "published",
          publishedAt: cleanString(b.publishedAt, 20) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        draft.videos.unshift(video);
        appendAudit(draft, req.adminUser, "CREATE_VIDEO", "video", video.id, `Added video ${titleRwOrEn}`);
        return video;
      });
      res.status(201).json({ video: created });
    }
  );
  app2.put(
    "/api/admin/videos/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Staff", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      try {
        const updated = await updateStore((draft) => {
          const v = draft.videos.find((item) => item.id === req.params.id);
          if (!v) return null;
          if (callerScope === "group" && v.targetSite === "company") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (callerScope !== "group" && v.targetSite === "group") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (b.title) {
            v.title = {
              en: cleanString(b.title.en, 180) || v.title.en,
              rw: cleanString(b.title.rw, 180) || v.title.rw,
              fr: cleanString(b.title.fr, 180) || v.title.fr
            };
          }
          if (b.description) {
            v.description = {
              en: cleanString(b.description.en, 1500),
              rw: cleanString(b.description.rw, 1500),
              fr: cleanString(b.description.fr, 1500)
            };
          }
          if (b.category) v.category = b.category;
          if (b.sourceType) v.sourceType = b.sourceType;
          if (b.videoUrl && isValidSafeUrl(b.videoUrl)) v.videoUrl = cleanString(b.videoUrl, 500);
          if (b.thumbnailUrl !== void 0 && isAllowedImageInput(b.thumbnailUrl)) {
            v.thumbnailUrl = cleanString(b.thumbnailUrl, 500);
          }
          if (b.featured !== void 0) v.featured = Boolean(b.featured);
          if (callerScope === "all" && b.targetSite !== void 0) {
            v.targetSite = parseTargetSite(b.targetSite, v.targetSite || "company");
          }
          if (b.status === "published" || b.status === "draft") v.status = b.status;
          if (b.publishedAt) v.publishedAt = cleanString(b.publishedAt, 20);
          appendAudit(draft, req.adminUser, "UPDATE_VIDEO", "video", v.id, `Updated video ${v.title.en}`);
          return v;
        });
        if (!updated) return res.status(404).json({ error: "Video not found." });
        res.json({ video: updated });
      } catch (err) {
        if (err?.message === "FORBIDDEN_SCOPE") {
          return res.status(403).json({ error: "You cannot modify videos belonging to the other organization." });
        }
        res.status(500).json({ error: "Failed to update video." });
      }
    }
  );
  app2.delete(
    "/api/admin/videos/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Media Manager"),
    async (req, res) => {
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      try {
        const ok = await updateStore((draft) => {
          const idx = draft.videos.findIndex((v) => v.id === req.params.id);
          if (idx === -1) return false;
          const target = draft.videos[idx];
          if (callerScope === "group" && target.targetSite === "company") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (callerScope !== "group" && target.targetSite === "group") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          const [removed] = draft.videos.splice(idx, 1);
          appendAudit(draft, req.adminUser, "DELETE_VIDEO", "video", removed.id, `Deleted video ${removed.title.en}`);
          return true;
        });
        if (!ok) return res.status(404).json({ error: "Video not found." });
        res.json({ deleted: true });
      } catch (err) {
        if (err?.message === "FORBIDDEN_SCOPE") {
          return res.status(403).json({ error: "You cannot delete videos belonging to the other organization." });
        }
        res.status(500).json({ error: "Failed to delete video." });
      }
    }
  );
  app2.post(
    "/api/admin/news",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Staff", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      if (!titleText) return res.status(400).json({ error: "Post title is required." });
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const isGroupOwner = callerScope === "group";
      const resolvedTargetSite = isGroupOwner ? "group" : "company";
      const resolvedOrg = isGroupOwner ? "GROUP" : "COMPANY";
      const tags = Array.isArray(b.tags) ? b.tags.map((t) => cleanString(t, 40)).filter(Boolean).slice(0, 12) : typeof b.tags === "string" ? b.tags.split(",").map((t) => cleanString(t, 40)).filter(Boolean).slice(0, 12) : [];
      const additionalImages = Array.isArray(b.additionalImages) ? b.additionalImages.filter((img) => typeof img === "string" && isAllowedImageInput(img)).map((img) => cleanString(img, 500)).filter(Boolean).slice(0, 10) : [];
      const videoUrlRaw = cleanString(b.videoUrl, 500);
      const videoUrl = videoUrlRaw && isValidSafeUrl(videoUrlRaw) ? videoUrlRaw : "";
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const post = {
          id: `news-${crypto3.randomUUID()}`,
          organizationId: resolvedOrg,
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText
          },
          summary: {
            en: cleanString(b.summary?.en, 500),
            rw: cleanString(b.summary?.rw, 500) || cleanString(b.summary?.en, 500),
            fr: cleanString(b.summary?.fr, 500) || cleanString(b.summary?.en, 500)
          },
          content: {
            en: cleanString(b.content?.en, 8e3),
            rw: cleanString(b.content?.rw, 8e3) || cleanString(b.content?.en, 8e3),
            fr: cleanString(b.content?.fr, 8e3) || cleanString(b.content?.en, 8e3)
          },
          category: cleanString(b.category, 60) || (isGroupOwner ? "Group News" : "Healthcare"),
          tags,
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 500) : "",
          additionalImages,
          videoUrl,
          seoTitle: cleanString(b.seoTitle, 180),
          seoDescription: cleanString(b.seoDescription, 320),
          targetSite: resolvedTargetSite,
          status: b.status === "draft" ? "draft" : "published",
          createdBy: req.adminUser.name,
          updatedBy: req.adminUser.name,
          publishedAt: cleanString(b.publishedAt, 20) || now.slice(0, 10),
          createdAt: now,
          updatedAt: now
        };
        draft.news.unshift(post);
        appendAudit(
          draft,
          req.adminUser,
          post.status === "published" ? "PUBLISH_POST" : "CREATE_POST",
          "post",
          post.id,
          `${post.status === "published" ? "Published" : "Created draft"} ${resolvedOrg} post: ${titleText}`,
          resolvedOrg
        );
        return post;
      });
      res.status(201).json({ post: created });
    }
  );
  app2.put(
    "/api/admin/news/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Staff", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const isGroupOwner = callerScope === "group";
      try {
        const updated = await updateStore((draft) => {
          const post = draft.news.find((n) => n.id === req.params.id);
          if (!post) return null;
          const postOrg = post.organizationId ?? (post.targetSite === "group" ? "GROUP" : "COMPANY");
          if (isGroupOwner && postOrg === "COMPANY") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (callerScope === "company" && postOrg === "GROUP") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          const prevStatus = post.status;
          if (b.title) {
            post.title = {
              en: cleanString(b.title.en, 180) || post.title.en,
              rw: cleanString(b.title.rw, 180) || post.title.rw,
              fr: cleanString(b.title.fr, 180) || post.title.fr
            };
          }
          if (b.summary) {
            post.summary = {
              en: cleanString(b.summary.en, 500),
              rw: cleanString(b.summary.rw, 500),
              fr: cleanString(b.summary.fr, 500)
            };
          }
          if (b.content) {
            post.content = {
              en: cleanString(b.content.en, 8e3),
              rw: cleanString(b.content.rw, 8e3),
              fr: cleanString(b.content.fr, 8e3)
            };
          }
          if (b.category !== void 0) post.category = cleanString(b.category, 60) || post.category;
          if (b.tags !== void 0) {
            post.tags = Array.isArray(b.tags) ? b.tags.map((t) => cleanString(t, 40)).filter(Boolean).slice(0, 12) : typeof b.tags === "string" ? b.tags.split(",").map((t) => cleanString(t, 40)).filter(Boolean).slice(0, 12) : post.tags;
          }
          if (b.imageUrl !== void 0 && isAllowedImageInput(b.imageUrl)) {
            post.imageUrl = cleanString(b.imageUrl, 500);
          }
          if (Array.isArray(b.additionalImages)) {
            post.additionalImages = b.additionalImages.filter((img) => typeof img === "string" && isAllowedImageInput(img)).map((img) => cleanString(img, 500)).filter(Boolean).slice(0, 10);
          }
          if (b.videoUrl !== void 0) {
            const raw = cleanString(b.videoUrl, 500);
            post.videoUrl = raw && isValidSafeUrl(raw) ? raw : "";
          }
          if (b.seoTitle !== void 0) post.seoTitle = cleanString(b.seoTitle, 180);
          if (b.seoDescription !== void 0) post.seoDescription = cleanString(b.seoDescription, 320);
          if (b.status === "published" || b.status === "draft") post.status = b.status;
          if (b.publishedAt) post.publishedAt = cleanString(b.publishedAt, 20);
          post.organizationId = postOrg;
          post.updatedBy = req.adminUser.name;
          post.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          const action = prevStatus !== post.status ? post.status === "published" ? "PUBLISH_POST" : "UNPUBLISH_POST" : "UPDATE_POST";
          appendAudit(
            draft,
            req.adminUser,
            action,
            "post",
            post.id,
            `${action === "PUBLISH_POST" ? "Published" : action === "UNPUBLISH_POST" ? "Unpublished" : "Updated"} ${postOrg} post: ${post.title.rw || post.title.en}`,
            postOrg
          );
          return post;
        });
        if (!updated) return res.status(404).json({ error: "Post not found." });
        res.json({ post: updated });
      } catch (err) {
        if (err?.message === "FORBIDDEN_SCOPE") {
          return res.status(403).json({
            error: "You cannot edit posts belonging to the other organization. Company monitoring of Group content is read-only."
          });
        }
        res.status(500).json({ error: "Failed to update post." });
      }
    }
  );
  app2.delete(
    "/api/admin/news/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Media Manager"),
    async (req, res) => {
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const isGroupOwner = callerScope === "group";
      try {
        const ok = await updateStore((draft) => {
          const idx = draft.news.findIndex((n) => n.id === req.params.id);
          if (idx === -1) return false;
          const target = draft.news[idx];
          const postOrg = target.organizationId ?? (target.targetSite === "group" ? "GROUP" : "COMPANY");
          if (isGroupOwner && postOrg === "COMPANY") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (callerScope === "company" && postOrg === "GROUP") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          const [removed] = draft.news.splice(idx, 1);
          appendAudit(
            draft,
            req.adminUser,
            "DELETE_POST",
            "post",
            removed.id,
            `Deleted ${postOrg} post: ${removed.title.rw || removed.title.en}`,
            postOrg
          );
          return true;
        });
        if (!ok) return res.status(404).json({ error: "Post not found." });
        res.json({ deleted: true });
      } catch (err) {
        if (err?.message === "FORBIDDEN_SCOPE") {
          return res.status(403).json({
            error: "You cannot delete posts belonging to the other organization. Company monitoring of Group content is read-only."
          });
        }
        res.status(500).json({ error: "Failed to delete post." });
      }
    }
  );
  app2.post(
    "/api/admin/promotions",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Doctor", "Sales Staff"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en, 180);
      if (!titleText) return res.status(400).json({ error: "Promotion title is required." });
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const promo = {
          id: `promo-${crypto3.randomUUID()}`,
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText
          },
          description: {
            en: cleanString(b.description?.en, 2e3),
            rw: cleanString(b.description?.rw, 2e3) || cleanString(b.description?.en, 2e3),
            fr: cleanString(b.description?.fr, 2e3) || cleanString(b.description?.en, 2e3)
          },
          discountText: cleanString(b.discountText, 120),
          startDate: cleanString(b.startDate, 30) || now.slice(0, 10),
          endDate: cleanString(b.endDate, 30),
          relatedProductId: b.relatedProductId ? cleanString(b.relatedProductId, 80) : null,
          relatedService: cleanString(b.relatedService, 140),
          announcedBy: cleanString(b.announcedBy, 120) || req.adminUser.name,
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 500) : "",
          targetSite: parseTargetSite(b.targetSite, "company"),
          status: b.status === "upcoming" || b.status === "ended" || b.status === "draft" ? b.status : "active",
          createdAt: now,
          updatedAt: now
        };
        draft.promotions.unshift(promo);
        appendAudit(draft, req.adminUser, "CREATE_PROMOTION", "promotion", promo.id, `Created promotion ${titleText}`);
        return promo;
      });
      res.status(201).json({ promotion: created });
    }
  );
  app2.put(
    "/api/admin/promotions/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Doctor", "Sales Staff"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const p = draft.promotions.find((item) => item.id === req.params.id);
        if (!p) return null;
        if (b.title) {
          p.title = {
            en: cleanString(b.title.en, 180) || p.title.en,
            rw: cleanString(b.title.rw, 180) || p.title.rw,
            fr: cleanString(b.title.fr, 180) || p.title.fr
          };
        }
        if (b.description) {
          p.description = {
            en: cleanString(b.description.en, 2e3),
            rw: cleanString(b.description.rw, 2e3),
            fr: cleanString(b.description.fr, 2e3)
          };
        }
        if (b.discountText !== void 0) p.discountText = cleanString(b.discountText, 120);
        if (b.startDate !== void 0) p.startDate = cleanString(b.startDate, 30);
        if (b.endDate !== void 0) p.endDate = cleanString(b.endDate, 30);
        if (b.relatedProductId !== void 0) {
          p.relatedProductId = b.relatedProductId ? cleanString(b.relatedProductId, 80) : null;
        }
        if (b.relatedService !== void 0) p.relatedService = cleanString(b.relatedService, 140);
        if (b.announcedBy !== void 0) p.announcedBy = cleanString(b.announcedBy, 120);
        if (b.imageUrl !== void 0 && isAllowedImageInput(b.imageUrl)) {
          p.imageUrl = cleanString(b.imageUrl, 500);
        }
        if (b.targetSite !== void 0) p.targetSite = parseTargetSite(b.targetSite, p.targetSite || "company");
        if (["active", "upcoming", "ended", "draft"].includes(b.status)) p.status = b.status;
        p.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        appendAudit(draft, req.adminUser, "UPDATE_PROMOTION", "promotion", p.id, `Updated ${p.title.en}`);
        return p;
      });
      if (!updated) return res.status(404).json({ error: "Promotion not found." });
      res.json({ promotion: updated });
    }
  );
  app2.delete(
    "/api/admin/promotions/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.promotions.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.promotions.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_PROMOTION", "promotion", removed.id, `Deleted ${removed.title.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Promotion not found." });
      res.json({ deleted: true });
    }
  );
  app2.put(
    "/api/admin/training/programs/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Trainer"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const tp = draft.trainingPrograms.find((p) => p.id === req.params.id);
        if (!tp) return null;
        if (b.title) {
          tp.title = {
            en: cleanString(b.title.en, 160) || tp.title.en,
            rw: cleanString(b.title.rw, 160) || tp.title.rw,
            fr: cleanString(b.title.fr, 160) || tp.title.fr
          };
        }
        if (b.shortSummary) tp.shortSummary = b.shortSummary;
        if (b.description) tp.description = b.description;
        if (b.benefits) tp.benefits = b.benefits;
        if (b.trainingProcess) tp.trainingProcess = b.trainingProcess;
        if (b.requirements) tp.requirements = b.requirements;
        if (b.announcement) tp.announcement = b.announcement;
        if (b.durationText !== void 0) tp.durationText = cleanString(b.durationText, 120);
        if (Array.isArray(b.images)) {
          tp.images = b.images.filter((img) => isAllowedImageInput(img) && img.trim().length > 0).slice(0, 6);
        }
        if (b.status === "active" || b.status === "draft") tp.status = b.status;
        tp.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        appendAudit(draft, req.adminUser, "UPDATE_TRAINING_PROGRAM", "training_program", tp.id, `Updated ${tp.key}`);
        return tp;
      });
      if (!updated) return res.status(404).json({ error: "Training program not found." });
      res.json({ program: updated });
    }
  );
  app2.post(
    "/api/admin/training/schedules",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Trainer"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en, 160);
      if (!titleText) return res.status(400).json({ error: "Schedule title is required." });
      const created = await updateStore((draft) => {
        const sched = {
          id: `tsched-${crypto3.randomUUID()}`,
          programKey: ["soap_making", "mushroom_cultivation", "juice_making", "all_programs"].includes(
            b.programKey
          ) ? b.programKey : "all_programs",
          title: {
            en: cleanString(b.title?.en, 160) || titleText,
            rw: cleanString(b.title?.rw, 160) || titleText,
            fr: cleanString(b.title?.fr, 160) || titleText
          },
          startDate: cleanString(b.startDate, 30),
          endDate: cleanString(b.endDate, 30),
          location: cleanString(b.location, 160) || "Rurango / Ruhango Headquarters",
          trainerName: cleanString(b.trainerName, 120) || req.adminUser.name,
          announcement: {
            en: cleanString(b.announcement?.en, 1e3),
            rw: cleanString(b.announcement?.rw, 1e3) || cleanString(b.announcement?.en, 1e3),
            fr: cleanString(b.announcement?.fr, 1e3) || cleanString(b.announcement?.en, 1e3)
          },
          capacity: b.capacity ? Math.max(1, Number(b.capacity) || 1) : null,
          status: ["upcoming", "ongoing", "completed", "cancelled"].includes(b.status) ? b.status : "upcoming",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        draft.trainingSchedules.unshift(sched);
        appendAudit(draft, req.adminUser, "CREATE_TRAINING_SCHEDULE", "training_schedule", sched.id, `Created schedule ${titleText}`);
        return sched;
      });
      res.status(201).json({ schedule: created });
    }
  );
  app2.put(
    "/api/admin/training/schedules/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Trainer"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const s = draft.trainingSchedules.find((item) => item.id === req.params.id);
        if (!s) return null;
        if (b.title) s.title = b.title;
        if (b.programKey) s.programKey = b.programKey;
        if (b.startDate !== void 0) s.startDate = cleanString(b.startDate, 30);
        if (b.endDate !== void 0) s.endDate = cleanString(b.endDate, 30);
        if (b.location !== void 0) s.location = cleanString(b.location, 160);
        if (b.trainerName !== void 0) s.trainerName = cleanString(b.trainerName, 120);
        if (b.announcement) s.announcement = b.announcement;
        if (b.capacity !== void 0) s.capacity = b.capacity ? Math.max(1, Number(b.capacity)) : null;
        if (["upcoming", "ongoing", "completed", "cancelled"].includes(b.status)) s.status = b.status;
        appendAudit(draft, req.adminUser, "UPDATE_TRAINING_SCHEDULE", "training_schedule", s.id, `Updated ${s.title.en}`);
        return s;
      });
      if (!updated) return res.status(404).json({ error: "Schedule not found." });
      res.json({ schedule: updated });
    }
  );
  app2.delete(
    "/api/admin/training/schedules/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Trainer"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.trainingSchedules.findIndex((s) => s.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.trainingSchedules.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_TRAINING_SCHEDULE", "training_schedule", removed.id, `Deleted ${removed.title.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Schedule not found." });
      res.json({ deleted: true });
    }
  );
  app2.patch(
    "/api/admin/training/registrations/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Trainer"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const reg = draft.trainingRegistrations.find((r) => r.id === req.params.id);
        if (!reg) return null;
        const now = (/* @__PURE__ */ new Date()).toISOString();
        if (b.paymentStatus && ["pending", "paid", "waived"].includes(b.paymentStatus)) {
          reg.paymentStatus = b.paymentStatus;
        }
        if (b.paymentReference !== void 0) reg.paymentReference = cleanString(b.paymentReference, 80);
        if (b.trainerNotes !== void 0) reg.trainerNotes = cleanString(b.trainerNotes, 1e3);
        if (b.soapCompleted !== void 0) {
          const val = Boolean(b.soapCompleted);
          reg.soapCompleted = val;
          reg.soapCompletedAt = val ? reg.soapCompletedAt || now : null;
        }
        if (b.mushroomCompleted !== void 0) {
          const val = Boolean(b.mushroomCompleted);
          reg.mushroomCompleted = val;
          reg.mushroomCompletedAt = val ? reg.mushroomCompletedAt || now : null;
        }
        if (b.juiceCompleted !== void 0) {
          const val = Boolean(b.juiceCompleted);
          reg.juiceCompleted = val;
          reg.juiceCompletedAt = val ? reg.juiceCompletedAt || now : null;
        }
        if (b.status && ["registered", "in_training", "completed", "cancelled"].includes(b.status)) {
          reg.status = b.status;
        } else if (reg.soapCompleted && reg.mushroomCompleted && reg.juiceCompleted) {
          reg.status = "completed";
        } else if (reg.paymentStatus === "paid" || reg.soapCompleted || reg.mushroomCompleted || reg.juiceCompleted) {
          reg.status = "in_training";
        }
        reg.updatedAt = now;
        appendAudit(
          draft,
          req.adminUser,
          "UPDATE_TRAINING_REGISTRATION",
          "training_registration",
          reg.id,
          `Updated ${reg.registrationCode} (pay=${reg.paymentStatus}, tracks=${[
            reg.soapCompleted,
            reg.mushroomCompleted,
            reg.juiceCompleted
          ].filter(Boolean).length}/3)`
        );
        return reg;
      });
      if (!updated) return res.status(404).json({ error: "Training registration not found." });
      res.json({ registration: updated });
    }
  );
  app2.post(
    "/api/admin/certificates/issue",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Trainer"),
    async (req, res) => {
      const registrationId = cleanString(req.body?.registrationId, 80);
      if (!registrationId) {
        return res.status(400).json({ error: "Registration ID is required." });
      }
      try {
        const result = await updateStore((draft) => {
          const reg = draft.trainingRegistrations.find((r) => r.id === registrationId);
          if (!reg) throw new Error("NOT_FOUND");
          if (!(reg.soapCompleted && reg.mushroomCompleted && reg.juiceCompleted)) {
            throw new Error("INCOMPLETE_PROGRAMS");
          }
          if (reg.certificateId) {
            const existingCert = draft.certificates.find((c) => c.id === reg.certificateId);
            if (existingCert && existingCert.status === "valid") {
              return { certificate: existingCert, registration: reg };
            }
          }
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const year = now.slice(0, 4);
          const hex = crypto3.randomBytes(2).toString("hex").toUpperCase();
          const certificateNumber = `ISH-CERT-${year}-${hex}`;
          const completedPrograms = [
            "soap_making",
            "mushroom_cultivation",
            "juice_making"
          ];
          const cert = {
            id: `cert-${crypto3.randomUUID()}`,
            certificateNumber,
            registrationId: reg.id,
            participantName: reg.fullName,
            phone: reg.phone,
            email: reg.email,
            district: reg.district,
            completedPrograms,
            issuedAt: now,
            issuedBy: draft.siteContent.directorName || "Dr. Tugirimana Victor",
            status: "valid",
            revokedReason: ""
          };
          draft.certificates.unshift(cert);
          reg.certificateId = cert.id;
          reg.certificateNumber = cert.certificateNumber;
          reg.status = "completed";
          reg.updatedAt = now;
          appendAudit(
            draft,
            req.adminUser,
            "ISSUE_CERTIFICATE",
            "certificate",
            cert.id,
            `Issued certificate ${cert.certificateNumber} to ${reg.fullName}`
          );
          return { certificate: cert, registration: reg };
        });
        res.status(201).json(result);
      } catch (err) {
        if (err?.message === "NOT_FOUND") {
          return res.status(404).json({ error: "Training registration not found." });
        }
        if (err?.message === "INCOMPLETE_PROGRAMS") {
          return res.status(400).json({
            error: "Certificate cannot be issued yet. Participant must complete all 3 mandatory programs: Soap Making, Mushroom Cultivation, and Juice Making."
          });
        }
        console.error("Issue certificate error:", err);
        res.status(500).json({ error: "Unable to issue certificate." });
      }
    }
  );
  app2.patch(
    "/api/admin/certificates/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const cert = draft.certificates.find((c) => c.id === req.params.id);
        if (!cert) return null;
        if (b.status === "valid" || b.status === "revoked") cert.status = b.status;
        if (b.revokedReason !== void 0) cert.revokedReason = cleanString(b.revokedReason, 400);
        appendAudit(
          draft,
          req.adminUser,
          "UPDATE_CERTIFICATE",
          "certificate",
          cert.id,
          `Certificate ${cert.certificateNumber} status=${cert.status}`
        );
        return cert;
      });
      if (!updated) return res.status(404).json({ error: "Certificate not found." });
      res.json({ certificate: updated });
    }
  );
  app2.post(
    "/api/admin/group/media",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      if (!titleText) return res.status(400).json({ error: "Program title is required." });
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const prog = {
          id: `gm-${crypto3.randomUUID()}`,
          kind: ["radio", "tv", "interview", "recorded"].includes(b.kind) ? b.kind : "radio",
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText
          },
          description: {
            en: cleanString(b.description?.en, 1500),
            rw: cleanString(b.description?.rw, 1500) || cleanString(b.description?.en, 1500),
            fr: cleanString(b.description?.fr, 1500) || cleanString(b.description?.en, 1500)
          },
          hostName: cleanString(b.hostName, 120),
          scheduleDayTime: cleanString(b.scheduleDayTime, 120),
          streamOrVideoUrl: isValidSafeUrl(cleanString(b.streamOrVideoUrl, 500)) ? cleanString(b.streamOrVideoUrl, 500) : "",
          thumbnailUrl: isAllowedImageInput(b.thumbnailUrl) ? cleanString(b.thumbnailUrl, 500) : "",
          isLive: Boolean(b.isLive),
          status: b.status === "draft" ? "draft" : "published",
          publishedAt: cleanString(b.publishedAt, 30) || now.slice(0, 10),
          createdAt: now
        };
        draft.groupMediaPrograms.unshift(prog);
        appendAudit(draft, req.adminUser, "CREATE_GROUP_MEDIA", "group_media", prog.id, `Created Radio/TV program: ${titleText}`, "GROUP");
        return prog;
      });
      res.status(201).json({ program: created });
    }
  );
  app2.put(
    "/api/admin/group/media/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const prog = draft.groupMediaPrograms.find((p) => p.id === req.params.id);
        if (!prog) return null;
        if (b.kind && ["radio", "tv", "interview", "recorded"].includes(b.kind)) prog.kind = b.kind;
        if (b.title) {
          prog.title = {
            en: cleanString(b.title.en, 180) || prog.title.en,
            rw: cleanString(b.title.rw, 180) || prog.title.rw,
            fr: cleanString(b.title.fr, 180) || prog.title.fr
          };
        }
        if (b.description) {
          prog.description = {
            en: cleanString(b.description.en, 1500),
            rw: cleanString(b.description.rw, 1500),
            fr: cleanString(b.description.fr, 1500)
          };
        }
        if (b.hostName !== void 0) prog.hostName = cleanString(b.hostName, 120);
        if (b.scheduleDayTime !== void 0) prog.scheduleDayTime = cleanString(b.scheduleDayTime, 120);
        if (b.streamOrVideoUrl !== void 0 && isValidSafeUrl(cleanString(b.streamOrVideoUrl, 500))) {
          prog.streamOrVideoUrl = cleanString(b.streamOrVideoUrl, 500);
        }
        if (b.thumbnailUrl !== void 0 && isAllowedImageInput(b.thumbnailUrl)) {
          prog.thumbnailUrl = cleanString(b.thumbnailUrl, 500);
        }
        if (b.isLive !== void 0) prog.isLive = Boolean(b.isLive);
        if (b.status === "published" || b.status === "draft") prog.status = b.status;
        if (b.publishedAt) prog.publishedAt = cleanString(b.publishedAt, 30);
        appendAudit(draft, req.adminUser, "UPDATE_GROUP_MEDIA", "group_media", prog.id, `Updated Radio/TV program: ${prog.title.rw || prog.title.en}`, "GROUP");
        return prog;
      });
      if (!updated) return res.status(404).json({ error: "Program not found." });
      res.json({ program: updated });
    }
  );
  app2.delete(
    "/api/admin/group/media/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.groupMediaPrograms.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.groupMediaPrograms.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_GROUP_MEDIA", "group_media", removed.id, `Deleted Radio/TV program: ${removed.title.rw || removed.title.en}`, "GROUP");
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Program not found." });
      res.json({ deleted: true });
    }
  );
  app2.post(
    "/api/admin/group/activities",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      if (!titleText) return res.status(400).json({ error: "Activity title is required." });
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const item = {
          id: `ga-${crypto3.randomUUID()}`,
          section: ["entertainment", "sports", "talent_show", "film", "outreach"].includes(b.section) ? b.section : "entertainment",
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText
          },
          description: {
            en: cleanString(b.description?.en, 2e3),
            rw: cleanString(b.description?.rw, 2e3) || cleanString(b.description?.en, 2e3),
            fr: cleanString(b.description?.fr, 2e3) || cleanString(b.description?.en, 2e3)
          },
          eventDate: cleanString(b.eventDate, 30) || now.slice(0, 10),
          location: cleanString(b.location, 140),
          statusLabel: ["upcoming", "past", "ongoing", "released"].includes(b.statusLabel) ? b.statusLabel : "upcoming",
          matchTeams: cleanString(b.matchTeams, 160),
          matchScore: cleanString(b.matchScore, 60),
          participantsInfo: cleanString(b.participantsInfo, 300),
          winnerInfo: cleanString(b.winnerInfo, 200),
          castInfo: cleanString(b.castInfo, 300),
          beneficiariesInfo: cleanString(b.beneficiariesInfo, 300),
          impactSummary: {
            en: cleanString(b.impactSummary?.en, 600),
            rw: cleanString(b.impactSummary?.rw, 600) || cleanString(b.impactSummary?.en, 600),
            fr: cleanString(b.impactSummary?.fr, 600) || cleanString(b.impactSummary?.en, 600)
          },
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 500) : "",
          videoUrl: isValidSafeUrl(cleanString(b.videoUrl, 500)) ? cleanString(b.videoUrl, 500) : "",
          publishedStatus: b.publishedStatus === "draft" ? "draft" : "published",
          createdAt: now
        };
        draft.groupActivities.unshift(item);
        appendAudit(draft, req.adminUser, "CREATE_GROUP_ACTIVITY", "group_activity", item.id, `Created ${item.section} item: ${titleText}`, "GROUP");
        return item;
      });
      res.status(201).json({ activity: created });
    }
  );
  app2.put(
    "/api/admin/group/activities/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const item = draft.groupActivities.find((a) => a.id === req.params.id);
        if (!item) return null;
        if (b.section && ["entertainment", "sports", "talent_show", "film", "outreach"].includes(b.section)) {
          item.section = b.section;
        }
        if (b.title) {
          item.title = {
            en: cleanString(b.title.en, 180) || item.title.en,
            rw: cleanString(b.title.rw, 180) || item.title.rw,
            fr: cleanString(b.title.fr, 180) || item.title.fr
          };
        }
        if (b.description) {
          item.description = {
            en: cleanString(b.description.en, 2e3),
            rw: cleanString(b.description.rw, 2e3),
            fr: cleanString(b.description.fr, 2e3)
          };
        }
        if (b.eventDate !== void 0) item.eventDate = cleanString(b.eventDate, 30) || item.eventDate;
        if (b.location !== void 0) item.location = cleanString(b.location, 140);
        if (b.statusLabel && ["upcoming", "past", "ongoing", "released"].includes(b.statusLabel)) {
          item.statusLabel = b.statusLabel;
        }
        if (b.matchTeams !== void 0) item.matchTeams = cleanString(b.matchTeams, 160);
        if (b.matchScore !== void 0) item.matchScore = cleanString(b.matchScore, 60);
        if (b.participantsInfo !== void 0) item.participantsInfo = cleanString(b.participantsInfo, 300);
        if (b.winnerInfo !== void 0) item.winnerInfo = cleanString(b.winnerInfo, 200);
        if (b.castInfo !== void 0) item.castInfo = cleanString(b.castInfo, 300);
        if (b.beneficiariesInfo !== void 0) item.beneficiariesInfo = cleanString(b.beneficiariesInfo, 300);
        if (b.impactSummary) {
          item.impactSummary = {
            en: cleanString(b.impactSummary.en, 600),
            rw: cleanString(b.impactSummary.rw, 600),
            fr: cleanString(b.impactSummary.fr, 600)
          };
        }
        if (b.imageUrl !== void 0 && isAllowedImageInput(b.imageUrl)) {
          item.imageUrl = cleanString(b.imageUrl, 500);
        }
        if (b.videoUrl !== void 0 && isValidSafeUrl(cleanString(b.videoUrl, 500))) {
          item.videoUrl = cleanString(b.videoUrl, 500);
        }
        if (b.publishedStatus === "published" || b.publishedStatus === "draft") {
          item.publishedStatus = b.publishedStatus;
        }
        appendAudit(draft, req.adminUser, "UPDATE_GROUP_ACTIVITY", "group_activity", item.id, `Updated ${item.section} item: ${item.title.rw || item.title.en}`, "GROUP");
        return item;
      });
      if (!updated) return res.status(404).json({ error: "Activity not found." });
      res.json({ activity: updated });
    }
  );
  app2.delete(
    "/api/admin/group/activities/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.groupActivities.findIndex((a) => a.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.groupActivities.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_GROUP_ACTIVITY", "group_activity", removed.id, `Deleted ${removed.section} item: ${removed.title.rw || removed.title.en}`, "GROUP");
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Activity not found." });
      res.json({ deleted: true });
    }
  );
  app2.post(
    "/api/admin/group/gallery",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const titleText = cleanString(b.title?.rw || b.title?.en || b.title?.fr, 180);
      const mediaUrl = cleanString(b.mediaUrl, 500);
      if (!titleText || !mediaUrl) {
        return res.status(400).json({ error: "Gallery title and uploaded photo/video URL are required." });
      }
      const mediaType = b.mediaType === "video" ? "video" : "photo";
      if (mediaType === "photo" && !isAllowedImageInput(mediaUrl)) {
        return res.status(400).json({ error: "Invalid photo path." });
      }
      if (mediaType === "video" && !isValidSafeUrl(mediaUrl)) {
        return res.status(400).json({ error: "Invalid video URL." });
      }
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const item = {
          id: `gal-${crypto3.randomUUID()}`,
          category: [
            "entertainment",
            "football",
            "talent_shows",
            "films",
            "outreach",
            "events",
            "other"
          ].includes(b.category) ? b.category : "events",
          mediaType,
          title: {
            en: cleanString(b.title?.en, 180) || titleText,
            rw: cleanString(b.title?.rw, 180) || titleText,
            fr: cleanString(b.title?.fr, 180) || titleText
          },
          caption: {
            en: cleanString(b.caption?.en, 500),
            rw: cleanString(b.caption?.rw, 500) || cleanString(b.caption?.en, 500),
            fr: cleanString(b.caption?.fr, 500) || cleanString(b.caption?.en, 500)
          },
          mediaUrl,
          thumbnailUrl: isAllowedImageInput(b.thumbnailUrl) ? cleanString(b.thumbnailUrl, 500) : "",
          eventDate: cleanString(b.eventDate, 30) || now.slice(0, 10),
          status: b.status === "draft" ? "draft" : "published",
          createdAt: now
        };
        draft.galleryItems.unshift(item);
        appendAudit(draft, req.adminUser, "CREATE_GALLERY_ITEM", "gallery", item.id, `Uploaded gallery ${mediaType}: ${titleText}`, "GROUP");
        return item;
      });
      res.status(201).json({ item: created });
    }
  );
  app2.put(
    "/api/admin/group/gallery/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const item = draft.galleryItems.find((g) => g.id === req.params.id);
        if (!item) return null;
        if (b.category && ["entertainment", "football", "talent_shows", "films", "outreach", "events", "other"].includes(b.category)) {
          item.category = b.category;
        }
        if (b.title) {
          item.title = {
            en: cleanString(b.title.en, 180) || item.title.en,
            rw: cleanString(b.title.rw, 180) || item.title.rw,
            fr: cleanString(b.title.fr, 180) || item.title.fr
          };
        }
        if (b.caption) {
          item.caption = {
            en: cleanString(b.caption.en, 500),
            rw: cleanString(b.caption.rw, 500),
            fr: cleanString(b.caption.fr, 500)
          };
        }
        if (b.status === "published" || b.status === "draft") item.status = b.status;
        if (b.eventDate) item.eventDate = cleanString(b.eventDate, 30);
        appendAudit(draft, req.adminUser, "UPDATE_GALLERY_ITEM", "gallery", item.id, `Updated gallery item: ${item.title.rw || item.title.en}`, "GROUP");
        return item;
      });
      if (!updated) return res.status(404).json({ error: "Gallery item not found." });
      res.json({ item: updated });
    }
  );
  app2.delete(
    "/api/admin/group/gallery/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.galleryItems.findIndex((g) => g.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.galleryItems.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_GALLERY_ITEM", "gallery", removed.id, `Deleted gallery item: ${removed.title.rw || removed.title.en}`, "GROUP");
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Gallery item not found." });
      res.json({ deleted: true });
    }
  );
  app2.post(
    "/api/admin/branches",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Branch Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const name = cleanString(b.name, 140);
      const district = cleanString(b.district, 80);
      if (!name || !district) {
        return res.status(400).json({ error: "Branch name and district are required." });
      }
      const created = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const branch = {
          id: `branch-${crypto3.randomUUID()}`,
          name,
          locationName: cleanString(b.locationName, 120) || district,
          province: cleanString(b.province, 80) || "Southern Province",
          district,
          sector: cleanString(b.sector, 80),
          addressDescription: cleanString(b.addressDescription, 300),
          locationType: b.locationType === "distribution" || b.locationType === "partner_pharmacy" ? b.locationType : "branch",
          latitude: Number(b.latitude) || -1.9441,
          longitude: Number(b.longitude) || 30.0619,
          phone: cleanString(b.phone, 40) || "+250 785 402 252",
          managerName: cleanString(b.managerName, 100),
          openingHours: cleanString(b.openingHours, 120) || "Mon \u2013 Sat: 08:00 \u2013 18:00",
          description: {
            en: cleanString(b.description?.en, 600),
            rw: cleanString(b.description?.rw, 600) || cleanString(b.description?.en, 600),
            fr: cleanString(b.description?.fr, 600) || cleanString(b.description?.en, 600)
          },
          image: isAllowedImageInput(b.image) ? cleanString(b.image, 500) : "",
          status: b.status === "inactive" ? "inactive" : "active",
          services: Array.isArray(b.services) ? b.services.map((s) => cleanString(s, 60)).filter(Boolean) : ["Retail Counter", "Order Pickup"],
          isHeadquarters: false,
          createdAt: now
        };
        draft.branches.push(branch);
        for (const p of draft.products) {
          draft.inventory.push({
            id: `inv-${crypto3.randomUUID()}`,
            branchId: branch.id,
            productId: p.id,
            quantity: 0,
            updatedAt: now
          });
        }
        appendAudit(draft, req.adminUser, "CREATE_BRANCH", "branch", branch.id, `Created branch ${name}`);
        return branch;
      });
      res.status(201).json({ branch: created });
    }
  );
  app2.put(
    "/api/admin/branches/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Branch Manager"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const br = draft.branches.find((item) => item.id === req.params.id);
        if (!br) return null;
        if (b.name) br.name = cleanString(b.name, 140);
        if (b.locationName !== void 0) br.locationName = cleanString(b.locationName, 120);
        if (b.province !== void 0) br.province = cleanString(b.province, 80);
        if (b.district) br.district = cleanString(b.district, 80);
        if (b.sector !== void 0) br.sector = cleanString(b.sector, 80);
        if (b.addressDescription !== void 0) br.addressDescription = cleanString(b.addressDescription, 300);
        if (b.locationType === "branch" || b.locationType === "distribution" || b.locationType === "partner_pharmacy") {
          br.locationType = b.locationType;
        }
        if (b.latitude !== void 0) br.latitude = Number(b.latitude);
        if (b.longitude !== void 0) br.longitude = Number(b.longitude);
        if (b.phone !== void 0) br.phone = cleanString(b.phone, 40);
        if (b.managerName !== void 0) br.managerName = cleanString(b.managerName, 100);
        if (b.openingHours !== void 0) br.openingHours = cleanString(b.openingHours, 120);
        if (b.description) {
          br.description = {
            en: cleanString(b.description.en, 600),
            rw: cleanString(b.description.rw, 600),
            fr: cleanString(b.description.fr, 600)
          };
        }
        if (b.status === "active" || b.status === "inactive") br.status = b.status;
        if (Array.isArray(b.services)) {
          br.services = b.services.map((s) => cleanString(s, 60)).filter(Boolean);
        }
        if (b.image !== void 0 && isAllowedImageInput(b.image)) {
          br.image = cleanString(b.image, 500);
        }
        appendAudit(draft, req.adminUser, "UPDATE_BRANCH", "branch", br.id, `Updated branch ${br.name}`);
        return br;
      });
      if (!updated) return res.status(404).json({ error: "Branch not found." });
      res.json({ branch: updated });
    }
  );
  app2.delete(
    "/api/admin/branches/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const result = await updateStore((draft) => {
        const target = draft.branches.find((b) => b.id === req.params.id);
        if (!target) return "NOT_FOUND";
        if (target.isHeadquarters) return "HQ_LOCKED";
        draft.branches = draft.branches.filter((b) => b.id !== target.id);
        draft.inventory = draft.inventory.filter((inv) => inv.branchId !== target.id);
        appendAudit(draft, req.adminUser, "DELETE_BRANCH", "branch", target.id, `Deleted ${target.name}`);
        return "OK";
      });
      if (result === "HQ_LOCKED") {
        return res.status(400).json({ error: "Ruhango Headquarters cannot be deleted." });
      }
      if (result === "NOT_FOUND") return res.status(404).json({ error: "Branch not found." });
      res.json({ deleted: true });
    }
  );
  app2.post(
    "/api/admin/inventory/adjust",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Branch Manager", "Inventory Manager", "Pharmacist"),
    async (req, res) => {
      const branchId = cleanString(req.body?.branchId, 80);
      const productId = cleanString(req.body?.productId, 80);
      const mode = cleanString(req.body?.mode, 20);
      const amount = Math.floor(Number(req.body?.amount) || 0);
      const note = cleanString(req.body?.note, 250) || "Manual inventory update";
      if (!branchId || !productId || amount < 0) {
        return res.status(400).json({ error: "Branch, product, and valid quantity are required." });
      }
      const result = await updateStore((draft) => {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        let inv = draft.inventory.find((i) => i.branchId === branchId && i.productId === productId);
        if (!inv) {
          inv = {
            id: `inv-${crypto3.randomUUID()}`,
            branchId,
            productId,
            quantity: 0,
            updatedAt: now
          };
          draft.inventory.push(inv);
        }
        const prev = inv.quantity;
        let nextQty = prev;
        if (mode === "addition") nextQty = prev + amount;
        else if (mode === "reduction") nextQty = Math.max(0, prev - amount);
        else nextQty = Math.max(0, amount);
        inv.quantity = nextQty;
        inv.updatedAt = now;
        draft.stockMovements.unshift({
          id: `mov-${crypto3.randomUUID()}`,
          branchId,
          productId,
          type: mode || "adjustment",
          quantityDelta: nextQty - prev,
          previousQty: prev,
          newQty: nextQty,
          note,
          targetBranchId: null,
          actorName: req.adminUser.name,
          createdAt: now
        });
        appendAudit(
          draft,
          req.adminUser,
          "ADJUST_INVENTORY",
          "inventory",
          productId,
          `Branch ${branchId}: ${prev} -> ${nextQty} (${note})`
        );
        return inv;
      });
      res.json({ inventory: result });
    }
  );
  app2.post(
    "/api/admin/inventory/transfer",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Branch Manager", "Inventory Manager", "Pharmacist"),
    async (req, res) => {
      const fromBranchId = cleanString(req.body?.fromBranchId, 80);
      const toBranchId = cleanString(req.body?.toBranchId, 80);
      const productId = cleanString(req.body?.productId, 80);
      const quantity = Math.floor(Number(req.body?.quantity) || 0);
      const note = cleanString(req.body?.note, 250) || "Inter-branch stock transfer";
      if (!fromBranchId || !toBranchId || fromBranchId === toBranchId || !productId || quantity <= 0) {
        return res.status(400).json({ error: "Valid source branch, destination branch, product, and quantity required." });
      }
      try {
        await updateStore((draft) => {
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const source = draft.inventory.find(
            (i) => i.branchId === fromBranchId && i.productId === productId
          );
          if (!source || source.quantity < quantity) {
            throw new Error("INSUFFICIENT_STOCK");
          }
          let dest = draft.inventory.find(
            (i) => i.branchId === toBranchId && i.productId === productId
          );
          if (!dest) {
            dest = {
              id: `inv-${crypto3.randomUUID()}`,
              branchId: toBranchId,
              productId,
              quantity: 0,
              updatedAt: now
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
              id: `mov-${crypto3.randomUUID()}`,
              branchId: fromBranchId,
              productId,
              type: "transfer_out",
              quantityDelta: -quantity,
              previousQty: srcPrev,
              newQty: source.quantity,
              note,
              targetBranchId: toBranchId,
              actorName: req.adminUser.name,
              createdAt: now
            },
            {
              id: `mov-${crypto3.randomUUID()}`,
              branchId: toBranchId,
              productId,
              type: "transfer_in",
              quantityDelta: quantity,
              previousQty: dstPrev,
              newQty: dest.quantity,
              note,
              targetBranchId: fromBranchId,
              actorName: req.adminUser.name,
              createdAt: now
            }
          );
          appendAudit(
            draft,
            req.adminUser,
            "TRANSFER_INVENTORY",
            "inventory",
            productId,
            `Transferred ${quantity} units from ${fromBranchId} to ${toBranchId}`
          );
        });
        res.json({ transferred: true });
      } catch (err) {
        if (err?.message === "INSUFFICIENT_STOCK") {
          return res.status(400).json({ error: "Insufficient stock in source branch for transfer." });
        }
        res.status(500).json({ error: "Transfer failed." });
      }
    }
  );
  app2.post(
    "/api/admin/discounts",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const nameEn = cleanString(b.name?.en, 120);
      if (!nameEn) return res.status(400).json({ error: "Rule name is required." });
      const created = await updateStore((draft) => {
        const rule = {
          id: `rule-${crypto3.randomUUID()}`,
          name: {
            en: nameEn,
            rw: cleanString(b.name?.rw, 120) || nameEn,
            fr: cleanString(b.name?.fr, 120) || nameEn
          },
          active: b.active !== false,
          minQuantity: Math.max(1, Number(b.minQuantity) || 1),
          maxQuantity: b.maxQuantity === null || b.maxQuantity === "" || b.maxQuantity === void 0 ? null : Math.max(1, Number(b.maxQuantity)),
          discountPercent: Math.min(90, Math.max(0, Number(b.discountPercent) || 0)),
          productId: b.productId ? cleanString(b.productId, 80) : null,
          categoryId: b.categoryId ? cleanString(b.categoryId, 80) : null,
          customerType: cleanString(b.customerType, 32) || "all",
          minOrderAmountRwf: Math.max(0, Number(b.minOrderAmountRwf) || 0),
          startDate: b.startDate ? cleanString(b.startDate, 30) : null,
          endDate: b.endDate ? cleanString(b.endDate, 30) : null,
          priority: Number(b.priority) || 10
        };
        draft.discountRules.push(rule);
        appendAudit(draft, req.adminUser, "CREATE_DISCOUNT", "discount", rule.id, `Created ${nameEn}`);
        return rule;
      });
      res.status(201).json({ rule: created });
    }
  );
  app2.put(
    "/api/admin/discounts/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const rule = draft.discountRules.find((r) => r.id === req.params.id);
        if (!rule) return null;
        if (b.name) {
          rule.name = {
            en: cleanString(b.name.en, 120) || rule.name.en,
            rw: cleanString(b.name.rw, 120) || rule.name.rw,
            fr: cleanString(b.name.fr, 120) || rule.name.fr
          };
        }
        if (b.active !== void 0) rule.active = Boolean(b.active);
        if (b.minQuantity !== void 0) rule.minQuantity = Math.max(1, Number(b.minQuantity) || 1);
        if (b.maxQuantity !== void 0) {
          rule.maxQuantity = b.maxQuantity === null || b.maxQuantity === "" ? null : Math.max(1, Number(b.maxQuantity));
        }
        if (b.discountPercent !== void 0) {
          rule.discountPercent = Math.min(90, Math.max(0, Number(b.discountPercent) || 0));
        }
        if (b.productId !== void 0) rule.productId = b.productId ? cleanString(b.productId, 80) : null;
        if (b.categoryId !== void 0) rule.categoryId = b.categoryId ? cleanString(b.categoryId, 80) : null;
        if (b.customerType) rule.customerType = cleanString(b.customerType, 32);
        if (b.minOrderAmountRwf !== void 0) rule.minOrderAmountRwf = Math.max(0, Number(b.minOrderAmountRwf) || 0);
        if (b.startDate !== void 0) rule.startDate = b.startDate ? cleanString(b.startDate, 30) : null;
        if (b.endDate !== void 0) rule.endDate = b.endDate ? cleanString(b.endDate, 30) : null;
        if (b.priority !== void 0) rule.priority = Number(b.priority) || 10;
        appendAudit(draft, req.adminUser, "UPDATE_DISCOUNT", "discount", rule.id, `Updated ${rule.name.en}`);
        return rule;
      });
      if (!updated) return res.status(404).json({ error: "Discount rule not found." });
      res.json({ rule: updated });
    }
  );
  app2.delete(
    "/api/admin/discounts/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.discountRules.findIndex((r) => r.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.discountRules.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_DISCOUNT", "discount", removed.id, `Deleted ${removed.name.en}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Discount rule not found." });
      res.json({ deleted: true });
    }
  );
  app2.post(
    "/api/admin/testimonials",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Sales Staff"),
    async (req, res) => {
      const b = req.body ?? {};
      const customerName = cleanString(b.customerName, 120);
      if (!customerName) return res.status(400).json({ error: "Customer display name is required." });
      const created = await updateStore((draft) => {
        const item = {
          id: `test-${crypto3.randomUUID()}`,
          customerName,
          title: {
            en: cleanString(b.title?.en, 160),
            rw: cleanString(b.title?.rw, 160) || cleanString(b.title?.en, 160),
            fr: cleanString(b.title?.fr, 160) || cleanString(b.title?.en, 160)
          },
          content: {
            en: cleanString(b.content?.en, 1200),
            rw: cleanString(b.content?.rw, 1200) || cleanString(b.content?.en, 1200),
            fr: cleanString(b.content?.fr, 1200) || cleanString(b.content?.en, 1200)
          },
          type: b.type === "photo" || b.type === "video" ? b.type : "written",
          videoUrl: isValidSafeUrl(cleanString(b.videoUrl, 400)) ? cleanString(b.videoUrl, 400) : "",
          imageUrl: isAllowedImageInput(b.imageUrl) ? cleanString(b.imageUrl, 400) : "",
          location: cleanString(b.location, 100) || "Rwanda",
          date: cleanString(b.date, 20) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
          status: b.status === "draft" ? "draft" : "published",
          consentVerified: Boolean(b.consentVerified),
          isDemoEntry: Boolean(b.isDemoEntry),
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        draft.testimonials.unshift(item);
        appendAudit(draft, req.adminUser, "CREATE_TESTIMONIAL", "testimonial", item.id, `Added ${customerName}`);
        return item;
      });
      res.status(201).json({ testimonial: created });
    }
  );
  app2.put(
    "/api/admin/testimonials/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Sales Staff"),
    async (req, res) => {
      const b = req.body ?? {};
      const updated = await updateStore((draft) => {
        const t = draft.testimonials.find((item) => item.id === req.params.id);
        if (!t) return null;
        if (b.customerName) t.customerName = cleanString(b.customerName, 120);
        if (b.title) {
          t.title = {
            en: cleanString(b.title.en, 160),
            rw: cleanString(b.title.rw, 160),
            fr: cleanString(b.title.fr, 160)
          };
        }
        if (b.content) {
          t.content = {
            en: cleanString(b.content.en, 1200),
            rw: cleanString(b.content.rw, 1200),
            fr: cleanString(b.content.fr, 1200)
          };
        }
        if (b.type) t.type = b.type;
        if (b.videoUrl !== void 0 && isValidSafeUrl(b.videoUrl)) t.videoUrl = cleanString(b.videoUrl, 400);
        if (b.imageUrl !== void 0 && isAllowedImageInput(b.imageUrl)) t.imageUrl = cleanString(b.imageUrl, 400);
        if (b.location !== void 0) t.location = cleanString(b.location, 100);
        if (b.date !== void 0) t.date = cleanString(b.date, 20);
        if (b.status === "published" || b.status === "draft") t.status = b.status;
        if (b.consentVerified !== void 0) t.consentVerified = Boolean(b.consentVerified);
        if (b.isDemoEntry !== void 0) t.isDemoEntry = Boolean(b.isDemoEntry);
        appendAudit(draft, req.adminUser, "UPDATE_TESTIMONIAL", "testimonial", t.id, `Updated ${t.customerName}`);
        return t;
      });
      if (!updated) return res.status(404).json({ error: "Testimonial not found." });
      res.json({ testimonial: updated });
    }
  );
  app2.delete(
    "/api/admin/testimonials/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const ok = await updateStore((draft) => {
        const idx = draft.testimonials.findIndex((t) => t.id === req.params.id);
        if (idx === -1) return false;
        const [removed] = draft.testimonials.splice(idx, 1);
        appendAudit(draft, req.adminUser, "DELETE_TESTIMONIAL", "testimonial", removed.id, `Deleted ${removed.customerName}`);
        return true;
      });
      if (!ok) return res.status(404).json({ error: "Testimonial not found." });
      res.json({ deleted: true });
    }
  );
  app2.patch(
    "/api/admin/inquiries/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin", "Branch Manager", "Sales Staff"),
    async (req, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      try {
        const updated = await updateStore((draft) => {
          const inq = draft.inquiries.find((i) => i.id === req.params.id);
          if (!inq) return null;
          if (callerScope === "group" && inq.category !== "ishangi_group") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (callerScope === "company" && inq.category === "ishangi_group") {
            throw new Error("FORBIDDEN_SCOPE");
          }
          if (b.status && ["new", "in_review", "responded", "closed"].includes(b.status)) {
            inq.status = b.status;
          }
          if (b.adminReply !== void 0) inq.adminReply = cleanString(b.adminReply, 2e3);
          inq.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          appendAudit(draft, req.adminUser, "UPDATE_INQUIRY", "inquiry", inq.id, `Updated inquiry status=${inq.status}`);
          return inq;
        });
        if (!updated) return res.status(404).json({ error: "Inquiry not found." });
        res.json({ inquiry: updated });
      } catch (err) {
        if (err?.message === "FORBIDDEN_SCOPE") {
          return res.status(403).json({ error: "You cannot update inquiries belonging to the other organization." });
        }
        res.status(500).json({ error: "Failed to update inquiry." });
      }
    }
  );
  app2.put(
    "/api/admin/content",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const callerScope = getAdminOrgScope(req.adminUser?.role);
      const updated = await updateStore((draft) => {
        const nextHeroImage = b.heroImage !== void 0 ? isAllowedImageInput(b.heroImage) ? cleanString(b.heroImage, 500) : draft.siteContent.heroImage : draft.siteContent.heroImage;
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
          tvStreamUrl: draft.siteContent.tvStreamUrl
        };
        draft.siteContent = {
          ...draft.siteContent,
          ...b,
          ...callerScope === "company" ? prevGroupFields : {},
          heroImage: nextHeroImage,
          companyDomain: b.companyDomain !== void 0 ? cleanString(b.companyDomain, 160) : draft.siteContent.companyDomain,
          groupDomain: b.groupDomain !== void 0 ? cleanString(b.groupDomain, 160) : draft.siteContent.groupDomain,
          useExternalDomainLinks: b.useExternalDomainLinks !== void 0 ? Boolean(b.useExternalDomainLinks) : draft.siteContent.useExternalDomainLinks,
          announcementTarget: b.announcementTarget !== void 0 ? parseTargetSite(b.announcementTarget, "both") : draft.siteContent.announcementTarget || "both",
          socialLinks: {
            ...draft.siteContent.socialLinks,
            ...b.socialLinks || {}
          },
          policies: {
            ...draft.siteContent.policies,
            ...b.policies || {}
          }
        };
        appendAudit(draft, req.adminUser, "UPDATE_SITE_CONTENT", "siteContent", "global", "Updated website CMS content");
        return draft.siteContent;
      });
      res.json({ siteContent: updated });
    }
  );
  app2.put(
    "/api/admin/content/group",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Group Admin", "Media Manager"),
    async (req, res) => {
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
          radioShowTitle: b.radioShowTitle !== void 0 ? cleanString(b.radioShowTitle, 160) : draft.siteContent.radioShowTitle,
          radioStreamUrl: b.radioStreamUrl !== void 0 && isValidSafeUrl(cleanString(b.radioStreamUrl, 500)) ? cleanString(b.radioStreamUrl, 500) : draft.siteContent.radioStreamUrl,
          tvShowTitle: b.tvShowTitle !== void 0 ? cleanString(b.tvShowTitle, 160) : draft.siteContent.tvShowTitle,
          tvStreamUrl: b.tvStreamUrl !== void 0 && isValidSafeUrl(cleanString(b.tvStreamUrl, 500)) ? cleanString(b.tvStreamUrl, 500) : draft.siteContent.tvStreamUrl
        };
        appendAudit(
          draft,
          req.adminUser,
          "UPDATE_GROUP_CONTENT",
          "siteContent",
          "group",
          "Updated ISHANGI GROUP profile and broadcast settings"
        );
        return draft.siteContent;
      });
      res.json({ siteContent: updated });
    }
  );
  app2.post(
    "/api/admin/users",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const name = cleanString(b.name, 100);
      const email = cleanString(b.email, 140).toLowerCase();
      const password = typeof b.password === "string" ? b.password : "";
      const role = cleanString(b.role, 40);
      const validRoles = [
        ...FULL_ADMIN_ROLES,
        ...COMPANY_SCOPED_ROLES,
        ...GROUP_SCOPED_ROLES
      ];
      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || !validRoles.includes(role)) {
        return res.status(400).json({ error: "Valid name, email, role, and 8+ char password required." });
      }
      const actorRole = req.adminUser.role;
      const actorScope = getAdminOrgScope(actorRole);
      if (role === "Super Administrator" && actorRole !== "Super Administrator") {
        return res.status(403).json({ error: "Only a Super Administrator can create another Super Administrator." });
      }
      if (actorScope === "company" && !isCompanyScopedRole(role)) {
        return res.status(403).json({
          error: "Company Admin can only create ISHANGI COMPANY LTD user accounts."
        });
      }
      if (actorScope === "group" && !isGroupScopedRole(role)) {
        return res.status(403).json({
          error: "Group Admin can only create ISHANGI GROUP user accounts."
        });
      }
      try {
        const created = await updateStore((draft) => {
          if (draft.users.some((u) => u.email.toLowerCase() === email)) {
            throw new Error("DUPLICATE_EMAIL");
          }
          const { hash, salt } = hashPassword(password);
          const user = {
            id: `usr-${crypto3.randomUUID()}`,
            name,
            email,
            role,
            branchId: isGroupScopedRole(role) ? null : b.branchId ? cleanString(b.branchId, 80) : null,
            active: true,
            passwordHash: hash,
            passwordSalt: salt,
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            lastLoginAt: null
          };
          draft.users.push(user);
          appendAudit(draft, req.adminUser, "CREATE_USER", "user", user.id, `Created ${email} (${role})`);
          return sanitizeAdminUser(user);
        });
        res.status(201).json({ user: created });
      } catch (err) {
        if (err?.message === "DUPLICATE_EMAIL") {
          return res.status(409).json({ error: "An account with this email already exists." });
        }
        res.status(500).json({ error: "Failed to create user." });
      }
    }
  );
  app2.patch(
    "/api/admin/users/:id",
    requireAuth,
    requireRole("Super Administrator", "Administrator", "Company Admin", "Group Admin"),
    async (req, res) => {
      const b = req.body ?? {};
      const validRoles = [
        ...FULL_ADMIN_ROLES,
        ...COMPANY_SCOPED_ROLES,
        ...GROUP_SCOPED_ROLES,
        "Customer",
        "Wholesale Customer"
      ];
      if (b.role && !validRoles.includes(b.role)) {
        return res.status(400).json({ error: "Invalid role." });
      }
      const actorRole = req.adminUser.role;
      const actorScope = getAdminOrgScope(actorRole);
      if (b.role === "Super Administrator" && actorRole !== "Super Administrator") {
        return res.status(403).json({ error: "Only a Super Administrator can assign Super Administrator." });
      }
      if (actorScope === "company" && b.role && !isCompanyScopedRole(b.role)) {
        return res.status(403).json({ error: "Company Admin can only assign ISHANGI COMPANY LTD roles." });
      }
      if (actorScope === "group" && b.role && !isGroupScopedRole(b.role)) {
        return res.status(403).json({ error: "Group Admin can only assign ISHANGI GROUP roles." });
      }
      if (req.params.id === req.adminUser.userId && b.active === false) {
        return res.status(400).json({ error: "You cannot suspend your own active admin account." });
      }
      try {
        const updated = await updateStore((draft) => {
          const user = draft.users.find((u) => u.id === req.params.id);
          if (!user) return null;
          if (actorScope === "company" && !isCompanyScopedRole(user.role)) {
            throw new Error("FORBIDDEN_TARGET_USER");
          }
          if (actorScope === "group" && !isGroupScopedRole(user.role)) {
            throw new Error("FORBIDDEN_TARGET_USER");
          }
          if (user.role === "Super Administrator" && actorRole !== "Super Administrator") {
            throw new Error("FORBIDDEN_TARGET_USER");
          }
          if (b.active !== void 0) user.active = Boolean(b.active);
          if (b.role) user.role = b.role;
          if (b.branchId !== void 0) {
            user.branchId = isGroupScopedRole(user.role) ? null : b.branchId ? cleanString(b.branchId, 80) : null;
          }
          if (typeof b.password === "string" && b.password.length >= 8) {
            const { hash, salt } = hashPassword(b.password);
            user.passwordHash = hash;
            user.passwordSalt = salt;
          }
          appendAudit(draft, req.adminUser, "UPDATE_USER", "user", user.id, `Updated ${user.email}`);
          return sanitizeAdminUser(user);
        });
        if (!updated) return res.status(404).json({ error: "User not found." });
        res.json({ user: updated });
      } catch (err) {
        if (err?.message === "FORBIDDEN_TARGET_USER") {
          return res.status(403).json({ error: "You cannot modify accounts outside your organization scope." });
        }
        res.status(500).json({ error: "Failed to update user." });
      }
    }
  );
  app2.get("/api/admin/export/:type", requireAuth, requireRole(...ADMIN_PANEL_ROLES), async (req, res) => {
    const type = req.params.type;
    const callerScope = getAdminOrgScope(req.adminUser?.role);
    if (callerScope === "group" && type !== "inquiries") {
      return res.status(403).json({ error: "This export is restricted to ISHANGI COMPANY LTD administrators." });
    }
    const store = await readStore();
    if (type === "orders") {
      const header = [
        "Reference",
        "Date",
        "Customer",
        "Phone",
        "District",
        "Customer Type",
        "Order Type",
        "Status",
        "Subtotal RWF",
        "Discount RWF",
        "Total RWF"
      ].join(",");
      const rows = store.orders.map(
        (o) => [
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
          o.totalAmountRwf
        ].map(escapeCsvCell).join(",")
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ishangi-orders.csv"');
      return res.send([header, ...rows].join("\n"));
    }
    if (type === "inventory") {
      const header = ["SKU", "Product", "Branch", "Quantity", "Low Stock Threshold", "Updated At"].join(",");
      const rows = store.inventory.map((inv) => {
        const prod = store.products.find((p) => p.id === inv.productId);
        const branch = store.branches.find((b) => b.id === inv.branchId);
        return [
          prod?.sku ?? "",
          prod?.name.en ?? "",
          branch?.name ?? "",
          inv.quantity,
          prod?.lowStockThreshold ?? 0,
          inv.updatedAt
        ].map(escapeCsvCell).join(",");
      });
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ishangi-inventory.csv"');
      return res.send([header, ...rows].join("\n"));
    }
    if (type === "inquiries") {
      const header = ["Date", "Name", "Phone", "Email", "Category", "Status", "Message"].join(",");
      const scopedInquiries = callerScope === "group" ? store.inquiries.filter((i) => i.category === "ishangi_group") : callerScope === "company" ? store.inquiries.filter((i) => i.category !== "ishangi_group") : store.inquiries;
      const rows = scopedInquiries.map(
        (i) => [i.createdAt, i.fullName, i.phone, i.email, i.category, i.status, i.message].map(escapeCsvCell).join(",")
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ishangi-inquiries.csv"');
      return res.send([header, ...rows].join("\n"));
    }
    if (type === "registrations") {
      const header = [
        "Code",
        "Name",
        "Phone",
        "District",
        "Fee RWF",
        "Payment Status",
        "Soap",
        "Mushroom",
        "Juice",
        "Certificate Number",
        "Created At"
      ].join(",");
      const rows = store.trainingRegistrations.map(
        (r) => [
          r.registrationCode,
          r.fullName,
          r.phone,
          r.district,
          r.feeRwf,
          r.paymentStatus,
          r.soapCompleted ? "Yes" : "No",
          r.mushroomCompleted ? "Yes" : "No",
          r.juiceCompleted ? "Yes" : "No",
          r.certificateNumber || "",
          r.createdAt
        ].map(escapeCsvCell).join(",")
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ishangi-training-registrations.csv"');
      return res.send([header, ...rows].join("\n"));
    }
    if (type === "certificates") {
      const header = ["Certificate Number", "Participant", "District", "Issued At", "Issued By", "Status"].join(",");
      const rows = store.certificates.map(
        (c) => [c.certificateNumber, c.participantName, c.district, c.issuedAt, c.issuedBy, c.status].map(escapeCsvCell).join(",")
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ishangi-certificates.csv"');
      return res.send([header, ...rows].join("\n"));
    }
    res.status(400).json({ error: "Unknown export type." });
  });
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  return app2;
}
if (false) {
  const currentFile = fileURLToPath(import.meta.url);
  const entryFile = process.argv[1] ? path2.resolve(process.argv[1]) : "";
  if (entryFile === currentFile) {
    startServer().catch((err) => {
      console.error("Server startup failed:", err);
      process.exit(1);
    });
  }
}

// src/server/vercel-entry.ts
var app = createApiApp();
var vercel_entry_default = app;
export {
  vercel_entry_default as default
};
