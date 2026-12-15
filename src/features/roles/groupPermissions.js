const MODULE_LABELS = {
  ai: 'AI & Intelligence',
  dashboard: 'Dashboard',
  crm: 'Customer Relationship Management',
  finance: 'Finance & Accounting',
  hr: 'Human Resources',
  identity: 'Identity & Access Management',
  inventory: 'Inventory & Asset Management',
  purchasing: 'Purchasing',
  reports: 'Reports',
  sales: 'Sales',
}

const formatLabel = (value) =>
  value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\./g, ' ')
    .replace(/^./, (char) => char.toUpperCase())

// Groups the flat permission catalog by module and resource so the role pages can
// render one panel per module with a checkbox per action.
export function groupPermissions(permissionList) {
  const groups = {}

  permissionList.forEach((permission) => {
    const parts = permission.code.split('.')
    const moduleKey = parts[0]
    const resourceKey = parts[1]
    const actionKey = parts.slice(2).join('.')

    if (!groups[moduleKey]) {
      groups[moduleKey] = {
        id: moduleKey,
        name: MODULE_LABELS[moduleKey] || formatLabel(moduleKey),
        resources: {},
      }
    }

    if (!groups[moduleKey].resources[resourceKey]) {
      groups[moduleKey].resources[resourceKey] = {
        id: resourceKey,
        name: formatLabel(resourceKey),
        actions: [],
      }
    }

    groups[moduleKey].resources[resourceKey].actions.push({
      code: permission.code,
      name: formatLabel(actionKey),
    })
  })

  return Object.values(groups)
}
