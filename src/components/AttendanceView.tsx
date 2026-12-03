import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Printer, Save, Search } from 'lucide-react';
import { api, formatIndonesianDate } from '../lib/api.ts';
import type { AttendanceRecord, AttendanceStatus, ClassRoom, Student } from '../types.ts';

interface AttendanceViewProps {
  token: string;
  classes: ClassRoom[];
  students: Student[];
  attendance: AttendanceRecord[];
  selectedClassId: string;
  selectedDate: string;
  onChangeClassId: (classId: string) => void;
  onChangeDate: (date: string) => void;
  onSaved: (records: AttendanceRecord[]) => void;
  onGoToPrint: (classId: string, date: string) => void;
}

interface DraftEntry {
  status: AttendanceStatus;
  note: string;
}

export function AttendanceView({
  token,
  classes,
  students,
  attendance,
  selectedClassId,
  selectedDate,
  onChangeClassId,
  onChangeDate,
  onSaved,
  onGoToPrint,
}: AttendanceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<Record<string, DraftEntry>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];
  const classId = activeClass?.id ?? '';

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === classId && s.active)
        .sort((a, b) => a.nis.localeCompare(b.nis)),
    [students, classId]
  );

  useEffect(() => {
    const recordMap = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.classId === classId && r.date === selectedDate) {
        recordMap.set(r.studentId, r);
      }
    }

    const initialDraft: Record<string, DraftEntry> = {};
    for (const s of classStudents) {
      const existing = recordMap.get(s.id);
      initialDraft[s.id] = {
        status: existing?.status ?? 'H',
        note: existing?.note ?? '',
      };
    }
    setDraft(initialDraft);
    setDirty(false);
    setFeedback(null);
  }, [classId, selectedDate, classStudents, attendance]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
    );
  }, [classStudents, searchQuery]);

  const hasSavedRecords = useMemo(
    () => attendance.some((r) => r.classId === classId && r.date === selectedDate),
    [attendance, classId, selectedDate]
  );

  const summary = useMemo(() => {
    let H = 0;
    let S = 0;
    let I = 0;
    let A = 0;
    for (const s of classStudents) {
      const st = draft[s.id]?.status ?? 'H';
      if (st === 'H') H++;
      else if (st === 'S') S++;
      else if (st === 'I') I++;
      else if (st === 'A') A++;
    }
    return { H, S, I, A };
  }, [classStudents, draft]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setDraft((prev) => ({
      ...prev,
      [studentId]: {
        status,
        note: prev[studentId]?.note ?? '',
      },
    }));
    setDirty(true);
    setFeedback(null);
  };

  const setStudentNote = (studentId: string, note: string) => {
    setDraft((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status ?? 'H',
        note,
      },
    }));
    setDirty(true);
    setFeedback(null);
  };

  const handleMarkAllPresent = () => {
    const next: Record<string, DraftEntry> = {};
    for (const s of classStudents) {
      next[s.id] = {
        status: 'H',
        note: draft[s.id]?.note ?? '',
      };
    }
    setDraft(next);
    setDirty(true);
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!classId || classStudents.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const entries = classStudents.map((s) => ({
        studentId: s.id,
        status: draft[s.id]?.status ?? 'H',
        note: draft[s.id]?.note ?? '',
      }));
      const res = await api.saveAttendanceBulk(token, {
        classId,
        date: selectedDate,
        entries,
      });
      onSaved(res.records);
      setDirty(false);
      setFeedback({
        type: 'success',
        message: `Absensi ${activeClass?.name ?? ''} tanggal ${formatIndonesianDate(selectedDate)} berhasil disimpan.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan absensi.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (classes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Tidak Ada Kelas Tersedia</h2>
        <p className="mt-1 text-sm text-slate-600">
          Hubungi Admin sekolah untuk menugaskan kelas ke akun Anda.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Catat Absensi Harian
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {activeClass?.name} · Wali Kelas: {activeClass?.homeroomTeacherName} ·{' '}
            <span className={hasSavedRecords ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
              {hasSavedRecords ? 'Sudah tersimpan pada tanggal ini' : 'Belum disimpan pada tanggal ini'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onGoToPrint(classId, selectedDate)}
            className="h-10 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Daftar Hadir</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || classStudents.length === 0}
            className="h-10 px-5 bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : dirty ? 'Simpan Perubahan' : 'Simpan Absensi'}</span>
          </button>
        </div>
      </div>

      {/* Toolbar: Class Tabs + Date + Search + Mark All */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {classes.map((cls) => {
            const active = cls.id === classId;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => onChangeClassId(cls.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cls.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            aria-label="Tanggal absensi"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / NIS..."
              className="h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 w-48 sm:w-56"
            />
          </div>

          <button
            type="button"
            onClick={handleMarkAllPresent}
            className="h-10 px-3.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4 text-emerald-700" />
            <span>Tandai Semua Hadir</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
          role="status"
        >
          {feedback.message}
        </div>
      )}

      {/* Live Totals Bar */}
      <div className="grid grid-cols-4 bg-white border border-slate-200 rounded-xl divide-x divide-slate-200 text-center">
        <div className="py-3 px-2">
          <p className="text-xs text-slate-500">Hadir</p>
          <p className="text-lg font-mono font-semibold text-emerald-700 tabular-nums">{summary.H}</p>
        </div>
        <div className="py-3 px-2">
          <p className="text-xs text-slate-500">Sakit</p>
          <p className="text-lg font-mono font-semibold text-amber-700 tabular-nums">{summary.S}</p>
        </div>
        <div className="py-3 px-2">
          <p className="text-xs text-slate-500">Izin</p>
          <p className="text-lg font-mono font-semibold text-sky-700 tabular-nums">{summary.I}</p>
        </div>
        <div className="py-3 px-2">
          <p className="text-xs text-slate-500">Alpha</p>
          <p className="text-lg font-mono font-semibold text-red-700 tabular-nums">{summary.A}</p>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {classStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada siswa aktif di {activeClass?.name}. Admin dapat menambahkan siswa pada menu Kelas & Siswa.
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada siswa yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4 w-28">NIS</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4 w-14 text-center">L/P</th>
                  <th className="py-3 px-4">Status Kehadiran</th>
                  <th className="py-3 px-4 w-64">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((student, idx) => {
                  const entry = draft[student.id] ?? { status: 'H' as AttendanceStatus, note: '' };
                  const statusOptions: Array<{
                    code: AttendanceStatus;
                    label: string;
                    activeClass: string;
                  }> = [
                    { code: 'H', label: 'Hadir', activeClass: 'bg-emerald-700 text-white border-emerald-700' },
                    { code: 'S', label: 'Sakit', activeClass: 'bg-amber-600 text-white border-amber-600' },
                    { code: 'I', label: 'Izin', activeClass: 'bg-sky-700 text-white border-sky-700' },
                    { code: 'A', label: 'Alpha', activeClass: 'bg-red-700 text-white border-red-700' },
                  ];

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {student.nis}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {student.name}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-600">
                        {student.gender}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="inline-flex items-center gap-1.5" role="group" aria-label={`Status ${student.name}`}>
                          {statusOptions.map((opt) => {
                            const isSelected = entry.status === opt.code;
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() => setStudentStatus(student.id, opt.code)}
                                className={`h-8 px-2.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                                  isSelected
                                    ? opt.activeClass
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          value={entry.note}
                          maxLength={200}
                          onChange={(e) => setStudentNote(student.id, e.target.value)}
                          placeholder={entry.status === 'H' ? 'Opsional...' : 'Keterangan...'}
                          className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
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
