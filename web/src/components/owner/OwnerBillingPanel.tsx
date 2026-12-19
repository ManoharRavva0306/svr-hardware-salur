import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT, customerTypeLabel } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { Bill, Category, Product, User } from '../../types';
import { BillReceiptModal } from '../common/BillReceiptModal';
import { Plus, Trash2, Receipt, Wallet, Search, FileText, CheckCircle2, CreditCard, MessageCircle } from 'lucide-react';

interface DraftLineItem {
  key: string;
  productId: string | null;
  productName: string;
  categoryName: string;
  pricingMode: string;
  variantLabel: string;
  weightKg: number;
  quantity: number;
  unitPrice: number;
  perKgPrice: number;
  lineTotal: number;
  pricingNote: string;
}

interface Props {
  products: Product[];
  categories: Category[];
  preselectedCustomer?: User | null;
  preselectedMode?: 'auto_bill' | 'manual_credit' | 'history' | null;
  onClearPreselect?: () => void;
}

export const OwnerBillingPanel: React.FC<Props> = ({
  products,
  preselectedCustomer,
  preselectedMode,
  onClearPreselect,
}) => {
  const { lang, syncTick } = useApp();
  const t = useT(lang);

  const [subTab, setSubTab] = useState<'auto_bill' | 'manual_credit' | 'payment' | 'history'>('auto_bill');
  const [customers, setCustomers] = useState<User[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [summary, setSummary] = useState({ totalBilled: 0, totalPaid: 0, netCreditBalance: 0 });
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);

  // Shared selected customer
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedUserCode, setSelectedUserCode] = useState('');

  // Auto-bill items state
  const [productPickId, setProductPickId] = useState('');
  const [lines, setLines] = useState<DraftLineItem[]>([]);
  const [paymentMode, setPaymentMode] = useState<'credit' | 'cash' | 'upi' | 'partial'>('credit');
  const [paidAmount, setPaidAmount] = useState('0');
  const [personWhoTook, setPersonWhoTook] = useState('');
  const [description, setDescription] = useState('');
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Manual credit / Payment form state
  const [manualAmount, setManualAmount] = useState('');
  const [payReceiveMode, setPayReceiveMode] = useState<'cash' | 'upi'>('cash');

  // History filter state
  const [histQuery, setHistQuery] = useState('');
  const [histType, setHistType] = useState('ALL');
  const [histFrom, setHistFrom] = useState('');
  const [histTo, setHistTo] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    whatsappUrl?: string;
    whatsappStatus?: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedCustomer) {
      setSelectedUserCode(preselectedCustomer.userCode);
      setCustomerSearch(`${preselectedCustomer.userCode} - ${preselectedCustomer.name}`);
      if (preselectedMode === 'history') {
        setHistQuery(preselectedCustomer.userCode);
      }
    }
    if (preselectedMode) {
      setSubTab(preselectedMode);
    }
    if (preselectedCustomer || preselectedMode) {
      onClearPreselect?.();
    }
  }, [preselectedCustomer, preselectedMode, onClearPreselect]);

  const loadData = async () => {
    const [uData, bData] = await Promise.all([
      apiFetch<{ users: User[] }>('/api/users?role=customer'),
      apiFetch<{ bills: Bill[]; summary: typeof summary }>('/api/bills'),
    ]);
    setCustomers(uData.users);
    setBills(bData.bills);
    setSummary(bData.summary);
  };

  useEffect(() => {
    loadData();
  }, [syncTick]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.userCode.toUpperCase() === selectedUserCode.trim().toUpperCase()),
    [customers, selectedUserCode]
  );

  const matchingCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 12);
    return customers
      .filter(
        (c) =>
          c.userCode.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.customerType.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [customers, customerSearch]);

  const recalcLine = (line: DraftLineItem): DraftLineItem => {
    let total = 0;
    if (line.pricingMode === 'weight_kg') {
      total = line.weightKg * line.quantity * line.perKgPrice;
    } else if (line.pricingMode === 'unit_and_kg') {
      if (line.perKgPrice > 0 && line.weightKg > 0 && line.unitPrice === 0) {
        total = line.weightKg * line.quantity * line.perKgPrice;
      } else {
        total = line.quantity * line.unitPrice + (line.unitPrice === 0 ? line.weightKg * line.perKgPrice : 0);
      }
    } else {
      total = line.quantity * line.unitPrice;
    }
    return { ...line, lineTotal: Number(total.toFixed(2)) };
  };

  const addCatalogProductLine = () => {
    const p = products.find((x) => x.id === productPickId);
    if (!p) return;
    const firstVar = p.variants?.[0];
    const line: DraftLineItem = recalcLine({
      key: `${p.id}-${Date.now()}-${Math.random()}`,
      productId: p.id,
      productName: lang === 'te' ? `${p.nameEn} (${p.nameTe})` : p.nameEn,
      categoryName: p.categoryNameEn,
      pricingMode: p.pricingMode,
      variantLabel: firstVar?.label || '',
      weightKg: Number(firstVar?.weightKg ?? p.defaultWeightKg ?? 0),
      quantity: 1,
      unitPrice: Number(firstVar?.price ?? p.basePrice ?? 0),
      perKgPrice: Number(firstVar?.perKgPrice ?? p.perKgPrice ?? 0),
      lineTotal: 0,
      pricingNote: '',
    });
    setLines((prev) => [...prev, line]);
    setProductPickId('');
  };

  const addCustomLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        productId: null,
        productName: '',
        categoryName: 'Custom',
        pricingMode: 'unit',
        variantLabel: '',
        weightKg: 0,
        quantity: 1,
        unitPrice: 0,
        perKgPrice: 0,
        lineTotal: 0,
        pricingNote: '',
      },
    ]);
  };

  const updateLine = (key: string, patch: Partial<DraftLineItem>, skipRecalc = false) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const merged = { ...l, ...patch };
        return skipRecalc ? merged : recalcLine(merged);
      })
    );
  };

  const autoBillTotal = useMemo(
    () => Number(lines.reduce((s, l) => s + Number(l.lineTotal || 0), 0).toFixed(2)),
    [lines]
  );

  const handleSaveAutoBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!selectedUserCode) {
      setFeedback({ type: 'err', text: 'Select a Customer User ID first' });
      return;
    }
    if (lines.length === 0) {
      setFeedback({ type: 'err', text: 'Add at least one item to the bill' });
      return;
    }
    setSaving(true);
    try {
      const data = await apiFetch<{
        bill: Bill;
        whatsappUpdate?: { status: string; whatsappUrl: string };
      }>('/api/bills/auto-bill', {
        method: 'POST',
        body: JSON.stringify({
          userCode: selectedUserCode,
          items: lines,
          paymentMode,
          paidAmount: paymentMode === 'partial' ? Number(paidAmount || 0) : 0,
          personWhoTook: personWhoTook.trim() || selectedCustomer?.name || '',
          description: description.trim(),
          billDate: `${billDate}T${new Date().toTimeString().slice(0, 8)}`,
        }),
      });
      setLines([]);
      setDescription('');
      setPersonWhoTook('');
      setPaidAmount('0');
      setSelectedBill(data.bill);
      setFeedback({
        type: 'ok',
        text: `Bill ${data.bill.billNumber} saved under ${data.bill.customerCode}!`,
        whatsappUrl: data.whatsappUpdate?.whatsappUrl,
        whatsappStatus: data.whatsappUpdate?.status,
      });
      loadData();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManualCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const data = await apiFetch<{
        bill: Bill;
        whatsappUpdate?: { status: string; whatsappUrl: string };
      }>('/api/bills/manual-credit', {
        method: 'POST',
        body: JSON.stringify({
          userCode: selectedUserCode,
          amount: Number(manualAmount),
          personWhoTook,
          description,
          billDate: `${billDate}T${new Date().toTimeString().slice(0, 8)}`,
        }),
      });
      setManualAmount('');
      setPersonWhoTook('');
      setDescription('');
      setFeedback({
        type: 'ok',
        text: `Credit ₹${data.bill.totalAmount} recorded (${data.bill.billNumber}) for ${data.bill.customerCode}`,
        whatsappUrl: data.whatsappUpdate?.whatsappUrl,
        whatsappStatus: data.whatsappUpdate?.status,
      });
      loadData();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const data = await apiFetch<{
        bill: Bill;
        whatsappUpdate?: { status: string; whatsappUrl: string };
      }>('/api/bills/payment', {
        method: 'POST',
        body: JSON.stringify({
          userCode: selectedUserCode,
          amount: Number(manualAmount),
          paymentMode: payReceiveMode,
          personWhoTook,
          description,
          billDate: `${billDate}T${new Date().toTimeString().slice(0, 8)}`,
        }),
      });
      setManualAmount('');
      setPersonWhoTook('');
      setDescription('');
      setFeedback({
        type: 'ok',
        text: `Payment ₹${data.bill.paidAmount} settled (${data.bill.billNumber}) for ${data.bill.customerCode}`,
        whatsappUrl: data.whatsappUpdate?.whatsappUrl,
        whatsappStatus: data.whatsappUpdate?.status,
      });
      loadData();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBill = async (id: string) => {
    if (!window.confirm('Delete this bill/credit entry?')) return;
    await apiFetch(`/api/bills/${id}`, { method: 'DELETE' });
    loadData();
  };

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return bills.filter((b) => {
      if (histType !== 'ALL' && b.customerType !== histType) return false;
      const d = b.billDate.slice(0, 10);
      if (histFrom && d < histFrom) return false;
      if (histTo && d > histTo) return false;
      if (!q) return true;
      return (
        b.billNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerCode.toLowerCase().includes(q) ||
        b.personWhoTook.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.items.some((i) => i.productName.toLowerCase().includes(q))
      );
    });
  }, [bills, histQuery, histType, histFrom, histTo]);

  const customerTypes = useMemo(() => {
    const s = new Set<string>();
    for (const c of customers) if (c.customerType) s.add(c.customerType);
    return Array.from(s);
  }, [customers]);

  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'auto_bill', label: t.autoBillingPos, icon: <Receipt className="w-4 h-4" /> },
          { id: 'manual_credit', label: t.addDailyCredit, icon: <Wallet className="w-4 h-4" /> },
          { id: 'payment', label: t.recordPayment, icon: <CreditCard className="w-4 h-4" /> },
          { id: 'history', label: `Saved Bills (${bills.length})`, icon: <Search className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSubTab(tab.id as any);
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              subTab === tab.id
                ? 'bg-brand-navy text-white border-brand-navy shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border flex flex-wrap items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          {feedback.whatsappUrl && (
            <a
              href={feedback.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {feedback.whatsappStatus === 'sent' ? 'Sent via WhatsApp' : 'Send Update on WhatsApp'}
            </a>
          )}
        </div>
      )}

      {/* Customer Selector Box (shown for auto_bill, manual_credit, payment) */}
      {subTab !== 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                1. Find Customer by User ID, Name, Phone or Type *
              </label>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Type SVR-C001 or Narasimha..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Selected User ID *
              </label>
              <select
                value={selectedUserCode}
                onChange={(e) => setSelectedUserCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              >
                <option value="">-- Choose Customer --</option>
                {matchingCustomers.map((c) => (
                  <option key={c.id} value={c.userCode}>
                    {c.userCode} — {c.name} ({customerTypeLabel(c.customerType, lang)}) | Bal: {fmt(c.creditBalance || 0)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedCustomer && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong className="text-brand-navy text-sm">{selectedCustomer.name}</strong>{' '}
                <span className="px-2 py-0.5 rounded bg-brand-navy text-white font-bold ml-1">
                  {selectedCustomer.userCode}
                </span>{' '}
                <span className="ml-1 text-slate-600">
                  ({customerTypeLabel(selectedCustomer.customerType, lang)}) • 📞 {selectedCustomer.phone}
                </span>
              </div>
              <div className="font-extrabold">
                Current Credit Balance:{' '}
                <span className={(selectedCustomer.creditBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  {fmt(selectedCustomer.creditBalance || 0)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 1: AUTO BILLING POS */}
      {subTab === 'auto_bill' && (
        <form onSubmit={handleSaveAutoBill} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 pb-4 border-b border-slate-200">
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Add Product from Shop Catalog
              </label>
              <select
                value={productPickId}
                onChange={(e) => setProductPickId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">-- Select Product (Shade Net, Fevicol, Paint, Plastic Rope...) --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.categoryNameEn}] {p.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={addCatalogProductLine}
              disabled={!productPickId}
              className="px-4 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold disabled:opacity-40"
            >
              + Add Selected Item
            </button>
            <button
              type="button"
              onClick={addCustomLine}
              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
            >
              <Plus className="w-4 h-4" /> Custom Item
            </button>
          </div>

          {lines.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
              Select a product above or click &quot;Custom Item&quot; to start building the digital bill.
            </div>
          ) : (
            <div className="space-y-3">
              {lines.map((line) => {
                const catalogProd = line.productId ? products.find((p) => p.id === line.productId) : null;
                return (
                  <div key={line.key} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        required
                        value={line.productName}
                        onChange={(e) => updateLine(line.key, { productName: e.target.value }, true)}
                        placeholder="Item / Product Name"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-bold bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setLines((p) => p.filter((x) => x.key !== line.key))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                      {/* Variant / Size dropdown if product has variants (e.g. Paints 50ml..1ltr) */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Size / Variant</label>
                        {catalogProd?.variants?.length ? (
                          <select
                            value={line.variantLabel}
                            onChange={(e) => {
                              const v = catalogProd.variants.find((x) => x.label === e.target.value);
                              updateLine(line.key, {
                                variantLabel: e.target.value,
                                unitPrice: Number(v?.price ?? line.unitPrice),
                                weightKg: Number(v?.weightKg ?? line.weightKg),
                                perKgPrice: Number(v?.perKgPrice ?? line.perKgPrice),
                              });
                            }}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                          >
                            {catalogProd.variants.map((v) => (
                              <option key={v.label} value={v.label}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={line.variantLabel}
                            onChange={(e) => updateLine(line.key, { variantLabel: e.target.value }, true)}
                            placeholder="Size"
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Qty</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={line.quantity}
                          onChange={(e) => updateLine(line.key, { quantity: Number(e.target.value) })}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                        />
                      </div>

                      {(line.pricingMode === 'weight_kg' || line.pricingMode === 'unit_and_kg') && (
                        <>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Weight (kg)</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={line.weightKg}
                              onChange={(e) => updateLine(line.key, { weightKg: Number(e.target.value) })}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 mb-0.5">₹ / Kg Price</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={line.perKgPrice}
                              onChange={(e) => updateLine(line.key, { perKgPrice: Number(e.target.value) })}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>
                        </>
                      )}

                      {line.pricingMode !== 'weight_kg' && (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Unit Price (₹)</label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={line.unitPrice}
                            onChange={(e) => updateLine(line.key, { unitPrice: Number(e.target.value) })}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Line Total (₹)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={line.lineTotal}
                          onChange={(e) => updateLine(line.key, { lineTotal: Number(e.target.value) }, true)}
                          className="w-full px-2 py-1.5 rounded-lg border border-brand-blue bg-blue-50 font-extrabold text-brand-navy"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Billing Footer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.paymentMode}</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              >
                <option value="credit">Full Credit (Khata)</option>
                <option value="cash">Cash Paid</option>
                <option value="upi">UPI Paid</option>
                <option value="partial">Partial Paid + Credit</option>
              </select>
            </div>

            {paymentMode === 'partial' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Paid Now (₹)</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.personWhoTook}</label>
              <input
                type="text"
                value={personWhoTook}
                onChange={(e) => setPersonWhoTook(e.target.value)}
                placeholder="e.g. Self / Helper Raju"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.billDate}</label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.creditDescription}</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Additional remarks / site name..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
            <div className="text-lg font-extrabold text-brand-navy">
              Grand Total: <span className="text-2xl text-brand-amber">{fmt(autoBillTotal)}</span>
            </div>
            <button
              type="submit"
              disabled={saving || lines.length === 0}
              className="px-6 py-3 rounded-xl bg-brand-navy hover:bg-brand-blue text-white font-bold text-sm shadow disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Generate & Save Digital Bill'}
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 2: DAILY CREDIT ENTRY BY USER ID */}
      {subTab === 'manual_credit' && (
        <form onSubmit={handleSaveManualCredit} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-base font-extrabold text-brand-navy">{t.addDailyCredit}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Today&apos;s Total Bill Credit (₹) *
              </label>
              <input
                type="number"
                required
                step="any"
                min="1"
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                placeholder="e.g. 2450"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.personWhoTook} *</label>
              <input
                type="text"
                required
                value={personWhoTook}
                onChange={(e) => setPersonWhoTook(e.target.value)}
                placeholder="Person who collected items"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.billDate}</label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">{t.creditDescription}</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Items summary / remarks for easy future lookup..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !selectedUserCode}
            className="px-6 py-3 rounded-xl bg-brand-amber hover:bg-amber-600 text-white font-bold text-sm disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Daily Credit to Customer Account'}
          </button>
        </form>
      )}

      {/* SUB-TAB 3: RECORD PAYMENT RECEIVED */}
      {subTab === 'payment' && (
        <form onSubmit={handleSavePayment} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-base font-extrabold text-brand-navy">{t.recordPayment}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Amount Received (₹) *</label>
              <input
                type="number"
                required
                step="any"
                min="1"
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Mode</label>
              <select
                value={payReceiveMode}
                onChange={(e) => setPayReceiveMode(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI / PhonePe / GPay</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Paid By</label>
              <input
                type="text"
                value={personWhoTook}
                onChange={(e) => setPersonWhoTook(e.target.value)}
                placeholder="Customer / representative"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Date</label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Payment note / UPI reference..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={saving || !selectedUserCode}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm disabled:opacity-50"
          >
            {saving ? 'Recording...' : 'Record Payment & Update Balance'}
          </button>
        </form>
      )}

      {/* SUB-TAB 4: SEARCH & RETRIEVE SAVED BILLS */}
      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="Search Customer Name, User ID, Bill #, Person who took, Item..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <select
              value={histType}
              onChange={(e) => setHistType(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs bg-white font-bold"
            >
              <option value="ALL">{t.typeAll}</option>
              {customerTypes.map((ct) => (
                <option key={ct} value={ct}>
                  {customerTypeLabel(ct, lang)}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <input
                type="date"
                value={histFrom}
                onChange={(e) => setHistFrom(e.target.value)}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="date"
                value={histTo}
                onChange={(e) => setHistTo(e.target.value)}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              Total Billed: <strong className="text-brand-navy">{fmt(summary.totalBilled)}</strong>
            </div>
            <div>
              Total Paid: <strong className="text-emerald-700">{fmt(summary.totalPaid)}</strong>
            </div>
            <div>
              Net Credit: <strong className="text-rose-600">{fmt(summary.netCreditBalance)}</strong>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredHistory.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-brand-navy text-sm">{b.billNumber}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-bold">
                      {b.customerName} ({b.customerCode})
                    </span>
                    <span className="text-xs text-slate-500">{b.billDate.slice(0, 10)}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>{t.personWhoTook}:</strong> {b.personWhoTook || '—'}
                    {b.description ? ` • ${b.description}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-extrabold text-sm">{fmt(b.totalAmount)}</div>
                    <div className={`text-xs font-bold ${b.creditAdded > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {b.creditAdded > 0 ? `+${fmt(b.creditAdded)} Cr` : `${fmt(Math.abs(b.creditAdded))} Paid`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBill(b)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
                  >
                    <FileText className="w-3.5 h-3.5" /> Open Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBill(b.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <BillReceiptModal bill={selectedBill} lang={lang} onClose={() => setSelectedBill(null)} />
    </div>
  );
};
