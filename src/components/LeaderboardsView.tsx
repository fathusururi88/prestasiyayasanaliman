import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Trophy } from 'lucide-react';
import {
  EducationalUnit,
  MentorLeaderboardRow,
  StudentLeaderboardRow,
  UnitLeaderboardRow,
} from '../shared/types';
import { api } from '../lib/api';
import { formatNumber } from '../lib/format';
import { EmptyState } from './ui';

export function LeaderboardsView({
  mode,
  units,
  refreshKey,
}: {
  mode: 'students' | 'mentors' | 'units';
  units: EducationalUnit[];
  refreshKey: number;
}) {
  const [unitFilter, setUnitFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('2026');
  const [students, setStudents] = useState<StudentLeaderboardRow[]>([]);
  const [mentors, setMentors] = useState<MentorLeaderboardRow[]>([]);
  const [unitRows, setUnitRows] = useState<UnitLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const uid = unitFilter !== 'all' ? Number(unitFilter) : undefined;
    if (mode === 'students') {
      api
        .getStudentLeaderboard(uid, yearFilter)
        .then((res) => setStudents(res.items))
        .finally(() => setLoading(false));
    } else if (mode === 'mentors') {
      api
        .getMentorLeaderboard(uid, yearFilter)
        .then((res) => setMentors(res.items))
        .finally(() => setLoading(false));
    } else {
      api
        .getUnitLeaderboard(yearFilter)
        .then((res) => setUnitRows(res.items))
        .finally(() => setLoading(false));
    }
  }, [mode, unitFilter, yearFilter, refreshKey]);

  const titles = {
    students: {
      h: 'Leaderboard Siswa & Santri',
      p: 'Peringkat resmi berdasarkan akumulasi poin prestasi berstatus Disahkan & Dipublikasikan.',
    },
    mentors: {
      h: 'Leaderboard Guru Pembimbing',
      p: 'Peringkat kontribusi pembinaan guru berdasarkan persentase kontribusi pada setiap prestasi resmi.',
    },
    units: {
      h: 'Ranking Empat Unit Pendidikan',
      p: 'Perbandingan capaian mutu prestasi SMK Al-Iman, SMP SQ Al-Iman, MTs Al-Iman, dan Pondok Pesantren.',
    },
  }[mode];

  return (
    <div className="space-y-5 animate-panel-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2342]">{titles.h}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{titles.p}</p>
        </div>
        <div className="flex items-center gap-2">
          {mode !== 'units' && (
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Seluruh Unit</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          )}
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

      {mode === 'units' && unitRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F2342] mb-4">Komparasi Total Poin Unit Pendidikan</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={unitRows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="total_points" name="Total Poin" fill="#0F2342" radius={[4, 4, 0, 0]} barSize={46} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Menghitung peringkat resmi...</div>
        ) : mode === 'students' ? (
          students.length === 0 ? (
            <EmptyState title="Belum ada peringkat siswa" description="Prestasi harus disahkan yayasan untuk masuk ranking resmi." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 text-left font-semibold">Pos</th>
                    <th className="py-3 px-4 text-left font-semibold">Siswa / Santri</th>
                    <th className="py-3 px-4 text-left font-semibold">Unit &amp; Kelas</th>
                    <th className="py-3 px-4 text-left font-semibold">Tingkat Tertinggi</th>
                    <th className="py-3 px-4 text-right font-semibold">J1 / J2 / J3</th>
                    <th className="py-3 px-4 text-right font-semibold">Prestasi</th>
                    <th className="py-3 px-4 text-right font-semibold">Total Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s, idx) => (
                    <tr key={s.student_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums font-bold">
                        {idx < 3 ? (
                          <span className="inline-flex items-center gap-1 text-[#B0881D]">
                            <Trophy className="w-3.5 h-3.5" /> {idx + 1}
                          </span>
                        ) : (
                          <span className="text-slate-500">{idx + 1}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{s.full_name}</p>
                        <p className="text-xs font-mono text-slate-500">{s.nis}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <p className="font-medium text-slate-800">{s.unit_name}</p>
                        <p className="text-slate-500">{s.class_name}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{s.highest_level}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {s.juara_1} / {s.juara_2} / {s.juara_3}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{s.total_achievements}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#067A5B] tabular-nums">
                        {formatNumber(s.total_points)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : mode === 'mentors' ? (
          mentors.length === 0 ? (
            <EmptyState title="Belum ada peringkat guru" description="Belum ada prestasi resmi yang terhubung dengan pembimbing." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 text-left font-semibold">Pos</th>
                    <th className="py-3 px-4 text-left font-semibold">Guru Pembimbing</th>
                    <th className="py-3 px-4 text-left font-semibold">Unit &amp; Jabatan</th>
                    <th className="py-3 px-4 text-right font-semibold">J1 / J2 / J3</th>
                    <th className="py-3 px-4 text-right font-semibold">Binaan</th>
                    <th className="py-3 px-4 text-right font-semibold">Total Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mentors.map((m, idx) => (
                    <tr key={m.teacher_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums font-bold">
                        {idx < 3 ? (
                          <span className="inline-flex items-center gap-1 text-[#B0881D]">
                            <Trophy className="w-3.5 h-3.5" /> {idx + 1}
                          </span>
                        ) : (
                          <span className="text-slate-500">{idx + 1}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{m.full_name}</p>
                        <p className="text-xs font-mono text-slate-500">{m.employee_id}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-medium text-slate-800">{m.unit_name}</p>
                        <p className="text-slate-500">{m.position}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {m.juara_1} / {m.juara_2} / {m.juara_3}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{m.mentored_count}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#067A5B] tabular-nums">
                        {formatNumber(m.total_points)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left font-semibold">Pos</th>
                  <th className="py-3 px-4 text-left font-semibold">Unit Pendidikan</th>
                  <th className="py-3 px-4 text-right font-semibold">Siswa Aktif</th>
                  <th className="py-3 px-4 text-right font-semibold">J1 / J2 / J3</th>
                  <th className="py-3 px-4 text-right font-semibold">Nas / Int</th>
                  <th className="py-3 px-4 text-right font-semibold">Total Prestasi</th>
                  <th className="py-3 px-4 text-right font-semibold">Total Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unitRows.map((u, idx) => (
                  <tr key={u.unit_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums font-bold">
                      {idx === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[#B0881D]">
                          <Trophy className="w-3.5 h-3.5" /> 1
                        </span>
                      ) : (
                        <span className="text-slate-500">{idx + 1}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">Kepala: {u.head_name}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{u.student_count}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {u.juara_1} / {u.juara_2} / {u.juara_3}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{u.national_plus}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{u.total_achievements}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#067A5B] tabular-nums">
                      {formatNumber(u.total_points)}
                    </td>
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
