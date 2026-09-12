import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { homePathForRole } from "../lib/roles";
import type { UserRole } from "../mock/types";

/**
 * Gates a subtree to specific roles. Must sit under RequireAuth — a logged-in
 * user of the wrong role is redirected to their own home rather than /login.
 */
export default function RequireRole({ roles }: { roles: UserRole[] }) {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homePathForRole(user.role)} replace />;

  return <Outlet />;
}
