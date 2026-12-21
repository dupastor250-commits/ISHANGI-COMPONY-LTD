import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, Phone, X } from 'lucide-react';
import type { Branch, Language, SiteContent } from '../types.ts';
import { buildWhatsAppUrl, TRANSLATIONS } from '../i18n.ts';

interface PhoneEntry {
  id: string;
  label: string;
  phone: string;
  telHref: string;
  whatsappHref: string;
  isHeadquarters: boolean;
}

interface PhoneDirectorySectionProps {
  branches: Branch[];
  siteContent: SiteContent;
  language: Language;
  variant?: 'grid' | 'footer';
  titleOverride?: string;
  hideHeader?: boolean;
  className?: string;
  onSelectBranch?: (branchId: string) => void;
}

const COPY: Record<
  Language,
  {
    title: string;
    footerTitle: string;
    call: string;
    whatsapp: string;
    copy: string;
    copied: string;
    linesCount: (count: number) => string;
    modalTitle: string;
    close: string;
  }
> = {
  rw: {
    title: 'Nimero Zose',
    footerTitle: 'Nimero z’amashami',
    call: 'Hamagara',
    whatsapp: 'WhatsApp',
    copy: 'Kopa',
    copied: 'Yakopowe',
    linesCount: (n) => `${n}`,
    modalTitle: 'Nimero Zose za ISHANGI',
    close: 'Funga',
  },
  en: {
    title: 'All Numbers',
    footerTitle: 'Branch Numbers',
    call: 'Call',
    whatsapp: 'WhatsApp',
    copy: 'Copy',
    copied: 'Copied',
    linesCount: (n) => `${n}`,
    modalTitle: 'All ISHANGI Numbers',
    close: 'Close',
  },
  fr: {
    title: 'Tous les Numéros',
    footerTitle: 'Numéros des Antennes',
    call: 'Appeler',
    whatsapp: 'WhatsApp',
    copy: 'Copier',
    copied: 'Copié',
    linesCount: (n) => `${n}`,
    modalTitle: 'Tous les Numéros ISHANGI',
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
      phone,
      telHref: normalizeTelHref(phone),
      whatsappHref: buildWhatsAppUrl(phone, greeting),
      isHeadquarters: Boolean(branch.isHeadquarters),
    };
  });

  if (entries.length === 0 && siteContent.phone?.trim()) {
    const phone = siteContent.phone.trim();
    entries.push({
      id: 'main-hq',
      label: 'Ruhango',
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
  hideHeader = false,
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
      }, 1500);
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
        }, 1500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  if (entries.length === 0) return null;

  if (variant === 'footer') {
    return (
      <div className={`space-y-2 ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#fcd34d]">
            <Phone className="w-3.5 h-3.5" />
            <span>{titleOverride || copy.footerTitle}</span>
          </div>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
            {entries.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-2 hover:border-[#fcd34d]/50 hover:bg-white/[0.07] transition-colors min-w-0"
            >
              <a href={entry.telHref} className="min-w-0 leading-tight group">
                <span className="flex items-center gap-1 text-[10.5px] font-medium text-slate-200 truncate">
                  <span className="truncate">{entry.label}</span>
                  {entry.isHeadquarters && (
                    <span className="shrink-0 rounded-sm bg-[#eda100] px-1 text-[8px] font-bold text-[#001631] leading-3">
                      HQ
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block font-mono-num text-[12px] font-semibold text-white group-hover:text-[#fcd34d] transition-colors whitespace-nowrap">
                  {entry.phone}
                </span>
              </a>
              <div className="flex items-center gap-0.5 shrink-0">
                <a
                  href={entry.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${entry.label} WhatsApp`}
                  title="WhatsApp"
                  className="grid size-6 place-items-center rounded text-[#86efac] hover:bg-[#16a34a] hover:text-white transition-colors"
                >
                  <MessageCircle className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(entry.id, entry.phone)}
                  aria-label={`${copy.copy} ${entry.phone}`}
                  title={copiedId === entry.id ? copy.copied : copy.copy}
                  className="grid size-6 place-items-center rounded text-slate-300 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedId === entry.id ? (
                    <Check className="w-3 h-3 text-[#86efac]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden ${className}`}
    >
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2 bg-[#002F56] px-3.5 py-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Phone className="w-3.5 h-3.5 text-[#eda100] shrink-0" />
            <h2 className="text-xs sm:text-sm font-semibold tracking-wide truncate">
              {titleOverride || copy.title}
            </h2>
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#fcd34d]">
              {copy.linesCount(entries.length)}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px sm:bg-slate-200/80">
        {entries.map((entry) => (
          <div
            key={entry.id}
            onClick={() => onSelectBranch?.(entry.id)}
            className={`flex items-center justify-between gap-2 px-3 py-2 bg-white transition-colors hover:bg-[#e1f3e6]/45 ${
              entry.isHeadquarters ? 'bg-[#f4faf6]' : ''
            } ${onSelectBranch ? 'cursor-pointer' : ''}`}
          >
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-[11px] font-semibold text-[#475569] truncate">
                  {entry.label}
                </span>
                {entry.isHeadquarters && (
                  <span className="shrink-0 rounded bg-[#002F56] px-1 py-0.5 text-[8.5px] font-bold uppercase leading-none text-[#fcd34d]">
                    HQ
                  </span>
                )}
              </div>
              <a
                href={entry.telHref}
                onClick={(e) => e.stopPropagation()}
                className="font-mono-num text-[13px] font-bold text-[#002F56] hover:text-[#a16207] transition-colors whitespace-nowrap"
              >
                {entry.phone}
              </a>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <a
                href={entry.telHref}
                onClick={(e) => e.stopPropagation()}
                aria-label={`${copy.call} ${entry.label}`}
                title={copy.call}
                className="grid size-6.5 place-items-center rounded-md bg-[#002F56] text-white hover:bg-[#00447B] transition-colors"
              >
                <Phone className="w-3 h-3" />
              </a>
              <a
                href={entry.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                aria-label={`${entry.label} WhatsApp`}
                title={copy.whatsapp}
                className="grid size-6.5 place-items-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white transition-colors"
              >
                <MessageCircle className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopy(entry.id, entry.phone);
                }}
                aria-label={`${copy.copy} ${entry.phone}`}
                title={copiedId === entry.id ? copy.copied : copy.copy}
                className="grid size-6.5 place-items-center rounded-md border border-slate-200 bg-white text-[#475569] hover:border-[#002F56] hover:text-[#002F56] transition-colors cursor-pointer"
              >
                {copiedId === entry.id ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
    >
      <div
        className="w-full max-w-4xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 bg-[#002F56] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Phone className="w-4 h-4 text-[#eda100] shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold truncate">{copy.modalTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="grid size-7 shrink-0 place-items-center rounded-full border border-white/25 text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-2.5 sm:p-3 bg-[#f8fafc]">
          <PhoneDirectorySection
            branches={branches}
            siteContent={siteContent}
            language={language}
            hideHeader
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
