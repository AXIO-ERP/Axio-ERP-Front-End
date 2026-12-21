import { Outlet } from "react-router-dom";
import { useHasPermission } from "@/features/auth/usePermission.js";
import { InPlaceMessage, NO_PERMISSION } from "@/shared/ui/primitives.jsx";

// Layout route: renders its child routes only when the session holds `permission`.
// A 403 is never a reason to refresh or sign out, so this is a plain in-place state.
export function RequirePermission({ permission }) {
  const allowed = useHasPermission(permission);
  return allowed ? (
    <Outlet />
  ) : (
    <InPlaceMessage tone="muted" message={NO_PERMISSION} />
  );
}
