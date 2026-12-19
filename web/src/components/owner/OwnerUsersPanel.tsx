import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT, customerTypeLabel } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { User } from '../../types';
import {
  UserPlus,
  Search,
  Copy,
  Check,
  MessageCircle,
  RefreshCw,
  Receipt,
  Wallet,
} from 'lucide-react';

interface GeneratedCreds {
  name: string;
  userCode: string;
  password: string;
  phone: string;
  whatsappShareUrl: string;
  shareText: string;
}

interface Props {
  onJumpToBilling: (customer: User, mode: 'auto_bill' | 'manual_credit' | 'history') => void;
}

export const OwnerUsersPanel: React.FC<Props> = ({ onJumpToBilling }) => {
  const { lang, syncTick } = useApp();
  const t = useT(lang);

  const [users, setUsers] = useState<User[]>([]);
  const [customerTypes, setCustomerTypes] = useState<string[]>([
    'Customer',
    'Carpenter',
    'Contractor',
    'Farmer',
    'Plumber',
    'Painter',
    'Wholesale',
  ]);
  const [roleFilter, setRoleFilter] = useState<'customer' | 'staff' | 'all'>('customer');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQ, setSearchQ] = useState('');

  // Create form
  const [name, setName] = useState('');
  const [role, setRole] = useState<'customer' | 'staff'>('customer');
  const [customerType, setCustomerType] = useState('Customer');
  const [customType, setCustomType] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [customUserCode, setCustomUserCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [generatedCreds, setGeneratedCreds] = useState<GeneratedCreds | null>(null);
  const [copied, setCopied] = useState(false);

  const loadUsers = async () => {
    const [uData, tData] = await Promise.all([
      apiFetch<{ users: User[] }>('/api/users'),
      apiFetch<{ types: string[] }>('/api/users/customer-types'),
    ]);
    setUsers(uData.users);
    setCustomerTypes(tData.types);
  };

  useEffect(() => {
    loadUsers();
  }, [syncTick]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const finalType =
        role === 'staff'
          ? 'Staff'
          : customerType === '__CUSTOM__'
            ? customType.trim() || 'Customer'
            : customerType;

      const data = await apiFetch<{ user: User; generatedCredentials: GeneratedCreds }>('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name,
          role,
          customerType: finalType,
          phone,
          address,
          notes,
          userCode: customUserCode.trim() || undefined,
          originUrl: window.location.origin,
        }),
      });
      setGeneratedCreds(data.generatedCredentials);
      setName('');
      setPhone('');
      setAddress('');
      setNotes('');
      setCustomUserCode('');
      setCustomType('');
      loadUsers();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRegeneratePass = async (u: User) => {
    const data = await apiFetch<{ generatedCredentials: GeneratedCreds }>(
      `/api/users/${u.id}/regenerate-password`,
      {
        method: 'POST',
        body: JSON.stringify({ originUrl: window.location.origin }),
      }
    );
    setGeneratedCreds(data.generatedCredentials);
  };

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (roleFilter === 'customer' && typeFilter !== 'ALL' && u.customerType !== typeFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.userCode.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.customerType.toLowerCase().includes(q) ||
        u.address.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, typeFilter, searchQ]);

  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      {/* Add Customer / Staff Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-5 h-5 text-brand-amber" />
          <h2 className="text-lg font-extrabold text-brand-navy">
            {lang === 'te'
              ? 'కొత్త కస్టమర్ / సిబ్బందిని జోడించండి (ఆటో User ID & పాస్‌వర్డ్)'
              : 'Add Customer or Staff (Auto User ID & Random Password)'}
          </h2>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Account Role *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'customer' | 'staff')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              >
                <option value="customer">{t.customerRole}</option>
                <option value="staff">{t.staffRole}</option>
              </select>
            </div>

            {role === 'customer' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Customer Type *</label>
                <select
                  value={customerType}
                  onChange={(e) => setCustomerType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  {customerTypes.map((ct) => (
                    <option key={ct} value={ct}>
                      {customerTypeLabel(ct, lang)}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Custom Type</option>
                </select>
              </div>
            )}

            {role === 'customer' && customerType === '__CUSTOM__' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Custom Type Name *</label>
                <input
                  type="text"
                  required
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value)}
                  placeholder="e.g. Borewell Mechanic"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Customer / Staff Name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                WhatsApp Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98480XXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Custom User ID (optional — auto-generated if blank)
              </label>
              <input
                type="text"
                value={customUserCode}
                onChange={(e) => setCustomUserCode(e.target.value)}
                placeholder="Auto e.g. SVR-C005"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Address / Village / Site</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Village / Area"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Credit preference / notes"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="px-6 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-blue text-white text-sm font-bold"
          >
            {creating ? 'Creating...' : 'Create Account & Generate Random Password'}
          </button>
        </form>

        {/* Shareable Generated Credentials Box */}
        {generatedCreds && (
          <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-emerald-900 text-sm">
                Account Credentials Ready to Share with Client
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedCreds.shareText);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-bold"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy Details'}
                </button>
                <a
                  href={generatedCreds.whatsappShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send via WhatsApp
                </a>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-white p-3 rounded-xl border border-emerald-200">
              <div>
                <span className="text-slate-500">Name:</span>{' '}
                <strong className="text-slate-900">{generatedCreds.name}</strong>
              </div>
              <div>
                <span className="text-slate-500">User ID:</span>{' '}
                <strong className="text-brand-navy">{generatedCreds.userCode}</strong>
              </div>
              <div>
                <span className="text-slate-500">Random Password:</span>{' '}
                <strong className="text-rose-700 font-mono text-sm">{generatedCreds.password}</strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clear-Cut Directory & Sorting */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(['customer', 'staff', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border capitalize ${
                  roleFilter === r
                    ? 'bg-brand-navy text-white border-brand-navy'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {r === 'customer' ? 'Customers' : r === 'staff' ? 'Staff' : 'All Accounts'}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search Name, User ID, Mobile, Type..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {/* Customer Type Filter Pills */}
        {roleFilter === 'customer' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTypeFilter('ALL')}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                typeFilter === 'ALL'
                  ? 'bg-brand-amber text-white border-brand-amber'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {t.typeAll}
            </button>
            {customerTypes.map((ct) => (
              <button
                key={ct}
                type="button"
                onClick={() => setTypeFilter(ct)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  typeFilter === ct
                    ? 'bg-brand-amber text-white border-brand-amber'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {customerTypeLabel(ct, lang)}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((u) => (
            <div
              key={u.id}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-brand-navy text-white text-xs font-bold">
                      {u.userCode}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-bold">
                      {u.role === 'customer' ? customerTypeLabel(u.customerType, lang) : u.role.toUpperCase()}
                    </span>
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-base mt-1">{u.name}</h4>
                  <div className="text-xs text-slate-600">
                    📞 {u.phone} {u.address ? `• ${u.address}` : ''}
                  </div>
                </div>

                {u.role === 'customer' && (
                  <div className="text-right">
                    <div className="text-[11px] font-semibold text-slate-500">Credit Balance</div>
                    <div
                      className={`text-base font-extrabold ${
                        (u.creditBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {fmt(u.creditBalance || 0)}
                    </div>
                    <div className="text-[11px] text-slate-400">{u.billCount || 0} bills</div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                {u.role === 'customer' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onJumpToBilling(u, 'auto_bill')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-bold"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Auto Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpToBilling(u, 'manual_credit')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold"
                    >
                      <Wallet className="w-3.5 h-3.5" /> + Daily Credit
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpToBilling(u, 'history')}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold"
                    >
                      Saved Bills
                    </button>
                  </>
                )}
                {u.role !== 'owner' && (
                  <button
                    type="button"
                    onClick={() => handleRegeneratePass(u)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 ml-auto"
                  >
                    <RefreshCw className="w-3 h-3" /> Reset Password
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
