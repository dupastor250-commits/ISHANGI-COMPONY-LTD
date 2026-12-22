import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { Language, NewsPost } from '../types.ts';
import { api } from '../lib/api.ts';
import { getStrictText, localizeError } from '../i18n.ts';

interface CmsPostEditorProps {
  organization: 'COMPANY' | 'GROUP';
  posts: NewsPost[];
  language: Language;
  title: string;
  subtitle: string;
  defaultCategory?: string;
  categoryOptions: string[];
  onNotify: (kind: 'ok' | 'err', msg: string) => void;
  onSync: () => Promise<void>;
  onUploadImage: (file: File, cb: (url: string) => void) => void;
}

interface DraftPostState {
  id?: string;
  title: { rw: string; en: string; fr: string };
  summary: { rw: string; en: string; fr: string };
  content: { rw: string; en: string; fr: string };
  category: string;
  tags: string;
  imageUrl: string;
  additionalImages: string[];
  videoUrl: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
  status: 'draft' | 'published';
}

function emptyDraft(defaultCategory: string): DraftPostState {
  return {
    title: { rw: '', en: '', fr: '' },
    summary: { rw: '', en: '', fr: '' },
    content: { rw: '', en: '', fr: '' },
    category: defaultCategory,
    tags: '',
    imageUrl: '',
    additionalImages: [],
    videoUrl: '',
    seoTitle: '',
    seoDescription: '',
    publishedAt: new Date().toISOString().slice(0, 10),
    status: 'draft',
  };
}

export function CmsPostEditor({
  organization,
  posts,
  language,
  title,
  subtitle,
  defaultCategory,
  categoryOptions,
  onNotify,
  onSync,
  onUploadImage,
}: CmsPostEditorProps) {
  const isGroup = organization === 'GROUP';
  const accentBg = isGroup ? 'bg-[#0038a8]' : 'bg-[#002F56]';
  const accentHover = isGroup ? 'hover:bg-[#002d8a]' : 'hover:bg-[#002244]';
  const accentText = isGroup ? 'text-[#0038a8]' : 'text-[#002F56]';
  const accentBtn = isGroup ? 'bg-[#f59e0b] text-[#041b4d]' : 'bg-[#EDA100] text-[#001631]';
  const fallbackCategory = defaultCategory || categoryOptions[0] || (isGroup ? 'Group News' : 'Healthcare');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [editorLang, setEditorLang] = useState<Language>(language);
  const [draft, setDraft] = useState<DraftPostState | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewPost, setPreviewPost] = useState<DraftPostState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NewsPost | null>(null);

  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const draftCount = posts.filter((p) => p.status === 'draft').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (q) {
        const hay = `${p.title.rw} ${p.title.en} ${p.title.fr} ${p.category} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, search, statusFilter, catFilter]);

  const openNew = () => {
    setEditorLang(language);
    setDraft(emptyDraft(fallbackCategory));
  };

  const openEdit = (p: NewsPost) => {
    setEditorLang(language);
    setDraft({
      id: p.id,
      title: { ...p.title },
      summary: { ...p.summary },
      content: { ...p.content },
      category: p.category || fallbackCategory,
      tags: (p.tags || []).join(', '),
      imageUrl: p.imageUrl || '',
      additionalImages: Array.isArray(p.additionalImages) ? [...p.additionalImages] : [],
      videoUrl: p.videoUrl || '',
      seoTitle: p.seoTitle || '',
      seoDescription: p.seoDescription || '',
      publishedAt: p.publishedAt || new Date().toISOString().slice(0, 10),
      status: p.status,
    });
  };

  const saveDraft = async (nextStatus: 'draft' | 'published') => {
    if (!draft) return;
    const anyTitle = (draft.title.rw || draft.title.en || draft.title.fr).trim();
    if (!anyTitle) {
      onNotify(
        'err',
        language === 'rw'
          ? 'Andika umutwe w’inkuru mbere yo kubika.'
          : language === 'fr'
            ? 'Veuillez saisir un titre avant d’enregistrer.'
            : 'Please enter a post title before saving.'
      );
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: {
          rw: draft.title.rw.trim() || anyTitle,
          en: draft.title.en.trim() || anyTitle,
          fr: draft.title.fr.trim() || anyTitle,
        },
        summary: draft.summary,
        content: draft.content,
        category: draft.category,
        tags: draft.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        imageUrl: draft.imageUrl,
        additionalImages: draft.additionalImages,
        videoUrl: draft.videoUrl.trim(),
        seoTitle: draft.seoTitle.trim(),
        seoDescription: draft.seoDescription.trim(),
        publishedAt: draft.publishedAt,
        status: nextStatus,
        targetSite: isGroup ? 'group' : 'company',
      };
      if (draft.id) {
        await api.updateNews(draft.id, payload);
      } else {
        await api.createNews(payload);
      }
      onNotify(
        'ok',
        nextStatus === 'published'
          ? language === 'rw'
            ? 'Inkuru yasohowe ku rubuga neza.'
            : language === 'fr'
              ? 'Article publié avec succès.'
              : 'Post published successfully.'
          : language === 'rw'
            ? 'Inkuru yabitswe nka draft.'
            : language === 'fr'
              ? 'Brouillon enregistré.'
              : 'Draft saved successfully.'
      );
      setDraft(null);
      await onSync();
    } catch (err: any) {
      onNotify('err', localizeError(err?.message, language));
    } finally {
      setBusy(false);
    }
  };

  const togglePublishStatus = async (post: NewsPost) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    try {
      await api.updateNews(post.id, { status: nextStatus });
      onNotify(
        'ok',
        nextStatus === 'published'
          ? language === 'rw'
            ? 'Inkuru yasohowe.'
            : 'Post published.'
          : language === 'rw'
            ? 'Inkuru yakuwe ku rubuga (draft).'
            : 'Post unpublished (moved to draft).'
      );
      await onSync();
    } catch (err: any) {
      onNotify('err', localizeError(err?.message, language));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.deleteNews(deleteTarget.id);
      onNotify('ok', language === 'rw' ? 'Inkuru yasibwe.' : language === 'fr' ? 'Article supprimé.' : 'Post deleted.');
      setDeleteTarget(null);
      await onSync();
    } catch (err: any) {
      onNotify('err', localizeError(err?.message, language));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`text-2xl font-semibold ${accentText}`}>{title}</h2>
          <p className="text-xs text-[#475569] mt-0.5">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold shadow-xs cursor-pointer ${accentBtn}`}
        >
          <Plus className="w-4 h-4" />
          <span>{language === 'rw' ? 'Andika Inkuru Nshya' : language === 'fr' ? 'Nouvel Article' : 'New Post'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-[#475569]">
            {language === 'rw' ? 'Inkuru Zose' : language === 'fr' ? 'Total Articles' : 'Total Posts'}
          </div>
          <div className={`mt-1 text-2xl font-bold font-mono-num ${accentText}`}>{posts.length}</div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-emerald-700">
            {language === 'rw' ? 'Zasohowe' : language === 'fr' ? 'Publiés' : 'Published'}
          </div>
          <div className="mt-1 text-2xl font-bold font-mono-num text-emerald-700">{publishedCount}</div>
        </div>
        <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-semibold text-amber-700">
            {language === 'rw' ? 'Drafts' : language === 'fr' ? 'Brouillons' : 'Drafts'}
          </div>
          <div className="mt-1 text-2xl font-bold font-mono-num text-amber-700">{draftCount}</div>
        </div>
      </div>

      {/* Editor Card */}
      {draft && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className={`${accentBg} text-white px-5 py-3.5 flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2 text-sm font-bold">
              <FileText className="w-4 h-4" />
              <span>
                {draft.id
                  ? language === 'rw'
                    ? 'Hindura Inkuru'
                    : language === 'fr'
                      ? 'Modifier l’Article'
                      : 'Edit Post'
                  : language === 'rw'
                    ? 'Kora Inkuru Nshya'
                    : language === 'fr'
                      ? 'Créer un Article'
                      : 'Create New Post'}
              </span>
              <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase">
                {organization}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="p-1 rounded hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            {/* Language switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F1F5F9] border border-slate-200 rounded-lg px-3 py-2">
              <span className="text-xs font-medium text-[#475569]">
                {language === 'rw' ? 'Ururimi rw’inkuru:' : language === 'fr' ? 'Langue du contenu :' : 'Content Language:'}
              </span>
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                {(['rw', 'en', 'fr'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setEditorLang(lang)}
                    className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                      editorLang === lang ? `${accentBg} text-white` : 'text-[#475569]'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {language === 'rw' ? 'Umutwe w’inkuru' : 'Post Title'} ({editorLang.toUpperCase()}) *
                </label>
                <input
                  value={draft.title[editorLang]}
                  onChange={(e) =>
                    setDraft({ ...draft, title: { ...draft.title, [editorLang]: e.target.value } })
                  }
                  placeholder={language === 'rw' ? 'Andika umutwe...' : 'Enter post headline...'}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {language === 'rw' ? 'Icyiciro' : 'Category'}
                </label>
                <select
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56]"
                >
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {language === 'rw' ? 'Incamake (Short Description)' : 'Short Description / Summary'} ({editorLang.toUpperCase()})
              </label>
              <textarea
                rows={2}
                value={draft.summary[editorLang]}
                onChange={(e) =>
                  setDraft({ ...draft, summary: { ...draft.summary, [editorLang]: e.target.value } })
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#002F56]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {language === 'rw' ? 'Inkuru Yuzuye (Full Article)' : 'Full Article'} ({editorLang.toUpperCase()})
              </label>
              <textarea
                rows={6}
                value={draft.content[editorLang]}
                onChange={(e) =>
                  setDraft({ ...draft, content: { ...draft.content, [editorLang]: e.target.value } })
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#002F56]"
              />
            </div>

            {/* Media Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{language === 'rw' ? 'Ifoto Nkuru (Featured Image)' : 'Featured Image'}</span>
                </label>
                <div className="flex items-center gap-2">
                  <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer ${accentBg} ${accentHover}`}>
                    <Upload className="w-3.5 h-3.5" />
                    <span>{language === 'rw' ? 'Shyiraho Ifoto' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onUploadImage(file, (url) => setDraft({ ...draft, imageUrl: url }));
                      }}
                    />
                  </label>
                  {draft.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, imageUrl: '' })}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      {language === 'rw' ? 'Kuraho' : 'Remove'}
                    </button>
                  )}
                </div>
                {draft.imageUrl && (
                  <img
                    src={draft.imageUrl}
                    alt="Preview"
                    className="h-24 w-40 object-cover rounded-lg border border-slate-200"
                  />
                )}
                <div className="pt-1">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] mb-1">
                    <span>{language === 'rw' ? 'Andi mafoto' : 'Additional Images'} ({draft.additionalImages.length})</span>
                    <label className="text-[#0038a8] hover:underline cursor-pointer ml-1">
                      + Add
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            onUploadImage(file, (url) =>
                              setDraft({ ...draft, additionalImages: [...draft.additionalImages, url] })
                            );
                          }
                        }}
                      />
                    </label>
                  </label>
                  {draft.additionalImages.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {draft.additionalImages.map((img, i) => (
                        <div key={`${img}-${i}`} className="relative">
                          <img src={img} alt="" className="w-12 h-12 rounded object-cover border border-slate-200" />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                additionalImages: draft.additionalImages.filter((_, idx) => idx !== i),
                              })
                            }
                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] mb-1">
                    <Video className="w-3.5 h-3.5" />
                    <span>{language === 'rw' ? 'Video URL (YouTube / Vimeo / Upload)' : 'Video URL (optional)'}</span>
                  </label>
                  <input
                    value={draft.videoUrl}
                    onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white text-[#002F56]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">Tags</label>
                    <input
                      value={draft.tags}
                      onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
                      placeholder="health, news, rwanda"
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white text-[#002F56]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">
                      {language === 'rw' ? 'Itariki yo gusohora' : 'Publish Date'}
                    </label>
                    <input
                      type="date"
                      value={draft.publishedAt}
                      onChange={(e) => setDraft({ ...draft, publishedAt: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white text-[#002F56]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SEO Metadata */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="flex items-center gap-1 font-semibold text-[#475569] mb-1">
                  <Globe className="w-3 h-3" />
                  <span>SEO Title</span>
                </label>
                <input
                  value={draft.seoTitle}
                  onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
                  placeholder={draft.title[editorLang] || 'SEO title...'}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#475569] mb-1">SEO Description</label>
                <input
                  value={draft.seoDescription}
                  onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })}
                  placeholder={draft.summary[editorLang] || 'Meta description...'}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] text-[#002F56]"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPreviewPost(draft)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#002F56] hover:bg-slate-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{language === 'rw' ? 'Reba Mbere' : language === 'fr' ? 'Aperçu' : 'Preview'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => saveDraft('draft')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-200 text-[#002F56] text-xs font-bold hover:bg-slate-300 disabled:opacity-50 cursor-pointer"
              >
                <span>{language === 'rw' ? 'Bika Draft' : language === 'fr' ? 'Enregistrer Brouillon' : 'Save Draft'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => saveDraft('published')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer ${accentBtn}`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{language === 'rw' ? 'Sohora Ku Rubuga' : language === 'fr' ? 'Publier' : 'Publish'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'rw' ? 'Shakisha inkuru...' : 'Search posts...'}
            className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
        >
          <option value="all">{language === 'rw' ? 'Ibyiciro byose' : 'All Categories'}</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
        >
          <option value="all">{language === 'rw' ? 'Imimerere yose' : 'All Statuses'}</option>
          <option value="published">{language === 'rw' ? 'Zasohowe' : 'Published'}</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* Posts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs text-[#475569]">
              <tr>
                <th className="py-2.5 px-4">{language === 'rw' ? 'Umutwe' : 'Title'}</th>
                <th className="py-2.5 px-4">{language === 'rw' ? 'Icyiciro' : 'Category'}</th>
                <th className="py-2.5 px-4">{language === 'rw' ? 'Imimerere' : 'Status'}</th>
                <th className="py-2.5 px-4">{language === 'rw' ? 'Itariki' : 'Date'}</th>
                <th className="py-2.5 px-4">{language === 'rw' ? 'Uwakoze' : 'Author'}</th>
                <th className="py-2.5 px-4 text-right">{language === 'rw' ? 'Igikorwa' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#64748B]">
                    {language === 'rw'
                      ? 'Nta nkuru igaragara. Kanda "Andika Inkuru Nshya" utangire.'
                      : 'No posts found. Click "New Post" to create one.'}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className={`font-semibold text-xs truncate max-w-[260px] ${accentText}`}>
                            {getStrictText(p.title, language) || p.title.rw || p.title.en}
                          </div>
                          {p.tags && p.tags.length > 0 && (
                            <div className="text-[10px] text-[#64748B] truncate max-w-[260px]">
                              {p.tags.map((t) => `#${t}`).join(' ')}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#475569]">{p.category}</td>
                    <td className="py-2.5 px-4 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          p.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {p.status === 'published' ? (language === 'rw' ? 'Yasohowe' : 'Published') : 'Draft'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono-num text-[#64748B] whitespace-nowrap">
                      {p.publishedAt}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#475569]">{p.updatedBy || p.createdBy || 'Admin'}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${accentText}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{language === 'rw' ? 'Hindura' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePublishStatus(p)}
                          className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          {p.status === 'published'
                            ? language === 'rw'
                              ? 'Bika Draft'
                              : 'Unpublish'
                            : language === 'rw'
                              ? 'Sohora'
                              : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview Modal */}
      {previewPost && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] overflow-y-auto">
            <div className={`${accentBg} text-white px-5 py-3 flex items-center justify-between`}>
              <span className="text-xs font-bold uppercase tracking-wider">
                {language === 'rw' ? 'Uko Inkuru Izagaragara' : 'Post Preview'} ({editorLang.toUpperCase()})
              </span>
              <button type="button" onClick={() => setPreviewPost(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {previewPost.imageUrl && (
                <img src={previewPost.imageUrl} alt="" className="w-full h-56 object-cover rounded-xl border border-slate-200" />
              )}
              <div className="text-xs font-bold uppercase tracking-wider text-amber-600">
                {previewPost.category} · {previewPost.publishedAt}
              </div>
              <h3 className={`text-2xl font-bold ${accentText}`}>
                {previewPost.title[editorLang] || previewPost.title.rw || previewPost.title.en}
              </h3>
              <p className="text-sm font-medium text-[#475569]">
                {previewPost.summary[editorLang] || previewPost.summary.rw || previewPost.summary.en}
              </p>
              <div className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                {previewPost.content[editorLang] || previewPost.content.rw || previewPost.content.en}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#002F56]">
              {language === 'rw' ? 'Emeza Gusiba Inkuru' : language === 'fr' ? 'Confirmer la suppression' : 'Confirm Delete'}
            </h3>
            <p className="text-xs text-[#475569]">
              {language === 'rw'
                ? `Urashaka koko gusiba "${deleteTarget.title.rw || deleteTarget.title.en}"? Iki gikorwa ntigisubizwaho.`
                : `Are you sure you want to permanently delete "${deleteTarget.title.en || deleteTarget.title.rw}"?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#475569] cursor-pointer"
              >
                {language === 'rw' ? 'Hagarika' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {language === 'rw' ? 'Siba Burundu' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
