import fs from 'fs';
import path from 'path';
import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  Achievement,
  AchievementCategory,
  AchievementStatus,
  AuditLog,
  CompetitionLevel,
  DashboardSummary,
  EducationalUnit,
  EmploymentStatus,
  Gender,
  MentorLeaderboardRow,
  OFFICIAL_STATUSES,
  ParticipationType,
  PointMatrixEntry,
  RankLabel,
  Student,
  StudentLeaderboardRow,
  StudentStatus,
  SystemSettings,
  Teacher,
  UnitLeaderboardRow,
  UserPublic,
  UserRole,
} from '../src/shared/types.js';
import { hashPassword, verifyPassword } from './auth.js';
import {
  PreviewDatabase,
  SEED_VERSION,
  StoredAchievement,
  StoredAuditLog,
  StoredStudent,
  StoredTeacher,
  StoredUser,
  buildSeedDatabase,
} from './seedData.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'preview-db.json');

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const UNIT_PHOTOS: Record<string, string> = {
  SMK: '/assets/yayasan/leaders/fajrul-islam.jpg',
  'SMP-SQ': '/assets/yayasan/leaders/ali-munajat.jpg',
  MTS: '/assets/yayasan/leaders/rizki-syahrul.jpg',
  PP: '/assets/yayasan/leaders/iis-futuhiyatul.jpg',
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toDateStr(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(val);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
}

function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  const s = String(val);
  return s || null;
}

function toMysqlTimestamp(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

function mapUnitRow(r: RowDataPacket): EducationalUnit {
  const code = String(r.code);
  return {
    id: Number(r.id),
    code,
    name: String(r.name),
    level_group: String(r.level_group),
    head_name: String(r.head_name),
    description: String(r.description || ''),
    npsn: r.npsn ? String(r.npsn) : undefined,
    nsm: r.nsm ? String(r.nsm) : undefined,
    accreditation: r.accreditation ? String(r.accreditation) : undefined,
    founded_year: r.founded_year ? String(r.founded_year) : undefined,
    phone: r.phone ? String(r.phone) : undefined,
    email: r.email ? String(r.email) : undefined,
    website: r.website ? String(r.website) : undefined,
    instagram: r.instagram ? String(r.instagram) : undefined,
    head_photo: r.head_photo ? String(r.head_photo) : UNIT_PHOTOS[code],
  };
}

function mapUserRow(r: RowDataPacket): StoredUser {
  return {
    id: Number(r.id),
    email: String(r.email),
    password_hash: String(r.password_hash),
    full_name: String(r.full_name),
    role: r.role as UserRole,
    unit_id: r.unit_id === null || r.unit_id === undefined ? null : Number(r.unit_id),
    position: String(r.position || ''),
    is_active: Boolean(r.is_active),
  };
}

function mapStudentRow(r: RowDataPacket): StoredStudent {
  return {
    id: Number(r.id),
    nis: String(r.nis),
    nisn: String(r.nisn),
    full_name: String(r.full_name),
    gender: r.gender as Gender,
    unit_id: Number(r.unit_id),
    class_name: String(r.class_name),
    entry_year: Number(r.entry_year),
    status: r.status as StudentStatus,
    photo_url: r.photo_url ? String(r.photo_url) : null,
  };
}

function mapTeacherRow(r: RowDataPacket): StoredTeacher {
  return {
    id: Number(r.id),
    employee_id: String(r.employee_id),
    full_name: String(r.full_name),
    unit_id: Number(r.unit_id),
    position: String(r.position),
    employment_status: r.employment_status as EmploymentStatus,
    photo_url: r.photo_url ? String(r.photo_url) : null,
  };
}

function isSimpleEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

class AamsRepository {
  private pool: Pool | null = null;
  private mode: 'mysql' | 'preview' = 'preview';
  private db: PreviewDatabase | null = null;
  private initialized = false;

  public getMode(): 'mysql' | 'preview' {
    return this.mode;
  }

  public isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  public isCloudRunEnvironment(): boolean {
    return Boolean(process.env.K_SERVICE && process.env.K_REVISION);
  }

  public hasEnvAdminConfigured(): boolean {
    return Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
  }

  public async init(): Promise<void> {
    if (this.initialized) return;

    const isProd = this.isProduction();
    const isCloudRun = this.isCloudRunEnvironment();
    const host = process.env.DB_HOST?.trim();
    const database = process.env.DB_NAME?.trim();
    const user = process.env.DB_USER?.trim();
    const password = process.env.DB_PASSWORD ?? '';
    const port = Number(process.env.DB_PORT || 3306);
    const hasAnyMysqlEnv = Boolean(host || database || user);

    // Di produksi Hostinger (atau Cloud Run jika variabel MySQL / REQUIRE_MYSQL diatur),
    // MySQL wajib tersedia — hentikan server jika gagal terhubung.
    const requireMysqlStrict =
      isProd && (!isCloudRun || hasAnyMysqlEnv || process.env.REQUIRE_MYSQL === 'true');

    if (requireMysqlStrict) {
      if (!host || !database || !user) {
        throw new Error(
          'Konfigurasi MySQL produksi belum lengkap. Pastikan DB_HOST, DB_NAME, DB_USER, dan DB_PASSWORD telah diatur di environment.'
        );
      }
      if (!Number.isInteger(port) || port <= 0 || port > 65535) {
        throw new Error('DB_PORT tidak valid. Gunakan angka port antara 1–65535 (biasanya 3306).');
      }
      await this.connectAndInitMysql({ host, port, database, user, password });
      this.mode = 'mysql';
      this.db = null;
      this.initialized = true;
      return;
    }

    // Mode non-produksi (development lokal) atau Cloud Run tanpa konfigurasi MySQL
    if (host && database && user) {
      try {
        await this.connectAndInitMysql({ host, port, database, user, password });
        this.mode = 'mysql';
        this.db = null;
        this.initialized = true;
        return;
      } catch (err) {
        console.warn(
          '[AAMS] Koneksi MySQL development belum tersedia, menggunakan penyimpanan preview lokal:',
          (err as Error).message
        );
        if (this.pool) {
          await this.pool.end().catch(() => {});
          this.pool = null;
        }
      }
    } else if (isProd && isCloudRun) {
      console.warn(
        '[AAMS] Cloud Run berjalan tanpa konfigurasi MySQL (DB_HOST/DB_NAME/DB_USER). Mengaktifkan mode preview agar galeri publik dapat diakses dan health check berhasil. Untuk produksi Hostinger, atur seluruh variabel MySQL.'
      );
    }

    this.mode = 'preview';
    this.db = this.loadPreviewDb();
    await this.ensureInitialAdminPreview();
    this.initialized = true;
  }

  private async connectAndInitMysql(cfg: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  }): Promise<void> {
    this.pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      timezone: 'Z',
    });

    await this.pool.query('SELECT 1');

    // Verifikasi tabel inti sudah ada dari database/schema.sql
    const requiredTables = [
      'educational_units',
      'users',
      'students',
      'teachers',
      'achievement_categories',
      'competition_levels',
      'point_matrix',
      'system_settings',
      'achievements',
      'achievement_members',
      'achievement_mentors',
      'audit_logs',
    ];
    const placeholders = requiredTables.map(() => '?').join(',');
    const [existing] = await this.pool.execute<RowDataPacket[]>(
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${placeholders})`,
      [cfg.database, ...requiredTables]
    );
    const foundNames = new Set(existing.map((r) => String(r.TABLE_NAME)));
    const missing = requiredTables.filter((t) => !foundNames.has(t));
    if (missing.length > 0) {
      throw new Error(
        `Tabel MySQL belum lengkap (${missing.join(', ')}). Impor database/schema.sql melalui phpMyAdmin terlebih dahulu.`
      );
    }

    await this.seedMysqlOnce();
    await this.ensureInitialAdminMysql();
  }

  private async seedMysqlOnce(): Promise<void> {
    if (!this.pool) return;

    const [flagRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT setting_value FROM system_settings WHERE setting_key = 'initial_seed_completed' LIMIT 1`
    );
    if (flagRows.length > 0 && flagRows[0].setting_value === '1') {
      return;
    }

    const seed = buildSeedDatabase();
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      // Re-check inside transaction
      const [recheck] = await conn.execute<RowDataPacket[]>(
        `SELECT setting_value FROM system_settings WHERE setting_key = 'initial_seed_completed' LIMIT 1`
      );
      if (recheck.length > 0 && recheck[0].setting_value === '1') {
        await conn.commit();
        return;
      }

      for (const u of seed.units) {
        await conn.execute(
          `INSERT INTO educational_units (id, code, name, level_group, head_name, description, npsn, nsm, accreditation, founded_year, phone, email, website, instagram, head_photo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
             head_photo = VALUES(head_photo)`,
          [
            u.id,
            u.code,
            u.name,
            u.level_group,
            u.head_name,
            u.description,
            u.npsn || '',
            u.nsm || '',
            u.accreditation || '',
            u.founded_year || '',
            u.phone || '',
            u.email || '',
            u.website || '',
            u.instagram || '',
            u.head_photo || '',
          ]
        );
      }

      for (const c of seed.categories) {
        await conn.execute(
          `INSERT IGNORE INTO achievement_categories (id, name, group_type) VALUES (?, ?, ?)`,
          [c.id, c.name, c.group_type]
        );
      }

      for (const l of seed.levels) {
        await conn.execute(
          `INSERT IGNORE INTO competition_levels (id, code, name, sort_order) VALUES (?, ?, ?, ?)`,
          [l.id, l.code, l.name, l.sort_order]
        );
      }

      for (const m of seed.point_matrix) {
        await conn.execute(
          `INSERT IGNORE INTO point_matrix (level_id, rank_label, base_points) VALUES (?, ?, ?)`,
          [m.level_id, m.rank_label, m.base_points]
        );
      }

      await conn.execute(
        `INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (?, ?), (?, ?), (?, ?)`,
        [
          'team_multiplier',
          String(seed.settings.team_multiplier),
          'foundation_name',
          seed.settings.foundation_name,
          'foundation_address',
          seed.settings.foundation_address,
        ]
      );

      // Pindahkan data awal siswa, guru, prestasi & audit satu kali saja jika tabel prestasi masih kosong
      const [[achCountRow]] = await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM achievements`);
      const [[stuCountRow]] = await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM students`);
      const [[teaCountRow]] = await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM teachers`);

      if (Number(stuCountRow.cnt) === 0) {
        for (const s of seed.students) {
          await conn.execute(
            `INSERT IGNORE INTO students (id, nis, nisn, full_name, gender, unit_id, class_name, entry_year, status, photo_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [s.id, s.nis, s.nisn, s.full_name, s.gender, s.unit_id, s.class_name, s.entry_year, s.status, s.photo_url]
          );
        }
      }

      if (Number(teaCountRow.cnt) === 0) {
        for (const t of seed.teachers) {
          await conn.execute(
            `INSERT IGNORE INTO teachers (id, employee_id, full_name, unit_id, position, employment_status, photo_url)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [t.id, t.employee_id, t.full_name, t.unit_id, t.position, t.employment_status, t.photo_url]
          );
        }
      }

      if (Number(achCountRow.cnt) === 0 && Number(stuCountRow.cnt) === 0 && Number(teaCountRow.cnt) === 0) {
        for (const a of seed.achievements) {
          await conn.execute(
            `INSERT IGNORE INTO achievements
              (id, achievement_no, title, unit_id, class_snapshot, category_id, level_id, organizer, event_date, participation_type, rank_label, computed_points, description, photo_url, certificate_url, certificate_name, status, rejection_reason, created_by, verified_by, verified_at, approved_by, approved_at, published_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, NULL, ?, ?, ?, ?)`,
            [
              a.id,
              a.achievement_no,
              a.title,
              a.unit_id,
              a.class_snapshot,
              a.category_id,
              a.level_id,
              a.organizer,
              a.event_date,
              a.participation_type,
              a.rank_label,
              a.computed_points,
              a.description,
              a.photo_url,
              a.certificate_url,
              a.certificate_name,
              a.status,
              a.rejection_reason,
              toMysqlTimestamp(a.verified_at),
              toMysqlTimestamp(a.approved_at),
              toMysqlTimestamp(a.published_at),
              toMysqlTimestamp(a.created_at),
              toMysqlTimestamp(a.updated_at),
            ]
          );

          for (const studentId of a.member_ids) {
            await conn.execute(
              `INSERT IGNORE INTO achievement_members (achievement_id, student_id) VALUES (?, ?)`,
              [a.id, studentId]
            );
          }

          for (const m of a.mentors) {
            await conn.execute(
              `INSERT IGNORE INTO achievement_mentors (achievement_id, teacher_id, contribution_pct, mentor_points)
               VALUES (?, ?, ?, ?)`,
              [a.id, m.teacher_id, m.contribution_pct, m.mentor_points]
            );
          }
        }

        const [[auditCountRow]] = await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM audit_logs`);
        if (Number(auditCountRow.cnt) === 0) {
          for (const log of seed.audit_logs) {
            await conn.execute(
              `INSERT INTO audit_logs (entity_type, entity_id, entity_ref, action, from_status, to_status, actor_id, actor_name, actor_role, notes, created_at)
               VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
              [
                log.entity_type,
                log.entity_id,
                log.entity_ref,
                log.action,
                log.from_status,
                log.to_status,
                log.actor_name,
                log.actor_role,
                log.notes,
                toMysqlTimestamp(log.created_at),
              ]
            );
          }
        }
      }

      await conn.execute(
        `INSERT INTO system_settings (setting_key, setting_value) VALUES ('initial_seed_completed', '1')
         ON DUPLICATE KEY UPDATE setting_value = '1'`
      );

      await conn.commit();
      console.log('[AAMS] Migrasi data awal ke MySQL selesai (satu kali).');
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  private async ensureInitialAdminMysql(): Promise<void> {
    if (!this.pool) return;
    const [[row]] = await this.pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM users`);
    if (Number(row.cnt) > 0) return;

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
    const password = process.env.ADMIN_PASSWORD || '';
    const fullName = process.env.ADMIN_NAME?.trim() || 'Admin Yayasan Al-Iman';

    if (!email || !password) {
      console.warn(
        '[AAMS] Tabel users masih kosong. Atur ADMIN_EMAIL dan ADMIN_PASSWORD (min. 8 karakter) di environment lalu restart server untuk membuat admin pertama.'
      );
      return;
    }
    if (!isSimpleEmail(email)) {
      throw new Error('Format ADMIN_EMAIL tidak valid.');
    }
    if (password.length < 8) {
      throw new Error('ADMIN_PASSWORD minimal 8 karakter.');
    }

    const hash = hashPassword(password);
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO users (email, password_hash, full_name, role, unit_id, position, is_active)
       VALUES (?, ?, ?, 'admin_yayasan', NULL, 'Administrator Yayasan', 1)`,
      [email, hash, fullName]
    );
    await this.pool.execute(
      `INSERT INTO audit_logs (entity_type, entity_id, entity_ref, action, from_status, to_status, actor_id, actor_name, actor_role, notes)
       VALUES ('user', ?, ?, 'Inisialisasi Admin Pertama', NULL, 'Aktif', NULL, 'Sistem AAMS', 'admin_yayasan', ?)`,
      [result.insertId, email, `Akun admin pertama (${email}) dibuat dari konfigurasi environment.`]
    );
    console.log(`[AAMS] Akun admin pertama berhasil dibuat untuk ${email}.`);
  }

  private async ensureInitialAdminPreview(): Promise<void> {
    if (!this.db) return;
    if (this.db.users.length > 0) return;

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
    const password = process.env.ADMIN_PASSWORD || '';
    const fullName = process.env.ADMIN_NAME?.trim() || 'Admin Yayasan Al-Iman';

    if (!email || !password) {
      console.warn(
        '[AAMS] Mode preview: belum ada pengguna. Atur ADMIN_EMAIL dan ADMIN_PASSWORD atau gunakan form aktivasi admin pertama di halaman login preview.'
      );
      return;
    }
    if (!isSimpleEmail(email) || password.length < 8) {
      console.warn('[AAMS] ADMIN_EMAIL tidak valid atau ADMIN_PASSWORD kurang dari 8 karakter.');
      return;
    }

    const id = ++this.db.counters.user;
    this.db.users.push({
      id,
      email,
      password_hash: hashPassword(password),
      full_name: fullName,
      role: 'admin_yayasan',
      unit_id: null,
      position: 'Administrator Yayasan',
      is_active: true,
    });
    this.savePreviewDb();
    console.log(`[AAMS] Akun admin pertama (preview) dibuat untuk ${email}.`);
  }

  private loadPreviewDb(): PreviewDatabase {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw) as PreviewDatabase;
        if (
          parsed &&
          parsed.seed_version === SEED_VERSION &&
          Array.isArray(parsed.units) &&
          Array.isArray(parsed.achievements) &&
          Array.isArray(parsed.users)
        ) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if unreadable
    }
    const seeded = buildSeedDatabase();
    this.savePreviewDb(seeded);
    return seeded;
  }

  private savePreviewDb(data: PreviewDatabase = this.db!): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.warn('[AAMS] Gagal menyimpan preview-db.json:', (err as Error).message);
    }
  }

  // ---- Internal MySQL Bulk Snapshot Readers (Always fresh from MySQL) ----
  private async loadMysqlReferenceData(conn: Pool | PoolConnection = this.pool!) {
    const [unitRows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, code, name, level_group, head_name, description, npsn, nsm, accreditation, founded_year, phone, email, website, instagram, head_photo
       FROM educational_units ORDER BY id`
    );
    const [catRows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, name, group_type FROM achievement_categories ORDER BY id`
    );
    const [lvlRows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, code, name, sort_order FROM competition_levels ORDER BY sort_order`
    );
    const [matrixRows] = await conn.execute<RowDataPacket[]>(
      `SELECT level_id, rank_label, base_points FROM point_matrix ORDER BY level_id, rank_label`
    );
    const [settingRows] = await conn.execute<RowDataPacket[]>(
      `SELECT setting_key, setting_value FROM system_settings`
    );

    const settings: SystemSettings = {
      team_multiplier: 0.85,
      foundation_name: 'Yayasan Al-Iman Linahdlatil Ulama',
      foundation_address: 'Jl. Lintas Timur, Dwi Warga Tunggal Jaya, Kec. Banjar Agung, Kab. Tulang Bawang, Lampung 34682',
    };
    for (const s of settingRows) {
      if (s.setting_key === 'team_multiplier') {
        const val = Number(s.setting_value);
        if (!Number.isNaN(val) && val > 0 && val <= 2) settings.team_multiplier = val;
      } else if (s.setting_key === 'foundation_name') {
        settings.foundation_name = String(s.setting_value);
      } else if (s.setting_key === 'foundation_address') {
        settings.foundation_address = String(s.setting_value);
      }
    }

    return {
      units: unitRows.map(mapUnitRow),
      categories: catRows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        group_type: r.group_type as AchievementCategory['group_type'],
      })),
      levels: lvlRows.map((r) => ({
        id: Number(r.id),
        code: r.code as CompetitionLevel['code'],
        name: String(r.name),
        sort_order: Number(r.sort_order),
      })),
      point_matrix: matrixRows.map((r) => ({
        level_id: Number(r.level_id),
        rank_label: r.rank_label as RankLabel,
        base_points: Number(r.base_points),
      })),
      settings,
    };
  }

  private async loadMysqlFullAchievements(
    filters: {
      q?: string;
      unit_id?: number;
      category_id?: number;
      level_id?: number;
      status?: string;
      year?: string;
      publishedOnly?: boolean;
      id?: number;
      achievement_no?: string;
    } = {},
    conn: Pool | PoolConnection = this.pool!
  ): Promise<Achievement[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filters.id) {
      clauses.push('a.id = ?');
      params.push(filters.id);
    }
    if (filters.achievement_no) {
      clauses.push('a.achievement_no = ?');
      params.push(filters.achievement_no);
    }
    if (filters.publishedOnly) {
      clauses.push(`a.status = 'Published'`);
    }
    if (filters.unit_id) {
      clauses.push('a.unit_id = ?');
      params.push(filters.unit_id);
    }
    if (filters.category_id) {
      clauses.push('a.category_id = ?');
      params.push(filters.category_id);
    }
    if (filters.level_id) {
      clauses.push('a.level_id = ?');
      params.push(filters.level_id);
    }
    if (filters.status) {
      clauses.push('a.status = ?');
      params.push(filters.status);
    }
    if (filters.year) {
      clauses.push('YEAR(a.event_date) = ?');
      params.push(Number(filters.year));
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT a.*, u.name AS unit_name, c.name AS category_name, l.code AS level_code, l.name AS level_name
       FROM achievements a
       JOIN educational_units u ON u.id = a.unit_id
       JOIN achievement_categories c ON c.id = a.category_id
       JOIN competition_levels l ON l.id = a.level_id
       ${where}
       ORDER BY a.event_date DESC, a.id DESC`,
      params as never[]
    );

    if (rows.length === 0) return [];
    const ids = rows.map((r) => Number(r.id));
    const idPlaceholders = ids.map(() => '?').join(',');

    const [memberRows] = await conn.execute<RowDataPacket[]>(
      `SELECT am.achievement_id, am.student_id, s.full_name AS student_name, s.nis, s.class_name
       FROM achievement_members am
       JOIN students s ON s.id = am.student_id
       WHERE am.achievement_id IN (${idPlaceholders})`,
      ids
    );
    const [mentorRows] = await conn.execute<RowDataPacket[]>(
      `SELECT mt.achievement_id, mt.teacher_id, t.full_name AS teacher_name, t.employee_id, mt.contribution_pct, mt.mentor_points
       FROM achievement_mentors mt
       JOIN teachers t ON t.id = mt.teacher_id
       WHERE mt.achievement_id IN (${idPlaceholders})`,
      ids
    );

    const membersByAch = new Map<number, Achievement['members']>();
    for (const m of memberRows) {
      const aid = Number(m.achievement_id);
      const list = membersByAch.get(aid) ?? [];
      list.push({
        student_id: Number(m.student_id),
        student_name: String(m.student_name),
        nis: String(m.nis),
        class_name: String(m.class_name),
      });
      membersByAch.set(aid, list);
    }

    const mentorsByAch = new Map<number, Achievement['mentors']>();
    for (const m of mentorRows) {
      const aid = Number(m.achievement_id);
      const list = mentorsByAch.get(aid) ?? [];
      list.push({
        teacher_id: Number(m.teacher_id),
        teacher_name: String(m.teacher_name),
        employee_id: String(m.employee_id),
        contribution_pct: Number(m.contribution_pct),
        mentor_points: Number(m.mentor_points),
      });
      mentorsByAch.set(aid, list);
    }

    const q = filters.q?.trim().toLowerCase() || '';
    const mapped: Achievement[] = rows.map((r) => {
      const id = Number(r.id);
      return {
        id,
        achievement_no: String(r.achievement_no),
        title: String(r.title),
        unit_id: Number(r.unit_id),
        unit_name: String(r.unit_name),
        class_snapshot: String(r.class_snapshot),
        category_id: Number(r.category_id),
        category_name: String(r.category_name),
        level_id: Number(r.level_id),
        level_code: String(r.level_code),
        level_name: String(r.level_name),
        organizer: String(r.organizer),
        event_date: toDateStr(r.event_date),
        participation_type: r.participation_type as ParticipationType,
        rank_label: r.rank_label as RankLabel,
        computed_points: Number(r.computed_points),
        description: String(r.description),
        photo_url: r.photo_url ? String(r.photo_url) : null,
        certificate_url: r.certificate_url ? String(r.certificate_url) : null,
        certificate_name: r.certificate_name ? String(r.certificate_name) : null,
        status: r.status as AchievementStatus,
        rejection_reason: r.rejection_reason ? String(r.rejection_reason) : null,
        created_by: r.created_by === null ? null : Number(r.created_by),
        verified_by: r.verified_by === null ? null : Number(r.verified_by),
        verified_at: toIsoOrNull(r.verified_at),
        approved_by: r.approved_by === null ? null : Number(r.approved_by),
        approved_at: toIsoOrNull(r.approved_at),
        published_at: toIsoOrNull(r.published_at),
        created_at: toIsoOrNull(r.created_at) || new Date().toISOString(),
        updated_at: toIsoOrNull(r.updated_at) || new Date().toISOString(),
        members: membersByAch.get(id) ?? [],
        mentors: mentorsByAch.get(id) ?? [],
      };
    });

    if (!q) return mapped;
    return mapped.filter((a) => {
      const memberNames = a.members.map((m) => m.student_name ?? '').join(' ').toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.achievement_no.toLowerCase().includes(q) ||
        a.organizer.toLowerCase().includes(q) ||
        memberNames.includes(q)
      );
    });
  }

  private async insertAuditMysql(
    entry: Omit<StoredAuditLog, 'id' | 'created_at'>,
    conn: Pool | PoolConnection = this.pool!
  ): Promise<void> {
    await conn.execute(
      `INSERT INTO audit_logs (entity_type, entity_id, entity_ref, action, from_status, to_status, actor_id, actor_name, actor_role, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.entity_type,
        entry.entity_id,
        entry.entity_ref,
        entry.action,
        entry.from_status,
        entry.to_status,
        entry.actor_id,
        entry.actor_name,
        entry.actor_role,
        entry.notes,
      ]
    );
  }

  private addAuditPreview(entry: Omit<StoredAuditLog, 'id' | 'created_at'>): AuditLog {
    const id = ++this.db!.counters.audit;
    const log: StoredAuditLog = {
      id,
      ...entry,
      created_at: new Date().toISOString(),
    };
    this.db!.audit_logs.unshift(log);
    this.savePreviewDb();
    return log;
  }

  private async computePointsMysql(
    levelId: number,
    rankLabel: RankLabel,
    participationType: 'Individu' | 'Kelompok',
    conn: Pool | PoolConnection = this.pool!
  ): Promise<number> {
    const [mRows] = await conn.execute<RowDataPacket[]>(
      `SELECT base_points FROM point_matrix WHERE level_id = ? AND rank_label = ? LIMIT 1`,
      [levelId, rankLabel]
    );
    const base = mRows.length > 0 ? Number(mRows[0].base_points) : 0;
    if (participationType === 'Kelompok') {
      const [sRows] = await conn.execute<RowDataPacket[]>(
        `SELECT setting_value FROM system_settings WHERE setting_key = 'team_multiplier' LIMIT 1`
      );
      const mult = sRows.length > 0 ? Number(sRows[0].setting_value) : 0.85;
      return round2(base * (Number.isNaN(mult) || mult <= 0 ? 0.85 : mult));
    }
    return base;
  }

  private computeAchievementPointsPreview(
    levelId: number,
    rankLabel: RankLabel,
    participationType: 'Individu' | 'Kelompok'
  ): number {
    const found = this.db!.point_matrix.find(
      (m) => m.level_id === levelId && m.rank_label === rankLabel
    );
    const base = found ? found.base_points : 0;
    if (participationType === 'Kelompok') {
      return round2(base * this.db!.settings.team_multiplier);
    }
    return base;
  }

  // ---- Metadata ----
  public async getMeta() {
    if (this.mode === 'mysql' && this.pool) {
      const ref = await this.loadMysqlReferenceData();
      return { ...ref, data_source: 'mysql' as const };
    }
    return {
      units: this.db!.units,
      categories: this.db!.categories,
      levels: this.db!.levels,
      point_matrix: this.db!.point_matrix,
      settings: this.db!.settings,
      data_source: 'preview' as const,
    };
  }

  // ---- Users & Authentication ----
  public async countUsers(): Promise<number> {
    if (this.mode === 'mysql' && this.pool) {
      const [[row]] = await this.pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM users`);
      return Number(row.cnt);
    }
    return this.db!.users.length;
  }

  public async findUserByEmail(email: string): Promise<StoredUser | undefined> {
    const normalized = email.trim().toLowerCase();
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT id, email, password_hash, full_name, role, unit_id, position, is_active
         FROM users WHERE LOWER(email) = ? LIMIT 1`,
        [normalized]
      );
      return rows.length > 0 ? mapUserRow(rows[0]) : undefined;
    }
    return this.db!.users.find((u) => u.email.toLowerCase() === normalized);
  }

  public async findUserById(id: number): Promise<StoredUser | undefined> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT id, email, password_hash, full_name, role, unit_id, position, is_active
         FROM users WHERE id = ? LIMIT 1`,
        [id]
      );
      return rows.length > 0 ? mapUserRow(rows[0]) : undefined;
    }
    return this.db!.users.find((u) => u.id === id);
  }

  public async toPublicUser(user: StoredUser): Promise<UserPublic> {
    let unitName: string | null = null;
    if (user.unit_id) {
      if (this.mode === 'mysql' && this.pool) {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
          `SELECT name FROM educational_units WHERE id = ? LIMIT 1`,
          [user.unit_id]
        );
        unitName = rows.length > 0 ? String(rows[0].name) : null;
      } else {
        unitName = this.db!.units.find((u) => u.id === user.unit_id)?.name ?? null;
      }
    }
    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      unit_id: user.unit_id,
      unit_name: unitName,
      position: user.position,
      is_active: user.is_active,
    };
  }

  public async bootstrapFirstAdmin(input: {
    email: string;
    full_name: string;
    password: string;
  }): Promise<{ ok: true; user: UserPublic } | { ok: false; error: string; statusCode?: number }> {
    // Hanya boleh dipakai di luar produksi saat tabel users kosong dan env admin belum dikonfigurasi
    if (this.isProduction() || this.hasEnvAdminConfigured()) {
      return { ok: false, error: 'Inisialisasi awal tidak tersedia.', statusCode: 403 };
    }
    const existingCount = await this.countUsers();
    if (existingCount > 0) {
      return { ok: false, error: 'Akun admin pertama sudah dibuat.', statusCode: 409 };
    }
    const email = input.email.trim().toLowerCase();
    const hash = hashPassword(input.password);

    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO users (email, password_hash, full_name, role, unit_id, position, is_active)
         VALUES (?, ?, ?, 'admin_yayasan', NULL, 'Administrator Yayasan', 1)`,
        [email, hash, input.full_name.trim()]
      );
      await this.insertAuditMysql({
        entity_type: 'user',
        entity_id: res.insertId,
        entity_ref: email,
        action: 'Aktivasi Admin Pertama',
        from_status: null,
        to_status: 'Aktif',
        actor_id: res.insertId,
        actor_name: input.full_name.trim(),
        actor_role: 'admin_yayasan',
        notes: `Akun admin pertama (${email}) diaktifkan pada mode preview.`,
      });
      const created = await this.findUserById(res.insertId);
      return { ok: true, user: await this.toPublicUser(created!) };
    }

    const id = ++this.db!.counters.user;
    const stored: StoredUser = {
      id,
      email,
      password_hash: hash,
      full_name: input.full_name.trim(),
      role: 'admin_yayasan',
      unit_id: null,
      position: 'Administrator Yayasan',
      is_active: true,
    };
    this.db!.users.push(stored);
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'user',
      entity_id: id,
      entity_ref: email,
      action: 'Aktivasi Admin Pertama',
      from_status: null,
      to_status: 'Aktif',
      actor_id: id,
      actor_name: stored.full_name,
      actor_role: 'admin_yayasan',
      notes: `Akun admin pertama (${email}) diaktifkan pada mode preview.`,
    });
    return { ok: true, user: await this.toPublicUser(stored) };
  }

  public async listUsers(): Promise<UserPublic[]> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT u.id, u.email, u.full_name, u.role, u.unit_id, un.name AS unit_name, u.position, u.is_active
         FROM users u
         LEFT JOIN educational_units un ON un.id = u.unit_id
         ORDER BY FIELD(u.role, 'admin_yayasan', 'kepala_unit', 'guru_operator'), u.full_name ASC`
      );
      return rows.map((r) => ({
        id: Number(r.id),
        email: String(r.email),
        full_name: String(r.full_name),
        role: r.role as UserRole,
        unit_id: r.unit_id === null || r.unit_id === undefined ? null : Number(r.unit_id),
        unit_name: r.unit_name ? String(r.unit_name) : null,
        position: String(r.position || ''),
        is_active: Boolean(r.is_active),
      }));
    }
    const items: UserPublic[] = [];
    for (const u of this.db!.users) {
      items.push(await this.toPublicUser(u));
    }
    return items.sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'));
  }

  public async createUser(
    input: {
      email: string;
      full_name: string;
      password: string;
      role: UserRole;
      unit_id: number | null;
      position: string;
      is_active: boolean;
    },
    actor: UserPublic
  ): Promise<{ ok: true; user: UserPublic } | { ok: false; error: string }> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.findUserByEmail(email);
    if (existing) {
      return { ok: false, error: `Email ${email} sudah terdaftar.` };
    }
    const unitId = input.role === 'admin_yayasan' ? null : input.unit_id;
    if (input.role !== 'admin_yayasan' && !unitId) {
      return { ok: false, error: 'Pilih unit pendidikan untuk Kepala Unit atau Guru/Operator.' };
    }
    const hash = hashPassword(input.password);

    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO users (email, password_hash, full_name, role, unit_id, position, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [email, hash, input.full_name.trim(), input.role, unitId, input.position.trim(), input.is_active ? 1 : 0]
      );
      await this.insertAuditMysql({
        entity_type: 'user',
        entity_id: res.insertId,
        entity_ref: email,
        action: 'Tambah Pengguna',
        from_status: null,
        to_status: input.is_active ? 'Aktif' : 'Nonaktif',
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Menambahkan akun ${input.full_name.trim()} (${email}) dengan peran ${input.role}.`,
      });
      const created = await this.findUserById(res.insertId);
      return { ok: true, user: await this.toPublicUser(created!) };
    }

    const id = ++this.db!.counters.user;
    const stored: StoredUser = {
      id,
      email,
      password_hash: hash,
      full_name: input.full_name.trim(),
      role: input.role,
      unit_id: unitId,
      position: input.position.trim(),
      is_active: input.is_active,
    };
    this.db!.users.push(stored);
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'user',
      entity_id: id,
      entity_ref: email,
      action: 'Tambah Pengguna',
      from_status: null,
      to_status: input.is_active ? 'Aktif' : 'Nonaktif',
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Menambahkan akun ${stored.full_name} (${email}) dengan peran ${stored.role}.`,
    });
    return { ok: true, user: await this.toPublicUser(stored) };
  }

  public async updateUser(
    id: number,
    input: {
      full_name?: string;
      role?: UserRole;
      unit_id?: number | null;
      position?: string;
      is_active?: boolean;
      new_password?: string;
    },
    actor: UserPublic
  ): Promise<{ ok: true; user: UserPublic } | { ok: false; error: string }> {
    const existing = await this.findUserById(id);
    if (!existing) return { ok: false, error: 'Akun pengguna tidak ditemukan.' };

    const nextRole = input.role ?? existing.role;
    const nextActive = input.is_active ?? existing.is_active;
    const nextUnitId = nextRole === 'admin_yayasan' ? null : (input.unit_id !== undefined ? input.unit_id : existing.unit_id);

    if (nextRole !== 'admin_yayasan' && !nextUnitId) {
      return { ok: false, error: 'Unit pendidikan wajib dipilih untuk Kepala Unit atau Guru/Operator.' };
    }

    // Cegah menonaktifkan/menurunkan peran admin terakhir yang aktif
    const wasActiveAdmin = existing.role === 'admin_yayasan' && existing.is_active;
    const staysActiveAdmin = nextRole === 'admin_yayasan' && nextActive;
    if (wasActiveAdmin && !staysActiveAdmin) {
      const allUsers = await this.listUsers();
      const otherActiveAdmins = allUsers.filter(
        (u) => u.id !== id && u.role === 'admin_yayasan' && u.is_active
      );
      if (otherActiveAdmins.length === 0) {
        return { ok: false, error: 'Tidak dapat menonaktifkan atau mengubah peran satu-satunya Admin Yayasan aktif.' };
      }
    }

    const nextFullName = input.full_name?.trim() || existing.full_name;
    const nextPosition = input.position !== undefined ? input.position.trim() : existing.position;
    const nextPasswordHash = input.new_password ? hashPassword(input.new_password) : existing.password_hash;

    if (this.mode === 'mysql' && this.pool) {
      await this.pool.execute(
        `UPDATE users SET full_name = ?, role = ?, unit_id = ?, position = ?, is_active = ?, password_hash = ? WHERE id = ?`,
        [nextFullName, nextRole, nextUnitId, nextPosition, nextActive ? 1 : 0, nextPasswordHash, id]
      );
      await this.insertAuditMysql({
        entity_type: 'user',
        entity_id: id,
        entity_ref: existing.email,
        action: input.new_password ? 'Perbarui Akun & Reset Sandi' : 'Perbarui Pengguna',
        from_status: existing.is_active ? 'Aktif' : 'Nonaktif',
        to_status: nextActive ? 'Aktif' : 'Nonaktif',
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Memperbarui akun ${nextFullName} (${existing.email}) — peran: ${nextRole}.`,
      });
      const updated = await this.findUserById(id);
      return { ok: true, user: await this.toPublicUser(updated!) };
    }

    const idx = this.db!.users.findIndex((u) => u.id === id);
    const updated: StoredUser = {
      ...existing,
      full_name: nextFullName,
      role: nextRole,
      unit_id: nextUnitId,
      position: nextPosition,
      is_active: nextActive,
      password_hash: nextPasswordHash,
    };
    this.db!.users[idx] = updated;
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'user',
      entity_id: id,
      entity_ref: existing.email,
      action: input.new_password ? 'Perbarui Akun & Reset Sandi' : 'Perbarui Pengguna',
      from_status: existing.is_active ? 'Aktif' : 'Nonaktif',
      to_status: nextActive ? 'Aktif' : 'Nonaktif',
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Memperbarui akun ${nextFullName} (${existing.email}) — peran: ${nextRole}.`,
    });
    return { ok: true, user: await this.toPublicUser(updated) };
  }

  public async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    actor: UserPublic
  ): Promise<{ ok: true } | { ok: false; error: string; statusCode?: number }> {
    const user = await this.findUserById(userId);
    if (!user || !user.is_active) {
      return { ok: false, error: 'Akun tidak ditemukan.', statusCode: 404 };
    }
    if (!verifyPassword(currentPassword, user.password_hash)) {
      return { ok: false, error: 'Kata sandi saat ini tidak sesuai.', statusCode: 400 };
    }
    const nextHash = hashPassword(newPassword);

    if (this.mode === 'mysql' && this.pool) {
      await this.pool.execute(`UPDATE users SET password_hash = ? WHERE id = ?`, [nextHash, userId]);
      await this.insertAuditMysql({
        entity_type: 'user',
        entity_id: userId,
        entity_ref: user.email,
        action: 'Ganti Kata Sandi',
        from_status: null,
        to_status: 'Berhasil',
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Pengguna ${user.email} memperbarui kata sandi akun.`,
      });
      return { ok: true };
    }

    const idx = this.db!.users.findIndex((u) => u.id === userId);
    this.db!.users[idx] = { ...user, password_hash: nextHash };
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'user',
      entity_id: userId,
      entity_ref: user.email,
      action: 'Ganti Kata Sandi',
      from_status: null,
      to_status: 'Berhasil',
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Pengguna ${user.email} memperbarui kata sandi akun.`,
    });
    return { ok: true };
  }

  // ---- Students ----
  private enrichStudentPreview(student: StoredStudent): Student {
    const unit = this.db!.units.find((u) => u.id === student.unit_id);
    const officialAchs = this.db!.achievements.filter(
      (a) => OFFICIAL_STATUSES.includes(a.status) && a.member_ids.includes(student.id)
    );
    return {
      ...student,
      unit_name: unit?.name ?? '-',
      total_points: round2(officialAchs.reduce((acc, a) => acc + a.computed_points, 0)),
      achievement_count: officialAchs.length,
    };
  }

  public async listStudents(filters: { q?: string; unit_id?: number; status?: string }): Promise<Student[]> {
    const q = filters.q?.trim().toLowerCase() || '';
    if (this.mode === 'mysql' && this.pool) {
      const clauses: string[] = [];
      const params: unknown[] = [];
      if (filters.unit_id) {
        clauses.push('s.unit_id = ?');
        params.push(filters.unit_id);
      }
      if (filters.status) {
        clauses.push('s.status = ?');
        params.push(filters.status);
      }
      if (q) {
        clauses.push('(LOWER(s.full_name) LIKE ? OR LOWER(s.nis) LIKE ? OR LOWER(s.nisn) LIKE ? OR LOWER(s.class_name) LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like, like);
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const [rows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT s.*, u.name AS unit_name,
                COALESCE(SUM(CASE WHEN a.status IN ('Foundation Approved', 'Published') THEN a.computed_points ELSE 0 END), 0) AS total_points,
                COUNT(DISTINCT CASE WHEN a.status IN ('Foundation Approved', 'Published') THEN a.id ELSE NULL END) AS achievement_count
         FROM students s
         JOIN educational_units u ON u.id = s.unit_id
         LEFT JOIN achievement_members am ON am.student_id = s.id
         LEFT JOIN achievements a ON a.id = am.achievement_id
         ${where}
         GROUP BY s.id
         ORDER BY s.full_name ASC`,
        params as never[]
      );
      return rows.map((r) => ({
        ...mapStudentRow(r),
        unit_name: String(r.unit_name),
        total_points: round2(Number(r.total_points)),
        achievement_count: Number(r.achievement_count),
      }));
    }

    return this.db!.students
      .filter((s) => {
        if (filters.unit_id && s.unit_id !== filters.unit_id) return false;
        if (filters.status && s.status !== filters.status) return false;
        if (q) {
          const hit =
            s.full_name.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            s.nisn.toLowerCase().includes(q) ||
            s.class_name.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .map((s) => this.enrichStudentPreview(s))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'));
  }

  public async getStudentPortfolio(studentId: number) {
    if (this.mode === 'mysql' && this.pool) {
      const allStudents = await this.listStudents({});
      const student = allStudents.find((s) => s.id === studentId);
      if (!student) return null;
      const [achRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT achievement_id FROM achievement_members WHERE student_id = ?`,
        [studentId]
      );
      const ids = achRows.map((r) => Number(r.achievement_id));
      let achievements: Achievement[] = [];
      if (ids.length > 0) {
        const all = await this.loadMysqlFullAchievements();
        const idSet = new Set(ids);
        achievements = all.filter((a) => idSet.has(a.id));
      }
      return {
        student,
        achievements,
        official_count: achievements.filter((a) => OFFICIAL_STATUSES.includes(a.status)).length,
      };
    }

    const student = this.db!.students.find((s) => s.id === studentId);
    if (!student) return null;
    const enriched = this.enrichStudentPreview(student);
    const allAch = this.db!.achievements
      .filter((a) => a.member_ids.includes(studentId))
      .sort((a, b) => b.event_date.localeCompare(a.event_date))
      .map((a) => this.enrichAchievementPreview(a));
    return {
      student: enriched,
      achievements: allAch,
      official_count: allAch.filter((a) => OFFICIAL_STATUSES.includes(a.status)).length,
    };
  }

  public async createStudent(
    input: Omit<StoredStudent, 'id'>,
    actor: UserPublic
  ): Promise<{ ok: true; student: Student } | { ok: false; error: string }> {
    if (this.mode === 'mysql' && this.pool) {
      const [dupNis] = await this.pool.execute<RowDataPacket[]>(
        `SELECT id FROM students WHERE LOWER(nis) = ? LIMIT 1`,
        [input.nis.toLowerCase()]
      );
      if (dupNis.length > 0) return { ok: false, error: `NIS ${input.nis} sudah terdaftar.` };
      const [dupNisn] = await this.pool.execute<RowDataPacket[]>(
        `SELECT id FROM students WHERE LOWER(nisn) = ? LIMIT 1`,
        [input.nisn.toLowerCase()]
      );
      if (dupNisn.length > 0) return { ok: false, error: `NISN ${input.nisn} sudah terdaftar.` };

      const [res] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO students (nis, nisn, full_name, gender, unit_id, class_name, entry_year, status, photo_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.nis, input.nisn, input.full_name, input.gender, input.unit_id, input.class_name, input.entry_year, input.status, input.photo_url]
      );
      await this.insertAuditMysql({
        entity_type: 'student',
        entity_id: res.insertId,
        entity_ref: input.nis,
        action: 'Tambah Data Siswa',
        from_status: null,
        to_status: input.status,
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Menambahkan siswa ${input.full_name} (${input.class_name}).`,
      });
      const list = await this.listStudents({});
      return { ok: true, student: list.find((s) => s.id === res.insertId)! };
    }

    if (this.db!.students.some((s) => s.nis.toLowerCase() === input.nis.toLowerCase())) {
      return { ok: false, error: `NIS ${input.nis} sudah terdaftar.` };
    }
    if (this.db!.students.some((s) => s.nisn.toLowerCase() === input.nisn.toLowerCase())) {
      return { ok: false, error: `NISN ${input.nisn} sudah terdaftar.` };
    }
    const id = ++this.db!.counters.student;
    const row: StoredStudent = { id, ...input };
    this.db!.students.push(row);
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'student',
      entity_id: id,
      entity_ref: row.nis,
      action: 'Tambah Data Siswa',
      from_status: null,
      to_status: row.status,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Menambahkan siswa ${row.full_name} (${row.class_name}).`,
    });
    return { ok: true, student: this.enrichStudentPreview(row) };
  }

  public async updateStudent(
    id: number,
    input: Partial<Omit<StoredStudent, 'id'>>,
    actor: UserPublic
  ): Promise<{ ok: true; student: Student } | { ok: false; error: string }> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.execute<RowDataPacket[]>(`SELECT * FROM students WHERE id = ? LIMIT 1`, [id]);
      if (rows.length === 0) return { ok: false, error: 'Data siswa tidak ditemukan.' };
      const existing = mapStudentRow(rows[0]);

      if (input.nis && input.nis.toLowerCase() !== existing.nis.toLowerCase()) {
        const [dup] = await this.pool.execute<RowDataPacket[]>(`SELECT id FROM students WHERE LOWER(nis) = ? AND id <> ? LIMIT 1`, [input.nis.toLowerCase(), id]);
        if (dup.length > 0) return { ok: false, error: `NIS ${input.nis} sudah digunakan.` };
      }
      if (input.nisn && input.nisn.toLowerCase() !== existing.nisn.toLowerCase()) {
        const [dup] = await this.pool.execute<RowDataPacket[]>(`SELECT id FROM students WHERE LOWER(nisn) = ? AND id <> ? LIMIT 1`, [input.nisn.toLowerCase(), id]);
        if (dup.length > 0) return { ok: false, error: `NISN ${input.nisn} sudah digunakan.` };
      }
      const updated: StoredStudent = { ...existing, ...input };
      await this.pool.execute(
        `UPDATE students SET nis=?, nisn=?, full_name=?, gender=?, unit_id=?, class_name=?, entry_year=?, status=?, photo_url=? WHERE id=?`,
        [updated.nis, updated.nisn, updated.full_name, updated.gender, updated.unit_id, updated.class_name, updated.entry_year, updated.status, updated.photo_url, id]
      );
      await this.insertAuditMysql({
        entity_type: 'student',
        entity_id: id,
        entity_ref: updated.nis,
        action: 'Ubah Data Siswa',
        from_status: existing.status,
        to_status: updated.status,
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Memperbarui biodata ${updated.full_name}.`,
      });
      const list = await this.listStudents({});
      return { ok: true, student: list.find((s) => s.id === id)! };
    }

    const idx = this.db!.students.findIndex((s) => s.id === id);
    if (idx === -1) return { ok: false, error: 'Data siswa tidak ditemukan.' };
    const existing = this.db!.students[idx];
    if (input.nis && input.nis.toLowerCase() !== existing.nis.toLowerCase() && this.db!.students.some((s) => s.nis.toLowerCase() === input.nis!.toLowerCase())) {
      return { ok: false, error: `NIS ${input.nis} sudah digunakan.` };
    }
    if (input.nisn && input.nisn.toLowerCase() !== existing.nisn.toLowerCase() && this.db!.students.some((s) => s.nisn.toLowerCase() === input.nisn!.toLowerCase())) {
      return { ok: false, error: `NISN ${input.nisn} sudah digunakan.` };
    }
    const updated: StoredStudent = { ...existing, ...input };
    this.db!.students[idx] = updated;
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'student',
      entity_id: id,
      entity_ref: updated.nis,
      action: 'Ubah Data Siswa',
      from_status: existing.status,
      to_status: updated.status,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Memperbarui biodata ${updated.full_name}.`,
    });
    return { ok: true, student: this.enrichStudentPreview(updated) };
  }

  public async bulkImportStudents(
    rows: Array<{
      nis: string;
      nisn: string;
      full_name: string;
      gender: 'L' | 'P';
      unit_code: string;
      class_name: string;
      entry_year: number;
      status?: 'Aktif' | 'Lulus' | 'Pindah';
    }>,
    actor: UserPublic
  ) {
    const meta = await this.getMeta();
    let imported = 0;
    const errors: Array<{ row: number; reason: string }> = [];
    for (let idx = 0; idx < rows.length; idx++) {
      const r = rows[idx];
      const unit = meta.units.find(
        (u) =>
          u.code.toLowerCase() === r.unit_code.trim().toLowerCase() ||
          u.name.toLowerCase() === r.unit_code.trim().toLowerCase()
      );
      if (!unit) {
        errors.push({ row: idx + 1, reason: `Unit "${r.unit_code}" tidak dikenali.` });
        continue;
      }
      const res = await this.createStudent(
        {
          nis: r.nis.trim(),
          nisn: r.nisn.trim(),
          full_name: r.full_name.trim(),
          gender: r.gender,
          unit_id: unit.id,
          class_name: r.class_name.trim(),
          entry_year: r.entry_year,
          status: r.status || 'Aktif',
          photo_url: null,
        },
        actor
      );
      if (res.ok) imported++;
      else errors.push({ row: idx + 1, reason: res.error });
    }
    return { imported, failed: errors.length, errors };
  }

  // ---- Teachers ----
  private enrichTeacherPreview(teacher: StoredTeacher): Teacher {
    const unit = this.db!.units.find((u) => u.id === teacher.unit_id);
    const officialMentored = this.db!.achievements.filter(
      (a) =>
        OFFICIAL_STATUSES.includes(a.status) &&
        a.mentors.some((m) => m.teacher_id === teacher.id)
    );
    let totalPoints = 0;
    let gold = 0;
    let silver = 0;
    let bronze = 0;
    for (const a of officialMentored) {
      const m = a.mentors.find((x) => x.teacher_id === teacher.id);
      if (m) totalPoints += m.mentor_points;
      if (a.rank_label === 'Juara 1') gold++;
      if (a.rank_label === 'Juara 2') silver++;
      if (a.rank_label === 'Juara 3') bronze++;
    }
    return {
      ...teacher,
      unit_name: unit?.name ?? '-',
      total_points: round2(totalPoints),
      mentored_count: officialMentored.length,
      gold_count: gold,
      silver_count: silver,
      bronze_count: bronze,
    };
  }

  public async listTeachers(filters: { q?: string; unit_id?: number }): Promise<Teacher[]> {
    const q = filters.q?.trim().toLowerCase() || '';
    if (this.mode === 'mysql' && this.pool) {
      const clauses: string[] = [];
      const params: unknown[] = [];
      if (filters.unit_id) {
        clauses.push('t.unit_id = ?');
        params.push(filters.unit_id);
      }
      if (q) {
        clauses.push('(LOWER(t.full_name) LIKE ? OR LOWER(t.employee_id) LIKE ? OR LOWER(t.position) LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like);
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const [rows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT t.*, u.name AS unit_name,
                COALESCE(SUM(CASE WHEN a.status IN ('Foundation Approved', 'Published') THEN mt.mentor_points ELSE 0 END), 0) AS total_points,
                COUNT(DISTINCT CASE WHEN a.status IN ('Foundation Approved', 'Published') THEN a.id ELSE NULL END) AS mentored_count,
                COUNT(DISTINCT CASE WHEN a.status IN ('Foundation Approved', 'Published') AND a.rank_label = 'Juara 1' THEN a.id ELSE NULL END) AS gold_count,
                COUNT(DISTINCT CASE WHEN a.status IN ('Foundation Approved', 'Published') AND a.rank_label = 'Juara 2' THEN a.id ELSE NULL END) AS silver_count,
                COUNT(DISTINCT CASE WHEN a.status IN ('Foundation Approved', 'Published') AND a.rank_label = 'Juara 3' THEN a.id ELSE NULL END) AS bronze_count
         FROM teachers t
         JOIN educational_units u ON u.id = t.unit_id
         LEFT JOIN achievement_mentors mt ON mt.teacher_id = t.id
         LEFT JOIN achievements a ON a.id = mt.achievement_id
         ${where}
         GROUP BY t.id
         ORDER BY t.full_name ASC`,
        params as never[]
      );
      return rows.map((r) => ({
        ...mapTeacherRow(r),
        unit_name: String(r.unit_name),
        total_points: round2(Number(r.total_points)),
        mentored_count: Number(r.mentored_count),
        gold_count: Number(r.gold_count),
        silver_count: Number(r.silver_count),
        bronze_count: Number(r.bronze_count),
      }));
    }

    return this.db!.teachers
      .filter((t) => {
        if (filters.unit_id && t.unit_id !== filters.unit_id) return false;
        if (q) {
          const hit =
            t.full_name.toLowerCase().includes(q) ||
            t.employee_id.toLowerCase().includes(q) ||
            t.position.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .map((t) => this.enrichTeacherPreview(t))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'));
  }

  public async getTeacherDetail(teacherId: number) {
    if (this.mode === 'mysql' && this.pool) {
      const teachers = await this.listTeachers({});
      const teacher = teachers.find((t) => t.id === teacherId);
      if (!teacher) return null;
      const [achRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT achievement_id FROM achievement_mentors WHERE teacher_id = ?`,
        [teacherId]
      );
      const idSet = new Set(achRows.map((r) => Number(r.achievement_id)));
      const achievements = idSet.size > 0
        ? (await this.loadMysqlFullAchievements()).filter((a) => idSet.has(a.id))
        : [];
      return { teacher, achievements };
    }

    const teacher = this.db!.teachers.find((t) => t.id === teacherId);
    if (!teacher) return null;
    const enriched = this.enrichTeacherPreview(teacher);
    const mentored = this.db!.achievements
      .filter((a) => a.mentors.some((m) => m.teacher_id === teacherId))
      .sort((a, b) => b.event_date.localeCompare(a.event_date))
      .map((a) => this.enrichAchievementPreview(a));
    return { teacher: enriched, achievements: mentored };
  }

  public async createTeacher(
    input: Omit<StoredTeacher, 'id'>,
    actor: UserPublic
  ): Promise<{ ok: true; teacher: Teacher } | { ok: false; error: string }> {
    if (this.mode === 'mysql' && this.pool) {
      const [dup] = await this.pool.execute<RowDataPacket[]>(
        `SELECT id FROM teachers WHERE LOWER(employee_id) = ? LIMIT 1`,
        [input.employee_id.toLowerCase()]
      );
      if (dup.length > 0) return { ok: false, error: `NIP/ID Pegawai ${input.employee_id} sudah terdaftar.` };
      const [res] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO teachers (employee_id, full_name, unit_id, position, employment_status, photo_url) VALUES (?, ?, ?, ?, ?, ?)`,
        [input.employee_id, input.full_name, input.unit_id, input.position, input.employment_status, input.photo_url]
      );
      await this.insertAuditMysql({
        entity_type: 'teacher',
        entity_id: res.insertId,
        entity_ref: input.employee_id,
        action: 'Tambah Data Guru',
        from_status: null,
        to_status: input.employment_status,
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Menambahkan guru ${input.full_name} (${input.position}).`,
      });
      const list = await this.listTeachers({});
      return { ok: true, teacher: list.find((t) => t.id === res.insertId)! };
    }

    if (this.db!.teachers.some((t) => t.employee_id.toLowerCase() === input.employee_id.toLowerCase())) {
      return { ok: false, error: `NIP/ID Pegawai ${input.employee_id} sudah terdaftar.` };
    }
    const id = ++this.db!.counters.teacher;
    const row: StoredTeacher = { id, ...input };
    this.db!.teachers.push(row);
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'teacher',
      entity_id: id,
      entity_ref: row.employee_id,
      action: 'Tambah Data Guru',
      from_status: null,
      to_status: row.employment_status,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Menambahkan guru ${row.full_name} (${row.position}).`,
    });
    return { ok: true, teacher: this.enrichTeacherPreview(row) };
  }

  public async updateTeacher(
    id: number,
    input: Partial<Omit<StoredTeacher, 'id'>>,
    actor: UserPublic
  ): Promise<{ ok: true; teacher: Teacher } | { ok: false; error: string }> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.execute<RowDataPacket[]>(`SELECT * FROM teachers WHERE id = ? LIMIT 1`, [id]);
      if (rows.length === 0) return { ok: false, error: 'Data guru tidak ditemukan.' };
      const existing = mapTeacherRow(rows[0]);
      if (input.employee_id && input.employee_id.toLowerCase() !== existing.employee_id.toLowerCase()) {
        const [dup] = await this.pool.execute<RowDataPacket[]>(
          `SELECT id FROM teachers WHERE LOWER(employee_id) = ? AND id <> ? LIMIT 1`,
          [input.employee_id.toLowerCase(), id]
        );
        if (dup.length > 0) return { ok: false, error: `NIP/ID Pegawai ${input.employee_id} sudah digunakan.` };
      }
      const updated: StoredTeacher = { ...existing, ...input };
      await this.pool.execute(
        `UPDATE teachers SET employee_id=?, full_name=?, unit_id=?, position=?, employment_status=?, photo_url=? WHERE id=?`,
        [updated.employee_id, updated.full_name, updated.unit_id, updated.position, updated.employment_status, updated.photo_url, id]
      );
      await this.insertAuditMysql({
        entity_type: 'teacher',
        entity_id: id,
        entity_ref: updated.employee_id,
        action: 'Ubah Data Guru',
        from_status: existing.employment_status,
        to_status: updated.employment_status,
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: `Memperbarui data guru ${updated.full_name}.`,
      });
      const list = await this.listTeachers({});
      return { ok: true, teacher: list.find((t) => t.id === id)! };
    }

    const idx = this.db!.teachers.findIndex((t) => t.id === id);
    if (idx === -1) return { ok: false, error: 'Data guru tidak ditemukan.' };
    const existing = this.db!.teachers[idx];
    const updated: StoredTeacher = { ...existing, ...input };
    this.db!.teachers[idx] = updated;
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'teacher',
      entity_id: id,
      entity_ref: updated.employee_id,
      action: 'Ubah Data Guru',
      from_status: existing.employment_status,
      to_status: updated.employment_status,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Memperbarui data guru ${updated.full_name}.`,
    });
    return { ok: true, teacher: this.enrichTeacherPreview(updated) };
  }

  // ---- Achievements ----
  private enrichAchievementPreview(a: StoredAchievement): Achievement {
    const unit = this.db!.units.find((u) => u.id === a.unit_id);
    const cat = this.db!.categories.find((c) => c.id === a.category_id);
    const lvl = this.db!.levels.find((l) => l.id === a.level_id);
    return {
      id: a.id,
      achievement_no: a.achievement_no,
      title: a.title,
      unit_id: a.unit_id,
      unit_name: unit?.name ?? '-',
      class_snapshot: a.class_snapshot,
      category_id: a.category_id,
      category_name: cat?.name ?? '-',
      level_id: a.level_id,
      level_code: lvl?.code,
      level_name: lvl?.name ?? '-',
      organizer: a.organizer,
      event_date: a.event_date,
      participation_type: a.participation_type,
      rank_label: a.rank_label,
      computed_points: a.computed_points,
      description: a.description,
      photo_url: a.photo_url,
      certificate_url: a.certificate_url,
      certificate_name: a.certificate_name,
      status: a.status,
      rejection_reason: a.rejection_reason,
      created_by: a.created_by,
      verified_by: a.verified_by,
      verified_at: a.verified_at,
      approved_by: a.approved_by,
      approved_at: a.approved_at,
      published_at: a.published_at,
      created_at: a.created_at,
      updated_at: a.updated_at,
      members: a.member_ids.map((sid) => {
        const s = this.db!.students.find((x) => x.id === sid);
        return {
          student_id: sid,
          student_name: s?.full_name ?? 'Siswa',
          nis: s?.nis ?? '-',
          class_name: s?.class_name ?? '-',
        };
      }),
      mentors: a.mentors.map((m) => {
        const t = this.db!.teachers.find((x) => x.id === m.teacher_id);
        return {
          teacher_id: m.teacher_id,
          teacher_name: t?.full_name ?? 'Pembimbing',
          employee_id: t?.employee_id ?? '-',
          contribution_pct: m.contribution_pct,
          mentor_points: m.mentor_points,
        };
      }),
    };
  }

  public async listAchievements(filters: {
    q?: string;
    unit_id?: number;
    category_id?: number;
    level_id?: number;
    status?: string;
    year?: string;
    publishedOnly?: boolean;
  }): Promise<Achievement[]> {
    if (this.mode === 'mysql' && this.pool) {
      return this.loadMysqlFullAchievements(filters);
    }

    const q = filters.q?.trim().toLowerCase() || '';
    return this.db!.achievements
      .filter((a) => {
        if (filters.publishedOnly && a.status !== 'Published') return false;
        if (filters.unit_id && a.unit_id !== filters.unit_id) return false;
        if (filters.category_id && a.category_id !== filters.category_id) return false;
        if (filters.level_id && a.level_id !== filters.level_id) return false;
        if (filters.status && a.status !== filters.status) return false;
        if (filters.year && !a.event_date.startsWith(filters.year)) return false;
        if (q) {
          const memberNames = a.member_ids
            .map((sid) => this.db!.students.find((s) => s.id === sid)?.full_name ?? '')
            .join(' ')
            .toLowerCase();
          const hit =
            a.title.toLowerCase().includes(q) ||
            a.achievement_no.toLowerCase().includes(q) ||
            a.organizer.toLowerCase().includes(q) ||
            memberNames.includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .map((a) => this.enrichAchievementPreview(a))
      .sort((a, b) => b.event_date.localeCompare(a.event_date) || b.id - a.id);
  }

  public async getAchievementById(id: number): Promise<Achievement | null> {
    if (this.mode === 'mysql' && this.pool) {
      const list = await this.loadMysqlFullAchievements({ id });
      return list[0] ?? null;
    }
    const found = this.db!.achievements.find((a) => a.id === id);
    return found ? this.enrichAchievementPreview(found) : null;
  }

  public async getAchievementByNo(code: string): Promise<Achievement | null> {
    if (this.mode === 'mysql' && this.pool) {
      const list = await this.loadMysqlFullAchievements({ achievement_no: code });
      return list[0] ?? null;
    }
    const found = this.db!.achievements.find((a) => a.achievement_no === code);
    return found ? this.enrichAchievementPreview(found) : null;
  }

  private async generateAchievementNoMysql(eventDate: string, conn: PoolConnection): Promise<string> {
    const year = /^\d{4}/.test(eventDate) ? eventDate.slice(0, 4) : String(new Date().getFullYear());
    const prefix = `ALM-${year}-`;
    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(achievement_no, '-', -1) AS UNSIGNED)), 0) AS max_seq
       FROM achievements WHERE achievement_no LIKE ?`,
      [`${prefix}%`]
    );
    const nextSeq = Number(rows[0].max_seq) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  private generateAchievementNoPreview(eventDate: string): string {
    const year = /^\d{4}/.test(eventDate) ? eventDate.slice(0, 4) : String(new Date().getFullYear());
    const seq = ++this.db!.counters.achievement_seq;
    return `ALM-${year}-${String(seq).padStart(4, '0')}`;
  }

  public async createAchievement(
    input: {
      title: string;
      unit_id: number;
      class_snapshot: string;
      category_id: number;
      level_id: number;
      organizer: string;
      event_date: string;
      participation_type: 'Individu' | 'Kelompok';
      rank_label: RankLabel;
      description: string;
      photo_url?: string | null;
      certificate_url?: string | null;
      certificate_name?: string | null;
      member_ids: number[];
      mentors: Array<{ teacher_id: number; contribution_pct: number }>;
      submit_now?: boolean;
    },
    actor: UserPublic
  ): Promise<Achievement> {
    const initialStatus: AchievementStatus = input.submit_now ? 'Submitted' : 'Draft';
    const uniqueMembers = Array.from(new Set(input.member_ids));

    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const computedPoints = await this.computePointsMysql(input.level_id, input.rank_label, input.participation_type, conn);
        const achievementNo = await this.generateAchievementNoMysql(input.event_date, conn);

        const [res] = await conn.execute<ResultSetHeader>(
          `INSERT INTO achievements
            (achievement_no, title, unit_id, class_snapshot, category_id, level_id, organizer, event_date, participation_type, rank_label, computed_points, description, photo_url, certificate_url, certificate_name, status, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            achievementNo,
            input.title,
            input.unit_id,
            input.class_snapshot,
            input.category_id,
            input.level_id,
            input.organizer,
            input.event_date,
            input.participation_type,
            input.rank_label,
            computedPoints,
            input.description,
            input.photo_url ?? null,
            input.certificate_url ?? null,
            input.certificate_name ?? null,
            initialStatus,
            actor.id,
          ]
        );
        const achId = res.insertId;

        for (const sid of uniqueMembers) {
          await conn.execute(
            `INSERT INTO achievement_members (achievement_id, student_id) VALUES (?, ?)`,
            [achId, sid]
          );
        }
        for (const m of input.mentors) {
          const mentorPts = round2((computedPoints * m.contribution_pct) / 100);
          await conn.execute(
            `INSERT INTO achievement_mentors (achievement_id, teacher_id, contribution_pct, mentor_points)
             VALUES (?, ?, ?, ?)`,
            [achId, m.teacher_id, m.contribution_pct, mentorPts]
          );
        }
        await this.insertAuditMysql(
          {
            entity_type: 'achievement',
            entity_id: achId,
            entity_ref: achievementNo,
            action: input.submit_now ? 'Input & Ajukan Prestasi' : 'Simpan Draf Prestasi',
            from_status: null,
            to_status: initialStatus,
            actor_id: actor.id,
            actor_name: actor.full_name,
            actor_role: actor.role,
            notes: `${input.title} (${input.rank_label}) — ${computedPoints} poin.`,
          },
          conn
        );
        await conn.commit();
        const created = await this.loadMysqlFullAchievements({ id: achId });
        return created[0];
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    const computedPoints = this.computeAchievementPointsPreview(
      input.level_id,
      input.rank_label,
      input.participation_type
    );
    const id = ++this.db!.counters.achievement;
    const now = new Date().toISOString();
    const row: StoredAchievement = {
      id,
      achievement_no: this.generateAchievementNoPreview(input.event_date),
      title: input.title,
      unit_id: input.unit_id,
      class_snapshot: input.class_snapshot,
      category_id: input.category_id,
      level_id: input.level_id,
      organizer: input.organizer,
      event_date: input.event_date,
      participation_type: input.participation_type,
      rank_label: input.rank_label,
      computed_points: computedPoints,
      description: input.description,
      photo_url: input.photo_url ?? null,
      certificate_url: input.certificate_url ?? null,
      certificate_name: input.certificate_name ?? null,
      status: initialStatus,
      rejection_reason: null,
      created_by: actor.id,
      verified_by: null,
      verified_at: null,
      approved_by: null,
      approved_at: null,
      published_at: null,
      created_at: now,
      updated_at: now,
      member_ids: uniqueMembers,
      mentors: input.mentors.map((m) => ({
        teacher_id: m.teacher_id,
        contribution_pct: m.contribution_pct,
        mentor_points: round2((computedPoints * m.contribution_pct) / 100),
      })),
    };
    this.db!.achievements.unshift(row);
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'achievement',
      entity_id: id,
      entity_ref: row.achievement_no,
      action: input.submit_now ? 'Input & Ajukan Prestasi' : 'Simpan Draf Prestasi',
      from_status: null,
      to_status: initialStatus,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `${row.title} (${row.rank_label}) — ${computedPoints} poin.`,
    });
    return this.enrichAchievementPreview(row);
  }

  public async updateAchievement(
    id: number,
    input: {
      title?: string;
      unit_id?: number;
      class_snapshot?: string;
      category_id?: number;
      level_id?: number;
      organizer?: string;
      event_date?: string;
      participation_type?: 'Individu' | 'Kelompok';
      rank_label?: RankLabel;
      description?: string;
      photo_url?: string | null;
      certificate_url?: string | null;
      certificate_name?: string | null;
      member_ids?: number[];
      mentors?: Array<{ teacher_id: number; contribution_pct: number }>;
    },
    actor: UserPublic
  ): Promise<{ ok: true; achievement: Achievement } | { ok: false; error: string }> {
    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const existingList = await this.loadMysqlFullAchievements({ id }, conn);
        if (existingList.length === 0) {
          await conn.rollback();
          return { ok: false, error: 'Prestasi tidak ditemukan.' };
        }
        const existing = existingList[0];
        const levelId = input.level_id ?? existing.level_id;
        const rankLabel = input.rank_label ?? existing.rank_label;
        const partType = input.participation_type ?? existing.participation_type;
        const computedPoints = await this.computePointsMysql(levelId, rankLabel, partType, conn);

        const nextTitle = input.title ?? existing.title;
        await conn.execute(
          `UPDATE achievements
           SET title=?, unit_id=?, class_snapshot=?, category_id=?, level_id=?, organizer=?, event_date=?, participation_type=?, rank_label=?, computed_points=?, description=?, photo_url=?, certificate_url=?, certificate_name=?
           WHERE id=?`,
          [
            nextTitle,
            input.unit_id ?? existing.unit_id,
            input.class_snapshot ?? existing.class_snapshot,
            input.category_id ?? existing.category_id,
            levelId,
            input.organizer ?? existing.organizer,
            input.event_date ?? existing.event_date,
            partType,
            rankLabel,
            computedPoints,
            input.description ?? existing.description,
            input.photo_url !== undefined ? input.photo_url : existing.photo_url,
            input.certificate_url !== undefined ? input.certificate_url : existing.certificate_url,
            input.certificate_name !== undefined ? input.certificate_name : existing.certificate_name,
            id,
          ]
        );

        if (input.member_ids) {
          await conn.execute(`DELETE FROM achievement_members WHERE achievement_id = ?`, [id]);
          for (const sid of Array.from(new Set(input.member_ids))) {
            await conn.execute(
              `INSERT INTO achievement_members (achievement_id, student_id) VALUES (?, ?)`,
              [id, sid]
            );
          }
        }

        const mentorSource =
          input.mentors ??
          existing.mentors.map((m) => ({
            teacher_id: m.teacher_id,
            contribution_pct: m.contribution_pct,
          }));
        await conn.execute(`DELETE FROM achievement_mentors WHERE achievement_id = ?`, [id]);
        for (const m of mentorSource) {
          await conn.execute(
            `INSERT INTO achievement_mentors (achievement_id, teacher_id, contribution_pct, mentor_points) VALUES (?, ?, ?, ?)`,
            [id, m.teacher_id, m.contribution_pct, round2((computedPoints * m.contribution_pct) / 100)]
          );
        }

        await this.insertAuditMysql(
          {
            entity_type: 'achievement',
            entity_id: id,
            entity_ref: existing.achievement_no,
            action: 'Ubah Data Prestasi',
            from_status: existing.status,
            to_status: existing.status,
            actor_id: actor.id,
            actor_name: actor.full_name,
            actor_role: actor.role,
            notes: `Memperbarui ${nextTitle}. Poin terkalkulasi ulang: ${computedPoints}.`,
          },
          conn
        );
        await conn.commit();
        const refreshed = await this.loadMysqlFullAchievements({ id });
        return { ok: true, achievement: refreshed[0] };
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    const idx = this.db!.achievements.findIndex((a) => a.id === id);
    if (idx === -1) return { ok: false, error: 'Prestasi tidak ditemukan.' };
    const existing = this.db!.achievements[idx];

    const levelId = input.level_id ?? existing.level_id;
    const rankLabel = input.rank_label ?? existing.rank_label;
    const partType = input.participation_type ?? existing.participation_type;
    const computedPoints = this.computeAchievementPointsPreview(levelId, rankLabel, partType);
    const mentorSource =
      input.mentors ??
      existing.mentors.map((m) => ({
        teacher_id: m.teacher_id,
        contribution_pct: m.contribution_pct,
      }));

    const updated: StoredAchievement = {
      ...existing,
      title: input.title ?? existing.title,
      unit_id: input.unit_id ?? existing.unit_id,
      class_snapshot: input.class_snapshot ?? existing.class_snapshot,
      category_id: input.category_id ?? existing.category_id,
      level_id: levelId,
      organizer: input.organizer ?? existing.organizer,
      event_date: input.event_date ?? existing.event_date,
      participation_type: partType,
      rank_label: rankLabel,
      computed_points: computedPoints,
      description: input.description ?? existing.description,
      photo_url: input.photo_url !== undefined ? input.photo_url : existing.photo_url,
      certificate_url: input.certificate_url !== undefined ? input.certificate_url : existing.certificate_url,
      certificate_name: input.certificate_name !== undefined ? input.certificate_name : existing.certificate_name,
      member_ids: input.member_ids ? Array.from(new Set(input.member_ids)) : existing.member_ids,
      mentors: mentorSource.map((m) => ({
        teacher_id: m.teacher_id,
        contribution_pct: m.contribution_pct,
        mentor_points: round2((computedPoints * m.contribution_pct) / 100),
      })),
      updated_at: new Date().toISOString(),
    };
    this.db!.achievements[idx] = updated;
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'achievement',
      entity_id: id,
      entity_ref: updated.achievement_no,
      action: 'Ubah Data Prestasi',
      from_status: existing.status,
      to_status: updated.status,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: `Memperbarui ${updated.title}. Poin terkalkulasi ulang: ${computedPoints}.`,
    });
    return { ok: true, achievement: this.enrichAchievementPreview(updated) };
  }

  public async transitionAchievementStatus(
    id: number,
    targetStatus: AchievementStatus,
    actor: UserPublic,
    notes?: string
  ): Promise<{ ok: true; achievement: Achievement } | { ok: false; error: string; statusCode?: number }> {
    const ach = await this.getAchievementById(id);
    if (!ach) return { ok: false, error: 'Prestasi tidak ditemukan.', statusCode: 404 };
    const from = ach.status;

    if (targetStatus === 'Submitted') {
      if (!['Draft', 'Rejected'].includes(from)) {
        return { ok: false, error: `Status ${from} tidak dapat diajukan kembali.`, statusCode: 400 };
      }
      if (actor.role === 'guru_operator' && actor.unit_id && ach.unit_id !== actor.unit_id) {
        return { ok: false, error: 'Anda hanya dapat mengajukan prestasi unit Anda.', statusCode: 403 };
      }
    } else if (targetStatus === 'Unit Verified') {
      if (!['admin_yayasan', 'kepala_unit'].includes(actor.role)) {
        return { ok: false, error: 'Hanya Kepala Unit atau Admin Yayasan yang dapat memverifikasi.', statusCode: 403 };
      }
      if (actor.role === 'kepala_unit' && actor.unit_id && ach.unit_id !== actor.unit_id) {
        return { ok: false, error: 'Anda hanya dapat memverifikasi prestasi dari unit Anda.', statusCode: 403 };
      }
      if (from !== 'Submitted') {
        return { ok: false, error: 'Hanya pengajuan berstatus Diajukan yang dapat diverifikasi unit.', statusCode: 400 };
      }
    } else if (targetStatus === 'Foundation Approved') {
      if (actor.role !== 'admin_yayasan') {
        return { ok: false, error: 'Hanya Admin Yayasan yang dapat mengesahkan prestasi.', statusCode: 403 };
      }
      if (!['Unit Verified', 'Submitted'].includes(from)) {
        return { ok: false, error: 'Prestasi harus berstatus Terverifikasi Unit sebelum disahkan.', statusCode: 400 };
      }
    } else if (targetStatus === 'Published') {
      if (actor.role !== 'admin_yayasan') {
        return { ok: false, error: 'Hanya Admin Yayasan yang dapat mempublikasikan prestasi.', statusCode: 403 };
      }
      if (from !== 'Foundation Approved') {
        return { ok: false, error: 'Hanya prestasi Disahkan Yayasan yang dapat dipublikasikan.', statusCode: 400 };
      }
    } else if (targetStatus === 'Rejected') {
      if (!['admin_yayasan', 'kepala_unit'].includes(actor.role)) {
        return { ok: false, error: 'Anda tidak memiliki hak untuk menolak pengajuan.', statusCode: 403 };
      }
      if (actor.role === 'kepala_unit' && actor.unit_id && ach.unit_id !== actor.unit_id) {
        return { ok: false, error: 'Anda hanya dapat menolak prestasi dari unit Anda.', statusCode: 403 };
      }
      if (!notes || notes.trim().length < 5) {
        return { ok: false, error: 'Alasan penolakan wajib diisi minimal 5 karakter.', statusCode: 400 };
      }
    } else {
      return { ok: false, error: 'Perubahan status tidak valid.', statusCode: 400 };
    }

    const actionLabels: Record<AchievementStatus, string> = {
      Draft: 'Simpan Draf',
      Submitted: 'Ajukan Verifikasi',
      'Unit Verified': 'Verifikasi Unit',
      'Foundation Approved': 'Pengesahan Yayasan',
      Published: 'Publikasi Resmi',
      Rejected: 'Pengembalian / Revisi',
    };
    const now = new Date().toISOString();
    const rejectionReason = targetStatus === 'Rejected' ? notes!.trim() : null;
    const verifiedBy = targetStatus === 'Unit Verified' ? actor.id : ach.verified_by;
    const verifiedAt = targetStatus === 'Unit Verified' ? now : ach.verified_at;
    const approvedBy = targetStatus === 'Foundation Approved' ? actor.id : ach.approved_by;
    const approvedAt = targetStatus === 'Foundation Approved' ? now : ach.approved_at;
    const publishedAt = targetStatus === 'Published' ? now : ach.published_at;

    if (this.mode === 'mysql' && this.pool) {
      await this.pool.execute(
        `UPDATE achievements
         SET status=?, rejection_reason=?, verified_by=?, verified_at=?, approved_by=?, approved_at=?, published_at=?
         WHERE id=?`,
        [
          targetStatus,
          rejectionReason,
          verifiedBy,
          toMysqlTimestamp(verifiedAt),
          approvedBy,
          toMysqlTimestamp(approvedAt),
          toMysqlTimestamp(publishedAt),
          id,
        ]
      );
      await this.insertAuditMysql({
        entity_type: 'achievement',
        entity_id: id,
        entity_ref: ach.achievement_no,
        action: actionLabels[targetStatus],
        from_status: from,
        to_status: targetStatus,
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_role: actor.role,
        notes: notes?.trim() || `Status diperbarui dari ${from} menjadi ${targetStatus}.`,
      });
      const updated = await this.getAchievementById(id);
      return { ok: true, achievement: updated! };
    }

    const idx = this.db!.achievements.findIndex((a) => a.id === id);
    const updated: StoredAchievement = {
      ...this.db!.achievements[idx],
      status: targetStatus,
      rejection_reason: rejectionReason,
      verified_by: verifiedBy,
      verified_at: verifiedAt,
      approved_by: approvedBy,
      approved_at: approvedAt,
      published_at: publishedAt,
      updated_at: now,
    };
    this.db!.achievements[idx] = updated;
    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'achievement',
      entity_id: id,
      entity_ref: updated.achievement_no,
      action: actionLabels[targetStatus],
      from_status: from,
      to_status: targetStatus,
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: notes?.trim() || `Status diperbarui dari ${from} menjadi ${targetStatus}.`,
    });
    return { ok: true, achievement: this.enrichAchievementPreview(updated) };
  }

  // ---- Leaderboards ----
  public async getUnitLeaderboard(year?: string): Promise<UnitLeaderboardRow[]> {
    const meta = await this.getMeta();
    const allAch = await this.listAchievements({ year });
    const official = allAch.filter((a) => OFFICIAL_STATUSES.includes(a.status));
    const allStudents = await this.listStudents({ status: 'Aktif' });

    return meta.units
      .map((u) => {
        const list = official.filter((a) => a.unit_id === u.id);
        return {
          unit_id: u.id,
          code: u.code,
          name: u.name,
          head_name: u.head_name,
          total_achievements: list.length,
          total_points: round2(list.reduce((sum, a) => sum + a.computed_points, 0)),
          juara_1: list.filter((a) => a.rank_label === 'Juara 1').length,
          juara_2: list.filter((a) => a.rank_label === 'Juara 2').length,
          juara_3: list.filter((a) => a.rank_label === 'Juara 3').length,
          national_plus: list.filter((a) => a.level_id >= 4).length,
          student_count: allStudents.filter((s) => s.unit_id === u.id).length,
        };
      })
      .sort((a, b) => b.total_points - a.total_points || b.juara_1 - a.juara_1);
  }

  public async getStudentLeaderboard(filters: { unit_id?: number; year?: string }): Promise<StudentLeaderboardRow[]> {
    const meta = await this.getMeta();
    const students = await this.listStudents({ unit_id: filters.unit_id });
    const allAch = await this.listAchievements({ unit_id: filters.unit_id, year: filters.year });
    const official = allAch.filter((a) => OFFICIAL_STATUSES.includes(a.status));

    const rows: StudentLeaderboardRow[] = [];
    for (const s of students) {
      const mine = official.filter((a) => a.members.some((m) => m.student_id === s.id));
      if (mine.length === 0) continue;
      const maxLevelId = Math.max(...mine.map((a) => a.level_id));
      const highestLevel = meta.levels.find((l) => l.id === maxLevelId)?.name ?? '-';
      rows.push({
        student_id: s.id,
        nis: s.nis,
        nisn: s.nisn,
        full_name: s.full_name,
        unit_id: s.unit_id,
        unit_name: s.unit_name ?? meta.units.find((u) => u.id === s.unit_id)?.name ?? '-',
        class_name: s.class_name,
        total_points: round2(mine.reduce((sum, a) => sum + a.computed_points, 0)),
        total_achievements: mine.length,
        juara_1: mine.filter((a) => a.rank_label === 'Juara 1').length,
        juara_2: mine.filter((a) => a.rank_label === 'Juara 2').length,
        juara_3: mine.filter((a) => a.rank_label === 'Juara 3').length,
        highest_level: highestLevel,
      });
    }
    return rows.sort((a, b) => b.total_points - a.total_points || b.juara_1 - a.juara_1);
  }

  public async getMentorLeaderboard(filters: { unit_id?: number; year?: string }): Promise<MentorLeaderboardRow[]> {
    const meta = await this.getMeta();
    const teachers = await this.listTeachers({ unit_id: filters.unit_id });
    const allAch = await this.listAchievements({ unit_id: filters.unit_id, year: filters.year });
    const official = allAch.filter((a) => OFFICIAL_STATUSES.includes(a.status));

    const rows: MentorLeaderboardRow[] = [];
    for (const t of teachers) {
      const mine = official.filter((a) => a.mentors.some((m) => m.teacher_id === t.id));
      if (mine.length === 0) continue;
      const pts = mine.reduce((sum, a) => {
        const entry = a.mentors.find((m) => m.teacher_id === t.id);
        return sum + (entry ? entry.mentor_points : 0);
      }, 0);
      rows.push({
        teacher_id: t.id,
        employee_id: t.employee_id,
        full_name: t.full_name,
        unit_id: t.unit_id,
        unit_name: t.unit_name ?? meta.units.find((u) => u.id === t.unit_id)?.name ?? '-',
        position: t.position,
        total_points: round2(pts),
        mentored_count: mine.length,
        juara_1: mine.filter((a) => a.rank_label === 'Juara 1').length,
        juara_2: mine.filter((a) => a.rank_label === 'Juara 2').length,
        juara_3: mine.filter((a) => a.rank_label === 'Juara 3').length,
      });
    }
    return rows.sort((a, b) => b.total_points - a.total_points || b.juara_1 - a.juara_1);
  }

  // ---- Dashboard ----
  public async getDashboardSummary(filters: { unit_id?: number; year?: string }): Promise<DashboardSummary> {
    const allUnfiltered = await this.listAchievements({});
    const allFiltered = allUnfiltered.filter(
      (a) =>
        (!filters.unit_id || a.unit_id === filters.unit_id) &&
        (!filters.year || a.event_date.startsWith(filters.year))
    );
    const official = allFiltered.filter((a) => OFFICIAL_STATUSES.includes(a.status));

    const achievingStudentIds = new Set<number>();
    official.forEach((a) => a.members.forEach((m) => achievingStudentIds.add(m.student_id)));

    const levelCounts = {
      kecamatan: official.filter((a) => a.level_id === 1).length,
      kabupaten: official.filter((a) => a.level_id === 2).length,
      provinsi: official.filter((a) => a.level_id === 3).length,
      nasional: official.filter((a) => a.level_id === 4).length,
      internasional: official.filter((a) => a.level_id === 5).length,
    };

    const monthlyTrend = MONTH_LABELS.map((label, idx) => {
      const mm = String(idx + 1).padStart(2, '0');
      const items = official.filter((a) => a.event_date.slice(5, 7) === mm);
      return {
        month: label,
        total: items.length,
        points: round2(items.reduce((sum, a) => sum + a.computed_points, 0)),
      };
    });

    const catMap = new Map<string, { name: string; count: number; points: number }>();
    for (const a of official) {
      const catName = a.category_name ?? 'Lainnya';
      const cur = catMap.get(catName) ?? { name: catName, count: 0, points: 0 };
      cur.count += 1;
      cur.points = round2(cur.points + a.computed_points);
      catMap.set(catName, cur);
    }

    const pendingQueue = allUnfiltered
      .filter((a) => ['Submitted', 'Unit Verified'].includes(a.status))
      .filter((a) => !filters.unit_id || a.unit_id === filters.unit_id)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    return {
      total_official: official.length,
      total_all: allFiltered.length,
      total_students_achieving: achievingStudentIds.size,
      pending_verification: allUnfiltered.filter((a) => a.status === 'Submitted').length,
      pending_foundation: allUnfiltered.filter((a) => a.status === 'Unit Verified').length,
      level_counts: levelCounts,
      monthly_trend: monthlyTrend,
      category_distribution: Array.from(catMap.values()).sort((a, b) => b.count - a.count),
      unit_rankings: await this.getUnitLeaderboard(filters.year),
      top_mentors: (await this.getMentorLeaderboard(filters)).slice(0, 6),
      recent_achievements: [...official]
        .sort((a, b) => b.event_date.localeCompare(a.event_date))
        .slice(0, 6),
      pending_queue: pendingQueue.slice(0, 6),
      data_source: this.mode,
    };
  }

  // ---- Point Matrix & Settings ----
  public async updatePointMatrix(
    entries: PointMatrixEntry[],
    settings: Partial<SystemSettings>,
    recalculateAll: boolean,
    actor: UserPublic
  ) {
    const cleanEntries = entries.map((e) => ({
      level_id: e.level_id,
      rank_label: e.rank_label,
      base_points: Math.max(0, Math.round(e.base_points)),
    }));

    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        for (const e of cleanEntries) {
          await conn.execute(
            `INSERT INTO point_matrix (level_id, rank_label, base_points) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE base_points = VALUES(base_points)`,
            [e.level_id, e.rank_label, e.base_points]
          );
        }
        if (settings.team_multiplier !== undefined) {
          const val = Math.max(0.1, Math.min(2, Number(settings.team_multiplier)));
          await conn.execute(
            `INSERT INTO system_settings (setting_key, setting_value) VALUES ('team_multiplier', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
            [String(val)]
          );
        }
        if (settings.foundation_name?.trim()) {
          await conn.execute(
            `INSERT INTO system_settings (setting_key, setting_value) VALUES ('foundation_name', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
            [settings.foundation_name.trim()]
          );
        }
        if (settings.foundation_address?.trim()) {
          await conn.execute(
            `INSERT INTO system_settings (setting_key, setting_value) VALUES ('foundation_address', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
            [settings.foundation_address.trim()]
          );
        }

        let recalculatedCount = 0;
        if (recalculateAll) {
          const [achRows] = await conn.execute<RowDataPacket[]>(
            `SELECT id, level_id, rank_label, participation_type FROM achievements`
          );
          for (const a of achRows) {
            const pts = await this.computePointsMysql(
              Number(a.level_id),
              a.rank_label as RankLabel,
              a.participation_type as ParticipationType,
              conn
            );
            await conn.execute(`UPDATE achievements SET computed_points = ? WHERE id = ?`, [pts, Number(a.id)]);
            await conn.execute(
              `UPDATE achievement_mentors SET mentor_points = ROUND((? * contribution_pct) / 100, 2) WHERE achievement_id = ?`,
              [pts, Number(a.id)]
            );
            recalculatedCount++;
          }
        }

        await this.insertAuditMysql(
          {
            entity_type: 'settings',
            entity_id: null,
            entity_ref: 'MATRIKS-POIN',
            action: 'Perbarui Matriks Poin',
            from_status: null,
            to_status: recalculateAll ? `Recalc ${recalculatedCount}` : 'Baru',
            actor_id: actor.id,
            actor_name: actor.full_name,
            actor_role: actor.role,
            notes: recalculateAll
              ? `Memperbarui matriks poin dan menghitung ulang ${recalculatedCount} prestasi.`
              : `Memperbarui matriks poin untuk pengajuan berikutnya.`,
          },
          conn
        );
        await conn.commit();
        const ref = await this.loadMysqlReferenceData();
        return {
          point_matrix: ref.point_matrix,
          settings: ref.settings,
          recalculated: recalculatedCount,
        };
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    this.db!.point_matrix = cleanEntries;
    if (settings.team_multiplier !== undefined) {
      this.db!.settings.team_multiplier = Math.max(0.1, Math.min(2, Number(settings.team_multiplier)));
    }
    if (settings.foundation_name?.trim()) {
      this.db!.settings.foundation_name = settings.foundation_name.trim();
    }
    if (settings.foundation_address?.trim()) {
      this.db!.settings.foundation_address = settings.foundation_address.trim();
    }

    let recalculatedCount = 0;
    if (recalculateAll) {
      this.db!.achievements = this.db!.achievements.map((a) => {
        const pts = this.computeAchievementPointsPreview(a.level_id, a.rank_label, a.participation_type);
        recalculatedCount++;
        return {
          ...a,
          computed_points: pts,
          mentors: a.mentors.map((m) => ({
            ...m,
            mentor_points: round2((pts * m.contribution_pct) / 100),
          })),
        };
      });
    }

    this.savePreviewDb();
    this.addAuditPreview({
      entity_type: 'settings',
      entity_id: null,
      entity_ref: 'MATRIKS-POIN',
      action: 'Perbarui Matriks Poin',
      from_status: null,
      to_status: recalculateAll ? `Recalc ${recalculatedCount}` : 'Baru',
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_role: actor.role,
      notes: recalculateAll
        ? `Memperbarui matriks poin (pengali kelompok ${this.db!.settings.team_multiplier}) dan menghitung ulang ${recalculatedCount} prestasi.`
        : `Memperbarui matriks poin untuk pengajuan berikutnya.`,
    });

    return {
      point_matrix: this.db!.point_matrix,
      settings: this.db!.settings,
      recalculated: recalculatedCount,
    };
  }

  public async listAuditLogs(limit = 150): Promise<AuditLog[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT id, entity_type, entity_id, entity_ref, action, from_status, to_status, actor_id, actor_name, actor_role, notes, created_at
         FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ${safeLimit}`
      );
      return rows.map((r) => ({
        id: Number(r.id),
        entity_type: String(r.entity_type),
        entity_id: r.entity_id === null || r.entity_id === undefined ? null : Number(r.entity_id),
        entity_ref: String(r.entity_ref || ''),
        action: String(r.action),
        from_status: r.from_status ? String(r.from_status) : null,
        to_status: r.to_status ? String(r.to_status) : null,
        actor_id: r.actor_id === null || r.actor_id === undefined ? null : Number(r.actor_id),
        actor_name: String(r.actor_name),
        actor_role: String(r.actor_role),
        notes: String(r.notes || ''),
        created_at: toIsoOrNull(r.created_at) || new Date().toISOString(),
      }));
    }
    return this.db!.audit_logs.slice(0, safeLimit);
  }
}

export const repo = new AamsRepository();
