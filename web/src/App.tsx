import React, { useEffect, useState, useCallback } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { useT } from './i18n/translations';
import { apiFetch } from './api/client';
import type { Announcement, Category, Product, ShopSettings, User } from './types';
import { PublicShowcase } from './components/storefront/PublicShowcase';
import { LoginModal } from './components/auth/LoginModal';
import { CustomerProductRequestPanel } from './components/customer/CustomerProductRequestPanel';
import { CustomerBillsPanel } from './components/customer/CustomerBillsPanel';
import { OrdersManagementPanel } from './components/common/OrdersManagementPanel';
import { AnnouncementsPanel } from './components/common/AnnouncementsPanel';
import { OtpPasswordSection } from './components/common/OtpPasswordSection';
import { StaffShopRequestsPanel } from './components/staff/StaffShopRequestsPanel';
import { StaffAttendancePanel } from './components/staff/StaffAttendancePanel';
import { OwnerDashboardOverview } from './components/owner/OwnerDashboardOverview';
import { OwnerUsersPanel } from './components/owner/OwnerUsersPanel';
import { OwnerBillingPanel } from './components/owner/OwnerBillingPanel';
import { OwnerCatalogManager } from './components/owner/OwnerCatalogManager';
import { OwnerStockBuyersPanel } from './components/owner/OwnerStockBuyersPanel';
import { OtpDeskPanel } from './components/common/OtpDeskPanel';
import { ShopPosterModal } from './components/owner/ShopPosterModal';
import {
  Store,
  LayoutDashboard,
  Users,
  Receipt,
  ClipboardList,
  Megaphone,
  CalendarCheck,
  PackagePlus,
  Boxes,
  Camera,
  Wallet,
  LogIn,
  LogOut,
  Wifi,
  WifiOff,
  Languages,
  Server,
  RefreshCw,
  Building2,
  KeyRound,
} from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

const MainShell: React.FC = () => {
  const { user, loadingAuth, lang, setLang, logout, syncConnected, syncTick, serverUrl, updateServerUrl } = useApp();
  const t = useT(lang);

  const [activeTab, setActiveTab] = useState<string>('showcase');
  const [isPosterRoute, setIsPosterRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname === '/poster' ||
      new URLSearchParams(window.location.search).get('poster') === '1'
    );
  });
  const [posterOpen, setPosterOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname === '/poster' ||
      new URLSearchParams(window.location.search).get('poster') === '1'
    );
  });
  const [loginOpen, setLoginOpen] = useState(false);

  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [publicAnnouncements, setPublicAnnouncements] = useState<Announcement[]>([]);
  const [catalogError, setCatalogError] = useState<string>('');
  const [quickServerInput, setQuickServerInput] = useState<string>(serverUrl || '');

  const [preselectedProduct, setPreselectedProduct] = useState<Product | null>(null);
  const [billingJump, setBillingJump] = useState<{
    customer: User;
    mode: 'auto_bill' | 'manual_credit' | 'history';
  } | null>(null);

  useEffect(() => {
    setQuickServerInput(serverUrl || '');
  }, [serverUrl]);

  const loadCatalog = useCallback(async () => {
    try {
      setCatalogError('');
      const [catData, annData] = await Promise.all([
        apiFetch<{ settings: ShopSettings; categories: Category[]; products: Product[] }>('/api/catalog/public'),
        apiFetch<{ announcements: Announcement[] }>('/api/announcements'),
      ]);
      setSettings(catData.settings);
      setCategories(catData.categories);
      setProducts(catData.products);
      setPublicAnnouncements(annData.announcements);
    } catch (err: any) {
      setCatalogError(err?.message || 'Unable to reach server');
    }
  }, [serverUrl]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog, syncTick, user?.id]);

  // Default landing tab per role on login
  useEffect(() => {
    if (!user) {
      setActiveTab('showcase');
    } else if (user.role === 'owner') {
      setActiveTab((prev) => (prev === 'showcase' ? 'overview' : prev));
    } else if (user.role === 'staff') {
      setActiveTab((prev) => (prev === 'showcase' ? 'orders' : prev));
    } else if (user.role === 'customer') {
      setActiveTab((prev) => (prev === 'showcase' ? 'my_orders' : prev));
    }
  }, [user?.id, user?.role]);

  const navItems: NavItem[] = React.useMemo(() => {
    if (!user) {
      return [
        { id: 'showcase', label: t.showcaseTab, icon: <Store className="w-4 h-4" /> },
        { id: 'announcements', label: t.navAnnouncements, icon: <Megaphone className="w-4 h-4" /> },
      ];
    }
    if (user.role === 'owner') {
      return [
        { id: 'overview', label: t.navOverview, icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'billing', label: t.navBilling, icon: <Receipt className="w-4 h-4" /> },
        { id: 'suppliers', label: t.navStockBuyers, icon: <Building2 className="w-4 h-4" /> },
        { id: 'customers', label: t.navCustomers, icon: <Users className="w-4 h-4" /> },
        { id: 'orders', label: t.navOrders, icon: <ClipboardList className="w-4 h-4" /> },
        { id: 'catalog', label: t.navCatalog, icon: <Boxes className="w-4 h-4" /> },
        { id: 'shop_requests', label: t.navShopRequests, icon: <PackagePlus className="w-4 h-4" /> },
        { id: 'attendance', label: t.navAttendance, icon: <CalendarCheck className="w-4 h-4" /> },
        { id: 'announcements', label: t.navAnnouncements, icon: <Megaphone className="w-4 h-4" /> },
        { id: 'showcase', label: t.showcaseTab, icon: <Store className="w-4 h-4" /> },
      ];
    }
    if (user.role === 'staff') {
      // Strictly NO billing or credit tabs for staff! Staff CAN manage OTP requests.
      return [
        { id: 'orders', label: t.navOrders, icon: <ClipboardList className="w-4 h-4" /> },
        { id: 'otp_desk', label: t.navOtpDesk, icon: <KeyRound className="w-4 h-4" /> },
        { id: 'shop_requests', label: t.navShopRequests, icon: <PackagePlus className="w-4 h-4" /> },
        { id: 'attendance', label: t.navAttendance, icon: <CalendarCheck className="w-4 h-4" /> },
        { id: 'announcements', label: t.navAnnouncements, icon: <Megaphone className="w-4 h-4" /> },
        { id: 'showcase', label: t.showcaseTab, icon: <Store className="w-4 h-4" /> },
      ];
    }
    return [
      { id: 'my_orders', label: t.navRequestProduct, icon: <Camera className="w-4 h-4" /> },
      { id: 'my_bills', label: t.navMyBills, icon: <Wallet className="w-4 h-4" /> },
      { id: 'announcements', label: t.navAnnouncements, icon: <Megaphone className="w-4 h-4" /> },
      { id: 'showcase', label: t.showcaseTab, icon: <Store className="w-4 h-4" /> },
    ];
  }, [user, t]);

  const handleShowcaseRequest = (product?: Product) => {
    if (!user) {
      if (product) setPreselectedProduct(product);
      setLoginOpen(true);
      return;
    }
    if (product) setPreselectedProduct(product);
    if (user.role === 'customer') setActiveTab('my_orders');
    else if (user.role === 'owner') setActiveTab('billing');
  };

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-brand-navy font-bold">
        Loading Sri Venkata Ramana Hardware...
      </div>
    );
  }

  return (
    <>
    {!isPosterRoute && (
    <div className="min-h-screen flex flex-col bg-slate-50 app-shell-root">
      {/* Top App Bar */}
      <header className="no-print sticky top-0 z-30 bg-brand-navy text-white shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 min-h-14 sm:min-h-16 py-2 flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setActiveTab(user?.role === 'owner' ? 'overview' : 'showcase')}
            className="flex items-center gap-2 sm:gap-3 text-left min-w-0 flex-1"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white p-0.5 flex items-center justify-center shrink-0 shadow overflow-hidden">
              <img
                src="/logo.jpg"
                alt="Sri Venkata Ramana Hardware & Plastic Ropes"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-xs sm:text-base truncate leading-tight">
                {lang === 'te' ? 'శ్రీ వెంకటరమణ హార్డ్‌వేర్ & ప్లాస్టిక్ రోప్స్' : 'Sri Venkata Ramana Hardware & Plastic Ropes'}
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-[11px] text-slate-300 truncate">
                <span className="inline-flex items-center gap-1 shrink-0">
                  {syncConnected ? (
                    <>
                      <Wifi className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-300">{t.liveSynced}</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-amber-400" />
                      <span>{t.connecting}</span>
                    </>
                  )}
                </span>
                {user && (
                  <span className="truncate">
                    • {user.name} ({user.userCode})
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-bold border border-white/15"
            >
              <Languages className="w-3.5 h-3.5 text-amber-300" />
              {t.changeLang}
            </button>

            {user ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-600 text-[11px] sm:text-xs font-bold"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.logout}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow"
              >
                <LogIn className="w-3.5 h-3.5" />
                {t.login}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 flex gap-6 pb-24 lg:pb-8">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden lg:flex flex-col w-64 shrink-0 space-y-2">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-1 sticky top-20">
            {user && (
              <div className="px-3 py-2.5 mb-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold uppercase text-brand-amber">
                  {user.role === 'owner'
                    ? t.ownerRole
                    : user.role === 'staff'
                      ? t.staffRole
                      : `${t.customerRole} • ${user.customerType}`}
                </div>
                <div className="font-extrabold text-sm text-brand-navy truncate">{user.name}</div>
                <div className="text-xs text-slate-500 font-mono">{user.userCode}</div>
              </div>
            )}
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition text-left ${
                  activeTab === item.id
                    ? 'bg-brand-navy text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Active Workspace Pane */}
        <main className="flex-1 min-w-0 space-y-5">
          {catalogError && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex items-start gap-2.5">
                <Server className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 space-y-1">
                  <div className="font-extrabold text-sm">
                    {lang === 'te' ? 'సర్వర్‌కు కనెక్ట్ కాలేదు' : 'Connect App to Your Shop Server'} ({catalogError})
                  </div>
                  <p>
                    {lang === 'te'
                      ? 'మీ Render URL (ఉదా: https://svr-hardware-salur.onrender.com) లేదా షాపు Wi-Fi లింక్‌ను క్రింద పేస్ట్ చేసి Save & Connect నొక్కండి:'
                      : 'Paste your live Render HTTPS URL (e.g. https://svr-hardware-salur.onrender.com) or local shop Wi-Fi URL below and tap Save & Connect:'}
                  </p>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateServerUrl(quickServerInput);
                  setTimeout(() => loadCatalog(), 100);
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="url"
                  value={quickServerInput}
                  onChange={(e) => setQuickServerInput(e.target.value)}
                  placeholder="https://svr-hardware-salur.onrender.com"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-brand-blue shrink-0"
                >
                  Save &amp; Connect
                </button>
                <button
                  type="button"
                  onClick={() => loadCatalog()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry
                </button>
              </form>
            </div>
          )}

          {/* Prompt Customer / Staff to change initial password via WhatsApp OTP if flagged */}
          {user && user.role !== 'owner' && (user.mustChangePassword || activeTab === 'my_bills' || activeTab === 'attendance') && (
            <OtpPasswordSection />
          )}

          {activeTab === 'showcase' && (
            <PublicShowcase
              settings={settings}
              categories={categories}
              products={products}
              announcements={publicAnnouncements}
              onOpenLogin={() => setLoginOpen(true)}
              onRequestProduct={handleShowcaseRequest}
            />
          )}

          {activeTab === 'announcements' && <AnnouncementsPanel />}

          {/* Customer Routes */}
          {user?.role === 'customer' && activeTab === 'my_orders' && (
            <CustomerProductRequestPanel
              categories={categories}
              products={products}
              preselectedProduct={preselectedProduct}
              onClearPreselect={() => setPreselectedProduct(null)}
            />
          )}
          {user?.role === 'customer' && activeTab === 'my_bills' && <CustomerBillsPanel />}

          {/* Staff + Owner Shared Order, Shop Stock & OTP Desk Routes */}
          {(user?.role === 'staff' || user?.role === 'owner') && activeTab === 'orders' && (
            <OrdersManagementPanel />
          )}
          {(user?.role === 'staff' || user?.role === 'owner') && activeTab === 'otp_desk' && (
            <OtpDeskPanel />
          )}
          {(user?.role === 'staff' || user?.role === 'owner') && activeTab === 'shop_requests' && (
            <StaffShopRequestsPanel categories={categories} />
          )}
          {(user?.role === 'staff' || user?.role === 'owner') && activeTab === 'attendance' && (
            <StaffAttendancePanel />
          )}

          {/* Owner Exclusive Routes */}
          {user?.role === 'owner' && activeTab === 'overview' && (
            <OwnerDashboardOverview
              onNavigateTab={(tab) => {
                if (tab === 'poster') {
                  setPosterOpen(true);
                  return;
                }
                setActiveTab(tab);
              }}
              accessMode={settings?.access_mode}
              settings={settings}
              onRefreshCatalog={loadCatalog}
            />
          )}
          {user?.role === 'owner' && activeTab === 'suppliers' && <OwnerStockBuyersPanel />}
          {user?.role === 'owner' && activeTab === 'customers' && (
            <OwnerUsersPanel
              onJumpToBilling={(customer, mode) => {
                setBillingJump({ customer, mode });
                setActiveTab('billing');
              }}
            />
          )}
          {user?.role === 'owner' && activeTab === 'billing' && (
            <OwnerBillingPanel
              products={products}
              categories={categories}
              preselectedCustomer={billingJump?.customer || null}
              preselectedMode={billingJump?.mode || null}
              onClearPreselect={() => setBillingJump(null)}
            />
          )}
          {user?.role === 'owner' && activeTab === 'catalog' && (
            <OwnerCatalogManager categories={categories} products={products} onRefresh={loadCatalog} />
          )}

          {/* Persistent Website & Mobile App Disclaimer + Admin Latest Update Date Footer */}
          <footer className="no-print mt-6 rounded-2xl border border-slate-200 bg-white/95 p-3.5 sm:p-4 text-[11px] sm:text-xs text-slate-600 shadow-sm space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <span className="font-extrabold text-brand-navy">
                {lang === 'te'
                  ? 'శ్రీ వెంకటరమణ హార్డ్‌వేర్ & ప్లాస్టిక్ రోప్స్ — సాలూరు'
                  : 'Sri Venkata Ramana Hardware & Plastic Ropes — Salur'}
              </span>
              {settings?.last_updated_at && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[11px]">
                  {lang === 'te' ? 'తాజా అప్‌డేట్ తేదీ:' : 'Latest Update Date:'}{' '}
                  <span className="font-mono">{settings.last_updated_at}</span>
                </span>
              )}
            </div>
            {settings?.last_update_note_en && (
              <div className="text-[11px] font-semibold text-brand-blue">
                {lang === 'te' ? 'అప్‌డేట్ వివరాలు: ' : 'Latest Update: '}
                {settings.last_update_note_en}
              </div>
            )}
            <p className="leading-relaxed text-slate-600">
              {lang === 'te'
                ? 'గమనిక: ఇక్కడ చూపిన వస్తువుల ధరలు మరియు వెబ్‌సైట్ / యాప్ వివరాలు ఎప్పటికప్పుడు అప్‌డేట్ కాకపోవచ్చు. బిల్లింగ్ చేసే ముందు తుది ధరలు మరియు సరుకు వివరాలను షాపులో నిర్ధారించుకోగలరు.'
                : 'Disclaimer: Prices, stock availability, and website/app details shown here may not always be updated in real time. Final rates and availability will be confirmed at the shop to avoid any conflict or discrepancy.'}
            </p>
            <p className="leading-relaxed text-slate-400 text-[10.5px]">
              {lang === 'te'
                ? 'Disclaimer: Prices & website/app details may not be updated in real time; final rates are confirmed at the shop.'
                : 'గమనిక: ఇక్కడ చూపిన ధరలు మరియు వెబ్‌సైట్ / యాప్ వివరాలు అప్‌డేట్ కాకపోవచ్చు; తుది ధరలు షాపులో నిర్ధారించబడతాయి.'}
            </p>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-lg pb-safe">
        <div className="flex items-center overflow-x-auto px-2 py-1.5 gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`shrink-0 flex-1 min-w-fit flex flex-col items-center justify-center gap-1 py-1.5 px-3 rounded-xl text-[11px] font-bold transition ${
                activeTab === item.id ? 'bg-brand-navy text-white' : 'text-slate-600'
              }`}
            >
              {item.icon}
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        accessMode={settings?.access_mode}
      />
    </div>
    )}
    <ShopPosterModal
      open={posterOpen}
      standalone={isPosterRoute}
      onClose={() => {
        setPosterOpen(false);
        if (isPosterRoute) {
          setIsPosterRoute(false);
          if (typeof window !== 'undefined' && window.location.pathname === '/poster') {
            window.history.replaceState({}, '', '/');
          }
        }
      }}
      settings={settings}
    />
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
