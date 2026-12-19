import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n/translations';
import { apiFetch } from '../../api/client';
import type { User } from '../../types';
import { KeyRound, Lock, MessageCircle, Server, ShieldCheck, User as UserIcon, X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  accessMode?: string;
}

export const LoginModal: React.FC<Props> = ({ open, onClose, accessMode = 'owner_only' }) => {
  const { lang, login, completeOtpLogin, serverUrl, updateServerUrl } = useApp();
  const t = useT(lang);

  const [mode, setMode] = useState<'login' | 'otp' | 'server'>('login');
  const [userCode, setUserCode] = useState('');
  const [password, setPassword] = useState('');
  const [phoneVerify, setPhoneVerify] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpRequestedInfo, setOtpRequestedInfo] = useState<{
    maskedPhone: string;
    message: string;
    devOtpPreview?: string;
  } | null>(null);
  const [tempServerUrl, setTempServerUrl] = useState(serverUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const isOwnerOnly = accessMode === 'owner_only';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(userCode, password);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{
        message: string;
        maskedPhone: string;
        devOtpPreview?: string;
      }>('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ userCode, phone: phoneVerify }),
      });
      setOtpRequestedInfo(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/auth/otp/verify-reset', {
        method: 'POST',
        body: JSON.stringify({ userCode, otp, newPassword }),
      });
      completeOtpLogin(data.token, data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="bg-brand-navy text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white p-0.5 shrink-0 overflow-hidden shadow">
              <img src="/logo.jpg" alt="SVR Logo" className="w-full h-full object-contain rounded-lg" />
            </div>
            <div>
              <h2 className="font-extrabold text-lg">
                {isOwnerOnly
                  ? (lang === 'te' ? 'యజమాని లాగిన్' : 'Owner Login')
                  : t.loginPortal}
              </h2>
              <p className="text-xs text-slate-300">{t.shortName}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setTempServerUrl(serverUrl);
                setMode(mode === 'server' ? 'login' : 'server');
              }}
              title={t.serverConnection}
              className="p-2 rounded-xl hover:bg-white/10 text-slate-200"
            >
              <Server className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10 text-slate-200">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {isOwnerOnly && mode === 'login' && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                {lang === 'te'
                  ? 'ప్రస్తుతం యజమానికి మాత్రమే లాగిన్ అనుమతి ఉంది. మీ యజమాని యూజర్ ఐడితో లాగిన్ అవ్వండి.'
                  : 'Owner-only access is currently enabled. Sign in with your Owner User ID and password.'}
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {mode === 'server' && (
            <div className="space-y-3">
              <div className="text-sm font-bold text-slate-800">{t.serverConnection}</div>
              <p className="text-xs text-slate-500">
                Leave empty on the website. On Android Mobile App, enter your Shop PC Wi-Fi URL (example:
                <code className="mx-1 px-1.5 py-0.5 bg-slate-100 rounded">http://192.168.1.10:4000</code>) or hosted domain.
              </p>
              <input
                type="url"
                value={tempServerUrl}
                onChange={(e) => setTempServerUrl(e.target.value)}
                placeholder="http://192.168.1.10:4000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateServerUrl(tempServerUrl);
                    setMode('login');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-brand-navy text-white text-sm font-bold"
                >
                  Save &amp; Connect
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {mode === 'login' && (
            <>
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t.userId}</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={userCode}
                      onChange={(e) => setUserCode(e.target.value)}
                      placeholder={isOwnerOnly ? 'Enter Owner User ID' : 'Enter User ID'}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm uppercase focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t.password}</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-brand-navy hover:bg-brand-blue text-white font-bold text-sm transition disabled:opacity-60"
                >
                  {loading ? t.signingIn : t.signIn}
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setOtpRequestedInfo(null);
                  setMode('otp');
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition"
              >
                <MessageCircle className="w-4 h-4" />
                {t.forgotOrChangeOtp}
              </button>
            </>
          )}

          {mode === 'otp' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs">
                <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600" />
                <span>
                  OTP is sent to the <strong>WhatsApp mobile number</strong> registered with your User ID.
                </span>
              </div>

              {!otpRequestedInfo ? (
                <form onSubmit={handleRequestOtp} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">{t.userId}</label>
                    <input
                      type="text"
                      required
                      value={userCode}
                      onChange={(e) => setUserCode(e.target.value)}
                      placeholder="Enter User ID"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {t.registeredMobileVerify}
                    </label>
                    <input
                      type="tel"
                      value={phoneVerify}
                      onChange={(e) => setPhoneVerify(e.target.value)}
                      placeholder="98480XXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
                  >
                    {loading ? '...' : t.sendWhatsappOtp}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtpReset} className="space-y-3">
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
                    <div className="font-bold">{otpRequestedInfo.message}</div>
                    {otpRequestedInfo.devOtpPreview && (
                      <div className="text-[11px] bg-white px-2 py-1 rounded border border-blue-200 text-slate-700">
                        Local / Owner Relay OTP Preview:{' '}
                        <strong className="text-brand-navy text-sm">{otpRequestedInfo.devOtpPreview}</strong>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">{t.otpCode}</label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="123456"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm tracking-widest font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">{t.newPassword}</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 4 characters"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-brand-navy hover:bg-brand-blue text-white font-bold text-sm"
                  >
                    {loading ? '...' : t.verifyAndUpdatePassword}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                ← {t.backToLogin}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
