import { useEffect, useMemo, useState } from 'react';
import { Calendar, PlayCircle, Search, X } from 'lucide-react';
import type { Language, NewsPost, VideoItem } from '../types.ts';
import {
  getStrictText,
  localizeNewsCategory,
  localizeVideoCategory,
  TRANSLATIONS,
} from '../i18n.ts';
import { findNewsBySlugOrId, getNewsSlug } from '../lib/seoShared.ts';
import { PAGE_SUMMARIES } from '../lib/pageSummaries.ts';
import { PageSummaryBanner } from './PageSummaryBanner.tsx';

interface NewsVideosSectionProps {
  videos: VideoItem[];
  news: NewsPost[];
  language: Language;
  embedded?: boolean;
  onOpenFullNews?: () => void;
  activeNewsSlug?: string | null;
  onOpenNewsSlug?: (slug: string) => void;
  onCloseNewsSlug?: () => void;
}

const VIDEO_CATEGORY_KEYS = [
  'all',
  'healthcare_education',
  'medicine_info',
  'doctor_interview',
  'medical_advice',
  'herbal_info',
  'company_activity',
] as const;

const COPY: Record<
  Language,
  {
    viewAll: string;
    searchPlaceholder: string;
    emptyVideos: string;
    newsHeading: string;
    readMore: string;
    externalLabel: string;
    openLink: string;
  }
> = {
  rw: {
    viewAll: 'Reba amakuru n’amashusho yose →',
    searchPlaceholder: 'Shakisha inyigisho, amakuru cyangwa amashusho...',
    emptyVideos: 'Nta mashusho ahuye n’ibyo ushakisha.',
    newsHeading: 'Amakuru & Inyandiko z’Ubuzima',
    readMore: 'Soma inkuru yose →',
    externalLabel: 'Umuyoboro w’amashusho uri hanze:',
    openLink: 'Fungura Amashusho',
  },
  en: {
    viewAll: 'View all news & videos →',
    searchPlaceholder: 'Search videos and healthcare news...',
    emptyVideos: 'No videos match your selection.',
    newsHeading: 'Healthcare News & Updates',
    readMore: 'Read full update →',
    externalLabel: 'External video resource:',
    openLink: 'Open Video Link',
  },
  fr: {
    viewAll: 'Voir toutes les actualités et vidéos →',
    searchPlaceholder: 'Rechercher des vidéos et actualités santé...',
    emptyVideos: 'Aucune vidéo ne correspond à votre recherche.',
    newsHeading: 'Actualités & Articles Santé',
    readMore: 'Lire l’article complet →',
    externalLabel: 'Ressource vidéo externe :',
    openLink: 'Ouvrir le Lien Vidéo',
  },
};

export function resolveVideoEmbed(
  url: string,
  sourceType: VideoItem['sourceType']
): {
  kind: 'iframe' | 'video';
  src: string;
} | null {
  if (!url) return null;
  if (sourceType === 'upload' || url.startsWith('/uploads/videos/') || /\.(mp4|webm)$/i.test(url)) {
    return { kind: 'video', src: url };
  }
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return { kind: 'iframe', src: url };
      const v = parsed.searchParams.get('v');
      if (v) return { kind: 'iframe', src: `https://www.youtube.com/embed/${v}` };
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
    }
    if (parsed.hostname.includes('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).pop();
      if (id) return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
    }
  } catch {
    return null;
  }
  return null;
}

export function NewsVideosSection({
  videos,
  news,
  language,
  embedded = false,
  onOpenFullNews,
  activeNewsSlug,
  onOpenNewsSlug,
  onCloseNewsSlug,
}: NewsVideosSectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [search, setSearch] = useState('');
  const [videoCat, setVideoCat] = useState('all');
  const [playingVideo, setPlayingVideo] = useState<VideoItem | null>(null);
  const [readingPost, setReadingPost] = useState<NewsPost | null>(null);
  const [failedThumbnails, setFailedThumbnails] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!activeNewsSlug) {
      return;
    }
    const matched = findNewsBySlugOrId(news, activeNewsSlug);
    if (matched) {
      setReadingPost(matched);
    }
  }, [activeNewsSlug, news]);

  const openPost = (post: NewsPost) => {
    setReadingPost(post);
    if (onOpenNewsSlug) {
      onOpenNewsSlug(getNewsSlug(post));
    }
  };

  const closePost = () => {
    setReadingPost(null);
    if (onCloseNewsSlug) {
      onCloseNewsSlug();
    }
  };

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = videos.filter((v) => {
      if (videoCat !== 'all' && v.category !== videoCat) return false;
      if (q) {
        const hay = `${v.title[language] || ''} ${v.description[language] || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return embedded ? list.slice(0, 3) : list;
  }, [videos, videoCat, search, embedded, language]);

  const filteredNews = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = news.filter((n) => {
      if (!q) return true;
      return `${n.title[language] || ''} ${n.summary[language] || ''}`.toLowerCase().includes(q);
    });
    return embedded ? list.slice(0, 3) : list;
  }, [news, search, embedded, language]);

  const activePlayer = playingVideo ? resolveVideoEmbed(playingVideo.videoUrl, playingVideo.sourceType) : null;

  return (
    <div className="space-y-4 text-[#002F56]">
      {embedded ? (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#002F56]">{t.newsVideosTitle}</h2>
            <p className="text-sm sm:text-base text-[#475569] mt-1.5 max-w-2xl">{t.newsVideosSubtitle}</p>
          </div>
          {onOpenFullNews && (
            <button
              type="button"
              onClick={onOpenFullNews}
              className="text-sm font-semibold text-[#A16207] hover:text-[#00447B] transition-colors self-start md:self-auto whitespace-nowrap"
            >
              {copy.viewAll}
            </button>
          )}
        </div>
      ) : (
        <PageSummaryBanner
          eyebrow={t.navNews}
          title={t.newsVideosTitle}
          summary={PAGE_SUMMARIES[language].news.summary}
          bullets={PAGE_SUMMARIES[language].news.bullets}
        />
      )}

      {!embedded && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#002F56] placeholder:text-slate-400 focus:outline-none focus:border-[#002F56]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {VIDEO_CATEGORY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setVideoCat(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap ${
                  videoCat === key
                    ? 'bg-[#002F56] text-white border-[#002F56]'
                    : 'bg-[#F8FAFC] text-[#475569] border-slate-200 hover:border-[#002F56] hover:text-[#002F56]'
                }`}
              >
                {localizeVideoCategory(key, language)}
              </button>
            ))}
          </div>
        </div>
      )}

      {(filteredVideos.length > 0 || !embedded) && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#002F56]">{t.videoStoriesTitle}</h3>

          {filteredVideos.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-[#475569]">
              {copy.emptyVideos}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((vid) => {
                const title = getStrictText(vid.title, language, true);
                const desc = getStrictText(vid.description, language);
                return (
                  <article
                    key={vid.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-[#002F56]/40 hover:shadow-md transition-all"
                  >
                    {vid.thumbnailUrl && !failedThumbnails[vid.id] ? (
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(vid)}
                        className="relative aspect-video w-full bg-[#F1F5F9] overflow-hidden group text-left"
                      >
                        <img
                          src={vid.thumbnailUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedThumbnails((prev) => ({ ...prev, [vid.id]: true }))}
                          className="w-full h-full object-cover opacity-100 group-hover:scale-[1.02] transition-transform duration-200"
                        />
                        <div className="absolute inset-0 bg-[#001631]/40 flex items-center justify-center">
                          <PlayCircle className="w-12 h-12 text-[#EDA100] bg-[#001631]/90 rounded-full p-1" />
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(vid)}
                        className="w-full px-5 py-4 bg-[#F1F5F9] border-b border-slate-200 flex items-center justify-between gap-3 group text-left hover:bg-[#F8FAFC] transition-colors"
                      >
                        <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#002F56]">
                          <PlayCircle className="w-6 h-6 shrink-0 text-[#002F56]" />
                          <span>{localizeVideoCategory(vid.category, language)}</span>
                        </span>
                        <span className="text-xs font-mono-num text-[#475569]">{vid.publishedAt}</span>
                      </button>
                    )}
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between text-xs text-[#A16207] font-medium mb-1.5">
                        <span>{localizeVideoCategory(vid.category, language)}</span>
                        <span className="font-mono-num text-[#475569]">{vid.publishedAt}</span>
                      </div>
                      <h4 className="text-base font-semibold text-[#002F56] mb-2">{title}</h4>
                      <p className="text-sm text-[#475569] line-clamp-2 flex-1">{desc}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {filteredNews.length > 0 && (
        <div className="space-y-4 pt-2">
          <h3 className="text-lg font-semibold text-[#002F56]">{copy.newsHeading}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredNews.map((post) => {
              const title = getStrictText(post.title, language, true);
              const summary = getStrictText(post.summary, language);
              return (
                <article
                  key={post.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-[#002F56]/40 hover:shadow-md transition-all"
                >
                  {post.imageUrl && !failedThumbnails[post.id] && (
                    <img
                      src={post.imageUrl}
                      alt={title}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedThumbnails((prev) => ({ ...prev, [post.id]: true }))}
                      className="w-full h-44 object-cover bg-[#F1F5F9] border-b border-slate-200"
                    />
                  )}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-xs text-[#475569] mb-2">
                      <span className="font-medium text-[#A16207]">
                        {localizeNewsCategory(post.category, language)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Calendar className="w-3 h-3" />
                        {post.publishedAt}
                      </span>
                    </div>
                    <h4 className="text-base font-semibold text-[#002F56] mb-2">{title}</h4>
                    <p className="text-sm text-[#475569] line-clamp-3 flex-1 mb-4">{summary}</p>
                    <a
                      href={`/news/${encodeURIComponent(getNewsSlug(post))}`}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          openPost(post);
                        }
                      }}
                      className="text-xs font-semibold text-[#A16207] hover:text-[#00447B] self-start"
                    >
                      {copy.readMore}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {playingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/75 backdrop-blur-xs p-4">
          <div className="bg-[#001631] rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-white/15">
            <div className="px-5 py-3.5 border-b border-white/15 flex items-center justify-between bg-[#002F56]">
              <h3 className="font-semibold text-white text-sm sm:text-base">
                {getStrictText(playingVideo.title, language, true)}
              </h3>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-200 hover:text-white"
                aria-label={t.closeLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-[#001631]">
              {activePlayer?.kind === 'video' ? (
                <video src={activePlayer.src} controls autoPlay className="w-full h-full" />
              ) : activePlayer?.kind === 'iframe' ? (
                <iframe
                  src={activePlayer.src}
                  title={getStrictText(playingVideo.title, language, true)}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-white p-6 text-center space-y-3">
                  <p className="text-sm text-slate-200">{copy.externalLabel}</p>
                  <a
                    href={playingVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-full bg-[#EDA100] text-[#001631] text-xs font-semibold hover:bg-[#FCD34D]"
                  >
                    {copy.openLink}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {readingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001631]/65 backdrop-blur-xs p-4">
          <div className="bg-white text-[#002F56] rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 border border-slate-200 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-semibold text-[#A16207] mb-1">
                  {localizeNewsCategory(readingPost.category, language)} ·{' '}
                  <span className="font-mono-num">{readingPost.publishedAt}</span>
                </div>
                <h3 className="text-xl font-semibold text-[#002F56]">
                  {getStrictText(readingPost.title, language, true)}
                </h3>
              </div>
              <button
                type="button"
                onClick={closePost}
                className="p-1.5 rounded-full hover:bg-[#F1F5F9] text-[#475569] hover:text-[#002F56]"
                aria-label={t.closeLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {readingPost.imageUrl && (
              <img
                src={readingPost.imageUrl}
                alt={getStrictText(readingPost.title, language, true)}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover rounded-xl bg-[#F1F5F9]"
              />
            )}
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed whitespace-pre-line">
              {getStrictText(readingPost.content, language)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
