import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Achievement,
  AchievementCategory,
  CompetitionLevel,
  EducationalUnit,
  OFFICIAL_STATUSES,
} from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber } from '../lib/format';
import { PrintLetterhead, StatusText } from './ui';

export function ReportsView({
  units,
  categories,
  levels,
  onToast,
}: {
  units: EducationalUnit[];
  categories: AchievementCategory[];
  levels: CompetitionLevel[];
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [unitFilter, setUnitFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('2026');
  const [items, setItems] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .listAchievements({
        unit_id: unitFilter !== 'all' ? Number(unitFilter) : undefined,
        level_id: levelFilter !== 'all' ? Number(levelFilter) : undefined,
        category_id: categoryFilter !== 'all' ? Number(categoryFilter) : undefined,
        status: statusFilter,
        year: yearFilter,
      })
      .then((res) => setItems(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  }, [unitFilter, levelFilter, categoryFilter, statusFilter, yearFilter]);

  const handleDownloadCsv = async () => {
    try {
      await api.downloadReportCsv({
        unit_id: unitFilter !== 'all' ? Number(unitFilter) : undefined,
        level_id: levelFilter !== 'all' ? Number(levelFilter) : undefined,
        category_id: categoryFilter !== 'all' ? Number(categoryFilter) : undefined,
        status: statusFilter,
        year: yearFilter,
      });
      onToast('Laporan CSV berhasil diunduh.');
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  const totalPoints = items.reduce((s, a) => s + a.computed_points, 0);
  const officialCount = items.filter((a) => OFFICIAL_STATUSES.includes(a.status)).length;

  return (
    <div className="space-y-5 animate-panel-in">
      <PrintLetterhead
        title="Laporan Rekapitulasi Prestasi Siswa & Santri"
        subtitle={`Filter Tahun: ${yearFilter === 'all' ? 'Semua Tahun' : yearFilter} · Total ${items.length} catatan`}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Laporan &amp; Ekspor Prestasi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Susun laporan konsolidasi per unit, kategori, tingkat, atau tahun ajaran lalu ekspor CSV atau cetak resmi.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F2342] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#067A5B]" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2342] hover:bg-[#16325C] rounded-lg whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">Semua Tahun</option>
          <option value="2026">Tahun 2026</option>
          <option value="2025">Tahun 2025</option>
        </select>
        <select
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">Semua Unit</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">Semua Tingkat</option>
          {levels.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="Published">Dipublikasikan</option>
          <option value="Foundation Approved">Disahkan Yayasan</option>
          <option value="Unit Verified">Terverifikasi Unit</option>
          <option value="Submitted">Diajukan</option>
          <option value="Draft">Draf</option>
          <option value="Rejected">Perlu Revisi</option>
        </select>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 bg-white border border-slate-200 rounded-xl divide-x divide-slate-200">
        <div className="p-4">
          <p className="text-xs text-slate-500">Total Catatan Terfilter</p>
          <p className="text-2xl font-bold font-mono text-[#0F2342] tabular-nums mt-1">{items.length}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Berstatus Resmi (Disahkan/Publik)</p>
          <p className="text-2xl font-bold font-mono text-[#067A5B] tabular-nums mt-1">{officialCount}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Akumulasi Poin Terfilter</p>
          <p className="text-2xl font-bold font-mono text-[#B0881D] tabular-nums mt-1">{formatNumber(totalPoints)}</p>
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-full">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Menyusun pratinjau laporan...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left font-semibold">Nomor</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Kegiatan</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Siswa / Unit</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Tingkat / Juara</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Pembimbing</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Tanggal</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Poin</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-3 font-mono text-[#0F2342] whitespace-nowrap">{a.achievement_no}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{a.title}</td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <div>{a.members.map((m) => m.student_name).join(', ')}</div>
                      <div className="text-slate-500">{a.unit_name}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {a.level_name} · {a.rank_label}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {a.mentors.map((m) => `${m.teacher_name}`).join(', ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap tabular-nums">
                      {formatDateId(a.event_date)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#067A5B] tabular-nums">
                      {formatNumber(a.computed_points)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusText status={a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Print signature block */}
      <div className="print-only pt-10 flex justify-end">
        <div className="text-center text-xs w-64">
          <p>Tulang Bawang, {formatDateId(new Date().toISOString())}</p>
          <p className="font-semibold mt-1">Ketua Yayasan Al-Iman Linahdlatil Ulama</p>
          <div className="h-16" />
          <p className="font-semibold underline">Fathu Sururi, S.H.I.</p>
        </div>
      </div>
    </div>
  );
}
