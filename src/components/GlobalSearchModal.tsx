import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  GraduationCap,
  MapPin,
  Newspaper,
  Pill,
  Search,
  Stethoscope,
  Video,
  X,
} from 'lucide-react';
import type {
  Branch,
  Category,
  Currency,
  Doctor,
  Language,
  NewsPost,
  VideoItem,
} from '../types.ts';
import type { PublicProduct } from '../lib/api.ts';
import { formatMoney, getStrictText, TRANSLATIONS } from '../i18n.ts';
import { getNewsSlug } from '../lib/seoShared.ts';

export type SearchResultType =
  | 'all'
  | 'medicine'
  | 'doctor'
  | 'branch'
  | 'news'
  | 'course'
  | 'video'
  | 'page';

interface SearchEntry {
  id: string;
  type: Exclude<SearchResultType, 'all'>;
  title: string;
  subtitle: string;
  meta?: string;
  image?: string;
  keywords: string;
  onSelect: () => void;
}

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  currency: Currency;
  products: PublicProduct[];
  categories: Category[];
  doctors: Doctor[];
  branches: Branch[];
  news: NewsPost[];
  videos: VideoItem[];
  onOpenProduct: (product: PublicProduct) => void;
  onOpenNewsSlug: (slug: string) => void;
  onNavigateSection: (section: string) => void;
  onOpenGroup: () => void;
}

const LABELS: Record<
  Language,
  {
    placeholder: string;
    close: string;
    emptyHint: string;
    quickSearches: string;
    noResults: string;
    noResultsSub: string;
    resultsCount: (n: number) => string;
    tabs: Record<SearchResultType, string>;
    typeBadge: Record<Exclude<SearchResultType, 'all'>, string>;
    keyboardHint: string;
  }
> = {
  rw: {
    placeholder: 'Shakisha umuti, icyo uvura, muganga, ishami, amakuru cyangwa isomo...',
    close: 'Funga',
    emptyHint: 'Shakisha ibintu byose biri muri ISHANGI COMPANY LTD mu kanya gato.',
    quickSearches: 'Ibishakishwa cyane',
    noResults: 'Nta bisubizo bibonetse.',
    noResultsSub: 'Gerageza irindi jambo nk’izina ry’umuti, akarere cyangwa isomo.',
    resultsCount: (n) => (n === 1 ? 'Igisubizo 1' : `Ibisubizo ${n}`),
    tabs: {
      all: 'Byose',
      medicine: 'Imiti',
      doctor: 'Abaganga',
      branch: 'Amashami',
      news: 'Amakuru',
      course: 'Amasomo',
      video: 'Amashusho',
      page: 'Paji',
    },
    typeBadge: {
      medicine: 'Umuti',
      doctor: 'Muganga',
      branch: 'Ishami',
      news: 'Amakuru',
      course: 'Isomo',
      video: 'Video',
      page: 'Paji',
    },
    keyboardHint: 'Koresha ↑ ↓ guhitamo · Enter gufungura · Esc gufunga',
  },
  en: {
    placeholder: 'Search medicine, condition, doctor, branch, news, or course...',
    close: 'Close',
    emptyHint: 'Search everything across ISHANGI COMPANY LTD instantly.',
    quickSearches: 'Popular searches',
    noResults: 'No matching results found.',
    noResultsSub: 'Try a medicine name, district, symptom, or course keyword.',
    resultsCount: (n) => (n === 1 ? '1 result' : `${n} results`),
    tabs: {
      all: 'All',
      medicine: 'Medicines',
      doctor: 'Doctors',
      branch: 'Branches',
      news: 'News',
      course: 'Courses',
      video: 'Videos',
      page: 'Pages',
    },
    typeBadge: {
      medicine: 'Medicine',
      doctor: 'Doctor',
      branch: 'Branch',
      news: 'News',
      course: 'Course',
      video: 'Video',
      page: 'Page',
    },
    keyboardHint: 'Use ↑ ↓ to navigate · Enter to open · Esc to close',
  },
  fr: {
    placeholder: 'Rechercher un médicament, médecin, agence, actualité ou formation...',
    close: 'Fermer',
    emptyHint: 'Recherchez instantanément dans tout ISHANGI COMPANY LTD.',
    quickSearches: 'Recherches populaires',
    noResults: 'Aucun résultat trouvé.',
    noResultsSub: 'Essayez un nom de médicament, un district ou une formation.',
    resultsCount: (n) => (n === 1 ? '1 résultat' : `${n} résultats`),
    tabs: {
      all: 'Tout',
      medicine: 'Médicaments',
      doctor: 'Médecins',
      branch: 'Agences',
      news: 'Actualités',
      course: 'Formations',
      video: 'Vidéos',
      page: 'Pages',
    },
    typeBadge: {
      medicine: 'Médicament',
      doctor: 'Médecin',
      branch: 'Agence',
      news: 'Actualité',
      course: 'Formation',
      video: 'Vidéo',
      page: 'Page',
    },
    keyboardHint: 'Utilisez ↑ ↓ pour naviguer · Entrée pour ouvrir · Échap pour fermer',
  },
};

const QUICK_CHIPS = [
  'Sinamoni',
  'Green CPS',
  'Redical',
  'Paracetamol',
  'Ruhango',
  'Rusizi',
  'Gasabo',
  'Gukora Isabune',
  'Omo',
  'Juice',
];

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreEntry(entry: SearchEntry, rawQuery: string): number {
  const q = normalizeText(rawQuery);
  if (!q) return 0;

  const titleNorm = normalizeText(entry.title);
  const subNorm = normalizeText(entry.subtitle);
  const metaNorm = normalizeText(entry.meta || '');
  const kwNorm = normalizeText(entry.keywords);
  const haystack = `${titleNorm} ${subNorm} ${metaNorm} ${kwNorm}`;

  const tokens = q.split(' ').filter(Boolean);
  for (const token of tokens) {
    if (!haystack.includes(token)) return 0;
  }

  let score = 10;
  if (titleNorm === q) score += 100;
  else if (titleNorm.startsWith(q)) score += 60;
  else if (titleNorm.includes(q)) score += 40;

  if (subNorm.includes(q)) score += 18;
  if (metaNorm.includes(q)) score += 12;

  for (const token of tokens) {
    if (titleNorm.includes(token)) score += 10;
    else if (subNorm.includes(token)) score += 4;
  }

  if (entry.type === 'medicine') score += 6;
  if (entry.type === 'branch') score += 4;
  if (entry.type === 'doctor') score += 3;
  return score;
}

function getTypeIcon(type: Exclude<SearchResultType, 'all'>) {
  switch (type) {
    case 'medicine':
      return Pill;
    case 'doctor':
      return Stethoscope;
    case 'branch':
      return MapPin;
    case 'news':
      return Newspaper;
    case 'course':
      return GraduationCap;
    case 'video':
      return Video;
    case 'page':
      return Compass;
  }
}

export function GlobalSearchModal({
  open,
  onClose,
  language,
  currency,
  products,
  categories,
  doctors,
  branches,
  news,
  videos,
  onOpenProduct,
  onOpenNewsSlug,
  onNavigateSection,
  onOpenGroup,
}: GlobalSearchModalProps) {
  const labels = LABELS[language];
  const t = TRANSLATIONS[language];
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchResultType>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setActiveTab('all');
    setSelectedIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const allEntries = useMemo<SearchEntry[]>(() => {
    const catMap = new Map(categories.map((c) => [c.id, getStrictText(c.name, language, true)]));
    const entries: SearchEntry[] = [];

    // 1. Medicines / Products
    for (const p of products) {
      if (p.status === 'draft') continue;
      const name = getStrictText(p.name, language, true) || p.sku;
      const cat = catMap.get(p.categoryId) || '';
      const medicalUse = getStrictText(p.medicalUse, language, true);
      const summary = getStrictText(p.shortSummary, language, true);
      entries.push({
        id: `med-${p.id}`,
        type: 'medicine',
        title: name,
        subtitle: medicalUse || summary || cat,
        meta: p.retailPriceRwf > 0 ? formatMoney(p.retailPriceRwf, currency) : cat,
        image: p.images?.[0] || '',
        keywords: [
          p.name?.rw,
          p.name?.en,
          p.name?.fr,
          p.sku,
          cat,
          p.shortSummary?.rw,
          p.shortSummary?.en,
          p.shortSummary?.fr,
          p.description?.rw,
          p.description?.en,
          p.description?.fr,
          p.medicalUse?.rw,
          p.medicalUse?.en,
          p.medicalUse?.fr,
          p.ingredients?.rw,
          p.ingredients?.en,
          p.ingredients?.fr,
          p.usageInfo?.rw,
          p.usageInfo?.en,
          p.usageInfo?.fr,
          'umuti imiti medicine pharmacie icyo uvura',
        ]
          .filter(Boolean)
          .join(' '),
        onSelect: () => {
          onClose();
          onOpenProduct(p);
        },
      });
    }

    // 2. Doctors
    for (const d of doctors) {
      if (d.status !== 'active') continue;
      const sp = getStrictText(d.specialty, language, true);
      entries.push({
        id: `doc-${d.id}`,
        type: 'doctor',
        title: d.fullName,
        subtitle: sp || getStrictText(d.bio, language, true),
        meta: d.phone,
        image: d.photoUrl || '',
        keywords: [
          d.fullName,
          d.specialty?.rw,
          d.specialty?.en,
          d.specialty?.fr,
          d.bio?.rw,
          d.bio?.en,
          d.bio?.fr,
          d.qualifications,
          d.phone,
          ...(d.services || []),
          'muganga abaganga doctor medecin consultation',
        ]
          .filter(Boolean)
          .join(' '),
        onSelect: () => {
          onClose();
          onNavigateSection('doctors');
        },
      });
    }

    // 3. Branches / Amashami
    for (const b of branches) {
      if (b.status !== 'active') continue;
      entries.push({
        id: `br-${b.id}`,
        type: 'branch',
        title: b.name || b.district,
        subtitle: [b.district, b.province, b.sector].filter(Boolean).join(' · '),
        meta: b.phone,
        keywords: [
          b.name,
          b.locationName,
          b.district,
          b.province,
          b.sector,
          b.addressDescription,
          b.phone,
          (b.phone || '').replace(/\s+/g, ''),
          b.description?.rw,
          b.description?.en,
          b.description?.fr,
          ...(b.services || []),
          'ishami amashami branch location agence telephone',
        ]
          .filter(Boolean)
          .join(' '),
        onSelect: () => {
          onClose();
          onNavigateSection('locations');
        },
      });
    }

    // 4. Courses We Teach
    const courses = [
      {
        id: 'course-soap',
        title: { rw: 'Gukora Isabune', en: 'Soap Making', fr: 'Fabrication de Savon' },
        subtitle: {
          rw: 'Kwiga gupima ibikoresho, kuvanga no gukora isabune ifite isuku n’ubuziranenge.',
          en: 'Step-by-step training on crafting quality hygiene soaps and packaging.',
          fr: 'Formation pratique à la fabrication de savons de qualité et au conditionnement.',
        },
        kw: 'isabune soap savon amahugurwa course training kwiga',
      },
      {
        id: 'course-lotion',
        title: {
          rw: 'Amavuta yo Kwisiga',
          en: 'Body Lotions & Skincare Oils',
          fr: 'Crèmes & Huiles Corporelles',
        },
        subtitle: {
          rw: 'Kwiga gukora amavuta yo kwisiga arinda kandi akoroshya uruhu mu isuku.',
          en: 'Learn to formulate nourishing body lotions and skincare oils safely.',
          fr: 'Apprenez à fabriquer des crèmes et huiles corporelles nourrissantes.',
        },
        kw: 'amavuta kwisiga lotion cream oil skincare uruhu amahugurwa course training',
      },
      {
        id: 'course-omo',
        title: {
          rw: 'Gukora Omo',
          en: 'Detergent (Omo) Making',
          fr: 'Fabrication de Lessive (Omo)',
        },
        subtitle: {
          rw: 'Kwiga gukora isabune y’ifu n’iy’amazi yo kumesa (Omo) ku buryo bw’ubucuruzi.',
          en: 'Practical training on powder and liquid laundry detergent (Omo) production.',
          fr: 'Formation pratique sur la fabrication de lessive en poudre et liquide (Omo).',
        },
        kw: 'omo detergent lessive kumesa ifu amazi amahugurwa course training',
      },
      {
        id: 'course-juice',
        title: {
          rw: 'Gukora Juice',
          en: 'Natural Juice Making',
          fr: 'Fabrication de Jus Naturels',
        },
        subtitle: {
          rw: 'Kwiga gutunganya imitobe y’imbuto z’umwimerere mu isuku n’ubuziranenge.',
          en: 'Hands-on training in preparing, storing, and bottling fresh natural fruit juices.',
          fr: 'Formation pratique à la préparation et mise en bouteille de jus naturels.',
        },
        kw: 'juice umutobe imitobe jus fruit natural amahugurwa course training',
      },
    ];
    for (const c of courses) {
      entries.push({
        id: c.id,
        type: 'course',
        title: c.title[language],
        subtitle: c.subtitle[language],
        meta: t.navTraining,
        keywords: `${c.title.rw} ${c.title.en} ${c.title.fr} ${c.subtitle.rw} ${c.subtitle.en} ${c.kw}`,
        onSelect: () => {
          onClose();
          onNavigateSection('training');
        },
      });
    }

    // 5. News Articles
    for (const post of news) {
      if (post.status !== 'published') continue;
      const slug = getNewsSlug(post);
      entries.push({
        id: `news-${post.id}`,
        type: 'news',
        title: getStrictText(post.title, language, true) || post.category,
        subtitle: getStrictText(post.summary, language, true),
        meta: post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : post.category,
        image: post.imageUrl || '',
        keywords: [
          post.title?.rw,
          post.title?.en,
          post.title?.fr,
          post.summary?.rw,
          post.summary?.en,
          post.summary?.fr,
          post.content?.rw,
          post.content?.en,
          post.content?.fr,
          post.category,
          'amakuru news actualite ishangi',
        ]
          .filter(Boolean)
          .join(' '),
        onSelect: () => {
          onClose();
          onOpenNewsSlug(slug);
        },
      });
    }

    // 6. Videos
    for (const v of videos) {
      if (v.status !== 'published') continue;
      entries.push({
        id: `vid-${v.id}`,
        type: 'video',
        title: getStrictText(v.title, language, true) || v.category,
        subtitle: getStrictText(v.description, language, true),
        meta: v.category,
        image: v.thumbnailUrl || '',
        keywords: [
          v.title?.rw,
          v.title?.en,
          v.title?.fr,
          v.description?.rw,
          v.description?.en,
          v.description?.fr,
          v.category,
          'video amashusho youtube',
        ]
          .filter(Boolean)
          .join(' '),
        onSelect: () => {
          onClose();
          onNavigateSection('news');
        },
      });
    }

    // 7. Site Pages / Quick Navigation
    const pages: Array<{ id: string; section: string; label: string; desc: string; kw: string }> = [
      { id: 'pg-home', section: 'home', label: t.navHome, desc: 'ISHANGI COMPANY LTD', kw: 'home ahabanza accueil' },
      { id: 'pg-about', section: 'about', label: t.navAbout, desc: 'ISHANGI COMPANY LTD', kw: 'about abo turi bo a propos mission vision' },
      { id: 'pg-catalog', section: 'catalog', label: t.navPharmacy, desc: t.heroDoctorCta, kw: 'farumasi pharmacy imiti shop boutique' },
      { id: 'pg-doctors', section: 'doctors', label: t.navDoctors, desc: t.bookAppointment, kw: 'abaganga doctors medecins gahunda appointment' },
      { id: 'pg-training', section: 'training', label: t.navTraining, desc: 'Isabune · Amavuta · Omo · Juice', kw: 'training amahugurwa ibikorwa courses formations' },
      { id: 'pg-certificates', section: 'certificates', label: t.navCertificates, desc: 'ISH-CERT-2026', kw: 'certificates impamyabumenyi verify certificat' },
      { id: 'pg-locations', section: 'locations', label: t.navLocations, desc: 'Ruhango · Rusizi · Gasabo · Huye · Ngororero · Bugesera · Nyamagabe', kw: 'amashami locations branches agences map ikarita' },
      { id: 'pg-wholesale', section: 'wholesale', label: t.navWholesale, desc: 'ISHANGI Wholesale', kw: 'kurangura wholesale gros' },
      { id: 'pg-track', section: 'track', label: t.navTrack, desc: 'ISH-ORD', kw: 'kurikirana track order commande' },
      { id: 'pg-contact', section: 'contact', label: t.navContact, desc: '+250 785 408 252', kw: 'twandikire contact whatsapp telephone email' },
    ];
    for (const pg of pages) {
      entries.push({
        id: pg.id,
        type: 'page',
        title: pg.label,
        subtitle: pg.desc,
        keywords: `${pg.label} ${pg.desc} ${pg.kw}`,
        onSelect: () => {
          onClose();
          onNavigateSection(pg.section);
        },
      });
    }
    entries.push({
      id: 'pg-group',
      type: 'page',
      title: t.navGroup,
      subtitle: 'ISHANGI GROUP',
      keywords: 'group ishangi group radio media',
      onSelect: () => {
        onClose();
        onOpenGroup();
      },
    });

    return entries;
  }, [
    products,
    categories,
    doctors,
    branches,
    news,
    videos,
    language,
    currency,
    t,
    onClose,
    onOpenProduct,
    onOpenNewsSlug,
    onNavigateSection,
    onOpenGroup,
  ]);

  const scoredResults = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    return allEntries
      .map((entry) => ({ entry, score: scoreEntry(entry, trimmed) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.entry);
  }, [allEntries, query]);

  const tabCounts = useMemo(() => {
    const counts: Record<SearchResultType, number> = {
      all: scoredResults.length,
      medicine: 0,
      doctor: 0,
      branch: 0,
      news: 0,
      course: 0,
      video: 0,
      page: 0,
    };
    for (const r of scoredResults) {
      counts[r.type] += 1;
    }
    return counts;
  }, [scoredResults]);

  const visibleResults = useMemo(() => {
    if (activeTab === 'all') return scoredResults.slice(0, 40);
    return scoredResults.filter((r) => r.type === activeTab).slice(0, 40);
  }, [scoredResults, activeTab]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeTab]);

  if (!open) return null;

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (visibleResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % visibleResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + visibleResults.length) % visibleResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      visibleResults[selectedIndex]?.onSelect();
    }
  };

  const tabOrder: SearchResultType[] = ['all', 'medicine', 'doctor', 'branch', 'news', 'course', 'page'];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-[#001631]/70 px-3 sm:px-4 pt-12 sm:pt-20 pb-6"
      role="dialog"
      aria-modal="true"
      aria-label={labels.placeholder}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#b2d9bf] bg-[#e1f3e6] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 bg-[#002F56] border-b border-[#002244]">
          <Search className="w-5 h-5 text-[#fcd34d] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={labels.placeholder}
            className="flex-1 bg-transparent text-white placeholder:text-slate-200 text-sm sm:text-base focus:outline-none min-w-0"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1 rounded-full text-slate-200 hover:text-white hover:bg-[#0d4a6f] cursor-pointer"
              aria-label="Clear"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-[#0d4a6f] text-white text-xs font-semibold hover:bg-[#eda100] hover:text-[#001631] transition-colors shrink-0 cursor-pointer"
          >
            {labels.close}
          </button>
        </div>

        {/* Category Filter Tabs when searching */}
        {query.trim() && scoredResults.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b border-[#b2d9bf] bg-[#d9f0df]">
            {tabOrder.map((tab) => {
              const count = tabCounts[tab];
              if (tab !== 'all' && count === 0) return null;
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#002F56] text-white'
                      : 'bg-[#e1f3e6] text-[#002F56] border border-[#b2d9bf] hover:border-[#002F56]'
                  }`}
                >
                  {labels.tabs[tab]} ({count})
                </button>
              );
            })}
          </div>
        )}

        {/* Results / Quick Suggestions Body */}
        <div className="overflow-y-auto flex-1 p-3 sm:p-4 space-y-2">
          {!query.trim() ? (
            <div className="space-y-4 py-2">
              <p className="text-sm text-[#002F56] font-medium px-1">{labels.emptyHint}</p>
              <div className="space-y-2 px-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#A16207]">
                  {labels.quickSearches}
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setQuery(chip);
                        inputRef.current?.focus();
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#d4ebd9] border border-[#b2d9bf] text-xs font-semibold text-[#002F56] hover:bg-[#002F56] hover:text-white transition-colors cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : visibleResults.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Search className="w-8 h-8 text-[#002F56]/40 mx-auto" />
              <div className="text-sm font-semibold text-[#002F56]">{labels.noResults}</div>
              <p className="text-xs text-[#475569]">{labels.noResultsSub}</p>
            </div>
          ) : (
            <>
              <div className="px-1 text-xs font-semibold text-[#A16207]">
                {labels.resultsCount(visibleResults.length)}
              </div>
              <div className="space-y-1.5">
                {visibleResults.map((item, idx) => {
                  const Icon = getTypeIcon(item.type);
                  const isSelected = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={item.onSelect}
                      className={`w-full flex items-center gap-3 p-2.5 sm:p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#d4ebd9] border-[#002F56]'
                          : 'bg-[#e1f3e6] border-[#b2d9bf] hover:bg-[#d4ebd9]'
                      }`}
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover border border-[#b2d9bf] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-[#002F56] text-[#fcd34d] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#002F56] truncate">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#002F56] text-white shrink-0">
                            {labels.typeBadge[item.type]}
                          </span>
                        </div>
                        {item.subtitle && (
                          <p className="text-xs text-[#334155] line-clamp-1 mt-0.5">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.meta && (
                          <span className="hidden sm:inline font-mono-num text-xs font-bold text-[#A16207]">
                            {item.meta}
                          </span>
                        )}
                        <ArrowRight className="w-4 h-4 text-[#002F56]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer Keyboard Hint */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2 border-t border-[#b2d9bf] bg-[#d9f0df] text-[11px] text-[#002F56] font-medium">
          <span>{labels.keyboardHint}</span>
          <span className="font-mono-num font-semibold text-[#A16207]">ISHANGI Search</span>
        </div>
      </div>
    </div>
  );
}
