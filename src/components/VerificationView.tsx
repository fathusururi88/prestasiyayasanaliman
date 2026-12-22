import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileCheck2, Globe, Send, XCircle } from 'lucide-react';
import { Achievement, AchievementStatus, ROLE_LABELS, UserPublic } from '../shared/types';
import { api } from '../lib/api';
import { formatDateId, formatNumber } from '../lib/format';
import { EmptyState, Modal, StatusText } from './ui';

export function VerificationView({
  user,
  onChanged,
  onToast,
}: {
  user: UserPublic;
  onChanged: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [items, setItems] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<string>('queue');
  const [rejectTarget, setRejectTarget] = useState<Achievement | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    api
      .listAchievements({})
      .then((res) => setItems(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = items.filter((a) => {
    if (stage === 'queue') return ['Submitted', 'Unit Verified', 'Foundation Approved'].includes(a.status);
    if (stage === 'all') return true;
    return a.status === stage;
  });

  const handleTransition = async (ach: Achievement, target: AchievementStatus, notes?: string) => {
    setProcessingId(ach.id);
    try {
      await api.updateAchievementStatus(ach.id, target, notes);
      onToast(`Status ${ach.achievement_no} diperbarui ke ${target}.`);
      setRejectTarget(null);
      setRejectReason('');
      load();
      onChanged();
    } catch (err) {
      onToast((err as Error).message, 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const canVerifyUnit = (a: Achievement) =>
    a.status === 'Submitted' &&
    (user.role === 'admin_yayasan' || (user.role === 'kepala_unit' && user.unit_id === a.unit_id));

  const canApproveFoundation = (a: Achievement) =>
    ['Unit Verified', 'Submitted'].includes(a.status) && user.role === 'admin_yayasan';

  const canPublish = (a: Achievement) =>
    a.status === 'Foundation Approved' && user.role === 'admin_yayasan';

  const canReject = (a: Achievement) =>
    ['Submitted', 'Unit Verified'].includes(a.status) &&
    (user.role === 'admin_yayasan' || (user.role === 'kepala_unit' && user.unit_id === a.unit_id));

  const stages = [
    { key: 'queue', label: 'Antrean Aktif' },
    { key: 'Submitted', label: 'Diajukan' },
    { key: 'Unit Verified', label: 'Verif. Unit' },
    { key: 'Foundation Approved', label: 'Siap Publikasi' },
    { key: 'Published', label: 'Dipublikasikan' },
    { key: 'Rejected', label: 'Revisi' },
  ];

  return (
    <div className="space-y-5 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">Verifikasi Berjenjang</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Alur persetujuan: Draft → Submitted → Unit Verified → Foundation Approved → Published.
          </p>
        </div>
        <div className="text-xs text-slate-600">
          Peran aktif: <span className="font-semibold text-[#0F2342]">{ROLE_LABELS[user.role]}</span>
          {user.unit_name ? ` · ${user.unit_name}` : ' · Semua Unit'}
        </div>
      </div>

      {/* Stage Workflow Overview */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        {[
          { step: '1', label: 'Draft', count: items.filter((i) => i.status === 'Draft').length },
          { step: '2', label: 'Submitted', count: items.filter((i) => i.status === 'Submitted').length },
          { step: '3', label: 'Unit Verified', count: items.filter((i) => i.status === 'Unit Verified').length },
          { step: '4', label: 'Foundation Approved', count: items.filter((i) => i.status === 'Foundation Approved').length },
          { step: '5', label: 'Published', count: items.filter((i) => i.status === 'Published').length },
        ].map((st) => (
          <div key={st.step} className="pt-2 border-t border-slate-200">
            <p className="text-slate-500">Tahap {st.step} · {st.label}</p>
            <p className="font-mono text-xl font-bold text-[#0F2342] tabular-nums mt-0.5">{st.count}</p>
          </div>
        ))}
      </div>

      {/* Segmented filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto w-fit max-w-full">
        {stages.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setStage(s.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
              stage === s.key ? 'bg-white text-[#0F2342] shadow-sm' : 'text-slate-600 hover:text-[#0F2342]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Queue List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat antrean verifikasi...</div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada pengajuan pada tahap ini"
            description="Semua pengajuan telah diproses atau belum ada data baru."
          />
        ) : (
          filtered.map((a) => (
            <div key={a.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-[#0F2342]">{a.achievement_no}</span>
                  <span aria-hidden="true">·</span>
                  <span>{a.unit_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateId(a.event_date)}</span>
                  <span aria-hidden="true">·</span>
                  <StatusText status={a.status} />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
                <p className="text-xs text-slate-600">
                  {a.members.map((m) => m.student_name).join(', ')} · {a.rank_label} Tingkat {a.level_name} ·{' '}
                  <span className="font-mono font-semibold text-[#B0881D] tabular-nums">{formatNumber(a.computed_points)} pts</span>
                </p>
                {a.rejection_reason && (
                  <p className="text-xs text-[#B91C1C] mt-1">Catatan revisi: {a.rejection_reason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {a.certificate_url && (
                  <a
                    href={a.certificate_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-[#067A5B]" />
                    <span>Bukti</span>
                  </a>
                )}

                {['Draft', 'Rejected'].includes(a.status) && (
                  <button
                    type="button"
                    disabled={processingId === a.id}
                    onClick={() => handleTransition(a, 'Submitted', 'Diajukan kembali untuk verifikasi.')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2342] hover:bg-[#16325C] rounded-lg"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Ajukan</span>
                  </button>
                )}

                {canVerifyUnit(a) && (
                  <button
                    type="button"
                    disabled={processingId === a.id}
                    onClick={() => handleTransition(a, 'Unit Verified', 'Data dan dokumen unit terverifikasi.')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1F4478] hover:bg-[#0F2342] rounded-lg"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verifikasi Unit</span>
                  </button>
                )}

                {canApproveFoundation(a) && (
                  <button
                    type="button"
                    disabled={processingId === a.id}
                    onClick={() => handleTransition(a, 'Foundation Approved', 'Disahkan oleh Admin Yayasan untuk masuk ranking resmi.')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#067A5B] hover:bg-[#045640] rounded-lg"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Sahkan Yayasan</span>
                  </button>
                )}

                {canPublish(a) && (
                  <button
                    type="button"
                    disabled={processingId === a.id}
                    onClick={() => handleTransition(a, 'Published', 'Dipublikasikan ke galeri resmi yayasan.')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B0881D] hover:bg-[#8D6B12] rounded-lg"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Publikasikan</span>
                  </button>
                )}

                {canReject(a) && (
                  <button
                    type="button"
                    disabled={processingId === a.id}
                    onClick={() => {
                      setRejectTarget(a);
                      setRejectReason('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-lg"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Tolak</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        title="Tolak / Kembalikan untuk Revisi"
        subtitle={rejectTarget ? `${rejectTarget.achievement_no} · ${rejectTarget.title}` : ''}
        onClose={() => setRejectTarget(null)}
        maxWidth="max-w-lg"
      >
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Sesuai ketentuan AAMS, setiap pengajuan yang ditolak wajib disertai alasan yang jelas dan akan tercatat di audit log.
            </p>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Scan sertifikat kurang jelas atau nama siswa belum sesuai NISN."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={rejectReason.trim().length < 5}
                onClick={() => handleTransition(rejectTarget, 'Rejected', rejectReason)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-red-800 disabled:opacity-50 rounded-lg"
              >
                Konfirmasi Penolakan
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
