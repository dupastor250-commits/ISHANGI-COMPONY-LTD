import { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  Radio,
  Search,
  Trophy,
} from 'lucide-react';
import type {
  AuditLog,
  GalleryItem,
  GroupActivityItem,
  GroupMediaProgram,
  Language,
  NewsPost,
  VideoItem,
} from '../types.ts';
import { getStrictText, localizeAdminRole, localizeGroupSection } from '../i18n.ts';

export interface GroupMonitoringPayload {
  mediaPrograms: GroupMediaProgram[];
  activities: GroupActivityItem[];
  galleryItems: GalleryItem[];
  posts: NewsPost[];
  videos: VideoItem[];
  auditLogs: AuditLog[];
}

interface GroupMonitoringViewProps {
  mode: 'monitoring' | 'reports';
  monitoring: GroupMonitoringPayload | null | undefined;
  language: Language;
}

export function GroupMonitoringView({ mode, monitoring, language }: GroupMonitoringViewProps) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const safe: GroupMonitoringPayload = monitoring ?? {
    mediaPrograms: [],
    activities: [],
    galleryItems: [],
    posts: [],
    videos: [],
    auditLogs: [],
  };

  const uniqueActions = useMemo(
    () => Array.from(new Set(safe.auditLogs.map((l) => l.action))).sort(),
    [safe.auditLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safe.auditLogs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (q) {
        const hay = `${l.actorName} ${l.actorRole} ${l.action} ${l.details} ${l.entityType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [safe.auditLogs, search, actionFilter]);

  const exportLogsCsv = () => {
    const header = ['Timestamp', 'Administrator', 'Role', 'Organization', 'Action', 'Entity', 'Details'];
    const escape = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = filteredLogs.map((l) =>
      [l.createdAt, l.actorName, l.actorRole, l.organization || 'GROUP', l.action, l.entityType, l.details]
        .map(escape)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ishangi-group-activity-report.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const publishedPosts = safe.posts.filter((p) => p.status === 'published').length;
  const draftPosts = safe.posts.filter((p) => p.status === 'draft').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#041b4d] via-[#0038a8] to-[#0055cc] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wider text-[#fbbf24]">
            <Lock className="w-3 h-3" />
            <span>{language === 'rw' ? 'Kureba Gusa (Read-Only Monitoring)' : 'Read-Only Monitoring'}</span>
          </div>
          <h2 className="text-2xl font-bold">
            {mode === 'reports'
              ? language === 'rw'
                ? 'Raporo z’Ibikorwa bya ISHANGI GROUP'
                : language === 'fr'
                  ? 'Rapports d’Activité ISHANGI GROUP'
                  : 'ISHANGI GROUP Activity Reports'
              : 'ISHANGI GROUP MONITORING'}
          </h2>
          <p className="text-xs text-white/85 max-w-2xl">
            {language === 'rw'
              ? 'Umuyobozi wa ISHANGI COMPANY LTD areba ibikorwa byose bya ISHANGI GROUP (inkuru, TV/Radio, siporo, amashusho n’abakozi), ariko nta burenganzira bwo kubihindura cyangwa kubisiba hano.'
              : language === 'fr'
                ? 'Vue de supervision en lecture seule des contenus et activités gérés par l’administrateur ISHANGI GROUP.'
                : 'Centralized read-only oversight of all content, uploads, and activity performed by the ISHANGI GROUP administrator. Editing and deleting remain owned exclusively by the Group Admin.'}
          </p>
        </div>
        <button
          type="button"
          onClick={exportLogsCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#f59e0b] text-[#041b4d] text-xs font-bold hover:bg-[#fbbf24] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{language === 'rw' ? 'Kuramo Raporo (CSV)' : 'Export CSV Report'}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span>{language === 'rw' ? 'Inkuru za Group' : 'Group Posts'}</span>
            <FileText className="w-4 h-4 text-[#0038a8]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#0038a8]">{safe.posts.length}</div>
          <div className="text-[11px] text-[#64748B]">
            {publishedPosts} published · {draftPosts} draft
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span>Radio & TV</span>
            <Radio className="w-4 h-4 text-[#0038a8]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#0038a8]">
            {safe.mediaPrograms.length + safe.videos.length}
          </div>
          <div className="text-[11px] text-[#64748B]">
            {safe.mediaPrograms.length} programs · {safe.videos.length} videos
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span>{language === 'rw' ? 'Ibikorwa' : 'Activities'}</span>
            <Trophy className="w-4 h-4 text-[#f59e0b]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#002F56]">{safe.activities.length}</div>
          <div className="text-[11px] text-[#64748B]">Sports, Talent, Films</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span>Gallery</span>
            <ImageIcon className="w-4 h-4 text-[#0038a8]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#0038a8]">{safe.galleryItems.length}</div>
          <div className="text-[11px] text-[#64748B]">Photos & Videos</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span>{language === 'rw' ? 'Ibikorwa byanditswe' : 'Audit Actions'}</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-700">{safe.auditLogs.length}</div>
          <div className="text-[11px] text-[#64748B]">Tracked Group events</div>
        </div>
      </div>

      {/* Monitoring Content Tables */}
      {mode === 'monitoring' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Group Posts (Read-Only) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3 bg-[#0038a8] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Eye className="w-4 h-4" />
                <span>{language === 'rw' ? 'Inkuru za ISHANGI GROUP' : 'Group Posts (Read-Only)'}</span>
              </div>
              <span className="text-xs font-mono-num bg-white/15 px-2 py-0.5 rounded-full">{safe.posts.length}</span>
            </div>
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F1F5F9] text-[#475569]">
                  <tr>
                    <th className="py-2 px-4">Title</th>
                    <th className="py-2 px-4">Category</th>
                    <th className="py-2 px-4">Status</th>
                    <th className="py-2 px-4">Author</th>
                    <th className="py-2 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {safe.posts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                        No Group posts created yet.
                      </td>
                    </tr>
                  ) : (
                    safe.posts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-semibold text-[#0038a8]">
                          {getStrictText(p.title, language) || p.title.rw || p.title.en}
                        </td>
                        <td className="py-2 px-4 text-[#475569]">{p.category}</td>
                        <td className="py-2 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-[#475569]">{p.updatedBy || p.createdBy || 'Group Admin'}</td>
                        <td className="py-2 px-4 font-mono-num text-[#64748B]">{p.publishedAt}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Group Radio/TV & Activities (Read-Only) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3 bg-[#041b4d] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Film className="w-4 h-4" />
                <span>{language === 'rw' ? 'Radio, TV & Ibikorwa' : 'Radio, TV & Activities (Read-Only)'}</span>
              </div>
              <span className="text-xs font-mono-num bg-white/15 px-2 py-0.5 rounded-full">
                {safe.mediaPrograms.length + safe.activities.length}
              </span>
            </div>
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F1F5F9] text-[#475569]">
                  <tr>
                    <th className="py-2 px-4">Title</th>
                    <th className="py-2 px-4">Section</th>
                    <th className="py-2 px-4">Status</th>
                    <th className="py-2 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {safe.mediaPrograms.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-4 font-semibold text-[#0038a8]">
                        {getStrictText(m.title, language) || m.title.rw || m.title.en}
                      </td>
                      <td className="py-2 px-4 uppercase text-[10px] font-bold text-[#475569]">{m.kind}</td>
                      <td className="py-2 px-4">{m.status}</td>
                      <td className="py-2 px-4 font-mono-num text-[#64748B]">{m.publishedAt}</td>
                    </tr>
                  ))}
                  {safe.activities.map((act) => (
                    <tr key={act.id}>
                      <td className="py-2 px-4 font-semibold text-[#002F56]">
                        {getStrictText(act.title, language) || act.title.rw || act.title.en}
                      </td>
                      <td className="py-2 px-4 text-[#475569]">{localizeGroupSection(act.section, language)}</td>
                      <td className="py-2 px-4">{act.publishedStatus}</td>
                      <td className="py-2 px-4 font-mono-num text-[#64748B]">{act.eventDate}</td>
                    </tr>
                  ))}
                  {safe.mediaPrograms.length === 0 && safe.activities.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                        No Group media or activities recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Group Administrator Activity Log Timeline */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-sm text-[#002F56]">
            <Activity className="w-4 h-4 text-[#0038a8]" />
            <span>
              {language === 'rw'
                ? 'Urutonde rw’Ibikorwa bya Group Admin'
                : language === 'fr'
                  ? 'Journal d’Activité Group Admin'
                  : 'Group Administrator Activity Log'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#0038a8] text-[11px] font-mono-num">
              {filteredLogs.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={language === 'rw' ? 'Shakisha...' : 'Search activity...'}
                className="border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] text-[#002F56]"
            >
              <option value="all">{language === 'rw' ? 'Ibikorwa byose' : 'All Actions'}</option>
              {uniqueActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F1F5F9] text-[#475569]">
              <tr>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Administrator</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-[#64748B]">
                    {language === 'rw'
                      ? 'Nta bikorwa bya ISHANGI GROUP birandikwa.'
                      : 'No Group administrator activity recorded yet.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num text-[#64748B] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#0038a8]">
                      {log.actorName} ({localizeAdminRole(log.actorRole, language)})
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0038a8] font-mono-num font-semibold text-[10px]">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-[#475569]">{log.entityType}</td>
                    <td className="py-2.5 px-4 text-[#334155]">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
