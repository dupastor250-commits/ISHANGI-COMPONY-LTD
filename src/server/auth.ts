import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AdminRole, AdminUser, PublicAdminUser } from '../types.ts';

function isPlaceholderSecret(value: string): boolean {
  const upper = value.trim().toUpperCase();
  return (
    !upper ||
    upper.startsWith('CHANGE_ME') ||
    upper.startsWith('YOUR_') ||
    upper === 'SECRET' ||
    upper === 'DEFAULT'
  );
}

/**
 * Automatically manages the server-side HMAC signing secret without requiring
 * manual ADMIN_SESSION_SECRET configuration:
 * 1. Explicit non-placeholder ADMIN_SESSION_SECRET (>= 16 chars), if supplied.
 * 2. Domain-separated HMAC derived from the server-only Supabase key (when set)
 *    so sessions remain valid across serverless cold starts and instances.
 * 3. Cryptographically random 256-bit in-memory secret generated at startup.
 */
function resolveSessionSecret(): string {
  const explicit = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (explicit.length >= 16 && !isPlaceholderSecret(explicit)) {
    return explicit;
  }

  const serverDbKey = (
    process.env.SUPABASE_SCRETKEYS ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (serverDbKey.length >= 16 && !isPlaceholderSecret(serverDbKey)) {
    return crypto
      .createHmac('sha256', serverDbKey)
      .update('ishangi-admin-session-secret-v1')
      .digest('hex');
  }

  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SECRET = resolveSessionSecret();

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: AdminRole;
  branchId: string | null;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  adminUser?: SessionPayload;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuffer = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expectedBuffer.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuffer);
  } catch {
    return false;
  }
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function sanitizeAdminUser(user: AdminUser): PublicAdminUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    branchId: user.branchId,
    active: user.active,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  req.adminUser = payload;
  next();
}

export function requireRole(...allowedRoles: AdminRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.adminUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.adminUser.role)) {
      return res.status(403).json({
        error: 'Insufficient permissions for this administrative action.',
      });
    }
    next();
  };
}

export const FULL_ADMIN_ROLES: AdminRole[] = ['Super Administrator', 'Administrator'];

export const COMPANY_SCOPED_ROLES: AdminRole[] = [
  'Company Admin',
  'Doctor',
  'Pharmacist',
  'Trainer',
  'Branch Manager',
  'Sales Staff',
  'Inventory Manager',
  'Staff',
];

export const GROUP_SCOPED_ROLES: AdminRole[] = ['Group Admin', 'Media Manager'];

export function isFullAdminRole(role: AdminRole | string | undefined): boolean {
  return role === 'Super Administrator' || role === 'Administrator';
}

export function isCompanyScopedRole(role: AdminRole | string | undefined): boolean {
  return Boolean(role && COMPANY_SCOPED_ROLES.includes(role as AdminRole));
}

export function isGroupScopedRole(role: AdminRole | string | undefined): boolean {
  return Boolean(role && GROUP_SCOPED_ROLES.includes(role as AdminRole));
}

export function getAdminOrgScope(role: AdminRole | string | undefined): 'all' | 'company' | 'group' | 'customer' {
  if (isFullAdminRole(role)) return 'all';
  if (isCompanyScopedRole(role)) return 'company';
  if (isGroupScopedRole(role)) return 'group';
  return 'customer';
}
