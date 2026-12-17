import { AlertCircle, RefreshCw } from 'lucide-react';
import type { Language } from '../types.ts';

interface ServerUnavailableNoticeProps {
  language: Language;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
  dark?: boolean;
}

const COPY: Record<Language, { title: string; subtitle: string; retry: string; loading: string }> = {
  rw: {
    title: 'Unable to connect to server · Ntibishobotse guhuza na seriveri',
    subtitle: 'Amakuru y’iki gice ntiyashobotse kuboneka ubu. Ongera ugerageze nyuma y’akanya.',
    retry: 'Ongera ugerageze',
    loading: 'Gushaka amakuru...',
  },
  en: {
    title: 'Unable to connect to server',
    subtitle: 'Live data for this section could not be loaded right now. Please try again.',
    retry: 'Retry',
    loading: 'Connecting...',
  },
  fr: {
    title: 'Unable to connect to server · Connexion au serveur impossible',
    subtitle: 'Les données en direct de cette section sont temporairement indisponibles. Veuillez réessayer.',
    retry: 'Réessayer',
    loading: 'Connexion...',
  },
};

export function ServerUnavailableNotice({
  language,
  onRetry,
  retrying = false,
  compact = false,
  dark = false,
}: ServerUnavailableNoticeProps) {
  const copy = COPY[language];

  if (compact) {
    return (
      <div
        role="alert"
        className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          dark
            ? 'border-amber-400/35 bg-[#001631]/70 text-white'
            : 'border-amber-200 bg-amber-50/90 text-[#0f172a]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertCircle className={`w-4 h-4 shrink-0 ${dark ? 'text-[#fcd34d]' : 'text-[#b45309]'}`} />
          <span className={`text-xs font-semibold ${dark ? 'text-white' : 'text-[#002F56]'}`}>
            {copy.title}
          </span>
        </div>
        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
              dark
                ? 'bg-[#eda100] text-[#001631] hover:bg-[#fcd34d]'
                : 'bg-[#002F56] text-white hover:bg-[#00447B]'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            <span>{retrying ? copy.loading : copy.retry}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`rounded-2xl border p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-3 ${
        dark
          ? 'border-white/20 bg-[#001631]/65 text-white'
          : 'border-slate-200 bg-white text-[#0f172a] shadow-xs'
      }`}
    >
      <div
        className={`w-11 h-11 rounded-full flex items-center justify-center ${
          dark ? 'bg-amber-400/15 text-[#fcd34d]' : 'bg-amber-50 border border-amber-200 text-[#b45309]'
        }`}
      >
        <AlertCircle className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className={`text-base font-semibold ${dark ? 'text-white' : 'text-[#002F56]'}`}>
          {copy.title}
        </h3>
        <p className={`text-sm leading-relaxed ${dark ? 'text-slate-300' : 'text-[#475569]'}`}>
          {copy.subtitle}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          disabled={retrying}
          onClick={onRetry}
          className={`mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
            dark
              ? 'bg-[#eda100] text-[#001631] hover:bg-[#fcd34d]'
              : 'bg-[#002F56] text-white hover:bg-[#00447B]'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
          <span>{retrying ? copy.loading : copy.retry}</span>
        </button>
      )}
    </div>
  );
}
