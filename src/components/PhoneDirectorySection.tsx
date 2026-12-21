import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MapPin, MessageCircle, Phone, X } from 'lucide-react';
import type { Branch, Language, SiteContent } from '../types.ts';
import { buildWhatsAppUrl, localizeProvince, TRANSLATIONS } from '../i18n.ts';

interface PhoneEntry {
  id: string;
  label: string;
  province: string;
  district: string;
  phone: string;
  telHref: string;
  whatsappHref: string;
  isHeadquarters: boolean;
  openingHours?: string;
}

interface PhoneDirectorySectionProps {
  branches: Branch[];
  siteContent: SiteContent;
  language: Language;
  variant?: 'grid' | 'footer';
  titleOverride?: string;
  className?: string;
  onSelectBranch?: (branchId: string) => void;
}

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    footerTitle: string;
    hqBadge: string;
    mainLineLabel: string;
    call: string;
    whatsapp: string;
    copy: string;
    copied: string;
    linesCount: (count: number) => string;
    viewAllBtn: string;
    modalTitle: string;
    modalSubtitle: string;
    close: string;
  }
> = {
  rw: {
    title: 'Nimero Zose za Telefoni',
    subtitle: 'Vugana natwe ku ishami rikwegereye — hamagara, wandike kuri WhatsApp, cyangwa ukope nimero.',
    footerTitle: 'Nimero zose z’amashami',
    hqBadge: 'Icyicaro Gikuru',
    mainLineLabel: 'Umurongo Mukuru',
    call: 'Hamagara',
    whatsapp: 'WhatsApp',
    copy: 'Kopa',
    copied: 'Yakopowe',
    linesCount: (n) => `Amashami ${n}`,
    viewAllBtn: 'Nimero zose',
    modalTitle: 'Nimero Zose za ISHANGI',
    modalSubtitle: 'Hitamo ishami cyangwa umurongo ukwegereye kugira ngo duhite tugufasha.',
    close: 'Funga',
  },
  en: {
    title: 'All Phone Numbers',
    subtitle: 'Reach any ISHANGI branch directly — call, message on WhatsApp, or copy the number.',
    footerTitle: 'All Branch Numbers',
    hqBadge: 'Head Office',
    mainLineLabel: 'Main Line',
    call: 'Call',
    whatsapp: 'WhatsApp',
    copy: 'Copy',
    copied: 'Copied',
    linesCount: (n) => `${n} Branches`,
    viewAllBtn: 'All Numbers',
    modalTitle: 'All ISHANGI Phone Numbers',
    modalSubtitle: 'Select your nearest branch or main line for fast assistance.',
    close: 'Close',
  },
  fr: {
    title: 'Tous les Numéros de Téléphone',
    subtitle: 'Contactez directement l’antenne la plus proche — appel, WhatsApp ou copie rapide.',
    footerTitle: 'Tous les Numéros des Antennes',
    hqBadge: 'Siège Social',
    mainLineLabel: 'Ligne Principale',
    call: 'Appeler',
    whatsapp: 'WhatsApp',
    copy: 'Copier',
    copied: 'Copié',
    linesCount: (n) => `${n} Antennes`,
    viewAllBtn: 'Tous les numéros',
    modalTitle: 'Tous les Numéros ISHANGI',
    modalSubtitle: 'Choisissez l’antenne la plus proche pour une assistance rapide.',
    close: 'Fermer',
  },
};

function cleanDisplayLabel(branch: Branch): string {
  const base = (branch.locationName || branch.name || branch.district || '').trim();
  const stripped = base
    .replace(/^ISHANGI\s*(COMPANY\s*LTD)?\s*(Head Office)?\s*[—–-]\s*/i, '')
    .replace(/\s*Headquarters$/i, '')
    .trim();
  if (branch.isHeadquarters && stripped) {
    return stripped.includes('Ruhango') ? 'Ruhango' : stripped;
  }
  return stripped || branch.district || branch.name;
}

function normalizeTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function buildPhoneEntries(
  branches: Branch[],
  siteContent: SiteContent,
  greeting: string
): PhoneEntry[] {
  const active = branches
    .filter((b) => b.status !== 'inactive' && Boolean(b.phone && b.phone.trim()))
    .slice()
    .sort((a, b) => {
      if (a.isHeadquarters !== b.isHeadquarters) return a.isHeadquarters ? -1 : 1;
      return cleanDisplayLabel(a).localeCompare(cleanDisplayLabel(b));
    });

  const entries: PhoneEntry[] = active.map((branch) => {
    const phone = branch.phone.trim();
    return {
      id: branch.id,
      label: cleanDisplayLabel(branch),
      province: branch.province || 'Southern Province',
      district: branch.district || '',
      phone,
      telHref: normalizeTelHref(phone),
      whatsappHref: buildWhatsAppUrl(phone, greeting),
      isHeadquarters: Boolean(branch.isHeadquarters),
      openingHours: branch.openingHours,
    };
  });

  if (entries.length === 0 && siteContent.phone?.trim()) {
    const phone = siteContent.phone.trim();
    entries.push({
      id: 'main-hq',
      label: 'Ruhango',
      province: 'Southern Province',
      district: 'Ruhango',
      phone,
      telHref: normalizeTelHref(phone),
      whatsappHref: buildWhatsAppUrl(siteContent.whatsapp || phone, greeting),
      isHeadquarters: true,
    });
  }

  return entries;
}

export function PhoneDirectorySection({
  branches,
  siteContent,
  language,
  variant = 'grid',
  titleOverride,
  className = '',
  onSelectBranch,
}: PhoneDirectorySectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const entries = useMemo(
    () => buildPhoneEntries(branches, siteContent, t.whatsappGreeting),
    [branches, siteContent, t.whatsappGreeting]
  );

  const handleCopy = async (id: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = phone;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedId(id);
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  if (entries.length === 0) return null;

  if (variant === 'footer') {
    return (
      <div className={`border-b border-white/15 bg-[#002344]/60 ${className}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#fcd34d]">
              <Phone className="w-3.5 h-3.5" />
              <span>{titleOverride || copy.footerTitle}</span>
            </div>
            <span className="text-[11px] font-medium text-slate-200">
              {copy.linesCount(entries.length)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#001d39]/80 px-3 py-2.5 transition-colors hover:border-[#fcd34d]/60"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-white truncate">
                      {entry.label}
                    </span>
                    {entry.isHeadquarters && (
                      <span className="shrink-0 rounded bg-[#eda100] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#001631]">
                        HQ
                      </span>
                    )}
                  </div>
                  <a
                    href={entry.telHref}
                    className="mt-0.5 block font-mono-num text-[13px] font-semibold text-[#fcd34d] hover:text-white transition-colors whitespace-nowrap"
                  >
                    {entry.phone}
                  </a>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={entry.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${entry.label} WhatsApp`}
                    title="WhatsApp"
                    className="grid size-7 place-items-center rounded-lg border border-white/15 text-[#86efac] hover:bg-[#16a34a] hover:border-[#16a34a] hover:text-white transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(entry.id, entry.phone)}
                    aria-label={`${copy.copy} ${entry.phone}`}
                    title={copiedId === entry.id ? copy.copied : copy.copy}
                    className="grid size-7 place-items-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedId === entry.id ? (
                      <Check className="w-3.5 h-3.5 text-[#86efac]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 bg-[#e1f3e6]/65 px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#002F56] text-[#fcd34d] shadow-xs">
            <Phone className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#002F56] leading-tight">
              {titleOverride || copy.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#334155] mt-0.5">{copy.subtitle}</p>
          </div>
        </div>
        <span className="self-start sm:self-center shrink-0 rounded-full border border-[#002F56]/15 bg-white px-3 py-1 text-xs font-semibold text-[#002F56]">
          {copy.linesCount(entries.length)}
        </span>
      </div>

      <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {entries.map((entry) => (
          <article
            key={entry.id}
            onClick={() => onSelectBranch?.(entry.id)}
            className={`group rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
              entry.isHeadquarters
                ? 'border-[#002F56]/35 bg-[#f4faf6]'
                : 'border-slate-200 bg-[#f8fafc] hover:border-[#002F56]/35 hover:bg-white'
            } ${onSelectBranch ? 'cursor-pointer' : ''}`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#002F56] min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#a16207] shrink-0" />
                  <span className="truncate">{entry.label}</span>
                </span>
                {entry.isHeadquarters && (
                  <span className="shrink-0 rounded-full bg-[#002F56] px-2 py-0.5 text-[10px] font-semibold text-[#fcd34d]">
                    {copy.hqBadge}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748b] truncate">
                {localizeProvince(entry.province, language)}
              </p>
              <a
                href={entry.telHref}
                onClick={(e) => e.stopPropagation()}
                className="block pt-1 font-mono-num text-base sm:text-[17px] font-bold tracking-tight text-[#002F56] hover:text-[#a16207] transition-colors whitespace-nowrap"
              >
                {entry.phone}
              </a>
            </div>

            <div className="flex items-center gap-1.5 pt-2.5 border-t border-slate-200/80">
              <a
                href={entry.telHref}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#002F56] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#00447B] transition-colors whitespace-nowrap"
              >
                <Phone className="w-3 h-3" />
                <span>{copy.call}</span>
              </a>
              <a
                href={entry.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white transition-colors"
                title="WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{copy.whatsapp}</span>
              </a>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopy(entry.id, entry.phone);
                }}
                aria-label={`${copy.copy} ${entry.phone}`}
                title={copiedId === entry.id ? copy.copied : copy.copy}
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-[#475569] hover:border-[#002F56] hover:text-[#002F56] transition-colors cursor-pointer"
              >
                {copiedId === entry.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

interface PhoneDirectoryModalProps {
  open: boolean;
  onClose: () => void;
  branches: Branch[];
  siteContent: SiteContent;
  language: Language;
  onSelectBranch?: (branchId: string) => void;
}

export function PhoneDirectoryModal({
  open,
  onClose,
  branches,
  siteContent,
  language,
  onSelectBranch,
}: PhoneDirectoryModalProps) {
  const copy = COPY[language];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
    >
      <div
        className="w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 bg-[#002F56] px-5 py-4 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eda100] text-[#001631]">
              <Phone className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-semibold leading-tight truncate">
                {copy.modalTitle}
              </h2>
              <p className="text-xs text-slate-200 truncate">{copy.modalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-white/25 text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 bg-[#f8fafc] max-h-[75vh] overflow-y-auto">
          <PhoneDirectorySection
            branches={branches}
            siteContent={siteContent}
            language={language}
            onSelectBranch={(id) => {
              onSelectBranch?.(id);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
