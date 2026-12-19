import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { apiFetch, uploadRequestImages } from '../../api/client';
import type { Category, PricingMode, Product, ProductVariant } from '../../types';
import { FolderPlus, PackagePlus, Plus, Trash2, Upload } from 'lucide-react';

interface Props {
  categories: Category[];
  products: Product[];
  onRefresh: () => void;
}

export const OwnerCatalogManager: React.FC<Props> = ({ categories, products, onRefresh }) => {
  const { lang } = useApp();

  // Category Form
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameTe, setCatNameTe] = useState('');
  const [catPricingMode, setCatPricingMode] = useState<PricingMode>('unit');

  // Product Form
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [nameEn, setNameEn] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [brand, setBrand] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionTe, setDescriptionTe] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>('size_variants');
  const [unitLabel, setUnitLabel] = useState('Piece');
  const [basePrice, setBasePrice] = useState('0');
  const [perKgPrice, setPerKgPrice] = useState('0');
  const [defaultWeightKg, setDefaultWeightKg] = useState('0');
  const [stockQty, setStockQty] = useState('10');
  const [isFeatured, setIsFeatured] = useState(true);
  const [imageUrl, setImageUrl] = useState('');
  const [variants, setVariants] = useState<ProductVariant[]>([
    { label: '50ml', price: 45 },
    { label: '100ml', price: 85 },
    { label: '200ml', price: 155 },
    { label: '500ml', price: 340 },
    { label: '1ltr', price: 620 },
  ]);
  const [msg, setMsg] = useState('');

  const handleCategoryPick = (cid: string) => {
    setCategoryId(cid);
    const cat = categories.find((c) => c.id === cid);
    if (cat) {
      setPricingMode(cat.pricingMode);
      if (cat.pricingMode === 'weight_kg') {
        setUnitLabel('Roll / Coil');
        setVariants([{ label: 'Standard Roll', weightKg: 10, perKgPrice: 180 }]);
      } else if (cat.pricingMode === 'unit_and_kg') {
        setUnitLabel('Jar / Pack');
        setVariants([{ label: '1kg Pack', price: 400, weightKg: 1, perKgPrice: 400 }]);
      } else if (cat.pricingMode === 'size_variants') {
        setUnitLabel('Tin / Length');
        const def = cat.fieldSchema?.defaultVariants || ['50ml', '100ml', '200ml', '500ml', '1ltr'];
        setVariants(def.map((lbl) => ({ label: lbl, price: 100 })));
      } else {
        setUnitLabel('Piece');
        setVariants([]);
      }
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/catalog/categories', {
      method: 'POST',
      body: JSON.stringify({
        nameEn: catNameEn,
        nameTe: catNameTe || catNameEn,
        pricingMode: catPricingMode,
      }),
    });
    setCatNameEn('');
    setCatNameTe('');
    setMsg('Category added!');
    onRefresh();
  };

  const handleUploadImage = async (files: FileList | null) => {
    if (!files?.length) return;
    const urls = await uploadRequestImages([files[0]]);
    if (urls[0]) setImageUrl(urls[0]);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/catalog/products', {
      method: 'POST',
      body: JSON.stringify({
        categoryId: categoryId || categories[0]?.id,
        nameEn,
        nameTe: nameTe || nameEn,
        brand,
        descriptionEn,
        descriptionTe: descriptionTe || descriptionEn,
        pricingMode,
        unitLabel,
        basePrice: Number(basePrice || 0),
        perKgPrice: Number(perKgPrice || 0),
        defaultWeightKg: Number(defaultWeightKg || 0),
        variants,
        imageUrl,
        isFeatured,
        stockQty: Number(stockQty || 0),
      }),
    });
    setNameEn('');
    setNameTe('');
    setBrand('');
    setDescriptionEn('');
    setDescriptionTe('');
    setImageUrl('');
    setMsg('Product added to Storefront & Auto-Billing!');
    onRefresh();
  };

  const toggleStock = async (p: Product) => {
    await apiFetch(`/api/catalog/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ inStock: !p.inStock }),
    });
    onRefresh();
  };

  const deleteProduct = async (id: string) => {
    if (!window.confirm('Remove this product?')) return;
    await apiFetch(`/api/catalog/products/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {msg}
        </div>
      )}

      {/* Add Category with Custom Pricing Structure */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <FolderPlus className="w-5 h-5 text-brand-amber" />
          <h2 className="text-base font-extrabold text-brand-navy">
            {lang === 'te' ? 'కొత్త విభాగం (Category) జోడించండి' : 'Create Category with Custom Structure'}
          </h2>
        </div>
        <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={catNameEn}
            onChange={(e) => setCatNameEn(e.target.value)}
            placeholder="Category Name (English)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={catNameTe}
            onChange={(e) => setCatNameTe(e.target.value)}
            placeholder="పేరు (తెలుగు - Optional)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <select
            value={catPricingMode}
            onChange={(e) => setCatPricingMode(e.target.value as PricingMode)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
          >
            <option value="weight_kg">Weight + Kg Price (e.g. Shade Net, Ropes)</option>
            <option value="unit_and_kg">Qty + Unit + Per-Kg (e.g. Fevicol Marine)</option>
            <option value="size_variants">Size Variants (e.g. Paints 50ml..1ltr)</option>
            <option value="unit">Standard Unit Price</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-blue"
          >
            + Add Category
          </button>
        </form>
      </div>

      {/* Add Product with Dynamic Category Fields */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <PackagePlus className="w-5 h-5 text-brand-amber" />
          <h2 className="text-base font-extrabold text-brand-navy">
            Add Product (Dynamic Structure per Category)
          </h2>
        </div>

        <form onSubmit={handleAddProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category *</label>
              <select
                value={categoryId}
                onChange={(e) => handleCategoryPick(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn} ({c.nameTe})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Pricing Structure *</label>
              <select
                value={pricingMode}
                onChange={(e) => setPricingMode(e.target.value as PricingMode)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
              >
                <option value="weight_kg">Weight + Qty + Kg Price (Shade Net / Ropes)</option>
                <option value="unit_and_kg">Unit Price + Per-Kg Price (Fevicol Marine)</option>
                <option value="size_variants">Multi-Size Variants (Paints 50ml..1ltr)</option>
                <option value="unit">Standard Unit Price</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Pidilite / Asian Paints / SVR"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Product Name (English) *"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={nameTe}
              onChange={(e) => setNameTe(e.target.value)}
              placeholder="Product Name (తెలుగు - Optional)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Unit Label</label>
              <input
                type="text"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="Roll / Tin / Jar"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Base Price (₹)</label>
              <input
                type="number"
                step="any"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Per Kg Price (₹)</label>
              <input
                type="number"
                step="any"
                value={perKgPrice}
                onChange={(e) => setPerKgPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Default Wt (kg)</label>
              <input
                type="number"
                step="any"
                value={defaultWeightKg}
                onChange={(e) => setDefaultWeightKg(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Stock Qty</label>
              <input
                type="number"
                step="any"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          {/* Dynamic Size / Weight Variants Builder */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Available Sizes / Weights / Pack Options
              </span>
              <button
                type="button"
                onClick={() => setVariants((p) => [...p, { label: '', price: 0, weightKg: 0, perKgPrice: 0 }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Size/Option
              </button>
            </div>
            {variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                <input
                  type="text"
                  value={v.label}
                  onChange={(e) =>
                    setVariants((p) => p.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                  }
                  placeholder="Size (e.g. 500ml)"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <input
                  type="number"
                  step="any"
                  value={v.price ?? ''}
                  onChange={(e) =>
                    setVariants((p) =>
                      p.map((x, i) => (i === idx ? { ...x, price: Number(e.target.value) } : x))
                    )
                  }
                  placeholder="Unit ₹"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <input
                  type="number"
                  step="any"
                  value={v.weightKg ?? ''}
                  onChange={(e) =>
                    setVariants((p) =>
                      p.map((x, i) => (i === idx ? { ...x, weightKg: Number(e.target.value) } : x))
                    )
                  }
                  placeholder="Weight kg"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <input
                  type="number"
                  step="any"
                  value={v.perKgPrice ?? ''}
                  onChange={(e) =>
                    setVariants((p) =>
                      p.map((x, i) => (i === idx ? { ...x, perKgPrice: Number(e.target.value) } : x))
                    )
                  }
                  placeholder="₹/kg"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => setVariants((p) => p.filter((_, i) => i !== idx))}
                  className="text-rose-500 text-xs font-bold text-left px-2"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded"
              />
              Promote as Featured Item on Home Showcase
            </label>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {imageUrl ? 'Photo Attached ✓' : 'Upload Product Photo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUploadImage(e.target.files)}
              />
            </label>
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-brand-amber hover:bg-amber-600 text-white text-sm font-bold"
          >
            Save Product to Catalog
          </button>
        </form>
      </div>

      {/* Existing Products Quick Management */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="text-base font-extrabold text-brand-navy">Existing Shop Products ({products.length})</h3>
        <div className="divide-y divide-slate-100">
          {products.map((p) => (
            <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <div className="font-bold text-slate-900">
                  {p.nameEn} <span className="text-xs text-slate-500">({p.categoryNameEn})</span>
                </div>
                <div className="text-xs text-slate-500">
                  Mode: {p.pricingMode} • Base ₹{p.basePrice} • ₹{p.perKgPrice}/kg • {p.variants.length} variants
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleStock(p)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    p.inStock ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {p.inStock ? 'In Stock' : 'Out of Stock'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteProduct(p.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
