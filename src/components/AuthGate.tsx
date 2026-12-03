import { useState } from 'react';
import { Eye, EyeOff, Lock, School, UserCheck } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { AuthStatusResponse, AuthUser } from '../types.ts';

interface AuthGateProps {
  status: AuthStatusResponse;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function AuthGate({ status, onAuthenticated }: AuthGateProps) {
  const [schoolName, setSchoolName] = useState(status.schoolName || 'SMA Negeri 1 Nusantara');
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [adminName, setAdminName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.bootstrapAdmin({
        schoolName,
        academicYear,
        adminName,
        username,
        password,
        seedSampleData,
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.login(username, password);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-12">
      <div className="w-full max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-5 bg-slate-900 text-slate-100 p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 text-slate-300 text-sm">
              <School className="w-5 h-5 text-blue-400 shrink-0" />
              <span>Sistem Informasi Akademik</span>
            </div>
            <h1 className="mt-6 text-2xl font-semibold tracking-tight text-white [text-wrap:balance]">
              {status.schoolName || 'Absensi 3 Kelas'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Platform pencatatan kehadiran siswa untuk 3 kelas dengan pemisahan hak akses Admin dan Guru serta cetak laporan resmi siap A4.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 space-y-4 text-sm">
            <div>
              <p className="font-medium text-white">Peran Admin</p>
              <p className="text-slate-400 mt-0.5">
                Mengelola 3 kelas, data siswa, akun guru, rekapitulasi penuh, dan cetak laporan seluruh kelas.
              </p>
            </div>
            <div>
              <p className="font-medium text-white">Peran Guru</p>
              <p className="text-slate-400 mt-0.5">
                Mencatat kehadiran harian dan mencetak daftar hadir khusus kelas yang diampu.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10">
          {!status.initialized ? (
            <form onSubmit={handleBootstrap} className="space-y-5">
              <div>
                <p className="text-xs font-medium text-blue-700">Aktivasi Pertama Kali</p>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">
                  Buat Akun Administrator Sekolah
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Belum ada akun Admin terdaftar. Buat akun Admin pertama untuk mengaktifkan sistem absensi 3 kelas.
                </p>
              </div>

              {error && (
                <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg" role="alert">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="schoolName" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Nama Sekolah
                  </label>
                  <input
                    id="schoolName"
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    placeholder="Contoh: SMA Negeri 1 Nusantara"
                  />
                </div>
                <div>
                  <label htmlFor="academicYear" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Tahun Ajaran
                  </label>
                  <input
                    id="academicYear"
                    type="text"
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    placeholder="2026/2027"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="adminName" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Nama Lengkap Admin
                </label>
                <input
                  id="adminName"
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  placeholder="Contoh: Ahmad Fauzi, S.Kom."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="bootstrap-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Username Admin
                  </label>
                  <input
                    id="bootstrap-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    placeholder="admin"
                  />
                </div>
                <div>
                  <label htmlFor="bootstrap-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Kata Sandi (min. 6 karakter)
                  </label>
                  <div className="relative">
                    <input
                      id="bootstrap-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-800"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedSampleData}
                  onChange={(e) => setSeedSampleData(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span className="text-sm text-slate-700">
                  Isi 3 kelas awal (Kelas X-A, X-B, X-C) beserta 30 contoh data siswa dan riwayat absensi minggu ini.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-4 bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <UserCheck className="w-4 h-4" />
                <span>{submitting ? 'Menyimpan...' : 'Aktifkan Sistem & Masuk sebagai Admin'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <p className="text-xs font-medium text-blue-700">Portal Masuk</p>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">
                  Masuk sebagai Admin atau Guru
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Gunakan username dan kata sandi yang terdaftar pada sistem sekolah.
                </p>
              </div>

              {error && (
                <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg" role="alert">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="login-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  placeholder="Masukkan username"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 pl-3 pr-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    placeholder="Masukkan kata sandi"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-slate-500 hover:text-slate-800"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-4 bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Dasbor'}</span>
              </button>

              {status.envPasscodeConfigured && (
                <p className="text-xs text-slate-500">
                  Administrator juga dapat masuk menggunakan username <span className="font-mono">admin</span> dan passcode server yang dikonfigurasi.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
