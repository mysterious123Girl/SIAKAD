import type {
  AttendanceRecord,
  AttendanceStatus,
  AuthStatusResponse,
  AuthUser,
  BootstrapPayload,
  ClassRoom,
  DashboardSnapshot,
  LoginResponse,
  SchoolProfile,
  Student,
} from '../types.ts';

async function requestJson<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Terjadi kesalahan (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),
  bootstrapAdmin: (payload: BootstrapPayload) =>
    requestJson<LoginResponse>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (username: string, password: string) =>
    requestJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getDashboard: (token: string) => requestJson<DashboardSnapshot>('/api/dashboard', {}, token),
  updateSchool: (token: string, school: SchoolProfile) =>
    requestJson<{ school: SchoolProfile }>(
      '/api/school',
      { method: 'PUT', body: JSON.stringify(school) },
      token
    ),
  updateClass: (token: string, classId: string, payload: Partial<ClassRoom>) =>
    requestJson<{ classRoom: ClassRoom }>(
      `/api/classes/${encodeURIComponent(classId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  createStudent: (
    token: string,
    payload: { classId: string; nis: string; name: string; gender: 'L' | 'P' }
  ) =>
    requestJson<{ student: Student }>(
      '/api/students',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateStudent: (
    token: string,
    studentId: string,
    payload: { classId: string; nis: string; name: string; gender: 'L' | 'P'; active: boolean }
  ) =>
    requestJson<{ student: Student }>(
      `/api/students/${encodeURIComponent(studentId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteStudent: (token: string, studentId: string) =>
    requestJson<{ ok: boolean }>(
      `/api/students/${encodeURIComponent(studentId)}`,
      { method: 'DELETE' },
      token
    ),
  seedSampleStudents: (token: string) =>
    requestJson<{ students: Student[]; attendance: AttendanceRecord[] }>(
      '/api/students/seed-sample',
      { method: 'POST' },
      token
    ),
  createTeacher: (
    token: string,
    payload: { name: string; username: string; nip: string; password: string; assignedClassIds: string[] }
  ) =>
    requestJson<{ teacher: AuthUser }>(
      '/api/teachers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateTeacher: (
    token: string,
    teacherId: string,
    payload: {
      name: string;
      nip: string;
      assignedClassIds: string[];
      active: boolean;
      password?: string;
    }
  ) =>
    requestJson<{ teacher: AuthUser }>(
      `/api/teachers/${encodeURIComponent(teacherId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteTeacher: (token: string, teacherId: string) =>
    requestJson<{ ok: boolean }>(
      `/api/teachers/${encodeURIComponent(teacherId)}`,
      { method: 'DELETE' },
      token
    ),
  saveAttendanceBulk: (
    token: string,
    payload: {
      classId: string;
      date: string;
      entries: Array<{ studentId: string; status: AttendanceStatus; note: string }>;
    }
  ) =>
    requestJson<{ records: AttendanceRecord[] }>(
      '/api/attendance/bulk',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthStr(): string {
  return getTodayDateStr().slice(0, 7);
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatIndonesianDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = DAY_NAMES_ID[dt.getDay()] ?? '';
  const monthName = MONTH_NAMES_ID[m - 1] ?? '';
  return `${dayName}, ${d} ${monthName} ${y}`;
}

export function formatIndonesianDateShort(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const monthName = MONTH_NAMES_ID[m - 1] ?? '';
  return `${d} ${monthName} ${y}`;
}

export function formatIndonesianMonth(monthStr: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthStr)) return monthStr;
  const [y, m] = monthStr.split('-').map(Number);
  const monthName = MONTH_NAMES_ID[m - 1] ?? '';
  return `${monthName} ${y}`;
}

export function statusLabel(status: AttendanceStatus): string {
  switch (status) {
    case 'H':
      return 'Hadir';
    case 'S':
      return 'Sakit';
    case 'I':
      return 'Izin';
    case 'A':
      return 'Alpha';
  }
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
