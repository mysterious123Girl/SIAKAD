import {
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Printer,
  School,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser, SchoolProfile } from '../types.ts';

export type NavTab = 'overview' | 'attendance' | 'print' | 'students' | 'teachers' | 'settings';

interface SidebarProps {
  user: AuthUser;
  school: SchoolProfile;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  user,
  school,
  activeTab,
  onSelectTab,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }> = [
    { id: 'overview', label: 'Ringkasan 3 Kelas', icon: LayoutDashboard },
    { id: 'attendance', label: 'Catat Absensi', icon: ClipboardCheck },
    { id: 'print', label: 'Rekap & Cetak', icon: Printer },
    { id: 'students', label: 'Kelas & Siswa', icon: Users, adminOnly: true },
    { id: 'teachers', label: 'Akun Guru', icon: UserCog, adminOnly: true },
    { id: 'settings', label: 'Profil & Kop Cetak', icon: Settings, adminOnly: true },
  ];

  const visibleItems = navItems.filter((item) => !item.adminOnly || user.role === 'admin');

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 py-5 border-b border-slate-200 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-blue-800">
            <School className="w-5 h-5 shrink-0" />
            <span className="text-xs font-medium tracking-tight truncate">
              SIAKAD Absensi
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 truncate" title={school.schoolName}>
            {school.schoolName}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            TA {school.academicYear} · {school.semester}
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap text-left ${
                active
                  ? 'bg-blue-50 text-blue-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-500'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {user.role === 'admin' ? 'Administrator' : 'Guru Pengampu'} · @{user.username}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 w-full h-9 px-3 flex items-center justify-center gap-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 no-print">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
