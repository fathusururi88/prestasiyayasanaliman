import {
  Achievement,
  AchievementCategory,
  AchievementStatus,
  AuditLog,
  CompetitionLevel,
  DashboardSummary,
  EducationalUnit,
  MentorLeaderboardRow,
  PointMatrixEntry,
  Student,
  StudentLeaderboardRow,
  SystemSettings,
  Teacher,
  UnitLeaderboardRow,
  UserPublic,
  UserRole,
} from '../shared/types';

// Keep auth token strictly in JS memory (never localStorage/sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    let msg = `Permintaan gagal (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new ApiError(msg, res.status);
  }
  return (await res.json()) as T;
}

export interface MetaResponse {
  units: EducationalUnit[];
  categories: AchievementCategory[];
  levels: CompetitionLevel[];
  point_matrix: PointMatrixEntry[];
  settings: SystemSettings;
  data_source: 'mysql' | 'preview';
}

export interface SetupStatusResponse {
  needs_initial_admin: boolean;
  can_bootstrap_preview: boolean;
}

export const api = {
  getMeta: () => request<MetaResponse>('/api/meta'),
  getSetupStatus: () => request<SetupStatusResponse>('/api/auth/setup-status'),
  bootstrapAdmin: (payload: { full_name: string; email: string; password: string }) =>
    request<{ token: string; user: UserPublic }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: UserPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ user: UserPublic }>('/api/auth/me'),
  changePassword: (current_password: string, new_password: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    }),

  listUsers: () => request<{ items: UserPublic[] }>('/api/users'),
  createUser: (payload: {
    email: string;
    full_name: string;
    password: string;
    role: UserRole;
    unit_id: number | null;
    position: string;
    is_active: boolean;
  }) => request<UserPublic>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (
    id: number,
    payload: {
      full_name?: string;
      role?: UserRole;
      unit_id?: number | null;
      position?: string;
      is_active?: boolean;
      new_password?: string;
    }
  ) => request<UserPublic>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  getPublicGallery: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    return request<{
      items: Achievement[];
      units: EducationalUnit[];
      unit_rankings: UnitLeaderboardRow[];
      top_students: StudentLeaderboardRow[];
      summary: { published_count: number; national_plus: number };
    }>(`/api/public/gallery?${qs.toString()}`);
  },

  uploadFile: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ url: string; original_name: string; mime_type: string; size: number }>(
      '/api/uploads',
      { method: 'POST', body: fd }
    );
  },

  getDashboard: (unit_id?: number, year?: string) => {
    const qs = new URLSearchParams();
    if (unit_id) qs.set('unit_id', String(unit_id));
    if (year && year !== 'all') qs.set('year', year);
    return request<DashboardSummary>(`/api/dashboard?${qs.toString()}`);
  },

  listStudents: (params: { q?: string; unit_id?: number; status?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.unit_id) qs.set('unit_id', String(params.unit_id));
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    return request<{ items: Student[] }>(`/api/students?${qs.toString()}`);
  },
  getStudentPortfolio: (id: number) =>
    request<{ student: Student; achievements: Achievement[]; official_count: number }>(
      `/api/students/${id}/portfolio`
    ),
  createStudent: (payload: Omit<Student, 'id' | 'unit_name' | 'total_points' | 'achievement_count'>) =>
    request<Student>('/api/students', { method: 'POST', body: JSON.stringify(payload) }),
  updateStudent: (id: number, payload: Partial<Student>) =>
    request<Student>(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  importStudents: (rows: Array<Record<string, unknown>>) =>
    request<{ imported: number; failed: number; errors: Array<{ row: number; reason: string }> }>(
      '/api/students/import',
      { method: 'POST', body: JSON.stringify({ rows }) }
    ),

  listTeachers: (params: { q?: string; unit_id?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.unit_id) qs.set('unit_id', String(params.unit_id));
    return request<{ items: Teacher[] }>(`/api/teachers?${qs.toString()}`);
  },
  getTeacherDetail: (id: number) =>
    request<{ teacher: Teacher; achievements: Achievement[] }>(`/api/teachers/${id}`),
  createTeacher: (payload: Record<string, unknown>) =>
    request<Teacher>('/api/teachers', { method: 'POST', body: JSON.stringify(payload) }),
  updateTeacher: (id: number, payload: Record<string, unknown>) =>
    request<Teacher>(`/api/teachers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  listAchievements: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    return request<{ items: Achievement[] }>(`/api/achievements?${qs.toString()}`);
  },
  createAchievement: (payload: Record<string, unknown>) =>
    request<Achievement>('/api/achievements', { method: 'POST', body: JSON.stringify(payload) }),
  updateAchievement: (id: number, payload: Record<string, unknown>) =>
    request<Achievement>(`/api/achievements/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateAchievementStatus: (id: number, status: AchievementStatus, notes?: string) =>
    request<Achievement>(`/api/achievements/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    }),

  getStudentLeaderboard: (unit_id?: number, year?: string) => {
    const qs = new URLSearchParams();
    if (unit_id) qs.set('unit_id', String(unit_id));
    if (year && year !== 'all') qs.set('year', year);
    return request<{ items: StudentLeaderboardRow[] }>(`/api/leaderboards/students?${qs.toString()}`);
  },
  getMentorLeaderboard: (unit_id?: number, year?: string) => {
    const qs = new URLSearchParams();
    if (unit_id) qs.set('unit_id', String(unit_id));
    if (year && year !== 'all') qs.set('year', year);
    return request<{ items: MentorLeaderboardRow[] }>(`/api/leaderboards/mentors?${qs.toString()}`);
  },
  getUnitLeaderboard: (year?: string) => {
    const qs = new URLSearchParams();
    if (year && year !== 'all') qs.set('year', year);
    return request<{ items: UnitLeaderboardRow[] }>(`/api/leaderboards/units?${qs.toString()}`);
  },

  updatePointMatrix: (payload: {
    entries: PointMatrixEntry[];
    settings: Partial<SystemSettings>;
    recalculate_all: boolean;
  }) =>
    request<{ point_matrix: PointMatrixEntry[]; settings: SystemSettings; recalculated: number }>(
      '/api/settings/matrix',
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  getAuditLogs: () => request<{ items: AuditLog[] }>('/api/audit-logs'),

  downloadReportCsv: async (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(`/api/reports/export?${qs.toString()}`, { headers });
    if (!res.ok) throw new ApiError('Gagal mengunduh laporan CSV.', res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-prestasi-aams-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
