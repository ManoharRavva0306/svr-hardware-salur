import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { User } from '../../types';
import { KeyRound, MessageCircle, ShieldCheck } from 'lucide-react';

export const OtpPasswordSection: React.FC = () => {
  const { user, lang, completeOtpLogin } = useApp();
  const t = useT(lang);

  const [step, setStep] = useState<'idle' | 'requested' | 'done'>('idle');
  const [otpInfo, setOtpInfo] = useState<{ message: string; devOtpPreview?: string } | null>(null);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!user) return null;

  const requestOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ message: string; devOtpPreview?: string }>('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ userCode: user.userCode }),
      });
      setOtpInfo(data);
      setStep('requested');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/auth/otp/verify-reset', {
        method: 'POST',
        body: JSON.stringify({ userCode: user.userCode, otp, newPassword }),
      });
      completeOtpLogin(data.token, data.user);
      setOtp('');
      setNewPassword('');
      setStep('done');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <div>
            <div className="text-sm font-extrabold text-brand-navy">
              {user.mustChangePassword
                ? (lang === 'te' ? 'ప్రారంభ పాస్‌వర్డ్‌ను WhatsApp OTP తో మార్చుకోండి' : 'Assigned Password Active — Change via WhatsApp OTP')
                : t.forgotOrChangeOtp}
            </div>
            <div className="text-xs text-slate-500">
              {user.userCode} • Registered WhatsApp: {user.phone}
            </div>
          </div>
        </div>

        {step === 'idle' && (
          <button
            type="button"
            onClick={requestOtp}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {loading ? '...' : t.sendWhatsappOtp}
          </button>
        )}
      </div>

      {error && <div className="text-xs text-rose-600 font-semibold">{error}</div>}

      {step === 'done' && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          Password updated successfully!
        </div>
      )}

      {step === 'requested' && otpInfo && (
        <form onSubmit={verifyReset} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          <div className="sm:col-span-3 text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-xl p-2.5">
            {otpInfo.message}
            {otpInfo.devOtpPreview && (
              <span className="ml-2 font-extrabold">OTP Preview: {otpInfo.devOtpPreview}</span>
            )}
          </div>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder={t.otpCode}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-bold tracking-widest"
            />
          </div>
          <input
            type="password"
            required
            minLength={4}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t.newPassword}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
          >
            {loading ? '...' : t.verifyAndUpdatePassword}
          </button>
        </form>
      )}
    </div>
  );
};
