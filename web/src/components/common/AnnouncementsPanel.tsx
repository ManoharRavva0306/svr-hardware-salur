import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { Announcement, User } from '../../types';
import { Megaphone, Trash2, Users, UserCheck, Search, Send, MessageCircle } from 'lucide-react';

export const AnnouncementsPanel: React.FC = () => {
  const { user, lang, syncTick } = useApp();
  const t = useT(lang);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [loading, setLoading] = useState(true);

  // Owner composer state
  const [titleEn, setTitleEn] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [messageEn, setMessageEn] = useState('');
  const [messageTe, setMessageTe] = useState('');
  const [audienceType, setAudienceType] = useState<'all' | 'customers' | 'staff' | 'specific_users'>('all');
  const [priority, setPriority] = useState<'normal' | 'important'>('normal');
  const [userLookupQ, setUserLookupQ] = useState('');
  const [lookupResults, setLookupResults] = useState<Array<Pick<User, 'id' | 'userCode' | 'name' | 'role' | 'customerType'>>>([]);
  const [selectedTargets, setSelectedTargets] = useState<Array<Pick<User, 'id' | 'userCode' | 'name'>>>([]);
  const [manualUserCodes, setManualUserCodes] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const [waDispatches, setWaDispatches] = useState<
    Array<{ userCode: string; name: string; status: string; whatsappUrl: string }>
  >([]);

  const loadAnnouncements = async () => {
    try {
      const data = await apiFetch<{ announcements: Announcement[] }>('/api/announcements');
      setAnnouncements(data.announcements);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, [syncTick]);

  useEffect(() => {
    if (user?.role !== 'owner' || audienceType !== 'specific_users') return;
    apiFetch<{ users: Array<Pick<User, 'id' | 'userCode' | 'name' | 'role' | 'customerType'>> }>(
      `/api/users/lookup?q=${encodeURIComponent(userLookupQ)}`
    )
      .then((d) => setLookupResults(d.users))
      .catch(() => {});
  }, [user?.role, audienceType, userLookupQ]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPosting(true);
    try {
      const extraCodes = manualUserCodes
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const data = await apiFetch<{
        whatsappUpdates?: Array<{ userCode: string; name: string; status: string; whatsappUrl: string }>;
      }>('/api/announcements', {
        method: 'POST',
        body: JSON.stringify({
          titleEn,
          titleTe: titleTe || titleEn,
          messageEn,
          messageTe: messageTe || messageEn,
          audienceType,
          priority,
          targetUserIds: selectedTargets.map((u) => u.id),
          targetUserCodes: extraCodes,
        }),
      });
      setWaDispatches(data.whatsappUpdates || []);
      setTitleEn('');
      setTitleTe('');
      setMessageEn('');
      setMessageTe('');
      setSelectedTargets([]);
      setManualUserCodes('');
      loadAnnouncements();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/announcements/${id}`, { method: 'DELETE' });
    loadAnnouncements();
  };

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return announcements;
    return announcements.filter(
      (a) =>
        a.titleEn.toLowerCase().includes(q) ||
        a.titleTe.toLowerCase().includes(q) ||
        a.messageEn.toLowerCase().includes(q) ||
        a.targets.some((tg) => tg.userCode.toLowerCase().includes(q) || tg.name.toLowerCase().includes(q))
    );
  }, [announcements, searchQ]);

  return (
    <div className="space-y-6">
      {user?.role === 'owner' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="w-5 h-5 text-brand-amber" />
            <h2 className="text-lg font-extrabold text-brand-navy">
              {lang === 'te' ? 'ప్రకటన పంపండి (అందరికీ / ప్రత్యేక User ID లకు)' : 'Publish Common or User-Specific Announcement'}
            </h2>
          </div>

          {error && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handlePublish} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Audience Type</label>
                <select
                  value={audienceType}
                  onChange={(e) => setAudienceType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  <option value="all">{t.commonAnnouncement}</option>
                  <option value="customers">{t.customersOnly}</option>
                  <option value="staff">{t.staffOnly}</option>
                  <option value="specific_users">{t.specificUsers}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  <option value="normal">{t.normal}</option>
                  <option value="important">{t.important}</option>
                </select>
              </div>
            </div>

            {audienceType === 'specific_users' && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-brand-navy">
                  Select 1, 2, or more Users by User ID / Name:
                </div>

                {selectedTargets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTargets.map((tg) => (
                      <button
                        key={tg.id}
                        type="button"
                        onClick={() => setSelectedTargets((p) => p.filter((x) => x.id !== tg.id))}
                        className="px-2.5 py-1 rounded-full bg-brand-navy text-white text-xs font-bold"
                      >
                        {tg.userCode} ({tg.name}) ×
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      type="text"
                      value={userLookupQ}
                      onChange={(e) => setUserLookupQ(e.target.value)}
                      placeholder="Search user by User ID or Name..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                    <div className="mt-2 max-h-36 overflow-y-auto space-y-1 bg-white border border-slate-200 rounded-xl p-2">
                      {lookupResults.map((u) => {
                        const checked = selectedTargets.some((x) => x.id === u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              if (checked) {
                                setSelectedTargets((p) => p.filter((x) => x.id !== u.id));
                              } else {
                                setSelectedTargets((p) => [...p, { id: u.id, userCode: u.userCode, name: u.name }]);
                              }
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between ${
                              checked ? 'bg-blue-50 text-brand-navy font-bold' : 'hover:bg-slate-50'
                            }`}
                          >
                            <span>
                              {u.userCode} — {u.name}
                            </span>
                            <span className="text-[11px] text-slate-400">{u.customerType || u.role}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Or type User IDs separated by comma (e.g. SVR-C001, SVR-C003):
                    </label>
                    <input
                      type="text"
                      value={manualUserCodes}
                      onChange={(e) => setManualUserCodes(e.target.value)}
                      placeholder="SVR-C001, SVR-C002"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white uppercase"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Title (English) *</label>
                <input
                  type="text"
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="New Shade Net stock / Credit reminder..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Title (తెలుగు - Optional)</label>
                <input
                  type="text"
                  value={titleTe}
                  onChange={(e) => setTitleTe(e.target.value)}
                  placeholder="తెలుగులో శీర్షిక..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Message (English) *</label>
                <textarea
                  required
                  rows={3}
                  value={messageEn}
                  onChange={(e) => setMessageEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Message (తెలుగు - Optional)</label>
                <textarea
                  rows={3}
                  value={messageTe}
                  onChange={(e) => setMessageTe(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={posting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-blue text-white text-sm font-bold"
            >
              <Send className="w-4 h-4" />
              {posting ? '...' : lang === 'te' ? 'ప్రకటన ప్రచురించండి' : 'Post Announcement'}
            </button>
          </form>

          {waDispatches.length > 0 && (
            <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="text-xs font-extrabold text-emerald-900">
                WhatsApp Message Updates Ready:
              </div>
              <div className="flex flex-wrap gap-2">
                {waDispatches.map((w, idx) => (
                  <a
                    key={w.userCode + idx}
                    href={w.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Send to {w.name} ({w.userCode})
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Announcements List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-brand-navy">{t.navAnnouncements}</h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">No announcements available.</div>
        ) : (
          <div className="space-y-3">
            {filtered.map((a) => (
              <div
                key={a.id}
                className={`p-4 rounded-2xl border ${
                  a.priority === 'important'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          a.audienceType === 'specific_users'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {a.audienceType === 'specific_users' ? (
                          <UserCheck className="w-3 h-3" />
                        ) : (
                          <Users className="w-3 h-3" />
                        )}
                        {a.audienceType === 'all'
                          ? t.commonAnnouncement
                          : a.audienceType === 'customers'
                            ? t.customersOnly
                            : a.audienceType === 'staff'
                              ? t.staffOnly
                              : t.specificUsers}
                      </span>
                      {a.priority === 'important' && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                          {t.important}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">{a.createdAt.slice(0, 10)}</span>
                    </div>

                    <h4 className="font-extrabold text-slate-900 text-base mt-1.5">
                      {lang === 'te' ? a.titleTe || a.titleEn : a.titleEn}
                    </h4>
                    <p className="text-sm text-slate-700 mt-1 whitespace-pre-line">
                      {lang === 'te' ? a.messageTe || a.messageEn : a.messageEn}
                    </p>

                    {a.targets && a.targets.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {a.targets.map((tg) => (
                          <span
                            key={tg.id}
                            className="px-2 py-0.5 rounded bg-white border border-purple-200 text-purple-900 text-[11px] font-semibold"
                          >
                            {tg.userCode} ({tg.name})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {user?.role === 'owner' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(a.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete announcement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
