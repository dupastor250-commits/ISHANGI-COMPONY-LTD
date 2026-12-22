import crypto from 'node:crypto';
import type { AdminRole } from '../types.ts';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;

const OTP_SECRET = crypto.randomBytes(32).toString('hex');

interface OtpChallenge {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: AdminRole;
  branchId: string | null;
  codeHash: string;
  attempts: number;
  expiresAt: number;
  lastSentAt: number;
}

const challenges = new Map<string, OtpChallenge>();

function pruneExpired() {
  const now = Date.now();
  for (const [id, item] of challenges.entries()) {
    if (now > item.expiresAt) {
      challenges.delete(id);
    }
  }
}

function hashOtpCode(challengeId: string, code: string): string {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`${challengeId}:${code}`)
    .digest('hex');
}

export function isOtpEmailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim());
}

export function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local[0]}${'*'.repeat(Math.min(5, local.length - 2))}${local[local.length - 1]}@${domain}`;
}

export async function sendOtpEmail(toEmail: string, name: string, code: string): Promise<void> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Email OTP service is not configured.');
  }
  const from = (process.env.OTP_EMAIL_FROM || 'ISHANGI Security <onboarding@resend.dev>').trim();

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

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: 'ISHANGI Admin Login Verification Code (OTP)',
      html,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('OTP email delivery failed:', response.status, errText);
    throw new Error('Failed to send verification code email. Please try again.');
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function createAndSendOtpChallenge(user: {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  branchId: string | null;
}): Promise<{ challengeId: string; maskedEmail: string; expiresInSeconds: number }> {
  pruneExpired();
  const challengeId = `otp-${crypto.randomUUID()}`;
  const code = crypto.randomInt(100000, 1000000).toString();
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
    lastSentAt: now,
  });

  return {
    challengeId,
    maskedEmail: maskEmail(user.email),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
  };
}

export async function resendOtpChallenge(
  challengeId: string
): Promise<{ ok: true; maskedEmail: string; expiresInSeconds: number } | { ok: false; status: number; error: string }> {
  pruneExpired();
  const challenge = challenges.get(challengeId);
  if (!challenge) {
    return { ok: false, status: 404, error: 'Verification session expired. Please sign in again.' };
  }
  const now = Date.now();
  if (now - challenge.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - challenge.lastSentAt)) / 1000);
    return { ok: false, status: 429, error: `Please wait ${waitSec}s before requesting another code.` };
  }
  const code = crypto.randomInt(100000, 1000000).toString();
  await sendOtpEmail(challenge.email, challenge.name, code);
  challenge.codeHash = hashOtpCode(challengeId, code);
  challenge.attempts = 0;
  challenge.expiresAt = now + OTP_TTL_MS;
  challenge.lastSentAt = now;
  return {
    ok: true,
    maskedEmail: maskEmail(challenge.email),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
  };
}

export function verifyOtpChallenge(
  challengeId: string,
  submittedCode: string
): { ok: true; challenge: OtpChallenge } | { ok: false; status: number; error: string } {
  pruneExpired();
  const challenge = challenges.get(challengeId);
  if (!challenge) {
    return { ok: false, status: 401, error: 'Verification code expired or invalid. Please sign in again.' };
  }
  if (Date.now() > challenge.expiresAt) {
    challenges.delete(challengeId);
    return { ok: false, status: 401, error: 'Verification code expired. Please sign in again.' };
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    challenges.delete(challengeId);
    return { ok: false, status: 429, error: 'Too many invalid attempts. Please sign in again.' };
  }
  const cleanCode = submittedCode.replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length !== 6) {
    challenge.attempts += 1;
    return { ok: false, status: 400, error: 'Please enter the 6-digit verification code.' };
  }
  const expectedBuf = Buffer.from(challenge.codeHash, 'hex');
  const actualBuf = Buffer.from(hashOtpCode(challengeId, cleanCode), 'hex');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    challenge.attempts += 1;
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      challenges.delete(challengeId);
      return { ok: false, status: 429, error: 'Too many invalid attempts. Please sign in again.' };
    }
    return { ok: false, status: 401, error: 'Incorrect verification code. Please try again.' };
  }
  // Single-use: consume challenge immediately
  challenges.delete(challengeId);
  return { ok: true, challenge };
}
