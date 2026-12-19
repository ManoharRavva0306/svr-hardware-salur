import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { apiFetch, resolveApiUrl } from '../../api/client';
import { QRCodeSVG } from 'qrcode.react';
import {
  Users,
  Wallet,
  Receipt,
  ClipboardList,
  PackagePlus,
  MessageCircle,
  Smartphone,
  Copy,
  Check,
  Download,
  ShieldCheck,
  Printer,
} from 'lucide-react';

interface DashboardStats {
  totalCustomers: number;
  totalStaff: number;
  totalProducts: number;
  totalOutstandingCredit: number;
  todayBilledAmount: number;
  todayBillsCount: number;
  pendingCustomerOrders: number;
  pendingStaffShopRequests: number;
  pendingOtpRequests: number;
  lanUrls: string[];
}

interface PendingOtp {
  id: string;
  userCode: string;
  userName: string;
  userRole: string;
  phone: string;
  otpCode: string | null;
  deliveryChannel: string;
  deliveryStatus: string;
  deliveryDetail: string;
  expired: boolean;
  createdAt: string;
  whatsappShareUrl: string | null;
}

interface Props {
  onNavigateTab: (tab: string) => void;
  accessMode?: string;
  onRefreshCatalog?: () => void;
}

export const OwnerDashboardOverview: React.FC<Props> = ({
  onNavigateTab,
  accessMode = 'owner_only',
  onRefreshCatalog,
}) => {
  const { lang, syncTick } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [otps, setOtps] = useState<PendingOtp[]>([]);
  const [copiedUrl, setCopiedUrl] = useState('');
  const [togglingAccess, setTogglingAccess] = useState(false);

  const toggleAccessMode = async () => {
    setTogglingAccess(true);
    try {
      const next = accessMode === 'owner_only' ? 'all_members' : 'owner_only';
      await apiFetch('/api/catalog/settings', {
        method: 'PATCH',
        body: JSON.stringify({ access_mode: next }),
      });
      onRefreshCatalog?.();
    } finally {
      setTogglingAccess(false);
    }
  };

  const load = async () => {
    try {
      const [s, o] = await Promise.all([
        apiFetch<DashboardStats>('/api/owner/dashboard'),
        apiFetch<{ otpRequests: PendingOtp[] }>('/api/auth/otp/pending'),
      ]);
      setStats(s);
      setOtps(o.otpRequests);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, [syncTick]);

  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const primarySyncUrl = stats?.lanUrls?.[0] || window.location.origin;

  const copyLink = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(''), 1800);
  };

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-rose-300 transition"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{lang === 'te' ? 'మొత్తం కస్టమర్ బాకీ' : 'Total Outstanding Credit'}</span>
            <Wallet className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-2">
            {fmt(stats?.totalOutstandingCredit || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Click to manage credit &amp; bills</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-brand-blue transition"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{lang === 'te' ? 'నేటి బిల్లులు' : "Today's Billed Total"}</span>
            <Receipt className="w-4 h-4 text-brand-blue" />
          </div>
          <div className="text-2xl font-extrabold text-brand-navy mt-2">
            {fmt(stats?.todayBilledAmount || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {stats?.todayBillsCount || 0} bills generated today
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('orders')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-amber-400 transition"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{lang === 'te' ? 'పెండింగ్ కస్టమర్ ఆర్డర్లు' : 'Active Customer Orders'}</span>
            <ClipboardList className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-2">
            {stats?.pendingCustomerOrders || 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Update arrival &amp; dispatch live</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('customers')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-emerald-400 transition"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{lang === 'te' ? 'కస్టమర్లు & సిబ్బంది' : 'Customers & Staff'}</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            {stats?.totalCustomers || 0} / {stats?.totalStaff || 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {stats?.pendingStaffShopRequests || 0} staff shop requests pending
          </div>
        </button>
      </div>

      {/* Website & Mobile Sync Card + WhatsApp OTP Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row items-center gap-5">
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 shrink-0">
            <QRCodeSVG value={primarySyncUrl} size={116} />
          </div>
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 text-brand-navy font-extrabold text-base">
              <Smartphone className="w-5 h-5 text-brand-amber" />
              <span>
                {lang === 'te'
                  ? 'వెబ్‌సైట్ & మొబైల్ యాప్ సింక్ లింక్'
                  : 'Website & Mobile App Live Sync Link'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Open this link on any phone browser or paste into the Android App&apos;s Server Connection setting (on the same Wi-Fi) for instant live sync:
            </p>
            <div className="space-y-1.5">
              {(stats?.lanUrls?.length ? stats.lanUrls : [window.location.origin]).map((url) => (
                <div
                  key={url}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-mono text-slate-800"
                >
                  <span className="truncate">{url}</span>
                  <button
                    type="button"
                    onClick={() => copyLink(url)}
                    className="inline-flex items-center gap-1 text-brand-blue font-sans font-bold shrink-0"
                  >
                    {copiedUrl === url ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedUrl === url ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href={resolveApiUrl('/download/svr-hardware-app.apk')}
                download="SVR-Hardware-Mobile.apk"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-bold hover:bg-brand-blue"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                Download Android APK
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Sri Venkata Ramana Hardware & Plastic Ropes\nWebsite: ${primarySyncUrl}\nAndroid App Download: ${primarySyncUrl}/download/svr-hardware-app.apk`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Share App Link on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onNavigateTab('poster')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Shop QR Poster (EN + తెలుగు)
              </button>
            </div>
          </div>
        </div>

        {/* WhatsApp OTP Desk */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-brand-navy text-base">
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              <span>WhatsApp OTP Desk (Password Resets)</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              {otps.filter((o) => !o.expired).length} Active
            </span>
          </div>
          <p className="text-xs text-slate-500">
            When users request a password change OTP, automated WhatsApp API sends it directly (if configured), or you can send it in 1 click from here:
          </p>

          {otps.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
              No active password reset OTP requests right now.
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {otps.map((o) => (
                <div
                  key={o.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {o.userName} ({o.userCode}) • {o.phone}
                    </div>
                    <div className="text-slate-500">
                      {o.otpCode ? (
                        <>
                          OTP: <strong className="text-brand-navy">{o.otpCode}</strong> •{' '}
                        </>
                      ) : null}
                      {o.expired ? 'Expired' : o.deliveryStatus}
                    </div>
                  </div>
                  {o.whatsappShareUrl && !o.expired && (
                    <a
                      href={o.whatsappShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                    >
                      Send WhatsApp
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Portal Access Mode Switch + Quick Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <ShieldCheck className={`w-5 h-5 shrink-0 ${accessMode === 'owner_only' ? 'text-amber-600' : 'text-emerald-600'}`} />
          <div>
            <div className="font-extrabold text-brand-navy">
              Portal Access Mode:{' '}
              <span className={accessMode === 'owner_only' ? 'text-amber-700' : 'text-emerald-700'}>
                {accessMode === 'owner_only' ? 'Owner Only (Locked for Others)' : 'All Members Enabled (Customers & Staff)'}
              </span>
            </div>
            <div className="text-slate-500">
              {accessMode === 'owner_only'
                ? 'Only Owner can sign in right now. Customers & Staff logins are blocked until you enable them.'
                : 'Owner, Staff, and Customers can log in with their User ID and password.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={togglingAccess}
          onClick={toggleAccessMode}
          className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold border transition ${
            accessMode === 'owner_only'
              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
              : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
          }`}
        >
          {togglingAccess
            ? '...'
            : accessMode === 'owner_only'
              ? 'Enable Customer & Staff Logins'
              : 'Switch Back to Owner-Only'}
        </button>
      </div>

      {/* Quick Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="px-4 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-brand-blue"
        >
          + Open Auto Billing / Add Credit
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('customers')}
          className="px-4 py-2.5 rounded-xl bg-brand-amber text-white text-xs font-bold hover:bg-amber-600"
        >
          + Add Customer / Staff
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('catalog')}
          className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200"
        >
          + Manage Products &amp; Categories
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('shop_requests')}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-50 text-purple-900 border border-purple-200 text-xs font-bold hover:bg-purple-100"
        >
          <PackagePlus className="w-4 h-4" />
          Staff Shop Requests ({stats?.pendingStaffShopRequests || 0})
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('poster')}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
        >
          <Printer className="w-4 h-4" />
          Print Shop QR Poster (App + Web Link)
        </button>
      </div>
    </div>
  );
};
