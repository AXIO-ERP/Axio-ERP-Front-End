const MODULE_LABELS = {
  ai: "AI & Intelligence",
  crm: "Customer Relationship Management",
  dashboard: "Dashboard",
  finance: "Finance & Accounting",
  hr: "Human Resources",
  identity: "Identity & Access Management",
  inventory: "Inventory",
  purchasing: "Purchasing",
  reports: "Reports",
  sales: "Sales",
};

const RESOURCE_LABELS = {
  "identity.audit": "Audit Log",
  "identity.userPermissionException": "User Permission Exception",
  "inventory.movement": "Stock Movement",
  "purchasing.gr": "Goods Receipts",
  "purchasing.po": "Purchase Orders",
  "purchasing.pr": "Purchase Requisitions",
  "purchasing.invoice": "Supplier Invoices",
};

const ACTION_LABELS = {
  read: "View",
  viewAll: "View All",
  ask: "Ask Copilot",
  assignRole: "Assign Role",
  hr: "HR",
  manager: "Manager",
};

// Canonical order of actions inside a resource, matching the reference design.
const ACTION_ORDER = {
  create: 10,
  read: 20,
  viewAll: 20,
  ask: 25,
  update: 30,
  adjust: 40,
  transfer: 45,
  manage: 50,
  confirm: 60,
  upload: 70,
  record: 80,
  submit: 90,
  hr: 100,
  manager: 105,
  assignRole: 110,
};

function titleize(value) {
  if (!value) return "";

  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s._]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function parsePermission(code) {
  const parts = code.split(".");

  return {
    moduleKey: parts[0] ?? "",
    resourceKey: parts.slice(1, parts.length - 1).join("."),
    action: parts.length > 1 ? parts[parts.length - 1] : "",
  };
}

export function getModuleLabel(key) {
  return MODULE_LABELS[key] ?? titleize(key);
}

export function getResourceLabel(moduleKey, resourceKey) {
  return (
    RESOURCE_LABELS[`${moduleKey}.${resourceKey}`] ?? titleize(resourceKey)
  );
}

export function getActionLabel(action) {
  return ACTION_LABELS[action] ?? titleize(action);
}

export function describePermission(code) {
  const { moduleKey, resourceKey, action } = parsePermission(code);

  return {
    module: getModuleLabel(moduleKey),
    resource: getResourceLabel(moduleKey, resourceKey),
    action: getActionLabel(action),
  };
}

export function buildModules(permissions) {
  const moduleMap = new Map();
  const modules = [];

  for (const permission of permissions) {
    const { moduleKey, resourceKey, action } = parsePermission(permission.code);

    let module = moduleMap.get(moduleKey);

    if (!module) {
      module = {
        key: moduleKey,
        label: getModuleLabel(moduleKey),
        resources: [],
        resourceMap: new Map(),
        codes: [],
        permissionCount: 0,
      };

      moduleMap.set(moduleKey, module);
      modules.push(module);
    }

    let resource = module.resourceMap.get(resourceKey);

    if (!resource) {
      resource = {
        key: resourceKey,
        label: getResourceLabel(moduleKey, resourceKey),
        permissions: [],
      };

      module.resourceMap.set(resourceKey, resource);
      module.resources.push(resource);
    }

    resource.permissions.push({
      id: permission.id,
      code: permission.code,
      action,
      actionLabel: getActionLabel(action),
    });

    module.codes.push(permission.code);
    module.permissionCount += 1;
  }

  for (const module of modules) {
    module.resourceCount = module.resources.length;

    for (const resource of module.resources) {
      resource.permissions.sort((a, b) => {
        const rankA = ACTION_ORDER[a.action] ?? 999;
        const rankB = ACTION_ORDER[b.action] ?? 999;

        if (rankA !== rankB) return rankA - rankB;
        return a.code.localeCompare(b.code);
      });
    }
  }

  return modules;
}
