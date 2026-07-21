import { NavLink, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Users, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';
import { logoutUser } from '../redux/slices/authSlice';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/groups', label: 'Groups', icon: Users },
];

export default function AppLayout() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const handleLogout = async () => {
    await dispatch(logoutUser());
    toast.success('Signed out');
  };

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 bg-paper-raised border-b border-hairline">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <span className="font-display text-lg text-ink">
              SplitWise<span className="text-settle">++</span>
            </span>
            <nav className="flex items-center gap-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    [
                      'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive ? 'bg-settle-soft text-settle' : 'text-ink-soft hover:bg-paper hover:text-ink',
                    ].join(' ')
                  }
                >
                  <Icon size={16} />
                  {label}
                </NavLink>
              ))}
              {user?.role === 'platform_admin' && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    [
                      'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive ? 'bg-gold/20 text-ink' : 'text-ink-soft hover:bg-paper hover:text-ink',
                    ].join(' ')
                  }
                >
                  <ShieldCheck size={16} />
                  Admin
                </NavLink>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <NotificationBell />
            <Avatar name={user?.name} url={user?.avatar?.url} size={32} />
            <button
              onClick={handleLogout}
              className="text-ink-soft hover:text-owe transition-colors"
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
