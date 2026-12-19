import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT, statusLabel, customerTypeLabel } from '../../i18n/translations';
import { apiFetch, resolveAssetUrl } from '../../api/client';
import type { OrderStatus, ProductRequest } from '../../types';
import { OrderStatusBadge, OrderTimeline } from '../common/StatusBadge';
import { Search, Truck, Save, Calendar, CheckCircle, MessageCircle } from 'lucide-react';

export const OrdersManagementPanel: React.FC = () => {
  const { lang, syncTick } = useApp();
  const t = useT(lang);

  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [drafts, setDrafts] = useState<
    Record<string, { status: OrderStatus; expectedArrivalDate: string; transportDetails: string; notes: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [whatsappLinks, setWhatsappLinks] = useState<
    Record<string, { status: string; whatsappUrl: string }>
  >({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadOrders = async () => {
    try {
      const data = await apiFetch<{ requests: ProductRequest[] }>('/api/requests');
      setRequests(data.requests);
      const nextDrafts: typeof drafts = {};
      for (const r of data.requests) {
        nextDrafts[r.id] = {
          status: r.status,
          expectedArrivalDate: r.expectedArrivalDate || '',
          transportDetails: r.transportDetails || '',
          notes: r.notes || '',
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [syncTick]);

  const customerTypes = useMemo(() => {
    const s = new Set<string>();
    for (const r of requests) if (r.customerType) s.add(r.customerType);
    return Array.from(s);
  }, [requests]);

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && r.customerType !== typeFilter) return false;
      if (!q) return true;
      return (
        r.requestCode.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerCode.toLowerCase().includes(q)
      );
    });
  }, [requests, searchQ, statusFilter, typeFilter]);

  const updateOrderStatus = async (id: string) => {
    const d = drafts[id];
    if (!d) return;
    setSavingId(id);
    try {
      const data = await apiFetch<{
        whatsappUpdate?: { status: string; whatsappUrl: string };
      }>(`/api/requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(d),
      });
      if (data.whatsappUpdate) {
        setWhatsappLinks((prev) => ({ ...prev, [id]: data.whatsappUpdate! }));
      }
      setSavedToast(id);
      setTimeout(() => setSavedToast(null), 2000);
      loadOrders();
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">{t.navOrders}</h2>
          <p className="text-xs text-slate-500">
            {lang === 'te'
              ? 'కస్టమర్ ఆర్డర్ల స్టేటస్, వచ్చే తేదీ & రవాణా వివరాలను అప్‌డేట్ చేయండి (బిల్లు వివరాలు లేకుండా).'
              : 'Update customer order status, arrival dates & dispatch transport details.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs w-56"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
          >
            <option value="ALL">{t.typeAll}</option>
            {customerTypes.map((ct) => (
              <option key={ct} value={ct}>
                {customerTypeLabel(ct, lang)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
          >
            <option value="ALL">{t.statusAll}</option>
            <option value="ordered">{statusLabel('ordered', lang)}</option>
            <option value="arriving">{statusLabel('arriving', lang)}</option>
            <option value="received">{statusLabel('received', lang)}</option>
            <option value="dispatched">{statusLabel('dispatched', lang)}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500">No orders matched.</div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const draft = drafts[req.id] || {
              status: req.status,
              expectedArrivalDate: req.expectedArrivalDate || '',
              transportDetails: req.transportDetails || '',
              notes: req.notes || '',
            };
            return (
              <div key={req.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-brand-blue">{req.requestCode}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                        {req.customerName} ({req.customerCode})
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                        {customerTypeLabel(req.customerType, lang)}
                      </span>
                      <span className="text-xs text-slate-500">📞 {req.customerPhone}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 mt-1.5">
                      {req.productName}{' '}
                      <span className="text-xs font-semibold text-slate-500">({req.categoryName})</span>
                    </h3>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1 mt-1">
                      <span>
                        <strong>Qty:</strong> {req.quantity}
                      </span>
                      {req.variantOrSpec && (
                        <span>
                          <strong>Spec:</strong> {req.variantOrSpec}
                        </span>
                      )}
                      {req.neededByDate && (
                        <span>
                          <strong>{t.neededByDate}:</strong> {req.neededByDate}
                        </span>
                      )}
                    </div>
                  </div>
                  <OrderStatusBadge status={req.status} lang={lang} />
                </div>

                {req.imageUrls && req.imageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {req.imageUrls.map((img, i) => (
                      <button
                        key={img + i}
                        type="button"
                        onClick={() => setLightboxUrl(resolveAssetUrl(img))}
                        className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200"
                      >
                        <img src={resolveAssetUrl(img)} alt="Customer photo" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Update Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end pt-3 border-t border-slate-100 bg-slate-50 p-3.5 rounded-xl">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {lang === 'te' ? 'ఆర్డర్ స్థితి' : 'Order Status'}
                    </label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [req.id]: { ...draft, status: e.target.value as OrderStatus },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                    >
                      <option value="ordered">{statusLabel('ordered', lang)}</option>
                      <option value="arriving">{statusLabel('arriving', lang)}</option>
                      <option value="received">{statusLabel('received', lang)}</option>
                      <option value="dispatched">{statusLabel('dispatched', lang)}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {t.expectedArrival}
                    </label>
                    <input
                      type="date"
                      value={draft.expectedArrivalDate}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [req.id]: { ...draft, expectedArrivalDate: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      <Truck className="w-3 h-3 inline mr-1" />
                      {t.transportDetails}
                    </label>
                    <input
                      type="text"
                      value={draft.transportDetails}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [req.id]: { ...draft, transportDetails: e.target.value },
                        }))
                      }
                      placeholder="Auto / Lorry / Driver Phone"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={savingId === req.id}
                      onClick={() => updateOrderStatus(req.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-brand-navy hover:bg-brand-blue text-white text-xs font-bold transition"
                    >
                      {savedToast === req.id ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-emerald-400" />
                          Saved!
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          {savingId === req.id ? '...' : lang === 'te' ? 'అప్‌డేట్' : 'Save Update'}
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <OrderTimeline
                  status={req.status}
                  expectedArrivalDate={req.expectedArrivalDate}
                  transportDetails={req.transportDetails}
                  lang={lang}
                />

                {whatsappLinks[req.id] && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <span className="font-semibold text-emerald-900">
                      {whatsappLinks[req.id].status === 'sent'
                        ? 'WhatsApp status update delivered automatically!'
                        : 'Order updated — send this status update to customer on WhatsApp:'}
                    </span>
                    <a
                      href={whatsappLinks[req.id].whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send on WhatsApp
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <img src={lightboxUrl} alt="Full preview" className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
};
