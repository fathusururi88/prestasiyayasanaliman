import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { AuditLog, ROLE_LABELS, UserRole } from '../shared/types';
import { api } from '../lib/api';
import { formatDateTimeId } from '../lib/format';
import { EmptyState } from './ui';

export function AuditLogsView({
  refreshKey,
  onToast,
}: {
  refreshKey: number;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getAuditLogs()
      .then((res) => setLogs(res.items))
      .catch((err) => onToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  return (
    <div className="space-y-5 animate-panel-in">
      <div>
        <h1 className="text-xl font-bold text-[#0F2342]">Audit Log Aktivitas &amp; Verifikasi</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Rekam jejak kronologis untuk setiap input prestasi, perubahan data master, verifikasi unit, pengesahan, penolakan, dan pembaruan matriks poin.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat catatan audit...</div>
        ) : logs.length === 0 ? (
          <EmptyState
            title="Belum ada catatan audit"
            description="Setiap perubahan penting di sistem akan otomatis tercatat di sini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left font-semibold">Waktu</th>
                  <th className="py-3 px-4 text-left font-semibold">Aktor / Peran</th>
                  <th className="py-3 px-4 text-left font-semibold">Tindakan</th>
                  <th className="py-3 px-4 text-left font-semibold">Referensi</th>
                  <th className="py-3 px-4 text-left font-semibold">Perubahan Status</th>
                  <th className="py-3 px-4 text-left font-semibold">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateTimeId(log.created_at)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-semibold text-slate-900">{log.actor_name}</p>
                      <p className="text-slate-500">
                        {ROLE_LABELS[log.actor_role as UserRole] || log.actor_role}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F2342] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-[#067A5B]" />
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {log.entity_ref || '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      {log.from_status || 'Baru'} → <span className="font-semibold text-slate-900">{log.to_status || '-'}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-sm">{log.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
