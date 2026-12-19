import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { AttendanceRecord, AttendanceRosterItem } from '../../types';
import { Calendar, CheckCircle2, XCircle, Save, Clock } from 'lucide-react';

export const StaffAttendancePanel: React.FC = () => {
  const { user, lang, syncTick } = useApp();
  const t = useT(lang);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [staffDateRecord, setStaffDateRecord] = useState<AttendanceRecord | null>(null);
  const [staffHistory, setStaffHistory] = useState<AttendanceRecord[]>([]);
  const [roster, setRoster] = useState<AttendanceRosterItem[]>([]);
  const [draftRoster, setDraftRoster] = useState<Record<string, { status: 'present' | 'absent'; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const loadAttendance = async () => {
    if (!user) return;
    if (user.role === 'staff') {
      const [dayData, histData] = await Promise.all([
        apiFetch<{ record: AttendanceRecord | null }>(`/api/staff/attendance?date=${selectedDate}`),
        apiFetch<{ records: AttendanceRecord[] }>('/api/staff/attendance'),
      ]);
      setStaffDateRecord(dayData.record);
      setStaffHistory(histData.records);
    } else if (user.role === 'owner') {
      const data = await apiFetch<{ roster: AttendanceRosterItem[] }>(
        `/api/staff/attendance?date=${selectedDate}`
      );
      setRoster(data.roster);
      const draft: Record<string, { status: 'present' | 'absent'; note: string }> = {};
      for (const s of data.roster) {
        draft[s.staffId] = {
          status: s.status === 'absent' ? 'absent' : 'present',
          note: s.note || '',
        };
      }
      setDraftRoster(draft);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, [selectedDate, syncTick, user?.role]);

  const handleSaveRoster = async () => {
    setSaving(true);
    setSavedMsg('');
    try {
      const entries = roster.map((s) => ({
        staffId: s.staffId,
        status: draftRoster[s.staffId]?.status || 'present',
        note: draftRoster[s.staffId]?.note || '',
      }));
      await apiFetch('/api/staff/attendance', {
        method: 'POST',
        body: JSON.stringify({ attendanceDate: selectedDate, entries }),
      });
      setSavedMsg(
        lang === 'te'
          ? `${selectedDate} తేదీకి హాజరు సేవ్ చేయబడింది!`
          : `Attendance saved for ${selectedDate}!`
      );
      loadAttendance();
    } finally {
      setSaving(false);
    }
  };

  const markAllPresent = () => {
    const next = { ...draftRoster };
    for (const s of roster) {
      next[s.staffId] = { ...next[s.staffId], status: 'present' };
    }
    setDraftRoster(next);
  };

  if (user?.role === 'staff') {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-brand-navy">{t.navAttendance}</h2>
              <p className="text-xs text-slate-500">
                {lang === 'te'
                  ? 'తేదీని ఎంచుకుని మీరు ఆ రోజు హాజరు / గైర్హాజరు స్థితిని చూడండి.'
                  : 'Select a date to view your Present or Absent status updated by the Owner.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-navy" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-500">{selectedDate}</div>
              <div className="text-xl font-extrabold mt-1">
                {staffDateRecord ? (
                  staffDateRecord.status === 'present' ? (
                    <span className="text-emerald-700 inline-flex items-center gap-2">
                      <CheckCircle2 className="w-6 h-6" /> {t.present}
                    </span>
                  ) : (
                    <span className="text-rose-600 inline-flex items-center gap-2">
                      <XCircle className="w-6 h-6" /> {t.absent}
                    </span>
                  )
                ) : (
                  <span className="text-amber-600 inline-flex items-center gap-2">
                    <Clock className="w-6 h-6" /> {t.unmarked}
                  </span>
                )}
              </div>
              {staffDateRecord?.note && (
                <p className="text-xs text-slate-600 mt-2">
                  <strong>Note:</strong> {staffDateRecord.note}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-base font-extrabold text-brand-navy">
            {lang === 'te' ? 'గత హాజరు వివరాలు' : 'Recent Attendance History'}
          </h3>
          {staffHistory.length === 0 ? (
            <p className="text-sm text-slate-500">No attendance history yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {staffHistory.map((h) => (
                <div key={h.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-bold text-slate-800">{h.attendanceDate}</span>
                    {h.note && <span className="text-xs text-slate-500 ml-3">{h.note}</span>}
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      h.status === 'present'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {h.status === 'present' ? t.present : t.absent}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Owner View: End-of-Day Attendance Marking
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">{t.markAttendanceEod}</h2>
          <p className="text-xs text-slate-500">
            Mark Present or Absent for each staff member on the selected date. Staff can check their status live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold"
          />
          <button
            type="button"
            onClick={markAllPresent}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
          >
            Mark All Present
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {savedMsg}
        </div>
      )}

      <div className="space-y-3">
        {roster.map((s) => {
          const cur = draftRoster[s.staffId] || { status: 'present', note: '' };
          return (
            <div
              key={s.staffId}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="font-extrabold text-slate-900">
                  {s.name} <span className="text-xs text-brand-blue">({s.userCode})</span>
                </div>
                <div className="text-xs text-slate-500">
                  📞 {s.phone} • Saved status: <strong className="uppercase">{s.status}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraftRoster((p) => ({
                      ...p,
                      [s.staffId]: { ...cur, status: 'present' },
                    }))
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    cur.status === 'present'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  ✓ {t.present}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftRoster((p) => ({
                      ...p,
                      [s.staffId]: { ...cur, status: 'absent' },
                    }))
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    cur.status === 'absent'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  ✕ {t.absent}
                </button>
                <input
                  type="text"
                  value={cur.note}
                  onChange={(e) =>
                    setDraftRoster((p) => ({
                      ...p,
                      [s.staffId]: { ...cur, note: e.target.value },
                    }))
                  }
                  placeholder="Optional note / reason"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white w-48"
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={handleSaveRoster}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-navy hover:bg-brand-blue text-white text-sm font-bold"
      >
        <Save className="w-4 h-4" />
        {saving ? 'Saving...' : `Save Attendance for ${selectedDate}`}
      </button>
    </div>
  );
};
