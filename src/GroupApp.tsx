import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Play,
  Radio,
  Send,
  Tv,
  X,
} from 'lucide-react';
import type {
  GalleryItem,
  GroupActivityItem,
  Language,
  NewsPost,
} from './types.ts';
import { api, type BootstrapPayload } from './lib/api.ts';
import { DEFAULT_BOOTSTRAP_PAYLOAD } from './lib/defaultBootstrap.ts';
import { getCompanyAdminHref, getCompanyWebsiteHref } from './lib/siteUrls.ts';
import {
  buildWhatsAppUrl,
  getStrictText,
  localizeError,
  localizeGalleryCategory,
  localizeGroupSection,
  TRANSLATIONS,
} from './i18n.ts';
import { BrandMark } from './components/BrandMark.tsx';
import { ServerUnavailableNotice } from './components/ServerUnavailableNotice.tsx';
import { PageSummaryBanner } from './components/PageSummaryBanner.tsx';
import { PAGE_SUMMARIES } from './lib/pageSummaries.ts';

export type GroupSectionKey =
  | 'home'
  | 'about'
  | 'radio'
  | 'entertainment'
  | 'sports'
  | 'football'
  | 'talent'
  | 'films'
  | 'outreach'
  | 'gallery'
  | 'news'
  | 'contact';

export const GROUP_SECTION_PATHS: Record<GroupSectionKey, string> = {
  home: '/group',
  about: '/group/about',
  radio: '/group/radio-tv',
  entertainment: '/group/entertainment',
  sports: '/group/sports',
  football: '/group/football',
  talent: '/group/talent-shows',
  films: '/group/films',
  outreach: '/group/outreach',
  gallery: '/group/gallery',
  news: '/group/news',
  contact: '/group/contact',
};

export function parseGroupSectionFromLocation(pathname: string, hash = ''): GroupSectionKey {
  const normalizedPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (normalizedPath === '/group' || normalizedPath === '') {
    const cleanHash = hash.replace(/^#/, '').toLowerCase();
    if (cleanHash === 'radio' || cleanHash === 'radio_tv' || cleanHash === 'radio-tv') return 'radio';
    if (cleanHash === 'talent' || cleanHash === 'talent_show' || cleanHash === 'talent-shows') return 'talent';
    if (cleanHash === 'film' || cleanHash === 'films') return 'films';
    if (cleanHash && cleanHash in GROUP_SECTION_PATHS) return cleanHash as GroupSectionKey;
    return 'home';
  }
  const sub = normalizedPath.replace(/^\/group\/?/, '');
  if (sub === 'about') return 'about';
  if (sub === 'radio-tv' || sub === 'radio' || sub === 'radio_tv') return 'radio';
  if (sub === 'entertainment') return 'entertainment';
  if (sub === 'sports') return 'sports';
  if (sub === 'football') return 'football';
  if (sub === 'talent-shows' || sub === 'talent' || sub === 'talent_show') return 'talent';
  if (sub === 'films' || sub === 'film') return 'films';
  if (sub === 'outreach') return 'outreach';
  if (sub === 'gallery') return 'gallery';
  if (sub === 'news') return 'news';
  if (sub === 'contact') return 'contact';
  return 'home';
}

function toEmbedUrl(url: string): string | null {
  if (!url) return null;
  if (url.includes('youtube.com/embed/') || url.includes('player.vimeo.com/')) return url;
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return null;
}

function isAudioStream(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.endsWith('.mp3') ||
    lower.endsWith('.aac') ||
    lower.endsWith('.ogg') ||
    lower.includes('icecast') ||
    lower.includes('shoutcast') ||
    lower.includes('/stream')
  );
}

interface GroupAppProps {
  activeSection?: GroupSectionKey;
  onNavigateSection?: (section: GroupSectionKey) => void;
  onNavigateCompany?: (path?: string) => void;
  language?: Language;
  onLanguageChange?: (lang: Language) => void;
}

export default function GroupApp({
  activeSection,
  onNavigateSection,
  onNavigateCompany,
  language: controlledLanguage,
  onLanguageChange,
}: GroupAppProps = {}) {
  const [data, setData] = useState<BootstrapPayload>(DEFAULT_BOOTSTRAP_PAYLOAD);
  const [hasLiveData, setHasLiveData] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [internalLanguage, setInternalLanguage] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ishangi_lang') : null;
    return saved === 'rw' || saved === 'fr' || saved === 'en' ? saved : 'rw';
  });
  const language = controlledLanguage ?? internalLanguage;
  const setLanguage = (lang: Language) => {
    setInternalLanguage(lang);
    onLanguageChange?.(lang);
  };

  const [internalSection, setInternalSection] = useState<GroupSectionKey>(() =>
    typeof window !== 'undefined'
      ? parseGroupSectionFromLocation(window.location.pathname, window.location.hash)
      : 'home'
  );
  const section = activeSection ?? internalSection;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [galleryCategory, setGalleryCategory] = useState<GalleryItem['category'] | 'all'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [activeNews, setActiveNews] = useState<NewsPost | null>(null);
  const [activeVideoEmbed, setActiveVideoEmbed] = useState<{ title: string; url: string } | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [contactError, setContactError] = useState('');

  const t = TRANSLATIONS[language];

  const loadGroupData = async () => {
    setLoading(true);
    try {
      const payload = await api.getBootstrap('group');
      setData(payload);
      setHasLiveData(true);
      setLoadError('');
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to connect to server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroupData();
  }, []);

  useEffect(() => {
    window.localStorage.setItem('ishangi_lang', language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (activeSection) {
      setInternalSection(activeSection);
    }
  }, [activeSection]);

  const navigateTo = (target: GroupSectionKey) => {
    setInternalSection(target);
    setMobileNavOpen(false);
    if (onNavigateSection) {
      onNavigateSection(target);
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', GROUP_SECTION_PATHS[target]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCompanyNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path = '/') => {
    if (onNavigateCompany && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      setMobileNavOpen(false);
      onNavigateCompany(path);
    }
  };

  const navLabels: Record<GroupSectionKey, string> = {
    home: language === 'rw' ? 'Ahabanza' : language === 'fr' ? 'Accueil' : 'Home',
    about: language === 'rw' ? 'Abo Turi Bo' : language === 'fr' ? 'À Propos' : 'About Us',
    radio:
      language === 'rw'
        ? 'Radio & TV Online'
        : language === 'fr'
          ? 'Radio & TV en Ligne'
          : 'Radio & TV Online',
    entertainment: localizeGroupSection('entertainment', language),
    sports: localizeGroupSection('sports', language),
    football: language === 'rw' ? 'Umupira w’Amaguru' : language === 'fr' ? 'Football' : 'Football',
    talent: localizeGroupSection('talent_show', language),
    films: localizeGroupSection('film', language),
    outreach: localizeGroupSection('outreach', language),
    gallery: language === 'rw' ? 'Amafoto (Gallery)' : language === 'fr' ? 'Galerie' : 'Gallery',
    news: language === 'rw' ? 'Amakuru Mashya' : language === 'fr' ? 'Actualités' : 'News & Updates',
    contact: language === 'rw' ? 'Twandikire' : language === 'fr' ? 'Contact' : 'Contact Us',
  };

  useEffect(() => {
    document.title =
      section === 'home' ? 'ISHANGI GROUP — ISHANGI COMPANY LTD' : `${navLabels[section]} | ISHANGI GROUP`;
  }, [section, language]);

  const publishedMedia = useMemo(
    () => (data?.groupMediaPrograms || []).filter((m) => m.status === 'published'),
    [data]
  );
  const publishedActivities = useMemo(
    () => (data?.groupActivities || []).filter((a) => a.publishedStatus === 'published'),
    [data]
  );
  const publishedGallery = useMemo(
    () => (data?.galleryItems || []).filter((g) => g.status === 'published'),
    [data]
  );
  const filteredGallery = useMemo(() => {
    if (galleryCategory === 'all') return publishedGallery;
    return publishedGallery.filter((item) => item.category === galleryCategory);
  }, [publishedGallery, galleryCategory]);

  const homeRealPhotos = useMemo(() => {
    const items: Array<{ id: string; src: string; title: string; subtitle: string; sectionTarget: GroupSectionKey }> = [];
    for (const g of publishedGallery) {
      if (g.mediaType === 'photo' && g.mediaUrl) {
        items.push({
          id: `gal-${g.id}`,
          src: g.mediaUrl,
          title: getStrictText(g.title, language, true),
          subtitle: localizeGalleryCategory(g.category, language),
          sectionTarget: 'gallery',
        });
      }
    }
    for (const a of publishedActivities) {
      if (a.imageUrl) {
        const target: GroupSectionKey =
          a.section === 'talent_show'
            ? 'talent'
            : a.section === 'film'
              ? 'films'
              : a.section === 'sports'
                ? 'football'
                : a.section;
        items.push({
          id: `act-${a.id}`,
          src: a.imageUrl,
          title: getStrictText(a.title, language, true),
          subtitle: localizeGroupSection(a.section, language),
          sectionTarget: target,
        });
      }
    }
    return items.slice(0, 5);
  }, [publishedGallery, publishedActivities, language]);

  const footballActivities = useMemo(
    () =>
      publishedActivities.filter((a) => {
        if (a.section !== 'sports') return false;
        const text = `${a.title.en} ${a.title.rw} ${a.matchTeams || ''}`.toLowerCase();
        return text.includes('foot') || text.includes('amaguru') || text.includes('match') || Boolean(a.matchTeams);
      }),
    [publishedActivities]
  );

  const footballDisplayItems = useMemo(
    () => (footballActivities.length > 0 ? footballActivities : publishedActivities.filter((a) => a.section === 'sports')),
    [footballActivities, publishedActivities]
  );

  const footballPhotos = useMemo(
    () => publishedGallery.filter((g) => g.category === 'football' || g.category === 'events'),
    [publishedGallery]
  );

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    setSubmitting(true);
    try {
      await api.submitInquiry({
        fullName,
        phone,
        email,
        subject: subject || 'ISHANGI GROUP Website Inquiry',
        category: 'ishangi_group',
        preferredResponse: 'whatsapp',
        message,
      });
      setSentSuccess(true);
      setFullName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setContactError(localizeError(err?.message, language));
    } finally {
      setSubmitting(false);
    }
  };

  const serverUnavailable = Boolean(loadError) && !hasLiveData;
  const { siteContent, news, videos } = data;
  const companyWebsiteHref = getCompanyWebsiteHref(siteContent);
  const companyAdminHref = getCompanyAdminHref(siteContent);
  const tvEmbed = toEmbedUrl(siteContent.tvStreamUrl || '');
  const radioEmbed = toEmbedUrl(siteContent.radioStreamUrl || '');
  const hasTvStream = Boolean((siteContent.tvStreamUrl || '').trim());
  const hasRadioStream = Boolean((siteContent.radioStreamUrl || '').trim());

  const navOrder: GroupSectionKey[] = [
    'home',
    'about',
    'radio',
    'entertainment',
    'sports',
    'football',
    'talent',
    'films',
    'outreach',
    'gallery',
    'news',
    'contact',
  ];

  const renderMediaEmbed = (url: string, title: string) => {
    const clean = (url || '').trim();
    if (!clean) return null;
    const embed = toEmbedUrl(clean);
    if (embed) {
      return (
        <div className="aspect-video w-full rounded-xl overflow-hidden border border-white/15 bg-[#001631]">
          <iframe
            src={embed}
            title={title}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
    if (isAudioStream(clean)) {
      return (
        <audio controls className="w-full" src={clean}>
          {title}
        </audio>
      );
    }
    return (
      <video controls className="w-full rounded-xl border border-white/15 bg-[#001631] max-h-80" src={clean}>
        {title}
      </video>
    );
  };

  const renderActivitiesGrid = (sectionFilter: GroupActivityItem['section'], emptyCopy: string) => {
    const items = publishedActivities.filter((a) => a.section === sectionFilter);
    if (items.length === 0) {
      if (serverUnavailable) {
        return <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />;
      }
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2 shadow-xs">
          <h3 className="text-lg font-semibold text-[#002F56]">
            {language === 'rw'
              ? 'Nta bikorwa birashyirwaho ubu'
              : language === 'fr'
                ? 'Aucune publication pour le moment'
                : 'Nothing published yet'}
          </h3>
          <p className="text-sm text-[#475569] max-w-2xl">{emptyCopy}</p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between shadow-xs transition-all hover:border-[#002F56]/40 hover:shadow-md"
          >
            {item.imageUrl && (
              <div className="h-48 w-full bg-[#f1f5f9] border-b border-slate-200 overflow-hidden">
                <img
                  src={item.imageUrl}
                  alt={getStrictText(item.title, language, true)}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
            <div className="p-5 space-y-2.5 flex-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-[#a16207]">
                  {item.statusLabel}
                </span>
                {item.eventDate && (
                  <span className="font-mono-num text-[#64748b] inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#002F56]" />
                    {item.eventDate}
                  </span>
                )}
              </div>

              <h3 className="text-lg font-semibold text-[#002F56] leading-snug">
                {getStrictText(item.title, language, true)}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">
                {getStrictText(item.description, language)}
              </p>

              {item.location && (
                <div className="text-xs text-[#475569] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#a16207]" />
                  <span>{item.location}</span>
                </div>
              )}

              {item.matchTeams && (
                <div className="p-3 rounded-xl bg-[#f1f5f9] border border-slate-200 text-xs font-semibold text-[#002F56]">
                  {item.matchTeams}
                  {item.matchScore && (
                    <span className="ml-2 font-mono-num text-[#a16207]">{item.matchScore}</span>
                  )}
                </div>
              )}
              {item.participantsInfo && (
                <div className="text-xs text-[#475569]">{item.participantsInfo}</div>
              )}
              {item.winnerInfo && (
                <div className="text-xs font-semibold text-[#a16207]">{item.winnerInfo}</div>
              )}
              {item.castInfo && <div className="text-xs text-[#475569]">{item.castInfo}</div>}
              {item.beneficiariesInfo && (
                <div className="text-xs font-medium text-[#00447B]">{item.beneficiariesInfo}</div>
              )}
              {item.impactSummary && getStrictText(item.impactSummary, language) && (
                <div className="text-xs text-[#475569]">{getStrictText(item.impactSummary, language)}</div>
              )}
              {item.videoUrl && (
                <div className="pt-2">{renderMediaEmbed(item.videoUrl, getStrictText(item.title, language, true))}</div>
              )}
            </div>
          </article>
        ))}
      </div>
    );
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-sm text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]';

  return (
    <div className="ishangi-group-root min-h-screen flex flex-col bg-[#f8fafc] text-[#0f172a]">
      {/* TIER 1: TOP INSTITUTIONAL UTILITY BAR */}
      <div className="bg-[#001631] text-slate-300 border-b border-white/10 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 truncate">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 font-mono-num text-white hover:text-[#fcd34d] transition-colors shrink-0"
            >
              <Phone className="w-3 h-3 text-[#eda100]" />
              <span>{siteContent.phone}</span>
            </a>
            <span className="hidden md:inline text-white/20">|</span>
            <span className="hidden md:inline truncate text-slate-300">{t.locationLabelShort}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={companyWebsiteHref}
              onClick={(e) => handleCompanyNavClick(e, '/')}
              className="hidden sm:inline-flex items-center gap-1 font-semibold text-[#fcd34d] hover:text-[#eda100] hover:underline whitespace-nowrap"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>ISHANGI COMPANY LTD</span>
            </a>

            <div className="inline-flex items-center rounded-md bg-[#002244] border border-white/15 p-0.5 text-[11px] font-semibold">
              {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-0.5 rounded uppercase transition-colors ${
                    language === lang ? 'bg-[#eda100] text-[#001631]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* TIER 2: STICKY FLOATING FROSTED GLASS NAVIGATION BAR */}
      <header className="sticky top-0 z-30 bg-[#f8fafc]/85 backdrop-blur-md pt-3 pb-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_8px_32px_-16px_rgba(0,47,86,0.18)] border border-slate-200 px-4 sm:px-5 h-16 flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="flex items-center gap-2.5 shrink-0 text-left"
            >
              <BrandMark size={36} />
              <div className="leading-tight">
                <div className="font-group-display font-bold text-base tracking-tight whitespace-nowrap text-[#002F56]">
                  ISHANGI <span className="text-[#a16207]">GROUP</span>
                </div>
                <div className="hidden xl:block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748b]">
                  ISHANGI COMPANY LTD
                </div>
              </div>
            </button>

            <nav className="hidden lg:flex items-center gap-1 overflow-x-auto group-nav-scroll flex-1">
              {navOrder.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className={`px-3 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    section === id
                      ? 'bg-[#002F56] text-white font-semibold shadow-xs'
                      : 'text-[#002F56]/80 hover:bg-[#f1f5f9] hover:text-[#002F56]'
                  }`}
                >
                  {navLabels[id]}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2 ml-auto shrink-0">
              <a
                href={companyWebsiteHref}
                onClick={(e) => handleCompanyNavClick(e, '/')}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#eda100] text-[#001631] text-xs font-semibold hover:bg-[#fcd34d] whitespace-nowrap transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>ISHANGI COMPANY LTD</span>
              </a>

              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label={t.menuToggleAria}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#002F56] hover:bg-[#f1f5f9]"
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileNavOpen && (
            <div className="lg:hidden mt-2 rounded-2xl border border-slate-200 bg-white shadow-xl p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {navOrder.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold text-left truncate ${
                      section === id
                        ? 'bg-[#002F56] text-white'
                        : 'bg-[#f8fafc] text-[#002F56] border border-slate-200 hover:border-[#002F56]'
                    }`}
                  >
                    {navLabels[id]}
                  </button>
                ))}
              </div>
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <a
                  href={companyWebsiteHref}
                  onClick={(e) => handleCompanyNavClick(e, '/')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00447B]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>ISHANGI COMPANY LTD</span>
                </a>
                <div className="flex gap-1.5">
                  {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguage(lang)}
                      className={`px-2.5 py-1 rounded-lg text-xs uppercase font-semibold ${
                        language === lang
                          ? 'bg-[#002F56] text-white'
                          : 'bg-[#f1f5f9] text-[#475569]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        {section === 'home' && (
          <>
            {/* HERO SECTION (#002F56 AUCA Institutional Navy) */}
            <section className="relative overflow-hidden bg-gradient-to-br from-[#001631] via-[#002F56] to-[#002244] text-white py-12 lg:py-16 border-b border-white/15">
              <svg
                aria-hidden="true"
                viewBox="0 0 1440 540"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
              >
                <path d="M0 420 Q 360 320 720 400 T 1440 340" stroke="#60a5fa" strokeWidth="1.2" />
                <path d="M0 470 Q 420 370 860 440 T 1440 390" stroke="#fcd34d" strokeWidth="1.0" />
                <path d="M0 160 Q 480 260 960 150 T 1440 210" stroke="#eda100" strokeWidth="0.9" />
              </svg>

              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-7 space-y-5">
                    <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#fcd34d]">
                      <span className="w-8 h-[2px] bg-[#eda100] inline-block" />
                      <span>{t.groupSubtitleTag}</span>
                    </div>

                    <h1
                      className="font-group-display font-semibold text-white leading-[1.08] tracking-tight"
                      style={{ fontSize: 'clamp(2.15rem, 4.4vw, 3.35rem)', textWrap: 'balance' }}
                    >
                      {language === 'rw' ? (
                        <>
                          Inkuru, Siporo{' '}
                          <em className="text-[#fcd34d] font-medium italic">n’Iterambere ry’Abaturage.</em>
                        </>
                      ) : language === 'fr' ? (
                        <>
                          Récits, Sport, Talents{' '}
                          <em className="text-[#fcd34d] font-medium italic">&amp; Communauté.</em>
                        </>
                      ) : (
                        <>
                          ISHANGI GROUP{' '}
                          <em className="text-[#fcd34d] font-medium italic">Media &amp; Community</em>
                        </>
                      )}
                    </h1>

                    <p className="text-base text-slate-200 max-w-2xl leading-relaxed line-clamp-2">
                      {getStrictText(siteContent.groupIntro, language)}
                    </p>

                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs sm:text-sm text-slate-100">
                      {PAGE_SUMMARIES[language].groupHome.bullets.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#fcd34d] shrink-0 mt-0.5" />
                          <span className="leading-snug">{item}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateTo('radio')}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#eda100] text-[#001631] text-sm font-semibold hover:bg-[#fcd34d] transition-colors cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>
                          {language === 'rw'
                            ? 'Umva & Reba Radio/TV'
                            : language === 'fr'
                              ? 'Écouter & Regarder'
                              : 'Listen and watch'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('outreach')}
                        className="px-6 py-3 rounded-full border border-white/35 bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                      >
                        {navLabels.outreach}
                      </button>
                    </div>
                  </div>

                  {/* Broadcast Desk Status Panel */}
                  <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-white/20 bg-white text-[#0f172a] overflow-hidden shadow-2xl">
                      <div className="px-5 py-3 border-b border-slate-200 bg-[#f1f5f9] flex items-center justify-between">
                        <span className="text-[11px] font-mono-num font-semibold uppercase tracking-[0.12em] text-[#002F56] inline-flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-[#a16207]" />
                          <span>
                            {hasTvStream || hasRadioStream
                              ? language === 'rw'
                                ? 'LIVE · RADIO & TV'
                                : language === 'fr'
                                  ? 'EN DIRECT · RADIO & TV'
                                  : 'ON AIR · RADIO & TV'
                              : language === 'rw'
                                ? 'STUDIO · RADIO & TV'
                                : language === 'fr'
                                  ? 'STUDIO · RADIO & TV'
                                  : 'BROADCAST DESK'}
                          </span>
                        </span>
                        <span className="text-xs font-mono-num text-[#64748b]">
                          {publishedMedia.length}{' '}
                          {language === 'rw' ? 'Ibiganiro' : language === 'fr' ? 'Émissions' : 'Programs'}
                        </span>
                      </div>

                      <div className="p-5 space-y-3">
                        {serverUnavailable ? (
                          <ServerUnavailableNotice compact language={language} onRetry={loadGroupData} retrying={loading} />
                        ) : hasTvStream || hasRadioStream ? (
                          <div className="space-y-3">
                            <h2 className="text-lg font-semibold text-[#002F56]">Ishangi Radio &amp; TV Online</h2>
                            {hasRadioStream && !radioEmbed && (
                              <audio controls className="w-full" src={siteContent.radioStreamUrl} />
                            )}
                            {hasTvStream && tvEmbed && (
                              <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-[#001631]">
                                <iframe
                                  src={tvEmbed}
                                  title="Ishangi TV Live"
                                  className="w-full h-full"
                                  allowFullScreen
                                />
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => navigateTo('radio')}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00447B] hover:text-[#002F56] hover:underline"
                            >
                              <span>{navLabels.radio}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <h3 className="text-lg font-semibold text-[#002F56]">
                              {language === 'rw'
                                ? 'Umuyoboro wa Radio & TV urategurwa'
                                : language === 'fr'
                                  ? 'Flux en direct en préparation'
                                  : 'Live broadcast desk ready'}
                            </h3>
                            <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">
                              {language === 'rw'
                                ? 'Iyo aderesi ya Radio cyangwa TV ishyizweho, umukiriya ayirebera hano ako kanya.'
                                : language === 'fr'
                                  ? 'Le lecteur audio et vidéo en direct s’affiche dès que le flux est publié.'
                                  : 'Live TV and Radio streams play here once configured in the Admin Media Desk.'}
                            </p>
                            <button
                              type="button"
                              onClick={() => navigateTo('radio')}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00447B] hover:text-[#002F56] hover:underline pt-1"
                            >
                              <span>{navLabels.radio}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Real Published Photo Mosaic */}
            {homeRealPhotos.length > 0 && (
              <section className="bg-white border-b border-slate-200 py-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-semibold text-[#002F56]">{navLabels.gallery}</h2>
                    <button
                      type="button"
                      onClick={() => navigateTo('gallery')}
                      className="text-xs font-semibold text-[#00447B] hover:text-[#002F56] hover:underline"
                    >
                      {navLabels.gallery} →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {homeRealPhotos.map((photo, idx) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => navigateTo(photo.sectionTarget)}
                        className={`group relative overflow-hidden rounded-2xl border border-slate-200 text-left shadow-xs ${
                          idx === 0 ? 'col-span-2 row-span-2 min-h-[240px]' : 'min-h-[130px]'
                        }`}
                      >
                        <img
                          src={photo.src}
                          alt={photo.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#001631]/85 via-[#001631]/25 to-transparent p-3.5 flex flex-col justify-end">
                          <span className="text-[11px] font-semibold uppercase text-[#fcd34d]">
                            {photo.subtitle}
                          </span>
                          <span className="text-sm font-semibold text-white truncate">{photo.title}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Explore Divisions Hairline Index Grid */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="eyebrow text-[#a16207] mb-1">ISHANGI GROUP</div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#002F56]">
                    {language === 'rw'
                      ? 'Sura Ibikorwa bya ISHANGI GROUP'
                      : language === 'fr'
                        ? 'Explorer ISHANGI GROUP'
                        : 'Explore ISHANGI GROUP'}
                  </h2>
                  <p className="text-sm text-[#475569] mt-1 max-w-2xl line-clamp-2">
                    {language === 'rw'
                      ? 'Amashami y’itangazamakuru, imyidagaduro, siporo, filime n’ibikorwa biteza imbere abaturage.'
                      : language === 'fr'
                        ? 'Médias en ligne, divertissement, football, talents, cinéma et actions communautaires.'
                        : 'Online broadcast, entertainment, sports & football, talent competitions, films, and outreach.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
                {[
                  {
                    num: '01',
                    id: 'radio' as GroupSectionKey,
                    desc: `${publishedMedia.length} ${language === 'rw' ? 'Ibiganiro' : language === 'fr' ? 'Programmes' : 'Programs'}`,
                  },
                  {
                    num: '02',
                    id: 'entertainment' as GroupSectionKey,
                    desc: `${publishedActivities.filter((a) => a.section === 'entertainment').length} ${language === 'rw' ? 'Ibitaramo' : 'Events'}`,
                  },
                  {
                    num: '03',
                    id: 'football' as GroupSectionKey,
                    desc: `${footballDisplayItems.length} ${language === 'rw' ? 'Imikino' : 'Fixtures & Results'}`,
                  },
                  {
                    num: '04',
                    id: 'talent' as GroupSectionKey,
                    desc: `${publishedActivities.filter((a) => a.section === 'talent_show').length} ${language === 'rw' ? 'Amarushanwa' : 'Competitions'}`,
                  },
                  {
                    num: '05',
                    id: 'films' as GroupSectionKey,
                    desc: `${publishedActivities.filter((a) => a.section === 'film').length} ${language === 'rw' ? 'Filime' : 'Films'}`,
                  },
                  {
                    num: '06',
                    id: 'outreach' as GroupSectionKey,
                    desc: `${publishedActivities.filter((a) => a.section === 'outreach').length} ${language === 'rw' ? 'Ibikorwa' : 'Projects'}`,
                  },
                  {
                    num: '07',
                    id: 'gallery' as GroupSectionKey,
                    desc: `${publishedGallery.length} ${language === 'rw' ? 'Amafoto & Video' : 'Media Items'}`,
                  },
                  {
                    num: '08',
                    id: 'news' as GroupSectionKey,
                    desc: `${news.length} ${language === 'rw' ? 'Amakuru' : 'Updates'}`,
                  },
                ].map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => navigateTo(card.id)}
                    className="text-left bg-white hover:bg-[#f1f5f9] p-5 space-y-2.5 group flex flex-col justify-between cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-mono-num text-[#64748b]">
                      <span className="text-[#a16207] font-semibold">{card.num}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#002F56] opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-group-display font-semibold text-base text-[#002F56] group-hover:text-[#00447B] transition-colors">
                        {navLabels[card.id]}
                      </div>
                      <div className="text-xs text-[#64748b] font-mono-num">{card.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Latest Shared & Group News */}
            <section className="bg-[#f1f5f9] border-t border-slate-200 py-10">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#002F56]">{navLabels.news}</h2>
                  <button
                    type="button"
                    onClick={() => navigateTo('news')}
                    className="text-xs font-semibold text-[#00447B] hover:text-[#002F56] hover:underline"
                  >
                    {navLabels.news} →
                  </button>
                </div>

                {news.length === 0 ? (
                  serverUnavailable ? (
                    <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-[#475569]">
                      {language === 'rw'
                        ? 'Amatangazo n’amakuru ya ISHANGI GROUP azagaragara hano namara gushyirwaho.'
                        : 'Announcements and updates will appear here once published from the shared admin system.'}
                    </div>
                  )
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {news.slice(0, 3).map((post) => (
                      <article
                        key={post.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 flex flex-col justify-between shadow-xs hover:border-[#002F56]/40 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs text-[#64748b]">
                            <span className="font-semibold text-[#a16207]">{post.category}</span>
                            <span className="font-mono-num">{post.publishedAt}</span>
                          </div>
                          <h3 className="text-lg font-semibold text-[#002F56] leading-snug">
                            {getStrictText(post.title, language, true)}
                          </h3>
                          <p className="text-sm text-[#475569] line-clamp-2">
                            {getStrictText(post.summary, language)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveNews(post)}
                          className="text-left text-xs font-semibold text-[#00447B] hover:text-[#002F56] hover:underline pt-1"
                        >
                          {t.viewDetails} →
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* ABOUT US */}
        {section === 'about' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
            <PageSummaryBanner
              eyebrow={t.groupSubtitleTag}
              title={
                language === 'rw'
                  ? 'Abo Turi Bo — ISHANGI GROUP'
                  : language === 'fr'
                    ? 'À propos de ISHANGI GROUP'
                    : 'About ISHANGI GROUP'
              }
              summary={PAGE_SUMMARIES[language].groupAbout.summary}
              bullets={PAGE_SUMMARIES[language].groupAbout.bullets}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { label: language === 'rw' ? 'Amateka' : language === 'fr' ? 'Histoire' : 'History', body: siteContent.groupHistory },
                { label: t.missionLabel, body: siteContent.groupMission },
                { label: t.visionLabel, body: siteContent.groupVision },
                { label: language === 'rw' ? 'Intego Zihariye' : language === 'fr' ? 'Objectifs' : 'Objectives', body: siteContent.groupObjectives },
                { label: language === 'rw' ? 'Akamaro mu Muryango' : language === 'fr' ? 'Impact Communautaire' : 'Community Impact', body: siteContent.groupImpact },
              ].map((block) => (
                <div key={block.label} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2 shadow-xs">
                  <h2 className="text-lg font-semibold text-[#a16207]">{block.label}</h2>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    {getStrictText(block.body, language)}
                  </p>
                </div>
              ))}

              <div className="rounded-2xl border border-[#002F56] bg-[#002F56] text-white p-6 space-y-3 flex flex-col justify-between shadow-sm">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#fcd34d]">
                    Parent Organization
                  </div>
                  <h2 className="text-xl font-semibold text-white">ISHANGI COMPANY LTD</h2>
                  <p className="text-sm text-slate-200">
                    {siteContent.directorName} · {getStrictText(siteContent.directorRole, language, true)}
                  </p>
                </div>
                <a
                  href={companyWebsiteHref}
                  onClick={(e) => handleCompanyNavClick(e, '/')}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#fcd34d] hover:text-[#eda100] hover:underline"
                >
                  <span>ISHANGI COMPANY LTD</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </section>
        )}

        {/* RADIO & TV ONLINE */}
        {section === 'radio' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
            <PageSummaryBanner
              eyebrow="ISHANGI MEDIA"
              title={navLabels.radio}
              summary={PAGE_SUMMARIES[language].groupRadio.summary}
              bullets={PAGE_SUMMARIES[language].groupRadio.bullets}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-3">
                <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 bg-[#001631] flex items-center justify-center shadow-sm">
                  {hasTvStream ? (
                    tvEmbed ? (
                      <iframe
                        src={tvEmbed}
                        title="Ishangi TV Online"
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video controls className="w-full h-full" src={siteContent.tvStreamUrl} />
                    )
                  ) : (
                    <div className="text-center p-6 space-y-2">
                      <Tv className="w-10 h-10 text-[#fcd34d] mx-auto" />
                      <h2 className="text-xl font-semibold text-white">Ishangi TV Online</h2>
                      <p className="text-sm text-slate-300 max-w-md mx-auto">
                        {language === 'rw'
                          ? 'Umuyobozi w’itangazamakuru nashyiramo aderesi ya TV, amashusho azagaragara hano ako kanya.'
                          : 'Add a live TV stream URL in the shared Admin Media Desk to broadcast here.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <Radio className="w-5 h-5 text-[#a16207]" />
                  <h2 className="text-xl font-semibold text-[#002F56]">Ishangi Radio Online</h2>
                </div>

                {hasRadioStream ? (
                  radioEmbed ? (
                    <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-[#f1f5f9]">
                      <iframe src={radioEmbed} title="Ishangi Radio Online" className="w-full h-full" allowFullScreen />
                    </div>
                  ) : (
                    <audio controls className="w-full" src={siteContent.radioStreamUrl} />
                  )
                ) : (
                  <p className="text-sm text-[#475569]">
                    {language === 'rw'
                      ? 'Umuyoboro w’amajwi (Radio stream) nturasakazwa ubu.'
                      : 'Live audio stream URL has not been published yet.'}
                  </p>
                )}

                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-[#a16207]">
                    {language === 'rw' ? 'Gahunda y’Ibiganiro' : language === 'fr' ? 'Grille des programmes' : 'Program Schedule'}
                  </h3>
                  {publishedMedia.length === 0 ? (
                    <p className="text-xs text-[#475569]">
                      {language === 'rw' ? 'Nta gahunda iratangazwa.' : 'Schedule to be published.'}
                    </p>
                  ) : (
                    <table className="w-full text-xs">
                      <tbody>
                        {publishedMedia.map((prog) => (
                          <tr key={prog.id} className="border-b border-slate-200">
                            <td className="py-2 pr-2 font-mono-num text-[#a16207] whitespace-nowrap">
                              {prog.scheduleDayTime || prog.kind.toUpperCase()}
                            </td>
                            <td className="py-2 font-medium text-[#002F56]">{getStrictText(prog.title, language, true)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-6 pt-4 border-t border-slate-200">
              <h2 className="text-2xl font-semibold text-[#002F56]">
                {language === 'rw'
                  ? 'Ibiganiro Byafashwe & Amashusho'
                  : language === 'fr'
                    ? 'Émissions enregistrées & Vidéos'
                    : 'Recorded Shows & Video Library'}
              </h2>
              {publishedMedia.length === 0 && videos.length === 0 ? (
                serverUnavailable ? (
                  <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-[#475569]">
                    {language === 'rw'
                      ? 'Ibiganiro byafashwe, amakuru n’amashusho bizagaragara hano.'
                      : 'Recorded programs, interviews, and media broadcasts will appear here once published.'}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {publishedMedia.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="uppercase font-semibold text-[#a16207]">{item.kind}</span>
                        {item.scheduleDayTime && <span className="font-mono-num text-[#475569]">{item.scheduleDayTime}</span>}
                      </div>
                      <h3 className="text-lg font-semibold text-[#002F56]">{getStrictText(item.title, language, true)}</h3>
                      <p className="text-sm text-[#475569]">{getStrictText(item.description, language)}</p>
                      {item.hostName && (
                        <div className="text-xs text-[#a16207] font-medium">{item.hostName}</div>
                      )}
                      {item.streamOrVideoUrl && renderMediaEmbed(item.streamOrVideoUrl, getStrictText(item.title, language, true))}
                    </article>
                  ))}

                  {videos.map((vid) => (
                    <article
                      key={vid.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 flex flex-col justify-between shadow-xs"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="uppercase font-semibold text-[#a16207]">{vid.category}</span>
                          {vid.publishedAt && <span className="font-mono-num text-[#475569]">{vid.publishedAt}</span>}
                        </div>
                        <h3 className="text-lg font-semibold text-[#002F56]">{getStrictText(vid.title, language, true)}</h3>
                        <p className="text-sm text-[#475569]">{getStrictText(vid.description, language)}</p>
                      </div>
                      {vid.videoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveVideoEmbed({
                              title: getStrictText(vid.title, language, true),
                              url: vid.videoUrl,
                            })
                          }
                          className="inline-flex items-center gap-2 text-xs font-semibold text-[#a16207] hover:text-[#00447B] hover:underline pt-2"
                        >
                          <Play className="w-4 h-4" />
                          <span>{language === 'rw' ? 'Reba Videwo' : 'Watch video'}</span>
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ENTERTAINMENT */}
        {section === 'entertainment' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.entertainment}
              summary={PAGE_SUMMARIES[language].groupEntertainment.summary}
              bullets={PAGE_SUMMARIES[language].groupEntertainment.bullets}
            />
            {renderActivitiesGrid(
              'entertainment',
              language === 'rw'
                ? 'Ibitaramo n’ibirori bya ISHANGI GROUP bizagaragara hano.'
                : 'Upcoming and past entertainment events by ISHANGI GROUP will appear here.'
            )}
          </section>
        )}

        {/* SPORTS */}
        {section === 'sports' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.sports}
              summary={PAGE_SUMMARIES[language].groupSports.summary}
              bullets={PAGE_SUMMARIES[language].groupSports.bullets}
              actions={
                <button
                  type="button"
                  onClick={() => navigateTo('football')}
                  className="px-5 py-2.5 rounded-full bg-[#002F56] text-white text-xs font-semibold hover:bg-[#00447B] transition-colors"
                >
                  {navLabels.football} →
                </button>
              }
            />
            {renderActivitiesGrid(
              'sports',
              language === 'rw'
                ? 'Amarushanwa n’ibikorwa bya siporo bizatangazwa hano.'
                : 'Sports tournaments, team activities, and schedules will appear here.'
            )}
          </section>
        )}

        {/* FOOTBALL */}
        {section === 'football' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
            <PageSummaryBanner
              eyebrow={navLabels.sports}
              title={navLabels.football}
              summary={PAGE_SUMMARIES[language].groupFootball.summary}
              bullets={PAGE_SUMMARIES[language].groupFootball.bullets}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                <h2 className="text-xl font-semibold text-[#002F56]">
                  {language === 'rw' ? 'Imikino Iteganijwe' : language === 'fr' ? 'Prochains matchs' : 'Fixtures'}
                </h2>
                {footballDisplayItems.filter((i) => !i.matchScore).length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    {language === 'rw' ? 'Nta mikino irashyirwa ku rutonde.' : 'No fixtures published yet.'}
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-[#475569]">
                        <th className="py-2 text-left">{t.dateTimeLabel}</th>
                        <th className="py-2 text-left">Match</th>
                        <th className="py-2 text-left">{t.district}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {footballDisplayItems
                        .filter((i) => !i.matchScore)
                        .map((item) => (
                          <tr key={item.id} className="border-b border-slate-200">
                            <td className="py-2.5 pr-3 font-mono-num text-xs text-[#a16207]">
                              {item.eventDate || item.statusLabel}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-[#002F56]">
                              {item.matchTeams || getStrictText(item.title, language, true)}
                            </td>
                            <td className="py-2.5 text-xs text-[#475569]">{item.location || '—'}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                <h2 className="text-xl font-semibold text-[#002F56]">
                  {language === 'rw' ? 'Ibisubizo by’Imikino' : language === 'fr' ? 'Résultats' : 'Results'}
                </h2>
                {footballDisplayItems.filter((i) => Boolean(i.matchScore)).length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    {language === 'rw' ? 'Nta bisubizo by’imikino biratangazwa.' : 'No match results published yet.'}
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-[#475569]">
                        <th className="py-2 text-left">{t.dateTimeLabel}</th>
                        <th className="py-2 text-left">Match</th>
                        <th className="py-2 text-left">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {footballDisplayItems
                        .filter((i) => Boolean(i.matchScore))
                        .map((item) => (
                          <tr key={item.id} className="border-b border-slate-200">
                            <td className="py-2.5 pr-3 font-mono-num text-xs text-[#475569]">
                              {item.eventDate || '—'}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-[#002F56]">
                              {item.matchTeams || getStrictText(item.title, language, true)}
                            </td>
                            <td className="py-2.5 font-mono-num font-bold text-[#a16207]">
                              {item.matchScore}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {footballPhotos.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-2xl font-semibold text-[#002F56]">{navLabels.gallery}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {footballPhotos.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs"
                    >
                      {item.mediaType === 'photo' && (
                        <img
                          src={item.mediaUrl}
                          alt={getStrictText(item.title, language, true)}
                          className="w-full aspect-square object-cover"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div className="p-3 text-xs font-semibold text-[#002F56] truncate">
                        {getStrictText(item.title, language, true)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TALENT SHOWS */}
        {section === 'talent' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.talent}
              summary={PAGE_SUMMARIES[language].groupTalent.summary}
              bullets={PAGE_SUMMARIES[language].groupTalent.bullets}
            />
            {renderActivitiesGrid(
              'talent_show',
              language === 'rw'
                ? 'Amarushanwa yo kugaragaza impano, abayitabiriye n’ababaye aba mbere bizagaragara hano.'
                : 'Competitions, participants, and winners will appear here once published.'
            )}
          </section>
        )}

        {/* FILMS & MOVIES */}
        {section === 'films' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.films}
              summary={PAGE_SUMMARIES[language].groupFilms.summary}
              bullets={PAGE_SUMMARIES[language].groupFilms.bullets}
            />
            {renderActivitiesGrid(
              'film',
              language === 'rw'
                ? 'Filime, amashusho mato (trailers) n’abakinnyi ba ISHANGI GROUP bizashyirwaho hano.'
                : 'Posters, trailers, cast details, and descriptions of films produced by ISHANGI GROUP will appear here.'
            )}
          </section>
        )}

        {/* COMMUNITY OUTREACH */}
        {section === 'outreach' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.outreach}
              summary={PAGE_SUMMARIES[language].groupOutreach.summary}
              bullets={PAGE_SUMMARIES[language].groupOutreach.bullets}
            />
            {renderActivitiesGrid(
              'outreach',
              language === 'rw'
                ? 'Ibikorwa byo gufasha abaturage n’abafashijwe bizagaragara hano.'
                : 'Real community support projects, beneficiaries, and field photos will appear here.'
            )}
          </section>
        )}

        {/* GALLERY */}
        {section === 'gallery' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.gallery}
              summary={PAGE_SUMMARIES[language].groupGallery.summary}
              bullets={PAGE_SUMMARIES[language].groupGallery.bullets}
            />

            <div className="flex flex-wrap gap-2">
              {(
                ['all', 'entertainment', 'football', 'talent_shows', 'films', 'outreach', 'events', 'other'] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setGalleryCategory(cat);
                    setLightboxIdx(null);
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
                    galleryCategory === cat
                      ? 'bg-[#002F56] text-white border-[#002F56]'
                      : 'bg-white text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
                  }`}
                >
                  {cat === 'all'
                    ? language === 'rw'
                      ? 'Byose'
                      : language === 'fr'
                        ? 'Tout'
                        : 'All'
                    : localizeGalleryCategory(cat, language)}
                </button>
              ))}
            </div>

            {filteredGallery.length === 0 ? (
              serverUnavailable ? (
                <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-[#475569]">
                  {language === 'rw'
                    ? 'Nta mafoto cyangwa amashusho arashyirwa muri iki cyiciro.'
                    : 'No photos or videos have been published in this gallery category yet.'}
                </div>
              )
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredGallery.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group text-left rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#002F56] transition-all shadow-xs"
                  >
                    <div className="aspect-square bg-[#001631] relative overflow-hidden">
                      {item.mediaType === 'video' ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#fcd34d]">
                          <Play className="w-8 h-8" />
                          <span className="text-[11px] uppercase font-semibold">Video</span>
                        </div>
                      ) : (
                        <img
                          src={item.mediaUrl}
                          alt={getStrictText(item.title, language, true)}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                      )}
                    </div>
                    <div className="p-3 space-y-0.5">
                      <div className="text-[11px] text-[#a16207] font-semibold">
                        {localizeGalleryCategory(item.category, language)}
                      </div>
                      <div className="text-xs font-semibold text-[#002F56] truncate">
                        {getStrictText(item.title, language, true)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* NEWS & UPDATES */}
        {section === 'news' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.news}
              summary={PAGE_SUMMARIES[language].groupNews.summary}
              bullets={PAGE_SUMMARIES[language].groupNews.bullets}
            />

            {news.length === 0 ? (
              serverUnavailable ? (
                <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-[#475569]">
                  {language === 'rw'
                    ? 'Amakuru mashya ya ISHANGI GROUP azagaragara hano.'
                    : 'News announcements for ISHANGI GROUP will appear here once published.'}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {news.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 flex flex-col justify-between shadow-xs hover:border-[#002F56]/40 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#475569]">
                        <span className="font-semibold text-[#a16207]">{post.category}</span>
                        <span className="font-mono-num">{post.publishedAt}</span>
                      </div>
                      <h2 className="text-xl font-semibold text-[#002F56] leading-snug">
                        {getStrictText(post.title, language, true)}
                      </h2>
                      <p className="text-sm text-[#475569] leading-relaxed">
                        {getStrictText(post.summary, language)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNews(post)}
                      className="text-left text-xs font-semibold text-[#a16207] hover:text-[#00447B] hover:underline pt-2"
                    >
                      {t.viewDetails} →
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* CONTACT US */}
        {section === 'contact' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.contact}
              summary={PAGE_SUMMARIES[language].groupContact.summary}
              bullets={PAGE_SUMMARIES[language].groupContact.bullets}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
                <h2 className="text-xl font-semibold text-[#002F56]">ISHANGI GROUP &amp; ISHANGI COMPANY LTD</h2>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {getStrictText(siteContent.groupIntro, language)}
                </p>
                <div className="space-y-3 text-sm pt-2 border-t border-slate-200 text-[#002F56]">
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#a16207] shrink-0" />
                    <a href={`tel:${siteContent.phone.replace(/\s+/g, '')}`} className="font-mono-num hover:underline text-[#002F56]">
                      {siteContent.phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#a16207] shrink-0" />
                    <a href={`mailto:${siteContent.email}`} className="hover:underline text-[#002F56]">
                      {siteContent.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-[#475569]">
                    <MapPin className="w-4 h-4 text-[#a16207] shrink-0" />
                    <span>{t.locationLabelShort}</span>
                  </div>
                  <a
                    href={buildWhatsAppUrl(siteContent.whatsapp, 'Muraho ISHANGI GROUP')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 bg-[#f1f5f9] text-[#002F56] text-xs font-semibold hover:border-[#002F56] mt-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 text-[#a16207]" />
                    <span>{t.whatsappUs}</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                {sentSuccess ? (
                  <div className="py-8 text-center space-y-3">
                    <h3 className="text-xl font-semibold text-[#a16207]">
                      {language === 'rw'
                        ? 'Ubutumwa bwanyu bwakiriwe neza!'
                        : language === 'fr'
                          ? 'Votre message a bien été envoyé !'
                          : 'Thank you. Your message has been received.'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSentSuccess(false)}
                      className="px-5 py-2 rounded-full border border-slate-200 bg-[#f1f5f9] text-xs font-semibold text-[#002F56] hover:border-[#002F56] transition-colors"
                    >
                      {t.sendInquiry}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleInquirySubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] mb-1.5">{t.fullName} *</label>
                        <input
                          required
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] mb-1.5">{t.phone} *</label>
                        <input
                          required
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] mb-1.5">{t.emailOptional}</label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                          {language === 'rw' ? 'Ingingo' : language === 'fr' ? 'Objet' : 'Subject'}
                        </label>
                        <input
                          type="text"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="ISHANGI GROUP"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                        {language === 'rw' ? 'Ubutumwa' : 'Message'} *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    {contactError && <p className="text-xs text-red-700">{contactError}</p>}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#002F56] text-white text-sm font-semibold hover:bg-[#00447B] disabled:opacity-60 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      <span>{submitting ? '...' : t.sendInquiry}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* #002F56 INSTITUTIONAL FOOTER */}
      <footer className="bg-[#002F56] text-slate-300 border-t border-white/15 pt-10 pb-8 px-4 sm:px-6 text-sm">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-6 border-b border-white/15">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="flex items-center gap-3.5 group"
            >
              <div className="w-10 h-10 rounded-full border border-[#fcd34d]/40 flex items-center justify-center text-[#fcd34d] shrink-0 group-hover:bg-[#eda100] group-hover:text-[#001631] transition-colors">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-300">{t.callUs}</div>
                <div className="font-mono-num font-semibold text-white">{siteContent.phone}</div>
              </div>
            </a>

            <a href={`mailto:${siteContent.email}`} className="flex items-center gap-3.5 group">
              <div className="w-10 h-10 rounded-full border border-[#fcd34d]/40 flex items-center justify-center text-[#fcd34d] shrink-0 group-hover:bg-[#eda100] group-hover:text-[#001631] transition-colors">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-slate-300">Email</div>
                <div className="font-medium text-white truncate">{siteContent.email}</div>
              </div>
            </a>

            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full border border-[#fcd34d]/40 flex items-center justify-center text-[#fcd34d] shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-300">Location</div>
                <div className="font-medium text-white">{t.locationLabelShort}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-white">
                <BrandMark size={36} />
                <span className="font-group-display font-bold text-lg">
                  ISHANGI <small className="text-[#fcd34d] font-semibold">GROUP</small>
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                {getStrictText(siteContent.groupIntro, language)}
              </p>
              <a
                href={companyWebsiteHref}
                onClick={(e) => handleCompanyNavClick(e, '/')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fcd34d] hover:text-[#eda100] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.backToParentCompany}</span>
              </a>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-semibold text-sm text-white mb-2">
                {language === 'rw' ? 'Ibice by’Urubuga' : language === 'fr' ? 'Explorer' : 'Explore'}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-slate-300">
                {(['radio', 'entertainment', 'sports', 'football', 'talent', 'films', 'outreach', 'gallery'] as GroupSectionKey[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => navigateTo(key)}
                      className="text-left hover:text-white transition-colors"
                    >
                      {navLabels[key]}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-300">
              <div className="font-semibold text-sm text-white mb-2">{navLabels.contact}</div>
              <div className="font-mono-num text-white">{siteContent.phone}</div>
              <div>{siteContent.email}</div>
              <div>{t.locationLabelShort}</div>
              <div className="flex flex-wrap gap-3 pt-2">
                {Object.entries(siteContent.socialLinks || {})
                  .filter(([, url]) => Boolean(url))
                  .map(([name, url]) => (
                    <a
                      key={name}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="capitalize text-[#fcd34d] hover:text-[#eda100] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{name}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <span>
              © {new Date().getFullYear()} ISHANGI GROUP · Subsidiary of ISHANGI COMPANY LTD.
            </span>
            <a
              href={companyAdminHref}
              onClick={(e) => handleCompanyNavClick(e, '/admin')}
              className="hover:text-[#eda100] font-semibold text-[#fcd34d]"
            >
              {t.navAdmin}
            </a>
          </div>
        </div>
      </footer>

      {lightboxIdx !== null && filteredGallery[lightboxIdx] && (
        <div className="fixed inset-0 z-50 bg-[#001631]/92 flex flex-col items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white border border-slate-200 text-[#002F56] hover:border-[#002F56]"
            aria-label={t.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>

          <div className="max-w-4xl w-full space-y-4 text-center">
            {filteredGallery[lightboxIdx].mediaType === 'video' ? (
              renderMediaEmbed(
                filteredGallery[lightboxIdx].mediaUrl,
                getStrictText(filteredGallery[lightboxIdx].title, language, true)
              )
            ) : (
              <img
                src={filteredGallery[lightboxIdx].mediaUrl}
                alt={getStrictText(filteredGallery[lightboxIdx].title, language, true)}
                className="max-h-[75vh] mx-auto rounded-2xl object-contain"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="text-white">
              <div className="text-sm font-bold">
                {getStrictText(filteredGallery[lightboxIdx].title, language, true)}
              </div>
              {filteredGallery[lightboxIdx].caption && (
                <div className="text-xs text-slate-300 mt-1">
                  {getStrictText(filteredGallery[lightboxIdx].caption, language)}
                </div>
              )}
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((prev) =>
                    prev === null ? 0 : (prev - 1 + filteredGallery.length) % filteredGallery.length
                  )
                }
                className="p-2 rounded-full bg-white border border-slate-200 text-[#002F56] hover:border-[#002F56]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-xs font-mono-num text-[#a16207]">
                {lightboxIdx + 1} / {filteredGallery.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % filteredGallery.length))
                }
                className="p-2 rounded-full bg-white border border-slate-200 text-[#002F56] hover:border-[#002F56]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {activeNews && (
        <div className="fixed inset-0 z-50 bg-[#001631]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-2xl w-full rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div className="text-xs font-semibold text-[#a16207]">
                {activeNews.category} · <span className="font-mono-num">{activeNews.publishedAt}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNews(null)}
                className="p-1.5 rounded-full hover:bg-[#f1f5f9] text-[#475569] hover:text-[#002F56]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="text-2xl font-semibold text-[#002F56]">{getStrictText(activeNews.title, language, true)}</h2>
            <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
              {getStrictText(activeNews.content, language)}
            </p>
          </div>
        </div>
      )}

      {activeVideoEmbed && (
        <div className="fixed inset-0 z-50 bg-[#001631]/90 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full space-y-3">
            <div className="flex items-center justify-between text-white">
              <h3 className="text-base font-bold">{activeVideoEmbed.title}</h3>
              <button
                type="button"
                onClick={() => setActiveVideoEmbed(null)}
                className="p-2 rounded-full bg-white border border-slate-200 hover:border-[#002F56]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderMediaEmbed(activeVideoEmbed.url, activeVideoEmbed.title)}
          </div>
        </div>
      )}
    </div>
  );
}
