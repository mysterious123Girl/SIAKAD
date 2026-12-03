import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { AuthUser, ClassRoom } from '../types.ts';

interface TeachersViewProps {
  token: string;
  classes: ClassRoom[];
  teachers: AuthUser[];
  onTeacherCreated: (teacher: AuthUser) => void;
  onTeacherUpdated: (teacher: AuthUser) => void;
  onTeacherDeleted: (teacherId: string) => void;
}

export function TeachersView({
  token,
  classes,
  teachers,
  onTeacherCreated,
  onTeacherUpdated,
  onTeacherDeleted,
}: TeachersViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [name, setName] = useState('');
  const [nip, setNip] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [assignedClassIds, setAssignedClassIds] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const classById = new Map(classes.map((c) => [c.id, c]));

  const openCreate = () => {
    setEditing(null);
    setName('');
    setNip('');
    setUsername('');
    setPassword('');
    setAssignedClassIds(classes[0] ? [classes[0].id] : []);
    setActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (t: AuthUser) => {
    setEditing(t);
    setName(t.name);
    setNip(t.nip ?? '');
    setUsername(t.username);
    setPassword('');
    setAssignedClassIds(t.assignedClassIds);
    setActive(t.active);
    setError(null);
    setModalOpen(true);
  };

  const toggleClass = (classId: string) => {
    setAssignedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        const res = await api.updateTeacher(token, editing.id, {
          name,
          nip,
          assignedClassIds,
          active,
          password: password.trim() ? password : undefined,
        });
        onTeacherUpdated(res.teacher);
        setNotice(`Akun guru ${res.teacher.name} berhasil diperbarui.`);
      } else {
        const res = await api.createTeacher(token, {
          name,
          username,
          nip,
          password,
          assignedClassIds,
        });
        onTeacherCreated(res.teacher);
        setNotice(`Akun guru ${res.teacher.name} (@${res.teacher.username}) siap digunakan.`);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun guru.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: AuthUser) => {
    setError(null);
    try {
      await api.deleteTeacher(token, t.id);
      onTeacherDeleted(t.id);
      setNotice(`Akun guru ${t.name} telah dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun guru.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kelola Akun Guru
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Buat akun masuk untuk Guru dan tentukan kelas mana saja yang dapat diakses (dari 3 kelas yang tersedia).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="h-10 px-4 bg-blue-800 hover:bg-blue-900 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Akun Guru</span>
        </button>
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

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {teachers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Belum ada akun Guru terdaftar</p>
            <p className="mt-1 text-sm text-slate-500">
              Tambahkan akun Guru agar guru dapat masuk menggunakan perannya dan mencatat absensi kelas yang ditugaskan.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 h-10 px-4 bg-blue-800 hover:bg-blue-900 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Akun Guru Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">Nama Guru</th>
                  <th className="py-2.5 px-4">Username</th>
                  <th className="py-2.5 px-4">NIP</th>
                  <th className="py-2.5 px-4">Kelas Diampu</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900">{t.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">@{t.username}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">{t.nip || '-'}</td>
                    <td className="py-3 px-4 text-slate-700 text-xs">
                      {t.assignedClassIds.map((id) => classById.get(id)?.name ?? id).join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span className={t.active ? 'text-emerald-700' : 'text-slate-500'}>
                        {t.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? 'Ubah Akun Guru' : 'Tambah Akun Guru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap Guru</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Siti Rahmawati, S.Pd."
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editing)}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="guru_xa"
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">NIP (Opsional)</label>
                  <input
                    type="text"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="1986..."
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {editing ? 'Kata Sandi Baru (Kosongkan jika tetap)' : 'Kata Sandi (min. 6 karakter)'}
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={editing ? undefined : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <p className="block text-sm font-medium text-slate-700 mb-2">Hak Akses Kelas</p>
                <div className="space-y-2">
                  {classes.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center gap-2.5 p-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={assignedClassIds.includes(c.id)}
                        onChange={() => toggleClass(c.id)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700"
                      />
                      <span className="text-sm text-slate-800">
                        {c.name} <span className="text-xs text-slate-500">({c.level})</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {editing && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>Akun Guru Aktif</span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-4 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
