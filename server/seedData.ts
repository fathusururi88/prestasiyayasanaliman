import {
  AchievementCategory,
  AchievementStatus,
  CompetitionLevel,
  EducationalUnit,
  EmploymentStatus,
  Gender,
  ParticipationType,
  PointMatrixEntry,
  RANK_OPTIONS,
  RankLabel,
  StudentStatus,
  SystemSettings,
  UserRole,
} from '../src/shared/types.js';
import { hashPassword } from './auth.js';

export const SEED_VERSION = 'yayasan-pdf-v2';

export interface StoredUser {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  unit_id: number | null;
  position: string;
  is_active: boolean;
  is_demo: boolean;
}

export interface StoredStudent {
  id: number;
  nis: string;
  nisn: string;
  full_name: string;
  gender: Gender;
  unit_id: number;
  class_name: string;
  entry_year: number;
  status: StudentStatus;
  photo_url: string | null;
}

export interface StoredTeacher {
  id: number;
  employee_id: string;
  full_name: string;
  unit_id: number;
  position: string;
  employment_status: EmploymentStatus;
  photo_url: string | null;
}

export interface StoredAchievement {
  id: number;
  achievement_no: string;
  title: string;
  unit_id: number;
  class_snapshot: string;
  category_id: number;
  level_id: number;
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
  member_ids: number[];
  mentors: Array<{
    teacher_id: number;
    contribution_pct: number;
    mentor_points: number;
  }>;
}

export interface StoredAuditLog {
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

export interface PreviewDatabase {
  seed_version?: string;
  units: EducationalUnit[];
  categories: AchievementCategory[];
  levels: CompetitionLevel[];
  point_matrix: PointMatrixEntry[];
  settings: SystemSettings;
  users: StoredUser[];
  students: StoredStudent[];
  teachers: StoredTeacher[];
  achievements: StoredAchievement[];
  audit_logs: StoredAuditLog[];
  counters: {
    user: number;
    student: number;
    teacher: number;
    achievement: number;
    achievement_seq: number;
    audit: number;
  };
}

export const DEFAULT_MATRIX_VALUES: Record<number, Record<RankLabel, number>> = {
  1: {
    'Juara 1': 25,
    'Juara 2': 20,
    'Juara 3': 15,
    'Harapan 1': 10,
    'Harapan 2': 8,
    'Harapan 3': 6,
    'Finalis / Medali': 12,
    'Peserta Terbaik': 10,
  },
  2: {
    'Juara 1': 50,
    'Juara 2': 40,
    'Juara 3': 30,
    'Harapan 1': 20,
    'Harapan 2': 16,
    'Harapan 3': 12,
    'Finalis / Medali': 22,
    'Peserta Terbaik': 18,
  },
  3: {
    'Juara 1': 100,
    'Juara 2': 80,
    'Juara 3': 65,
    'Harapan 1': 45,
    'Harapan 2': 35,
    'Harapan 3': 25,
    'Finalis / Medali': 45,
    'Peserta Terbaik': 38,
  },
  4: {
    'Juara 1': 200,
    'Juara 2': 160,
    'Juara 3': 130,
    'Harapan 1': 90,
    'Harapan 2': 75,
    'Harapan 3': 60,
    'Finalis / Medali': 95,
    'Peserta Terbaik': 80,
  },
  5: {
    'Juara 1': 350,
    'Juara 2': 280,
    'Juara 3': 220,
    'Harapan 1': 160,
    'Harapan 2': 130,
    'Harapan 3': 100,
    'Finalis / Medali': 175,
    'Peserta Terbaik': 150,
  },
};

export function createSeedMatrix(): PointMatrixEntry[] {
  const entries: PointMatrixEntry[] = [];
  for (const levelId of [1, 2, 3, 4, 5]) {
    for (const rank of RANK_OPTIONS) {
      entries.push({
        level_id: levelId,
        rank_label: rank,
        base_points: DEFAULT_MATRIX_VALUES[levelId][rank],
      });
    }
  }
  return entries;
}

export function buildSeedDatabase(): PreviewDatabase {
  const units: EducationalUnit[] = [
    {
      id: 1,
      code: 'SMK',
      name: 'SMK Al-Iman IBS',
      level_group: 'Kejuruan (SLTA)',
      head_name: 'Fajrul Islam, S.Pd., Gr., M.Pd.',
      description: 'SMKS Al-Iman 1 · 7 kompetensi keahlian & program internasional Study in the World (32 negara).',
      npsn: '10809300',
      accreditation: 'A',
      founded_year: '1994',
      phone: '(0726) 750919',
      email: 'smkaliman1@gmail.com',
      website: 'https://www.smkaliman1.sch.id',
      instagram: '@alimanibs',
      head_photo: '/assets/yayasan/leaders/fajrul-islam.jpg',
    },
    {
      id: 2,
      code: 'SMP-SQ',
      name: "SMP Sains Qur'an Al-Iman",
      level_group: "Sekolah Qur'an (SLTP)",
      head_name: 'H. Ali Munajat, Lc., M.Pd.',
      description: "Perpaduan Al-Qur'an, sains & riset, serta Active English Program (178 siswa aktif).",
      npsn: '70043092',
      accreditation: 'A',
      founded_year: '2022',
      phone: '0821-8708-0729',
      email: 'smpsainsquranaliman@gmail.com',
      instagram: '@smpsqaliman',
      head_photo: '/assets/yayasan/leaders/ali-munajat.jpg',
    },
    {
      id: 3,
      code: 'MTS',
      name: 'MTs Al-Iman IBS Secondary',
      level_group: 'Madrasah (SLTP)',
      head_name: 'M. Rizki Syahrul Mubarok, S.Ag.',
      description: 'Integrated Boarding School dengan pengayaan kurikulum Cambridge & jejaring 5 negara.',
      npsn: '10816680',
      nsm: '121218050005',
      accreditation: 'B',
      founded_year: '1996',
      phone: '0858-3870-2874',
      website: 'https://www.alimanibss.sch.id',
      instagram: '@alimanibs_secondary',
      head_photo: '/assets/yayasan/leaders/rizki-syahrul.jpg',
    },
    {
      id: 4,
      code: 'PP',
      name: 'Pondok Pesantren Al-Iman',
      level_group: 'Kepesantrenan',
      head_name: 'Iis Futuhiyatul Istiqomah, M.Pd.',
      description: "Madrasah Diniyah (Ibtidaiyah & Awaliyah), Madrasah Al-Qur'an, tahfidz, dan kajian kitab turats.",
      founded_year: '1990',
      phone: '0851-8143-3887',
      instagram: '@ppm.alimanlampung',
      head_photo: '/assets/yayasan/leaders/iis-futuhiyatul.jpg',
    },
  ];

  const categories: AchievementCategory[] = [
    { id: 1, name: 'Akademik', group_type: 'Akademik' },
    { id: 2, name: 'Sains dan Teknologi', group_type: 'Akademik' },
    { id: 3, name: 'Matematika', group_type: 'Akademik' },
    { id: 4, name: 'Bahasa', group_type: 'Akademik' },
    { id: 5, name: 'Keagamaan', group_type: 'Keagamaan' },
    { id: 6, name: 'Tahfidz Al-Quran', group_type: 'Keagamaan' },
    { id: 7, name: 'Dakwah dan Pidato', group_type: 'Keagamaan' },
    { id: 8, name: 'Olahraga', group_type: 'Non-Akademik' },
    { id: 9, name: 'Seni dan Budaya', group_type: 'Non-Akademik' },
    { id: 10, name: 'Kewirausahaan', group_type: 'Vokasi' },
    { id: 11, name: 'Kepemimpinan', group_type: 'Non-Akademik' },
    { id: 12, name: 'Keterampilan Vokasi', group_type: 'Vokasi' },
    { id: 13, name: 'Organisasi dan Sosial', group_type: 'Non-Akademik' },
    { id: 14, name: 'Kategori Lainnya', group_type: 'Non-Akademik' },
  ];

  const levels: CompetitionLevel[] = [
    { id: 1, code: 'kecamatan', name: 'Kecamatan', sort_order: 1 },
    { id: 2, code: 'kabupaten', name: 'Kabupaten/Kota', sort_order: 2 },
    { id: 3, code: 'provinsi', name: 'Provinsi', sort_order: 3 },
    { id: 4, code: 'nasional', name: 'Nasional', sort_order: 4 },
    { id: 5, code: 'internasional', name: 'Internasional', sort_order: 5 },
  ];

  const defaultPass = hashPassword('AlIman2026!');

  const users: StoredUser[] = [
    {
      id: 1,
      email: 'ketua@yayasanaliman.com',
      password_hash: defaultPass,
      full_name: 'Fathu Sururi, S.H.I.',
      role: 'admin_yayasan',
      unit_id: null,
      position: 'Ketua / Direktur Eksekutif Yayasan',
      is_active: true,
      is_demo: true,
    },
    {
      id: 2,
      email: 'kepala.smk@yayasanaliman.com',
      password_hash: defaultPass,
      full_name: 'Fajrul Islam, S.Pd., Gr., M.Pd.',
      role: 'kepala_unit',
      unit_id: 1,
      position: 'Kepala SMK Al-Iman IBS',
      is_active: true,
      is_demo: true,
    },
    {
      id: 3,
      email: 'kepala.smpsq@yayasanaliman.com',
      password_hash: defaultPass,
      full_name: 'H. Ali Munajat, Lc., M.Pd.',
      role: 'kepala_unit',
      unit_id: 2,
      position: "Kepala SMP Sains Qur'an Al-Iman",
      is_active: true,
      is_demo: true,
    },
    {
      id: 4,
      email: 'kepala.mts@yayasanaliman.com',
      password_hash: defaultPass,
      full_name: 'M. Rizki Syahrul Mubarok, S.Ag.',
      role: 'kepala_unit',
      unit_id: 3,
      position: 'Kepala MTs Al-Iman IBS Secondary',
      is_active: true,
      is_demo: true,
    },
    {
      id: 5,
      email: 'kepala.pp@yayasanaliman.com',
      password_hash: defaultPass,
      full_name: 'Iis Futuhiyatul Istiqomah, M.Pd.',
      role: 'kepala_unit',
      unit_id: 4,
      position: 'Kepala Pondok Pesantren Al-Iman',
      is_active: true,
      is_demo: true,
    },
    {
      id: 6,
      email: 'guru.smpsq@yayasanaliman.com',
      password_hash: defaultPass,
      full_name: 'M. Alfan Miftahul Fauzi, M.Pd.',
      role: 'guru_operator',
      unit_id: 2,
      position: "Guru PAI & Operator SMP Sains Qur'an",
      is_active: true,
      is_demo: true,
    },
  ];

  // Authentic student/santri records extracted from the 54-page Company Profile PDF
  const students: StoredStudent[] = [
    // SMK Al-Iman IBS (unit 1)
    { id: 1, nis: 'SMK-250101', nisn: '0090010001', full_name: 'Nadifa Cahya Putri', gender: 'P', unit_id: 1, class_name: 'XI Administrasi Perkantoran', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 2, nis: 'SMK-250102', nisn: '0090010002', full_name: 'Athyka Shelia Rahma', gender: 'P', unit_id: 1, class_name: 'XI Akuntansi', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 3, nis: 'SMK-240103', nisn: '0080010003', full_name: 'Nur Putri', gender: 'P', unit_id: 1, class_name: 'XII Farmasi', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 4, nis: 'SMK-250104', nisn: '0090010004', full_name: 'Diyan Bayu Anggara', gender: 'L', unit_id: 1, class_name: 'XI TKJ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 5, nis: 'SMK-250105', nisn: '0090010005', full_name: 'Azzaky Putra Geovany', gender: 'L', unit_id: 1, class_name: 'XI Manajemen Perkantoran', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 6, nis: 'SMK-250106', nisn: '0090010006', full_name: 'Desta Naela Khoirin', gender: 'P', unit_id: 1, class_name: 'XI SMK Al-Iman IBS', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 7, nis: 'SMK-260107', nisn: '0100010007', full_name: 'Paksi Ardianto', gender: 'L', unit_id: 1, class_name: 'X TKJ', entry_year: 2026, status: 'Aktif', photo_url: null },
    { id: 8, nis: 'SMK-250108', nisn: '0090010008', full_name: 'Afiqa Fadillah', gender: 'P', unit_id: 1, class_name: 'XI Akuntansi', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 9, nis: 'SMK-260109', nisn: '0100010009', full_name: 'Radil Sandi Wijaya', gender: 'L', unit_id: 1, class_name: 'X TKJ 1', entry_year: 2026, status: 'Aktif', photo_url: null },
    { id: 10, nis: 'SMK-260110', nisn: '0100010010', full_name: 'Sviki Argunawan', gender: 'L', unit_id: 1, class_name: 'X Teknik Otomotif', entry_year: 2026, status: 'Aktif', photo_url: null },
    { id: 11, nis: 'SMK-240111', nisn: '0080010011', full_name: 'Zhahrotun Nisa', gender: 'P', unit_id: 1, class_name: 'XII AKL', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 12, nis: 'SMK-250112', nisn: '0090010012', full_name: 'Risa Ismaya Sari', gender: 'P', unit_id: 1, class_name: 'XI MPLB', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 13, nis: 'SMK-250113', nisn: '0090010013', full_name: 'Hellen Neisya Agustin', gender: 'P', unit_id: 1, class_name: 'XI MPLB', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 14, nis: 'SMK-250114', nisn: '0090010014', full_name: 'Veny Nur Janah', gender: 'P', unit_id: 1, class_name: 'XI Manajemen Perkantoran', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 15, nis: 'SMK-240115', nisn: '0080010015', full_name: 'Zahrotul Zaskia NS.', gender: 'P', unit_id: 1, class_name: 'XII Farmasi Klinis', entry_year: 2024, status: 'Aktif', photo_url: null },
    // Alumni Internasional Study in the World
    { id: 16, nis: 'SMK-220116', nisn: '0060010016', full_name: 'Andrian Dava Maulana', gender: 'L', unit_id: 1, class_name: 'Alumni TKJ (Jepang)', entry_year: 2022, status: 'Lulus', photo_url: null },
    { id: 17, nis: 'SMK-220117', nisn: '0060010017', full_name: 'Nurluna Sajitri', gender: 'P', unit_id: 1, class_name: 'Alumni TKJ (Jepang)', entry_year: 2022, status: 'Lulus', photo_url: null },
    { id: 18, nis: 'SMK-220118', nisn: '0060010018', full_name: 'Eva Silviya', gender: 'P', unit_id: 1, class_name: 'Alumni Farmasi (Taiwan)', entry_year: 2022, status: 'Lulus', photo_url: null },
    { id: 19, nis: 'SMK-220119', nisn: '0060010019', full_name: 'Rohman Rizki', gender: 'L', unit_id: 1, class_name: 'Alumni Farmasi (Jepang)', entry_year: 2022, status: 'Lulus', photo_url: null },

    // SMP Sains Qur'an Al-Iman (unit 2)
    { id: 20, nis: 'SQ-240201', nisn: '0100020001', full_name: 'Putri Virentina', gender: 'P', unit_id: 2, class_name: 'IX SMP SQ', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 21, nis: 'SQ-240202', nisn: '0100020002', full_name: "Nur Iffah Mau'izzah Fitri", gender: 'P', unit_id: 2, class_name: 'IX SMP SQ', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 22, nis: 'SQ-240203', nisn: '0100020003', full_name: 'Indah Fitria Ramadani', gender: 'P', unit_id: 2, class_name: 'IX SMP SQ', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 23, nis: 'SQ-240204', nisn: '0100020004', full_name: 'Nazwa Laura Febiyanti', gender: 'P', unit_id: 2, class_name: 'IX SMP SQ', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 24, nis: 'SQ-250205', nisn: '0110020005', full_name: 'Chintya Bhelgis', gender: 'P', unit_id: 2, class_name: 'VIII SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 25, nis: 'SQ-250206', nisn: '0110020006', full_name: 'M. Bilal Al Ghozy', gender: 'L', unit_id: 2, class_name: 'VIII B SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 26, nis: 'SQ-240207', nisn: '0100020007', full_name: 'Falah Vito Syabani', gender: 'L', unit_id: 2, class_name: 'IX SMP SQ', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 27, nis: 'SQ-240208', nisn: '0100020008', full_name: 'Aisyah Nur Asyifa', gender: 'P', unit_id: 2, class_name: 'IX SMP SQ', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 28, nis: 'SQ-250209', nisn: '0110020009', full_name: 'Laudza Alganiza Arifin', gender: 'L', unit_id: 2, class_name: 'VIII SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 29, nis: 'SQ-250210', nisn: '0110020010', full_name: 'Anisah Aufa Fitria Ritonga', gender: 'P', unit_id: 2, class_name: 'VIII SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 30, nis: 'SQ-250211', nisn: '0110020011', full_name: 'Salsabila Nur Amelia', gender: 'P', unit_id: 2, class_name: 'VIII SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 31, nis: 'SQ-250212', nisn: '0110020012', full_name: 'Tara Aprilia', gender: 'P', unit_id: 2, class_name: 'VIII SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 32, nis: 'SQ-250213', nisn: '0110020013', full_name: 'Abdul Aziz', gender: 'L', unit_id: 2, class_name: 'VIII SMP SQ', entry_year: 2025, status: 'Aktif', photo_url: null },

    // MTs Al-Iman IBS Secondary (unit 3)
    { id: 33, nis: 'MTS-250301', nisn: '0110030001', full_name: 'Rafia Hafiza', gender: 'P', unit_id: 3, class_name: 'Year 8 Secondary', entry_year: 2025, status: 'Aktif', photo_url: null },
    { id: 34, nis: 'MTS-240302', nisn: '0100030002', full_name: 'Melia Sari', gender: 'P', unit_id: 3, class_name: 'Year 9 Secondary', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 35, nis: 'MTS-240303', nisn: '0100030003', full_name: 'Imel Natasya', gender: 'P', unit_id: 3, class_name: 'Year 9 Secondary', entry_year: 2024, status: 'Aktif', photo_url: null },

    // Pondok Pesantren Al-Iman (unit 4) — Santri Tahfidz & Kitab (terintegrasi)
    { id: 36, nis: 'PP-240401', nisn: '0100040001', full_name: 'Santri Tahfidz Pondok Putra', gender: 'L', unit_id: 4, class_name: 'Madrasah Al-Quran · Tahap 4', entry_year: 2024, status: 'Aktif', photo_url: null },
    { id: 37, nis: 'PP-240402', nisn: '0100040002', full_name: 'Tim Adzan & Muhadharah Santri', gender: 'L', unit_id: 4, class_name: 'Madrasah Diniyah · Awaliyah', entry_year: 2024, status: 'Aktif', photo_url: null },
  ];

  // Authentic foundation leadership & educator records from PDF
  const teachers: StoredTeacher[] = [
    {
      id: 1,
      employee_id: 'YAI-P001',
      full_name: 'Fathu Sururi, S.H.I.',
      unit_id: 4,
      position: 'Ketua Yayasan & Pengasuh Bidang Pendidikan & Mutu',
      employment_status: 'Tetap',
      photo_url: '/assets/yayasan/leaders/fathu-sururi.jpg',
    },
    {
      id: 2,
      employee_id: 'YAI-P002',
      full_name: 'Fajrul Islam, S.Pd., Gr., M.Pd.',
      unit_id: 1,
      position: 'Kepala SMK Al-Iman IBS & Pengasuh Manajemen',
      employment_status: 'Tetap',
      photo_url: '/assets/yayasan/leaders/fajrul-islam.jpg',
    },
    {
      id: 3,
      employee_id: 'YAI-P003',
      full_name: 'H. Ali Munajat, Lc., M.Pd.',
      unit_id: 2,
      position: "Kepala SMP Sains Qur'an & Pengasuh Kesantrian",
      employment_status: 'Tetap',
      photo_url: '/assets/yayasan/leaders/ali-munajat.jpg',
    },
    {
      id: 4,
      employee_id: 'YAI-P004',
      full_name: 'M. Rizki Syahrul Mubarok, S.Ag.',
      unit_id: 3,
      position: 'Kepala MTs Al-Iman IBS Secondary',
      employment_status: 'Tetap',
      photo_url: '/assets/yayasan/leaders/rizki-syahrul.jpg',
    },
    {
      id: 5,
      employee_id: 'YAI-P005',
      full_name: 'Iis Futuhiyatul Istiqomah, M.Pd.',
      unit_id: 4,
      position: 'Kepala Pondok Pesantren & Pengasuh Pengasuhan',
      employment_status: 'Tetap',
      photo_url: '/assets/yayasan/leaders/iis-futuhiyatul.jpg',
    },
    {
      id: 6,
      employee_id: 'YAI-G006',
      full_name: 'M. Alfan Miftahul Fauzi, M.Pd.',
      unit_id: 2,
      position: "Guru PAI & Pembimbing Lomba SMP Sains Qur'an",
      employment_status: 'Tetap',
      photo_url: '/assets/yayasan/posters/smpsq-alfan-fauzi.jpg',
    },
  ];

  const matrixMap = (levelId: number, rank: RankLabel) => DEFAULT_MATRIX_VALUES[levelId][rank];

  const rawAchievements: Array<{
    no: string;
    title: string;
    unit_id: number;
    class_snapshot: string;
    category_id: number;
    level_id: number;
    organizer: string;
    event_date: string;
    type: ParticipationType;
    rank: RankLabel;
    description: string;
    photo_url: string | null;
    cert_name: string | null;
    status: AchievementStatus;
    members: number[];
    mentors: Array<{ teacher_id: number; pct: number }>;
  }> = [
    // ---- SMK Al-Iman IBS (Official PDF pages 24–26) ----
    {
      no: 'ALM-2026-0001',
      title: 'Kejuaraan Piala Presiden RI Open Karate Championship — Kumite Junior Putri',
      unit_id: 1,
      class_snapshot: 'XI Administrasi Perkantoran',
      category_id: 8,
      level_id: 4,
      organizer: 'Piala Presiden RI Open Karate Championship (GOR Siger)',
      event_date: '2026-06-28',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Medali Emas kategori Kumite Perorangan Junior Putri pada Kejuaraan Nasional Piala Presiden RI Open Karate Championship di GOR Siger, 26–28 Juni 2026.',
      photo_url: '/assets/yayasan/posters/smk-nadifa-cahya.jpg',
      cert_name: 'piagam-karate-piala-presiden-2026.pdf',
      status: 'Published',
      members: [1],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0002',
      title: 'Kejurda Atletik Provinsi Lampung — Lempar Lembing Putri',
      unit_id: 1,
      class_snapshot: 'XI Akuntansi',
      category_id: 8,
      level_id: 3,
      organizer: 'Kejuaraan Atletik Daerah Provinsi Lampung U-16/U-18/U-20',
      event_date: '2026-05-18',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Medali Emas nomor Lempar Lembing Putri pada Kejuaraan Atletik Daerah Provinsi Lampung.',
      photo_url: '/assets/yayasan/posters/smk-athyka-shelia.jpg',
      cert_name: 'sertifikat-kejurda-atletik-2026.pdf',
      status: 'Published',
      members: [2],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0003',
      title: 'Kejuaraan Pencak Silat Gubernur Cup I Provinsi Lampung — Tanding Remaja Putri',
      unit_id: 1,
      class_snapshot: 'XII Farmasi',
      category_id: 8,
      level_id: 3,
      organizer: 'Gubernur Cup I Provinsi Lampung 2026',
      event_date: '2026-04-22',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Medali Emas kategori Tanding Remaja Putri pada Kejuaraan Pencak Silat Gubernur Cup I Tahun 2026 tingkat Provinsi Lampung.',
      photo_url: '/assets/yayasan/posters/smk-nur-putri.jpg',
      cert_name: 'piagam-gubernur-cup-nur-putri.pdf',
      status: 'Published',
      members: [3],
      mentors: [{ teacher_id: 2, pct: 70 }, { teacher_id: 5, pct: 30 }],
    },
    {
      no: 'ALM-2026-0004',
      title: 'Kejuaraan Pencak Silat Gubernur Cup I Provinsi Lampung — Seni Remaja Putra',
      unit_id: 1,
      class_snapshot: 'XI TKJ',
      category_id: 8,
      level_id: 3,
      organizer: 'Gubernur Cup I Provinsi Lampung 2026',
      event_date: '2026-04-22',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Medali Emas kategori Seni Remaja pada Kejuaraan Pencak Silat Gubernur Cup I Tahun 2026 tingkat Provinsi Lampung.',
      photo_url: '/assets/yayasan/posters/smk-diyan-bayu-gub.jpg',
      cert_name: 'piagam-gubernur-cup-diyan.pdf',
      status: 'Published',
      members: [4],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0005',
      title: 'Kejuaraan Pencak Silat Gubernur Cup I Provinsi Lampung — Tanding Remaja Putra',
      unit_id: 1,
      class_snapshot: 'XI Manajemen Perkantoran',
      category_id: 8,
      level_id: 3,
      organizer: 'Gubernur Cup I Provinsi Lampung 2026',
      event_date: '2026-04-22',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Meraih Medali Perunggu kategori Tanding Remaja pada Kejuaraan Pencak Silat Gubernur Cup I Tahun 2026 tingkat Provinsi Lampung.',
      photo_url: '/assets/yayasan/posters/smk-azzaky-putra.jpg',
      cert_name: 'piagam-gubernur-cup-azzaky.pdf',
      status: 'Published',
      members: [5],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0006',
      title: 'Lampung Student Olympic 2026 — Lari Gawang 100m Putri',
      unit_id: 1,
      class_snapshot: 'XI SMK Al-Iman IBS',
      category_id: 8,
      level_id: 3,
      organizer: 'Lampung Student Olympic 2026',
      event_date: '2026-06-12',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Meraih Medali Perunggu cabang Lari Gawang 100m Putri tingkat Provinsi Lampung pada ajang Lampung Student Olympic 2026.',
      photo_url: '/assets/yayasan/posters/smk-desta-naela.jpg',
      cert_name: 'piagam-lso-desta-naela.pdf',
      status: 'Published',
      members: [6],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0007',
      title: 'Kejuaraan Bulu Tangkis Antar Siswa SMA/SMK 3 Kabupaten',
      unit_id: 1,
      class_snapshot: 'X TKJ',
      category_id: 8,
      level_id: 2,
      organizer: 'GOR Invictus (3 Kabupaten)',
      event_date: '2026-07-05',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Juara 1 Tunggal Putra Kejuaraan Bulu Tangkis Antar Siswa SMA/SMK 3 Kabupaten di GOR Invictus, 5 Juli 2026.',
      photo_url: '/assets/yayasan/posters/smk-paksi-ardianto.jpg',
      cert_name: 'piagam-bulutangkis-paksi.pdf',
      status: 'Published',
      members: [7],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0008',
      title: 'O2SN Kabupaten Tulang Bawang 2026 — Pencak Silat Putra',
      unit_id: 1,
      class_snapshot: 'XI TKJ',
      category_id: 8,
      level_id: 2,
      organizer: 'O2SN Kabupaten Tulang Bawang',
      event_date: '2026-03-19',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Juara 1 O2SN cabang Pencak Silat Putra antar SMA/SMK tingkat Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-diyan-bayu-o2sn.jpg',
      cert_name: 'piagam-o2sn-silat-diyan.pdf',
      status: 'Published',
      members: [4],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0009',
      title: 'O2SN Kabupaten Tulang Bawang 2026 — Pencak Silat Putri',
      unit_id: 1,
      class_snapshot: 'XI Akuntansi',
      category_id: 8,
      level_id: 2,
      organizer: 'O2SN Kabupaten Tulang Bawang',
      event_date: '2026-03-19',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Juara 1 O2SN cabang Pencak Silat Putri antar SMA/SMK tingkat Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-afiqa-fadillah.jpg',
      cert_name: 'piagam-o2sn-silat-afiqa.pdf',
      status: 'Published',
      members: [8],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0010',
      title: 'O2SN Kabupaten Tulang Bawang 2026 — Bulu Tangkis Tunggal Putra',
      unit_id: 1,
      class_snapshot: 'X TKJ 1',
      category_id: 8,
      level_id: 2,
      organizer: 'O2SN Kabupaten Tulang Bawang',
      event_date: '2026-03-19',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Juara 1 O2SN cabang Bulu Tangkis Tunggal Putra antar SMA/SMK tingkat Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-radil-sandi.jpg',
      cert_name: 'piagam-o2sn-badminton-radil.pdf',
      status: 'Published',
      members: [9],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0011',
      title: 'PENTAS PAI Kabupaten Tulang Bawang 2026 — Lomba Adzan',
      unit_id: 1,
      class_snapshot: 'X Teknik Otomotif',
      category_id: 5,
      level_id: 2,
      organizer: 'PENTAS PAI SMA/SMK Kab. Tulang Bawang',
      event_date: '2026-08-11',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Juara 1 cabang Adzan PENTAS PAI tingkat Kabupaten Tulang Bawang Tahun 2026 dan melaju ke tingkat Provinsi.',
      photo_url: '/assets/yayasan/posters/smk-sviki-argunawan.jpg',
      cert_name: 'piagam-pentas-pai-sviki.pdf',
      status: 'Published',
      members: [10],
      mentors: [{ teacher_id: 1, pct: 50 }, { teacher_id: 2, pct: 50 }],
    },
    {
      no: 'ALM-2026-0012',
      title: 'PENTAS PAI Kabupaten Tulang Bawang 2026 — Lomba Kaligrafi',
      unit_id: 1,
      class_snapshot: 'XII AKL',
      category_id: 9,
      level_id: 2,
      organizer: 'PENTAS PAI SMA/SMK Kab. Tulang Bawang',
      event_date: '2026-08-11',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Meraih Juara 1 cabang Kaligrafi PENTAS PAI tingkat Kabupaten Tulang Bawang Tahun 2026 dan melaju ke tingkat Provinsi.',
      photo_url: '/assets/yayasan/posters/smk-zhahrotun-nisa.jpg',
      cert_name: 'piagam-pentas-pai-zhahrotun.pdf',
      status: 'Published',
      members: [11],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0013',
      title: 'PENTAS PAI Kabupaten Tulang Bawang 2026 — Pidato Islami',
      unit_id: 1,
      class_snapshot: 'XI MPLB',
      category_id: 7,
      level_id: 2,
      organizer: 'PENTAS PAI SMA/SMK Kab. Tulang Bawang',
      event_date: '2026-08-11',
      type: 'Individu',
      rank: 'Juara 2',
      description: 'Meraih Juara 2 cabang Pidato Islami PENTAS PAI tingkat Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-risa-ismaya.jpg',
      cert_name: 'piagam-pentas-pai-risa.pdf',
      status: 'Published',
      members: [12],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0014',
      title: 'PENTAS PAI Kabupaten Tulang Bawang 2026 — MTQ',
      unit_id: 1,
      class_snapshot: 'XI MPLB',
      category_id: 6,
      level_id: 2,
      organizer: 'PENTAS PAI SMA/SMK Kab. Tulang Bawang',
      event_date: '2026-08-11',
      type: 'Individu',
      rank: 'Harapan 3',
      description: 'Meraih Harapan 3 Musabaqah Tilawatil Qur\'an (MTQ) PENTAS PAI tingkat Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-hellen-neisya.jpg',
      cert_name: 'piagam-pentas-pai-hellen.pdf',
      status: 'Unit Verified',
      members: [13],
      mentors: [{ teacher_id: 1, pct: 100 }],
    },
    {
      no: 'ALM-2026-0015',
      title: 'Festival Seni Qosidah, Bintang Vokalis & Pop Religi Kabupaten 2026',
      unit_id: 1,
      class_snapshot: 'XI Manajemen Perkantoran',
      category_id: 9,
      level_id: 2,
      organizer: 'DPD LASQI-NJ Kab. Tulang Bawang',
      event_date: '2026-09-04',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Meraih Juara 3 Festival Seni Qosidah, Bintang Vokalis & Pop Religi Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-veny-nur.jpg',
      cert_name: 'piagam-lasqi-veny.pdf',
      status: 'Published',
      members: [14],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0016',
      title: 'Festival Bintang Vokalis & Pop Religi Kabupaten 2026',
      unit_id: 1,
      class_snapshot: 'XII Farmasi Klinis',
      category_id: 9,
      level_id: 2,
      organizer: 'DPD LASQI-NJ Kab. Tulang Bawang',
      event_date: '2026-09-04',
      type: 'Individu',
      rank: 'Harapan 2',
      description: 'Meraih Juara Harapan 2 Festival Bintang Vokalis Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smk-zahrotul-zaskia.jpg',
      cert_name: 'piagam-lasqi-zahrotul.pdf',
      status: 'Submitted',
      members: [15],
      mentors: [{ teacher_id: 2, pct: 100 }],
    },
    {
      no: 'ALM-2026-0017',
      title: 'Program Internasional Study in the World — Penempatan Magang Kerja Jepang & Taiwan',
      unit_id: 1,
      class_snapshot: 'Alumni TKJ & Farmasi',
      category_id: 12,
      level_id: 5,
      organizer: 'LPK Koba Mirai Japan · LPK Hinode TC · Nusadaya Academy',
      event_date: '2026-02-15',
      type: 'Kelompok',
      rank: 'Peserta Terbaik',
      description: 'Alumni SMK Al-Iman IBS berhasil lolos dan ditempatkan pada program magang kerja internasional di Kumamoto & Aichi Ken (Jepang) serta Tainan (Taiwan).',
      photo_url: '/assets/yayasan/campus/kampus-al-iman.jpg',
      cert_name: 'arsip-study-in-the-world-2026.pdf',
      status: 'Foundation Approved',
      members: [16, 17, 18, 19],
      mentors: [{ teacher_id: 2, pct: 70 }, { teacher_id: 1, pct: 30 }],
    },

    // ---- SMP Sains Qur'an Al-Iman (Official PDF pages 20–21) ----
    {
      no: 'ALM-2026-0018',
      title: 'Olimpiade Matematika Tingkat Provinsi — Lolos Babak Nasional',
      unit_id: 2,
      class_snapshot: 'IX SMP SQ',
      category_id: 3,
      level_id: 3,
      organizer: 'Olimpiade Matematika Nasional',
      event_date: '2026-07-18',
      type: 'Kelompok',
      rank: 'Finalis / Medali',
      description: 'Tiga siswi SMP Sains Qur\'an Al-Iman (Putri Virentina, Nur Iffah Mau\'izzah Fitri, Indah Fitria Ramadani) lolos Olimpiade Matematika tingkat provinsi dan melaju ke babak nasional.',
      photo_url: '/assets/yayasan/posters/smpsq-putri-virentina.jpg',
      cert_name: 'piagam-olimpiade-mtk-smpsq.pdf',
      status: 'Published',
      members: [20, 21, 22],
      mentors: [{ teacher_id: 3, pct: 60 }, { teacher_id: 6, pct: 40 }],
    },
    {
      no: 'ALM-2026-0019',
      title: "Tasmi' bil Ghoib Juz 30 Sekali Duduk — Predikat Mumtaz",
      unit_id: 2,
      class_snapshot: 'IX SMP SQ',
      category_id: 6,
      level_id: 2,
      organizer: "Program Tahfidz SMP Sains Qur'an Al-Iman",
      event_date: '2026-06-05',
      type: 'Individu',
      rank: 'Peserta Terbaik',
      description: "Nazwa Laura Febiyanti menyelesaikan Tasmi' bil Ghoib Juz 30 sekali duduk dengan predikat Mumtaz.",
      photo_url: '/assets/yayasan/posters/smpsq-nazwa-laura.jpg',
      cert_name: 'syahadah-tasmi-nazwa-laura.pdf',
      status: 'Published',
      members: [23],
      mentors: [{ teacher_id: 3, pct: 50 }, { teacher_id: 1, pct: 50 }],
    },
    {
      no: 'ALM-2026-0020',
      title: 'Capaian Hafalan Al-Quran 5 Juz (Juz 30, 1, 2, 3, dan 4)',
      unit_id: 2,
      class_snapshot: 'VIII SMP SQ',
      category_id: 6,
      level_id: 2,
      organizer: "Madrasah Al-Qur'an Yayasan Al-Iman",
      event_date: '2026-05-24',
      type: 'Individu',
      rank: 'Peserta Terbaik',
      description: 'Chintya Bhelgis menuntaskan setoran hafalan Al-Qur\'an sebanyak 5 Juz (Juz 30, 1, 2, 3, dan 4).',
      photo_url: '/assets/yayasan/posters/smpsq-chintya-bhelgis.jpg',
      cert_name: 'syahadah-tahfidz-chintya.pdf',
      status: 'Published',
      members: [24],
      mentors: [{ teacher_id: 3, pct: 60 }, { teacher_id: 5, pct: 40 }],
    },
    {
      no: 'ALM-2026-0021',
      title: 'O2SN Bulu Tangkis Putra Tingkat Provinsi Lampung 2026',
      unit_id: 2,
      class_snapshot: 'VIII B SMP SQ',
      category_id: 8,
      level_id: 3,
      organizer: 'O2SN Provinsi Lampung 2026',
      event_date: '2026-07-12',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'M. Bilal Al Ghozy meraih Juara 3 cabang Bulu Tangkis Putra pada ajang O2SN tingkat Provinsi Lampung Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smpsq-bilal-ghozy.jpg',
      cert_name: 'piagam-o2sn-provinsi-bilal.pdf',
      status: 'Published',
      members: [25],
      mentors: [{ teacher_id: 3, pct: 100 }],
    },
    {
      no: 'ALM-2026-0022',
      title: 'Penerima Beasiswa Hoshizora Japan Foundation (SMP hingga S3)',
      unit_id: 2,
      class_snapshot: 'IX SMP SQ',
      category_id: 1,
      level_id: 5,
      organizer: 'Hoshizora Japan Foundation',
      event_date: '2026-04-10',
      type: 'Kelompok',
      rank: 'Peserta Terbaik',
      description: 'Falah Vito Syabani dan Aisyah Nur Asyifa terpilih sebagai penerima beasiswa penuh pembinaan dan pendidikan Hoshizora Japan Foundation.',
      photo_url: '/assets/yayasan/posters/smpsq-falah-aisyah.jpg',
      cert_name: 'sk-beasiswa-hoshizora-2026.pdf',
      status: 'Published',
      members: [26, 27],
      mentors: [{ teacher_id: 3, pct: 50 }, { teacher_id: 1, pct: 50 }],
    },
    {
      no: 'ALM-2026-0023',
      title: 'Jambore Nasional XII — Buperta Cibubur 2026',
      unit_id: 2,
      class_snapshot: 'VIII SMP SQ',
      category_id: 11,
      level_id: 4,
      organizer: 'Kwartir Nasional Gerakan Pramuka',
      event_date: '2026-08-20',
      type: 'Individu',
      rank: 'Peserta Terbaik',
      description: 'Laudza Alganiza Arifin mewakili daerah sebagai peserta resmi Jambore Nasional XII di Cibubur, Jakarta Timur, 13–20 Agustus 2026.',
      photo_url: '/assets/yayasan/posters/smpsq-laudza-alganiza.jpg',
      cert_name: 'piagam-jamnas-xii-laudza.pdf',
      status: 'Published',
      members: [28],
      mentors: [{ teacher_id: 3, pct: 100 }],
    },
    {
      no: 'ALM-2026-0024',
      title: 'PENTAS PAI Kabupaten Tulang Bawang 2026 — Lomba Solo Song',
      unit_id: 2,
      class_snapshot: 'VIII SMP SQ',
      category_id: 9,
      level_id: 2,
      organizer: 'PENTAS PAI Kab. Tulang Bawang 2026',
      event_date: '2026-08-14',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Anisah Aufa Fitria Ritonga meraih Juara 1 Lomba Solo Song PENTAS PAI Kabupaten Tulang Bawang Tahun 2026 (sebelumnya Juara 1 Kecamatan).',
      photo_url: '/assets/yayasan/posters/smpsq-anisah-aufa.jpg',
      cert_name: 'piagam-solosong-anisah.pdf',
      status: 'Published',
      members: [29],
      mentors: [{ teacher_id: 6, pct: 100 }],
    },
    {
      no: 'ALM-2026-0025',
      title: 'O2SN Kabupaten Tulang Bawang — Pencak Silat Putri',
      unit_id: 2,
      class_snapshot: 'VIII SMP SQ',
      category_id: 8,
      level_id: 2,
      organizer: 'O2SN Kabupaten Tulang Bawang',
      event_date: '2026-03-21',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Salsabila Nur Amelia meraih Juara 3 cabang Pencak Silat pada O2SN tingkat Kabupaten.',
      photo_url: '/assets/yayasan/campus/lapangan-olahraga.jpg',
      cert_name: 'piagam-o2sn-salsabila.pdf',
      status: 'Published',
      members: [30],
      mentors: [{ teacher_id: 3, pct: 100 }],
    },
    {
      no: 'ALM-2026-0026',
      title: 'PENTAS PAI Kecamatan 2026 — Pidato Islami',
      unit_id: 2,
      class_snapshot: 'VIII SMP SQ',
      category_id: 7,
      level_id: 1,
      organizer: 'PENTAS PAI Kec. Banjar Agung',
      event_date: '2026-07-22',
      type: 'Individu',
      rank: 'Juara 2',
      description: 'Tara Aprilia meraih Juara 2 cabang Pidato Islami PENTAS PAI Kecamatan Tahun 2026.',
      photo_url: '/assets/yayasan/campus/upacara-bendera.jpg',
      cert_name: 'piagam-pidato-tara.pdf',
      status: 'Draft',
      members: [31],
      mentors: [{ teacher_id: 6, pct: 100 }],
    },
    {
      no: 'ALM-2026-0027',
      title: 'PENTAS PAI Kecamatan 2026 — Musabaqah Tilawatil Quran (MTQ)',
      unit_id: 2,
      class_snapshot: 'VIII SMP SQ',
      category_id: 6,
      level_id: 1,
      organizer: 'PENTAS PAI Kec. Banjar Agung',
      event_date: '2026-07-22',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Abdul Aziz meraih Juara 3 cabang MTQ PENTAS PAI Kecamatan Tahun 2026.',
      photo_url: '/assets/yayasan/campus/masjid-al-iman.jpg',
      cert_name: null,
      status: 'Submitted',
      members: [32],
      mentors: [{ teacher_id: 6, pct: 100 }],
    },
    {
      no: 'ALM-2026-0028',
      title: 'Lomba Inovasi Pembelajaran Guru PAI — PENTAS PAI Kab. Tulang Bawang 2026',
      unit_id: 2,
      class_snapshot: 'Pendidik · PAI',
      category_id: 1,
      level_id: 2,
      organizer: 'PENTAS PAI Kab. Tulang Bawang 2026',
      event_date: '2026-08-14',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Penghargaan pendidik: M. Alfan Miftahul Fauzi, M.Pd. meraih Juara 3 Lomba Inovasi Pembelajaran Guru PAI tingkat Kabupaten Tulang Bawang Tahun 2026.',
      photo_url: '/assets/yayasan/posters/smpsq-alfan-fauzi.jpg',
      cert_name: 'piagam-inovasi-guru-alfan.pdf',
      status: 'Published',
      members: [20],
      mentors: [{ teacher_id: 6, pct: 100 }],
    },

    // ---- MTs Al-Iman IBS Secondary (Official PDF page 17) ----
    {
      no: 'ALM-2026-0029',
      title: 'Kejuaraan Pencak Silat Piala Rektor III Universitas Lampung — Tanding Remaja',
      unit_id: 3,
      class_snapshot: 'Year 8 Secondary',
      category_id: 8,
      level_id: 3,
      organizer: 'Universitas Lampung (Piala Rektor III)',
      event_date: '2026-05-09',
      type: 'Individu',
      rank: 'Juara 2',
      description: 'Rafia Hafiza (Year 8 Secondary) meraih Medali Perak kategori Tanding Remaja pada Kejuaraan Pencak Silat Piala Rektor III Universitas Lampung.',
      photo_url: '/assets/yayasan/posters/mts-rafia-hafiza.jpg',
      cert_name: 'piagam-unila-rafia-hafiza.pdf',
      status: 'Published',
      members: [33],
      mentors: [{ teacher_id: 4, pct: 100 }],
    },
    {
      no: 'ALM-2026-0030',
      title: 'Kejuaraan Pencak Silat Piala Rektor III Universitas Lampung — Tanding Remaja',
      unit_id: 3,
      class_snapshot: 'Year 9 Secondary',
      category_id: 8,
      level_id: 3,
      organizer: 'Universitas Lampung (Piala Rektor III)',
      event_date: '2026-05-09',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Melia Sari (Year 9 Secondary) meraih Medali Perunggu kategori Tanding Remaja pada Kejuaraan Pencak Silat Piala Rektor III Universitas Lampung.',
      photo_url: '/assets/yayasan/posters/mts-melia-sari.jpg',
      cert_name: 'piagam-unila-melia-sari.pdf',
      status: 'Published',
      members: [34],
      mentors: [{ teacher_id: 4, pct: 100 }],
    },
    {
      no: 'ALM-2026-0031',
      title: 'Kejuaraan Pencak Silat Piala Rektor III Universitas Lampung — Tanding Remaja',
      unit_id: 3,
      class_snapshot: 'Year 9 Secondary',
      category_id: 8,
      level_id: 3,
      organizer: 'Universitas Lampung (Piala Rektor III)',
      event_date: '2026-05-09',
      type: 'Individu',
      rank: 'Juara 3',
      description: 'Imel Natasya (Year 9 Secondary) meraih Medali Perunggu kategori Tanding Remaja pada Kejuaraan Pencak Silat Piala Rektor III Universitas Lampung.',
      photo_url: '/assets/yayasan/posters/mts-imel-natasya.jpg',
      cert_name: 'piagam-unila-imel-natasya.pdf',
      status: 'Published',
      members: [35],
      mentors: [{ teacher_id: 4, pct: 100 }],
    },
    {
      no: 'ALM-2025-0032',
      title: 'Juara 1 Futsal Antarsekolah SMAIT Cendikia 2024/2025',
      unit_id: 3,
      class_snapshot: 'Tim Futsal MTs',
      category_id: 8,
      level_id: 2,
      organizer: 'SMAIT Cendikia',
      event_date: '2025-02-16',
      type: 'Kelompok',
      rank: 'Juara 1',
      description: 'Tim Futsal MTs Al-Iman IBS Secondary meraih Juara 1 pada turnamen antarsekolah SMAIT Cendikia Tahun Pelajaran 2024/2025.',
      photo_url: '/assets/yayasan/campus/lapangan-olahraga.jpg',
      cert_name: 'piagam-futsal-smait-2025.pdf',
      status: 'Published',
      members: [33, 34, 35],
      mentors: [{ teacher_id: 4, pct: 100 }],
    },
    {
      no: 'ALM-2026-0033',
      title: 'Juara 1 Adzan — Aliman Fair & Loka Jangkar 2026',
      unit_id: 3,
      class_snapshot: 'MTs Al-Iman IBS Secondary',
      category_id: 5,
      level_id: 2,
      organizer: 'Aliman Fair & Loka Jangkar 2026',
      event_date: '2026-09-18',
      type: 'Individu',
      rank: 'Juara 1',
      description: 'Perwakilan MTs Al-Iman IBS Secondary meraih Juara 1 cabang Adzan pada perhelatan Aliman Fair & Loka Jangkar Tahun 2026.',
      photo_url: '/assets/yayasan/campus/masjid-al-iman.jpg',
      cert_name: 'piagam-adzan-loka-jangkar.pdf',
      status: 'Unit Verified',
      members: [35],
      mentors: [{ teacher_id: 4, pct: 100 }],
    },

    // ---- Pondok Pesantren Al-Iman (Official PDF page 31–34) ----
    {
      no: 'ALM-2026-0034',
      title: "Program Khatam & Tahfidz Al-Qur'an Tahap 4 (Juz 28, 29, 30 & Bin-Nazhar)",
      unit_id: 4,
      class_snapshot: 'Madrasah Al-Quran · Tahap 4',
      category_id: 6,
      level_id: 2,
      organizer: "Madrasah Al-Qur'an Pondok Pesantren Al-Iman",
      event_date: '2026-10-12',
      type: 'Kelompok',
      rank: 'Peserta Terbaik',
      description: 'Santri mukim Pondok Pesantren Al-Iman menyelesaikan target pembelajaran Al-Qur\'an berjenjang Tahap 4 meliputi hafalan Juz 28, 29, 30 dan bin-nazhar.',
      photo_url: '/assets/yayasan/campus/asrama-pesantren.jpg',
      cert_name: 'syahadah-pondok-tahap4.pdf',
      status: 'Published',
      members: [36],
      mentors: [{ teacher_id: 5, pct: 60 }, { teacher_id: 1, pct: 40 }],
    },
    {
      no: 'ALM-2026-0035',
      title: 'Kajian Kitab Turats & Muhadharah Awaliyah Santri Putra',
      unit_id: 4,
      class_snapshot: 'Madrasah Diniyah · Awaliyah',
      category_id: 7,
      level_id: 1,
      organizer: 'Pondok Pesantren Al-Iman Linahdlatil Ulama',
      event_date: '2026-10-25',
      type: 'Kelompok',
      rank: 'Juara 1',
      description: 'Capaian pembinaan malam santri pada kajian kitab Fathul Qorib, Taqrib, dan latihan pidato muhadharah rutin.',
      photo_url: '/assets/yayasan/campus/masjid-al-iman.jpg',
      cert_name: null,
      status: 'Published',
      members: [37],
      mentors: [{ teacher_id: 1, pct: 50 }, { teacher_id: 5, pct: 50 }],
    },
  ];

  const achievements: StoredAchievement[] = rawAchievements.map((item, idx) => {
    const base = matrixMap(item.level_id, item.rank);
    const computed = item.type === 'Kelompok' ? Math.round(base * 0.85 * 100) / 100 : base;
    const id = idx + 1;
    return {
      id,
      achievement_no: item.no,
      title: item.title,
      unit_id: item.unit_id,
      class_snapshot: item.class_snapshot,
      category_id: item.category_id,
      level_id: item.level_id,
      organizer: item.organizer,
      event_date: item.event_date,
      participation_type: item.type,
      rank_label: item.rank,
      computed_points: computed,
      description: item.description,
      photo_url: item.photo_url,
      certificate_url: item.cert_name ? `/api/sample-certificate/${item.no}` : null,
      certificate_name: item.cert_name,
      status: item.status,
      rejection_reason: null,
      created_by: 6,
      verified_by: ['Unit Verified', 'Foundation Approved', 'Published'].includes(item.status) ? 2 : null,
      verified_at: ['Unit Verified', 'Foundation Approved', 'Published'].includes(item.status) ? `${item.event_date}T09:30:00.000Z` : null,
      approved_by: ['Foundation Approved', 'Published'].includes(item.status) ? 1 : null,
      approved_at: ['Foundation Approved', 'Published'].includes(item.status) ? `${item.event_date}T14:00:00.000Z` : null,
      published_at: item.status === 'Published' ? `${item.event_date}T15:30:00.000Z` : null,
      created_at: `${item.event_date}T08:00:00.000Z`,
      updated_at: `${item.event_date}T15:30:00.000Z`,
      member_ids: item.members,
      mentors: item.mentors.map((m) => ({
        teacher_id: m.teacher_id,
        contribution_pct: m.pct,
        mentor_points: Math.round(((computed * m.pct) / 100) * 100) / 100,
      })),
    };
  });

  const audit_logs: StoredAuditLog[] = [
    {
      id: 1,
      entity_type: 'settings',
      entity_id: null,
      entity_ref: 'COMPANY-PROFILE-PDF',
      action: 'Sinkronisasi Data Resmi',
      from_status: null,
      to_status: 'Published',
      actor_id: 1,
      actor_name: 'Fathu Sururi, S.H.I.',
      actor_role: 'admin_yayasan',
      notes: 'Mengimpor profil 4 unit resmi, nama kepala sekolah, 37 data siswa/alumni, 6 pimpinan/pendidik, dan 35 prestasi asli dari Company Profile PDF Yayasan Al-Iman.',
      created_at: '2026-10-28T08:30:00.000Z',
    },
    {
      id: 2,
      entity_type: 'achievement',
      entity_id: 1,
      entity_ref: 'ALM-2026-0001',
      action: 'Publikasi Resmi',
      from_status: 'Foundation Approved',
      to_status: 'Published',
      actor_id: 1,
      actor_name: 'Fathu Sururi, S.H.I.',
      actor_role: 'admin_yayasan',
      notes: 'Medali Emas Piala Presiden RI Open Karate Championship — Nadifa Cahya Putri (SMK Al-Iman IBS).',
      created_at: '2026-07-02T10:15:00.000Z',
    },
    {
      id: 3,
      entity_type: 'achievement',
      entity_id: 21,
      entity_ref: 'ALM-2026-0021',
      action: 'Verifikasi Unit',
      from_status: 'Submitted',
      to_status: 'Unit Verified',
      actor_id: 3,
      actor_name: 'H. Ali Munajat, Lc., M.Pd.',
      actor_role: 'kepala_unit',
      notes: 'Juara 3 O2SN Bulu Tangkis Provinsi Lampung — M. Bilal Al Ghozy telah diverifikasi.',
      created_at: '2026-07-14T11:20:00.000Z',
    },
    {
      id: 4,
      entity_type: 'achievement',
      entity_id: 29,
      entity_ref: 'ALM-2026-0029',
      action: 'Verifikasi Unit',
      from_status: 'Submitted',
      to_status: 'Unit Verified',
      actor_id: 4,
      actor_name: 'M. Rizki Syahrul Mubarok, S.Ag.',
      actor_role: 'kepala_unit',
      notes: 'Medali Perak Pencak Silat Piala Rektor III Unila — Rafia Hafiza terverifikasi MTs Al-Iman IBS Secondary.',
      created_at: '2026-05-12T09:45:00.000Z',
    },
    {
      id: 5,
      entity_type: 'achievement',
      entity_id: 16,
      entity_ref: 'ALM-2026-0016',
      action: 'Pengajuan Baru',
      from_status: 'Draft',
      to_status: 'Submitted',
      actor_id: 2,
      actor_name: 'Fajrul Islam, S.Pd., Gr., M.Pd.',
      actor_role: 'kepala_unit',
      notes: 'Mengajukan Harapan 2 Festival Bintang Vokalis Kabupaten (Zahrotul Zaskia NS.) untuk verifikasi.',
      created_at: '2026-09-06T08:40:00.000Z',
    },
  ];

  return {
    seed_version: SEED_VERSION,
    units,
    categories,
    levels,
    point_matrix: createSeedMatrix(),
    settings: {
      team_multiplier: 0.85,
      foundation_name: 'Yayasan Al-Iman Linahdlatil Ulama',
      foundation_address: 'Jl. Lintas Timur, Dwi Warga Tunggal Jaya, Kec. Banjar Agung, Kab. Tulang Bawang, Lampung 34682',
    },
    users,
    students,
    teachers,
    achievements,
    audit_logs,
    counters: {
      user: users.length,
      student: students.length,
      teacher: teachers.length,
      achievement: achievements.length,
      achievement_seq: achievements.length,
      audit: audit_logs.length,
    },
  };
}
