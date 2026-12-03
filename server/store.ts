import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AuthUser,
  ClassRoom,
  SchoolProfile,
  Student,
  UserRole,
} from '../src/types.ts';

export interface StoredUser extends AuthUser {
  passwordHash: string;
}

export interface DatabaseState {
  school: SchoolProfile;
  classes: ClassRoom[];
  students: Student[];
  users: StoredUser[];
  attendance: AttendanceRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'attendance-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyEnvPasscode(candidate: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function createInitialEmptyState(): DatabaseState {
  return {
    school: {
      schoolName: 'SMA Negeri 1 Nusantara',
      schoolAddress: 'Jl. Pendidikan No. 14, Kota Bandung',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      principalName: 'Drs. H. Hendrawan Wijaya, M.Pd.',
      principalNip: '19710412 199802 1 003',
      city: 'Bandung',
    },
    classes: [
      {
        id: 'kelas-1',
        name: 'Kelas X-A',
        level: 'Kelas 1',
        homeroomTeacherName: 'Siti Rahmawati, S.Pd.',
        homeroomTeacherNip: '19860514 201101 2 008',
        room: 'Ruang 101',
      },
      {
        id: 'kelas-2',
        name: 'Kelas X-B',
        level: 'Kelas 2',
        homeroomTeacherName: 'Budi Santoso, S.Pd.',
        homeroomTeacherNip: '19840921 201001 1 005',
        room: 'Ruang 102',
      },
      {
        id: 'kelas-3',
        name: 'Kelas X-C',
        level: 'Kelas 3',
        homeroomTeacherName: 'Dewi Lestari, M.Pd.',
        homeroomTeacherNip: '19890203 201402 2 004',
        room: 'Ruang 103',
      },
    ],
    students: [],
    users: [],
    attendance: [],
  };
}

export function createSampleStudents(): Student[] {
  const class1Names: Array<[string, 'L' | 'P']> = [
    ['Aditya Pratama', 'L'],
    ['Alya Putri Maharani', 'P'],
    ['Bagas Kurniawan', 'L'],
    ['Citra Ayu Lestari', 'P'],
    ['Dimas Saputra', 'L'],
    ['Fadhilah Nurul Azmi', 'P'],
    ['Gilang Ramadhan', 'L'],
    ['Hana Salsabila', 'P'],
    ['Irfan Maulana', 'L'],
    ['Kirana Dewi', 'P'],
  ];

  const class2Names: Array<[string, 'L' | 'P']> = [
    ['Luthfi Hakim', 'L'],
    ['Mutiara Anjani', 'P'],
    ['Naufal Rizky', 'L'],
    ['Putri Oktaviani', 'P'],
    ['Rafi Ahmad Fauzan', 'L'],
    ['Salsaabila Khairunnisa', 'P'],
    ['Tegar Wicaksono', 'L'],
    ['Utami Wulandari', 'P'],
    ['Vino Ardiansyah', 'L'],
    ['Zahra Amalia', 'P'],
  ];

  const class3Names: Array<[string, 'L' | 'P']> = [
    ['Alif Hidayatullah', 'L'],
    ['Bunga Melati', 'P'],
    ['Candra Kusuma', 'L'],
    ['Dina Puspitasari', 'P'],
    ['Eko Prasetyo', 'L'],
    ['Fitriani Rahayu', 'P'],
    ['Galih Permana', 'L'],
    ['Indah Permatasari', 'P'],
    ['Joko Susilo', 'L'],
    ['Nadia Safitri', 'P'],
  ];

  const students: Student[] = [];
  const pushClass = (classId: string, prefix: string, list: Array<[string, 'L' | 'P']>) => {
    list.forEach(([name, gender], idx) => {
      const num = String(idx + 1).padStart(2, '0');
      students.push({
        id: `${classId}-s${num}`,
        classId,
        nis: `${prefix}${num}`,
        name,
        gender,
        active: true,
      });
    });
  };

  pushClass('kelas-1', '26101', class1Names);
  pushClass('kelas-2', '26102', class2Names);
  pushClass('kelas-3', '26103', class3Names);
  return students;
}

export function createSampleAttendance(students: Student[], recordedById: string, recordedByName: string): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const today = new Date();
  const dates: string[] = [];
  for (let offset = 4; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    if (d.getDay() !== 0 && d.getDay() !== 6) {
      dates.push(d.toISOString().slice(0, 10));
    }
  }
  if (dates.length === 0) {
    dates.push(today.toISOString().slice(0, 10));
  }

  dates.forEach((date, dayIdx) => {
    students.forEach((student, sIdx) => {
      let status: AttendanceStatus = 'H';
      let note = '';
      if ((dayIdx + sIdx) % 19 === 3) {
        status = 'S';
        note = 'Surat keterangan sakit orang tua';
      } else if ((dayIdx + sIdx) % 23 === 7) {
        status = 'I';
        note = 'Izin keperluan keluarga';
      } else if ((dayIdx + sIdx) % 29 === 11) {
        status = 'A';
        note = 'Belum ada keterangan';
      }
      records.push({
        id: `${date}_${student.id}`,
        classId: student.classId,
        studentId: student.id,
        date,
        status,
        note,
        recordedById,
        recordedByName,
        updatedAt: new Date().toISOString(),
      });
    });
  });

  return records;
}

let cachedState: DatabaseState | null = null;

export function loadDb(): DatabaseState {
  if (cachedState) return cachedState;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialEmptyState();
    saveDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseState;
    cachedState = parsed;
    return cachedState;
  } catch {
    const fallback = createInitialEmptyState();
    saveDb(fallback);
    return fallback;
  }
}

export function saveDb(nextState: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(nextState, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedState = nextState;
}

export function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    nip: user.nip,
    role: user.role,
    assignedClassIds: user.assignedClassIds,
    active: user.active,
    createdAt: user.createdAt,
  };
}

export function isValidRole(role: unknown): role is UserRole {
  return role === 'admin' || role === 'guru';
}
