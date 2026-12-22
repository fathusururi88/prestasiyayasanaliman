import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Building2,
  CheckSquare,
  FileText,
  Globe,
  GraduationCap,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Trophy,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABELS, UserPublic } from './shared/types';
import { MetaResponse, api, setAuthToken } from './lib/api';
import { BrandMark } from './components/ui';
import { PublicGalleryView } from './components/PublicGalleryView';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { StudentsView } from './components/StudentsView';
import { TeachersView } from './components/TeachersView';
import { AchievementsView } from './components/AchievementsView';
import { VerificationView } from './components/VerificationView';
import { LeaderboardsView } from './components/LeaderboardsView';
import { ReportsView } from './components/ReportsView';
import { AuditLogsView } from './components/AuditLogsView';
import { SettingsView } from './components/SettingsView';
import { UsersView } from './components/UsersView';
import { ChangePasswordModal } from './components/ChangePasswordModal';

type AppScreen = 'public' | 'login' | 'workspace';

type WorkspaceTab =
  | 'dashboard'
  | 'achievements'
  | 'verification'
  | 'students'
  | 'teachers'
  | 'leaderboard-students'
  | 'leaderboard-mentors'
  | 'leaderboard-units'
  | 'reports'
  | 'audit'
  | 'users'
  | 'settings';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }>; roles?: string[] }>;
}> = [
  {
    label: 'Utama',
    items: [
      { id: 'dashboard', label: 'Dashboard Yayasan', icon: LayoutDashboard },
      { id: 'achievements', label: 'Data Prestasi', icon: Award },
      { id: 'verification', label: 'Verifikasi Berjenjang', icon: CheckSquare },
    ],
  },
  {
    label: 'Master Data',
    items: [
      { id: 'students', label: 'Data Siswa & Santri', icon: Users },
      { id: 'teachers', label: 'Data Guru Pembimbing', icon: GraduationCap },
    ],
  },
  {
    label: 'Peringkat Resmi',
    items: [
      { id: 'leaderboard-students', label: 'Ranking Siswa', icon: Trophy },
      { id: 'leaderboard-mentors', label: 'Ranking Guru', icon: BarChart3 },
      { id: 'leaderboard-units', label: 'Ranking Unit', icon: Building2 },
    ],
  },
  {
    label: 'Pelaporan & Kontrol',
    items: [
      { id: 'reports', label: 'Laporan & Ekspor', icon: FileText },
      { id: 'audit', label: 'Audit Log', icon: History, roles: ['admin_yayasan', 'kepala_unit'] },
      { id: 'users', label: 'Kelola Pengguna', icon: UserCog, roles: ['admin_yayasan'] },
      { id: 'settings', label: 'Pengaturan Poin', icon: Settings },
    ],
  },
];

const TAB_TITLES: Record<WorkspaceTab, string> = {
  dashboard: 'Dashboard Yayasan',
  achievements: 'Data Prestasi',
  verification: 'Verifikasi Berjenjang',
  students: 'Data Siswa & Santri',
  teachers: 'Data Guru Pembimbing',
  'leaderboard-students': 'Ranking Siswa & Santri',
  'leaderboard-mentors': 'Ranking Guru Pembimbing',
  'leaderboard-units': 'Ranking Unit Pendidikan',
  reports: 'Laporan & Ekspor',
  audit: 'Audit Log',
  users: 'Kelola Pengguna',
  settings: 'Pengaturan Bobot Poin',
};

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('public');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 3500);
  };

  const loadMeta = () => {
    api
      .getMeta()
      .then((res) => setMeta(res))
      .catch(() => {});
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const handleAuthenticated = (token: string, loggedUser: UserPublic) => {
    setAuthToken(token);
    setUser(loggedUser);
    setScreen('workspace');
    setActiveTab('dashboard');
    loadMeta();
    showToast(`Selamat datang, ${loggedUser.full_name} (${ROLE_LABELS[loggedUser.role]}).`);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setScreen('public');
  };

  const bumpRefresh = () => {
    setRefreshKey((k) => k + 1);
    loadMeta();
  };

  if (!meta) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F7FA] text-[#0F2342] gap-3">
        <BrandMark size={40} />
        <p className="text-sm font-medium text-slate-600">Memuat Sistem AAMS Yayasan Al-Iman...</p>
      </div>
    );
  }

  if (screen === 'public') {
    return (
      <PublicGalleryView
        units={meta.units}
        categories={meta.categories}
        levels={meta.levels}
        isAuthenticated={Boolean(user)}
        onOpenLogin={() => setScreen('login')}
        onBackToApp={() => setScreen('workspace')}
      />
    );
  }

  if (screen === 'login' || !user) {
    return (
      <LoginView
        onAuthenticated={handleAuthenticated}
        onOpenPublicGallery={() => setScreen('public')}
      />
    );
  }

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#0F2342] text-white">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveTab('dashboard');
            setSidebarOpen(false);
          }}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <BrandMark light size={30} />
          <div className="min-w-0">
            <p className="text-sm font-bold leading-none tracking-tight text-white">AAMS</p>
            <p className="text-[11px] text-slate-300 mt-1 truncate">Yayasan Al-Iman</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.roles || item.roles.includes(user.role)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-3 text-[11px] font-medium text-slate-400 mb-1.5">{group.label}</p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#067A5B] text-white'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => setScreen('public')}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10"
        >
          <Globe className="w-4 h-4 shrink-0" />
          <span>Lihat Galeri Publik</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setPasswordModalOpen(true);
            setSidebarOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10"
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          <span>Ganti Kata Sandi</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-20 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex bg-[#081529]/50 no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSidebarOpen(false);
          }}
        >
          <aside className="w-64 h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-10 h-16 bg-white border-b border-slate-200 px-4 md:px-7 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">AAMS</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-[#0F2342] truncate">{TAB_TITLES[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#067A5B]" />
              <span>Ganti Sandi</span>
            </button>
            <div className="text-right leading-tight">
              <p className="text-xs font-semibold text-slate-900 whitespace-nowrap">{user.full_name}</p>
              <p className="text-[11px] text-slate-500 whitespace-nowrap">
                {ROLE_LABELS[user.role]}
                {user.unit_name ? ` · ${user.unit_name}` : ''}
              </p>
            </div>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 md:p-7 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              units={meta.units}
              refreshKey={refreshKey}
              onNavigate={(tab) => setActiveTab(tab as WorkspaceTab)}
            />
          )}
          {activeTab === 'achievements' && (
            <AchievementsView
              user={user}
              units={meta.units}
              categories={meta.categories}
              levels={meta.levels}
              pointMatrix={meta.point_matrix}
              settings={meta.settings}
              onChanged={bumpRefresh}
              onToast={showToast}
            />
          )}
          {activeTab === 'verification' && (
            <VerificationView
              user={user}
              onChanged={bumpRefresh}
              onToast={showToast}
            />
          )}
          {activeTab === 'students' && (
            <StudentsView
              units={meta.units}
              onChanged={bumpRefresh}
              onToast={showToast}
            />
          )}
          {activeTab === 'teachers' && (
            <TeachersView
              units={meta.units}
              onChanged={bumpRefresh}
              onToast={showToast}
            />
          )}
          {activeTab === 'leaderboard-students' && (
            <LeaderboardsView mode="students" units={meta.units} refreshKey={refreshKey} />
          )}
          {activeTab === 'leaderboard-mentors' && (
            <LeaderboardsView mode="mentors" units={meta.units} refreshKey={refreshKey} />
          )}
          {activeTab === 'leaderboard-units' && (
            <LeaderboardsView mode="units" units={meta.units} refreshKey={refreshKey} />
          )}
          {activeTab === 'reports' && (
            <ReportsView
              units={meta.units}
              categories={meta.categories}
              levels={meta.levels}
              onToast={showToast}
            />
          )}
          {activeTab === 'audit' && (
            <AuditLogsView refreshKey={refreshKey} onToast={showToast} />
          )}
          {activeTab === 'users' && user.role === 'admin_yayasan' && (
            <UsersView units={meta.units} currentUser={user} onToast={showToast} />
          )}
          {activeTab === 'settings' && (
            <SettingsView
              levels={meta.levels}
              pointMatrix={meta.point_matrix}
              settings={meta.settings}
              dataSource={meta.data_source}
              isAdmin={user.role === 'admin_yayasan'}
              onUpdated={bumpRefresh}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      <ChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onToast={showToast}
      />

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg text-xs font-medium shadow-lg border animate-panel-in no-print ${
            toast.tone === 'error'
              ? 'bg-red-50 text-[#B91C1C] border-red-200'
              : 'bg-[#0F2342] text-white border-[#0F2342]'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
