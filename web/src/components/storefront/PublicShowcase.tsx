import React, { useMemo, useState } from 'react';
import type { Announcement, Category, Product, ShopSettings } from '../../types';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { resolveApiUrl, resolveAssetUrl } from '../../api/client';
import { QRCodeSVG } from 'qrcode.react';
import {
  Search,
  Phone,
  MessageCircle,
  Clock,
  MapPin,
  Sparkles,
  Package,
  Megaphone,
  ArrowRight,
  CheckCircle2,
  Download,
  Smartphone,
  ShieldCheck,
  Sprout,
  Hammer,
  Paintbrush,
  Cable,
  Grid3x3,
  Lock,
} from 'lucide-react';

interface Props {
  settings: ShopSettings | null;
  categories: Category[];
  products: Product[];
  announcements: Announcement[];
  onOpenLogin: () => void;
  onRequestProduct: (product?: Product) => void;
}

const SHOP_DEPARTMENTS = [
  { labelEn: 'PP Ropes', labelTe: 'PP తాళ్లు', q: 'Rope', icon: <Cable className="w-4 h-4" /> },
  { labelEn: 'Shadenet', labelTe: 'షేడ్ నెట్', q: 'Shade Net', icon: <Sprout className="w-4 h-4" /> },
  { labelEn: 'Paints & Putty', labelTe: 'పెయింట్స్', q: 'Paint', icon: <Paintbrush className="w-4 h-4" /> },
  { labelEn: 'Doors & Plywood', labelTe: 'డోర్లు & ప్లైవుడ్', q: 'Door', icon: <Hammer className="w-4 h-4" /> },
  { labelEn: 'Linkmesh & Weldmesh', labelTe: 'లింక్ & వెల్డ్‌మెష్', q: 'mesh', icon: <Grid3x3 className="w-4 h-4" /> },
  { labelEn: 'Cultivator & Gamela', labelTe: 'కల్టివేటర్ & గమేళా', q: 'Gamela', icon: <Sprout className="w-4 h-4" /> },
  { labelEn: 'Birla White & Laticrete', labelTe: 'బిర్లా వైట్', q: 'Birla', icon: <Package className="w-4 h-4" /> },
  { labelEn: 'Fevicol & Sheenlac', labelTe: 'ఫెవికాల్ & పాలిష్', q: 'Fevicol', icon: <Hammer className="w-4 h-4" /> },
];

export const PublicShowcase: React.FC<Props> = ({
  settings,
  categories,
  products,
  announcements,
  onOpenLogin,
  onRequestProduct,
}) => {
  const { user, lang } = useApp();
  const t = useT(lang);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [selectedVariantMap, setSelectedVariantMap] = useState<Record<string, number>>({});

  const isStaff = user?.role === 'staff';
  const isOwnerOnly = (settings?.access_mode || 'owner_only') === 'owner_only';
  const shopWhatsApp = (settings?.whatsapp_number || '919381154509').replace(/\D/g, '');
  const apkDownloadHref = resolveApiUrl('/download/svr-hardware-app.apk');
  const apkShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/download/svr-hardware-app.apk`
      : '/download/svr-hardware-app.apk';

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTe.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.categoryNameEn.toLowerCase().includes(q) ||
        p.categoryNameTe.toLowerCase().includes(q) ||
        p.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, query]);

  const promoText = lang === 'te' ? settings?.promo_banner_te : settings?.promo_banner_en;

  const buildProductWhatsAppUrl = (product: Product, variantLabel?: string) => {
    const msg =
      `Hello Sri Venkata Ramana Hardware & Plastic Ropes,\n` +
      `I would like to enquire / order:\n` +
      `Product: ${product.nameEn}` +
      (variantLabel ? ` (${variantLabel})` : '') +
      `\nPlease share availability and price.`;
    return `https://wa.me/${shopWhatsApp}?text=${encodeURIComponent(msg)}`;
  };

  const scrollToCatalog = () => {
    document.getElementById('svr-catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-8">
      {/* Live Promotional Announcement Strip */}
      {promoText && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white rounded-2xl px-4 py-3 shadow-sm flex items-center gap-3">
          <Sparkles className="w-5 h-5 shrink-0" />
          <p className="text-xs sm:text-sm font-semibold">{promoText}</p>
        </div>
      )}

      {/* Upgraded Hero Landing Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-navy via-brand-blue to-slate-900 text-white p-6 sm:p-10 shadow-xl">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative z-10">
          <div className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t.heroBadge}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-xs font-bold">
                <MessageCircle className="w-3.5 h-3.5" />
                {lang === 'te' ? 'WhatsApp ద్వారా తక్షణ అప్‌డేట్స్' : 'WhatsApp Order & Bill Updates'}
              </span>
              {settings?.last_updated_at && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  {lang === 'te' ? 'తాజా అప్‌డేట్:' : 'Latest Update:'} {settings.last_updated_at}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[40px] font-extrabold leading-tight tracking-tight">
              {lang === 'te' ? settings?.shop_name_te || t.appName : settings?.shop_name_en || t.appName}
            </h1>

            <p className="text-amber-200/95 text-xs sm:text-sm font-semibold">
              {lang === 'te' ? settings?.tagline_te : settings?.tagline_en}
            </p>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">{t.heroSubtitle}</p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg transition"
              >
                {lang === 'te' ? 'వస్తువులను చూడండి' : 'Explore Products'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={`https://wa.me/${shopWhatsApp}?text=${encodeURIComponent(
                  'Hello Sri Venkata Ramana Hardware & Plastic Ropes, I have an enquiry.'
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-sm shadow transition"
              >
                <MessageCircle className="w-4 h-4" />
                {lang === 'te' ? 'WhatsApp లో అడగండి' : 'Enquire on WhatsApp'}
              </a>

              <a
                href={apkDownloadHref}
                download="SVR-Hardware-Mobile.apk"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm border border-white/25 transition"
              >
                <Download className="w-4 h-4 text-amber-300" />
                {lang === 'te' ? 'Android యాప్ డౌన్‌లోడ్' : 'Download Android App'}
              </a>

              {!user && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-slate-100 font-semibold text-sm border border-white/15 transition"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {isOwnerOnly ? (lang === 'te' ? 'యజమాని లాగిన్' : 'Owner Login') : t.loginPortal}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-4 text-xs text-slate-300 border-t border-white/10">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{lang === 'te' ? settings?.address_te : settings?.address_en}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{lang === 'te' ? settings?.hours_te : settings?.hours_en}</span>
              </div>
            </div>
          </div>

          <div className="shrink-0 flex justify-center">
            <div className="w-52 h-52 sm:w-64 sm:h-64 rounded-3xl bg-white p-2.5 shadow-2xl border-2 border-amber-400/70 overflow-hidden">
              <img
                src="/logo.jpg"
                alt="Sri Venkata Ramana Hardware and Plastic Ropes"
                className="w-full h-full object-contain rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quick Specialties Strip (Matching Logo Items) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
            {lang === 'te' ? 'మా ప్రధాన విభాగాలు' : 'Shop Specialties'}
          </h2>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('ALL');
              }}
              className="text-xs font-bold text-brand-blue hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {SHOP_DEPARTMENTS.map((dept) => (
            <button
              key={dept.labelEn}
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setQuery(dept.q);
                scrollToCatalog();
              }}
              className="p-3 rounded-2xl bg-white border border-slate-200 hover:border-brand-amber hover:shadow-sm transition flex flex-col items-center text-center gap-1.5"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-brand-amber flex items-center justify-center">
                {dept.icon}
              </div>
              <span className="text-xs font-bold text-slate-800 leading-tight">
                {lang === 'te' ? dept.labelTe : dept.labelEn}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Why Shop With Us Value Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-1.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-navy flex items-center justify-center mb-2">
            <Cable className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-brand-navy text-base">
            {lang === 'te' ? 'PP తాళ్లు, షేడ్ నెట్ & మెష్' : 'PP Ropes, Shadenet & Fencing'}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'te'
              ? 'వ్యవసాయ & నిర్మాణ అవసరాలకు కిలో బరువు & కాయిల్స్ లెక్కన నాణ్యమైన ప్లాస్టిక్ తాళ్లు, UV షేడ్ నెట్స్, లింక్‌మెష్ & వెల్డ్‌మెష్.'
              : 'Virgin PP/HDPE ropes, 50%–90% UV agro shade nets, linkmesh, weldmesh, and cultivator points at transparent per-kg rates.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-1.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-2">
            <Hammer className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-brand-navy text-base">
            {lang === 'te' ? 'డోర్లు, ప్లైవుడ్, పెయింట్స్ & పుట్టీ' : 'Doors, Plywood, Paints & Adhesives'}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'te'
              ? '50ml నుండి 1ltr వరకు పెయింట్స్, బిర్లా వైట్, MYK లాటిక్రీట్, ఫెవికాల్ మెరైన్, షీన్‌లాక్ పాలిష్, డోర్లు & హార్డ్‌వేర్.'
              : 'Complete range of distempers, enamels (50ml–1ltr), Birla White putty, MYK Laticrete, Fevicol Marine, Sheenlac, doors & locks.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-1.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-extrabold text-brand-navy text-base">
            {lang === 'te' ? 'WhatsApp అప్‌డేట్స్ & డిజిటల్ బిల్లులు' : 'Instant WhatsApp Updates & Digital Bills'}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'te'
              ? 'మీ ఆర్డర్ స్టేటస్, సరుకు చేరే తేదీ, రవాణా & డిజిటల్ బిల్లు సమాచారం నేరుగా WhatsApp ద్వారా పొందండి.'
              : 'Receive instant WhatsApp updates for order arrivals, dispatch transport, and digital credit bills without waiting.'}
          </p>
        </div>
      </section>

      {/* Shop Announcements */}
      {announcements.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-brand-navy font-bold text-sm">
            <Megaphone className="w-4 h-4 text-amber-600" />
            <span>{t.navAnnouncements}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {announcements.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className={`p-3 rounded-xl border text-sm ${
                  a.priority === 'important'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="font-bold text-slate-900">
                  {lang === 'te' ? a.titleTe || a.titleEn : a.titleEn}
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'te' ? a.messageTe || a.messageEn : a.messageEn}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Category Filter Catalog */}
      <section id="svr-catalog-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg sm:text-xl font-extrabold text-brand-navy">{t.browseCatalog}</h2>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold border transition ${
              selectedCategory === 'ALL'
                ? 'bg-brand-navy text-white border-brand-navy'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {t.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold border transition ${
                selectedCategory === cat.id
                  ? 'bg-brand-navy text-white border-brand-navy'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {lang === 'te' ? cat.nameTe : cat.nameEn}
            </button>
          ))}
        </div>

        {/* Product Showcase Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            {t.noProductsFound}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((p) => {
              const selectedIdx = selectedVariantMap[p.id] ?? 0;
              const activeVariant = p.variants?.[selectedIdx];

              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <div className="h-36 bg-gradient-to-br from-slate-100 to-slate-200 relative flex items-center justify-center overflow-hidden">
                      {p.imageUrl ? (
                        <img
                          src={resolveAssetUrl(p.imageUrl)}
                          alt={p.nameEn}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-slate-400">
                          <Package className="w-10 h-10 mb-1 text-brand-navy/40" />
                          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-navy/50">
                            {lang === 'te' ? p.categoryNameTe : p.categoryNameEn}
                          </span>
                        </div>
                      )}
                      {p.isFeatured && (
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold shadow">
                          {lang === 'te' ? '★ ప్రత్యేకమైనది' : '★ Featured'}
                        </span>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          p.inStock
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {p.inStock ? t.inStock : t.outOfStock}
                      </span>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wide text-brand-amber">
                          {lang === 'te' ? p.categoryNameTe : p.categoryNameEn} {p.brand ? `• ${p.brand}` : ''}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base leading-snug mt-0.5">
                          {lang === 'te' ? p.nameTe : p.nameEn}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                          {lang === 'te' ? p.descriptionTe || p.descriptionEn : p.descriptionEn}
                        </p>
                      </div>

                      {p.variants && p.variants.length > 0 && (
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500 mb-1">
                            {t.sizesAvailable}:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {p.variants.map((v, idx) => (
                              <button
                                key={v.label}
                                type="button"
                                onClick={() =>
                                  setSelectedVariantMap((prev) => ({ ...prev, [p.id]: idx }))
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                  selectedIdx === idx
                                    ? 'bg-brand-navy text-white border-brand-navy'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {v.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {p.specs && Object.keys(p.specs).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {Object.entries(p.specs).map(([k, v]) => (
                            <span
                              key={k}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]"
                            >
                              <strong>{k}:</strong> {v}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Pricing & WhatsApp Enquiry / Request Button */}
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                    {!isStaff ? (
                      <div className="text-sm font-extrabold text-brand-navy">
                        {p.pricingMode === 'weight_kg' && (
                          <span>
                            ₹{activeVariant?.perKgPrice ?? p.perKgPrice ?? 0}
                            <span className="text-xs font-medium text-slate-500"> {t.perKg}</span>
                            {(activeVariant?.weightKg ?? p.defaultWeightKg) > 0 && (
                              <span className="block text-[11px] font-normal text-slate-500">
                                ~{activeVariant?.weightKg ?? p.defaultWeightKg} kg / {p.unitLabel}
                              </span>
                            )}
                          </span>
                        )}
                        {p.pricingMode === 'size_variants' && (
                          <span>
                            ₹{activeVariant?.price ?? p.basePrice ?? 0}
                            <span className="text-xs font-medium text-slate-500">
                              {' '}
                              / {activeVariant?.label || p.unitLabel}
                            </span>
                          </span>
                        )}
                        {p.pricingMode === 'unit_and_kg' && (
                          <span>
                            ₹{activeVariant?.price ?? p.basePrice ?? 0}
                            <span className="text-xs font-medium text-slate-500"> / {p.unitLabel}</span>
                            {((activeVariant?.perKgPrice ?? p.perKgPrice) || 0) > 0 && (
                              <span className="block text-[11px] font-normal text-slate-500">
                                (₹{activeVariant?.perKgPrice ?? p.perKgPrice}/kg)
                              </span>
                            )}
                          </span>
                        )}
                        {p.pricingMode === 'unit' && (
                          <span>
                            ₹{p.basePrice ?? 0}
                            <span className="text-xs font-medium text-slate-500"> / {p.unitLabel}</span>
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500 font-medium">
                        {p.unitLabel} • Stock: {p.stockQty}
                      </span>
                    )}

                    {user ? (
                      user.role !== 'staff' && (
                        <button
                          type="button"
                          onClick={() => onRequestProduct(p)}
                          className="px-3 py-1.5 rounded-lg bg-brand-amber hover:bg-amber-600 text-white text-xs font-bold transition"
                        >
                          {t.requestThisItem}
                        </button>
                      )
                    ) : (
                      <a
                        href={buildProductWhatsAppUrl(p, activeVariant?.label)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {lang === 'te' ? 'WhatsApp ఆర్డర్' : 'WhatsApp'}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Android App Download & Store Contact Footer */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-brand-navy text-xs font-extrabold">
            <Smartphone className="w-4 h-4 text-brand-amber" />
            {lang === 'te' ? 'మొబైల్ యాప్ డౌన్‌లోడ్ (Android APK)' : 'Download Our Synced Android Mobile App'}
          </div>
          <h3 className="text-xl font-extrabold text-brand-navy">
            {lang === 'te'
              ? 'ఫోన్‌లోనే ఆర్డర్లు, బిల్లులు & షాపు సమాచారం'
              : 'Install SVR Hardware & Plastic Ropes on Android'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {lang === 'te'
              ? 'మా Android యాప్‌ను డౌన్‌లోడ్ చేసుకుని వెబ్‌సైట్‌తో లైవ్ సింక్ ద్వారా తక్షణమే ఉపయోగించండి.'
              : 'Download the official Android APK directly to your phone. Syncs live with the shop server for catalog, WhatsApp updates, billing, and orders.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href={apkDownloadHref}
              download="SVR-Hardware-Mobile.apk"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-navy hover:bg-brand-blue text-white font-bold text-sm shadow transition"
            >
              <Download className="w-4 h-4 text-amber-400" />
              {lang === 'te' ? 'Android APK డౌన్‌లోడ్ (.apk)' : 'Download Android App (.apk)'}
            </a>
            {settings?.phone && (
              <a
                href={`tel:${settings.phone}`}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-sm transition"
              >
                <Phone className="w-4 h-4 text-brand-navy" />
                {settings.phone}
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-5 bg-slate-50 rounded-2xl p-5 border border-slate-200">
          <div className="p-2.5 bg-white rounded-2xl border border-slate-200 shrink-0">
            <QRCodeSVG value={apkShareUrl} size={112} />
          </div>
          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="font-extrabold text-brand-navy text-sm">
              {lang === 'te' ? 'QR స్కాన్ చేసి యాప్ పొందండి' : 'Scan QR to Download Android App'}
            </div>
            <p>
              Point your phone camera at this QR code to download <code className="font-semibold">SVR-Hardware-Mobile.apk</code> directly.
            </p>
            <div className="pt-1 text-[11px] text-slate-500">
              {lang === 'te' ? settings?.address_te : settings?.address_en} •{' '}
              {lang === 'te' ? settings?.hours_te : settings?.hours_en}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
