import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { apiFetch, resolveApiUrl } from '../../api/client';
import type { ShopSettings } from '../../types';
import { QRCodeSVG } from 'qrcode.react';
import { OtpDeskPanel } from '../common/OtpDeskPanel';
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
  Building2,
  CalendarClock,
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
  totalSupplierPayable?: number;
  pendingSupplierBillsCount?: number;
  lastUpdatedAt?: string;
  lanUrls: string[];
}

interface Props {
  onNavigateTab: (tab: string) => void;
  accessMode?: string;
  settings?: ShopSettings | null;
  onRefreshCatalog?: () => void;
}

export const OwnerDashboardOverview: React.FC<Props> = ({
  onNavigateTab,
  accessMode = 'owner_only',
  settings,
  onRefreshCatalog,
}) => {
  const { lang, syncTick } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [copiedUrl, setCopiedUrl] = useState('');
  const [togglingAccess, setTogglingAccess] = useState(false);

  const [updateDateInput, setUpdateDateInput] = useState(
    settings?.last_updated_at || new Date().toISOString().slice(0, 10)
  );
  const [updateNoteInput, setUpdateNoteInput] = useState(settings?.last_update_note_en || '');
  const [savingUpdateDate, setSavingUpdateDate] = useState(false);
  const [updateSavedBanner, setUpdateSavedBanner] = useState('');

  useEffect(() => {
    if (settings?.last_updated_at) setUpdateDateInput(settings.last_updated_at);
    if (settings?.last_update_note_en !== undefined) setUpdateNoteInput(settings.last_update_note_en);
  }, [settings?.last_updated_at, settings?.last_update_note_en]);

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

  const saveUpdateDate = async (overrideDate?: string) => {
    const finalDate = overrideDate || updateDateInput || new Date().toISOString().slice(0, 10);
    setSavingUpdateDate(true);
    setUpdateSavedBanner('');
    try {
      await apiFetch('/api/catalog/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          last_updated_at: finalDate,
          last_update_note_en: updateNoteInput.trim(),
        }),
      });
      setUpdateDateInput(finalDate);
      setUpdateSavedBanner(`Published update date (${finalDate}) to Website & Mobile App!`);
      onRefreshCatalog?.();
    } finally {
      setSavingUpdateDate(false);
    }
  };

  const load = async () => {
    try {
      const s = await apiFetch<DashboardStats>('/api/owner/dashboard');
      setStats(s);
      if (!settings?.last_updated_at && s.lastUpdatedAt) {
        setUpdateDateInput(s.lastUpdatedAt);
      }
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
    <div className="space-y-5 sm:space-y-6 min-w-0">
      {/* KPI Grid (Mobile-Safe Sizing — Zero Number Overflow) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm hover:border-rose-300 transition min-w-0 overflow-hidden"
        >
          <div className="flex items-start justify-between gap-1 text-[11px] sm:text-xs font-bold text-slate-500">
            <span className="leading-tight min-w-0">
              {lang === 'te' ? 'కస్టమర్ బాకీ (క్రెడిట్)' : 'Total Outstanding Credit'}
            </span>
            <Wallet className="w-4 h-4 text-rose-500 shrink-0" />
          </div>
          <div className="text-base min-[420px]:text-lg sm:text-2xl font-extrabold text-rose-600 mt-1.5 sm:mt-2 tabular-nums break-words leading-tight">
            {fmt(stats?.totalOutstandingCredit || 0)}
          </div>
          <div className="text-[10.5px] sm:text-[11px] text-slate-400 mt-1 truncate">
            Manage credit &amp; bills
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm hover:border-brand-blue transition min-w-0 overflow-hidden"
        >
          <div className="flex items-start justify-between gap-1 text-[11px] sm:text-xs font-bold text-slate-500">
            <span className="leading-tight min-w-0">
              {lang === 'te' ? 'నేటి బిల్లులు' : "Today's Billed Total"}
            </span>
            <Receipt className="w-4 h-4 text-brand-blue shrink-0" />
          </div>
          <div className="text-base min-[420px]:text-lg sm:text-2xl font-extrabold text-brand-navy mt-1.5 sm:mt-2 tabular-nums break-words leading-tight">
            {fmt(stats?.todayBilledAmount || 0)}
          </div>
          <div className="text-[10.5px] sm:text-[11px] text-slate-400 mt-1 truncate">
            {stats?.todayBillsCount || 0} bills generated today
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('orders')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm hover:border-amber-400 transition min-w-0 overflow-hidden"
        >
          <div className="flex items-start justify-between gap-1 text-[11px] sm:text-xs font-bold text-slate-500">
            <span className="leading-tight min-w-0">
              {lang === 'te' ? 'కస్టమర్ ఆర్డర్లు' : 'Active Customer Orders'}
            </span>
            <ClipboardList className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="text-base min-[420px]:text-lg sm:text-2xl font-extrabold text-amber-600 mt-1.5 sm:mt-2 tabular-nums leading-tight">
            {stats?.pendingCustomerOrders || 0}
          </div>
          <div className="text-[10.5px] sm:text-[11px] text-slate-400 mt-1 truncate">
            Arrival &amp; dispatch live
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('customers')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm hover:border-emerald-400 transition min-w-0 overflow-hidden"
        >
          <div className="flex items-start justify-between gap-1 text-[11px] sm:text-xs font-bold text-slate-500">
            <span className="leading-tight min-w-0">
              {lang === 'te' ? 'కస్టమర్లు & సిబ్బంది' : 'Customers & Staff'}
            </span>
            <Users className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-base min-[420px]:text-lg sm:text-2xl font-extrabold text-emerald-700 mt-1.5 sm:mt-2 tabular-nums leading-tight">
            {stats?.totalCustomers || 0} / {stats?.totalStaff || 0}
          </div>
          <div className="text-[10.5px] sm:text-[11px] text-slate-400 mt-1 truncate">
            {stats?.pendingStaffShopRequests || 0} stock req pending
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('suppliers')}
          className="col-span-2 sm:col-span-1 text-left bg-white rounded-2xl border border-amber-200 p-3 sm:p-4 shadow-sm hover:border-amber-500 transition min-w-0 overflow-hidden"
        >
          <div className="flex items-start justify-between gap-1 text-[11px] sm:text-xs font-bold text-amber-800">
            <span className="leading-tight min-w-0">
              {lang === 'te' ? 'స్టాక్ కొనుగోలు బాకీ' : 'Stock Buyers Payable'}
            </span>
            <Building2 className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="text-base min-[420px]:text-lg sm:text-2xl font-extrabold text-amber-900 mt-1.5 sm:mt-2 tabular-nums break-words leading-tight">
            {fmt(stats?.totalSupplierPayable || 0)}
          </div>
          <div className="text-[10.5px] sm:text-[11px] text-amber-700 mt-1 truncate">
            {stats?.pendingSupplierBillsCount || 0} wholesale bills due
          </div>
        </button>
      </div>

      {/* Website & Mobile Sync Card + Shared WhatsApp OTP Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center gap-4 sm:gap-5 min-w-0">
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 shrink-0">
            <QRCodeSVG value={primarySyncUrl} size={112} />
          </div>
          <div className="space-y-2 flex-1 min-w-0 w-full">
            <div className="flex items-center gap-2 text-brand-navy font-extrabold text-sm sm:text-base">
              <Smartphone className="w-5 h-5 text-brand-amber shrink-0" />
              <span className="leading-snug">
                {lang === 'te'
                  ? 'వెబ్‌సైట్ & మొబైల్ యాప్ సింక్ లింక్'
                  : 'Website & Mobile App Live Sync Link'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Open this link on any phone browser or paste into the Android App&apos;s Server Connection setting (on the same Wi-Fi) for instant live sync:
            </p>
            <div className="space-y-1.5">
              {(stats?.lanUrls?.length ? stats.lanUrls : [window.location.origin]).map((url) => (
                <div
                  key={url}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-mono text-slate-800 min-w-0"
                >
                  <span className="truncate min-w-0">{url}</span>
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

        {/* Shared WhatsApp OTP Desk (Owner & Staff) */}
        <OtpDeskPanel compact />
      </div>

      {/* Latest Update Date (Shown on Website & Mobile App) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-brand-navy">
            <CalendarClock className="w-5 h-5 text-brand-amber shrink-0" />
            <span>
              {lang === 'te'
                ? 'వెబ్‌సైట్ & యాప్ తాజా అప్‌డేట్ తేదీ (అడ్మిన్ ద్వారా)'
                : 'Latest Update Date on Website & Mobile App (Set by Admin)'}
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-brand-navy font-mono text-xs font-bold">
            Active Date: {settings?.last_updated_at || updateDateInput}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <div className="sm:col-span-3">
            <input
              type="date"
              value={updateDateInput}
              onChange={(e) => setUpdateDateInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
            />
          </div>
          <div className="sm:col-span-5">
            <input
              type="text"
              value={updateNoteInput}
              onChange={(e) => setUpdateNoteInput(e.target.value)}
              placeholder="Optional update note (e.g. Paints & PP Ropes updated)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>
          <div className="sm:col-span-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingUpdateDate}
              onClick={() => saveUpdateDate()}
              className="flex-1 px-3 py-2 rounded-xl bg-brand-navy hover:bg-brand-blue text-white text-xs font-bold"
            >
              {savingUpdateDate ? 'Saving...' : 'Save Update Date'}
            </button>
            <button
              type="button"
              disabled={savingUpdateDate}
              onClick={() => saveUpdateDate(new Date().toISOString().slice(0, 10))}
              className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold shrink-0"
            >
              Set Today
            </button>
          </div>
        </div>

        {updateSavedBanner && (
          <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {updateSavedBanner}
          </div>
        )}
      </div>

      {/* Portal Access Mode Switch */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs min-w-0">
          <ShieldCheck className={`w-5 h-5 shrink-0 ${accessMode === 'owner_only' ? 'text-amber-600' : 'text-emerald-600'}`} />
          <div className="min-w-0">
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
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="px-4 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-brand-blue"
        >
          + Open Auto Billing / Add Credit
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('suppliers')}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-900 border border-rose-200 text-xs font-bold hover:bg-rose-100"
        >
          <Building2 className="w-4 h-4" />
          Stock Buyers (Purchase Bills)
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
