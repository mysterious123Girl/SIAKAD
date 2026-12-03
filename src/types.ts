export type UserRole = 'admin' | 'guru';

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A';

export type Gender = 'L' | 'P';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  nip?: string;
  role: UserRole;
  assignedClassIds: string[];
  active: boolean;
  createdAt: string;
}

export interface SchoolProfile {
  schoolName: string;
  schoolAddress: string;
  academicYear: string;
  semester: string;
  principalName: string;
  principalNip: string;
  city: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  level: string;
  homeroomTeacherName: string;
  homeroomTeacherNip: string;
  room: string;
}

export interface Student {
  id: string;
  classId: string;
  nis: string;
  name: string;
  gender: Gender;
  active: boolean;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note: string;
  recordedById: string;
  recordedByName: string;
  updatedAt: string;
}

export interface AuthStatusResponse {
  initialized: boolean;
  envPasscodeConfigured: boolean;
  schoolName: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface BootstrapPayload {
  schoolName: string;
  academicYear: string;
  adminName: string;
  username: string;
  password: string;
  seedSampleData: boolean;
}

export interface DashboardSnapshot {
  school: SchoolProfile;
  classes: ClassRoom[];
  students: Student[];
  attendance: AttendanceRecord[];
  teachers: AuthUser[];
}
