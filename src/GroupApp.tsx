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
import { getGroupAdminHref, getCompanyWebsiteHref } from './lib/siteUrls.ts';
import {
  buildWhatsAppUrl,
  getStrictText,
  localizeError,
  localizeGalleryCategory,
  localizeGroupSection,
  TRANSLATIONS,
} from './i18n.ts';
import { motion } from 'motion/react';
import { ServerUnavailableNotice } from './components/ServerUnavailableNotice.tsx';
import { PageSummaryBanner } from './components/PageSummaryBanner.tsx';
import { PAGE_SUMMARIES } from './lib/pageSummaries.ts';
import { IshangiRadioPortal } from './components/IshangiRadioPortal.tsx';

const GROUP_LOGO_SRC = '/assets/aistudio/Glossy_Blue_and_Gold_Ishangi_Group_Logo_8c46cf69.png';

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
  const [broadcastChannel, setBroadcastChannel] = useState<'radio' | 'tv'>('radio');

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
  const groupAdminHref = getGroupAdminHref(siteContent);
  const tvEmbed = toEmbedUrl(siteContent.tvStreamUrl || '');
  const radioEmbed = toEmbedUrl(siteContent.radioStreamUrl || '');
  const hasTvStream = Boolean((siteContent.tvStreamUrl || '').trim());
  const hasRadioStream = Boolean((siteContent.radioStreamUrl || '').trim());

  const headerNavItems: Array<{
    key: string;
    label: string;
    target: GroupSectionKey;
    channel?: 'radio' | 'tv';
  }> = [
    {
      key: 'home',
      label: language === 'rw' ? 'Ahabanza' : language === 'fr' ? 'Accueil' : 'Home',
      target: 'home',
    },
    { key: 'tv', label: 'TV', target: 'radio', channel: 'tv' },
    { key: 'radio', label: 'Radio', target: 'radio', channel: 'radio' },
    {
      key: 'sports',
      label: language === 'rw' ? 'Siporo' : language === 'fr' ? 'Sports' : 'Sports',
      target: 'sports',
    },
    {
      key: 'films',
      label: language === 'rw' ? 'Movie' : language === 'fr' ? 'Films' : 'Movies',
      target: 'films',
    },
    {
      key: 'talent',
      label: language === 'rw' ? 'Impano' : language === 'fr' ? 'Talents' : 'Talent',
      target: 'talent',
    },
  ];

  const isHeaderItemActive = (item: (typeof headerNavItems)[number]) => {
    if (item.target === 'radio' && item.channel) {
      return section === 'radio' && broadcastChannel === item.channel;
    }
    return section === item.target;
  };

  const handleHeaderNavClick = (item: (typeof headerNavItems)[number]) => {
    if (item.channel) {
      setBroadcastChannel(item.channel);
    }
    navigateTo(item.target);
  };

  const savedTvRadioVideos = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      description: string;
      category: string;
      date: string;
      thumbnailUrl: string;
      videoUrl: string;
      kind: 'tv' | 'radio' | 'video';
    }> = [];

    for (const prog of publishedMedia) {
      if (prog.streamOrVideoUrl && prog.streamOrVideoUrl.trim()) {
        items.push({
          id: `prog-${prog.id}`,
          title: getStrictText(prog.title, language, true),
          description: getStrictText(prog.description, language),
          category: prog.kind === 'tv' ? 'TV' : 'Radio',
          date: prog.scheduleDayTime || '',
          thumbnailUrl: '',
          videoUrl: prog.streamOrVideoUrl.trim(),
          kind: prog.kind === 'tv' ? 'tv' : 'radio',
        });
      }
    }

    for (const vid of videos) {
      if (vid.videoUrl && vid.videoUrl.trim()) {
        items.push({
          id: `vid-${vid.id}`,
          title: getStrictText(vid.title, language, true),
          description: getStrictText(vid.description, language),
          category: vid.category || 'TV & Radio',
          date: vid.publishedAt || '',
          thumbnailUrl: vid.thumbnailUrl || '',
          videoUrl: vid.videoUrl.trim(),
          kind: 'video',
        });
      }
    }

    return items;
  }, [publishedMedia, videos, language]);

  const renderMediaEmbed = (url: string, title: string) => {
    const clean = (url || '').trim();
    if (!clean) return null;
    const embed = toEmbedUrl(clean);
    if (embed) {
      return (
        <div className="aspect-video w-full rounded-xl overflow-hidden border border-white/15 bg-[#041b4d]">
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
      <video controls className="w-full rounded-xl border border-white/15 bg-[#041b4d] max-h-80" src={clean}>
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
        <div className="rounded-2xl border border-[#cbd8ef] bg-white p-6 space-y-2 shadow-xs">
          <h3 className="text-lg font-semibold text-[#0038a8]">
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
            className="rounded-2xl border border-[#cbd8ef] bg-white overflow-hidden flex flex-col justify-between shadow-xs transition-all hover:border-[#0038a8]/40 hover:shadow-md"
          >
            {item.imageUrl && (
              <div className="h-48 w-full bg-[#eaf0fa] border-b border-[#cbd8ef] overflow-hidden">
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
                <span className="font-semibold uppercase tracking-wider text-[#b45309]">
                  {item.statusLabel}
                </span>
                {item.eventDate && (
                  <span className="font-mono-num text-[#64748b] inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0038a8]" />
                    {item.eventDate}
                  </span>
                )}
              </div>

              <h3 className="text-lg font-semibold text-[#0038a8] leading-snug">
                {getStrictText(item.title, language, true)}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">
                {getStrictText(item.description, language)}
              </p>

              {item.location && (
                <div className="text-xs text-[#475569] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#b45309]" />
                  <span>{item.location}</span>
                </div>
              )}

              {item.matchTeams && (
                <div className="p-3 rounded-xl bg-[#eaf0fa] border border-[#cbd8ef] text-xs font-semibold text-[#0038a8]">
                  {item.matchTeams}
                  {item.matchScore && (
                    <span className="ml-2 font-mono-num text-[#b45309]">{item.matchScore}</span>
                  )}
                </div>
              )}
              {item.participantsInfo && (
                <div className="text-xs text-[#475569]">{item.participantsInfo}</div>
              )}
              {item.winnerInfo && (
                <div className="text-xs font-semibold text-[#b45309]">{item.winnerInfo}</div>
              )}
              {item.castInfo && <div className="text-xs text-[#475569]">{item.castInfo}</div>}
              {item.beneficiariesInfo && (
                <div className="text-xs font-medium text-[#0066e0]">{item.beneficiariesInfo}</div>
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
    'w-full rounded-xl border border-[#cbd8ef] bg-[#f4f7fc] px-3.5 py-2.5 text-sm text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#0038a8]';

  return (
    <div className="ishangi-group-root min-h-screen flex flex-col bg-[#f4f7fc] text-[#0f172a]">
      {/* TIER 1: TOP INSTITUTIONAL UTILITY BAR */}
      <div className="bg-[#041b4d] text-white border-b border-white/20 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 truncate">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 font-mono-num text-white hover:text-[#fbbf24] transition-colors shrink-0"
            >
              <Phone className="w-3 h-3 text-[#f59e0b]" />
              <span>{siteContent.phone}</span>
            </a>
            <span className="hidden md:inline text-white/30">|</span>
            <span className="hidden md:inline truncate text-slate-100">{t.locationLabelShort}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={companyWebsiteHref}
              onClick={(e) => handleCompanyNavClick(e, '/')}
              className="hidden sm:inline-flex items-center gap-1 font-semibold text-[#fbbf24] hover:text-[#f59e0b] hover:underline whitespace-nowrap"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>ISHANGI COMPANY LTD</span>
            </a>

            <div className="inline-flex items-center rounded-md bg-[#083082] border border-white/25 p-0.5 text-[11px] font-semibold">
              {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-0.5 rounded uppercase transition-colors ${
                    language === lang ? 'bg-[#f59e0b] text-[#041b4d]' : 'text-slate-100 hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* TIER 2: DISTINCT FULL-WIDTH EMERALD EDITORIAL HEADER */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-[#0038a8] shadow-sm">
        <div className="h-1 w-full bg-gradient-to-r from-[#041b4d] via-[#2688ff] to-[#f59e0b]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-3 shrink-0 text-left cursor-pointer"
          >
            <img
              src={GROUP_LOGO_SRC}
              alt="ISHANGI GROUP — Together for a Better Tomorrow"
              className="h-12 w-auto object-contain rounded-md bg-white"
            />
          </button>

          <nav className="hidden lg:flex items-center gap-1 overflow-x-auto group-nav-scroll flex-1 ml-2">
            {headerNavItems.map((item) => {
              const active = isHeaderItemActive(item);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleHeaderNavClick(item)}
                  className={`relative px-3.5 py-2 text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#0038a8]' : 'text-[#334155] hover:text-[#0066e0]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="groupNavUnderline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-sm bg-[#f59e0b]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            <a
              href={companyWebsiteHref}
              onClick={(e) => handleCompanyNavClick(e, '/')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#0038a8]/25 bg-[#e8f0fe] text-[#0038a8] text-xs font-bold hover:bg-[#0038a8] hover:text-white whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>COMPANY LTD</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label={t.menuToggleAria}
              className="lg:hidden p-2 rounded-md border border-[#cbd8ef] text-[#0038a8] hover:bg-[#e8f0fe]"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          {mobileNavOpen && (
            <div className="lg:hidden mt-2 rounded-2xl border border-[#cbd8ef] bg-white shadow-xl p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {headerNavItems.map((item) => {
                  const active = isHeaderItemActive(item);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleHeaderNavClick(item)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold text-left truncate ${
                        active
                          ? 'bg-[#0038a8] text-white'
                          : 'bg-[#f4f7fc] text-[#0038a8] border border-[#cbd8ef] hover:border-[#0038a8]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div className="pt-3 border-t border-[#cbd8ef] flex flex-wrap items-center justify-between gap-3">
                <a
                  href={companyWebsiteHref}
                  onClick={(e) => handleCompanyNavClick(e, '/')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066e0]"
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
                          ? 'bg-[#0038a8] text-white'
                          : 'bg-[#eaf0fa] text-[#475569]'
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
            {/* HERO SECTION — DISTINCT FOREST EMERALD & GLOBAL GROWTH LOGO */}
            <section className="relative overflow-hidden bg-gradient-to-br from-[#031233] via-[#0038a8] to-[#005be0] text-white py-7 lg:py-10 border-b-4 border-[#f59e0b]">
              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  {/* LEFT: Official ISHANGI GROUP Logo Showcase + Broadcast Desk */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="lg:col-span-5"
                  >
                    <div className="rounded-xl border border-white/25 bg-white text-[#0f172a] overflow-hidden shadow-2xl">
                      <div className="bg-white overflow-hidden">
                        <img
                          src="/assets/aistudio/Ishangi_Group_Corporate_Media_Logo_6e063145.png"
                          alt="ISHANGI GROUP — Talent, Amakuru, Imyidagaduro n’ibindi"
                          className="w-full h-auto object-cover block"
                        />
                      </div>

                      <div className="border-t border-[#cbd8ef] bg-[#e8f0fe] px-5 py-3 flex items-center justify-between gap-3">
                        <span className="text-[11px] font-mono-num font-bold uppercase tracking-[0.12em] text-[#0038a8] inline-flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-[#0066e0]" />
                          <span>
                            {hasTvStream || hasRadioStream ? 'LIVE · RADIO & TV' : 'MEDIA & COMMUNITY'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateTo('radio')}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#0038a8] hover:text-[#b45309] cursor-pointer"
                        >
                          <span>{navLabels.radio}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>

                  {/* RIGHT: Bold Editorial Intro & Actions */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                    className="lg:col-span-7 space-y-5"
                  >
                    <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.18em] text-[#fbbf24]">
                      <span className="w-6 h-[3px] bg-[#f59e0b] inline-block rounded-full" />
                      <span>Together for a Better Tomorrow</span>
                    </div>

                    <h1
                      className="font-group-display font-bold text-white leading-[1.08] tracking-tight"
                      style={{ fontSize: 'clamp(2.1rem, 4.3vw, 3.3rem)', textWrap: 'balance' }}
                    >
                      {language === 'rw' ? (
                        <>
                          Inkuru, Siporo{' '}
                          <span className="text-[#fbbf24]">n’Iterambere ry’Abaturage.</span>
                        </>
                      ) : language === 'fr' ? (
                        <>
                          Récits, Sport, Talents{' '}
                          <span className="text-[#fbbf24]">&amp; Communauté.</span>
                        </>
                      ) : (
                        <>
                          ISHANGI GROUP{' '}
                          <span className="text-[#fbbf24]">Media &amp; Community</span>
                        </>
                      )}
                    </h1>

                    <p className="text-base text-blue-50/95 max-w-2xl leading-relaxed line-clamp-2">
                      {getStrictText(siteContent.groupIntro, language)}
                    </p>

                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs sm:text-sm text-white">
                      {PAGE_SUMMARIES[language].groupHome.bullets.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 bg-white/[0.07] border border-white/15 rounded-md px-3 py-2">
                          <CheckCircle2 className="w-4 h-4 text-[#fbbf24] shrink-0 mt-0.5" />
                          <span className="leading-snug">{item}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateTo('radio')}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#f59e0b] text-[#041b4d] text-sm font-bold hover:bg-[#fbbf24] transition-colors cursor-pointer shadow-md"
                      >
                        <Play className="w-4 h-4 fill-current" />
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
                        className="px-6 py-3 rounded-md border border-white/55 bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                      >
                        {navLabels.outreach}
                      </button>
                    </div>
                  </motion.div>
                </div>
              </div>
            </section>

            {/* SAVED TV & RADIO VIDEOS (directly below hero on Home) */}
            <section className="bg-white border-b border-[#cbd8ef] py-6 sm:py-8">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-9 place-items-center rounded-lg bg-[#0038a8] text-[#fbbf24]">
                      <Tv className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#0038a8]">
                        {language === 'rw'
                          ? 'Videwo za TV & Radio'
                          : language === 'fr'
                            ? 'Vidéos TV & Radio'
                            : 'Saved TV & Radio Videos'}
                      </h2>
                      <p className="text-xs text-[#475569]">
                        {language === 'rw'
                          ? 'Ibiganiro n’amashusho yabitswe kuri ISHANGI TV na Radio'
                          : language === 'fr'
                            ? 'Émissions et vidéos enregistrées sur ISHANGI TV et Radio'
                            : 'Recorded shows and broadcasts from ISHANGI TV & Radio'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBroadcastChannel('tv');
                        navigateTo('radio');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#0038a8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0066e0] transition-colors cursor-pointer"
                    >
                      <Tv className="w-3.5 h-3.5 text-[#fbbf24]" />
                      <span>TV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBroadcastChannel('radio');
                        navigateTo('radio');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#f59e0b] px-3.5 py-2 text-xs font-bold text-[#041b4d] hover:bg-[#fbbf24] transition-colors cursor-pointer"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Radio</span>
                    </button>
                  </div>
                </div>

                {savedTvRadioVideos.length === 0 ? (
                  <div className="rounded-xl border border-[#cbd8ef] bg-[#f4f7fc] px-5 py-6 text-sm text-[#475569] flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {language === 'rw'
                        ? 'Nta videwo cyangwa ibiganiro bya TV & Radio birabikwa ubu.'
                        : language === 'fr'
                          ? 'Aucune vidéo TV & Radio enregistrée pour le moment.'
                          : 'No saved TV & Radio videos published yet.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setBroadcastChannel('tv');
                        navigateTo('radio');
                      }}
                      className="text-xs font-bold text-[#0038a8] hover:text-[#0066e0] underline cursor-pointer"
                    >
                      TV &amp; Radio →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {savedTvRadioVideos.slice(0, 8).map((vid, idx) => (
                      <motion.article
                        key={vid.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.04, duration: 0.28 }}
                        whileHover={{ y: -3 }}
                        className="rounded-xl border border-[#cbd8ef] bg-[#f4f7fc] overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md hover:border-[#0038a8]/50 transition-all"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveVideoEmbed({ title: vid.title, url: vid.videoUrl })
                          }
                          className="group relative aspect-video w-full bg-[#041b4d] overflow-hidden text-left cursor-pointer"
                        >
                          {vid.thumbnailUrl ? (
                            <img
                              src={vid.thumbnailUrl}
                              alt={vid.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#041b4d] to-[#0038a8] text-[#fbbf24]">
                              {vid.kind === 'radio' ? (
                                <Radio className="w-9 h-9" />
                              ) : (
                                <Tv className="w-9 h-9" />
                              )}
                            </div>
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-[#041b4d]/25 group-hover:bg-[#041b4d]/45 transition-colors">
                            <span className="grid size-11 place-items-center rounded-full bg-[#f59e0b] text-[#041b4d] shadow-md group-hover:scale-110 transition-transform">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </span>
                          <span className="absolute top-2 left-2 rounded-sm bg-[#041b4d]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                            {vid.category}
                          </span>
                        </button>

                        <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between bg-white">
                          <div className="space-y-1">
                            <h3 className="text-sm font-bold text-[#0038a8] leading-snug line-clamp-2">
                              {vid.title}
                            </h3>
                            {vid.description && (
                              <p className="text-xs text-[#475569] line-clamp-2">
                                {vid.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-[#cbd8ef]/70 text-[11px]">
                            <span className="font-mono-num text-[#64748b]">{vid.date}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveVideoEmbed({ title: vid.title, url: vid.videoUrl })
                              }
                              className="font-bold text-[#0038a8] hover:text-[#0066e0] hover:underline cursor-pointer"
                            >
                              {language === 'rw' ? 'Reba →' : language === 'fr' ? 'Voir →' : 'Watch →'}
                            </button>
                          </div>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Real Published Photo Mosaic */}
            {homeRealPhotos.length > 0 && (
              <section className="bg-white border-b border-[#cbd8ef] py-4 sm:py-5">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-semibold text-[#0038a8]">{navLabels.gallery}</h2>
                    <button
                      type="button"
                      onClick={() => navigateTo('gallery')}
                      className="text-xs font-semibold text-[#0066e0] hover:text-[#0038a8] hover:underline"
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
                        className={`group relative overflow-hidden rounded-2xl border border-[#cbd8ef] text-left shadow-xs ${
                          idx === 0 ? 'col-span-2 row-span-2 min-h-[240px]' : 'min-h-[130px]'
                        }`}
                      >
                        <img
                          src={photo.src}
                          alt={photo.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 ishangi-card-scrim p-3.5 flex flex-col justify-end">
                          <span className="text-[11px] font-semibold uppercase text-[#fbbf24]">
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
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="eyebrow text-[#b45309] mb-1">ISHANGI GROUP</div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#0038a8]">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                ].map((card, idx) => (
                  <motion.button
                    key={card.id}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.035, duration: 0.28 }}
                    whileHover={{ y: -3 }}
                    onClick={() => navigateTo(card.id)}
                    className="text-left bg-white hover:bg-[#e8f0fe]/60 p-5 rounded-xl border border-[#cbd8ef] border-t-4 border-t-[#0038a8] hover:border-t-[#f59e0b] space-y-3 group flex flex-col justify-between cursor-pointer transition-all shadow-xs hover:shadow-md"
                  >
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="inline-flex items-center justify-center rounded-md bg-[#0038a8] text-[#fbbf24] font-bold px-2 py-0.5 text-[11px]">
                        {card.num}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#0066e0] group-hover:translate-x-1 transition-transform" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-group-display font-bold text-base text-[#0038a8]">
                        {navLabels[card.id]}
                      </div>
                      <div className="text-xs text-[#475569] font-mono-num">{card.desc}</div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </section>

            {/* Latest Shared & Group News */}
            <section className="bg-[#eaf0fa] border-t border-[#cbd8ef] py-4 sm:py-5">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#0038a8]">{navLabels.news}</h2>
                  <button
                    type="button"
                    onClick={() => navigateTo('news')}
                    className="text-xs font-semibold text-[#0066e0] hover:text-[#0038a8] hover:underline"
                  >
                    {navLabels.news} →
                  </button>
                </div>

                {news.length === 0 ? (
                  serverUnavailable ? (
                    <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />
                  ) : (
                    <div className="rounded-2xl border border-[#cbd8ef] bg-white p-5 text-sm text-[#475569]">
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
                        className="rounded-2xl border border-[#cbd8ef] bg-white p-5 space-y-3 flex flex-col justify-between shadow-xs hover:border-[#0038a8]/40 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs text-[#64748b]">
                            <span className="font-semibold text-[#b45309]">{post.category}</span>
                            <span className="font-mono-num">{post.publishedAt}</span>
                          </div>
                          <h3 className="text-lg font-semibold text-[#0038a8] leading-snug">
                            {getStrictText(post.title, language, true)}
                          </h3>
                          <p className="text-sm text-[#475569] line-clamp-2">
                            {getStrictText(post.summary, language)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveNews(post)}
                          className="text-left text-xs font-semibold text-[#0066e0] hover:text-[#0038a8] hover:underline pt-1"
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-5">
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
                <div key={block.label} className="rounded-2xl border border-[#cbd8ef] bg-white p-6 space-y-2 shadow-xs">
                  <h2 className="text-lg font-semibold text-[#b45309]">{block.label}</h2>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    {getStrictText(block.body, language)}
                  </p>
                </div>
              ))}

              <div className="rounded-2xl border border-[#0038a8] bg-[#0038a8] text-white p-6 space-y-3 flex flex-col justify-between shadow-sm">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#fbbf24]">
                    Parent Organization
                  </div>
                  <h2 className="text-xl font-semibold text-white">ISHANGI COMPANY LTD</h2>
                  <p className="text-sm text-slate-100">
                    {siteContent.directorName} · {getStrictText(siteContent.directorRole, language, true)}
                  </p>
                </div>
                <a
                  href={companyWebsiteHref}
                  onClick={(e) => handleCompanyNavClick(e, '/')}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#fbbf24] hover:text-[#f59e0b] hover:underline"
                >
                  <span>ISHANGI COMPANY LTD</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </section>
        )}

        {/* RADIO & TV ONLINE — RBA-INSPIRED BROADCAST PORTAL */}
        {section === 'radio' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
            {serverUnavailable && publishedMedia.length === 0 && videos.length === 0 ? (
              <ServerUnavailableNotice language={language} onRetry={loadGroupData} retrying={loading} />
            ) : (
              <IshangiRadioPortal
                siteContent={siteContent}
                branches={data.branches}
                publishedMedia={publishedMedia}
                videos={videos}
                news={news}
                language={language}
                initialChannel={broadcastChannel}
                onOpenNews={(post) => setActiveNews(post)}
                onOpenVideo={(payload) => setActiveVideoEmbed(payload)}
              />
            )}
          </section>
        )}

        {/* ENTERTAINMENT */}
        {section === 'entertainment' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.sports}
              summary={PAGE_SUMMARIES[language].groupSports.summary}
              bullets={PAGE_SUMMARIES[language].groupSports.bullets}
              actions={
                <button
                  type="button"
                  onClick={() => navigateTo('football')}
                  className="px-5 py-2.5 rounded-full bg-[#0038a8] text-white text-xs font-semibold hover:bg-[#0066e0] transition-colors"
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-5">
            <PageSummaryBanner
              eyebrow={navLabels.sports}
              title={navLabels.football}
              summary={PAGE_SUMMARIES[language].groupFootball.summary}
              bullets={PAGE_SUMMARIES[language].groupFootball.bullets}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[#cbd8ef] bg-white p-6 space-y-4 shadow-xs">
                <h2 className="text-xl font-semibold text-[#0038a8]">
                  {language === 'rw' ? 'Imikino Iteganijwe' : language === 'fr' ? 'Prochains matchs' : 'Fixtures'}
                </h2>
                {footballDisplayItems.filter((i) => !i.matchScore).length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    {language === 'rw' ? 'Nta mikino irashyirwa ku rutonde.' : 'No fixtures published yet.'}
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#cbd8ef] text-xs text-[#475569]">
                        <th className="py-2 text-left">{t.dateTimeLabel}</th>
                        <th className="py-2 text-left">Match</th>
                        <th className="py-2 text-left">{t.district}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {footballDisplayItems
                        .filter((i) => !i.matchScore)
                        .map((item) => (
                          <tr key={item.id} className="border-b border-[#cbd8ef]">
                            <td className="py-2.5 pr-3 font-mono-num text-xs text-[#b45309]">
                              {item.eventDate || item.statusLabel}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-[#0038a8]">
                              {item.matchTeams || getStrictText(item.title, language, true)}
                            </td>
                            <td className="py-2.5 text-xs text-[#475569]">{item.location || '—'}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="rounded-2xl border border-[#cbd8ef] bg-white p-6 space-y-4 shadow-xs">
                <h2 className="text-xl font-semibold text-[#0038a8]">
                  {language === 'rw' ? 'Ibisubizo by’Imikino' : language === 'fr' ? 'Résultats' : 'Results'}
                </h2>
                {footballDisplayItems.filter((i) => Boolean(i.matchScore)).length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    {language === 'rw' ? 'Nta bisubizo by’imikino biratangazwa.' : 'No match results published yet.'}
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#cbd8ef] text-xs text-[#475569]">
                        <th className="py-2 text-left">{t.dateTimeLabel}</th>
                        <th className="py-2 text-left">Match</th>
                        <th className="py-2 text-left">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {footballDisplayItems
                        .filter((i) => Boolean(i.matchScore))
                        .map((item) => (
                          <tr key={item.id} className="border-b border-[#cbd8ef]">
                            <td className="py-2.5 pr-3 font-mono-num text-xs text-[#475569]">
                              {item.eventDate || '—'}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-[#0038a8]">
                              {item.matchTeams || getStrictText(item.title, language, true)}
                            </td>
                            <td className="py-2.5 font-mono-num font-bold text-[#b45309]">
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
                <h2 className="text-2xl font-semibold text-[#0038a8]">{navLabels.gallery}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {footballPhotos.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#cbd8ef] bg-white overflow-hidden shadow-xs"
                    >
                      {item.mediaType === 'photo' && (
                        <img
                          src={item.mediaUrl}
                          alt={getStrictText(item.title, language, true)}
                          className="w-full aspect-square object-cover"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div className="p-3 text-xs font-semibold text-[#0038a8] truncate">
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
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
                      ? 'bg-[#0038a8] text-white border-[#0038a8]'
                      : 'bg-white text-[#475569] border-[#cbd8ef] hover:border-[#0038a8] hover:text-[#0038a8]'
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
                <div className="rounded-2xl border border-[#cbd8ef] bg-white p-8 text-sm text-[#475569]">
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
                    className="group text-left rounded-2xl border border-[#cbd8ef] bg-white overflow-hidden hover:border-[#0038a8] transition-all shadow-xs"
                  >
                    <div className="aspect-square bg-[#041b4d] relative overflow-hidden">
                      {item.mediaType === 'video' ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#fbbf24]">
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
                      <div className="text-[11px] text-[#b45309] font-semibold">
                        {localizeGalleryCategory(item.category, language)}
                      </div>
                      <div className="text-xs font-semibold text-[#0038a8] truncate">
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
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
                <div className="rounded-2xl border border-[#cbd8ef] bg-white p-8 text-sm text-[#475569]">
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
                    className="rounded-2xl border border-[#cbd8ef] bg-white p-5 space-y-3 flex flex-col justify-between shadow-xs hover:border-[#0038a8]/40 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#475569]">
                        <span className="font-semibold text-[#b45309]">{post.category}</span>
                        <span className="font-mono-num">{post.publishedAt}</span>
                      </div>
                      <h2 className="text-xl font-semibold text-[#0038a8] leading-snug">
                        {getStrictText(post.title, language, true)}
                      </h2>
                      <p className="text-sm text-[#475569] leading-relaxed">
                        {getStrictText(post.summary, language)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNews(post)}
                      className="text-left text-xs font-semibold text-[#b45309] hover:text-[#0066e0] hover:underline pt-2"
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
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
            <PageSummaryBanner
              eyebrow="ISHANGI GROUP"
              title={navLabels.contact}
              summary={PAGE_SUMMARIES[language].groupContact.summary}
              bullets={PAGE_SUMMARIES[language].groupContact.bullets}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 rounded-2xl border border-[#cbd8ef] bg-white p-6 space-y-5 shadow-xs">
                <h2 className="text-xl font-semibold text-[#0038a8]">ISHANGI GROUP &amp; ISHANGI COMPANY LTD</h2>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {getStrictText(siteContent.groupIntro, language)}
                </p>
                <div className="space-y-3 text-sm pt-2 border-t border-[#cbd8ef] text-[#0038a8]">
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#b45309] shrink-0" />
                    <a href={`tel:${siteContent.phone.replace(/\s+/g, '')}`} className="font-mono-num hover:underline text-[#0038a8]">
                      {siteContent.phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#b45309] shrink-0" />
                    <a href={`mailto:${siteContent.email}`} className="hover:underline text-[#0038a8]">
                      {siteContent.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-[#475569]">
                    <MapPin className="w-4 h-4 text-[#b45309] shrink-0" />
                    <span>{t.locationLabelShort}</span>
                  </div>
                  <a
                    href={buildWhatsAppUrl(siteContent.whatsapp, 'Muraho ISHANGI GROUP')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#cbd8ef] bg-[#eaf0fa] text-[#0038a8] text-xs font-semibold hover:border-[#0038a8] mt-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 text-[#b45309]" />
                    <span>{t.whatsappUs}</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-[#cbd8ef] bg-white p-6 space-y-4 shadow-xs">
                {sentSuccess ? (
                  <div className="py-8 text-center space-y-3">
                    <h3 className="text-xl font-semibold text-[#b45309]">
                      {language === 'rw'
                        ? 'Ubutumwa bwanyu bwakiriwe neza!'
                        : language === 'fr'
                          ? 'Votre message a bien été envoyé !'
                          : 'Thank you. Your message has been received.'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSentSuccess(false)}
                      className="px-5 py-2 rounded-full border border-[#cbd8ef] bg-[#eaf0fa] text-xs font-semibold text-[#0038a8] hover:border-[#0038a8] transition-colors"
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
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0038a8] text-white text-sm font-semibold hover:bg-[#0066e0] disabled:opacity-60 transition-colors"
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

      {/* #0038a8 INSTITUTIONAL FOOTER */}
      <footer className="bg-[#0038a8] text-slate-100 border-t border-white/25 pt-5 pb-4 px-4 sm:px-6 text-sm">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-6 border-b border-white/25">
            <a
              href={`tel:${siteContent.phone.replace(/\s+/g, '')}`}
              className="flex items-center gap-3.5 group"
            >
              <div className="w-10 h-10 rounded-full border border-[#fbbf24]/60 flex items-center justify-center text-[#fbbf24] shrink-0 group-hover:bg-[#f59e0b] group-hover:text-[#041b4d] transition-colors">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-100">{t.callUs}</div>
                <div className="font-mono-num font-semibold text-white">{siteContent.phone}</div>
              </div>
            </a>

            <a href={`mailto:${siteContent.email}`} className="flex items-center gap-3.5 group">
              <div className="w-10 h-10 rounded-full border border-[#fbbf24]/60 flex items-center justify-center text-[#fbbf24] shrink-0 group-hover:bg-[#f59e0b] group-hover:text-[#041b4d] transition-colors">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-slate-100">Email</div>
                <div className="font-medium text-white truncate">{siteContent.email}</div>
              </div>
            </a>

            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full border border-[#fbbf24]/60 flex items-center justify-center text-[#fbbf24] shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-100">Location</div>
                <div className="font-medium text-white">{t.locationLabelShort}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center rounded-lg bg-white px-3 py-1.5 shadow-sm">
                <img
                  src={GROUP_LOGO_SRC}
                  alt="ISHANGI GROUP"
                  className="h-11 w-auto object-contain"
                />
              </div>
              <p className="text-xs text-blue-50/90 leading-relaxed line-clamp-3">
                {getStrictText(siteContent.groupIntro, language)}
              </p>
              <a
                href={companyWebsiteHref}
                onClick={(e) => handleCompanyNavClick(e, '/')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fbbf24] hover:text-[#f59e0b] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.backToParentCompany}</span>
              </a>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-semibold text-sm text-white mb-2">
                {language === 'rw' ? 'Ibice by’Urubuga' : language === 'fr' ? 'Explorer' : 'Explore'}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-slate-100">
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

            <div className="space-y-2 text-xs text-slate-100">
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
                      className="capitalize text-[#fbbf24] hover:text-[#f59e0b] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{name}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-white/25 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-100">
            <span>
              © {new Date().getFullYear()} ISHANGI GROUP · Subsidiary of ISHANGI COMPANY LTD.
            </span>
            <a
              href={groupAdminHref}
              onClick={(e) => handleCompanyNavClick(e, '/admin?portal=group')}
              className="hover:text-[#f59e0b] font-semibold text-[#fbbf24]"
            >
              {t.navAdmin}
            </a>
          </div>
        </div>
      </footer>

      {lightboxIdx !== null && filteredGallery[lightboxIdx] && (
        <div className="fixed inset-0 z-50 bg-[#041b4d]/92 flex flex-col items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white border border-[#cbd8ef] text-[#0038a8] hover:border-[#0038a8]"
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
                className="p-2 rounded-full bg-white border border-[#cbd8ef] text-[#0038a8] hover:border-[#0038a8]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-xs font-mono-num text-[#b45309]">
                {lightboxIdx + 1} / {filteredGallery.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % filteredGallery.length))
                }
                className="p-2 rounded-full bg-white border border-[#cbd8ef] text-[#0038a8] hover:border-[#0038a8]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {activeNews && (
        <div className="fixed inset-0 z-50 bg-[#041b4d]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-2xl w-full rounded-2xl border border-[#cbd8ef] bg-white p-6 sm:p-8 space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-[#cbd8ef] pb-3">
              <div className="text-xs font-semibold text-[#b45309]">
                {activeNews.category} · <span className="font-mono-num">{activeNews.publishedAt}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNews(null)}
                className="p-1.5 rounded-full hover:bg-[#eaf0fa] text-[#475569] hover:text-[#0038a8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="text-2xl font-semibold text-[#0038a8]">{getStrictText(activeNews.title, language, true)}</h2>
            <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
              {getStrictText(activeNews.content, language)}
            </p>
          </div>
        </div>
      )}

      {activeVideoEmbed && (
        <div className="fixed inset-0 z-50 bg-[#041b4d]/90 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full space-y-3">
            <div className="flex items-center justify-between text-white">
              <h3 className="text-base font-bold">{activeVideoEmbed.title}</h3>
              <button
                type="button"
                onClick={() => setActiveVideoEmbed(null)}
                className="p-2 rounded-full bg-white border border-[#cbd8ef] hover:border-[#0038a8]"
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
