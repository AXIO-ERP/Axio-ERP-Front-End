import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { FiChevronDown, FiLoader } from "react-icons/fi";
import { setUserRoles } from "@/api/usersApi.js";
import { useHasPermission } from "@/features/auth/usePermission.js";
import ProfileActivityTab from "@/features/users/ProfileActivityTab.jsx";
import ProfileSecurityTab from "@/features/users/ProfileSecurityTab.jsx";
import ProfileSessionsTab from "@/features/users/ProfileSessionsTab.jsx";
import { actionLabel, actorLabel, namesNeeded } from "@/features/users/audit.js";
import { useAccountStatus } from "@/features/users/useAccountStatus.jsx";
import {
  useEffectivePermissions,
  useInvalidateUsers,
  usePermissionCatalog,
  useRoles,
  useUser,
  useUserAudit,
  useUserNames,
} from "@/features/users/hooks.js";
import { parseApiError } from "@/features/users/errors.js";
import { formatDate, formatDateTime } from "@/shared/format.js";
import { LOAD_ERROR, NO_PERMISSION } from "@/shared/ui/primitives.jsx";
import { buildModules, describePermission } from "./permissionGroups.js";

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const EMPTY_LIST = [];
const EMPTY_DATA = {};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "permissions", label: "Roles & Permissions" },
  { key: "security", label: "Security" },
  { key: "activity", label: "Activity Log" },
  { key: "sessions", label: "Sessions" },
];

const ROLE_DESCRIPTIONS = {
  Admin: "Manages users, roles and workspace configuration.",
  CEO: "Full access to every module, settings and permissions.",
  Employee: "Basic access to the dashboard and own tasks.",
  Finance: "Oversees ledgers, approvals and financial reporting.",
  HR: "Manages employee records, attendance and leave.",
  Manager: "Oversees team records, approvals and reporting.",
  Purchasing: "Handles suppliers, purchase orders and invoices.",
  Sales: "Manages customers, orders and sales invoices.",
  Warehouse: "Handles stock movements and warehouse operations.",
};

function InfoRow({ label, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#EDF1F8] py-2 last:border-b-0">
      <span className="text-sm text-[#53645B]">{label}</span>
      <span className="min-w-0 wrap-break-word text-right text-sm font-medium text-[#172B43]">
        {children}
      </span>
    </div>
  );
}

function TagList({ values }) {
  if (!values?.length) return "—";

  return (
    <span className="inline-flex flex-wrap justify-end gap-1">
      {values.map((value) => (
        <span
          key={value}
          className="rounded-md bg-[#DDF3E7] px-2 py-0.5 text-xs font-semibold text-[#0B6B5C]"
        >
          {value}
        </span>
      ))}
    </span>
  );
}

function OverviewPanel({
  employee,
  effective,
  managed,
  totalPermissions,
  customCount,
  audit,
  canAudit,
  names,
}) {
  let history;

  if (!canAudit) {
    history = <p className="text-sm text-[#8A968F]">{NO_PERMISSION}</p>;
  } else if (audit.isPending) {
    history = <p className="text-sm text-[#8A968F]">Loading…</p>;
  } else if (audit.isError) {
    history = <p className="text-sm text-[#D14343]">{LOAD_ERROR}</p>;
  } else if (audit.data.items.length === 0) {
    history = <p className="text-sm text-[#8A968F]">No history recorded.</p>;
  } else {
    history = (
      <div className="space-y-3">
        {audit.data.items.slice(0, 5).map((entry) => (
          <div key={entry.id} className="flex items-start gap-3 text-sm">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#58D5A4]" />
            <span>
              <span className="block font-semibold text-[#172B43]">
                {actionLabel(entry.action)}
              </span>
              <span className="block text-xs text-[#53645B]">
                {formatDateTime(entry.timestampUtc)} · {actorLabel(entry, names)}
              </span>
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl bg-white p-5 shadow-sm md:p-7">
          <h2 className="text-xl font-bold text-[#172B43]">User information</h2>
          <div className="mt-4">
            <InfoRow label="User ID">
              <span className="break-all">{employee.id}</span>
            </InfoRow>
            <InfoRow label="Full name">{employee.fullName}</InfoRow>
            <InfoRow label="Email">{employee.email}</InfoRow>
            <InfoRow label="Created">{formatDate(employee.createdAtUtc)}</InfoRow>
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm md:p-7">
          <h2 className="text-xl font-bold text-[#172B43]">Current access</h2>
          <div className="mt-4">
            <InfoRow label="Assigned roles">
              <TagList values={employee.roles} />
            </InfoRow>
            <InfoRow label="Department scope">
              <TagList values={employee.scopes} />
            </InfoRow>
            <InfoRow label="Effective permissions">
              {effective.length} of {totalPermissions}
            </InfoRow>
            <InfoRow label="Role defaults">
              {managed.length} of {totalPermissions}
            </InfoRow>
            <InfoRow label="Custom exceptions">{customCount}</InfoRow>
          </div>
        </section>
      </div>

      <section className="rounded-xl bg-white p-5 shadow-sm md:p-7">
        <h2 className="text-xl font-bold text-[#172B43]">History</h2>
        <div className="mt-4">{history}</div>
      </section>
    </div>
  );
}

export default function EmployeeAllPermissionsPage() {
  const { employeeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const invalidateUsers = useInvalidateUsers();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = TABS.some((item) => item.key === requestedTab)
    ? requestedTab
    : "permissions";

  const userQuery = useUser(employeeId);
  const catalogQuery = usePermissionCatalog(true);
  const employee = userQuery.data ?? null;
  const isActive = employee?.isActive !== false;

  const effectiveQuery = useEffectivePermissions(
    employeeId,
    Boolean(employee) && isActive,
  );
  const rolesQuery = useRoles(true);

  const canAudit = useHasPermission("identity.audit.read");
  const audit = useUserAudit(employeeId, canAudit);
  const names = useUserNames(namesNeeded(audit.data?.items ?? []));
  const status = useAccountStatus();

  const permissions = catalogQuery.data ?? EMPTY_LIST;
  const roles = rolesQuery.data ?? EMPTY_LIST;
  const effectiveData = effectiveQuery.data ?? EMPTY_DATA;
  const managed = effectiveData.managedPermissions ?? EMPTY_LIST;
  const effective = effectiveData.effectivePermissions ?? EMPTY_LIST;
  const grants = effectiveData.activeGrants ?? EMPTY_LIST;
  const denies = effectiveData.activeDenies ?? EMPTY_LIST;

  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleSelection, setRoleSelection] = useState(() => new Set());
  const [roleError, setRoleError] = useState("");
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [toast, setToast] = useState(
    location.state?.permissionsUpdated ? "Permissions updated" : "",
  );

  useEffect(() => {
    if (!toast) return undefined;

    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loading =
    userQuery.isPending ||
    catalogQuery.isPending ||
    (Boolean(employee) && isActive && effectiveQuery.isPending);

  const loadError =
    userQuery.error ??
    catalogQuery.error ??
    (employee && isActive ? effectiveQuery.error : null);

  const modules = useMemo(() => buildModules(permissions), [permissions]);

  const effectiveSet = useMemo(() => new Set(effective), [effective]);

  const moduleViews = useMemo(() => {
    return modules.map((module) => {
      const assignedResources = module.resources
        .map((resource) => ({
          ...resource,
          assignedPermissions: resource.permissions.filter((permission) =>
            effectiveSet.has(permission.code),
          ),
        }))
        .filter((resource) => resource.assignedPermissions.length > 0);

      const assignedPermissionCount = assignedResources.reduce(
        (total, resource) => total + resource.assignedPermissions.length,
        0,
      );

      return {
        ...module,
        assignedResources,
        assignedResourceCount: assignedResources.length,
        assignedPermissionCount,
      };
    });
  }, [modules, effectiveSet]);

  const customPermissions = useMemo(() => {
    return [
      ...grants.map((code) => ({ code, type: "Granted" })),
      ...denies.map((code) => ({ code, type: "Denied" })),
    ].map((item) => ({ ...item, ...describePermission(item.code) }));
  }, [grants, denies]);

  function toggleModule(key) {
    setCollapsed((prev) => {
      const next = new Set(prev);

      if (next.has(key)) next.delete(key);
      else next.add(key);

      return next;
    });
  }

  function expandAll() {
    setCollapsed(new Set());
  }

  function collapseAll() {
    setCollapsed(new Set(modules.map((module) => module.key)));
  }

  function openRoleModal() {
    const currentNames = new Set(employee?.roles || []);
    const selectedIds = roles
      .filter((role) => currentNames.has(role.name))
      .map((role) => role.id);

    setRoleSelection(new Set(selectedIds));
    setRoleError("");
    setShowRoleModal(true);
  }

  function toggleRole(roleId) {
    setRoleError("");
    setRoleSelection((prev) => {
      const next = new Set(prev);

      if (next.has(roleId)) next.delete(roleId);
      else next.add(roleId);

      return next;
    });
  }

  const saveRolesMutation = useMutation({
    mutationFn: (roleIds) => setUserRoles(employeeId, roleIds),
    onSuccess: async () => {
      await invalidateUsers();
      setShowRoleModal(false);
      setToast("Roles updated");
    },
    onError: (err) => {
      setRoleError(parseApiError(err).message || "Failed to update roles.");
    },
  });

  function saveRoles() {
    if (!employee || roleSelection.size === 0) return;

    setRoleError("");
    saveRolesMutation.mutate(Array.from(roleSelection));
  }

  const savingRoles = saveRolesMutation.isPending;

  if (loading) {
    return (
      <div className="flex min-h-75 items-center justify-center bg-[#F7F8FF]">
        <div className="flex items-center gap-3 text-sm text-[#53645B]">
          <FiLoader className="h-5 w-5 animate-spin text-[#0B6B5C]" />
          Loading permissions...
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-75 items-center justify-center bg-[#F7F8FF] p-6">
        <div className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-[#172B43]">
            Unable to load employee
          </h2>
          <p className="mt-2 text-sm text-red-600">
            {parseApiError(loadError).message ||
              "Failed to load employee permissions."}
          </p>
        </div>
      </div>
    );
  }

  if (!employee) return null;

  const roleText = (employee.roles || []).join(", ") || "No role assigned";
  const totalPermissions = permissions.length;

  return (
    <div className="min-h-0 w-full min-w-0 bg-[#F7F8FF] p-4 md:p-6">
      {/* Employee header */}
      <section className="mb-6 flex flex-col justify-between gap-5 rounded-xl bg-white p-5 shadow-sm md:flex-row md:items-center md:p-7">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#DDF3E7] text-xl font-bold text-[#0B6B5C]">
            {getInitials(employee.fullName)}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold text-[#172B43] md:text-3xl">
                {employee.fullName}
              </h1>

              <span
                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                  isActive
                    ? "bg-[#DDF3E7] text-[#0B6B5C]"
                    : "bg-[#F1F5F9] text-[#64748B]"
                }`}
              >
                {isActive ? "Active" : "Inactive"}
              </span>
            </div>

            <p className="mt-1 text-sm text-[#53645B]">{employee.email}</p>
          </div>
        </div>

        <button
          type="button"
          className="shrink-0 rounded-lg bg-[#58D5A4] px-6 py-3 text-sm font-semibold text-[#063B2B] transition hover:bg-[#45C996]"
        >
          Edit User
        </button>
      </section>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-6 border-b border-[#E4EAFE] px-1">
        {TABS.map((tab) => {
          const active = tab.key === activeTab;

          return (
            <Link
              key={tab.key}
              to={`/users/${employeeId}/permissions${
                tab.key === "permissions" ? "" : `?tab=${tab.key}`
              }`}
              className={`-mb-px border-b-2 pb-3 text-sm font-semibold transition ${
                active
                  ? "border-[#0B6B5C] text-[#0B6B5C]"
                  : "border-transparent text-[#53645B] hover:text-[#172B43]"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {activeTab === "permissions" && (
        <>
        {/* Stats */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-[#53645B]">
              Effective permissions
            </p>
            <h2 className="mt-2 text-3xl font-bold text-[#172B43]">
              {effective.length} of {totalPermissions}
            </h2>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-[#53645B]">Role defaults</p>
            <h2 className="mt-2 text-3xl font-bold text-[#172B43]">
              {managed.length} of {totalPermissions}
            </h2>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-[#53645B]">
              Custom exceptions
            </p>
            <h2 className="mt-2 text-3xl font-bold text-[#172B43]">
              {customPermissions.length}
            </h2>
          </div>
        </section>

        {/* Accessible modules */}
        <section className="rounded-xl bg-white p-4 shadow-sm md:p-7">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <div>
              <h2 className="text-xl font-bold text-[#172B43]">
                Accessible modules
              </h2>
              <p className="mt-1 text-sm text-[#53645B]">
                Assigned roles: <strong>{roleText}</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openRoleModal}
                className="rounded-lg border border-[#E4EAFE] bg-white px-4 py-2.5 text-sm font-semibold text-[#172B43] transition hover:bg-[#F4F6FF]"
              >
                Edit Roles
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate(`/employees/${employeeId}/permissions`)
                }
                className="rounded-lg bg-[#58D5A4] px-4 py-2.5 text-sm font-semibold text-[#063B2B] transition hover:bg-[#45C996]"
              >
                Manage Permissions
              </button>
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={expandAll}
              className="rounded-lg border border-[#E4EAFE] bg-white px-3 py-2 text-sm font-medium text-[#172B43] transition hover:bg-[#F4F6FF]"
            >
              Expand all
            </button>

            <button
              type="button"
              onClick={collapseAll}
              className="rounded-lg border border-[#E4EAFE] bg-white px-3 py-2 text-sm font-medium text-[#172B43] transition hover:bg-[#F4F6FF]"
            >
              Collapse all
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {moduleViews.map((module) => {
              const isCollapsed = collapsed.has(module.key);

              return (
                <div
                  key={module.key}
                  className="overflow-hidden rounded-xl border border-[#E4EAFE]"
                >
                  <button
                    type="button"
                    onClick={() => toggleModule(module.key)}
                    className="flex w-full items-center justify-between gap-3 bg-[#F4F7FF] px-5 py-4 text-left"
                  >
                    <span className="flex items-center gap-2 text-base font-bold text-[#172B43]">
                      <FiChevronDown
                        size={18}
                        className={`shrink-0 transition-transform ${
                          isCollapsed ? "-rotate-90" : ""
                        }`}
                      />
                      {module.label}
                    </span>

                    <span className="text-xs font-medium text-[#8A968F]">
                      {module.assignedResourceCount} of {module.resourceCount}{" "}
                      resources · {module.assignedPermissionCount} of{" "}
                      {module.permissionCount} permissions
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div>
                      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4 border-y border-[#EDF1F8] px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-[#8A968F]">
                        <span>Resource</span>
                        <span>Assigned permissions</span>
                      </div>

                      <div className="divide-y divide-[#EDF1F8]">
                        {module.assignedResources.map((resource) => (
                          <div
                            key={resource.key}
                            className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-4 px-5 py-4"
                          >
                            <span className="text-sm font-semibold text-[#172B43]">
                              {resource.label}
                            </span>

                            <div className="flex flex-wrap gap-2">
                              {resource.assignedPermissions.map((permission) => (
                                <span
                                  key={permission.id}
                                  className="rounded-md bg-[#DDF3E7] px-3 py-1 text-xs font-semibold text-[#0B6B5C]"
                                >
                                  {permission.actionLabel}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}

                        {module.assignedResources.length === 0 && (
                          <div className="px-5 py-4 text-sm text-[#8A968F]">
                            No assigned permissions.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {moduleViews.length === 0 && (
              <div className="rounded-lg bg-[#F8FAFF] py-12 text-center text-sm text-[#718078]">
                No permissions found.
              </div>
            )}
          </div>
        </section>

        {/* Custom permissions */}
        <section className="mt-6 rounded-xl bg-white p-4 shadow-sm md:p-7">
          <h2 className="text-xl font-bold text-[#172B43]">Custom permissions</h2>

          <div className="mt-4 space-y-3">
            {customPermissions.map((item) => (
              <div
                key={item.code}
                className="flex flex-wrap items-center gap-3 text-sm text-[#172B43]"
              >
                <span
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    item.type === "Granted"
                      ? "bg-[#DDF3E7] text-[#0B6B5C]"
                      : "bg-[#FBE3E3] text-[#B42323]"
                  }`}
                >
                  {item.type}
                </span>

                <span>
                  {item.module}: {item.resource} · {item.action}
                </span>
              </div>
            ))}

            {customPermissions.length === 0 && (
              <p className="text-sm text-[#8A968F]">
                No custom exceptions for this employee.
              </p>
            )}
          </div>
        </section>
        </>
      )}

      {activeTab === "overview" && (
        <OverviewPanel
          employee={employee}
          effective={effective}
          managed={managed}
          totalPermissions={totalPermissions}
          customCount={customPermissions.length}
          audit={audit}
          canAudit={canAudit}
          names={names}
        />
      )}

      {activeTab === "security" && (
        <ProfileSecurityTab
          user={employee}
          audit={audit}
          canAudit={canAudit}
          names={names}
          status={status}
        />
      )}

      {activeTab === "activity" && (
        <ProfileActivityTab
          audit={audit}
          canAudit={canAudit}
          names={names}
        />
      )}

      {activeTab === "sessions" && <ProfileSessionsTab user={employee} />}

      {/* Edit roles modal */}
      {showRoleModal && (
        <div className="fixed inset-0 z-110 flex items-center justify-center bg-[#172B43]/40 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-roles-title"
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-6 shadow-2xl md:p-7"
          >
            <h2
              id="edit-roles-title"
              className="text-xl font-bold text-[#172B43] md:text-2xl"
            >
              Edit roles
            </h2>

            <p className="mt-2 text-sm text-[#53645B]">
              Select one or more roles. Changing roles resets this user&apos;s
              custom permission exceptions.
            </p>

            {roleError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                {roleError}
              </div>
            )}

            <div className="mt-5 min-h-0 flex-1 divide-y divide-[#EDF1F8] overflow-y-auto rounded-xl border border-[#E4EAFE]">
              {roles.map((role) => (
                <label
                  key={role.id}
                  className="flex cursor-pointer items-start gap-4 px-5 py-4 transition hover:bg-[#F8FAFF]"
                >
                  <input
                    type="checkbox"
                    checked={roleSelection.has(role.id)}
                    onChange={() => toggleRole(role.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#0B6B5C]"
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[#172B43]">
                      {role.name}
                    </span>
                    <span className="mt-0.5 block text-sm text-[#53645B]">
                      {ROLE_DESCRIPTIONS[role.name] ||
                        `${role.permissions?.length ?? 0} permissions`}
                    </span>
                  </span>

                  <span
                    className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${
                      role.isBuiltIn
                        ? "bg-[#E3F0FF] text-[#1D4ED8]"
                        : "bg-[#EEF2FF] text-[#4338CA]"
                    }`}
                  >
                    {role.isBuiltIn ? "System" : "Custom"}
                  </span>
                </label>
              ))}

              {roles.length === 0 && (
                <div className="px-5 py-8 text-center text-sm text-[#8A968F]">
                  No roles available.
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                disabled={savingRoles}
                className="rounded-lg border border-[#E4EAFE] bg-white px-5 py-3 text-sm font-semibold text-[#172B43] transition hover:bg-[#F4F6FF] disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={saveRoles}
                disabled={savingRoles || roleSelection.size === 0}
                className="flex items-center gap-2 rounded-lg bg-[#58D5A4] px-6 py-3 text-sm font-semibold text-[#063B2B] transition hover:bg-[#45C996] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingRoles && (
                  <FiLoader size={16} className="animate-spin" />
                )}
                {savingRoles ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {status.dialog}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 z-120 -translate-x-1/2 rounded-xl bg-[#111827] px-6 py-3 text-sm font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
