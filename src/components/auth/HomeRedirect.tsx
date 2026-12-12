import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

/**
 * The single "default landing" route. Sign-in and sign-up flows send people here when they have no
 * specific page to return to; deep links are left alone. Every role lands on the dashboard (creators
 * reach the Agent from the sidebar or the top bar). Rendered inside ProtectedRoute, so the user is loaded.
 */
export function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return null;
  return <Navigate to="/dashboard" replace />;
}
