import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../api/client';
import {
  MessageCircle,
  KeyRound,
  Search,
  Copy,
  Check,
  CheckCircle2,
  X,
  PlusCircle,
} from 'lucide-react';

export interface PendingOtpItem {
  id: string;
  userCode: string;
  userName: string;
  userRole: string;
  phone: string;
  otpCode: string | null;
  deliveryChannel: string;
  deliveryStatus: string;
  deliveryDetail: string;
  approvedBy?: string;
  expired: boolean;
  expiresAt: string;
  createdAt: string;
  whatsappShareUrl: string | null;
}

interface LookupUser {
  id: string;
  userCode: string;
  name: string;
  role: string;
  customerType: string;
  phone: string;
}

interface Props {
  compact?: boolean;
  onCountChange?: (activeCount: number) => void;
}

export const OtpDeskPanel: React.FC<Props> = ({ compact = false, onCountChange }) => {
  const { lang, syncTick } = useApp();
  const [otps, setOtps] = useState<PendingOtpItem[]>([]);
  const [lookupUsers, setLookupUsers] = useState<LookupUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserCode, setSelectedUserCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [otpRes, lookupRes] = await Promise.all([
        apiFetch<{ otpRequests: PendingOtpItem[] }>('/api/auth/otp/pending'),
        apiFetch<{ users: LookupUser[] }>(`/api/users/lookup?q=${encodeURIComponent(userSearch.trim())}`),
      ]);
      setOtps(otpRes.otpRequests || []);
      setLookupUsers(lookupRes.users || []);
      const activeCount = (otpRes.otpRequests || []).filter((o) => !o.expired).length;
      onCountChange?.(activeCount);
      if (!selectedUserCode && lookupRes.users?.length) {
        setSelectedUserCode(lookupRes.users[0].userCode);
      }
    } catch {
      // Ignore transient load error
    }
  };

  useEffect(() => {
    loadData();
  }, [syncTick]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ users: LookupUser[] }>(
          `/api/users/lookup?q=${encodeURIComponent(userSearch.trim())}`
        );
        setLookupUsers(res.users || []);
        if (res.users?.length && !res.users.some((u) => u.userCode === selectedUserCode)) {
          setSelectedUserCode(res.users[0].userCode);
        }
      } catch {
        // ignore
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const handleGenerateOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserCode) return;
    setError('');
    setFeedback('');
    setCreating(true);
    try {
      const res = await apiFetch<{ otpRequest: PendingOtpItem }>('/api/auth/otp/generate-for-user', {
        method: 'POST',
        body: JSON.stringify({ userCode: selectedUserCode }),
      });
      setFeedback(
        `OTP ${res.otpRequest.otpCode} created & approved for ${res.otpRequest.userName} (${res.otpRequest.userCode}).`
      );
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to generate OTP');
    } finally {
      setCreating(false);
    }
  };

  const handleApproveAndSend = async (item: PendingOtpItem) => {
    setError('');
    setApprovingId(item.id);
    try {
      const res = await apiFetch<{ otpRequest: PendingOtpItem }>(`/api/auth/otp/${item.id}/approve`, {
        method: 'POST',
      });
      await loadData();
      if (res.otpRequest.whatsappShareUrl) {
        window.open(res.otpRequest.whatsappShareUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      setError(err.message || 'Could not approve OTP');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDismiss = async (id: string) => {
    try {
      await apiFetch(`/api/auth/otp/${id}`, { method: 'DELETE' });
      await loadData();
    } catch {
      // ignore
    }
  };

  const copyOtp = (item: PendingOtpItem) => {
    if (!item.otpCode) return;
    const text = `SVR Hardware OTP for ${item.userName} (${item.userCode}): ${item.otpCode}`;
    navigator.clipboard?.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const activeCount = otps.filter((o) => !o.expired).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-extrabold text-brand-navy text-sm sm:text-base min-w-0">
          <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="truncate">
            {lang === 'te'
              ? 'WhatsApp OTP డెస్క్ (ఆమోదించండి / సృష్టించండి)'
              : 'WhatsApp OTP Desk (Approve, Send & Create)'}
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shrink-0">
          {activeCount} Active
        </span>
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">
        {lang === 'te'
          ? 'వినియోగదారుల పాస్‌వర్డ్ మార్పు OTP అభ్యర్థనలను ఇక్కడే ఆమోదించి WhatsApp లో పంపండి, లేదా ఏ యూజర్‌కైనా కొత్త OTP సృష్టించండి.'
          : 'Approve and send incoming password-reset OTPs on WhatsApp, or create a fresh OTP directly for any customer or staff user.'}
      </p>

      {/* Create / Generate OTP for Any User */}
      <form
        onSubmit={handleGenerateOtp}
        className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
      >
        <div className="text-xs font-extrabold text-brand-navy flex items-center gap-1.5">
          <PlusCircle className="w-3.5 h-3.5 text-brand-amber" />
          {lang === 'te' ? 'యూజర్ కోసం కొత్త OTP సృష్టించండి' : 'Create & Approve New OTP for User'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={lang === 'te' ? 'పేరు / ID / ఫోన్ వెతకండి...' : 'Search Name / ID / Phone...'}
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={selectedUserCode}
              onChange={(e) => setSelectedUserCode(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
            >
              {lookupUsers.length === 0 ? (
                <option value="">No users found</option>
              ) : (
                lookupUsers.map((u) => (
                  <option key={u.id} value={u.userCode}>
                    {u.userCode} • {u.name} ({u.role})
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={creating || !selectedUserCode}
              className="w-full py-2 px-3 rounded-lg bg-brand-navy hover:bg-brand-blue disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              {creating ? '...' : lang === 'te' ? 'OTP సృష్టించు' : 'Create OTP'}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {feedback}
        </div>
      )}

      {/* Pending / Active Queue */}
      {otps.length === 0 ? (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
          {lang === 'te'
            ? 'ప్రస్తుతం పెండింగ్‌లో ఉన్న OTP అభ్యర్థనలు లేవు.'
            : 'No active password reset OTP requests right now.'}
        </div>
      ) : (
        <div className={`space-y-2 ${compact ? 'max-h-56' : 'max-h-[420px]'} overflow-y-auto`}>
          {otps.map((o) => (
            <div
              key={o.id}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="font-bold text-slate-900 break-words">
                  {o.userName} ({o.userCode}){' '}
                  <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">
                    {o.userRole}
                  </span>
                </div>
                <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{o.phone}</span>
                  {o.otpCode && (
                    <span className="font-mono font-extrabold text-brand-navy bg-white px-2 py-0.5 rounded border border-slate-300">
                      OTP: {o.otpCode}
                    </span>
                  )}
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      o.expired
                        ? 'bg-rose-100 text-rose-700'
                        : o.deliveryStatus === 'approved' || o.deliveryStatus === 'sent'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {o.expired ? 'Expired' : o.deliveryStatus}
                  </span>
                  {o.approvedBy && (
                    <span className="text-[10px] text-slate-500">• {o.approvedBy}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {o.otpCode && !o.expired && (
                  <button
                    type="button"
                    onClick={() => copyOtp(o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100"
                  >
                    {copiedId === o.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === o.id ? 'Copied' : 'Copy'}
                  </button>
                )}

                {!o.expired && o.deliveryStatus !== 'approved' && (
                  <button
                    type="button"
                    disabled={approvingId === o.id}
                    onClick={() => handleApproveAndSend(o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-navy hover:bg-brand-blue text-white font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    {approvingId === o.id ? '...' : 'Approve & Send'}
                  </button>
                )}

                {o.whatsappShareUrl && !o.expired && (
                  <a
                    href={o.whatsappShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => handleDismiss(o.id)}
                  title="Dismiss"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
