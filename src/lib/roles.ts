import type { UserRole } from "../mock/types";

/** Where a freshly-logged-in (or wrong-route) user of this role should land. */
export function homePathForRole(role: UserRole): string {
  return role === "student" ? "/ledger" : "/dashboard";
}
