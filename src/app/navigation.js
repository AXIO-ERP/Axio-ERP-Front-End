// Sidebar entries for the AXIO ERP application.

export const NAV_ITEMS = [
  {
    label: "Dashboard",
    to: "/",
    icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  },

  { section: "HUMAN RESOURCES" },
  {
    label: "Employees",
    to: null,
    activeWhen: /^\/employees(\/|$)/,
    icon: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  },
  {
    label: "Departments",
    to: null,
    icon: "M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2M3 21h18",
  },
  {
    label: "Attendance",
    to: null,
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  },
  {
    label: "Leave Management",
    to: null,
    icon: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  },

  { section: "ROLES & PERMISSIONS" },
  {
    label: "User Management",
    to: "/users",
    permission: "identity.user.read",
    icon: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  },
  {
    label: "Roles",
    to: "/roles",
    permission: "identity.role.read",
    icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  },
  {
    label: "Permission Management",
    to: "/permission-management",
    permission: "identity.permission.read",
    icon: "M15 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 12l-8 8v1h3v-2h2v-2h2",
  },

  { section: "CATALOG" },
  {
    label: "Products",
    to: "/inventory/products",
    permission: "inventory.product.read",
    icon: "M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10",
  },
  {
    label: "Categories",
    to: "/inventory/categories",
    permission: "inventory.category.read",
    icon: "M4 4h7v7H4zM15 4h5v5h-5zM15 13h5v7h-5zM4 15h7v5H4z",
  },
  {
    label: "Warehouses",
    to: "/inventory/warehouses",
    permission: "inventory.warehouse.read",
    icon: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6",
  },

  { section: "STOCK CONTROL" },
  {
    label: "Stock Overview",
    to: "/inventory/stock",
    permission: "inventory.stock.read",
    icon: "M3 3v18h18M7 14l4-4 4 3 6-7",
  },
  {
    label: "Low Stock",
    to: "/inventory/stock/low",
    permission: "inventory.stock.read",
    icon: "M12 3L2 21h20L12 3zM12 9v5M12 17h.01",
  },
  {
    label: "Stock Movements",
    to: "/inventory/movements",
    permission: "inventory.movement.read",
    icon: "M4 7h16M4 17h16M8 3L4 7l4 4M16 13l4 4-4 4",
  },

  { section: "STOCK OPERATIONS" },
  {
    label: "Adjustments",
    to: "/inventory/adjustments",
    permission: "inventory.stock.adjust",
    icon: "M12 3v18M3 12h18",
  },
  {
    label: "Transfers",
    to: "/inventory/transfers",
    permission: "inventory.stock.transfer",
    icon: "M4 7h16M4 7l4-4M4 7l4 4M20 17H4m16 0-4-4m4 4-4 4",
  },
];

// Breadcrumb label for the current path.
export function breadcrumbFor(pathname) {
  const matches = NAV_ITEMS.filter((item) =>
    item.to
      ? item.to === "/"
        ? pathname === "/"
        : pathname === item.to || pathname.startsWith(`${item.to}/`)
      : item.activeWhen?.test(pathname),
  ).sort((a, b) => (b.to?.length ?? 0) - (a.to?.length ?? 0));

  return matches[0]?.label ?? "Axio";
}
