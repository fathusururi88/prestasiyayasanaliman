import fs from 'fs';
import path from 'path';
import mysql, { Pool, RowDataPacket } from 'mysql2/promise';
import {
  Achievement,
  AchievementStatus,
  AuditLog,
  DashboardSummary,
  MentorLeaderboardRow,
  OFFICIAL_STATUSES,
  PointMatrixEntry,
  RankLabel,
  Student,
  StudentLeaderboardRow,
  SystemSettings,
  Teacher,
  UnitLeaderboardRow,
  UserPublic,
} from '../src/shared/types.js';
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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

class AamsRepository {
  private pool: Pool | null = null;
  private mode: 'mysql' | 'preview' = 'preview';
  private db: PreviewDatabase;
  private initialized = false;

  constructor() {
    this.db = this.loadPreviewDb();
  }

  public getMode(): 'mysql' | 'preview' {
    return this.mode;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    const host = process.env.DB_HOST?.trim();
    const database = process.env.DB_NAME?.trim();
    const user = process.env.DB_USER?.trim();
    const password = process.env.DB_PASSWORD ?? '';
    const port = Number(process.env.DB_PORT || 3306);

    if (host && database && user) {
      try {
        this.pool = mysql.createPool({
          host,
          port,
          database,
          user,
          password,
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0,
          charset: 'utf8mb4',
        });
        await this.pool.query('SELECT 1');
        this.mode = 'mysql';
        await this.syncFromMysqlIfAvailable();
      } catch (err) {
        console.warn('[AAMS] Koneksi MySQL belum tersedia, beralih ke mode preview lokal:', (err as Error).message);
        this.pool = null;
        this.mode = 'preview';
      }
    } else {
      this.mode = 'preview';
    }
    this.initialized = true;
  }

  /**
   * Sinkronisasi awal apabila tabel MySQL Hostinger sudah diisi;
   * menjaga kompatibilitas skema penuh dengan mysql2/promise prepared statements.
   */
  private async syncFromMysqlIfAvailable(): Promise<void> {
    if (!this.pool) return;
    const [unitRows] = await this.pool.execute<RowDataPacket[]>('SELECT id, code, name, level_group, head_name, description FROM educational_units ORDER BY id');
    if (unitRows.length > 0) {
      this.db.units = unitRows.map((r) => ({
        id: Number(r.id),
        code: String(r.code),
        name: String(r.name),
        level_group: String(r.level_group),
        head_name: String(r.head_name),
        description: String(r.description || ''),
      }));
    }
    const [catRows] = await this.pool.execute<RowDataPacket[]>('SELECT id, name, group_type FROM achievement_categories ORDER BY id');
    if (catRows.length > 0) {
      this.db.categories = catRows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        group_type: r.group_type,
      }));
    }
    const [lvlRows] = await this.pool.execute<RowDataPacket[]>('SELECT id, code, name, sort_order FROM competition_levels ORDER BY sort_order');
    if (lvlRows.length > 0) {
      this.db.levels = lvlRows.map((r) => ({
        id: Number(r.id),
        code: r.code,
        name: String(r.name),
        sort_order: Number(r.sort_order),
      }));
    }
    const [settingRows] = await this.pool.execute<RowDataPacket[]>('SELECT setting_key, setting_value FROM system_settings');
    for (const s of settingRows) {
      if (s.setting_key === 'team_multiplier') {
        const val = Number(s.setting_value);
        if (!Number.isNaN(val) && val > 0 && val <= 2) this.db.settings.team_multiplier = val;
      }
      if (s.setting_key === 'foundation_name') this.db.settings.foundation_name = String(s.setting_value);
      if (s.setting_key === 'foundation_address') this.db.settings.foundation_address = String(s.setting_value);
    }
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
          Array.isArray(parsed.achievements)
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

  private savePreviewDb(data: PreviewDatabase = this.db): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.warn('[AAMS] Gagal menyimpan preview-db.json:', (err as Error).message);
    }
  }

  private async mysqlExec(sql: string, params: unknown[]): Promise<void> {
    if (this.mode !== 'mysql' || !this.pool) return;
    try {
      await this.pool.execute(sql, params as never[]);
    } catch (err) {
      console.warn('[AAMS] Peringatan sinkronisasi MySQL:', (err as Error).message);
    }
  }

  private addAudit(entry: Omit<StoredAuditLog, 'id' | 'created_at'>): AuditLog {
    const id = ++this.db.counters.audit;
    const log: StoredAuditLog = {
      id,
      ...entry,
      created_at: new Date().toISOString(),
    };
    this.db.audit_logs.unshift(log);
    this.savePreviewDb();
    void this.mysqlExec(
      `INSERT INTO audit_logs (entity_type, entity_id, entity_ref, action, from_status, to_status, actor_id, actor_name, actor_role, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        log.entity_type,
        log.entity_id,
        log.entity_ref,
        log.action,
        log.from_status,
        log.to_status,
        log.actor_id,
        log.actor_name,
        log.actor_role,
        log.notes,
      ]
    );
    return log;
  }

  public computeBasePoints(levelId: number, rankLabel: RankLabel): number {
    const found = this.db.point_matrix.find(
      (m) => m.level_id === levelId && m.rank_label === rankLabel
    );
    return found ? found.base_points : 0;
  }

  public computeAchievementPoints(
    levelId: number,
    rankLabel: RankLabel,
    participationType: 'Individu' | 'Kelompok'
  ): number {
    const base = this.computeBasePoints(levelId, rankLabel);
    if (participationType === 'Kelompok') {
      return round2(base * this.db.settings.team_multiplier);
    }
    return base;
  }

  // ---- Metadata & Auth ----
  public getMeta() {
    return {
      units: this.db.units,
      categories: this.db.categories,
      levels: this.db.levels,
      point_matrix: this.db.point_matrix,
      settings: this.db.settings,
      data_source: this.mode,
    };
  }

  public getDemoAccounts(): Array<{
    email: string;
    full_name: string;
    role: UserPublic['role'];
    unit_name: string | null;
    position: string;
  }> {
    return this.db.users
      .filter((u) => u.is_demo && u.is_active)
      .map((u) => ({
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        unit_name: u.unit_id ? this.db.units.find((un) => un.id === u.unit_id)?.name ?? null : null,
        position: u.position,
      }));
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    return this.db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  public toPublicUser(user: StoredUser): UserPublic {
    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      unit_id: user.unit_id,
      unit_name: user.unit_id ? this.db.units.find((u) => u.id === user.unit_id)?.name ?? null : null,
      position: user.position,
      is_active: user.is_active,
    };
  }

  // ---- Students ----
  private enrichStudent(student: StoredStudent): Student {
    const unit = this.db.units.find((u) => u.id === student.unit_id);
    const officialAchs = this.db.achievements.filter(
      (a) => OFFICIAL_STATUSES.includes(a.status) && a.member_ids.includes(student.id)
    );
    const totalPoints = round2(officialAchs.reduce((acc, a) => acc + a.computed_points, 0));
    return {
      ...student,
      unit_name: unit?.name ?? '-',
      total_points: totalPoints,
      achievement_count: officialAchs.length,
    };
  }

  public listStudents(filters: { q?: string; unit_id?: number; status?: string }): Student[] {
    const q = filters.q?.trim().toLowerCase() || '';
    return this.db.students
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
      .map((s) => this.enrichStudent(s))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'));
  }

  public getStudentPortfolio(studentId: number) {
    const student = this.db.students.find((s) => s.id === studentId);
    if (!student) return null;
    const enriched = this.enrichStudent(student);
    const allAch = this.db.achievements
      .filter((a) => a.member_ids.includes(studentId))
      .sort((a, b) => b.event_date.localeCompare(a.event_date))
      .map((a) => this.enrichAchievement(a));
    return {
      student: enriched,
      achievements: allAch,
      official_count: allAch.filter((a) => OFFICIAL_STATUSES.includes(a.status)).length,
    };
  }

  public createStudent(
    input: Omit<StoredStudent, 'id'>,
    actor: UserPublic
  ): { ok: true; student: Student } | { ok: false; error: string } {
    if (this.db.students.some((s) => s.nis.toLowerCase() === input.nis.toLowerCase())) {
      return { ok: false, error: `NIS ${input.nis} sudah terdaftar.` };
    }
    if (this.db.students.some((s) => s.nisn.toLowerCase() === input.nisn.toLowerCase())) {
      return { ok: false, error: `NISN ${input.nisn} sudah terdaftar.` };
    }
    const id = ++this.db.counters.student;
    const row: StoredStudent = { id, ...input };
    this.db.students.push(row);
    this.savePreviewDb();
    void this.mysqlExec(
      `INSERT INTO students (nis, nisn, full_name, gender, unit_id, class_name, entry_year, status, photo_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [row.nis, row.nisn, row.full_name, row.gender, row.unit_id, row.class_name, row.entry_year, row.status, row.photo_url]
    );
    this.addAudit({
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
    return { ok: true, student: this.enrichStudent(row) };
  }

  public updateStudent(
    id: number,
    input: Partial<Omit<StoredStudent, 'id'>>,
    actor: UserPublic
  ): { ok: true; student: Student } | { ok: false; error: string } {
    const idx = this.db.students.findIndex((s) => s.id === id);
    if (idx === -1) return { ok: false, error: 'Data siswa tidak ditemukan.' };
    const existing = this.db.students[idx];
    if (
      input.nis &&
      input.nis.toLowerCase() !== existing.nis.toLowerCase() &&
      this.db.students.some((s) => s.nis.toLowerCase() === input.nis!.toLowerCase())
    ) {
      return { ok: false, error: `NIS ${input.nis} sudah digunakan.` };
    }
    if (
      input.nisn &&
      input.nisn.toLowerCase() !== existing.nisn.toLowerCase() &&
      this.db.students.some((s) => s.nisn.toLowerCase() === input.nisn!.toLowerCase())
    ) {
      return { ok: false, error: `NISN ${input.nisn} sudah digunakan.` };
    }
    const updated: StoredStudent = { ...existing, ...input };
    this.db.students[idx] = updated;
    this.savePreviewDb();
    void this.mysqlExec(
      `UPDATE students SET nis=?, nisn=?, full_name=?, gender=?, unit_id=?, class_name=?, entry_year=?, status=?, photo_url=? WHERE id=?`,
      [
        updated.nis,
        updated.nisn,
        updated.full_name,
        updated.gender,
        updated.unit_id,
        updated.class_name,
        updated.entry_year,
        updated.status,
        updated.photo_url,
        id,
      ]
    );
    this.addAudit({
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
    return { ok: true, student: this.enrichStudent(updated) };
  }

  public bulkImportStudents(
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
    let imported = 0;
    const errors: Array<{ row: number; reason: string }> = [];
    rows.forEach((r, idx) => {
      const unit = this.db.units.find(
        (u) =>
          u.code.toLowerCase() === r.unit_code.trim().toLowerCase() ||
          u.name.toLowerCase() === r.unit_code.trim().toLowerCase()
      );
      if (!unit) {
        errors.push({ row: idx + 1, reason: `Unit "${r.unit_code}" tidak dikenali.` });
        return;
      }
      const res = this.createStudent(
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
    });
    return { imported, failed: errors.length, errors };
  }

  // ---- Teachers ----
  private enrichTeacher(teacher: StoredTeacher): Teacher {
    const unit = this.db.units.find((u) => u.id === teacher.unit_id);
    const officialMentored = this.db.achievements.filter(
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

  public listTeachers(filters: { q?: string; unit_id?: number }): Teacher[] {
    const q = filters.q?.trim().toLowerCase() || '';
    return this.db.teachers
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
      .map((t) => this.enrichTeacher(t))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'));
  }

  public getTeacherDetail(teacherId: number) {
    const teacher = this.db.teachers.find((t) => t.id === teacherId);
    if (!teacher) return null;
    const enriched = this.enrichTeacher(teacher);
    const mentored = this.db.achievements
      .filter((a) => a.mentors.some((m) => m.teacher_id === teacherId))
      .sort((a, b) => b.event_date.localeCompare(a.event_date))
      .map((a) => this.enrichAchievement(a));
    return { teacher: enriched, achievements: mentored };
  }

  public createTeacher(
    input: Omit<StoredTeacher, 'id'>,
    actor: UserPublic
  ): { ok: true; teacher: Teacher } | { ok: false; error: string } {
    if (this.db.teachers.some((t) => t.employee_id.toLowerCase() === input.employee_id.toLowerCase())) {
      return { ok: false, error: `NIP/ID Pegawai ${input.employee_id} sudah terdaftar.` };
    }
    const id = ++this.db.counters.teacher;
    const row: StoredTeacher = { id, ...input };
    this.db.teachers.push(row);
    this.savePreviewDb();
    void this.mysqlExec(
      `INSERT INTO teachers (employee_id, full_name, unit_id, position, employment_status, photo_url) VALUES (?, ?, ?, ?, ?, ?)`,
      [row.employee_id, row.full_name, row.unit_id, row.position, row.employment_status, row.photo_url]
    );
    this.addAudit({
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
    return { ok: true, teacher: this.enrichTeacher(row) };
  }

  public updateTeacher(
    id: number,
    input: Partial<Omit<StoredTeacher, 'id'>>,
    actor: UserPublic
  ): { ok: true; teacher: Teacher } | { ok: false; error: string } {
    const idx = this.db.teachers.findIndex((t) => t.id === id);
    if (idx === -1) return { ok: false, error: 'Data guru tidak ditemukan.' };
    const existing = this.db.teachers[idx];
    const updated: StoredTeacher = { ...existing, ...input };
    this.db.teachers[idx] = updated;
    this.savePreviewDb();
    this.addAudit({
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
    return { ok: true, teacher: this.enrichTeacher(updated) };
  }

  // ---- Achievements ----
  private enrichAchievement(a: StoredAchievement): Achievement {
    const unit = this.db.units.find((u) => u.id === a.unit_id);
    const cat = this.db.categories.find((c) => c.id === a.category_id);
    const lvl = this.db.levels.find((l) => l.id === a.level_id);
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
        const s = this.db.students.find((x) => x.id === sid);
        return {
          student_id: sid,
          student_name: s?.full_name ?? 'Siswa',
          nis: s?.nis ?? '-',
          class_name: s?.class_name ?? '-',
        };
      }),
      mentors: a.mentors.map((m) => {
        const t = this.db.teachers.find((x) => x.id === m.teacher_id);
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

  public listAchievements(filters: {
    q?: string;
    unit_id?: number;
    category_id?: number;
    level_id?: number;
    status?: string;
    year?: string;
    publishedOnly?: boolean;
  }): Achievement[] {
    const q = filters.q?.trim().toLowerCase() || '';
    return this.db.achievements
      .filter((a) => {
        if (filters.publishedOnly && a.status !== 'Published') return false;
        if (filters.unit_id && a.unit_id !== filters.unit_id) return false;
        if (filters.category_id && a.category_id !== filters.category_id) return false;
        if (filters.level_id && a.level_id !== filters.level_id) return false;
        if (filters.status && a.status !== filters.status) return false;
        if (filters.year && !a.event_date.startsWith(filters.year)) return false;
        if (q) {
          const memberNames = a.member_ids
            .map((sid) => this.db.students.find((s) => s.id === sid)?.full_name ?? '')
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
      .map((a) => this.enrichAchievement(a))
      .sort((a, b) => b.event_date.localeCompare(a.event_date) || b.id - a.id);
  }

  public getAchievementById(id: number): Achievement | null {
    const found = this.db.achievements.find((a) => a.id === id);
    return found ? this.enrichAchievement(found) : null;
  }

  private generateAchievementNo(eventDate: string): string {
    const year = /^\d{4}/.test(eventDate) ? eventDate.slice(0, 4) : String(new Date().getFullYear());
    const seq = ++this.db.counters.achievement_seq;
    return `ALM-${year}-${String(seq).padStart(4, '0')}`;
  }

  public createAchievement(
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
  ): Achievement {
    const computedPoints = this.computeAchievementPoints(
      input.level_id,
      input.rank_label,
      input.participation_type
    );
    const id = ++this.db.counters.achievement;
    const now = new Date().toISOString();
    const initialStatus: AchievementStatus = input.submit_now ? 'Submitted' : 'Draft';
    const row: StoredAchievement = {
      id,
      achievement_no: this.generateAchievementNo(input.event_date),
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
      member_ids: Array.from(new Set(input.member_ids)),
      mentors: input.mentors.map((m) => ({
        teacher_id: m.teacher_id,
        contribution_pct: m.contribution_pct,
        mentor_points: round2((computedPoints * m.contribution_pct) / 100),
      })),
    };
    this.db.achievements.unshift(row);
    this.savePreviewDb();
    this.addAudit({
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
    return this.enrichAchievement(row);
  }

  public updateAchievement(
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
  ): { ok: true; achievement: Achievement } | { ok: false; error: string } {
    const idx = this.db.achievements.findIndex((a) => a.id === id);
    if (idx === -1) return { ok: false, error: 'Prestasi tidak ditemukan.' };
    const existing = this.db.achievements[idx];

    const levelId = input.level_id ?? existing.level_id;
    const rankLabel = input.rank_label ?? existing.rank_label;
    const partType = input.participation_type ?? existing.participation_type;
    const computedPoints = this.computeAchievementPoints(levelId, rankLabel, partType);
    const mentorSource = input.mentors ?? existing.mentors.map((m) => ({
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
    this.db.achievements[idx] = updated;
    this.savePreviewDb();
    this.addAudit({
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
    return { ok: true, achievement: this.enrichAchievement(updated) };
  }

  public transitionAchievementStatus(
    id: number,
    targetStatus: AchievementStatus,
    actor: UserPublic,
    notes?: string
  ): { ok: true; achievement: Achievement } | { ok: false; error: string; statusCode?: number } {
    const idx = this.db.achievements.findIndex((a) => a.id === id);
    if (idx === -1) return { ok: false, error: 'Prestasi tidak ditemukan.', statusCode: 404 };
    const ach = this.db.achievements[idx];
    const from = ach.status;

    // Authorization & workflow guards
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

    const now = new Date().toISOString();
    const updated: StoredAchievement = {
      ...ach,
      status: targetStatus,
      rejection_reason: targetStatus === 'Rejected' ? notes!.trim() : null,
      verified_by: targetStatus === 'Unit Verified' ? actor.id : ach.verified_by,
      verified_at: targetStatus === 'Unit Verified' ? now : ach.verified_at,
      approved_by: targetStatus === 'Foundation Approved' ? actor.id : ach.approved_by,
      approved_at: targetStatus === 'Foundation Approved' ? now : ach.approved_at,
      published_at: targetStatus === 'Published' ? now : ach.published_at,
      updated_at: now,
    };
    this.db.achievements[idx] = updated;
    this.savePreviewDb();

    const actionLabels: Record<AchievementStatus, string> = {
      Draft: 'Simpan Draf',
      Submitted: 'Ajukan Verifikasi',
      'Unit Verified': 'Verifikasi Unit',
      'Foundation Approved': 'Pengesahan Yayasan',
      Published: 'Publikasi Resmi',
      Rejected: 'Pengembalian / Revisi',
    };

    this.addAudit({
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

    return { ok: true, achievement: this.enrichAchievement(updated) };
  }

  // ---- Leaderboards ----
  public getUnitLeaderboard(year?: string): UnitLeaderboardRow[] {
    const official = this.db.achievements.filter(
      (a) => OFFICIAL_STATUSES.includes(a.status) && (!year || a.event_date.startsWith(year))
    );
    return this.db.units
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
          student_count: this.db.students.filter((s) => s.unit_id === u.id && s.status === 'Aktif').length,
        };
      })
      .sort((a, b) => b.total_points - a.total_points || b.juara_1 - a.juara_1);
  }

  public getStudentLeaderboard(filters: { unit_id?: number; year?: string }): StudentLeaderboardRow[] {
    const official = this.db.achievements.filter(
      (a) =>
        OFFICIAL_STATUSES.includes(a.status) &&
        (!filters.unit_id || a.unit_id === filters.unit_id) &&
        (!filters.year || a.event_date.startsWith(filters.year))
    );

    const rows: StudentLeaderboardRow[] = [];
    for (const s of this.db.students) {
      if (filters.unit_id && s.unit_id !== filters.unit_id) continue;
      const mine = official.filter((a) => a.member_ids.includes(s.id));
      if (mine.length === 0) continue;
      const maxLevelId = Math.max(...mine.map((a) => a.level_id));
      const highestLevel = this.db.levels.find((l) => l.id === maxLevelId)?.name ?? '-';
      rows.push({
        student_id: s.id,
        nis: s.nis,
        nisn: s.nisn,
        full_name: s.full_name,
        unit_id: s.unit_id,
        unit_name: this.db.units.find((u) => u.id === s.unit_id)?.name ?? '-',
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

  public getMentorLeaderboard(filters: { unit_id?: number; year?: string }): MentorLeaderboardRow[] {
    const official = this.db.achievements.filter(
      (a) =>
        OFFICIAL_STATUSES.includes(a.status) &&
        (!filters.unit_id || a.unit_id === filters.unit_id) &&
        (!filters.year || a.event_date.startsWith(filters.year))
    );

    const rows: MentorLeaderboardRow[] = [];
    for (const t of this.db.teachers) {
      if (filters.unit_id && t.unit_id !== filters.unit_id) continue;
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
        unit_name: this.db.units.find((u) => u.id === t.unit_id)?.name ?? '-',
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
  public getDashboardSummary(filters: { unit_id?: number; year?: string }): DashboardSummary {
    const allFiltered = this.db.achievements.filter(
      (a) =>
        (!filters.unit_id || a.unit_id === filters.unit_id) &&
        (!filters.year || a.event_date.startsWith(filters.year))
    );
    const official = allFiltered.filter((a) => OFFICIAL_STATUSES.includes(a.status));

    const achievingStudentIds = new Set<number>();
    official.forEach((a) => a.member_ids.forEach((sid) => achievingStudentIds.add(sid)));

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
      const catName = this.db.categories.find((c) => c.id === a.category_id)?.name ?? 'Lainnya';
      const cur = catMap.get(catName) ?? { name: catName, count: 0, points: 0 };
      cur.count += 1;
      cur.points = round2(cur.points + a.computed_points);
      catMap.set(catName, cur);
    }

    const pendingQueue = this.db.achievements
      .filter((a) => ['Submitted', 'Unit Verified'].includes(a.status))
      .filter((a) => !filters.unit_id || a.unit_id === filters.unit_id)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((a) => this.enrichAchievement(a));

    return {
      total_official: official.length,
      total_all: allFiltered.length,
      total_students_achieving: achievingStudentIds.size,
      pending_verification: this.db.achievements.filter((a) => a.status === 'Submitted').length,
      pending_foundation: this.db.achievements.filter((a) => a.status === 'Unit Verified').length,
      level_counts: levelCounts,
      monthly_trend: monthlyTrend,
      category_distribution: Array.from(catMap.values()).sort((a, b) => b.count - a.count),
      unit_rankings: this.getUnitLeaderboard(filters.year),
      top_mentors: this.getMentorLeaderboard(filters).slice(0, 6),
      recent_achievements: official
        .sort((a, b) => b.event_date.localeCompare(a.event_date))
        .slice(0, 6)
        .map((a) => this.enrichAchievement(a)),
      pending_queue: pendingQueue.slice(0, 6),
      data_source: this.mode,
    };
  }

  // ---- Point Matrix & Settings ----
  public updatePointMatrix(
    entries: PointMatrixEntry[],
    settings: Partial<SystemSettings>,
    recalculateAll: boolean,
    actor: UserPublic
  ) {
    this.db.point_matrix = entries.map((e) => ({
      level_id: e.level_id,
      rank_label: e.rank_label,
      base_points: Math.max(0, Math.round(e.base_points)),
    }));
    if (settings.team_multiplier !== undefined) {
      this.db.settings.team_multiplier = Math.max(0.1, Math.min(2, Number(settings.team_multiplier)));
    }
    if (settings.foundation_name?.trim()) {
      this.db.settings.foundation_name = settings.foundation_name.trim();
    }
    if (settings.foundation_address?.trim()) {
      this.db.settings.foundation_address = settings.foundation_address.trim();
    }

    let recalculatedCount = 0;
    if (recalculateAll) {
      this.db.achievements = this.db.achievements.map((a) => {
        const pts = this.computeAchievementPoints(a.level_id, a.rank_label, a.participation_type);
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
    this.addAudit({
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
        ? `Memperbarui matriks poin (pengali kelompok ${this.db.settings.team_multiplier}) dan menghitung ulang ${recalculatedCount} prestasi.`
        : `Memperbarui matriks poin untuk pengajuan berikutnya.`,
    });

    return {
      point_matrix: this.db.point_matrix,
      settings: this.db.settings,
      recalculated: recalculatedCount,
    };
  }

  public listAuditLogs(limit = 150): AuditLog[] {
    return this.db.audit_logs.slice(0, limit);
  }
}

export const repo = new AamsRepository();
