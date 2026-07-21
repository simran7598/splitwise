import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function ProtectedRoute() {
  const { isAuthenticated, bootstrapped } = useSelector((state) => state.auth);

  if (!bootstrapped) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <span className="h-6 w-6 rounded-full border-2 border-ink border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
