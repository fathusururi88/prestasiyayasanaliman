import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { FOUNDATION_INFO, HERO_IMAGE, UserPublic } from '../shared/types';
import { SetupStatusResponse, api } from '../lib/api';
import { BrandMark, SafeImage } from './ui';

export function LoginView({
  onAuthenticated,
  onOpenPublicGallery,
}: {
  onAuthenticated: (token: string, user: UserPublic) => void;
  onOpenPublicGallery: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);

  // State khusus aktivasi admin pertama di preview lokal saat env belum dikonfigurasi
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSetupStatus()
      .then((res) => setSetupStatus(res))
      .catch(() => setSetupStatus(null));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (setupPassword.length < 8) {
      setError('Kata sandi admin minimal 8 karakter.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.bootstrapAdmin({
        full_name: setupName.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const showBootstrapForm = Boolean(setupStatus?.can_bootstrap_preview);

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

      {/* Right Login Form */}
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

          {showBootstrapForm ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-7">
              <div className="flex items-center gap-2.5 mb-4">
                <UserPlus className="w-5 h-5 text-[#067A5B]" />
                <div>
                  <h2 className="text-lg font-bold text-[#0F2342]">Aktivasi Admin Pertama</h2>
                  <p className="text-xs text-slate-500">
                    Belum ada akun terdaftar pada mode preview lokal. Buat akun Admin Yayasan pertama Anda.
                  </p>
                </div>
              </div>

              {error && (
                <div className="mb-4 px-3.5 py-2.5 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <form onSubmit={handleBootstrap} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:border-[#067A5B]"
                    placeholder="Nama Administrator Yayasan"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Admin</label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:border-[#067A5B]"
                    placeholder="admin@yayasanaliman.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Kata Sandi (min. 8 karakter)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:border-[#067A5B]"
                    placeholder="Buat kata sandi kuat"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Konfirmasi Kata Sandi</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:border-[#067A5B]"
                    placeholder="Ulangi kata sandi"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#067A5B] hover:bg-[#045640] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{loading ? 'Memproses...' : 'Buat Akun Admin & Masuk'}</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-7">
              <div className="flex items-center gap-2.5 mb-5">
                <ShieldCheck className="w-5 h-5 text-[#067A5B]" />
                <div>
                  <h2 className="text-lg font-bold text-[#0F2342]">Masuk ke Sistem AAMS</h2>
                  <p className="text-xs text-slate-500">Gunakan email dan kata sandi akun resmi yayasan.</p>
                </div>
              </div>

              {setupStatus?.needs_initial_admin && (
                <div className="mb-4 px-3.5 py-2.5 text-xs text-[#8D6B12] bg-[#FBF4DE] border border-[#C59B27]/40 rounded-lg">
                  Belum ada akun pengguna terdaftar. Atur <span className="font-mono font-semibold">ADMIN_EMAIL</span> dan{' '}
                  <span className="font-mono font-semibold">ADMIN_PASSWORD</span> di environment server lalu restart aplikasi.
                </div>
              )}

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
                    autoComplete="email"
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
                    autoComplete="current-password"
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
              <p className="text-[11px] text-slate-400 mt-4 leading-relaxed">
                Demi keamanan, percobaan masuk yang gagal berulang kali akan dibatasi sementara.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
