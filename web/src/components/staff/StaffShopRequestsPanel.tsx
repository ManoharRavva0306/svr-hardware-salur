import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { Category, StaffShopRequest } from '../../types';
import { PackagePlus, Search, CheckCircle2 } from 'lucide-react';

interface Props {
  categories: Category[];
}

export const StaffShopRequestsPanel: React.FC<Props> = ({ categories }) => {
  const { user, lang, syncTick } = useApp();
  const t = useT(lang);

  const [requests, setRequests] = useState<StaffShopRequest[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent'>('normal');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ownerNotes, setOwnerNotes] = useState<Record<string, string>>({});
  const [ownerStatus, setOwnerStatus] = useState<Record<string, string>>({});

  const loadData = async () => {
    const data = await apiFetch<{ shopRequests: StaffShopRequest[] }>('/api/staff/shop-requests');
    setRequests(data.shopRequests);
    const nMap: Record<string, string> = {};
    const sMap: Record<string, string> = {};
    for (const r of data.shopRequests) {
      nMap[r.id] = r.ownerNote || '';
      sMap[r.id] = r.status;
    }
    setOwnerNotes(nMap);
    setOwnerStatus(sMap);
  };

  useEffect(() => {
    loadData();
  }, [syncTick]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/staff/shop-requests', {
        method: 'POST',
        body: JSON.stringify({
          categoryName: categoryName || 'General',
          productName,
          quantity: quantity || '1',
          urgency,
          notes,
        }),
      });
      setProductName('');
      setQuantity('');
      setNotes('');
      setUrgency('normal');
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerUpdate = async (id: string) => {
    await apiFetch(`/api/staff/shop-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: ownerStatus[id],
        ownerNote: ownerNotes[id],
      }),
    });
    loadData();
  };

  const filtered = requests.filter((r) => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      r.productName.toLowerCase().includes(q) ||
      r.categoryName.toLowerCase().includes(q) ||
      r.staffName.toLowerCase().includes(q) ||
      r.requestCode.toLowerCase().includes(q)
    );
  });

  const statusColors: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-800',
    acknowledged: 'bg-blue-100 text-blue-800',
    ordered_for_shop: 'bg-purple-100 text-purple-800',
    stocked: 'bg-emerald-100 text-emerald-800',
  };

  return (
    <div className="space-y-6">
      {/* Staff Submit Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <PackagePlus className="w-5 h-5 text-brand-amber" />
          <h2 className="text-lg font-extrabold text-brand-navy">{t.wantingForShop}</h2>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
            <input
              list="svr-cat-list"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="Plastic Ropes, Paints..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <datalist id="svr-cat-list">
              {categories.map((c) => (
                <option key={c.id} value={c.nameEn} />
              ))}
            </datalist>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">
              {lang === 'te' ? 'షాపుకు కావలసిన వస్తువు పేరు *' : 'Product Needed for Shop *'}
            </label>
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. 10mm Blue HDPE Rope Coils"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Quantity Needed *</label>
            <input
              type="text"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 20 Coils"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Urgency</label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as 'normal' | 'urgent')}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
            >
              <option value="normal">Normal</option>
              <option value="urgent">Urgent / Low Stock</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'te' ? 'కారణం / నోట్స్ (ఉదా: స్టాక్ అయిపోయింది)' : 'Reason / stock note (e.g., only 2 left in godown)'}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-brand-navy hover:bg-brand-blue text-white font-bold text-sm"
            >
              {submitting ? '...' : lang === 'te' ? 'యజమానికి పంపండి' : 'Send to Owner'}
            </button>
          </div>
        </form>
      </div>

      {/* Shop Wanting Requests Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-brand-navy">{t.navShopRequests}</h3>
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

        <div className="space-y-3">
          {filtered.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-brand-blue">{r.requestCode}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold">
                      {r.categoryName}
                    </span>
                    {r.urgency === 'urgent' && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                        URGENT
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      By {r.staffName} ({r.staffCode}) • {r.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-base mt-1">
                    {r.productName} — <span className="text-brand-navy">{r.quantity}</span>
                  </h4>
                  {r.notes && <p className="text-xs text-slate-600 mt-0.5">{r.notes}</p>}
                  {r.ownerNote && user?.role !== 'owner' && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 mt-2">
                      <strong>Owner Note:</strong> {r.ownerNote}
                    </p>
                  )}
                </div>

                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${statusColors[r.status] || 'bg-slate-200'}`}>
                  {r.status.replace(/_/g, ' ')}
                </span>
              </div>

              {user?.role === 'owner' && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200">
                  <select
                    value={ownerStatus[r.id] || r.status}
                    onChange={(e) => setOwnerStatus((p) => ({ ...p, [r.id]: e.target.value }))}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="acknowledged">Acknowledged</option>
                    <option value="ordered_for_shop">Ordered for Shop</option>
                    <option value="stocked">Stocked in Shop</option>
                  </select>
                  <input
                    type="text"
                    value={ownerNotes[r.id] ?? ''}
                    onChange={(e) => setOwnerNotes((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder="Owner reply / supplier note..."
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleOwnerUpdate(r.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-brand-navy text-white text-xs font-bold hover:bg-brand-blue"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Update
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
