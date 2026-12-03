import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  escapeCsvCell,
  formatIndonesianDate,
  formatIndonesianDateShort,
  formatIndonesianMonth,
  getCurrentMonthStr,
  getTodayDateStr,
  statusLabel,
} from '../lib/api.ts';
import type { AttendanceRecord, ClassRoom, SchoolProfile, Student } from '../types.ts';

type ReportMode = 'daily' | 'monthly' | 'summary';

interface PrintReportViewProps {
  school: SchoolProfile;
  classes: ClassRoom[];
  students: Student[];
  attendance: AttendanceRecord[];
  initialClassId: string;
  initialDate: string;
}

export function PrintReportView({
  school,
  classes,
  students,
  attendance,
  initialClassId,
  initialDate,
}: PrintReportViewProps) {
  const [mode, setMode] = useState<ReportMode>('daily');
  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialClassId || classes[0]?.id || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialDate || getTodayDateStr());
  const [selectedMonth, setSelectedMonth] = useState<string>(
    (initialDate || getTodayDateStr()).slice(0, 7) || getCurrentMonthStr()
  );

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];
  const classId = activeClass?.id ?? '';

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === classId && s.active)
        .sort((a, b) => a.nis.localeCompare(b.nis)),
    [students, classId]
  );

  // Daily records map
  const dailyMap = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.classId === classId && r.date === selectedDate) {
        m.set(r.studentId, r);
      }
    }
    return m;
  }, [attendance, classId, selectedDate]);

  const dailyTotals = useMemo(() => {
    let H = 0;
    let S = 0;
    let I = 0;
    let A = 0;
    let unrecorded = 0;
    for (const s of classStudents) {
      const rec = dailyMap.get(s.id);
      if (!rec) unrecorded++;
      else if (rec.status === 'H') H++;
      else if (rec.status === 'S') S++;
      else if (rec.status === 'I') I++;
      else if (rec.status === 'A') A++;
    }
    return { H, S, I, A, unrecorded };
  }, [classStudents, dailyMap]);

  // Monthly active dates and matrix for selected class
  const monthlyDates = useMemo(() => {
    const dateSet = new Set<string>();
    for (const r of attendance) {
      if (r.classId === classId && r.date.startsWith(selectedMonth)) {
        dateSet.add(r.date);
      }
    }
    return Array.from(dateSet).sort();
  }, [attendance, classId, selectedMonth]);

  const monthlyMatrix = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.classId === classId && r.date.startsWith(selectedMonth)) {
        map.set(`${r.studentId}_${r.date}`, r);
      }
    }
    return map;
  }, [attendance, classId, selectedMonth]);

  // 3-class summary stats for selectedMonth
  const summaryRows = useMemo(() => {
    return classes.map((cls) => {
      const clsStudents = students.filter((s) => s.classId === cls.id && s.active);
      const clsRecords = attendance.filter(
        (r) => r.classId === cls.id && r.date.startsWith(selectedMonth)
      );
      const distinctDays = new Set(clsRecords.map((r) => r.date)).size;
      let H = 0;
      let S = 0;
      let I = 0;
      let A = 0;
      for (const r of clsRecords) {
        if (r.status === 'H') H++;
        else if (r.status === 'S') S++;
        else if (r.status === 'I') I++;
        else if (r.status === 'A') A++;
      }
      const total = H + S + I + A;
      const pct = total > 0 ? ((H / total) * 100).toFixed(1) : '0.0';
      return {
        cls,
        studentCount: clsStudents.length,
        distinctDays,
        H,
        S,
        I,
        A,
        pct,
      };
    });
  }, [classes, students, attendance, selectedMonth]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const rows: string[] = [];
    if (mode === 'daily' && activeClass) {
      rows.push(['No', 'NIS', 'Nama Siswa', 'L/P', 'Status', 'Keterangan'].map(escapeCsvCell).join(','));
      classStudents.forEach((s, idx) => {
        const rec = dailyMap.get(s.id);
        rows.push(
          [
            idx + 1,
            s.nis,
            s.name,
            s.gender,
            rec ? statusLabel(rec.status) : 'Belum Diisi',
            rec?.note ?? '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    } else if (mode === 'monthly' && activeClass) {
      const header = ['No', 'NIS', 'Nama Siswa', 'L/P', ...monthlyDates.map((d) => d.slice(8)), 'Hadir', 'Sakit', 'Izin', 'Alpha', '% Hadir'];
      rows.push(header.map(escapeCsvCell).join(','));
      classStudents.forEach((s, idx) => {
        let H = 0;
        let S = 0;
        let I = 0;
        let A = 0;
        const dayCells = monthlyDates.map((d) => {
          const r = monthlyMatrix.get(`${s.id}_${d}`);
          if (!r) return '-';
          if (r.status === 'H') H++;
          else if (r.status === 'S') S++;
          else if (r.status === 'I') I++;
          else if (r.status === 'A') A++;
          return r.status;
        });
        const total = H + S + I + A;
        const pct = total > 0 ? `${((H / total) * 100).toFixed(1)}%` : '0%';
        rows.push([idx + 1, s.nis, s.name, s.gender, ...dayCells, H, S, I, A, pct].map(escapeCsvCell).join(','));
      });
    } else {
      rows.push(['Kelas', 'Wali Kelas', 'Jumlah Siswa', 'Hari Efektif', 'Hadir', 'Sakit', 'Izin', 'Alpha', '% Kehadiran'].map(escapeCsvCell).join(','));
      summaryRows.forEach((row) => {
        rows.push(
          [
            row.cls.name,
            row.cls.homeroomTeacherName,
            row.studentCount,
            row.distinctDays,
            row.H,
            row.S,
            row.I,
            row.A,
            `${row.pct}%`,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    }

    const csvContent = '\uFEFF' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const suffix =
      mode === 'daily'
        ? `${activeClass?.name ?? 'kelas'}_${selectedDate}`
        : mode === 'monthly'
        ? `${activeClass?.name ?? 'kelas'}_${selectedMonth}`
        : `ringkasan_3_kelas_${selectedMonth}`;
    link.download = `absensi_${suffix.replace(/\s+/g, '_').toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (classes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Tidak Ada Kelas Tersedia</h2>
        <p className="mt-1 text-sm text-slate-600">
          Belum ada kelas yang ditugaskan untuk dicetak.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Screen Controls (hidden when printing) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Rekapitulasi & Cetak Laporan
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pratinjau lembar cetak resmi format A4 lengkap dengan kop sekolah dan kolom tanda tangan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-10 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="h-10 px-5 bg-blue-800 hover:bg-blue-900 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / Simpan PDF</span>
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('daily')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'daily' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Hadir Harian
            </button>
            <button
              type="button"
              onClick={() => setMode('monthly')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Bulanan Kelas
            </button>
            {classes.length > 1 && (
              <button
                type="button"
                onClick={() => setMode('summary')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'summary' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ringkasan {classes.length} Kelas
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {mode !== 'summary' && (
              <select
                aria-label="Pilih kelas"
                value={classId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.level})
                  </option>
                ))}
              </select>
            )}

            {mode === 'daily' ? (
              <input
                type="date"
                aria-label="Pilih tanggal laporan"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            ) : (
              <input
                type="month"
                aria-label="Pilih bulan laporan"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
          </div>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="print-only-container bg-white border border-slate-300 rounded-xl p-6 sm:p-10 max-w-4xl mx-auto text-slate-950">
        {/* KOP SURAT SEKOLAH */}
        <div className="text-center pb-4 border-b-2 border-slate-900">
          <h1 className="text-lg sm:text-xl font-bold uppercase tracking-wide text-slate-950">
            {school.schoolName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-0.5">{school.schoolAddress}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            Tahun Ajaran {school.academicYear} · Semester {school.semester}
          </p>
        </div>

        {/* Report Heading */}
        <div className="mt-5 text-center">
          <h2 className="text-base font-bold uppercase tracking-wide text-slate-950">
            {mode === 'daily'
              ? 'DAFTAR HADIR HARIAN SISWA'
              : mode === 'monthly'
              ? 'REKAPITULASI ABSENSI BULANAN SISWA'
              : `LAPORAN REKAPITULASI KEHADIRAN ${classes.length} KELAS`}
          </h2>
        </div>

        {/* Metadata Info */}
        {mode !== 'summary' && activeClass ? (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-y-1.5 gap-x-6 text-xs sm:text-sm">
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Kelas / Ruang</span>
              <span className="font-semibold">: {activeClass.name} ({activeClass.room})</span>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">
                {mode === 'daily' ? 'Hari / Tanggal' : 'Bulan'}
              </span>
              <span className="font-semibold">
                : {mode === 'daily' ? formatIndonesianDate(selectedDate) : formatIndonesianMonth(selectedMonth)}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Wali Kelas</span>
              <span>: {activeClass.homeroomTeacherName}</span>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Jumlah Siswa</span>
              <span className="font-mono tabular-nums">: {classStudents.length} Siswa</span>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs sm:text-sm">
            <span>
              Periode: <strong className="font-semibold">{formatIndonesianMonth(selectedMonth)}</strong>
            </span>
            <span>
              Cakupan: <strong className="font-semibold">{classes.map((c) => c.name).join(', ')}</strong>
            </span>
          </div>
        )}

        {/* Report Body Table */}
        <div className="mt-5 overflow-x-auto">
          {mode === 'daily' && (
            <>
              <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 py-2 px-2.5 text-center w-10">No</th>
                    <th className="border border-slate-800 py-2 px-2.5 text-left w-24">NIS</th>
                    <th className="border border-slate-800 py-2 px-2.5 text-left">Nama Siswa</th>
                    <th className="border border-slate-800 py-2 px-2 text-center w-10">L/P</th>
                    <th className="border border-slate-800 py-2 px-2.5 text-center w-24">Status</th>
                    <th className="border border-slate-800 py-2 px-2.5 text-left">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-800 py-6 text-center text-slate-500">
                        Belum ada siswa pada kelas ini.
                      </td>
                    </tr>
                  ) : (
                    classStudents.map((s, idx) => {
                      const rec = dailyMap.get(s.id);
                      return (
                        <tr key={s.id}>
                          <td className="border border-slate-800 py-1.5 px-2.5 text-center font-mono tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2.5 font-mono tabular-nums">
                            {s.nis}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2.5 font-medium">
                            {s.name}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2 text-center font-mono">
                            {s.gender}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2.5 text-center font-semibold">
                            {rec ? statusLabel(rec.status) : '-'}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2.5 text-xs">
                            {rec?.note || ''}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              <div className="mt-4 grid grid-cols-5 border border-slate-800 text-xs text-center">
                <div className="py-2 px-2 border-r border-slate-800">
                  <span className="block text-slate-600">Hadir</span>
                  <strong className="font-mono text-sm tabular-nums">{dailyTotals.H}</strong>
                </div>
                <div className="py-2 px-2 border-r border-slate-800">
                  <span className="block text-slate-600">Sakit</span>
                  <strong className="font-mono text-sm tabular-nums">{dailyTotals.S}</strong>
                </div>
                <div className="py-2 px-2 border-r border-slate-800">
                  <span className="block text-slate-600">Izin</span>
                  <strong className="font-mono text-sm tabular-nums">{dailyTotals.I}</strong>
                </div>
                <div className="py-2 px-2 border-r border-slate-800">
                  <span className="block text-slate-600">Alpha</span>
                  <strong className="font-mono text-sm tabular-nums">{dailyTotals.A}</strong>
                </div>
                <div className="py-2 px-2">
                  <span className="block text-slate-600">Belum Diisi</span>
                  <strong className="font-mono text-sm tabular-nums">{dailyTotals.unrecorded}</strong>
                </div>
              </div>
            </>
          )}

          {mode === 'monthly' && (
            <>
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 py-1.5 px-2 text-center w-8">No</th>
                    <th className="border border-slate-800 py-1.5 px-2 text-left w-20">NIS</th>
                    <th className="border border-slate-800 py-1.5 px-2 text-left">Nama Siswa</th>
                    {monthlyDates.map((d) => (
                      <th key={d} className="border border-slate-800 py-1.5 px-1 text-center font-mono w-7">
                        {d.slice(8)}
                      </th>
                    ))}
                    <th className="border border-slate-800 py-1.5 px-1.5 text-center w-8">H</th>
                    <th className="border border-slate-800 py-1.5 px-1.5 text-center w-8">S</th>
                    <th className="border border-slate-800 py-1.5 px-1.5 text-center w-8">I</th>
                    <th className="border border-slate-800 py-1.5 px-1.5 text-center w-8">A</th>
                    <th className="border border-slate-800 py-1.5 px-2 text-right w-14">%</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8 + monthlyDates.length}
                        className="border border-slate-800 py-6 text-center text-slate-500"
                      >
                        Belum ada siswa pada kelas ini.
                      </td>
                    </tr>
                  ) : (
                    classStudents.map((s, idx) => {
                      let H = 0;
                      let S = 0;
                      let I = 0;
                      let A = 0;
                      const cells = monthlyDates.map((d) => {
                        const r = monthlyMatrix.get(`${s.id}_${d}`);
                        if (r?.status === 'H') H++;
                        else if (r?.status === 'S') S++;
                        else if (r?.status === 'I') I++;
                        else if (r?.status === 'A') A++;
                        return (
                          <td key={d} className="border border-slate-800 py-1.5 px-1 text-center font-mono">
                            {r?.status ?? '-'}
                          </td>
                        );
                      });
                      const total = H + S + I + A;
                      const pct = total > 0 ? Math.round((H / total) * 100) : 0;

                      return (
                        <tr key={s.id}>
                          <td className="border border-slate-800 py-1.5 px-2 text-center font-mono tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2 font-mono tabular-nums">
                            {s.nis}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2 font-medium">
                            {s.name}
                          </td>
                          {cells}
                          <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums font-semibold">
                            {H}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                            {S}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                            {I}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                            {A}
                          </td>
                          <td className="border border-slate-800 py-1.5 px-2 text-right font-mono tabular-nums">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-slate-600">
                Keterangan Kode: H = Hadir · S = Sakit · I = Izin · A = Alpha. Tanggal yang ditampilkan adalah tanggal dengan catatan absensi pada bulan terpilih ({monthlyDates.length} hari efektif tercatat).
              </p>
            </>
          )}

          {mode === 'summary' && (
            <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 py-2 px-2.5 text-center w-10">No</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-left">Kelas</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-left">Wali Kelas</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">Siswa</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">Hari Tercatat</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">Hadir</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">Sakit</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">Izin</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">Alpha</th>
                  <th className="border border-slate-800 py-2 px-2.5 text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((row, idx) => (
                  <tr key={row.cls.id}>
                    <td className="border border-slate-800 py-2 px-2.5 text-center font-mono tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 font-semibold">
                      {row.cls.name}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5">
                      {row.cls.homeroomTeacherName}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums">
                      {row.studentCount}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums">
                      {row.distinctDays}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums">
                      {row.H}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums">
                      {row.S}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums">
                      {row.I}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums">
                      {row.A}
                    </td>
                    <td className="border border-slate-800 py-2 px-2.5 text-right font-mono tabular-nums font-semibold">
                      {row.pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Official Signature Block */}
        <div className="print-break-inside-avoid mt-10 grid grid-cols-2 gap-8 text-xs sm:text-sm">
          <div className="text-center">
            <p>Mengetahui,</p>
            <p>Kepala Sekolah</p>
            <div className="h-16" />
            <p className="font-semibold underline underline-offset-4">{school.principalName}</p>
            <p className="font-mono text-xs text-slate-600 mt-0.5">NIP. {school.principalNip}</p>
          </div>

          <div className="text-center">
            <p>
              {school.city}, {formatIndonesianDateShort(mode === 'daily' ? selectedDate : getTodayDateStr())}
            </p>
            <p>{mode === 'summary' ? 'Administrator Akademik' : `Wali Kelas ${activeClass?.name ?? ''}`}</p>
            <div className="h-16" />
            <p className="font-semibold underline underline-offset-4">
              {mode === 'summary' ? 'Bagian Kurikulum / Admin' : activeClass?.homeroomTeacherName}
            </p>
            {mode !== 'summary' && (
              <p className="font-mono text-xs text-slate-600 mt-0.5">
                NIP. {activeClass?.homeroomTeacherNip || '-'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
