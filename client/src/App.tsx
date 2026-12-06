import { Activity, CalendarDays, CalendarRange, Clock, History, Users } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Login } from './pages/Login';
import { AppShell, type TabDef } from './components/AppShell';
import { ClockTab } from './pages/employee/ClockTab';
import { MySchedule } from './pages/employee/MySchedule';
import { MyHours } from './pages/employee/MyHours';
import { TeamSchedule } from './pages/boss/TeamSchedule';
import { LiveTab } from './pages/boss/Live';
import { Staff } from './pages/boss/Staff';
import { Spinner, Toaster } from './components/ui';
import { Logo } from './components/common';

const EMPLOYEE_TABS: TabDef[] = [
  { id: 'clock', label: 'Fichar', icon: <Clock className="h-5 w-5" />, render: () => <ClockTab /> },
  { id: 'schedule', label: 'Mi Cuadrante', icon: <CalendarDays className="h-5 w-5" />, render: () => <MySchedule /> },
  { id: 'hours', label: 'Mis Horas', icon: <History className="h-5 w-5" />, render: () => <MyHours /> },
];

const BOSS_TABS: TabDef[] = [
  { id: 'team', label: 'Cuadrante', icon: <CalendarRange className="h-5 w-5" />, render: () => <TeamSchedule /> },
  { id: 'live', label: 'En Vivo', icon: <Activity className="h-5 w-5" />, render: () => <LiveTab /> },
  { id: 'staff', label: 'Plantilla', icon: <Users className="h-5 w-5" />, render: () => <Staff /> },
];

function Root() {
  const { ready, user } = useAuth();
  if (!ready) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <Logo size="lg" />
        <Spinner className="py-0" />
      </div>
    );
  }
  if (!user) return <Login />;
  // key = id de usuario: al cambiar de cuenta se reinicia todo el estado
  return <AppShell key={user.id + user.role} tabs={user.role === 'boss' ? BOSS_TABS : EMPLOYEE_TABS} />;
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
      <Toaster />
    </AuthProvider>
  );
}
