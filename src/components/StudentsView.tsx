import React, { useEffect, useState } from 'react';
import { Award, FileSpreadsheet, Pencil, Plus, Printer, Search, Upload } from 'lucide-react';
import {
  Achievement,
  EducationalUnit,
  Gender,
  Student,
  StudentStatus,
} from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber, parseCsvText } from '../lib/format';
import { EmptyState, Modal, PrintLetterhead, StatusText } from './ui';

export function StudentsView({
  units,
  onChanged,
  onToast,
}: {
  units: EducationalUnit[];
  onChanged: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState({
    nis: '',
    nisn: '',
    full_name: '',
    gender: 'L' as Gender,
    unit_id: units[0]?.id || 1,
    class_name: '',
    entry_year: 2026,
    status: 'Aktif' as StudentStatus,
    photo_url: null as string | null,
  });
  const [saving, setSaving] = useState(false);

  // Import CSV modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'nis,nisn,full_name,gender,unit_code,class_name,entry_year,status\nSMK-260199,0099988776,Fajar Nugroho,L,SMK,X TKJ 1,2026,Aktif'
  );
  const [importSummary, setImportSummary] = useState<{
    imported: number;
    failed: number;
    errors: Array<{ row: number; reason: string }>;
  } | null>(null);

  // Portfolio modal
  const [portfolio, setPortfolio] = useState<{
    student: Student;
    achievements: Achievement[];
    official_count: number;
  } | null>(null);

  const load = () => {
    setLoading(true);
    api
      .listStudents({
        q: q.trim() || undefined,
        unit_id: unitFilter !== 'all' ? Number(unitFilter) : undefined,
        status: statusFilter,
      })
      .then((res) => setStudents(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [q, unitFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nis: '',
      nisn: '',
      full_name: '',
      gender: 'L',
      unit_id: units[0]?.id || 1,
      class_name: '',
      entry_year: 2026,
      status: 'Aktif',
      photo_url: null,
    });
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      nis: s.nis,
      nisn: s.nisn,
      full_name: s.full_name,
      gender: s.gender,
      unit_id: s.unit_id,
      class_name: s.class_name,
      entry_year: s.entry_year,
      status: s.status,
      photo_url: s.photo_url,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.updateStudent(editing.id, form);
        onToast(`Biodata ${form.full_name} berhasil diperbarui.`);
      } else {
        await api.createStudent(form);
        onToast(`Siswa ${form.full_name} berhasil ditambahkan.`);
      }
      setFormOpen(false);
      load();
      onChanged();
    } catch (err) {
      onToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const uploaded = await api.uploadFile(file);
      setForm((prev) => ({ ...prev, photo_url: uploaded.url }));
      onToast('Foto profil berhasil diunggah.');
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  const handleRunImport = async () => {
    const parsed = parseCsvText(csvText);
    if (parsed.length === 0) {
      onToast('Format CSV tidak memiliki baris data yang valid.', 'error');
      return;
    }
    const rows = parsed.map((r) => ({
      nis: r.nis || '',
      nisn: r.nisn || '',
      full_name: r.full_name || r.nama || '',
      gender: (r.gender || 'L').toUpperCase() === 'P' ? 'P' : 'L',
      unit_code: r.unit_code || r.unit || 'SMK',
      class_name: r.class_name || r.kelas || '-',
      entry_year: Number(r.entry_year || r.tahun_masuk || 2026),
      status: r.status || 'Aktif',
    }));
    try {
      const res = await api.importStudents(rows);
      setImportSummary(res);
      load();
      onChanged();
      onToast(`Impor selesai: ${res.imported} berhasil, ${res.failed} gagal.`);
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  const openPortfolio = async (studentId: number) => {
    try {
      const res = await api.getStudentPortfolio(studentId);
      setPortfolio(res);
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Master Data Siswa &amp; Santri</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola identitas unik (NIS/NISN), filter lintas unit, impor CSV massal, dan cetak portofolio prestasi siswa.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportSummary(null);
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F2342] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#067A5B]" />
            <span>Impor CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3 no-print">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, NIS, NISN, atau kelas..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="Aktif">Aktif</option>
          <option value="Lulus">Lulus</option>
          <option value="Pindah">Pindah</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data siswa...</div>
        ) : students.length === 0 ? (
          <EmptyState
            title="Tidak ada data siswa"
            description="Tambahkan data siswa baru atau sesuaikan filter pencarian."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left font-semibold">NIS / NISN</th>
                  <th className="py-3 px-4 text-left font-semibold">Nama Lengkap</th>
                  <th className="py-3 px-4 text-left font-semibold">Unit &amp; Kelas</th>
                  <th className="py-3 px-4 text-center font-semibold">JK</th>
                  <th className="py-3 px-4 text-center font-semibold">Masuk</th>
                  <th className="py-3 px-4 text-left font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">Prestasi</th>
                  <th className="py-3 px-4 text-right font-semibold">Poin Resmi</th>
                  <th className="py-3 px-4 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{s.nis}</div>
                      <div>{s.nisn}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{s.full_name}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-900">{s.unit_name}</div>
                      <div className="text-xs text-slate-500">{s.class_name}</div>
                    </td>
                    <td className="py-3 px-4 text-center text-xs text-slate-600">{s.gender}</td>
                    <td className="py-3 px-4 text-center font-mono text-xs tabular-nums">{s.entry_year}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{s.status}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{s.achievement_count ?? 0}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#067A5B] tabular-nums">
                      {formatNumber(s.total_points)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openPortfolio(s.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#067A5B] hover:bg-[#ECF7F3] rounded-md"
                        >
                          Portofolio
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label="Edit siswa"
                          className="p-1.5 text-slate-500 hover:text-[#0F2342] hover:bg-slate-100 rounded-md"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Data Siswa' : 'Tambah Siswa / Santri Baru'}
        subtitle="Pastikan NIS dan NISN bersifat unik di lingkungan Yayasan Al-Iman."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
              <input
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                placeholder="SMK-260101"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
              <input
                required
                value={form.nisn}
                onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                placeholder="0098765432"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit Pendidikan</label>
              <select
                value={form.unit_id}
                onChange={(e) => setForm({ ...form, unit_id: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kelas / Kamar</label>
              <input
                required
                value={form.class_name}
                onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                placeholder="XII TKJ 1 / IX SQ A"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kelamin</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Masuk</label>
              <input
                type="number"
                required
                value={form.entry_year}
                onChange={(e) => setForm({ ...form, entry_year: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status Siswa</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Aktif">Aktif</option>
                <option value="Lulus">Lulus</option>
                <option value="Pindah">Pindah</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Foto Profil (Opsional, JPG/PNG/WebP)</label>
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>{form.photo_url ? 'Ganti Foto Terunggah' : 'Pilih Berkas Foto'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
            </label>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        title="Impor Massal Data Siswa (CSV)"
        subtitle="Gunakan kode unit: SMK, SMP-SQ, MTS, atau PP."
        onClose={() => setImportOpen(false)}
      >
        <div className="space-y-4">
          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full font-mono text-xs p-3 border border-slate-200 rounded-lg bg-slate-50"
          />
          {importSummary && (
            <div className="p-3 border border-slate-200 rounded-lg text-xs space-y-1 bg-slate-50">
              <p className="font-semibold text-[#0F2342]">
                Hasil Impor: {importSummary.imported} berhasil · {importSummary.failed} gagal
              </p>
              {importSummary.errors.map((er, idx) => (
                <p key={idx} className="text-[#B91C1C]">
                  Baris {er.row}: {er.reason}
                </p>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleRunImport}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] rounded-lg"
            >
              Jalankan Impor
            </button>
          </div>
        </div>
      </Modal>

      {/* Printable Student Portfolio Modal */}
      <Modal
        open={Boolean(portfolio)}
        title="Portofolio Prestasi Siswa"
        subtitle={portfolio ? `${portfolio.student.full_name} · ${portfolio.student.nis}` : ''}
        onClose={() => setPortfolio(null)}
        maxWidth="max-w-3xl"
      >
        {portfolio && (
          <div className="space-y-5">
            <PrintLetterhead
              title="Portofolio Prestasi Siswa"
              subtitle={`${portfolio.student.full_name} · ${portfolio.student.unit_name}`}
            />
            <div className="grid sm:grid-cols-4 gap-4 pb-4 border-b border-slate-200 text-sm">
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Nama Lengkap</p>
                <p className="font-semibold text-[#0F2342] text-base">{portfolio.student.full_name}</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {portfolio.student.unit_name} · {portfolio.student.class_name}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">NIS / NISN</p>
                <p className="font-mono text-xs text-slate-900 mt-1">{portfolio.student.nis}</p>
                <p className="font-mono text-xs text-slate-500">{portfolio.student.nisn}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Akumulasi Poin Resmi</p>
                <p className="font-mono text-2xl font-bold text-[#067A5B] tabular-nums">
                  {formatNumber(portfolio.student.total_points)}
                </p>
                <p className="text-xs text-slate-500">{portfolio.official_count} prestasi disahkan</p>
              </div>
            </div>

            {portfolio.achievements.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                <Award className="w-6 h-6 text-slate-400" />
                <span>Belum ada riwayat prestasi untuk siswa ini.</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {portfolio.achievements.map((a) => (
                  <div key={a.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-slate-500">
                        {a.achievement_no} · {formatDateId(a.event_date)}
                      </p>
                      <p className="text-sm font-semibold text-[#0F2342] mt-0.5">{a.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {a.rank_label} · Tingkat {a.level_name} · {a.organizer}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="font-mono text-sm font-semibold text-[#B0881D] tabular-nums">
                        {formatNumber(a.computed_points)} pts
                      </p>
                      <StatusText status={a.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#16325C]"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Portofolio</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
