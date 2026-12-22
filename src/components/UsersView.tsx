import React, { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Plus, ShieldCheck, XCircle } from 'lucide-react';
import { EducationalUnit, ROLE_LABELS, UserPublic, UserRole } from '../shared/types';
import { api } from '../lib/api';
import { EmptyState, Modal } from './ui';

export function UsersView({
  units,
  currentUser,
  onToast,
}: {
  units: EducationalUnit[];
  currentUser: UserPublic;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [items, setItems] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserPublic | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'guru_operator' as UserRole,
    unit_id: units[0]?.id ? String(units[0].id) : '',
    position: '',
    is_active: true,
  });

  const loadUsers = () => {
    setLoading(true);
    api
      .listUsers()
      .then((res) => setItems(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      full_name: '',
      email: '',
      password: '',
      role: 'guru_operator',
      unit_id: units[0]?.id ? String(units[0].id) : '',
      position: '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserPublic) => {
    setEditing(u);
    setForm({
      full_name: u.full_name,
      email: u.email,
      password: '',
      role: u.role,
      unit_id: u.unit_id ? String(u.unit_id) : units[0]?.id ? String(units[0].id) : '',
      position: u.position,
      is_active: u.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const unitId = form.role === 'admin_yayasan' ? null : Number(form.unit_id) || null;
      if (editing) {
        await api.updateUser(editing.id, {
          full_name: form.full_name.trim(),
          role: form.role,
          unit_id: unitId,
          position: form.position.trim(),
          is_active: form.is_active,
          new_password: form.password ? form.password : undefined,
        });
        onToast(`Akun ${form.full_name} berhasil diperbarui.`);
      } else {
        await api.createUser({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          unit_id: unitId,
          position: form.position.trim(),
          is_active: form.is_active,
        });
        onToast(`Akun ${form.full_name} berhasil ditambahkan.`);
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      onToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Kelola Pengguna Sistem</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tambah akun Admin Yayasan, Kepala Unit, atau Guru/Operator serta atur status aktif dan reset kata sandi.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat daftar pengguna...</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Belum ada pengguna terdaftar"
            description="Tambahkan akun pengelola untuk masing-masing unit pendidikan."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left font-semibold">Nama &amp; Email</th>
                  <th className="py-3 px-4 text-left font-semibold">Peran</th>
                  <th className="py-3 px-4 text-left font-semibold">Unit / Jabatan</th>
                  <th className="py-3 px-4 text-left font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">
                        {u.full_name}{' '}
                        {u.id === currentUser.id && (
                          <span className="text-[11px] font-normal text-[#067A5B]">(Anda)</span>
                        )}
                      </p>
                      <p className="text-xs font-mono text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2342] whitespace-nowrap">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C59B27]" />
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{u.unit_name || 'Seluruh Unit Yayasan'}</p>
                      {u.position && <p className="text-slate-500">{u.position}</p>}
                    </td>
                    <td className="py-3 px-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#067A5B] whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5" />
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2342] bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Data Pengguna' : 'Tambah Pengguna Baru'}
        subtitle={editing ? editing.email : 'Kata sandi wajib minimal 8 karakter.'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              placeholder="Nama lengkap beserta gelar"
            />
          </div>
          {!editing && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Akun</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                placeholder="nama@yayasanaliman.com"
              />
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Peran Sistem</label>
              <select
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as UserRole }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="admin_yayasan">Admin Yayasan</option>
                <option value="kepala_unit">Kepala Unit</option>
                <option value="guru_operator">Guru / Operator</option>
              </select>
            </div>
            {form.role !== 'admin_yayasan' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Unit Pendidikan</label>
                <select
                  required
                  value={form.unit_id}
                  onChange={(e) => setForm((p) => ({ ...p, unit_id: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {units.map((un) => (
                    <option key={un.id} value={un.id}>
                      {un.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
            <input
              type="text"
              value={form.position}
              onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              placeholder="Contoh: Operator Prestasi SMK Al-Iman IBS"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {editing ? 'Reset Kata Sandi (opsional, min. 8 karakter)' : 'Kata Sandi Awal (min. 8 karakter)'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              placeholder={editing ? 'Kosongkan jika tidak ingin mengganti' : 'Minimal 8 karakter'}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
              className="accent-[#067A5B]"
            />
            <span>Akun aktif (dapat masuk ke sistem)</span>
          </label>
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] hover:bg-[#16325C] disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Buat Akun'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
