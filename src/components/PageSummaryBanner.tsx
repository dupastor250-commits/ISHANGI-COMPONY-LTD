import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface PageSummaryBannerProps {
  eyebrow: string;
  title: string;
  summary: string;
  bullets?: string[];
  actions?: ReactNode;
  dark?: boolean;
  headingAs?: 'h1' | 'h2';
}

export function PageSummaryBanner({
  eyebrow,
  title,
  summary,
  bullets,
  actions,
  dark = false,
  headingAs = 'h1',
}: PageSummaryBannerProps) {
  const HeadingTag = headingAs;

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
        dark
          ? 'bg-[#002F56] border-[#002244] text-white shadow-sm'
          : 'bg-white border-slate-200 text-[#002F56] shadow-xs'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1.5">
          <div
            className={`eyebrow inline-flex items-center gap-2.5 ${
              dark ? 'text-[#fcd34d]' : 'text-[#a16207]'
            }`}
          >
            <span aria-hidden="true" className="h-px w-7 bg-[#eda100]" />
            <span>{eyebrow}</span>
          </div>
          <HeadingTag
            className={`text-2xl sm:text-3xl font-semibold leading-tight ${
              dark ? 'text-white' : 'text-[#002F56]'
            }`}
            style={{ textWrap: 'balance' }}
          >
            {title}
          </HeadingTag>
          <p
            className={`text-sm sm:text-base leading-relaxed max-w-2xl ${
              dark ? 'text-slate-200' : 'text-[#475569]'
            }`}
          >
            {summary}
          </p>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
        )}
      </div>

      {bullets && bullets.length > 0 && (
        <ul
          className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t text-xs sm:text-sm ${
            dark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-[#334155]'
          }`}
        >
          {bullets.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  dark ? 'text-[#fcd34d]' : 'text-[#a16207]'
                }`}
              />
              <span className="leading-snug">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
