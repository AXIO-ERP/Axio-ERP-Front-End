import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { useSession } from '@/features/auth/sessionContext.js'
import { usePermissionCatalog } from '@/features/users/hooks.js'
import {
  Btn,
  Card,
  CardHead,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  Pill,
  thClass,
  tdClass,
} from '@/shared/ui/primitives.jsx'

const MODULE_TITLES = {
  identity: 'Identity',
  inventory: 'Inventory',
  purchasing: 'Purchasing',
  sales: 'Sales',
  crm: 'CRM',
  hr: 'Human Resources',
  finance: 'Finance',
  reports: 'Reports',
  dashboard: 'Dashboard',
  ai: 'AI',
}

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const words = (text) => text.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('.', ' ').toLowerCase()

// A permission code is "module.resource.action" (the action may have a fourth part).
function parse(code) {
  const [module, resource = '', ...rest] = code.split('.')
  return { module, resource, action: rest.join('.') }
}
const moduleTitle = (module) => MODULE_TITLES[module] ?? cap(module)

export function permissionLabel(code) {
  const { module, resource, action } = parse(code)
  return `${moduleTitle(module)}: ${cap(words(resource))} ${words(action)}`.trim()
}

// module -> resource -> [{ code, action, assigned }] built from the full catalog when it is
// available, otherwise from the permissions the user actually has.
function buildModules(universe, effective) {
  const modules = new Map()
  for (const code of universe) {
    const { module, resource, action } = parse(code)
    if (!modules.has(module)) modules.set(module, new Map())
    const resources = modules.get(module)
    if (!resources.has(resource)) resources.set(resource, [])
    resources.get(resource).push({ code, action, assigned: effective.has(code) })
  }
  return [...modules.entries()]
    .sort(([a], [b]) => moduleTitle(a).localeCompare(moduleTitle(b)))
    .map(([module, resources]) => {
      const rows = [...resources.entries()].sort(([a], [b]) => a.localeCompare(b))
      const all = rows.flatMap(([, items]) => items)
      return {
        module,
        rows,
        resourceTotal: rows.length,
        resourcesAssigned: rows.filter(([, items]) => items.some((item) => item.assigned)).length,
        permissionTotal: all.length,
        permissionsAssigned: all.filter((item) => item.assigned).length,
      }
    })
}

function Chevron({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`flex-none transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export default function ProfilePermissionsTab({ user, effective }) {
  const navigate = useNavigate()
  const { user: me } = useSession()
  const canAssign = useHasPermission('identity.user.assignRole')
  const canReadCatalog = useHasPermission('identity.permission.read')
  const canManage = useHasPermission('identity.userPermissionException.manage') && me?.id !== user.id
  const catalog = usePermissionCatalog(canReadCatalog)
  const [open, setOpen] = useState([])

  if (!user.isActive) {
    return <InPlaceMessage tone="muted" message="Permissions aren’t shown for inactive accounts." />
  }
  if (effective.isPending) return <p className="text-[#5B6B7F]">Loading…</p>
  if (effective.isError) {
    return effective.error?.response?.status === 403 ? (
      <InPlaceMessage tone="muted" message={NO_PERMISSION} />
    ) : (
      <InPlaceMessage message={LOAD_ERROR} onRetry={() => effective.refetch()} />
    )
  }

  const { managedPermissions, activeGrants, activeDenies, effectivePermissions } = effective.data
  const effectiveSet = new Set(effectivePermissions)

  // "of N" totals need the full permission catalog (GET /permissions). Without access to it
  // only the user's own permissions can be listed, and no totals are claimed.
  const hasCatalog = Boolean(catalog.data)
  const universe = hasCatalog
    ? catalog.data.map((permission) => permission.code)
    : [...new Set([...effectivePermissions, ...managedPermissions, ...activeGrants, ...activeDenies])]
  const modules = buildModules(universe, effectiveSet)
  const totalLabel = hasCatalog ? ` of ${universe.length}` : ''

  const custom = [
    ...activeGrants.map((code) => ({ code, tone: 'ok', label: 'Granted' })),
    ...activeDenies.map((code) => ({ code, tone: 'bad', label: 'Restricted' })),
  ]
  const toggle = (module) =>
    setOpen((current) => (current.includes(module) ? current.filter((item) => item !== module) : [...current, module]))

  return (
    <>
      <div className="mb-5 grid grid-cols-3 gap-4 max-[620px]:grid-cols-1">
        {[
          ['Effective permissions', effectivePermissions.length],
          ['Role defaults', managedPermissions.length],
          ['Custom exceptions', custom.length],
        ].map(([label, value], index) => (
          <Card key={label} flush>
            <div className="text-[#5B6B7F]">{label}</div>
            <div className="mt-1 text-[28px] font-bold leading-tight">
              {value}
              {index < 2 && <span className="text-base font-medium text-[#5B6B7F]">{totalLabel}</span>}
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHead
          title="Accessible modules"
          subtitle={`Assigned roles: ${user.roles.join(', ') || '—'}`}
          actions={
            <div className="flex flex-wrap items-center gap-3">
              {canAssign && <Btn onClick={() => navigate(`/users/${user.id}/edit`)}>Edit Roles</Btn>}
              {canManage && (
                <Btn variant="primary" onClick={() => navigate(`/employees/${user.id}/permissions`)}>
                  Manage Permissions
                </Btn>
              )}
            </div>
          }
        />

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Btn onClick={() => setOpen(modules.map((item) => item.module))}>Expand all</Btn>
          <Btn onClick={() => setOpen([])}>Collapse all</Btn>
          {catalog.isError && canReadCatalog && (
            <span className="text-[#5B6B7F]">The full permission list couldn’t be loaded, so totals are not shown.</span>
          )}
        </div>

        {modules.length === 0 ? (
          <p className="m-0 text-[#5B6B7F]">No permissions.</p>
        ) : (
          modules.map((item) => {
            const isOpen = open.includes(item.module)
            return (
              <div key={item.module} className="border-t border-[#E4E9F1] first:border-t-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(item.module)}
                  className="flex w-full cursor-pointer items-center gap-3 py-3 text-left"
                >
                  <Chevron open={isOpen} />
                  <b>{moduleTitle(item.module)}</b>
                  <span className="text-[#5B6B7F]">
                    {hasCatalog
                      ? `${item.resourcesAssigned} of ${item.resourceTotal} resources · ${item.permissionsAssigned} of ${item.permissionTotal} permissions`
                      : `${item.permissionsAssigned} permissions`}
                  </span>
                </button>
                {isOpen && (
                  <div className="mb-3 overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className={thClass}>Resource</th>
                          <th className={thClass}>Assigned permissions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.rows.map(([resource, permissions]) => {
                          const assigned = permissions.filter((permission) => permission.assigned)
                          return (
                            <tr key={resource}>
                              <td className={`${tdClass} font-semibold`}>{cap(words(resource))}</td>
                              <td className={tdClass}>
                                {assigned.length === 0 ? (
                                  '—'
                                ) : (
                                  <span className="flex flex-wrap gap-1">
                                    {assigned.map((permission) => (
                                      <Pill key={permission.code} tone="ok">
                                        {cap(words(permission.action))}
                                      </Pill>
                                    ))}
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          })
        )}
      </Card>

      <Card>
        <CardHead title="Custom permissions" />
        {custom.length === 0 ? (
          <p className="m-0 text-[#5B6B7F]">No custom exceptions. Access follows the role defaults.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {custom.map((item) => (
              <span key={item.code} className="flex flex-wrap items-center gap-2">
                <Pill tone={item.tone}>{item.label}</Pill>
                {permissionLabel(item.code)}
              </span>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}
