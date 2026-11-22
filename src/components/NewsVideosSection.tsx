import { useMemo, useState } from 'react';
import { Calendar, Newspaper, PlayCircle, Search, Video, X } from 'lucide-react';
import type { Language, NewsPost, VideoItem } from '../types.ts';
import {
  getStrictText,
  localizeNewsCategory,
  localizeVideoCategory,
  TRANSLATIONS,
} from '../i18n.ts';

interface NewsVideosSectionProps {
  videos: VideoItem[];
  news: NewsPost[];
  language: Language;
  embedded?: boolean;
  onOpenFullNews?: () => void;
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
}: NewsVideosSectionProps) {
  const t = TRANSLATIONS[language];
  const copy = COPY[language];
  const [search, setSearch] = useState('');
  const [videoCat, setVideoCat] = useState('all');
  const [playingVideo, setPlayingVideo] = useState<VideoItem | null>(null);
  const [readingPost, setReadingPost] = useState<NewsPost | null>(null);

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
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#112419]">{t.newsVideosTitle}</h2>
          <p className="text-sm sm:text-base text-[#4C6255] mt-2 max-w-2xl">{t.newsVideosSubtitle}</p>
        </div>
        {embedded && onOpenFullNews && (
          <button
            type="button"
            onClick={onOpenFullNews}
            className="text-sm font-semibold text-[#0284C7] hover:text-[#14532D] transition-colors self-start md:self-auto"
          >
            {copy.viewAll}
          </button>
        )}
      </div>

      {!embedded && (
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4 space-y-3">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD8CE] text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {VIDEO_CATEGORY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setVideoCat(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  videoCat === key
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-white text-[#364A3E] border-[#DCE6DF] hover:border-[#14532D]'
                }`}
              >
                {localizeVideoCategory(key, language)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Unlimited Videos Grid */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-semibold text-[#112419]">
          <Video className="w-5 h-5 text-[#14532D]" />
          <span>{t.videoStoriesTitle}</span>
        </div>

        {filteredVideos.length === 0 ? (
          <div className="bg-white border border-[#DCE6DF] rounded-xl p-8 text-center text-sm text-[#4C6255]">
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
                  className="bg-white border border-[#DCE6DF] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                >
                  <button
                    type="button"
                    onClick={() => setPlayingVideo(vid)}
                    className="relative aspect-video w-full bg-[#112419] overflow-hidden group text-left"
                  >
                    <img
                      src={vid.thumbnailUrl || '/src/assets/images/hero_botanical_wellness_1795306366749.jpg'}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <PlayCircle className="w-12 h-12 text-white drop-shadow-md group-hover:scale-110 transition-transform" />
                    </div>
                  </button>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-xs text-[#0284C7] font-medium mb-1.5">
                      <span>{localizeVideoCategory(vid.category, language)}</span>
                      <span className="font-mono-num text-[#5B7063]">{vid.publishedAt}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#112419] mb-2">{title}</h3>
                    <p className="text-sm text-[#4C6255] line-clamp-2 flex-1">{desc}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Healthcare News Grid */}
      {filteredNews.length > 0 && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center gap-2 text-lg font-semibold text-[#112419]">
            <Newspaper className="w-5 h-5 text-[#0284C7]" />
            <span>{copy.newsHeading}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredNews.map((post) => {
              const title = getStrictText(post.title, language, true);
              const summary = getStrictText(post.summary, language);
              return (
                <article
                  key={post.id}
                  className="bg-white border border-[#DCE6DF] rounded-xl overflow-hidden flex flex-col"
                >
                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover bg-[#F3F6F4]"
                    />
                  )}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-xs text-[#4C6255] mb-1.5">
                      <span className="font-semibold text-[#14532D]">
                        {localizeNewsCategory(post.category, language)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Calendar className="w-3 h-3" />
                        {post.publishedAt}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#112419] mb-2">{title}</h3>
                    <p className="text-sm text-[#4C6255] line-clamp-3 flex-1 mb-4">{summary}</p>
                    <button
                      type="button"
                      onClick={() => setReadingPost(post)}
                      className="text-xs font-semibold text-[#0284C7] hover:underline self-start"
                    >
                      {copy.readMore}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-3 border-b border-[#DCE6DF] flex items-center justify-between">
              <h3 className="font-semibold text-[#112419] text-sm sm:text-base">
                {getStrictText(playingVideo.title, language, true)}
              </h3>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-1.5 rounded-lg hover:bg-[#F3F6F4]"
                aria-label={t.closeLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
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
                  <p className="text-sm">{copy.externalLabel}</p>
                  <a
                    href={playingVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    {copy.openLink}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* News Article Modal */}
      {readingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-[#E6EDE8] pb-3">
              <div>
                <div className="text-xs font-semibold text-[#0284C7] mb-1">
                  {localizeNewsCategory(readingPost.category, language)} · {readingPost.publishedAt}
                </div>
                <h3 className="text-xl font-semibold text-[#112419]">
                  {getStrictText(readingPost.title, language, true)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReadingPost(null)}
                className="p-1.5 rounded-lg hover:bg-[#F3F6F4]"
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
                className="w-full h-56 object-cover rounded-lg bg-[#F3F6F4]"
              />
            )}
            <p className="text-sm sm:text-base text-[#364A3E] leading-relaxed whitespace-pre-line">
              {getStrictText(readingPost.content, language)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
