import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { Achievement, EducationalUnit, EmploymentStatus, Teacher } from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber } from '../lib/format';
import { EmptyState, Modal, StatusText } from './ui';

export function TeachersView({
  units,
  onChanged,
  onToast,
}: {
  units: EducationalUnit[];
  onChanged: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState({
    employee_id: '',
    full_name: '',
    unit_id: units[0]?.id || 1,
    position: '',
    employment_status: 'Tetap' as EmploymentStatus,
  });
  const [detail, setDetail] = useState<{ teacher: Teacher; achievements: Achievement[] } | null>(null);

  const load = () => {
    setLoading(true);
    api
      .listTeachers({
        q: q.trim() || undefined,
        unit_id: unitFilter !== 'all' ? Number(unitFilter) : undefined,
      })
      .then((res) => setTeachers(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [q, unitFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      employee_id: '',
      full_name: '',
      unit_id: units[0]?.id || 1,
      position: '',
      employment_status: 'Tetap',
    });
    setFormOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setForm({
      employee_id: t.employee_id,
      full_name: t.full_name,
      unit_id: t.unit_id,
      position: t.position,
      employment_status: t.employment_status,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.updateTeacher(editing.id, form);
        onToast(`Data guru ${form.full_name} diperbarui.`);
      } else {
        await api.createTeacher(form);
        onToast(`Guru ${form.full_name} berhasil ditambahkan.`);
      }
      setFormOpen(false);
      load();
      onChanged();
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  const openDetail = async (id: number) => {
    try {
      const res = await api.getTeacherDetail(id);
      setDetail(res);
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Master Data Guru &amp; Pembimbing</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daftar pendidik dan pembimbing prestasi beserta total poin kontribusi serta riwayat pembinaan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Guru</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari NIP, nama guru, atau jabatan..."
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
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data guru...</div>
        ) : teachers.length === 0 ? (
          <EmptyState title="Belum ada data guru" description="Tambahkan guru pembimbing baru." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left font-semibold">NIP / ID</th>
                  <th className="py-3 px-4 text-left font-semibold">Nama Pembimbing</th>
                  <th className="py-3 px-4 text-left font-semibold">Unit &amp; Jabatan</th>
                  <th className="py-3 px-4 text-left font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">J1 / J2 / J3</th>
                  <th className="py-3 px-4 text-right font-semibold">Binaan</th>
                  <th className="py-3 px-4 text-right font-semibold">Poin Kontribusi</th>
                  <th className="py-3 px-4 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{t.employee_id}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{t.full_name}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-900">{t.unit_name}</div>
                      <div className="text-xs text-slate-500">{t.position}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{t.employment_status}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {t.gold_count ?? 0} / {t.silver_count ?? 0} / {t.bronze_count ?? 0}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{t.mentored_count ?? 0}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#067A5B] tabular-nums">
                      {formatNumber(t.total_points)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(t.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#067A5B] hover:bg-[#ECF7F3] rounded-md"
                        >
                          Riwayat
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          aria-label="Edit guru"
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

      {/* Add/Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Data Guru' : 'Tambah Guru Pembimbing'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NIP / ID Pegawai</label>
              <input
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status Kepegawaian</label>
              <select
                value={form.employment_status}
                onChange={(e) => setForm({ ...form, employment_status: e.target.value as EmploymentStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Tetap">Tetap</option>
                <option value="Kontrak">Kontrak</option>
                <option value="Honorer">Honorer</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap &amp; Gelar</label>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
              <input
                required
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] rounded-lg"
            >
              Simpan Data
            </button>
          </div>
        </form>
      </Modal>

      {/* Mentor History Modal */}
      <Modal
        open={Boolean(detail)}
        title="Riwayat Pembinaan Prestasi"
        subtitle={detail ? `${detail.teacher.full_name} · ${detail.teacher.unit_name}` : ''}
        onClose={() => setDetail(null)}
        maxWidth="max-w-3xl"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Total Poin</p>
                <p className="font-mono text-xl font-bold text-[#067A5B] tabular-nums">
                  {formatNumber(detail.teacher.total_points)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Juara 1</p>
                <p className="font-mono text-xl font-bold text-[#B0881D] tabular-nums">{detail.teacher.gold_count ?? 0}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Juara 2</p>
                <p className="font-mono text-xl font-bold text-slate-700 tabular-nums">{detail.teacher.silver_count ?? 0}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Juara 3</p>
                <p className="font-mono text-xl font-bold text-slate-700 tabular-nums">{detail.teacher.bronze_count ?? 0}</p>
              </div>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {detail.achievements.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">Belum ada riwayat pembinaan tercatat.</p>
              ) : (
                detail.achievements.map((a) => {
                  const me = a.mentors.find((m) => m.teacher_id === detail.teacher.id);
                  return (
                    <div key={a.id} className="p-4 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-slate-500">{a.achievement_no} · {formatDateId(a.event_date)}</p>
                        <p className="text-sm font-semibold text-[#0F2342] mt-0.5">{a.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {a.rank_label} · Tingkat {a.level_name} · Kontribusi {me?.contribution_pct ?? 0}%
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="font-mono text-sm font-semibold text-[#067A5B] tabular-nums">
                          +{formatNumber(me?.mentor_points ?? 0)}
                        </p>
                        <StatusText status={a.status} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
