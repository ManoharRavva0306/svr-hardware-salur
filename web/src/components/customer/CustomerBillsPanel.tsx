import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { Bill } from '../../types';
import { BillReceiptModal } from '../common/BillReceiptModal';
import { FileText, Search, Receipt, Wallet, CheckCircle2 } from 'lucide-react';

export const CustomerBillsPanel: React.FC = () => {
  const { user, lang, syncTick } = useApp();
  const t = useT(lang);

  const [bills, setBills] = useState<Bill[]>([]);
  const [summary, setSummary] = useState({ totalBilled: 0, totalPaid: 0, netCreditBalance: 0 });
  const [searchQ, setSearchQ] = useState('');
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ bills: Bill[]; summary: typeof summary }>('/api/bills')
      .then((data) => {
        if (!active) return;
        setBills(data.bills);
        setSummary(data.summary);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [syncTick]);

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return bills;
    return bills.filter(
      (b) =>
        b.billNumber.toLowerCase().includes(q) ||
        b.personWhoTook.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.billDate.toLowerCase().includes(q) ||
        b.items.some((i) => i.productName.toLowerCase().includes(q))
    );
  }, [bills, searchQ]);

  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      {/* Credit Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{t.creditBalance}</span>
            <Wallet className="w-4 h-4 text-rose-500" />
          </div>
          <div
            className={`text-2xl font-extrabold mt-2 ${
              summary.netCreditBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {fmt(summary.netCreditBalance)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {user?.name} ({user?.userCode})
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{t.totalBilled}</span>
            <Receipt className="w-4 h-4 text-brand-blue" />
          </div>
          <div className="text-2xl font-extrabold text-brand-navy mt-2">{fmt(summary.totalBilled)}</div>
          <div className="text-[11px] text-slate-400 mt-1">{bills.length} entries saved digitally</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{t.totalPaid}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">{fmt(summary.totalPaid)}</div>
          <div className="text-[11px] text-slate-400 mt-1">Instant digital verification</div>
        </div>
      </div>

      {/* Saved Bills & Credit Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-brand-navy">{t.navMyBills}</h3>
          <div className="relative w-full sm:w-72">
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
          <div className="py-8 text-center text-sm text-slate-500">No bills or credit records yet.</div>
        ) : (
          <div className="space-y-3">
            {filtered.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl border border-slate-200 hover:border-brand-blue/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-brand-navy text-sm">{b.billNumber}</span>
                    <span className="text-xs text-slate-500">{b.billDate.slice(0, 10)}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        b.billType === 'payment'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.billType === 'auto_bill'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {b.billType === 'payment'
                        ? 'Payment Received'
                        : b.billType === 'auto_bill'
                          ? 'Auto Bill'
                          : 'Daily Credit'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>{t.personWhoTook}:</strong> {b.personWhoTook || '—'}
                  </div>
                  {b.description && <div className="text-xs text-slate-500">{b.description}</div>}
                  {b.items.length > 0 && (
                    <div className="text-[11px] text-slate-500">
                      {b.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="text-right">
                    <div className="text-sm font-extrabold text-slate-900">{fmt(b.totalAmount)}</div>
                    <div
                      className={`text-xs font-bold ${
                        b.creditAdded > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {b.creditAdded > 0
                        ? `+${fmt(b.creditAdded)} Credit`
                        : `${fmt(Math.abs(b.creditAdded))} Paid`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBill(b)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-brand-navy hover:text-white text-slate-700 text-xs font-bold transition"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {lang === 'te' ? 'బిల్లు చూడండి' : 'View Bill'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <BillReceiptModal bill={selectedBill} lang={lang} onClose={() => setSelectedBill(null)} />
    </div>
  );
};
