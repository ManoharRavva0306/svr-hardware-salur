import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../api/client';
import type { SupplierBill, SupplierShopGroup, SupplierSummary } from '../../types';
import {
  Building2,
  PlusCircle,
  Search,
  Wallet,
  Calendar,
  MapPin,
  Receipt,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Trash2,
  IndianRupee,
} from 'lucide-react';

export const OwnerStockBuyersPanel: React.FC = () => {
  const { lang, syncTick } = useApp();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [bills, setBills] = useState<SupplierBill[]>([]);
  const [summary, setSummary] = useState<SupplierSummary>({
    totalBillsCount: 0,
    pendingBillsCount: 0,
    totalBilledAmount: 0,
    totalPaidAmount: 0,
    totalBalancePayable: 0,
  });
  const [byShop, setByShop] = useState<SupplierShopGroup[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [shopFilter, setShopFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'settled'>('all');

  // New purchase bill form
  const [billNo, setBillNo] = useState('');
  const [shopName, setShopName] = useState('');
  const [place, setPlace] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDate, setBillDate] = useState(todayStr);
  const [initialPaid, setInitialPaid] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Active collection payment drawer per bill
  const [payingBillId, setPayingBillId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayStr);
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'bank' | 'cheque'>('cash');
  const [collectedBy, setCollectedBy] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const loadBills = async () => {
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (shopFilter) params.set('shopName', shopFilter);
      params.set('status', statusFilter);

      const data = await apiFetch<{
        bills: SupplierBill[];
        summary: SupplierSummary;
        byShop: SupplierShopGroup[];
      }>(`/api/suppliers/bills?${params.toString()}`);

      setBills(data.bills || []);
      setSummary(data.summary);
      setByShop(data.byShop || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadBills();
  }, [syncTick, searchQ, shopFilter, statusFilter]);

  const handleShopInputChange = (val: string) => {
    setShopName(val);
    const matched = byShop.find((s) => s.shopName.toLowerCase() === val.trim().toLowerCase());
    if (matched && !place.trim()) {
      setPlace(matched.place);
    }
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ bill: SupplierBill }>('/api/suppliers/bills', {
        method: 'POST',
        body: JSON.stringify({
          billNo,
          shopName,
          place,
          billAmount: Number(billAmount),
          billDate,
          initialPaidAmount: initialPaid ? Number(initialPaid) : 0,
          notes,
        }),
      });
      setSuccessMsg(
        `Added Bill #${res.bill.billNo} (${res.bill.shopName}, ${res.bill.place}) — Balance ${fmt(res.bill.balanceDue)}`
      );
      setBillNo('');
      setShopName('');
      setPlace('');
      setBillAmount('');
      setInitialPaid('');
      setNotes('');
      await loadBills();
    } catch (err: any) {
      setError(err.message || 'Failed to save purchase bill');
    } finally {
      setSubmitting(false);
    }
  };

  const openPaymentDrawer = (bill: SupplierBill) => {
    if (payingBillId === bill.id) {
      setPayingBillId(null);
      return;
    }
    setPayingBillId(bill.id);
    setPayAmount(String(bill.balanceDue));
    setPayDate(todayStr);
    setPayMode('cash');
    setCollectedBy('');
    setPayNotes('');
  };

  const handleRecordCollection = async (e: React.FormEvent, billId: string) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSavingPayment(true);
    try {
      const res = await apiFetch<{ bill: SupplierBill }>(`/api/suppliers/bills/${billId}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payAmount),
          paymentDate: payDate,
          paymentMode: payMode,
          collectedBy,
          notes: payNotes,
        }),
      });
      setSuccessMsg(
        `Collection payment saved for Bill #${res.bill.billNo} (${res.bill.shopName}). Remaining balance: ${fmt(
          res.bill.balanceDue
        )}`
      );
      setPayingBillId(null);
      await loadBills();
    } catch (err: any) {
      setError(err.message || 'Failed to save collection payment');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeleteBill = async (bill: SupplierBill) => {
    if (!window.confirm(`Delete supplier bill #${bill.billNo} (${bill.shopName})?`)) return;
    try {
      await apiFetch(`/api/suppliers/bills/${bill.id}`, { method: 'DELETE' });
      await loadBills();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{lang === 'te' ? 'మొత్తం స్టాక్ కొనుగోలు బిల్లులు' : 'Total Stock Purchased'}</span>
            <Receipt className="w-4 h-4 text-brand-navy shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-brand-navy mt-1.5 tabular-nums break-words">
            {fmt(summary.totalBilledAmount)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{summary.totalBillsCount} wholesale bills</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{lang === 'te' ? 'కలెక్షన్‌లో చెల్లించినది' : 'Total Given on Collection'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1.5 tabular-nums break-words">
            {fmt(summary.totalPaidAmount)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Paid to wholesale shops</div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between text-xs font-bold text-rose-700">
            <span>{lang === 'te' ? 'ఇవ్వాల్సిన మిగులు బాకీ (క్రెడిట్)' : 'Pending Credit Payable'}</span>
            <Wallet className="w-4 h-4 text-rose-600 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-rose-600 mt-1.5 tabular-nums break-words">
            {fmt(summary.totalBalancePayable)}
          </div>
          <div className="text-[11px] text-rose-500 mt-0.5 font-semibold">
            {summary.pendingBillsCount} bills due for collection
          </div>
        </div>
      </div>

      {/* Add New Stock Buyer Bill Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Building2 className="w-5 h-5 text-brand-amber shrink-0" />
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-brand-navy">
              {lang === 'te'
                ? 'స్టాక్ కొనుగోలు సప్లయర్ల బిల్లులు (మనం సరుకు కొనే షాపులు)'
                : 'Stock Buyers / Wholesale Purchase Ledger (From Where We Buy)'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'te'
                ? 'బిల్ నంబర్, షాప్ పేరు, ఊరు, బిల్లు మొత్తం మరియు తేదీ నమోదు చేయండి. కలెక్షన్‌కు వచ్చినప్పుడు బాకీ చూసి చెల్లించండి.'
                : 'Save Bill No, Shop Name, Place, Bill Amount & Date so when suppliers visit for collection you can pay against exact remaining credit.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleCreateBill} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bill No *</label>
              <input
                type="text"
                required
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                placeholder="e.g. INV-1042"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Their Shop Name *</label>
              <input
                type="text"
                required
                list="svr-supplier-shops"
                value={shopName}
                onChange={(e) => handleShopInputChange(e.target.value)}
                placeholder="e.g. Sri Sai Agencies"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
              />
              <datalist id="svr-supplier-shops">
                {Array.from(new Set(byShop.map((s) => s.shopName))).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Place / City *</label>
              <input
                type="text"
                required
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="e.g. Vizianagaram"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bill Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder="25000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bill Date *</label>
              <input
                type="date"
                required
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Advance / Initial Paid (₹, optional)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={initialPaid}
                onChange={(e) => setInitialPaid(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Notes / Items Purchased (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. 20 PP Rope coils, shade net"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-blue text-white text-sm font-bold"
            >
              <PlusCircle className="w-4 h-4 text-amber-400" />
              {submitting ? 'Saving...' : lang === 'te' ? 'బిల్లు సేవ్ చేయండి' : 'Save Purchase Bill'}
            </button>
          </div>
        </form>
      </div>

      {/* Per-Shop Credit Quick Filter */}
      {byShop.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-brand-navy uppercase tracking-wide">
              Shop-wise Credit Summary (Tap a shop when collector visits)
            </div>
            {shopFilter && (
              <button
                type="button"
                onClick={() => setShopFilter('')}
                className="text-xs font-bold text-brand-blue hover:underline"
              >
                Show All Shops
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {byShop.map((s) => {
              const active = shopFilter.toLowerCase() === s.shopName.toLowerCase();
              return (
                <button
                  key={`${s.shopName}-${s.place}`}
                  type="button"
                  onClick={() => setShopFilter(active ? '' : s.shopName)}
                  className={`text-left px-3 py-2 rounded-xl border text-xs transition ${
                    active
                      ? 'bg-brand-navy text-white border-brand-navy'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="font-extrabold">
                    {s.shopName}{' '}
                    <span className={active ? 'text-slate-200 font-normal' : 'text-slate-500 font-normal'}>
                      • {s.place}
                    </span>
                  </div>
                  <div
                    className={`font-bold mt-0.5 tabular-nums ${
                      active
                        ? 'text-amber-300'
                        : s.balanceDue > 0
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    {s.balanceDue > 0 ? `Due: ${fmt(s.balanceDue)}` : 'All Settled ✓'} ({s.billsCount})
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bills Search & Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search by Bill No, Shop Name, or Place..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(['all', 'pending', 'settled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-xl text-xs font-bold capitalize border ${
                  statusFilter === st
                    ? 'bg-brand-navy text-white border-brand-navy'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st === 'pending' ? 'Credit Due' : st === 'settled' ? 'Paid / Settled' : 'All'}
              </button>
            ))}
          </div>
        </div>

        {bills.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-2xl">
            No supplier purchase bills matched your filter.
          </div>
        ) : (
          <div className="space-y-3">
            {bills.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 min-w-0"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-brand-navy text-amber-300 font-mono text-xs font-extrabold">
                        Bill #{b.billNo}
                      </span>
                      <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                        {b.shopName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-600 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                        <MapPin className="w-3 h-3 text-brand-amber" />
                        {b.place}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="w-3 h-3" />
                        {b.billDate}
                      </span>
                    </div>
                    {b.notes && <p className="text-xs text-slate-600">{b.notes}</p>}
                  </div>

                  {/* Financial Breakdown */}
                  <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                    <div className="bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Bill Amt</div>
                      <div className="font-extrabold text-slate-800 tabular-nums">{fmt(b.billAmount)}</div>
                    </div>
                    <div className="bg-white px-3 py-1.5 rounded-xl border border-emerald-200">
                      <div className="text-[10px] text-emerald-600 font-bold uppercase">Given</div>
                      <div className="font-extrabold text-emerald-700 tabular-nums">{fmt(b.paidAmount)}</div>
                    </div>
                    <div
                      className={`px-3 py-1.5 rounded-xl border ${
                        b.balanceDue > 0
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase">Balance Credit</div>
                      <div className="font-extrabold tabular-nums">
                        {b.balanceDue > 0 ? fmt(b.balanceDue) : 'Settled ✓'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center gap-2">
                    {b.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => openPaymentDrawer(b)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        {payingBillId === b.id ? 'Cancel Payment' : 'Give Collection Payment'}
                      </button>
                    )}

                    {b.payments.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(expandedHistoryId === b.id ? null : b.id)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100"
                      >
                        {expandedHistoryId === b.id ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        Payments ({b.payments.length})
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteBill(b)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>

                {/* Collection Payment Drawer */}
                {payingBillId === b.id && (
                  <form
                    onSubmit={(e) => handleRecordCollection(e, b.id)}
                    className="bg-white rounded-xl border border-emerald-300 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-emerald-900">
                      <span>Record Collection Payment for Bill #{b.billNo}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPayAmount(String(b.balanceDue))}
                          className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                        >
                          Full ({fmt(b.balanceDue)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayAmount(String(Math.round((b.balanceDue / 2) * 100) / 100))}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 hover:bg-slate-200"
                        >
                          Half
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                          Amount Given (₹) *
                        </label>
                        <input
                          type="number"
                          required
                          min="0.01"
                          max={b.balanceDue}
                          step="0.01"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Date *</label>
                        <input
                          type="date"
                          required
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Mode</label>
                        <select
                          value={payMode}
                          onChange={(e) => setPayMode(e.target.value as any)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                        >
                          <option value="cash">Cash</option>
                          <option value="upi">UPI / PhonePe / GPay</option>
                          <option value="bank">Bank / NEFT / RTGS</option>
                          <option value="cheque">Cheque</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                          Collected By (Name)
                        </label>
                        <input
                          type="text"
                          value={collectedBy}
                          onChange={(e) => setCollectedBy(e.target.value)}
                          placeholder="Collector name"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        placeholder="Payment note / reference (optional)"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={savingPayment}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                      >
                        {savingPayment ? 'Saving...' : 'Confirm & Deduct Credit'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Collection Payments History */}
                {expandedHistoryId === b.id && b.payments.length > 0 && (
                  <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5">
                    <div className="text-[11px] font-extrabold text-slate-500 uppercase">
                      Collection Payment History
                    </div>
                    {b.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-slate-100"
                      >
                        <div className="text-slate-700">
                          <span className="font-bold text-emerald-700">{fmt(p.amount)}</span>{' '}
                          <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-100 font-bold">
                            {p.paymentMode}
                          </span>
                          {p.collectedBy && <span className="text-slate-500"> • Collected by: {p.collectedBy}</span>}
                          {p.notes && <span className="text-slate-400"> ({p.notes})</span>}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{p.paymentDate}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
