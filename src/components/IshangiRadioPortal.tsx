import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  MessageCircle,
  Pause,
  Phone,
  Play,
  Radio,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  Branch,
  GroupMediaProgram,
  Language,
  NewsPost,
  SiteContent,
  VideoItem,
} from '../types.ts';
import { buildWhatsAppUrl, getStrictText } from '../i18n.ts';

interface IshangiRadioPortalProps {
  siteContent: SiteContent;
  branches: Branch[];
  publishedMedia: GroupMediaProgram[];
  videos: VideoItem[];
  news: NewsPost[];
  language: Language;
  onOpenNews: (post: NewsPost) => void;
  onOpenVideo: (payload: { title: string; url: string }) => void;
  initialChannel?: 'radio' | 'tv';
}

interface ChannelRow {
  id: string;
  number: string;
  name: string;
  kind: 'radio' | 'tv';
  schedule: string;
  subtitle: string;
  url: string;
  host?: string;
}

type GuideTab = 'live' | 'ondemand' | 'schedule' | 'news';

function toEmbedUrl(url: string): string | null {
  if (!url) return null;
  if (url.includes('youtube.com/embed/') || url.includes('player.vimeo.com/')) return url;
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return null;
}

function isAudioStreamUrl(url: string): boolean {
  const lower = (url || '').toLowerCase();
  return (
    lower.endsWith('.mp3') ||
    lower.endsWith('.aac') ||
    lower.endsWith('.ogg') ||
    lower.endsWith('.m3u8') ||
    lower.includes('icecast') ||
    lower.includes('shoutcast') ||
    lower.includes('/stream') ||
    lower.includes('radio')
  );
}

const COPY: Record<
  Language,
  {
    tabLive: string;
    tabOnDemand: string;
    tabSchedule: string;
    tabNews: string;
    channelsHeading: string;
    liveTag: string;
    standbyTag: string;
    playBtn: string;
    pauseBtn: string;
    watchBtn: string;
    listenBtn: string;
    guideHeading: string;
    colCh: string;
    colChannel: string;
    colShow: string;
    colTime: string;
    colAction: string;
    onDemandHeading: string;
    allCategories: string;
    noVideos: string;
    noSchedule: string;
    recentPosts: string;
    noNews: string;
    studioContact: string;
    regionalLines: string;
    call: string;
    whatsapp: string;
    radioStandby: string;
    tvStandby: string;
    streamError: string;
    hostedBy: string;
  }
> = {
  rw: {
    tabLive: 'Live TV & Radio',
    tabOnDemand: 'Videwo & Ibiganiro',
    tabSchedule: 'Gahunda',
    tabNews: 'Amakuru',
    channelsHeading: 'Imiyoboro',
    liveTag: 'LIVE',
    standbyTag: 'ONLINE',
    playBtn: 'Umva Live',
    pauseBtn: 'Hagarika',
    watchBtn: 'Reba',
    listenBtn: 'Umva',
    guideHeading: 'Urutonde rw’Imiyoboro na Gahunda',
    colCh: 'Ch',
    colChannel: 'Umuyoboro',
    colShow: 'Ikiganiro',
    colTime: 'Amasaha',
    colAction: 'Kureba',
    onDemandHeading: 'Videwo n’Ibiganiro Byafashwe',
    allCategories: 'Byose',
    noVideos: 'Nta videwo cyangwa ibiganiro byafashwe birashyirwaho.',
    noSchedule: 'Gahunda y’ibiganiro ntirashyirwaho.',
    recentPosts: 'Amakuru Mashya',
    noNews: 'Nta makuru arashyirwaho.',
    studioContact: 'Twandikire / Studio',
    regionalLines: 'Nimero z’Amashami',
    call: 'Hamagara',
    whatsapp: 'WhatsApp',
    radioStandby: 'Aderesi ya Radio stream izatangira gukina hano yamara gushyirwa muri Admin.',
    tvStandby: 'Aderesi ya TV live izagaragara hano yamara gushyirwa muri Admin.',
    streamError: 'Umuyoboro w’amajwi ntubashije gufunguka ubu.',
    hostedBy: 'Ukora ikiganiro:',
  },
  en: {
    tabLive: 'Live TV & Radio',
    tabOnDemand: 'On Demand',
    tabSchedule: 'TV Guide',
    tabNews: 'News',
    channelsHeading: 'Channels',
    liveTag: 'LIVE',
    standbyTag: 'ONLINE',
    playBtn: 'Listen Live',
    pauseBtn: 'Pause',
    watchBtn: 'Watch',
    listenBtn: 'Listen',
    guideHeading: 'Channel & Program Guide',
    colCh: 'Ch',
    colChannel: 'Channel',
    colShow: 'Program',
    colTime: 'Schedule',
    colAction: 'Action',
    onDemandHeading: 'On Demand Videos & Shows',
    allCategories: 'All',
    noVideos: 'No recorded videos or shows have been published yet.',
    noSchedule: 'Program schedule has not been published yet.',
    recentPosts: 'Recent Posts',
    noNews: 'No articles published yet.',
    studioContact: 'Studio Desk',
    regionalLines: 'Branch Phone Lines',
    call: 'Call',
    whatsapp: 'WhatsApp',
    radioStandby: 'Live audio plays here once a Radio stream URL is saved in Admin.',
    tvStandby: 'Live video plays here once a TV stream URL is saved in Admin.',
    streamError: 'Could not load audio stream right now.',
    hostedBy: 'Host:',
  },
  fr: {
    tabLive: 'TV & Radio en Direct',
    tabOnDemand: 'À la Demande',
    tabSchedule: 'Guide TV',
    tabNews: 'Actualités',
    channelsHeading: 'Chaînes',
    liveTag: 'DIRECT',
    standbyTag: 'EN LIGNE',
    playBtn: 'Écouter',
    pauseBtn: 'Pause',
    watchBtn: 'Voir',
    listenBtn: 'Écouter',
    guideHeading: 'Guide des Chaînes et Programmes',
    colCh: 'Ch',
    colChannel: 'Chaîne',
    colShow: 'Émission',
    colTime: 'Horaire',
    colAction: 'Action',
    onDemandHeading: 'Vidéos et Émissions à la Demande',
    allCategories: 'Tout',
    noVideos: 'Aucune vidéo ou émission enregistrée pour le moment.',
    noSchedule: 'La grille des programmes n’est pas encore publiée.',
    recentPosts: 'Articles Récents',
    noNews: 'Aucun article publié pour le moment.',
    studioContact: 'Contact Studio',
    regionalLines: 'Lignes des Antennes',
    call: 'Appeler',
    whatsapp: 'WhatsApp',
    radioStandby: 'Le flux audio sera diffusé ici dès que l’URL Radio est ajoutée dans Admin.',
    tvStandby: 'Le flux vidéo sera diffusé ici dès que l’URL TV est ajoutée dans Admin.',
    streamError: 'Impossible de charger le flux audio.',
    hostedBy: 'Animateur :',
  },
};

export function IshangiRadioPortal({
  siteContent,
  branches,
  publishedMedia,
  videos,
  news,
  language,
  onOpenNews,
  onOpenVideo,
  initialChannel = 'radio',
}: IshangiRadioPortalProps) {
  const copy = COPY[language];
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [activeTab, setActiveTab] = useState<GuideTab>('live');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [audioError, setAudioError] = useState('');

  const radioUrl = (siteContent.radioStreamUrl || '').trim();
  const tvUrl = (siteContent.tvStreamUrl || '').trim();

  const channels: ChannelRow[] = useMemo(() => {
    const list: ChannelRow[] = [
      {
        id: 'radio',
        number: '01',
        name: 'ISHANGI Radio',
        kind: 'radio',
        schedule: '24/7',
        subtitle:
          language === 'rw'
            ? 'Amakuru, ubuzima n’imiziki'
            : language === 'fr'
              ? 'Actualités, santé et musique'
              : 'News, health & music',
        url: radioUrl,
      },
      {
        id: 'tv',
        number: '02',
        name: 'ISHANGI TV',
        kind: 'tv',
        schedule: '24/7',
        subtitle:
          language === 'rw'
            ? 'Amashusho ya ISHANGI GROUP'
            : language === 'fr'
              ? 'Chaîne TV ISHANGI GROUP'
              : 'ISHANGI GROUP Television',
        url: tvUrl,
      },
    ];

    publishedMedia.forEach((prog, idx) => {
      list.push({
        id: prog.id,
        number: String(idx + 3).padStart(2, '0'),
        name: getStrictText(prog.title, language, true),
        kind: prog.kind === 'tv' ? 'tv' : 'radio',
        schedule: prog.scheduleDayTime || prog.kind.toUpperCase(),
        subtitle: getStrictText(prog.description, language),
        url: (prog.streamOrVideoUrl || '').trim(),
        host: prog.hostName || '',
      });
    });

    return list;
  }, [radioUrl, tvUrl, publishedMedia, language]);

  const [activeChannelId, setActiveChannelId] = useState<string>(initialChannel);

  useEffect(() => {
    setActiveChannelId(initialChannel);
    setActiveTab('live');
  }, [initialChannel]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) || channels[0],
    [channels, activeChannelId]
  );

  const activeEmbed = activeChannel?.url ? toEmbedUrl(activeChannel.url) : null;
  const activeDirectAudio =
    activeChannel?.url &&
    !activeEmbed &&
    (activeChannel.kind === 'radio' || isAudioStreamUrl(activeChannel.url))
      ? activeChannel.url
      : '';
  const activeDirectVideo =
    activeChannel?.url && !activeEmbed && !activeDirectAudio ? activeChannel.url : '';

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    setAudioError('');
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      if (activeDirectAudio) {
        audioRef.current.load();
      }
    }
  }, [activeDirectAudio]);

  const togglePlay = async () => {
    if (!activeDirectAudio || !audioRef.current) return;
    setAudioError('');
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    try {
      await audioRef.current.play();
      setIsPlaying(true);
    } catch {
      setAudioError(copy.streamError);
      setIsPlaying(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    videos.forEach((v) => {
      if (v.category) set.add(v.category);
    });
    return ['all', ...Array.from(set)];
  }, [videos]);

  const filteredVideos = useMemo(() => {
    if (selectedCategory === 'all') return videos;
    return videos.filter((v) => v.category === selectedCategory);
  }, [videos, selectedCategory]);

  const activeBranches = useMemo(
    () =>
      branches
        .filter((b) => b.status !== 'inactive' && b.phone?.trim())
        .slice()
        .sort((a, b) => (a.isHeadquarters === b.isHeadquarters ? 0 : a.isHeadquarters ? -1 : 1)),
    [branches]
  );

  const cleanBranchName = (b: Branch) =>
    (b.locationName || b.district || b.name)
      .replace(/^ISHANGI\s*(COMPANY\s*LTD)?\s*(Head Office)?\s*[—–-]\s*/i, '')
      .replace(/\s*Headquarters$/i, '')
      .trim();

  const selectChannel = (id: string) => {
    setActiveChannelId(id);
    setActiveTab('live');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5 font-sans"
    >
      <audio
        ref={audioRef}
        src={activeDirectAudio || undefined}
        preload="none"
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          if (activeDirectAudio && isPlaying) {
            setIsPlaying(false);
            setAudioError(copy.streamError);
          }
        }}
      />

      {/* BROADCAST STAGE + VERTICAL CHANNEL GUIDE (ISHANGI NAVY/GOLD COLORS) */}
      <div className="bg-[#0038a8] text-white border border-[#083082] rounded-md overflow-hidden shadow-md">
        {/* Navigation strip with sliding active tab underline */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 bg-[#041b4d] border-b border-white/15">
          <div className="flex items-center gap-0 overflow-x-auto">
            {(
              [
                { id: 'live', label: copy.tabLive },
                { id: 'schedule', label: copy.tabSchedule },
                { id: 'ondemand', label: copy.tabOnDemand },
                { id: 'news', label: copy.tabNews },
              ] as Array<{ id: GuideTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id ? 'text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <motion.span
                    layoutId="radioActiveTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#f59e0b]"
                  />
                )}
              </button>
            ))}
          </div>

          <a
            href={`tel:${siteContent.phone.replace(/[^\d+]/g, '')}`}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-num text-[#fbbf24] hover:underline py-2"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{siteContent.phone}</span>
          </a>
        </div>

        {/* Split: Player (8 cols) + Channel Guide (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Player Screen */}
          <div className="lg:col-span-8 bg-[#031233] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/15">
            <div className="aspect-video w-full bg-[#031233] overflow-hidden relative">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeChannel.id}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.01 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="w-full h-full flex items-center justify-center"
                >
                  {activeEmbed ? (
                    <iframe
                      src={activeEmbed}
                      title={activeChannel.name}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : activeDirectVideo ? (
                    <video controls className="w-full h-full" src={activeDirectVideo} />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center px-6 py-8 text-center bg-[#06266b]">
                      <motion.div
                        animate={{ scale: isPlaying ? [1, 1.08, 1] : 1 }}
                        transition={{ duration: 1.6, repeat: isPlaying ? Infinity : 0, ease: 'easeInOut' }}
                        className="w-12 h-12 flex items-center justify-center border border-[#f59e0b]/60 bg-[#0038a8] rounded-md mb-3 text-[#f59e0b]"
                      >
                        {activeChannel.kind === 'tv' ? (
                          <Tv className="w-6 h-6" />
                        ) : (
                          <Radio className="w-6 h-6" />
                        )}
                      </motion.div>
                      <div className="text-[11px] font-mono-num font-bold uppercase tracking-widest text-[#fbbf24]">
                        CH {activeChannel.number} · {activeChannel.schedule}
                      </div>
                      <h1 className="text-xl sm:text-2xl font-bold text-white mt-1">
                        {activeChannel.name}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-200 mt-1.5 max-w-md">
                        {activeChannel.url
                          ? activeChannel.subtitle
                          : activeChannel.kind === 'tv'
                            ? copy.tvStandby
                            : copy.radioStandby}
                      </p>

                      {activeDirectAudio && (
                        <motion.button
                          type="button"
                          whileHover={{ y: -1, scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={togglePlay}
                          className="mt-4 inline-flex items-center gap-2 bg-[#f59e0b] text-[#041b4d] hover:bg-[#fbbf24] px-5 py-2 rounded-sm text-sm font-bold cursor-pointer"
                        >
                          {isPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current" />
                          )}
                          <span>{isPlaying ? copy.pauseBtn : copy.playBtn}</span>
                        </motion.button>
                      )}

                      {audioError && <p className="text-xs text-[#fbbf24] mt-2">{audioError}</p>}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Player Info & Audio Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#083082] border-t border-white/15">
              <div className="min-w-0 flex items-center gap-2.5">
                <span
                  className={`shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm ${
                    activeChannel.url
                      ? 'bg-[#f59e0b] text-[#041b4d]'
                      : 'bg-white/15 text-slate-100'
                  }`}
                >
                  {activeChannel.url ? copy.liveTag : copy.standbyTag}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {activeChannel.number} — {activeChannel.name}
                  </div>
                  {activeChannel.host && (
                    <div className="text-[11px] text-slate-200 truncate">
                      {copy.hostedBy} {activeChannel.host}
                    </div>
                  )}
                </div>
              </div>

              {activeDirectAudio && (
                <div className="flex items-center gap-2.5 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={togglePlay}
                    className="inline-flex items-center gap-1.5 bg-[#f59e0b] text-[#041b4d] hover:bg-[#fbbf24] px-3 py-1 rounded-sm text-xs font-bold cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span>{isPlaying ? copy.pauseBtn : copy.playBtn}</span>
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    aria-label="Mute"
                    className="text-slate-100 hover:text-[#fbbf24] cursor-pointer"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      if (v > 0 && isMuted) setIsMuted(false);
                    }}
                    className="w-16 sm:w-20 accent-[#f59e0b] cursor-pointer"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Vertical Channel Guide */}
          <div className="lg:col-span-4 flex flex-col bg-[#0038a8]">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/15 bg-[#083082]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                {copy.channelsHeading}
              </span>
              <span className="text-[11px] font-mono-num text-slate-200">
                {channels.length}
              </span>
            </div>

            <div className="divide-y divide-white/12 overflow-y-auto max-h-[380px] lg:max-h-[430px]">
              {channels.map((ch, idx) => {
                const isSelected = ch.id === activeChannel.id;
                return (
                  <motion.button
                    key={ch.id}
                    type="button"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04, duration: 0.25 }}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => selectChannel(ch.id)}
                    className={`w-full text-left flex items-center gap-3 px-3.5 py-3 transition-colors cursor-pointer border-l-4 ${
                      isSelected
                        ? 'bg-[#004cd1] border-[#f59e0b] text-white'
                        : 'border-transparent hover:bg-white/[0.06] text-slate-100'
                    }`}
                  >
                    <span className="font-mono-num text-xs font-bold text-[#fbbf24] w-6 shrink-0">
                      {ch.number}
                    </span>
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-sm border ${
                        isSelected
                          ? 'bg-[#f59e0b] border-[#f59e0b] text-[#041b4d]'
                          : 'bg-[#083082] border-white/20 text-slate-100'
                      }`}
                    >
                      {ch.kind === 'tv' ? (
                        <Tv className="w-4 h-4" />
                      ) : (
                        <Radio className="w-4 h-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold truncate">{ch.name}</span>
                      <span className="block text-[11px] text-slate-300 truncate">
                        {ch.schedule} · {ch.subtitle}
                      </span>
                    </span>
                    {ch.url && (
                      <motion.span
                        animate={{ opacity: [1, 0.35, 1] }}
                        transition={{ duration: 1.4, repeat: Infinity }}
                        className="shrink-0 w-2 h-2 rounded-full bg-[#f59e0b]"
                        title="Live"
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2-COLUMN EDITORIAL CONTENT & SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <AnimatePresence mode="wait">
            {(activeTab === 'live' || activeTab === 'schedule') && (
              <motion.section
                key={`schedule-${activeTab}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="bg-white border border-[#cbd8ef] rounded-sm overflow-hidden shadow-xs"
              >
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#e8f0fe]/70 border-b border-[#cbd8ef]">
                  <h2 className="text-sm font-bold text-[#0038a8] flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#0038a8]" />
                    <span>{copy.guideHeading}</span>
                  </h2>
                </div>

                {channels.length === 0 ? (
                  <p className="p-4 text-sm text-[#475569]">{copy.noSchedule}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#cbd8ef] bg-[#f4f7fc] text-xs font-semibold text-[#475569]">
                          <th className="py-2.5 px-3 w-12">{copy.colCh}</th>
                          <th className="py-2.5 px-3">{copy.colChannel}</th>
                          <th className="py-2.5 px-3 hidden sm:table-cell">{copy.colShow}</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">{copy.colTime}</th>
                          <th className="py-2.5 px-3 text-right">{copy.colAction}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#cbd8ef]/80">
                        {channels.map((ch) => (
                          <tr
                            key={ch.id}
                            className={`transition-colors hover:bg-[#e8f0fe]/45 ${
                              ch.id === activeChannel.id ? 'bg-[#e8f0fe]/35' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#475569]">
                              {ch.number}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-[#0038a8]">
                              {ch.name}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#475569] hidden sm:table-cell max-w-[240px] truncate">
                              {ch.subtitle}
                            </td>
                            <td className="py-2.5 px-3 font-mono-num text-xs text-[#0038a8] whitespace-nowrap">
                              {ch.schedule}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                onClick={() => {
                                  selectChannel(ch.id);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="inline-flex items-center gap-1 border border-[#0038a8] px-2.5 py-1 text-xs font-semibold text-[#0038a8] rounded-sm hover:bg-[#0038a8] hover:text-white transition-colors cursor-pointer"
                              >
                                <Play className="w-3 h-3" />
                                <span>{ch.kind === 'tv' ? copy.watchBtn : copy.listenBtn}</span>
                              </motion.button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {(activeTab === 'live' || activeTab === 'ondemand') && (
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.05 }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0038a8] pb-2">
                <h2 className="text-base font-bold text-[#0038a8]">{copy.onDemandHeading}</h2>
                {categories.length > 2 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {categories.map((cat) => (
                      <motion.button
                        key={cat}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                          selectedCategory === cat
                            ? 'bg-[#0038a8] border-[#0038a8] text-white'
                            : 'bg-white border-[#cbd8ef] text-[#0038a8] hover:bg-[#e8f0fe]/50'
                        }`}
                      >
                        {cat === 'all' ? copy.allCategories : cat}
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>

              {filteredVideos.length === 0 ? (
                <div className="bg-white border border-[#cbd8ef] rounded-sm p-5 text-sm text-[#475569]">
                  {copy.noVideos}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredVideos.map((vid, idx) => (
                    <motion.article
                      key={vid.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05, duration: 0.28 }}
                      whileHover={{ y: -3 }}
                      className="bg-white border border-[#cbd8ef] rounded-sm overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          vid.videoUrl &&
                          onOpenVideo({
                            title: getStrictText(vid.title, language, true),
                            url: vid.videoUrl,
                          })
                        }
                        className="group relative aspect-video w-full bg-[#0038a8] overflow-hidden text-left cursor-pointer"
                      >
                        {vid.thumbnailUrl ? (
                          <img
                            src={vid.thumbnailUrl}
                            alt={getStrictText(vid.title, language, true)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#fbbf24]">
                            <Tv className="w-8 h-8" />
                          </div>
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-[#041b4d]/25 group-hover:bg-[#041b4d]/45 transition-colors">
                          <span className="grid size-10 place-items-center rounded-sm bg-[#f59e0b] text-[#041b4d] group-hover:scale-110 transition-transform">
                            <Play className="w-4 h-4 fill-current" />
                          </span>
                        </span>
                      </button>

                      <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#475569]">
                            <span className="font-semibold uppercase text-[#b45309]">
                              {vid.category}
                            </span>
                            {vid.publishedAt && (
                              <span className="font-mono-num">{vid.publishedAt}</span>
                            )}
                          </div>
                          <h3 className="text-[15px] font-bold text-[#0038a8] leading-snug line-clamp-2">
                            {getStrictText(vid.title, language, true)}
                          </h3>
                          <p className="text-xs text-[#475569] line-clamp-2 leading-relaxed">
                            {getStrictText(vid.description, language)}
                          </p>
                        </div>

                        {vid.videoUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenVideo({
                                title: getStrictText(vid.title, language, true),
                                url: vid.videoUrl,
                              })
                            }
                            className="self-start pt-2 text-xs font-semibold text-[#0038a8] hover:text-[#b45309] hover:underline cursor-pointer"
                          >
                            {copy.watchBtn} »
                          </button>
                        )}
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </motion.section>
          )}

          {activeTab === 'news' && (
            <motion.section
              key="news-tab-panel"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="bg-white border border-[#cbd8ef] rounded-sm overflow-hidden shadow-xs"
            >
              <div className="px-4 py-2.5 bg-[#e8f0fe]/70 border-b border-[#cbd8ef]">
                <h2 className="text-sm font-bold text-[#0038a8]">{copy.recentPosts}</h2>
              </div>
              {news.length === 0 ? (
                <p className="p-4 text-sm text-[#475569]">{copy.noNews}</p>
              ) : (
                <div className="divide-y divide-[#cbd8ef]">
                  {news.map((post, idx) => (
                    <motion.article
                      key={post.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="p-4 space-y-1 hover:bg-[#e8f0fe]/30 transition-colors"
                    >
                      <div className="text-[11px] font-mono-num text-[#64748b]">
                        {post.category} · {post.publishedAt}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenNews(post)}
                        className="text-left text-base font-bold text-[#0038a8] hover:underline cursor-pointer"
                      >
                        {getStrictText(post.title, language, true)}
                      </button>
                      <p className="text-xs text-[#475569] line-clamp-2">
                        {getStrictText(post.summary, language)}
                      </p>
                    </motion.article>
                  ))}
                </div>
              )}
            </motion.section>
          )}
        </div>

        {/* Right Sidebar Widgets */}
        <aside className="lg:col-span-4 space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08 }}
            className="bg-white border border-[#cbd8ef] rounded-sm p-4 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-bold text-[#0038a8] border-b-2 border-[#0038a8] pb-1.5">
              {copy.recentPosts}
            </h3>
            {news.length === 0 ? (
              <p className="text-xs text-[#475569]">{copy.noNews}</p>
            ) : (
              <ul className="divide-y divide-[#cbd8ef]/80">
                {news.slice(0, 5).map((post) => (
                  <li key={post.id} className="py-2 first:pt-0 last:pb-0">
                    <motion.button
                      type="button"
                      whileHover={{ x: 2 }}
                      onClick={() => onOpenNews(post)}
                      className="text-left text-[13px] font-semibold text-[#0038a8] hover:text-[#b45309] hover:underline leading-snug cursor-pointer"
                    >
                      {getStrictText(post.title, language, true)}
                    </motion.button>
                    <div className="text-[11px] font-mono-num text-[#64748b] mt-0.5">
                      {post.publishedAt}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.14 }}
            className="bg-white border border-[#cbd8ef] rounded-sm p-4 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-bold text-[#0038a8] border-b-2 border-[#0038a8] pb-1.5">
              {copy.studioContact}
            </h3>
            <a
              href={`tel:${siteContent.phone.replace(/[^\d+]/g, '')}`}
              className="block font-mono-num text-base font-bold text-[#0038a8] hover:underline"
            >
              {siteContent.phone}
            </a>
            <div className="flex items-center gap-2">
              <motion.a
                whileTap={{ scale: 0.96 }}
                href={`tel:${siteContent.phone.replace(/[^\d+]/g, '')}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#0038a8] text-white px-3 py-1.5 text-xs font-semibold rounded-sm hover:bg-[#0066e0]"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{copy.call}</span>
              </motion.a>
              <motion.a
                whileTap={{ scale: 0.96 }}
                href={buildWhatsAppUrl(
                  siteContent.whatsapp || siteContent.phone,
                  'Muraho ISHANGI Studio,'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#f59e0b] text-[#041b4d] px-3 py-1.5 text-xs font-semibold rounded-sm hover:bg-[#fbbf24]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{copy.whatsapp}</span>
              </motion.a>
            </div>
          </motion.div>

          {activeBranches.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.2 }}
              className="bg-white border border-[#cbd8ef] rounded-sm p-4 space-y-2 shadow-xs"
            >
              <h3 className="text-sm font-bold text-[#0038a8] border-b-2 border-[#0038a8] pb-1.5">
                {copy.regionalLines}
              </h3>
              <ul className="divide-y divide-[#cbd8ef]/80 text-xs">
                {activeBranches.map((br) => (
                  <li key={br.id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0038a8] truncate">
                      {cleanBranchName(br)}
                    </span>
                    <a
                      href={`tel:${br.phone.replace(/[^\d+]/g, '')}`}
                      className="font-mono-num font-semibold text-[#b45309] hover:text-[#0038a8] hover:underline whitespace-nowrap shrink-0"
                    >
                      {br.phone}
                    </a>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </aside>
      </div>
    </motion.div>
  );
}
