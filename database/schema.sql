-- =====================================================================
-- AAMS — Al-Iman Achievement Management System
-- Skema Database MySQL / MariaDB (Hostinger Production)
-- Database: u278872933_aams
-- Jalankan file ini di phpMyAdmin Hostinger sebelum menjalankan server.
-- Catatan:
-- 1. Akun admin pertama TIDAK dibuat di file SQL ini, melainkan otomatis
--    oleh server dari ADMIN_EMAIL & ADMIN_PASSWORD hanya jika tabel users kosong.
-- 2. Data awal 4 unit, kategori, tingkat, matriks poin, siswa, guru,
--    dan 35 prestasi resmi akan diisi satu kali otomatis oleh server saat
--    pertama kali terhubung (ditandai oleh system_settings: initial_seed_completed).
-- =====================================================================

CREATE TABLE IF NOT EXISTS educational_units (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  level_group VARCHAR(60) NOT NULL,
  head_name VARCHAR(120) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  npsn VARCHAR(30) DEFAULT '',
  nsm VARCHAR(30) DEFAULT '',
  accreditation VARCHAR(10) DEFAULT '',
  founded_year VARCHAR(10) DEFAULT '',
  phone VARCHAR(40) DEFAULT '',
  email VARCHAR(120) DEFAULT '',
  website VARCHAR(150) DEFAULT '',
  instagram VARCHAR(100) DEFAULT '',
  head_photo VARCHAR(255) DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  role ENUM('admin_yayasan', 'kepala_unit', 'guru_operator') NOT NULL,
  unit_id INT NULL,
  position VARCHAR(120) DEFAULT '',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_active (role, is_active),
  FOREIGN KEY (unit_id) REFERENCES educational_units(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nis VARCHAR(40) NOT NULL UNIQUE,
  nisn VARCHAR(40) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  gender ENUM('L', 'P') NOT NULL,
  unit_id INT NOT NULL,
  class_name VARCHAR(50) NOT NULL,
  entry_year INT NOT NULL,
  status ENUM('Aktif', 'Lulus', 'Pindah') NOT NULL DEFAULT 'Aktif',
  photo_url VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_students_unit_status (unit_id, status),
  FOREIGN KEY (unit_id) REFERENCES educational_units(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teachers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  unit_id INT NOT NULL,
  position VARCHAR(120) NOT NULL,
  employment_status ENUM('Tetap', 'Kontrak', 'Honorer') NOT NULL DEFAULT 'Tetap',
  photo_url VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_teachers_unit (unit_id),
  FOREIGN KEY (unit_id) REFERENCES educational_units(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS achievement_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  group_type ENUM('Akademik', 'Keagamaan', 'Non-Akademik', 'Vokasi') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS competition_levels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL,
  sort_order INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS point_matrix (
  id INT AUTO_INCREMENT PRIMARY KEY,
  level_id INT NOT NULL,
  rank_label VARCHAR(50) NOT NULL,
  base_points INT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_level_rank (level_id, rank_label),
  FOREIGN KEY (level_id) REFERENCES competition_levels(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  achievement_no VARCHAR(40) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  unit_id INT NOT NULL,
  class_snapshot VARCHAR(50) NOT NULL,
  category_id INT NOT NULL,
  level_id INT NOT NULL,
  organizer VARCHAR(160) NOT NULL,
  event_date DATE NOT NULL,
  participation_type ENUM('Individu', 'Kelompok') NOT NULL DEFAULT 'Individu',
  rank_label VARCHAR(50) NOT NULL,
  computed_points DECIMAL(8,2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  photo_url VARCHAR(255) NULL,
  certificate_url VARCHAR(255) NULL,
  certificate_name VARCHAR(200) NULL,
  status ENUM('Draft', 'Submitted', 'Unit Verified', 'Foundation Approved', 'Published', 'Rejected') NOT NULL DEFAULT 'Draft',
  rejection_reason TEXT NULL,
  created_by INT NULL,
  verified_by INT NULL,
  verified_at TIMESTAMP NULL,
  approved_by INT NULL,
  approved_at TIMESTAMP NULL,
  published_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ach_status_date (status, event_date),
  INDEX idx_ach_unit_level (unit_id, level_id),
  FOREIGN KEY (unit_id) REFERENCES educational_units(id) ON DELETE RESTRICT,
  FOREIGN KEY (category_id) REFERENCES achievement_categories(id) ON DELETE RESTRICT,
  FOREIGN KEY (level_id) REFERENCES competition_levels(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS achievement_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  achievement_id INT NOT NULL,
  student_id INT NOT NULL,
  UNIQUE KEY uq_ach_student (achievement_id, student_id),
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS achievement_mentors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  achievement_id INT NOT NULL,
  teacher_id INT NOT NULL,
  contribution_pct INT NOT NULL DEFAULT 100,
  mentor_points DECIMAL(8,2) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_ach_teacher (achievement_id, teacher_id),
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  entity_type VARCHAR(40) NOT NULL,
  entity_id INT NULL,
  entity_ref VARCHAR(60) DEFAULT '',
  action VARCHAR(80) NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NULL,
  actor_id INT NULL,
  actor_name VARCHAR(150) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  notes TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed 4 Unit Pendidikan Resmi Yayasan Al-Iman Linahdlatil Ulama (Company Profile PDF)
INSERT INTO educational_units (id, code, name, level_group, head_name, description, npsn, nsm, accreditation, founded_year, phone, email, website, instagram, head_photo) VALUES
  (1, 'SMK', 'SMK Al-Iman IBS', 'Kejuruan (SLTA)', 'Fajrul Islam, S.Pd., Gr., M.Pd.', 'SMKS Al-Iman 1 · 7 kompetensi keahlian dan program internasional Study in the World (32 negara).', '10809300', '', 'A', '1994', '(0726) 750919', 'smkaliman1@gmail.com', 'https://www.smkaliman1.sch.id', '@alimanibs', '/assets/yayasan/leaders/fajrul-islam.jpg'),
  (2, 'SMP-SQ', 'SMP Sains Qur''an Al-Iman', 'Sekolah Qur''an (SLTP)', 'H. Ali Munajat, Lc., M.Pd.', 'Perpaduan Al-Qur''an, sains dan riset, serta Active English Program (178 siswa).', '70043092', '', 'A', '2022', '0821-8708-0729', 'smpsainsquranaliman@gmail.com', '', '@smpsqaliman', '/assets/yayasan/leaders/ali-munajat.jpg'),
  (3, 'MTS', 'MTs Al-Iman IBS Secondary', 'Madrasah (SLTP)', 'M. Rizki Syahrul Mubarok, S.Ag.', 'Integrated Boarding School dengan pengayaan kurikulum Cambridge dan jejaring 5 negara.', '10816680', '121218050005', 'B', '1996', '0858-3870-2874', '', 'https://www.alimanibss.sch.id', '@alimanibs_secondary', '/assets/yayasan/leaders/rizki-syahrul.jpg'),
  (4, 'PP', 'Pondok Pesantren Al-Iman', 'Kepesantrenan', 'Iis Futuhiyatul Istiqomah, M.Pd.', 'Madrasah Diniyah (Ibtidaiyah & Awaliyah), Madrasah Al-Qur''an, tahfidz, dan kajian kitab turats.', '', '', '', '1990', '0851-8143-3887', '', '', '@ppm.alimanlampung', '/assets/yayasan/leaders/iis-futuhiyatul.jpg')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  head_name = VALUES(head_name),
  description = VALUES(description),
  npsn = VALUES(npsn),
  nsm = VALUES(nsm),
  accreditation = VALUES(accreditation),
  founded_year = VALUES(founded_year),
  phone = VALUES(phone),
  email = VALUES(email),
  website = VALUES(website),
  instagram = VALUES(instagram),
  head_photo = VALUES(head_photo);

INSERT IGNORE INTO achievement_categories (id, name, group_type) VALUES
  (1, 'Akademik', 'Akademik'),
  (2, 'Sains dan Teknologi', 'Akademik'),
  (3, 'Matematika', 'Akademik'),
  (4, 'Bahasa', 'Akademik'),
  (5, 'Keagamaan', 'Keagamaan'),
  (6, 'Tahfidz Al-Quran', 'Keagamaan'),
  (7, 'Dakwah dan Pidato', 'Keagamaan'),
  (8, 'Olahraga', 'Non-Akademik'),
  (9, 'Seni dan Budaya', 'Non-Akademik'),
  (10, 'Kewirausahaan', 'Vokasi'),
  (11, 'Kepemimpinan', 'Non-Akademik'),
  (12, 'Keterampilan Vokasi', 'Vokasi'),
  (13, 'Organisasi dan Sosial', 'Non-Akademik'),
  (14, 'Kategori Lainnya', 'Non-Akademik');

INSERT IGNORE INTO competition_levels (id, code, name, sort_order) VALUES
  (1, 'kecamatan', 'Kecamatan', 1),
  (2, 'kabupaten', 'Kabupaten/Kota', 2),
  (3, 'provinsi', 'Provinsi', 3),
  (4, 'nasional', 'Nasional', 4),
  (5, 'internasional', 'Internasional', 5);

INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES
  ('team_multiplier', '0.85'),
  ('foundation_name', 'Yayasan Al-Iman Linahdlatil Ulama'),
  ('foundation_address', 'Jl. Lintas Timur, Dwi Warga Tunggal Jaya, Kec. Banjar Agung, Kab. Tulang Bawang, Lampung 34682');
