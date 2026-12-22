export type UserRole = "candidate" | "recruiter";
export function safeDestination(value: string | null, role: UserRole): string {
  const dashboard = `/${role}/dashboard`;
  if (value === dashboard) return value;
  if (role === "recruiter" && value === "/recruiter/interviews/create")
    return value;
  if (
    role === "recruiter" &&
    value &&
    /^\/recruiter\/reports\/[a-f0-9-]{36}$/.test(value)
  )
    return value;
  if (
    role === "candidate" &&
    value &&
    /^\/candidate\/interview\/[a-f0-9-]{36}\/(setup|profile|consent|room|complete)$/.test(
      value,
    )
  )
    return value;
  return dashboard;
}
export function loginDestination(
  role: UserRole,
  destination = `/${role}/dashboard`,
) {
  return `/auth?role=${role}&next=${encodeURIComponent(safeDestination(destination, role))}`;
}
export const returnKey = (role: UserRole) => `elevatebox:return:${role}`;
