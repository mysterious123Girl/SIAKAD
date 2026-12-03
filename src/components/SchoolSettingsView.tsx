import { useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { SchoolProfile } from '../types.ts';

interface SchoolSettingsViewProps {
  token: string;
  school: SchoolProfile;
  onSchoolUpdated: (school: SchoolProfile) => void;
}

export function SchoolSettingsView({ token, school, onSchoolUpdated }: SchoolSettingsViewProps) {
  const [form, setForm] = useState<SchoolProfile>(school);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.updateSchool(token, form);
      onSchoolUpdated(res.school);
      setFeedback({ type: 'success', message: 'Profil sekolah & kop cetak berhasil diperbarui.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui profil sekolah.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Profil Sekolah & Kop Surat Cetak
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Informasi di bawah ini ditampilkan pada bagian kepala (kop surat) dan tanda tangan laporan cetak absensi.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 text-sm rounded-xl border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Nama Sekolah</label>
          <input
            type="text"
            required
            value={form.schoolName}
            onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
            className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Alamat Sekolah</label>
          <input
            type="text"
            required
            value={form.schoolAddress}
            onChange={(e) => setForm({ ...form, schoolAddress: e.target.value })}
            className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Kota (Tanda Tangan)</label>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tahun Ajaran</label>
            <input
              type="text"
              required
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
              className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Semester</label>
            <select
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Kepala Sekolah</label>
            <input
              type="text"
              required
              value={form.principalName}
              onChange={(e) => setForm({ ...form, principalName: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">NIP Kepala Sekolah</label>
            <input
              type="text"
              value={form.principalNip}
              onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
              className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil Sekolah'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
