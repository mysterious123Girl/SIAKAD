/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Menu, Printer } from 'lucide-react';
import { AttendanceView } from './components/AttendanceView.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { PrintReportView } from './components/PrintReportView.tsx';
import { SchoolSettingsView } from './components/SchoolSettingsView.tsx';
import { Sidebar, type NavTab } from './components/Sidebar.tsx';
import { StudentsClassesView } from './components/StudentsClassesView.tsx';
import { TeachersView } from './components/TeachersView.tsx';
import { api, getTodayDateStr } from './lib/api.ts';
import type {
  AttendanceRecord,
  AuthStatusResponse,
  AuthUser,
  ClassRoom,
  DashboardSnapshot,
  SchoolProfile,
  Student,
} from './types.ts';

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Ringkasan 3 Kelas',
  attendance: 'Catat Absensi',
  print: 'Rekap & Cetak Laporan',
  students: 'Kelas & Siswa',
  teachers: 'Akun Guru',
  settings: 'Profil & Kop Cetak',
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Bearer token and current user kept strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedClassId, setSelectedClassId] = useState<string>('kelas-1');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchAuthStatus = useCallback(async () => {
    setStatusError(null);
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const loadDashboard = useCallback(async (authToken: string) => {
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const data = await api.getDashboard(authToken);
      setSnapshot(data);
      if (data.classes.length > 0) {
        setSelectedClassId((prev) =>
          data.classes.some((c) => c.id === prev) ? prev : data.classes[0].id
        );
      }
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Gagal memuat data absensi.');
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const handleAuthenticated = (nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
    setActiveTab('overview');
    void loadDashboard(nextToken);
    void fetchAuthStatus();
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setSnapshot(null);
    setActiveTab('overview');
    void fetchAuthStatus();
  };

  const handleAttendanceSaved = (upserted: AttendanceRecord[]) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const map = new Map(prev.attendance.map((r) => [r.id, r]));
      for (const rec of upserted) {
        map.set(rec.id, rec);
      }
      return { ...prev, attendance: Array.from(map.values()) };
    });
  };

  const handleClassUpdated = (updated: ClassRoom) => {
    setSnapshot((prev) =>
      prev
        ? { ...prev, classes: prev.classes.map((c) => (c.id === updated.id ? updated : c)) }
        : prev
    );
  };

  const handleStudentCreated = (student: Student) => {
    setSnapshot((prev) => (prev ? { ...prev, students: [...prev.students, student] } : prev));
  };

  const handleStudentUpdated = (student: Student) => {
    setSnapshot((prev) =>
      prev
        ? { ...prev, students: prev.students.map((s) => (s.id === student.id ? student : s)) }
        : prev
    );
  };

  const handleStudentDeleted = (studentId: string) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            students: prev.students.filter((s) => s.id !== studentId),
            attendance: prev.attendance.filter((a) => a.studentId !== studentId),
          }
        : prev
    );
  };

  const handleSampleSeeded = (students: Student[], attendance: AttendanceRecord[]) => {
    setSnapshot((prev) => (prev ? { ...prev, students, attendance } : prev));
  };

  const handleTeacherCreated = (teacher: AuthUser) => {
    setSnapshot((prev) => (prev ? { ...prev, teachers: [...prev.teachers, teacher] } : prev));
  };

  const handleTeacherUpdated = (teacher: AuthUser) => {
    setSnapshot((prev) =>
      prev
        ? { ...prev, teachers: prev.teachers.map((t) => (t.id === teacher.id ? teacher : t)) }
        : prev
    );
  };

  const handleTeacherDeleted = (teacherId: string) => {
    setSnapshot((prev) =>
      prev ? { ...prev, teachers: prev.teachers.filter((t) => t.id !== teacherId) } : prev
    );
  };

  const handleSchoolUpdated = (school: SchoolProfile) => {
    setSnapshot((prev) => (prev ? { ...prev, school } : prev));
  };

  if (statusError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center">
          <h1 className="text-lg font-semibold text-slate-900">Gagal Terhubung ke Server</h1>
          <p className="mt-2 text-sm text-slate-600">{statusError}</p>
          <button
            type="button"
            onClick={() => void fetchAuthStatus()}
            className="mt-5 h-10 px-5 bg-blue-800 hover:bg-blue-900 text-white text-sm font-medium rounded-lg"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  if (!authStatus) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <div className="h-8 bg-slate-200 rounded animate-pulse w-2/3 mx-auto" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return <AuthGate status={authStatus} onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {snapshot && (
        <Sidebar
          user={user}
          school={snapshot.school}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onLogout={handleLogout}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                {user.role === 'admin' ? 'Admin' : 'Guru'}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{TAB_TITLES[activeTab]}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('print')}
              className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Absensi</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {loadingDashboard || !snapshot ? (
            dashboardError ? (
              <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
                <p className="text-sm font-medium text-red-900">{dashboardError}</p>
                <button
                  type="button"
                  onClick={() => void loadDashboard(token)}
                  className="mt-4 h-9 px-4 bg-blue-800 text-white text-sm font-medium rounded-lg"
                >
                  Muat Ulang
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
                  <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
                  <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
                </div>
              </div>
            )
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  user={user}
                  classes={snapshot.classes}
                  students={snapshot.students}
                  attendance={snapshot.attendance}
                  selectedDate={selectedDate}
                  onChangeDate={setSelectedDate}
                  onGoToAttendance={(classId) => {
                    setSelectedClassId(classId);
                    setActiveTab('attendance');
                  }}
                  onGoToPrint={(classId) => {
                    setSelectedClassId(classId);
                    setActiveTab('print');
                  }}
                />
              )}

              {activeTab === 'attendance' && (
                <AttendanceView
                  token={token}
                  classes={snapshot.classes}
                  students={snapshot.students}
                  attendance={snapshot.attendance}
                  selectedClassId={selectedClassId}
                  selectedDate={selectedDate}
                  onChangeClassId={setSelectedClassId}
                  onChangeDate={setSelectedDate}
                  onSaved={handleAttendanceSaved}
                  onGoToPrint={(classId, dt) => {
                    setSelectedClassId(classId);
                    setSelectedDate(dt);
                    setActiveTab('print');
                  }}
                />
              )}

              {activeTab === 'print' && (
                <PrintReportView
                  school={snapshot.school}
                  classes={snapshot.classes}
                  students={snapshot.students}
                  attendance={snapshot.attendance}
                  initialClassId={selectedClassId}
                  initialDate={selectedDate}
                />
              )}

              {activeTab === 'students' && user.role === 'admin' && (
                <StudentsClassesView
                  token={token}
                  classes={snapshot.classes}
                  students={snapshot.students}
                  onClassUpdated={handleClassUpdated}
                  onStudentCreated={handleStudentCreated}
                  onStudentUpdated={handleStudentUpdated}
                  onStudentDeleted={handleStudentDeleted}
                  onSampleSeeded={handleSampleSeeded}
                />
              )}

              {activeTab === 'teachers' && user.role === 'admin' && (
                <TeachersView
                  token={token}
                  classes={snapshot.classes}
                  teachers={snapshot.teachers}
                  onTeacherCreated={handleTeacherCreated}
                  onTeacherUpdated={handleTeacherUpdated}
                  onTeacherDeleted={handleTeacherDeleted}
                />
              )}

              {activeTab === 'settings' && user.role === 'admin' && (
                <SchoolSettingsView
                  token={token}
                  school={snapshot.school}
                  onSchoolUpdated={handleSchoolUpdated}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
