import { ClipboardCheck, Printer } from 'lucide-react';
import { formatIndonesianDate, statusLabel } from '../lib/api.ts';
import type { AttendanceRecord, AuthUser, ClassRoom, Student } from '../types.ts';

interface OverviewViewProps {
  user: AuthUser;
  classes: ClassRoom[];
  students: Student[];
  attendance: AttendanceRecord[];
  selectedDate: string;
  onChangeDate: (date: string) => void;
  onGoToAttendance: (classId: string) => void;
  onGoToPrint: (classId: string) => void;
}

export function OverviewView({
  user,
  classes,
  students,
  attendance,
  selectedDate,
  onChangeDate,
  onGoToAttendance,
  onGoToPrint,
}: OverviewViewProps) {
  const activeStudents = students.filter((s) => s.active);
  const todayRecords = attendance.filter((a) => a.date === selectedDate);

  const countByStatus = (records: AttendanceRecord[]) => {
    let H = 0;
    let S = 0;
    let I = 0;
    let A = 0;
    for (const r of records) {
      if (r.status === 'H') H++;
      else if (r.status === 'S') S++;
      else if (r.status === 'I') I++;
      else if (r.status === 'A') A++;
    }
    return { H, S, I, A };
  };

  const todayStats = countByStatus(todayRecords);
  const totalMarkedToday = todayRecords.length;
  const attendancePct =
    totalMarkedToday > 0 ? Math.round((todayStats.H / totalMarkedToday) * 100) : 0;

  const studentById = new Map(students.map((s) => [s.id, s]));
  const classById = new Map(classes.map((c) => [c.id, c]));

  const recentAbsences = [...attendance]
    .filter((a) => a.status !== 'H')
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 10);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {user.role === 'admin' ? 'Ringkasan Absensi 3 Kelas' : 'Ringkasan Kelas Anda'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau kehadiran harian siswa untuk tanggal{' '}
            <span className="font-medium text-slate-900">{formatIndonesianDate(selectedDate)}</span>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="overview-date" className="text-sm font-medium text-slate-700 whitespace-nowrap">
            Tanggal Pantau
          </label>
          <input
            id="overview-date"
            type="date"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* 4-column flat KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Siswa Aktif</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 font-mono tabular-nums">
            {activeStudents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tersebar di {classes.length} kelas aktif
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Hadir Pada Tanggal Ini</p>
          <p className="mt-2 text-3xl font-semibold text-emerald-700 font-mono tabular-nums">
            {todayStats.H}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {totalMarkedToday > 0 ? `${attendancePct}% dari ${totalMarkedToday} tercatat` : 'Belum ada data hari ini'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Sakit & Izin</p>
          <p className="mt-2 text-3xl font-semibold text-amber-700 font-mono tabular-nums">
            {todayStats.S + todayStats.I}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {todayStats.S} Sakit · {todayStats.I} Izin
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Tanpa Keterangan (Alpha)</p>
          <p className="mt-2 text-3xl font-semibold text-red-700 font-mono tabular-nums">
            {todayStats.A}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Perlu tindak lanjut wali kelas
          </p>
        </div>
      </div>

      {/* Per-Class Summary Grid (3 Kelas) */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900">
            Status Kehadiran Per Kelas
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {classes.length} kelas terdaftar
          </span>
        </div>

        {classes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-slate-900">Belum ada kelas yang ditugaskan</p>
            <p className="mt-1 text-sm text-slate-500">
              Hubungi Admin untuk menugaskan kelas ke akun Guru Anda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {classes.map((cls) => {
              const clsStudents = activeStudents.filter((s) => s.classId === cls.id);
              const clsToday = todayRecords.filter((r) => r.classId === cls.id);
              const stats = countByStatus(clsToday);
              const recorded = clsToday.length > 0;
              const pct = clsToday.length > 0 ? Math.round((stats.H / clsToday.length) * 100) : 0;

              return (
                <div
                  key={cls.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-lg font-semibold text-slate-900">{cls.name}</h4>
                      <span className="text-xs font-mono text-slate-500">{cls.room}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {cls.level} · Wali Kelas: {cls.homeroomTeacherName}
                    </p>

                    <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-slate-500">Jumlah Siswa</p>
                        <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                          {clsStudents.length} siswa
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Status Hari Ini</p>
                        <p
                          className={`font-medium mt-0.5 ${
                            recorded ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {recorded ? `Tercatat (${pct}% Hadir)` : 'Belum Diisi'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-4 gap-2 text-center">
                      <div>
                        <p className="text-[11px] text-slate-500">Hadir</p>
                        <p className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                          {stats.H}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Sakit</p>
                        <p className="font-mono text-sm font-semibold text-amber-700 tabular-nums">
                          {stats.S}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Izin</p>
                        <p className="font-mono text-sm font-semibold text-sky-700 tabular-nums">
                          {stats.I}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Alpha</p>
                        <p className="font-mono text-sm font-semibold text-red-700 tabular-nums">
                          {stats.A}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onGoToAttendance(cls.id)}
                      className="flex-1 h-9 px-3 bg-blue-800 hover:bg-blue-900 text-white text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Catat Absensi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onGoToPrint(cls.id)}
                      className="h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Non-Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Catatan Ketidakhadiran Terbaru
          </h3>
          <span className="text-xs text-slate-500">Sakit · Izin · Alpha</span>
        </div>

        {recentAbsences.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada catatan ketidakhadiran siswa.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">Kelas</th>
                  <th className="py-2.5 px-4">NIS</th>
                  <th className="py-2.5 px-4">Nama Siswa</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentAbsences.map((rec) => {
                  const st = studentById.get(rec.studentId);
                  const cls = classById.get(rec.classId);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 whitespace-nowrap">
                        {cls?.name ?? rec.classId}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {st?.nis ?? '-'}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {st?.name ?? 'Siswa'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            rec.status === 'S'
                              ? 'text-amber-700'
                              : rec.status === 'I'
                              ? 'text-sky-700'
                              : 'text-red-700'
                          }`}
                        >
                          {statusLabel(rec.status)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 text-xs">
                        {rec.note || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
