import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  AchievementStatus,
  RANK_OPTIONS,
  UserPublic,
  UserRole,
} from './src/shared/types.js';
import { signToken, verifyPassword, verifyToken } from './server/auth.js';
import { LoginRateLimiter } from './server/rateLimit.js';
import { repo } from './server/repository.js';

dotenv.config();

interface AuthedRequest extends Request {
  user?: UserPublic;
}

const PORT = Number(process.env.PORT || 3000);
let UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
try {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch {
  UPLOAD_DIR = path.join('/tmp', 'aams-uploads');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const loginLimiter = new LoginRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxPerIp: 10,
  maxPerIpEmail: 5,
});

const passwordLimiter = new LoginRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxPerIp: 10,
  maxPerIpEmail: 5,
});

// ---- Safe disk file upload config (no BLOBs in DB) ----
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '';
    const unique = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_EXT[file.mimetype]) cb(null, true);
    else cb(new Error('Format berkas hanya mendukung JPG, PNG, WebP, atau PDF.'));
  },
});

function asyncRoute(
  fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch((err: unknown) => {
      console.error('[AAMS] Kesalahan API:', err instanceof Error ? err.message : err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.' });
      }
    });
  };
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

// ---- Auth middleware ----
const requireAuth = asyncRoute(async (req: AuthedRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi telah berakhir atau tidak valid.' });
    return;
  }
  const user = await repo.findUserById(payload.sub);
  if (!user || !user.is_active || user.email.toLowerCase() !== payload.email.toLowerCase()) {
    res.status(401).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
    return;
  }
  req.user = await repo.toPublicUser(user);
  next();
});

function requireRole(...allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Harap masuk terlebih dahulu.' });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    next();
  };
}

// ---- Zod Schemas ----
const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

const bootstrapAdminSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(150),
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Kata sandi saat ini wajib diisi.'),
  new_password: z.string().min(8, 'Kata sandi baru minimal 8 karakter.').max(128),
});

const createUserSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(150),
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(150),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128),
  role: z.enum(['admin_yayasan', 'kepala_unit', 'guru_operator']),
  unit_id: z.coerce.number().int().positive().nullable().optional(),
  position: z.string().trim().max(120).default(''),
  is_active: z.boolean().default(true),
});

const updateUserSchema = z.object({
  full_name: z.string().trim().min(2).max(150).optional(),
  role: z.enum(['admin_yayasan', 'kepala_unit', 'guru_operator']).optional(),
  unit_id: z.coerce.number().int().positive().nullable().optional(),
  position: z.string().trim().max(120).optional(),
  is_active: z.boolean().optional(),
  new_password: z.string().min(8, 'Kata sandi baru minimal 8 karakter.').max(128).optional().or(z.literal('')),
});

const studentSchema = z.object({
  nis: z.string().trim().min(2).max(40),
  nisn: z.string().trim().min(4).max(40),
  full_name: z.string().trim().min(2).max(150),
  gender: z.enum(['L', 'P']),
  unit_id: z.coerce.number().int().positive(),
  class_name: z.string().trim().min(1).max(50),
  entry_year: z.coerce.number().int().min(2000).max(2100),
  status: z.enum(['Aktif', 'Lulus', 'Pindah']).default('Aktif'),
  photo_url: z.string().max(255).nullable().optional(),
});

const teacherSchema = z.object({
  employee_id: z.string().trim().min(2).max(50),
  full_name: z.string().trim().min(2).max(150),
  unit_id: z.coerce.number().int().positive(),
  position: z.string().trim().min(2).max(120),
  employment_status: z.enum(['Tetap', 'Kontrak', 'Honorer']).default('Tetap'),
  photo_url: z.string().max(255).nullable().optional(),
});

const mentorEntrySchema = z.object({
  teacher_id: z.coerce.number().int().positive(),
  contribution_pct: z.coerce.number().int().min(1).max(100),
});

const achievementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  unit_id: z.coerce.number().int().positive(),
  class_snapshot: z.string().trim().min(1).max(50),
  category_id: z.coerce.number().int().positive(),
  level_id: z.coerce.number().int().min(1).max(5),
  organizer: z.string().trim().min(2).max(160),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
  participation_type: z.enum(['Individu', 'Kelompok']),
  rank_label: z.enum(RANK_OPTIONS),
  description: z.string().trim().min(5).max(3000),
  photo_url: z.string().max(300).nullable().optional(),
  certificate_url: z.string().max(300).nullable().optional(),
  certificate_name: z.string().max(200).nullable().optional(),
  member_ids: z.array(z.coerce.number().int().positive()).min(1, 'Minimal pilih 1 siswa/santri.'),
  mentors: z.array(mentorEntrySchema).min(1, 'Minimal pilih 1 guru pembimbing.'),
  submit_now: z.boolean().optional(),
});

const statusTransitionSchema = z.object({
  status: z.enum([
    'Draft',
    'Submitted',
    'Unit Verified',
    'Foundation Approved',
    'Published',
    'Rejected',
  ]),
  notes: z.string().max(1000).optional(),
});

const matrixUpdateSchema = z.object({
  entries: z
    .array(
      z.object({
        level_id: z.coerce.number().int().min(1).max(5),
        rank_label: z.enum(RANK_OPTIONS),
        base_points: z.coerce.number().int().min(0).max(5000),
      })
    )
    .min(1),
  settings: z
    .object({
      team_multiplier: z.coerce.number().min(0.1).max(2).optional(),
      foundation_name: z.string().trim().min(3).max(160).optional(),
      foundation_address: z.string().trim().min(5).max(300).optional(),
    })
    .optional(),
  recalculate_all: z.boolean().optional(),
});

const bulkImportSchema = z.object({
  rows: z
    .array(
      z.object({
        nis: z.string().min(2),
        nisn: z.string().min(4),
        full_name: z.string().min(2),
        gender: z.enum(['L', 'P']),
        unit_code: z.string().min(1),
        class_name: z.string().min(1),
        entry_year: z.coerce.number().int().min(2000).max(2100),
        status: z.enum(['Aktif', 'Lulus', 'Pindah']).optional(),
      })
    )
    .min(1)
    .max(500),
});

function sanitizeUrlPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/api/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  ) {
    return trimmed;
  }
  return null;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseZodError(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(' ');
}

function escapeSvgText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function startServer() {
  // Di produksi, kegagalan koneksi/skema MySQL langsung melempar Error dan menghentikan proses
  await repo.init();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Header keamanan dasar
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Serve uploaded files safely with strict path traversal check
  app.get('/api/uploads/:filename', (req, res) => {
    const rawName = path.basename(String(req.params.filename || ''));
    if (!rawName || !/^[a-zA-Z0-9._-]+$/.test(rawName)) {
      res.status(400).json({ error: 'Nama berkas tidak valid.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, rawName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Render crisp SVG certificate preview for seeded sample achievements
  app.get(
    '/api/sample-certificate/:code',
    asyncRoute(async (req, res) => {
      const code = String(req.params.code || '').replace(/[^A-Za-z0-9-]/g, '');
      const ach = await repo.getAchievementByNo(code);
      if (!ach) {
        res.status(404).send('Sertifikat tidak ditemukan');
        return;
      }
      const students = ach.members.map((m) => m.student_name).join(', ');
      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="680" viewBox="0 0 960 680">
  <rect width="960" height="680" fill="#FCFBF7"/>
  <rect x="28" y="28" width="904" height="624" fill="none" stroke="#0F2342" stroke-width="6"/>
  <rect x="42" y="42" width="876" height="596" fill="none" stroke="#C59B27" stroke-width="2"/>
  <rect x="42" y="42" width="876" height="86" fill="#0F2342"/>
  <text x="480" y="79" text-anchor="middle" fill="#D4AF37" font-family="sans-serif" font-size="14" letter-spacing="3" font-weight="600">YAYASAN AL-IMAN LINAHDLATIL ULAMA</text>
  <text x="480" y="109" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="18" font-weight="600">ARSIP BUKTI &amp; PIAGAM PRESTASI RESMI</text>
  <text x="480" y="198" text-anchor="middle" fill="#067A5B" font-family="sans-serif" font-size="14" letter-spacing="2" font-weight="700">NOMOR REGISTRASI: ${escapeSvgText(ach.achievement_no)}</text>
  <text x="480" y="264" text-anchor="middle" fill="#0F2342" font-family="sans-serif" font-size="30" font-weight="700">${escapeSvgText(students.slice(0, 52))}</text>
  <line x1="220" y1="286" x2="740" y2="286" stroke="#C59B27" stroke-width="1.5"/>
  <text x="480" y="330" text-anchor="middle" fill="#475569" font-family="sans-serif" font-size="16">${escapeSvgText(ach.unit_name || '')} · ${escapeSvgText(ach.class_snapshot)}</text>
  <text x="480" y="390" text-anchor="middle" fill="#0F172A" font-family="sans-serif" font-size="22" font-weight="700">${escapeSvgText(ach.rank_label)} — Tingkat ${escapeSvgText(ach.level_name || '')}</text>
  <text x="480" y="432" text-anchor="middle" fill="#334155" font-family="sans-serif" font-size="17">${escapeSvgText(ach.title.slice(0, 68))}</text>
  <text x="480" y="472" text-anchor="middle" fill="#64748B" font-family="sans-serif" font-size="15">Penyelenggara: ${escapeSvgText(ach.organizer)} · Tanggal: ${escapeSvgText(ach.event_date)}</text>
  <rect x="350" y="512" width="260" height="44" fill="#F1F5F9" stroke="#CBD5E1"/>
  <text x="480" y="540" text-anchor="middle" fill="#067A5B" font-family="monospace" font-size="15" font-weight="700">POIN RESMI: ${ach.computed_points} PTS</text>
  <text x="480" y="608" text-anchor="middle" fill="#64748B" font-family="sans-serif" font-size="11.5">Dokumen salinan digital arsip AAMS · Jl. Lintas Timur, Dwi Warga Tunggal Jaya, Kec. Banjar Agung, Kab. Tulang Bawang, Lampung 34682 · Est. 1990</text>
</svg>`;
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.send(svg);
    })
  );

  // ---- Health & Meta ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, data_source: repo.getMode() });
  });

  app.get(
    '/api/meta',
    asyncRoute(async (_req, res) => {
      res.json(await repo.getMeta());
    })
  );

  // ---- Public endpoints (no login required, published records only) ----
  app.get(
    '/api/public/gallery',
    asyncRoute(async (req, res) => {
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const category_id = req.query.category_id ? Number(req.query.category_id) : undefined;
      const level_id = req.query.level_id ? Number(req.query.level_id) : undefined;
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const [items, meta, unit_rankings, studentBoard] = await Promise.all([
        repo.listAchievements({ unit_id, category_id, level_id, year, q, publishedOnly: true }),
        repo.getMeta(),
        repo.getUnitLeaderboard(year),
        repo.getStudentLeaderboard({ year }),
      ]);
      res.json({
        items,
        units: meta.units,
        unit_rankings,
        top_students: studentBoard.slice(0, 5),
        summary: {
          published_count: items.length,
          national_plus: items.filter((a) => a.level_id >= 4).length,
        },
      });
    })
  );

  // ---- Auth (No demo accounts, rate-limited login) ----
  app.get(
    '/api/auth/setup-status',
    asyncRoute(async (_req, res) => {
      const userCount = await repo.countUsers();
      const canBootstrap =
        !repo.isProduction() && !repo.hasEnvAdminConfigured() && userCount === 0;
      res.json({
        needs_initial_admin: userCount === 0,
        can_bootstrap_preview: canBootstrap,
      });
    })
  );

  app.post(
    '/api/auth/bootstrap-admin',
    asyncRoute(async (req, res) => {
      const ip = getClientIp(req);
      const limit = loginLimiter.check(ip);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).json({
          error: `Terlalu banyak percobaan. Silakan tunggu ${Math.ceil(limit.retryAfterSec / 60)} menit.`,
        });
        return;
      }

      const parsed = bootstrapAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        loginLimiter.recordFailure(ip);
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }

      const result = await repo.bootstrapFirstAdmin(parsed.data);
      if (!result.ok) {
        res.status(result.statusCode || 403).json({ error: result.error });
        return;
      }
      const token = signToken({
        sub: result.user.id,
        email: result.user.email,
        role: result.user.role,
        unit_id: result.user.unit_id,
        full_name: result.user.full_name,
      });
      res.status(201).json({ token, user: result.user });
    })
  );

  app.post(
    '/api/auth/login',
    asyncRoute(async (req, res) => {
      const ip = getClientIp(req);
      const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

      const limit = loginLimiter.check(ip, rawEmail);
      if (!limit.allowed) {
        const waitMin = Math.ceil(limit.retryAfterSec / 60);
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).json({
          error: `Terlalu banyak percobaan login yang gagal. Silakan coba kembali dalam ${waitMin} menit.`,
        });
        return;
      }

      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        loginLimiter.recordFailure(ip, rawEmail);
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const user = await repo.findUserByEmail(email);
      if (!user || !user.is_active || !verifyPassword(parsed.data.password, user.password_hash)) {
        loginLimiter.recordFailure(ip, email);
        res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
        return;
      }

      loginLimiter.resetPair(ip, email);
      const pub = await repo.toPublicUser(user);
      const token = signToken({
        sub: pub.id,
        email: pub.email,
        role: pub.role,
        unit_id: pub.unit_id,
        full_name: pub.full_name,
      });
      res.json({ token, user: pub });
    })
  );

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  app.post(
    '/api/auth/change-password',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const ip = getClientIp(req);
      const email = req.user!.email.toLowerCase();
      const limit = passwordLimiter.check(ip, email);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).json({
          error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${Math.ceil(limit.retryAfterSec / 60)} menit.`,
        });
        return;
      }

      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }

      if (parsed.data.current_password === parsed.data.new_password) {
        res.status(400).json({ error: 'Kata sandi baru harus berbeda dari kata sandi saat ini.' });
        return;
      }

      const result = await repo.changePassword(
        req.user!.id,
        parsed.data.current_password,
        parsed.data.new_password,
        req.user!
      );
      if (!result.ok) {
        passwordLimiter.recordFailure(ip, email);
        res.status(result.statusCode || 400).json({ error: result.error });
        return;
      }
      passwordLimiter.resetPair(ip, email);
      res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
    })
  );

  // ---- Admin User Management ----
  app.get(
    '/api/users',
    requireAuth,
    requireRole('admin_yayasan'),
    asyncRoute(async (_req, res) => {
      res.json({ items: await repo.listUsers() });
    })
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRole('admin_yayasan'),
    asyncRoute(async (req: AuthedRequest, res) => {
      const parsed = createUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const resCreate = await repo.createUser(
        {
          email: parsed.data.email,
          full_name: parsed.data.full_name,
          password: parsed.data.password,
          role: parsed.data.role,
          unit_id: parsed.data.unit_id ?? null,
          position: parsed.data.position,
          is_active: parsed.data.is_active,
        },
        req.user!
      );
      if (!resCreate.ok) {
        res.status(400).json({ error: resCreate.error });
        return;
      }
      res.status(201).json(resCreate.user);
    })
  );

  app.put(
    '/api/users/:id',
    requireAuth,
    requireRole('admin_yayasan'),
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID pengguna tidak valid.' });
        return;
      }
      const parsed = updateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const resUpd = await repo.updateUser(
        id,
        {
          full_name: parsed.data.full_name,
          role: parsed.data.role,
          unit_id: parsed.data.unit_id,
          position: parsed.data.position,
          is_active: parsed.data.is_active,
          new_password: parsed.data.new_password ? parsed.data.new_password : undefined,
        },
        req.user!
      );
      if (!resUpd.ok) {
        res.status(400).json({ error: resUpd.error });
        return;
      }
      res.json(resUpd.user);
    })
  );

  // ---- File Upload ----
  app.post('/api/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengunggah berkas.';
        res.status(400).json({ error: msg });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Tidak ada berkas yang dikirim.' });
        return;
      }
      res.json({
        url: `/api/uploads/${req.file.filename}`,
        original_name: req.file.originalname,
        mime_type: req.file.mimetype,
        size: req.file.size,
      });
    });
  });

  // ---- Dashboard ----
  app.get(
    '/api/dashboard',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;
      res.json(await repo.getDashboardSummary({ unit_id, year }));
    })
  );

  // ---- Students ----
  app.get(
    '/api/students',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : undefined;
      res.json({ items: await repo.listStudents({ q, unit_id, status }) });
    })
  );

  app.get(
    '/api/students/:id/portfolio',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID siswa tidak valid.' });
        return;
      }
      const result = await repo.getStudentPortfolio(id);
      if (!result) {
        res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return;
      }
      res.json(result);
    })
  );

  app.post(
    '/api/students',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const parsed = studentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const resCreate = await repo.createStudent(
        { ...parsed.data, photo_url: sanitizeUrlPath(parsed.data.photo_url) },
        req.user!
      );
      if (!resCreate.ok) {
        res.status(400).json({ error: resCreate.error });
        return;
      }
      res.status(201).json(resCreate.student);
    })
  );

  app.put(
    '/api/students/:id',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const parsed = studentSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const payload = { ...parsed.data };
      if ('photo_url' in payload) {
        payload.photo_url = sanitizeUrlPath(payload.photo_url);
      }
      const resUpd = await repo.updateStudent(id, payload, req.user!);
      if (!resUpd.ok) {
        res.status(400).json({ error: resUpd.error });
        return;
      }
      res.json(resUpd.student);
    })
  );

  app.post(
    '/api/students/import',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const parsed = bulkImportSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      res.json(await repo.bulkImportStudents(parsed.data.rows, req.user!));
    })
  );

  // ---- Teachers ----
  app.get(
    '/api/teachers',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      res.json({ items: await repo.listTeachers({ q, unit_id }) });
    })
  );

  app.get(
    '/api/teachers/:id',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const detail = await repo.getTeacherDetail(id);
      if (!detail) {
        res.status(404).json({ error: 'Data guru tidak ditemukan.' });
        return;
      }
      res.json(detail);
    })
  );

  app.post(
    '/api/teachers',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const parsed = teacherSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const resCreate = await repo.createTeacher(
        { ...parsed.data, photo_url: sanitizeUrlPath(parsed.data.photo_url) },
        req.user!
      );
      if (!resCreate.ok) {
        res.status(400).json({ error: resCreate.error });
        return;
      }
      res.status(201).json(resCreate.teacher);
    })
  );

  app.put(
    '/api/teachers/:id',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const parsed = teacherSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const payload = { ...parsed.data };
      if ('photo_url' in payload) payload.photo_url = sanitizeUrlPath(payload.photo_url);
      const resUpd = await repo.updateTeacher(id, payload, req.user!);
      if (!resUpd.ok) {
        res.status(400).json({ error: resUpd.error });
        return;
      }
      res.json(resUpd.teacher);
    })
  );

  // ---- Achievements ----
  app.get(
    '/api/achievements',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const category_id = req.query.category_id ? Number(req.query.category_id) : undefined;
      const level_id = req.query.level_id ? Number(req.query.level_id) : undefined;
      const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : undefined;
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;
      res.json({ items: await repo.listAchievements({ q, unit_id, category_id, level_id, status, year }) });
    })
  );

  app.get(
    '/api/achievements/:id',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const item = await repo.getAchievementById(id);
      if (!item) {
        res.status(404).json({ error: 'Prestasi tidak ditemukan.' });
        return;
      }
      res.json(item);
    })
  );

  app.post(
    '/api/achievements',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const parsed = achievementSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const totalPct = parsed.data.mentors.reduce((acc, m) => acc + m.contribution_pct, 0);
      if (totalPct !== 100) {
        res.status(400).json({ error: `Total persentase kontribusi pembimbing harus 100% (saat ini ${totalPct}%).` });
        return;
      }
      const created = await repo.createAchievement(
        {
          ...parsed.data,
          photo_url: sanitizeUrlPath(parsed.data.photo_url),
          certificate_url: sanitizeUrlPath(parsed.data.certificate_url),
        },
        req.user!
      );
      res.status(201).json(created);
    })
  );

  app.put(
    '/api/achievements/:id',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const parsed = achievementSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      if (parsed.data.mentors) {
        const totalPct = parsed.data.mentors.reduce((acc, m) => acc + m.contribution_pct, 0);
        if (totalPct !== 100) {
          res.status(400).json({ error: `Total persentase kontribusi pembimbing harus 100% (saat ini ${totalPct}%).` });
          return;
        }
      }
      const payload = { ...parsed.data };
      if ('photo_url' in payload) payload.photo_url = sanitizeUrlPath(payload.photo_url);
      if ('certificate_url' in payload) payload.certificate_url = sanitizeUrlPath(payload.certificate_url);
      const result = await repo.updateAchievement(id, payload, req.user!);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json(result.achievement);
    })
  );

  app.patch(
    '/api/achievements/:id/status',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const parsed = statusTransitionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const result = await repo.transitionAchievementStatus(
        id,
        parsed.data.status as AchievementStatus,
        req.user!,
        parsed.data.notes
      );
      if (!result.ok) {
        res.status(result.statusCode || 400).json({ error: result.error });
        return;
      }
      res.json(result.achievement);
    })
  );

  // ---- Leaderboards ----
  app.get(
    '/api/leaderboards/students',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;
      res.json({ items: await repo.getStudentLeaderboard({ unit_id, year }) });
    })
  );

  app.get(
    '/api/leaderboards/mentors',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;
      res.json({ items: await repo.getMentorLeaderboard({ unit_id, year }) });
    })
  );

  app.get(
    '/api/leaderboards/units',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;
      res.json({ items: await repo.getUnitLeaderboard(year) });
    })
  );

  // ---- Settings & Point Matrix ----
  app.put(
    '/api/settings/matrix',
    requireAuth,
    requireRole('admin_yayasan'),
    asyncRoute(async (req: AuthedRequest, res) => {
      const parsed = matrixUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parseZodError(parsed.error) });
        return;
      }
      const result = await repo.updatePointMatrix(
        parsed.data.entries,
        parsed.data.settings || {},
        Boolean(parsed.data.recalculate_all),
        req.user!
      );
      res.json(result);
    })
  );

  // ---- Audit Logs ----
  app.get(
    '/api/audit-logs',
    requireAuth,
    requireRole('admin_yayasan', 'kepala_unit'),
    asyncRoute(async (_req, res) => {
      res.json({ items: await repo.listAuditLogs(200) });
    })
  );

  // ---- CSV Report Export ----
  app.get(
    '/api/reports/export',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res) => {
      const unit_id = req.query.unit_id ? Number(req.query.unit_id) : undefined;
      const category_id = req.query.category_id ? Number(req.query.category_id) : undefined;
      const level_id = req.query.level_id ? Number(req.query.level_id) : undefined;
      const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : undefined;
      const year = typeof req.query.year === 'string' && req.query.year !== 'all' ? req.query.year : undefined;

      const items = await repo.listAchievements({ unit_id, category_id, level_id, status, year });
      const header = [
        'No Prestasi',
        'Judul Kegiatan',
        'Unit Pendidikan',
        'Siswa/Santri',
        'Kelas',
        'Kategori',
        'Tingkat',
        'Peringkat',
        'Jenis',
        'Poin',
        'Penyelenggara',
        'Tanggal',
        'Pembimbing',
        'Status',
      ];
      const lines = [
        header.map(escapeCsvCell).join(','),
        ...items.map((a) =>
          [
            a.achievement_no,
            a.title,
            a.unit_name,
            a.members.map((m) => m.student_name).join('; '),
            a.class_snapshot,
            a.category_name,
            a.level_name,
            a.rank_label,
            a.participation_type,
            a.computed_points,
            a.organizer,
            a.event_date,
            a.mentors.map((m) => `${m.teacher_name} (${m.contribution_pct}%)`).join('; '),
            a.status,
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];
      const csv = '\uFEFF' + lines.join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="laporan-prestasi-aams.csv"');
      res.send(csv);
    })
  );

  // Unknown API route returns JSON 404 (never falls through to SPA index.html)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Block direct access to server code, SQL files, preview data, build output, and dotfiles
  app.use((req, res, next) => {
    if (/^\/(server(\.ts|\.js|\/)|database\/|data\/|dist\/|\.env)/i.test(req.path)) {
      res.status(404).end();
      return;
    }
    next();
  });

  // ---- Vite dev middleware or isolated static dist/public (never exposes dist/server.js) ----
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const cwdPublicDir = path.resolve(process.cwd(), 'dist', 'public');
    const modulePublicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'public');
    const distPublicDir = fs.existsSync(path.join(cwdPublicDir, 'index.html'))
      ? cwdPublicDir
      : modulePublicDir;
    if (!fs.existsSync(path.join(distPublicDir, 'index.html'))) {
      throw new Error(
        `Hasil build frontend tidak ditemukan di ${cwdPublicDir} maupun ${modulePublicDir}. Jalankan "npm run build" terlebih dahulu.`
      );
    }
    app.use(express.static(distPublicDir, { dotfiles: 'ignore', index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPublicDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AAMS] Server berjalan di http://localhost:${PORT} (mode: ${repo.getMode()}, env: ${process.env.NODE_ENV || 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('[AAMS] FATAL — Server dihentikan:', err instanceof Error ? err.message : err);
  process.exit(1);
});
