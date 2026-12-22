import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Trophy } from 'lucide-react';
import { DashboardSummary, EducationalUnit } from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber } from '../lib/format';
import { StatusText } from './ui';

export function DashboardView({
  units,
  refreshKey,
  onNavigate,
}: {
  units: EducationalUnit[];
  refreshKey: number;
  onNavigate: (tab: string) => void;
}) {
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('2026');
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api
      .getDashboard(
        unitFilter !== 'all' ? Number(unitFilter) : undefined,
        yearFilter
      )
      .then((res) => {
        if (alive) setData(res);
      })
      .catch((err) => {
        if (alive) setError((err as Error).message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [unitFilter, yearFilter, refreshKey]);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl" />
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-[#B91C1C]">
        {error || 'Gagal memuat ringkasan dashboard yayasan.'}
      </div>
    );
  }

  const levelStrip = [
    { label: 'Kecamatan', count: data.level_counts.kecamatan },
    { label: 'Kabupaten/Kota', count: data.level_counts.kabupaten },
    { label: 'Provinsi', count: data.level_counts.provinsi },
    { label: 'Nasional', count: data.level_counts.nasional },
    { label: 'Internasional', count: data.level_counts.internasional },
  ];

  const categoryTop = data.category_distribution.slice(0, 7);

  return (
    <div className="space-y-6 animate-panel-in">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Dashboard Konsolidasi Yayasan</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitoring mutu prestasi resmi empat unit pendidikan Yayasan Al-Iman Linahdlatil Ulama.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg"
          >
            <option value="all">Seluruh Unit (4)</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg"
          >
            <option value="all">Semua Tahun</option>
            <option value="2026">Tahun 2026</option>
            <option value="2025">Tahun 2025</option>
          </select>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Prestasi Resmi</p>
          <p className="text-3xl font-bold font-mono text-[#0F2342] tabular-nums mt-2">
            {formatNumber(data.total_official)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            dari {formatNumber(data.total_all)} total catatan
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Siswa &amp; Santri Berprestasi</p>
          <p className="text-3xl font-bold font-mono text-[#067A5B] tabular-nums mt-2">
            {formatNumber(data.total_students_achieving)}
          </p>
          <p className="text-xs text-slate-500 mt-1">peraih prestasi disahkan</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Nasional &amp; Internasional</p>
          <p className="text-3xl font-bold font-mono text-[#B0881D] tabular-nums mt-2">
            {formatNumber(data.level_counts.nasional + data.level_counts.internasional)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data.level_counts.nasional} nas · {data.level_counts.internasional} int
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Antrean Verifikasi</p>
          <p className="text-3xl font-bold font-mono text-[#9A6700] tabular-nums mt-2">
            {formatNumber(data.pending_verification + data.pending_foundation)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data.pending_verification} unit · {data.pending_foundation} yayasan
          </p>
        </div>
      </div>

      {/* 5 Competition Level Breakdown Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#0F2342]">Sebaran Tingkat Kompetisi Resmi</h2>
          <span className="text-xs text-slate-500">Hanya status Disahkan &amp; Dipublikasikan</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {levelStrip.map((lvl) => (
            <div key={lvl.label} className="pt-3 border-t border-slate-200">
              <p className="text-xs text-slate-500">{lvl.label}</p>
              <p className="text-2xl font-bold font-mono text-[#0F2342] tabular-nums mt-1">
                {formatNumber(lvl.count)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F2342]">Tren Poin Prestasi Bulanan</h2>
              <p className="text-xs text-slate-500">Akumulasi poin resmi berdasarkan bulan pelaksanaan.</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthly_trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#067A5B" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#067A5B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="points"
                  name="Poin Resmi"
                  stroke="#067A5B"
                  strokeWidth={2}
                  fill="url(#emeraldGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0F2342]">Distribusi Kategori Prestasi</h2>
            <p className="text-xs text-slate-500">Jumlah prestasi per bidang kompetensi.</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryTop}
                layout="vertical"
                margin={{ top: 0, right: 18, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Jumlah Prestasi" fill="#0F2342" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Rankings Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F2342]">Ranking Empat Unit Pendidikan</h2>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard-units')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#067A5B] hover:underline"
            >
              <span>Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 text-left font-semibold">Pos</th>
                  <th className="py-2.5 px-4 text-left font-semibold">Unit</th>
                  <th className="py-2.5 px-4 text-right font-semibold">J1 / J2 / J3</th>
                  <th className="py-2.5 px-4 text-right font-semibold">Prestasi</th>
                  <th className="py-2.5 px-4 text-right font-semibold">Poin Resmi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.unit_rankings.map((u, idx) => (
                  <tr key={u.unit_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#0F2342]">
                      {idx === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[#B0881D]">
                          <Trophy className="w-3.5 h-3.5" /> 1
                        </span>
                      ) : (
                        idx + 1
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.head_name}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {u.juara_1} / {u.juara_2} / {u.juara_3}
                    </td>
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

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F2342]">Ranking Guru Pembimbing</h2>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard-mentors')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#067A5B] hover:underline"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.top_mentors.map((m, idx) => (
              <div key={m.teacher_id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-semibold text-slate-400 w-4 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{m.full_name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {m.unit_name} · {m.mentored_count} binaan
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold text-[#0F2342] tabular-nums shrink-0">
                  {formatNumber(m.total_points)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent & Pending Queue */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F2342]">Prestasi Resmi Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('achievements')}
              className="text-xs font-semibold text-[#067A5B] hover:underline"
            >
              Semua Prestasi
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recent_achievements.map((a) => (
              <div key={a.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{a.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {a.unit_name} · {a.rank_label} · {a.level_name} · {formatDateId(a.event_date)}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#B0881D] tabular-nums shrink-0">
                  {formatNumber(a.computed_points)} pts
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F2342]">Menunggu Verifikasi</h2>
            <button
              type="button"
              onClick={() => onNavigate('verification')}
              className="text-xs font-semibold text-[#067A5B] hover:underline"
            >
              Proses Antrean
            </button>
          </div>
          {data.pending_queue.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Tidak ada pengajuan menunggu verifikasi saat ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.pending_queue.map((p) => (
                <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{p.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {p.achievement_no} · {p.unit_name}
                    </p>
                  </div>
                  <StatusText status={p.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
