// Sidebar entries as in the supplied design (labels, order, icons), plus "User Management",
// which the design does not list: without an entry the pages would be unreachable.
// `to` is the route an entry opens. `null` means "not connected yet": the entry is
// drawn as designed but is inert. Whoever builds a module sets its `to` here.
// `permission` hides an entry from users who do not hold it.

export const NAV_ITEMS = [
  {
    label: 'Dashboard',
    to: '/',
    icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  },
  { section: 'HUMAN RESOURCES' },
  {
    label: 'Employees',
    to: null,
    activeWhen: /^\/employees(\/|$)/,
    icon: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  },
  {
    label: 'Departments',
    to: null,
    icon: 'M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2M3 21h18',
  },
  {
    label: 'Attendance',
    to: null,
    icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  },
  {
    label: 'Leave Management',
    to: null,
    icon: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  },
  { section: 'ROLES & PERMISSIONS' },
  {
    label: 'User Management',
    to: '/users',
    permission: 'identity.user.read',
    icon: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  },
  {
    label: 'Roles',
    to: '/roles',
    permission: 'identity.role.read',
    icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  },
  {
    label: 'Permission Management',
    to: '/permission-management',
    permission: 'identity.permission.read',
    icon: 'M15 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 12l-8 8v1h3v-2h2v-2h2',
  },
]

// Breadcrumb label for the current path: the entry with the longest matching route
// ("/users/123/edit" -> "User Management"). The design falls back to "Axio".
export function breadcrumbFor(pathname) {
  const matches = NAV_ITEMS.filter((item) =>
    item.to
      ? item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`)
      : item.activeWhen?.test(pathname),
  ).sort((a, b) => (b.to?.length ?? 0) - (a.to?.length ?? 0))

  return matches[0]?.label ?? 'Axio'
}
