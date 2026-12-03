import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AuthUser,
  Gender,
  Student,
} from './src/types.ts';
import {
  createSampleAttendance,
  createSampleStudents,
  hashPassword,
  loadDb,
  saveDb,
  toPublicUser,
  verifyEnvPasscode,
  verifyPassword,
} from './server/store.ts';
import type { StoredUser } from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface TokenPayload {
  sub: string;
  role: 'admin' | 'guru';
  exp: number;
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded || typeof decoded.sub !== 'string' || typeof decoded.exp !== 'number') {
      return null;
    }
    if (decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa.' });
    return;
  }

  const db = loadDb();
  if (payload.sub === 'env-admin' && getEnvAdminPasscode()) {
    req.authUser = {
      id: 'env-admin',
      username: 'admin',
      name: 'Administrator Sekolah',
      role: 'admin',
      assignedClassIds: db.classes.map((c) => c.id),
      active: true,
      createdAt: new Date(0).toISOString(),
    };
    next();
    return;
  }

  const user = db.users.find((u) => u.id === payload.sub && u.active);
  if (!user) {
    res.status(401).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
    return;
  }
  req.authUser = toPublicUser(user);
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Hanya Admin yang diizinkan.' });
    return;
  }
  next();
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidDateStr(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidStatus(value: unknown): value is AttendanceStatus {
  return value === 'H' || value === 'S' || value === 'I' || value === 'A';
}

function isValidGender(value: unknown): value is Gender {
  return value === 'L' || value === 'P';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Auth status (safe public info only)
  app.get('/api/auth/status', (_req, res) => {
    const db = loadDb();
    const hasAdmin = db.users.some((u) => u.role === 'admin' && u.active);
    const envPasscodeConfigured = getEnvAdminPasscode().length > 0;
    res.json({
      initialized: hasAdmin || envPasscodeConfigured,
      envPasscodeConfigured,
      schoolName: db.school.schoolName,
    });
  });

  // One-time first-run Admin bootstrap
  app.post('/api/auth/bootstrap-admin', (req, res) => {
    const db = loadDb();
    const hasAdmin = db.users.some((u) => u.role === 'admin');
    if (hasAdmin || getEnvAdminPasscode().length > 0) {
      res.status(409).json({ error: 'Admin sudah terdaftar. Silakan masuk menggunakan akun Anda.' });
      return;
    }

    const schoolName = cleanString(req.body?.schoolName, 120) || db.school.schoolName;
    const academicYear = cleanString(req.body?.academicYear, 30) || db.school.academicYear;
    const adminName = cleanString(req.body?.adminName, 80);
    const username = cleanString(req.body?.username, 40).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const seedSampleData = Boolean(req.body?.seedSampleData);

    if (!adminName || adminName.length < 2) {
      res.status(400).json({ error: 'Nama Admin minimal 2 karakter.' });
      return;
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({ error: 'Username harus 3–32 karakter (huruf kecil, angka, titik, atau garis bawah).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const adminId = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const adminUser: StoredUser = {
      id: adminId,
      username,
      name: adminName,
      role: 'admin',
      assignedClassIds: db.classes.map((c) => c.id),
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    const nextStudents = seedSampleData && db.students.length === 0 ? createSampleStudents() : db.students;
    const nextAttendance =
      seedSampleData && db.attendance.length === 0
        ? createSampleAttendance(nextStudents, adminId, adminName)
        : db.attendance;

    const nextDb = {
      ...db,
      school: {
        ...db.school,
        schoolName,
        academicYear,
      },
      students: nextStudents,
      attendance: nextAttendance,
      users: [...db.users, adminUser],
    };

    saveDb(nextDb);
    const token = signToken({ sub: adminUser.id, role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
    res.status(201).json({ token, user: toPublicUser(adminUser) });
  });

  // Login endpoint
  app.post('/api/auth/login', (req, res) => {
    const username = cleanString(req.body?.username, 60).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const db = loadDb();
    const envPasscode = getEnvAdminPasscode();

    if (envPasscode && (username === 'admin' || db.users.some((u) => u.username === username && u.role === 'admin' && u.active))) {
      if (verifyEnvPasscode(password, envPasscode)) {
        const existingAdmin = db.users.find((u) => u.username === username && u.role === 'admin' && u.active);
        const user: AuthUser = existingAdmin
          ? toPublicUser(existingAdmin)
          : {
              id: 'env-admin',
              username: 'admin',
              name: 'Administrator Sekolah',
              role: 'admin',
              assignedClassIds: db.classes.map((c) => c.id),
              active: true,
              createdAt: new Date(0).toISOString(),
            };
        const token = signToken({ sub: user.id, role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
        res.json({ token, user });
        return;
      }
    }

    const found = db.users.find((u) => u.username === username);
    if (!found || !found.active || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Username atau kata sandi tidak valid.' });
      return;
    }

    const token = signToken({ sub: found.id, role: found.role, exp: Date.now() + TOKEN_TTL_MS });
    res.json({ token, user: toPublicUser(found) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // Dashboard snapshot scoped by role
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    if (user.role === 'admin') {
      res.json({
        school: db.school,
        classes: db.classes,
        students: db.students,
        attendance: db.attendance,
        teachers: db.users.filter((u) => u.role === 'guru').map(toPublicUser),
      });
      return;
    }

    const allowedSet = new Set(user.assignedClassIds);
    res.json({
      school: db.school,
      classes: db.classes.filter((c) => allowedSet.has(c.id)),
      students: db.students.filter((s) => allowedSet.has(s.classId)),
      attendance: db.attendance.filter((a) => allowedSet.has(a.classId)),
      teachers: [],
    });
  });

  // Admin: update school settings (including Kop Surat details for print)
  app.put('/api/school', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const schoolName = cleanString(req.body?.schoolName, 120);
    const schoolAddress = cleanString(req.body?.schoolAddress, 200);
    const academicYear = cleanString(req.body?.academicYear, 30);
    const semester = cleanString(req.body?.semester, 30);
    const principalName = cleanString(req.body?.principalName, 100);
    const principalNip = cleanString(req.body?.principalNip, 40);
    const city = cleanString(req.body?.city, 60);

    if (!schoolName) {
      res.status(400).json({ error: 'Nama sekolah wajib diisi.' });
      return;
    }

    const nextSchool = {
      schoolName,
      schoolAddress: schoolAddress || db.school.schoolAddress,
      academicYear: academicYear || db.school.academicYear,
      semester: semester || db.school.semester,
      principalName: principalName || db.school.principalName,
      principalNip: principalNip || db.school.principalNip,
      city: city || db.school.city,
    };

    saveDb({ ...db, school: nextSchool });
    res.json({ school: nextSchool });
  });

  // Admin: update one of the 3 classes
  app.put('/api/classes/:classId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const classId = cleanString(req.params.classId, 40);
    const idx = db.classes.findIndex((c) => c.id === classId);
    if (idx === -1) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    const name = cleanString(req.body?.name, 60);
    const level = cleanString(req.body?.level, 40);
    const homeroomTeacherName = cleanString(req.body?.homeroomTeacherName, 100);
    const homeroomTeacherNip = cleanString(req.body?.homeroomTeacherNip, 40);
    const room = cleanString(req.body?.room, 40);

    if (!name) {
      res.status(400).json({ error: 'Nama kelas wajib diisi.' });
      return;
    }

    const updatedClass = {
      ...db.classes[idx],
      name,
      level: level || db.classes[idx].level,
      homeroomTeacherName: homeroomTeacherName || db.classes[idx].homeroomTeacherName,
      homeroomTeacherNip: homeroomTeacherNip || db.classes[idx].homeroomTeacherNip,
      room: room || db.classes[idx].room,
    };

    const nextClasses = [...db.classes];
    nextClasses[idx] = updatedClass;
    saveDb({ ...db, classes: nextClasses });
    res.json({ classRoom: updatedClass });
  });

  // Admin: create student
  app.post('/api/students', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const classId = cleanString(req.body?.classId, 40);
    const nis = cleanString(req.body?.nis, 30);
    const name = cleanString(req.body?.name, 100);
    const gender = req.body?.gender;

    if (!db.classes.some((c) => c.id === classId)) {
      res.status(400).json({ error: 'Kelas tidak valid.' });
      return;
    }
    if (!nis || !name || !isValidGender(gender)) {
      res.status(400).json({ error: 'NIS, nama siswa, dan jenis kelamin (L/P) wajib diisi.' });
      return;
    }
    if (db.students.some((s) => s.nis.toLowerCase() === nis.toLowerCase())) {
      res.status(409).json({ error: 'NIS sudah terdaftar pada siswa lain.' });
      return;
    }

    const student: Student = {
      id: `std_${crypto.randomUUID().slice(0, 8)}`,
      classId,
      nis,
      name,
      gender,
      active: true,
    };

    saveDb({ ...db, students: [...db.students, student] });
    res.status(201).json({ student });
  });

  // Admin: update student
  app.put('/api/students/:studentId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const studentId = cleanString(req.params.studentId, 40);
    const idx = db.students.findIndex((s) => s.id === studentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    const classId = cleanString(req.body?.classId, 40) || db.students[idx].classId;
    const nis = cleanString(req.body?.nis, 30);
    const name = cleanString(req.body?.name, 100);
    const gender = req.body?.gender;
    const active = typeof req.body?.active === 'boolean' ? req.body.active : db.students[idx].active;

    if (!db.classes.some((c) => c.id === classId)) {
      res.status(400).json({ error: 'Kelas tidak valid.' });
      return;
    }
    if (!nis || !name || !isValidGender(gender)) {
      res.status(400).json({ error: 'NIS, nama siswa, dan jenis kelamin wajib diisi.' });
      return;
    }
    if (db.students.some((s) => s.id !== studentId && s.nis.toLowerCase() === nis.toLowerCase())) {
      res.status(409).json({ error: 'NIS sudah digunakan siswa lain.' });
      return;
    }

    const updated: Student = {
      ...db.students[idx],
      classId,
      nis,
      name,
      gender,
      active,
    };
    const nextStudents = [...db.students];
    nextStudents[idx] = updated;
    saveDb({ ...db, students: nextStudents });
    res.json({ student: updated });
  });

  // Admin: delete student
  app.delete('/api/students/:studentId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const studentId = cleanString(req.params.studentId, 40);
    if (!db.students.some((s) => s.id === studentId)) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    saveDb({
      ...db,
      students: db.students.filter((s) => s.id !== studentId),
      attendance: db.attendance.filter((a) => a.studentId !== studentId),
    });
    res.json({ ok: true });
  });

  // Admin: seed sample students if empty
  app.post('/api/students/seed-sample', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    if (db.students.length > 0) {
      res.status(409).json({ error: 'Daftar siswa sudah terisi.' });
      return;
    }
    const sampleStudents = createSampleStudents();
    const sampleAttendance = createSampleAttendance(sampleStudents, req.authUser!.id, req.authUser!.name);
    saveDb({
      ...db,
      students: sampleStudents,
      attendance: sampleAttendance,
    });
    res.status(201).json({ students: sampleStudents, attendance: sampleAttendance });
  });

  // Admin: create Guru account
  app.post('/api/teachers', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const name = cleanString(req.body?.name, 80);
    const username = cleanString(req.body?.username, 40).toLowerCase();
    const nip = cleanString(req.body?.nip, 40);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawClasses: unknown[] = Array.isArray(req.body?.assignedClassIds) ? req.body.assignedClassIds : [];
    const validClassIds = new Set(db.classes.map((c) => c.id));
    const assignedClassIds: string[] = Array.from(
      new Set<string>(rawClasses.filter((id): id is string => typeof id === 'string' && validClassIds.has(id)))
    );

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Nama guru wajib diisi.' });
      return;
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({ error: 'Username harus 3–32 karakter (huruf kecil, angka, titik, atau garis bawah).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (assignedClassIds.length === 0) {
      res.status(400).json({ error: 'Pilih minimal 1 kelas yang diampu guru.' });
      return;
    }
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'Username sudah digunakan.' });
      return;
    }

    const teacher: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 8)}`,
      username,
      name,
      nip,
      role: 'guru',
      assignedClassIds,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    saveDb({ ...db, users: [...db.users, teacher] });
    res.status(201).json({ teacher: toPublicUser(teacher) });
  });

  // Admin: update Guru account
  app.put('/api/teachers/:teacherId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const teacherId = cleanString(req.params.teacherId, 40);
    const idx = db.users.findIndex((u) => u.id === teacherId && u.role === 'guru');
    if (idx === -1) {
      res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
      return;
    }

    const name = cleanString(req.body?.name, 80);
    const nip = cleanString(req.body?.nip, 40);
    const active = typeof req.body?.active === 'boolean' ? req.body.active : db.users[idx].active;
    const rawClasses: unknown[] = Array.isArray(req.body?.assignedClassIds)
      ? req.body.assignedClassIds
      : db.users[idx].assignedClassIds;
    const validClassIds = new Set(db.classes.map((c) => c.id));
    const assignedClassIds: string[] = Array.from(
      new Set<string>(rawClasses.filter((id): id is string => typeof id === 'string' && validClassIds.has(id)))
    );

    if (!name || assignedClassIds.length === 0) {
      res.status(400).json({ error: 'Nama guru dan minimal 1 kelas wajib diisi.' });
      return;
    }

    let passwordHash = db.users[idx].passwordHash;
    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      if (req.body.password.length < 6 || req.body.password.length > 128) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }
      passwordHash = hashPassword(req.body.password);
    }

    const updated: StoredUser = {
      ...db.users[idx],
      name,
      nip,
      active,
      assignedClassIds,
      passwordHash,
    };

    const nextUsers = [...db.users];
    nextUsers[idx] = updated;
    saveDb({ ...db, users: nextUsers });
    res.json({ teacher: toPublicUser(updated) });
  });

  // Admin: delete Guru account
  app.delete('/api/teachers/:teacherId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const teacherId = cleanString(req.params.teacherId, 40);
    const target = db.users.find((u) => u.id === teacherId && u.role === 'guru');
    if (!target) {
      res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
      return;
    }
    saveDb({ ...db, users: db.users.filter((u) => u.id !== teacherId) });
    res.json({ ok: true });
  });

  // Admin & Guru (scoped): Save daily attendance for a class
  app.post('/api/attendance/bulk', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const db = loadDb();
    const classId = cleanString(req.body?.classId, 40);
    const date = req.body?.date;
    const entries = req.body?.entries;

    if (!db.classes.some((c) => c.id === classId)) {
      res.status(400).json({ error: 'Kelas tidak valid.' });
      return;
    }
    if (user.role === 'guru' && !user.assignedClassIds.includes(classId)) {
      res.status(403).json({ error: 'Anda tidak memiliki akses untuk kelas ini.' });
      return;
    }
    if (!isValidDateStr(date)) {
      res.status(400).json({ error: 'Format tanggal tidak valid (YYYY-MM-DD).' });
      return;
    }
    if (!Array.isArray(entries) || entries.length === 0 || entries.length > 100) {
      res.status(400).json({ error: 'Daftar absensi tidak valid.' });
      return;
    }

    const classStudents = new Set(db.students.filter((s) => s.classId === classId).map((s) => s.id));
    const now = new Date().toISOString();
    const incomingMap = new Map<string, AttendanceRecord>();

    for (const item of entries) {
      const studentId = cleanString(item?.studentId, 40);
      const status = item?.status;
      const note = cleanString(item?.note, 200);
      if (!classStudents.has(studentId) || !isValidStatus(status)) {
        res.status(400).json({ error: 'Data siswa atau status absensi tidak valid.' });
        return;
      }
      const id = `${date}_${studentId}`;
      incomingMap.set(id, {
        id,
        classId,
        studentId,
        date,
        status,
        note,
        recordedById: user.id,
        recordedByName: user.name,
        updatedAt: now,
      });
    }

    const retained = db.attendance.filter((a) => !(a.classId === classId && a.date === date && incomingMap.has(a.id)));
    const upserted = Array.from(incomingMap.values());
    const nextAttendance = [...retained, ...upserted];
    saveDb({ ...db, attendance: nextAttendance });
    res.json({ records: upserted });
  });

  // Frontend serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
