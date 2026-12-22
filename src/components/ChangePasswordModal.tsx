import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../lib/api';
import { Modal } from './ui';

export function ChangePasswordModal({
  open,
  onClose,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetAndClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      onToast(res.message || 'Kata sandi berhasil diperbarui.');
      resetAndClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Ganti Kata Sandi"
      subtitle="Perbarui kata sandi akun Anda secara berkala (minimal 8 karakter)."
      onClose={resetAndClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi Saat Ini</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#067A5B]"
            placeholder="Masukkan kata sandi saat ini"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi Baru</label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#067A5B]"
            placeholder="Minimal 8 karakter"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Konfirmasi Kata Sandi Baru</label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#067A5B]"
            placeholder="Ulangi kata sandi baru"
          />
        </div>
        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={resetAndClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] disabled:opacity-60 rounded-lg"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Kata Sandi'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
