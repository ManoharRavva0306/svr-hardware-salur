import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT, statusLabel, customerTypeLabel } from '../../i18n/translations';
import { apiFetch, resolveAssetUrl, uploadRequestImages } from '../../api/client';
import type { Category, Product, ProductRequest } from '../../types';
import { OrderStatusBadge, OrderTimeline } from '../common/StatusBadge';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { Camera, Upload, Search, PlusCircle, Image as ImageIcon, X, Calendar } from 'lucide-react';

interface Props {
  categories: Category[];
  products: Product[];
  preselectedProduct?: Product | null;
  onClearPreselect?: () => void;
}

export const CustomerProductRequestPanel: React.FC<Props> = ({
  categories,
  products,
  preselectedProduct,
  onClearPreselect,
}) => {
  const { user, lang, syncTick } = useApp();
  const t = useT(lang);

  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Form state
  const [categoryChoice, setCategoryChoice] = useState<string>('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [productId, setProductId] = useState<string>('');
  const [productName, setProductName] = useState('');
  const [variantOrSpec, setVariantOrSpec] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [neededByDate, setNeededByDate] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // For Owner logging a request on behalf of a customer
  const [onBehalfUserCode, setOnBehalfUserCode] = useState('');

  useEffect(() => {
    if (preselectedProduct) {
      setCategoryChoice(preselectedProduct.categoryId);
      setProductId(preselectedProduct.id);
      setProductName(lang === 'te' ? preselectedProduct.nameTe : preselectedProduct.nameEn);
      if (preselectedProduct.variants?.[0]) {
        setVariantOrSpec(preselectedProduct.variants[0].label);
      }
      onClearPreselect?.();
    }
  }, [preselectedProduct, lang, onClearPreselect]);

  const fetchRequests = async () => {
    try {
      const data = await apiFetch<{ requests: ProductRequest[] }>('/api/requests');
      setRequests(data.requests);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [syncTick]);

  const categoryProducts = useMemo(() => {
    if (!categoryChoice || categoryChoice === 'CUSTOM') return products;
    return products.filter((p) => p.categoryId === categoryChoice);
  }, [products, categoryChoice]);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImg(true);
    setFeedback(null);
    try {
      const urls = await uploadRequestImages(Array.from(files));
      setImageUrls((prev) => [...prev, ...urls]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleLiveCameraCapture = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const photo = await CapCamera.getPhoto({
          quality: 80,
          resultType: CameraResultType.Base64,
          source: CameraSource.Camera,
        });
        if (photo.base64String) {
          const byteStr = atob(photo.base64String);
          const bytes = new Uint8Array(byteStr.length);
          for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
          const blob = new Blob([bytes], { type: `image/${photo.format || 'jpeg'}` });
          const file = new File([blob], `camera-${Date.now()}.${photo.format || 'jpg'}`, {
            type: blob.type,
          });
          setUploadingImg(true);
          const urls = await uploadRequestImages([file]);
          setImageUrls((prev) => [...prev, ...urls]);
          setUploadingImg(false);
        }
        return;
      } catch (err: any) {
        setUploadingImg(false);
        setFeedback({ type: 'err', text: err?.message || 'Camera cancelled' });
        return;
      }
    }
    // Web mobile/desktop fallback: trigger hidden camera input
    document.getElementById('svr-live-camera-input')?.click();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryChoice);
      const resolvedCatName =
        categoryChoice === 'CUSTOM'
          ? customCategoryName.trim() || 'Other / Custom'
          : selectedCat?.nameEn || customCategoryName.trim() || 'General';

      await apiFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          userCode: user?.role !== 'customer' ? onBehalfUserCode : undefined,
          categoryId: categoryChoice && categoryChoice !== 'CUSTOM' ? categoryChoice : null,
          categoryName: resolvedCatName,
          productId: productId || null,
          productName: productName.trim(),
          variantOrSpec: variantOrSpec.trim(),
          quantity: quantity.trim() || '1',
          neededByDate,
          notes: notes.trim(),
          imageUrls,
        }),
      });

      setProductName('');
      setProductId('');
      setVariantOrSpec('');
      setQuantity('1');
      setNeededByDate('');
      setNotes('');
      setImageUrls([]);
      setCustomCategoryName('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'te'
            ? 'మీ వస్తువు అభ్యర్థన విజయవంతంగా పంపబడింది! లైవ్ స్టేటస్ క్రింద చూడవచ్చు.'
            : 'Product request submitted! Track live shop status below.',
      });
      fetchRequests();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.requestCode.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    });
  }, [requests, searchQ, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Request Form Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <PlusCircle className="w-5 h-5 text-brand-amber" />
          <h2 className="text-lg font-extrabold text-brand-navy">{t.navRequestProduct}</h2>
        </div>

        {feedback && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs font-semibold border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {user?.role !== 'customer' && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Customer User ID (for Owner-entered request)
              </label>
              <input
                type="text"
                required
                value={onBehalfUserCode}
                onChange={(e) => setOnBehalfUserCode(e.target.value)}
                placeholder="SVR-C001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {lang === 'te' ? 'విభాగం (Category)' : 'Category'}
              </label>
              <select
                value={categoryChoice}
                onChange={(e) => {
                  setCategoryChoice(e.target.value);
                  setProductId('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">
                  {lang === 'te' ? '-- విభాగం ఎంచుకోండి --' : '-- Select Category --'}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'te' ? `${c.nameTe} (${c.nameEn})` : c.nameEn}
                  </option>
                ))}
                <option value="CUSTOM">
                  + {lang === 'te' ? 'ఇతర / జాబితాలో లేనిది (టైప్ చేయండి)' : 'Other / Not Listed (Type Custom)'}
                </option>
              </select>
              <p className="text-[11px] text-slate-400 mt-1">{t.customCategoryHint}</p>
            </div>

            {categoryChoice === 'CUSTOM' || !categoryChoice ? (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {lang === 'te' ? 'కొత్త విభాగం పేరు (లేకపోతే టైప్ చేయండి)' : 'Custom Category Name (if not in list)'}
                </label>
                <input
                  type="text"
                  value={customCategoryName}
                  onChange={(e) => setCustomCategoryName(e.target.value)}
                  placeholder={lang === 'te' ? 'ఉదా: ఎలక్ట్రికల్, టూల్స్...' : 'e.g. Electrical, Tarpaulin, Tools'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {lang === 'te' ? 'షాపు వస్తువును ఎంచుకోండి (ఐచ్ఛికం)' : 'Pick Catalog Item (Optional)'}
                </label>
                <select
                  value={productId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setProductId(pid);
                    const found = categoryProducts.find((p) => p.id === pid);
                    if (found) {
                      setProductName(lang === 'te' ? found.nameTe : found.nameEn);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">
                    {lang === 'te' ? '-- కొత్త వస్తువు పేరు టైప్ చేయండి --' : '-- Or type custom item below --'}
                  </option>
                  {categoryProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === 'te' ? p.nameTe : p.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {lang === 'te' ? 'వస్తువు పేరు *' : 'Product Name *'}
              </label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder={lang === 'te' ? 'ఉదా: 75% షేడ్ నెట్ / పెయింట్' : 'e.g. 75% Shade Net, 8mm Rope'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {lang === 'te' ? 'పరిమాణం / సంఖ్య *' : 'Quantity / Weight *'}
              </label>
              <input
                type="text"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 5 Rolls, 10 kg, 4 Tins"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t.neededByDate}</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={neededByDate}
                  onChange={(e) => setNeededByDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {lang === 'te' ? 'సైజు / బరువు / రంగు' : 'Size / Weight / Color Spec'}
              </label>
              <input
                type="text"
                value={variantOrSpec}
                onChange={(e) => setVariantOrSpec(e.target.value)}
                placeholder="e.g. 500ml White, 12mm Blue Coil"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {lang === 'te' ? 'అదనపు వివరాలు' : 'Notes / Instructions'}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={lang === 'te' ? 'ఏదైనా ప్రత్యేక సూచన...' : 'Any specific brand or delivery note'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          {/* Image Upload & Live Camera Capture */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLiveCameraCapture}
                disabled={uploadingImg}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-blue text-white text-xs font-bold transition"
              >
                <Camera className="w-4 h-4" />
                {t.takeLivePhoto}
              </button>

              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition">
                <Upload className="w-4 h-4" />
                {t.uploadFromDevice}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
              </label>

              <input
                id="svr-live-camera-input"
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />

              {uploadingImg && (
                <span className="text-xs font-semibold text-brand-amber">Uploading photo...</span>
              )}
            </div>

            {imageUrls.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                {imageUrls.map((url, idx) => (
                  <div key={url + idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-300 bg-white">
                    <img src={resolveAssetUrl(url)} alt="Requested item" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 bg-slate-900/75 text-white rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingImg}
            className="px-6 py-3 rounded-xl bg-brand-amber hover:bg-amber-600 text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
          >
            {submitting
              ? '...'
              : lang === 'te'
                ? 'వస్తువు అభ్యర్థనను పంపండి'
                : 'Submit Product Request'}
          </button>
        </form>
      </div>

      {/* Live Order Status List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-brand-navy">
            {lang === 'te' ? 'నా ఆర్డర్ల లైవ్ స్టేటస్' : 'My Live Order & Product Status'}
          </h3>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs w-52"
              />
            </div>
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
          <div className="text-sm text-slate-500 py-8 text-center">Loading...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="text-sm text-slate-500 py-8 text-center">
            {lang === 'te' ? 'ఇంకా ఆర్డర్లు లేవు.' : 'No product requests found.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req) => (
              <div key={req.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-brand-blue">{req.requestCode}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold">
                        {req.categoryName}
                      </span>
                      {req.customerCode && user?.role !== 'customer' && (
                        <span className="text-xs text-slate-500">
                          {req.customerName} ({req.customerCode} • {customerTypeLabel(req.customerType, lang)})
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-slate-900 text-base mt-1">{req.productName}</h4>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1 mt-1">
                      <span>
                        <strong>{lang === 'te' ? 'పరిమాణం' : 'Qty'}:</strong> {req.quantity}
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
                    {req.notes && <p className="text-xs text-slate-500 mt-1">{req.notes}</p>}
                  </div>
                  <OrderStatusBadge status={req.status} lang={lang} />
                </div>

                {req.imageUrls && req.imageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {req.imageUrls.map((img, i) => (
                      <button
                        key={img + i}
                        type="button"
                        onClick={() => setLightboxUrl(resolveAssetUrl(img))}
                        className="w-16 h-16 rounded-xl overflow-hidden border border-slate-300 bg-white flex items-center justify-center hover:opacity-90"
                      >
                        <img src={resolveAssetUrl(img)} alt="Item attachment" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                <OrderTimeline
                  status={req.status}
                  expectedArrivalDate={req.expectedArrivalDate}
                  transportDetails={req.transportDetails}
                  lang={lang}
                />
              </div>
            ))}
          </div>
        )}
      </div>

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
