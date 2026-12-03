import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { AttendanceRecord, ClassRoom, Gender, Student } from '../types.ts';

interface StudentsClassesViewProps {
  token: string;
  classes: ClassRoom[];
  students: Student[];
  onClassUpdated: (updated: ClassRoom) => void;
  onStudentCreated: (student: Student) => void;
  onStudentUpdated: (student: Student) => void;
  onStudentDeleted: (studentId: string) => void;
  onSampleSeeded: (students: Student[], attendance: AttendanceRecord[]) => void;
}

export function StudentsClassesView({
  token,
  classes,
  students,
  onClassUpdated,
  onStudentCreated,
  onStudentUpdated,
  onStudentDeleted,
  onSampleSeeded,
}: StudentsClassesViewProps) {
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Class Edit modal state
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [savingClass, setSavingClass] = useState(false);

  // Student form modal state
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [stClassId, setStClassId] = useState(classes[0]?.id ?? 'kelas-1');
  const [stNis, setStNis] = useState('');
  const [stName, setStName] = useState('');
  const [stGender, setStGender] = useState<Gender>('L');
  const [stActive, setStActive] = useState(true);
  const [savingStudent, setSavingStudent] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const classById = new Map(classes.map((c) => [c.id, c]));

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => (filterClassId === 'all' ? true : s.classId === filterClassId))
      .filter((s) => (!q ? true : s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)))
      .sort((a, b) => a.classId.localeCompare(b.classId) || a.nis.localeCompare(b.nis));
  }, [students, filterClassId, search]);

  const openAddStudent = () => {
    setEditingStudent(null);
    setStClassId(filterClassId !== 'all' ? filterClassId : classes[0]?.id ?? 'kelas-1');
    setStNis('');
    setStName('');
    setStGender('L');
    setStActive(true);
    setError(null);
    setStudentModalOpen(true);
  };

  const openEditStudent = (s: Student) => {
    setEditingStudent(s);
    setStClassId(s.classId);
    setStNis(s.nis);
    setStName(s.name);
    setStGender(s.gender);
    setStActive(s.active);
    setError(null);
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStudent(true);
    setError(null);
    try {
      if (editingStudent) {
        const res = await api.updateStudent(token, editingStudent.id, {
          classId: stClassId,
          nis: stNis,
          name: stName,
          gender: stGender,
          active: stActive,
        });
        onStudentUpdated(res.student);
        setNotice(`Data siswa ${res.student.name} diperbarui.`);
      } else {
        const res = await api.createStudent(token, {
          classId: stClassId,
          nis: stNis,
          name: stName,
          gender: stGender,
        });
        onStudentCreated(res.student);
        setNotice(`Siswa ${res.student.name} berhasil ditambahkan.`);
      }
      setStudentModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleDeleteStudent = async (s: Student) => {
    setError(null);
    try {
      await api.deleteStudent(token, s.id);
      onStudentDeleted(s.id);
      setNotice(`Siswa ${s.name} telah dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus siswa.');
    }
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;
    setSavingClass(true);
    setError(null);
    try {
      const res = await api.updateClass(token, editingClass.id, editingClass);
      onClassUpdated(res.classRoom);
      setEditingClass(null);
      setNotice(`Informasi ${res.classRoom.name} diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kelas.');
    } finally {
      setSavingClass(false);
    }
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    setError(null);
    try {
      const res = await api.seedSampleStudents(token);
      onSampleSeeded(res.students, res.attendance);
      setNotice('30 contoh data siswa untuk 3 kelas berhasil ditambahkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengisi contoh siswa.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kelola 3 Kelas & Data Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Atur identitas masing-masing dari 3 kelas beserta daftar siswa aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {students.length === 0 && (
            <button
              type="button"
              onClick={handleSeedSample}
              disabled={seeding}
              className="h-10 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-blue-700" />
              <span>{seeding ? 'Mengisi...' : 'Isi 30 Contoh Siswa'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddStudent}
            className="h-10 px-4 bg-blue-800 hover:bg-blue-900 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-xl">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-900 text-sm rounded-xl">
          {error}
        </div>
      )}

      {/* 3 Kelas Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {classes.map((cls) => {
          const count = students.filter((s) => s.classId === cls.id && s.active).length;
          return (
            <div key={cls.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-blue-700">{cls.level}</p>
                    <h3 className="text-lg font-semibold text-slate-900 mt-0.5">{cls.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingClass({ ...cls })}
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                    aria-label={`Ubah ${cls.name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                  <p>Wali Kelas: <span className="font-medium text-slate-900">{cls.homeroomTeacherName}</span></p>
                  <p>Ruang: <span className="font-mono text-slate-800">{cls.room}</span> · Siswa: <span className="font-mono font-semibold text-slate-900 tabular-nums">{count}</span></p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Students Filter + Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterClassId('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterClassId === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua 3 Kelas ({students.length})
            </button>
            {classes.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => setFilterClassId(cls.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterClassId === cls.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cls.name}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NIS..."
              className="h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 w-full sm:w-60"
            />
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada data siswa yang ditampilkan. Klik &ldquo;Tambah Siswa&rdquo; untuk menambahkan siswa baru.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4 w-12">No</th>
                  <th className="py-2.5 px-4">NIS</th>
                  <th className="py-2.5 px-4">Nama Lengkap</th>
                  <th className="py-2.5 px-4">Kelas</th>
                  <th className="py-2.5 px-4 text-center">L/P</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums">{s.nis}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-4 text-slate-700">{classById.get(s.classId)?.name ?? s.classId}</td>
                    <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-600">{s.gender}</td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      <span className={s.active ? 'text-emerald-700' : 'text-slate-500'}>
                        {s.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditStudent(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStudent(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Edit Class */}
      {editingClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">Ubah Informasi Kelas</h3>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveClass} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Kelas</label>
                <input
                  type="text"
                  required
                  value={editingClass.name}
                  onChange={(e) => setEditingClass({ ...editingClass, name: e.target.value })}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Label Urutan</label>
                  <input
                    type="text"
                    required
                    value={editingClass.level}
                    onChange={(e) => setEditingClass({ ...editingClass, level: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Ruang</label>
                  <input
                    type="text"
                    required
                    value={editingClass.room}
                    onChange={(e) => setEditingClass({ ...editingClass, room: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Wali Kelas (Untuk Cetak)</label>
                <input
                  type="text"
                  required
                  value={editingClass.homeroomTeacherName}
                  onChange={(e) => setEditingClass({ ...editingClass, homeroomTeacherName: e.target.value })}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NIP Wali Kelas</label>
                <input
                  type="text"
                  value={editingClass.homeroomTeacherNip}
                  onChange={(e) => setEditingClass({ ...editingClass, homeroomTeacherNip: e.target.value })}
                  className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingClass(null)}
                  className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingClass}
                  className="h-10 px-4 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
                >
                  {savingClass ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add / Edit Student */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingStudent ? 'Ubah Data Siswa' : 'Tambah Siswa Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kelas</label>
                <select
                  value={stClassId}
                  onChange={(e) => setStClassId(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.level})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    required
                    value={stNis}
                    onChange={(e) => setStNis(e.target.value)}
                    placeholder="2610101"
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Jenis Kelamin</label>
                  <select
                    value={stGender}
                    onChange={(e) => setStGender(e.target.value as Gender)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap Siswa</label>
                <input
                  type="text"
                  required
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  placeholder="Nama lengkap siswa"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              {editingStudent && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={stActive}
                    onChange={(e) => setStActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>Siswa Aktif</span>
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="h-10 px-4 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
                >
                  {savingStudent ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
