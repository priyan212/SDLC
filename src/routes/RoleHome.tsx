import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { homePathForRole } from "../lib/roles";

/** Landing route for "/" — sends each role to its own default page. */
export default function RoleHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homePathForRole(user.role)} replace />;
}
