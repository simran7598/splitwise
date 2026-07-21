import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function AdminRoute() {
  const { user } = useSelector((state) => state.auth);

  if (user?.role !== 'platform_admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
