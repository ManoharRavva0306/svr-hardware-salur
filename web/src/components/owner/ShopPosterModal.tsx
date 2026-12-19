import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  X,
  Copy,
  Check,
  Smartphone,
  Globe,
  MapPin,
  Phone,
  MessageCircle,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ShopSettings } from '../../types';

interface ShopPosterModalProps {
  open: boolean;
  standalone?: boolean;
  onClose: () => void;
  settings?: ShopSettings | null;
}

function getInitialBaseUrl(savedServerUrl?: string): string {
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.origin.replace(/\/+$/, '');
  }
  if (savedServerUrl && savedServerUrl.startsWith('http')) {
    return savedServerUrl.replace(/\/+$/, '');
  }
  return 'http://localhost:4000';
}

export const ShopPosterModal: React.FC<ShopPosterModalProps> = ({
  open,
  standalone = false,
  onClose,
  settings,
}) => {
  const { serverUrl } = useApp();
  const [rawBaseUrl, setRawBaseUrl] = useState<string>(() => getInitialBaseUrl(serverUrl));
  const [copiedType, setCopiedType] = useState<'web' | 'apk' | null>(null);

  useEffect(() => {
    if (open) {
      setRawBaseUrl((prev) => prev || getInitialBaseUrl(serverUrl));
      document.body.classList.add('svr-poster-print');
    } else {
      document.body.classList.remove('svr-poster-print');
    }
    return () => {
      document.body.classList.remove('svr-poster-print');
    };
  }, [open, serverUrl]);

  if (!open) return null;

  const cleanUrl = (rawBaseUrl.trim() || getInitialBaseUrl(serverUrl)).replace(/\/+$/, '');
  const apkDownloadUrl = `${cleanUrl}/download/svr-hardware-app.apk`;
  const isLocalhost = /localhost|127\.0\.0\.1/i.test(cleanUrl);

  const shopNameEn = settings?.shop_name_en || 'Sri Venkata Ramana Hardware & Plastic Ropes';
  const shopNameTe = settings?.shop_name_te || 'శ్రీ వెంకటరమణ హార్డ్‌వేర్ & ప్లాస్టిక్ రోప్స్';
  const addressEn = settings?.address_en || 'Opp to Shivaji Statue, Pedda Bazar, Salur - 535591';
  const addressTe = settings?.address_te || 'శివాజీ విగ్రహం ఎదురుగా, పెద్ద బజార్, సాలూరు - 535591';
  const phone = settings?.phone || '+91 93811 54509';

  const handleCopy = async (text: string, kind: 'web' | 'apk') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      // Clipboard API fallback ignored if denied
    }
  };

  return (
    <div
      id="svr-poster-overlay"
      className={
        standalone
          ? 'min-h-screen bg-slate-200/80 py-6 px-3 sm:px-6 overflow-y-auto'
          : 'fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm py-4 px-3 sm:px-6 overflow-y-auto'
      }
    >
      {/* Screen-only Action & URL Toolbar */}
      <div className="no-print max-w-[210mm] mx-auto mb-4 bg-white rounded-2xl border border-slate-200 shadow-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-brand-navy text-sm sm:text-base">
              Printable Shop QR Poster (English + తెలుగు)
            </h2>
            <p className="text-xs text-slate-500">
              Print on A4 paper (Portrait) or Save as PDF and paste at your shop counter.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy(cleanUrl, 'web')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              {copiedType === 'web' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedType === 'web' ? 'Web URL Copied!' : 'Copy Web URL'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy(apkDownloadUrl, 'apk')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold hover:bg-slate-200"
            >
              {copiedType === 'apk' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedType === 'apk' ? 'APK Link Copied!' : 'Copy App Link'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-brand-blue shadow-sm"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              Print / Save A4 PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
              {standalone ? 'Open Shop' : 'Close'}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 border-t border-slate-100">
          <label className="text-xs font-bold text-slate-600 shrink-0">
            Live Website URL in QR:
          </label>
          <input
            type="url"
            value={rawBaseUrl}
            onChange={(e) => setRawBaseUrl(e.target.value)}
            placeholder="https://svr-hardware-salur.onrender.com"
            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-xs bg-slate-50 focus:bg-white focus:border-brand-navy outline-none"
          />
          <a
            href={cleanUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy hover:underline shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Test URL
          </a>
        </div>

        {isLocalhost && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3 py-2 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Currently using <code className="font-mono font-bold">{cleanUrl}</code>. When printing to paste in
              your shop, open this poster from your live Render URL (or paste your{' '}
              <code className="font-mono font-bold">https://...onrender.com</code> address above) so customer
              phones can scan and connect from anywhere.
            </span>
          </div>
        )}
      </div>

      {/* Printable Single-Page A4 Poster */}
      <div
        id="svr-print-poster"
        className="max-w-[210mm] mx-auto bg-white text-slate-900 rounded-2xl shadow-2xl border-2 border-brand-navy overflow-hidden"
      >
        {/* Poster Header Banner */}
        <div className="bg-brand-navy text-white px-6 py-4 border-b-4 border-amber-400">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-white p-1 shadow-md shrink-0 flex items-center justify-center overflow-hidden">
              <img
                src="/logo.jpg"
                alt={shopNameEn}
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-white uppercase leading-tight">
                {shopNameEn}
              </h1>
              <div className="text-sm sm:text-lg font-extrabold text-amber-300 mt-0.5 leading-snug">
                {shopNameTe}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] sm:text-xs text-slate-100">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>
                    {addressEn} • {addressTe}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 bg-amber-400 text-brand-navy font-black px-2.5 py-0.5 rounded-full">
                  <Phone className="w-3 h-3 shrink-0" />
                  {phone}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bilingual Tagline Strip */}
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 text-center">
          <div className="text-xs sm:text-sm font-extrabold text-brand-navy">
            Order Hardware, Track Stock Arrival &amp; Check Credit / Cash Bills Directly from Your Phone!
          </div>
          <div className="text-xs sm:text-sm font-bold text-amber-900 mt-0.5">
            ఇప్పుడు మీ ఫోన్ నుండే ఆర్డర్ పంపండి, సరుకు స్థితి &amp; మీ ఖాతా బిల్లులు నేరుగా చూడండి!
          </div>
        </div>

        {/* Dual Side-by-Side QR Cards */}
        <div className="grid grid-cols-2 gap-4 px-6 py-4 bg-white">
          {/* QR 1: Download Android App */}
          <div className="rounded-2xl border-2 border-brand-navy bg-slate-50/70 p-3.5 flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-navy text-amber-300 text-[10px] font-black tracking-wide uppercase">
              <Smartphone className="w-3.5 h-3.5" />
              QR 1 • Download Android App
            </span>
            <h3 className="mt-2 font-extrabold text-brand-navy text-sm leading-tight">
              Android Mobile App (.apk)
            </h3>
            <p className="text-xs font-bold text-slate-700 mt-0.5">
              ఆండ్రాయిడ్ మొబైల్ యాప్ డౌన్‌లోడ్
            </p>

            <div className="my-3 p-2.5 bg-white rounded-xl border-2 border-brand-navy shadow-sm">
              <QRCodeSVG
                value={apkDownloadUrl}
                size={148}
                level="M"
                bgColor="#ffffff"
                fgColor="#0f2447"
              />
            </div>

            <div className="text-xs font-extrabold text-brand-navy">
              Scan to Download Mobile App
            </div>
            <div className="text-[11px] font-bold text-slate-700 mt-0.5">
              యాప్ డౌన్‌లోడ్ చేయడానికి ఫోన్‌తో స్కాన్ చేయండి
            </div>

            <div className="mt-2 w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-[9.5px] font-mono text-slate-700 break-all">
              {apkDownloadUrl}
            </div>
            <div className="mt-1.5 text-[10px] text-slate-600 font-medium">
              Open downloaded APK &amp; tap Install • డౌన్‌లోడ్ అయ్యాక ఇన్‌స్టాల్ చేయండి
            </div>
          </div>

          {/* QR 2: Open / Copy Website URL */}
          <div className="rounded-2xl border-2 border-emerald-700 bg-emerald-50/40 p-3.5 flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-700 text-white text-[10px] font-black tracking-wide uppercase">
              <Globe className="w-3.5 h-3.5" />
              QR 2 • Open / Copy Website URL
            </span>
            <h3 className="mt-2 font-extrabold text-emerald-950 text-sm leading-tight">
              Website Portal Link
            </h3>
            <p className="text-xs font-bold text-emerald-900 mt-0.5">
              వెబ్‌సైట్ లింక్ ఓపెన్ / కాపీ చేయండి
            </p>

            <div className="my-3 p-2.5 bg-white rounded-xl border-2 border-emerald-700 shadow-sm">
              <QRCodeSVG
                value={cleanUrl}
                size={148}
                level="M"
                bgColor="#ffffff"
                fgColor="#065f46"
              />
            </div>

            <div className="text-xs font-extrabold text-emerald-950">
              Scan to Copy / Open Website URL
            </div>
            <div className="text-[11px] font-bold text-emerald-900 mt-0.5">
              వెబ్‌సైట్ లింక్ కాపీ లేదా ఓపెన్ చేయడానికి స్కాన్ చేయండి
            </div>

            <div className="mt-2 w-full bg-white border border-emerald-300 rounded-lg px-2 py-1 text-[9.5px] font-mono font-bold text-emerald-950 break-all">
              {cleanUrl}
            </div>
            <div className="mt-1.5 text-[10px] text-emerald-900 font-medium">
              Works on Android &amp; iPhone Browser (No Install) • ఫోన్ బ్రౌజర్‌లో వాడండి
            </div>
          </div>
        </div>

        {/* Simple Bilingual Customer Guide */}
        <div className="px-6 pb-4">
          <div className="bg-brand-navy text-amber-300 text-center text-xs font-black tracking-wide uppercase py-1.5 rounded-t-xl">
            How to Use — Simple Shop Guide • వాడుకునే సులభమైన విధానం
          </div>
          <div className="grid grid-cols-2 gap-3 border-2 border-t-0 border-brand-navy rounded-b-xl p-3.5 bg-slate-50/70">
            {/* English Guide Column */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="text-xs font-black text-brand-navy border-b border-slate-200 pb-1 uppercase">
                English Guide
              </div>
              <ol className="space-y-2 text-[11px] leading-snug text-slate-700">
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-navy text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    <strong className="text-brand-navy">Scan QR Code:</strong> Scan <strong>QR 1</strong> for
                    our Android App, or <strong>QR 2</strong> to copy/open our Website Link on any phone.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-navy text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    <strong className="text-brand-navy">Login Safely:</strong> Enter the{' '}
                    <strong>User ID &amp; Password</strong> given by our shop. Reset password anytime via{' '}
                    <strong>WhatsApp OTP</strong>.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-navy text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    <strong className="text-brand-navy">Send Order with Photo:</strong> Take a{' '}
                    <strong>live camera photo</strong>, upload an image, or type product name, quantity &amp;
                    needed date.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-navy text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">
                    4
                  </span>
                  <span>
                    <strong className="text-brand-navy">Live Status &amp; Bills:</strong> Track{' '}
                    <strong>Ordered → Arrival Date → In Shop → Dispatched</strong> and check your{' '}
                    <strong>Credit &amp; Cash Bills</strong> anytime.
                  </span>
                </li>
              </ol>
            </div>

            {/* Telugu Guide Column */}
            <div className="bg-white rounded-xl border border-amber-200 p-3 space-y-2">
              <div className="text-xs font-black text-amber-900 border-b border-amber-200 pb-1">
                తెలుగు మార్గదర్శకాలు (TELUGU GUIDE)
              </div>
              <ol className="space-y-2 text-[11px] leading-snug text-slate-800">
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    <strong className="text-brand-navy">QR స్కాన్ చేయండి:</strong> ఆండ్రాయిడ్ యాప్ కోసం{' '}
                    <strong>QR 1</strong> స్కాన్ చేయండి. వెబ్‌సైట్ లింక్ కాపీ / ఓపెన్ చేయడానికి{' '}
                    <strong>QR 2</strong> స్కాన్ చేయండి.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    <strong className="text-brand-navy">లాగిన్ అవ్వండి:</strong> మా షాప్‌లో ఇచ్చిన{' '}
                    <strong>User ID &amp; Password</strong> తో లాగిన్ అవ్వండి (<strong>WhatsApp OTP</strong> తో
                    పాస్‌వర్డ్ మార్చుకోవచ్చు).
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    <strong className="text-brand-navy">ఫోటోతో ఆర్డర్ పంపండి:</strong> మీకు కావాల్సిన సరుకుల{' '}
                    <strong>ఫోటో తీసి</strong> లేదా పేరు, పరిమాణం, తేదీ రాసి పంపండి — ఫోన్ చేయాల్సిన పని లేదు.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                    4
                  </span>
                  <span>
                    <strong className="text-brand-navy">లైవ్ స్టేటస్ &amp; బిల్లులు:</strong> సరుకు షాప్‌కు{' '}
                    <strong>వచ్చిందో లేదో లైవ్‌లో చూడండి</strong> మరియు మీ{' '}
                    <strong>ఖాతా / అప్పు బిల్లులు</strong> ఎప్పుడైనా చూసుకోండి.
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </div>

        {/* Poster Bottom Contact Bar */}
        <div className="bg-brand-navy text-white px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            WhatsApp / Support: {phone}
          </span>
          <span className="text-slate-200 font-medium">
            Doors • Hardware • Plywood • Paints • PP Ropes • Shadenet • Linkmesh
          </span>
          <span className="font-extrabold text-amber-300">
            Web &amp; Mobile Auto-Sync
          </span>
        </div>
      </div>
    </div>
  );
};
