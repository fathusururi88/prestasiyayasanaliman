import React, { useState } from 'react';
import { Database, Save } from 'lucide-react';
import {
  CompetitionLevel,
  PointMatrixEntry,
  RANK_OPTIONS,
  RankLabel,
  SystemSettings,
} from '../shared/types';
import { api } from '../lib/api';

export function SettingsView({
  levels,
  pointMatrix,
  settings,
  dataSource,
  isAdmin,
  onUpdated,
  onToast,
}: {
  levels: CompetitionLevel[];
  pointMatrix: PointMatrixEntry[];
  settings: SystemSettings;
  dataSource: 'mysql' | 'preview';
  isAdmin: boolean;
  onUpdated: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [matrix, setMatrix] = useState<PointMatrixEntry[]>(pointMatrix);
  const [teamMult, setTeamMult] = useState<number>(settings.team_multiplier);
  const [foundationName, setFoundationName] = useState(settings.foundation_name);
  const [foundationAddress, setFoundationAddress] = useState(settings.foundation_address);
  const [recalculateAll, setRecalculateAll] = useState(true);
  const [saving, setSaving] = useState(false);

  const getCell = (levelId: number, rank: RankLabel) =>
    matrix.find((m) => m.level_id === levelId && m.rank_label === rank)?.base_points ?? 0;

  const setCell = (levelId: number, rank: RankLabel, value: number) => {
    setMatrix((prev) => {
      const idx = prev.findIndex((m) => m.level_id === levelId && m.rank_label === rank);
      if (idx === -1) {
        return [...prev, { level_id: levelId, rank_label: rank, base_points: value }];
      }
      const next = [...prev];
      next[idx] = { ...next[idx], base_points: value };
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.updatePointMatrix({
        entries: matrix,
        settings: {
          team_multiplier: teamMult,
          foundation_name: foundationName,
          foundation_address: foundationAddress,
        },
        recalculate_all: recalculateAll,
      });
      onToast(
        recalculateAll
          ? `Matriks poin diperbarui & ${res.recalculated} prestasi dihitung ulang.`
          : 'Matriks poin berhasil disimpan untuk pengajuan berikutnya.'
      );
      onUpdated();
    } catch (err) {
      onToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Pengaturan Matriks Bobot Poin</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Atur poin dasar otomatis berdasarkan kombinasi Tingkat Kompetisi × Peringkat Juara.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        )}
      </div>

      {!isAdmin && (
        <div className="px-4 py-3 bg-[#FBF4DE] border border-[#C59B27]/40 rounded-lg text-xs text-[#8D6B12]">
          Halaman ini bersifat baca-saja untuk peran Anda. Masuk sebagai Admin Yayasan untuk mengubah matriks bobot poin.
        </div>
      )}

      {/* Editable Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Peringkat / Hasil</th>
                {levels.map((lvl) => (
                  <th key={lvl.id} className="py-3 px-3 text-center font-semibold whitespace-nowrap">
                    {lvl.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RANK_OPTIONS.map((rank) => (
                <tr key={rank} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">{rank}</td>
                  {levels.map((lvl) => (
                    <td key={lvl.id} className="py-2 px-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        disabled={!isAdmin}
                        value={getCell(lvl.id, rank)}
                        onChange={(e) => setCell(lvl.id, rank, Number(e.target.value))}
                        className="w-20 px-2 py-1.5 text-center font-mono text-xs border border-slate-200 rounded-md tabular-nums disabled:bg-slate-50"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-5 border-t border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Faktor Pengali Prestasi Kelompok
              </label>
              <input
                type="number"
                step="0.05"
                min="0.1"
                max="2"
                disabled={!isAdmin}
                value={teamMult}
                onChange={(e) => setTeamMult(Number(e.target.value))}
                className="w-28 px-3 py-1.5 font-mono text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-4">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={recalculateAll}
                onChange={(e) => setRecalculateAll(e.target.checked)}
                className="accent-[#067A5B]"
              />
              <span>Hitung ulang poin seluruh prestasi yang sudah tercatat</span>
            </label>
          </div>
        </div>
      </div>

      {/* Foundation Profile & Hostinger MySQL Readiness */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F2342]">Identitas Organisasi</h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Yayasan</label>
            <input
              disabled={!isAdmin}
              value={foundationName}
              onChange={(e) => setFoundationName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Resmi</label>
            <textarea
              rows={2}
              disabled={!isAdmin}
              value={foundationAddress}
              onChange={(e) => setFoundationAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#067A5B]" />
            <h2 className="text-sm font-semibold text-[#0F2342]">Koneksi Database &amp; Penyimpanan</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Mode aktif saat ini:{' '}
            <span className="font-semibold text-[#0F2342]">
              {dataSource === 'mysql' ? 'MySQL Hostinger (Production)' : 'Preview Lokal Otomatis'}
            </span>
          </p>
          <div className="text-xs text-slate-600 space-y-1.5 pt-2 border-t border-slate-100">
            <p>Target Hostinger DB: <span className="font-mono text-slate-900">u278872933_aams</span></p>
            <p>Skema SQL siap impor: <span className="font-mono text-slate-900">database/schema.sql</span></p>
            <p>Variabel lingkungan: <span className="font-mono text-slate-900">DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD</span></p>
            <p>Lampiran sertifikat disimpan di disk server (<span className="font-mono">UPLOAD_DIR</span>), bukan sebagai BLOB database.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
