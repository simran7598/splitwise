import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import Button from '../components/Button';
import { logoutUser } from '../redux/slices/authSlice';

export default function DashboardPage() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const handleLogout = async () => {
    await dispatch(logoutUser());
    toast.success('Signed out');
  };

  return (
    <div className="min-h-screen bg-paper px-6 py-10">
      <div className="max-w-2xl mx-auto">
        <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-2">Dashboard</p>
        <h1 className="font-display text-3xl text-ink mb-1">Welcome, {user?.name?.split(' ')[0]}</h1>
        <p className="text-ink-soft text-sm mb-8">{user?.email}</p>

        <div className="receipt-edge bg-paper-raised rounded-b-2xl border border-hairline border-t-0 p-6">
          <p className="text-sm text-ink-soft mb-4">
            Groups, expenses, wallet, and analytics modules will land here as they're built next.
          </p>
          <div className="max-w-[160px]">
            <Button variant="ghost" onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
