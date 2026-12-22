import React, { useEffect, useState } from 'react';
import { ExternalLink, FileCheck2, Globe, Instagram, LogIn, MapPin, Phone, Search, Trophy } from 'lucide-react';
import {
  Achievement,
  AchievementCategory,
  CompetitionLevel,
  EducationalUnit,
  FOUNDATION_INFO,
  HERO_IMAGE,
  LEADERSHIP_PROFILES,
  StudentLeaderboardRow,
  UnitLeaderboardRow,
} from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber } from '../lib/format';
import { BrandMark, EmptyState, Modal, SafeImage } from './ui';

export function PublicGalleryView({
  units,
  categories,
  levels,
  onOpenLogin,
  onBackToApp,
  isAuthenticated,
}: {
  units: EducationalUnit[];
  categories: AchievementCategory[];
  levels: CompetitionLevel[];
  onOpenLogin: () => void;
  onBackToApp?: () => void;
  isAuthenticated: boolean;
}) {
  const [items, setItems] = useState<Achievement[]>([]);
  const [unitRankings, setUnitRankings] = useState<UnitLeaderboardRow[]>([]);
  const [topStudents, setTopStudents] = useState<StudentLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<Achievement | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .getPublicGallery({
        unit_id: selectedUnit !== 'all' ? Number(selectedUnit) : undefined,
        level_id: selectedLevel !== 'all' ? Number(selectedLevel) : undefined,
        category_id: selectedCategory !== 'all' ? Number(selectedCategory) : undefined,
        q: query.trim() || undefined,
      })
      .then((res) => {
        if (!alive) return;
        setItems(res.items);
        setUnitRankings(res.unit_rankings);
        setTopStudents(res.top_students);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [selectedUnit, selectedLevel, selectedCategory, query]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => scrollTo('beranda')}
            className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#0F2342] whitespace-nowrap shrink-0"
          >
            <BrandMark size={28} />
            <span>AAMS Al-Iman</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button type="button" onClick={() => scrollTo('beranda')} className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0">
              Beranda
            </button>
            <button type="button" onClick={() => scrollTo('galeri')} className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0">
              Galeri Prestasi
            </button>
            <button type="button" onClick={() => scrollTo('peringkat')} className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0">
              Peringkat Unit
            </button>
            <button type="button" onClick={() => scrollTo('pimpinan')} className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0">
              Pimpinan &amp; Unit
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated && onBackToApp ? (
              <button
                type="button"
                onClick={onBackToApp}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#16325C] transition-colors whitespace-nowrap shrink-0"
              >
                Kembali ke Panel
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] rounded-lg hover:bg-[#045640] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk Sistem</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section id="beranda" className="bg-[#0F2342] text-white">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16 grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider text-[#D4AF37] mb-3">
              {FOUNDATION_INFO.name} · Est. {FOUNDATION_INFO.established} · Tulang Bawang, Lampung
            </p>
            <h1 className="text-3xl md:text-4xl lg:text-[42px] font-bold leading-tight tracking-tight text-white">
              Galeri &amp; Pusat Data Prestasi Resmi Siswa dan Santri
            </h1>
            <p className="text-sm md:text-base text-slate-300 mt-4 leading-relaxed max-w-xl">
              Dokumentasi capaian akademik, tahfidz Al-Qur&apos;an, sains, vokasi, olahraga, dan seni dari SMK Al-Iman IBS, SMP Sains Qur&apos;an Al-Iman, MTs Al-Iman IBS Secondary, serta Pondok Pesantren Al-Iman yang menaungi {FOUNDATION_INFO.studentsTotal} peserta didik dan santri.
            </p>
            <p className="text-xs font-medium text-[#D4AF37]/90 italic mt-3">
              &ldquo;{FOUNDATION_INFO.tagline}&rdquo; · {FOUNDATION_INFO.values.join(' · ')}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-7">
              <button
                type="button"
                onClick={() => scrollTo('galeri')}
                className="px-5 py-2.5 text-sm font-semibold bg-[#067A5B] hover:bg-[#0B926D] text-white rounded-lg transition-colors whitespace-nowrap"
              >
                Jelajahi Prestasi
              </button>
              <button
                type="button"
                onClick={isAuthenticated && onBackToApp ? onBackToApp : onOpenLogin}
                className="px-5 py-2.5 text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg transition-colors whitespace-nowrap"
              >
                {isAuthenticated ? 'Buka Dashboard' : 'Panel Admin & Guru'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[260px] lg:min-h-[340px] rounded-xl overflow-hidden border border-white/15">
              <SafeImage
                src={HERO_IMAGE}
                alt="Kampus dan Masjid Yayasan Al-Iman Linahdlatil Ulama"
                className="w-full h-full object-cover"
                fallbackTitle="Yayasan Al-Iman Linahdlatil Ulama"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#081529]/80 via-[#081529]/15 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-xs text-white/95">
                <span className="font-semibold text-[#D4AF37]">4 Unit Pendidikan</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>SMK Al-Iman IBS</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>SMP SQ Al-Iman</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>MTs Al-Iman IBS</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>Pondok Pesantren</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-column Strip below hero */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 -mt-6 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {unitRankings.slice(0, 4).map((u, idx) => (
            <div key={u.unit_id} className="p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Peringkat #{idx + 1}</span>
                <span className="font-mono text-[#067A5B] tabular-nums">{u.total_achievements} prestasi</span>
              </div>
              <p className="text-sm font-semibold text-[#0F2342] mt-1.5">{u.name}</p>
              <p className="text-lg font-bold font-mono text-[#C59B27] tabular-nums mt-1">
                {formatNumber(u.total_points)} <span className="text-xs font-sans font-normal text-slate-500">poin resmi</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Published Gallery */}
      <section id="galeri" className="max-w-7xl mx-auto px-5 md:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F2342]">Galeri Prestasi Publik</h2>
            <p className="text-sm text-slate-600 mt-1">
              Hanya menampilkan prestasi berstatus Dipublikasikan yang telah melewati verifikasi unit dan pengesahan yayasan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari prestasi atau siswa..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-56 focus:border-[#067A5B]"
              />
            </div>
            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Semua Unit</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Semua Tingkat</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="h-44 bg-slate-200" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                  <div className="h-5 bg-slate-200 rounded w-4/5" />
                  <div className="h-3 bg-slate-100 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl">
            <EmptyState
              title="Belum ada prestasi sesuai filter"
              description="Coba ubah filter unit, tingkat kompetisi, atau kata kunci pencarian."
            />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((a) => {
              const isPoster = Boolean(a.photo_url?.includes('/posters/'));
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setDetail(a)}
                  className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-[#0F2342]/40 transition-colors flex flex-col"
                >
                  <div className={`aspect-[4/3] overflow-hidden relative border-b border-slate-100 ${isPoster ? 'bg-slate-50 p-2 flex items-center justify-center' : 'bg-slate-100'}`}>
                    <SafeImage
                      src={a.photo_url}
                      alt={a.title}
                      className={`w-full h-full transition-transform duration-300 ${isPoster ? 'object-contain group-hover:scale-[1.02]' : 'object-cover group-hover:scale-[1.03]'}`}
                      fallbackTitle={a.title}
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-semibold text-[#0F2342] truncate">
                        {a.rank_label} · Tingkat {a.level_name}
                      </span>
                      <span className="font-mono font-semibold text-[#B0881D] tabular-nums shrink-0">
                        {formatNumber(a.computed_points)} pts
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[#067A5B] font-medium">{a.unit_name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{a.category_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDateId(a.event_date)}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#0F2342] mt-2 line-clamp-2">
                      {a.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-1">
                      {a.members.map((m) => m.student_name).join(', ')}
                    </p>
                    <div className="mt-auto pt-3 flex items-center justify-between text-xs border-t border-slate-100 text-slate-500">
                      <span className="truncate">{a.organizer}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Public Ranking Snapshot */}
      <section id="peringkat" className="bg-white border-t border-b border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-5 md:px-8 grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7">
            <h2 className="text-xl font-bold text-[#0F2342] mb-1">Ranking Unit Pendidikan</h2>
            <p className="text-sm text-slate-500 mb-4">Akumulasi poin prestasi resmi empat unit Yayasan Al-Iman.</p>
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 text-left font-semibold">Pos</th>
                    <th className="py-3 px-4 text-left font-semibold">Unit Pendidikan</th>
                    <th className="py-3 px-4 text-right font-semibold">J1</th>
                    <th className="py-3 px-4 text-right font-semibold">Nas/Int</th>
                    <th className="py-3 px-4 text-right font-semibold">Total</th>
                    <th className="py-3 px-4 text-right font-semibold">Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitRankings.map((u, idx) => (
                    <tr key={u.unit_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#0F2342]">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.head_name}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{u.juara_1}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{u.national_plus}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{u.total_achievements}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#067A5B] tabular-nums">
                        {formatNumber(u.total_points)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5">
            <h2 className="text-xl font-bold text-[#0F2342] mb-1">Siswa &amp; Santri Teratas</h2>
            <p className="text-sm text-slate-500 mb-4">Peraih akumulasi poin tertinggi lintas unit pendidikan.</p>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
              {topStudents.map((s, idx) => (
                <div key={s.student_id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-7 h-7 rounded-md flex items-center justify-center font-mono text-xs font-bold shrink-0 ${idx === 0 ? 'bg-[#FBF4DE] text-[#8D6B12]' : 'bg-slate-100 text-slate-600'}`}>
                      {idx === 0 ? <Trophy className="w-3.5 h-3.5" /> : idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{s.full_name}</p>
                      <p className="text-xs text-slate-500 truncate">{s.unit_name} · {s.class_name}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-bold text-[#0F2342] tabular-nums">{formatNumber(s.total_points)}</p>
                    <p className="text-[11px] text-slate-500">{s.total_achievements} prestasi</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Leadership & Educational Units Section */}
      <section id="pimpinan" className="max-w-7xl mx-auto px-5 md:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#067A5B] uppercase mb-1">
              Struktur Organisasi · Est. {FOUNDATION_INFO.established}
            </p>
            <h2 className="text-2xl font-bold text-[#0F2342]">
              Pimpinan Yayasan &amp; Empat Unit Pendidikan
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Dirintis oleh {FOUNDATION_INFO.founders}. Kini menaungi empat lembaga terpadu di Tulang Bawang, Lampung.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          {LEADERSHIP_PROFILES.map((leader) => (
            <div
              key={leader.name}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <img
                  src={leader.photo}
                  alt={leader.name}
                  className="w-full h-full object-cover object-top"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <p className="text-[11px] font-semibold text-[#067A5B]">{leader.role}</p>
                <p className="text-sm font-bold text-[#0F2342] mt-1 leading-snug">{leader.name}</p>
                <p className="text-xs text-slate-500 mt-auto pt-2">{leader.unit}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {units.map((u) => (
            <div key={u.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F2342]">{u.name}</h3>
                {u.accreditation && (
                  <span className="text-[11px] font-semibold text-[#8D6B12] bg-[#FBF4DE] px-2 py-0.5 rounded shrink-0">
                    Akred. {u.accreditation}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {u.head_name}
                {u.founded_year ? ` · Berdiri ${u.founded_year}` : ''}
              </p>
              {(u.npsn || u.nsm) && (
                <p className="text-[11px] font-mono text-slate-500 mt-2">
                  {u.npsn ? `NPSN ${u.npsn}` : ''}
                  {u.npsn && u.nsm ? ' · ' : ''}
                  {u.nsm ? `NSM ${u.nsm}` : ''}
                </p>
              )}
              <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-3">
                {u.description}
              </p>
              <div className="mt-auto pt-4 space-y-1.5 text-[11px] text-slate-600 border-t border-slate-100">
                {u.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{u.phone}</span>
                  </div>
                )}
                {u.website && (
                  <a
                    href={`https://${u.website.replace(/^https?:\/\//, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-[#067A5B] hover:underline truncate"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{u.website}</span>
                  </a>
                )}
                {u.instagram && (
                  <a
                    href={`https://instagram.com/${u.instagram.replace(/^@/, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-slate-600 hover:text-[#0F2342] truncate"
                  >
                    <Instagram className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{u.instagram}</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer id="kontak" className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-xs text-slate-500">
          <div className="flex items-start gap-3">
            <BrandMark size={40} />
            <div>
              <p className="font-semibold text-[#0F2342] text-sm">
                {FOUNDATION_INFO.name} (Est. {FOUNDATION_INFO.established})
              </p>
              <p className="mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{FOUNDATION_INFO.address}</span>
              </p>
              <p className="mt-1 text-slate-500">
                <span className="italic">{FOUNDATION_INFO.tagline}</span> · {FOUNDATION_INFO.values.join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <a
              href={FOUNDATION_INFO.mainWebsite}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#0F2342] transition-colors"
            >
              <span>Website Utama Yayasan</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={isAuthenticated && onBackToApp ? onBackToApp : onOpenLogin}
              className="font-semibold text-[#067A5B] hover:underline"
            >
              Masuk Sistem AAMS
            </button>
          </div>
        </div>
      </footer>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detail)}
        title={detail?.title || ''}
        subtitle={detail ? `${detail.achievement_no} · ${detail.unit_name} · Tingkat ${detail.level_name}` : ''}
        onClose={() => setDetail(null)}
        maxWidth="max-w-3xl"
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid md:grid-cols-2 gap-4">
              <div className={`rounded-lg overflow-hidden border border-slate-200 aspect-[4/3] ${detail.photo_url?.includes('/posters/') ? 'bg-slate-50 p-2 flex items-center justify-center' : 'bg-slate-100'}`}>
                <SafeImage
                  src={detail.photo_url}
                  alt={detail.title}
                  className={`w-full h-full ${detail.photo_url?.includes('/posters/') ? 'object-contain' : 'object-cover'}`}
                  fallbackTitle={detail.title}
                />
              </div>
              <div className="flex flex-col justify-between space-y-3 text-sm">
                <div className="space-y-2.5">
                  <div>
                    <p className="text-xs text-slate-500">Hasil &amp; Poin Resmi</p>
                    <p className="font-semibold text-[#0F2342] mt-0.5">
                      {detail.rank_label} · <span className="font-mono text-[#067A5B] tabular-nums">{formatNumber(detail.computed_points)} pts</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Penyelenggara &amp; Tanggal</p>
                    <p className="text-slate-800 mt-0.5">{detail.organizer} · {formatDateId(detail.event_date)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Siswa / Santri Berprestasi ({detail.participation_type})</p>
                    <p className="text-slate-800 mt-0.5">{detail.members.map((m) => `${m.student_name} (${m.class_name})`).join(', ')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Guru Pembimbing</p>
                    <p className="text-slate-800 mt-0.5">{detail.mentors.map((m) => `${m.teacher_name} (${m.contribution_pct}%)`).join(', ')}</p>
                  </div>
                </div>
                {detail.certificate_url && (
                  <a
                    href={detail.certificate_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2342] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <FileCheck2 className="w-4 h-4 text-[#067A5B]" />
                    <span>Lihat Arsip Sertifikat Resmi</span>
                  </a>
                )}
              </div>
            </div>
            <div className="pt-4 border-t border-slate-200">
              <h4 className="text-xs font-semibold text-slate-500 mb-1.5">Deskripsi Prestasi</h4>
              <p className="text-sm text-slate-700 leading-relaxed">{detail.description}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
