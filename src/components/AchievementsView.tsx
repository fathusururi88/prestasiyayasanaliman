import React, { useEffect, useMemo, useState } from 'react';
import {
  FileCheck2,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Achievement,
  AchievementCategory,
  AchievementStatus,
  CompetitionLevel,
  EducationalUnit,
  ParticipationType,
  PointMatrixEntry,
  RANK_OPTIONS,
  RankLabel,
  Student,
  SystemSettings,
  Teacher,
  UserPublic,
} from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber } from '../lib/format';
import { EmptyState, Modal, SafeImage, StatusText } from './ui';

export function AchievementsView({
  user,
  units,
  categories,
  levels,
  pointMatrix,
  settings,
  onChanged,
  onToast,
}: {
  user: UserPublic;
  units: EducationalUnit[];
  categories: AchievementCategory[];
  levels: CompetitionLevel[];
  pointMatrix: PointMatrixEntry[];
  settings: SystemSettings;
  onChanged: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [items, setItems] = useState<Achievement[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [detail, setDetail] = useState<Achievement | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Achievement | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    unit_id: user.unit_id || units[0]?.id || 1,
    class_snapshot: '',
    category_id: categories[0]?.id || 1,
    level_id: levels[1]?.id || 2,
    organizer: '',
    event_date: new Date().toISOString().slice(0, 10),
    participation_type: 'Individu' as ParticipationType,
    rank_label: 'Juara 1' as RankLabel,
    description: '',
    photo_url: null as string | null,
    certificate_url: null as string | null,
    certificate_name: null as string | null,
    member_ids: [] as number[],
    mentors: [] as Array<{ teacher_id: number; contribution_pct: number }>,
  });

  const load = () => {
    setLoading(true);
    api
      .listAchievements({
        q: q.trim() || undefined,
        unit_id: unitFilter !== 'all' ? Number(unitFilter) : undefined,
        level_id: levelFilter !== 'all' ? Number(levelFilter) : undefined,
        category_id: categoryFilter !== 'all' ? Number(categoryFilter) : undefined,
        status: statusFilter,
      })
      .then((res) => setItems(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [q, unitFilter, levelFilter, categoryFilter, statusFilter]);

  useEffect(() => {
    Promise.all([api.listStudents(), api.listTeachers()])
      .then(([sRes, tRes]) => {
        setStudents(sRes.items);
        setTeachers(tRes.items);
      })
      .catch(() => {});
  }, []);

  const unitStudents = useMemo(
    () => students.filter((s) => s.unit_id === form.unit_id),
    [students, form.unit_id]
  );

  const previewPoints = useMemo(() => {
    const entry = pointMatrix.find(
      (m) => m.level_id === form.level_id && m.rank_label === form.rank_label
    );
    const base = entry ? entry.base_points : 0;
    return form.participation_type === 'Kelompok'
      ? Math.round(base * settings.team_multiplier * 100) / 100
      : base;
  }, [pointMatrix, settings, form.level_id, form.rank_label, form.participation_type]);

  const totalMentorPct = useMemo(
    () => form.mentors.reduce((acc, m) => acc + Number(m.contribution_pct || 0), 0),
    [form.mentors]
  );

  const openCreate = () => {
    setEditing(null);
    const defaultUnit = user.unit_id || units[0]?.id || 1;
    const defaultTeacher = teachers.find((t) => t.unit_id === defaultUnit) || teachers[0];
    setForm({
      title: '',
      unit_id: defaultUnit,
      class_snapshot: '',
      category_id: categories[0]?.id || 1,
      level_id: levels[1]?.id || 2,
      organizer: '',
      event_date: new Date().toISOString().slice(0, 10),
      participation_type: 'Individu',
      rank_label: 'Juara 1',
      description: '',
      photo_url: null,
      certificate_url: null,
      certificate_name: null,
      member_ids: [],
      mentors: defaultTeacher ? [{ teacher_id: defaultTeacher.id, contribution_pct: 100 }] : [],
    });
    setFormOpen(true);
  };

  const openEdit = (a: Achievement) => {
    setEditing(a);
    setForm({
      title: a.title,
      unit_id: a.unit_id,
      class_snapshot: a.class_snapshot,
      category_id: a.category_id,
      level_id: a.level_id,
      organizer: a.organizer,
      event_date: a.event_date,
      participation_type: a.participation_type,
      rank_label: a.rank_label,
      description: a.description,
      photo_url: a.photo_url,
      certificate_url: a.certificate_url,
      certificate_name: a.certificate_name,
      member_ids: a.members.map((m) => m.student_id),
      mentors: a.mentors.map((m) => ({
        teacher_id: m.teacher_id,
        contribution_pct: m.contribution_pct,
      })),
    });
    setFormOpen(true);
  };

  const toggleMember = (studentId: number) => {
    const stu = students.find((s) => s.id === studentId);
    if (form.participation_type === 'Individu') {
      setForm((prev) => ({
        ...prev,
        member_ids: [studentId],
        class_snapshot: prev.class_snapshot || stu?.class_name || '',
      }));
      return;
    }
    setForm((prev) => {
      const exists = prev.member_ids.includes(studentId);
      const next = exists
        ? prev.member_ids.filter((id) => id !== studentId)
        : [...prev.member_ids, studentId];
      return {
        ...prev,
        member_ids: next,
        class_snapshot: prev.class_snapshot || stu?.class_name || '',
      };
    });
  };

  const handleUpload = async (file: File | undefined, kind: 'photo' | 'certificate') => {
    if (!file) return;
    try {
      const res = await api.uploadFile(file);
      if (kind === 'photo') {
        setForm((prev) => ({ ...prev, photo_url: res.url }));
        onToast('Foto dokumentasi berhasil diunggah.');
      } else {
        setForm((prev) => ({
          ...prev,
          certificate_url: res.url,
          certificate_name: res.original_name,
        }));
        onToast('Berkas sertifikat berhasil diunggah.');
      }
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  const handleSave = async (submitNow: boolean) => {
    if (form.member_ids.length === 0) {
      onToast('Pilih minimal satu siswa/santri peraih prestasi.', 'error');
      return;
    }
    if (form.mentors.length === 0) {
      onToast('Pilih minimal satu guru pembimbing.', 'error');
      return;
    }
    if (totalMentorPct !== 100) {
      onToast(`Total persentase pembimbing harus 100% (saat ini ${totalMentorPct}%).`, 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.updateAchievement(editing.id, form);
        if (submitNow && ['Draft', 'Rejected'].includes(editing.status)) {
          await api.updateAchievementStatus(editing.id, 'Submitted', 'Diajukan ulang setelah pembaruan data.');
        }
        onToast('Catatan prestasi berhasil diperbarui.');
      } else {
        await api.createAchievement({ ...form, submit_now: submitNow });
        onToast(
          submitNow
            ? 'Prestasi berhasil disimpan dan diajukan untuk verifikasi unit.'
            : 'Prestasi berhasil disimpan sebagai draf.'
        );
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

  const handleQuickSubmit = async (id: number) => {
    try {
      await api.updateAchievementStatus(id, 'Submitted', 'Diajukan ke kepala unit untuk verifikasi.');
      onToast('Prestasi berhasil diajukan ke tahap Verifikasi Unit.');
      load();
      onChanged();
    } catch (err) {
      onToast((err as Error).message, 'error');
    }
  };

  const statusTabs: Array<{ key: string; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'Draft', label: 'Draf' },
    { key: 'Submitted', label: 'Diajukan' },
    { key: 'Unit Verified', label: 'Verif. Unit' },
    { key: 'Foundation Approved', label: 'Disahkan' },
    { key: 'Published', label: 'Publik' },
    { key: 'Rejected', label: 'Revisi' },
  ];

  return (
    <div className="space-y-5 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Data &amp; Pengajuan Prestasi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pencatatan lengkap prestasi individu dan kelompok dengan kalkulasi poin otomatis dari matriks yayasan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Input Prestasi Baru</span>
        </button>
      </div>

      {/* Interactive Status Filter Segmented Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto w-fit max-w-full">
        {statusTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatusFilter(t.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === t.key
                ? 'bg-white text-[#0F2342] shadow-sm'
                : 'text-slate-600 hover:text-[#0F2342]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filter Row */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, nomor ALM, penyelenggara, atau siswa..."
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
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data prestasi...</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Tidak ada prestasi ditemukan"
            description="Coba ubah filter status atau klik Input Prestasi Baru."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left font-semibold">Nomor / Tanggal</th>
                  <th className="py-3 px-4 text-left font-semibold">Kegiatan &amp; Siswa</th>
                  <th className="py-3 px-4 text-left font-semibold">Unit / Kategori</th>
                  <th className="py-3 px-4 text-left font-semibold">Tingkat &amp; Hasil</th>
                  <th className="py-3 px-4 text-right font-semibold">Poin</th>
                  <th className="py-3 px-4 text-left font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs whitespace-nowrap tabular-nums">
                      <div className="font-semibold text-[#0F2342]">{a.achievement_no}</div>
                      <div className="text-slate-500">{formatDateId(a.event_date)}</div>
                    </td>
                    <td className="py-3 px-4 max-w-[300px]">
                      <button
                        type="button"
                        onClick={() => setDetail(a)}
                        className="text-left font-semibold text-slate-900 hover:text-[#067A5B] line-clamp-1"
                      >
                        {a.title}
                      </button>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {a.members.map((m) => m.student_name).join(', ')} ({a.participation_type})
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      <div className="text-slate-900 font-medium">{a.unit_name}</div>
                      <div className="text-slate-500">{a.category_name}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      <div className="text-slate-900 font-medium">{a.rank_label}</div>
                      <div className="text-slate-500">{a.level_name}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#B0881D] tabular-nums whitespace-nowrap">
                      {formatNumber(a.computed_points)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {['Draft', 'Rejected'].includes(a.status) && (
                          <button
                            type="button"
                            onClick={() => handleQuickSubmit(a.id)}
                            title="Ajukan verifikasi"
                            className="p-1.5 text-[#067A5B] hover:bg-[#ECF7F3] rounded-md"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          title="Edit prestasi"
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

      {/* Add / Edit Achievement Modal */}
      <Modal
        open={formOpen}
        title={editing ? `Edit Prestasi · ${editing.achievement_no}` : 'Input Prestasi Baru'}
        subtitle="Poin akhir dan poin pembimbing dihitung otomatis oleh server sesuai matriks aktif."
        onClose={() => setFormOpen(false)}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Live Matrix Preview Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#ECF7F3] border border-[#067A5B]/25 rounded-lg text-xs">
            <span className="text-[#045640] font-medium">
              Estimasi Poin Otomatis ({form.level_id ? levels.find((l) => l.id === form.level_id)?.name : '-'} · {form.rank_label} · {form.participation_type})
            </span>
            <span className="font-mono text-base font-bold text-[#067A5B] tabular-nums">
              {formatNumber(previewPoints)} pts
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kegiatan / Kompetisi</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Musabaqah Hifdzil Quran 10 Juz Tingkat Provinsi"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit Pendidikan</label>
              <select
                value={form.unit_id}
                onChange={(e) => setForm({ ...form, unit_id: Number(e.target.value), member_ids: [] })}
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
                value={form.class_snapshot}
                onChange={(e) => setForm({ ...form, class_snapshot: e.target.value })}
                placeholder="XII TKJ 1 / IX SQ A"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kepesertaan</label>
              <select
                value={form.participation_type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    participation_type: e.target.value as ParticipationType,
                    member_ids: e.target.value === 'Individu' ? form.member_ids.slice(0, 1) : form.member_ids,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Individu">Individu</option>
                <option value="Kelompok">Kelompok (×{settings.team_multiplier})</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Prestasi</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat Kompetisi</label>
              <select
                value={form.level_id}
                onChange={(e) => setForm({ ...form, level_id: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hasil / Peringkat</label>
              <select
                value={form.rank_label}
                onChange={(e) => setForm({ ...form, rank_label: e.target.value as RankLabel })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {RANK_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Penyelenggara</label>
              <input
                value={form.organizer}
                onChange={(e) => setForm({ ...form, organizer: e.target.value })}
                placeholder="Kemendikdasmen / Kemenag / LPTQ"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Pelaksanaan</label>
              <input
                type="date"
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Student Selection */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Siswa / Santri Peraih ({form.member_ids.length} dipilih · {form.participation_type})
            </label>
            <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2 grid sm:grid-cols-2 gap-1.5 bg-slate-50">
              {unitStudents.length === 0 ? (
                <p className="text-xs text-slate-500 p-2 col-span-2">Belum ada siswa di unit ini.</p>
              ) : (
                unitStudents.map((s) => {
                  const selected = form.member_ids.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleMember(s.id)}
                      className={`text-left px-2.5 py-1.5 rounded-md text-xs border transition-colors ${
                        selected
                          ? 'bg-[#0F2342] text-white border-[#0F2342]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <span className="font-medium block truncate">{s.full_name}</span>
                      <span className={`text-[11px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                        {s.nis} · {s.class_name}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Mentors with Contribution % */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700">
                Guru Pembimbing &amp; Kontribusi (Total: <span className={`font-mono ${totalMentorPct === 100 ? 'text-[#067A5B]' : 'text-[#B91C1C]'}`}>{totalMentorPct}%</span>)
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    mentors: [
                      ...prev.mentors,
                      { teacher_id: teachers[0]?.id || 1, contribution_pct: 0 },
                    ],
                  }))
                }
                className="text-xs font-semibold text-[#067A5B] hover:underline"
              >
                + Tambah Pembimbing
              </button>
            </div>
            <div className="space-y-2">
              {form.mentors.map((m, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={m.teacher_id}
                    onChange={(e) => {
                      const next = [...form.mentors];
                      next[idx] = { ...next[idx], teacher_id: Number(e.target.value) };
                      setForm({ ...form, mentors: next });
                    }}
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name} — {t.unit_name}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={m.contribution_pct}
                      onChange={(e) => {
                        const next = [...form.mentors];
                        next[idx] = { ...next[idx], contribution_pct: Number(e.target.value) };
                        setForm({ ...form, mentors: next });
                      }}
                      className="w-16 px-2 py-2 text-xs font-mono border border-slate-200 rounded-lg text-right"
                    />
                    <span className="text-xs text-slate-500">%</span>
                  </div>
                  {form.mentors.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, mentors: form.mentors.filter((_, i) => i !== idx) })
                      }
                      className="p-1.5 text-slate-400 hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Prestasi</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              placeholder="Ringkasan jalannya kompetisi, capaian unggulan, dan konteks prestasi."
            />
          </div>

          {/* Uploads */}
          <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-700 mb-1.5">Foto Dokumentasi (JPG/PNG/WebP)</p>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                <Upload className="w-4 h-4 text-slate-500" />
                <span className="truncate">{form.photo_url ? 'Foto terunggah (ganti)' : 'Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0], 'photo')}
                />
              </label>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-700 mb-1.5">Sertifikat / Piagam (PDF/JPG/PNG)</p>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                <FileCheck2 className="w-4 h-4 text-[#067A5B]" />
                <span className="truncate">{form.certificate_name || 'Unggah Sertifikat'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0], 'certificate')}
                />
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="px-4 py-2 text-xs font-semibold text-[#0F2342] bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              Simpan sebagai Draf
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg"
            >
              {saving ? 'Menyimpan...' : 'Simpan & Ajukan Verifikasi'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Achievement Detail Modal */}
      <Modal
        open={Boolean(detail)}
        title={detail?.title || ''}
        subtitle={detail ? `${detail.achievement_no} · ${detail.unit_name}` : ''}
        onClose={() => setDetail(null)}
        maxWidth="max-w-3xl"
      >
        {detail && (
          <div className="space-y-4">
            {detail.rejection_reason && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-[#B91C1C]">
                <p className="font-semibold">Alasan Pengembalian / Revisi:</p>
                <p className="mt-1">{detail.rejection_reason}</p>
              </div>
            )}
            <div className="grid md:grid-cols-2 gap-4">
              <div className={`rounded-lg overflow-hidden border border-slate-200 aspect-[4/3] ${detail.photo_url?.includes('/posters/') ? 'bg-slate-50 p-2 flex items-center justify-center' : 'bg-slate-100'}`}>
                <SafeImage
                  src={detail.photo_url}
                  alt={detail.title}
                  className={`w-full h-full ${detail.photo_url?.includes('/posters/') ? 'object-contain' : 'object-cover'}`}
                />
              </div>
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <StatusText status={detail.status} />
                  <span className="font-mono font-bold text-[#B0881D] tabular-nums">
                    {formatNumber(detail.computed_points)} pts
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {detail.category_name} · Tingkat {detail.level_name} · {detail.rank_label}
                </p>
                <p className="text-xs text-slate-700">
                  <span className="text-slate-500">Penyelenggara:</span> {detail.organizer} ({formatDateId(detail.event_date)})
                </p>
                <p className="text-xs text-slate-700">
                  <span className="text-slate-500">Peserta ({detail.participation_type}):</span>{' '}
                  {detail.members.map((m) => m.student_name).join(', ')}
                </p>
                <p className="text-xs text-slate-700">
                  <span className="text-slate-500">Pembimbing:</span>{' '}
                  {detail.mentors.map((m) => `${m.teacher_name} (${m.contribution_pct}% · ${formatNumber(m.mentor_points)} pts)`).join(', ')}
                </p>
                {detail.certificate_url && (
                  <a
                    href={detail.certificate_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F2342] bg-slate-100 hover:bg-slate-200 rounded-lg mt-2"
                  >
                    <FileCheck2 className="w-4 h-4 text-[#067A5B]" />
                    <span>Buka Sertifikat ({detail.certificate_name || 'Lampiran'})</span>
                  </a>
                )}
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed pt-3 border-t border-slate-200">
              {detail.description}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
