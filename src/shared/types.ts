export type UserRole = 'admin_yayasan' | 'kepala_unit' | 'guru_operator';

export type AchievementStatus =
  | 'Draft'
  | 'Submitted'
  | 'Unit Verified'
  | 'Foundation Approved'
  | 'Published'
  | 'Rejected';

export type StudentStatus = 'Aktif' | 'Lulus' | 'Pindah';
export type Gender = 'L' | 'P';
export type EmploymentStatus = 'Tetap' | 'Kontrak' | 'Honorer';
export type ParticipationType = 'Individu' | 'Kelompok';

export const RANK_OPTIONS = [
  'Juara 1',
  'Juara 2',
  'Juara 3',
  'Harapan 1',
  'Harapan 2',
  'Harapan 3',
  'Finalis / Medali',
  'Peserta Terbaik',
] as const;

export type RankLabel = (typeof RANK_OPTIONS)[number];

export interface EducationalUnit {
  id: number;
  code: string;
  name: string;
  level_group: string;
  head_name: string;
  description: string;
  npsn?: string;
  nsm?: string;
  accreditation?: string;
  founded_year?: string;
  phone?: string;
  email?: string;
  website?: string;
  instagram?: string;
  head_photo?: string;
}

export interface AchievementCategory {
  id: number;
  name: string;
  group_type: 'Akademik' | 'Keagamaan' | 'Non-Akademik' | 'Vokasi';
}

export interface CompetitionLevel {
  id: number;
  code: 'kecamatan' | 'kabupaten' | 'provinsi' | 'nasional' | 'internasional';
  name: string;
  sort_order: number;
}

export interface PointMatrixEntry {
  level_id: number;
  rank_label: RankLabel;
  base_points: number;
}

export interface SystemSettings {
  team_multiplier: number;
  foundation_name: string;
  foundation_address: string;
}

export interface UserPublic {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  unit_id: number | null;
  unit_name: string | null;
  position: string;
  is_active: boolean;
}

export interface Student {
  id: number;
  nis: string;
  nisn: string;
  full_name: string;
  gender: Gender;
  unit_id: number;
  unit_name?: string;
  class_name: string;
  entry_year: number;
  status: StudentStatus;
  photo_url: string | null;
  total_points?: number;
  achievement_count?: number;
}

export interface Teacher {
  id: number;
  employee_id: string;
  full_name: string;
  unit_id: number;
  unit_name?: string;
  position: string;
  employment_status: EmploymentStatus;
  photo_url: string | null;
  total_points?: number;
  mentored_count?: number;
  gold_count?: number;
  silver_count?: number;
  bronze_count?: number;
}

export interface AchievementMentorDetail {
  teacher_id: number;
  teacher_name?: string;
  employee_id?: string;
  contribution_pct: number;
  mentor_points: number;
}

export interface AchievementMemberDetail {
  student_id: number;
  student_name?: string;
  nis?: string;
  class_name?: string;
}

export interface Achievement {
  id: number;
  achievement_no: string;
  title: string;
  unit_id: number;
  unit_name?: string;
  class_snapshot: string;
  category_id: number;
  category_name?: string;
  level_id: number;
  level_code?: string;
  level_name?: string;
  organizer: string;
  event_date: string;
  participation_type: ParticipationType;
  rank_label: RankLabel;
  computed_points: number;
  description: string;
  photo_url: string | null;
  certificate_url: string | null;
  certificate_name: string | null;
  status: AchievementStatus;
  rejection_reason: string | null;
  created_by: number | null;
  verified_by: number | null;
  verified_at: string | null;
  approved_by: number | null;
  approved_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  members: AchievementMemberDetail[];
  mentors: AchievementMentorDetail[];
}

export interface AuditLog {
  id: number;
  entity_type: string;
  entity_id: number | null;
  entity_ref: string;
  action: string;
  from_status: string | null;
  to_status: string | null;
  actor_id: number | null;
  actor_name: string;
  actor_role: string;
  notes: string;
  created_at: string;
}

export interface UnitLeaderboardRow {
  unit_id: number;
  code: string;
  name: string;
  head_name: string;
  total_achievements: number;
  total_points: number;
  juara_1: number;
  juara_2: number;
  juara_3: number;
  national_plus: number;
  student_count: number;
}

export interface StudentLeaderboardRow {
  student_id: number;
  nis: string;
  nisn: string;
  full_name: string;
  unit_id: number;
  unit_name: string;
  class_name: string;
  total_points: number;
  total_achievements: number;
  juara_1: number;
  juara_2: number;
  juara_3: number;
  highest_level: string;
}

export interface MentorLeaderboardRow {
  teacher_id: number;
  employee_id: string;
  full_name: string;
  unit_id: number;
  unit_name: string;
  position: string;
  total_points: number;
  mentored_count: number;
  juara_1: number;
  juara_2: number;
  juara_3: number;
}

export interface DashboardSummary {
  total_official: number;
  total_all: number;
  total_students_achieving: number;
  pending_verification: number;
  pending_foundation: number;
  level_counts: {
    kecamatan: number;
    kabupaten: number;
    provinsi: number;
    nasional: number;
    internasional: number;
  };
  monthly_trend: Array<{
    month: string;
    total: number;
    points: number;
  }>;
  category_distribution: Array<{
    name: string;
    count: number;
    points: number;
  }>;
  unit_rankings: UnitLeaderboardRow[];
  top_mentors: MentorLeaderboardRow[];
  recent_achievements: Achievement[];
  pending_queue: Achievement[];
  data_source: 'mysql' | 'preview';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin_yayasan: 'Admin Yayasan',
  kepala_unit: 'Kepala Unit',
  guru_operator: 'Guru / Operator',
};

export const STATUS_LABELS: Record<AchievementStatus, string> = {
  Draft: 'Draf',
  Submitted: 'Diajukan',
  'Unit Verified': 'Terverifikasi Unit',
  'Foundation Approved': 'Disahkan Yayasan',
  Published: 'Dipublikasikan',
  Rejected: 'Perlu Revisi',
};

export const OFFICIAL_STATUSES: AchievementStatus[] = ['Foundation Approved', 'Published'];

export const LOGO_URL = '/assets/yayasan/logo-yayasan.png';
export const HERO_IMAGE = '/assets/yayasan/campus/kampus-al-iman.jpg';
export const CAMPUS_IMAGES = {
  kampus: '/assets/yayasan/campus/kampus-al-iman.jpg',
  asrama: '/assets/yayasan/campus/asrama-pesantren.jpg',
  upacara: '/assets/yayasan/campus/upacara-bendera.jpg',
  lapangan: '/assets/yayasan/campus/lapangan-olahraga.jpg',
  masjid: '/assets/yayasan/campus/masjid-al-iman.jpg',
};

export const FOUNDATION_INFO = {
  name: 'Yayasan Al-Iman Linahdlatil Ulama',
  established: '1990',
  founders: "KH. Muhammad Fuad Abdurrahman & Ny. Hj. Siti Sa'adah",
  chairman: 'Fathu Sururi, S.H.I.',
  chairmanPhoto: '/assets/yayasan/leaders/fathu-sururi.jpg',
  tagline: 'From Al Iman to Lasting Global Impact',
  values: ['Iman', 'Ilmu', 'Akhlak', 'Amal', 'Impact'],
  address: 'Jl. Lintas Timur, Dwi Warga Tunggal Jaya, Kec. Banjar Agung, Kab. Tulang Bawang, Lampung 34682',
  studentsTotal: '±700',
  mainWebsite: 'https://www.yayasanaliman.com',
  appDomain: 'https://prestasi.yayasanaliman.com',
};

export const LEADERSHIP_PROFILES = [
  {
    name: 'Fathu Sururi, S.H.I.',
    role: 'Ketua / Direktur Eksekutif Yayasan',
    unit: 'Yayasan Al-Iman Linahdlatil Ulama',
    photo: '/assets/yayasan/leaders/fathu-sururi.jpg',
  },
  {
    name: 'Fajrul Islam, S.Pd., Gr., M.Pd.',
    role: 'Kepala Sekolah',
    unit: 'SMK Al-Iman IBS',
    photo: '/assets/yayasan/leaders/fajrul-islam.jpg',
  },
  {
    name: 'H. Ali Munajat, Lc., M.Pd.',
    role: 'Kepala Sekolah',
    unit: "SMP Sains Qur'an Al-Iman",
    photo: '/assets/yayasan/leaders/ali-munajat.jpg',
  },
  {
    name: 'M. Rizki Syahrul Mubarok, S.Ag.',
    role: 'Kepala Madrasah',
    unit: 'MTs Al-Iman IBS Secondary',
    photo: '/assets/yayasan/leaders/rizki-syahrul.jpg',
  },
  {
    name: 'Iis Futuhiyatul Istiqomah, M.Pd.',
    role: 'Kepala Pondok Pesantren',
    unit: 'Pondok Pesantren Al-Iman',
    photo: '/assets/yayasan/leaders/iis-futuhiyatul.jpg',
  },
];
