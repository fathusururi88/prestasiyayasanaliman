import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { FOUNDATION_INFO, HERO_IMAGE, ROLE_LABELS, UserPublic } from '../shared/types';
import { DemoAccount, api } from '../lib/api';
import { BrandMark, SafeImage } from './ui';

export function LoginView({
  onAuthenticated,
  onOpenPublicGallery,
}: {
  onAuthenticated: (token: string, user: UserPublic) => void;
  onOpenPublicGallery: () => void;
}) {
  const [email, setEmail] = useState('ketua@yayasanaliman.com');
  const [password, setPassword] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getDemoAccounts()
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => setDemoAccounts([]));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email, password);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.demoSwitch(demoEmail);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F5F7FA]">
      {/* Left Institutional Navy Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#0F2342] text-white flex-col justify-between p-10 overflow-hidden">
        <SafeImage
          src={HERO_IMAGE}
          alt="Kampus Yayasan Al-Iman Linahdlatil Ulama"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#081529]/90 via-[#0F2342]/85 to-[#045640]/75" />

        <div className="relative z-10 flex items-center gap-3">
          <BrandMark light size={40} />
          <div>
            <p className="text-base font-bold tracking-tight">AAMS</p>
            <p className="text-xs text-slate-300">Al-Iman Achievement Management System</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-4">
          <p className="text-xs font-semibold tracking-wider text-[#D4AF37]">
            {FOUNDATION_INFO.name} · Est. {FOUNDATION_INFO.established}
          </p>
          <h1 className="text-3xl font-bold leading-tight">
            Sistem Monitoring Mutu &amp; Prestasi Terpusat Empat Unit Pendidikan
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed">
            Mengelola pencatatan prestasi akademik dan non-akademik, dokumentasi poster &amp; sertifikat, verifikasi berjenjang, perhitungan poin otomatis, serta laporan konsolidasi yayasan.
          </p>
          <p className="text-xs italic text-[#D4AF37]/90">
            &ldquo;{FOUNDATION_INFO.tagline}&rdquo;
          </p>
          <div className="pt-4 border-t border-white/15 grid grid-cols-2 gap-4 text-xs text-slate-200">
            <div>
              <p className="font-semibold text-white">SMK Al-Iman IBS</p>
              <p className="text-slate-300 mt-0.5">Akreditasi A · NPSN 10809300</p>
            </div>
            <div>
              <p className="font-semibold text-white">SMP Sains Qur&apos;an Al-Iman</p>
              <p className="text-slate-300 mt-0.5">Akreditasi A · NPSN 70043092</p>
            </div>
            <div>
              <p className="font-semibold text-white">MTs Al-Iman IBS Secondary</p>
              <p className="text-slate-300 mt-0.5">Akreditasi B · NPSN 10816680</p>
            </div>
            <div>
              <p className="font-semibold text-white">Pondok Pesantren Al-Iman</p>
              <p className="text-slate-300 mt-0.5">Tahfidz &amp; Kitab Turats</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-300">
          {FOUNDATION_INFO.address}
        </p>
      </div>

      {/* Right Login Form & Demo Role Switcher */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onOpenPublicGallery}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F2342]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Galeri Publik</span>
            </button>
            <div className="lg:hidden flex items-center gap-2">
              <BrandMark size={24} />
              <span className="text-sm font-bold text-[#0F2342]">AAMS</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-7">
            <div className="flex items-center gap-2.5 mb-5">
              <ShieldCheck className="w-5 h-5 text-[#067A5B]" />
              <div>
                <h2 className="text-lg font-bold text-[#0F2342]">Masuk ke Sistem AAMS</h2>
                <p className="text-xs text-slate-500">Gunakan akun resmi yayasan atau pilih akun demo.</p>
              </div>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Akun</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:border-[#067A5B]"
                  placeholder="nama@yayasanaliman.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:border-[#067A5B]"
                  placeholder="Masukkan kata sandi"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2342] hover:bg-[#16325C] disabled:opacity-60 rounded-lg transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loading ? 'Memproses...' : 'Masuk'}</span>
              </button>
            </form>
          </div>

          {/* Demo Role Switcher */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <UserCheck className="w-4 h-4 text-[#C59B27]" />
              <h3 className="text-xs font-semibold text-[#0F2342]">Akses Cepat Peran (Demo Pengujian Alur)</h3>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Pilih peran untuk menguji alur Draft → Submitted → Unit Verified → Foundation Approved → Published.
            </p>
            <div className="space-y-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left border border-slate-200 rounded-lg hover:border-[#067A5B] hover:bg-[#ECF7F3]/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{acc.full_name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {ROLE_LABELS[acc.role]}{acc.unit_name ? ` · ${acc.unit_name}` : ' · Seluruh Unit'}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#067A5B] whitespace-nowrap shrink-0">
                    Masuk →
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
